import { config, assertRequiredEnv } from './config/env.js';
import { connectDB } from './config/db.js';
import { createApp } from './app.js';

async function main() {
  assertRequiredEnv();
  await connectDB(config.mongoUri);
  const app = createApp();
  app.listen(config.port, () => {
    console.log(`MoveMates API listening on http://localhost:${config.port}`);
    if (config.devLoginEnabled) console.log('Dev login is ENABLED (local only).');
  });
  startKeepAlive();
}

// Render's free plan sleeps after 15 minutes without traffic. Pinging our own public URL
// every 10 minutes counts as traffic and keeps it awake. Render sets RENDER_EXTERNAL_URL.
function startKeepAlive() {
  const url = process.env.RENDER_EXTERNAL_URL;
  if (!config.isProduction || !url) return;
  setInterval(
    () => {
      fetch(`${url}/api/health`).catch(() => {});
    },
    10 * 60 * 1000,
  );
  console.log(`Keep-alive ping enabled for ${url}`);
}

main().catch((err) => {
  console.error('Failed to start server:', err.message);
  process.exit(1);
});
