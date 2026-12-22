import { defineConfig, devices } from '@playwright/test'

/** Runs against the real backend and a real PostgreSQL database. See e2e/backend.sh. */
export default defineConfig({
  testDir: 'e2e',
  timeout: 60_000,
  expect: { timeout: 12_000 },
  workers: 3,
  forbidOnly: !!process.env.CI,
  reporter: process.env.CI ? [['github'], ['list']] : 'list',
  use: { baseURL: 'http://localhost:3100', trace: 'off', screenshot: 'only-on-failure', locale: 'en-IN', timezoneId: 'America/New_York', reducedMotion: 'reduce', actionTimeout: 12_000 } as object,
  projects: [
    { name: 'login', testMatch: /setup\.ts/ },
    { name: 'phone', testMatch: /.*\.spec\.ts/, dependencies: ['login'], use: { ...devices['Pixel 7'] } },
    // The size checks set their own widths, so only the journeys are repeated on a computer.
    { name: 'desktop', testMatch: /(accounts|jobs|audit)\.spec\.ts/, dependencies: ['login'], use: { ...devices['Desktop Chrome'] } },
  ],
  webServer: [
    { command: 'bash e2e/backend.sh', url: 'http://localhost:4100/api/health', timeout: 90_000, reuseExistingServer: !process.env.CI },
    { command: 'API_URL=http://localhost:4100 pnpm build && pnpm start -p 3100', url: 'http://localhost:3100', timeout: 180_000, reuseExistingServer: !process.env.CI },
  ],
})
