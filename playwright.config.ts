import { defineConfig, devices } from '@playwright/test'

// End-to-end tests run against the *built* static site (npm run generate first),
// served the way Apache will serve it.
export default defineConfig({
  testDir: 'test/e2e',
  fullyParallel: true,
  retries: process.env.CI ? 1 : 0,
  reporter: process.env.CI ? 'github' : 'list',
  use: {
    baseURL: 'http://localhost:4300',
    trace: 'retain-on-failure',
    // Page transitions are instant under reduced motion; transitions.spec.ts opts back in.
    reducedMotion: 'reduce',
  },
  projects: [
    { name: 'desktop', use: { ...devices['Desktop Chrome'], viewport: { width: 1440, height: 900 } } },
    { name: 'mobile', use: { ...devices['Pixel 7'], viewport: { width: 390, height: 844 } } },
  ],
  webServer: {
    command: 'node scripts/serve-static.mjs 4300',
    url: 'http://localhost:4300/',
    reuseExistingServer: !process.env.CI,
  },
})
