import { defineConfig, devices } from '@playwright/test';

/**
 * End-to-end tests. Start the API and the front end first, against a
 * disposable database that has been migrated and seeded (see e2e/README.md):
 *
 *   E2E_BASE_URL       front end (default http://localhost:WEB_PORT, WEB_PORT default 5179)
 *   E2E_API_URL        API base incl. /api (default http://localhost:API_PORT/api, API_PORT default 3100)
 *   E2E_DATABASE_URL   same disposable database as the API (to read queued emails)
 *   PW_CHANNEL         optional browser channel, e.g. "msedge" to use an installed Edge
 */
export default defineConfig({
    testDir: './tests',
    timeout: 60_000,
    expect: { timeout: 10_000 },
    fullyParallel: false,
    workers: 1, // one shared database
    retries: process.env.CI ? 1 : 0,
    reporter: process.env.CI ? [['github'], ['html', { open: 'never' }]] : [['list'], ['html', { open: 'never' }]],
    use: {
        baseURL: process.env.E2E_BASE_URL || `http://localhost:${process.env.WEB_PORT || 5179}`,
        trace: 'retain-on-failure',
        screenshot: 'only-on-failure',
        ...(process.env.PW_CHANNEL && { channel: process.env.PW_CHANNEL }),
    },
    projects: [{ name: 'chromium', use: { ...devices['Desktop Chrome'], ...(process.env.PW_CHANNEL && { channel: process.env.PW_CHANNEL }) } }],
});
