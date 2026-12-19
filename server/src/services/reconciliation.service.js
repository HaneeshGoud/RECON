import crypto from 'node:crypto';
import { PurchaseOrder } from '../models/PurchaseOrder.js';
import { Delivery } from '../models/Delivery.js';
import { Invoice } from '../models/Invoice.js';
import { Discrepancy } from '../models/Discrepancy.js';
import { ApiError } from '../utils/ApiError.js';
import { assertObjectId, findOwned } from '../utils/ownership.js';
import { computeDocumentTotals } from '../utils/money.js';
import { parsePagination, buildPaginationMeta } from '../utils/pagination.js';
import { escapeRegex } from '../utils/query.js';
import { logActivity } from './activity.service.js';

export const DISCREPANCY_TYPES = [
  'SHORT_DELIVERY',
  'OVER_INVOICING',
  'UNDER_INVOICING',
  'PRICE_MISMATCH',
  'INVOICE_TOTAL_MISMATCH',
  'UNMATCHED_INVOICE',
];

const identifier = (value) => {
  const raw = value?._id ?? value?.id ?? value;
  if (raw === null || raw === undefined) return null;
  const text = String(raw);
  return text === 'null' || text === 'undefined' ? null : text;
};

export function buildFingerprint(ownerId, type, parts = []) {
  const source = [String(ownerId), type, ...parts.map((part) => identifier(part))].join('|');
  return crypto.createHash('sha256').update(source).digest('hex');
}

export function severityFromImpact(financialImpactMinor) {
  if (financialImpactMinor >= 100000) return 'HIGH';
  if (financialImpactMinor >= 10000) return 'MEDIUM';
  return 'LOW';
}

function makeDiscrepancy({ ownerId, purchaseOrderId, supplierId, currency, type, scope, expectedValue, actualValue, difference, financialImpactMinor, description, invoiceId = null, deliveryId = null }) {
  return {
    fingerprint: buildFingerprint(ownerId, type, scope),
    ownerId: String(ownerId),
    purchaseOrderId: identifier(purchaseOrderId),
    invoiceId,
    deliveryId,
    supplierId: identifier(supplierId),
    type,
    severity: severityFromImpact(financialImpactMinor),
    expectedValue,
    actualValue,
    difference,
    financialImpactMinor,
    currency: currency || 'INR',
    description,
    isActive: true,
  };
}

export function reconcile({ purchaseOrder, deliveries = [], invoices = [], now = new Date() }) {
  const ownerId = purchaseOrder.ownerId;
  const poId = identifier(purchaseOrder);
  const currency = purchaseOrder.currency;
  const discrepancies = [];
  const lineMap = new Map(purchaseOrder.items.map((item) => [String(item.lineItemId), item]));

  const receivedByLine = new Map();
  for (const delivery of deliveries) {
    for (const item of delivery.items || []) {
      const key = String(item.poLineItemId);
      receivedByLine.set(key, (receivedByLine.get(key) || 0) + Number(item.quantity));
    }
  }

  const invoicedByLine = new Map();
  for (const invoice of invoices) {
    for (const item of invoice.items || []) {
      if (!item.poLineItemId || !lineMap.has(String(item.poLineItemId))) continue;
      const key = String(item.poLineItemId);
      invoicedByLine.set(key, (invoicedByLine.get(key) || 0) + Number(item.quantity));
    }
  }

  const isOverdue = purchaseOrder.expectedDeliveryDate
    ? new Date(purchaseOrder.expectedDeliveryDate).getTime() < new Date(now).getTime()
    : false;
  const fulfillmentComplete = purchaseOrder.status === 'COMPLETE';
  const isCancelled = purchaseOrder.status === 'CANCELLED';
  let pendingQuantity = 0;

  for (const line of purchaseOrder.items) {
    const key = String(line.lineItemId);
    const ordered = Number(line.quantity);
    const received = receivedByLine.get(key) || 0;
    const invoiced = invoicedByLine.get(key) || 0;
    const unitPriceMinor = Number(line.unitPriceMinor);

    if (ordered > received) pendingQuantity += ordered - received;

    if (ordered > received && !isCancelled && (fulfillmentComplete || isOverdue)) {
      const difference = ordered - received;
      discrepancies.push(
        makeDiscrepancy({
          ownerId,
          purchaseOrderId: poId,
          supplierId: purchaseOrder.supplierId,
          currency,
          type: 'SHORT_DELIVERY',
          scope: [poId, key],
          expectedValue: ordered,
          actualValue: received,
          difference,
          financialImpactMinor: difference * unitPriceMinor,
          description: `Ordered ${ordered} units of ${line.description} but received ${received} for a completed or overdue order.`,
        }),
      );
    }

    if (invoiced > 0 && invoiced !== received) {
      const overInvoiced = invoiced > received;
      const difference = Math.abs(invoiced - received);
      discrepancies.push(
        makeDiscrepancy({
          ownerId,
          purchaseOrderId: poId,
          supplierId: purchaseOrder.supplierId,
          currency,
          type: overInvoiced ? 'OVER_INVOICING' : 'UNDER_INVOICING',
          scope: [poId, key],
          expectedValue: received,
          actualValue: invoiced,
          difference,
          financialImpactMinor: difference * unitPriceMinor,
          description: overInvoiced
            ? `${difference} units of ${line.description} were invoiced but not received.`
            : `${difference} units of ${line.description} were received but not invoiced.`,
        }),
      );
    }

    for (const invoice of invoices) {
      for (const item of invoice.items || []) {
        if (String(item.poLineItemId || '') !== key) continue;
        const invoicePrice = Number(item.unitPriceMinor);
        if (invoicePrice !== unitPriceMinor) {
          const difference = Math.abs(invoicePrice - unitPriceMinor);
          const direction = invoicePrice > unitPriceMinor ? 'more' : 'less';
          discrepancies.push(
            makeDiscrepancy({
              ownerId,
              purchaseOrderId: poId,
              supplierId: purchaseOrder.supplierId,
              currency,
              type: 'PRICE_MISMATCH',
              scope: [poId, identifier(invoice), key],
              expectedValue: unitPriceMinor,
              actualValue: invoicePrice,
              difference,
              financialImpactMinor: difference * Number(item.quantity),
              description: `Invoice ${invoice.invoiceNumber} charges ${difference} paise ${direction} per unit than the purchase order for ${line.description}.`,
              invoiceId: identifier(invoice),
            }),
          );
        }
      }
    }
  }

  for (const invoice of invoices) {
    const calculatedTotal = computeDocumentTotals(invoice.items).totalMinor;
    const submittedTotal = Number(invoice.submittedTotalMinor);
    if (submittedTotal !== calculatedTotal) {
      const difference = Math.abs(submittedTotal - calculatedTotal);
      discrepancies.push(
        makeDiscrepancy({
          ownerId,
          purchaseOrderId: poId,
          supplierId: purchaseOrder.supplierId,
          currency,
          type: 'INVOICE_TOTAL_MISMATCH',
          scope: [identifier(invoice)],
          expectedValue: calculatedTotal,
          actualValue: submittedTotal,
          difference,
          financialImpactMinor: difference,
          description: `Invoice ${invoice.invoiceNumber} total does not match its line items.`,
          invoiceId: identifier(invoice),
        }),
      );
    }
  }

  const financialExposureMinor = discrepancies.reduce(
    (total, item) => total + item.financialImpactMinor,
    0,
  );

  return {
    discrepancies,
    summary: {
      purchaseOrdersChecked: 1,
      deliveryCount: deliveries.length,
      invoiceCount: invoices.length,
      pendingQuantity,
      discrepanciesFound: discrepancies.length,
      financialExposureMinor,
      currency: currency || 'INR',
    },
  };
}

export function reconcileUnmatchedInvoices({ invoices = [], ownerId }) {
  return invoices.map((invoice) => {
    const calculatedTotal = computeDocumentTotals(invoice.items).totalMinor;
    return makeDiscrepancy({
      ownerId,
      purchaseOrderId: null,
      supplierId: invoice.supplierId,
      currency: invoice.currency,
      type: 'UNMATCHED_INVOICE',
      scope: [identifier(invoice)],
      expectedValue: 1,
      actualValue: 0,
      difference: 1,
      financialImpactMinor: calculatedTotal,
      description: `Invoice ${invoice.invoiceNumber} does not reference a valid purchase order.`,
      invoiceId: identifier(invoice),
    });
  });
}

const changedFields = ['expectedValue', 'actualValue', 'difference', 'financialImpactMinor', 'severity'];

async function persistDiscrepancies(ownerId, discrepancies, now, actorId) {
  for (const item of discrepancies) {
    const existing = await Discrepancy.findOne({ ownerId, fingerprint: item.fingerprint });
    if (!existing) {
      await Discrepancy.create({
        ...item,
        status: 'OPEN',
        notes: [],
        firstDetectedAt: now,
        lastCheckedAt: now,
        version: 1,
      });
      continue;
    }

    const changed = changedFields.some((field) => existing[field] !== item[field]);
    const update = {
      $set: { ...item, isActive: true, lastCheckedAt: now },
      $inc: { version: 1 },
    };
    if (changed && existing.status === 'RESOLVED') {
      update.$set.status = 'OPEN';
      update.$set.resolvedAt = null;
    }
    await Discrepancy.updateOne({ _id: existing._id, ownerId }, update);

    if (changed) {
      await Discrepancy.updateOne(
        { _id: existing._id, ownerId },
        {
          $push: {
            notes: {
              text: `Recalculated: expected ${item.expectedValue}, actual ${item.actualValue}, impact ${item.financialImpactMinor} paise.`,
              authorId: actorId,
              authorType: 'SYSTEM',
              createdAt: now,
            },
          },
        },
      );
    }
  }
}

async function deactivateMissing(ownerId, activeItems, now, scope = {}) {
  const inactive = await Discrepancy.find({
    ownerId,
    isActive: true,
    fingerprint: { $nin: activeItems.map((item) => item.fingerprint) },
    ...scope,
  }).select('_id status');
  if (!inactive.length) return;

  const ids = inactive.map((item) => item._id);
  await Discrepancy.updateMany(
    { _id: { $in: ids }, ownerId },
    {
      $set: { isActive: false, lastCheckedAt: now },
      $push: {
        notes: {
          text: 'Discrepancy is no longer detected and was closed automatically.',
          authorType: 'SYSTEM',
          createdAt: now,
        },
      },
    },
  );
  await Discrepancy.updateMany(
    { _id: { $in: ids }, ownerId, status: { $in: ['OPEN', 'INVESTIGATING'] } },
    { $set: { status: 'RESOLVED', resolvedAt: now } },
  );
}

async function fetchPersisted(ownerId, discrepancies) {
  if (!discrepancies.length) return [];
  return Discrepancy.find({
    ownerId,
    fingerprint: { $in: discrepancies.map((item) => item.fingerprint) },
  })
    .sort({ createdAt: -1 })
    .lean();
}

export async function runReconciliation(ownerId, actorId, { purchaseOrderId = null, now = new Date() } = {}) {
  if (purchaseOrderId) {
    const order = await findOwned(PurchaseOrder, ownerId, purchaseOrderId, 'Purchase order');
    const [deliveries, invoices] = await Promise.all([
      Delivery.find({ ownerId, purchaseOrderId: order._id }).lean(),
      Invoice.find({ ownerId, purchaseOrderId: order._id }).lean(),
    ]);
    const result = reconcile({ purchaseOrder: order, deliveries, invoices, now });
    await persistDiscrepancies(ownerId, result.discrepancies, now, actorId);
    await deactivateMissing(ownerId, result.discrepancies, now, { purchaseOrderId: order._id });
    order.reconciliationStale = false;
    order.lastReconciledAt = now;
    await order.save();
    await logActivity({
      ownerId,
      actorId,
      action: 'RECONCILIATION_RUN',
      entityType: 'PurchaseOrder',
      entityId: order._id,
      description: `Reconciliation completed for purchase order ${order.poNumber}`,
      metadata: result.summary,
    });
    return { summary: result.summary, discrepancies: await fetchPersisted(ownerId, result.discrepancies) };
  }

  const [orders, deliveries, invoices] = await Promise.all([
    PurchaseOrder.find({ ownerId }).lean(),
    Delivery.find({ ownerId }).lean(),
    Invoice.find({ ownerId }).lean(),
  ]);

  const validOrderIds = new Set(orders.map((order) => String(order._id)));
  const allDiscrepancies = [];
  const summaries = [];

  for (const order of orders) {
    const orderInvoices = invoices.filter((invoice) => String(invoice.purchaseOrderId || '') === String(order._id));
    const orderDeliveries = deliveries.filter((delivery) => String(delivery.purchaseOrderId) === String(order._id));
    const result = reconcile({ purchaseOrder: order, deliveries: orderDeliveries, invoices: orderInvoices, now });
    allDiscrepancies.push(...result.discrepancies);
    summaries.push(result.summary);
  }

  const unmatched = invoices.filter(
    (invoice) => !invoice.purchaseOrderId || !validOrderIds.has(String(invoice.purchaseOrderId)),
  );
  allDiscrepancies.push(...reconcileUnmatchedInvoices({ invoices: unmatched, ownerId }));

  await persistDiscrepancies(ownerId, allDiscrepancies, now, actorId);
  await deactivateMissing(ownerId, allDiscrepancies, now);
  await PurchaseOrder.updateMany({ ownerId }, { $set: { reconciliationStale: false, lastReconciledAt: now } });
  await logActivity({
    ownerId,
    actorId,
    action: 'RECONCILIATION_RUN',
    entityType: 'Reconciliation',
    description: `Full reconciliation completed across ${orders.length} purchase orders`,
    metadata: {
      purchaseOrdersChecked: orders.length,
      discrepanciesFound: allDiscrepancies.length,
    },
  });

  const summary = {
    purchaseOrdersChecked: orders.length,
    deliveryCount: deliveries.length,
    invoiceCount: invoices.length,
    pendingQuantity: summaries.reduce((total, item) => total + item.pendingQuantity, 0),
    discrepanciesFound: allDiscrepancies.length,
    financialExposureMinor: allDiscrepancies.reduce((total, item) => total + item.financialImpactMinor, 0),
    currency: 'INR',
    completedAt: now,
  };
  return { summary, discrepancies: await fetchPersisted(ownerId, allDiscrepancies) };
}

export async function listDiscrepancies(ownerId, query) {
  const filter = { ownerId };
  if (query.status) filter.status = query.status;
  if (query.type) filter.type = query.type;
  if (query.severity) filter.severity = query.severity;
  if (query.isActive === 'true' || query.isActive === 'false') {
    filter.isActive = query.isActive === 'true';
  }
  if (query.purchaseOrderId) {
    assertObjectId(query.purchaseOrderId, 'Purchase order');
    filter.purchaseOrderId = query.purchaseOrderId;
  }
  if (query.search) filter.description = { $regex: escapeRegex(query.search), $options: 'i' };

  const { page, limit, skip, sort } = parsePagination(query, [
    'createdAt',
    'severity',
    'status',
    'financialImpactMinor',
  ]);
  const [items, total] = await Promise.all([
    Discrepancy.find(filter).sort(sort).skip(skip).limit(limit).lean(),
    Discrepancy.countDocuments(filter),
  ]);
  return { items, meta: buildPaginationMeta(total, page, limit) };
}

export async function getDiscrepancy(ownerId, id) {
  return findOwned(Discrepancy, ownerId, id, 'Discrepancy');
}

export async function updateDiscrepancyStatus(ownerId, id, status, actorId) {
  if (!['OPEN', 'INVESTIGATING', 'RESOLVED'].includes(status)) {
    throw ApiError.validation('Invalid discrepancy status', [{ field: 'status', message: 'Invalid status' }]);
  }
  const discrepancy = await findOwned(Discrepancy, ownerId, id, 'Discrepancy');
  discrepancy.status = status;
  discrepancy.resolvedAt = status === 'RESOLVED' ? new Date() : null;
  discrepancy.notes.push({
    text: `Status changed to ${status}`,
    authorId: actorId,
    authorType: 'USER',
    createdAt: new Date(),
  });
  await discrepancy.save();
  return discrepancy;
}

export async function addDiscrepancyNote(ownerId, id, text, actorId) {
  const trimmed = String(text || '').trim();
  if (!trimmed || trimmed.length > 2000) {
    throw ApiError.validation('Note must be between 1 and 2000 characters', [{ field: 'text', message: 'Invalid note' }]);
  }
  const discrepancy = await findOwned(Discrepancy, ownerId, id, 'Discrepancy');
  discrepancy.notes.push({ text: trimmed, authorId: actorId, authorType: 'USER', createdAt: new Date() });
  await discrepancy.save();
  await logActivity({
    ownerId,
    actorId,
    action: 'DISCREPANCY_NOTE_ADDED',
    entityType: 'Discrepancy',
    entityId: discrepancy._id,
    description: `Investigation note added to ${discrepancy.type}`,
  });
  return discrepancy;
}
