# Dry run: the build plan for Usewell

A dry run of the build-plan skill on the walkthrough's sample app, done on Nov 18, 2026, straight after the question sweep's own dry run (`skills/question-sweep/examples/usewell.md`). The app and its recipe service are made up, as in the walkthrough. The user's time zone is Chicago, and the sweep ended on Wednesday evening, Nov 18. Lines starting with `>` are what Claude shows the user; the user's replies are in plain text.

The plan file below was checked the way a real one would be: the kit's status script took it as the baseline, and the kit's status page showed its phases, finish and tasks (section 8 of this file).

**Updated Dec 2, 2026** to the skill as it is now, beside the question sweep's dry run of the same day: the store audit before the first builds (P1.A) and before the send (P4.A, D-60), the privacy and support pages (P4.4, U-pages, D-55), each rule's place in the plan (carries and notApplicable, D-61), Expo's builds counted from what's left on the account (D-49), RevenueCat for Plus with its tasks, and U-tester-list from the sweep (D-57). The rest is as planned on Nov 18; the dates weren't moved.

## 1. What Claude read first (skill section 2)

- **The description:** version 1 is the use-first list, 15-minute recipes, adding food by typing or a receipt, and a reminder the evening before; money is free with Plus. Later: sharing with family, barcodes, weekly meal plans, the web. Runs on iPhone and Android.
- **The decisions:** the core job, see what to cook tonight; sign in with Apple and Google; receipts read on the phone; Plus at $2.99 a month, through RevenueCat; the US only; the user's usual email as the support address; no crash reports in version 1; family and friends as Google's testers. "To review": the reminder's default time, the recipes' language.
- **The sweep's file:** thirteen entries, none "waiting". K-recipes (the recipe service's key) was skipped and holds up recipes. A-pay, the RevenueCat account, is made. R-window: weekday evenings. The sweep recorded U-tester-list, do-by Wed Dec 2 (the plan brings it forward to Nov 24, below).
- **The rules list** (`skills/rules-check/examples/usewell.md`): R-google-testers ("Who acts: the plan"), R-expo-free ("Who acts: the plan"), and the rules that add work to the build: account deletion (sign-in), the subscription wording and Manage Plus, the privacy policy and its link in Settings, the camera permission message, the reminder permission. Its 14 rules that change something and its 7 other rules each get their place (section 10a).
- **Expo's builds:** 15 per platform left this month on the user's Expo account, read on Nov 18 (no other app on the account).
- **The findings file:** none yet.
- **The mockup:** nine screens (welcome, today, recipe, cooked, item, kitchen, add, remind, plus), saved one file per screen in mockup/approved/ (made by the mockup skill) when it was approved; the main flow is Today, then a recipe, then "I cooked it".
- **The kit's settings:** type expo; timeZone America/Chicago; reviewWindow `{"label": "Weekday evenings, 7 to 9 pm", "days": ["mon","tue","wed","thu","fri"], "from": "19:00", "to": "21:00"}`.
- **Measured figures:** none. It's this project's first build, so every time is an allowance.

## 2. Version 1 (skill section 3)

**Core job:** see what to cook tonight from food that's about to go off.

**In:** Today (use these first); 15-minute recipes from what you have; I cooked it; adding food by typing or by a receipt read on the phone; your kitchen and each item; the reminder the evening before; sign in with Apple and Google, with deleting your account (a store rule once people sign in); Plus at $2.99 a month through the stores, set up with RevenueCat; Settings with the privacy link and Manage Plus, and the privacy and support pages (store rules).

**Later:** sharing with family, barcodes, weekly meal plans, the web version, all from the description's "Later", in the user's words. Everything in "What version 1 does" serves the core job, so no cut was proposed, and nothing was added that the description and decisions don't ask for.

It's small enough: 25 pieces, ready in under a week. No smaller version was proposed.

## 3. The pieces (skill section 4)

| Piece | What | Inputs | Waits for the user | Role, model | Hours |
| --- | --- | --- | --- | --- | --- |
| P1.1 | The app shell, the theme, navigation to all nine screens (foundation) | none | | builder, preset | 2 |
| P1.2 | The food kept on the phone, sorted by what to use first (foundation) | none | | builder, preset | 2 |
| P1.3 | Shared helpers: dates, US units, empty and error states (foundation) | P1.1 | | builder, preset | 1 |
| P1.L | Libraries: every library the plan lists, added with Expo's installer and recorded in the rules list (foundation) | P1.1 | | builder, preset | 0.5 |
| P1.R | Review of the foundations | P1.1 to P1.3, P1.L | | reviewer, preset | 1 |
| P1.A | The store audit before the first builds | P1.R | | reviewer, preset | 1.5 |
| P1.B | The first test builds, iPhone and Android, to prove signing early | P1.A | U-expo-link, U-apple-entry, U-ios-signing | builder, preset | 0.5 |
| P2.1 | Today: use these first | P1.R | | builder, preset | 2 |
| P2.2 | Recipes from the recipe service, through the app's own server code, which holds the key | P1.R | K-recipes | builder, preset; needs a key | 3 |
| P2.3 | I cooked it | P2.1, P2.2 | | builder, preset | 1 |
| P2.4 | Adding food, by typing or a receipt read on the phone | P1.R | | builder, preset | 3 |
| P2.5 | Phone-flow tests for the main flow | P2.3, P2.4 | | builder, light, medium | 2 |
| P2.R | Review of the main flow | P2.1 to P2.5 | | reviewer, preset | 1.5 |
| P3.1 | Sign-in, and deleting your account | P1.R | | builder, preset | 3 |
| P3.2 | Your kitchen, and each item | P1.R | | builder, preset | 2 |
| P3.3 | The reminder the evening before | P1.R | | builder, preset | 1 |
| P3.4 | Plus, through the stores, set up with RevenueCat, with the wording the stores require | P3.1 | U-pay-products | builder, preset | 3 |
| P3.5 | Settings, and phone-flow tests for the rest | P3.1 to P3.4 | | builder, light, medium | 2 |
| P3.R | Review of the rest of version 1 | P3.1 to P3.5 | | reviewer, preset | 1.5 |
| P4.1 | Store answers to paste, and the privacy policy draft | P2.R, P3.R | | builder, preset | 2 |
| P4.2 | The tester plan and the invitation | P3.R | | builder, light, medium | 1 |
| P4.R | Review of the store answers, the privacy draft and the tester plan | P4.1, P4.2 | | reviewer, preset | 1 |
| P4.4 | The privacy and support pages, and the privacy item in Settings | P3.5, P4.R | U-privacy, U-server | builder, preset | 1 |
| P4.A | The store audit before the send | P4.R, P4.4 | C2 | reviewer, preset | 2 |
| P4.3 | The store-ready test versions, for the user's tap to send | P4.A | C2, U-privacy, U-store-entries, U-google-key, U-pages | builder, preset | 1 |

- **Foundations first:** the three P1 pieces hold the shell, the data and every shared helper, so the parallel pieces after them never write their own (lesson 4).
- **Screens start from the approved mockup:** each screen piece names its saved screens (mockup in plan.json), so it translates them with the theme P1.1 sets instead of drawing them again. Settings has no screen in the mockup (the rules list adds it), and plus.html and welcome.html don't draw Manage Plus, the stores' subscription wording or deleting your account, which the rules list requires. So P3.5, P3.4 and P3.1 make those plainly in the design guide's style and list them for C2: the description, the decisions and the rules list win for behaviour and required wording, the mockup for looks.
- **No two side-by-side pieces share a file:** P3.4 changes the account code P3.1 makes, so it takes P3.1 as an input.
- **The recipe key is secret.** Spoonbase is made up; here it's treated as a service whose key is secret, so P2.2 includes the small server code that holds it (keys skill, section 3, row 2), and the key goes in two places: Usewell's keys environment for the build, and Expo for the server code. Until open point O1 is settled, the user also starts P2.2's session (keys skill, section 6), so P2.2 is laid out like a user task.
- **The first test builds come at the end of P1** (P1.B), not at C1: they prove the app's signing two days early (the skill, section 4). The user set up Apple's key in setup step 9 (the private path) and has an Android phone, so it isn't an iPhone-first plan. A cloud build can't make an app's first iPhone certificate, so Usewell gets its own sitting at a computer first (U-ios-signing).
- **Every phase has its review,** P4 included: the store answers and the privacy draft are checked before the user is asked to approve them.
- **Two store audits** (the skill, section 4): P1.A checks the app against every rule before its first upload, and P1.B waits for it; P4.A checks the version that will be sent, with the pages in it, once C2 has passed cleanly, and P4.3 waits for it. Each carries the rules it checks, so its brief shows them word for word.
- **The privacy and support pages** are P4.4's: they need the approved policy (U-privacy, at C2) and the server's address name (U-server), and its "[release-server]" commit waits for the user's Approve tap (U-pages) before P4.3.
- **Plus is set up with RevenueCat** (app services, section 5a): P3.4 makes the products through RevenueCat's connection once the user has said yes to them (U-pay-products), and the store keys on RevenueCat's dashboard (U-pay-store-keys) come before C2, where Plus is first tried.
- **P3's pieces don't wait for checkpoint C1.** None of them builds on the main flow's feedback, so they run while recipes wait for the key.
- **The balanced preset** (`skills/build-relay/SKILL.md`, section 7) gives builders top at medium and reviewers top at high. The two test pieces and the tester plan name light at medium, as the preset allows for tests.

## 4. Workers and the layout (skill section 5)

**Workers: 3,** the default: no earlier build here waited at a usage limit, and the user hasn't said their Claude plan is Pro. Decided under the go-ahead rule and listed under "To review".

The pieces laid out from approval (Wed Nov 18, 9 pm), each allowance plus a quarter, three at a time, in Chicago time:

| When | What runs |
| --- | --- |
| Wed 9 pm to Thu 2 am | P1.1 and P1.2, then P1.3 and the libraries (P1.L), then the review P1.R |
| Thu 2 am to 9 am | The store audit P1.A, beside P2.1 and P2.4; then P3.1, P3.2 and P3.3 |
| Thu 9 am to 7:30 pm | Nothing can run: recipes wait for the key, Plus for the user's yes to its products, the first test builds for the user's tasks, and everything else for those |
| Thu 7 pm | From the phone: the user adds the recipe key in its two places and starts the recipes session (U-recipes-key), makes Usewell's project on Expo and links it (U-expo-link), makes Usewell's entry on App Store Connect with its TestFlight group (U-apple-entry), picks the server's address name on Expo (U-server) and says yes to Plus's products (U-pay-products); then, at a computer, sets up Usewell's iPhone signing (U-ios-signing) |
| Thu 8 pm | P1.B: the rules check at its gate, the iPhone permission check, the package check and "the app really runs" pass, it writes first-builds.md, and one commit starts the first test builds on Expo |
| Thu 8 pm to Fri 5:30 am | P2.2 (recipes), P2.3, P2.5, then the review P2.R; beside them P3.4 (Plus), P3.5, then the review P3.R |
| Fri 4 am to 9:30 am | P4.2 (the tester plan) and P4.1 (store answers and the privacy draft), then the review P4.R |
| Fri 7 pm | The user taps Approve on Expo for the first iPhone version and installs both from TestFlight and the link (U-first-install), and uploads Plus's store keys on RevenueCat (U-pay-store-keys), just before C1 |
| **Fri Nov 20, 7 to 9 pm** | **Checkpoint C1:** the main flow on the phone. Its fixes run that night |
| **Mon Nov 23, 7 to 9 pm** | **Checkpoint C2:** all of version 1. The user approves the privacy policy and makes the store entries |
| Mon night | C2's fixes (the one night the skill allows), then the privacy and support pages (P4.4) and the store audit before the send (P4.A) |
| **Tue Nov 24, 7 pm** | The user taps Approve on Expo for the pages (U-pages); then P4.3: the store-ready test versions. **The finish** |

- **C1** could have gone in Friday morning's slot by its two-hour allowance, but the window is weekday evenings, so it's Friday at 7 pm.
- **C2's work was ready on Friday too,** but one checkpoint goes in each slot and C2 comes in a later one, so C1's fixes land first. The weekend isn't in the window, so it's Monday.
- **The phases,** back to back, each ending at its checkpoint: P1 Foundations Nov 18 to 19; P2 The main flow Nov 19 to 20; P3 The rest of version 1 Nov 20 to 23; P4 Store-ready Nov 23 to 24. The finish: Tue Nov 24.

**The time estimate:** about two nights of building (Wednesday and Thursday), plus one night of fixes after each check, and the store-ready step on Tuesday evening. Ready Tue Nov 24, with two evening checks.

**The usage estimate:** 41 hours of allowances, plus a quarter: about 51 thread-hours. By model: about 34 on the top model at medium, 11 at high (the reviews and the two store audits), 6 on the light model. There's no measured figure yet and a thread can't read the plan's meter, so the user is told the hours, and the first checkpoint asks for the optional Usage screenshot (`skills/build-relay/SKILL.md`, section 8).

**Expo's builds:** 6 per platform, all in November: the first test builds, C1 and a spare, C2 and a spare, and the store-ready step. The iPhone test versions are store-signed builds for TestFlight, counted the same way. Android gets a build at each checkpoint, not a quick update, because P2.4's receipt reading and P3.1's and P3.4's sign-in and purchases add native code. R-expo-free says 15 a month per platform for the whole account, and 15 were left on Nov 18; 6 is within the 12 the plan may use with 3 kept in hand, so it fits, and the plan says so.

## 5. The user's tasks (skill section 6)

| Task | Do by | Minutes | Needed for | How the date was worked back |
| --- | --- | --- | --- | --- |
| U-recipes-key: add the recipe key in its two places, and start the recipes session (closedBy K-recipes) | Thu Nov 19 | 10 | recipes | Recipes could start Thu 2 am; no window before that, so the first window, Thursday, and recipes move after it |
| U-expo-link: Usewell's project on Expo, linked to its home | Thu Nov 19 | 5 | the first test builds | Needed at the end of P1 (Thu 2 am); no window before it, so the first window, Thursday, and P1.B moves after it |
| U-apple-entry: Usewell's entry on App Store Connect, its TestFlight group, and its Apple ID | Thu Nov 19 | 15 | the first test builds | The same |
| U-ios-signing: set up iPhone signing for Usewell (one sitting at a computer) | Thu Nov 19 | 20 | the first iPhone test build | The same; at a computer, after the phone tasks |
| U-server: the server's address name on Expo | Thu Nov 19 | 5 | your first try on the phone | C1's commit puts the recipe server on its preview link; Thursday's window is the last before C1's builds |
| U-pay-products: say yes to Plus's products and prices, which Claude makes on RevenueCat in the sandbox | Thu Nov 19 | 5 | Plus | P3.4 could start Thu 6 am; no window before that, so the first window, Thursday, and P3.4 moves after it |
| U-first-install: approve and install the first test versions | Fri Nov 20 | 10 | your first try on the phone | The first builds finish after Thursday's window; Friday's is the last before C1 |
| U-pay-store-keys: Apple's In-App Purchase key and Google's service account file, uploaded on RevenueCat's dashboard | Fri Nov 20 | 20 | trying Plus at C2 | Needed before C2; Monday's evening already holds the check and 55 minutes, so it's spread to Friday's |
| U-privacy: approve the privacy policy | Mon Nov 23 | 10 | the store-ready versions | Drafted Fri morning; needed Tue early; Monday's window is the last before |
| U-store-entries: the rest of the store entries, pasting the answers | Mon Nov 23 | 30 | the store-ready versions | The same |
| U-google-key: Google's upload key, added on Expo | Mon Nov 23 | 15 | the first Android store version | The same |
| U-pages: tap Approve on Expo to put the privacy and support pages live | Tue Nov 24 | 5 | the store-ready versions | P4.4's release commit is Monday night; Tuesday's window is the first after it, and P4.3 moves after it |
| U-testers: send your testers the invitation | Tue Nov 24 | 30 | launching on Google Play | The closed test version is ready Tue Nov 24. 14 days takes it to Dec 8, and Google's review of up to 7 days to about Dec 15, the earliest Play launch |
| U-tester-list: ask 15 people to be your Google testers | Tue Nov 24 | 30 | launching on Google Play | The sweep recorded it for Wed Dec 2, but the invitation goes out Nov 24 (U-testers), so the plan brings it forward to that day: the people are needed before the invitation |

Monday evening holds the check and 55 minutes of tasks, under the two hours the skill allows; Thursday holds an hour, 20 minutes of it at a computer (U-ios-signing, the only task not on the phone); Friday 30 minutes before the check; Tuesday 35. Showing these to the user is the status page's job.

## 6. The conversation

> Here's Usewell's plan. Its core job: see what to cook tonight from food that's about to go off.
> • In version 1: use-first list, 15-minute recipes, adding food, the evening reminder, sign-in, Plus
> • Later: family sharing, barcodes, meal plans, the web
> • Ready Tue Nov 24: about 2 nights of building
> • Your checks: Fri Nov 20 and Mon Nov 23, 7 pm
> • About 51 hours of building, mostly on the top model
> • 14 small tasks for you, all on your phone but one; six on Thursday evening
>
> • Approve the plan *(recommended)*
> • Change something
> • Show my tasks

Show my tasks

> Your 14 tasks, all on your phone but one:
> • Now, by Nov 24 · ask people to be your Google testers: the invitation goes out that day, and Google Play can launch about Dec 15
> • Thu Nov 19 · the recipe key, Expo's project, Apple's entry, the server's name, Plus's products · 40 min
> • Thu Nov 19 · Usewell's iPhone signing, at a computer · 20 min
> • Fri Nov 20 · approve and install the first test versions, Plus's store keys · 30 min
> • Mon Nov 23 · the privacy policy, the store entries, Google's key · 55 min
> • Tue Nov 24 · put the privacy and support pages live, send your testers the invitation · 35 min
>
> • Approve the plan *(recommended)*
> • Change something

Approve the plan

> Approved. Ready Tue Nov 24. I'm starting now.

Then the build relay took over: it records phase P1 and the mode "running", and starts P1.1 and P1.2.

## 7. What was saved (skill sections 9 and 10)

- **The plan's notes** (the project's plan.md), under the kit's headings: version 1 and what waits (section 2 above), the phases and pieces (section 3), workers: 3 and why, time and usage with the basis "allowances; first build in this project", the two checkpoints, the fourteen tasks, and "Changes to the baseline: none yet".
- **The decisions,** under "Decided by the user": "Plan approved, Nov 18, 2026: ready Tue Nov 24, checks Fri Nov 20 and Mon Nov 23". Under "To review": workers 3; the allowances; P3 running before checkpoint C1.
- **The baseline:** the kit's status script's rebaseline command with the plan file, which wrote status/baseline.json.
- **The plan's data** (the project's plan.json):

```json
{
  "project": "Usewell",
  "approved": "2026-11-18",
  "workers": 3,
  "preset": "balanced",
  "version1": {
    "coreJob": "See what to cook tonight from food that's about to go off",
    "includes": ["Today: use these first", "15-minute recipes from what you have", "I cooked it", "Add food by typing or by scanning a receipt on the phone", "Your kitchen and each item", "A reminder the evening before", "Sign in with Apple and Google, and deleting your account", "Plus, $2.99 a month, through the stores"],
    "later": [{ "idea": "Sharing with family", "from": "you" }, { "idea": "Barcodes", "from": "you" }, { "idea": "Weekly meal plans", "from": "you" }, { "idea": "The web version", "from": "you" }]
  },
  "estimate": {
    "buildHours": 51,
    "byModel": { "top, medium": 34, "top, high": 11, "light, medium": 6 },
    "basis": "Allowances (small 1, medium 2, large 3 thread-hours; reviews 1 to 1.5, store audits 1.5 and 2), plus a quarter for fix tries: 41 hours of allowances. No measured figures yet: first build in this project.",
    "expoBuilds": { "ios": 6, "android": 6, "left": { "ios": 15, "android": 15, "read": "2026-11-18", "from": "expo" }, "byMonth": { "2026-11": { "ios": 6, "android": 6 } } }
  },
  "notApplicable": [
    {"id": "R-apple-ai", "text": "Apple: sharing personal data with outside AI needs clear disclosure and permission", "why": "Receipts are read on the phone; nothing goes to an AI service"},
    {"id": "R-apple-paylinks", "text": "Apple: links to other ways of paying are allowed on the US storefront", "why": "Usewell uses only in-app purchase"},
    {"id": "R-apple-age", "text": "Apple: answer the age rating questions honestly", "why": "A store form filled in with the store answers; nothing in the app"},
    {"id": "R-apple-siwa-kr", "text": "Apple: Sign in with Apple's server notifications are required for developers based in South Korea", "why": "The user is in the US"},
    {"id": "R-google-verify", "text": "Google: Android developer verification", "why": "Google registers an app sold only on Google Play itself"},
    {"id": "R-google-subdiscount", "text": "Google: subscriptions with student or other eligibility discounts must explain who qualifies", "why": "Plus has no such discount"},
    {"id": "R-spoonbase-terms", "text": "Spoonbase: terms of use, price page, privacy page", "why": "Spoonbase is made up for the sample app"}
  ],
  "baseline": {
    "finish": "2026-11-24",
    "phases": [
      { "id": "P1", "name": "Foundations", "start": "2026-11-18", "end": "2026-11-19" },
      { "id": "P2", "name": "The main flow", "start": "2026-11-19", "end": "2026-11-20" },
      { "id": "P3", "name": "The rest of version 1", "start": "2026-11-20", "end": "2026-11-23" },
      { "id": "P4", "name": "Store-ready", "start": "2026-11-23", "end": "2026-11-24" }
    ]
  },
  "libraries": [
    { "name": "expo-apple-authentication", "for": "Sign in with Apple", "pieces": ["P3.1"] },
    { "name": "@react-native-google-signin/google-signin", "for": "Sign in with Google", "pieces": ["P3.1"] },
    { "name": "react-native-purchases", "for": "Plus, through RevenueCat", "pieces": ["P3.4"] },
    { "name": "expo-notifications", "for": "The reminder the evening before", "pieces": ["P3.3"] },
    { "name": "expo-camera", "for": "Taking a photo of a receipt", "pieces": ["P2.4"] }
  ],
  "pieces": [
    { "id": "P1.1", "title": "The app shell from the Expo starter, the design guide's theme, and navigation to all nine screens", "phase": "P1", "role": "builder", "inputs": [], "files": ["app/"], "doneWhen": "The starter's checks pass; the theme file is set from the design guide (npm run design); every screen opens from the navigation in the web build at phone size", "reviewedBy": "P1.R", "needsUser": [], "needsKey": false, "foundation": true, "hours": 2, "carries": [{"id": "R-expo-versions", "text": "The Expo version meets both stores' minimums (Expo, Apple and Google)"}] },
    { "id": "P1.2", "title": "The food the app keeps on the phone, sorted by what to use first", "phase": "P1", "role": "builder", "inputs": [], "files": ["app/data/"], "doneWhen": "Its tests pass: adding, using up and the use-first order", "reviewedBy": "P1.R", "needsUser": [], "needsKey": false, "foundation": true, "hours": 2 },
    { "id": "P1.3", "title": "Shared helpers: dates, US units, empty and error states", "phase": "P1", "role": "builder", "inputs": ["P1.1"], "files": ["app/shared/"], "doneWhen": "Its tests pass", "reviewedBy": "P1.R", "needsUser": [], "needsKey": false, "foundation": true, "hours": 1 },
    { "id": "P1.L", "title": "Libraries: every library in the plan's list, added with npx expo install, each checked against the rule for libraries and recorded in the rules list", "phase": "P1", "role": "builder", "inputs": ["P1.1"], "files": ["app/package.json", "app/package-lock.json", "project/rules.md"], "doneWhen": "Each library in the plan's list is in package.json at a version at least 48 hours old that fits the app's Expo version (CI=1 npx expo install --check passes), and each is recorded in the rules list; the starter's checks pass", "reviewedBy": "P1.R", "needsUser": [], "needsKey": false, "foundation": true, "hours": 0.5 },
    { "id": "P1.R", "title": "Review of the foundations", "phase": "P1", "role": "reviewer", "inputs": ["P1.1", "P1.2", "P1.3", "P1.L"], "files": ["app/"], "doneWhen": "Findings fixed or listed", "reviewedBy": null, "needsUser": [], "needsKey": false, "foundation": false, "hours": 1 },
    { "id": "P1.A", "title": "Store audit before the first builds", "phase": "P1", "role": "reviewer", "audit": "first-build", "inputs": ["P1.R"], "files": ["project/audits/", "project/findings.md", "project/rules.md", "project/plan.json"], "doneWhen": "Every rule has its result in project/audits/P1.A.md; each not met is a finding with its fix piece in P1.B's inputs, or a decision of the user's", "reviewedBy": null, "needsUser": [], "needsKey": false, "foundation": false, "hours": 1.5, "carries": [{"id": "R-apple-iap", "text": "Plus is bought with Apple's in-app purchase (Apple)"}, {"id": "R-apple-subs", "text": "What a subscription must give and say (Apple)"}, {"id": "R-google-billing", "text": "Plus is bought with Google Play's billing (Google)"}, {"id": "R-google-subs", "text": "Subscription terms, and cancelling from the app (Google)"}, {"id": "R-both-privacy", "text": "A privacy policy, and the stores' privacy answers (Apple and Google)"}, {"id": "R-apple-camera", "text": "Asking for the camera (Apple)"}, {"id": "R-apple-notify", "text": "The reminder can't be required (Apple)"}, {"id": "R-apple-delete", "text": "Deleting an account in the app (Apple), added after the sweep"}, {"id": "R-google-delete", "text": "Deleting an account in the app and from a web page (Google), added after the sweep"}, {"id": "R-apple-login", "text": "Sign in with Google needs a private option too (Apple), added after the sweep"}, {"id": "R-expo-versions", "text": "The Expo version meets both stores' minimums (Expo, Apple and Google)"}] },
    { "id": "P1.B", "title": "The first test builds, iPhone and Android, to prove signing early", "phase": "P1", "role": "builder", "inputs": ["P1.A"], "files": ["app/app.json", "project/checkpoints/first-builds.md"], "doneWhen": "The plan's rules check passes at --gate first-build; the iPhone permission check passes, with any missing reason written into app.json; CI=1 npx expo install --check passes and the app really runs (node launchwright/scripts/app-runs.mjs) passes, or no commit is made; first-builds.md names the builds and each platform's runtime version; then one commit with the checkpoint and TestFlight words is pushed; nothing else changes", "reviewedBy": null, "needsUser": ["U-expo-link", "U-apple-entry", "U-ios-signing"], "needsKey": false, "foundation": false, "hours": 0.5, "carries": [{"id": "R-expo-free", "text": "What Expo's free plan covers (Expo)"}] },
    { "id": "P2.1", "title": "Today: use these first", "phase": "P2", "role": "builder", "inputs": ["P1.R"], "files": ["app/screens/today/"], "mockup": ["mockup/approved/today.html"], "doneWhen": "Its tests pass; the screen matches the mockup at phone size", "reviewedBy": "P2.R", "needsUser": [], "needsKey": false, "foundation": false, "hours": 2 },
    { "id": "P2.2", "title": "Recipes from the recipe service: 15 minutes or less, from what you have, through the app's own server code, which holds the key", "phase": "P2", "role": "builder", "inputs": ["P1.R"], "files": ["app/screens/recipe/", "app/services/recipes/", "app/api/recipes/"], "mockup": ["mockup/approved/recipe.html"], "doneWhen": "Its tests pass, with the service's real answers for three foods", "reviewedBy": "P2.R", "needsUser": ["K-recipes"], "needsKey": true, "foundation": false, "hours": 3 },
    { "id": "P2.3", "title": "I cooked it: using food up", "phase": "P2", "role": "builder", "inputs": ["P2.1", "P2.2"], "files": ["app/screens/cooked/"], "mockup": ["mockup/approved/cooked.html"], "doneWhen": "Its tests pass; Today updates after cooking", "reviewedBy": "P2.R", "needsUser": [], "needsKey": false, "foundation": false, "hours": 1 },
    { "id": "P2.4", "title": "Adding food, by typing or by scanning a receipt on the phone", "phase": "P2", "role": "builder", "inputs": ["P1.R"], "files": ["app/screens/add/", "app/services/receipts/"], "mockup": ["mockup/approved/add.html"], "doneWhen": "Its tests pass, with three sample receipts", "reviewedBy": "P2.R", "needsUser": [], "needsKey": false, "foundation": false, "hours": 3, "carries": [{"id": "R-apple-camera", "text": "Asking for the camera (Apple)"}] },
    { "id": "P2.5", "title": "Phone-flow tests for the main flow", "phase": "P2", "role": "builder", "model": "light", "effort": "medium", "inputs": ["P2.3", "P2.4"], "files": ["app/flows/main/"], "doneWhen": "The flow tests pass on the web build at phone size", "reviewedBy": "P2.R", "needsUser": [], "needsKey": false, "foundation": false, "hours": 2 },
    { "id": "P2.R", "title": "Review of the main flow", "phase": "P2", "role": "reviewer", "inputs": ["P2.1", "P2.2", "P2.3", "P2.4", "P2.5"], "files": ["app/"], "doneWhen": "Findings fixed or listed", "reviewedBy": null, "needsUser": [], "needsKey": false, "foundation": false, "hours": 1.5 },
    { "id": "P3.1", "title": "Sign in with Apple and Google, and deleting your account in Settings", "phase": "P3", "role": "builder", "inputs": ["P1.R"], "files": ["app/screens/welcome/", "app/services/account/"], "mockup": ["mockup/approved/welcome.html"], "doneWhen": "Its tests pass; deleting an account removes its data", "reviewedBy": "P3.R", "needsUser": [], "needsKey": false, "foundation": false, "hours": 3, "carries": [{"id": "R-apple-delete", "text": "Deleting an account in the app (Apple), added after the sweep"}, {"id": "R-google-delete", "text": "Deleting an account in the app and from a web page (Google), added after the sweep"}, {"id": "R-apple-login", "text": "Sign in with Google needs a private option too (Apple), added after the sweep"}] },
    { "id": "P3.2", "title": "Your kitchen, and each item", "phase": "P3", "role": "builder", "inputs": ["P1.R"], "files": ["app/screens/kitchen/", "app/screens/item/"], "mockup": ["mockup/approved/kitchen.html", "mockup/approved/item.html"], "doneWhen": "Its tests pass; both screens match the mockup", "reviewedBy": "P3.R", "needsUser": [], "needsKey": false, "foundation": false, "hours": 2 },
    { "id": "P3.3", "title": "The reminder the evening before", "phase": "P3", "role": "builder", "inputs": ["P1.R"], "files": ["app/screens/remind/", "app/services/reminders/"], "mockup": ["mockup/approved/remind.html"], "doneWhen": "Its tests pass; the phone asks permission the first time only", "reviewedBy": "P3.R", "needsUser": [], "needsKey": false, "foundation": false, "hours": 1, "carries": [{"id": "R-apple-notify", "text": "The reminder can't be required (Apple)"}] },
    { "id": "P3.4", "title": "Plus, $2.99 a month through the stores, set up with RevenueCat, with the wording the stores require and Manage Plus", "phase": "P3", "role": "builder", "inputs": ["P3.1"], "files": ["app/screens/plus/", "app/services/purchases/"], "mockup": ["mockup/approved/plus.html"], "doneWhen": "Its tests pass; the Plus screen shows price, renewal and cancelling as the rules list says; the products are on RevenueCat in the sandbox", "reviewedBy": "P3.R", "needsUser": ["U-pay-products"], "needsKey": false, "foundation": false, "hours": 3, "carries": [{"id": "R-apple-iap", "text": "Plus is bought with Apple's in-app purchase (Apple)"}, {"id": "R-apple-subs", "text": "What a subscription must give and say (Apple)"}, {"id": "R-google-billing", "text": "Plus is bought with Google Play's billing (Google)"}, {"id": "R-google-subs", "text": "Subscription terms, and cancelling from the app (Google)"}] },
    { "id": "P3.5", "title": "Settings, and phone-flow tests for the rest", "phase": "P3", "role": "builder", "model": "light", "effort": "medium", "inputs": ["P3.1", "P3.2", "P3.3", "P3.4"], "files": ["app/screens/settings/", "app/flows/rest/"], "doneWhen": "The flow tests pass on the web build at phone size", "reviewedBy": "P3.R", "needsUser": [], "needsKey": false, "foundation": false, "hours": 2 },
    { "id": "P3.R", "title": "Review of the rest of version 1", "phase": "P3", "role": "reviewer", "inputs": ["P3.1", "P3.2", "P3.3", "P3.4", "P3.5"], "files": ["app/"], "doneWhen": "Findings fixed or listed", "reviewedBy": null, "needsUser": [], "needsKey": false, "foundation": false, "hours": 1.5 },
    { "id": "P4.1", "title": "Store answers ready to paste, and the privacy policy draft", "phase": "P4", "role": "builder", "inputs": ["P2.R", "P3.R"], "files": ["project/store/"], "doneWhen": "Every store answer and the privacy draft exist, each checked against the rules list", "reviewedBy": "P4.R", "needsUser": [], "needsKey": false, "foundation": false, "hours": 2, "carries": [{"id": "R-both-privacy", "text": "A privacy policy, and the stores' privacy answers (Apple and Google)"}, {"id": "R-google-delete", "text": "Deleting an account in the app and from a web page (Google), added after the sweep"}, {"id": "R-apple-review", "text": "A way in for Apple's reviewer (Apple), added after the sweep"}] },
    { "id": "P4.2", "title": "The tester plan and the invitation for the user to send", "phase": "P4", "role": "builder", "model": "light", "effort": "medium", "inputs": ["P3.R"], "files": ["project/store/testers.md"], "doneWhen": "The plan has its dates; the invitation is drafted", "reviewedBy": "P4.R", "needsUser": [], "needsKey": false, "foundation": false, "hours": 1, "carries": [{"id": "R-google-testers", "text": "12 testers for 14 days before launch (Google)"}] },
    { "id": "P4.R", "title": "Review of the store answers, the privacy draft and the tester plan", "phase": "P4", "role": "reviewer", "inputs": ["P4.1", "P4.2"], "files": ["project/store/"], "doneWhen": "Findings fixed or listed; every answer matches the app and the rules list", "reviewedBy": null, "needsUser": [], "needsKey": false, "foundation": false, "hours": 1 },
    { "id": "P4.4", "title": "The privacy and support pages, and the Privacy policy item in Settings", "phase": "P4", "role": "builder", "inputs": ["P3.5", "P4.R"], "files": ["app/src/app/privacy.web.tsx", "app/src/app/privacy.tsx", "app/src/app/support.web.tsx", "app/src/app/support.tsx", "app/screens/settings/"], "doneWhen": "In the web build at phone size, /privacy shows the approved policy word for word under Privacy policy and the app's name, and /support shows the name, what it does, the support address, how to delete an account and a link to /privacy; on a phone both open Today; Settings has Privacy policy, which opens the production address with /privacy; then the release-server commit, after the send check and the rules check", "reviewedBy": "P4.A", "needsUser": ["U-privacy", "U-server"], "needsKey": false, "foundation": false, "hours": 1, "carries": [{"id": "R-both-privacy", "text": "A privacy policy, and the stores' privacy answers (Apple and Google)"}, {"id": "R-google-delete", "text": "Deleting an account in the app and from a web page (Google), added after the sweep"}] },
    { "id": "P4.A", "title": "Store audit before the send", "phase": "P4", "role": "reviewer", "audit": "store-send", "inputs": ["P4.R", "P4.4"], "files": ["project/audits/", "project/findings.md", "project/rules.md", "project/plan.json"], "doneWhen": "Every rule has its result in project/audits/P4.A.md; each not met or not yet testable is a finding with its fix piece in P4.3's inputs, or a decision of the user's", "reviewedBy": null, "needsUser": ["C2"], "needsKey": false, "foundation": false, "hours": 2, "carries": [{"id": "R-google-testers", "text": "12 testers for 14 days before launch (Google)"}, {"id": "R-both-privacy", "text": "A privacy policy, and the stores' privacy answers (Apple and Google)"}, {"id": "R-google-delete", "text": "Deleting an account in the app and from a web page (Google), added after the sweep"}, {"id": "R-apple-review", "text": "A way in for Apple's reviewer (Apple), added after the sweep"}] },
    { "id": "P4.3", "title": "The store-ready test versions, ready for the user's tap to send to the stores' test tracks", "phase": "P4", "role": "builder", "inputs": ["P4.A"], "files": ["app/app.json", "app/eas.json"], "doneWhen": "The plan's rules check passes at --gate store-send; both test versions build on Expo; nothing is sent to a store", "reviewedBy": null, "needsUser": ["C2", "U-privacy", "U-store-entries", "U-google-key", "U-pages"], "needsKey": false, "foundation": false, "hours": 1, "carries": [{"id": "R-expo-free", "text": "What Expo's free plan covers (Expo)"}] }
  ],
  "checkpoints": [
    { "id": "C1", "phase": "P2", "after": ["P2.R"], "needsUser": ["U-first-install", "U-server"], "date": "2026-11-20", "from": "19:00", "to": "21:00", "try": ["Open Today and see what to use first", "Open a recipe and cook it", "Add food by typing, then by a receipt"], "builds": { "ios": 1, "android": 1 }, "carries": [{"id": "R-apple-camera", "text": "Asking for the camera (Apple)"}] },
    { "id": "C2", "phase": "P3", "after": ["P3.R"], "needsUser": [], "date": "2026-11-23", "from": "19:00", "to": "21:00", "try": ["Sign in with Apple or Google", "Look through your kitchen and set the reminder", "Open Plus and Settings"], "builds": { "ios": 1, "android": 1 }, "carries": [{"id": "R-apple-login", "text": "Sign in with Google needs a private option too (Apple), added after the sweep"}, {"id": "R-apple-delete", "text": "Deleting an account in the app (Apple), added after the sweep"}, {"id": "R-apple-notify", "text": "The reminder can't be required (Apple)"}, {"id": "R-apple-subs", "text": "What a subscription must give and say (Apple)"}, {"id": "R-google-subs", "text": "Subscription terms, and cancelling from the app (Google)"}] }
  ],
  "userTasks": [
    { "id": "U-recipes-key", "text": "Add the recipe service's key to Usewell's keys environment and to Expo, then start the recipes part of the build", "doBy": "2026-11-19", "minutes": 10, "neededFor": "recipes", "needed": { "phase": "P2", "at": "start" }, "closedBy": "K-recipes" },
    { "id": "U-expo-link", "text": "Make Usewell's project on Expo's website and link it to Usewell's home, from your phone", "doBy": "2026-11-19", "minutes": 5, "neededFor": "the first test builds", "needed": { "phase": "P1", "at": "end" }, "closedBy": null },
    { "id": "U-apple-entry", "text": "Make Usewell's entry on App Store Connect with its TestFlight group, and send me its Apple ID", "doBy": "2026-11-19", "minutes": 15, "neededFor": "the first test builds", "needed": { "phase": "P1", "at": "end" }, "closedBy": null },
    { "id": "U-ios-signing", "text": "Set up iPhone signing for Usewell (one sitting at a computer)", "doBy": "2026-11-19", "minutes": 20, "neededFor": "the first iPhone test build", "needed": { "phase": "P1", "at": "end" }, "closedBy": null },
    { "id": "U-server", "text": "Pick the address name for Usewell's recipe server on Expo's website", "doBy": "2026-11-19", "minutes": 5, "neededFor": "your first try on the phone, Fri Nov 20", "needed": { "phase": "P2", "at": "end" }, "closedBy": null },
    { "id": "U-pay-products", "text": "Say yes to Plus's products and prices, which I then make on RevenueCat in the sandbox", "doBy": "2026-11-19", "minutes": 5, "neededFor": "Plus", "needed": { "phase": "P3", "at": "start" }, "closedBy": null },
    { "id": "U-first-install", "text": "Tap Approve on Expo for the first iPhone test version, then install it from TestFlight, and the Android one from its link", "doBy": "2026-11-20", "minutes": 10, "neededFor": "your first try on the phone, Fri Nov 20", "needed": { "phase": "P2", "at": "end" }, "closedBy": null },
    { "id": "U-pay-store-keys", "text": "Upload Apple's In-App Purchase key and Google's service account file on RevenueCat's dashboard, following the steps I send", "doBy": "2026-11-20", "minutes": 20, "neededFor": "trying Plus at your check on Mon Nov 23", "needed": { "phase": "P3", "at": "end" }, "closedBy": null },
    { "id": "U-privacy", "text": "Read and approve Usewell's privacy policy", "doBy": "2026-11-23", "minutes": 10, "neededFor": "the store-ready versions", "needed": { "phase": "P4", "at": "start" }, "closedBy": null },
    { "id": "U-store-entries", "text": "Finish Usewell's entries on Apple's and Google's store websites, pasting the answers I prepared", "doBy": "2026-11-23", "minutes": 30, "neededFor": "the store-ready versions", "needed": { "phase": "P4", "at": "start" }, "closedBy": null },
    { "id": "U-google-key", "text": "Make Google's upload key and add it on Expo's website, following the steps I send", "doBy": "2026-11-23", "minutes": 15, "neededFor": "the first Android store version", "needed": { "phase": "P4", "at": "start" }, "closedBy": null },
    { "id": "U-pages", "text": "Tap Approve on Expo's website to put Usewell's privacy and support pages live", "doBy": "2026-11-24", "minutes": 5, "neededFor": "the store-ready versions", "needed": { "phase": "P4", "at": "end" }, "closedBy": null },
    { "id": "U-testers", "text": "Send your testers the invitation I drafted", "doBy": "2026-11-24", "minutes": 30, "neededFor": "launching on Google Play, earliest about Dec 15", "needed": { "phase": "P4", "at": "end" }, "closedBy": null, "carries": [{"id": "R-google-testers", "text": "12 testers for 14 days before launch (Google)"}] },
    { "id": "U-tester-list", "text": "Ask 15 people to be your Google testers", "doBy": "2026-11-24", "minutes": 30, "neededFor": "Google Play's launch", "needed": { "phase": "P4", "at": "end" }, "closedBy": null }
  ]
}
```

## 8. Checked against the skill

- **The status script took the plan:** in a copy of the kit's project template with this plan.json and these settings, `node scripts/status.mjs rebaseline project/plan.json --no-push --root <copy>` wrote status/baseline.json, and `node scripts/render-status.mjs --root <copy>` showed "Planned Nov 24 · On plan", the four phases with their dates, and the tasks under "Coming up for you" with their do-by days, minutes and what each is needed for.
- **Every rule has its place:** the plan's rules check, run on this plan.json with the rules check's dry-run list as project/rules.md and no findings file, found no problem (the kit's own test of that check runs it on this file, in both versions). The 14 rules that change something are carried by the pieces that build them, the checkpoints that try them, the two store audits, the store answers, the tester plan and U-testers; R-expo-free by the two pieces that start builds; the 7 other rules are under notApplicable.
- **Every id resolves:** each piece's inputs, reviewedBy and needsUser, and each checkpoint's after and needsUser, name a piece, a checkpoint, a user task, or an id in the sweep's file (K-recipes). U-recipes-key is closedBy K-recipes, so the page counts it done when that answer is recorded (lesson 30).
- **Every field the relay reads** (`skills/build-relay/brief.md`) is on every piece; workers and preset are at the top.
- **Phases are back to back,** each ending at its checkpoint, and the finish is the last phase's end.
- **The checkpoints are in the review window,** weekday evenings 7 to 9 pm, one per slot, C2 in a later slot than C1.
- **Only the recipe work waited** on the skipped key; P3's pieces kept going.
- **The estimate says what it rests on:** allowances, no measured figures, and the meter checked at the first look. Expo's builds fit what was left of the account's 15 per platform, with 3 kept in hand.
- **Nothing that's the user's was planned as Claude's:** the store entries, the privacy policy, the TestFlight and store uploads, putting the pages live, Plus's store keys, sending to the stores and inviting testers are the user's tasks or taps. Only Usewell's iPhone signing is at a computer (U-ios-signing).
- **The plan message** fits one phone screen: six lines and three options, the recommended one first.
