const { defineConfig } = require("@playwright/test");
const baseURL = "http://127.0.0.1:4175";
module.exports = defineConfig({
  testDir: "./tests",
  workers: 2,
  timeout: 60000,
  reporter: process.env.CI ? [["list"], ["html", { open: "never" }]] : "list",
  use: { baseURL, colorScheme: "dark", reducedMotion: "reduce", trace: "retain-on-failure" },
  projects: [
    {
      name: "chromium",
      use: { browserName: "chromium", channel: process.env.BROWSER_CHANNEL || undefined },
    },
    { name: "firefox", use: { browserName: "firefox" } },
    { name: "webkit", use: { browserName: "webkit" } },
  ],
  webServer: {
    command: "node serve.cjs",
    env: { AVEFOLD_PORT: "4175" },
    url: baseURL,
    reuseExistingServer: false,
  },
});
