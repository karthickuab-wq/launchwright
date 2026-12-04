# The sites a Launchwright environment allows

Setup step 5 uses the lists below for the Launchwright environment's "Allowed domains" field: network access "Custom", with "Also include default list of common package managers" ticked, which already covers GitHub, npm and the other package registries (Claude Code's docs, "Access levels" and "Default allowed domains", read Nov 24, 2026; the levels were None, Limited and Full on Nov 18). One site per line; a leading `*.` matches every subdomain. Send only the sites, not the headings or notes.

- **When Claude makes the environment with its tool,** it passes only the exact sites (the first list): the tool takes no `*.` lines, and at most 20 sites. Then it sends the second list as a message of its own, for the user to add in the environment's settings.
- **When the user makes it,** send both lists together, as one message, so it can be pasted in one go.

Why each group is there, for Claude, not for the user:

- **Playwright's browser:** cdn.playwright.dev and playwright.download.prss.microsoft.com are where `npx playwright install chromium` downloads the browser that "the app really runs" and the phone flows open the web build in (`skills/checkpoint/SKILL.md`, section 3; `skills/checkpoint/sources.md`, "Playwright's browser", read Dec 2, 2026). They aren't package registries, so the default list doesn't cover them.
- **Expo:** its website and docs, for builds and their status (spec sections 1 and 7). docs.expo.dev is listed on its own as well as under `*.expo.dev`, so the tool's exact list reaches the docs before the user adds the `*.` lines. Expo's connector, if the user adds it, needs no site here: connectors' traffic doesn't go through the allowed domains (Cloud environments docs, read Nov 24, 2026).
- **Store and platform rules:** the rules check reads Apple's and Google's own pages (`skills/rules-check/sources.md`). play.google.com was refused in this build's environment on Nov 18, 2026 until allowed; support.google.com carries Google Play's policies (P3.B4). apps.apple.com isn't listed: App Store pages are never read (D-23, D-24 in Launchwright's own build; `skills/market-check/sources.md`). The laws an app's features bring are read from government and regulator pages (`skills/rules-check/sources.md`, "Laws"): ico.org.uk, and the `*.europa.eu`, `*.gov` and `*.gov.uk` lines, which reach the EU's, every US federal and state, and the UK's government sites, and only those.
- **Idea links** (spec start A): the podcast hosts that run shows' own websites and feeds. The idea-intake skill never opens Spotify, YouTube or Apple Podcasts pages, or other listening apps' (`skills/idea-intake/sources.md`), so none of those sites is listed. A show's own website on its own address can't be listed ahead; the idea-intake skill asks for a paste, and offers to add the site afterwards.
- **Not here:** a service an app uses (payments, email). Its docs' site is added when the question sweep chooses it, and its API's host goes on a network secret in the app's keys environment (`skills/keys/SKILL.md`).

The exact sites:

```
cdn.playwright.dev
playwright.download.prss.microsoft.com
expo.dev
docs.expo.dev
expo.fyi
developer.apple.com
appstoreconnect.apple.com
support.google.com
play.google.com
developer.android.com
ico.org.uk
```

The `*.` lines:

```
*.expo.dev
*.europa.eu
*.gov
*.gov.uk
*.buzzsprout.com
*.libsyn.com
*.podbean.com
*.transistor.fm
*.simplecast.com
*.captivate.fm
*.substack.com
```
