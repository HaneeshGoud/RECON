import { Delivery } from '../models/Delivery.js';
import { PurchaseOrder } from '../models/PurchaseOrder.js';
import { ApiError } from '../utils/ApiError.js';
import { assertObjectId, findOwned } from '../utils/ownership.js';
import { parsePagination, buildPaginationMeta } from '../utils/pagination.js';
import { escapeRegex } from '../utils/query.js';

async function resolveOrder(ownerId, orderId) {
  const order = await findOwned(PurchaseOrder, ownerId, orderId, 'Purchase order');
  if (order.status === 'CANCELLED') throw ApiError.conflict('Cannot record deliveries against a cancelled purchase order');
  return order;
}

function assertLineItemsBelongToOrder(order, items) {
  const validIds = new Set(order.items.map((item) => String(item.lineItemId)));
  const invalid = items.find((item) => !validIds.has(String(item.poLineItemId)));
  if (invalid) {
    throw ApiError.validation('Delivery line item does not belong to this purchase order', [
      { field: 'items.poLineItemId', message: 'Invalid purchase order line item' },
    ]);
  }
}

export async function listDeliveries(ownerId, query) {
  const filter = { ownerId };
  if (query.purchaseOrderId) {
    assertObjectId(query.purchaseOrderId, 'Purchase order');
    filter.purchaseOrderId = query.purchaseOrderId;
  }
  if (query.search) filter.deliveryNumber = { $regex: escapeRegex(query.search), $options: 'i' };

  const { page, limit, skip, sort } = parsePagination(query, ['createdAt', 'deliveryDate', 'deliveryNumber']);
  const [items, total] = await Promise.all([
    Delivery.find(filter).sort(sort).skip(skip).limit(limit).lean(),
    Delivery.countDocuments(filter),
  ]);
  return { items, meta: buildPaginationMeta(total, page, limit) };
}

export async function createDelivery(ownerId, data) {
  const order = await resolveOrder(ownerId, data.purchaseOrderId);
  assertLineItemsBelongToOrder(order, data.items);
  const delivery = await Delivery.create({ ...data, ownerId });
  order.reconciliationStale = true;
  await order.save();
  return delivery;
}

export async function getDelivery(ownerId, id) {
  return findOwned(Delivery, ownerId, id, 'Delivery');
}

export async function updateDelivery(ownerId, id, data, actorId) {
  const delivery = await findOwned(Delivery, ownerId, id, 'Delivery');
  const previousOrderId = String(delivery.purchaseOrderId);
  const order = await resolveOrder(ownerId, data.purchaseOrderId);
  assertLineItemsBelongToOrder(order, data.items);

  delivery.revisions.push({
    correctedAt: new Date(),
    correctedBy: actorId,
    fromItems: delivery.items.map((item) => (item.toObject ? item.toObject() : item)),
  });
  Object.assign(delivery, data);
  await delivery.save();

  order.reconciliationStale = true;
  await order.save();
  if (previousOrderId !== String(order._id)) {
    await PurchaseOrder.updateOne({ _id: previousOrderId, ownerId }, { $set: { reconciliationStale: true } });
  }
  return delivery;
}
