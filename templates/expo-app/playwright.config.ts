import { existsSync } from 'node:fs';
import { defineConfig } from '@playwright/test';

// The free phone-flow tests: the app's web build, served and opened at a phone's size, tapping through
// the screens the way the Maestro flows in .maestro/ do on Expo's simulated phones (those cost money:
// open point O9). They catch most broken screens and taps, but not what's special to an iPhone or an
// Android phone. Run `npm run export:web` first, then `npm run flows`.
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
  projects: [{ name: 'phone', use: { viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true } }],
});
