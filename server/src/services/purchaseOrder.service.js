import { PurchaseOrder } from '../models/PurchaseOrder.js';
import { Delivery } from '../models/Delivery.js';
import { Invoice } from '../models/Invoice.js';
import { Discrepancy } from '../models/Discrepancy.js';
import { ApiError } from '../utils/ApiError.js';
import { assertObjectId, findOwned } from '../utils/ownership.js';
import { parsePagination, buildPaginationMeta } from '../utils/pagination.js';
import { escapeRegex } from '../utils/query.js';
import { computeDocumentTotals } from '../utils/money.js';
import { assertOwnedSupplier } from './supplier.service.js';

export async function listPurchaseOrders(ownerId, query) {
  const filter = { ownerId };
  if (query.supplierId) {
    assertObjectId(query.supplierId, 'Supplier');
    filter.supplierId = query.supplierId;
  }
  if (query.status) filter.status = query.status;
  if (query.search) filter.poNumber = { $regex: escapeRegex(query.search), $options: 'i' };

  const { page, limit, skip, sort } = parsePagination(query, ['createdAt', 'orderDate', 'poNumber']);
  const [items, total] = await Promise.all([
    PurchaseOrder.find(filter).sort(sort).skip(skip).limit(limit).lean(),
    PurchaseOrder.countDocuments(filter),
  ]);
  return { items, meta: buildPaginationMeta(total, page, limit) };
}

export async function createPurchaseOrder(ownerId, data) {
  await assertOwnedSupplier(ownerId, data.supplierId);
  if (data.status && data.status !== 'OPEN') {
    throw ApiError.validation('New purchase orders must start as OPEN', [
      { field: 'status', message: 'New purchase orders must start as OPEN' },
    ]);
  }
  const totals = computeDocumentTotals(data.items);
  return PurchaseOrder.create({ ...data, ownerId, status: 'OPEN', ...totals, reconciliationStale: false });
}

export async function getPurchaseOrder(ownerId, id) {
  return findOwned(PurchaseOrder, ownerId, id, 'Purchase order');
}

export async function updatePurchaseOrder(ownerId, id, data) {
  const order = await findOwned(PurchaseOrder, ownerId, id, 'Purchase order');
  if (order.status !== 'OPEN') {
    throw ApiError.conflict('Only open purchase orders can be edited');
  }
  if (data.status && data.status !== 'OPEN') {
    throw ApiError.validation('Purchase order status must be changed using the status action', [
      { field: 'status', message: 'Use the status action for COMPLETE or CANCELLED' },
    ]);
  }
  if (data.supplierId && data.supplierId !== String(order.supplierId)) {
    await assertOwnedSupplier(ownerId, data.supplierId);
  }

  Object.assign(order, data);
  Object.assign(order, computeDocumentTotals(order.items));
  order.reconciliationStale = true;
  await order.save();
  return order;
}

export async function changePurchaseOrderStatus(ownerId, id, status) {
  const order = await findOwned(PurchaseOrder, ownerId, id, 'Purchase order');
  if (order.status !== 'OPEN') {
    throw ApiError.conflict('Only open purchase orders can change status');
  }
  if (!['COMPLETE', 'CANCELLED'].includes(status)) {
    throw ApiError.validation('Invalid purchase order status', [{ field: 'status', message: 'Invalid status' }]);
  }
  if (order.status === status) return order;
  order.status = status;
  order.reconciliationStale = true;
  await order.save();
  return order;
}

export async function getPurchaseOrderRelated(ownerId, id) {
  await findOwned(PurchaseOrder, ownerId, id, 'Purchase order');
  const filter = { ownerId, purchaseOrderId: id };
  const [deliveries, invoices, discrepancies] = await Promise.all([
    Delivery.find(filter).sort({ deliveryDate: -1 }).lean(),
    Invoice.find(filter).sort({ invoiceDate: -1 }).lean(),
    Discrepancy.find({ ...filter, isActive: true }).sort({ createdAt: -1 }).lean(),
  ]);
  return { deliveries, invoices, discrepancies };
}
