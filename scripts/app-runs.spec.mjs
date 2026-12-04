// "The app really runs" (D-72), in the browser. app-runs.mjs copies this file into the app's flows/.lw-smoke/
// for one run, sets LW_SMOKE=1 and LW_SMOKE_ROUTES (the screens, as JSON), and removes it afterwards. It does
// nothing without LW_SMOKE, so an ordinary `npm run flows` skips it if a copy is ever left behind.
//
// For each screen, on a phone-sized page:
//   - it opens (the page answers ok), and after it settles it shows some words;
//   - it shows neither the starter's "This page isn't here" nor expo-router's error screen ("Something went
//     wrong", data-testid router_error_message and router_error_retry, read from expo-router 58's
//     build/views/ErrorBoundary.js);
//   - nothing crashed (pageerror) and nothing was logged as an error, except what LW_SMOKE_ALLOW matches;
// then, on a fresh load, up to 15 visible buttons and tabs are tapped, 300 ms apart, coming back to the screen
// when a tap leaves it; a tap that crashes the app or brings up the error screen fails it.
import { test, expect } from '@playwright/test';

const on = process.env.LW_SMOKE === '1';
const routes = on ? JSON.parse(process.env.LW_SMOKE_ROUTES || '[]') : [];
const allow = process.env.LW_SMOKE_ALLOW ? new RegExp(process.env.LW_SMOKE_ALLOW, 'i') : null;
const TAPPABLE = 'button, [role="button"], [role="tab"]';
const ERROR_SCREEN = '[data-testid="router_error_message"], [data-testid="router_error_retry"]';
const NOT_HERE = "This page isn't here";
const MAX_TAPS = 15;

// Everything the page reports as going wrong, in plain words.
function watch(page) {
  const seen = [];
  page.on('pageerror', (e) => seen.push(`a crash: ${String(e.message || e).split('\n')[0]}`));
  page.on('console', (m) => {
    if (m.type() !== 'error') return;
    const text = m.text();
    if (allow && allow.test(text)) return;
    seen.push(`an error message: ${text.split('\n')[0]}`);
  });
  return seen;
}

async function settle(page) {
  await page.waitForLoadState('networkidle', { timeout: 15_000 }).catch(() => {});
}

test.describe('the app really runs', () => {
  test.skip(!on, 'LW_SMOKE is not set');

  for (const route of routes) {
    test(`${route} opens and shows its screen`, async ({ page }) => {
      const seen = watch(page);
      const response = await page.goto(route);
      expect(response?.ok(), `${route} opens (the page answered ${response?.status()})`).toBeTruthy();
      await settle(page);
      const words = (await page.locator('body').innerText()).trim();
      expect(words, `${route} shows nothing`).not.toBe('');
      expect(words.includes(NOT_HERE), `${route} shows "${NOT_HERE}"`).toBe(false);
      expect(await page.locator(ERROR_SCREEN).count(), `${route} shows the error screen ("Something went wrong")`).toBe(0);
      expect(seen, `${route} logged a crash or an error`).toEqual([]);
    });

    test(`${route}: tapping its buttons doesn't crash the app`, async ({ page }) => {
      const seen = watch(page);
      await page.goto(route);
      await settle(page);
      const here = new URL(page.url()).pathname;
      const count = Math.min(await page.locator(TAPPABLE).count(), MAX_TAPS);
      for (let i = 0; i < count; i++) {
        const target = page.locator(TAPPABLE).nth(i);
        if (!(await target.isVisible().catch(() => false))) continue;
        const name = ((await target.innerText().catch(() => '')) || (await target.getAttribute('aria-label').catch(() => '')) || `button ${i + 1}`).trim().split('\n')[0];
        await target.click({ timeout: 2_000 }).catch(() => {});
        await page.waitForTimeout(300);
        const crashed = seen.filter((s) => s.startsWith('a crash'));
        expect(crashed, `tapping "${name}" on ${route} crashed the app`).toEqual([]);
        expect(await page.locator(ERROR_SCREEN).count(), `tapping "${name}" on ${route} brought up the error screen`).toBe(0);
        if (new URL(page.url()).pathname !== here) {
          await page.goto(route);
          await settle(page);
        }
      }
    });
  }
});
