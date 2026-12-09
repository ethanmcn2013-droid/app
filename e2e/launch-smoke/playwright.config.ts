import { defineConfig } from "@playwright/test";

/**
 * Launch route smoke. Runs against an existing demo-posture build:
 *
 *   VERCEL_ENV=preview SIGNAL_ACCESS_MODE=demo NEXT_PUBLIC_SIGNAL_ACCESS_MODE=demo pnpm build
 *   pnpm test:smoke:launch
 *
 * Demo mode swaps in the synthetic demo user and seed data, so no database,
 * Clerk or network secret is needed. CI builds once in verify.yml and this
 * config only starts that build.
 */
const port = Number(process.env.LAUNCH_SMOKE_PORT ?? 4350);

export default defineConfig({
  testDir: ".",
  testMatch: "launch-smoke.spec.ts",
  outputDir: "../../experience/output/launch-smoke",
  fullyParallel: false,
  workers: 1,
  timeout: 30_000,
  expect: { timeout: 8_000 },
  reporter: [["list"]],
  use: {
    baseURL: `http://127.0.0.1:${port}`,
    browserName: "chromium",
    locale: "en-GB",
    timezoneId: "Europe/London",
    viewport: { width: 1440, height: 900 },
    trace: "retain-on-failure",
    navigationTimeout: 30_000,
  },
  webServer: {
    // Start from the repo root: next start must find next.config.ts and .next.
    cwd: "../..",
    command: `pnpm exec next start -H 127.0.0.1 -p ${port}`,
    url: `http://127.0.0.1:${port}`,
    timeout: 120_000,
    reuseExistingServer: process.env.LAUNCH_SMOKE_REUSE_SERVER === "1",
    env: {
      VERCEL_ENV: "preview",
      SIGNAL_ACCESS_MODE: "demo",
      NEXT_PUBLIC_SIGNAL_ACCESS_MODE: "demo",
      NEXT_TELEMETRY_DISABLED: "1",
    },
  },
});
