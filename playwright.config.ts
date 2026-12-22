import { defineConfig } from '@playwright/test'

export default defineConfig({
  testDir: 'e2e',
  fullyParallel: true,
  forbidOnly: Boolean(process.env.CI),
  reporter: 'list',
  use: {
    baseURL: 'http://localhost:4173/Calorientracker/',
    viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true, locale: 'de-DE', timezoneId: 'Europe/Berlin',
    serviceWorkers: 'block', trace: 'retain-on-failure',
  },
  webServer: { command: 'npx vite preview --port 4173 --strictPort', url: 'http://localhost:4173/Calorientracker/', reuseExistingServer: !process.env.CI },
})
