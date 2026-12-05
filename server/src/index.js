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
}

main().catch((err) => {
  console.error('Failed to start server:', err.message);
  process.exit(1);
});
