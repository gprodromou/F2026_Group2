// playwright.config.js: settings for the end-to-end tests in tests/e2e/ (week 9).
// Playwright builds the website, starts the real app on its own port with a fresh database
// (tests/e2e/server.js), then drives a real browser through the screens.
// Run from the project folder:  npm run test:e2e

const { defineConfig, devices } = require('@playwright/test');

const PORT = 3100; // not 3000, so it never clashes with "npm run dev"

module.exports = defineConfig({
  testDir: './tests/e2e',
  timeout: 30000,
  retries: 0,
  workers: 1, // one at a time: all the tests share one database
  use: {
    baseURL: `http://localhost:${PORT}`,
    trace: 'retain-on-failure',
  },
  projects: [
    // Chrome may write to the clipboard in the tests (the Copy button on the share screen).
    { name: 'chromium', use: { ...devices['Desktop Chrome'], permissions: ['clipboard-read', 'clipboard-write'] } },
    { name: 'firefox', use: { ...devices['Desktop Firefox'] } },
  ],
  webServer: {
    // Build the website, then start Express, which serves it and the API on one port.
    command: 'npm run build --prefix frontend && node tests/e2e/server.js',
    url: `http://localhost:${PORT}/health`,
    timeout: 180000,
    reuseExistingServer: false,
    env: { PORT: String(PORT) },
  },
});