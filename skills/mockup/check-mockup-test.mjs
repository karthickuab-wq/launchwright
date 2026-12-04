#!/usr/bin/env node
// Tests for check-mockup.mjs and the built page's extras: the built examples pass, each broken page
// is caught, and the page's small script keeps a comment with its screen. Plain Node, no browser.
// Usage: node skills/mockup/check-mockup-test.mjs   (plain Node 20+, no packages)
import assert from 'node:assert/strict';
import { mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { spawnSync } from 'node:child_process';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import vm from 'node:vm';
import { checkPage } from './check-mockup.mjs';
import { build } from './make-page.mjs';

// The test's scratch folders go under the temporary folder. Inside a git repo the test didn't make, a
// script run there could find that repo and commit or push to it, so the test doesn't run (D-86).
{
  const outer = spawnSync('git', ['rev-parse', '--show-toplevel'], { cwd: tmpdir(), encoding: 'utf8' });
  if (outer.status === 0) {
    console.error(`Not run: the temporary folder ${tmpdir()} is inside the git repo at ${outer.stdout.trim()}. Set TMPDIR to a folder outside any git repo and run it again.`);
    process.exit(1);
  }
}

const HERE = dirname(fileURLToPath(import.meta.url));
const ok = (name, fn) => { fn(); console.log(`ok - ${name}`); };
const usewell = build(readFileSync(join(HERE, 'examples/usewell/screens.html'), 'utf8'));
const ba = build(readFileSync(join(HERE, 'examples/before-after/screens.html'), 'utf8'));
const styles = build(readFileSync(join(HERE, '../design-direction/examples/usewell/styles.html'), 'utf8'));
const finds = (html, re) => { const { problems } = checkPage(html); assert.ok(problems.some((p) => re.test(p)), `expected a problem like ${re}, got: ${problems.join(' | ') || 'none'}`); };

ok('the built examples pass, with the first-open screen as a warning', () => {
  const u = checkPage(usewell);
  assert.deepEqual(u.problems, []);
  assert.equal(u.screens, 9);
  assert.deepEqual(u.warnings, ['"welcome" is reachable only from the list of screens, not by tapping through the app']);
  const b = checkPage(ba);
  assert.deepEqual(b.problems, []);
  assert.equal(b.versions, 5);
  assert.deepEqual(checkPage(styles).problems, []);
});
ok('a link that lands on no screen, or leaves the page, is caught', () => {
  finds(usewell.replace('href="#recipe"', 'href="#recipes"'), /link to "#recipes" lands on no screen/);
  finds(usewell.replace('href="#recipe"', 'href="https://example.com/"'), /leaves the page/);
});
ok('a tap that still waits for the script is caught', () => {
  finds(usewell.replace(/<a (class="a-btn dark" data-go="today"[^>]*) href="#today" data-b>Continue with Apple<\/a>/, '<button $1>Continue with Apple</button>'), /waits for the page's script/);
  finds(usewell.replace('data-go="today"', 'onclick="go()" data-go="today"'), /runs script/);
});
ok('a screen with no Back or Next, or no way to the list, is caught', () => {
  const at = usewell.indexOf('id="recipe"');
  const noBack = usewell.slice(0, at) + usewell.slice(at).replace(/<a href="#[^"]+" data-i="back" rel="prev">Back<\/a>\n/, '');
  finds(noBack, /recipe has no Back/);
  finds(usewell.slice(0, at) + usewell.slice(at).replace(' rel="next"', ''), /recipe has no Next/);
  finds(usewell.slice(0, at) + usewell.slice(at).replace('<a href="#lw-screens" data-i="screens">Screens</a>', ''), /recipe has no way to the list/);
});
ok('a screen no link reaches, or the list leaving one out, is caught', () => {
  const cut = usewell.replace(/href="#plus"/g, 'href="#today"');
  finds(cut, /plus can't be reached by any link/);
  finds(cut, /the list of screens doesn't reach "plus"/);
});
ok("an id inside a screen that repeats or takes a screen's address is caught", () => {
  // A part of the List screen called "detail" took the Detail screen's address (review, Dec 3, 2026)
  const src = '<meta name="mockup-flow" content="home">'
    + '<template data-screen="home" data-name="Home"><button data-go="list" data-note="Opens the list.">List</button></template>'
    + '<template data-screen="list" data-name="List"><section id="detail"><b>Milk</b></section><button data-go="detail" data-note="Opens it.">Milk</button></template>'
    + '<template data-screen="detail" data-name="Detail"><button data-go="back" data-note="Goes back.">Back</button></template>';
  finds(build(src), /the id "detail" is on the page 2 times, so a link to that screen can show the wrong part/);
  finds(build(src.replace('<template data-screen="detail" data-name="Detail">', '<template data-screen="detail" data-name="Detail"><label for="qty">Qty <input id="qty"></label>').replace('<template data-screen="detail" data-name="Detail">', '<template data-screen="detail" data-name="Detail" data-variant="A">') + '<template data-screen="detail" data-variant="B"><input id="qty"></template>'), /the id "qty" is on the page 2 times/);
});
ok("each version's comments sit on that version", () => {
  assert.match(ba, /<section class="scr" id="book--v1"[\s\S]*?data-screen-root="book--v1"/);
  assert.match(ba, /<section class="scr home" id="book"[\s\S]*?data-screen-root="book"/);
});
ok('a comment box that is missing, tied to another screen, or without its plain line is caught', () => {
  finds(usewell.replace('data-screen="item" data-name="An item"', 'data-screen="today" data-name="An item"'), /item's comment box is tied to today/);
  finds(usewell.replace(/<textarea class="cbox" id="cb-kitchen"[^>]*><\/textarea>/, ''), /kitchen has 0 comment boxes/);
  const at = usewell.indexOf('id="cooked"');
  finds(usewell.slice(0, at) + usewell.slice(at).replace(/<p class="plain">[^<]*<\/p>/, ''), /cooked's comment box has no plain line/);
});
ok('notes that miss a button, or repeat its name, are caught', () => {
  finds(usewell.replace(/<li><span class="pin-n" aria-hidden="true">1<\/span>[\s\S]*?<\/li>/, ''), /notes list shows \d+ notes for \d+ noted buttons/);
  finds(usewell.replace('<span class="w">Opens the spinach.', '<span class="w">Spinach: opens it.'), /the note for "Spinach" starts by repeating its name/);
});
ok('a page that opens on the wrong screen, or shows them all, is caught', () => {
  finds(usewell.replace('<section class="scr home" id="today"', '<section class="scr" id="today"').replace('<section class="scr" id="welcome"', '<section class="scr home" id="welcome"'), /must be the last section/);
  finds(usewell.replace('.scr:target ~ .scr.home { display: none; }', ''), /one screen at a time/);
  finds('<!DOCTYPE html><html><body><template data-screen="a"></template><script>try{}catch(e){}</script></body></html>', /no screens written out as sections/);
});
ok("the page's script must be old-style and inside try", () => {
  finds(usewell.replace("'use strict';", "'use strict'; const x = () => 1;"), /isn't old-style JavaScript/);
  finds(usewell.replace(/try \{/g, 'if (1) {'), /isn't inside try/);
});
ok('a page over 256 KiB is caught', () => finds(usewell.replace('</body>', `<!--${'x'.repeat(200 * 1024)}-->\n</body>`), /must stay under 256 KiB/));
ok('the command says what it found, and its exit code', () => {
  const dir = mkdtempSync(join(tmpdir(), 'lw-check-'));
  try {
    writeFileSync(join(dir, 'good.html'), usewell);
    writeFileSync(join(dir, 'bad.html'), usewell.replace('href="#recipe"', 'href="#recipes"'));
    const good = spawnSync(process.execPath, [join(HERE, 'check-mockup.mjs'), join(dir, 'good.html')], { encoding: 'utf8' });
    assert.equal(good.status, 0, good.stderr);
    assert.match(good.stdout, /Mockup check passed: 9 screens, 9 versions; every link lands on a screen, every screen has Back and Next/);
    const bad = spawnSync(process.execPath, [join(HERE, 'check-mockup.mjs'), join(dir, 'bad.html')], { encoding: 'utf8' });
    assert.equal(bad.status, 1);
    assert.match(bad.stderr, /lands on no screen/);
    assert.equal(spawnSync(process.execPath, [join(HERE, 'check-mockup.mjs')], { encoding: 'utf8' }).status, 2);
  } finally { rmSync(dir, { recursive: true, force: true }); }
});

// The extras, run in a stand-in for the few page parts they touch (no packages): a comment is kept
// with its own screen and version, an empty one is refused, and Copy all gathers them.
function standIn(html) {
  const store = new Map();
  const make = (tag, attrs = {}, parent = null) => {
    const el = {
      nodeType: 1, tagName: tag.toUpperCase(), attrs: { ...attrs }, parentNode: parent, children: [], listeners: {}, hidden: 'hidden' in attrs, value: '', textContent: '', className: attrs.class || '', disabled: false,
      classList: { contains: (c) => el.className.split(' ').includes(c), add: (c) => { if (!el.classList.contains(c)) el.className = `${el.className} ${c}`.trim(); }, remove: (c) => { el.className = el.className.split(' ').filter((x) => x !== c).join(' '); } },
      getAttribute: (n) => (n in el.attrs ? el.attrs[n] : null), hasAttribute: (n) => n in el.attrs, setAttribute: (n, v) => { el.attrs[n] = String(v); },
      addEventListener: (t, fn) => { (el.listeners[t] ||= []).push(fn); }, focus() {}, select() {},
      click() { for (let n = el; n; n = n.parentNode) for (const fn of n.listeners.click || []) fn({ target: el }); },
      querySelector: (sel) => el.querySelectorAll(sel)[0] || null,
      querySelectorAll: (sel) => { const out = []; const walk = (n) => { for (const c of n.children) { if (matches(c, sel)) out.push(c); walk(c); } }; walk(el); return out; },
    };
    if (parent) parent.children.push(el);
    return el;
  };
  // A selector of one tag, class, [attribute] or tag.class, or a list of them: all the extras use
  const matches = (el, sel) => sel.split(',').some((one) => {
    const m = one.trim().match(/^([a-z]*)((?:\.[\w-]+)*)((?:\[[\w-]+(?:="[^"]*")?\])*)$/i);
    if (!m) return false;
    if (m[1] && el.tagName !== m[1].toUpperCase()) return false;
    for (const c of m[2].split('.').filter(Boolean)) if (!el.classList.contains(c)) return false;
    for (const a of m[3].matchAll(/\[([\w-]+)(?:="([^"]*)")?\]/g)) if (!el.hasAttribute(a[1]) || (a[2] != null && el.getAttribute(a[1]) !== a[2])) return false;
    return true;
  });
  // Build the tree from the page's tags (attributes and nesting only; enough for the extras)
  const doc = make('#document');
  let at = doc;
  const VOID = /^(meta|link|br|img|input|hr|source|wbr)$/i;
  const body = html.slice(0, html.lastIndexOf('<script>'));
  for (const t of body.matchAll(/<!--[\s\S]*?-->|<\/([a-z][\w-]*)\s*>|<([a-z][\w-]*)((?:[^>"']|"[^"]*"|'[^']*')*)>/gi)) {
    if (t[0].startsWith('<!--')) continue;
    if (t[1]) { if (at.parentNode && at.tagName === t[1].toUpperCase()) at = at.parentNode; continue; }
    const attrs = {};
    for (const a of t[3].matchAll(/([\w-]+)(?:\s*=\s*"([^"]*)")?/g)) attrs[a[1]] = a[2] ?? '';
    const el = make(t[2], attrs, at);
    if (!VOID.test(t[2]) && !t[3].endsWith('/')) at = el;
  }
  const byId = (id) => doc.querySelectorAll(`[id="${id}"]`)[0] || null;
  const document = { querySelector: doc.querySelector, querySelectorAll: doc.querySelectorAll, getElementById: byId, addEventListener: doc.addEventListener, title: 'Usewell mockup' };
  const window = {
    document, navigator: {}, location: { pathname: '/m.html' }, setTimeout: () => 0, clearTimeout: () => {}, Date, JSON, Array,
    localStorage: { getItem: (k) => (store.has(k) ? store.get(k) : null), setItem: (k, v) => store.set(k, String(v)) },
  };
  window.window = window;
  const script = html.slice(html.lastIndexOf('<script>') + 8, html.lastIndexOf('</script>'));
  vm.runInNewContext(script, window);
  return { doc, byId, store };
}
ok("the page's extras keep a comment with its own screen and version, and Copy all gathers them", () => {
  const { byId, store } = standIn(ba);
  const box = byId('cb-book--v1');
  const panel = box.parentNode;
  const send = panel.querySelector('[data-send]');
  assert.equal(send.textContent, 'Save comment', 'the button says what it does here');
  send.click();
  assert.match(panel.querySelector('[data-msg]').textContent, /Write or say something first/);
  box.value = '  Bigger times, please.  ';
  send.click();
  assert.equal(box.value, '');
  assert.match(panel.querySelector('[data-msg]').textContent, /^Saved on this phone\.$|^Saved in this browser\.$/);
  const kept = JSON.parse(store.get([...store.keys()].find((k) => k.startsWith('lw-mockup:'))));
  assert.deepEqual(kept.map((c) => [c.screen, c.name, c.variant, c.text]), [['book', 'Book a groom', 'Now', 'Bigger times, please.']]);
  const mine = byId('cb-confirm').parentNode.querySelector('[data-mine]');
  assert.equal(mine.hidden, false, 'every screen shows the comments kept so far');
  assert.match(mine.querySelector('[data-count]').textContent, /You have 1 comment/);
  mine.querySelector('[data-copyall]').click();
  assert.equal(mine.querySelector('.copyout').value, 'Usewell mockup, my comments:\n• Book a groom (Now): Bigger times, please.');
});
console.log('All check-mockup tests passed.');
