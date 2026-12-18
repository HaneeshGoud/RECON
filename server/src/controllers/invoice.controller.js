import { asyncHandler } from '../utils/asyncHandler.js';
import { sendSuccess } from '../utils/ApiResponse.js';
import { logActivity } from '../services/activity.service.js';
import * as invoiceService from '../services/invoice.service.js';

const actor = (req) => ({ ownerId: req.user.id, actorId: req.user.id });

export const list = asyncHandler(async (req, res) => {
  const result = await invoiceService.listInvoices(req.user.id, req.query);
  sendSuccess(res, { message: 'Invoices retrieved', data: result.items, meta: result.meta });
});

export const create = asyncHandler(async (req, res) => {
  const invoice = await invoiceService.createInvoice(req.user.id, req.body);
  await logActivity({
    ...actor(req),
    action: 'INVOICE_RECORDED',
    entityType: 'Invoice',
    entityId: invoice.id,
    description: `Invoice ${invoice.invoiceNumber} was recorded`,
  });
  sendSuccess(res, { statusCode: 201, message: 'Invoice recorded successfully', data: { invoice } });
});

export const getOne = asyncHandler(async (req, res) => {
  const invoice = await invoiceService.getInvoice(req.user.id, req.params.id);
  sendSuccess(res, { message: 'Invoice retrieved', data: { invoice } });
});

export const update = asyncHandler(async (req, res) => {
  const invoice = await invoiceService.updateInvoice(req.user.id, req.params.id, req.body, req.user.id);
  await logActivity({
    ...actor(req),
    action: 'INVOICE_CORRECTED',
    entityType: 'Invoice',
    entityId: invoice.id,
    description: `Invoice ${invoice.invoiceNumber} was corrected`,
  });
  sendSuccess(res, { message: 'Invoice corrected successfully', data: { invoice } });
});
