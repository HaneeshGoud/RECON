import mongoose from 'mongoose';
import { ApiError } from '../utils/ApiError.js';
import { sendError } from '../utils/ApiResponse.js';

export function errorHandler(error, req, res, next) {
  if (res.headersSent) return next(error);

  if (error instanceof ApiError) {
    return sendError(res, {
      statusCode: error.statusCode,
      message: error.message,
      errors: error.errors,
    });
  }

  if (error instanceof mongoose.Error.ValidationError) {
    return sendError(res, {
      statusCode: 422,
      message: 'Validation failed',
      errors: Object.values(error.errors).map((item) => ({
        field: item.path,
        message: item.message,
      })),
    });
  }

  if (error.code === 11000) {
    return sendError(res, {
      statusCode: 409,
      message: 'A record with these unique values already exists',
      errors: Object.keys(error.keyPattern || {}).map((field) => ({ field, message: 'Must be unique' })),
    });
  }

  if (error.name === 'JsonWebTokenError' || error.name === 'TokenExpiredError') {
    return sendError(res, { statusCode: 401, message: 'Invalid or expired session' });
  }

  console.error('[recon:error]', error);
  return sendError(res, { statusCode: 500, message: 'Unexpected server error' });
}
