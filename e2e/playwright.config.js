const { defineConfig } = require('@playwright/test')

module.exports = defineConfig({
  testDir: '.',
  testMatch: '*.spec.js',
  timeout: 120000,
  use: {
    baseURL: process.env.TABYL_E2E_URL || 'http://localhost:5173',
    launchOptions: process.env.TABYL_CHROME_PATH ? { executablePath: process.env.TABYL_CHROME_PATH } : {},
  },
})
