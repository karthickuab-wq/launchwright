#!/usr/bin/env node
// The iPhone permission reasons check (D-46), as a kit script, so every app the kit looks after runs the
// kit's current check before an iPhone build, whatever its own scripts are: an app made before the check has
// an older scripts/check-starter.mjs that doesn't look at iPhone reasons, and an app's own files never change
// with a kit update. It runs the starter's own check (templates/expo-app/scripts/check-starter.mjs, the one
// source; the kit copies it and apply-design.mjs beside this file) with --ios-reasons.
//
//   node launchwright/scripts/check-ios.mjs              the app folder in launchwright/kit.json (appPath)
//   node launchwright/scripts/check-ios.mjs --dir <app>  another folder
//
// Run it from the project's top folder, with the app's packages installed (it reads their iPhone code too).
// Exit code: 0 all good, 1 something is missing (each listed), 2 a usage mistake. Plain Node 20+, no packages.
import { existsSync, readFileSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

const HERE = dirname(fileURLToPath(import.meta.url));
// In a project, the kit's copy beside this file; in the plugin's source, the starter's own.
const CHECK = [join(HERE, 'check-starter.mjs'), join(HERE, '..', 'templates', 'expo-app', 'scripts', 'check-starter.mjs')].find((p) => existsSync(p));

export function appFolder(args, cwd = process.cwd()) {
  const i = args.indexOf('--dir');
  if (i >= 0) return args[i + 1] ? resolve(cwd, args[i + 1]) : null;
  const kitJson = join(HERE, '..', 'kit.json');
  if (!existsSync(kitJson)) return null;
  const appPath = JSON.parse(readFileSync(kitJson, 'utf8')).appPath;
  return typeof appPath === 'string' && appPath ? resolve(HERE, '..', '..', appPath) : null;
}

async function main(argv) {
  const args = argv.slice(2);
  const stray = args.filter((a, k) => !(a === '--dir' || (k > 0 && args[k - 1] === '--dir')));
  const dir = appFolder(args);
  if (stray.length || !dir || !CHECK) {
    console.error('Usage: node launchwright/scripts/check-ios.mjs [--dir <app folder>]  (without --dir, the app folder in launchwright/kit.json)');
    return 2;
  }
  const { checkIosReasons } = await import(pathToFileURL(CHECK).href);
  if (!existsSync(join(dir, 'app.json'))) {
    console.error(`No app.json in ${dir}: this check reads an Expo app's app.json (an app.config.js or .ts that builds the settings in code can't be read here, so check its iPhone reasons by hand).`);
    return 1;
  }
  const problems = checkIosReasons(dir);
  if (problems.length) {
    console.error(`${problems.length} problem(s):`);
    for (const p of problems) console.error(`  - ${p}`);
    return 1;
  }
  console.log('iPhone permission reasons: all good.');
  return 0;
}

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) process.exitCode = await main(process.argv);
