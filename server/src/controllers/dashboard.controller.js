import { asyncHandler } from '../utils/asyncHandler.js';
import { sendSuccess } from '../utils/ApiResponse.js';
import * as dashboardService from '../services/dashboard.service.js';

export const overview = asyncHandler(async (req, res) => {
  const data = await dashboardService.getDashboardOverview(req.user.id);
  sendSuccess(res, { message: 'Dashboard overview retrieved', data });
});

export const recentActivity = asyncHandler(async (req, res) => {
  const result = await dashboardService.getRecentActivity(req.user.id, req.query);
  sendSuccess(res, { message: 'Recent activity retrieved', data: result.items, meta: result.meta });
});
