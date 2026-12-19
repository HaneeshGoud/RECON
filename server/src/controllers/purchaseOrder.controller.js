import { asyncHandler } from '../utils/asyncHandler.js';
import { sendSuccess } from '../utils/ApiResponse.js';
import { logActivity } from '../services/activity.service.js';
import * as purchaseOrderService from '../services/purchaseOrder.service.js';

const actor = (req) => ({ ownerId: req.user.id, actorId: req.user.id });

export const list = asyncHandler(async (req, res) => {
  const result = await purchaseOrderService.listPurchaseOrders(req.user.id, req.query);
  sendSuccess(res, { message: 'Purchase orders retrieved', data: result.items, meta: result.meta });
});

export const create = asyncHandler(async (req, res) => {
  const order = await purchaseOrderService.createPurchaseOrder(req.user.id, req.body);
  await logActivity({
    ...actor(req),
    action: 'PURCHASE_ORDER_CREATED',
    entityType: 'PurchaseOrder',
    entityId: order.id,
    description: `Purchase order ${order.poNumber} was created`,
  });
  sendSuccess(res, { statusCode: 201, message: 'Purchase order created successfully', data: { purchaseOrder: order } });
});

export const getOne = asyncHandler(async (req, res) => {
  const order = await purchaseOrderService.getPurchaseOrder(req.user.id, req.params.id);
  sendSuccess(res, { message: 'Purchase order retrieved', data: { purchaseOrder: order } });
});

export const update = asyncHandler(async (req, res) => {
  const order = await purchaseOrderService.updatePurchaseOrder(req.user.id, req.params.id, req.body);
  await logActivity({
    ...actor(req),
    action: 'PURCHASE_ORDER_UPDATED',
    entityType: 'PurchaseOrder',
    entityId: order.id,
    description: `Purchase order ${order.poNumber} was updated and marked for recalculation`,
  });
  sendSuccess(res, { message: 'Purchase order updated successfully', data: { purchaseOrder: order } });
});

export const updateStatus = asyncHandler(async (req, res) => {
  const order = await purchaseOrderService.changePurchaseOrderStatus(req.user.id, req.params.id, req.body.status);
  await logActivity({
    ...actor(req),
    action: 'PURCHASE_ORDER_STATUS_CHANGED',
    entityType: 'PurchaseOrder',
    entityId: order.id,
    description: `Purchase order ${order.poNumber} status changed to ${order.status}`,
  });
  sendSuccess(res, { message: 'Purchase order status updated successfully', data: { purchaseOrder: order } });
});

export const getRelated = asyncHandler(async (req, res) => {
  const related = await purchaseOrderService.getPurchaseOrderRelated(req.user.id, req.params.id);
  sendSuccess(res, { message: 'Related records retrieved', data: related });
});
