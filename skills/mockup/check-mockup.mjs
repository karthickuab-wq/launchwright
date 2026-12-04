#!/usr/bin/env node
// Checks a built mockup page as it is, in plain Node, with no browser and without running its
// script, because the page has to work in a viewer that runs none (D-81):
// - every link lands on a screen of the page, and nothing leaves the page or loads from the network
// - every id is on the page once, so no part of a screen takes a screen's address
// - every tap in a screen is a plain link (no tap waits for the script)
// - every screen has Back and Next, and the list of screens reaches every screen
// - every screen and version can be reached from the page's first screen; one that only the list
//   reaches is a warning, not a failure (fine for a first-open screen, but usually a missing tap)
// - the page opens on one screen, the main flow's first, and shows one at a time (:target)
// - every screen has its notes, one for each noted button, and no note starts by repeating its
//   button's name, which the notes list already shows above it
// - every screen has its own comment box, tied to that screen and version, with its button and the
//   plain line on copying it into the chat
// - the page's own script only adds extras: old-style JavaScript, inside try
// - the page stays under 256 KiB
//
// With --shots <folder> it also opens the page in a browser with script switched off, if there's
// one here, checks that each screen fits a 390 × 844 phone and the bottom bar stays put, and takes
// a screenshot of every screen and version, plus one with the notes open, one of the comment box
// and one of the list of screens. With no browser, it says so; the checks above still count.
// It uses Playwright if it's there, and installs nothing.
//
// Usage: node check-mockup.mjs <built page> [--shots <folder>] [--scale 1|2]
// Exit code: 0 all good, 1 problems (each listed), 2 a usage mistake.

import { createRequire } from 'node:module';
import { existsSync, mkdirSync, readFileSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { checkPage as viewerCheck, checkPageGuarded } from '../../scripts/check-page.mjs';

const MAX_BYTES = 256 * 1024;
const LIST_ID = 'lw-screens';
const ATTR = (tag, name) => {
  const m = tag.match(new RegExp(`\\s${name}\\s*=\\s*("([^"]*)"|'([^']*)')`, 'i'));
  return m ? (m[2] ?? m[3]) : null;
};
const text = (h) => h.replace(/<[^>]*>/g, '').replace(/&amp;/g, '&').replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&quot;/g, '"').replace(/&#39;/g, "'").trim();
const between = (h, from, to) => { const a = h.indexOf(from); if (a < 0) return ''; const b = h.indexOf(to, a + from.length); return h.slice(a + from.length, b < 0 ? h.length : b); };

// Returns { problems, warnings, screens, versions, sections }.
// guarded: the shared viewer check runs in a process of its own, with limits, as the command runs it.
export function checkPage(html, { guarded = false } = {}) {
  const problems = [];
  const warnings = [];
  const size = Buffer.byteLength(html);
  if (size > MAX_BYTES) problems.push(`the page is ${Math.ceil(size / 1024)} KiB; it must stay under 256 KiB`);
  // The sections, in page order
  const starts = [...html.matchAll(/<section class="scr( home)?" id="([^"]+)"([^>]*)>/g)];
  if (!starts.length) return { problems: [...problems, 'the page holds no screens written out as sections; build it with make-page.mjs'], warnings, screens: 0, versions: 0, sections: [] };
  const last = starts[starts.length - 1].index;
  const end = [html.indexOf('<div class="toast"', last), html.indexOf('<script', last), html.indexOf('</body>', last)].filter((i) => i > 0).sort((a, b) => a - b)[0] ?? html.length;
  const sections = starts.map((m, i) => {
    const to = i + 1 < starts.length ? starts[i + 1].index : end;
    return { id: m[2], home: !!m[1], screen: ATTR(m[0], 'data-screen'), version: ATTR(m[0], 'data-version') || '', body: html.slice(m.index, to) };
  });
  const ids = new Set(sections.map((s) => s.id));
  // Every id on the page once: an id inside a screen that repeats, or that matches a screen's own,
  // would take that screen's address or tie a label to a hidden copy
  const seenIds = new Map();
  const scriptAt = html.lastIndexOf('<script');
  for (const m of html.slice(0, scriptAt < 0 ? html.length : scriptAt).matchAll(/<[a-z][a-z0-9-]*\b[^>]*\sid\s*=\s*["']([^"']+)["']/gi)) seenIds.set(m[1], (seenIds.get(m[1]) || 0) + 1);
  for (const [id, n] of seenIds) if (n > 1) problems.push(`the id "${id}" is on the page ${n} times${ids.has(id) ? ", so a link to that screen can show the wrong part of the page" : ''}`);
  const screens = sections.filter((s) => s.screen);
  const screenIds = [...new Set(screens.map((s) => s.screen))];
  const many = screenIds.length > 1;
  const name = (s) => (s.version ? `${s.screen} (${s.version})` : s.screen || s.id);

  // Opens on one screen, one at a time
  const homes = sections.filter((s) => s.home);
  if (homes.length !== 1) problems.push(`the page should open on one screen, and ${homes.length} are marked as the first`);
  else if (sections[sections.length - 1] !== homes[0]) problems.push('the screen the page opens on must be the last section, so a link to any other shows that one instead');
  if (!/\.scr:target\s*~\s*\.scr\.home\s*\{\s*display:\s*none/.test(html) || !/\.scr:target,\s*\.scr\.home\s*\{\s*display:\s*flex/.test(html)) problems.push("the page's styles don't show one screen at a time (.scr:target); build it with make-page.mjs from today's page.html");
  if (!ids.has(LIST_ID)) problems.push('the page has no list of every screen');

  // Links land on sections, and nothing leaves the page
  const links = new Map();
  for (const s of sections) {
    const out = [];
    for (const m of s.body.matchAll(/<a\b[^>]*>/gi)) {
      const href = ATTR(m[0], 'href');
      if (href == null) continue;
      if (!href.startsWith('#')) { problems.push(`in ${name(s)}, a link leaves the page: ${m[0].slice(0, 90)}`); continue; }
      const to = href.slice(1);
      if (!ids.has(to)) problems.push(`in ${name(s)}, a link to "#${to}" lands on no screen: ${m[0].slice(0, 90)}`);
      out.push({ to, tag: m[0] });
    }
    links.set(s.id, out);
  }
  for (const m of html.matchAll(/<(?:script|img|link|iframe|video|audio|source)\b[^>]*\s(?:src|href)\s*=\s*["']?(?:https?:)?\/\/[^>]*>|url\(\s*["']?(?:https?:)?\/\/[^)]*\)|@import\b/gi)) problems.push(`loads something from the network: ${m[0].slice(0, 80)}`);
  if (/<script\b[^>]*\ssrc\s*=/i.test(html)) problems.push('loads a separate script file; the page must be one file');

  for (const s of screens) {
    const app = between(s.body, '<main class="stage">', '</main>\n<nav class="dock"');
    // Every tap is a plain link
    for (const m of app.matchAll(/<([a-z][a-z0-9-]*)\b[^>]*\sdata-go\s*=[^>]*>/gi)) {
      if (m[1].toLowerCase() !== 'a' || !/\shref\s*=\s*"#/.test(m[0])) problems.push(`in ${name(s)}, a tap waits for the page's script instead of being a plain link: ${m[0].slice(0, 90)}`);
    }
    for (const m of app.matchAll(/<[a-z][^>]*\son[a-z]+\s*=[^>]*>/gi)) problems.push(`in ${name(s)}, a tap runs script: ${m[0].slice(0, 90)}`);
    // Back and Next, and the list
    const dock = between(s.body, '<nav class="dock"', '</nav>');
    const rel = (r) => [...dock.matchAll(/<a\b[^>]*>/gi)].map((m) => m[0]).find((t) => ATTR(t, 'rel') === r);
    if (many) {
      for (const [r, what] of [['prev', 'Back'], ['next', 'Next']]) {
        const t = rel(r);
        if (!t) problems.push(`${name(s)} has no ${what} at the bottom`);
        else if (!ids.has((ATTR(t, 'href') || '').slice(1))) problems.push(`${name(s)}'s ${what} lands on no screen`);
      }
    }
    if (!/<a href="#lw-screens"/.test(dock)) problems.push(`${name(s)} has no way to the list of screens`);
    if (!text(between(between(s.body, '<header class="bar">', '</header>'), '<b>', '</b>'))) problems.push(`${name(s)} shows no screen name`);
    // Notes: one for each noted button, numbered as its pin
    const pins = [...app.matchAll(/\sdata-pin="(\d+)"/g)].map((m) => Number(m[1]));
    const noted = [...app.matchAll(/<[a-z][^>]*\sdata-note\s*=/gi)].length;
    const notes = between(s.body, '<details class="pop notes"', '</details>');
    const items = [...notes.matchAll(/<li>[\s\S]*?<\/li>/g)].map((m) => [text(between(m[0], '<b>', '</b>')), text(between(m[0], '<span class="w">', '</span>'))]);
    if (!notes) problems.push(`${name(s)} has no notes`);
    else if (items.length !== noted || pins.length !== noted || pins.some((p, i) => p !== i + 1)) problems.push(`${name(s)}'s notes list shows ${items.length} notes for ${noted} noted buttons`);
    for (const [l, w] of items) if (l && w.toLowerCase().startsWith(l.toLowerCase()) && /^([:,.]|$)/.test(w.slice(l.length))) problems.push(`in ${name(s)}, the note for "${l}" starts by repeating its name, which the notes list already shows above it`);
    // Its own comment box
    const boxes = [...s.body.matchAll(/<textarea class="cbox"[^>]*>/g)].map((m) => m[0]);
    if (boxes.length !== 1) { problems.push(`${name(s)} has ${boxes.length} comment boxes; it needs one of its own`); continue; }
    const box = boxes[0];
    const boxId = ATTR(box, 'id');
    if (ATTR(box, 'data-screen') !== s.screen || (ATTR(box, 'data-variant') || '') !== s.version) problems.push(`${name(s)}'s comment box is tied to ${ATTR(box, 'data-screen')}${ATTR(box, 'data-variant') ? ` (${ATTR(box, 'data-variant')})` : ''}, not to this screen`);
    if (!boxId || !s.body.includes(`for="${boxId}"`)) problems.push(`${name(s)}'s comment box has no label of its own`);
    const after = s.body.slice(s.body.indexOf(box));
    if (!/<button type="button" class="btn" data-send>/.test(after)) problems.push(`${name(s)}'s comment box has no button`);
    if (!/<p class="plain">[^<]*copy[^<]*chat[^<]*<\/p>/i.test(after)) problems.push(`${name(s)}'s comment box has no plain line saying to copy the comment into the chat`);
  }
  const boxIds = [...html.matchAll(/<textarea class="cbox"[^>]*\sid="([^"]+)"/g)].map((m) => m[1]);
  if (new Set(boxIds).size !== boxIds.length) problems.push('two comment boxes share an id');

  // Reachable: every section from the first screen by any link; every screen by taps and versions
  const reach = (follow) => {
    const start = homes[0]?.id || sections[sections.length - 1].id;
    const seen = new Set([start]);
    const queue = [start];
    while (queue.length) for (const l of follow(queue.shift())) if (ids.has(l.to) && !seen.has(l.to)) { seen.add(l.to); queue.push(l.to); }
    return seen;
  };
  const all = reach((id) => links.get(id) || []);
  for (const s of sections) if (!all.has(s.id)) problems.push(`${name(s)} can't be reached by any link`);
  const byTaps = reach((id) => (links.get(id) || []).filter((l) => /\sdata-go\s*=/.test(l.tag) || !/\sdata-i=|class="list-item"/.test(l.tag)));
  const tapped = new Set(sections.filter((s) => byTaps.has(s.id)).map((s) => s.screen));
  for (const id of screenIds) if (!tapped.has(id)) warnings.push(`"${id}" is reachable only from the list of screens, not by tapping through the app`);
  const list = sections.find((s) => s.id === LIST_ID);
  if (list) {
    const listed = new Set((links.get(LIST_ID) || []).filter((l) => /class="list-item"/.test(l.tag)).map((l) => sections.find((s) => s.id === l.to)?.screen));
    for (const id of screenIds) if (!listed.has(id)) problems.push(`the list of screens doesn't reach "${id}"`);
  }

  // The script only adds extras
  for (const m of html.matchAll(/<script\b[^>]*>([\s\S]*?)<\/script>/gi)) {
    const js = m[1].replace(/\/\/[^\n]*|\/\*[\s\S]*?\*\//g, '');
    if (/=>|`|\b(?:let|const|class)\s|\.\.\.[a-z]|\basync\b|\bawait\b/.test(js)) problems.push("the page's script isn't old-style JavaScript (=>, let, const, class or a template string), which some viewers can't run");
    if (!/\btry\s*\{/.test(js)) problems.push("the page's script isn't inside try, so an error in it could show");
  }
  // The shared check every published page passes: as a strict viewer opens it (D-83).
  for (const p of (guarded ? checkPageGuarded : viewerCheck)(html)) problems.push(`as a strict page viewer opens it, ${p}`);
  return { problems: [...new Set(problems)], warnings, screens: screenIds.length, versions: screens.length, sections };
}

// The browser part, for --shots: screenshots, and sizes only a browser can measure. Returns
// { problems, shots } or { skipped: why }.
async function inBrowser(file, sections, folder, scale) {
  let chromium;
  try { ({ chromium } = createRequire(import.meta.url)('playwright')); } catch { /* none here */ }
  if (!chromium) return { skipped: "Playwright isn't available here" };
  let browser;
  try { browser = await chromium.launch(); } catch (e) { return { skipped: `the browser wouldn't start (${String(e.message).split('\n')[0]})` }; }
  const W = 390, H = 844;
  const problems = [];
  let n = 0;
  const shot = (page, what) => page.screenshot({ path: join(folder, `${String(++n).padStart(2, '0')}-${what.replace(/[^a-z0-9-]+/gi, '-').replace(/-$/, '').toLowerCase()}.png`) });
  try {
    const url = pathToFileURL(resolve(file)).href;
    // With the page's script off, as a viewer that runs none would show it; where this browser
    // can't measure a page with script off, with it on (the page's script only adds extras).
    const open = async (js) => {
      const ctx = await browser.newContext({ viewport: { width: W, height: H }, deviceScaleFactor: scale, offline: true, hasTouch: true, isMobile: true, javaScriptEnabled: js });
      await ctx.route('**/*', (r) => { const u = r.request().url(); if (/^(file|data|blob):/.test(u)) return r.continue(); problems.push(`asked the network for ${u}`); return r.abort(); });
      return ctx.newPage();
    };
    let page = await open(false);
    try { await page.goto(url); await page.evaluate(() => document.title); } catch { page = await open(true); }
    const look = (id) => page.evaluate((sid) => {
      const shown = [...document.querySelectorAll('.scr')].filter((s) => getComputedStyle(s).display !== 'none');
      const app = shown[0] && shown[0].querySelector('.app');
      const wide = app ? [...app.querySelectorAll('*')].filter((e) => { const b = e.getBoundingClientRect(); return b.width > 0 && (b.right > innerWidth + 1 || b.left < -1); }).filter((e) => !e.closest('[data-scroll-x]')) : [];
      const dock = shown[0] && shown[0].querySelector('.dock');
      return { shown: shown.map((s) => s.id), page: document.documentElement.scrollWidth, app: app ? app.scrollWidth - app.clientWidth : 0, wide: wide.slice(0, 3).map((e) => e.tagName.toLowerCase() + (e.className ? '.' + String(e.className).split(' ')[0] : '')), dock: dock ? Math.round(dock.getBoundingClientRect().bottom) : -1, small: dock ? [...dock.querySelectorAll('a, summary')].filter((e) => e.getBoundingClientRect().height < 44).map((e) => e.textContent.trim()) : [], sid };
    }, id);
    for (const s of sections) {
      await page.goto(`${url}#${s.id}`);
      const r = await look(s.id);
      const label = s.version ? `${s.screen} (${s.version})` : s.screen || s.id;
      if (r.shown.length !== 1 || r.shown[0] !== s.id) problems.push(`opening #${s.id} shows ${r.shown.join(', ') || 'nothing'}, not that screen alone`);
      if (r.page > W || r.app > 0 || r.wide.length) problems.push(`${label} is wider than the phone (${r.wide.join(', ') || 'the page'})`);
      if (r.dock !== H) problems.push(`on ${label}, the bottom bar isn't at the bottom of the phone (at ${r.dock}, not ${H})`);
      for (const b of r.small) problems.push(`on ${label}, the page's "${b}" button is under 44 pixels tall`);
      await shot(page, s.id);
    }
    const home = sections.find((s) => s.home) || sections[sections.length - 1];
    await page.goto(url);
    const first = await look(home.id);
    if (first.shown.length !== 1 || first.shown[0] !== home.id) problems.push(`opened with no address, the page shows ${first.shown.join(', ') || 'nothing'}, not ${home.id}`);
    await page.click(`#${home.id} .notes > summary`);
    await shot(page, 'notes');
    await page.click(`#${home.id} .notes > summary`);
    await page.click(`#${home.id} .pop:not(.notes) > summary`);
    await page.fill(`#${home.id} textarea.cbox`, 'Make the recipe photo bigger, and show the cooking time on it.');
    await shot(page, 'comment');
  } catch (e) {
    problems.push(`the browser check couldn't finish: ${String(e.message).split('\n')[0]}`);
  } finally {
    await browser.close();
  }
  return { problems, shots: n };
}

async function main(args) {
  const opt = (name) => { const i = args.indexOf(`--${name}`); return i >= 0 ? args[i + 1] : null; };
  const file = args.find((a, i) => !a.startsWith('--') && !['--shots', '--scale'].includes(args[i - 1]));
  if (!file || !existsSync(file)) { console.error('Usage: node check-mockup.mjs <built page> [--shots <folder>] [--scale 1|2]'); return 2; }
  const r = checkPage(readFileSync(file, 'utf8'), { guarded: true });
  let note = '';
  if (opt('shots') && r.sections.length) {
    const folder = resolve(opt('shots'));
    mkdirSync(folder, { recursive: true });
    const b = await inBrowser(file, r.sections, folder, Number(opt('scale') || 1));
    if (b.skipped) note = ` No screenshots: ${b.skipped}, so sizes weren't measured either.`;
    else { r.problems.push(...b.problems); note = ` Opened with script off at 390×844; ${b.shots} screenshots in ${folder}.`; }
  }
  for (const w of r.warnings) console.log(`Warning: ${w}`);
  if (r.problems.length) { console.error(`${r.problems.length} problem${r.problems.length > 1 ? 's' : ''}:`); for (const p of r.problems) console.error(`- ${p}`); return 1; }
  console.log(`Mockup check passed: ${r.screens} screen${r.screens === 1 ? '' : 's'}, ${r.versions} version${r.versions === 1 ? '' : 's'}; every link lands on a screen, ${r.screens > 1 ? 'every screen has Back and Next, notes' : 'each version links to the others and has notes'} and its own comment box, with no script needed.${note}`);
  return 0;
}

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) process.exitCode = await main(process.argv.slice(2));
