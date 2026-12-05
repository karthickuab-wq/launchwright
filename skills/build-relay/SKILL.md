---
name: build-relay
description: The coordinator's rules for running a Launchwright build once the user has approved its plan. Use when the plan is approved, whenever a piece reports, a question is answered or the build needs checking, and to pick the model and effort for each piece. Covers the relay with no dead time, the handoff check every piece makes, version 1 first (no new feature until it's out; new ideas to the Later list), stops, step-ups after failed tries, the model presets by role, and what usage a build can measure.
---

# The build relay

This skill runs the build itself, from the approved plan to the last checkpoint. It's for **the coordinator**: in a Claude Code Project, the Project's own chat. Each piece of the plan runs in its own thread, and this skill says how pieces start, how their reports are checked, when the build stops for the user, and which model and effort each piece gets.

It covers spec screens 13 (Building) and 14 (Waiting on you), the agent roles in spec section 2.2, and brief items F10 and F18. Everything the user sees follows the front door's phone and voice rules (`skills/launchwright/SKILL.md`, section 4). The brief each piece gets, and the fields the relay reads from the plan, are in `skills/build-relay/brief.md`.

In a project, this skill and the scripts it names live in the kit: read this file at launchwright/skills/build-relay/SKILL.md, and run the status script from the repo's top folder, as the kit's AGENTS.md shows. What the platforms' docs say about models, effort and usage, with sources and dates, is in `skills/build-relay/sources.md`.

## 1. When it opens

- **The plan is approved:** project/plan.json has its approved date and its pieces. Start the build (section 2).
- **While the build runs,** on every one of these: a piece reports, the user answers a question or a stop, the user asks how the build is going, or a thread has been quiet for an hour. Run the relay (section 3).
- **Not while the user has paused Launchwright:** the status script's show command reports the mode paused with the note "Paused by you". Start nothing and ask nothing. A piece already running finishes and its report is checked and recorded, but nothing after it starts. When the user resumes, run the relay (`skills/launchwright/SKILL.md`, section 6).
- **Not before the plan is approved.** If the plan isn't approved yet, go back to the build-plan skill (`skills/build-plan/SKILL.md`).

## 2. Starting the build (screen 13)

Before the first piece:

1. **Check the working branch.** Read workingBranch in launchwright/guard/guard.json. Every piece pushes there, and the next piece picks up from there, so the relay needs it. If it's null, only the user pushes, and pieces can't hand work to each other. Don't start; ask (one question, it holds up the whole build):
   > Your app goes live when anything lands on its main version, so I build on a separate copy you look over. May I set one up?
   > • Yes, set it up *(recommended: the build can run overnight)*
   > • No, I'll keep it as it is
   If they say no, the build can't run by itself: say so plainly, and offer one piece at a time with their look at each. Those pieces start and finish with the piece script as every piece does: with no working branch its start skips the sync and works on the thread's copy as it is, and the status script commits each record without pushing. Each piece's report says nothing was pushed, and the next piece starts only once the user has looked at it and taken it in.
   With no working branch, the old way holds in full (`skills/status-page/SKILL.md`, section 1, "With no working branch"): everything you owe goes in the next piece's brief, under "Before your piece, record" (step 3's start records in the first piece's), or, if no piece is about to start (the mode done after the last piece, a waiting mode, an ask for a planned task now due), to a short records-only thread on the light model that only runs them (section 6), started like a piece once the user has taken in the last one's work. The one thread running, piece or records-only, owns the status page, and you never rebuild or publish it, not even for "How's my build?".
2. **Check the Project's model settings, once.** A new Project runs every thread on its top model at high effort, which uses the user's plan fastest, and the coordinator (the Project's own chat) at low effort (`skills/build-relay/sources.md`, "Models and effort in a Project"). The balanced preset (section 7) wants medium for both. The relay names a model and effort for each piece when it starts it, but it can't change the coordinator's own setting or the threads' default. Offer the change once, never again:
   > One change makes your plan last longer and keeps my checks careful: medium effort for building (now high) and for me (now low). I check the hard parts at high effort anyway.
   > • Show me how *(recommended)*
   > • Leave it as it is
   If they want it:
   > **Where:** Claude, this project's settings, General.
   > **Do:** set "Thread effort" to Medium, and "Coordinator effort" to Medium.
   > **You'll see:** Medium next to both.
   These are the user's own settings, so they're never changed for them.
3. **Record the start and publish the page, before any piece starts** (with no working branch, step 1 says how instead). Start one short thread on the light model, with no piece of its own, that: runs `node launchwright/scripts/piece.mjs sync`; records the first phase with the status script's phase command, and the mode with its mode command, `running`, with a note such as "Plan approved; build started"; publishes the status page for the first time; records its link with the status script's page-link command (`skills/status-page/SKILL.md`, section 2); and reports the link. That thread, not you, does this first publish, so the link is recorded and pushed before any piece syncs: every piece's questions then alert the phone with the link, and no later publish makes a page at a new link. If the thread reports no link (the publish failed, or it had no tool for it), start no piece: have a records-only thread (section 6) record the first phase and the mode, as above, if the start thread's report doesn't show both recorded and pushed; publish the first page yourself (`skills/status-page/publish-claude.md`, "The first time"); then have the link recorded with page-link by a records-only thread, and start pieces once it reports. If that fails too, tell the user at once, and start pieces only on their answer:
   > Your build is ready to start, but I couldn't put up your status page.
   > • Start without it *(recommended: I'll ask you everything here)*
   > • Wait, and try again when I next write
4. **Tell the user,** once that report is in, and then leave them alone:
   > Building. You can close everything. Check in when it suits you: anything that needs you shows on the status page, and here in this chat.
   > Status page: [link]
   The link is the one that thread reported (with no working branch, the first piece's report gives it). Never send this message before the page is published: a "Building" message without a working link sends the user nowhere. From then on, you republish the page as section 3, step 7 says; threads never do (`skills/status-page/SKILL.md`, section 1).
5. **Start the first pieces** at once (section 3), and never before step 3's records are in.
   The page's link must be among them, unless the user chose to start without it. With no working branch, the first piece records them itself, the link first (step 1), so start it at once.

## 3. The relay

Run this every time something happens (section 1). It takes a minute; there's never a wait between a piece's inputs finishing and the piece starting.

1. **Read where things stand:** the status script's show command, the files under status/, and the plan's pieces in project/plan.json. If the user has paused Launchwright (section 1), stop here.
2. **Check each new report** (section 4) before anything that depends on it starts.
3. **Find the pieces that can start:** every input is done (shown as done by the status script, with its report checked), it isn't running or done already, and everything in its needsUser is done:
   - **a question from the sweep** (Q-, A-, K-): it has an answer in project/questions.md, not "skipped" or "waiting", or the status script shows it answered;
   - **a user task** (U-): the status script shows it done (task-done), or the question named in its closedBy answered;
   - **a checkpoint** (C1, C2, …): the status script shows it answered. A checkpoint is recorded under its own id with the ask command when its test version is ready, and answered when the user has tried it (the checkpoint skill does both).
   - **version 1 first:** a piece that builds an idea from the Later list (`later` in its plan entry) can't start until version 1 is out, sent to the stores or live on the web: the status script's show command says "Version 1: out". The piece script refuses it before then, but don't start it either. Nothing else that adds a feature starts before then: not in a fix piece, a review or any other piece (`skills/build-plan/SKILL.md`, section 3, "When version 1 passes").
   - **the rules gates, before a piece that builds:** the first test builds (P1.B), a checkpoint run (C1.run), the store-ready piece, or any piece whose brief makes a build or send commit. Run the plan's rules check first, `node launchwright/scripts/check-plan-rules.mjs`, with `--gate first-build` for the first test builds and `--gate store-send` for the store-ready piece (`skills/build-plan/SKILL.md`, section 10a); it only reads. If it refuses, don't start that piece. A rule or finding without its place, or a place that doesn't match the lists, is the plan's mistake: start a short `rules.places.<n>` piece that fixes the plan (section 10a there), then run this again. A finding still open at a gate waits for its fix piece, or for the user's decision (section 6); only what it holds waits, and every other piece keeps going. A plan made before this rule gets its places the same way, before its next build.
   If something in needsUser isn't done, ask the user for it (section 6), but not before it's due: a planned user task, or a question a task is closed by, waits for the start of the review window on that task's do-by day. Until then the status page shows it under "Coming up for you", and the piece waits quietly.
4. **Start them, up to the plan's worker count** (workers in project/plan.json; three if it says nothing). Shared foundations first, then the rest in plan order. Each gets the brief in `skills/build-relay/brief.md`, on the model and effort from section 7. A piece with needsKey true doesn't start as a thread: it runs in its own session, as the keys skill says (`skills/keys/SKILL.md`, section 6). A checkpoint whose after pieces are all done and checked starts too, as its own thread, the piece `<id>.run` (C1.run), as the checkpoint skill says (`skills/checkpoint/SKILL.md`, at the top). A piece or run whose push can start an Expo build gets this month's count in its brief, read first (section 5, "Expo's builds").
5. **Never wait for the user** unless the plan marks a stop here, or every piece that's left needs an answer from them. When a question holds one piece, the others keep going.
6. **When nothing can start and nothing is running,** the build is either done, at a stop, or waiting on the user. Record the mode that's true (section 6): done, or waiting with a note on what it waits for.
7. **Publish the status page once a round** (with no working branch, section 2, step 1 says how instead). A round is the pieces one relay run started. Pieces only record; they never rebuild or publish the page, so threads that finish together never publish it twice or over each other. When a round's last report is checked, bring this copy up to date with `node launchwright/scripts/piece.mjs sync`, then rebuild and publish the page once (`skills/status-page/SKILL.md`, section 2). Don't wait for the round when a report brings anything that waits on the user: a stop, a question for the user, a task the user must do, or a checkpoint ready to try. Publish at once, before you ask it in the chat. Publish at once, too, when a records-only thread reports (section 6): its records (a mode, an ask, an answer) change what the page shows, and nothing else publishes them. A relay run for a thread that's been quiet for an hour also publishes, if a report is in that the page doesn't show yet. If this session lists no tool that publishes pages, start a short thread on the light model that only syncs, rebuilds and publishes it.

**Handoffs are clean.** Every piece syncs first, then checks that its inputs are really there before it starts, and reports what's missing instead of asking the user a confusing question (lesson 15). The piece script's start does all three in that order, and the brief's start line runs it. If a piece reports something missing, it's the relay's mistake or an unfinished input: fix the input, never pass the question to the user.

**A quiet thread.** A thread that has said nothing for an hour may still be working; read its transcript first.
- **Waiting out a usage limit** isn't stuck. Threads wait at the user's plan limit and carry on by themselves when it resets, unless the user has turned that off in the Project's settings (`skills/build-relay/sources.md`, "Threads and usage limits"). Don't start extra threads to make up time; they draw on the same limit. While it waits, record `mode paused --note "usage limit, carries on about <time>"` (a records-only thread, section 6), so the page says why nothing moves, and `mode running` once it does.
- **The limit has reset and the thread hasn't carried on** (auto-continue is off, or a scheduled task started the thread, and such a thread doesn't wait): start the same piece again in a new thread. Its handoff check finds anything half-pushed. It isn't a failed try, because nothing in the piece went wrong.
- **Stuck** (an error, a loop, or no progress for an hour with no limit in sight): start the same piece again in a new thread. Its handoff check finds anything half-pushed. This counts as a failed try (section 5).
- **If limits keep holding the build for hours,** tell the user once, at the fyi level, with a choice (it's theirs, because it moves dates):
  > Your Claude plan's limit is slowing the build: it waited 6 hours today. The expected finish is now Dec 6.
  > • Fewer pieces at once *(recommended: steadier, same finish date or a little later)*
  > • Keep going as it is

**GitHub turned the build away.** When a piece or a records-only thread reports "GitHub turned this copy away" (the status and piece scripts stop with exit code 4), Claude's access to the app's place on GitHub has ended or changed. Trying again or bringing in newer commits can't fix it, and it isn't a failed try. Nothing is lost: the work is committed in that copy. Start no piece that pushes, record `mode waiting --note "GitHub access"`, and ask the user at the blocking level:
> I can't reach <app>'s place on GitHub any more, so the build has stopped. Nothing is lost. Let's let Claude back in.
> **Where:** github.com in Safari or Chrome, with the desktop site on (Safari: "aA", then "Request Desktop Website"; Chrome: the menu, then "Desktop site"). Then your picture, Settings, Integrations, Applications, and the "Installed GitHub Apps" tab.
> **Do:** tap "Configure" next to Claude. Under "Repository access", make sure <home name> is in the list (add it if it isn't), and tap Save.
> **You'll see:** <home name> in the list.
>
> • Done *(recommended)*
> • I can't find it

The path is the one setup and the app's home use (`skills/name-and-home/SKILL.md`, "GitHub access"). When they say Done, ask the thread that stopped to run its last command again, which sends what it recorded; if that thread is gone, start the piece again. Then record `mode running`.

## 4. Checking a report

A piece reports what it did, its checks and their results, its last commit, anything the user needs to know, and every decision it made on its own. Before anything that depends on it starts:

- **Its done-when checks are quoted as passed,** and its last commit is shown and is on the working branch.
- **It touched only the files its brief named.** Anything else is a failed try, however good.
- **Its status is recorded** as done by the status script.
- **If the plan has a review piece for it** (reviewedBy in its plan entry), the review runs first and its findings are fixed or listed before anything that depends on it starts. The reviewer is never on a cheaper model or a lower effort than the piece it reviews (section 7).
- **Decisions it made on its own** are listed under "To review" in project/decisions.md, to go through with the user at the next stop.
- **States it made that the mockup lacked** (an empty, loading or error state, or a screen or required feature the mockup didn't have) are listed under "To review" too, for the next checkpoint's design review. A piece that redesigned an approved screen, or added a screen or feature the description, decisions or rules list don't ask for, counts as a failed try (section 5).
- **A new idea in a report** (a reviewer's or a builder's idea for a feature version 1 doesn't need) goes on the Later list at once, in a records-only thread's later command with who suggested it (`skills/build-plan/SKILL.md`, section 3, "A new idea mid-build goes to Later"). It's put to the user at the next stop. A fix that makes version 1 work, or a rule the app must meet, isn't a new feature: it's a fix piece as usual.
- **Anything the user needs to know** goes into the next message the user gets anyway (a checkpoint or a stop), not a message of its own, unless it's theirs to decide now.
- **Findings have their places.** A store audit's report names each finding's id and its place in the plan, and the plan's rules check passes on its last commit. A checkpoint's must-fix items and the feedback points that need a fix become findings, with their places (the fix pieces that carry them), through a short `rules.places.<n>` piece (`skills/checkpoint/SKILL.md`, sections 4 and 8), started as soon as the checkpoint's report or the user's answer is in, before their fix pieces start (`skills/build-plan/SKILL.md`, section 10a). A fix piece's report that a finding is fixed, with its checks passed, gets the finding closed the same way, by a `rules.places.<n>` piece, since fix pieces never touch the findings file (section 6). A store audit's report goes to the user as the rules-check skill's section 10 says: only what changes something for them, and each finding that's theirs as its own blocking question.

If a check failed, the report is unclear, or the thread failed, that's a failed try (section 5).

### Putting finished work in

This is for a project whose working branch isn't main (an app the user already had, on launchwright-work), where a change reaches the app only when it's merged into main. Read merges in launchwright/kit.json:

- **self, or empty:** nothing here. The user taps Merge on GitHub, as the plan's release tasks say (`skills/existing-app/SKILL.md`, section 9). Empty is asked the first time a release comes (`skills/existing-app/SKILL.md`, section 5, step 5).
- **automatic:** no person reads the change, so automatic checks take the place of a review by the user. The app's GitHub workflow (.github/workflows/launchwright-auto-merge.yml, placed by the kit) merges the working branch into main by itself, but only for a push whose newest commit says [reviewed], and only once its type check and tests pass. It never takes a change to what runs on GitHub or Expo, the kit, the guard, these rules, the app's Expo and store settings (eas.json, app.json, app.config), a host's deploy settings or text the user approved: those wait for the user's tap. Its merge never carries a release word, so it starts no store send and no production release; those still wait for the user's Approve tap on Expo.

**When to mark it.** The marker says that everything on the working branch up to it has passed, so add it only when that's true: no piece is part-way (every piece that pushed since the last change went in is done, its report checked as above, and its review passed), and at least one finished piece is waiting to go in. Never put [reviewed] in any other commit, and never in a commit that also carries a release word.

**The go-in review.** Then start one more piece, `in.<n>` (in.1, in.2, …), on the reviewer's model and effort (section 7). Its brief (`skills/build-relay/brief.md`) says: "Make: review everything the working branch changed since main (git diff origin/main...HEAD), with fresh eyes, against the description, the design guide, the rules list and the safety net; run the app's type check, its tests and the safety net's flows. If everything passes, run the kit's check (`node launchwright/scripts/check-refs.mjs`), since the finish runs it only after the marker is pushed; if it passes too, your last commit is an empty one, `git commit --allow-empty -m "in.<n>: reviewed, ready to go in [reviewed]"`, pushed on its own. If anything fails, or you changed anything yourself, add no marker: list it." The marker commit is pushed alone, with nothing after it in the same push, because the workflow reads only the newest commit of each push.

**After it.** At the next relay run, check whether main now holds that commit (git fetch, or GitHub's read-only tools for the workflow run's summary, which says in plain words why it stopped). Then:
- **It went in:** tell the user what went in, in a line or two, in the next message they get anyway; it isn't a message of its own.
- **A check failed, or main clashed:** a fix piece, `in.<n>.fix1`, with the run's summary in its brief, then a new go-in review. It counts as a failed try (section 5).
- **It touched a protected place:** that change waits for the user's tap. Ask for it as a user task, with the Where / Do / You'll see of `skills/existing-app/SKILL.md`, section 5, step 4, and say in one line what the change is ("It changes how Pets is put live, so it waits for your tap"). Only what depends on it waits.

## 5. Failed tries and step-ups

- **The first failed try:** start a fix piece, named after it with .fix1 (for example P2.3.fix1), on the same model and effort, with the failure in its brief.
- **The second failed try:** the piece steps up one rung on the ladder below, and the next fix piece runs there (F18). Each two more failed tries step up one more rung.
- **The ladder,** one rung at a time: light model at medium effort, light at high, top at medium, top at high, top at extra-high. A piece never steps down during the build.
- **Its reviewer** steps up with it, so it's never on a cheaper rung than the piece.
- **At the top rung, after two more failed tries,** the piece is stuck. Record it with the status script's block command, keep every other piece going, and tell the user (it's theirs, because it changes the plan):
  > One part of your app is stuck: the photo upload. I've tried it six ways, and the rest of the build carries on.
  > • Try a simpler version of it *(recommended: you'll see it at the next checkpoint)*
  > • Leave it out of version 1
- **Every failure that the plan didn't expect** gets a lesson in project/lessons.md, and the fix covers the whole kind of problem, not just the example (lesson 2).

### Expo's builds: counted for the whole account, never started again blind

The user's Expo builds are few, so the build spends them with care (D-49; the facts are in `skills/build-relay/sources.md`, "Expo's builds"). On Expo's Free plan an account has 15 iPhone and 15 Android builds a month; after that, new builds wait until the 1st. Expo doesn't say whether failed builds count, or whether the 15 are shared by every app on the account, so the kit takes the careful answer to both: **every build counts, failed and cancelled ones too, and every app on the user's Expo account shares the same 15.** Expo doesn't say in which time zone the month turns either, so the kit counts in UTC months, and a build that waits for the 1st is booked from the 2nd.

**Before every push that can start a build:** the first test builds (P1.B), a checkpoint's ("[checkpoint]", "[testflight]", "[phone-flows]"), and a store send ("[store-ios]", "[store-android]"). A quick Android update is no build, but Expo's own fingerprint decides, so it's counted as one Android build that may happen.
1. **Which apps share the count:** every app whose app.json names the same Expo account (its `owner`). In a home that holds apps, apps.md lists the Launchwright ones. The first time, ask once whether the user builds any other app on that Expo account, and write the answer in the project's decisions:
   > Do you build any other apps on your Expo account, outside Launchwright? They share the same 15 free builds a month.
   > • No, only these *(recommended if you're not sure: I'll check Expo's count anyway)*
   > • Yes, some others
2. **Read the count yourself,** in this chat, where Expo's connector is in the Claude app: its build list for each of those apps (build_list, by the app's projectId, or its Expo account and slug, newest first), counting per platform every build created since the 1st, whatever its status. It only reads and starts nothing. If the connector isn't there, or the user builds other apps on the account, or a list won't read, ask for the usage page instead, once before the month's first build, and again before a build whenever the last count leaves 5 or fewer on that platform:
   > Before I start the next test version: a screenshot of this month's Expo builds, so I don't use more than you have.
   > **Where:** expo.dev in your phone's browser, your account's settings, Billing, then Usage.
   > **Do:** take a screenshot of the builds part.
   > **You'll see:** this month's builds for your whole account.
   Expo's page names Billing and Usage; if the screen shows other labels, ask for a screenshot of what they see. Only the push waits for it; every other piece keeps going.
3. **Pass it to the piece that pushes,** in its brief (`skills/build-relay/brief.md`, "Expo's builds"). That piece records the count, runs the status script's build-check with the builds its push may start, pushes only if it passes, and records each build it starts with `builds --add`. If the check refuses, it pushes nothing and reports.
4. **Too few left** is a money question, the user's, never a quiet one. Ask with the free choice first:
   > Your Expo account has 1 free iPhone build left this month, and the test version needs 2. They come back on the 1st.
   > • Wait until the 1st *(recommended: it costs nothing)*
   > • Skip the iPhone build this time
   > • I'll upgrade Expo first
   The second only where the checkpoint skill allows a skip (`skills/checkpoint/SKILL.md`, section 6). Never start a build that would go past the free builds without the user's yes, and never buy anything for them: an upgrade is theirs to make, on Expo's website.

**A failed build is never started again until its cause is found.** Every try is one of the month's builds, so "try it again and see" isn't allowed, and neither is starting the same piece again to push the same build word. When a build fails (the user says so, or its page on expo.dev or Expo's build list shows it):
1. **Find the cause.** Read the build's log through Expo's connector (build_logs; it only reads), or ask the user for a screenshot of the failed step on the build's page. Quote the lines that name the failure.
2. **Fix it first.** A cause in the app (its code, settings, packages, signing or a missing iPhone reason) gets a fix piece, with the quoted lines in its brief; it fixes the whole kind of problem and runs the checks that would have caught it before a build. A stop at Apple's signing is the build plan's fallback (`skills/build-plan/SKILL.md`, section 4). Expo's 45-minute limit on the Free plan is a cause too: the build is too big or too slow for it, and that's a fix or a question for the user, never a one-off.
3. **A one-off on Expo's side** is the one exception: the log shows the failure was Expo's own (its build machine or queue, or an outage that Expo's status page shows), and nothing in the app is named. A package that can't be found, or a file missing inside a package (npm's ETARGET, or "Cannot find module" under node_modules), is never Expo's one-off: the fix piece pins that package to the version before (below). Then one new try is allowed, with that evidence written down. If it fails the same way again, stop and ask the user whether to wait and try later.
4. **Write it down** in the checkpoint's review.md, under "Build failed" (or, for the first test builds, project/checkpoints/first-builds.md (made by the first test builds)): the build, the quoted cause, and the fix piece or the evidence that it was Expo's. The push that starts the build again names it in its commit message ("after P2.3.fix1"), and is counted first, like any build.

**A package version less than 48 hours old is never taken into a build.** A version just published can still be missing files, or be taken back by its author, and every failed build costs one of the month's builds. So a piece that adds or updates a package checks when its version came out, with `npm view <name> time --json` (npm's docs: the time field holds each version's publish time), and if it's less than 48 hours old, installs the version before it instead (through `npx expo install <name>@<version>` where Expo knows the package). The checkpoint and the first test builds also run `CI=1 npx expo install --check` before a push that starts a build: Expo's docs say it finds packages installed at versions that don't fit the app's Expo SDK and "exits with non-zero in Continuous Integration (CI)", and that `CI=1` turns that mode on, so it fails rather than stopping to ask (`skills/build-relay/sources.md`, "Packages before a build"). A mismatch is a fix piece before the push, never a build to see what happens.

## 6. Records and stops

**The coordinator doesn't edit files.** With a working branch, every status change it owes goes through a records-only thread (without one, it goes in the next piece's brief, or, if no piece is about to start, to a records-only thread that owns the page as the one thread running: section 2, step 1, and `skills/status-page/SKILL.md`, section 1, "With no working branch"), started as soon as the record is owed: a short thread on the light model that runs `node launchwright/scripts/piece.mjs sync`, which brings it onto the working branch first (lesson 27), then the records in order, and reports. Publish the page as soon as it reports (section 3, step 7), so a mode, an ask or an answer is on the page at once, and start a piece that needs one of its records only after that. Never carry a record in a piece's brief instead: there it waits for that piece, and nothing publishes it. A brief's "Before your piece, record" (`skills/build-relay/brief.md`) holds only a record that a records-only thread reported it couldn't push. The records it owes:

- a phase begins: the status script's phase command
- the build's overall mode: its mode command, with a note on why (running, waiting, paused, done)
- the user answered: its answered command, with the answer in the user's words; when it was a stop, also mode running with the note "<stop> answered", so the build reads as running again (lesson 24)
- a planned task of the user's is done: its task-done command (lesson 30)
- a fix piece reported a finding fixed, with its checks passed: a `rules.places.<n>` piece (`skills/build-plan/SKILL.md`, section 10a) moves it to "Closed" in the findings file with "fixed by <id>" and the date, before the piece its gate holds starts; fix pieces never touch the findings file
- the user decided a finding (a store audit's "not met" that's theirs): its answered command, with their words; then a `rules.places.<n>` piece (`skills/build-plan/SKILL.md`, section 10a) moves the finding to "Closed" in the findings file with their words and the date, or adds the fix piece their answer asks for
- a planned task or question that's now due (section 3, step 3), or anything else that waits on the user: its ask command, at the do-by or blocking level
- a piece that's stuck (section 5): its block command
- a new idea for the Later list, or where one is (building, built, dropped): its later command, with who suggested it
- version 1 is out: its v1-passed command, owed the moment the user says their Approve tap is done or the site is live (`skills/launch-prep/SKILL.md`, section 6), since the store-ready piece has finished by then; for an app live before this rule, `v1-passed --already-live`, as the after-launch or existing-app skill says
- the status page's link: recorded by the start thread (section 2, step 3), or, if the page is ever lost and published again, by a records-only thread at once

Rebuilding and publishing the status page isn't editing a file: the page is built outside the repo and never committed, so it's yours to do (section 3, step 7).

**A new idea from the user mid-build** goes to the Later list by default: ask the one short question in `skills/build-plan/SKILL.md`, section 3 ("Add to Later" first), and record their answer. Only "It blocks version 1" changes the plan, at that stop.

**Version 1's last checkpoint** passing cleanly (answered, its must-fix list empty or done) lets the store-ready step start; nothing else. **Once version 1 is out and approved** (Apple has approved it in the App Store, the first store with iPhone first; only for a web-only app, the site is live: an app that's also in the stores waits for Apple), offer the Later list one idea at a time, in the order the user picks, each through a small plan, its build, its checkpoint and its send (`skills/build-plan/SKILL.md`, section 3, "After version 1 passes"): the next idea is offered, and recorded as building, only once this one has gone out: its store or release commit made, or, where finished work goes into main by itself, its go-in marker gone in. Recording the next one sooner makes send-check refuse this one's send, and holds its marker. Not between the send and Apple's answer: a rejection is fixed and sent again with nothing new on the working branch. Only one idea is built at a time: record it with `later "<the idea>" --state building` before its first piece, which the piece script needs. Every piece of the idea carries its `later` in plan.json, fix pieces for its checkpoint's feedback included (a retry, `<piece>.fix<n>`, takes it from its piece), so the piece script holds them to the idea being built and setting aside counts them.

**Nothing goes in while an idea is building.** Where finished work goes into main by itself (merges automatic, section 4), add no [reviewed] marker while an idea is recorded as building: the idea goes in once its checkpoint passes cleanly and it's recorded as built, so a half-built idea never reaches main or the people using the app. Neither the guard nor the merge gate checks this; it's yours to hold. And the status script's send-check refuses every store or release commit while an idea is building.

**Setting an idea aside.** So a fix, a rollback, or a version sent again after a store's rejection, can't go out while an idea is building. If it can't wait for the idea's checkpoint:
1. Ask the user once:
   > A fix needs to go out, and your dark theme is still being built. Set the dark theme aside so the fix goes out first?
   > • Set it aside *(recommended: the fix goes out first, and the dark theme comes back after)*
   > • Wait for the dark theme
2. On "Set it aside", **first stop the idea's work:** start no more of its pieces, and let each one still running finish, or stop its thread and record it as failed (the status script's fail command) once it has stopped. The status script won't record the idea as waiting or dropped while one of its pieces is recorded as running, and send-check holds every send while one is, because its commits would land after the revert.
3. Then start a revert piece, `aside.<n>` (aside.1, aside.2, …), on the builder's preset, with `--inputs none` (the plan doesn't list it). Its brief says: "Make: take every commit the pieces for <the idea> made on the working branch back off it, in one new commit: git revert --no-commit for each, newest first (a merge commit that a piece's sync made needs `-m 1`), then one commit `aside.<n>: set <the idea> aside`. The idea's own changes go, app files and project files alike, such as screens it saved again in the mockup's screens file; the user's decisions and the records stay (status/, project/decisions.md, a checkpoint's feedback.md and review.md, lessons.md). Run the app's type check and tests. Done when: the app is as it was before the idea, and every check passes." If the idea was set aside before and brought back, the commits to take off are the `unaside.<n>` commit and the commits of the idea's pieces since it, never the first ones again, since the earlier revert already took those off. The status script won't record the idea as waiting or dropped, once any of its pieces started, until a revert piece (or its retry, `aside.<n>.fix1`) is done after the idea's last piece and after any `unaside.<n>`.
4. Once it's done, record `later "<the idea>" --state waiting` (a records-only step), and the fix goes out the usual way: its pieces, its checkpoint if it changes a screen, and the send.
5. **The idea comes back** when the user picks it again. Record it as building, then start an un-revert piece, `unaside.<n>`, the same way as `aside.<n>` (`--inputs none`), before any other piece of the idea. Its brief says: "Make: put <the idea> back on the working branch by reverting the `aside.<n>` commit, in one new commit `unaside.<n>: bring <the idea> back`; run the app's type check and tests." While it runs it counts as the idea's work: no revert piece starts, and the status script won't record the idea as waiting or dropped. The idea's pieces that were done aren't run again (the piece script won't restart a done piece); the ones still to do, and fix pieces for any that failed, start after it, with `unaside.<n>` among their inputs. `--inputs` replaces the plan's inputs, so give each one its plan inputs plus `unaside.<n>`. Then the idea gets its checkpoint under a new id (the next C<n>), since a checkpoint run that's done can't start again.

Dropping an idea that has pieces started works the same way: the user's "Drop it" is the yes, its running pieces finish or stop first, the revert piece runs, and then `later "<the idea>" --state dropped`. An idea needs the revert piece once any of its pieces started, whether done, failed or blocked, since a builder pushes after each step; a revert piece with nothing to take off finishes with no commit. Only an idea with no piece started needs none, and so does dropping an idea that's already set aside (waiting): its commits are off the working branch already.

**Stops are fewer and bigger.** The build stops only for:
- **the plan's checkpoints,** booked into the user's review window (the checkpoint skill, `skills/checkpoint/SKILL.md`, runs each one);
- **what's the user's to decide:** names, money, accounts, store submissions, prices, legal or privacy text, anything hard to undo, and changes to the plan or its dates.

Anything cheap to undo is decided under the go-ahead rule and listed at the next stop. Small questions never stop the build (lesson 16).

**Screen 14 · Waiting on you.** When something is the user's to decide:
1. A thread records it with the status script's ask command, at the blocking level, with what it holds up. A question the sweep skipped keeps its sweep id (Q-, A-, K-), so a plan task closed by it counts as done when it's answered (lesson 30). Once the thread reports it, the coordinator updates the status page at once (section 3, step 7), which then lists the question first, under what's waiting on the user (`skills/status-page/SKILL.md`, section 2).
2. The coordinator asks it in the Project's chat, as one question with answer options, the recommended one first:
   > Your app needs one answer: how people sign in. It holds up the sign-in screens; everything else keeps building.
   > • With Apple and Google *(recommended: fastest for your users)*
   > • With email and a code
   > • No sign-in for version 1
3. Only the pieces that need the answer wait. When it comes, record it (above) and run the relay.

A task the user does by a date (for example, inviting testers) uses the do-by level with its date, worked back from when the build needs it.

**Never ask for a key, a password or a code in a chat.** A piece that needs a key follows the keys skill (`skills/keys/SKILL.md`); it never runs in a Project thread, whose environment holds no keys (spec section 1).

**Good news, now and then.** At the end of a phase, and nowhere else, one line in the Project's chat (the status page shows the finished phase too):
> Pantry Pal: the shopping list works. Next: the meal plans.

## 7. Models and effort, by role (F18)

**Top** is the most capable model the user's Project offers, and **light** the lighter one. Name the model and effort when starting each thread, and record what actually ran in the status script's start command, so usage can be measured per model (section 8).

**The balanced preset** (the default; D-5):

| Role | Model and effort |
| --- | --- |
| Coordinator | top, medium (the Project's own setting: section 2, step 2) |
| Builder | top, medium; light, medium for templates and tests |
| Reviewer | top, high |
| Researcher (market and rules checks) | top, medium |
| Design reviewer | top, high |

**The saver preset,** for a plan whose limits keep holding the build (section 3), and only with the user's yes, because it can slow the build down with more fix tries:

| Role | Model and effort |
| --- | --- |
| Coordinator | top, medium |
| Builder | light, medium; top, medium for shared foundations |
| Reviewer | top, medium |
| Researcher | light, medium |
| Design reviewer | top, high |

Rules that hold for every preset:
- **A reviewer is never on a cheaper model or a lower effort than the piece it reviews.** If a piece stepped up (section 5), its reviewer is at least on the same rung.
- **The plan's piece entry wins** when it names a model and effort; the preset fills in the rest.
- **A step-up is per piece,** and lasts for that piece and its fix pieces only.
- **After launch only,** the tip of planning with a stronger model and building with a lighter one may be offered to stretch the plan (spec screen 18). Never during the first build.

## 8. Measuring usage (open point O6)

**What a thread can see** (looked up Nov 18, 2026; `skills/build-relay/sources.md`, "What usage a build can see"): Claude in a thread has no way to read how much of the user's plan it has used. The figures exist only on screens the person reads: the Project's Usage settings (token use by thread and by model), the usage screen in Claude Code on a computer, and a status line script on a computer. A Project thread doesn't load a repo's settings, so a status line can't help there. A thread does see when it reaches the plan's limit, because it stops and waits.

So the build measures what it can:
- **Per piece, from the status files:** the model and effort named at start, and the time from start to finish. Time spent waiting at a usage limit is noted in the piece's report, so it's not counted as work.
- **Per model, from the user, when they're at a checkpoint anyway, and never as a stop.** It's optional, and the build never waits for it:
  > Optional: a screenshot of your project's Usage page helps me size the next plan better.
  > **Where:** Claude, this project's settings, Usage.
  > **Do:** take a screenshot.
  > **You'll see:** how much each thread and model used.
  > • Here it is
  > • Skip it *(recommended if you're short on time)*
  The figures read from it go into the checkpoint's retrospective in project/lessons.md, under "Usage by model", with the date.

The build-plan skill uses both to size workers and estimate time and usage. Until there are measured figures, its estimates use each piece's time and model (spec, open point O6).

## 9. What the relay never does

- Start work the plan doesn't list. Changing the plan's pieces to fix a problem is fine; changing its scope, dates or stops is the user's call, at a stop.
- Start a new feature, or offer the Later list, before version 1 is out and approved; start a second Later idea while one is being built; let a store or release commit go while the send check refuses; add a [reviewed] marker while an idea is building; or set an idea aside without the user's yes. (`skills/build-plan/SKILL.md`, section 3).
- Start an Expo build past the month's free ones without the user's yes, start a failed build again before its cause is found, or count one app's builds as if it had the account to itself (section 5, "Expo's builds").
- Approve a hard stop for the user: spending money, production keys, deploying to production, submitting to the stores, messages to real people, real users' data, prices, legal or privacy text, or installing software. Pieces prepare them; the user approves.
- Pass a piece's confusion to the user. A missing input is the relay's to fix.
- Promise a date the plan doesn't support. The status page shows the expected finish against the baseline; the baseline moves only at a stop, with the user's OK.
