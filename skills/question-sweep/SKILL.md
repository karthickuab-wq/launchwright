---
name: question-sweep
description: Asks everything a Launchwright build will need from the user, once, before the plan is made, so the build can run without stopping for small things. Use when a new app's rules check is done (after the mockup is approved and the app has its home), when an existing app's change needs it, or when the user comes back to finish the sweep. Asks the decisions, then the accounts, then the keys, then when the user can review, one question at a time, each with a recommendation, answer options and what it holds up.
---

# The question sweep

After the mockup is approved and the app has its home and its rules list, the build still needs a few things only the user can give: decisions, accounts in their name, keys, and when they can look at progress. The sweep asks all of them now, one at a time, so the build that follows runs through the night instead of stopping for small things (spec section 6, screen 11; brief F8; lessons 13 and 16).

Follow the front door's phone and voice rules (`skills/launchwright/SKILL.md`, section 4) in every message. As there, every line the user sees is written below as a quoted line; adapt the words to the moment, keep the shape.

A worked example, a dry run on the walkthrough's sample app, is `examples/usewell.md` in this skill's folder.

## The rules for every question

1. **One question at a time,** two to four answer options, the recommended one first and marked, with one line on why (except the payment provider and library, section 1, "Payments"). Typing or talking an answer always works too.
2. **Each question says what it holds up,** in the user's words: a screen of the mockup or a thing the app does ("the sign-in screens", "recipes"), never a piece id.
3. **Every question has a way to leave it for later.** For a decision, typing "later" works; for an account or a key, "Later" is one of the options. Only the work it holds up waits (section 6).
4. **Ask only what the build truly needs from the user** (lesson 16). If a choice is cheap to undo and isn't the user's (section 2), decide it under the go-ahead rule, write it in the project's decisions under "To review", and don't ask.
5. **Never ask again what's already answered:** in the description, the mockup's comments, the project's decisions, or an earlier sweep. Read them first.
6. **Never guess a fact.** A number or a claim in a question (what similar apps charge, what a service costs, what a store requires) comes from the market check, the rules list, or the service's own page read today, and you can say where it came from if asked. If you can't find it, leave the claim out rather than guess.
7. **Never ask for a key, a password or a code in the chat.** If the user pastes one, don't repeat it; ask them to make a new one, because the old one has been seen.
8. **Money is asked every time.** If an account or a choice costs money, say so before the user does anything, with the free way first and recommended when there is one (the front door, section 5).

## 1. Before the first question: make the list

Read, without saying anything to the user yet:
- the confirmed description (its money line, its outside services, its open questions)
- the market deep dive, for what similar apps do and what people pay for them
- the rules list, for anything the stores, a service or a law require that needs a choice. A law filed with "if" waits on where the app is offered first, so that question's options can say what a place brings, from the list (*"adds the EU's privacy and AI rules"*)
- the design guide and the mockup's notes and comments, for anything they left to the sweep (for example a note saying "the sign-in method is a question-sweep decision")
- the project's decisions, and the sweep's own file if an earlier sweep began
- the kit's settings, for the user's time zone

Make the list of questions in this order, the order of spec section 6:

1. **Decisions.** First, **the core job,** if the description has no "Core job:" line (one confirmed before it had one): what people open the app to get done, in one line, asked as the first decision with likely options drawn from "What version 1 does" (Q-core). Version 1 is built around it (`skills/build-plan/SKILL.md`, section 3). Then the choices the build needs that are the user's (section 2). The usual ones: how people sign in, what's free and what's paid, the price, which countries the app is for first, anything the description's open questions name, and any choice that decides whether a service is needed at all. Ask a choice that removes or adds a service before the accounts, so the accounts list is right. If the app uses AI, sign-in, payments, notifications or maps, `skills/app-services/SKILL.md` says which decision, account and key each one adds; for AI that includes which AI service, asked as its section 3 shows. The payment questions come right after the price ("Payments", below). Then the last decisions, in this order. **The support address** (Q-support), for every app: the email address the app's Contact us opens, which people write to once it's live (the starter's `npm run check:ready` refuses the stand-in; D-51), with the user's own address recommended unless they'd rather make one for the app, never guessed; it holds up the first test version, since the check before it refuses the stand-in. For a phone app, **crash reports once it's live** (Q-crash), Expo Observe, with "Not in version 1" recommended (section 3, and `skills/app-services/SKILL.md`, section 2, "Crash reports, optional"; D-52). Last, when the rules list has Google's tester rule (an Android app on a personal Google Play account made after Nov 13, 2023), **who the testers will be** (Q-testers, section 3a; D-57), even when Google Play is a later phase: finding 12 people takes longest of anything the user does.
2. **Accounts.** One for each outside service this app needs that the user doesn't have yet, after the decisions are in. Never one the user already has: first read the account list (`accounts-list.md` in this skill's folder says where it comes from and its exact form), then the accounts setup already made (GitHub, Expo, Apple, Google) in the kit's records, and only if a service is on neither add it here. Then, when `accounts-list.md` says so, its one question, A-list: whether to keep that list. A company on the list is never asked about again, not even "do you have one?"; the only question it can still bring is which of the user's accounts with it to use, when that matters. Never ask for, or write anywhere, a login, password, user name or email address for any account.
3. **Keys.** One for each key those services need, by name only, and only test keys that version 1 or its build really uses. Production keys never go to the cloud (spec section 10), so they're not asked here; the launch preparation covers them.
4. **When the user can review.** Always last. If the kit's settings have no time zone, ask it first, as part of this question.

Give each question a short id, such as Q-signin, Q-price, A-recipes or K-recipes (Q for a decision, A for an account, K for a key, R-window for the review window). The plan uses these ids for the work each one holds up.

**Payments.** An app that charges gets its payment questions among the decisions, after the price: for a phone app, whether in-app purchase goes through RevenueCat, the one library the kit sets up through its API (Q-paylib, `skills/app-services/SKILL.md`, section 5); for a web app, who takes the payments (Q-payprovider, its section 5b), and whether the site gets its own address (Q-domain, its section 5b, step 9), a money question with the free address first. The payment provider and the library are the one exception to rule 1: no option is marked recommended, because the user picks (Launchwright's owner, Dec 2, 2026). The options are still in a fixed order with each one's fee from its page today, and if the user asks which is best, give the facts for their app and leave the choice theirs. The provider's account is an account question (A-pay), and Claude sets up the rest through the provider's connection (its section 5a), so the provider brings no key question unless the app needs a server route.

Then open with the count, so the user knows how long it is:

> Now everything the build needs from you, asked once: 7 decisions, 1 account, 1 key, then when you can review. One at a time.

If a decision changes the list (in the examples, choosing RevenueCat for in-app purchase adds its account; "Email and password" would add an email service), the questions after it count the new total, and say the new count in one line when the accounts start:

> That adds one account, RevenueCat. 2 accounts to go.

The examples in this skill are one sweep that starts at ten and grows to eleven, in this order: sign-in, sharing, the Plus price, RevenueCat for in-app purchase (its yes adds RevenueCat's account), the support address, crash reports and the testers (the 7 decisions), then the recipe service's account, RevenueCat's account, the recipe service's key, and when the user can review.

## 2. What's the user's, and what isn't

Ask the user about:
- names, prices and money: free or paid, what the paid plan includes, the price
- who the app is for and where it's offered first
- how people sign in, and what personal information the app keeps
- anything that changes what version 1 does
- accounts in their name, keys, and anything that costs money
- anything hard to undo

Decide yourself, and list under "To review": colours, wording, layout details, which free library or approach the builders use, the order of the work, and anything else the user would shrug at. A price is always the user's: suggest it with a reason, and always offer "Something else".

## 3. Asking a decision

Show the question number, what kind it is, and what it holds up on one line, then the question:

> Question 1 of 10 · a decision · holds up the sign-in screens
> **How do people sign in?**
> • Sign in with Apple and Google *(recommended: one tap, and no password to lose)*
> • Email and password
> • No accounts in version 1

When an option has a cost the user can't see (it adds an account, a service or a price), say so in its line:

> • Email and password *(adds an email service to your accounts)*

**Version 1 first.** When an option adds a feature the core job doesn't need, "Not in version 1" comes first and is recommended. That answer is a decision like any other, recorded in the user's words, and the plan puts the feature on its Later list (`skills/build-plan/SKILL.md`, section 3). It isn't a skipped question: nothing waits on it. A feature the stores or the law require with a choice the user made (account deletion once there's sign-in) isn't optional, so don't ask about it.

> Question 2 of 10 · a decision · holds up the sharing screen
> **Should families share one kitchen in version 1?** Your core job doesn't need it.
> • Not in version 1 *(recommended: it waits on your Later list, and version 1 is finished sooner)*
> • Yes, in version 1

When the question rests on a fact, give the fact first, from the market check or the rules list:

> Question 3 of 10 · a decision · holds up the Plus screen
> **What should Plus cost?** The closest apps charge $4.99 to $7.99 a month.
> • $2.99 a month *(recommended: under the others, easy to say yes to)*
> • $1.99 a month
> • $19.99 a year
> • Something else

**Crash reports are off unless the user turns them on.** Read Expo's Observe pages that day (`skills/app-services/sources.md`, "Crash reports") and say what it records, what it adds to the store privacy answers, that its error reports are a preview, and what it costs, before the options. "Not in version 1" is recommended: Google Play's own crash reports and the testers' notes cover version 1, and it can be turned on with any later version.

> Question 6 of 11 · a decision · holds up nothing in version 1
> **Should the app send crash reports to Expo once it's live?** Expo Observe records the errors and crashes people run into, the phone's model and system, a random ID for the install and the country, and keeps them 90 days; its error reports are still a preview. It adds crash data, diagnostics, a device ID and a rough location to the privacy answers in both stores, though never linked to a person. Free up to 100,000 events a month.
> • Not in version 1 *(recommended: fewer privacy answers, and you can turn it on later)*
> • Yes, from version 1

## 3a. Google's testers (Q-testers)

Google needs 12 testers opted in to a closed test for 14 days in a row before a new personal account's app can go on Google Play (the rules list; launch preparation's tester plan, `skills/launch-prep/SKILL.md`, section 5). People are the slow part, so the list starts now, weeks before the test, and launch preparation's tester plan picks it up about a week before:

> Question 7 of 11 · a decision · holds up Google Play's launch
> **Who could your Google testers be?** Google needs 12 people to try Usewell on an Android phone for 14 days in a row before it can go on Google Play. I'd aim for 15, in case one or two drop out. Starting the list now saves weeks later.
> • Family and friends *(recommended: the easiest to keep for 14 days)*
> • Coworkers
> • People who'd use Usewell
> • A mix of these

Typing names or a group of people works too. Then:
1. **Draft the ask** the user sends, in their voice, from the description: what the app does in one line, that Google needs testers on an Android phone, that a link comes around the time of the test (give the month the plan expects, or "in a few weeks"), that they join with their Google account and stay in for 14 days even if they stop using it, and that honest feedback is welcome. For "People who'd use Usewell", make it a short post for where those people are, and say they need an Android phone. Show it in the chat, ready to copy:
   > Here's a message you can send. Copy it, change anything, and send it yourself:
   > "Hi! I've made an app called Usewell that shows what to cook before food goes off. Before it can go on Google Play, Google needs 12 people to test it on an Android phone for 14 days in a row. Would you be one? I'll send you a link in January; you join with your Google account and keep it for 14 days, even if you stop using it. Honest feedback welcome!"
   The user sends it; Claude never does (a message to real people).
2. **Start the list early:** record a task for it with the status script's ask command, at the do-by level, id U-tester-list, text "Ask 15 people to be your Google testers", holding "Google Play's launch", with a do-by about two weeks from today (the review window isn't asked yet, so it isn't fitted to it). It shows on the status page with its day. The plan's own tester task, for the closed test itself, comes later (`skills/build-plan/SKILL.md`, section 6).
3. **Never a paid tester service** unless the user asks for one and says yes to its price, asked as a money question with the free way first (the front door, section 5). Never suggest one, and never a way round Google's rule.

Save the answer in the user's words, with the group or names they gave, and the drafted ask, under Decisions. The names themselves are the user's: write down only the groups unless they ask you to keep the list.

## 4. Asking for an account

One service at a time. Say what it's for and what it costs, then **Where**, **Do** and **You'll see**, read from the service's own sign-up page today. If the page can't be read from here, say so and ask the user to open it and send a screenshot; never write the steps from memory (lesson 7). Signing up with Google comes first in the **Do** line, as everywhere in the kit (`skills/setup-assistant/SKILL.md`, "Accounts: Google first"): where the page read today shows it, "Continue with Google" is the recommended way, said plainly. Where the page couldn't be read and the user hasn't sent a screenshot yet (Stripe's and RevenueCat's weren't readable, D-82), the steps wait for the screenshot as above; the only fallback, when the user wants to go ahead without one, is a **Do** line that says "Continue with Google, if you see it", never a step stated as fact.

> Question 8 of 11 · an account · holds up recipes
> Recipes come from a recipe service. It needs a free account in your name.
> **Where:** Spoonbase's website, the sign-up page.
> **Do:** make a free developer account. Tap "Continue with Google" *(recommended: quickest)*.
> **You'll see:** a dashboard showing your key.
> Don't paste the key here. The next question says where it goes.
>
> • Done
> • Later *(only the recipe work waits)*

If the service costs money, say what and link its price page first, and offer the free way when there is one:

> The receipt service charges after 500 scans a month. Here's its price page.
> • Read receipts on the phone instead *(recommended: free, and the photos stay on the phone)*
> • Yes, use the paid service

The user makes the account and enters any sign-in code themselves. Claude never makes an account for them and never sees their password.

Chrome first, by the front door's rule (`skills/launchwright/SKILL.md`, section 4, "Chrome first, where it's connected"): where Claude in Chrome is connected, Claude opens the service's sign-up page in the user's Chrome and does the clicks there, and the account, its sign-in and any key stay the user's taps.

## 5. Asking for a key

Every key follows the keys skill (`skills/keys/SKILL.md`), which this section doesn't repeat. Before the question, work out from its section 3 where this key goes, from the service's own docs, read today:
- **The app's own server code uses it** (a secret key the app needs to do its job): an environment variable on Expo, in the development and preview environments (its row 2)
- **The build's own sessions use it,** to set the service up or test against its test mode: a network secret on this app's own keys environment in Claude's settings (its row 1)
- **Both,** when the app uses it and the build tests against it: the user adds the same test key in both places, one after the other
- **Never** the environment the Project's threads use, never inside the app for a secret key, and never a production key (that waits for launch)

Then ask, saying where it goes in plain words:

> Question 10 of 11 · a key · holds up recipes
> Recipes need a test key from Spoonbase. It goes in two safe places: your app's settings on Expo, and Usewell's own keys in Claude's settings. I can use it, but I never see it. Never paste it here.
> • Show me how *(recommended)*
> • Later *(only the recipe work waits)*

"Show me how" goes on with the keys skill's steps (its section 4), one screen at a time, each with **Where**, **Do** and **You'll see** and a tap to say it's done, and the key's name sent on its own line to copy. The keys skill also checks the key works, without showing it, the first time a session needs it.

## 6. When the user can review

The last question. It books every checkpoint of the plan into a time the user really looks:

> Question 11 of 11 · the last one · holds up the plan
> **When can you usually look at something new?** I'll book every checkpoint into that time.
> • Weekday evenings, 7 to 9 pm *(recommended: builds finish overnight, you check after work)*
> • Weekend mornings
> • Any time, as soon as it's ready

Offer times that fit what the user has said about their days, if anything; otherwise these three. If the kit's settings have no time zone, ask it first, in one line with their likely zone as the recommended option, worked out from what they've said (a city, a time) and never assumed:

> Which time zone are you in? I'll show every time in it.
> • Chicago time *(recommended: you mentioned Chicago)*
> • Somewhere else

## 7. Skipping, and stopping part-way

- **A skipped question** ("Later", or "skip"): say in one line what waits, then go on.
  > Fine. Only the recipe work waits; everything else goes ahead.

  Save it under "Skipped" with what it holds up. The plan marks the work that waits on it, and when the build reaches that work, the build relay asks it again as a blocking question, shown on the status page and in the chat (`skills/build-relay/SKILL.md`, section 6).
- **"Not now," or the user goes quiet:** everything answered so far is already saved. Record the sweep as waiting on the user with the kit's status script: its ask command, id "sweep", level fyi, holding up "the plan". The front door then shows it under "Waiting on you", and offers it first next time.
- **Coming back:** read the sweep's file, then carry on at the first question that isn't answered or skipped, with one line:
  > 7 of 11 answered. Next: two accounts.

## 8. Saving

Save after **every** answer, so a session started from the phone picks up exactly where this one stopped.

1. **The sweep's answers** go in the project folder's questions file, under the kit's headings (Decisions, Accounts, Keys, Review window, Skipped). One entry for each question:
   - a "###" heading with the id and the question, such as "### Q-signin · How do people sign in?"
   - **Asked:** the date, and the options offered, the recommended one marked
   - **Answer:** in the user's words, or "skipped" or "waiting"
   - **Holds up:** what the user was told it holds up
   - for an account: the service, what it costs, and whether it's made (never a login, user name or email address)
   - when the user makes a new account during the sweep or the build, also add it to the account list as `accounts-list.md` says, so no later build asks again
   - for a key: what the keys skill records (its section 9): the key's name, the service, what it's for, where it's kept, test or live, and whether it's added; never the key itself

   Write the entries for the whole list the first time you save, with "waiting" as the answer, so the order and the count survive a new session.
2. **Every decision the user made** also goes in the project's decisions, under "Decided by the user": what was chosen, the date, and the options they had. Choices you made under the go-ahead rule go under "To review", with why and how to undo it.
3. **The review window and time zone** go in the kit's settings too: timeZone as a time zone name (such as America/Chicago), and reviewWindow as an object with label (the user's words), days (three-letter lowercase days, such as mon), and from and to as 24-hour times (both null for "any time"). For example: `{"label": "Weekday evenings, 7 to 9 pm", "days": ["mon","tue","wed","thu","fri"], "from": "19:00", "to": "21:00"}`.
4. **Don't rewrite the confirmed description.** A decision that changes what version 1 does or which services it uses is recorded as a decision; the plan reads the description and the decisions together.
5. **Commit and push** to the project's working branch, as the project's `AGENTS.md` says, after each answer. If the project has no working branch (only the user pushes), commit and say so at the end.

## 9. The end of the sweep

When the last question is answered or skipped, close the "sweep" item if one was recorded (the status script's answered command), and say what's in and what waits, in one short message:

> That's everything. 9 answered, 1 for later: the recipe key, which holds up recipes.
> Next, the plan: what version 1 includes, how long it takes, and when you'll check it.
> • Show me the plan *(recommended)*
> • Not now

Then hand over to the plan (`skills/build-plan/SKILL.md`). It reads the sweep's file for the review window, the skipped questions and what each holds up.
