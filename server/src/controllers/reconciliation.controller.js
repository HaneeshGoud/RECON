import { asyncHandler } from '../utils/asyncHandler.js';
import { sendSuccess } from '../utils/ApiResponse.js';
import { runReconciliation } from '../services/reconciliation.service.js';

export const runAll = asyncHandler(async (req, res) => {
  const result = await runReconciliation(req.user.id, req.user.id);
  sendSuccess(res, { message: 'Reconciliation completed', data: result });
});

export const runForPurchaseOrder = asyncHandler(async (req, res) => {
  const result = await runReconciliation(req.user.id, req.user.id, {
    purchaseOrderId: req.params.purchaseOrderId,
  });
  sendSuccess(res, { message: 'Purchase order reconciled', data: result });
});
