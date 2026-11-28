import { defineConfig, devices } from "@playwright/test";

/**
 * E2E tests run against production builds of BOTH environments:
 *  - demo:  NEXT_PUBLIC_APP_MODE=demo, in-memory data (port 3101)
 *  - local: throwaway SQLite database prisma/e2e.db, recreated + seeded per run (port 3100)
 */
const E2E_DB = "file:./e2e.db";

export default defineConfig({
  testDir: "tests/e2e",
  timeout: 60_000,
  fullyParallel: false,
  workers: 1,
  reporter: [["list"]],
  use: {
    ...devices["Desktop Chrome"],
    viewport: { width: 1440, height: 900 },
    locale: "fi-FI",
    timezoneId: "Europe/Helsinki",
  },
  projects: [
    { name: "demo", testMatch: /demo\..*spec\.ts/, use: { baseURL: "http://localhost:3101" } },
    { name: "local", testMatch: /local\..*spec\.ts/, use: { baseURL: "http://localhost:3100" } },
  ],
  webServer: [
    {
      command:
        "NEXT_DIST_DIR=.next-e2e-demo NEXT_PUBLIC_APP_MODE=demo npx next build && NEXT_DIST_DIR=.next-e2e-demo npx next start -p 3101",
      url: "http://localhost:3101",
      timeout: 300_000,
      reuseExistingServer: !process.env.CI,
    },
    {
      command: `rm -f prisma/e2e.db prisma/e2e.db-journal && DATABASE_URL=${E2E_DB} npx prisma migrate deploy && DATABASE_URL=${E2E_DB} npx prisma db seed && NEXT_DIST_DIR=.next-e2e-local NEXT_PUBLIC_APP_MODE=local npx next build && DATABASE_URL=${E2E_DB} NEXT_DIST_DIR=.next-e2e-local npx next start -p 3100`,
      url: "http://localhost:3100",
      timeout: 300_000,
      reuseExistingServer: !process.env.CI,
    },
  ],
});
