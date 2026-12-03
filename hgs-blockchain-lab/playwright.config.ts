import { defineConfig } from "@playwright/test";
export default defineConfig({
  testDir: "./tests/e2e",
  workers: 1,
  retries: 0,
  timeout: 180000,
  expect: { timeout: 15000 },
  outputDir: ".local/playwright-artifacts",
  reporter: [
    ["line"],
    ["json", { outputFile: "docs/testing/evidence/playwright.json" }],
  ],
  use: {
    baseURL: process.env.LAB_BASE_URL ?? "http://127.0.0.1:8080",
    browserName: "chromium",
    channel: process.env.PW_CHANNEL ?? "chrome",
    viewport: { width: 1440, height: 1100 },
    trace: "retain-on-failure",
    screenshot: "only-on-failure",
  },
});
