import { defineConfig } from "@playwright/test";

const sizes = {
  phone: { width: 360, height: 740 },
  tablet: { width: 768, height: 1024 },
  laptop: { width: 1366, height: 768 },
  desktop: { width: 1920, height: 1080 }
};

export default defineConfig({
  testDir: "e2e",
  timeout: 30_000,
  fullyParallel: false,
  workers: 1,
  retries: process.env.CI ? 1 : 0,
  reporter: process.env.CI ? [["list"], ["html", { open: "never" }]] : "list",
  use: {
    baseURL: "http://127.0.0.1:3100",
    locale: "bn-BD",
    timezoneId: "Asia/Dhaka",
    trace: "retain-on-failure",
    serviceWorkers: "block"
  },
  projects: Object.entries(sizes).map(([name, viewport]) => ({
    name,
    use: { browserName: "chromium", viewport, isMobile: name === "phone", hasTouch: name === "phone" }
  })),
  webServer: [
    {
      command: "bash scripts/e2e-backend.sh",
      url: "http://127.0.0.1:8000/api/health",
      reuseExistingServer: !process.env.CI,
      timeout: 60_000
    },
    {
      command: "node scripts/dev-server.js",
      env: { PORT: "3100", PY_API: "http://127.0.0.1:8000" },
      url: "http://127.0.0.1:3100/",
      reuseExistingServer: !process.env.CI
    }
  ]
});
