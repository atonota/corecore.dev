import { defineConfig, devices } from '@playwright/test';
import { SITE_BASE } from './src/site.config.mjs';

// Tests run against the production build: `npm run build`, then `astro preview` started here.
// PW_PORT picks another port when 4467 is taken. Firefox is not part of this project's matrix.
const PORT = process.env.PW_PORT ? Number(process.env.PW_PORT) : 4467;
if (!Number.isInteger(PORT) || PORT < 1 || PORT > 65535) throw new Error(`Invalid PW_PORT: ${process.env.PW_PORT}`);
export const BASE_URL = `http://127.0.0.1:${PORT}${SITE_BASE}/`;
// The visitor has closed the language window before, so it does not open (tests/language.spec.ts
// starts with empty storage instead). Tests of the consent banner start with only this entry.
const LANGUAGE_CLOSED = { name: 'site-language', value: 'closed' };
export const UNDECIDED_CONSENT = { cookies: [], origins: [{ origin: `http://127.0.0.1:${PORT}`, localStorage: [LANGUAGE_CLOSED] }] };
// Most tests check the page itself, so the visitor has also made a cookie choice and the
// consent banner stays closed.
export const STORED_CONSENT = {
  cookies: [],
  origins: [
    {
      origin: `http://127.0.0.1:${PORT}`,
      localStorage: [LANGUAGE_CLOSED, { name: 'corecore-consent', value: JSON.stringify({ v: 1, necessary: true, analytics: false, marketing: false, date: '2026-12-01T00:00:00.000Z' }) }],
    },
  ],
};

export default defineConfig({
  testDir: './tests',
  testMatch: '**/*.spec.ts',
  fullyParallel: true,
  forbidOnly: !!process.env.CI,
  retries: 0,
  // One worker by default: several site agents share this machine.
  workers: process.env.PW_WORKERS ? Number(process.env.PW_WORKERS) : 1,
  reporter: process.env.CI ? [['github'], ['html', { open: 'never' }]] : [['list']],
  timeout: 90_000,
  expect: { timeout: 10_000 },
  use: {
    baseURL: BASE_URL,
    trace: 'retain-on-failure',
    screenshot: 'only-on-failure',
    locale: 'tr-TR',
    storageState: STORED_CONSENT,
  },
  webServer: {
    command: `npx astro preview --ignore-lock --host 127.0.0.1 --port ${PORT}`,
    url: BASE_URL,
    reuseExistingServer: false,
    timeout: 60_000,
  },
  projects: [
    { name: 'chromium', use: { ...devices['Desktop Chrome'] }, grepInvert: /@touch/ },
    { name: 'webkit', use: { ...devices['Desktop Safari'] }, grepInvert: /@touch/ },
    // Touch profile (emulated, WebKit engine): only scenarios tagged @touch.
    { name: 'iphone-13', use: { ...devices['iPhone 13'] }, grep: /@touch/ },
  ],
});
