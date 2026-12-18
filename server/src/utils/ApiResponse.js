export function sendSuccess(res, { statusCode = 200, message = 'Success', data = null, meta = null }) {
  const payload = { success: true, message, data };
  if (meta) payload.meta = meta;
  return res.status(statusCode).json(payload);
}

export function sendError(res, { statusCode = 500, message = 'Unexpected server error', errors = [] }) {
  const payload = { success: false, message };
  if (errors.length) payload.errors = errors;
  return res.status(statusCode).json(payload);
}
