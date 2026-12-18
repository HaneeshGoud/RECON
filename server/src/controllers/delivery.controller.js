import { asyncHandler } from '../utils/asyncHandler.js';
import { sendSuccess } from '../utils/ApiResponse.js';
import { logActivity } from '../services/activity.service.js';
import * as deliveryService from '../services/delivery.service.js';

const actor = (req) => ({ ownerId: req.user.id, actorId: req.user.id });

export const list = asyncHandler(async (req, res) => {
  const result = await deliveryService.listDeliveries(req.user.id, req.query);
  sendSuccess(res, { message: 'Deliveries retrieved', data: result.items, meta: result.meta });
});

export const create = asyncHandler(async (req, res) => {
  const delivery = await deliveryService.createDelivery(req.user.id, req.body);
  await logActivity({
    ...actor(req),
    action: 'DELIVERY_RECORDED',
    entityType: 'Delivery',
    entityId: delivery.id,
    description: `Delivery ${delivery.deliveryNumber} was recorded`,
  });
  sendSuccess(res, { statusCode: 201, message: 'Delivery recorded successfully', data: { delivery } });
});

export const getOne = asyncHandler(async (req, res) => {
  const delivery = await deliveryService.getDelivery(req.user.id, req.params.id);
  sendSuccess(res, { message: 'Delivery retrieved', data: { delivery } });
});

export const update = asyncHandler(async (req, res) => {
  const delivery = await deliveryService.updateDelivery(req.user.id, req.params.id, req.body, req.user.id);
  await logActivity({
    ...actor(req),
    action: 'DELIVERY_CORRECTED',
    entityType: 'Delivery',
    entityId: delivery.id,
    description: `Delivery ${delivery.deliveryNumber} was corrected`,
  });
  sendSuccess(res, { message: 'Delivery corrected successfully', data: { delivery } });
});
