---
name: launch-prep
description: Gets a finished app ready for the App Store and Google Play, and sends it only after the user's own tap. Use in the plan's launch phase, about three weeks before launch for Google's tester plan, and when the user asks "how do I get it in the stores?" about an app Launchwright is building; a first message about publishing an idea goes to the front door (launchwright). Prepares every store answer on a page with a copy button per field, the privacy policy and support pages live at a free address, the store screenshots, the tester plan with its do-by date, and the one-time store steps, re-runs the rules check, and holds the store versions at an Approve tap on Expo's website that only the user can give. For a web app, it does the same for putting the site live.
---

# Launch preparation

The last stretch: the app works, and now it has to get into the stores. Launchwright does everything that can be prepared, and the user does what's theirs: making the app's entry on each store's website, approving their own text, recruiting Google's testers, and the tap that sends the app (brief F12; spec screens 16 and 17, section 10, open point O5).

Follow the front door's phone and voice rules (`skills/launchwright/SKILL.md`, section 4) in every message, and its section 5 on what's always the user's. As there, every line the user sees is written below as a quoted line; adapt the words to the moment, keep the shape.

In a project, this skill lives in the kit: read this file at launchwright/skills/launch-prep/SKILL.md, and run the scripts from the repo's top folder, as the kit's AGENTS.md shows. What Apple's, Google's and Expo's pages say about each step, with sources and dates, is `sources.md` in this skill's folder. `make-answers.mjs`, beside it, builds the store answers page; `examples/usewell-listing.md` is a filled-in answers file.

## The rules

1. **Prepare everything; send nothing.** Claude never submits, never sends a version to a store, never releases one, and never puts a web app live. The guard refuses each of those (spec section 2.3). The one way a version reaches a store is a run on Expo that waits for the user's Approve tap (section 6).
2. **Never say it's live** or "submitted" until the store says so: "uploaded" is what Expo did, "in review" and "live" are what Apple and Google say. When unsure, ask the user for a screenshot of the store's page.
3. **The user's text stays theirs.** Prices, the privacy policy and any legal text are drafts until the user approves them. Once approved, they're recorded (section 3) and never changed without asking again.
4. **Every fact comes from a page read for this launch.** The rules check reads every source again first (section 1). `sources.md` says where things are and what they said on its date; the page read today wins.
5. **Nothing costs money without a yes,** each time, with the free way alongside (the front door, section 5). The stores' own fees are the user's, paid at setup.

## 1. When it opens

| When | What |
| --- | --- |
| **The tester plan's day,** about three weeks before launch (the plan's U-testers task), for an app on Android when the user's Google account is a personal one made after Nov 13, 2023 | Section 5: the closed test with 12 testers |
| **The plan's launch phase** (its store answers piece, usually P4.1) | Sections 2 to 4: the rules check again, the one-time store steps, the store answers and screenshots (screen 16) |
| **The privacy policy is approved** (U-privacy) | Section 2c: the privacy and support pages, live before the first store send |
| **The store-ready piece** (usually the last one) | Section 6: the store versions, held at the Approve tap (screen 17) |
| **The user asks** ("how do I get it in the stores?") | Say where launch stands, in three lines, and what's next |

**First, the rules check again.** At the start of the launch phase, run the rules check's before-launch round (`skills/rules-check/SKILL.md`, section 7) as its own piece, before the store answers piece. It reads the stores' design and quality pages and the laws again too, and flags what changed since the last read. Its one line goes into screen 16. A rule that changed and needs the build goes into the plan before the store-ready piece; one that's the user's is a blocking question.

**Then, the store audit before the send.** Once the store answers are written and the version's last checkpoint has passed cleanly, a fresh reviewer checks the version that will be sent against every rule in the rules list and the stores' guidelines, read that day: its screens, words, settings, permissions, privacy answers, account deletion, sign-in, payments and age rating (`skills/rules-check/SKILL.md`, section 10; the plan's P4.A). Each rule gets a result, each "not met" a fix piece or a question for the user, and the store-ready piece sends nothing until none is open. Its result reaches the user before screen 17, as that section says: only what changes something for them.

**So the order is:** the rules read again; the store answers and the one-time store steps (section 2), with the privacy policy approved and then its pages live (section 2c); the version's last checkpoint passed cleanly; the store audit; then the store-ready piece: its checks, the plan's rules check at the send's gate, the count of Expo's builds, and the store versions held at the user's Approve tap (section 6). A web app goes the same way, with no store steps or builds to count: its payment checks, if it takes payments, then "Put it live" (section 6, "A web app").

## 2. The one-time store steps

Each new app needs these once, before its first store version. Every one is on a website, from the phone's browser: none needs a computer or a terminal. Check which are done (the project's decisions and questions files, and the status script's show command). Each one not done is a task of the user's, recorded with the status script's ask command at the do-by level, with a do-by date worked back from the piece that needs it (`skills/build-plan/SKILL.md`, section 6). The plan usually has them; add any it doesn't have the same way, and say so in the report.

**Chrome first, by the front door's rule** (`skills/launchwright/SKILL.md`, section 4, "Chrome first, where it's connected"), for every store step in this skill: sections 2, 3, 5 and 6. Where Claude in Chrome is connected, Claude opens the page on developer.apple.com, App Store Connect, Play Console or expo.dev in the user's Chrome, does the clicks, and fills in what the kit holds: the app's name, its identifier, the SKU, the TestFlight group's name, and each store answer the user approved (the listing's text and pictures), field by field, saving each of those pages as it goes. Making the app's identifier and its entry on each store (Register, Create) acts in the user's account, so ask once first, with "Make them in my Chrome" as the yes, as the name-and-home skill does for a repository. Play Console's "Create app" page also has policy and export-law boxes: the user ticks those before Claude presses Create. It also asks "Free or paid", and Google doesn't let a free app become paid later, so name that choice and the decisions file's answer in the ask. For Google's upload key (section 2b), Expo's guide makes a Google Cloud project and invites a service account into Play Console with Admin rights: name both in the same ask, as a cloud project made in their name and as giving one more account access. Claude may fill in Play Console's invite; the user taps Invite (the front door's list). Making the service account's key, and anything else whose result shows a credential, is the user's tap (the front door's list). The review sign-in's password (App Store Connect's App Review Information, Play Console's App access) is typed by the user, and Claude doesn't read those fields, then or on any later visit.

**The store pictures** are made in the cloud session, so Claude in Chrome may not be able to pick them as files on the user's computer. Uploading them is the user's step unless Claude can reach the files: give a Where / Do / You'll see to download each picture from the app's home on GitHub first, then the upload on the store's page.

**Declaration pages are the user's.** Export compliance, content rating, data safety, ads, the app's audience, and any other page where the store asks the developer to declare something: Claude opens the form and gives, for each question, the approved answer and its reason in one line; the user makes every selection and every save. Saving each page as it goes doesn't apply to these pages.

The user's own taps, every time: signing in and codes; any agreement, policy or terms box; every selection and save on a declaration page; making, downloading or uploading Google's upload key (section 2b); adding testers' emails and rolling out a release (section 5); the Approve tap on Expo, "Submit for Review", sending a release for review, and "Apply for production" (section 6). Then say which tab and which tap, in one line. Without Chrome, the steps below are unchanged.

| Task | Who | What |
| --- | --- | --- |
| **U-apple-entry:** Apple's entry for the app, its TestFlight group and its Apple ID, early in the build (or **U-launch** on the Expo Launch path) | The user, from the phone's browser | Section 2a |
| **U-store-entries:** the rest of each store's entry | The user, from the phone's browser | Section 3's answers, pasted in. Apple: the version's page on the entry U-apple-entry made. Google: Play Console, Create app, then the Dashboard's setup tasks |
| **U-privacy:** approve the privacy policy, and the prices if the app charges | The user | Drafted from the description, the sweep's answers and the rules list (its laws included), in the app's own words. It's the user's text to approve, never a statement that the app meets a law |
| **U-google-key:** Google's upload key on Expo | The user, from the phone's browser | Section 2b |
| **U-pages:** the privacy and support pages live, before the first store send | The user's Approve tap on Expo, from the phone's browser | Section 2c. For a phone app, U-server comes first (the server's address name on Expo, `skills/build-plan/SKILL.md`, section 6), so every store app needs it now, not only one with server code or a landing page |

Apple's signing was set up once, at setup step 9 (Apple's key on Expo, or Expo Launch), and Android's signing key was made on Expo's servers at the app's first Android build (unverified until the first app's first Android build shows it; if that build stopped at signing, setup step 9's fallback applies). So there are no store credentials to make now, and no first store build on a computer: the store versions are built and sent by the workflows in section 6.

When Apple's entry exists (section 2a, step 2), ask for its Apple ID (a number, not a secret) with a screenshot:
> One number I need from Apple's site, so Expo knows where to send your app.
> **Where:** App Store Connect on the web, Apps, then your app.
> **Do:** tap App Information on the left, under General.
> **You'll see:** "Apple ID" under General Information, a long number. Send me a screenshot.

In Chrome, read the Apple ID from that page yourself, with no screenshot.

Claude writes it into the app's Expo settings file, in the submit profile's iOS part, as the app's App Store Connect id, and commits it.

**The workflows are in place.** The kit puts the send-to-stores workflows, the TestFlight test-version workflow and the server release workflow (a phone app) or the release workflow (a web app) in the project's Expo workflows folder at setup. If they aren't there (a project set up before they existed), the kit update that adds them is a change the user accepts on GitHub (spec, open point O7): say so in the report, and the coordinator asks the user.

**Production keys** for the app's services (payments, email) go in at launch too, by the user, straight into the service or Expo's production environment (`skills/keys/SKILL.md`, row 4). Bring each up one at a time, through the keys skill.

### 2a. Apple's entry for the app, and its TestFlight group (U-apple-entry)

The build plan books this before the app's first test builds, because the iPhone test versions go to TestFlight, and an upload needs the app's entry on App Store Connect and its Apple ID in the app's Expo settings (`sources.md`, "Sending to Apple"). Three short steps, one at a time, each checked by a screenshot. First tell the user the app's identifier (its bundle ID in the app's settings file), which they type exactly.

1. **The app's identifier on Apple's site**, so the entry can pick it:
   > **Where:** developer.apple.com in your phone's browser, signed in, then Account, then Certificates, Identifiers & Profiles, then Identifiers.
   > **Do:** tap the add button, pick App IDs, then Continue twice. Type <Name> as the description, pick Explicit App ID, and type <the identifier> as the Bundle ID. Tap Continue, then Register.
   > **You'll see:** <the identifier> in the list.
2. **The entry:**
   > **Where:** appstoreconnect.apple.com in your phone's browser, then Apps.
   > **Do:** tap the add button, then New App. Pick iOS, type <Name>, pick your language, pick <the identifier>, type <the SKU> as the SKU, and choose Full Access. Tap Create.
   > **You'll see:** <Name>'s page. Then send me its Apple ID screenshot, as above.

   The name typed here is the one the user chose (the decisions file); Apple may say it's taken, and then it's a question for the user, never a change made quietly.
3. **The TestFlight group:**
   > **Where:** the same page, the TestFlight tab.
   > **Do:** tap the add button next to Internal Testing, name the group Launchwright, and tap Create. Then tap Invite Testers, tick yourself, and tap Add.
   > **You'll see:** the Launchwright group with you in it.

   The workflow sends each test version to the group by that name, so it must be exactly Launchwright.

Then Claude writes the Apple ID into the app's Expo settings file (the submit profile's iOS part, as ascAppId) and commits it. Apple's key from setup step 9 does the uploads. Expo's pages read on Nov 24 describe assigning the key to an app only with Expo's command-line tool; whether the key on the account is used by itself, or needs choosing for the app on the app's Credentials page on expo.dev, is unverified (`sources.md`). If the first TestFlight upload fails for want of a key, ask for a screenshot of that page and find the place with the user.

**On the Expo Launch path (U-launch):** the app is launched once at launch.expo.dev with its home on GitHub, which must be public; the user signs in with Apple there, and Expo Launch makes the signing and sends the app to TestFlight. Whether it also makes Apple's entry, and whether later test versions from the workflows then upload by themselves, is unverified (`skills/setup-assistant/sources.md`, "Step 9"): after it, check App Store Connect by screenshot, and do steps 2 and 3 above for whatever's missing.
> **Where:** launch.expo.dev in your phone's browser.
> **Do:** give it <home name>'s address on GitHub, sign in with Expo, then with Apple when it asks, and follow its steps to launch.
> **You'll see:** it says the app is on its way to TestFlight. Send me a screenshot.

### 2b. Google's upload key on Expo

Google needs a key so Expo can upload the app to Play Console. It's made on Google's websites and added on Expo's website, from the phone's browser; the file never comes to Claude. Google Cloud's pages in a phone's browser are untried: the first time is a phone test, and if a page won't work on the phone, ask for a screenshot.
> Google needs a key so Expo can upload your app. You make it on Google's site and give it to Expo's site; I never see it. About 15 minutes, on your phone.
> **Where:** Expo's guide, at the link I send next. It walks through Google Cloud and Play Console.
> **Do:** follow it until a key file downloads. Then on expo.dev, open your project, Credentials, Android, your app's name, Service credentials, "Add a Google service account key", "Upload new key", pick the file from Downloads, and Save.
> **You'll see:** the key listed under Service credentials on Expo.

Send `https://expo.fyi/creating-google-service-account` on its own line. Then ask the user to delete the downloaded file from their phone's Downloads. Expo's docs say the first upload works from Expo, with no upload by hand in Play Console first (`sources.md`, "Sending to Google"); Play Console's own setup tasks still come first.

### 2c. The privacy and support pages (U-pages)

Both stores need the privacy policy at a live address, and Apple needs a Support URL that leads to real contact details. Apple wants the policy linked inside the app too, and Google takes a link or the text inside the app (`sources.md`, "Privacy and support pages"). So every app gets both pages, live at a free address: a store app before its first store send, a web app when the site goes live. Nothing new to sign up for.

- **Where they live:** two pages of the app's own web build on Expo Hosting, /privacy and /support, the way the launch kit's landing page lives at /welcome (`skills/launch-kit/SKILL.md`, section 4). For a phone app they're web-only routes (privacy.web.tsx holds the page, and privacy.tsx beside it sends a phone to the home screen; the same for support); for a web app, ordinary pages. Their addresses are the production address with /privacy and /support on the end, on expo.app, within Expo's free plan. If the user already has a website and wants them there instead, that's their choice and the addresses are theirs to give. A custom domain on Expo needs a paid plan: a money question, asked first, with the free address alongside.
- **What's on them:** /privacy shows the approved privacy policy (U-privacy) word for word, headed "Privacy policy" with the app's name, as Google asks. /support has the app's name, one line on what it does, the support address to write to, how to delete an account when the app has sign-in, and a link to /privacy. No form, no tracking, nothing to sign up for (the launch kit's rule 7).
- **The support address** is the one the question sweep asked (Q-support, D-51): the address in the decisions file, which the app's Contact us already writes to (`expo.extra.supportEmail` in app.json). The same address goes on /support (Apple's Support URL leads there) and in Google Play's contact email, so people reach one inbox. Before the store answers, check the two still match; a different one means the user changed their mind, so ask which to keep. Only an app whose sweep didn't ask it gets the question here, once, because it's public:
  > Which email should people use to reach you about Usewell? It shows on the support page and in both stores, so anyone can see it.
  > • Your usual email *(recommended: you see every message, and so does the live watch)*
  > • A different address (type it)

  Record it in the decisions file, and set app.json's `expo.extra.supportEmail` to it in the same piece.
  If the user wants the address at their own domain and has no email there yet, that needs a domain of their own (their own purchase, from a domain seller they pick) and a mail service for it, a money question asked first. Keep their usual email as the recommended answer. If they still want one, offer two or three mail services side by side from their price pages read that day (Zoho Mail, Google Workspace and Microsoft 365 are common), cheapest first for one address, and they pick.
  The live feedback watch reads only mail that reaches the inbox Gmail's connector reads (`skills/after-launch/SKILL.md`, section 5): say so in one line when the user picks an address that doesn't.
- **The app links to them:** the plan's privacy and support pages piece (`skills/build-plan/SKILL.md`, section 4), which also builds the two pages, adds a "Privacy policy" item to the app's settings that opens the production address with /privacy in the phone's browser. It reads that address from one place, `extra.privacyPolicyUrl` in app.json, which it writes, so the store check (`node launchwright/scripts/check-store.mjs`) can match it against the store answers. The starter's "Contact us" item in settings writes to the support address.
- **Live before the first store send:** once the policy is approved and the pages are built, they go live the way the landing page does (section 6, "A landing page alone"): for a phone app, a "[release-server]" commit after the send check, then the user's Approve tap on Expo; for a web app, with the site itself ("[release-web]"). Then the store answers get both addresses (Apple's Privacy Policy URL and Support URL; Google's privacy policy under App content), and Claude opens each address to check it loads before the store-ready piece starts.
- **A changed policy** is a new draft, approved again (section 3, "When the user approves"), then a new release commit and Approve tap: the page always shows the approved file.
- **Kept up:** Expo's free plan keeps a deployment 30 days, and whether the production address stays up past that with no new deploy is unverified (the launch kit's section 4). So the live feedback watch opens both pages every week, and the monthly check-in does when no watch runs (`skills/after-launch/SKILL.md`, section 5).

## 3. Store answers (screen 16)

Every answer Apple's and Google's websites ask for, in the project folder's store answers file, under the kit's headings, in the order each website asks. The format is in `make-answers.mjs`'s header: one "### " field per answer, with its limit, where it goes on the store's site, and "*Draft:*" on anything waiting for the user.

1. **Write every field** `sources.md` lists for each store the app is in, from the description, the design guide, the decisions and the rules list. The words are the app's and the description's: plain, true, and no promise the app doesn't keep. Name no other app. Never put "Best", "#1", "Free" or a price in a graphic.
2. **Mark the user's text as a draft:** the privacy policy and its link, the prices, any terms, and anything the rules list's "Who acts" gives to launch preparation.
   **The privacy answers** (Apple's App Privacy, Google's Data safety) and the policy say what the app itself collects, and what each service in it collects. When the user turned crash reports on (Q-crash, D-52), they include what Expo Observe records, read from Expo's pages that day (`skills/app-services/SKILL.md`, section 2, "Crash reports, optional", holds what it said on Dec 2, 2026): for Apple, crash data, performance data, other diagnostic data, a device ID and a coarse location, not linked to the person and not used for tracking; for Google, crash logs, diagnostics, device or other IDs and an approximate location, collected for analytics. With crash reports off, none of these.
3. **Check it** with the page script's check mode: every field answered, nothing over its limit, no placeholder, nothing like a key.
4. **The screenshots:** from the web build at phone size, the same way the checkpoint makes its design review's screenshots (`skills/checkpoint/SKILL.md`), with the app's sample data: Apple's iPhone size (a 402 × 874 screen at three times, which gives 1206 × 2622) and Google's phone size (360 × 640 at three times, 1080 × 1920). Five or six screens, the main flow first, never the launch kit's landing page (`skills/launch-kit/SKILL.md`, section 4). Save them in the project's store folder and list them under "Screenshots". If a screen looks different on a phone than on the web (a native camera or map, for example), say so, and ask the user for that one from the test version on their phone.
5. **The app icon first, then Google's two graphics.** Make the app icon from the design guide first, as a page at 1024 × 1024, so both graphics are made from the icon the user keeps and nothing is made twice. Show it to the user once, and change it if they ask. Then the feature graphic (1024 × 500) and the store icon (512 × 512), made from the design guide and that icon the same way, as a page at that size. The real app icon replaces the starter's placeholder now.
6. **The page:** build it with the page script into the session's scratch folder (`--only apple` or `--only google` if the app is in one store), then publish it as a Claude artifact page, the way the status page is published (`skills/status-page/publish-claude.md`), titled "<the app's name>: store answers", icon "list". Record its link in the store answers file. Republish it when an answer changes.
   Add `--tz <the user's time zone>` when you know it. The page follows the front door's checklist for pages (`skills/launchwright/SKILL.md`, section 4, "Pages", D-83): it shows when it was updated and a short version under its tip, and each Copy button has the press-and-hold way spelled out beside it. Run `node launchwright/scripts/check-page.mjs <the page>` before showing it. When the user says an answer didn't change, ask them to look at that time first: an older time is an older copy.

Then screen 16, in one message:
> Your store answers are ready to paste, with a Copy button for each: [link]
> I also read the store rules again: nothing changed.
> Three things are yours:
> • Read and approve the privacy policy (10 minutes)
> • Finish the app's entry on Apple's and Google's sites, pasting the answers (about 30 minutes, on your phone)
> • Google's upload key (15 minutes)
> Your status page lists each one with its day, under "Coming up for you".

Then offer the launch kit once (`skills/launch-kit/SKILL.md`, section 1): launch posts and a landing page.

Each comes later as its own Where / Do / You'll see, one at a time, on its day (the status page shows it under "Waiting on you now"). The privacy policy is shown to the user in full, as a page or in the chat, with:
> • I approve it *(recommended once you've read it)*
> • Change something (tell me what)

**Where the user's text lives.** Each piece the user approves has a file of its own in the project's store folder: the privacy policy in project/store/privacy-policy.md (made by launch preparation), the prices in project/store/prices.md (made by launch preparation), any terms likewise. The store answers file only points to them, because it keeps changing (the page's link, new screenshots, What's New).

**When the user approves** text: record it under "Approved by the user" in the store answers file, with the date and the file, and add that file to the guard's approvedText list in guard.json (agents may add to that list, never take from it). Never add the store answers file itself: the guard would then refuse every later edit to it. From then on the guard refuses any change to the approved file; a change is a new draft in a new file beside it, asked again.

**Why paste, and not EAS Metadata.** Expo's EAS Metadata can keep the App Store listing in the project and send it, but only with Expo's command-line tool, which a cloud thread doesn't have and the guard refuses; it's in beta; it doesn't do Google Play; and no workflow job runs it (`sources.md`, "Store listings"). So the answers page stays the way in, from the phone's browser.

## 4. What the stores really do

Say these plainly when they come up, and never more:
- **Apple:** Expo uploads the app to App Store Connect, where it shows in TestFlight after processing; every iPhone test version went there too, to the user's own group. Releasing it is the user's step there: they pick the build for the version and send it for App Review. Apple's review decides; the screen never guesses how long.
- **Google:** Expo uploads to the internal testing track only. Moving it to the closed test for the testers, and later to production, is the user's step in Play Console. A new personal account can't go to production before the tester rule is met (section 5).
- **A store version can't be pulled back** once people have it. A fix is a new version (the after-launch skill).

## 5. Google's tester plan

For an app on Android when the user's Google Play account is a personal one made after Nov 13, 2023 (ask once if the project doesn't say; it's in Play Console's account details). Google needs 12 testers opted in to a closed test for 14 days in a row before the app can apply for production, then a review that usually takes 7 days or less (`sources.md`, "Google's tester rule"). The plan's U-testers task has the date.

1. **About a week before, check the list:** the question sweep started it, with who the testers will be and the ask the user sends them (`skills/question-sweep/SKILL.md`, section 3a, and its U-tester-list task), and the plan's do-by task, on the status page under "Coming up for you", reminded them. Ask how many have said yes. Recommend 15, not 12, so one or two dropping out doesn't restart the 14 days; it's a recommendation, the rule is 12. Short of 15, offer the sweep's drafted ask again for the next group they named. Never a paid tester service without the user's yes, asked as a money question with the free way first (the front door, section 5).
2. **The testers' version:** Claude prepares the Android store version (section 6) once Google's entry and its setup tasks are done; the closed test can't start before. The user approves the upload as in section 6.
3. **The closed test,** the user's step, one Where / Do / You'll see at a time:
   > **Where:** Play Console on the web, your app, Test and release, Testing, Closed testing.
   > **Do:** tap Manage track, then "Create new release", then "Add from library", and pick the newest version. Tap Next, then roll it out.
   > **You'll see:** the release listed on the closed testing page.

   Then the testers:
   > **Do:** open the Testers tab. Add an email list with your testers' emails, add your own email for feedback, and tap Save changes. Then tap "Copy link".
   > **You'll see:** the link copied. That's what your testers open to join.
4. **The invitation:** Claude drafts it in the user's voice: what the app is, the link, "stay in for 14 days, even if you stop using it", and how to send feedback. The user sends it; Claude never does (a message to real people).
5. **Record the dates:** the day the 12th tester joined is day 1 (ask the user for a screenshot of the Testers tab), so day 15 is the first day to apply. Record a do-by task for it. On that day, Claude drafts the three parts of Google's "Apply for production" form from what the testers said, and the user applies from the Dashboard.
6. **When Google says yes** (an email to the account owner), the app can go to production (section 6).

## 6. Sending to the stores (screen 17)

**The route (open point O5, settled by P3.C2).** Each store has its own workflow on Expo, placed by the kit: one starts for a version to Apple, the other for Google. Claude starts one by committing to the working branch with its word in the message: "[store-ios]" or "[store-android]" (both, for both stores). The run builds the store version, then **waits for an Approve tap on its page on expo.dev**. Only someone signed in to the user's Expo account can give it, and the project's Claude has no Expo sign-in at all, so a push by Claude can build a store version but can never send one. Reject, or 30 days without an answer, and nothing is sent (`sources.md`, "The user's tap to send"). The store's own last step (App Review, Google's tracks) is the user's too.

**Merges never send.** Expo's workflows read the release word in the newest commit pushed to main. Where Claude works on a branch of its own and finished work goes into main by itself (merges automatic: `skills/build-relay/SKILL.md`, section 4), that merge's own message never carries a store or release word, so a merge never starts a store send or a release; the send is always this section's own commit and the user's Approve tap. A change to the version in the app's settings file (step 2 below) never goes in by itself either: it waits for the user's Merge tap.

**Nothing untested rides along.** Every store or release commit ("[store-ios]", "[store-android]", "[release-server]", "[release-web]") builds from the working branch as it is. So right before each one, bring the copy up to date and run the send check, so it never reads an old copy of the records:
```
node launchwright/scripts/piece.mjs sync
node launchwright/scripts/status.mjs send-check
```
It refuses while an idea is recorded as building, or a Later piece whose idea has no record is unfinished (`skills/build-plan/SKILL.md`, section 3). Then make no store or release commit, and report what it said to the coordinator; don't ask the user. The send waits until the idea's checkpoint has passed cleanly and it's recorded as built, or, if it can't wait, the coordinator asks the user to set the idea aside, and a revert piece takes its commits off the working branch first (`skills/build-relay/SKILL.md`, section 6, "Setting an idea aside"). Version 1's own send never meets this: no idea starts before Apple's approval. If one was started before it by mistake, a version 1 sent again after a rejection takes the same set-aside route. For an update that carries an idea: record the idea as built, make this commit, and only then may the coordinator record the next idea as building.

**Server code first.** An app with server code that holds a key puts its server live before the store versions, because the store version talks to the live server. Claude commits with "[release-server]" in the message; the run puts it at its release link and waits:
> **Where:** expo.dev, your app's project, Workflows, the newest "release-server" run.
> **Do:** tap the job "Put this server version live?" and tap Approve.
> **You'll see:** the next job, "Put it live at the production address", turns green.

Its production keys are the user's, put on Expo's production environment by them (`skills/keys/SKILL.md`); only the job after the tap reads them (`sources.md`, "Server code on Expo Hosting"). After the first run, ask the user for a screenshot of the app working against the live server.

**A landing page alone.** A phone app whose only piece on Expo Hosting is the launch kit's landing page (`skills/launch-kit/SKILL.md`, section 4) goes out the same way, with the same "[release-server]" commit and Approve tap, once its U-server task is done (`skills/build-plan/SKILL.md`, section 6). It has no production keys, and it holds nothing up: the store versions don't wait for it, nor it for them. The privacy and support pages (section 2c) go live the same way, and they do hold up the first store send, because the store answers point to them. A "[release-server]" commit puts the whole web build live, with any server code on the working branch, so make it only when all of that is ready to be live.

**The store-ready piece:**
1. Check: section 2's tasks done, the rules check's changes handled, the store audit before the send done for this version (the plan's piece marked `"audit": "store-send"`), the version's last checkpoint passed cleanly (answered, and its must-fix list empty or done), every draft approved, and the server live if the app has server code that holds a key (a landing page alone waits for nothing). The checkpoint is version 1's last one (`skills/build-plan/SKILL.md`, section 3, "When version 1 passes"), or an update's own. Its must-fix list is the "Must fix" heading in that checkpoint's review.md; a review.md from before that heading has none, so read its "what's left, with why" part instead, and count each defect left unfixed and each screen that breaks a rule there as a must-fix item. If the checkpoint isn't clean yet, stop here and report what's left to the coordinator: its fix pieces come first. Then run the plan's rules check at the send's gate, `node launchwright/scripts/check-plan-rules.mjs --gate store-send`: it refuses while the audit hasn't written its results, while a rule or finding has no place in the plan, or while a "not met" or "not yet testable" is still open (not yet fixed or decided by the user). If it refuses, stop and report what it said to the coordinator; make no store version. Then, with the app's packages installed, run the iPhone permission check (`node launchwright/scripts/check-ios.mjs` from the project's top folder, `skills/app-services/SKILL.md`, section 2), then the store check (`node launchwright/scripts/check-store.mjs`, from the project's top folder: the app's own placeholder check, the store items a file can show, keys in the app's files, and the store answers against the app, such as the privacy policy's address and every draft approved) and "the app really runs" (`node launchwright/scripts/app-runs.mjs`, `skills/checkpoint/SKILL.md`, section 3), and fix what they list: they run before every store build, so a missing iPhone permission reason, a draft the user hasn't approved or an app that crashes on opening is caught before a build is spent. The store check counts a field marked Draft as approved once a line under "Approved by the user" names the field or what its Draft line waits for ("The privacy policy, Dec 2, 2026").
2. Set the version the store shows (1.0.0 for the first, then as the after-launch skill says) in the app's settings file. Build numbers count up by themselves on Expo.
3. Sync and run the send check (above); if it refuses, stop and report. Then count Expo's builds for the whole account, as every push that can start a build does (`skills/build-relay/SKILL.md`, section 5, "Expo's builds"; D-49): record the count the brief gives with the status script's builds command, then run `node launchwright/scripts/status.mjs build-check` with the builds this send starts (`--ios 1` for "[store-ios]", `--android 1` for "[store-android]"). If it refuses, push nothing and report what it said to the coordinator: too few free builds left is the user's money question, waiting for the 1st first. Then commit that with the store words in the message, and push. That starts the builds: one per platform, counted against Expo's free builds like any other. Record each one with `builds --add` (ios, android or both).
4. Record the ask: the status script's ask command, at the blocking level, id S-send, text "Submit <the app> to App Store and Google Play Store?". It shows on the status page under "Waiting on you now".

**Screen 17,** right after the push. The user's tap on Expo comes once Expo shows the build done:
> Version 1.0 is ready for the App Store and Google Play. Your store answers are ready to paste.
> • Submit to App Store and Google Play Store
> • Not yet

On "Submit to App Store and Google Play Store" (the label since D-82), one platform at a time:
> **Where:** expo.dev, your app's project, Workflows, the newest "send-to-stores-ios" run.
> **Do:** tap the job "Send this version to Apple?" and tap Approve.
> **You'll see:** the next job, "Upload to App Store Connect", starts and turns green. If the first job is still building, the Approve button comes when it's done.

In Chrome (the front door's rule), Claude opens the run's page in the user's Chrome, checks there that the build is done, and says which tab holds the Approve button; the tap stays theirs.

On "Not yet": leave the runs waiting (they keep for 30 days), record nothing as answered, and ask again when the user says. If a run is past 30 days, commit with the store words again.

**After the upload,** Apple first, one step at a time:
> Uploaded to Apple. Apple says it usually shows in TestFlight within 10 to 15 minutes. One last step is Apple's own:
> **Where:** App Store Connect on the web, Apps, your app, the version on the left.
> **Do:** in the Build section, tap the add button, pick the new build, tap Done, then Save. Then tap "Add for Review", then "Submit for Review".
> **You'll see:** the status says "In Review".

If App Store Connect asks export compliance questions for the build, ask the user for a screenshot and suggest the answer from what the app does, with the reason; the user picks it. Before "Submit for Review", ask how to release it once approved (Apple's Version Release setting):
> When Apple approves it, should it go out at once?
> • Yes, automatically *(recommended: no extra step)*
> • I'll release it myself

Google: the upload lands in internal testing. Before production access, it goes to the closed test (section 5). After it, the user creates the production release from the same library:
> **Where:** Play Console on the web, your app, Test and release, Production.
> **Do:** tap "Create new release", then "Add from library", pick the newest version, add what's new in a line, tap Next, then send it for review.
> **You'll see:** the release on the Publishing overview.

**When version 1 is sent.** The store-ready piece has finished by now, so the coordinator records this, as a records-only step (`skills/build-relay/SKILL.md`, section 6), the first time the user says their Approve tap is done (the upload job started or turned green): version 1 is out, naming its last checkpoint:
```
node launchwright/scripts/status.mjs v1-passed C2 --note "Sent to the App Store"
```
That's version 1 passing (`skills/build-plan/SKILL.md`, section 3). With iPhone first, the App Store send counts, and Google Play's later phase records nothing new: the script keeps the first record, as it does for every update. The Later list still waits for the store's answer: if Apple rejects version 1, the fix goes back with nothing new on the working branch.

**The store review watch.** The first time the user says an Approve tap is done, for version 1 or any later version, offer the store review watch once (`skills/after-launch/SKILL.md`, section 5), unless it's already on:
> Want me to watch for the store's answer? Every 4 hours I'll check your email for Apple's and Google's mail and, when your Chrome is connected, their review pages. If they send it back, you'll know at once, with the fixes and a reply ready for your tap.
> • Yes, watch it *(recommended: one 5-minute step from you; each look uses a little of your Claude plan)*
> • I'll tell you myself

On "Yes", the after-launch skill's section 5 switches it on; for a later version with the watch already set up, it turns its line back on. On "I'll tell you myself", nothing more: the user brings the answer.

**Then, and only then:** when the store review watch finds it approved, or the user sends a screenshot or the store's email showing it approved and live, record the ask as answered, tell the user, and hand over to the after-launch skill. If the store sends it back instead (a rejection, or a question from its reviewer), the after-launch skill's section 5, "When a store sends it back", lays out each point and drafts the reply; nothing is replied or sent again without the user's tap. Apple's approval (with iPhone first, the first store's) is when the coordinator may offer the Later list (`skills/build-plan/SKILL.md`, section 3, "After version 1 passes"). With iPhone first, Google Play's send comes later, and an idea may be building by then: send-check holds that send until the idea is built or set aside, so tell the user once, when they're ready for Google Play. Until then, say "in review", never "live".

### A web app

Expo Hosting is the recommended answer, since the kit's workflows, checks and Approve tap are built around it. If the user still insists on another host for a site with no server code, say plainly what changes: the kit's release workflow and the Approve tap no longer put it live, and the user connects the host to the app's GitHub repo and puts it live themselves, so nothing waits for their tap. Then offer two or three static hosts side by side from their price pages read that day (Netlify, Vercel and Cloudflare Pages are common), and they pick.

There's no store. The store-ready piece's check comes first all the same (step 1 above, with what applies to a site), above all version 1's last checkpoint passed cleanly. A site that takes payments (`skills/app-services/SKILL.md`, section 5b) also needs each of these before "Put it live", and if one isn't done, stop and report it to the coordinator, as for a must-fix item:
- **The provider's account is ready to take real money:** its own checks passed and payouts on, shown by the user's screenshot of the provider's dashboard. Claude never looks at the bank, payout or tax details themselves.
- **The live products and prices,** made through the provider's connection only after the user's yes naming each one and its price (app services, section 5a), matching the prices the user approved (launch preparation keeps them in the project's store folder).
- **The live keys,** only with a server route: the live server key (for Stripe a restricted one) and the live webhook endpoint, pointing at the production address, made by the user on the provider's dashboard and typed by them into Expo's production environment as Sensitive (`skills/keys/SKILL.md`, row 4). Checked by asking, never by looking. Only the release run's job after the Approve tap reads them.
- **The terms of sale and the refund policy** approved by the user (U-terms), as pages of the site, linked from the checkout page and the footer, beside the privacy and support pages. A merchant of record's own review of the site, such as Paddle's, passed where it has one. Paddle reviews only a site that's already live at a secure address, so with Paddle there are two releases: first the site goes live with its checkout still in test mode or hidden (a "[release-web]" and the user's Approve tap, after every other check here that doesn't need live payments); then the user asks for Paddle's review of the live site; once it's passed, the live products, prices and keys below, and a second "[release-web]" turns checkout on. Version 1 counts as out at that second release, when the site takes payments.
- **Receipts:** the provider's email receipts on (app services, section 5b, step 7), checked by asking.
- **The custom domain,** only if the user chose one (U-domain): on Expo's Hosting settings every record's check is green, and the site opens at that address on a secure link, shown by the user's screenshot. Without a custom domain, the site goes live at its expo.app address.

Its release workflow starts on a commit with "[release-web]" in the message: it puts this version at the release link (the preview name, then "--release", on expo.app), then waits for the Approve tap, then puts it at the production address. Screen 17 for a web app:
> Your site is ready to go live. Have a look first: [the release link]
> • Put it live
> • Not yet

On "Put it live", the same Where / Do / You'll see on expo.dev, the job "Put this version live?". Run the send check before the "[release-web]" commit, as for a store version, and the plan's rules check at the send's gate: a web-only app's store audit runs before its site goes live (`skills/rules-check/SKILL.md`, section 10). When the user says the site is live, the coordinator records that version 1 is out, as above, with `--note "The site is live"`. For a web-only app, the coordinator may offer the Later list from then on; an app that's also in the stores waits for Apple's approval. A custom domain needs a paid Expo plan: a money question, asked first, with the free address alongside (app services, section 5b, step 9, has the steps).

## 7. Saving

- **The store answers file** and its screenshots, as they're written; the answers page's link in it.
- **Decisions** made under the go-ahead rule (wording, which screens are screenshots), under "To review" in the project's decisions file.
- **Lessons:** anything a store or Expo did that this skill didn't expect goes in the project's lessons file, under "For Launchwright" (`skills/rules-check/SKILL.md`, section 8).
- **Commit and push** to the working branch after each step, as the kit's AGENTS.md says. The commit that carries a store word is the only one that starts a store build: never put "[store-ios]", "[store-android]", "[release-server]" or "[release-web]" in any commit but the one meant to start that run (section 6 here, the launch kit's landing page in its section 4, and the after-launch skill's rollbacks and updates), and "[testflight]" only in a checkpoint's commit or the plan's first test builds (`skills/checkpoint/SKILL.md`, section 6).
- **The status:** each piece starts and finishes with the status script; the user's tasks are do-by asks, the send is a blocking ask (section 6).
