import assert from 'node:assert/strict';
import crypto from 'node:crypto';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import dotenv from 'dotenv';
import jwt from 'jsonwebtoken';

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
  return body;
}

async function expectValidationError(responseOrPromise, label, field) {
  const body = await expectError(responseOrPromise, 422, label);
  assert.equal(body.message, 'Validation failed', `${label}: unexpected validation message`);
  assert.ok(Array.isArray(body.errors) && body.errors.length > 0, `${label}: validation errors missing`);
  if (field) {
    assert.ok(body.errors.some((item) => item.field === field), `${label}: missing validation field ${field}`);
  }
  return body;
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

  await expectError(
    request(app).post('/api/v1/auth/register').send({ name: 'Dup', email: registeredA.email, password: 'E2ePass123' }),
    409,
    'duplicate registration',
  );
  await expectValidationError(
    request(app).post('/api/v1/auth/register').send({ name: 'X', email: 'bad-email', password: 'short' }),
    'invalid registration payload',
    'email',
  );
  await expectError(
    request(app).post('/api/v1/auth/login').send({ email: registeredA.email, password: 'WrongPass123' }),
    401,
    'invalid login credentials',
  );
  await expectError(request(app).get('/api/v1/dashboard/overview'), 401, 'unauthenticated dashboard access');
  await expectError(request(app).get('/api/v1/auth/me').set('Cookie', 'recon_token=not-a-jwt'), 401, 'invalid auth token');
  const expiredToken = jwt.sign({ sub: registeredA.user.id }, env.jwtSecret, { expiresIn: -10 });
  await expectError(request(app).get('/api/v1/auth/me').set('Cookie', `recon_token=${expiredToken}`), 401, 'expired auth token');
  for (const endpoint of ['/api/v1/suppliers', '/api/v1/purchase-orders', '/api/v1/deliveries', '/api/v1/invoices', '/api/v1/discrepancies', '/api/v1/activity', '/api/v1/dashboard/recent-activity']) {
    await expectError(request(app).get(endpoint), 401, `protected route ${endpoint}`);
  }
  mark('Unauthorized access rejected');

  const userA = await loginAgent(registeredA.email, 'Owner A');
  assert.equal(userA.user.id, registeredA.user.id, 'login returned a different user');
  const me = expectOk(await userA.agent.get('/api/v1/auth/me'), 'authenticated profile').user;
  assert.equal(me.id, registeredA.user.id, 'authenticated profile returned a different user');
  const userB = await loginAgent(registeredB.email, 'Owner B');
  assert.equal(userB.user.id, registeredB.user.id, 'second login returned a different user');
  const logoutRes = await userA.agent.post('/api/v1/auth/logout');
  expectStatus(logoutRes, 200, 'logout');
  const clearedCookie = String(logoutRes.headers['set-cookie']?.[0] || '');
  assert.match(clearedCookie, /recon_token=/, 'logout should clear auth cookie');
  assert.match(clearedCookie, /Expires=Thu, 01 Jan 1970|Max-Age=0/i, 'logout cookie should be expired');
  await expectError(userA.agent.get('/api/v1/auth/me'), 401, 'me after logout');
  const reloginA = await loginAgent(registeredA.email, 'Owner A relogin');
  Object.assign(userA, reloginA);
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
      status: 'OPEN',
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
  mark('Invoice creation: 100 units at INR 100');

  const completedPo = expectOk(
    await userA.agent.patch(`/api/v1/purchase-orders/${po._id}/status`).send({ status: 'COMPLETE' }),
    'mark purchase order complete',
  ).purchaseOrder;
  assert.equal(completedPo.status, 'COMPLETE', 'PO should be complete before reconciliation');

  await expectNotFound(userA.agent.get(`/api/v1/suppliers/${supplierB._id}`), 'cross-owner supplier read');
  await expectNotFound(userA.agent.patch(`/api/v1/suppliers/${supplierB._id}`).send({ name: 'Hijack' }), 'cross-owner supplier update');
  await expectNotFound(userA.agent.delete(`/api/v1/suppliers/${supplierB._id}`), 'cross-owner supplier delete');
  await expectNotFound(userB.agent.get(`/api/v1/suppliers/${supplierA._id}`), 'reverse cross-owner supplier read');
  await expectNotFound(userA.agent.get(`/api/v1/purchase-orders/${poB._id}`), 'cross-owner purchase order read');
  await expectNotFound(
    userA.agent.patch(`/api/v1/purchase-orders/${poB._id}`).send({
      poNumber: poB.poNumber,
      supplierId: supplierB._id,
      orderDate,
      expectedDeliveryDate,
      status: 'OPEN',
      items: [{ description: 'Other Widget', quantity: 1, unitPriceMinor: 1000, taxRate: 0 }],
      notes: 'x',
    }),
    'cross-owner purchase order update',
  );
  await expectNotFound(userB.agent.get(`/api/v1/purchase-orders/${po._id}`), 'reverse cross-owner purchase order read');
  await expectNotFound(userA.agent.get(`/api/v1/deliveries/${(await userB.agent.post('/api/v1/deliveries').send({ deliveryNumber: `E2E-DN-B-${stamp}`, purchaseOrderId: poB._id, deliveryDate: orderDate, items: [{ poLineItemId: poB.items[0].lineItemId, description: 'Other Widget', quantity: 1 }] })).body.data.delivery._id}`), 'cross-owner delivery read');
  await expectNotFound(userB.agent.get(`/api/v1/invoices/${invoice._id}`), 'cross-owner invoice read');
  await expectNotFound(userB.agent.patch(`/api/v1/invoices/${invoice._id}`).send({ invoiceNumber: invoice.invoiceNumber, supplierId: supplierA._id, purchaseOrderId: po._id, invoiceDate: orderDate, submittedTotalMinor: invoice.submittedTotalMinor, items: [{ poLineItemId: line.lineItemId, description: 'Widget A', quantity: 100, unitPriceMinor: 10000, taxRate: 0 }] }), 'cross-owner invoice update');
  await expectNotFound(userB.agent.post(`/api/v1/reconciliation/${po._id}/run`), 'cross-owner reconciliation run');
  await expectNotFound(userA.agent.get('/api/v1/suppliers/507f1f77bcf86cd799439099'), 'missing supplier read');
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

  // --- Milestone 4 API coverage (isolated) ---
  const badId = await userA.agent.get('/api/v1/purchase-orders/not-an-id');
  expectStatus(badId, 400, 'invalid ObjectId purchase order read');
  mark('Invalid ObjectId returns 400');

  const pagedRes = await userA.agent.get('/api/v1/purchase-orders?page=1&limit=1');
  expectStatus(pagedRes, 200, 'pagination response');
  assert.equal(pagedRes.body.data.length, 1, 'pagination should return one item');
  assert.equal(pagedRes.body.meta.page, 1);
  assert.equal(pagedRes.body.meta.limit, 1);
  assert.equal(pagedRes.body.meta.total >= 1, true, 'pagination total should be present');
  assert.equal(pagedRes.body.meta.totalPages >= 1, true, 'pagination pages should be computed');
  mark('Pagination metadata returned');

  const deliveryList = expectOk(await userA.agent.get(`/api/v1/deliveries?purchaseOrderId=${po._id}`), 'delivery list');
  assert.equal(deliveryList.length >= 2, true, 'delivery list should include created deliveries');
  const updatedDelivery = expectOk(await userA.agent.patch(`/api/v1/deliveries/${delivery1._id}`).send({
    deliveryNumber: delivery1.deliveryNumber,
    purchaseOrderId: po._id,
    deliveryDate: orderDate,
    items: [{ poLineItemId: line.lineItemId, description: 'Widget A', quantity: 61 }],
    notes: 'corrected count',
  }), 'delivery update').delivery;
  assert.equal(updatedDelivery.items[0].quantity, 61, 'delivery update should persist quantity');
  assert.ok(updatedDelivery.revisions.length >= 1, 'delivery update should record revision');
  const invoiceList = expectOk(await userA.agent.get(`/api/v1/invoices?purchaseOrderId=${po._id}`), 'invoice list');
  assert.equal(invoiceList.length >= 1, true, 'invoice list should include created invoice');
  const updatedInvoice = expectOk(await userA.agent.patch(`/api/v1/invoices/${invoice._id}`).send({
    invoiceNumber: invoice.invoiceNumber,
    supplierId: supplierA._id,
    purchaseOrderId: po._id,
    invoiceDate: orderDate,
    dueDate: orderDate,
    submittedTotalMinor: 1010000,
    items: [{ poLineItemId: line.lineItemId, description: 'Widget A', quantity: 100, unitPriceMinor: 10100, taxRate: 0 }],
    notes: 'corrected price',
  }), 'invoice update').invoice;
  assert.equal(updatedInvoice.items[0].unitPriceMinor, 10100, 'invoice update should persist price');
  assert.equal(updatedInvoice.totalMinor, 1010000, 'invoice update should recompute total');
  assert.ok(updatedInvoice.revisions.length >= 1, 'invoice update should record revision');
  mark('Delivery and invoice listing/update verified');

  await expectError(userA.agent.post('/api/v1/deliveries').send({
    deliveryNumber: delivery1.deliveryNumber, purchaseOrderId: po._id, deliveryDate: orderDate,
    items: [{ poLineItemId: line.lineItemId, description: 'Widget A', quantity: 1 }],
  }), 409, 'duplicate delivery number');
  await expectError(userA.agent.post('/api/v1/invoices').send({
    invoiceNumber: invoice.invoiceNumber, supplierId: supplierA._id, purchaseOrderId: po._id, invoiceDate: orderDate,
    submittedTotalMinor: 1000, items: [{ poLineItemId: line.lineItemId, description: 'Widget A', quantity: 1, unitPriceMinor: 1000, taxRate: 0 }],
  }), 409, 'duplicate invoice number');
  mark('Duplicate delivery/invoice conflicts rejected');

  const poLifecycle = expectOk(await userA.agent.post('/api/v1/purchase-orders').send({
    poNumber: `E2E-PO-LC-${stamp}`, supplierId: supplierA._id, orderDate, expectedDeliveryDate, status: 'OPEN',
    items: [{ description: 'Lifecycle Widget', quantity: 10, unitPriceMinor: 1000, taxRate: 0 }],
  }), 'lifecycle PO create', 201).purchaseOrder;
  const badStatusCreate = await userA.agent.post('/api/v1/purchase-orders').send({
    poNumber: `E2E-PO-BADSTATUS-${stamp}`, supplierId: supplierA._id, orderDate, expectedDeliveryDate, status: 'COMPLETE',
    items: [{ description: 'Bad', quantity: 1, unitPriceMinor: 1000, taxRate: 0 }],
  });
  expectStatus(badStatusCreate, 422, 'new PO must start OPEN');
  assert.equal(badStatusCreate.body?.errors?.[0]?.field, 'status', 'new PO must start OPEN should flag status');
  const completed = expectOk(await userA.agent.patch(`/api/v1/purchase-orders/${poLifecycle._id}/status`).send({ status: 'COMPLETE' }), 'PO complete transition').purchaseOrder;
  assert.equal(completed.status, 'COMPLETE');
  assert.equal(completed.reconciliationStale, true, 'status change should mark PO stale');
  await expectError(userA.agent.patch(`/api/v1/purchase-orders/${poLifecycle._id}/status`).send({ status: 'CANCELLED' }), 409, 'terminal PO cannot change status');
  await expectError(userA.agent.patch(`/api/v1/purchase-orders/${poLifecycle._id}`).send({
    poNumber: poLifecycle.poNumber, supplierId: supplierA._id, orderDate, expectedDeliveryDate, status: 'OPEN',
    items: [{ description: 'Lifecycle Widget', quantity: 10, unitPriceMinor: 1000, taxRate: 0 }],
  }), 409, 'terminal PO cannot be edited');
  await expectValidationError(userA.agent.patch(`/api/v1/purchase-orders/${po._id}/status`).send({ status: 'OPEN' }), 'invalid status transition payload', 'status');
  mark('Purchase order one-way status rules enforced');

  const poStale = expectOk(await userA.agent.post('/api/v1/purchase-orders').send({
    poNumber: `E2E-PO-STALE-${stamp}`, supplierId: supplierA._id, orderDate, expectedDeliveryDate, status: 'OPEN',
    items: [{ description: 'Stale Widget', quantity: 5, unitPriceMinor: 2000, taxRate: 0 }],
  }), 'stale PO create', 201).purchaseOrder;
  const staleLine = poStale.items[0];
  expectOk(await userA.agent.post(`/api/v1/reconciliation/${poStale._id}/run`).send({}), 'stale PO reconcile');
  const staleAfterRecon = expectOk(await userA.agent.get(`/api/v1/purchase-orders/${poStale._id}`), 'stale PO after reconcile').purchaseOrder;
  assert.equal(staleAfterRecon.reconciliationStale, false, 'reconcile should clear stale flag');
  expectOk(await userA.agent.post('/api/v1/deliveries').send({
    deliveryNumber: `E2E-DN-STALE-${stamp}`, purchaseOrderId: poStale._id, deliveryDate: orderDate,
    items: [{ poLineItemId: staleLine.lineItemId, description: 'Stale Widget', quantity: 5 }],
  }), 'stale delivery create', 201);
  const staleAfterDelivery = expectOk(await userA.agent.get(`/api/v1/purchase-orders/${poStale._id}`), 'stale PO after delivery').purchaseOrder;
  assert.equal(staleAfterDelivery.reconciliationStale, true, 'delivery create should mark PO stale');
  expectOk(await userA.agent.post(`/api/v1/reconciliation/${poStale._id}/run`).send({}), 'stale PO reconcile 2');
  expectOk(await userA.agent.post('/api/v1/invoices').send({
    invoiceNumber: `E2E-INV-STALE-${stamp}`, supplierId: supplierA._id, purchaseOrderId: poStale._id, invoiceDate: orderDate,
    submittedTotalMinor: 10000, items: [{ poLineItemId: staleLine.lineItemId, description: 'Stale Widget', quantity: 5, unitPriceMinor: 2000, taxRate: 0 }],
  }), 'stale invoice create', 201);
  const staleAfterInvoice = expectOk(await userA.agent.get(`/api/v1/purchase-orders/${poStale._id}`), 'stale PO after invoice').purchaseOrder;
  assert.equal(staleAfterInvoice.reconciliationStale, true, 'invoice create should mark PO stale');
  mark('PO stale-flag lifecycle verified');

  const poMoveA = expectOk(await userA.agent.post('/api/v1/purchase-orders').send({
    poNumber: `E2E-PO-MVA-${stamp}`, supplierId: supplierA._id, orderDate, expectedDeliveryDate, status: 'OPEN',
    items: [{ description: 'Move A', quantity: 2, unitPriceMinor: 500, taxRate: 0 }],
  }), 'move PO A', 201).purchaseOrder;
  const poMoveB = expectOk(await userA.agent.post('/api/v1/purchase-orders').send({
    poNumber: `E2E-PO-MVB-${stamp}`, supplierId: supplierA._id, orderDate, expectedDeliveryDate, status: 'OPEN',
    items: [{ description: 'Move B', quantity: 2, unitPriceMinor: 500, taxRate: 0 }],
  }), 'move PO B', 201).purchaseOrder;
  const moveDelivery = expectOk(await userA.agent.post('/api/v1/deliveries').send({
    deliveryNumber: `E2E-DN-MOVE-${stamp}`, purchaseOrderId: poMoveA._id, deliveryDate: orderDate,
    items: [{ poLineItemId: poMoveA.items[0].lineItemId, description: 'Move A', quantity: 1 }],
  }), 'move delivery create', 201).delivery;
  expectOk(await userA.agent.post(`/api/v1/reconciliation/${poMoveA._id}/run`).send({}), 'reconcile move A');
  expectOk(await userA.agent.post(`/api/v1/reconciliation/${poMoveB._id}/run`).send({}), 'reconcile move B');
  expectOk(await userA.agent.patch(`/api/v1/deliveries/${moveDelivery._id}`).send({
    deliveryNumber: moveDelivery.deliveryNumber, purchaseOrderId: poMoveB._id, deliveryDate: orderDate,
    items: [{ poLineItemId: poMoveB.items[0].lineItemId, description: 'Move B', quantity: 1 }],
  }), 'move delivery update');
  const moveAafter = expectOk(await userA.agent.get(`/api/v1/purchase-orders/${poMoveA._id}`), 'move A after').purchaseOrder;
  const moveBafter = expectOk(await userA.agent.get(`/api/v1/purchase-orders/${poMoveB._id}`), 'move B after').purchaseOrder;
  assert.equal(moveAafter.reconciliationStale, true, 'old PO should be stale after delivery move');
  assert.equal(moveBafter.reconciliationStale, true, 'new PO should be stale after delivery move');
  const moveInvoice = expectOk(await userA.agent.post('/api/v1/invoices').send({
    invoiceNumber: `E2E-INV-MOVE-${stamp}`, supplierId: supplierA._id, purchaseOrderId: poMoveA._id, invoiceDate: orderDate,
    submittedTotalMinor: 1000, items: [{ poLineItemId: poMoveA.items[0].lineItemId, description: 'Move A', quantity: 2, unitPriceMinor: 500, taxRate: 0 }],
  }), 'move invoice create', 201).invoice;
  expectOk(await userA.agent.post(`/api/v1/reconciliation/${poMoveA._id}/run`).send({}), 'reconcile move A2');
  expectOk(await userA.agent.post(`/api/v1/reconciliation/${poMoveB._id}/run`).send({}), 'reconcile move B2');
  expectOk(await userA.agent.patch(`/api/v1/invoices/${moveInvoice._id}`).send({
    invoiceNumber: moveInvoice.invoiceNumber, supplierId: supplierA._id, purchaseOrderId: poMoveB._id, invoiceDate: orderDate,
    submittedTotalMinor: 1000, items: [{ poLineItemId: poMoveB.items[0].lineItemId, description: 'Move B', quantity: 2, unitPriceMinor: 500, taxRate: 0 }],
  }), 'move invoice update');
  const moveAafterInv = expectOk(await userA.agent.get(`/api/v1/purchase-orders/${poMoveA._id}`), 'move A after inv').purchaseOrder;
  const moveBafterInv = expectOk(await userA.agent.get(`/api/v1/purchase-orders/${poMoveB._id}`), 'move B after inv').purchaseOrder;
  assert.equal(moveAafterInv.reconciliationStale, true, 'old PO should be stale after invoice move');
  assert.equal(moveBafterInv.reconciliationStale, true, 'new PO should be stale after invoice move');
  mark('Delivery/invoice move marks both old and new PO stale');

  const poMismatch = expectOk(await userA.agent.post('/api/v1/purchase-orders').send({
    poNumber: `E2E-PO-MM-${stamp}`, supplierId: supplierA._id, orderDate, expectedDeliveryDate, status: 'OPEN',
    items: [{ description: 'Mismatch Widget', quantity: 2, unitPriceMinor: 1000, taxRate: 10 }],
  }), 'mismatch PO', 201).purchaseOrder;
  const mmLine = poMismatch.items[0];
  const mismatchInvoice = expectOk(await userA.agent.post('/api/v1/invoices').send({
    invoiceNumber: `E2E-INV-MM-${stamp}`, supplierId: supplierA._id, purchaseOrderId: poMismatch._id, invoiceDate: orderDate,
    submittedTotalMinor: 9999, items: [{ poLineItemId: mmLine.lineItemId, description: 'Mismatch Widget', quantity: 2, unitPriceMinor: 1000, taxRate: 10 }],
  }), 'mismatch invoice', 201).invoice;
  assert.equal(mismatchInvoice.totalMinor, 2200, 'computed total should be qty*price+tax');
  assert.equal(mismatchInvoice.submittedTotalMinor, 9999, 'submitted total preserved');
  const mismatchRun = expectOk(await userA.agent.post(`/api/v1/reconciliation/${poMismatch._id}/run`).send({}), 'mismatch reconcile');
  const totalMismatch = mismatchRun.discrepancies.find((d) => d.type === 'INVOICE_TOTAL_MISMATCH' && String(d.invoiceId) === String(mismatchInvoice._id));
  assert.ok(totalMismatch, 'invoice total mismatch discrepancy expected');
  assert.equal(totalMismatch.expectedValue, 2200);
  assert.equal(totalMismatch.actualValue, 9999);
  mark('Invoice total mismatch discrepancy detected');

  const unmatched = expectOk(await userA.agent.post('/api/v1/invoices').send({
    invoiceNumber: `E2E-INV-UNMATCHED-${stamp}`, supplierId: supplierA._id, invoiceDate: orderDate,
    submittedTotalMinor: 5000, items: [{ description: 'Unknown item', quantity: 1, unitPriceMinor: 5000, taxRate: 0 }],
  }), 'unmatched invoice', 201).invoice;
  assert.equal(unmatched.purchaseOrderId, undefined);
  const unmatchedRun = expectOk(await userA.agent.post('/api/v1/reconciliation/run').send({}), 'reconcile with unmatched');
  const unmatchedDisc = unmatchedRun.discrepancies.find((d) => d.type === 'UNMATCHED_INVOICE' && String(d.invoiceId) === String(unmatched._id));
  assert.ok(unmatchedDisc, 'unmatched invoice discrepancy expected');
  mark('Unmatched invoice discrepancy detected');

  const archiveSupplier = expectOk(await userA.agent.post('/api/v1/suppliers').send({ name: 'E2E Supplier Archive' }), 'archive supplier create', 201).supplier;
  expectOk(await userA.agent.delete(`/api/v1/suppliers/${archiveSupplier._id}`), 'archive supplier');
  const archived = expectOk(await userA.agent.get(`/api/v1/suppliers/${archiveSupplier._id}`), 'archived supplier get').supplier;
  assert.equal(archived.isActive, false, 'archived supplier should be inactive');
  const archivedUse = await userA.agent.post('/api/v1/purchase-orders').send({
    poNumber: `E2E-PO-ARCH-${stamp}`, supplierId: archiveSupplier._id, orderDate, expectedDeliveryDate, status: 'OPEN',
    items: [{ description: 'X', quantity: 1, unitPriceMinor: 100, taxRate: 0 }],
  });
  expectStatus(archivedUse, 422, 'archived supplier cannot be used');
  assert.equal(archivedUse.body?.errors?.[0]?.field, 'supplierId', 'archived supplier should flag supplierId');
  mark('Supplier archive behaviour verified');

  const headerRes = await userA.agent.get('/api/v1/dashboard/overview');
  expectStatus(headerRes, 200, 'header check response');
  assert.ok(headerRes.headers['x-content-type-options'], 'x-content-type-options header missing');
  assert.ok((headerRes.headers['x-dns-prefetch-control'] || headerRes.headers['x-frame-options'] || headerRes.headers['content-security-policy'] !== undefined), 'helmet headers missing');
  mark('Helmet security headers present (rate-limit runtime skipped in test env by design)');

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
