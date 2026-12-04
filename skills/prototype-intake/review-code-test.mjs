#!/usr/bin/env node
// Checks review-code.mjs on small made-up prototypes in a temporary folder: the kinds a screenshot misses
// are found, hidden screens are marked, setting names come without values, and a key is named but never
// printed. The made-up key is built from pieces, so this file never holds one whole.
// Usage: node skills/prototype-intake/review-code-test.mjs   Exit code 1 lists every failed check.
// Plain Node 20+, no packages.

import { spawnSync } from 'node:child_process';
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { KINDS, reviewCode } from './review-code.mjs';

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
const tmp = mkdtempSync(join(tmpdir(), 'review-code-'));
const failed = [];
let passed = 0;
const check = (name, ok, detail = '') => (ok ? passed++ : failed.push(detail ? `${name}: ${detail}` : name));

const STRIPE_LIVE = ['sk', 'live', 'Zx8Qw2Er4Ty6Ui8Op0As2Df4'].join('_');
const SECRET_IN_ENV = ['very', 'secret', 'value', '42'].join('-');

function make(name, files) {
  const root = join(tmp, name);
  for (const [path, text] of Object.entries(files)) {
    mkdirSync(dirname(join(root, path)), { recursive: true });
    writeFileSync(join(root, path), typeof text === 'string' ? text : JSON.stringify(text, null, 2));
  }
  return root;
}

// A Lovable-style web prototype: Vite and React, Supabase, Stripe, an AI call in a server function,
// an admin page, a timed job, and a key left in the code.
const lovable = make('lovable', {
  'package.json': { name: 'pantry', dependencies: { react: '18.3.1', 'react-router-dom': '6.26.0', '@supabase/supabase-js': '2.45.0', '@stripe/stripe-js': '4.1.0', 'posthog-js': '1.150.0' }, devDependencies: { vite: '5.4.0', 'lovable-tagger': '1.0.0' } },
  'src/App.tsx': `import { Routes, Route } from 'react-router-dom';\nexport default () => (<Routes>\n<Route path="/" element={<Home/>} />\n<Route path="/pantry" element={<Pantry/>} />\n<Route path="/admin/users" element={<AdminUsers/>} />\n<Route path="settings" element={<Settings/>} />\n</Routes>);\n`,
  'src/lib/supabase.ts': `import { createClient } from '@supabase/supabase-js';\nexport const supabase = createClient(import.meta.env.VITE_SUPABASE_URL, import.meta.env.VITE_SUPABASE_ANON_KEY);\n`,
  'src/pages/Pantry.tsx': `const { data } = await supabase.from('pantry_items').select('*');\nlocalStorage.setItem('last-tab', 'pantry');\n`,
  'src/pages/Login.tsx': `await supabase.auth.signInWithOtp({ email });\n`,
  'src/pages/Settings.tsx': `export default function Settings() { return null; }\n`,
  'src/pages/Upgrade.tsx': `const stripeKey = "${STRIPE_LIVE}";\n`,
  'supabase/functions/suggest/index.ts': `Deno.serve(async (req) => {\n  const r = await fetch('https://api.openai.com/v1/chat/completions', { headers: { Authorization: 'Bearer ' + Deno.env.get('OPENAI_API_KEY') } });\n  return r;\n});\n`,
  'supabase/functions/reminders/index.ts': `import { Resend } from 'npm:resend';\nconst resend = new Resend(Deno.env.get('RESEND_API_KEY'));\nawait resend.emails.send({ to: 'a@example.com' });\n`,
  'supabase/migrations/001_init.sql': `create table pantry_items (id uuid primary key, name text, use_by date);\nalter table pantry_items enable row level security;\ncreate policy "own rows" on pantry_items for select using (auth.uid() = owner);\n`,
  'vercel.json': { crons: [{ path: '/api/nightly', schedule: '0 3 * * *' }] },
  '.env': `VITE_SUPABASE_URL=${SECRET_IN_ENV}\n`,
  '.env.example': 'VITE_SUPABASE_URL=\nSTRIPE_SECRET_KEY=\n',
});
const r = reviewCode(lovable);
const out = JSON.stringify(r);
const kinds = r.features.map((f) => f.kind);
check('it reads the tool and the kind from the health check', r.builtWith?.kind === 'web-js' && r.builtWith.madeWith.includes('Lovable'), JSON.stringify(r.builtWith));
for (const k of ['data', 'sign-in', 'payments', 'notifications', 'ai', 'settings', 'server', 'tracking']) check(`it finds ${k}`, kinds.includes(k), kinds.join(' '));
check('it finds no maps where there are none', !kinds.includes('location'));
check('every kind says what it means in plain words', r.features.every((f) => f.what && KINDS.find((k) => k.kind === f.kind)?.what === f.what));
check('the AI call is found in its server function', r.features.find((f) => f.kind === 'ai').places.some((p) => p.file === 'supabase/functions/suggest/index.ts' && p.line === 2));
check('the timed job is found', r.features.find((f) => f.kind === 'server').places.some((p) => p.file === 'vercel.json'));
const paths = r.screens.map((s) => s.path);
check('router paths are its screens', ['/', '/pantry', '/admin/users', '/settings'].every((p) => paths.includes(p)), paths.join(' '));
check('the admin page is marked hidden, the others not', r.screens.find((s) => s.path === '/admin/users')?.hidden === true && r.screens.find((s) => s.path === '/pantry')?.hidden === false);
check('services come from packages and setting names', ['Supabase', 'Stripe', 'OpenAI', 'Resend', 'PostHog'].every((s) => r.services.includes(s)), r.services.join(' '));
check('setting names are listed, from the code and the example file', ['VITE_SUPABASE_URL', 'OPENAI_API_KEY', 'RESEND_API_KEY', 'STRIPE_SECRET_KEY'].every((n) => r.settingNames.includes(n)), r.settingNames.join(' '));
check('the key in the code is named by kind, file and line', r.keys.inCode.some((k) => k.file === 'src/pages/Upgrade.tsx' && k.line === 1), JSON.stringify(r.keys));
check('no key or setting value is ever printed', !out.includes(STRIPE_LIVE) && !out.includes(SECRET_IN_ENV));
check('places per kind are capped', r.features.every((f) => f.places.length <= 8));

// A Next.js prototype (v0-style) with file-based routes and an API route, and an Expo one.
const next = make('next', {
  'package.json': { dependencies: { next: '15.0.0', react: '19.0.0', openai: '4.0.0' } },
  'app/page.tsx': 'export default function Home() {}\n',
  'app/(shop)/cart/page.tsx': 'export default function Cart() {}\n',
  'app/dashboard/admin/page.tsx': 'export default function Admin() {}\n',
  'app/api/chat/route.ts': 'export async function POST() {}\n',
});
const n = reviewCode(next);
const np = n.screens.map((s) => s.path);
check('file-based routes are screens, route groups dropped, API routes left out', np.includes('/') && np.includes('/cart') && np.includes('/dashboard/admin') && !np.some((p) => p.includes('api')), np.join(' '));
check('an API route counts as server work', n.features.find((f) => f.kind === 'server')?.places.some((p) => p.file === 'app/api/chat/route.ts'));
const expo = make('expo', {
  'package.json': { dependencies: { expo: '~54.0.0', 'expo-router': '~6.0.0', 'react-native': '0.81.0', 'expo-notifications': '~0.32.0', 'expo-location': '~19.0.0' } },
  'app/_layout.tsx': 'export default function Layout() {}\n',
  'app/index.tsx': 'export default function Home() {}\n',
  'app/profile.tsx': 'export default function Profile() {}\n',
});
const e = reviewCode(expo);
check('an Expo prototype is kind expo', e.builtWith.kind === 'expo');
check('Expo Router files are screens, the layout isn\'t', e.screens.map((s) => s.path).join(' ') === '/ /profile', e.screens.map((s) => s.path).join(' '));
check('push notifications and location are found from packages', ['notifications', 'location'].every((k) => e.features.some((f) => f.kind === k)));

// Messy file trees: files that aren't screens stay out.
const expoMessy = make('expo-messy', {
  'package.json': { dependencies: { expo: '~54.0.0', 'expo-router': '~6.0.0', 'react-native': '0.81.0' } },
  'app/_layout.tsx': 'export default function Layout() {}\n',
  'app/+not-found.tsx': 'export default function NotFound() {}\n',
  'app/+html.tsx': 'export default function Root() {}\n',
  'app/(tabs)/_layout.tsx': 'export default function Tabs() {}\n',
  'app/(tabs)/index.tsx': 'export default function Home() {}\n',
  'app/(tabs)/+not-found.tsx': 'export default function Missing() {}\n',
  'app/(tabs)/manage-subscription.tsx': 'export default function Manage() {}\n',
  'app/recipe/[id].tsx': 'export default function Recipe() {}\n',
  'components/Card.tsx': 'export const Card = () => null;\n',
});
const em = reviewCode(expoMessy).screens;
check('Expo Router special files and layouts aren\'t screens', em.map((s) => s.path).join(' ') === '/ /manage-subscription /recipe/[id]', em.map((s) => s.path).join(' '));
check('a manage-subscription page isn\'t marked hidden', em.find((s) => s.path === '/manage-subscription')?.hidden === false);
const nextMessy = make('next-messy', {
  'package.json': { dependencies: { next: '15.0.0', react: '19.0.0' } },
  'app/layout.tsx': 'export default function Root() {}\n',
  'app/loading.tsx': 'export default function Loading() {}\n',
  'app/not-found.tsx': 'export default function NotFound() {}\n',
  'app/error.tsx': 'export default function Err() {}\n',
  'app/page.tsx': 'export default function Home() {}\n',
  'app/lib/utils.ts': 'export const cn = () => "";\n',
  'app/components/Header.tsx': 'export default function Header() {}\n',
  'app/blog/[slug]/page.tsx': 'export default function Post() {}\n',
  'app/blog/layout.tsx': 'export default function BlogLayout() {}\n',
  'app/feed/route.ts': 'export async function GET() {}\n',
});
const nm = reviewCode(nextMessy).screens.map((s) => s.path).join(' ');
check('Next.js app router counts only page files', nm === '/ /blog/[slug]', nm);
const lovableMessy = make('lovable-messy', {
  'package.json': { dependencies: { react: '18.3.1', 'react-router-dom': '6.26.0' }, devDependencies: { vite: '5.4.0' } },
  'src/App.tsx': `<Routes>\n<Route path="/" element={<Index />} />\n<Route path="/plans" element={<Plans />} />\n<Route path="*" element={<NotFound />} />\n</Routes>\n`,
  'src/pages/Index.tsx': 'export default function Index() {}\n',
  'src/pages/NotFound.tsx': 'export default function NotFound() {}\n',
  'src/pages/Plans.tsx': 'export default function Plans() {}\n',
});
const lm = reviewCode(lovableMessy).screens.map((s) => s.path).join(' ');
check('a Vite app\'s src/pages files don\'t repeat the router\'s screens', lm === '/ /* /plans', lm);
const fbImport = make('firebase-web', {
  'package.json': { dependencies: { firebase: '11.0.0', react: '18.3.1' } },
  'src/auth.ts': `import { getAuth, signInWithPopup } from 'firebase/auth';\n`,
  'src/push.ts': `import { getMessaging } from 'firebase/messaging';\n`,
});
const fk = reviewCode(fbImport).features;
check('firebase/auth and firebase/messaging imports count as sign-in and notifications', fk.find((f) => f.kind === 'sign-in')?.places.some((p) => p.file === 'src/auth.ts') && fk.find((f) => f.kind === 'notifications')?.places.some((p) => p.file === 'src/push.ts'), JSON.stringify(fk.map((f) => f.kind)));

// A Flutter prototype with Firebase sign-in and Firestore.
const flutter = make('flutter', {
  'pubspec.yaml': 'name: pantry\nenvironment:\n  sdk: ">=3.3.0 <4.0.0"\ndependencies:\n  flutter:\n    sdk: flutter\n  firebase_core: ^3.0.0\n  firebase_auth: ^5.0.0\n  cloud_firestore: ^5.0.0\n  go_router: ^14.0.0\ndev_dependencies:\n  flutter_test:\n    sdk: flutter\n',
  'lib/main.dart': `final router = GoRouter(routes: [\n  GoRoute(path: '/', builder: (c, s) => const Home()),\n  GoRoute(path: '/pantry', builder: (c, s) => const Pantry()),\n]);\n`,
  'lib/login.dart': `Future<void> signIn() async {\n  await FirebaseAuth.instance.signInWithEmailAndPassword(email: e, password: p);\n}\n`,
  'lib/pantry.dart': `final items = FirebaseFirestore.instance.collection('pantry_items').snapshots();\n`,
  'ios/Runner/AppDelegate.swift': 'import Flutter\n',
});
const fl = reviewCode(flutter);
const flk = fl.features.map((f) => f.kind);
check('Flutter: sign-in and data are found', flk.includes('sign-in') && flk.includes('data'), flk.join(' '));
check('Flutter: the Dart line is named', fl.features.find((f) => f.kind === 'sign-in').places.some((p) => p.file === 'lib/login.dart' && p.line === 2) && fl.features.find((f) => f.kind === 'data').places.some((p) => p.file === 'pubspec.yaml'));
check('Flutter: GoRoute paths are screens', fl.screens.map((s) => s.path).join(' ') === '/ /pantry', fl.screens.map((s) => s.path).join(' '));
check('Flutter: Firebase is a service, and the code was all read', fl.services.includes('Firebase') && fl.coverage === 'full' && fl.askAbout.length === 0, `${fl.services} ${fl.coverage}`);

// A Flask prototype with OpenAI, Stripe Checkout and an admin page.
const flask = make('flask', {
  'requirements.txt': '# web\nFlask==3.0.3\nopenai>=1.40\nstripe==10.0.0\ngunicorn\n',
  'app.py': `import os, stripe\nfrom openai import OpenAI\nfrom flask import Flask\napp = Flask(__name__)\nclient = OpenAI(api_key=os.environ.get("OPENAI_API_KEY"))\n\n@app.route("/")\ndef home():\n    return "hi"\n\n@app.route("/admin")\ndef admin():\n    return "staff"\n\n@app.post("/checkout")\ndef checkout():\n    s = stripe.checkout.Session.create(mode="subscription")\n    return s.url\n`,
});
const fa = reviewCode(flask);
const fak = fa.features.map((f) => f.kind);
check('Flask: AI, payments and server work are found', ['ai', 'payments', 'server'].every((k) => fak.includes(k)), fak.join(' '));
check('Flask: stripe.checkout.Session.create is found on its line', fa.features.find((f) => f.kind === 'payments').places.some((p) => p.file === 'app.py' && p.line === 17));
check('Flask: the packages point at requirements.txt', fa.features.find((f) => f.kind === 'ai').places.some((p) => p.file === 'requirements.txt'));
check('Flask: GET routes are screens and /admin is hidden', fa.screens.map((s) => s.path).join(' ') === '/ /admin' && fa.screens.find((s) => s.path === '/admin').hidden === true, fa.screens.map((s) => s.path).join(' '));
check('Flask: a POST route is an endpoint, listed with the server work', fa.endpoints.some((x) => x.method === 'POST' && x.path === '/checkout') && fa.features.find((f) => f.kind === 'server').places.some((p) => /endpoint POST \/checkout/.test(p.why)), JSON.stringify(fa.endpoints));
check('Flask: OpenAI and Stripe are services, setting names from os.environ', ['OpenAI', 'Stripe'].every((x) => fa.services.includes(x)) && fa.settingNames.includes('OPENAI_API_KEY'), `${fa.services} ${fa.settingNames}`);

// Code in a language the review can't read: said plainly, and the kinds to ask about are listed.
const goApp = make('go-app', {
  'go.mod': 'module example.com/pantry\n',
  'main.go': 'package main\nfunc main() {}\n',
  'handlers/admin.go': 'package handlers\n',
  'web/index.html': '<p>hi</p>\n',
});
const g = reviewCode(goApp);
check('unread code is named by language and count', g.notRead.some((x) => x.language === 'Go' && x.files === 2) && g.coverage === 'none', JSON.stringify(g.notRead));
check('the report says plainly it couldn\'t read it, and lists every kind to ask about', /couldn't read 2 Go files/.test(g.note) && ['sign-in', 'payments', 'ai', 'hidden screens', 'notifications', 'data', 'outside services'].every((k) => g.askAbout.includes(k)), g.note);
check('a fully read prototype has nothing to ask about', r.coverage === 'full' && r.askAbout.length === 0 && r.notRead.length === 0);

// A flutter create tree: the platform folders' C++ and Objective-C are the framework's, not unread code.
const flutterFull = make('flutter-full', {
  'pubspec.yaml': 'name: myapp\ndescription: A new Flutter project.\ndependencies:\n  flutter:\n    sdk: flutter\n  go_router: ^13.0.0\n  firebase_auth: ^4.0.0\n  cloud_firestore: ^4.0.0\ndev_dependencies:\n  flutter_test:\n    sdk: flutter\nflutter:\n  uses-material-design: true\n',
  'lib/main.dart': "final router = GoRouter(routes: [\n  GoRoute(path: '/', builder: (c, s) => const Home()),\n  GoRoute(path: '/admin', builder: (c, s) => const Admin()),\n  GoRoute(path: '/manage-subscription', builder: (c, s) => const Sub()),\n]);\nvoid login() { FirebaseAuth.instance.signInWithEmailAndPassword(email: e, password: p); }\n",
  'ios/Runner/AppDelegate.swift': 'import Flutter\n',
  'ios/Runner/Runner-Bridging-Header.h': '#import "GeneratedPluginRegistrant.h"\n',
  'android/app/src/main/kotlin/com/x/MainActivity.kt': 'class MainActivity: FlutterActivity()\n',
  'linux/main.cc': 'int main() { return 0; }\n',
  'linux/my_application.cc': '\n',
  'windows/runner/main.cpp': 'int main() { return 0; }\n',
  'windows/runner/utils.h': '\n',
  'macos/Runner/main.m': '\n',
  '.dart_tool/package_config.json': '{"note": "openai stripe"}\n',
  'build/app/outputs/x.json': '{}\n',
});
const ff = reviewCode(flutterFull);
check('flutter create: platform folders don\'t count as unread, so the review is full', ff.coverage === 'full' && ff.notRead.length === 0 && ff.askAbout.length === 0, `${ff.coverage} ${JSON.stringify(ff.notRead)}`);
check('flutter create: sign-in found, /manage-subscription not hidden, /admin hidden', ff.features.some((f) => f.kind === 'sign-in') && ff.screens.find((x) => x.path === '/manage-subscription')?.hidden === false && ff.screens.find((x) => x.path === '/admin')?.hidden === true);
// Partly unread: askAbout leaves out what was found.
const mixed = make('mixed', { ...Object.fromEntries(Object.entries({ 'pubspec.yaml': 'name: m\ndependencies:\n  firebase_auth: ^4.0.0\n', 'lib/main.dart': 'void main() {}\n' })), 'server/main.go': 'package main\n' });
const mx = reviewCode(mixed);
check('askAbout lists only kinds not already found', mx.coverage === 'partial' && !mx.askAbout.includes('sign-in') && mx.askAbout.includes('payments'), JSON.stringify(mx.askAbout));
// A one-file web prototype is read, not "none".
const oneFile = make('one-file', { 'index.html': '<html><body><script>localStorage.setItem("x",1); fetch("https://api.openai.com/v1/chat/completions")</script><form action="/subscribe"><input name="email"></form></body></html>' });
const of = reviewCode(oneFile);
check('a one-file index.html counts as read code', of.coverage === 'full' && of.features.some((f) => f.kind === 'ai'), `${of.coverage} ${of.features.map((f) => f.kind)}`);
// A Python virtual environment and caches are never read.
const venv = make('venv', {
  'requirements.txt': 'flask\n',
  'main.py': 'from flask import Flask\napp = Flask(__name__)\n@app.route("/")\ndef home(): return "hi"\n',
  '.venv/lib/python3.11/site-packages/flask/app.py': '@app.route("/admin")\nimport stripe\nstripe.checkout.Session.create()\n',
  'env/pyvenv.cfg': 'home = /usr/bin\n',
  'env/lib/python3.11/site-packages/openai/x.py': 'import openai\n',
  '__pycache__/main.cpython-311.pyc': 'x',
});
const vv = reviewCode(venv);
check('virtual environments and caches are skipped', vv.screens.map((x) => x.path).join(' ') === '/' && !vv.features.some((f) => f.kind === 'payments' || f.kind === 'ai'), `${vv.screens.map((x) => x.path)} ${vv.features.map((f) => f.kind)}`);
// FastAPI JSON routes, POST and /api/ are endpoints; Django paths, includes and a regex.
const py = make('py', {
  'requirements.txt': '# deps\nfastapi==0.110\nFlask_SQLAlchemy==3.1\ngit+https://github.com/x/y.git\n-r dev.txt\nstripe>=7\n',
  'app/main.py': 'from fastapi import FastAPI\napp = FastAPI()\n@app.get("/items/{item_id}")\ndef read(item_id: int): ...\n@app.post("/api/login")\ndef login(): ...\n@app.delete("/admin/users/{id}")\ndef rm(): ...\n',
  'pyproject.toml': '[project]\nname = "demo"\nversion = "0.1"\nkeywords = [\n  "ai",\n  "location",\n]\ndependencies = [\n  "anthropic>=0.30",\n]\n[project.scripts]\ndemo = "demo.cli:main"\n[tool.poetry.dependencies]\npython = "^3.11"\ncelery = {version="5"}\n',
  'site/urls.py': "urlpatterns = [\n    path('', views.home),\n    path('admin/', admin.site.urls),\n    re_path(r'^blog/(?P<slug>[\\w-]+)/$', views.post),\n    path('accounts/', include('allauth.urls')),\n]\n",
});
const pr = reviewCode(py);
const prs = pr.screens.map((x) => x.path).join(' ');
check('Python: only pages are screens; a Django regex reads as a path', prs === '/ /admin /blog/:slug', prs);
check('Python: JSON, POST, DELETE and include routes are endpoints', ['/items/{item_id}', '/api/login', '/admin/users/{id}', '/accounts/…'].every((x) => pr.endpoints.some((e) => e.path === x)), JSON.stringify(pr.endpoints.map((e) => e.path)));
const prk = pr.features.map((f) => f.kind);
check('pyproject: only dependency tables count; keywords and scripts don\'t', prk.includes('ai') && prk.includes('server') && !prk.includes('location'), prk.join(' '));
check('Python names are normalised (Flask_SQLAlchemy is flask-sqlalchemy)', pr.features.find((f) => f.kind === 'data')?.places.some((p) => p.why === 'uses flask-sqlalchemy'));
check('each package gets its own place in the same file', pr.features.find((f) => f.kind === 'server')?.places.filter((p) => p.file === 'requirements.txt').length >= 1 && pr.features.find((f) => f.kind === 'payments')?.places.some((p) => p.why === 'uses stripe'));
// Next.js private, slot and intercepting folders; Expo Router helpers.
const nx = make('nx', {
  'package.json': { dependencies: { next: '14', react: '18' } },
  'app/page.tsx': 'export default function H() {}\n',
  'app/(marketing)/about/page.tsx': 'export default function A() {}\n',
  'app/_components/page.tsx': 'export default function C() {}\n',
  'app/@modal/(.)photo/[id]/page.tsx': 'export default function M() {}\n',
  'app/dashboard/settings/page.tsx': 'export default function S() {}\n',
});
const nxs = reviewCode(nx).screens.map((x) => x.path).join(' ');
check('Next.js: _private, @slot and intercepting folders aren\'t screens', nxs === '/ /about /dashboard/settings', nxs);
const ex = make('ex', {
  'package.json': { dependencies: { expo: '51', 'expo-router': '3' } },
  'app/(tabs)/index.tsx': 'export default function H() {}\n',
  'app/(tabs)/profile.tsx': 'export default function P() {}\n',
  'app/[id].tsx': 'export default function D() {}\n',
  'app/modal.tsx': 'export default function Modal() {}\n',
  'app/utils.ts': '',
  'app/lib/format.ts': 'export const f = 1;\n',
  'app/components/Card.tsx': 'export default function Card() {}\n',
  'app/types.d.ts': 'export type X = 1;\n',
  'app/hello+api.ts': 'export function GET() {}\n',
  'ios/ex/main.m': '\n',
  'ios/ex/AppDelegate.mm': '\n',
});
const exr = reviewCode(ex);
const exs = exr.screens.map((x) => x.path).join(' ');
check('Expo Router: helpers, types and API routes aren\'t screens', exs === '/ /[id] /modal /profile', exs);
check('Expo: the ios folder\'s Objective-C isn\'t unread code', exr.coverage === 'full', exr.coverage);
// The platform-folder skip is only for Flutter, Expo and React Native apps: a PHP site's web/ is its own code.
const drupal = make('drupal', { 'composer.json': { require: { 'drupal/core': '10' } }, 'web/index.php': '<?php echo 1;\n', 'web/checkout.php': '<?php\n', 'src/a.js': 'export const a = 1;\n' });
const dr = reviewCode(drupal);
check('PHP in a web/ folder is listed as unread', dr.notRead.some((x) => x.language === 'PHP' && x.files === 2) && dr.coverage === 'partial', JSON.stringify(dr.notRead));
// Flask and FastAPI routes are decided one by one, by what each returns.
const flaskJson = make('flask-json', { 'app.py': 'from flask import Flask, jsonify\napp = Flask(__name__)\n\n@app.route("/tasks")\ndef tasks():\n    return jsonify([])\n\n@app.route("/tasks/<int:id>")\ndef task(id):\n    return {"id": id}\n\n@app.route("/about")\ndef about():\n    return "<h1>About</h1>"\n' });
const fj = reviewCode(flaskJson);
check('Flask: a jsonify or dict route is an endpoint, a string route a screen, <int:id> reads as :id', fj.screens.map((x) => x.path).join(' ') === '/about' && fj.endpoints.some((x) => x.path === '/tasks/:id') && fj.endpoints.some((x) => x.path === '/tasks'), `${fj.screens.map((x) => x.path)} ${JSON.stringify(fj.endpoints)}`);
const flaskTpl = make('flask-tpl', { 'app.py': 'from flask import Flask, render_template, jsonify\napp = Flask(__name__)\n@app.route("/")\ndef index():\n    return render_template("index.html")\n@app.route("/list")\ndef lst():\n    items = load()\n    return show(items)\n@app.get("/health")\ndef health():\n    return {"ok": True}\n' });
const ft = reviewCode(flaskTpl);
check('Flask: in a file that renders templates, a non-JSON route is a screen and a dict route isn\'t', ft.screens.map((x) => x.path).join(' ') === '/ /list' && ft.endpoints.some((x) => x.path === '/health'), ft.screens.map((x) => x.path).join(' '));
const fastMixed = make('fast-mixed', { 'main.py': 'from fastapi import FastAPI, Request\nfrom fastapi.responses import HTMLResponse\nfrom fastapi.templating import Jinja2Templates\napp = FastAPI()\ntemplates = Jinja2Templates(directory="t")\n@app.get("/", response_class=HTMLResponse)\nasync def home(request: Request):\n    return templates.TemplateResponse("index.html", {"request": request})\n@app.get("/page")\nasync def page(request: Request):\n    return templates.TemplateResponse("p.html", {"request": request})\n@app.get("/users/me")\nasync def me():\n    return {"name": "x"}\n' });
const fm = reviewCode(fastMixed);
check('FastAPI: HTML routes are screens and a JSON route in the same file is an endpoint', fm.screens.map((x) => x.path).join(' ') === '/ /page' && fm.endpoints.some((x) => x.path === '/users/me'), `${fm.screens.map((x) => x.path)} ${JSON.stringify(fm.endpoints)}`);
// A signature over several lines (Black style, with Depends), a decorator with a nested Depends(...)
// before response_class, and a Flask route that only redirects.
const fastBlack = make('fast-black', { 'main.py': 'from fastapi import FastAPI, Request, Depends\nfrom fastapi.responses import HTMLResponse\napp = FastAPI()\n\n@app.get("/")\nasync def home(\n    request: Request,\n    db=Depends(get_db),\n):\n    return templates.TemplateResponse("home.html", {"request": request})\n\n@app.get("/dash", dependencies=[Depends(auth)], response_class=HTMLResponse)\ndef dash():\n    return "<h1>Dash</h1>"\n\n@app.get("/items/{id}")\ndef item(\n    id: int,\n) -> dict:\n    return {"id": id}\n' });
const fb = reviewCode(fastBlack);
check('FastAPI: a signature over several lines and a nested Depends(...) in the decorator are read', fb.screens.map((x) => x.path).join(' ') === '/ /dash' && fb.endpoints.map((x) => x.path).join(' ') === '/items/{id}', `${fb.screens.map((x) => x.path)} ${JSON.stringify(fb.endpoints)}`);
const flaskGo = make('flask-go', { 'app.py': 'from flask import Flask, render_template, redirect\napp = Flask(__name__)\n@app.route("/")\ndef index():\n    return render_template("index.html")\n@app.route("/logout")\ndef logout():\n    session.clear()\n    return redirect("/")\n' });
const fg = reviewCode(flaskGo);
check('Flask: a route that only redirects is an endpoint, even in a file that renders templates', fg.screens.map((x) => x.path).join(' ') === '/' && fg.endpoints.some((x) => x.path === '/logout'), `${fg.screens.map((x) => x.path)} ${JSON.stringify(fg.endpoints)}`);
const flaskMore = make('flask-more', { 'app.py': 'from flask import Flask, render_template, redirect\napp = Flask(__name__)\n@app.route("/dash", endpoint=\'it\\\'s\')\ndef dash():\n    if not ok():\n        return redirect("/login")\n    return render_dash()\n@app.route("/b")\ndef b():\n    return render_template("b.html")\n' });
const fmr = reviewCode(flaskMore);
check('Flask: a redirect in a branch, then another return, is still a screen; an escaped quote in the decorator is read', fmr.screens.map((x) => x.path).join(' ') === '/b /dash', `${fmr.screens.map((x) => x.path)} ${JSON.stringify(fmr.endpoints)}`);
const flaskDoc = make('flask-doc', { 'app.py': 'from flask import Flask, render_template, redirect\napp = Flask(__name__)\n@app.route("/")\ndef index():\n    return render_template("index.html")\n@app.route("/logout")\ndef logout():\n    """Log out, then return to the home page."""\n    session.clear()  # return "bye" was the old way\n    return redirect("/")\n' });
const fdoc = reviewCode(flaskDoc);
check('Flask: words in a docstring or a comment are not returns (a /logout that only redirects stays an endpoint)', fdoc.screens.map((x) => x.path).join(' ') === '/' && fdoc.endpoints.some((x) => x.path === '/logout'), `${fdoc.screens.map((x) => x.path)} ${JSON.stringify(fdoc.endpoints)}`);
const flaskTriple = make('flask-triple', { 'app.py': 'from flask import Flask\napp = Flask(__name__)\n@app.route("/")\ndef index():\n    return """<h1>Pantry</h1><p>Hello</p>"""\n@app.route("/hello/<name>")\ndef hello(name):\n    return f"""\n    <html><body><h1>Hi {name}</h1></body></html>\n    """\n' });
const ftr = reviewCode(flaskTriple);
check('Flask: a route returning a triple-quoted string, plain or f-string, is a screen', ftr.screens.map((x) => x.path).join(' ') === '/ /hello/:name', `${ftr.screens.map((x) => x.path)} ${JSON.stringify(ftr.endpoints)}`);
// Kotlin, Swift and Flutter basics.
const kt = make('kt', { 'app/build.gradle.kts': 'dependencies {\n  implementation("com.stripe:stripe-android:20.0.0")\n  implementation("com.google.firebase:firebase-auth-ktx")\n}\n', 'app/src/main/java/com/x/Nav.kt': 'NavHost(navController, startDestination = "home") {\n  composable("home") { HomeScreen() }\n  composable("admin") { AdminScreen() }\n  composable("item/{id}") { ItemScreen() }\n}\n' });
const kr = reviewCode(kt);
check('Kotlin: Gradle dependencies give payments and sign-in, Compose routes are screens', ['payments', 'sign-in'].every((k) => kr.features.some((f) => f.kind === k)) && kr.screens.map((x) => x.path).join(' ') === '/admin /home /item/:id' && kr.screens.find((x) => x.path === '/admin').hidden && ['Stripe', 'Firebase'].every((x) => kr.services.includes(x)) && kr.coverage === 'full', `${kr.features.map((f) => f.kind)} ${kr.screens.map((x) => x.path)} ${kr.coverage}`);
const sw = make('sw', { 'App/ContentView.swift': 'import SwiftUI\nimport FirebaseAuth\nstruct ContentView: View {\n  var body: some View { Text("a") }\n}\nstruct AdminView: View { var body: some View { Text("s") } }\nfunc login() { Auth.auth().signIn(withEmail: "a", password: "b") { _, _ in } }\n', 'Podfile': "target 'App' do\n  pod 'StripePaymentSheet'\nend\n" });
const sr = reviewCode(sw);
check('Swift: SwiftUI views are screens (AdminView hidden), a Podfile\'s Stripe is payments', sr.screens.map((x) => x.path).join(' ') === 'AdminView ContentView' && sr.screens.find((x) => x.path === 'AdminView').hidden && sr.features.some((f) => f.kind === 'payments') && sr.features.some((f) => f.kind === 'sign-in'), `${sr.screens.map((x) => x.path)} ${sr.features.map((f) => f.kind)}`);
const swNone = make('sw-none', { 'Sources/App/Engine.swift': 'final class Engine { func run() {} }\n' });
const sn = reviewCode(swNone);
check('Swift that gives nothing is read only in part, never full, and the kinds are asked about', sn.coverage === 'partial' && sn.readInPart.some((x) => x.language === 'Swift' && x.files === 1) && sn.askAbout.includes('payments') && /Swift/.test(sn.note), `${sn.coverage} ${JSON.stringify(sn.readInPart)} ${sn.note}`);
const flr = make('fl-routes', { 'pubspec.yaml': 'name: a\ndependencies:\n  flutter:\n    sdk: flutter\n', 'lib/main.dart': "void main() => runApp(MaterialApp(routes: {\n  '/': (context) => const Home(),\n  '/settings': (context) => const Settings(),\n}));\n", 'ios/Runner/AppDelegate.swift': 'import Flutter\n' });
const fr = reviewCode(flr);
check('Flutter: MaterialApp routes are screens, and its ios Swift isn\'t counted', fr.screens.map((x) => x.path).join(' ') === '/ /settings' && fr.readInPart.length === 0, `${fr.screens.map((x) => x.path)} ${JSON.stringify(fr.readInPart)}`);

// The command line.
const cli = spawnSync(process.execPath, [join(HERE, 'review-code.mjs'), lovable], { encoding: 'utf8' });
check('the command line prints the report', cli.status === 0 && JSON.parse(cli.stdout).features.length === r.features.length);
check('the command line refuses a missing folder', spawnSync(process.execPath, [join(HERE, 'review-code.mjs'), join(tmp, 'nope')]).status === 2);

rmSync(tmp, { recursive: true, force: true });
if (failed.length) {
  console.log(`${failed.length} failed:\n- ${failed.join('\n- ')}`);
  process.exit(1);
}
console.log(`All ${passed} review-code checks passed.`);
