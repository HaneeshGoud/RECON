import jwt from 'jsonwebtoken';
import { env } from '../config/environment.js';
import { User } from '../models/User.js';
import { ApiError } from '../utils/ApiError.js';
import { asyncHandler } from '../utils/asyncHandler.js';

export const TOKEN_COOKIE = 'recon_token';
const MAX_AGE_MS = 7 * 24 * 60 * 60 * 1000;

export function getCookieOptions() {
  return {
    httpOnly: true,
    sameSite: env.nodeEnv === 'production' ? 'strict' : 'lax',
    secure: env.cookieSecure,
    path: '/',
    maxAge: MAX_AGE_MS,
  };
}

export function signToken(user) {
  if (!env.jwtSecret) throw new Error('JWT_SECRET is not configured');
  return jwt.sign({ sub: String(user._id || user.id) }, env.jwtSecret, { expiresIn: env.jwtExpiresIn });
}

export const authenticate = asyncHandler(async (req, res, next) => {
  const token = req.cookies?.[TOKEN_COOKIE];
  if (!token) throw ApiError.unauthorized('Authentication required');

  const payload = jwt.verify(token, env.jwtSecret);
  const user = await User.findById(payload.sub).select('name email');
  if (!user) throw ApiError.unauthorized('Session is no longer valid');

  req.user = { id: user.id, name: user.name, email: user.email };
  next();
});
