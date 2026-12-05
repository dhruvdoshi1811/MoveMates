import { User } from '../models/User.js';
import { AUTH_COOKIE, verifySessionToken } from '../services/auth.service.js';
import { HttpError } from './error.js';

async function loadUserFromCookie(req) {
  const token = req.cookies?.[AUTH_COOKIE];
  if (!token) return null;
  const payload = verifySessionToken(token);
  if (!payload) return null;
  return User.findById(payload.sub);
}

/** 401 unless logged in. Sets req.user (a Mongoose User document). */
export async function requireAuth(req, _res, next) {
  try {
    const user = await loadUserFromCookie(req);
    if (!user) throw new HttpError(401, 'UNAUTHENTICATED', 'Please log in to continue.');
    req.user = user;
    next();
  } catch (err) {
    next(err);
  }
}

/** Sets req.user if logged in, otherwise continues with req.user = null. */
export async function optionalAuth(req, _res, next) {
  try {
    req.user = await loadUserFromCookie(req);
    next();
  } catch (err) {
    next(err);
  }
}
