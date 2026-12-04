# What the platforms' docs say about keys

Each fact the keys skill relies on, with its source and the date it was read. Read a page again before relying on it if the date here is more than a month old, and update this file with what changed. These facts were first read for Launchwright's own build; they're kept here so a project has them too.

## Masked plugin settings reach hooks only

- A plugin setting marked `sensitive: true` is masked and kept in the machine's secure credential store. Its value reaches the plugin as `${user_config.KEY}` in MCP and LSP server config, in hook arguments, and in skill and agent text (where a sensitive value becomes a placeholder), and as `CLAUDE_PLUGIN_OPTION_<KEY>` in hook processes only. A script Claude runs itself doesn't get it. Source: [Claude Code: Plugins reference](https://code.claude.com/docs/en/plugins-reference#user-configuration), "User configuration", read Nov 18, 2026.
- **So:** masked settings are one set for the whole plugin, kept on one machine, and never reach a cloud build's scripts. No project key goes there (the skill, rule 6).

## Network secrets

- A cloud environment can hold network secrets: a key stored on the environment that Claude's agent proxy adds to requests for the hosts the user lists, after each request leaves the session, so the key never enters the session's environment variables or files. Source: [Claude Code: Cloud environments](https://code.claude.com/docs/en/cloud-environments), "Add network secrets", read Nov 18, 2026.
- They're added one at a time at claude.ai/code: the environment's settings icon, **Network secrets**, **Add secret**; type **Bearer**, with **Allowed websites** and a header row. On a Team or Enterprise plan without the organization's admin role, the form is shorter: one **Host**, a **Secret type** of **Token**, and the key in **Token**, with the header. Same source and date.
- The value can't be viewed again. To change one, delete it and add it again. A secret applies to every session in that environment. It's never sent to GitHub, the Anthropic API, public package registries (npm, PyPI and others) or the setup script. A list entry marked **Not sent** says why. Available on Pro, Max, Ultra, Team and Enterprise plans, in Anthropic-hosted environments. Same source and date.
- By contrast, an environment's variables can be read by anyone who uses the environment, and the dialog warns against putting secrets there. Source: Cloud environments, "Set environment variables", read Nov 18, 2026.

## Key pages in the user's Chrome (D-44)

- Where Claude in Chrome is connected, Claude opens the service's key page in the user's own Chrome and stops before a key is made or shown; the user makes, copies and pastes it. A page that shows a key would put it in front of Claude through a screenshot or the page's text, so Claude reads nothing on a page while one shows, or once one was made or pasted there, and checks by asking the user. Source: the owner's rule for this kit, Dec 1, 2026 (`skills/setup-assistant/sources.md`, "Claude in Chrome").

## Keys on Expo

- Expo keeps environment variables per project (or per account), in the development, preview and production environments. Each is **Plain text** (shown everywhere), **Sensitive** (hidden in build and workflow logs, but readable on the website and in Expo's command-line tool) or **Secret** (never readable outside Expo's servers). Source: [Expo: Environment variables](https://docs.expo.dev/eas/environment-variables/), read Nov 18, 2026.
- They're added on expo.dev under the project's **Project settings** > **Environment variables** > **Add Variables**, or with `eas env:set`. Source: [Expo: Create and manage environment variables](https://docs.expo.dev/eas/environment-variables/manage/), read Nov 18, 2026.
- Variables whose names start with `EXPO_PUBLIC_` are put into the app's code. Anything in the app is readable by whoever has it, and Secret gives no protection to a value built into the app. Expo's hosting can deploy only Plain text and Sensitive variables to server code (API routes); Secret ones serve build and workflow jobs. Source: [Expo: Environment variables usage](https://docs.expo.dev/eas/environment-variables/usage/), read Nov 18, 2026.
- **So:** a key the app's server code uses goes to Expo as Sensitive (Secret when only build jobs use it), in development and preview for test keys; production only at launch, by the user. A public key goes as Plain text with the `EXPO_PUBLIC_` name. The guard refuses `eas env`, so the user adds them on the website.

## Where a repo's own hooks run

- A cloud session with one repository runs the hooks in that repository's `.claude/settings.json`. A session with several repositories doesn't, and neither does a thread of a Project, which runs only plugins added in the Project's settings. Sources: [Claude Code: Cloud environments](https://code.claude.com/docs/en/cloud-environments), "What carries over from your setup"; [Claude Code: Projects](https://code.claude.com/docs/en/claude-projects), "What threads pick up from your repositories"; read Nov 18, 2026.
- **So:** a piece that needs a key runs as a plain cloud session on the app's repo, where the kit's guard runs, never in a Project thread, whose environment every thread shares (the skill, rule 5 and section 6).

## The guard in Project threads

- A plugin added on claude.ai (Customize > Plugins > Add > Add marketplace) is saved to the account and is also available in Claude Code; its hooks run in Cowork and Claude Code, not in chat. Sources: [Claude Help Center: plugins](https://support.claude.com/en/articles/13837440) and [Claude: Plugins overview](https://claude.com/docs/plugins/overview), read Nov 24, 2026.
- Tried during Launchwright's build, on the owner's phone (try 2b, Nov 19, 2026): with Launchwright added on claude.ai for the whole account, it loaded in a Claude Code Project thread, and its guard ran there: it answered the guard's check word. That thread was on Launchwright's own source, where the guard shouldn't have answered; that misfire was fixed on Nov 24, 2026. Projects showed no Plugins section of their own (try 3, same day).
- **So:** with the plugin on for the whole account, the guard runs in Project threads too. App keys still stay out of the Project's environment (the skill, rule 5): every thread shares it, and the guard can't see what code run from a file reads.

