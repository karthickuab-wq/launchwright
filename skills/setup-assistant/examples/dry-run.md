# Dry run: setup for the walkthrough's sample user

A dry run of the setup assistant for the user behind the walkthrough's sample app (Usewell, the podcast-idea recipe app). First done on Nov 18, 2026, on a computer; redone on Nov 24, 2026 for the phone-first setup (D-27). The user is made up: they have an iPhone and no Android phone, no Apple membership yet, no Google account yet, and their time zone is America/Chicago, as in the question sweep's dry run. No site was clicked and no account touched; each step's labels come from the pages in `skills/setup-assistant/sources.md`, read on those days. Lines starting with `>` are what Claude shows the user; the user's replies are in plain text.

## Where it started (section 1)

The user had added Launchwright from their phone's browser (the README's way) and said "set me up" in a chat in the Claude app on their iPhone. Claude had no browser of the user's, so every step outside the chat was Where / Do / You'll see, checked by screenshot.

## Step by step

| Step | What happened | Recorded later by the home project's first thread |
| --- | --- | --- |
| 1 | "I have both": a Max plan and the phone app | Done, Nov 24 |
| 2 | "Show me Apple first": enrolled in the Apple Developer app on the iPhone, paid Apple's fee themselves; Apple's review pending. Google: "I don't have an Android phone", then "iPhone first, Google later" | Apple: a do-by task, due when step 9 needs it. Google: a do-by task, due when the first launch's plan needs it; stores: iPhone first |
| 3 | Had a GitHub account. Picked "In a free organization just for apps": made usewell-apps on github.com in the phone's browser, then installed Claude's GitHub app on it with "All repositories", and sent a screenshot | Done; apps live in the organization, all of its repositories |
| 4 | Made an Expo account (the user typed their own password on expo.dev). Connected GitHub under "Connections" and picked the organization when Expo's GitHub app asked | Done |
| 5 | This chat had no tool to make environments, so the user made "Launchwright" from Claude's steps: "Custom", the default list ticked, the sites pasted from one message. Screenshot checked: the name, "Custom" and the sites | Done; made by the user |
| 6 | "Got it": Claude said each build keeps a status page that shows what needs them, and that the phone won't buzz for it | Done |
| 7 | Launchwright was already on the account. Claude showed the off switch: the plugin's page had only Remove, no "Disable plugin" switch, so that's the one it named | Plugin: account-wide |
| 8 | Made launchwright-home from the starter on github.com ("Use this template", owner usewell-apps, Private); no access step, since the organization has "All repositories". Made "Launchwright home" in the Claude app's Code tab with the Launchwright environment; no Plugins section in its settings (screenshot). The first thread asked the time zone (America/Chicago, recommended from the city they'd named) | Done; time zone saved |
| 9 | Waits for Apple's membership | A do-by task |

## Step 9, as it went

Rewritten on Nov 24, 2026, after the phone test showed Apple's key needs a computer (no site was clicked; labels from `skills/setup-assistant/sources.md`, "Step 9" and "Phone test, Nov 24, 2026: Apple's key"):

> **Step 9 of 9 · Apple signing, once**
> Your iPhone apps need Apple's signing. Two ways:
> • Keep my apps private: a key from Apple, about 10 minutes at a computer, once *(recommended)*
> • My apps can be public: Expo Launch, no key
> • My Apple membership isn't active yet

Keep my apps private. App Store Connect's Integrations page showed Request Access, so Claude asked first:

> To make the key, Apple asks you to agree to its API terms, once. OK to tick that box?
> • Yes *(recommended)*
> • Not now: only the first iPhone build waits

Yes. Apple's request was approved the same day in this made-up run (Apple gives no time). At their computer, the user made a team key named Expo, with Admin access, downloaded it, added it on expo.dev under "Android & iOS credentials" and said it was saved; Claude asked for no screenshot of it, its IDs or its file. Then the user deleted the file from the computer's Downloads, and put TestFlight on the iPhone.

Recorded: Apple signing, key on Expo, Nov 18; TestFlight installed. The first app's first iPhone build is still the real test of the key.

## Done

> Every setup step is done, and each account carries over to every app you make. From now on, everything works from the Claude app on your phone.
> To start an app, open the Code tab, then Projects, then Launchwright home, and say "Launchwright, I have an app idea".
> • Got it *(recommended)*

With the two extra lines: ideas can start now, and the first app build waits for Apple; Google Play comes later, and Launchwright reminds them before the first launch.

The user said "Launchwright, I have an app idea" from the phone, and the front door opened the idea intake.

## What the dry run showed

- Step 6 sets nothing up: each app's status page comes with its first build, so the step only says where to look.
- With the apps organization on "All repositories", step 8's access step, and each new app's, disappears.
- Nothing in steps 1 to 8 needed a computer. Unverified until Launchwright's phone tests: making the organization and Claude's install on it from the phone's browser, Expo's GitHub app offering the organization, the Project from the Claude app. The Claude app's notifications were tested on Nov 24 and don't arrive for a Project thread, so step 6 points to the status page and the Project's chat instead.
- Step 9 no longer puts a sample app on the phone: TestFlight needs each app's own entry on Apple's site, and a sample would leave a stray app in the user's Apple account. The key alone doesn't let a cloud build make an app's first certificate (proved Dec 2, 2026; sources.md, "Step 9"), so the build plan books each app's one sitting at a computer before its first iPhone build, and that build early.
- Since Dec 2, 2026 (D-66), setup is a side step the user starts when they choose: a user like this one may begin with the idea and its mockup, and do setup alongside or only when a stage needs it. This run shows the whole setup done in one go.
- Short mode (D-67): a user who says "Set them up now" when a mockup is approved does only steps 3, 4 (the Expo account alone), 5 and 8, less than 10 minutes (D-82, D-85), and goes straight back to the app's home; this run's steps 2, 6 and 9 would come later, when a stage needs them.
