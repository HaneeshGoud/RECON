import assert from 'node:assert/strict';
import crypto from 'node:crypto';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import dotenv from 'dotenv';

const projectRoot = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..');
dotenv.config({ path: path.join(projectRoot, '.env') });

const configuredMongoUri = process.env.MONGODB_URI || '';
const e2eUri = process.env.E2E_MONGODB_URI;

function databaseName(uri) {
  if (!uri) return '';
  try {
    return decodeURIComponent(new URL(uri).pathname.replace(/^\//, '').split('?')[0]);
  } catch {
    const match = String(uri).match(/^[^/]+\/\/[^/]+\/([^?]*)/);
    return match ? decodeURIComponent(match[1]) : '';
  }
}

function redact(message) {
  return String(message).replace(/mongodb(?:\+srv)?:\/\/[^@\s]+@/gi, 'mongodb://***@');
}

const dbName = databaseName(e2eUri);
const configuredDbName = databaseName(configuredMongoUri);

if (!e2eUri) {
  console.error('[e2e] E2E_MONGODB_URI is required. Configure it in the project root .env file.');
  process.exit(1);
}
if (!dbName) {
  console.error('[e2e] E2E_MONGODB_URI is not a valid MongoDB connection string.');
  process.exit(1);
}
if (!/e2e|test/i.test(dbName)) {
  console.error('[e2e] Refusing to run: the E2E database name must contain "e2e" or "test".');
  process.exit(1);
}
if (e2eUri === configuredMongoUri || (configuredDbName && configuredDbName === dbName)) {
  console.error('[e2e] Refusing to run: E2E_MONGODB_URI must not match the configured MONGODB_URI database.');
  process.exit(1);
}

process.env.NODE_ENV = 'test';
process.env.MONGODB_URI = e2eUri;
process.env.JWT_SECRET = process.env.E2E_JWT_SECRET || crypto.randomBytes(32).toString('hex');

const [
  { default: app },
  { connectDatabase, disconnectDatabase },
  { default: mongoose },
  { default: request },
  { env },
  { User },
  { Supplier },
  { PurchaseOrder },
  { Delivery },
  { Invoice },
  { Discrepancy },
  { ActivityLog },
  { computeDocumentTotals },
] = await Promise.all([
  import('../src/app.js'),
  import('../src/config/database.js'),
  import('mongoose'),
  import('supertest'),
  import('../src/config/environment.js'),
  import('../src/models/User.js'),
  import('../src/models/Supplier.js'),
  import('../src/models/PurchaseOrder.js'),
  import('../src/models/Delivery.js'),
  import('../src/models/Invoice.js'),
  import('../src/models/Discrepancy.js'),
  import('../src/models/ActivityLog.js'),
  import('../src/utils/money.js'),
]);

const ownerIds = [];
let connected = false;
let checksPassed = 0;

function mark(label) {
  checksPassed += 1;
  console.log(`[e2e] PASS ${label}`);
}

function expectStatus(response, expectedStatus, label) {
  assert.equal(
    response.status,
    expectedStatus,
    `${label}: expected HTTP ${expectedStatus}, received ${response.status}: ${JSON.stringify(response.body)}`,
  );
  return response.body;
}

function expectOk(response, label, expectedStatus = 200) {
  const body = expectStatus(response, expectedStatus, label);
  assert.equal(body.success, true, `${label}: response success was false`);
  return body.data;
}

async function expectError(responseOrPromise, expectedStatus, label) {
  const response = await responseOrPromise;
  const body = expectStatus(response, expectedStatus, label);
  assert.equal(body.success, false, `${label}: expected an error response`);
}

async function registerAgent(name, email) {
  const agent = request.agent(app);
  const data = expectOk(
    await agent.post('/api/v1/auth/register').send({ name, email, password: 'E2ePass123' }),
    `${name} registration`,
    201,
  );
  ownerIds.push(data.user.id);
  return { agent, user: data.user, email };
}

async function loginAgent(email, label) {
  const agent = request.agent(app);
  const data = expectOk(
    await agent.post('/api/v1/auth/login').send({ email, password: 'E2ePass123' }),
    `${label} login`,
  );
  return { agent, user: data.user };
}

async function expectNotFound(response, label) {
  await expectError(response, 404, label);
}

async function cleanup() {
  if (!ownerIds.length || !connected) return;
  assert.equal(mongoose.connection.name, dbName, 'refusing cleanup outside the verified E2E database');
  const filter = { ownerId: { $in: ownerIds } };
  for (const Model of [Discrepancy, Invoice, Delivery, PurchaseOrder, Supplier, ActivityLog]) {
    await Model.deleteMany(filter);
  }
  await User.deleteMany({ _id: { $in: ownerIds } });
}

function sorted(values) {
  return [...values].sort();
}

async function main() {
  assert.equal(env.nodeEnv, 'test', 'server environment was not loaded in test mode');
  assert.equal(env.mongoUri, e2eUri, 'server did not load the E2E MongoDB URI');
  assert.ok(env.jwtSecret, 'server did not load a JWT secret');

  await connectDatabase();
  connected = true;
  assert.equal(mongoose.connection.name, dbName, 'connected database differs from the E2E database');
  if (configuredDbName) {
    assert.notEqual(mongoose.connection.name, configuredDbName, 'E2E run must not use the configured primary database');
  }
  await mongoose.connection.db.admin().ping();
  console.log(`[e2e] connected to test database "${dbName}"`);
  mark('MongoDB connection, database isolation, and env loading');

  const stamp = Date.now();
  const registeredA = await registerAgent('E2E Owner A', `e2e-a-${stamp}@example.com`);
  const registeredB = await registerAgent('E2E Owner B', `e2e-b-${stamp}@example.com`);
  mark('User registration');

  await expectError(request(app).get('/api/v1/dashboard/overview'), 401, 'unauthenticated dashboard access');
  mark('Unauthorized access rejected');

  const userA = await loginAgent(registeredA.email, 'Owner A');
  assert.equal(userA.user.id, registeredA.user.id, 'login returned a different user');
  const me = expectOk(await userA.agent.get('/api/v1/auth/me'), 'authenticated profile').user;
  assert.equal(me.id, registeredA.user.id, 'authenticated profile returned a different user');
  const userB = await loginAgent(registeredB.email, 'Owner B');
  assert.equal(userB.user.id, registeredB.user.id, 'second login returned a different user');
  mark('User login and authentication');

  const supplierA = expectOk(await userA.agent.post('/api/v1/suppliers').send({ name: 'E2E Supplier A' }), 'supplier creation', 201).supplier;
  const supplierB = expectOk(await userB.agent.post('/api/v1/suppliers').send({ name: 'E2E Supplier B' }), 'second supplier creation', 201).supplier;
  mark('Supplier creation');

  const orderDate = new Date().toISOString();
  const expectedDeliveryDate = new Date(Date.now() + 24 * 60 * 60 * 1000).toISOString();
  const po = expectOk(
    await userA.agent.post('/api/v1/purchase-orders').send({
      poNumber: `E2E-PO-A-${stamp}`,
      supplierId: supplierA._id,
      orderDate,
      expectedDeliveryDate,
      status: 'COMPLETE',
      items: [{ description: 'Widget A', sku: 'WA-100', quantity: 100, unitPriceMinor: 10000, taxRate: 0 }],
    }),
    'purchase order creation',
    201,
  ).purchaseOrder;
  assert.equal(po.items[0].quantity, 100, 'PO quantity should be 100 units');
  assert.equal(po.items[0].unitPriceMinor, 10000, 'PO unit price should be 10000 paise (₹100)');
  assert.equal(po.totalMinor, 1000000, 'PO total should be 1000000 paise (₹10000)');
  const line = po.items[0];
  mark('Purchase order creation: 100 units at ₹100');

  const poB = expectOk(
    await userB.agent.post('/api/v1/purchase-orders').send({
      poNumber: `E2E-PO-B-${stamp}`,
      supplierId: supplierB._id,
      orderDate,
      expectedDeliveryDate,
      status: 'OPEN',
      items: [{ description: 'Other Widget', quantity: 1, unitPriceMinor: 1000, taxRate: 0 }],
    }),
    'second purchase order creation',
    201,
  ).purchaseOrder;

  const delivery1 = expectOk(
    await userA.agent.post('/api/v1/deliveries').send({
      deliveryNumber: `E2E-DN1-${stamp}`,
      purchaseOrderId: po._id,
      deliveryDate: orderDate,
      items: [{ poLineItemId: line.lineItemId, description: 'Widget A', quantity: 60 }],
    }),
    'first delivery',
    201,
  ).delivery;
  assert.equal(delivery1.items[0].quantity, 60, 'first delivery should be 60 units');
  mark('First partial delivery: 60 units');

  const delivery2 = expectOk(
    await userA.agent.post('/api/v1/deliveries').send({
      deliveryNumber: `E2E-DN2-${stamp}`,
      purchaseOrderId: po._id,
      deliveryDate: orderDate,
      items: [{ poLineItemId: line.lineItemId, description: 'Widget A', quantity: 32 }],
    }),
    'second delivery',
    201,
  ).delivery;
  assert.equal(delivery2.items[0].quantity, 32, 'second delivery should be 32 units');
  mark('Second partial delivery: 32 units');

  const invoice = expectOk(
    await userA.agent.post('/api/v1/invoices').send({
      invoiceNumber: `E2E-INV-${stamp}`,
      supplierId: supplierA._id,
      purchaseOrderId: po._id,
      invoiceDate: orderDate,
      submittedTotalMinor: 1000000,
      items: [{ poLineItemId: line.lineItemId, description: 'Widget A', quantity: 100, unitPriceMinor: 10000, taxRate: 0 }],
    }),
    'invoice creation',
    201,
  ).invoice;
  assert.equal(invoice.items[0].quantity, 100, 'invoice should be for 100 units');
  assert.equal(invoice.items[0].unitPriceMinor, 10000, 'invoice unit price should be ₹100');
  assert.equal(invoice.submittedTotalMinor, 1000000, 'invoice total should be ₹10000');
  assert.equal(computeDocumentTotals(invoice.items).totalMinor, 1000000, 'invoice line total should be ₹10000');
  mark('Invoice creation: 100 units at ₹100');

  await expectNotFound(userA.agent.get(`/api/v1/suppliers/${supplierB._id}`), 'cross-owner supplier read');
  await expectNotFound(userB.agent.get(`/api/v1/suppliers/${supplierA._id}`), 'reverse cross-owner supplier read');
  await expectNotFound(userA.agent.get(`/api/v1/purchase-orders/${poB._id}`), 'cross-owner purchase order read');
  await expectNotFound(userB.agent.get(`/api/v1/purchase-orders/${po._id}`), 'reverse cross-owner purchase order read');
  await expectNotFound(userB.agent.get(`/api/v1/invoices/${invoice._id}`), 'cross-owner invoice read');
  mark('Tenant isolation: another user cannot access business records');

  const firstRun = expectOk(await userA.agent.post('/api/v1/reconciliation/run').send({}), 'initial reconciliation');
  assert.equal(firstRun.summary.purchaseOrdersChecked, 1, 'reconciliation should check one owned purchase order');
  assert.equal(firstRun.summary.deliveryCount, 2, 'reconciliation should include two deliveries');
  assert.equal(firstRun.summary.invoiceCount, 1, 'reconciliation should include one invoice');
  mark('Reconciliation execution');

  const overInvoicing = firstRun.discrepancies.find((item) => item.type === 'OVER_INVOICING');
  assert.ok(overInvoicing, 'OVER_INVOICING discrepancy was not detected');
  assert.equal(overInvoicing.expectedValue, 92, 'received quantity should be 92');
  assert.equal(overInvoicing.actualValue, 100, 'invoiced quantity should be 100');
  assert.equal(overInvoicing.difference, 8, 'over-invoiced quantity should be 8 units');
  mark('8-unit over-invoicing discrepancy detected');

  assert.equal(overInvoicing.financialImpactMinor, 80000, 'over-invoicing exposure should be 80000 paise (₹800)');
  assert.equal(overInvoicing.severity, 'MEDIUM', '₹800 exposure should be MEDIUM severity');
  mark('Financial exposure calculated as ₹800');

  const shortDelivery = firstRun.discrepancies.find((item) => item.type === 'SHORT_DELIVERY');
  assert.ok(shortDelivery, 'SHORT_DELIVERY discrepancy was not detected');
  assert.equal(shortDelivery.difference, 8, 'short-delivered quantity should be 8 units');
  assert.equal(shortDelivery.financialImpactMinor, 80000, 'short-delivery impact should be ₹800');
  console.log('[e2e] actual reconciliation: SHORT_DELIVERY 8 units, OVER_INVOICING 8 units, ₹800 each');

  const firstIds = sorted(firstRun.discrepancies.map((item) => String(item._id)));
  const firstFingerprints = sorted(firstRun.discrepancies.map((item) => item.fingerprint));
  const secondRun = expectOk(await userA.agent.post('/api/v1/reconciliation/run').send({}), 'repeated reconciliation');
  assert.deepEqual(sorted(secondRun.discrepancies.map((item) => String(item._id))), firstIds, 'rerun created or removed discrepancy records');
  assert.deepEqual(sorted(secondRun.discrepancies.map((item) => item.fingerprint)), firstFingerprints, 'rerun changed discrepancy fingerprints');
  assert.equal(secondRun.summary.discrepanciesFound, firstRun.summary.discrepanciesFound, 'rerun changed discrepancy count');
  mark('Repeated reconciliation produced no duplicate discrepancies');

  const targetId = shortDelivery._id;
  const investigating = expectOk(
    await userA.agent.patch(`/api/v1/discrepancies/${targetId}/status`).send({ status: 'INVESTIGATING' }),
    'investigation status change',
  ).discrepancy;
  assert.equal(investigating.status, 'INVESTIGATING', 'discrepancy was not marked INVESTIGATING');

  const noted = expectOk(
    await userA.agent.post(`/api/v1/discrepancies/${targetId}/notes`).send({ text: 'E2E investigation note: confirmed 8 units not received' }),
    'investigation note',
    201,
  ).discrepancy;
  assert.ok(noted.notes.some((item) => item.text === 'E2E investigation note: confirmed 8 units not received'), 'investigation note was not stored');

  expectOk(await userA.agent.post('/api/v1/reconciliation/run').send({}), 'reconciliation after investigation');
  const afterInvestigation = expectOk(
    await userA.agent.get(`/api/v1/discrepancies/${targetId}`),
    'discrepancy after investigation rerun',
  ).discrepancy;
  assert.equal(afterInvestigation.status, 'INVESTIGATING', 'rerun did not preserve investigation status');
  assert.ok(afterInvestigation.notes.some((item) => item.authorType === 'USER' && item.text.includes('E2E investigation note')), 'rerun did not preserve user note');
  mark('Discrepancy investigation and note persistence');

  const resolved = expectOk(
    await userA.agent.patch(`/api/v1/discrepancies/${targetId}/status`).send({ status: 'RESOLVED' }),
    'resolution status change',
  ).discrepancy;
  assert.equal(resolved.status, 'RESOLVED', 'discrepancy was not resolved');
  assert.ok(resolved.resolvedAt, 'resolvedAt was not set');

  expectOk(await userA.agent.post('/api/v1/reconciliation/run').send({}), 'reconciliation after resolution');
  const afterResolution = expectOk(
    await userA.agent.get(`/api/v1/discrepancies/${targetId}`),
    'discrepancy after resolution rerun',
  ).discrepancy;
  assert.equal(afterResolution.status, 'RESOLVED', 'rerun reopened a resolved discrepancy');
  mark('Discrepancy resolution persisted');

  const overview = expectOk(await userA.agent.get('/api/v1/dashboard/overview'), 'dashboard overview');
  assert.equal(overview.metrics.totalSuppliers, 1, 'dashboard supplier count is wrong');
  assert.equal(overview.metrics.totalPurchaseOrders, 1, 'dashboard purchase order count is wrong');
  assert.equal(overview.metrics.totalDeliveries, 2, 'dashboard delivery count is wrong');
  assert.equal(overview.metrics.totalInvoices, 1, 'dashboard invoice count is wrong');
  assert.equal(overview.metrics.financialExposureMinor, 80000, 'dashboard unresolved exposure should be ₹800');
  assert.equal(overview.metrics.resolvedDiscrepancies, 1, 'dashboard resolved discrepancy count is wrong');
  assert.ok(overview.reconciliationHealth.reconciled >= 1, 'dashboard should report reconciled orders');
  const stillOpen = expectOk(
    await userA.agent.get(`/api/v1/discrepancies/${overInvoicing._id}`),
    'open over-invoicing discrepancy',
  ).discrepancy;
  assert.equal(stillOpen.status, 'OPEN', 'over-invoicing discrepancy should remain open with ₹800 exposure');
  mark('Dashboard reflects actual database values and ₹800 unresolved exposure');

  const activity = expectOk(await userA.agent.get('/api/v1/activity?limit=100'), 'activity history');
  const actions = new Set(activity.map((item) => item.action));
  const requiredActions = [
    'SUPPLIER_CREATED',
    'PURCHASE_ORDER_CREATED',
    'DELIVERY_RECORDED',
    'INVOICE_RECORDED',
    'RECONCILIATION_RUN',
    'DISCREPANCY_NOTE_ADDED',
    'DISCREPANCY_STATUS_CHANGED',
  ];
  for (const action of requiredActions) {
    assert.ok(actions.has(action), `activity history is missing ${action}`);
  }
  mark('Activity history records relevant actions');

  console.log(`[e2e] PASS: ${checksPassed} checks succeeded on database "${dbName}"`);
}

try {
  await main();
} catch (error) {
  console.error('[e2e] FAIL:', redact(error.message));
  process.exitCode = 1;
} finally {
  try {
    await cleanup();
  } catch (error) {
    console.error('[e2e] cleanup failed:', redact(error.message));
    process.exitCode = 1;
  }
  if (connected) {
    await disconnectDatabase();
  }
}
