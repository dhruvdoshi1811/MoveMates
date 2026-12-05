import jwt from 'jsonwebtoken';
import { OAuth2Client } from 'google-auth-library';
import { config } from '../config/env.js';
import { User } from '../models/User.js';
import { HttpError } from '../middleware/error.js';

export const AUTH_COOKIE = 'mm_token';
const SESSION_DAYS = 7;

let googleClient;
function getGoogleClient() {
  if (!googleClient) googleClient = new OAuth2Client(config.googleClientId);
  return googleClient;
}

/**
 * Verify a Google ID token (the `credential` from Google Identity Services).
 * Returns { googleId, email, name, avatarUrl } or throws 401.
 */
export async function verifyGoogleToken(credential) {
  let payload;
  try {
    const ticket = await getGoogleClient().verifyIdToken({
      idToken: credential,
      audience: config.googleClientId,
    });
    payload = ticket.getPayload();
  } catch {
    throw new HttpError(401, 'INVALID_TOKEN', 'Google sign-in failed. Please try again.');
  }
  if (!payload?.sub || !payload.email) {
    throw new HttpError(401, 'INVALID_TOKEN', 'Google sign-in failed. Please try again.');
  }
  if (!payload.email_verified) {
    throw new HttpError(403, 'EMAIL_NOT_VERIFIED', 'Your Google email address is not verified.');
  }
  return {
    googleId: payload.sub,
    email: payload.email.toLowerCase(),
    name: payload.name || payload.email.split('@')[0],
    avatarUrl: payload.picture || '',
  };
}

/** Create the user on first login, refresh name/email/photo on later logins. */
export async function upsertUserFromGoogle({ googleId, email, name, avatarUrl }) {
  return User.findOneAndUpdate(
    { googleId },
    { $set: { email, name, avatarUrl } },
    { returnDocument: 'after', upsert: true, setDefaultsOnInsert: true, runValidators: true },
  );
}

export function signSessionToken(userId) {
  return jwt.sign({ sub: String(userId) }, config.jwtSecret, { expiresIn: `${SESSION_DAYS}d` });
}

/** Returns the JWT payload, or null if the token is missing/invalid/expired. */
export function verifySessionToken(token) {
  try {
    return jwt.verify(token, config.jwtSecret);
  } catch {
    return null;
  }
}

export const sessionCookieOptions = () => ({
  httpOnly: true,
  sameSite: 'lax',
  secure: config.isProduction,
  maxAge: SESSION_DAYS * 24 * 60 * 60 * 1000,
  path: '/',
});

export function setSessionCookie(res, userId) {
  res.cookie(AUTH_COOKIE, signSessionToken(userId), sessionCookieOptions());
}

export function clearSessionCookie(res) {
  const opts = sessionCookieOptions();
  delete opts.maxAge;
  res.clearCookie(AUTH_COOKIE, opts);
}
