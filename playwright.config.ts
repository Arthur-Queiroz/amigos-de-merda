import { defineConfig } from '@playwright/test';

export default defineConfig({
  testDir: './tests/e2e',
  timeout: 60_000,
  retries: 0,
  use: {
    baseURL: process.env.E2E_BASE_URL ?? 'http://127.0.0.1:8080',
    headless: true,
    viewport: { width: 1280, height: 800 },
  },
  webServer: process.env.E2E_BASE_URL
    ? undefined
    : {
        command: 'node apps/server/dist/index.js',
        url: 'http://127.0.0.1:8080/healthz',
        reuseExistingServer: !process.env.CI,
        env: {
          PORT: '8080',
          DATABASE_PATH: './data/e2e-test.db',
          ADMIN_USERNAME: 'admin',
          ADMIN_PASSWORD: 'e2e-password',
          SESSION_SECRET: 'e2e-secret',
        },
      },
});
