import { defineConfig, devices } from '@playwright/test';

const baseURL = 'http://127.0.0.1:3101';

export default defineConfig({
  testDir: './e2e',
  fullyParallel: true,
  workers: 2,
  forbidOnly: Boolean(process.env.CI),
  retries: process.env.CI ? 2 : 0,
  reporter: process.env.CI ? 'github' : 'list',
  use: {
    baseURL,
    trace: 'retain-on-failure',
    screenshot: 'only-on-failure',
  },
  projects: [
    { name: 'desktop-chromium', use: { ...devices['Desktop Chrome'] } },
    { name: 'mobile-chromium', use: { ...devices['Pixel 7'] } },
  ],
  webServer: [
    {
      command: 'node e2e/mock-public-api.mjs',
      url: 'http://127.0.0.1:3102/health',
      reuseExistingServer: !process.env.CI,
      timeout: 120_000,
    },
    {
      command: 'pnpm exec next dev -H 127.0.0.1 -p 3101',
      url: baseURL,
      reuseExistingServer: !process.env.CI,
      timeout: 120_000,
      env: {
        NODE_ENV: 'development',
        PLAYWRIGHT_TEST: 'true',
        NEXT_PUBLIC_SITE_URL: baseURL,
        WEB_API_INTERNAL_URL: 'http://127.0.0.1:3102/api/v1',
        BETTER_AUTH_URL: baseURL,
        BETTER_AUTH_SECRET: 'playwright-only-secret-with-at-least-32-characters',
      },
    },
  ],
});
