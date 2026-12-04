#!/usr/bin/env node
// The code review behind a prototype's intake (D-84): finds what a prototype does that its screenshots
// don't show, from its files, without running, installing or changing anything. The prototype-intake
// skill reads the places it names and turns them into a plain list the user keeps, changes or drops.
//
//   node review-code.mjs <prototype's repo folder>
//
// Prints one JSON report:
// - builtWith: from the existing-app health check (toolsets, the tool it was made with, and kind:
//   expo, web-js, other or none).
// - screens: every page or route the code defines (file-based routes, router paths in the code, Flutter's
//   routes, Compose routes, SwiftUI views and Android activities by name), each with hidden: true when
//   it's an admin, staff, debug or internal page a user wouldn't see.
// - endpoints: Python routes that aren't pages (POST, /api/, a route that returns JSON, Django includes),
//   also listed under the server feature.
// - coverage (full, partial or none), notRead (code in languages this review can't read, by language and
//   count; the Objective-C and C++ in a Flutter, Expo or React Native app's platform folders don't count),
//   readInPart (Swift, Kotlin or Java read only for their basics, where those found nothing), askAbout
//   (the kinds still to ask the user about, leaving out those found) and a plain note saying what
//   couldn't be read.
// - features: one entry per kind found, each with the places in the code (file and line, at most 8),
//   for the kinds a screenshot misses: data and where it's kept, sign-in, payments, notifications
//   (push, email, text messages), AI calls, files and uploads, maps and location, settings, background
//   and server jobs, and tracking. Each kind says in plain words what it means.
// - services: the outside services it uses, from its packages and the names of its settings (only the
//   names, such as VITE_SUPABASE_URL: a value is never read or printed).
// - keys: keys sitting in the code, from the health check, named by kind, file and line only. A value is
//   never put in the report, and files named like .env are never opened.
//
// Exit code: 0 a report, 2 a usage mistake. Plain Node 20+, no packages.

import { existsSync, lstatSync, readdirSync, readFileSync, statSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { pathToFileURL } from 'node:url';
import { healthCheck, isEnvFile } from '../existing-app/health-check.mjs';

const SKIP = new Set(['node_modules', '.git', 'dist', 'build', '.expo', '.next', 'web-build', 'coverage', 'Pods', '.gradle', 'vendor', '.vercel', '.netlify',
  'venv', '.venv', '__pycache__', '.pythonlibs', 'site-packages', '.dart_tool', '.tox', '.mypy_cache', '.pytest_cache']);
// The platform folders a Flutter, Expo or React Native app is made with: their Objective-C and C++ files
// (and the Swift, Kotlin and Java the framework makes there) are the framework's own, not code the
// prototype's maker wrote. Only for those apps: a web/ folder in a PHP site is the site's own code.
const PLATFORM = /(^|\/)(ios|android|windows|linux|macos|web)\//;
const NATIVE = /\.(mm?|h|hpp|c|cc|cpp)$/;
const CODE = /\.(m?[jt]sx?|cjs|vue|svelte|astro|py|sql|prisma|toml|ya?ml|json|html|dart|swift|kts?|java|gradle)$|(^|\/)requirements[\w.-]*\.txt$|(^|\/)Podfile$/i;
// Languages read only for their basics (screens, packages and the lines below): where they find
// nothing at all, the report says so instead of calling the review full.
const BASIC = [['Swift', /\.swift$/, /(^|\/)(Package\.swift|Podfile)$/], ['Kotlin', /\.kt$/, /(^|\/)build\.gradle(\.kts)?$/], ['Java', /\.java$/, /(^|\/)build\.gradle(\.kts)?$/]];
// Code in a language this review can't read: named in the report, so the skill asks about each kind instead.
const UNREAD = [['Go', /\.go$/], ['Ruby', /\.rb$/], ['Rust', /\.rs$/], ['C#', /\.cs$/], ['PHP', /\.php$/], ['Objective-C', /\.mm?$/], ['C or C++', /\.(c|cc|cpp|h|hpp)$/], ['Elixir', /\.exs?$/], ['Scala', /\.scala$/], ['Clojure', /\.cljs?$/]];
// The kinds to ask the user about when part of the code couldn't be read (rule 6: nothing is dropped quietly).
export const ASK_ABOUT = ['sign-in', 'payments', 'ai', 'hidden screens', 'notifications', 'data', 'outside services'];
const MAX_BYTES = 512 * 1024;
const MAX_PLACES = 8;

// Each kind: what it means in plain words, and the patterns that find it (in packages, file paths or lines).
export const KINDS = [
  { kind: 'data', what: 'Data it keeps, and where (a database, a table, the phone or browser itself)',
    deps: ['@supabase/supabase-js', 'firebase', 'firebase-admin', '@prisma/client', 'mongoose', 'mongodb', 'pg', 'mysql2', 'drizzle-orm', 'dexie', '@react-native-async-storage/async-storage', 'expo-sqlite', '@neondatabase/serverless', '@vercel/postgres', 'convex',
      'cloud_firestore', 'firebase_database', 'sqflite', 'hive', 'shared_preferences', 'supabase_flutter', 'sqlalchemy', 'flask-sqlalchemy', 'psycopg2', 'psycopg2-binary', 'pymongo', 'supabase',
      'firebase-firestore', 'firebase-database', 'room-runtime', 'FirebaseFirestore', 'Firebase/Firestore', 'RealmSwift'],
    paths: [/(^|\/)supabase\/migrations\//, /(^|\/)schema\.prisma$/, /(^|\/)migrations\/.*\.sql$/, /(^|\/)convex\//],
    lines: [/\.from\(\s*['"`][\w-]+['"`]\s*\)/, /\bcreate\s+table\b/i, /\bcollection\(\s*\w+\s*,\s*['"`]/, /\bFirebaseFirestore\.instance\b|\bFirestore\.firestore\(\)|\.collection\(\s*['"]/, /\bclass\s+\w+\((db\.)?Model\)|\bmodels\.Model\b/, /\blocalStorage\.(setItem|getItem)\(/, /\bAsyncStorage\.(setItem|getItem)\(/, /\bindexedDB\.open\(/, /^\s*model\s+\w+\s*\{/,
      /\bimport\s+(FirebaseFirestore|CoreData|SwiftData)\b/, /\bFirebaseFirestore\.getInstance\(\)|\bFirebase\.firestore\b/, /\bUserDefaults\.standard\b|\bgetSharedPreferences\(|\bRoomDatabase\b/] },
  { kind: 'sign-in', what: 'Sign-in and accounts (who can see what)',
    deps: ['next-auth', '@auth/core', '@clerk/clerk-react', '@clerk/nextjs', '@clerk/clerk-expo', '@auth0/auth0-react', 'passport', 'expo-auth-session', 'better-auth', 'lucia',
      'firebase_auth', 'google_sign_in', 'sign_in_with_apple', 'flask-login', 'django-allauth', 'authlib', 'python-jose',
      'firebase-auth', 'play-services-auth', 'FirebaseAuth', 'Firebase/Auth', 'GoogleSignIn'],
    lines: [/from\s+['"]firebase\/auth['"]|require\(\s*['"]firebase\/auth['"]\s*\)/, /\bFirebaseAuth\.instance\b|\bAuth\.auth\(\)|\bFirebase\.auth\b/, /@login_required\b/, /\bsupabase\.auth\./, /\bauth\.(signIn|signUp|signOut)\w*\(/, /\bsignIn(WithPassword|WithOAuth|WithOtp|WithPopup|WithEmailAndPassword)\b/, /\bgetAuth\(\)/, /\buseSession\(|\buseUser\(|\buseAuth\(/, /\brow level security\b|\bcreate policy\b/i,
      /\bimport\s+FirebaseAuth\b/, /\bFirebaseAuth\.getInstance\(\)/, /\bGIDSignIn\b|\bASAuthorizationAppleIDProvider\b/] },
  { kind: 'payments', what: 'Payments or subscriptions',
    deps: ['stripe', '@stripe/stripe-js', '@stripe/react-stripe-js', '@stripe/stripe-react-native', 'react-native-purchases', '@paypal/react-paypal-js', '@lemonsqueezy/lemonsqueezy.js', '@paddle/paddle-js',
      'in_app_purchase', 'purchases_flutter', 'flutter_stripe',
      'stripe-android', 'stripe-ios', 'Stripe', 'StripePaymentSheet', 'purchases', 'purchases-ios', 'RevenueCat', 'billing'],
    lines: [/\bcheckout\.sessions\.create\b/, /\bcheckout\.Session\.create\b/, /\bsubscriptions\.create\b/, /\bpaymentIntents\.create\b/, /\bPurchases\.(configure|purchase)\w*\(/, /buy\.stripe\.com|checkout\.stripe\.com/,
      /\bimport\s+(StripePaymentSheet|Stripe|StoreKit|RevenueCat)\b/, /\bPaymentSheet\(|\bBillingClient\b|\bSKPaymentQueue\b/] },
  { kind: 'notifications', what: 'Messages it sends: push notifications, emails or text messages',
    deps: ['expo-notifications', 'web-push', 'onesignal-node', 'react-onesignal', 'resend', '@sendgrid/mail', 'nodemailer', 'postmark', 'twilio', '@react-email/components',
      'firebase_messaging', 'flutter_local_notifications', 'onesignal_flutter', 'sendgrid', 'flask-mail',
      'firebase-messaging', 'FirebaseMessaging', 'Firebase/Messaging', 'OneSignal', 'OneSignalXCFramework'],
    lines: [/from\s+['"]firebase\/messaging['"]|require\(\s*['"]firebase\/messaging['"]\s*\)/, /\bFirebaseMessaging\.instance\b/, /\bnew Notification\(/, /\bNotification\.requestPermission\(/, /\bpushManager\.subscribe\(/, /\bemails\.send\(/, /\bsendMail\(/, /\bmessages\.create\(\s*\{[^}]*\bto\b/,
      /\bUNUserNotificationCenter\b|\bNotificationCompat\b/, /\bFirebaseMessaging\.getInstance\(\)|\bMessaging\.messaging\(\)/] },
  { kind: 'ai', what: 'AI calls (each one costs money per use)',
    deps: ['openai', '@anthropic-ai/sdk', '@google/genai', '@google/generative-ai', 'ai', '@ai-sdk/openai', '@ai-sdk/anthropic', '@ai-sdk/google', 'replicate', 'groq-sdk', '@mistralai/mistralai', 'cohere-ai', 'langchain',
      'anthropic', 'google-generativeai', 'google-genai', 'google_generative_ai', 'firebase_vertexai', 'dart_openai', 'groq',
      'generativeai', 'GoogleGenerativeAI'],
    lines: [/api\.openai\.com|api\.anthropic\.com|generativelanguage\.googleapis\.com|api\.replicate\.com|openrouter\.ai/, /\bchat\.completions\.create\b/, /\bmessages\.create\(\s*\{[^}]*\bmodel\b/, /\bgenerateContent\(/, /\bgenerateText\(|\bstreamText\(/] },
  { kind: 'files', what: 'Files, photos or uploads it stores',
    deps: ['expo-image-picker', 'expo-camera', 'expo-document-picker', 'react-dropzone', 'multer', '@uploadthing/react', 'uploadthing', 'cloudinary', '@aws-sdk/client-s3',
      'image_picker', 'firebase_storage', 'file_picker', 'boto3',
      'firebase-storage', 'FirebaseStorage', 'Firebase/Storage'],
    lines: [/\bsupabase\.storage\b|\.storage\.from\(/, /<input[^>]*type=["']file["']/, /\bgetDownloadURL\(|\buploadBytes\(/, /\bPhotosPicker\b|\bPHPickerViewController\b|\bUIImagePickerController\b|\bActivityResultContracts\.(GetContent|PickVisualMedia|TakePicture)\b/] },
  { kind: 'location', what: 'Maps or the user\'s location',
    deps: ['mapbox-gl', 'react-map-gl', '@react-google-maps/api', 'leaflet', 'react-leaflet', 'react-native-maps', 'expo-location',
      'geolocator', 'google_maps_flutter', 'location',
      'play-services-maps', 'play-services-location', 'maps-compose', 'GoogleMaps'],
    lines: [/\bnavigator\.geolocation\b/, /maps\.googleapis\.com/, /\bCLLocationManager\b|\bimport\s+MapKit\b|\bFusedLocationProviderClient\b/] },
  { kind: 'settings', what: 'Settings the user or an admin can change',
    paths: [/(^|\/)settings?(\/|\.(m?[jt]sx?|vue|svelte)$)/i, /(^|\/)preferences(\/|\.(m?[jt]sx?|vue|svelte)$)/i],
    lines: [/\bfeature[_-]?flags?\b/i, /\bfrom\(\s*['"`](settings|preferences|profiles)['"`]\s*\)/] },
  { kind: 'server', what: 'Work done on a server or on a schedule, out of sight (server functions, timed jobs, webhooks)',
    deps: ['node-cron', 'bullmq', 'agenda', '@trigger.dev/sdk', 'inngest', 'express', 'hono', 'fastify',
      'flask', 'fastapi', 'django', 'celery', 'apscheduler', 'cloud_functions'],
    paths: [/(^|\/)supabase\/functions\/[^/]+\//, /(^|\/)netlify\/functions\//, /(^|\/)pages\/api\//, /(^|\/)app\/(.*\/)?api\/.*route\.[jt]s$/, /(^|\/)api\/[^/]+\.[jt]s$/, /(^|\/)functions\/(src\/)?index\.[jt]s$/],
    lines: [/"crons"\s*:/, /\bcron\.schedule\(/, /\bschedule\(\s*['"`][^'"`]*\*/, /\bwebhooks?\.constructEvent\(|\bwebhook\b/i, /\bDeno\.serve\(|\bserve\(\s*async\s*\(/] },
  { kind: 'tracking', what: 'Tracking or analytics (the kit adds none, so this is yours to keep or drop)',
    deps: ['posthog-js', 'mixpanel-browser', '@vercel/analytics', 'react-ga4', '@amplitude/analytics-browser', '@segment/analytics-next', 'plausible-tracker', '@sentry/react', '@sentry/nextjs',
      'firebase_analytics', 'sentry_flutter', 'mixpanel_flutter', 'sentry-sdk', 'posthog',
      'firebase-analytics', 'firebase-crashlytics', 'sentry-android', 'FirebaseAnalytics', 'Firebase/Analytics', 'FirebaseCrashlytics', 'Sentry'],
    lines: [/googletagmanager\.com|google-analytics\.com|\bgtag\(/, /\bfbq\(/] },
];

// Service names, from packages and setting names.
const SERVICES = [
  ['Supabase', /supabase/i], ['Firebase', /firebase/i], ['Stripe', /stripe/i], ['RevenueCat', /revenuecat|react-native-purchases/i], ['PayPal', /paypal/i],
  ['OpenAI', /openai/i], ['Anthropic', /anthropic/i], ['Google Gemini', /gemini|@google\/genai|generative-ai/i], ['Replicate', /replicate/i],
  ['Resend', /resend/i], ['SendGrid', /sendgrid/i], ['Twilio', /twilio/i], ['OneSignal', /onesignal/i], ['Clerk', /clerk/i], ['Auth0', /auth0/i],
  ['Mapbox', /mapbox/i], ['Google Maps', /google.?maps/i], ['Cloudinary', /cloudinary/i], ['Amazon S3', /aws-sdk\/client-s3|\bS3_/i], ['PostHog', /posthog/i],
  ['Sentry', /sentry/i], ['Neon', /neon/i], ['Convex', /convex/i], ['Mixpanel', /mixpanel/i], ['Lemon Squeezy', /lemonsqueezy/i], ['Paddle', /paddle/i],
];

// An admin or staff page a user wouldn't see. "manage" isn't one: /manage-subscription is a user's own page.
const HIDDEN = /(^|[/(_-])(admin|staff|internal|debug|moderat\w*|backoffice|back-office|superuser)([/)_.-]|$)/i;

function listFiles(root) {
  const out = [];
  const walk = (dir, rel) => {
    let names;
    try { names = readdirSync(dir); } catch { return; }
    for (const name of names) {
      const p = join(dir, name);
      const r = rel ? `${rel}/${name}` : name;
      let st;
      try { st = lstatSync(p); } catch { continue; }
      if (st.isSymbolicLink()) continue;
      // A Python virtual environment by any name holds pyvenv.cfg: someone else's packages, not the prototype.
      if (st.isDirectory()) { if (!SKIP.has(name) && !existsSync(join(p, 'pyvenv.cfg'))) walk(p, r); } else if (st.isFile()) out.push(r);
    }
  };
  walk(root, '');
  return out.sort();
}

const read = (root, rel) => {
  if (isEnvFile(rel)) return null;
  try {
    const p = join(root, rel);
    if (statSync(p).size > MAX_BYTES) return null;
    return readFileSync(p, 'utf8');
  } catch { return null; }
};

// Screens: router paths written in the code (React Router, route objects, Flutter's GoRoute, Flask and
// FastAPI decorators, Django's urls.py), and file-based routes only where the framework uses them:
// Next.js pages/ (no _app, _document or api) and app/ (page files only); Expo Router app/ (no _layout,
// +not-found, +html or other special files); SvelteKit +page.svelte; Astro and Nuxt pages/. A Vite app's src/pages/ holds
// components, not routes, so the router's own paths are its screens.
function screensOf(files, texts, pkgs) {
  const out = new Map();
  // AdminView and adminPanel read as admin too.
  const add = (path, file) => { const p = path.replace(/(.)\/$/, '$1'); if (!out.has(p)) out.set(p, { path: p, file, hidden: HIDDEN.test(p) || HIDDEN.test(p.replace(/([a-z0-9])([A-Z])/g, '$1-$2')) }); };
  const segs = (rel) => rel.split('/').filter((x) => x && !/^\(.*\)$/.test(x));
  // Next.js folders that aren't part of the address: _private, @slot (parallel routes) and (.)intercepting ones.
  const hiddenFolder = (rel) => (rel || '').split('/').some((x) => /^_|^@|^\(\.+\)/.test(x));
  const text = new Map(texts);
  const next = pkgs.has('next');
  const expoRouter = pkgs.has('expo-router');
  for (const f of files) {
    let m;
    if (next && (m = /^(?:src\/)?pages\/(.+)\.(m?[jt]sx?|mdx)$/.exec(f)) && !/^api\//.test(m[1]) && !/(^|\/)_/.test(m[1])) add(`/${m[1].replace(/(^|\/)index$/, '')}`, f);
    else if (next && (m = /^(?:src\/)?app\/(?:(.*)\/)?page\.(m?[jt]sx?|mdx)$/.exec(f)) && !/(^|\/)api(\/|$)/.test(m[1] || '') && !hiddenFolder(m[1])) add(`/${segs(m[1] || '').join('/')}`, f);
    else if (expoRouter && (m = /^(?:src\/)?app\/(.+)\.([jt]sx?)$/.exec(f)) && !/\.d$/.test(m[1])) {
      const parts = m[1].split('/');
      if (parts.some((x) => /^[_+]/.test(x)) || /(^|\/)api(\/|$)/.test(m[1]) || /\+api$/.test(m[1])) continue;
      // Helpers kept next to the screens: folders and files named like them, or a .ts or .js file with no default export.
      if (parts.slice(0, -1).some((x) => /^(lib|utils?|hooks?|constants?|components?|helpers?|types?|services?|styles?|context)$/i.test(x))) continue;
      if (/^(utils?|helpers?|constants?|types?|styles?|theme|config)$/i.test(parts[parts.length - 1])) continue;
      if (/\.[jt]s$/.test(f) && text.has(f) && !/\bexport\s+default\b/.test(text.get(f))) continue;
      add(`/${segs(m[1].replace(/(^|\/)index$/, '')).join('/')}`, f);
    } else if ((m = /^(?:src\/)?routes\/(?:(.*)\/)?\+page\.svelte$/.exec(f))) add(`/${m[1] || ''}`, f);
    else if ((pkgs.has('astro') && (m = /^src\/pages\/(.+)\.(astro|mdx?)$/.exec(f))) || (pkgs.has('nuxt') && (m = /^(?:app\/)?pages\/(.+)\.vue$/.exec(f)))) {
      if (!/(^|\/)_/.test(m[1])) add(`/${m[1].replace(/(^|\/)index$/, '')}`, f);
    }
  }
  for (const [f, text] of texts) {
    for (const m of text.matchAll(/<Route\b[^>]*\bpath=["'`]([^"'`]+)["'`]/g)) add(m[1].startsWith('/') ? m[1] : `/${m[1]}`, f);
    for (const m of text.matchAll(/\bpath:\s*["'`](\/[\w/:*-]*)["'`]/g)) add(m[1], f);
    // Flutter's MaterialApp(routes: { '/settings': (context) => … }).
    if (/\.dart$/.test(f)) for (const m of text.matchAll(/["'](\/[\w/:-]*)["']\s*:\s*\(/g)) add(m[1], f);
    // Jetpack Compose's composable("home") routes, and Android activities, by name.
    if (/\.(kt|java)$/.test(f)) {
      for (const m of text.matchAll(/\bcomposable\(\s*(?:route\s*=\s*)?["']([\w/{}-]+)/g)) add(`/${m[1].replace(/\{(\w+)\}/g, ':$1')}`, f);
      for (const m of text.matchAll(/\bclass\s+(\w+)\s*(?::|extends)\s*(?:AppCompat|Component|Fragment)?Activity\b/g)) add(m[1], f);
    }
    // SwiftUI views: each struct that is a View, by name.
    if (/\.swift$/.test(f)) for (const m of text.matchAll(/\bstruct\s+(\w+)\s*:\s*(?:[\w.]+\s*,\s*)*View\b/g)) add(m[1], f);
  }
  for (const r of pythonRoutes(texts)) if (r.page) add(r.path, r.file);
  return [...out.values()].sort((a, b) => a.path.localeCompare(b.path));
}

// Where the bracket opened just before `from` closes, skipping what's in strings; the text's end if never.
function closeOf(t, from) {
  let depth = 1;
  for (let i = from; i < t.length; i++) {
    const c = t[i];
    if (c === '"' || c === "'") {
      let j = i + 1;
      while (j < t.length && t[j] !== c) j += t[j] === '\\' ? 2 : 1;
      if (j >= t.length) return t.length;
      i = j;
      continue;
    }
    if (c === '#') { const nl = t.indexOf('\n', i); if (nl < 0) return t.length; i = nl; continue; }
    if (c === '(' || c === '[' || c === '{') depth++;
    else if ((c === ')' || c === ']' || c === '}') && --depth === 0) return i;
  }
  return t.length;
}
// The body of the function a route decorator sits on: the code after its signature's colon and every
// line indented under the def, past any other decorators. A signature may run over several lines (the
// Black style, with Depends(...) on each), so the body starts after the bracket that closes it.
function routeBody(t, at) {
  const def = /^([ \t]*)(?:async\s+)?def\s+\w+\s*\(/m.exec(t.slice(at));
  if (!def) return '';
  const indent = def[1].length;
  const close = closeOf(t, at + def.index + def[0].length);
  const colon = /^\s*(?:->[^:\n]*)?:/.exec(t.slice(close + 1));
  const rest = t.slice(close + 1 + (colon ? colon[0].length : 0)).split('\n');
  const body = [rest[0]];
  for (let j = 1; j < rest.length; j++) {
    if (rest[j].trim() && /^\s*/.exec(rest[j])[0].length <= indent) break;
    body.push(rest[j]);
  }
  return body.join('\n');
}
// Python code with its triple-quoted strings (docstrings among them) emptied and # comments taken out,
// so words there ("return to the home page") are never read as code. Other strings stay as they are.
function pyCode(t) {
  let out = '';
  for (let i = 0; i < t.length; i++) {
    const c = t[i];
    // A triple-quoted string becomes an empty one of the same kind (its f, r or b prefix is already
    // copied), so `return f"""<h1>…</h1>"""` still reads as returning a string.
    if ((c === '"' || c === "'") && t.startsWith(c.repeat(3), i)) {
      const end = t.indexOf(c.repeat(3), i + 3);
      out += c + c;
      i = end < 0 ? t.length : end + 2;
      continue;
    }
    if (c === '"' || c === "'") {
      let j = i + 1;
      while (j < t.length && t[j] !== c && t[j] !== '\n') j += t[j] === '\\' ? 2 : 1;
      out += t.slice(i, j + 1);
      i = j;
      continue;
    }
    if (c === '#') { const nl = t.indexOf('\n', i); if (nl < 0) break; i = nl - 1; continue; }
    out += c;
  }
  return out;
}
// Python's routes, each decided by what it returns. A page is a GET route outside /api/ that returns
// HTML: Flask's render_template or a string (or, in a file that renders templates, anything but JSON
// or a redirect alone);
// FastAPI's response_class=HTMLResponse or a TemplateResponse; and Django's urls.py paths. Everything
// else (POST, PUT, PATCH, DELETE, /api/, JSON, a Django include or a regex that doesn't read as a path)
// is an endpoint: work behind the screens, listed with the features, not as a screen.
function pythonRoutes(texts) {
  const out = [];
  const lineAt = (t, i) => t.slice(0, i).split('\n').length;
  for (const [f, t] of texts) {
    if (!/\.py$/.test(f)) continue;
    const fastapi = /\bfastapi\b/i.test(t);
    const renders = /\brender_template(_string)?\(/.test(t);
    for (const m of t.matchAll(/@\w+\.(route|get|post|put|patch|delete)\(\s*["'](\/[^"']*)["']/g)) {
      // The decorator's other arguments, to the bracket that closes it, so response_class after a
      // nested Depends(...) is still seen.
      const argsEnd = closeOf(t, m.index + m[0].length);
      const args = t.slice(m.index + m[0].length, argsEnd);
      let method = m[1].toUpperCase();
      if (method === 'ROUTE') { const ms = /methods\s*=\s*\[([^\]]*)\]/.exec(args); method = ms && !/["']GET["']/i.test(ms[1]) ? (/["'](\w+)["']/.exec(ms[1]) || [, 'POST'])[1].toUpperCase() : 'GET'; }
      const body = pyCode(routeBody(t, argsEnd + 1));
      let html;
      if (fastapi) html = /response_class\s*=\s*HTMLResponse/.test(args) || /\bTemplateResponse\(|\bHTMLResponse\(/.test(body);
      else {
        const json = /\bjsonify\(|\breturn\s*[{[]|\bjson\.dumps\(/.test(body);
        const shows = /\brender_template(_string)?\(|\breturn\s+[frbu]?["']|\bsend_file\([^)]*\.html/.test(body);
        // A route whose every return sends the user on (return redirect(...)) shows nothing itself; one
        // that redirects only in a branch, then returns something else, still can.
        const returns = (body.match(/\breturn\b/g) || []).length;
        const onlyRedirects = !shows && returns > 0 && (body.match(/\breturn\s+redirect\(/g) || []).length === returns;
        html = !onlyRedirects && (shows || (renders && !json));
      }
      const page = method === 'GET' && !/^\/api(\/|$)/.test(m[2]) && html;
      // Flask's <int:id> and <id> read as :id, like the other routers'.
      const path = fastapi ? m[2] : m[2].replace(/<(?:\w+:)?(\w+)>/g, ':$1');
      out.push({ method, path, file: f, line: lineAt(t, m.index), page });
    }
    if (!/(^|\/)urls\.py$/.test(f)) continue;
    for (const m of t.matchAll(/\b(re_path|path)\(\s*r?["']([^"']*)["']\s*,\s*([^)\n]*\)?)/g)) {
      let path = m[2];
      if (m[1] === 're_path') path = path.replace(/^\^/, '').replace(/\$$/, '').replace(/\(\?P<(\w+)>[^()]*\)/g, ':$1');
      path = `/${path}`.replace(/<(?:\w+:)?(\w+)>/g, ':$1');
      const readable = !/[\\()[\]*+?|{}^$]/.test(path);
      const include = /\binclude\(/.test(m[3]);
      out.push({ method: 'ANY', path: include ? `${path.replace(/\/$/, '')}/…` : path, file: f, line: lineAt(t, m.index), page: readable && !include });
    }
  }
  return out;
}

// A Python package's name as pip compares them: Flask_SQLAlchemy is flask-sqlalchemy.
const pyName = (n) => n.toLowerCase().replace(/[_.]+/g, '-');

// Package names from package.json (npm), pubspec.yaml (Flutter's dependencies), requirements*.txt and pyproject.toml (Python).
function packagesOf(texts) {
  const pkgs = new Set();
  for (const [f, t] of texts) {
    if (/(^|\/)package\.json$/.test(f) && f.split('/').length <= 3) {
      try { const j = JSON.parse(t); for (const n of Object.keys({ ...j.devDependencies, ...j.dependencies })) pkgs.add(n); } catch { /* not JSON */ }
    } else if (/(^|\/)pubspec\.yaml$/.test(f)) {
      let inDeps = false;
      for (const line of t.split('\n')) {
        if (/^(dev_)?dependencies:\s*$/.test(line)) { inDeps = true; continue; }
        if (/^\S/.test(line)) inDeps = false;
        const m = /^ {2}([a-z0-9_]+):/.exec(line);
        if (inDeps && m) pkgs.add(m[1]);
      }
    } else if (/(^|\/)requirements[\w.-]*\.txt$/.test(f)) {
      for (const line of t.split('\n')) {
        const l = line.trim();
        const m = /^([A-Za-z0-9][\w.-]*)/.exec(l);
        if (m && !l.includes('://')) pkgs.add(pyName(m[1]));
      }
    } else if (/(^|\/)build\.gradle(\.kts)?$/.test(f)) {
      // implementation("com.stripe:stripe-android:20.0.0"): the artifact's name, without -ktx.
      for (const m of t.matchAll(/\b(?:implementation|api|kapt|ksp|compileOnly|runtimeOnly|platform)\s*\(?\s*["']([\w.-]+):([\w.-]+)/g)) pkgs.add(m[2].replace(/-ktx$/, ''));
    } else if (/(^|\/)Package\.swift$/.test(f)) {
      for (const m of t.matchAll(/\.package\(\s*url:\s*["'][^"']*\/([\w.-]+?)(?:\.git)?["']/g)) pkgs.add(m[1]);
      for (const m of t.matchAll(/\.product\(\s*name:\s*["']([\w/.-]+)["']/g)) pkgs.add(m[1]);
    } else if (/(^|\/)Podfile$/.test(f)) {
      for (const m of t.matchAll(/^\s*pod\s+["']([\w/.+-]+)["']/gm)) pkgs.add(m[1]);
    } else if (/(^|\/)pyproject\.toml$/.test(f)) {
      // Only the dependency lists: [project].dependencies, [project.optional-dependencies] and Poetry's
      // dependency tables. Keywords, scripts and tool settings aren't packages.
      let table = '';
      let inList = false;
      for (const line of t.split('\n')) {
        const h = /^\s*\[([^\]]+)\]\s*$/.exec(line);
        if (h) { table = h[1].trim(); inList = false; continue; }
        const listTable = table === 'project.optional-dependencies';
        const keyTable = /^tool\.poetry(\.group\.[\w-]+)?\.(dev-)?dependencies$/.test(table);
        if (table === 'project' && /^\s*dependencies\s*=\s*\[/.test(line)) inList = true;
        else if (listTable && /^\s*[\w-]+\s*=\s*\[/.test(line)) inList = true;
        else if (keyTable) { const k = /^\s*([A-Za-z0-9][\w.-]*)\s*=/.exec(line); if (k && k[1].toLowerCase() !== 'python') pkgs.add(pyName(k[1])); continue; }
        if (inList) {
          for (const q of line.matchAll(/["']([A-Za-z0-9][\w.-]*)/g)) pkgs.add(pyName(q[1]));
          if (/\]/.test(line.replace(/\[[^\]"']*\]/g, ''))) inList = false;
        }
      }
    }
  }
  return pkgs;
}

export function reviewCode(root) {
  root = resolve(root);
  const health = healthCheck(root);
  const files = listFiles(root);
  const texts = [];
  for (const f of files) {
    if (!CODE.test(f) || isEnvFile(f) || /(^|\/)(package-lock\.json|yarn\.lock|pnpm-lock\.yaml)$/.test(f)) continue;
    const t = read(root, f);
    if (t != null) texts.push([f, t]);
  }
  const pkgs = packagesOf(texts);
  // Which manifest file names each package, so a feature's place points at it.
  const from = new Map();
  for (const t of texts) for (const d of packagesOf([t])) if (!from.has(d)) from.set(d, t[0]);
  const manifest = (d) => from.get(d) || 'package.json';
  const routes = pythonRoutes(texts);
  const features = [];
  for (const k of KINDS) {
    const places = [];
    const seen = new Set();
    const put = (file, line, why) => { const key = `${file}:${line ?? why}`; if (!seen.has(key) && places.length < MAX_PLACES) { seen.add(key); places.push({ file, line, why }); } };
    for (const d of k.deps || []) if (pkgs.has(d)) put(manifest(d), null, `uses ${d}`);
    for (const f of files) for (const re of k.paths || []) if (re.test(f)) { put(f, null, 'a file of this kind'); break; }
    for (const [f, t] of texts) {
      if (/(^|\/)(package\.json|pubspec\.yaml|requirements[\w.-]*\.txt|pyproject\.toml|build\.gradle(\.kts)?|Package\.swift|Podfile)$/.test(f)) continue;
      const lines = t.split('\n');
      for (let i = 0; i < lines.length && places.length < MAX_PLACES; i++) {
        if (lines[i].length > 2000) continue;
        if ((k.lines || []).some((re) => re.test(lines[i]))) put(f, i + 1, 'a line of this kind');
      }
    }
    if (k.kind === 'server') for (const r of routes.filter((x) => !x.page)) put(r.file, r.line, `endpoint ${r.method} ${r.path}`);
    if (places.length) features.push({ kind: k.kind, what: k.what, places });
  }
  // Setting names (never values): process.env.X, import.meta.env.X, Deno.env.get("X"), and names in .env.example.
  const envNames = new Set();
  for (const [f, t] of texts) {
    for (const m of t.matchAll(/\b(?:process\.env|import\.meta\.env)\.([A-Z][A-Z0-9_]{2,})/g)) envNames.add(m[1]);
    for (const m of t.matchAll(/\bDeno\.env\.get\(\s*['"`]([A-Z][A-Z0-9_]{2,})['"`]/g)) envNames.add(m[1]);
    for (const m of t.matchAll(/\bos\.(?:environ\.get\(|getenv\(|environ\[)\s*['"]([A-Z][A-Z0-9_]{2,})['"]/g)) envNames.add(m[1]);
  }
  for (const ex of ['.env.example', '.env.sample', '.env.template']) {
    if (!files.includes(ex)) continue;
    const t = read(root, ex) || '';
    for (const m of t.matchAll(/^\s*([A-Z][A-Z0-9_]{2,})\s*=/gm)) envNames.add(m[1]);
  }
  const hay = [...pkgs, ...envNames].join(' ');
  const services = SERVICES.filter(([, re]) => re.test(hay)).map(([n]) => n);
  // Code this review couldn't read, by language. Where there is any, the skill asks about each kind it lists.
  const mobile = pkgs.has('flutter') || pkgs.has('react-native') || pkgs.has('expo');
  const framework = (f) => mobile && PLATFORM.test(f);
  const notRead = UNREAD.map(([language, re]) => ({ language, files: files.filter((f) => re.test(f) && !(framework(f) && NATIVE.test(f))).length })).filter((x) => x.files);
  // Code read: script files, and a web page with a script or a form in it (a one-file prototype).
  const readable = texts.filter(([f, t]) => !framework(f) && (/\.(m?[jt]sx?|cjs|vue|svelte|astro|py|dart|swift|kts?|java)$/i.test(f) || (/\.html?$/i.test(f) && /<script\b|<form\b/i.test(t)))).length;
  const screens = screensOf(files, texts, pkgs);
  // Swift, Kotlin and Java are read for their basics only: where none of their files or manifests gave
  // a screen or a feature, the review isn't full, and says which language.
  const fromFiles = new Set([...screens.map((x) => x.file), ...features.flatMap((x) => x.places.map((pl) => pl.file))]);
  const readInPart = BASIC.map(([language, re, man]) => {
    const own = files.filter((f) => re.test(f) && !framework(f));
    return { language, files: own.length, found: [...fromFiles].some((f) => re.test(f) || man.test(f)) };
  }).filter((x) => x.files && !x.found).map(({ language, files: n }) => ({ language, files: n }));
  const coverage = !readable ? 'none' : notRead.length || readInPart.length ? 'partial' : 'full';
  // What's left to ask about: only the kinds this review didn't already find.
  const found = new Set(features.map((x) => x.kind));
  if (screens.some((x) => x.hidden)) found.add('hidden screens');
  if (services.length) found.add('outside services');
  const askAbout = coverage === 'full' ? [] : ASK_ABOUT.filter((k) => !found.has(k));
  return {
    folder: root,
    builtWith: health.builtWith,
    screens,
    endpoints: routes.filter((x) => !x.page).map(({ method, path, file, line }) => ({ method, path, file, line })),
    features,
    services,
    settingNames: [...envNames].sort(),
    keys: health.keys,
    coverage,
    notRead,
    readInPart,
    askAbout,
    note: coverage === 'full' ? 'Every code file in a language this review reads was read.'
      : `The code review couldn't read ${[...notRead.map((x) => `${x.files} ${x.language} file${x.files === 1 ? '' : 's'}`), ...readInPart.map((x) => `${x.files} ${x.language} file${x.files === 1 ? '' : 's'} beyond the basics, which found nothing`)].join(', ') || 'any code here'}. Ask the user about each kind in askAbout, one question at a time, so nothing is dropped quietly.`,
  };
}

if (process.argv[1] && import.meta.url === pathToFileURL(resolve(process.argv[1])).href) {
  const [root] = process.argv.slice(2);
  if (!root || !existsSync(root) || !statSync(root).isDirectory()) {
    console.error('Usage: node review-code.mjs <prototype\'s repo folder>');
    process.exit(2);
  }
  console.log(JSON.stringify(reviewCode(root), null, 2));
}
