#!/usr/bin/env node
// Builds a mockup page from an app's screens file, and checks the screens file first.
// The page (page.html, beside this script) is the same for every app; the screens file holds one
// app's screens, its theme and a few settings (SKILL.md, "The screens file").
//
// The built page moves between screens with plain links and needs no script (D-81): some phone
// viewers never run a page's script. So every version of every screen is written out as its own
// <section class="scr" id="…">, in this shape:
// - the section's id is the screen's id for the version the page opens on, and <id>--v<n> for the
//   others (n counts the screen's versions from 1); the main flow's first screen comes last, as
//   class "home", and CSS (:target) shows the section the address names, or that one
// - a top bar with the page's title, the screen's name (and version) and where it is ("2 of 9"),
//   then the versions as links to each other's sections, when there's more than one
// - the screen in <main class="stage"><div class="app theme-…"><div class="screen"
//   data-screen-root="<section id>">, so each version's comments sit on that version; each <button data-go> becomes <a href="#…" data-b> with the same
//   classes (the page's styles for button reach it too), each <a data-go> gets its href, other
//   links lose theirs, and forms become divs, so no tap leaves the page
// - a tap leads to the target's version with the same label if it has one (Now leads to Now),
//   else to the version it opens on; back leads to the first screen that taps to this one
// - a bottom bar: Back (the screen whose Next leads here, else the list), Screens (the list),
//   Notes and Comment (each a <details> that opens a panel), and Next (or Start again)
// - the notes: one line per noted button, numbered as the button's data-pin
// - the comment box: <textarea class="cbox" data-screen data-name data-variant>, its button, and a
//   plain line saying the words stay there while the page is open, to copy into the chat
// - the list of every screen is the section "lw-screens", just before the home section
// The page's small script only adds extras: it keeps and sends each screen's comment.
//
// Checks, each a reason to refuse the build:
// - every screen has an id of small letters, digits and dashes, not one claude.ai keeps for itself
//   (settings, sidebar, customize, upgrade, downloads, comment-…), and a name
// - every button, link and tap target has a note (data-note) saying what it does
// - every tap target (data-go) leads to a screen that exists, or back, and is a button or a link
// - no screen holds a script, an onclick-style attribute, a style block, an id of its own, or a
//   button or link inside another (the page works with no script, a screen's style would reach every
//   screen, and an id would repeat on the page or take a screen's address)
// - the main flow (mockup-flow) names screens that exist
// - nothing loads from the network, so the page opens offline and as a Claude artifact page
// - no placeholder text (lorem ipsum, "placeholder", TODO, TBD), because a mockup shows real content
// - the page stays under 256 KiB
//
// Usage: node make-page.mjs <screens file> <page to write>
//        node make-page.mjs <screens file> --check   (checks only, writes nothing)
//        node make-page.mjs <screens file> --save <folder>
//          (once the mockup is approved: saves it for the build, one file per screen, styles.css with
//          the shared styles, and README.md listing the screens; it changes nothing when the folder
//          already holds the same, and removes only screen files it made itself)
// Exit code: 0 built (or checked) with no problems, 1 problems (each listed), 2 a usage mistake.
// Plain Node 20+, no packages.

import { existsSync, readdirSync, readFileSync, rmSync, writeFileSync, mkdirSync } from 'node:fs';
import { basename, dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { STAMP, stampPage } from '../../scripts/check-page.mjs';

// A page written into launchwright-pages/ is for this computer only: the folder gets a .gitignore
// holding * the first time, so no commit ever takes a page with it.
function keepPagesLocal(file) {
  const dir = dirname(resolve(file));
  if (basename(dir) === 'launchwright-pages' && !existsSync(join(dir, '.gitignore'))) writeFileSync(join(dir, '.gitignore'), '*\n');
}

const HERE = dirname(fileURLToPath(import.meta.url));
export const PAGE = join(HERE, 'page.html');
export const MARKER = '<!--MOCKUP:SCREENS-->';
export const PAGE_MARKER = '<!--MOCKUP:PAGE-->';
export const LIST_ID = 'lw-screens';
export const MAX_BYTES = 256 * 1024;
const RESERVED = /^(settings|sidebar|customize|upgrade|downloads|comment-.*)$/;
// Who the comment box's plain line names. In a version built for a tool on the user's own
// computer, the tool's name is filled in below; the source runs as the other versions.
let HELPER = 'Claude';
let LOCAL = false;
const ATTR = (tag, name) => {
  const m = tag.match(new RegExp(`\\s${name}\\s*=\\s*("([^"]*)"|'([^']*)')`, 'i'));
  return m ? (m[2] ?? m[3]) : null;
};
const lineOf = (text, index) => text.slice(0, index).split('\n').length;

// Returns { problems: [...], screens: [{ id, name, variants }] }.
export function check(src) {
  const problems = [];
  const say = (i, what) => problems.push(`line ${lineOf(src, i)}: ${what}`);
  const screens = new Map();
  const templates = [...src.matchAll(/<template\b([^>]*)>([\s\S]*?)<\/template>/gi)];
  if (!templates.length) problems.push('no screens: add a <template data-screen="…" data-name="…"> for each screen');
  const gos = [];
  for (const m of templates) {
    const open = `<template${m[1]}>`;
    const id = ATTR(open, 'data-screen');
    if (id == null) { say(m.index, 'a <template> without data-screen'); continue; }
    if (!/^[a-z][a-z0-9-]*$/.test(id)) say(m.index, `screen id "${id}" must be small letters, digits and dashes, starting with a letter`);
    else if (RESERVED.test(id)) say(m.index, `screen id "${id}" is kept by claude.ai for its own use; pick another`);
    const name = ATTR(open, 'data-name');
    const variant = ATTR(open, 'data-variant');
    if (!screens.has(id)) {
      if (!name) say(m.index, `screen "${id}" needs a data-name, the name the user sees`);
      screens.set(id, { id, name: name || id, variants: [] });
    }
    const s = screens.get(id);
    if (s.variants.length && (!variant || !s.variants[0])) say(m.index, `screen "${id}" has more than one version, so each needs a data-variant label (for example Now and After)`);
    if (s.variants.includes(variant)) say(m.index, `screen "${id}" has two versions called "${variant}"`);
    s.variants.push(variant);
    if (/<template\b/i.test(m[2])) say(m.index, `screen "${id}" has a template inside it; screens can't be nested`);
    if (id.includes('--') || id.startsWith('lw-')) say(m.index, `screen id "${id}" has -- in it or starts with lw-, which the page keeps for its own sections; pick another`);
    if (/<style\b/i.test(m[2])) say(m.index, `screen "${id}" holds a style block; put it in the style block at the top (a version's own look goes under its data-theme), because every screen is on the page at once`);
    // Tap targets inside the screen
    const bodyAt = m.index + open.length;
    for (const t of m[2].matchAll(/<([a-z][a-z0-9-]*)\b[^>]*>/gi)) {
      const tag = t[0], el = t[1].toLowerCase();
      const go = ATTR(tag, 'data-go');
      const tappable = el === 'button' || el === 'a' || go != null || /\srole\s*=\s*["']button["']/i.test(tag);
      if (tappable && !ATTR(tag, 'data-note')) say(bodyAt + t.index, `a ${el === 'a' ? 'link' : el === 'button' ? 'button' : 'tap target'} in screen "${id}" has no data-note saying what it does: ${tag.slice(0, 90)}`);
      if (go != null) gos.push({ go, at: bodyAt + t.index, id });
      if (go != null && el !== 'button' && el !== 'a') say(bodyAt + t.index, `a tap in screen "${id}" that moves (data-go) is on a <${el}>; put it on a <button> or an <a>, which the page turns into a link: ${tag.slice(0, 90)}`);
      const ownId = ATTR(tag, 'id');
      if (ownId != null) say(bodyAt + t.index, `screen "${id}" gives an element its own id ("${ownId}"); every screen and version is on the page at once, so an id would repeat or take a screen's address. Take it out (to tie a label to its box, put the box inside the label): ${tag.slice(0, 90)}`);
      if (/\son[a-z]+\s*=/i.test(tag)) say(bodyAt + t.index, `screen "${id}" has a tap that runs script (${tag.match(/\s(on[a-z]+)\s*=/i)[1]}); the page must work with none, so use data-go: ${tag.slice(0, 90)}`);
    }
    // A button or link inside another: the page's links can't nest
    const taps = [];
    for (const t of m[2].matchAll(/<(\/?)(button|a)\b[^>]*>/gi)) {
      const el = t[2].toLowerCase();
      if (t[1]) { taps.pop(); continue; }
      if (taps.length) say(bodyAt + t.index, `screen "${id}" has a ${el === 'a' ? 'link' : 'button'} inside a ${taps[taps.length - 1] === 'a' ? 'link' : 'button'}; a tap can't hold another tap`);
      taps.push(el);
    }
  }
  for (const g of gos) if (g.go !== 'back' && !screens.has(g.go)) say(g.at, `screen "${g.id}" leads to "${g.go}", which isn't a screen`);
  const flowTag = src.match(/<meta\b[^>]*name\s*=\s*["']mockup-flow["'][^>]*>/i);
  if (flowTag) for (const id of (ATTR(flowTag[0], 'content') || '').split(/\s+/).filter(Boolean)) if (!screens.has(id)) say(flowTag.index, `the main flow names "${id}", which isn't a screen`);
  const kind = src.match(/<meta\b[^>]*name\s*=\s*["']mockup-kind["'][^>]*>/i);
  if (kind && !['new', 'before-after', 'styles'].includes(ATTR(kind[0], 'content'))) say(kind.index, 'mockup-kind must be new, before-after or styles');
  if (kind && ATTR(kind[0], 'content') === 'before-after' && ![...screens.values()].some((s) => s.variants.length > 1)) say(kind.index, 'a before-and-after mockup needs at least one screen with two versions');
  // Nothing from the network
  for (const n of src.matchAll(/<(?:script|img|link|iframe|video|audio|source)\b[^>]*\s(?:src|href)\s*=\s*["']?(?:https?:)?\/\/[^>]*>|url\(\s*["']?(?:https?:)?\/\/[^)]*\)|@import\b/gi)) say(n.index, `loads something from the network, so the page won't open offline: ${n[0].slice(0, 80)}`);
  for (const n of src.matchAll(/<script\b[^>]*\bsrc\s*=|<link\b[^>]*rel\s*=\s*["']?stylesheet/gi)) say(n.index, 'loads a separate file; keep everything inside the screens file');
  for (const n of src.matchAll(/<script\b(?![^>]*\bsrc\s*=)/gi)) say(n.index, 'holds a script; the page must work with none, so take it out (taps move with data-go)');
  // Real content only
  for (const n of src.matchAll(/lorem ipsum|\bplaceholder text\b|\bTODO\b|\bTBD\b|\bFIXME\b|\bxxx+\b/gi)) say(n.index, `placeholder text ("${n[0]}"); a mockup shows real content`);
  return { problems, screens: [...screens.values()] };
}

// ---------- The build: every version of every screen written out as its own section ----------
const esc = (t) => String(t).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]);
const NAMED = { amp: '&', lt: '<', gt: '>', quot: '"', apos: "'", nbsp: '\u00A0' };
const unesc = (t) => String(t ?? '').replace(/&(#x[0-9a-f]+|#\d+|[a-z]+);/gi, (m, e) => (e[0] === '#' ? String.fromCodePoint(e[1] === 'x' || e[1] === 'X' ? parseInt(e.slice(2), 16) : Number(e.slice(1))) : NAMED[e.toLowerCase()] ?? m));
const TAG = /<!--[\s\S]*?-->|<\/([a-zA-Z][\w-]*)\s*>|<([a-zA-Z][\w-]*)((?:[^>"']|"[^"]*"|'[^']*')*)>/g;
const VOID = /^(area|base|br|col|embed|hr|img|input|link|meta|source|track|wbr)$/i;
const dropAttr = (attrs, name) => attrs.replace(new RegExp(`\\s${name}(?:\\s*=\\s*(?:"[^"]*"|'[^']*'|[^\\s"'>]+))?(?=[\\s/]|$)`, 'gi'), '');
const addAttr = (attrs, more) => (/\/\s*$/.test(attrs) ? attrs.replace(/\s*\/\s*$/, `${more} /`) : `${attrs}${more}`);
const has = (tag, name) => new RegExp(`\\s${name}(?=[\\s=/>]|$)`, 'i').test(tag);

// The screens, as the page shows them: { app, title, kind, flow, order, screens: Map(id -> screen) }
export function model(src) {
  const kind = meta(src, 'kind') || 'new';
  const app = unesc(meta(src, 'app') || 'Your app');
  const screens = new Map();
  const order = [];
  for (const m of src.matchAll(/<template\b([^>]*)>([\s\S]*?)<\/template>/gi)) {
    const open = `<template${m[1]}>`;
    const id = ATTR(open, 'data-screen');
    if (!id || !/^[a-z][a-z0-9-]*$/.test(id)) continue;
    if (!screens.has(id)) {
      screens.set(id, { id, name: unesc(ATTR(open, 'data-name') || id), about: '', group: unesc(ATTR(open, 'data-group') || 'Screens'), versions: [], pick: 0, chosen: false });
      order.push(id);
    }
    const s = screens.get(id);
    if (!s.about && ATTR(open, 'data-about')) s.about = unesc(ATTR(open, 'data-about'));
    s.versions.push({ label: unesc(ATTR(open, 'data-variant') || ''), theme: ATTR(open, 'data-theme') || '', body: m[2] });
    // Which version the page opens on: the one marked data-default, else the last (the "after") in a
    // before-and-after mockup, else the first.
    if (has(open, 'data-default')) { s.pick = s.versions.length - 1; s.chosen = true; }
    else if (kind === 'before-after' && !s.chosen) s.pick = s.versions.length - 1;
  }
  const flow = (meta(src, 'flow') || '').split(/\s+/).filter((id) => screens.has(id));
  return { app, title: unesc(meta(src, 'title') || `${app} mockup`), kind, flow, order, screens };
}

export const sectionId = (s, i) => (i === s.pick ? s.id : `${s.id}--v${i + 1}`);

// A note's label: data-note-label if given, else the button's own words (its bold line, or its
// first line with words in it, not an icon alone), else its aria-label.
function innerOf(body, from, name) {
  if (VOID.test(name)) return '';
  const re = new RegExp(`<(/?)${name}\\b[^>]*>`, 'gi');
  re.lastIndex = from;
  let depth = 1;
  for (let m = re.exec(body); m; m = re.exec(body)) {
    depth += m[1] ? -1 : 1;
    if (!depth) return body.slice(from, m.index);
  }
  return body.slice(from);
}
function noteLabel(tag, inner) {
  const words = (h) => unesc(h.replace(/<(svg|style|script)\b[\s\S]*?<\/\1>/gi, '').replace(/<br\b[^>]*>|<\/?(?:div|p|li|ul|ol|h[1-6]|section|header|footer|table|tr|small|label)\b[^>]*>/gi, '\n').replace(/<[^>]*>/g, ''));
  const bold = inner.match(/<(b|strong|h1|h2|h3)\b[^>]*>([\s\S]*?)<\/\1>/i);
  const line = words(inner).split('\n').filter((x) => /[A-Za-z0-9\u00C0-\uFFEF]/.test(x) && !/^[\s\u2190-\u2BFF\uFE0F\u200D\uD83C-\uDBFF\uDC00-\uDFFF]+$/.test(x))[0];
  const t = unesc(ATTR(tag, 'data-note-label') || '') || (bold && words(bold[2])) || line || unesc(ATTR(tag, 'aria-label') || '');
  return t.replace(/\s+/g, ' ').trim().slice(0, 60) || 'This button';
}

// One version's screen with its taps as plain links. Returns { html, notes: [{ label, note }] }.
export function linkScreen(body, hrefFor) {
  const notes = [];
  const buttons = [];
  const html = body.replace(TAG, (all, end, name, attrs, at) => {
    if (all.startsWith('<!--')) return all;
    if (end) {
      const e = end.toLowerCase();
      if (e === 'button') return buttons.pop() === 'a' ? '</a>' : all;
      if (e === 'form') return '</div>';
      return all;
    }
    const el = name.toLowerCase();
    const go = ATTR(all, 'data-go');
    let tag = name;
    let a = attrs;
    if (ATTR(all, 'data-note') != null) {
      notes.push({ label: noteLabel(all, innerOf(body, at + all.length, el)), note: unesc(ATTR(all, 'data-note')) });
      a = addAttr(a, ` data-pin="${notes.length}"`);
    }
    if (el === 'button') {
      // A button that leads nowhere becomes a link with no address: it looks the same, and no tap on
      // the page needs a script (check-page.mjs, D-83). Its note still shows in Notes.
      tag = 'a';
      a = go != null ? addAttr(dropAttr(dropAttr(a, 'type'), 'href'), ` href="#${hrefFor(go)}" data-b`) : addAttr(dropAttr(dropAttr(a, 'type'), 'href'), ' data-b');
      buttons.push('a');
    } else if (el === 'a') {
      a = dropAttr(a, 'href');
      if (go != null) a = addAttr(a, ` href="#${hrefFor(go)}"`);
    } else if (el === 'form') {
      tag = 'div';
      a = addAttr(dropAttr(dropAttr(a, 'action'), 'method'), ' data-form');
    }
    return `<${tag}${a}>`;
  });
  return { html, notes };
}

// The page's styles reach a tap that was a button (now <a data-b>) and a form (now <div data-form>),
// as strongly as before (:where adds nothing to a rule's weight).
export function linkCss(css) {
  const swap = { button: ':is(button,:where(a[data-b]))', form: ':is(form,:where(div[data-form]))' };
  return css.replace(/\/\*[\s\S]*?\*\//g, '').replace(/(^|[{};])([^{};@]*)(?=\{)/g, (all, lead, sel) => lead + sel.replace(/(^|[\s>+~,(])(button|form)(?=$|[\s.:[#>+~,)])/gi, (m, b, t) => b + swap[t.toLowerCase()]));
}

const notesPanel = (id, notes) => `<details class="pop notes" name="p-${id}"><summary data-i="notes">Notes<span class="count">${notes.length ? `· ${notes.length}` : ''}</span></summary><div class="panel"><div class="head"><b>About this screen</b><small>Not part of your app: what each button does. Tap Notes again to hide them.</small></div>${notes.length ? `<ol>${notes.map((n, i) => `<li><span class="pin-n" aria-hidden="true">${i + 1}</span><span><b>${esc(n.label)}</b><span class="w">${esc(n.note)}</span></span></li>`).join('')}</ol>` : '<p class="none">Nothing to tap on this screen.</p>'}</div></details>`;
const commentPanel = (id, s, label) => `<details class="pop" name="p-${id}"><summary class="primary" data-i="comment">Comment</summary><div class="panel"><div class="head"><b>Comment on ${esc(s.name)}${label ? ` (${esc(label)})` : ''}</b><small>Not part of your app: your note about this screen.</small></div>`
  + `<label class="hint" for="cb-${id}">Say what you'd change, or what you like.${LOCAL ? '' : " You can talk instead of typing: use your keyboard's microphone."}</label>`
  + `<textarea class="cbox" id="cb-${id}" data-screen="${s.id}" data-name="${esc(s.name)}" data-variant="${esc(label)}" maxlength="3000" placeholder="For example: make this button bigger"></textarea>`
  + `<button type="button" class="btn" data-send>${LOCAL ? 'Save comment' : 'Send'}</button><p class="msg" data-msg role="status"></p>`
  + `<p class="plain">Your words stay in this box while the page is open. If the button doesn't send them, copy them and paste them in the chat with ${esc(HELPER)}.</p>`
  + '<div class="mine" data-mine hidden><span data-count></span><button type="button" class="btn quiet" data-copyall>Copy all my comments</button><textarea class="copyout" readonly hidden aria-label="Your comments, to copy"></textarea></div></div></details>';

// Every section of the page, the home section last. Returns { html, sections: [{ id, screen, version }] }.
export function sections(m) {
  const { screens, order, flow } = m;
  const start = flow[0] || order[0];
  if (!start) return { html: '<section class="scr home" id="none"><p class="empty">This mockup has no screens yet.</p></section>', sections: [] };
  const nextOf = (id) => {
    const fi = flow.indexOf(id);
    if (fi >= 0 && fi < flow.length - 1) return flow[fi + 1];
    const oi = order.indexOf(id);
    return oi < order.length - 1 ? order[oi + 1] : null;
  };
  // Back: the screen whose Next leads here (the main flow's first), else the list of screens
  const prev = new Map();
  for (const id of [...flow, ...order]) { const n = nextOf(id); if (n && !prev.has(n)) prev.set(n, id); }
  // A tap's back: the first screen that taps to this one, else Back's screen
  const from = new Map();
  for (const id of [...flow, ...order]) for (const v of screens.get(id).versions) for (const g of v.body.matchAll(/\sdata-go\s*=\s*["']([^"']+)["']/gi)) if (g[1] !== id && screens.has(g[1]) && !from.has(g[1])) from.set(g[1], id);
  // A link to a screen opens its version with the same label, if it has one, else the one it opens on
  const to = (id, label) => { const t = screens.get(id); const k = label ? t.versions.findIndex((v) => v.label === label) : -1; return sectionId(t, k >= 0 ? k : t.pick); };
  const many = order.length > 1;
  const out = [];
  const list = [];
  let home = '';
  for (const id of order) {
    const s = screens.get(id);
    s.versions.forEach((v, i) => {
      const sid = sectionId(s, i);
      const label = s.versions.length > 1 ? v.label : '';
      const backTo = from.get(id) || prev.get(id);
      const hrefFor = (go) => (go === id ? sid : go === 'back' ? (backTo ? to(backTo, label) : sid) : screens.has(go) ? to(go, label) : LIST_ID);
      const { html, notes } = linkScreen(v.body, hrefFor);
      const nx = nextOf(id);
      const parts = [
        `<section class="scr${id === start && i === s.pick ? ' home' : ''}" id="${sid}" data-screen="${id}"${label ? ` data-version="${esc(label)}"` : ''}>`,
        `<header class="bar"><div class="t"><small>${esc(m.title)} · <span data-page-version>${STAMP}:short</span></small><b>${esc(s.name)}${label ? ` · ${esc(label)}` : ''}</b></div>${many ? `<span class="pos">${order.indexOf(id) + 1} of ${order.length}</span>` : ''}</header>`,
        s.versions.length > 1 ? `<nav class="variants" aria-label="Versions of this screen">${s.versions.map((vv, k) => `<a href="#${sectionId(s, k)}"${k === i ? ' aria-current="page"' : ''}>${esc(vv.label || `Version ${k + 1}`)}</a>`).join('')}</nav>` : '',
        `<main class="stage"><div class="app${v.theme ? ` theme-${esc(v.theme)}` : ''}"><div class="screen" data-screen-root="${sid}">${html.trim()}</div></div></main>`,
        '<nav class="dock" aria-label="Mockup">',
        many ? `<a href="#${prev.has(id) ? to(prev.get(id), label) : LIST_ID}" data-i="back" rel="prev">Back</a>` : '',
        `<a href="#${LIST_ID}" data-i="screens">Screens</a>`,
        notesPanel(sid, notes),
        commentPanel(sid, s, label),
        many ? `<a href="#${to(nx || start, label)}" data-i="${nx ? 'next' : 'again'}" rel="next">${nx ? 'Next' : 'Start again'}</a>` : '',
        '</nav></section>',
      ];
      const text = parts.filter(Boolean).join('\n');
      if (id === start && i === s.pick) home = text; else out.push(text);
      list.push({ id: sid, screen: id, version: label });
    });
  }
  let last = null;
  const rows = [];
  order.forEach((id, n) => {
    const s = screens.get(id);
    if (s.group !== last) { rows.push(`<div class="list-group">${esc(s.group)}</div>`); last = s.group; }
    const sub = [s.about, s.versions.length > 1 ? s.versions.map((v) => v.label).join(' / ') : ''].filter(Boolean).join(' · ');
    rows.push(`<a class="list-item" href="#${sectionId(s, s.pick)}"><span class="n">${n + 1}</span><span><b>${esc(s.name)}</b>${sub ? `<small>${esc(sub)}</small>` : ''}</span></a>`);
  });
  out.push([
    `<section class="scr" id="${LIST_ID}">`,
    `<header class="bar"><div class="t"><small>${esc(m.title)}</small><b>Every screen</b></div></header>`,
    `<main class="stage"><div class="lst"><p class="hint">Tap one to open it. Each has notes and a comment box, or just say what you'd change in the chat.</p>${rows.join('')}<p class="hint" data-page-version>${STAMP}. If a change you asked for isn't here, reload the page: an older copy shows an older time.</p></div></main>`,
    `<nav class="dock" aria-label="Mockup"><a href="#${sectionId(screens.get(start), screens.get(start).pick)}" data-i="back">Back to the start</a></nav></section>`,
  ].join('\n'));
  out.push(home);
  return { html: out.join('\n'), sections: list };
}

export function build(src, page = readFileSync(PAGE, 'utf8'), stamp = {}) {
  if (!page.includes(MARKER) || !page.includes(PAGE_MARKER)) throw new Error('page.html has lost its screens markers');
  const m = model(src);
  const head = src.replace(/<template\b[^>]*>[\s\S]*?<\/template>/gi, '').replace(/<!--[\s\S]*?-->/g, '').replace(/\n\s*\n+/g, '\n').trim();
  return page
    .replace(/<title>[^<]*<\/title>/, () => `<title>${esc(m.title)}</title>`)
    .replace(MARKER, () => head)
    .replace(PAGE_MARKER, () => sections(m).html)
    .replace(/(<style\b[^>]*>)([\s\S]*?)(<\/style>)/gi, (all, a, css, b) => a + linkCss(css) + b)
    // The stamp goes in last, so its code covers the whole page.
    .replace(/^[\s\S]*$/, (all) => stampPage(all, stamp));
}

// The approved mockup, saved for the build (SKILL.md, section 6): the build starts each screen from
// its file here instead of drawing it again. Returns a Map of file name to text.
export const SAVED_MARK = '<!-- Approved screen, saved by make-page.mjs --save';
const BLOCKS_START = "/* ---------- The app's building blocks";
const meta = (src, name) => { const m = src.match(new RegExp(`<meta\\b[^>]*name\\s*=\\s*["']mockup-${name}["'][^>]*>`, 'i')); return m ? ATTR(m[0], 'content') : null; };
const oneLine = (s) => String(s ?? '').replace(/\s+/g, ' ').replace(/--/g, '-').trim();
export function savedFiles(src, page = readFileSync(PAGE, 'utf8')) {
  const at = page.indexOf(BLOCKS_START);
  const end = page.indexOf('</style>', at);
  if (at < 0 || end < 0) throw new Error("page.html has lost its building blocks' styles");
  const app = meta(src, 'app') || 'The app';
  const flow = (meta(src, 'flow') || '').split(/\s+/).filter(Boolean);
  const own = [...src.matchAll(/<style\b[^>]*>([\s\S]*?)<\/style>/gi)].map((m) => m[1].trim()).filter(Boolean);
  const files = new Map();
  files.set('styles.css', `/* The approved mockup of ${oneLine(app)}: the shared styles every screen file here uses.\n   First the page's building blocks (a-row, a-card, a-btn and the rest), themed by the variables on .app;\n   then the app's own theme and styles from the screens file. Saved by make-page.mjs --save. */\n\n${page.slice(at, end).trim()}\n\n/* ---------- The app's own theme and styles, from the screens file ---------- */\n${own.join('\n\n')}\n`);
  const screens = new Map();
  for (const m of src.matchAll(/<template\b([^>]*)>([\s\S]*?)<\/template>/gi)) {
    const open = `<template${m[1]}>`;
    const id = ATTR(open, 'data-screen');
    if (!id) continue;
    if (!screens.has(id)) screens.set(id, { id, name: ATTR(open, 'data-name') || id, group: ATTR(open, 'data-group') || '', about: ATTR(open, 'data-about') || '', versions: [], goes: new Set(), parts: [] });
    const s = screens.get(id);
    s.versions.push(ATTR(open, 'data-variant'));
    for (const g of m[2].matchAll(/\sdata-go\s*=\s*["']([^"']+)["']/gi)) if (g[1] !== 'back' && g[1] !== id) s.goes.add(g[1]);
    s.parts.push(m[0].trim());
  }
  const rows = [];
  for (const s of screens.values()) {
    const step = flow.indexOf(s.id);
    const versions = s.versions.filter(Boolean);
    const lines = [
      `${SAVED_MARK} from the screens file. -->`,
      `<!-- ${oneLine(app)} · ${oneLine(s.name)}${s.group ? ` (${oneLine(s.group)})` : ''}${s.about ? `: ${oneLine(s.about)}` : ''}`,
      step >= 0 ? `     Main flow: step ${step + 1} of ${flow.length}.` : '     Not in the main flow.',
      versions.length ? `     Versions: ${versions.map(oneLine).join(', ')}.${versions.some((v) => /^after$/i.test(v)) ? ' The build starts from After; Now is the app as it is today.' : ''}` : null,
      `     Taps lead to: ${s.goes.size ? [...s.goes].join(', ') : 'nothing but back'}. Its looks are in styles.css, beside this file. -->`,
    ].filter(Boolean);
    files.set(`${s.id}.html`, `${lines.join('\n')}\n${s.parts.join('\n\n')}\n`);
    rows.push(`| ${s.id}.html | ${oneLine(s.name)} | ${oneLine(s.group)} | ${step >= 0 ? step + 1 : ''} | ${versions.map(oneLine).join(', ')} |`);
  }
  files.set('README.md', `# Approved screens: ${oneLine(app)}\n\nThe approved mockup, saved for the build by make-page.mjs --save, from the screens file. Each screen piece starts from its screen's file here and styles.css, and translates it into the app's components with the app's theme. Don't edit these by hand: change the screens file, get it approved, and save again.\n\n| File | Screen | Group | Main flow step | Versions |\n| --- | --- | --- | --- | --- |\n${rows.join('\n')}\n`);
  return files;
}

// Writes the saved files into a folder. Returns { written, removed, same }.
export function saveScreens(src, folder, page) {
  const files = savedFiles(src, page);
  mkdirSync(folder, { recursive: true });
  const written = [];
  const removed = [];
  for (const [name, text] of files) {
    const path = join(folder, name);
    if (existsSync(path) && readFileSync(path, 'utf8') === text) continue;
    writeFileSync(path, text);
    written.push(name);
  }
  for (const name of readdirSync(folder)) {
    if (!name.endsWith('.html') || files.has(name)) continue;
    const path = join(folder, name);
    if (readFileSync(path, 'utf8').startsWith(SAVED_MARK)) { rmSync(path); removed.push(name); }
  }
  return { written, removed, same: !written.length && !removed.length };
}

function main(argv) {
  if (argv[1] === '--save') {
    const [from, , folder] = argv;
    if (!from || !folder) { console.error('Usage: node make-page.mjs <screens file> --save <folder>'); return 2; }
    if (!existsSync(from)) { console.error(`No screens file at ${from}`); return 2; }
    const src = readFileSync(from, 'utf8');
    const { problems } = check(src);
    const size = Buffer.byteLength(build(src));
    if (size > MAX_BYTES) problems.push(`the page would be ${Math.ceil(size / 1024)} KiB; it must stay under 256 KiB (use fewer or smaller pictures)`);
    if (problems.length) { console.error(`The screens file has ${problems.length} problem${problems.length > 1 ? 's' : ''}, so nothing was saved:`); for (const p of problems) console.error(`- ${p}`); return 1; }
    const { written, removed, same } = saveScreens(src, folder);
    if (same) console.log(`The approved screens are already saved in ${folder}; nothing changed.`);
    else console.log(`Saved the approved screens in ${folder}: ${written.length} file${written.length === 1 ? '' : 's'} written${removed.length ? `, ${removed.length} old screen file${removed.length === 1 ? '' : 's'} removed (${removed.join(', ')})` : ''}.`);
    return 0;
  }
  const tzAt = argv.indexOf('--tz');
  const tz = tzAt >= 0 ? argv[tzAt + 1] : undefined;
  const [from, to] = tzAt >= 0 ? argv.filter((x, i) => i !== tzAt && i !== tzAt + 1) : argv;
  if (!from || !to) { console.error('Usage: node make-page.mjs <screens file> <page to write> [--tz <time zone>] | --check'); return 2; }
  if (!existsSync(from)) { console.error(`No screens file at ${from}`); return 2; }
  const src = readFileSync(from, 'utf8');
  const { problems, screens } = check(src);
  const out = build(src, undefined, { tz });
  const size = Buffer.byteLength(out);
  if (size > MAX_BYTES) problems.push(`the page would be ${Math.ceil(size / 1024)} KiB; it must stay under 256 KiB (use fewer or smaller pictures)`);
  if (problems.length) { console.error(`The screens file has ${problems.length} problem${problems.length > 1 ? 's' : ''}:`); for (const p of problems) console.error(`- ${p}`); return 1; }
  const versions = screens.reduce((n, s) => n + s.variants.length, 0);
  if (to === '--check') { console.log(`Screens file is fine: ${screens.length} screen${screens.length === 1 ? "" : "s"}, ${versions} version${versions === 1 ? "" : "s"}.`); return 0; }
  mkdirSync(dirname(resolve(to)), { recursive: true });
  writeFileSync(to, out);
  keepPagesLocal(to);
  console.log(`Built ${to}: ${screens.length} screen${screens.length === 1 ? "" : "s"}, ${versions} version${versions === 1 ? "" : "s"}, ${Math.ceil(size / 1024)} KiB.`);
  return 0;
}

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) process.exitCode = main(process.argv.slice(2));
