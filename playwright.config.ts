import { defineConfig, devices } from '@playwright/test';

export default defineConfig({
  testDir: 'tests/e2e',
  timeout: 30_000,
  fullyParallel: true,
  reporter: [['list']],
  use: { baseURL: 'http://localhost:4173', trace: 'retain-on-failure' },
  // Serves the built dist/ with the production security headers (public/_headers), so the tests
  // also prove the page works under the strict CSP. Run "npm run build" first.
  webServer: { command: 'node scripts/serve-dist.mjs 4173', url: 'http://localhost:4173/de/', reuseExistingServer: !process.env.CI, timeout: 60_000 },
  retries: process.env.CI ? 1 : 0,
  projects: [
    { name: 'desktop', use: { ...devices['Desktop Chrome'], viewport: { width: 1280, height: 900 } } },
    { name: 'phone', use: { ...devices['Pixel 7'], viewport: { width: 390, height: 844 } } },
  ],
});
