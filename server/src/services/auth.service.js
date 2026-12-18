import bcrypt from 'bcryptjs';
import { User } from '../models/User.js';
import { ApiError } from '../utils/ApiError.js';
import { getCookieOptions, signToken, TOKEN_COOKIE } from '../middleware/authenticate.js';

export function toPublicUser(user) {
  return {
    id: String(user._id || user.id),
    name: user.name,
    email: user.email,
    createdAt: user.createdAt,
    updatedAt: user.updatedAt,
  };
}

export async function register(data) {
  const email = data.email.trim().toLowerCase();
  if (await User.exists({ email })) {
    throw ApiError.conflict('An account with this email already exists');
  }

  const passwordHash = await bcrypt.hash(data.password, 12);
  const user = await User.create({ name: data.name, email, passwordHash });
  return { user: toPublicUser(user), token: signToken(user) };
}

export async function login(data) {
  const user = await User.findOne({ email: data.email.trim().toLowerCase() }).select('+passwordHash');
  if (!user || !(await bcrypt.compare(data.password, user.passwordHash))) {
    throw ApiError.unauthorized('Invalid email or password');
  }
  return { user: toPublicUser(user), token: signToken(user) };
}

export function attachAuthCookie(res, token) {
  res.cookie(TOKEN_COOKIE, token, getCookieOptions());
}

export function clearAuthCookie(res) {
  const options = { ...getCookieOptions() };
  delete options.maxAge;
  res.clearCookie(TOKEN_COOKIE, options);
}
