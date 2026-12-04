---
name: status-page
description: Keeps a Launchwright project's status page up to date. Use, as the coordinator and never in a piece, once a build round's reports are in or a report brings something that waits on the user, when the build starts, when the user asks how their build is going, when a task for the user is added mid-build, and when the user can't find the page or it won't open or looks old. Rebuilds the page from the status files, publishes it as a private page the user opens from their phone, and shows what waits on the user at the right one of three levels.
---

# The status page

This skill keeps the user's status page current. The page is a project dashboard they can open any time from a phone; at the top it shows anything that needs them.

It covers brief item F14 and spec section 9, using the kit's status and page scripts. Everything the user sees follows the front door's phone and voice rules (`skills/launchwright/SKILL.md`, section 4): one question at a time, tap-to-answer options with the recommended one first, and **Where / Do / You'll see** for anything done outside the chat.

In a project, this skill lives in the kit: read this file at launchwright/skills/status-page/SKILL.md, and run the scripts from the repo's top folder, as the kit's AGENTS.md shows. The facts this skill rests on, with sources and dates, are in `skills/status-page/sources.md`. Publishing the page on Claude is in `skills/status-page/publish-claude.md`, the only part of this skill that's Claude-only (spec section 12). A dry run on the sample app is in `skills/status-page/examples/usewell.md`.

## 1. When it opens

- **Once a round's reports are in.** Threads only record: the status script's commands that write (start, finish, fail, block, ask, answered, phase, mode, task-done, rebaseline, page-link, later, v1-passed, builds), and the piece script's start and finish, which record through it. They never rebuild or publish the page, so threads that finish together never publish it twice or over each other. The coordinator rebuilds and publishes it (section 2) once each round's reports are in, and at once when a report brings anything that waits on the user: a stop, a question for the user, a task the user must do, or a checkpoint ready to try. It publishes at once, too, when a records-only thread reports the records it owes, such as a mode, an ask or an answer (`skills/build-relay/SKILL.md`, sections 3 and 6). With no working branch, see the last point below.
- **The build starts** (the build relay's screen 13, `skills/build-relay/SKILL.md`, section 2): before any piece starts, one short thread records the start (the first phase and the mode), publishes the page for the first time, records its link with page-link, and reports the link, which the "Building" message gives. So the link is recorded and pushed before any piece syncs, and every alert has it.
- **With no working branch, the old way holds in full.** This is the build where the user kept no separate copy (`skills/build-relay/SKILL.md`, section 2, step 1): nothing a thread records reaches the coordinator's copy until the user takes it in, and one thread runs at a time. So the one thread running owns the page, and this point wins over every line, here or anywhere in the kit, that says the coordinator rebuilds or publishes the page, or that a piece never does. That thread is a piece, or, when the coordinator owes records and no piece is about to start (such as the mode done after the last piece, a waiting mode, or an ask for a planned task now due), a short records-only thread that only runs them (`skills/build-relay/SKILL.md`, section 6). Right after its start line (a records-only thread's is `node launchwright/scripts/piece.mjs sync`), that thread:
  1. if no link is recorded yet, publishes the page for the first time and records its link with page-link (section 2), before it runs any record it was given, so no ask among them alerts the phone without the link;
  2. runs the records it was given (a piece's "Before your piece, record" lines, or a records-only thread's list), then publishes again;
  3. publishes again before its turn ends, whatever the outcome (done, a fail or block, or a question), and gives the link in its report. A session with no tool that publishes pages says so in its report, and the next thread publishes.
  The coordinator never rebuilds or publishes the page in this mode. Everything it owes goes in the next piece's brief, or, if no piece is about to start, to a records-only thread at once, so the final page shows Done and a waiting build shows what it waits for. For "How's my build?" or a page that looks old, it answers from the last report and gives the link that report gave.
- **"How's my build?"**, or anything like it (section 5).
- **A task for the user turns up mid-build** that the plan didn't have (section 4).
- **The user can't find the page,** or it won't open or looks old (sections 6 and 7).

Never on a timer. The page works out its own age each time it's opened, so a page nobody has rebuilt still says how long the build has been quiet (spec open point O3).

## 2. Rebuild and publish the page

1. **Build it from the status files,** never by hand:
   ```
   node launchwright/scripts/render-status.mjs --out <file>
   ```
   The page follows the front door's checklist for pages (`skills/launchwright/SKILL.md`, section 4, "Pages", D-83): one screen that shows everything with no script (its small script only works out how long ago each thing was), and under its heading "Updated <time> · version <code>", which changes with every rebuild. **When the user says the page hasn't changed,** ask them to look at that line: an older time is an older copy, so ask them to reload it, or close it and open the link again.
   The file goes in the session's own scratch folder, outside the repo. The page is never committed: parallel threads would clash over it, and the status files already hold everything (spec section 9). The script prints where it wrote the page and which state it shows.
2. **Publish it** with this platform's tool for private pages. On Claude that's a Claude artifact page: follow `skills/status-page/publish-claude.md`. The page starts private to the user; this skill never shares it or changes who can see it.
3. **The first time only,** record where it opens, right after that first publish and before any piece starts: the start thread does it itself (`skills/build-relay/SKILL.md`, section 2, step 3). With no working branch, the first piece does it, before anything it owes (section 1, "With no working branch"):
   ```
   node launchwright/scripts/status.mjs page-link <the page's https link>
   ```
   From then on every message that gives the page uses this link. Republishing keeps the same link, so this is recorded once per project.
4. **Only the coordinator publishes,** apart from the start thread's first publish and a short thread it starts in its place. A piece never does, except with no working branch, where the one piece running owns the page and the coordinator never publishes (section 1, "With no working branch"); the piece script and the status script remind it. Otherwise a session with no tool that publishes pages (such as a plain cloud session started for a step that needs a key, `skills/keys/SKILL.md`) needs nothing. If the coordinator's own session lists no such tool, it starts a short thread on the light model that only does this section's steps (`skills/build-relay/SKILL.md`, section 3, step 7).
5. **If publishing fails,** try once more. If it fails again, leave it for the next round, unless it was the first publish: then report that there's no link, so the coordinator tries it itself and tells the user if that fails too (`skills/build-relay/SKILL.md`, section 2, step 3); with no working branch, the next thread tries (section 1, "With no working branch"). The page that's already published shows its own age, so it never claims to be newer than it is. Never put the page in the repo instead.

The page shows only what the status files hold: piece titles, questions, tasks and notes. So status text follows one rule: no keys, code, links, email addresses or the app's data, ever.

**Store rules still open on the page.** Once a store audit or a checkpoint has written findings (`project/findings.md`), the page has a "Store rules still open" part, after the phases: each open finding that's "not met" or "not yet testable", in its one line, with "Not met yet" or "Can't be tested yet", and its place in the plan (the piece, checkpoint or task that carries it, with its phase), so the user sees nothing was dropped (`skills/build-plan/SKILL.md`, section 10a). When none is open, it says so. The page reads them from the findings file and the current plan, not the baseline, since fix pieces are added mid-build. A finding's one line follows the rule for status text above.

**The Later list on the page.** Version 1 comes first (`skills/build-plan/SKILL.md`, section 3), so the page has a "Later" part, after the phases. Its first line always says so: before version 1 is out, that its ideas wait until the App Store has approved version 1, or, for an app only on the web, until the site is live; once it's sent, that they start once the App Store has approved it; after, "Version 1 is out since" the day it was sent ("Version 1 was out before this rule" for an app recorded with `--already-live`), and that the user picks the next idea, one at a time. Under it, each idea in the words of whoever suggested it, with "Suggested by" you, a reviewer, the design review, the rules check, the plan or the market deep dive, and "Being built now" or "Built" where that's true; an idea the user dropped isn't shown. The ideas come from the plan's Later list (version1.later) and from the status script's records:
```
node launchwright/scripts/status.mjs later "<the idea, in their words>" --from <you | reviewer | design-review | rules-check | plan | market-check>
node launchwright/scripts/status.mjs later "<the idea>" --state <waiting | building | built | dropped>
node launchwright/scripts/status.mjs v1-passed <last checkpoint id> --note "<what was sent>"
node launchwright/scripts/status.mjs send-check
```
The second refuses building before version 1 is out, or while another idea is being built. The third, run when version 1 is sent (`skills/launch-prep/SKILL.md`, section 6), refuses until that checkpoint's answer is recorded, and keeps the first send's record; an app live before this rule takes `--already-live` instead of the checkpoint (`skills/build-plan/SKILL.md`, section 3). The fourth writes nothing: it refuses a store or release commit while an idea is recorded as building (`skills/build-relay/SKILL.md`, section 6, "Setting an idea aside"). The show command says whether version 1 is out, and what's on the list. A project from before this rule, or an existing app before its --already-live record (no core job in its plan's version1, no v1 record, no Later record), gets no Later part on the page and no version 1 line in show, so a live app is never told it isn't out.

**Expo's builds this month on the page.** For an app that builds on Expo, the page has an "Expo builds this month" part after "Coming up for you": for iPhone and Android, the builds used this month and the free ones left, for the whole Expo account, since every app on it shares them and failed builds count too (`skills/build-relay/SKILL.md`, section 5, "Expo's builds"). At 3 or fewer left on either, it warns in red that they're kept for what matters and that after them new builds wait until the 1st. Under them it says where the count came from (read from Expo, or the user's usage screenshot, with the day) and how many this app started since; a count from last month shows as not read yet this month. On a paid Expo plan it shows only what's used. The part shows once a count is recorded, or once the plan counts Expo builds. The piece that pushes a build records it:
```
node launchwright/scripts/status.mjs builds --ios <n> --android <n> --from <expo | usage-page> [--plan <free | paid>]
node launchwright/scripts/status.mjs build-check --ios 1 --android 1
node launchwright/scripts/status.mjs builds --add <ios | android | both>
```
The first records the whole account's count as read; the second writes nothing and refuses a push when the month isn't counted yet or the free builds left are too few; the third adds a build the push started. The show command prints the same count.

## 3. The three levels

Everything that waits on the user is recorded with the status script's ask command, at one of three levels, and shows on the page under "Waiting on you now", the most urgent first (spec section 9). The user sees it there, and in the Project's chat when the coordinator says it. The Claude app doesn't notify the phone for a Project build (`skills/setup-assistant/sources.md`, "Following your build"), so never promise the user a notification: say the status page and the chat show it.

| Level | When | How it's recorded | Example |
| --- | --- | --- | --- |
| blocking | The build waits on the user | By the status script's ask command, at the blocking level, with what it holds up. The page shows it first, as "The build waits for this", and the coordinator asks it in the chat | "Your app needs one answer: keep receipt photos?" |
| do-by | A task with a date | By the ask command, at the do-by level, with its date. Planned tasks also show under "Coming up for you" from the start, and get one heads-up when their phase starts (section 4) | "Take three photos of your fridge for the store pictures." |
| fyi | Good news, nothing to do | Only for: a phase finished, the whole build done, or a result the user is waiting to read, such as the market deep dive. The page shows the first two by itself (the phases, and "Done" at the top); the coordinator says each in one line in the chat. A result to read can also be recorded with the ask command at the fyi level, so it shows as "Good to know" until the user has read it; then record the answered command. A checkpoint's test version is a blocking ask, recorded by the checkpoint skill | "The shopping list works. Next: the meal plans." |

Who reports each fyi: the thread that records the next phase reports "phase finished" (with that phase's heads-up, section 4); the thread that records the mode as done reports "build done"; the piece that produced the result reports the third kind. The coordinator passes each on in the chat.

**Writing status text.** One plain sentence, under about 160 characters, in the user's words, never a piece id. No keys, code, links or email addresses: say it in plain words without the detail. The page already has its own link.

## 4. The user's tasks on the page

**Tasks in the plan** (the plan's user tasks, written by `skills/build-plan/SKILL.md`) show under "Coming up for you", with their do-by days, read from the baseline. A task with a `needed` phase also shows "Needed at the start (or end) of <phase>", and its day moves with that phase: the build is often ahead of plan, so the updated day is the one to go by, with the planned day beside it. Keeping the user aware of them is this skill's job:

1. **A heads-up when their phase starts.** The thread that records a phase with the status script's phase command also lists, in its report, every planned task that isn't done and is due on or before that phase's last day, and the coordinator says them in one line in the Project's chat, dated by the earliest:
   > Two things to do by Nov 19: add the recipe key, and run the first test builds.
   If nothing is due in that phase, say nothing. The first phase's heads-up goes out when the build starts.
2. **On the day it's needed,** the relay asks for it if it still isn't done (`skills/build-relay/SKILL.md`, section 3): with the ask command at the do-by level, under the task's own id (U- and a word). That puts it under "Waiting on you now".
3. **When it's done,** record both: the task-done command for the task, and the answered command for the ask, if one was made. Each list on the page reads its own record.

**A task that turns up mid-build.** The page reads planned tasks from the baseline, and the baseline changes only at a stop, with the user's OK. So a new task would never show under "Coming up for you". Record it at once instead:
```
node launchwright/scripts/status.mjs ask <U-word> --level do-by --do-by <date> --needed <start|end>:<phase id> --text "<the task, plain words>" --holding "<what waits for it>"
```
It shows straight away under "Waiting on you now" with its date. When it's done, record the answered command for it. At the next stop's rebaseline, leave it out of the plan's tasks while it's still open, so the page doesn't list it twice.

**A watch after launch** (`skills/after-launch/SKILL.md`, section 5) keeps one line on the page saying how often it looks, so the user always sees it: the ask command at the fyi level, id W-store or W-live, such as "Store review watch: every 4 hours, last looked Dec 3, 2 pm. Tell me in the chat to change it." Recording it again under the same id replaces it, when the pace changes or after each look; the answered command takes it off when the watch stops. A watch's run publishes the page itself after it records an ask, since no coordinator round follows it.

The do-by date is worked back from when the build needs it and how long it takes, never just "as soon as possible" (`skills/build-plan/SKILL.md`).

## 5. "How's my build?"

1. Read where things stand with the status script's show command, and rebuild and publish the page (section 2), so the link shows what you're about to say. With no working branch, don't: answer from the last report, with the link it gave (section 1, "With no working branch").
2. Answer in one phone screen: the state first, what's being built, the expected finish against the plan, then whatever waits on the user, oldest first. Times in the user's time zone.
   > Building. Now: adding food by typing. Expected Tue Nov 24, on plan.
   > One thing waits on you: whether to keep receipt photos. It holds up adding food by receipt.
   > Status page: [link]
   > • Answer it now *(recommended: the receipt part is waiting)*
   > • Later
3. If nothing waits on the user, leave out the options:
   > Building. Now: the recipe screens. Expected Tue Nov 24, a day early. Nothing needs you.
   > Status page: [link]
4. If the page says "Quiet, maybe stuck", say so plainly and say what happens next (the relay checks the silent piece and starts it again, `skills/build-relay/SKILL.md`):
   > Nothing has reported in for 4 hours, so I'm checking the piece that went quiet. If it needs you, it'll show on the status page, and I'll say so here.

## 6. Keeping the page at hand

The page is the one place that always shows what needs the user. The Claude app doesn't notify the phone when a Project build needs them (`skills/setup-assistant/sources.md`, "Following your build"), so the user checks in on the page, or in the Project's chat, when it suits them. Setup step 6 tells them this once (`skills/setup-assistant/SKILL.md`). When the user asks where the page is, or how to keep it handy:

1. **Rebuild and publish the page** (section 2), then give its link: the one recorded with page-link, which the "Building" message also gave. With no working branch, give the link from the last report and don't publish (section 1, "With no working branch").
2. **Say how to keep it:**
   > **Where:** the status page's link, on your phone.
   > **Do:** open it in the Claude app, or in your phone's browser signed in to Claude, and save it as a bookmark.
   > **You'll see:** the status page, with anything that needs you under "Waiting on you now".
3. **Say once how to read it:**
   > "Waiting on you now", near the top, lists what needs you. Questions that hold up your build come first, then tasks with their dates. Anything marked "Good to know" is just news.

## 7. When the page doesn't open or looks old

Check in this order, one step at a time with the user, and stop at the first that fixes it. With no working branch, you publish nothing in these steps: say the next piece brings the page up to date, and answer from the last report (section 1, "With no working branch").

1. **A sign-in check:** a claude.ai page opened in a browser that isn't signed in to Claude stops at a sign-in (sources.md, "Claude artifact pages"). Open it in the Claude app, or sign in to Claude in that browser.
2. **It looks old:** the page works out its own age each time it's opened, so "Last reported in" says how long the build has been quiet. Rebuild and republish it (section 2). If it then says "Quiet, maybe stuck", answer as section 5, step 4 does.
3. **Publishing failed** at the last round: publish again now (section 2). If it fails twice, say so plainly: the next round republishes it, and "How's my build?" in the chat always gives the full picture.
4. **The link is lost, or the page is gone:** publish a new one and have its link recorded with page-link at once, by a records-only thread (`skills/status-page/publish-claude.md`, "Never"), then give the new link.

## 8. What this skill never does

- Rebuild or publish the page on a timer: the page works out its own age each time it's opened (open point O3).
- Put keys, code, links, email addresses or the app's data in the page, or any status text.
- Commit the page, or edit the status files by hand: the status script is the only way state changes.
- Share the page, make it public, or change who can see it. The user can share it themselves.
- Read, print or ask for any environment value.
- Promise the user a phone notification: the page and the Project's chat are where they see what needs them.
