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
