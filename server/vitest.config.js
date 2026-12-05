import { defineConfig } from 'vitest/config';

export default defineConfig({
  test: {
    environment: 'node',
    setupFiles: ['./tests/setup.js'],
    testTimeout: 20000,
    hookTimeout: 60000, // first run downloads a MongoDB binary
    env: {
      NODE_ENV: 'test',
      JWT_SECRET: 'test-secret',
      GOOGLE_CLIENT_ID: 'test-client-id.apps.googleusercontent.com',
      ENABLE_DEV_LOGIN: 'true',
    },
  },
});
