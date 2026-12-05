import { Router } from 'express';
import { z } from 'zod';
import { config } from '../config/env.js';
import { User } from '../models/User.js';
import { requireAuth } from '../middleware/auth.js';
import { asyncHandler, HttpError } from '../middleware/error.js';
import { validate } from '../middleware/validate.js';
import {
  verifyGoogleToken,
  upsertUserFromGoogle,
  setSessionCookie,
  clearSessionCookie,
} from '../services/auth.service.js';

const router = Router();

// POST /api/auth/google  { credential }  -> user (and sets the mm_token cookie)
router.post(
  '/google',
  validate({ body: z.object({ credential: z.string().min(10, 'Missing Google credential.') }) }),
  asyncHandler(async (req, res) => {
    const profile = await verifyGoogleToken(req.body.credential);
    const user = await upsertUserFromGoogle(profile);
    setSessionCookie(res, user.id);
    res.json(user);
  }),
);

// GET /api/auth/me -> current user, 401 if not logged in
router.get('/me', requireAuth, (req, res) => {
  res.json(req.user);
});

// POST /api/auth/logout -> clears the cookie (works even if already logged out)
router.post('/logout', (_req, res) => {
  clearSessionCookie(res);
  res.status(204).end();
});

// POST /api/auth/dev-login  { email, name }  — LOCAL DEVELOPMENT ONLY.
// Lets you test with several fake accounts (e.g. a poster and a helper) without Google.
// Disabled unless ENABLE_DEV_LOGIN=true and NODE_ENV is not production.
router.post(
  '/dev-login',
  validate({
    body: z.object({
      email: z.string().email(),
      name: z.string().min(1).max(100).optional(),
    }),
  }),
  asyncHandler(async (req, res) => {
    if (!config.devLoginEnabled) throw new HttpError(404, 'NOT_FOUND', 'Not found.');
    const email = req.body.email.toLowerCase();
    let user = await User.findOne({ email });
    if (!user) {
      user = await User.create({
        googleId: `dev:${email}`,
        email,
        name: req.body.name || email.split('@')[0],
      });
    }
    setSessionCookie(res, user.id);
    res.json(user);
  }),
);

export default router;
