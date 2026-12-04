# Publishing the status page on Claude

The Claude-only part of the status-page skill (`skills/status-page/SKILL.md`, section 2, step 2). A port to another platform replaces this file and nothing else (spec section 12). It publishes the page as a Claude artifact page: private to the user, at a claude.ai link that opens on the phone. Only the coordinator publishes it, once a round, after the start thread's first publish (`skills/status-page/SKILL.md`, section 1); with no working branch, only the one piece running does (the same section, "With no working branch"). Claude Project threads have the tool for it (`skills/status-page/sources.md`, "Claude artifact pages"); if the coordinator's own session doesn't list it, a short thread it starts publishes instead.

The tools below are named as Claude's artifact tools name them (read Nov 18, 2026, `skills/status-page/sources.md`, "Claude artifact pages"). If a session lists them under other names, use the ones that do the same job.

## Before the first publish in a session

Read the artifact tools' own guide, its "pages" topic, once per session: it holds the rules a published page must meet, and they can change.

## The first time

1. Build the page with the page script, into the session's scratch folder (the skill, section 2, step 1).
2. **Publish it from the file:** the tool that publishes an artifact from files on disk, with the file served as index.html, the title "<the app's name>: status", and the icon "chart". No slug: this makes a new artifact, private to the user.
3. The result carries the page's **url** (a claude.ai/artifact link) and its **version**. Have the url recorded with the status script's page-link command (the skill, section 2, step 3). That link never changes again.
4. If publishing from a file is refused (the client won't send a file from that folder), publish the same page's text with the tool that publishes a whole page as content, with the same title and icon.

## Every time after

1. **Bring this copy up to date** with `node launchwright/scripts/piece.mjs sync`, so the page holds every thread's latest record and the link recorded with page-link.
2. **Read the live version** with the tool that reads an artifact's state without its content (get_artifact), given that link. It returns the slug, the live **version**, and **read**: who it's shared with. If no link was ever recorded, this is the first publish: follow "The first time" above instead. Otherwise publish over the recorded link only, never a new page in its place, which would leave alerts and the "Building" message at the old one; a new page is only for a page that's lost ("Never", below).
3. **Rebuild the page** with the page script.
4. **Republish** with the file tool. That tool asks for the artifact's file list first, unless this session made the artifact or already listed it, so call the tool that lists an artifact's files (list_files) with the slug; if it refuses, carry on with index.html. Then republish: the slug, base_version set to the live version, and the file as index.html. Leave out title and icon to keep them. If read was users, org or public (the user shared it), also pass shared_live with that same word: it only states the current sharing and changes nothing.
5. **A conflict** means another session published in between. Read the live version again, rebuild the page from the latest status files, and republish once. The newest status files always win, so nothing is lost by rebuilding.

Every page published this way, the status page and the others that point here, follows the front door's checklist for pages (`skills/launchwright/SKILL.md`, section 4, "Pages", D-83), and shows when it was updated. When the user says nothing changed, ask them to look at that time before anything else: an older time is an older copy.

## Never

- Change who can see the page, or publish it anywhere else. Sharing is the user's, from the page's own menu on claude.ai.
- Publish anything but the page script's output: no hand edits to the page.
- Delete the page. If it's ever lost, publish a new one and have its link recorded with page-link at once.
