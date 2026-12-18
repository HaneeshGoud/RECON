import { asyncHandler } from '../utils/asyncHandler.js';
import { sendSuccess } from '../utils/ApiResponse.js';
import { logActivity } from '../services/activity.service.js';
import * as reconciliationService from '../services/reconciliation.service.js';

export const list = asyncHandler(async (req, res) => {
  const result = await reconciliationService.listDiscrepancies(req.user.id, req.query);
  sendSuccess(res, { message: 'Discrepancies retrieved', data: result.items, meta: result.meta });
});

export const getOne = asyncHandler(async (req, res) => {
  const discrepancy = await reconciliationService.getDiscrepancy(req.user.id, req.params.id);
  sendSuccess(res, { message: 'Discrepancy retrieved', data: { discrepancy } });
});

export const updateStatus = asyncHandler(async (req, res) => {
  const discrepancy = await reconciliationService.updateDiscrepancyStatus(
    req.user.id,
    req.params.id,
    req.body.status,
    req.user.id,
  );
  await logActivity({
    ownerId: req.user.id,
    actorId: req.user.id,
    action: 'DISCREPANCY_STATUS_CHANGED',
    entityType: 'Discrepancy',
    entityId: discrepancy._id,
    description: `Discrepancy marked ${req.body.status}`,
  });
  sendSuccess(res, { message: 'Discrepancy status updated', data: { discrepancy } });
});

export const addNote = asyncHandler(async (req, res) => {
  const discrepancy = await reconciliationService.addDiscrepancyNote(
    req.user.id,
    req.params.id,
    req.body.text,
    req.user.id,
  );
  sendSuccess(res, { statusCode: 201, message: 'Investigation note added', data: { discrepancy } });
});
