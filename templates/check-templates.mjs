#!/usr/bin/env node
// Checks both starter templates with nothing installed: each one's own check and script tests, that the
// scripts the two share are still the same file in both, that they ask for the same Expo packages, and that
// the app's GitHub workflow (templates/github/, written to the repo's top .github/ folder by the kit) is
// there and that neither starter has a .github folder of its own, which GitHub wouldn't read inside app/.
// The workflow's own test is scripts/merge-gate-test.mjs.
//   node templates/check-templates.mjs
// Exit code: 0 all good, 1 something is wrong. Plain Node 20+, no packages.
import { spawnSync } from 'node:child_process';
import { existsSync, readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const HERE = dirname(fileURLToPath(import.meta.url));
const TEMPLATES = ['expo-app', 'web-app'];
const SHARED = ['scripts/apply-design.mjs', 'scripts/check-starter.mjs', 'scripts/make-icons.mjs', 'scripts/starter-test.mjs', 'src/theme/index.ts', 'src/theme/tokens.json', 'src/config.ts', 'src/components/AppText.tsx', 'src/components/Button.tsx', 'src/components/Card.tsx', 'src/components/ContactUs.tsx', 'src/app/_layout.tsx', 'src/app/+not-found.tsx', 'src/app/(tabs)/more.tsx', 'src/app/(tabs)/index.tsx', 'flows/tabs.spec.ts', '__tests__/theme.test.ts', '__tests__/not-found.test.tsx', '__tests__/contact.test.tsx', 'tsconfig.json', '.gitignore'];
const problems = [];

for (const t of TEMPLATES) {
  const dir = join(HERE, t);
  for (const args of [['scripts/check-starter.mjs', '--starter'], ['scripts/starter-test.mjs']]) {
    const r = spawnSync(process.execPath, args, { cwd: dir, encoding: 'utf8' });
    if (r.status !== 0) problems.push(`${t}: node ${args.join(' ')} failed:\n${(r.stdout + r.stderr).trim().split('\n').map((l) => `    ${l}`).join('\n')}`);
  }
}

const [a, b] = TEMPLATES.map((t) => join(HERE, t));
for (const f of SHARED) {
  if (readFileSync(join(a, f), 'utf8') !== readFileSync(join(b, f), 'utf8')) problems.push(`${f} differs between expo-app and web-app; it is shared, so change both together.`);
}
const [pa, pb] = [a, b].map((d) => JSON.parse(readFileSync(join(d, 'package.json'), 'utf8')));
for (const section of ['dependencies', 'devDependencies']) {
  for (const [name, range] of Object.entries(pa[section])) {
    const other = pb[section][name];
    if (other && other !== range) problems.push(`${name} is ${range} in expo-app and ${other} in web-app.`);
  }
}

if (!existsSync(join(HERE, 'github', 'workflows', 'launchwright-auto-merge.yml'))) problems.push('templates/github/workflows/launchwright-auto-merge.yml is missing: the kit writes it into every app.');
for (const t of TEMPLATES) if (existsSync(join(HERE, t, '.github'))) problems.push(`${t} has a .github folder; GitHub reads workflows only at the repo's top, so they belong in templates/github/.`);
for (const scripts of [pa.scripts, pb.scripts]) for (const name of ['typecheck', 'test']) if (!scripts?.[name]) problems.push(`a starter has no "${name}" script, which the automatic merge runs.`);

if (problems.length) {
  console.error(`${problems.length} problem(s):\n${problems.map((p) => `  - ${p}`).join('\n')}`);
  process.exit(1);
}
console.log('Templates check: expo-app and web-app both pass, and what they share is the same.');
