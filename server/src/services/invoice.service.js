import { Invoice } from '../models/Invoice.js';
import { PurchaseOrder } from '../models/PurchaseOrder.js';
import { ApiError } from '../utils/ApiError.js';
import { assertObjectId, findOwned } from '../utils/ownership.js';
import { parsePagination, buildPaginationMeta } from '../utils/pagination.js';
import { escapeRegex } from '../utils/query.js';
import { computeDocumentTotals } from '../utils/money.js';
import { assertOwnedSupplier } from './supplier.service.js';

async function resolveOrder(ownerId, orderId, supplierId) {
  const order = await findOwned(PurchaseOrder, ownerId, orderId, 'Purchase order');
  if (String(order.supplierId) !== String(supplierId)) {
    throw ApiError.validation('Invoice supplier does not match the purchase order supplier', [
      { field: 'supplierId', message: 'Supplier mismatch' },
    ]);
  }
  return order;
}

function assertLineItemsBelongToOrder(order, items) {
  if (!order) return;
  const validIds = new Set(order.items.map((item) => String(item.lineItemId)));
  const invalid = items.find(
    (item) => item.poLineItemId && !validIds.has(String(item.poLineItemId)),
  );
  if (invalid) {
    throw ApiError.validation('Invoice line item does not belong to this purchase order', [
      { field: 'items.poLineItemId', message: 'Invalid purchase order line item' },
    ]);
  }
}

export async function listInvoices(ownerId, query) {
  const filter = { ownerId };
  if (query.supplierId) {
    assertObjectId(query.supplierId, 'Supplier');
    filter.supplierId = query.supplierId;
  }
  if (query.purchaseOrderId) {
    assertObjectId(query.purchaseOrderId, 'Purchase order');
    filter.purchaseOrderId = query.purchaseOrderId;
  }
  if (query.search) filter.invoiceNumber = { $regex: escapeRegex(query.search), $options: 'i' };

  const { page, limit, skip, sort } = parsePagination(query, ['createdAt', 'invoiceDate', 'invoiceNumber']);
  const [items, total] = await Promise.all([
    Invoice.find(filter).sort(sort).skip(skip).limit(limit).lean(),
    Invoice.countDocuments(filter),
  ]);
  return { items, meta: buildPaginationMeta(total, page, limit) };
}

export async function createInvoice(ownerId, data) {
  await assertOwnedSupplier(ownerId, data.supplierId);
  const order = data.purchaseOrderId ? await resolveOrder(ownerId, data.purchaseOrderId, data.supplierId) : null;
  assertLineItemsBelongToOrder(order, data.items);

  const invoice = await Invoice.create({
    ...data,
    ownerId,
    purchaseOrderId: data.purchaseOrderId || undefined,
    ...computeDocumentTotals(data.items),
  });

  if (order) {
    order.reconciliationStale = true;
    await order.save();
  }
  return invoice;
}

export async function getInvoice(ownerId, id) {
  return findOwned(Invoice, ownerId, id, 'Invoice');
}

export async function updateInvoice(ownerId, id, data, actorId) {
  const invoice = await findOwned(Invoice, ownerId, id, 'Invoice');
  const previousOrderId = invoice.purchaseOrderId ? String(invoice.purchaseOrderId) : null;
  await assertOwnedSupplier(ownerId, data.supplierId);
  const order = data.purchaseOrderId ? await resolveOrder(ownerId, data.purchaseOrderId, data.supplierId) : null;
  assertLineItemsBelongToOrder(order, data.items);

  invoice.revisions.push({
    correctedAt: new Date(),
    correctedBy: actorId,
    fromItems: invoice.items.map((item) => (item.toObject ? item.toObject() : item)),
  });
  Object.assign(invoice, data, computeDocumentTotals(data.items));
  invoice.purchaseOrderId = data.purchaseOrderId || undefined;
  await invoice.save();

  if (order) {
    order.reconciliationStale = true;
    await order.save();
  }
  if (previousOrderId && previousOrderId !== (order ? String(order._id) : null)) {
    await PurchaseOrder.updateOne({ _id: previousOrderId, ownerId }, { $set: { reconciliationStale: true } });
  }
  return invoice;
}
