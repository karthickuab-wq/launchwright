# Sources for the status-page skill

What `skills/status-page/SKILL.md` and `skills/status-page/publish-claude.md` rest on, each with its source and the date it was read or tested.

## The cloud environment

- Environments are added and edited from the environment selector under the message box at claude.ai/code: find the environment under **Cloud**, select the settings icon on its right, then the dialog's **Network access** or **Environment variables** row, and save with **Save changes**. Variables are one `KEY=value` per line. A running session keeps the values it last read until its machine is restored or rebuilt, so a new value is tested from a new session. Source: [Claude Code: Cloud environments](https://code.claude.com/docs/en/cloud-environments), "Configure your environment" and "Set environment variables", read Nov 18, 2026.

## Claude artifact pages

- A page is one complete HTML document; inline scripts and styles work, and requests to other hosts are blocked. A new artifact is visible to its owner only, and the artifact tools can't change who sees it: the owner shares it from its page on claude.ai. Republishing passes the artifact's slug and the live version as base_version; a conflict names the live version; an artifact shared with users, an organization or the public also needs shared_live. Source: Claude's artifact tools, their "pages" guide, read Nov 18, 2026.
- **Who has the publishing tool.** Tested Nov 18, 2026 (the build's day-1 checks): a thread in a Claude Project can publish a Claude artifact page, which keeps comments. A plain cloud session started on its own was not tested and may not list the tool, so the skill doesn't count on it. The Project's own chat, where the coordinator runs and now publishes the page once a round (D-42), wasn't tested on its own either, so a coordinator whose session doesn't list the tool starts a short thread to publish.
- **Tested Nov 18, 2026 (P3.B5):** the kit's page for the sample app was published from a file, came back private (read "owner") at a claude.ai/artifact link, and was republished after a status change at the same link, with the new version live. Opening the link in a browser without a signed-in Claude account stops at a sign-in check, so a person opens it on their phone to confirm it.
