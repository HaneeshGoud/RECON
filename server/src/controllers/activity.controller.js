import { asyncHandler } from '../utils/asyncHandler.js';
import { sendSuccess } from '../utils/ApiResponse.js';
import * as activityService from '../services/activity.service.js';

export const list = asyncHandler(async (req, res) => {
  const result = await activityService.listActivity(req.user.id, req.query);
  sendSuccess(res, { message: 'Activity retrieved', data: result.items, meta: result.meta });
});
