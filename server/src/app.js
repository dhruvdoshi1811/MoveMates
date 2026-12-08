import path from 'node:path';
import fs from 'node:fs';
import { fileURLToPath } from 'node:url';
import express from 'express';
import cookieParser from 'cookie-parser';
import helmet from 'helmet';
import morgan from 'morgan';
import { config } from './config/env.js';
import { errorHandler, notFoundApi } from './middleware/error.js';
import authRoutes from './routes/auth.routes.js';
import statsRoutes from './routes/stats.routes.js';
import usersRoutes from './routes/users.routes.js';
import uploadsRoutes from './routes/uploads.routes.js';
import jobsRoutes from './routes/jobs.routes.js';
import offersRoutes from './routes/offers.routes.js';
import reviewsRoutes from './routes/reviews.routes.js';
import notificationsRoutes from './routes/notifications.routes.js';
import moveOutWeekRoutes from './routes/moveOutWeek.routes.js';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const CLIENT_DIST = path.resolve(__dirname, '../../client/dist');

export function createApp() {
  const app = express();

  app.set('trust proxy', 1); // Render sits behind a proxy; needed for secure cookies
  app.use(
    helmet({
      // Google Identity Services opens a popup and needs to talk back to this window.
      crossOriginOpenerPolicy: { policy: 'same-origin-allow-popups' },
      referrerPolicy: { policy: 'strict-origin-when-cross-origin' },
      contentSecurityPolicy: {
        directives: {
          defaultSrc: ["'self'"],
          scriptSrc: ["'self'", 'https://accounts.google.com/gsi/client'],
          frameSrc: ["'self'", 'https://accounts.google.com'],
          connectSrc: ["'self'", 'https://accounts.google.com', 'https://*.amazonaws.com'],
          styleSrc: ["'self'", "'unsafe-inline'", 'https://accounts.google.com/gsi/style'],
          imgSrc: ["'self'", 'data:', 'blob:', 'https:'],
          fontSrc: ["'self'", 'data:'],
        },
      },
    }),
  );
  if (!config.isProduction && !config.isTest) app.use(morgan('dev'));
  app.use(express.json({ limit: '1mb' }));
  app.use(cookieParser());

  // ---- API ----
  const api = express.Router();
  api.get('/health', (_req, res) => res.json({ ok: true }));
  api.use('/auth', authRoutes);
  api.use('/stats', statsRoutes);
  // Teammates mount their routers here, e.g.:
  api.use('/users', usersRoutes); // Soham
  api.use('/uploads', uploadsRoutes); // Soham
  api.use('/jobs', jobsRoutes); // Soham + Atharva + Anshul
  api.use('/offers', offersRoutes); // Atharva + Anshul
  api.use('/reviews', reviewsRoutes); // Anshul
  api.use('/notifications', notificationsRoutes); // Anshul
  api.use('/move-out-week', moveOutWeekRoutes); // Krishna
  api.use(notFoundApi);
  app.use('/api', api);

  // ---- React app (production build) ----
  if (fs.existsSync(CLIENT_DIST)) {
    app.use(express.static(CLIENT_DIST, { index: false, maxAge: '1h' }));
    app.get('*', (_req, res) => res.sendFile(path.join(CLIENT_DIST, 'index.html')));
  }

  app.use(errorHandler);
  return app;
}
