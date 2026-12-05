---
name: build-plan
description: Makes a Launchwright project's build plan after the question sweep, and saves the approved plan as the baseline. Use when the sweep is done, when the user asks to see or change the plan, when a stop agrees a change to it, when a new idea comes up mid-build, and when version 1 is out and the Later list is next. Covers version 1 first (the core job, the Later list, and no new feature until version 1 is out), phases on shared foundations, pieces with what each needs first, workers sized to the user's usage, the time and usage estimate, checkpoints booked into the review window, the user's own tasks with do-by dates, and the baseline.
---

# The build plan

After the question sweep, the plan says what version 1 is, how the build runs, how long it takes, roughly how much of the user's Claude plan it uses, when the user checks it, and what they do themselves and by when. The user approves it with one tap, and it becomes the baseline the status page measures against (spec section 6, screen 12; brief F9 and F18; lessons 4, 13 and 16).

Follow the front door's phone and voice rules (`skills/launchwright/SKILL.md`, section 4) in every message. Every line the user sees is written below as a quoted line; adapt the words, keep the shape.

A worked example, a dry run on the walkthrough's sample app, is `examples/usewell.md` in this skill's folder. In a project, this skill lives in the kit at launchwright/skills/build-plan/SKILL.md; run the status script from the repo's top folder, as the kit's AGENTS.md shows.

## 1. When it opens

- **The sweep is done,** or the user taps "Show me the plan" after it. If the sweep has questions still "waiting" (not answered, not skipped), go back to the question-sweep skill (`skills/question-sweep/SKILL.md`) first.
- **The user asks to see or change the plan.** Before approval, change it freely. After approval, the pieces can change (the build relay does that to fix problems), but the dates, the scope and the checkpoints change only at a stop, with the user's OK (section 9).
- **Not during the build** to make a new plan from scratch. The build relay (`skills/build-relay/SKILL.md`) runs the approved one.

## 2. Read first, and say nothing yet

- **The confirmed description:** its core job, "Version 1 does", "Later", where it runs, money, outside services.
- **The project's decisions,** both "Decided by the user" and "To review". A decision can add or remove work (sign-in, receipts read on the phone).
- **The sweep's file** (the project's questions file): each id (Q-, A-, K-, R-window), its answer, and what it holds up. Skipped ones matter most: the work they hold up waits (section 6).
- **The rules list:** every rule whose "Who acts" names the plan, and every rule that adds work to the build. Google's tester rule and Expo's free plan usually do (`skills/rules-check/SKILL.md`). Every rule in it, in both its sections, gets its place in the plan by its id (section 10a), and so does every open finding in the project's findings file (`project/findings.md`).
- **The design guide and the approved mockup's saved screens,** for the screens to build and the main flow: one file per screen in mockup/approved/ (made by the mockup skill), with a README listing them. A mockup approved before the kit saved its screens has only its screens file: the theme piece saves them first (section 4).
- **The kit's settings:** the project's type, timeZone, and reviewWindow, an object `{label, days, from, to}` with three-letter days and 24-hour times (from and to null mean any time).
- **The guard's settings:** workingBranch. If it's null, the plan can still be made, but say at the end that the build needs one (the relay asks).
- **What earlier builds measured,** if any: the project's lessons file under "Usage by model", and finished pieces in status/ (each has its model, effort, start and finish). In a project's first build there are none; say so in the estimate's basis.

Never guess a fact. A date, a rule, a price or a limit comes from these files or a page read today.

## 3. Version 1 first

Version 1 is the smallest app that does its core job, and nothing is added until that works (D-45). This section is the rule; every other skill points here.

- **The core job, in one line:** what people open the app to get done, in the user's words ("see what to cook tonight from food that's about to go off"). Idea intake writes it at the top of the description's "What version 1 does", and the sweep asks it if it's missing (`skills/question-sweep/SKILL.md`, section 1). It goes in plan.json's version1.coreJob and on the plan's first line (section 8).
- **In version 1, and nothing else:**
  - the main flow that does the core job, from the approved mockup;
  - what the user's decisions make necessary for it, such as sign-in when the app keeps people's data, or the paid plan when that's how it makes money;
  - what the stores' rules and the law make necessary, from the rules list, such as account deletion when there's sign-in, the privacy link, or a notice a law needs.
- **Everything else goes on the Later list,** each idea in the words of whoever suggested it, with who that was: the description's "Later", anything in "What version 1 does" that the core job doesn't need, and every new idea after the plan is approved (below). It's plan.json's version1.later, each `{ "idea": "<their words>", "from": "you" }`, and the status page shows it (`skills/status-page/SKILL.md`, section 2).
- **The plan proposes the cut, and the user decides.** Something in "What version 1 does" that the core job doesn't need is shown under Later, with one line on why, and "Change something" puts it back (section 8). Never add a feature on your own, and never cut one without the user's OK.
- **iPhone first, when Google isn't ready.** If the project's decisions, or setup's record in the home project, say the user has no Android phone for Google's device check or hasn't made Google's developer account, version 1 launches on the App Store (and the web, if it's in the description) first. Google Play becomes a later phase of its own (P5 · Google Play, after the finish): Google's account, its 12 testers for 14 days and its review are planned there, with their do-by dates set from the day the user says they're ready, and the earliest Play launch shown then. Say it in the plan in one line ("Google Play comes later, when you're ready: about three weeks from then"). Ideas from the Later list can start once Apple approves, so Google Play's send waits while one is being built (send-check), unless the user sets it aside: tell the user that once, when they say they're ready for Google Play and an idea is being built. Never drop Android from the description: it moves to the later phase.
- **If it's still big** (the finish is more than about a week of building away, or there are more than about 25 pieces), propose a smaller version 1 under "Change something": the core job's main flow plus what the decisions and the stores require, the rest on the Later list. Propose, never cut on your own.

### What counts as a new feature

A new feature is anything that adds a screen, a feature or a step that the core job, the user's decisions and the rules list don't call for. Three things are never new features:
- **A fix that makes version 1 work:** a bug, a failed check, a defect the design review found, or a step of the main flow that stops people doing the core job.
- **A rule or law the app must meet:** a rule in the rules list, including one the rules check adds before launch.
- **Launch work:** the launch kit's pieces (the landing page and its waitlist, `skills/launch-kit/SKILL.md`, section 4) aren't the app's features. They stay off the Later list and go through the build's usual path when the user says yes to them.

The first two always stay in version 1.

### A new idea mid-build goes to Later

After the plan is approved, a new feature goes on the Later list by default, wherever it comes from: the user, a reviewer, a friction suggestion from a design review (`skills/checkpoint/SKILL.md`, section 4), the rules check, or the plan's own idea. It's recorded at once with the status script's later command, in the suggester's words: `later "<the idea>" --from <you | reviewer | design-review | rules-check | plan | market-check>`. It goes into version 1 sooner only if the user says it blocks version 1. Ask in one short question:

> New idea: share a streak with a friend. Version 1 comes first, so it waits on your Later list.
> • Add to Later *(recommended: version 1 is finished sooner)*
> • It blocks version 1

- **The user's own idea** is asked at once. An idea from anyone else waits for the next message the user gets anyway (a checkpoint or a stop), at most two there; the rest stay on the Later list, where the page shows them, and the user can say one blocks version 1 at any time.
- **"It blocks version 1"** changes the plan's scope: change the plan at that stop, with the user's OK on any new date (section 9), and record the idea as dropped from the Later list (`later "<the idea>" --state dropped`), since it's now in version 1.
- **"Drop it,"** typed or said, records it as dropped, and a suggestion goes under "Suggestions turned down" too (`skills/launchwright/SKILL.md`, section 4).

### When version 1 passes

Two steps, in this order.

**1. Its last checkpoint passes cleanly,** before the store-ready step. That holds when both are true:
- **It's answered:** the user's answer to version 1's last checkpoint is recorded (`skills/checkpoint/SKILL.md`, section 8).
- **Its must-fix list is empty or done:** every check passed (section 3 there); review.md's "Must fix" says "None.", or every item on it has its fix piece done with its checks passed; and every point of the user's feedback on version 1 has its fix piece done the same way.

The night planned after the last checkpoint is for those fixes (section 5). The store-ready piece checks both first, and makes no store version until they hold (`skills/launch-prep/SKILL.md`, section 6). If the user asks to try the fixes first, they get a quick extra test version, and the store-ready step waits for its answer.

**2. Version 1 passes when it's sent:** its first store version is sent, with the user's Approve tap on Expo done, or, for a web app, its site is live. The coordinator records it right then, as a records-only step, with the status script's `v1-passed <last checkpoint id, such as C2> --note "<what was sent>"`, which refuses until that checkpoint's answer is recorded (`skills/launch-prep/SKILL.md`, section 6). With iPhone first, the App Store send counts, and Google Play's later phase changes nothing: the script keeps the first record.

**An app that was live or in use before this rule** has no version 1 record: an older project launched before it, or an app the user already had (`skills/existing-app/SKILL.md`). The first time a new feature starts on it, the after-launch or existing-app skill records `v1-passed --already-live --note "launched before this rule"` (or `--note "existing app"`), which needs no checkpoint. Use it only when the status script's show command doesn't say "Version 1: out" (it says "not out yet", or nothing about version 1 for a project from before this rule) and the app is already in a store, live on the web, or used by people. Never use it for a new app's version 1, which passes only by step 2.

**No new feature starts before that, nor before the approval:** no piece for a Later idea, and no new feature folded into another piece. The Later list is offered, and an idea started, only once Apple has approved version 1 in the App Store (with iPhone first, that's the first store), or, for a web-only app, once the site is live. An app in the stores and on the web waits for Apple's approval, even when its site went live first. Not between the last checkpoint and the send, and not between the send and the store's answer: a rejected version 1 is fixed and sent again with nothing new on the working branch. A piece for a Later idea carries `"later": "<the idea>"` in plan.json, and the piece script won't start it, or its fix pieces, until version 1 is out and that idea is the one recorded as building. The build relay holds the same line (`skills/build-relay/SKILL.md`, section 3). Version 1's own pieces, its fixes and its store-ready step keep going.

**Nothing untested rides along with a send.** A store or release commit builds from the working branch as it is, so while an idea is recorded as building (or a Later piece whose idea has no record is unfinished), the status script's send-check refuses, and no store or release commit is made (`skills/launch-prep/SKILL.md`, section 6). A fix, a rollback or a version sent again then waits for the idea's checkpoint, or, if it can't, the user sets the idea aside: its commits come off the working branch, and it comes back after (`skills/build-relay/SKILL.md`, section 6, "Setting an idea aside").

### After version 1 passes

Once Apple has approved version 1 (or, for a web-only app, the site is live), offer the Later list, one idea at a time, in the order the user picks:

> Version 1 is approved. Which idea from your Later list comes next?
> • Share a streak with a friend *(recommended: it helps the core job most)*
> • A dark theme
> • Not now

Each picked idea gets:
1. **A small plan:** a phase of its own, its pieces (each with `later` set to the idea, and each new rule it brings carried as section 10a says), one checkpoint, a store audit before its send (`"audit": "store-send"`), and the time, shown in three lines and approved with one tap; the baseline moves with the user's OK (section 9). Then record it: `later "<the idea>" --state building`. The status script refuses a second idea while one is building.
2. **The build,** run by the relay like any piece.
3. **Its checkpoint,** passed cleanly the same way (answered, its must-fix list empty or done), with the idea's own flow in place of the core flow. Then `later "<the idea>" --state built`, and it goes out as an update, the same way as version 1 (`skills/after-launch/SKILL.md`, section 4). Then offer the next idea: the next idea is offered, and recorded as building, only once this one has gone out: its store or release commit made, or, where finished work goes into main by itself, its go-in marker gone in. Recording the next one sooner makes send-check refuse this one's send, and holds its marker.

An idea the user decides against is recorded with `--state dropped`, after its commits come off the working branch if any of its pieces started, whether done, failed or blocked, since a builder pushes after each step (`skills/build-relay/SKILL.md`, section 6, "Setting an idea aside"). Version 1's send, and a version 1 sent again after a rejection, never wait for a Later idea, since none is started before Apple's approval. Every later send does wait while an idea is building, unless the user sets it aside.

## 4. Phases, pieces and foundations

**Phases are stretches between checkpoints,** back to back: each ends at its checkpoint (or the finish), the next starts that day. A piece belongs to one phase, but it may start early when its inputs are done; the build never idles waiting for a phase date. The usual phases of a new app:

| Phase | What's in it | Ends with |
| --- | --- | --- |
| P1 · Foundations | The app shell, from the starter the kit put in the app folder (a phone app's, or the web one for a web-only app; spec section 2.5), the libraries, the design guide's theme, navigation to every screen, the data the app keeps, and the shared helpers | Its review |
| P2 · The main flow | The mockup's main flow (opening the app and doing its main thing), its phone-flow tests | Checkpoint C1 |
| P3 · The rest of version 1 | Every other screen and feature, sign-in, the paid plan, settings, their phone-flow tests | Checkpoint C2 |
| P4 · Store-ready | The rules check's before-launch round, the store answers and privacy draft, the tester plan, the privacy and support pages, the store audit before the send, the store-ready test versions | The finish |

A web app has the same phases. An existing app uses its own kind of plan (spec screen E7, `skills/existing-app/SKILL.md`).

**Pieces.** One piece is what one thread can make and check in one sitting: a screen or two, one feature, or one shared part, with its own tests. For each:
- **foundation: true** for the shell, the theme, the data and the shared helpers. They come first, in their own pieces, so parallel pieces never each write the same helper (lesson 4).
- **The theme, once.** One early foundation piece (the shell's, unless it's big) turns the design guide's colours, type and spacing into the app's one theme file with the starter's `npm run design` (it fills src/theme/tokens.json in the app's folder), and shapes the shared components every screen uses (the starter's src/components) after the mockup's building blocks, such as a row, a card, the main button and a tag. No other piece writes a colour, size or spacing of its own. If the approved screens aren't saved yet, this piece saves the approved mockup first (`skills/mockup/SKILL.md`, section 6), and its files include that folder.
- **Screen pieces start from the approved mockup.** Each piece that builds a screen lists its saved screen files in **mockup** (`["mockup/approved/today.html"]`), so its brief points to them, to their shared styles (styles.css, beside them) and to the theme file. It translates each screen's layout, words and states into the app's components, with the shared components and the libraries the library-first rule names, and doesn't redesign. The description, the decisions and the rules list win for behaviour and required wording; the approved mockup wins for looks. A piece adds no screen or feature the description, decisions or rules list don't ask for. Every screen in the mockup is in some piece's mockup list. A screen or feature the plan needs that the mockup lacks (Manage Plus, account deletion, Settings that the rules list adds) is built plainly in the design guide's style, and its piece lists it for the next checkpoint. Size these pieces for translating, not designing.
- **Libraries first.** For every feature, ask what established library does most of it before planning code for it, by the rule in the project's AGENTS.md ("A library before your own code"), and size the piece's hours for wiring that library in, not for writing it. List each library in plan.json's libraries, with what it's for and the pieces that use it. One foundation piece, Libraries, adds them all in P1 with `npx expo install`, checks each against that rule and records it in the rules list; its files are the app's package.json, its lockfile and project/rules.md. It's the only piece that changes package.json and its lockfile, so the pieces after it can run side by side even when their files hold the app's folder; give it the shell piece as its input. App services' libraries (`skills/app-services/SKILL.md`) go in it too, so the first test builds already carry their native code and later checkpoints need fewer fresh builds; their keys and settings stay in the service's own piece.
- **inputs:** only what it truly needs first. Two pieces that would change the same file never run side by side: one takes the other as an input.
- **files:** the folders or files it may touch, so pieces don't collide.
- **doneWhen:** checks a thread can run: its tests pass, the phone-flow test for its screens passes, the web build shows the screen at phone size.
- **A review piece per phase** (role reviewer), whose inputs are that phase's pieces; each reviewed piece names it in reviewedBy.
- **needsUser:** the ids of what it waits for from the user: a skipped question (Q-, A-, K-), a user task (U-, section 6) or a checkpoint (C1, C2) whose feedback it builds on. Pieces that don't need the checkpoint's feedback don't list it, so they keep going.
- **needsKey: true** when a step uses a key. The keys skill says where the key goes and how that step runs (`skills/keys/SKILL.md`, sections 3 and 6). Plan for both:
  - **Where the key goes** (keys skill, section 3). A key the app itself uses, if the service calls it secret, needs server code that holds it: put that in the feature's piece or a piece of its own, never the key inside the app. The user's task for the key names every place it goes (the app's keys environment for the build, Expo for the app's server code) and starting the key piece's session, with minutes for each.
  - **Who starts it.** Until open point O1 is settled, a key piece runs in a session the user starts from the phone (keys skill, section 6), so lay it out like a user task (section 5, step 2).
  - **Who puts server code live.** Server code that holds a key runs on Expo Hosting. It goes out through the phone starter's server workflows on Expo's servers, never from a thread and never from a computer: a checkpoint's commit that also says "[server]" puts it on a preview link, and at launch a commit that says "[release-server]" puts it live after the user's Approve tap on Expo (the starter's README; spec, open point O13). So a phone app with server code gets the user task U-server before the first checkpoint that needs it, and launch preparation asks for the live tap. The piece that adds the first server code also turns on API routes in the expo-router plugin and keeps the static web build (`skills/app-services/SKILL.md`, section 3), and checks the first time that the screenshots, the web flows and the deploy still work. One point is unverified until the first app with server code: whether the first deploy needs the server's address name chosen on Expo's website first; say so in the plan.
  - **Server code that keeps running.** Expo Hosting runs server code that answers a request and stops. A background job or a live connection that has to keep running needs a host of its own. Say what it adds to the plan (an account, a monthly cost, and deploys outside Expo's workflows that the user connects to the app's GitHub repo themselves), and ask it as a money question: two or three hosts side by side from their price pages read that day (Railway, Render and Fly.io are common), cheapest first for the app's use, and the user picks.
  - **A landing page goes out the same way.** The launch kit's landing page (`skills/launch-kit/SKILL.md`, section 4) is part of the web build, so a phone app with one deploys it with the same workflows, and a "[release-server]" commit with the user's Approve tap puts it live, even when it's the app's only piece on Expo Hosting. Such an app gets U-server too, before that commit.
- **App services.** A piece that adds AI, sign-in, payments, notifications or maps follows `skills/app-services/SKILL.md`: its library, where its key goes, its store rules and the user's tasks. Each one but AI adds native code, so the next checkpoint needs a fresh test build, which the estimate counts against the month's free builds; AI brings server code instead.
- **role, model and effort** from the build relay's preset table (`skills/build-relay/SKILL.md`, section 7): leave model and effort out to take the preset's, and name them only where a piece needs more.
- **hours:** the piece's allowance (section 5).

**Every build runs in the cloud, and the first ones come early.** No step of any app's build needs a computer or a terminal but one: on the private path, each app on iPhone needs one sitting at a computer before its first iPhone build, because a cloud build can't make the app's first iPhone certificate (U-ios-signing, section 6; setup step 9, "Each app's first iPhone signing"). Builds run on Expo's servers, started by a push whose message carries the workflow's word, through Expo's GitHub app; Expo's connector in the Claude app (its build and workflow tools) is a second way, used only with the user's yes, because Expo's pages disagree on whether those tools need a paid plan (`skills/setup-assistant/sources.md`, "Step 9"). Apple's signing comes from setup step 9: Apple's key on Expo and that sitting, or Expo Launch. Every new phone app's plan proves its first builds early, at the end of P1, not at C1:
- **The tasks before the first builds** (section 6): U-expo-link, Expo's project for the app and its link to the app's home (`skills/name-and-home/SKILL.md`, section 8; Claude then writes the project's ID and its update address into the app's settings, so the first test version can take quick updates), and, for an app on iPhone, U-apple-entry and U-ios-signing (or U-launch on the Expo Launch path).
- **The store audit before the first builds** (id P1.A, role reviewer, `"audit": "first-build"`, inputs P1.R, about an hour and a half): a fresh reviewer checks the app as it is against every rule in the rules list and the stores' guidelines, read again that day, and gives each rule its result (`skills/rules-check/SKILL.md`, section 10). It carries every rule whose "Who acts" names the app itself, so its brief shows them word for word. Each "not met" it finds becomes a fix piece it adds to P1.B's inputs, or a decision of the user's; P1.B starts only once none is open (section 10a).
- **A piece at the end of P1, the first test builds** (id P1.B, role builder, inputs P1.A, needsUser those tasks, about half an hour): one commit with the checkpoint's word and, for an app on iPhone, the TestFlight word, so Expo builds the Android test version and the iPhone one (`skills/checkpoint/SKILL.md`, section 6). Before that commit it runs the plan's rules check at its gate, `node launchwright/scripts/check-plan-rules.mjs --gate first-build`, and makes no commit while it refuses. For an app on iPhone, before that commit it also runs the iPhone permission check with the app's packages installed (`node launchwright/scripts/check-ios.mjs` from the project's top folder, `skills/app-services/SKILL.md`, section 2) and writes each reason it asks for into app.json itself, from the description, never asking the user: this is the app's first upload to Apple, and every Expo app needs at least the photo library reason. Beyond those reason lines it writes nothing else in the app. Then, before the commit, it runs `CI=1 npx expo install --check` and "the app really runs" (`node launchwright/scripts/app-runs.mjs` from the project's top folder, `skills/checkpoint/SKILL.md`, section 3), so a package that doesn't fit or an app that crashes on opening is found before a build is spent; if either fails, it makes no commit and reports, and a fix piece comes first. It also writes project/checkpoints/first-builds.md (made by this piece): the builds it started, and each platform's runtime version from `npx expo-updates runtimeversion:resolve --platform <ios | android>` in the app's folder, so the first checkpoint knows where the last builds were (`skills/checkpoint/SKILL.md`, section 6); its files are app.json and that file. It's done when that file is written and the commit is pushed.
- **Then U-first-install,** the user's: tap Approve on Expo for the iPhone version, and install both. Checkpoint C1 needs it. It's the moment signing is proved; if the iPhone build still stops at signing after U-ios-signing, the relay stops the build there and follows setup step 9's "Each app's first iPhone signing" (its last paragraph), and C1 waits.
- **No Android phone, or Google not ready:** see section 3's iPhone-first plan; then there's no Android test version until Google's phase.

**The privacy and support pages** (its own piece in P4, such as P4.4, role builder, about an hour): the app's /privacy and /support pages and the "Privacy policy" item in its settings, as launch preparation says (`skills/launch-prep/SKILL.md`, section 2c). For a phone app, privacy.web.tsx and support.web.tsx hold the pages, and privacy.tsx and support.tsx beside them send a phone to the home screen; for a web app, ordinary pages. Its inputs are the settings screen's piece and the store answers' review; its needsUser U-privacy (the approved policy) and, for a phone app, U-server. doneWhen: in the web build at phone size, /privacy shows the approved policy word for word under "Privacy policy" and the app's name, /support shows the app's name, one line on what it does, the support address, how to delete an account when there's sign-in, and a link to /privacy; on a phone the two routes open the home screen; settings has "Privacy policy", which opens the production address with /privacy in the phone's browser, read from `extra.privacyPolicyUrl` in app.json. For a phone app it then makes the "[release-server]" commit, after the send check and the plan's rules check, which waits for the user's Approve tap: the task U-pages (section 6). A web app's pages go live with the site. It carries the rules about the privacy policy's link and the support page.

**The store audit before the send** (id P4.A in the usual phases, role reviewer, `"audit": "store-send"`, about two hours): the same audit on the version that will be sent, after the rules check's before-launch round and the store answers piece (its inputs), and once version 1's last checkpoint has passed cleanly (needsUser: that checkpoint; the relay holds it until the pass is clean, as it holds the store-ready piece). It carries every rule whose "Who acts" names launch preparation, and every "not yet testable" from the first audit. Its inputs include the privacy and support pages' piece, so it checks the link in the app too. The store-ready piece takes P4.A as an input, waits for U-pages in its needsUser, and sends nothing while the plan's rules check refuses `--gate store-send` (`skills/launch-prep/SKILL.md`, section 6). With iPhone first, Google Play's later phase gets its own store audit before its send, and a web-only app's is before its site goes live (`skills/rules-check/SKILL.md`, section 10).

## 5. Workers and the estimate

**Workers** (how many pieces run at once), written as workers in the plan:
- **3** by default, the relay's default and the most a Project should run for one build.
- **2** if an earlier build here waited at usage limits for more than about two hours a day, or the user has said their Claude plan is Pro and this is their first build.
- Never more than the pieces that can really run side by side.
- The relay lowers it during the build with the user's yes (`skills/build-relay/SKILL.md`, section 3). Choosing it here is under the go-ahead rule; say it in the plan.

**Each piece's time allowance,** in thread-hours:
- With no measured figures: small 1, medium 2, large 3; a review 1 to 1.5. Then add a quarter for fix tries.
- With measured figures (finished pieces in status/, from start to finish, minus any wait at a usage limit their reports note): use the average for that role and model instead, plus a quarter.

**Lay the pieces out in time,** starting when the plan is approved:
1. Foundations first. Then, whenever fewer than the workers are running, start the next piece in plan order whose inputs are done, and which isn't waiting on the user.
2. A piece waiting on a user task or a skipped question starts no earlier than that task's planned time: the start of the review window on its do-by date (section 6). A key piece the user starts (section 4) starts no earlier than the next review window after its inputs are done, or the key task's window if that's later.
3. A checkpoint is booked into the first review-window slot that starts at least two hours after its last piece ends (Expo's free plan builds in a low-priority queue; two hours is an allowance, not a promise). One checkpoint per slot, and a later checkpoint goes in a later slot than the one before, so the fixes from the first come first.
4. After the last checkpoint, allow one night for its fixes before the store-ready step, which starts only once that checkpoint is answered and its must-fix list is empty or done (section 3).
5. The builds run day and night, in the cloud. Only the user's parts keep to the review window.

From the layout:
- **Each phase's start and end dates,** and the **finish date:** the store-ready test versions. All in the user's time zone.
- **The time estimate** in plain words: how long the building takes, and when it's ready with the user's checks ("about 2 nights of building; ready Tue Nov 24, with your two checks").
- **The usage estimate:** the thread-hours, by model and effort. A thread can't read the user's plan meter (`skills/build-relay/sources.md`, "What usage a build can see"), so:
  - with no measured figures, say the hours and that it's checked with the user at the first checkpoint: "about 45 hours of building, mostly on the top model. I can't see your plan's meter yet, so I'll check it with you at the first look";
  - with a Usage screenshot from an earlier checkpoint (the relay's section 8), turn hours into a share of their plan: "about a third of your weekly limit", with the date of the figures it's based on.
- **Expo's builds:** count the test builds per platform (the first test builds, one per checkpoint and for the store-ready step, plus one spare per checkpoint), and the store builds: one per platform each time a version is sent to the stores. An iPhone test version through TestFlight is a store-signed build, counted the same way. On Android, a checkpoint whose changes add no native code sends a quick update instead of a build (D-38; `skills/checkpoint/SKILL.md`, section 6): count an Android build for the first test builds and for each checkpoint after a piece that adds native code (a library with native parts, an app service other than AI, an Expo SDK upgrade), and still one spare per checkpoint. Count Expo's workflow minutes too: allow 10 for each checkpoint run that has jobs other than builds (the Android, iPhone, web and server ones), against the Free plan's 60 a month; how Expo counts each of those jobs is unverified until the first app's run pages show it. A build started through Expo's connector counts too, and is asked first. If the rules list has Expo's free plan (15 per platform a month, then a wait until the next month), keep within it and say so. Going past it is a money question for the user, never planned in silently. How the month's builds are laid out is below, under "Expo's builds, month by month".

Write the basis next to the estimate in the plan file: allowances or measured, which figures, which dates.

### Expo's builds, month by month

Expo's free builds are the account's, not the app's: every app on the user's Expo account shares the same 15 iPhone and 15 Android builds a month, and a failed build counts too, since Expo doesn't say it doesn't (D-49; `skills/build-relay/SKILL.md`, section 5, "Expo's builds"). So the plan spends them with care:
1. **Start from what's left.** Before laying out the builds, read this month's count for the whole account, as the build relay says (its section 5), and take off what other apps under way in the same home have booked this month. With no count yet, ask for it the same way; the plan can still be shown, with "not counted yet" in its basis.
2. **Give each build its month,** by the day it's booked: the first test builds at the end of P1, each checkpoint's slot, the store-ready step and each store send. Months turn on the 1st in UTC; Expo doesn't say in which time zone, so a build that waits for the 1st is booked from the 2nd.
3. **Book the expensive ones where they count.** The store builds (one per platform per send, and one spare for a send again after a rejection) and the iPhone builds at the checkpoints where the user tries on an iPhone are booked first. Only then the Android builds, the spares and the phone-flow runs. Where the user chose to skip the iPhone build when it isn't needed (`skills/checkpoint/SKILL.md`, section 6), a checkpoint that changes no native code counts no iPhone build.
4. **Keep 3 of each in hand.** Leave the month's last 3 builds per platform unplanned, for a fix the user needs or a build Expo started on its own fingerprint. A month that would use them waits.
5. **Spread what doesn't fit.** If a month would go past what's left, first plan the iPhone skip where the checkpoint skill allows it (asked as below), then move the checkpoint whose builds don't fit to the first review-window slot from the 2nd of the next month. Say it in the plan, one line for each ("C3 waits for Jan 2: December's free iPhone builds are used up"), and move the dates that follow it. Never squeeze a checkpoint in by dropping its spare.
6. **Ask before the plan goes past the allowance.** If the plan can only keep its dates by going past the free builds, that's the plan's money question (section 8), asked before approval, with the free way first:
   > December's free iPhone builds would run out before your second check. Waiting for January moves your finish from Dec 18 to Jan 4.
   > • Wait for January *(recommended: it costs nothing)*
   > • Skip iPhone builds when they aren't needed
   > • I'll upgrade Expo (Starter is $19 a month)
   The second only for an app with another way to try a checkpoint (the checkpoint skill's section 6); a yes to it is recorded in the project's decisions as that skill's choice ("iPhone builds at checkpoints: only when something native changed"), so it isn't asked again. The third is the user's to do on Expo's website, never done for them; a paid build is never planned until they say they've upgraded, and the plan says which builds come from Expo's plan.

In plan.json the estimate's expoBuilds gives the total, the count it started from and each month's builds, and each checkpoint gives its own (section 10).

## 6. The user's tasks, worked back

Everything the user does themselves gets a task with a do-by date, worked back from when the build needs it (lesson 13). Usual ones:
- **U-expo-link:** Expo's project for the app, made on Expo's website from the phone's browser, linked to the app's home, with the base directory set (`skills/name-and-home/SKILL.md`, section 8). About 5 minutes. The Expo account itself comes from the one-time setup (D-85); for the user's first app, Expo first asks to connect their GitHub (setup step 4, "Connections"), a minute or so more. Needed at the end of P1, for the first test builds.
- **U-apple-entry,** for an app on iPhone, on the private path: on Apple's websites from the phone's browser, register the app's identifier, make the app's entry on App Store Connect with its TestFlight group (`skills/launch-prep/SKILL.md`, section 2a), and send the screenshot with its Apple ID. About 15 minutes. Needed at the end of P1. **U-launch** replaces it on the Expo Launch path: launching the app once at launch.expo.dev with its home and Sign in with Apple (section 2a too). Expo Launch takes only a public home: if the app's home is private, the plan uses the private path, and if setup step 9 put no key on Expo, that step comes first.
- **U-ios-signing,** for an app on iPhone, on the private path: "Set up iPhone signing for <app> (one sitting at a computer)". The user runs Expo's tool once for this app, signs in to Apple in it, and lets Expo make the app's certificate and profile (`skills/setup-assistant/SKILL.md`, step 9, "Each app's first iPhone signing"). A cloud build can't make an app's first iPhone certificate, even with Apple's key on Expo, so every app gets this task, not only the first. About 20 minutes. Its do-by is before the app's first iPhone build: needed at the end of P1, with P1.B's needsUser naming it. Untested: whether Expo's website can give an existing certificate to a new app instead.
- **U-first-install:** tap Approve on Expo for the first iPhone test version, then install it from TestFlight, and the Android one from its link (`skills/checkpoint/SKILL.md`, section 7). About 10 minutes. Needed for C1.
- **One task per skipped sweep question** that the build needs, with closedBy set to the question's id, so the page counts it done when the answer is recorded (lesson 30). For example U-recipes-key, closedBy K-recipes. A skipped support address is U-support, closedBy Q-support, needed at the end of P1: the starter's check before the first test version refuses an app without one (D-51).
- **U-store-entries:** the rest of the store entries on Apple's and Google's websites, from the phone's browser, with every answer prepared to paste, one Copy button each (brief F12): Apple's listing on the entry U-apple-entry made, and Google's app in Play Console.
- **Approving the privacy policy** and any other legal text Claude drafts (U-privacy). Both stores need the policy at a public link: the app's own /privacy page on Expo Hosting, unless the user has a website and wants it there (`skills/launch-prep/SKILL.md`, section 2c).
- **U-pages,** for every store app: the privacy and support pages live, with the user's Approve tap on Expo for the pages piece's "[release-server]" commit (section 4), from the phone's browser (`skills/launch-prep/SKILL.md`, section 2c). About 5 minutes. Needed in the launch phase, after U-privacy and the pages piece, and before the store-ready piece. A web app's pages go live with the site, so it gets no task of its own.
- **U-lawyer,** only when a rule in the rules list says **Ask a lawyer** (health data, children, people's money, or a law the rules check couldn't tell reaches the app): an optional talk with a lawyer about those rules, with the rules list's pages to hand. Its text says it's the user's choice. Needed at the start of the launch phase, before the privacy policy is approved. Claude never says the app meets a law, and never asks the user to certify or sign anything.
- **U-google-key:** Google's upload key for Expo, made on Google's websites and added on Expo's website, from the phone's browser (`skills/launch-prep/SKILL.md`, section 2b). Needed for the first Android store version. Making it on a phone is untried: the first time is a phone test.
- **U-server,** for every store app, since its privacy and support pages live on Expo Hosting (U-pages), and for a phone app with server code that holds a key or with the launch kit's landing page: choosing the server's address name on Expo's website, once (section 4). Needed before the first checkpoint whose commit says "[server]", or otherwise before the app's first "[release-server]" commit (launch preparation, sections 2c and 6).
- **Payments set up through a provider's connection** (`skills/app-services/SKILL.md`, sections 5a and 5b), for an app that charges with RevenueCat or, on the web, a payment provider. Each is the user's own, with Where / Do / You'll see:
  - **U-pay-account:** when the provider is on the account list (`skills/question-sweep/accounts-list.md`), only the consent tap that connects it, and any check the provider wants for a new app, with no sign-up. Otherwise the provider's account and its own checks (identity, business, bank, payout and tax details, typed by the user only; Claude never asks for them), then the consent tap that connects it. About 20 minutes, more if the provider reviews the business. Needed at the start of the phase whose pieces set up payments, because Claude makes the products through the connection; closedBy A-pay when the sweep skipped it.
  - **U-pay-products:** say yes to the products and prices Claude will make, each one named, in the sandbox; then, at launch, the same for the live ones (launch preparation). About 5 minutes each time. Needed before the payments piece, and again before the site or store version goes live.
  - **U-pay-store-keys,** with RevenueCat: Apple's In-App Purchase key and Google's service account file uploaded on RevenueCat's dashboard. About 20 minutes. Needed before the first checkpoint that tries a purchase.
  - **U-pay-server,** only with a server route: the server key (for Stripe a restricted one) and the webhook endpoint made on the provider's dashboard, the key and the signing secret typed into Expo as Sensitive (`skills/keys/SKILL.md`, row 2). About 15 minutes. Needed before the first checkpoint that tries a purchase; the live ones come at launch (row 4).
  - **U-pay-stripe-app,** only with RevenueCat Web Billing: RevenueCat's Stripe app installed on the user's Stripe account. About 5 minutes. Needed with U-pay-store-keys.
  - **U-pay-reconnect,** with Stripe: connect it again, 13 days after each connection, while the build or the app's upkeep still needs it. About 2 minutes. Its next one is added when it's done (app services, section 5a).
  - **U-domain,** only when the sweep chose the site's own address (Q-domain): buy the domain, start Expo's paid plan (a money question, asked first), and add the three records at the domain seller. About 30 minutes, then up to a day for the records to take. Needed at the start of the launch phase, so the address works before "Put it live".
  - **U-terms:** approve the terms of sale and the refund policy Claude drafts, like U-privacy. Needed at the start of the launch phase.
- **U-testers, Google's 12 testers,** when the rules list has Google's tester rule: "Send your testers the invitation", for 12 people opted in for 14 days in a row, then a review of usually 7 days or less. It carries Google's tester rule. The task's do-by is the day the first closed test version is ready, and the plan says the earliest Play launch: that day plus 14 days, plus up to 7. Claude drafts the invitation; the user sends it. Finding the people is a task of its own, started earlier, at the sweep: **U-tester-list,** "Ask 15 people to be your Google testers", already recorded there with its own do-by (`skills/question-sweep/SKILL.md`, section 3a); the plan keeps it as it is, unless it falls after U-testers' do-by: then the plan brings it forward to that day, since the people are needed before the invitation goes out. Launch preparation's tester plan checks the list about a week before the closed test (`skills/launch-prep/SKILL.md`, section 5).

Each task, as the status page reads it: `{id, text, doBy, minutes, neededFor, needed, closedBy}`. id is U- and a word; text is plain words ("Add the recipe key"); neededFor names what waits in the user's words, never a piece id; minutes is honest.

**needed** ties the task to the moment the build needs it: `{ "phase": "<phase id>", "at": "start" | "end" }`, the start or the end of one of the plan's phases. Builds often run ahead of plan, so the status page shows "Needed at the start of <phase>" with the planned do-by and an updated day that keeps the same distance from that moment as the phases move. Set it for every task: a task needed for a checkpoint is needed at the end of the checkpoint's phase; a task a phase's first pieces wait on is needed at its start.

**The do-by date:** the last review-window day that leaves the task's minutes plus an hour before the build needs it. If even the first window is too late, the do-by is the first window's day and the pieces that need it move after it (section 5, step 2). With "any time" as the window, use 9 am on the day before. Never set two hours of tasks on one evening if they can be spread; if they can't, say so.

Showing these tasks to the user is the status page's job (`skills/status-page/SKILL.md`); this skill only writes them.

## 7. Checkpoints

One per phase that ends with one, as `{id, phase, after, needsUser, date, from, to, try, builds}`:
- **date, from, to:** the booked slot, in the user's time zone, from the review window.
- **after:** the pieces whose work it shows. **needsUser:** for C1, U-first-install.
- **try:** the three or four things the user tries, in their words ("open Today and cook the first recipe").
- **builds:** the Expo builds it's planned to start, `{ "ios": 1, "android": 0 }` (0 for a quick update or a skipped iPhone build), and **waitsFor**, a date, when it was moved to the next month for want of builds (section 5, "Expo's builds, month by month"); leave waitsFor out otherwise.

The checkpoint skill (`skills/checkpoint/SKILL.md`) runs each one: the test version on the phone or a web link, the phone-flow tests, the screenshot design review and the retrospective.

## 8. Showing the plan (screen 12)

Save the plan first (section 10, without "approved"), and run the plan's rules check on it (`node launchwright/scripts/check-plan-rules.mjs`, section 10a); fix the plan until it passes, never the rules list or the script. Then one message, on one phone screen:

> Here's Usewell's plan. Its core job: see what to cook tonight from food that's about to go off.
> • In version 1: use-first list, 15-minute recipes, adding food, the evening reminder, sign-in, Plus
> • Later: family sharing, barcodes, meal plans, the web
> • Ready Tue Nov 24: about 2 nights of building
> • Your checks: Fri Nov 20 and Mon Nov 23, 7 pm
> • About 45 hours of building, mostly on the top model
> • 5 small tasks for you, the first two Thursday evening
>
> • Approve the plan *(recommended)*
> • Change something
> • Show my tasks

- **"Show my tasks":** each task on a line with its do-by day and minutes, then the same three options without this one.
- **A proposed cut** (section 3) goes on the Later line with its reason in a few words ("barcodes: the core job doesn't need them").
- **"Change something":** ask what, in one question with likely options ("Fewer features in version 1", "Different check times", "Something else"). Change the plan, lay it out again (section 5) and show it again. A change to what version 1 does, a date or a check time is the user's; the pieces, the workers and the order are yours.
- **Expo's builds:** when a checkpoint waits for the next month, or a month leaves 3 or fewer builds on a platform, add one line after the checks ("• Your check on Jan 2 waits for January's free iPhone builds"). Otherwise say nothing about them.
- **Money:** if the plan goes past a free limit (section 5), that's its own question before approval, with the free way first. For Expo's builds, the question is in section 5, "Expo's builds, month by month". Never buy anything, or plan a paid build, without the user's yes.

## 9. Approval, and the baseline

When the user taps "Approve the plan":
1. Write the approved date (YYYY-MM-DD, the user's time zone) in the plan file, and the plan's own words.
2. Run the plan's rules check once more (section 10a); it must pass before the plan is saved as approved. Then save the baseline with the kit's status script: its rebaseline command, given the project's plan file. It refuses a plan without phases that each have an id, a name, a start and an end date; fix the plan, never the script.
3. Under "Decided by the user" in the project's decisions: "Plan approved", the date, the finish, the checks. What you chose yourself (workers, the order, the allowances) goes under "To review".
4. Commit and push to the working branch, as the project's AGENTS.md says.
5. Say one line, then hand over to the build relay, which records the first phase and the mode and starts the first pieces:
   > Approved. Ready Tue Nov 24. I'm starting now.

**Changing the baseline later.** Only at a stop (a checkpoint, or a question that's the user's), and only with their OK:
> The recipe key came 2 days late, so the finish moves from Tue Nov 24 to Thu Nov 26.
> • OK, new date *(recommended)*
> • Leave something out instead
Then change the plan, run rebaseline again (it keeps the old baseline in its history), and add a line under "Changes to the baseline" in the plan's notes: what changed, the stop, the date.

## 10. What the plan files hold

**The plan's notes** (the project's plan.md) keep the kit's headings: Version 1, Phases and pieces, Workers, Time and usage (with the basis), Checkpoints, The user's tasks, Changes to the baseline. Plain words; the user may read it.

**The plan's data** (the project's plan.json), read by the status script, the status page and the build relay (`skills/build-relay/brief.md` lists the per-piece fields it reads):

```json
{
  "project": "Usewell",
  "approved": null,
  "workers": 3,
  "preset": "balanced",
  "version1": { "coreJob": "…", "includes": ["…"], "later": [ { "idea": "…", "from": "you" } ] },
  "estimate": { "buildHours": 45, "byModel": { "top, medium": 33, "top, high": 6, "light, medium": 6 }, "basis": "…", "expoBuilds": { "ios": 6, "android": 6, "left": { "ios": 11, "android": 13, "read": "2026-11-18", "from": "expo" }, "byMonth": { "2026-11": { "ios": 4, "android": 3 }, "2026-12": { "ios": 2, "android": 3 } } } },
  "baseline": { "finish": "2026-11-24", "phases": [ { "id": "P1", "name": "Foundations", "start": "2026-11-18", "end": "2026-11-19" } ] },
  "libraries": [ { "name": "…", "for": "…", "pieces": ["P2.1"] } ],
  "notApplicable": [ { "id": "R-apple-push", "text": "Apple's push notification rule", "why": "The app sends no notifications" } ],
  "pieces": [ { "id": "P1.1", "title": "…", "phase": "P1", "role": "builder", "inputs": [], "files": ["app/"], "mockup": [], "doneWhen": "…", "reviewedBy": "P1.R", "needsUser": [], "needsKey": false, "foundation": true, "hours": 2, "carries": [ { "id": "R-apple-delete", "text": "People can delete their account in the app (Apple)" } ] },
              { "id": "P1.A", "title": "Store audit before the first builds", "phase": "P1", "role": "reviewer", "audit": "first-build", "inputs": ["P1.R"], "files": ["project/audits/", "project/findings.md", "project/rules.md", "project/plan.json"], "doneWhen": "…", "hours": 1.5, "carries": [ … ] } ],
  "checkpoints": [ { "id": "C1", "phase": "P2", "after": ["P2.R"], "needsUser": ["U-first-install"], "date": "2026-11-20", "from": "19:00", "to": "21:00", "try": ["…"], "builds": { "ios": 1, "android": 0 }, "carries": [ … ] } ],
  "userTasks": [ { "id": "U-expo-link", "text": "…", "doBy": "2026-11-19", "minutes": 5, "neededFor": "…", "needed": { "phase": "P1", "at": "end" }, "closedBy": null, "carries": [ … ] } ]
}
```

- Ids match the status script's: letters, digits, dot, dash or underscore, up to 41 characters. Dates are YYYY-MM-DD.
- version1 holds the core job in one line, what's in, and the Later list (section 3). Each Later idea is in the suggester's own words, and its from is who suggested it: you, reviewer, design-review, rules-check, plan or market-check. The status script's later command adds ideas mid-build without changing this file. A piece that builds a Later idea, after version 1 is out, carries `"later": "<the idea>"`.
- estimate.expoBuilds.left is this month's count for the whole Expo account when the plan was made (what's left per platform, the day it was read, and where: expo or usage-page), and byMonth the builds booked in each UTC month; no month's builds go past what was left, less the 3 kept in hand, unless the user chose to pay (section 5).
- Every id in inputs, reviewedBy, needsUser and after exists in the plan or the sweep's file. Check this before showing the plan; a missing id is the plan's mistake.
- mockup lists the saved screen files a piece builds (section 4), each one a file in mockup/approved/ (made by the mockup skill); leave it out, or empty, for a piece that builds no screen.
- carries, on a piece, a checkpoint or a task of the user's, and notApplicable at the top: section 10a. audit marks a store audit's piece: "first-build" or "store-send".
- model and effort appear on a piece only when it overrides the preset.

## 10a. Every rule and finding has its place in the plan

So nothing found is forgotten (D-61), every rule in the rules list (`project/rules.md`) and every open finding in the findings file (`project/findings.md`) has at least one place in plan.json, written as its id and its one line, copied word for word from the list it's in:

- **carries,** on the piece that builds or fixes it, the checkpoint that checks it, the store audit or launch step that checks or does it, or the task of the user's that does or decides it: `"carries": [ { "id": "R-apple-delete", "text": "People can delete their account in the app (Apple)" } ]`. A rule can have several places (the piece that builds account deletion, and the checkpoint that tries it). A rule only the design review checks is carried by the checkpoints. The brief of each piece shows what it carries, word for word (`skills/build-relay/brief.md`).
- **notApplicable,** at the top of the plan, for a rule that doesn't apply to this app, listed once with why in a few words: every row of the rules list's "Other rules checked", and any rule an audit finds doesn't apply. It's never also carried somewhere, and never asked about again unless the app changes.

**Findings.** What a store audit, a design review or a checkpoint finds that the build must act on is a finding in the findings file, under "Open": `### F-<where it came from>-<n> · <one line>` (F-P1.A-2 from an audit, F-C1-3 from checkpoint C1's design review or the user's feedback there), then **Result:** (not met, not yet testable, a defect, or feedback), **Rule:** the rule's id when it's about one, and **From:** where and when. A store audit writes its own findings and their places, in the same commit (`skills/rules-check/SKILL.md`, section 10). A checkpoint's must-fix items (the "Must fix" list in its review.md) and the points of the user's or testers' feedback that need a fix (its feedback.md; `skills/checkpoint/SKILL.md`, sections 4 and 8) become findings once the checkpoint's report or the user's answer is in, and only then, since the checkpoint's own push must pass this check: the relay starts a short `rules.places.<n>` piece (below), which writes each one with its id and gives it its place, carried by its fix piece. The checkpoint never writes the findings file itself. After launch, a watch's bug or crash and a store's point that needs a fix become findings the same way, once the user opens the project: F-UF-<n> from the live feedback watch, F-AR-<n> from Apple's review and F-GP-<n> from Google's (`skills/after-launch/SKILL.md`, section 5). When it's fixed, or the user has decided it, it moves to "Closed" with how and the date, always by a `rules.places.<n>` piece: once the piece that fixes it reports with its checks passed ("fixed by P3.4, Dec 4"), or with the user's words for one they decided. A fix piece never has the findings file in its files, so fixes run side by side; the `rules.places` pieces run one at a time, and the one that closes a gate's findings runs before the piece the gate holds. A closed finding needs no place, and may keep the one it had.

**The check.** The plan's rules check reads the three files and refuses, naming each problem, when a rule or an open finding has no place, when an id in the plan isn't in the rules list or the findings file, when a one line isn't the list's word for word, or when a rule not applicable has no reason, is listed twice or is also carried:
```
node launchwright/scripts/check-plan-rules.mjs
node launchwright/scripts/check-plan-rules.mjs --gate first-build
node launchwright/scripts/check-plan-rules.mjs --gate store-send
node launchwright/scripts/check-plan-rules.mjs --piece <id>
```
It runs before the plan is shown (section 8) and approved (section 9), whenever the plan changes, and before every build: the relay runs it before it starts a piece that builds, and that piece runs it before its build commit (`skills/build-relay/SKILL.md`, section 3). A missing one stops it, as a missing input id does: it's the plan's mistake, fixed in the plan. With `--gate`, it also refuses until that gate's audit has written its results and nothing it holds is open (`skills/rules-check/SKILL.md`, section 10). `--piece` prints what a piece carries, each rule with its own words from the list, for the brief.

**The `rules.places` piece** (`rules.places.<n>`: rules.places.1, rules.places.2, …; role builder; its files plan.json and the findings file) is how the relay gets the plan fixed, since the coordinator edits no files: it writes a checkpoint's findings and their places (the fix pieces that carry them), and after launch a watch's or a store's, moves a finding to "Closed" once its fix piece has reported with its checks passed, or one the user decided with their words, or adds the fix piece their answer asks for, and gives every rule its place in a plan made before this rule (with the store audit before the first builds, if the first test builds haven't run yet). It's done when the plan's rules check passes.

## 11. What the plan never does

- Add a feature the description and decisions don't ask for, or drop one without the user's yes.
- Leave a rule or an open finding without its place, or let the first test builds or a store send start while the plan's rules check refuses (section 10a).
- Plan a Later idea into version 1, or a piece for one before version 1 is out (section 3). A screen the approved mockup lacks is planned only when the description, a decision or the rules list needs it.
- Plan a step that's the user's as if Claude did it: paying, store submissions (TestFlight uploads included), production keys, deploying to production, messages to real people, legal or privacy text, installing software. It plans the preparation, and the user's tap, as a task.
- Plan a build through Expo's connector without the user's yes when it can cost, or plan any step on a computer or in a terminal but U-ios-signing, each iPhone app's one sitting at a computer (setup step 9).
- Plan Expo builds past the account's free ones without the user's yes, count them for one app as if it had the account to itself, or buy anything for the user.
- Promise a date or a share of the user's plan it can't support. Allowances are called allowances.
- Ask the user about the workers, the order of the pieces or the allowances. Those are decided and listed under "To review".
