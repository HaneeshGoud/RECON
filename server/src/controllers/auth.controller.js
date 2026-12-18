import { asyncHandler } from '../utils/asyncHandler.js';
import { sendSuccess } from '../utils/ApiResponse.js';
import * as authService from '../services/auth.service.js';

export const register = asyncHandler(async (req, res) => {
  const { user, token } = await authService.register(req.body);
  authService.attachAuthCookie(res, token);
  sendSuccess(res, { statusCode: 201, message: 'Account created successfully', data: { user } });
});

export const login = asyncHandler(async (req, res) => {
  const { user, token } = await authService.login(req.body);
  authService.attachAuthCookie(res, token);
  sendSuccess(res, { message: 'Logged in successfully', data: { user } });
});

export const logout = asyncHandler(async (req, res) => {
  authService.clearAuthCookie(res);
  sendSuccess(res, { message: 'Logged out successfully', data: null });
});

export const me = asyncHandler(async (req, res) => {
  sendSuccess(res, { message: 'Current user', data: { user: req.user } });
});
