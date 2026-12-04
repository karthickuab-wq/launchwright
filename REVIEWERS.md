# Trying Launchwright in 10 minutes

This is the quickest way to see Launchwright work, with sample data and nothing but a Claude account. Building and sending a real app needs GitHub, Expo and app store accounts; the steps below need none of them.

## 1. A home project with sample data

On a computer with Claude Code and Node 20 or later, after adding the plugin (see [README.md](README.md)):

```
mkdir launchwright-sample && cd launchwright-sample && git init
node <the plugin's folder>/scripts/kit.mjs setup . --type home --name "Sample" --time-zone America/Chicago
claude
```

`kit.mjs setup` writes the kit's rules, skills and safety check into the folder, which makes it a Launchwright home project. It changes nothing outside that folder.

No test account is needed: Launchwright has no account of its own. The example prompts use the agent's own web search and read public pages: Google Play listings, search results, and the closest rival apps' and websites' own pages and reports. No other service is called.

## 2. Three things to try

The prompts are in [EXAMPLES.md](EXAMPLES.md). For an idea from a document, attach [examples/sample-idea.md](examples/sample-idea.md) and say "New app idea from this document".

## 3. What you'll see

- Short questions, one at a time, each with a recommendation, then a one-page app description to confirm.
- Three style choices, then a clickable mockup.
- A market check with a source and a date for every fact, then three names.

## The safety check

Inside a Launchwright project, the plugin's safety check refuses risky commands before they run: spending money, submitting to the stores, messages to real people, reading keys, and changing its own rules. To see it, ask Claude to run `echo LAUNCHWRIGHT_GUARD_CHECK` in the sample folder: the check refuses it with the words "Guard check: the guard is on." It acts only in a folder that holds launchwright/kit.json, and does nothing anywhere else.

## What the code contains, for a reviewer

- **guard/guard-lib.mjs** is the safety check's logic. Most of it is lists of things it refuses, matched against the command, file edit or read Claude is about to make: names of calls that decode text or run text as code (such as eval, atob and b64decode), key-like variable names (such as DATABASE_URL, or names containing TOKEN, SECRET or PASSWORD), and examples of download commands. They are there only as patterns to refuse. The file never decodes text in order to run it: its one decoder turns a shell $'...' string into plain text so the checks see what the shell would run. It runs no text as code, never prints, keeps or sends a key, and makes no network call; the only program it starts is git, locally, to read which files a commit changes. What it does read, all on the user's computer: its settings files (launchwright/guard/guard.json, launchwright/kit.json), the app's eas.json when an edit to it is checked, and the name in the plugin's own plugin.json; the package.json scripts, shell scripts and patch files a command would run, and any program run by its path (files up to 256 KB, kept only if text), to tell from its first line whether it is a shell script (a key file named as a script, such as `source .env`, is read only to check it, then refused); the names, not contents, of entries in folders a call touches: one level down to find projects, and, for a read or search over a folder, the whole tree below it (up to 20,000 entries, skipping node_modules, .git and build folders: .expo, dist, web-build) to spot key files such as .env; when a `find` would remove files by name, the names in the project's protected folders (the kit's, approved text, real users' data, and .claude; up to 5,000 in all) to see whether its pattern matches one; where symbolic links point; and the HOME, USERPROFILE and VIRTUAL_ENV environment variables. It returns a refusal reason or nothing. hooks/guard.sh runs hooks/guard.mjs with Node, which loads guard-lib.mjs, and scripts/kit.mjs reads one list of protected folders from it. kit.mjs setup also copies it into the project's launchwright/guard/, where the project's own hook in .claude/settings.json runs the same check.
- **templates/** holds the starter files the kit copies into a user's own app, the project's own settings and rules (templates/project), and an optional GitHub workflow that merges reviewed work when the user turns it on (described in the README). Their scripts check the user's app (its settings, workflows and store details), make its placeholder icons and fill its theme from the design guide; check-starter also reads the app's .env files, only to find EXPO_PUBLIC_ names that look like secrets, and prints or sends no value. The web addresses in their test files, such as example.org and u.expo.dev, are sample values the checks are tested against; the tests make no calls beyond the app's own local test server, and the one key they set is a fake value, removed after the test.
- **scripts/status.mjs** keeps the project's status files. The only program it runs is git, in the project's own folder, to commit them, pull newer commits when a push is turned away, and push them to the project's own GitHub repository; the environment it passes on goes only to git.
