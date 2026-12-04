import { existsSync } from 'node:fs';
import { defineConfig } from '@playwright/test';

// Phone-flow tests for the web app: the exported site is served and opened at a phone's size and at
// a desktop's size. Run `npm run export:web` first, then `npm run flows`.
// Playwright's browser: run `npx playwright install chromium` once. If that download is refused, the
// kit's checkpoint skill (skills/checkpoint/SKILL.md, section 3) says which sites to allow.
// CHROMIUM_PATH is only for a Chromium that's really installed elsewhere: a path that isn't there is
// ignored, and with none Playwright uses its own browser.
const chromium = process.env.CHROMIUM_PATH;
export default defineConfig({
  testDir: './flows',
  reporter: 'list',
  use: {
    baseURL: 'http://localhost:8099',
    launchOptions: chromium && existsSync(chromium) ? { executablePath: chromium } : {},
  },
  webServer: {
    command: 'npx expo serve --port 8099',
    url: 'http://localhost:8099',
    reuseExistingServer: true,
    timeout: 60_000,
  },
  projects: [
    { name: 'phone', use: { viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true } },
    { name: 'desktop', use: { viewport: { width: 1280, height: 800 } } },
  ],
});
