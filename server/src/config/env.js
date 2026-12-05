import path from 'node:path';
import { fileURLToPath } from 'node:url';
import dotenv from 'dotenv';

const __dirname = path.dirname(fileURLToPath(import.meta.url));

// One .env file in the repo root is shared by the server and the Vite client.
dotenv.config({ path: path.resolve(__dirname, '../../../.env'), quiet: true });

const isProduction = process.env.NODE_ENV === 'production';
const isTest = process.env.NODE_ENV === 'test' || Boolean(process.env.VITEST);

export const config = {
  isProduction,
  isTest,
  port: Number(process.env.PORT) || 3000,
  mongoUri: process.env.MONGODB_URI,
  jwtSecret: process.env.JWT_SECRET,
  googleClientId: process.env.GOOGLE_CLIENT_ID,
  // Dev login lets you sign in as fake users locally. It can never be on in production.
  devLoginEnabled: !isProduction && process.env.ENABLE_DEV_LOGIN === 'true',
  aws: {
    region: process.env.AWS_REGION,
    bucket: process.env.AWS_S3_BUCKET,
    accessKeyId: process.env.AWS_ACCESS_KEY_ID,
    secretAccessKey: process.env.AWS_SECRET_ACCESS_KEY,
  },
  nominatimUserAgent: process.env.NOMINATIM_USER_AGENT || 'MoveMates-course-project',
  // Campus center (Illini Union): default location for distance filters.
  campus: { lat: 40.1092, lng: -88.2272 },
};

export function assertRequiredEnv() {
  const required = ['MONGODB_URI', 'JWT_SECRET', 'GOOGLE_CLIENT_ID'];
  const missing = required.filter((key) => !process.env[key]);
  if (missing.length) {
    throw new Error(
      `Missing required environment variables: ${missing.join(', ')}. Copy .env.example to .env and fill them in.`,
    );
  }
}
