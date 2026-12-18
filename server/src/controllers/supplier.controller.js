import { asyncHandler } from '../utils/asyncHandler.js';
import { sendSuccess } from '../utils/ApiResponse.js';
import { logActivity } from '../services/activity.service.js';
import * as supplierService from '../services/supplier.service.js';

const actor = (req) => ({ ownerId: req.user.id, actorId: req.user.id });

export const list = asyncHandler(async (req, res) => {
  const result = await supplierService.listSuppliers(req.user.id, req.query);
  sendSuccess(res, { message: 'Suppliers retrieved', data: result.items, meta: result.meta });
});

export const create = asyncHandler(async (req, res) => {
  const supplier = await supplierService.createSupplier(req.user.id, req.body);
  await logActivity({
    ...actor(req),
    action: 'SUPPLIER_CREATED',
    entityType: 'Supplier',
    entityId: supplier.id,
    description: `Supplier ${supplier.name} was created`,
  });
  sendSuccess(res, { statusCode: 201, message: 'Supplier created successfully', data: { supplier } });
});

export const getOne = asyncHandler(async (req, res) => {
  const supplier = await supplierService.getSupplier(req.user.id, req.params.id);
  sendSuccess(res, { message: 'Supplier retrieved', data: { supplier } });
});

export const update = asyncHandler(async (req, res) => {
  const supplier = await supplierService.updateSupplier(req.user.id, req.params.id, req.body);
  await logActivity({
    ...actor(req),
    action: 'SUPPLIER_UPDATED',
    entityType: 'Supplier',
    entityId: supplier.id,
    description: `Supplier ${supplier.name} was updated`,
  });
  sendSuccess(res, { message: 'Supplier updated successfully', data: { supplier } });
});

export const archive = asyncHandler(async (req, res) => {
  const supplier = await supplierService.archiveSupplier(req.user.id, req.params.id);
  await logActivity({
    ...actor(req),
    action: 'SUPPLIER_ARCHIVED',
    entityType: 'Supplier',
    entityId: supplier.id,
    description: `Supplier ${supplier.name} was archived`,
  });
  sendSuccess(res, { message: 'Supplier archived successfully', data: { supplier } });
});
