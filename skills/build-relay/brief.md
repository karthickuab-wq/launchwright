# The piece brief, and what the relay reads from the plan

Part of the build-relay skill (`skills/build-relay/SKILL.md`). The coordinator gives every piece this brief, filled in from the piece's entry in project/plan.json. None of it is for the user's eyes.

## The brief

```
Piece: <id> · <title> · phase <phase>
Role: <builder | reviewer | researcher | design reviewer>, on <model>, <effort> effort
Make: <what, in a few lines, from the plan>
Files you may touch: <paths>. Leave everything else alone.
Libraries to use: <the plan's libraries that list this piece, or "none named">. For anything else common, look for an established library before writing your own (AGENTS.md, "A library before your own code").
Start from the mockup: <the piece's mockup files, with mockup/approved/styles.css and the app's theme file, src/theme/tokens.json; or "no mockup screen">. Translate each screen's layout, words and states into the app's components, using the theme, the shared components and the libraries above; don't redesign it, and add no screen or feature the description, decisions or rules list don't ask for. The description, the decisions and the rules list win for behaviour and required wording; the approved mockup wins for looks. A state it lacks (empty, loading, error), or a feature they require that has no mockup screen (Manage Plus, account deletion): make a plain one in the design guide's style, and list it in your report for the next checkpoint.
Inputs (must be done first): <piece ids, or "none">
Rules and findings you carry: <what `node launchwright/scripts/check-plan-rules.mjs --piece <id>` prints, word for word, one per line; or "none">. Each is part of your piece: what you make meets it, and your report says where. A finding (F-…) you fix: your report names it and where it's fixed. Leave project/findings.md alone: once you report with your checks passed, the relay's `rules.places` piece moves it to "Closed".
Done when: <the plan's checks>
Before a build: before any commit that starts a build or a send ([checkpoint], [testflight], [store-ios], [store-android], [release-server], [release-web]), run node launchwright/scripts/check-plan-rules.mjs, with --gate first-build in the first test builds and --gate store-send before a store send or a web app's site going live. If it refuses, make no such commit, and report what it said.
Start with: node launchwright/scripts/piece.mjs start <id> --model "<model>, <effort>"
It brings you up to date with the working branch, runs the handoff check and records your start. If it stops, start no work. But if it printed a line starting "Sync:" before it stopped, still run the "Before your piece, record" commands below, in order, then run the start line once more; if it stops again, report what it said. If it stopped before any "Sync:" line, run none of them and report what it said.
Before your piece, record: <status commands the coordinator owes, or "nothing">
Expo's builds: <only for a piece or run whose push can start an Expo build: "this month, whole Expo account: iPhone <n>, Android <n>, <read from Expo | from the user's usage screenshot> on <date>"; otherwise leave this line out>. Before that push, record it with node launchwright/scripts/status.mjs builds --ios <n> --android <n> --from <expo | usage-page>, then run node launchwright/scripts/status.mjs build-check with the builds the push may start (--ios 1, --android 1). Push only if it passes; if it refuses, push nothing and report what it said. After the push, record each build it starts: status.mjs builds --add <ios | android | both>. Never push a build word again after a failed build: report it (launchwright/skills/build-relay/SKILL.md, section 5, "Expo's builds").
Follow AGENTS.md. When the done-when checks pass on your last commit, finish with: node launchwright/scripts/piece.mjs finish <id> --summary "<what was done, plain words>". If it stops, fix what it names, or record a fail or block with the status script. Never rebuild or publish the status page: the coordinator does. If you record a question or a task for the user, report it straight away.
The one exception: when the start says there's no working branch, you own the status page, as launchwright/skills/status-page/SKILL.md, section 1, "With no working branch" says. Read it right after your start, before any "Before your piece, record" line.
When you're done, report: what you did, the checks and their results, your last commit, anything the user needs to know (plain words), every decision you made on your own with how cheap it is to undo, every state you made that the mockup lacked, and any time you spent waiting at a usage limit.
```

- **The start line** comes first because a thread starts on a branch of its own with an old copy of the working branch (workingBranch in launchwright/guard/guard.json): the piece script brings it up to date before it checks or records anything (lesson 27). It reads the piece's inputs, title and phase from project/plan.json; a fix piece takes its piece's inputs, and a checkpoint run (C1.run) its checkpoint's after list. A piece the plan doesn't list, such as a go-in review, gets `--title "<title>" --inputs <ids, or none>` added to its start line.
- **The finish line** runs the kit's check on the piece's last commit and records the finish only if it passes, so a report never quotes a check that failed on its own commit (lesson 47). The thread still runs the brief's own checks first. It leaves the status page to the coordinator, which rebuilds it once a round's reports are in (`skills/build-relay/SKILL.md`, section 3, step 7), so threads that finish together never publish the same page (AGENTS.md, "Every piece, in this order").
- **"Before your piece, record"** is "nothing" as a rule: the coordinator sends what it owes through a records-only thread and updates the status page when it reports (the skill's section 6). It carries only a record that thread reported it couldn't push. The thread runs them right after the start line, in the order given, whenever the start got past its sync (it printed a line starting "Sync:"), even if it then stopped at the pause check or the handoff check: a record that resumes the build has to go in even though the start refused. Then it runs the start line once more, so a piece held only by the pause goes ahead. The brief's own start line says so, since the thread reads that and not these notes. If the start stopped before that line, run none and report it.
- **With no working branch,** "Before your piece, record" carries everything the coordinator owes (the start records in the first piece's), and the piece owns the page, as the brief's exception line says (`skills/status-page/SKILL.md`, section 1, "With no working branch").
- **"Expo's builds"** goes only in the brief of a piece or run whose push can start an Expo build: the first test builds (P1.B), a checkpoint run, and a store send. The coordinator reads the count first (the skill's section 5, "Expo's builds"). A predicted quick Android update still checks one Android build, since Expo's own fingerprint decides, but records `--add` only for a build it expects; the next count from Expo puts it right.
- **A fix piece** (<id>.fix1, .fix2, …) gets the same brief, plus the failure in a line of its own: "Last try: <what failed, quoted from the report>". A fix for a checkpoint point that changes how an approved screen looks also has the mockup's screens file and mockup/approved/ (made by the mockup skill) in its files, and saves the screens again in the same piece (`skills/checkpoint/SKILL.md`, section 8).
- **A review piece** gets the reviewed piece's files as its "Files you may touch", and "Done when: findings fixed or listed". Its "Start from the mockup" names every mockup file of the pieces it reviews, so it checks each screen against what the user approved.
- **Rules and findings you carry** come from the piece's carries in project/plan.json (`skills/build-plan/SKILL.md`, section 10a): the plan's rules check prints them with `--piece <id>`, each rule's id and one line, then its own words from the rules list, and each finding with its result and the rule it's about. Paste that output; never retype or shorten it. A fix piece and a checkpoint run carry what their piece or checkpoint carries.
- **A store audit** (audit in its plan entry: first-build or store-send) gets "Role: reviewer", a Make line that points to `skills/rules-check/SKILL.md`, section 10, as its steps, and "Done when: every rule in the rules list has its result in the audit's file, every 'not met' and 'not yet testable' is a finding with its place in the plan, and the plan's rules check passes". It never fixes the app itself.
- **"Before a build"** is in every brief, and does nothing in a piece that makes no build or send commit. The relay runs the same check before it starts such a piece (the skill's section 3, step 3).
- **A piece with no mockup files** (data, a service, tests, or a screen the mockup lacks) gets "no mockup screen". A screen it makes anyway is plain, by the design guide, and listed in its report.
- **A go-in review** (in.1, in.2, …), only where merges is automatic and the working branch isn't main, gets "Role: reviewer", the files every piece since the last go-in touched as its "Files you may touch", the Make line from the skill's section 4 ("Putting finished work in"), and "Done when: everything passes and the empty commit marked [reviewed] is pushed on its own, or what fails is listed and no marker added".

## What the relay reads from each piece in project/plan.json

The build-plan skill writes these when it makes the plan. The relay reads them and nothing else, so a field it needs is never guessed.

| Field | What it holds | If it's missing |
| --- | --- | --- |
| id | Short, unique, such as P1.2 | The plan isn't ready: back to the build-plan skill |
| title | What the piece makes, in plain words | Same |
| phase | The phase it belongs to, such as P1 | Same |
| role | builder, reviewer, researcher or design-reviewer | builder |
| model, effort | top or light; low, medium, high or xhigh | From the preset (the skill's section 7) |
| inputs | The ids of the pieces it needs first | It needs none |
| files | The paths it may touch | The plan isn't ready |
| mockup | The approved mockup's saved screen files it builds, each in mockup/approved/ (made by the mockup skill), for "Start from the mockup" | No mockup screen |
| doneWhen | The checks that show it's done | The plan isn't ready |
| reviewedBy | The id of the review piece that checks it, or null | No review |
| needsUser | What it waits for from the user: sweep question ids (Q-, A-, K-), user task ids (U-), or checkpoint ids (C1, C2) whose feedback it builds on. The skill's section 3 says when each counts as done | It waits for none |
| needsKey | true if a step needs a key | false |
| foundation | true for a shared foundation, which starts before other pieces of its phase | false |
| carries | The rules and findings it carries, each `{ "id", "text" }` with the text word for word from the rules list or the findings file (`skills/build-plan/SKILL.md`, section 10a), for "Rules and findings you carry" | It carries none |
| audit | first-build or store-send, for a store audit's piece (`skills/rules-check/SKILL.md`, section 10) | It isn't an audit |
| later | The Later idea it builds, in the suggester's words, for a piece planned after version 1 is out (`skills/build-plan/SKILL.md`, section 3). The relay and the piece script start it only once version 1 is out | It's part of version 1 |

At the top of project/plan.json, the relay also reads:
- **version1:** the core job, what's in, and the Later list, for telling a new feature from a fix (`skills/build-plan/SKILL.md`, section 3).
- **notApplicable:** the rules that don't apply to this app, each once with why. Nothing to build; the plan's rules check reads it.
- **libraries:** each library's name, what it's for and the pieces that use it, for each brief's "Libraries to use". None named if it's missing.
- **workers:** how many pieces run at once. Three if it's missing.
- **preset:** balanced or saver. Balanced if it's missing.
