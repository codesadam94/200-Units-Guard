import { defineConfig, devices } from "@playwright/test";

// End-to-end tests. Each test gets a fresh browser context with no stored data,
// like a private window (CLAUDE.md, definition of done).
// By default they run against the production build on localhost.
// Set E2E_BASE_URL to run the same tests against a deployed URL instead.
const baseURL = process.env.E2E_BASE_URL ?? "http://localhost:3000";

export default defineConfig({
  // Only e2e/. Unit tests (*.test.ts in lib/) run with Node's own test runner.
  testDir: "e2e",
  fullyParallel: true,
  forbidOnly: !!process.env.CI,
  retries: process.env.CI ? 1 : 0,
  reporter: process.env.CI
    ? [["github"], ["html", { open: "never" }]]
    : [["list"]],
  use: {
    baseURL,
    trace: "retain-on-failure",
    // The app's users are in Pakistan. A fixed time zone keeps "today" stable in tests
    // that fix the clock with page.clock.
    timezoneId: "Asia/Karachi",
  },
  projects: [
    {
      // DESIGN.md (Layout): mobile first, 390 wide. Chromium, so CI needs one browser.
      name: "phone",
      use: {
        ...devices["Desktop Chrome"],
        viewport: { width: 390, height: 844 },
        isMobile: true,
        hasTouch: true,
        deviceScaleFactor: 3,
      },
    },
    {
      name: "desktop",
      use: { ...devices["Desktop Chrome"] },
    },
  ],
  webServer: process.env.E2E_BASE_URL
    ? undefined
    : {
        command: "npm run start",
        url: "http://localhost:3000",
        reuseExistingServer: !process.env.CI,
        timeout: 120_000,
      },
});
