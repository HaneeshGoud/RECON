import assert from 'node:assert/strict';
import crypto from 'node:crypto';

const e2eUri = process.env.E2E_MONGODB_URI;

if (!e2eUri) {
  console.error('[e2e] E2E_MONGODB_URI is required. Use a dedicated Atlas database with e2e or test in its name.');
  process.exit(1);
}

let dbName = '';
try {
  dbName = decodeURIComponent(new URL(e2eUri).pathname.replace(/^\//, '').split('?')[0]);
} catch {
  console.error('[e2e] E2E_MONGODB_URI is not a valid MongoDB connection string.');
  process.exit(1);
}

if (!/e2e|test/i.test(dbName)) {
  console.error('[e2e] Refusing to run: the database name must contain "e2e" or "test".');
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

function expectOk(response, label, expectedStatus = 200) {
  assert.equal(
    response.status,
    expectedStatus,
    `${label}: expected HTTP ${expectedStatus}, received ${response.status}: ${JSON.stringify(response.body)}`,
  );
  assert.equal(response.body.success, true, `${label}: response success was false`);
  return response.body.data;
}

async function expectNotFound(response, label) {
  assert.equal(response.status, 404, `${label}: expected HTTP 404, received ${response.status}`);
  assert.equal(response.body.success, false, `${label}: expected an error response`);
}

async function registerAgent(name, email) {
  const agent = request.agent(app);
  const data = expectOk(
    await agent.post('/api/v1/auth/register').send({ name, email, password: 'E2ePass123' }),
    `${name} registration`,
    201,
  );
  ownerIds.push(data.user.id);
  return { agent, user: data.user };
}

async function createSupplier(agent, name) {
  return expectOk(await agent.post('/api/v1/suppliers').send({ name }), `${name} supplier`, 201).supplier;
}

async function createPurchaseOrder(agent, supplierId, poNumber, items, status = 'COMPLETE') {
  const now = new Date();
  const tomorrow = new Date(now.getTime() + 24 * 60 * 60 * 1000);
  const payload = {
    poNumber,
    supplierId,
    orderDate: now.toISOString(),
    expectedDeliveryDate: tomorrow.toISOString(),
    status,
    items,
  };
  return expectOk(await agent.post('/api/v1/purchase-orders').send(payload), `${poNumber} purchase order`, 201).purchaseOrder;
}

async function createInvoice(agent, payload, label) {
  return expectOk(await agent.post('/api/v1/invoices').send(payload), `${label} invoice`, 201).invoice;
}

async function cleanup() {
  if (!ownerIds.length) return;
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
  await connectDatabase();
  connected = true;
  console.log(`[e2e] connected to test database "${dbName}"`);

  const stamp = Date.now();
  const userA = await registerAgent('E2E Owner A', `e2e-a-${stamp}@example.com`);
  const userB = await registerAgent('E2E Owner B', `e2e-b-${stamp}@example.com`);

  const supplierA = await createSupplier(userA.agent, 'E2E Supplier A');
  const supplierB = await createSupplier(userB.agent, 'E2E Supplier B');

  const po = await createPurchaseOrder(userA.agent, supplierA._id, `E2E-PO-A-${stamp}`, [
    { description: 'Widget A', sku: 'WA-1', quantity: 10, unitPriceMinor: 100000, taxRate: 0 },
    { description: 'Widget B', sku: 'WB-1', quantity: 5, unitPriceMinor: 50000, taxRate: 0 },
  ]);
  const [lineA, lineB] = po.items;

  const poB = await createPurchaseOrder(userB.agent, supplierB._id, `E2E-PO-B-${stamp}`, [
    { description: 'Other Widget', quantity: 1, unitPriceMinor: 1000, taxRate: 0 },
  ]);

  const delivery = expectOk(
    await userA.agent.post('/api/v1/deliveries').send({
      deliveryNumber: `E2E-DN-${stamp}`,
      purchaseOrderId: po._id,
      deliveryDate: new Date().toISOString(),
      items: [
        { poLineItemId: lineA.lineItemId, description: 'Widget A', quantity: 8 },
        { poLineItemId: lineB.lineItemId, description: 'Widget B', quantity: 5 },
      ],
    }),
    'delivery',
    201,
  ).delivery;

  const invoiceItems = [
    { poLineItemId: lineA.lineItemId, description: 'Widget A', quantity: 10, unitPriceMinor: 120000, taxRate: 0 },
    { poLineItemId: lineB.lineItemId, description: 'Widget B', quantity: 5, unitPriceMinor: 50000, taxRate: 0 },
  ];
  const invoiceTotal = computeDocumentTotals(invoiceItems).totalMinor;
  const invoice = await createInvoice(userA.agent, {
    invoiceNumber: `E2E-INV-${stamp}`,
    supplierId: supplierA._id,
    purchaseOrderId: po._id,
    invoiceDate: new Date().toISOString(),
    submittedTotalMinor: invoiceTotal + 1,
    items: invoiceItems,
  }, 'matched');

  const unmatchedItems = [{ description: 'Unmatched service', quantity: 1, unitPriceMinor: 25000, taxRate: 0 }];
  const unmatchedInvoice = await createInvoice(userA.agent, {
    invoiceNumber: `E2E-UNMATCHED-${stamp}`,
    supplierId: supplierA._id,
    invoiceDate: new Date().toISOString(),
    submittedTotalMinor: computeDocumentTotals(unmatchedItems).totalMinor,
    items: unmatchedItems,
  }, 'unmatched');

  assert.ok(delivery._id && invoice._id && unmatchedInvoice._id, 'created record identifiers are missing');
  console.log('[e2e] records created');

  await expectNotFound(userA.agent.get(`/api/v1/suppliers/${supplierB._id}`), 'cross-owner supplier read');
  await expectNotFound(userB.agent.get(`/api/v1/suppliers/${supplierA._id}`), 'reverse cross-owner supplier read');
  await expectNotFound(userA.agent.get(`/api/v1/purchase-orders/${poB._id}`), 'cross-owner purchase order read');
  console.log('[e2e] strict owner isolation verified');

  const firstRun = expectOk(await userA.agent.post('/api/v1/reconciliation/run').send({}), 'initial reconciliation');
  const expectedTypes = [
    'SHORT_DELIVERY',
    'OVER_INVOICING',
    'PRICE_MISMATCH',
    'INVOICE_TOTAL_MISMATCH',
    'UNMATCHED_INVOICE',
  ];
  const detectedTypes = new Set(firstRun.discrepancies.map((item) => item.type));
  for (const type of expectedTypes) {
    assert.ok(detectedTypes.has(type), `expected discrepancy type ${type} was not detected`);
  }

  const shortDelivery = firstRun.discrepancies.find((item) => item.type === 'SHORT_DELIVERY');
  assert.equal(shortDelivery.financialImpactMinor, 200000, 'short delivery impact should be 200000 paise');
  assert.equal(shortDelivery.severity, 'HIGH', 'short delivery severity should be HIGH');
  assert.equal(firstRun.summary.purchaseOrdersChecked, 1);
  assert.equal(firstRun.summary.deliveryCount, 1);
  assert.equal(firstRun.summary.invoiceCount, 2);
  console.log(`[e2e] reconciliation detected ${firstRun.discrepancies.length} discrepancies`);

  const firstIds = sorted(firstRun.discrepancies.map((item) => String(item._id)));
  const firstFingerprints = sorted(firstRun.discrepancies.map((item) => item.fingerprint));
  const secondRun = expectOk(await userA.agent.post('/api/v1/reconciliation/run').send({}), 'repeat reconciliation');
  assert.deepEqual(sorted(secondRun.discrepancies.map((item) => String(item._id))), firstIds, 'rerun created or removed discrepancy records');
  assert.deepEqual(sorted(secondRun.discrepancies.map((item) => item.fingerprint)), firstFingerprints, 'rerun changed discrepancy fingerprints');
  assert.equal(secondRun.summary.discrepanciesFound, firstRun.summary.discrepanciesFound, 'rerun changed discrepancy count');
  console.log('[e2e] reconciliation idempotency verified');

  const targetId = shortDelivery._id;
  const investigating = expectOk(
    await userA.agent.patch(`/api/v1/discrepancies/${targetId}/status`).send({ status: 'INVESTIGATING' }),
    'status change',
  ).discrepancy;
  assert.equal(investigating.status, 'INVESTIGATING');

  const noted = expectOk(
    await userA.agent.post(`/api/v1/discrepancies/${targetId}/notes`).send({ text: 'E2E investigation note' }),
    'investigation note',
    201,
  ).discrepancy;
  assert.ok(noted.notes.some((item) => item.text === 'E2E investigation note'), 'investigation note was not stored');

  expectOk(await userA.agent.post('/api/v1/reconciliation/run').send({}), 'reconciliation after investigation');
  const afterRerun = expectOk(
    await userA.agent.get(`/api/v1/discrepancies/${targetId}`),
    'discrepancy after rerun',
  ).discrepancy;
  assert.equal(afterRerun.status, 'INVESTIGATING', 'rerun should preserve investigation status');
  assert.ok(afterRerun.notes.some((item) => item.text === 'E2E investigation note'), 'rerun should preserve user notes');
  console.log('[e2e] status and notes preservation verified');

  await expectNotFound(userB.agent.get(`/api/v1/discrepancies/${targetId}`), 'cross-owner discrepancy read');
  console.log('[e2e] discrepancy isolation verified');

  const refreshedOrder = expectOk(
    await userA.agent.get(`/api/v1/purchase-orders/${po._id}`),
    'purchase order after reconciliation',
  ).purchaseOrder;
  assert.equal(refreshedOrder.reconciliationStale, false, 'purchase order reconciliation stale flag was not cleared');
  assert.ok(refreshedOrder.lastReconciledAt, 'purchase order lastReconciledAt was not set');

  const overview = expectOk(await userA.agent.get('/api/v1/dashboard/overview'), 'dashboard overview');
  assert.equal(overview.metrics.totalSuppliers, 1);
  assert.equal(overview.metrics.totalPurchaseOrders, 1);
  assert.equal(overview.metrics.totalDeliveries, 1);
  assert.equal(overview.metrics.totalInvoices, 2);
  assert.ok(overview.metrics.financialExposureMinor > 0, 'dashboard exposure should be positive');
  assert.ok(overview.reconciliationHealth.reconciled >= 1, 'dashboard should report reconciled orders');

  const activity = expectOk(await userA.agent.get('/api/v1/activity?limit=100'), 'activity log');
  assert.ok(activity.some((item) => item.action === 'RECONCILIATION_RUN'), 'reconciliation activity was not logged');
  assert.ok(activity.some((item) => item.action === 'DISCREPANCY_NOTE_ADDED'), 'note activity was not logged');
  console.log('[e2e] dashboard and activity verified');

  console.log('[e2e] PASS: all database-backed checks succeeded');
}

try {
  await main();
} catch (error) {
  console.error('[e2e] FAIL:', error.message);
  process.exitCode = 1;
} finally {
  try {
    await cleanup();
  } catch (error) {
    console.error('[e2e] cleanup failed:', error.message);
    process.exitCode = 1;
  }
  if (connected) {
    await disconnectDatabase();
  }
}
