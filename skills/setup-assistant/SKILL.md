---
name: setup-assistant
description: Walks a new Launchwright user through the one-time setup, from their phone (the phone's browser and the Claude app) but for Apple's key at a computer, in nine steps - a paid Claude plan and the phone app, the two app stores (recommended first, because they take longest), GitHub and Claude's access to it, Expo, the cloud environment, following the build on its status page, the plugin, the home project, and Apple signing on their own iPhone. Use when the user says set me up or chooses to start setup, an optional side step alongside the idea and mockup that never comes before them, when a stage needs an account that isn't ready, or when they come back to finish a setup step; a first message about an app idea goes to the front door (launchwright) first. Gives Where, Do and You'll see for each step, or, where Claude in Chrome is connected, does the clicks itself in the user's own Chrome and leaves only the user's own taps.
---

# The setup assistant

This skill takes a new user through Launchwright's one-time setup (spec section 4; brief items F1 and F2). It runs once, for all of the user's projects, and it works from the phone: the phone's browser for the websites, and the Claude app for everything else. After it, everything works from the Claude phone app.

Everything the user sees follows the front door's phone and voice rules (`skills/launchwright/SKILL.md`, section 4): one question at a time, two to four tap-to-answer options with the recommended one first, and **Where / Do / You'll see** for anything done outside the chat. Lines starting with `>` are what the user sees.

### A side step, started when the user chooses

Setup never comes before an idea or its mockup (the owner's decision, Dec 2, 2026; D-66). A new user goes from their idea to its clickable mockup with no account at all, then to the build. Setup is offered alongside, from the start, and the user decides whether and when to start it, or not at all. Starting it never stops the idea or the mockup. When it's offered, or the user asks about it, say plainly why starting early helps, and leave the choice to them:

> Setting up your accounts is a side step you can start whenever you like. Apple's and Google's approvals can take a few days, so starting early helps, but your idea and its mockup don't wait for it.
> • Start with the two app stores *(recommended: they take longest)*
> • GitHub and Expo now, for building *(less than 10 minutes)*
> • All of setup now
> • Later: I'll start when I need it

"GitHub and Expo now" runs short mode (below) straight away, before any mockup; the user can also ask for it any time with "set up GitHub and Expo". Done early, it isn't asked about again when the mockup is approved (the owner's decision, Dec 3, 2026; D-85).

**Only what a stage needs.** The user can do just the steps a stage needs, when it arrives, and nothing before:
- **The idea, the look, the mockup, the market deep dive and the name:** nothing.
- **The app's home and its build:** short mode, below: GitHub and Claude's access to it (step 3), Expo (step 4), the cloud environment (step 5) and the home project (step 8), right after the mockup is approved, or earlier if the user chooses (D-85).
  Following your build (step 6) has nothing to set up: the first build's "Building" message gives the status page's link.
- **The store steps** (the first test version on an iPhone, the tester plan, sending to the stores): Apple's and Google's accounts (step 2), and Apple signing (step 9).

When a stage reaches a step that isn't done, say which one waits and why in one line, then offer just those steps, in this skill's order, and go back to the stage once they're done. Ask about any step only when it's started or needed, never all at once.

### Short mode, "Set them up now": right after the mockup is approved, or earlier

The app's home and its build need GitHub, Expo and a few one-time steps (the owner's decision, Dec 2, 2026; D-67; trimmed Dec 3, 2026, D-82; GitHub and Expo together, D-85). The user can start it earlier, from the side-step offer above or by asking, at any point before the mockup is approved. The front door and name-and-home ask about them when a mockup is approved (`skills/launchwright/SKILL.md`, section 3, "Steps that wait for an account"; `skills/name-and-home/SKILL.md`, section 6), and their "Set them up now" starts this short mode. Coming from there, don't ask again: start on the first step that isn't done. When the build is asked for some other way and these steps aren't done, say it first, in the same words, naming only what's still missing:

> To start building <Name>, there's a one-time setup for building, less than 10 minutes of your time: your GitHub and Expo accounts, the place your builds run and your Launchwright home.
> Store and payment accounts come when you're ready to launch or charge money. Each one is set up only once, for every app you make.
> • Set them up now *(recommended: the build starts right after)*
> • Later

Short mode covers only these, in this order, skipping any already done: GitHub and Claude's access to it (step 3), Expo (step 4), the cloud environment (step 5) and the home project (step 8). Step 1's paid plan is already in place when the user is talking to Launchwright in the Claude app; ask about it only if a step shows it isn't. In step 8 it asks only part 4 (who sets up each app's home), and this session does part 6's first-thread work itself, once it has added launchwright-home to carry the idea across (`skills/name-and-home/SKILL.md`, section 6, "No home project"), so the user starts no extra chat for it. Run early, before a mockup (D-85), it still adds launchwright-home and writes part 6's settings (the time zone and appHomes) and the Setup notes then, with no idea to carry yet. Part 5's merge question waits until it matters, for an app the user already has.
In short mode, step 4 is the Expo account alone; its GitHub connection under Connections comes with the first app's own Expo project, which asks for it anyway (the build plan's task U-expo-link, `skills/build-plan/SKILL.md`, section 6). Progress shows as "Step 2 of 4" (or of however many are left), not "of 9". Nothing else comes into it: not the store accounts (step 2), not step 6 and not Apple signing (step 9). Coming from the side-step offer, before a mockup is approved, there's no app to give a home yet: say in one line that it's done and go back to the idea or the mockup. Otherwise, when the last step is done, hand straight back to name-and-home, section 6, to give the app its home, and say nothing about setup being finished.
If the idea and mockup were made outside a home project, that hand-back first carries the idea's folder into the new home's ideas/<idea>/ and goes on there by the appHomes answer step 8 recorded, never offering setup again (`skills/name-and-home/SKILL.md`, section 6, "No home project"). Run early, the home's kit settings (time zone, appHomes) and the Setup notes are written now, without an idea; the idea moves across when its mockup is approved, by the same section, and setup isn't offered then.

**The time is honest, counted from the steps** (counted again Dec 3, 2026, D-85), signing in with Google where the site offers it (below), on a phone: connecting GitHub to Claude, the apps organization and Claude's GitHub app on it, about 3 minutes; Expo's account with "Continue with Google", about 1; the environment about 2 when Claude makes it with its tool (the user approves it and pastes the "*." lines); the home on GitHub and its Claude project about 3. That's about 9 counted up, and the app's own place on GitHub, right after, is one more tap, about 1. Launchwright's owner, signing up with Google, took well under that (Dec 3, 2026): so say "less than 10 minutes of your time", the owner's wording. When this session has no tool that makes an environment, the user makes it by hand, 2 or 3 minutes more: say "about 10 minutes" instead. A brand-new GitHub account made with Google adds about a minute; one made with an email and password, a few. Give the step times as they are if asked.

**What was trimmed, and what's left.** Trimmed without hiding anything: Expo is its account alone, with its GitHub connection left for the first app's Expo project (above), the merge question waits until it matters, this session writes the home's first settings itself instead of a separate first chat, and every account step offers "Continue with Google" first where the site has it. What's left is the user's own taps, each for a reason: signing in to GitHub and connecting it to Claude, making the apps organization, installing Claude's GitHub app, and making the Expo account (Claude never makes an account or an organization, and an install gives access); approving the environment, and pasting the "*." lines its tool can't take; and the home's "Create repository" tap and its Claude project, which only the user can make (step 8).

**Keep the promise exact:** each account is set up only once, never that setup ends or that the user won't touch it again. Store and payment accounts still come later. Each later app still has its own small GitHub and Expo steps, about 5 minutes: one tap for its place on GitHub (`skills/name-and-home/SKILL.md`, section 6) and its own project on Expo, linked to that place (section 8, before its first build). On iPhone it also has its one signing sitting at a computer, about 20 minutes (step 9). Say so plainly if the user asks.

**The order is advice, not a gate.** The store sign-ups are recommended first because Apple's approval and Google's checks take longest, but a user who starts with GitHub, or with nothing, isn't held up by that.

Files in this folder:
- `skills/setup-assistant/sites.md`: the sites the user's cloud environment must allow (step 5), to send as its own message or to pass to the tool that makes the environment.
- `skills/setup-assistant/sources.md`: what the platforms' own docs say about each step, with sources and dates, including Apple signing (step 9) and making an app's home and Project from the phone (open point O4). Read it before the step it covers; read the page again if it's more than a month old.
- `skills/setup-assistant/examples/dry-run.md`: a dry run with the walkthrough's sample user.

## 1. How it runs

- **From the phone.** Setup works from the phone's browser and the Claude app; a computer is never required to start. Every website step names the phone's browser, because some sites' own phone apps can't do the step (GitHub's app can't make an organization or a repository). The one step that needs a computer is Apple's key in step 9 (the phone test of Nov 24, 2026: an iPhone won't upload or send the key file); it says so when it's reached, about 10 minutes, once per Apple account, and the rest of setup doesn't wait for it. Later, each app on iPhone needs one more sitting at a computer before its first iPhone build (step 9, "Each app's first iPhone signing"), booked by the build plan as a task with a do-by date.
- **Chrome first, by the front door's rule** (`skills/launchwright/SKILL.md`, section 4, "Chrome first, where it's connected"; D-44). Where Claude in Chrome is connected, Claude opens each step's page in the user's own Chrome and does the clicks, and the user makes only the taps that are theirs: sign-ins and codes, the stores' fees, terms boxes and declarations, ID, keys, and installing or authorizing an app (the front door's list has them all). Each step below says which taps those are. Steps on claude.ai's own screens (1, 5, 6, 7 and the project in 8) stay the user's, with Where / Do / You'll see.
- **The store sites too** (the owner's decision, Dec 2, 2026; D-63): Apple's developer site, App Store Connect, Google Play Console and Google Cloud are done the same way, in the user's own Chrome, in step 2, step 9 and every later store step. The user still makes, there: every terms box, every policy or declaration box, making a key (Generate, Create), and the key file's download and its upload to Expo. Claude never opens, picks, moves, reads or names a key file. Apple's terms have a clause against robots on its sites; the owner kept this feature knowing it. If the user asks whether it's allowed, say so plainly, and offer the Where / Do / You'll see steps for Apple's pages instead.
- **Where / Do / You'll see for every other step outside the chat,** checked with a screenshot: on the phone, or wherever Chrome isn't connected.
- **The same taps stay the user's in any browser Claude drives,** the browser inside the Claude desktop app included: the front door's list holds there too.
- **Name the browser exactly** (lesson 18) when Claude does clicks. The simpler path is the user's own Chrome, where they're already signed in. The browser inside the Claude desktop app starts signed out of everything; if that's the only one Claude can use, say so:
  > I can do the clicks in the browser inside the Claude desktop app. It starts signed out, so you'll sign in to each site once.
  > • Use my own browser instead *(recommended: you're already signed in there)*
  > • That's fine
- **The user types every password and sign-in themselves,** on the site that asks for it. Claude never asks for a password, a key or a code in the chat, and never types one.
- **Hard stops stay the user's** (the front door's section 5), in their Chrome too. In setup they are: paying for anything (the stores' fees), installing software (the phone apps, the plugin, and anything step 9 needs), making anything public, and making accounts or organizations: Claude never makes the user's GitHub organization or any account for them.

### Accounts: Google first

When a step makes a new account, the first option, recommended, is to sign up with the user's Google account, wherever the service's sign-up page offers it: one tap instead of a new password, and a sign-in the user won't forget. GitHub's does ("Continue with Google" at github.com/signup) and Expo's does ("Continue with Google" at expo.dev/signup), both read Dec 3, 2026 (`skills/setup-assistant/sources.md`, "Signing up with Google"). Google Play Console signs up with a Google account anyway. Apple's developer account needs an Apple Account, so it has no Google option. For any later account, read its sign-up page that day: where it shows the Google option, say "Continue with Google" plainly. Where the page can't be read from here (a payment service such as Stripe or RevenueCat, whose pages need a full browser), say so and ask the user for a screenshot of it; only if they want to go ahead without one, say "Continue with Google, if you see it" rather than promising it (the same rule as the question sweep's accounts group). The Where line for a Google sign-up:
> **Where:** github.com/signup in your browser.
> **Do:** tap "Continue with Google", pick your Google account, and follow the prompts. You'll be asked to confirm your email.
> **You'll see:** your new GitHub home page.

The same shape works for Expo (expo.dev/signup). The account is still the user's to make: Claude never signs up for them, in Chrome or anywhere else.

### Each step is one screen

A title, why it's needed in one line, the action, and a tap. Progress shows as "Step 2 of 9":

> **Step 2 of 9 · The two app stores**
> Your apps go to Apple's and Google's stores under your own name, so you need an account with each.
> • Done *(recommended)*
> • I'm stuck
> • I'll finish this later

"I'm stuck" asks for a screenshot and works through it. "I'll finish this later" records the step as a user task with a do-by date (section 4) and goes on, if a later step doesn't need it.

### Where it starts

Check what's already done before step 1, and skip it with one line each:

- The plan and phone app: Claude can't see these; ask.
- The store accounts: ask; Apple's approval and Google's checks take longest, so they're recommended right after step 1, or first of all when the user starts setup with them.
- GitHub and Claude's access: Claude can see whether its GitHub tools reach the user's account.
- The plugin: if the user is talking to Launchwright itself in the Claude app, it's already added to their account (the README's way, from the phone's browser).
- The others: ask, one at a time, only for the steps the user says they've started.

A user who comes back part-way picks up at the first step that isn't done, or at the steps the stage in hand needs, from the home project's setup notes (section 4) or, before step 8, from what they say.

## 2. The nine steps

### Step 1 · A paid Claude plan, and the Claude app on the phone

Projects need a paid plan: Pro or Max (sources.md, "Plans"). Claude explains; the user does it.

> **Step 1 of 9 · Claude, on your plan and your phone**
> Your builds run in Claude's cloud as a project, which needs a paid plan: Pro or Max. And the Claude app on your phone is where you follow them.
> • I have both *(recommended)*
> • Show me how

If they want to see how:

> **Where:** claude.ai in your phone's browser, signed in, then your name, then Settings, then Billing.
> **Do:** check your plan says Pro or Max. If not, pick one there: that's a payment, so it's your choice. Then install the Claude app from your phone's app store, and sign in with the same account.
> **You'll see:** "Projects" in the menu at claude.ai/code (or under "More"), and your chats in the phone app.

Projects are still reaching accounts gradually (sources.md, "Plans"). If "Projects" isn't there on a Pro or Max plan, say so plainly and carry on: steps 2 to 7 don't need it, and step 8 waits.

### Step 2 · The two app stores

The user pays the stores' own fees; Launchwright never does. Apple's approval and Google's checks take longest, so starting them first is recommended, and the rest of setup, the idea and the mockup go on while they're pending.

> **Step 2 of 9 · The two app stores**
> Your apps go out under your own name, so you need Apple's developer membership and a Google Play developer account. Each has its own fee, paid to them by you. Apple's approval can take a few days, so it's worth starting early.
> • Show me Apple first *(recommended: it takes longest)*
> • I have both
> • I don't have an Android phone
> • I'll do this later

Read each store's sign-up page that day for the steps and the fee, and give them with Where / Do / You'll see. Never state a fee from memory: on Nov 24, 2026, Apple's was 99 US dollars a year, and Google's wasn't shown on the pages read (sources.md, "The app stores").

**Apple** (sources.md, "The app stores"): an individual can enroll entirely on the iPhone, in the Apple Developer app, in most regions; developer.apple.com in a browser works too. It needs an Apple Account with two-factor sign-in, and a photo ID. The legal name on the ID is what the App Store shows as the seller.

> **Where:** the Apple Developer app on your iPhone (free, from the App Store), or developer.apple.com in your browser.
> **Do:** open the Account tab, sign in with your Apple Account, and tap Enroll Now. Use your legal name, not a nickname. Take a picture of your photo ID when it asks, pick Individual, and agree to Apple's terms. The last screen shows the yearly fee and a Subscribe button: that payment is yours to make.
> **You'll see:** Apple says your enrollment is being reviewed. They email you when it's active.

**In Chrome** (the front door's rule): open developer.apple.com's Account page, and Play Console's sign-up at play.google.com/console, in the user's Chrome, and do the clicks between. The user's own: the Apple Account and Google sign-ins and their codes, the legal name and photo ID, every terms box and every policy or declaration box, and each fee (say the fee read from the store's sign-up page that day, before the user starts, since the payment page comes after their name and ID in a tab that's then spent). Google's Android check stays on the Android phone.

Step 9 can start only once the membership is active.

**Google** (sources.md, "The app stores"): say plainly, before they start, what a new personal account needs:

> Google asks two things of a new personal account:
> • A one-minute check on a real Android phone (Android 10 or newer), in Google's Play Console app. A borrowed phone works, and it's only needed once.
> • Before your first public release, 12 testers using your test version for 14 days in a row. I plan that with you later.

> **Where:** play.google.com/console in your phone's browser, signed in with your Google account.
> **Do:** follow the sign-up for a personal account, and pay Google's one-time fee shown there: that payment is yours. Then, on the Play Console's home page, open "Verify that you have access to an Android mobile device", scan its QR code with the Android phone, sign in to the Play Console app there, and tap Verify.
> **You'll see:** the verify task gone from the home page.

The Android check is needed before an app can go out on Google Play, not to make the account, so the account can be made today and the check done later with a borrowed phone.

**"I don't have an Android phone":** offer the iPhone-first path:

> You can launch on iPhone first, and on the web, and add Google Play later. A borrowed Android phone works for Google's one-minute check whenever you have one.
> • iPhone first, Google later *(recommended: nothing waits on Google)*
> • I'll borrow an Android phone now

With "iPhone first, Google later", record Google as a user task with a do-by date (section 4), due when the first app's launch plan needs it, and record the store choice in the home project's decisions. Ideas and iPhone builds don't wait on it.

An aside, only if the user asks about a business account: Google's organization accounts need a D-U-N-S number (a free business ID from Dun & Bradstreet), and no Google page read says whether they skip the 12-testers rule (sources.md, "The app stores"). Don't recommend it to get round the rule.

If they ask about forming a company (an LLC) for it, say it's their own choice to make with an accountant or attorney, and that a first app doesn't need one. In the US (this is US advice; elsewhere, say so and point them to their own country's business registry), the free way comes first: filing on their state's own website, at the state's fee. A filing service is the second option, for those who'd rather not: two or three side by side with their prices read that day (Northwest Registered Agent, ZenBusiness and LegalZoom are common), and they pick. Never suggest a paid service for a federal tax ID (EIN), which the IRS gives free.

If they finish one later, record it as a user task (section 4): Apple's do-by is the day step 9 needs it; Google's is the first launch's tester plan.

### Step 3 · GitHub, and Claude's access to it

Every app lives in its own place on GitHub. Claude reaches only the places Claude's GitHub app was given, and a new one is invisible until it's added (lesson 17). So this step gives Claude's GitHub app "All repositories" once, in an organization just for apps or on the user's own account, and new apps most likely need no step of their own. The user signs in and chooses; Claude never makes an account or an organization for them.

> **Step 3 of 9 · GitHub, where your apps are kept**
> Each app's files live on GitHub. If you don't have an account yet, it's free.
> • Sign up with Google *(recommended: one tap, with your Google account)*
> • I already have an account
> • Sign up with an email

First, connect the GitHub account to Claude at claude.ai/code (sources.md, "GitHub access"): its first visit asks for it. Then ask where the apps should live:

> Where should your apps live on GitHub?
> • In a free organization just for apps *(recommended: each new app needs no extra step, and Claude can't reach your other work)*
> • In my own account, with "All repositories": no extra step, but Claude can reach all your code
> • In my own account, with only the ones I pick: one extra step for each new app

**An organization just for apps** is a free group on GitHub that the user owns. Claude's GitHub app gets "All repositories" in that organization only, so every new app there is reachable at once, and the user's own account stays out of reach (sources.md, "GitHub access"). The user makes it; Claude only says how:

> **Where:** github.com in your phone's browser, signed in, then your picture, Settings, then "Organizations".
> **Do:** tap "New organization" and pick the free plan. Name it something like yourname-apps, give your email, and say it belongs to your personal account.
> **You'll see:** your new organization's page, with no apps yet.

Then Claude's GitHub app on it:

> **Where:** github.com/apps/claude in your phone's browser.
> **Do:** tap Install (or Configure), and pick your new organization, not your own name. Choose "All repositories", then tap Install.
> **You'll see:** Claude listed under your organization's Settings, "GitHub Apps".

Ask for a screenshot of the last one, and check it says the organization's name and "All repositories". Record the organization's name in the home project's decisions in step 8 (it's not private).

**In Chrome** (the front door's rule): open GitHub's "New organization" page in the user's Chrome, pick the free plan and fill in the name they chose; the terms box and the tap that makes the organization are theirs. Then open github.com/apps/claude, pick the organization and "All repositories"; the Install tap is theirs, because it gives an app access. Check the result on the page yourself, with no screenshot. Connecting GitHub at claude.ai/code stays their step.

**"All repositories" on the user's own account:** the same install page, picking their own name instead of an organization, and "All repositories".

**What "All repositories" promises, honestly** (sources.md, "GitHub access"): GitHub says such an install reaches all the repositories in the account, and that none can be taken out of it, but its docs don't say in so many words that repositories made later are included. So each new app's home is checked, not assumed: if Claude can't reach it, the name-and-home skill gives the one step then (its section 6, "GitHub access").

**"Only the ones I pick"** on the user's own account: say once that each new app is added there too, and that Launchwright reminds them when it's time:

> **Where:** github.com in Safari or Chrome, with the desktop site on (Safari: "aA", then "Request Desktop Website"; Chrome: the menu, then "Desktop site"). Then your picture, Settings, Integrations, Applications, and the "Installed GitHub Apps" tab.
> **Do:** tap "Configure" next to Claude. Under "Repository access", choose "Only select repositories". You'll add your home project here in step 8.
> **You'll see:** "Only select repositories" chosen, with a Save button.

The repository's own settings page can't add Claude's access; only the Configure page above can (lesson 17).

### Step 4 · Expo, and Expo's GitHub app

Expo builds the apps on its own servers, so a change on GitHub can start a build with no key in Claude's cloud (spec section 1). The user signs in; Where / Do / You'll see.

> **Step 4 of 9 · Expo, which builds your apps**
> Expo turns your app's files into something your phone can install. Its free plan is enough to start; anything paid is asked about first.
> • Sign up with Google *(recommended: one tap, with your Google account)*
> • I already have an Expo account
> • Sign up with an email

In short mode, stop here: the account is enough, and the link below comes with the first app's Expo project (the build plan's U-expo-link). In full setup, then link GitHub to Expo (sources.md, "Expo and GitHub"):

> **Where:** expo.dev in your phone's browser, signed in, then your picture, Account settings, then "Connections".
> **Do:** connect your GitHub account, and accept what Expo's GitHub app asks for. If it asks where to install, pick your apps organization.
> **You'll see:** your GitHub name under "Connections".

**In Chrome** (the front door's rule): open Expo's Connections page in the user's Chrome. Signing in to Expo, and connecting GitHub with what Expo's GitHub app asks for, are the user's taps.

Picking the organization for Expo's GitHub app hasn't been tried yet (sources.md, "Expo and GitHub"); if Expo's screens differ, ask for a screenshot. Each app is linked to its own place on GitHub later, when it's made (spec screen 6). No Expo key goes into Claude's cloud, ever.

### Step 5 · The cloud environment

Every Project the user makes for Launchwright runs in this one environment. It holds no key at all (spec section 1); the app's keys, when one is needed, go in a separate keys environment for that app (`skills/keys/SKILL.md`).

**If this session has a tool that makes a cloud environment** (sources.md, "Cloud environment"), Claude makes it for the user. The tool isn't in Anthropic's public docs, so use it only when it's really there, and never promise it. The tool's own approval prompt is the user's one yes, each time: say in one line what it will make, then call the tool, without asking in the chat first. It works here because setup runs before any Launchwright project exists: inside one, the guard keeps environment tools from Claude (sources.md, "Cloud environment"), so a site added later is the user's step:

> **Step 5 of 9 · Where your builds run**
> Your builds run in Claude's cloud, in a setup called an environment. I'll make one called Launchwright, which lets your builds reach Expo and the stores' rule pages. Approve it on the next screen. It never holds your passwords or keys.
> It also gets a short setup script that gets each app's building blocks ready when a build session starts. Your first build session takes a few minutes to start; later ones start faster.

Make it personal, named "Launchwright", with the exact sites from `skills/setup-assistant/sites.md` (the tool takes no "*." lines and at most 20 sites), package managers allowed, the setup script when the rules below allow it, and no environment variables: never a key, because the tool shows and stores every value in plain text. Don't move this session onto it. Then send the "*." lines from sites.md as a message of their own, and:

> **Where:** claude.ai/code in your phone's browser, on the new-session screen.
> **Do:** tap the first button under the message box, then the settings icon on the "Launchwright" row. Open "Network access", and paste the list of sites I just sent at the end of "Allowed domains". Tap "Save changes".
> **You'll see:** the new sites in "Allowed domains".

If the tool made the environment without the setup script (step 4 below), give the user "Adding the setup script" only after they say those sites are pasted and saved, so one copy never replaces the other.

**The setup script** is the whole text of `skills/setup-assistant/setup-script.sh` (in this skill's own folder), read from the file and sent exactly as it is, never retyped or changed (its test is `skills/setup-assistant/setup-script-test.mjs`). The environment runs it as an administrator each time it sets up a fresh session, after the session's repositories are copied in and before Claude starts, starting in the folder that holds them (sources.md, "Cloud environment"). For each repository there, it looks at the top, the app folder, and the folder the kit settings name as the app's (appPath in launchwright/kit.json), and installs the packages each one's own files list: from the lockfile when there is one, otherwise from the package file without writing a lockfile. A repository's folders install one after another, and different repositories side by side; in a repository whose top uses npm workspaces, a folder with no lockfile of its own is left to the top install. It skips a folder that isn't there or that leads outside its repository, installs nothing globally, holds no key, stops each install after 4 minutes and the whole run after about 4 and a half, and can't stop a session from starting. The environment keeps what it installs, so later sessions skip it and start faster (decision D-40).

The tool's own rules say to send only commands Claude ran itself in this session and saw work, and to leave the script out in a session with no repository unless the task needs a tool installed. So, before calling the tool:

1. **Look for a repository.** If this session has no repository (usual in a setup chat), or can't run commands, go to step 4: the tool's rule is to leave the script out then.
2. **Run it where the repositories are.** From the parent of this session's working directory, the folder that holds its repositories, run `bash <this skill's folder>/setup-script.sh`. It installs, in each repository, only the packages that repository's own lockfile lists (or its package file, when it has no lockfile), and nothing globally. See a "Launchwright: installing packages in" line for each repository with an app, each install finish, and the script exit 0.
3. **With that clean run,** pass the file's text as the tool's setup script, and say in the one line before the tool that you ran it here and each install finished.
4. **Otherwise** (no repository on this session, no way to run commands here, or a run where an install failed or the script didn't exit 0), make the environment without the script. Then, after the sites step above, give the user "Adding the setup script" below.

If the user declines the tool's prompt, don't ask again in this setup: use the steps below.

**Otherwise,** the user makes it; Claude says exactly what to type where:

> **Step 5 of 9 · Where your builds run**
> Your builds run in Claude's cloud, in a setup called an environment. Let's make one called Launchwright. It never holds your passwords or keys.
> • Show me *(recommended)*

1. **Send the site list** from `skills/setup-assistant/sites.md` as a message of its own, one site per line, exact sites and "*." lines together, so it can be pasted in one go. Leave out the notes; only the sites.
2. **Send the setup script** as in "Adding the setup script" below: first its own message, then the script alone.
3. **The environment:**
   > **Where:** claude.ai/code in your phone's browser, on the new-session screen.
   > **Do:** tap the first button under the message box, then "New environment". Name it "Launchwright". Open "Network access", pick "Custom", and tick "Also include default list of common package managers". Copy the list of sites from my earlier message, and paste it into "Allowed domains". Then come back here, tap Copy on the setup script's box, go back to the environment, open "Setup script", paste it there, and tap "Add environment".
   > **You'll see:** "Launchwright" in the list of environments.

   The labels are from Claude Code's docs (sources.md, "Cloud environment"); if the user's screen shows something else, ask for a screenshot.
4. **Check it** with a screenshot of the environment's dialog: the name, "Custom", the sites, and the setup script.

**Adding the setup script.** Use this when the tool made the environment without it, and when the user's Launchwright environment was made before it had one. The script goes in a message of its own, after this one, so nothing else is pasted with it:

1. Send this first, as its own message:
   > Next comes the setup script, in a box of its own. It gets each app's building blocks ready when a build session starts, so your first build session takes a few minutes to start and later ones start faster. Don't copy it yet: the steps say when.
2. Then send the script alone: the file's whole text in one code block, with no words before or after it in that message.
3. Then, once the environment is made and every site the steps above asked for is pasted and saved (so the script is the only thing left to copy):
   > **Where:** claude.ai/code in your phone's browser, on the new-session screen.
   > **Do:** first, in this chat, tap Copy on the setup script's box. Then, on that screen, tap the first button under the message box, then the settings icon on the "Launchwright" row. Open "Setup script", paste it there, and tap "Save changes".
   > **You'll see:** the setup script in the "Setup script" box. Your next build session takes a few minutes to start; later ones start faster.

A site the user adds later (a service an app uses, or a podcast host that was refused) goes into the same "Allowed domains" list. A change reaches running sessions within about a minute (sources.md, "Cloud environment"), but add every site a phase needs before it starts (lesson 11).

### Step 6 · Following your build

Every app's build keeps a status page: a private page, rebuilt by the build itself, that says what's being built, the expected finish, and what waits on the user (`skills/status-page/SKILL.md`). It's made in the app's Project when its build starts, and the "Building" message gives its link. The Claude app's own notifications don't reach the phone when a Project build needs the user: Launchwright's phone test on Nov 24, 2026 got no buzz with notifications allowed, as Anthropic's page says (sources.md, "Following your build"). So never promise the user a notification: the status page and the Project's chat are where they see what needs them.

> **Step 6 of 9 · Following your build**
> Each build keeps a status page for you: what's being built, when it should be done, and anything that needs you. You open it from your phone. When something needs you, it's near the top of that page, and in your app's chat in the Claude app. Your phone won't buzz for it, so check in when it suits you.
> • Got it *(recommended)*
> • Show me where it'll be

**"Show me where it'll be":**

> **Where:** the Claude app, the Code tab, then Projects, then your app's project, once its build has started. The "Building" message there has the link.
> **Do:** open the link in the Claude app, or in your phone's browser signed in to Claude, and save it as a bookmark.
> **You'll see:** the status page, with anything that needs you under "Waiting on you now".

There's nothing to set up now: the first page comes with the first build. Any time, "How's my build?" in an app's project gives the state in one phone screen, with the link.

### Step 7 · The plugin

The plugin goes on for the user's whole Claude account (D-27). That's how its skills and its safety check reach Project builds, because Projects' settings on the user's account may have no Plugins section (sources.md, "The plugin"). Its safety check does nothing outside Launchwright projects; the one place it misfired, Launchwright's own source, is fixed by the guard's fix (Launchwright's phone test checks this again; sources.md, "The plugin").

1. **If the user is talking to Launchwright now,** it's already on their account. Show the off switch (below), say what being on means, and record it.
2. **If it isn't added yet** (setup started from a copy of the kit in a project), adding it is a hard stop: say what it does and how to undo it, show the off switch, and only then the steps:
   > Launchwright goes on for your whole Claude account, so its safety check reaches your builds. Its safety check does nothing outside your Launchwright projects. Its skills will also be listed in your other Claude chats, and you can switch it off any time.
   > • Add it, and show me the off switch *(recommended)*
   > • Not now

   > **Where:** claude.ai in your phone's browser (not the app), signed in, then Customize, then Plugins.
   > **Do:** tap Add, then "Add marketplace". Type karthickuab-wq/launchwright and tap Add. Then tap Add on Launchwright. If Launchwright doesn't show, open "Manage marketplaces", tap the marketplace's menu, then "Check for updates".
   > **You'll see:** Launchwright in your plugins.
3. **The off switch,** shown before it's switched on and again whenever the user asks:
   > **Where:** claude.ai in your phone's browser, then Customize, then Plugins, then Launchwright.
   > **Where:** in any app's Claude project, to quiet Launchwright in that app only.
   > **Do:** say "pause Launchwright". Say "resume Launchwright" to turn it back on.
   > **You'll see:** "Launchwright is paused in this app." Its safety check stays on.

   And for the whole account:
   > **Where:** claude.ai in your phone's browser, then Customize, then Plugins, then Launchwright.
   > **Do:** tap the "Disable plugin" switch, if you see one. If there isn't one, open Launchwright's menu and tap Remove: adding it again later takes a minute.
   > **You'll see:** Launchwright switched off, or gone from your plugins.

   On Nov 24 the phone still showed only Remove, though Anthropic's page describes the switch (sources.md, "The plugin"). The pause is the front door's section 6 (D-30).

If a Project's settings do show a Plugins section and the user would rather keep Launchwright to their Launchwright projects, it can be added there for the home project and each app's Project instead. Look by screenshot in step 8's Project.

### Step 8 · The home project

Ideas are explored in one home project before any of them gets its own app (spec section 3). An idea or mockup the user started before setup carries on as it is; its files move across when it gets its home, so nothing is lost. The user does the taps, each checked before the next. The home project's place on GitHub is made from Launchwright's public starter template, launchwright-starter (decision K1, D-21).

> **Step 8 of 9 · Your home project**
> Your ideas live in one home project. You'll make it on GitHub from Launchwright's starter, and then a Claude project on it that uses your Launchwright environment. I'll check each part.
> • Show me *(recommended)*

Making it public or private is the user's call; recommend private (spec choice 12). The parts, each checked before the next (sources.md, "O4"):

1. **The home on GitHub, from the starter.** Claude can't make it: Claude's GitHub app can only read the settings that making a place needs, and the cloud's GitHub access reaches only places that already exist (`skills/name-and-home/sources.md`, "The app's own home"). So it's one tap of the user's, on GitHub's website, in Safari or Chrome (GitHub's own app can't use templates). Chrome first, by the front door's rule: if Claude in Chrome is connected, offer to make it in the user's Chrome, with the same "Make it in my Chrome" option as their yes, as the name-and-home skill does (its section 6, step 1). Otherwise:
   > **Where:** this link, in Safari or Chrome, not the GitHub app: github.com/karthickuab-wq/launchwright-starter/generate. If the GitHub app opens instead, press and hold the link and open it in your browser.
   > **Do:** under "Owner", pick your apps organization if you made one in step 3. Name it "launchwright-home", choose "Private", and tap "Create repository". If you don't see that button, turn on your browser's desktop site (Safari: "aA", then "Request Desktop Website"; Chrome: the menu, then "Desktop site").
   > **You'll see:** your new launchwright-home page, with the starter's files.
   If the page doesn't open while they're signed in, the starter isn't there for them: say so plainly, as the name-and-home skill does ("The page didn't open"), and stop this part. It's for the kit's owner to fix.
2. **Claude's access to it,** checked rather than assumed: once the project exists (part 3), its first thread reaches launchwright-home or it doesn't. If it doesn't, the Configure page from step 3, adding launchwright-home (lesson 17: until it's added, Claude can't see it). In Chrome, Claude opens that page and adds it; the Save tap is the user's, because it gives Claude's app more access.
3. **The Claude project.** Claude can't make it: Claude projects are made only in Claude's own screens (sources.md, "O4"). Say so in one line:
   > This step is yours: Claude projects are made only in Claude's own screens.
   > **Where:** the Claude app, the Code tab, then Projects, then "New project". Or claude.ai/code in Safari or Chrome.
   > **Do:** name it "Launchwright home". Under Context, tap the plus button and pick launchwright-home from the list. Typing its name won't link it: pick it from the list. Tap Create. Then open the project's settings, "Environment", and choose "Launchwright".
   > **You'll see:** "Launchwright home" open, with launchwright-home in its context and Launchwright as its environment.
   Making a Project from the phone is what Anthropic's docs describe, but its steps are written for the browser and the desktop app (sources.md, "O4"); if the phone's screens differ, ask for a screenshot. Then step 7's Plugins check, by screenshot of the project's settings.
4. **Each new app's home: who sets it up.** One question, asked once, here:
   > When you pick an idea to build, it needs a home of its own. Should I set up each new app's home for you, or do you want to do it yourself?
   > • Set it up for me *(recommended: one tap from you each time, and I do the rest)*
   > • I'll do it myself
   "Set it up for me" (automatic): each new app lives in this home project, next to your ideas. You make its place on GitHub with one tap, and Claude adds it here, brings the idea across and starts its setup. "I'll do it myself" (self): each app gets its own Claude project, which you make with Where / Do / You'll see. Either way the user can change it later by asking. Say the first in one line if they ask what the difference is:
   > With "set it up for me", all your apps live here, in your Launchwright home, and you only tap once on GitHub for each. With "I'll do it myself", each app gets its own project, which you make.
   The answer is recorded by the first thread (part 6) as appHomes in the kit's settings: automatic or self (`skills/name-and-home/SKILL.md`, section 6).
5. **Finished changes: in on their own, or the user's tap.** One question, asked once, right after part 4:
   > When Claude finishes a change to your app, should it go in on its own once every check passes, or do you want to tap "Merge" on GitHub each time?
   > • On its own *(recommended: each change is tested and reviewed first)*
   > • I'll tap "Merge" myself
   >
   > Either way, sending your app to the stores and putting it live on Expo still wait for your Approve tap on Expo.
   It matters for an app the user already has, which Claude works on in a copy of its own (`skills/existing-app/SKILL.md`, section 5). "On its own" (automatic): the app's GitHub workflow puts each reviewed change in once its tests and type check pass, and never one that changes how the app is built, sent or put live (`skills/existing-app/sources.md`, "Automatic merges"). "I'll tap Merge myself" (self): the user taps Merge on GitHub for each change, as before. If they ask what it means for an app that updates for its users by itself (Lovable, Vercel and Netlify usually do that), say it in one line: "Then each change also goes live for your users once every check passes." Either way the user can change it later by asking.
   The answer is recorded by the first thread (part 6) as merges in the kit's settings: automatic or self. Each app copies it when it's set up.
6. **The first thread** in the home project, started by the user with the words "set up my home project", does two things: records the user's time zone in the kit's settings (asked here in setup: offer the one their city suggests, if they've said it, as the recommended answer), and records the setup's open tasks and choices (section 4).

**In short mode,** there's no separate first thread: this session does part 6's work itself once it has added launchwright-home, asking the time zone in one question, and leaves the test alert until phone alerts are turned on. Right after the mockup's approval, it also carries the idea across (`skills/name-and-home/SKILL.md`, section 6, "No home project"). Run early, before a mockup (D-85), it writes the kit settings and the Setup notes with no idea yet, and the idea moves across at approval, by that same section. Part 5's merge question waits until it matters.

The starter comes with its kit settings' name and time zone empty, set up for a phone app (spec section 2.5). So this first thread writes, with a file edit to the kit's settings (launchwright/kit.json): type home, appPath empty, name the user's first name, the time zone, appHomes, automatic or self, from part 4 (left empty if the user didn't answer: the name-and-home skill asks it then), and merges, automatic or self, from part 5 (left empty if the user didn't answer: it's asked the first time it matters). The home project leaves the app folder the starter brought unused.

### Step 9 · Apple signing, solved once, at a computer

iPhone apps must be signed with Apple's certificates before they install. Expo makes and keeps them, so every app's iPhone builds run on Expo's servers, started from the cloud. This step gives Expo what it needs, once per Apple account. One thing a cloud build can't do: make an app's first iPhone certificate. So each app on the private path also needs one sitting at a computer before its first iPhone build ("Each app's first iPhone signing", below). The private path is the one step of setup done at a computer: Apple's key is a file, and an iPhone won't upload it to Expo or send it anywhere (sources.md, "Phone test, Nov 24, 2026: Apple's key"). Android needs nothing here: Expo makes the Android signing key on its own servers at an app's first Android build (sources.md, "Step 9"; unverified, the first app's first Android build is the test).

There are two paths (the owner's decision of Nov 24, 2026). Ask which, after Apple's membership is active:

> **Step 9 of 9 · Apple signing, once**
> Your iPhone apps need Apple's signing. Two ways:
> • Keep my apps private: a key from Apple, about 10 minutes at a computer, once *(recommended)*
> • My apps can be public: Expo Launch, no key
> • My Apple membership isn't active yet

- **Wait for the membership.** If it isn't active, record a do-by task for this step (section 4) and finish the rest of setup. Ideas don't need signing; only an app's first iPhone build waits.
- **"Public" is said plainly before it's chosen,** because it can't be taken back once people have seen the files:
  > With Expo Launch, your app's files on GitHub are public: anyone can read them. It sends apps to the App Store only (not Google Play yet), and it's still in beta.
  > • Keep my apps private instead *(recommended)*
  > • Yes, public is fine

**The private path: Apple's key on Expo.** The key lets Expo's cloud builds make and repair each app's provisioning profile by themselves, and send builds to TestFlight; it can't make an app's first certificate, which is the sitting below (sources.md, "Step 9"). The key file is the user's: it goes from Apple's site straight to Expo's site, on the same computer, never into this chat and never into Claude's cloud. Claude never asks to see it, its name or its IDs. Do all four steps on one computer: a key made on the phone is stuck there (it can't be uploaded, emailed or shared), and has to be revoked and made again. Say so before step 1:

> This one's at a computer, about 10 minutes, once. Apple's key is a file your iPhone won't upload, so make it and add it on the same computer.

**In Chrome** (the front door's rule; D-63), at that computer: open each page below (App Store Connect, then Expo) in the user's Chrome and do the clicks between them. The user's own: Apple's terms box, Generate and Download for the key, picking the file on Expo and copying the Key ID and the Issuer ID across, and deleting the file. Claude never handles the key file, its name or its IDs. Once the key is made, read nothing on Apple's Team Keys page or Expo's form (they show the key's IDs): check Expo's list of keys only by asking the user, as step 3 says.

1. **Apple's API access**, only the first time on this Apple account:
   > **Where:** appstoreconnect.apple.com in a computer's browser, signed in, then Users and Access, then Integrations.
   > **Do:** if it shows Request Access, tap it, tick the box to agree to Apple's terms, and tap Submit. If it shows Team Keys, skip this.
   > **You'll see:** Team Keys, or a note that Apple is looking at your request.

   Ticking Apple's terms box is the user's own agreement: ask first, in one line, naming Apple's API terms. Apple says it reviews requests "case-by-case" and gives no time: if it's waiting, record a do-by task for two days later and finish setup.
2. **The key:**
   > **Where:** the same page, the Team Keys tab (not Individual Keys, and not the key under your own profile).
   > **Do:** click Generate API Key (or the + button), name it Expo, set Access to Admin, and click Generate. Then click Download on its line, once: Apple may not let you download it again.
   > **You'll see:** the key in the list with its Key ID, and the Issuer ID at the top of the Team Keys page. The file is in your computer's Downloads.

   Admin, because Expo's page names Admin access for checking and updating Apple's signing; App Manager works for Expo only with access to certificates turned on, so Admin is simpler (sources.md, "Step 9"). Team, not Individual: an individual key is tied to one person's login, and the test user found the two easy to mix up.
3. **On Expo:**
   > **Where:** expo.dev in the same computer's browser, signed in, then the menu, then "Android & iOS credentials" under Account (not Settings).
   > **Do:** add an App Store Connect API key: pick the file from Downloads, choose a team key, and copy the Key ID and the Issuer ID over from Apple's page. Save.
   > **You'll see:** the key listed. Tell me it's saved.

   The place was confirmed on the phone test of Nov 24, 2026 (sources.md); the form's own labels weren't recorded. Never ask for a screenshot of the key or the form, the Key ID, the Issuer ID, the file's name or its text in the chat: the file's name holds the Key ID.
4. **The file goes:**
   > **Where:** the computer's Downloads folder.
   > **Do:** delete the key file, then empty the trash.
   > **You'll see:** it's gone. Expo keeps its own copy, safely.

   If a key was made on the phone first, it's stuck there: say to delete it from the Files app and revoke it on Apple's Team Keys page.

**The public path: Expo Launch.** Nothing to do now. Each app is launched at launch.expo.dev with its home on GitHub, at its first iPhone build, where the user signs in with Apple and Expo sets up the signing (sources.md, "Step 9"). Its home must be public, which the build plan asks about for each app. Google Play still uses the private path's Android steps.

**Test versions on the iPhone come through TestFlight,** Apple's own test app: no registering the phone, no Developer Mode, no wait for Apple to accept the phone (sources.md, "Step 9"). Put it on the phone now:
> **Where:** the App Store app on your iPhone.
> **Do:** search for TestFlight, Apple's app, and tap Get.
> **You'll see:** TestFlight on your home screen. It stays empty until your first app's test version.

**Each app's first iPhone signing: one sitting at a computer, per app** (proved Dec 2, 2026; sources.md, "Step 9"). A cloud build can't make an app's first iPhone distribution certificate, with or without Apple's key on Expo: Expo's tool makes it only while someone answers its questions, and it looks the certificate up for each app on its own. A first iPhone build without one stops with "Distribution Certificate is not validated for non-interactive builds. Failed to set up credentials." Apple's key does let later cloud builds make and repair the app's provisioning profile. So each new app on iPhone, on the private path, gets one sitting before its first iPhone build: the build plan books it as the user's task "Set up iPhone signing for <app> (one sitting at a computer)", with a do-by date (`skills/build-plan/SKILL.md`, section 6, U-ios-signing). The Expo Launch path doesn't need it: Launch sets up the signing itself.

It's a hard stop for the user: it runs Expo's own tool on their computer, and they sign in to Expo and to Apple in it. Claude never runs Expo's tool itself, never asks what was typed into it, and never sees Apple's password or code. Say first:

> Your app's first iPhone version needs one sitting at a computer, about 20 minutes, once for this app. Expo's tool asks you to sign in to Apple there, and then makes the app's signing. After that, every build runs in the cloud again.
> • Show me *(recommended)*
> • I'll do it later

"I'll do it later" keeps the task's do-by date; only the first iPhone build waits for it.

1. **Node on the computer,** version 20 or later. If it isn't there, installing it is the user's hard stop:
   > **Where:** nodejs.org in your computer's browser.
   > **Do:** download the version marked LTS and run its installer, keeping its suggested choices.
   > **You'll see:** the installer's "finished" screen.
2. **The app's files:**
   > **Where:** your app's page on GitHub, in your computer's browser, signed in. I'll send the link.
   > **Do:** click the green "Code" button, then "Download ZIP". Open the file you downloaded, so it unpacks into a folder.
   > **You'll see:** a folder with your app's name in your Downloads.
   In Chrome (the front door's rule), Claude can open that page and click "Download ZIP"; the terminal stays the user's.
3. **Expo's tool, in the terminal.** Send the lines as their own message, in a code block, with the app's real folder in the first line (its home's name, then "-main", then the app's folder from the kit settings, appPath, if it has one). On a Mac:
   ```
   cd ~/Downloads/<home>-main/<app folder>
   npm install
   npx eas-cli@latest login
   EAS_NO_VCS=1 npx eas-cli@latest credentials:configure-build -p ios -e production
   npx eas-cli@latest logout
   ```
   On Windows (PowerShell), the first and fourth lines are `cd $HOME\Downloads\<home>-main\<app folder>` and `$env:EAS_NO_VCS=1; npx eas-cli@latest credentials:configure-build -p ios -e production`. The download has no git history, so EAS_NO_VCS tells Expo's tool to use the folder as it is (Expo's project upload page, sources.md); npm install gets the app's own building blocks, so the tool can read its settings.
   > **Where:** your computer's terminal: Terminal on a Mac, PowerShell on Windows.
   > **Do:** type the lines I sent one at a time, pressing Enter after each, and wait for each to finish. The second gets your app's building blocks, which takes a few minutes. The third signs you in to Expo in your browser. On the fourth, when it asks to sign in to your Apple account, say yes, and type your Apple email and password there, then the code your iPhone shows. Let it make a new distribution certificate, or reuse the one it offers from your account, and let it make the provisioning profile. The last line signs you out of Expo on this computer.
   > **You'll see:** the fourth line finishes with no red error. Then tell me it's done, or send a screenshot of any error.
   Never ask for a screenshot of the questions where the user types Apple's password or code. This exact sequence, from a downloaded copy, hasn't been tried end to end yet (Dec 2, 2026): if a line stops with an error, ask for a screenshot of the terminal's last lines and work through it.
4. **Tidy up:** the user deletes the downloaded folder and the ZIP. The app's files stay on GitHub, and Expo keeps the signing on its own servers.

Then close the user's task, and the first iPhone build can go. **Untested:** whether Expo's website can give an existing certificate to a new app, which would save the sitting (sources.md, "Step 9"). Don't offer it until it's tried.

**The fallback, if a first build still stops at signing.** For iPhone, after the sitting: say so plainly, ask for a screenshot of the build's error on Expo, and offer the sitting once more or Expo Launch, if the user is fine with public files. For Android, whose first signing key Expo is expected to make by itself (unverified, sources.md, "Step 9"): the same sitting, with android in place of ios in the configure line, lets Expo's tool make the app's Android key.

**The older way, only as a fallback:** registering the iPhone with Expo (a link opened on the phone, a profile installed in Settings, Developer Mode turned on, and up to 72 hours for Apple on a new membership) still works for test versions outside TestFlight, but it needs Expo's tool on a computer and a kit update for the iPhone test build. Offer it only if TestFlight can't be used, and say what it costs.

Record in section 4: the path (key on Expo, or Expo Launch), the date, and TestFlight installed. Never a key, an ID or a file name.

## 3. Done

Setup is done when the store sign-ups are started or recorded as do-by tasks (Google too, on the iPhone-first path), Apple's signing is set up (Apple's key on Expo, or the Expo Launch path chosen; or recorded as a do-by task while Apple's membership or API access is pending), and the user said "Launchwright, I have an app idea" in the home project from their phone:

> Every setup step is done, and each account carries over to every app you make. From now on, everything works from the Claude app on your phone.
> To start an app, open the Code tab, then Projects, then Launchwright home, and say "Launchwright, I have an app idea".
> • Got it *(recommended)*

If Apple is still processing the phone, or the membership isn't active yet, add one line: ideas can start now; the first app build waits for Apple. On the iPhone-first path, add: Google Play comes later, and Launchwright reminds them before the first launch.

If an idea or a mockup is already under way, say it carries on where it is instead of asking for "Launchwright, I have an app idea". A partial setup (only what a stage needs, section 1) ends when those steps are done: say so in one line, name any steps left for later, and go back to the stage.

## 4. What's recorded

- **In the home project** (from step 8 on), in project/decisions.md under Setup: each step, done or skipped, with the date; the stores (both, or iPhone first with Google later); where apps live on GitHub (the apps organization with "All repositories" and its name, or the user's own account with "only the ones I pick" or "all"); the plugin's path (account-wide, or a Project setting); whether Claude or the user made the environment. Never a password or a key.
- **User tasks with do-by dates,** with the kit's status script's ask command at the do-by level: a store account still to finish, Google's Android check on the iPhone-first path, Apple's membership, a rebuild after Apple's wait. Each says what it holds up; only that waits.
- **The time zone** in the kit's settings (step 8).
- **Who sets up each new app's home** in the kit's settings, as appHomes: automatic or self (step 8, part 4). The user changes it by asking, in the home project.
- **Whether finished changes go in on their own** in the kit's settings, as merges: automatic or self (step 8). Each app copies it when it's set up; the user changes it by asking, in the home project or in the app's.
- **Before step 8,** nothing is written anywhere: there's no project yet. Steps done before it are recorded by the first thread from what the user confirms.

## 5. Never

- Ask for, type, read back or store a password, key, sign-in code or recovery code. Apple's, Google's and Expo's sign-ins are typed by the user, on the site or app that asks.
- Pay, or start anything paid, without the user's yes; the stores' fees are theirs, and paid Expo plans are asked about each time (D-21, K3).
- Install software, or make anything public, without the user's yes.
- Make the user's GitHub organization, or any account, for them: Claude says how, and the user does it.
- Make a tap that's the user's in their Chrome (the front door's section 4, "Chrome first, where it's connected"), or drive claude.ai's own screens.
- Put a key in the Launchwright environment, or pass one to the tool that makes environments.
- Turn the plugin on for the whole account without showing the off switch first.
- Use a slash command in the user's path: the Claude phone app can't run one, and the phone's browser is the way in.
- Recommend a Google organization account to get round the 12-testers rule: no Google page says it does.
- Change Claude's permission settings, or any of the user's settings for them: the user makes each change, or approves Claude's click or the tool's prompt.
- Guess a label, a fee or a step: read the platform's page that day, and record anything new in sources.md's way, with the source and date.
