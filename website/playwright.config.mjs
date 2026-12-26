import { defineConfig, devices } from '@playwright/test';

export default defineConfig({
  testDir: 'tests',
  fullyParallel: true,
  workers: 2,
  retries: process.env.CI ? 1 : 0, // Safari braucht auf GitHub gelegentlich einen zweiten Anlauf
  forbidOnly: !!process.env.CI,
  reporter: process.env.CI ? [['github'], ['list'], ['html', { open: 'never' }]] : 'list',
  use: { baseURL: 'http://127.0.0.1:4173/', locale: 'de-DE', contextOptions: { reducedMotion: 'reduce' }, screenshot: 'only-on-failure' },
  webServer: { command: 'python3 -m http.server 4173 --bind 127.0.0.1 --directory dist', url: 'http://127.0.0.1:4173/', stderr: 'ignore' },
  projects: [
    { name: 'PC', use: { ...devices['Desktop Chrome'] } },
    { name: 'Handy', use: { ...devices['Pixel 7'] } },
    { name: 'iPhone', use: { ...devices['iPhone 15'] } },
    { name: 'iPhone klein', use: { ...devices['iPhone SE'] } },
  ],
});
