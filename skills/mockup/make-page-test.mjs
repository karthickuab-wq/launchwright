#!/usr/bin/env node
// Tests for make-page.mjs: the examples pass, and each rule refuses what it should.
// Usage: node skills/mockup/make-page-test.mjs   (plain Node 20+, no packages)
import assert from 'node:assert/strict';
import { existsSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { spawnSync } from 'node:child_process';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { build, check, linkCss, LIST_ID, MARKER, PAGE, PAGE_MARKER, SAVED_MARK, savedFiles, saveScreens } from './make-page.mjs';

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
const usewell = readFileSync(join(HERE, 'examples/usewell/screens.html'), 'utf8');
const ba = readFileSync(join(HERE, 'examples/before-after/screens.html'), 'utf8');
const one = (body, extra = '') => `${extra}<template data-screen="home" data-name="Home">${body}</template>`;
const fails = (src, re) => { const { problems } = check(src); assert.ok(problems.some((p) => re.test(p)), `expected a problem like ${re}, got: ${problems.join(' | ') || 'none'}`); };

ok('both examples pass', () => { assert.deepEqual(check(usewell).problems, []); assert.deepEqual(check(ba).problems, []); });
ok('the examples have the screens they should', () => { assert.equal(check(usewell).screens.length, 9); assert.deepEqual(check(ba).screens.map((s) => s.variants.length), [2, 2, 1]); });
ok('a button with no note is refused', () => fails(one('<button data-go="home">Go</button>'), /no data-note/));
ok('a link with no note is refused', () => fails(one('<a href="#">More</a>'), /link .* no data-note/));
ok('a tap to a missing screen is refused', () => fails(one('<button data-note="x" data-go="nowhere">Go</button>'), /leads to "nowhere"/));
ok('back is fine', () => assert.deepEqual(check(one('<button data-note="Back." data-go="back">Back</button>')).problems, []));
ok('a reserved or bad id is refused', () => { fails('<template data-screen="settings" data-name="S"></template>', /kept by claude\.ai/); fails('<template data-screen="My Screen" data-name="S"></template>', /small letters/); });
ok('a screen with no name is refused', () => fails('<template data-screen="home"></template>', /needs a data-name/));
ok('two versions need labels', () => fails('<template data-screen="a" data-name="A"></template><template data-screen="a"></template>', /data-variant/));
ok('a missing flow screen is refused', () => fails(one('', '<meta name="mockup-flow" content="home gone">'), /names "gone"/));
ok('network loads are refused', () => { fails(one('<img src="https://example.com/a.png">'), /network/); fails(one('', '<style>.a{background:url(https://x.io/b.png)}</style>'), /network/); fails(one('', '<script src="x.js"></script>'), /separate file/); });
ok('placeholder text is refused', () => { fails(one('<p>Lorem ipsum dolor</p>'), /placeholder/); fails(one('<p>TODO</p>'), /placeholder/); });
ok('a before-and-after needs two versions somewhere', () => fails(one('', '<meta name="mockup-kind" content="before-after">'), /two versions/));
ok('the build writes every version of every screen out as its own section, and the main flow first last', () => {
  const page = readFileSync(PAGE, 'utf8');
  assert.ok(page.includes(MARKER) && page.includes(PAGE_MARKER));
  const out = build(usewell, page);
  assert.ok(out.startsWith('<!DOCTYPE html>'));
  assert.ok(!out.includes(MARKER) && !out.includes(PAGE_MARKER) && !/<template\b/.test(out), 'no markers or templates are left');
  assert.ok(out.includes('<title>Usewell mockup</title>'));
  const ids = [...out.matchAll(/<section class="scr( home)?" id="([^"]+)"/g)].map((m) => m[2] + (m[1] ? '*' : ''));
  assert.deepEqual(ids, ['welcome', 'recipe', 'cooked', 'item', 'kitchen', 'add', 'remind', 'plus', LIST_ID, 'today*']);
  assert.match(out, /\.scr:target ~ \.scr\.home \{ display: none; \}/);
});
ok('a tap is a plain link with the same classes, and no tap leaves the page', () => {
  const out = build(usewell);
  assert.ok(!/<button\b[^>]*data-go/.test(out), 'no button still waits for a script');
  assert.match(out, /<a class="a-btn dark" data-go="today" data-note="[^"]*" data-pin="1" href="#today" data-b>Continue with Apple<\/a>/);
  const item = out.slice(out.indexOf('<section class="scr" id="item"'), out.indexOf('<section class="scr" id="kitchen"'));
  assert.match(item, /<a class="uw-back" data-go="back"[^>]*href="#today"/, "back leads to the first screen that taps here");
  assert.match(item, /rel="prev"/);
  const built = build(one('<a data-note="More." href="https://example.com">More</a><form action="/x"><button data-note="Saves." data-go="home">Save</button></form>'));
  assert.ok(!built.includes('example.com') && !built.includes('action='), 'other links lose their address, forms their target');
  assert.match(built, /<div data-form><a data-note="Saves." data-go="home" data-pin="2" href="#home" data-b>Save<\/a><\/div>/);
});
ok("a before-and-after's Now leads to Now, and the page opens on After", () => {
  const out = build(ba);
  const ids = [...out.matchAll(/<section class="scr( home)?" id="([^"]+)"/g)].map((m) => m[2] + (m[1] ? '*' : ''));
  assert.deepEqual(ids, ['book--v1', 'confirm--v1', 'confirm', 'dogs', LIST_ID, 'book*']);
  const now = out.slice(out.indexOf('id="book--v1"'), out.indexOf('id="confirm--v1"'));
  assert.match(now, /data-go="confirm"[^>]*href="#confirm--v1"/);
  assert.match(now, /<nav class="variants"[^>]*><a href="#book--v1" aria-current="page">Now<\/a><a href="#book">After<\/a><\/nav>/);
  assert.match(now, /<textarea class="cbox" id="cb-book--v1" data-screen="book" data-name="Book a groom" data-variant="Now"/);
});
ok("a style choice's tap to its own screen stays on that style", () => {
  const styles = readFileSync(join(HERE, '../design-direction/examples/usewell/styles.html'), 'utf8');
  assert.deepEqual(check(styles).problems, []);
  const out = build(styles);
  const bold = out.slice(out.indexOf('id="today--v2"'), out.indexOf('id="today--v3"'));
  assert.match(bold, /class="app theme-bold"/);
  assert.match(bold, /data-go="today"[^>]*href="#today--v2"/);
  assert.ok(!/rel="(prev|next)"/.test(out), 'one screen has no Back and Next; its versions link to each other');
});
ok('each screen has its notes, numbered as its buttons, and its own comment box with the plain line', () => {
  const out = build(usewell);
  let n = 0;
  for (const m of out.matchAll(/<section class="scr( home)?" id="([^"]+)" data-screen="([^"]+)"[\s\S]*?<\/nav><\/section>/g)) {
    n++;
    const sec = m[0];
    const pins = (sec.match(/\sdata-pin="/g) || []).length;
    assert.equal((sec.match(/<li><span class="pin-n"/g) || []).length, pins, `${m[2]}: one note per noted button`);
    assert.equal((sec.match(/<textarea class="cbox"/g) || []).length, 1, `${m[2]}: one comment box`);
    assert.ok(sec.includes(`data-screen="${m[3]}" data-name=`) && sec.includes(`for="cb-${m[2]}"`));
    assert.match(sec, /<p class="plain">Your words stay in this box while the page is open\. If the button doesn't send them, copy them and paste them in the chat with [A-Z]/);
  }
  assert.equal(n, 9, 'every screen was looked at');
});
ok("the page's styles reach a tap that was a button, as strongly as before", () => {
  assert.equal(linkCss('.a-tabs button { flex: 1 }'), '.a-tabs :is(button,:where(a[data-b])) { flex: 1 }');
  assert.equal(linkCss('.x button:hover, button.y{a:b}'), '.x :is(button,:where(a[data-b])):hover, :is(button,:where(a[data-b])).y{a:b}');
  assert.equal(linkCss('[type=button] { appearance: button }'), '[type=button] { appearance: button }');
  assert.equal(linkCss('@media (min-width: 1px) { .f form { a: b } }'), '@media (min-width: 1px) { .f :is(form,:where(div[data-form])) { a: b } }');
  assert.equal(linkCss('/* a button here */.z{}'), '.z{}');
});
ok('a screen that needs a script, or would break the page, is refused', () => {
  fails(one('<div data-note="Opens it." data-go="home">Go</div>'), /put it on a <button> or an <a>/);
  fails(one('<button data-note="Opens it." onclick="go()">Go</button>'), /runs script/);
  fails(one('', '<script>alert(1)</script>'), /holds a script/);
  fails(one('<style>.a{color:red}</style>'), /style block/);
  fails(one('<button data-note="Opens it."><a data-note="Inner." data-go="home">x</a></button>'), /inside a button/);
  fails(one('<section id="list"><b>Milk</b></section>'), /gives an element its own id \("list"\)/);
  fails('<template data-screen="my--home" data-name="H"></template>', /keeps for its own sections/);
  fails('<template data-screen="lw-list" data-name="H"></template>', /keeps for its own sections/);
});
ok('the examples build well under 256 KiB', () => { for (const src of [usewell, ba]) assert.ok(Buffer.byteLength(build(src)) < 128 * 1024); });
ok('a page built into launchwright-pages gets a .gitignore that keeps it off git', () => {
  const dir = mkdtempSync(join(tmpdir(), 'lw-pages-'));
  try {
    const r = spawnSync(process.execPath, [join(HERE, 'make-page.mjs'), join(HERE, 'examples/usewell/screens.html'), join(dir, 'launchwright-pages', 'mockup.html')], { encoding: 'utf8' });
    assert.equal(r.status, 0, r.stderr);
    assert.equal(readFileSync(join(dir, 'launchwright-pages', '.gitignore'), 'utf8'), '*\n');
    const other = spawnSync(process.execPath, [join(HERE, 'make-page.mjs'), join(HERE, 'examples/usewell/screens.html'), join(dir, 'elsewhere', 'mockup.html')], { encoding: 'utf8' });
    assert.equal(other.status, 0, other.stderr);
    assert.ok(!existsSync(join(dir, 'elsewhere', '.gitignore')));
  } finally { rmSync(dir, { recursive: true, force: true }); }
});
ok('the approved mockup is saved one file per screen, with the shared styles', () => {
  const files = savedFiles(usewell);
  assert.deepEqual([...files.keys()].sort(), ['README.md', 'add.html', 'cooked.html', 'item.html', 'kitchen.html', 'plus.html', 'recipe.html', 'remind.html', 'styles.css', 'today.html', 'welcome.html']);
  const today = files.get('today.html');
  assert.ok(today.startsWith(SAVED_MARK));
  assert.ok(today.includes('Main flow: step 1 of 3.'));
  assert.ok(today.includes('<template data-screen="today"'));
  assert.ok(!today.includes('data-screen="recipe" data-name'), 'a screen file holds only its own screen');
  const css = files.get('styles.css');
  assert.ok(css.includes('.a-card {'), "the page's building blocks are in the shared styles");
  assert.ok(css.includes('--accent: #3F7A5A'), "the app's own theme is in the shared styles");
  assert.ok(!css.includes('.sheet'), "the page's own frame is left out");
  const book = savedFiles(ba).get('book.html');
  assert.ok(book.includes('data-variant="Now"') && book.includes('data-variant="After"') && book.includes('starts from After'));
});
ok('saving again changes nothing, and removes only screen files it made', () => {
  const dir = mkdtempSync(join(tmpdir(), 'lw-saved-'));
  try {
    assert.equal(saveScreens(usewell, dir).written.length, 11);
    assert.equal(saveScreens(usewell, dir).same, true);
    writeFileSync(join(dir, 'notes.html'), '<p>mine</p>');
    const fewer = usewell.replace(/<template data-screen="plus"[\s\S]*?<\/template>/, '').replace(/data-go="plus"/g, 'data-go="back"');
    const again = saveScreens(fewer, dir);
    assert.deepEqual(again.removed, ['plus.html']);
    assert.ok(existsSync(join(dir, 'notes.html')), 'a file it did not make stays');
    const r = spawnSync(process.execPath, [join(HERE, 'make-page.mjs'), join(HERE, 'examples/usewell/screens.html'), '--save', dir], { encoding: 'utf8' });
    assert.equal(r.status, 0, r.stderr);
    assert.match(r.stdout, /Saved the approved screens/);
    const same = spawnSync(process.execPath, [join(HERE, 'make-page.mjs'), join(HERE, 'examples/usewell/screens.html'), '--save', dir], { encoding: 'utf8' });
    assert.match(same.stdout, /already saved in .*; nothing changed/);
  } finally { rmSync(dir, { recursive: true, force: true }); }
});
ok('a mockup with problems is never saved', () => {
  const dir = mkdtempSync(join(tmpdir(), 'lw-saved-'));
  try {
    const bad = join(dir, 'screens.html');
    writeFileSync(bad, one('<button data-go="home">Go</button>'));
    const r = spawnSync(process.execPath, [join(HERE, 'make-page.mjs'), bad, '--save', join(dir, 'approved')], { encoding: 'utf8' });
    assert.equal(r.status, 1);
    assert.ok(!existsSync(join(dir, 'approved')));
    const big = join(dir, 'big.html');
    writeFileSync(big, one(`<p>${'Spinach, eggs and lemons. '.repeat(11000)}</p>`));
    const tooBig = spawnSync(process.execPath, [join(HERE, 'make-page.mjs'), big, '--save', join(dir, 'approved')], { encoding: 'utf8' });
    assert.equal(tooBig.status, 1, 'an oversized mockup is refused');
    assert.match(tooBig.stderr, /must stay under 256 KiB/);
    assert.ok(!existsSync(join(dir, 'approved')));
  } finally { rmSync(dir, { recursive: true, force: true }); }
});
// The build plan's dry run names the saved screens its screen pieces start from (build-plan, section 4).
ok("the build plan's example points each screen piece at a saved screen the mockup has", () => {
  const md = readFileSync(join(HERE, '..', 'build-plan', 'examples', 'usewell.md'), 'utf8');
  const json = md.match(/```json\n([\s\S]*?)\n```/)[1].split('\n').filter((l) => !/^\s*<!--/.test(l));
  const seen = new Map();
  for (const line of json) { const m = line.match(/^\s*(\{ "id": .*\}),?$/); if (m) seen.set(JSON.parse(m[1]).id, JSON.parse(m[1])); }
  const saved = savedFiles(usewell);
  const withMockup = [...seen.values()].filter((p) => p.mockup);
  assert.ok(withMockup.length >= 6, 'the screen pieces name their mockup screens');
  for (const p of withMockup) for (const f of p.mockup) {
    assert.match(f, /^mockup\/approved\/[a-z0-9-]+\.html$/, `${p.id} names ${f}`);
    assert.ok(saved.has(f.split('/').pop()), `${p.id} names ${f}, which the mockup doesn't have`);
  }
  const named = new Set(withMockup.flatMap((p) => p.mockup.map((f) => f.split('/').pop())));
  for (const name of saved.keys()) if (name.endsWith('.html')) assert.ok(named.has(name), `no piece builds ${name}`);
});
console.log('All make-page tests passed.');
