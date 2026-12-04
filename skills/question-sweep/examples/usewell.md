# Dry run: the question sweep for Usewell

A dry run of the question-sweep skill on the walkthrough's sample app, done on Nov 18, 2026. The app, its market check and its recipe service (Spoonbase) are made up, as in the walkthrough, so no service page was read; in a real sweep, the account's **Where / Do / You'll see** comes from the service's own sign-up page, read that day. Lines starting with `>` are what Claude shows the user; the user's replies are in plain text.

**Updated Dec 2, 2026** to the sweep's current order: the core job first (a description from before the "Core job:" line), the payment question right after the price, then the support address, crash reports and the testers last (D-51, D-52, D-57), with RevenueCat as the one in-app purchase library the kit offers. The questions added that day weren't asked of a real user; RevenueCat's figures are the ones `skills/app-services/sources.md` recorded on Nov 25, 2026, where a real sweep reads its price page that day.

## What Claude read first (section 1)

- **The description** (from the idea-intake voice dry run, `skills/idea-intake/examples/voice.md`; Usewell is the name the user chose at screen 6 for the idea first called Use It Up): money is "free, with a paid monthly plan; the user expects about a couple of dollars a month. The price is set later, at the question sweep". Outside services: a recipe service, receipt reading, and the stores' in-app purchases. Open questions: none.
- **The market check** (`skills/market-check/examples/usewell.md`): the closest apps' Google Play pages show only the range of all their in-app purchases, not a plan's price, so the check found no monthly prices to compare with. The price question gives no comparison (rule 6).
- **The rules list** (`skills/rules-check/examples/usewell.md`): Google's tester rule is in it (a personal Google Play account made in 2026), so the testers are the last decision. A store rule that shapes an option, for example around sign-in, is read from the list and shown with its source; rules that need no choice from the user (such as letting people delete their account) go to the build, not to a question.
- **The mockup's notes:** "the sign-in method is a question-sweep decision"; "the price is a sample, the question sweep asks". The Plus screen's three features were approved with the mockup, so what Plus includes isn't asked again.
- **The project's decisions:** none yet. **The kit's settings:** time zone America/Chicago, from setup.

## The list Claude made

| # | Id | Group | Question | Holds up | Why it's asked |
| --- | --- | --- | --- | --- | --- |
| 1 | Q-core | decision | What do people open Usewell to get done? | the plan | The description has no "Core job:" line yet |
| 2 | Q-signin | decision | How do people sign in? | the sign-in screens | Left to the sweep by the mockup |
| 3 | Q-receipts | decision | How are receipts read? | adding food by receipt | Decides whether a receipt service, an account and a key are needed at all |
| 4 | Q-price | decision | What should Plus cost? | the Plus screen | A price is always the user's |
| 5 | Q-paylib | decision | Plus through RevenueCat? | the Plus screen | The payment question comes right after the price; RevenueCat takes a share past a free amount |
| 6 | Q-countries | decision | Where is Usewell for, first? | store preparation | Sets the stores' countries, the currency and the recipes' units |
| 7 | Q-support | decision | Which email should people use to reach you? | the first test version | Contact us writes to it, and it's public |
| 8 | Q-crash | decision | Should the app send crash reports to Expo once it's live? | nothing in version 1 | Off unless the user turns it on |
| 9 | Q-testers | decision | Who could your Google testers be? | Google Play's launch | The rules list has Google's tester rule; finding people takes longest |
| 10 | A-recipes | account | A recipe service account | recipes | The description's recipe service |
| 11 | K-recipes | key | The recipe service's test key | recipes | The app's recipe screens call the service through the app's own server code, and the recipe work's tests call it too, so the key goes on Expo and on Usewell keys (the keys skill, section 3, rows 2 and 1) |
| 12 | R-window | review window | When can you usually review? | the plan | Always last |

Q-paylib's answer added a 13th: A-pay, a RevenueCat account, holding up Plus.

Decided under the go-ahead rule, not asked: the reminder's default time (6 pm, as in the mockup; the user can change it in the app) and the recipes' language (English). Both go under "To review" in the project's decisions.

The stores' own accounts aren't asked here: the Apple and Google accounts came from setup, and the store entries are the user's tasks in the plan. RevenueCat's account is, once the user chose it.

## The conversation

> Now everything the build needs from you, asked once: 9 decisions, 1 account, 1 key, then when you can review. One at a time.

> Question 1 of 12 · a decision · holds up the plan
> **What do people open Usewell to get done?** Everything in version 1 is built around it.
> • See what to cook tonight from food that's about to go off *(recommended: it's what the rest of the app serves)*
> • Keep track of what's in the kitchen
> • Find quick recipes

See what to cook tonight

> Question 2 of 12 · a decision · holds up the sign-in screens
> **How do people sign in?**
> • Sign in with Apple and Google *(recommended: one tap, and no password to lose)*
> • Email and password *(adds an email service to your accounts)*
> • No accounts in version 1 *(simpler, but the kitchen stays on one phone)*

Sign in with Apple and Google

> Question 3 of 12 · a decision · holds up adding food by receipt
> **How should receipts be read?**
> • On the phone itself *(recommended: free, and the photos never leave the phone)*
> • By a receipt service *(adds an account and a key, and may cost money)*

On the phone

> Question 4 of 12 · a decision · holds up the Plus screen
> **What should Plus cost?** You said about a couple of dollars a month.
> • $2.99 a month *(recommended: close to what you said, easy to say yes to)*
> • $1.99 a month
> • $19.99 a year
> • Something else

$2.99 a month

> Question 5 of 12 · a decision · holds up the Plus screen
> **Plus goes through Apple's and Google's own payment systems, set up with RevenueCat. Is that OK?** It's free until the app earns $2,500 a month, then 1% of what it earns. It checks purchases and shows who's paying, and I set up its plans on both stores for you once you've made the account.
> • Use RevenueCat
> • Let's talk about it

Use RevenueCat

> Question 6 of 12 · a decision · holds up store preparation
> **Where is Usewell for, first?** It sets the stores' countries, the prices' currency and the recipes' units.
> • The US only *(recommended: one currency and one set of units for version 1)*
> • English-speaking countries
> • Everywhere the stores reach

The US only

> Question 7 of 12 · a decision · holds up the first test version
> **Which email should people use to reach you about Usewell?** Contact us in the app writes to it, and it shows on the support page and in both stores, so anyone can see it.
> • Your usual email *(recommended: you see every message, and so does the live watch)*
> • A new address just for Usewell

My usual email

> Question 8 of 12 · a decision · holds up nothing in version 1
> **Should the app send crash reports to Expo once it's live?** Expo Observe records the errors and crashes people run into, the phone's model and system, a random ID for the install and the country, and keeps them 90 days; its error reports are still a preview. It adds crash data, diagnostics, a device ID and a rough location to the privacy answers in both stores, though never linked to a person. Free up to 100,000 events a month.
> • Not in version 1 *(recommended: fewer privacy answers, and you can turn it on later)*
> • Yes, from version 1

Not in version 1

> Question 9 of 12 · a decision · holds up Google Play's launch
> **Who could your Google testers be?** Google needs 12 people to try Usewell on an Android phone for 14 days in a row before it can go on Google Play. I'd aim for 15, in case one or two drop out. Starting the list now saves weeks later.
> • Family and friends *(recommended: the easiest to keep for 14 days)*
> • Coworkers
> • People who'd use Usewell
> • A mix of these

Family and friends

> Here's a message you can send. Copy it, change anything, and send it yourself:
> "Hi! I've made an app called Usewell that shows what to cook before food goes off. Before it can go on Google Play, Google needs 12 people to test it on an Android phone for 14 days in a row. Would you be one? I'll send you a link in a few weeks; you join with your Google account and keep it for 14 days, even if you stop using it. Honest feedback welcome!"

Claude recorded U-tester-list, "Ask 15 people to be your Google testers", with a do-by of Wed Dec 2, about two weeks out.

> That adds one account, RevenueCat. 2 accounts to go.

> Question 10 of 13 · an account · holds up recipes
> Recipes come from a recipe service. It needs a free account in your name.
> **Where:** Spoonbase's website, the sign-up page.
> **Do:** make a free developer account.
> **You'll see:** a dashboard showing your key.
> Don't paste the key here. The next question says where it goes.
>
> • Done
> • Later *(only the recipe work waits)*

Done

> Question 11 of 13 · an account · holds up Plus
> Plus needs a RevenueCat account in your name. Once it's made, you connect it to me with one tap, and I set up Plus there and on both stores.
> **Where:** RevenueCat's website, the sign-up page.
> **Do:** make a free account.
> **You'll see:** RevenueCat's dashboard.
>
> • Done
> • Later *(only Plus waits)*

Done. The connection's consent tap is the next step, with app services' Where / Do / You'll see (`skills/app-services/SKILL.md`, section 5a); a real sweep reads RevenueCat's sign-up page that day for this account's steps.

> Question 12 of 13 · a key · holds up recipes
> Recipes need a test key from Spoonbase. It goes in two safe places: your app's settings on Expo, and Usewell's own keys in Claude's settings. I can use it, but I never see it. Never paste it here.
> • Show me how *(recommended)*
> • Later *(only the recipe work waits)*

"Show me how" would go on with the keys skill's steps (`skills/keys/SKILL.md`, section 4): the name SPOONBASE_KEY on its own line, then the Expo variable (development and preview, Sensitive), then the Usewell keys environment and its network secret for Spoonbase's host, each with Where / Do / You'll see. The user taps Later.

> Fine. Only the recipe work waits; everything else goes ahead.

> Question 13 of 13 · the last one · holds up the plan
> **When can you usually look at something new?** I'll book every checkpoint into that time.
> • Weekday evenings, 7 to 9 pm *(recommended: builds finish overnight, you check after work)*
> • Weekend mornings
> • Any time, as soon as it's ready

Weekday evenings

> That's everything. 12 answered, 1 for later: the recipe key, which holds up recipes.
> Next, the plan: what version 1 includes, how long it takes, and when you'll check it.
> • Show me the plan *(recommended)*
> • Not now

## What was saved

**The project's questions file** (after the last answer; each answer was saved and committed as it came):

```markdown
# The question sweep

Everything the build needs from the user, asked once before it starts, with the answers in the user's words.

## Decisions

### Q-core · What do people open Usewell to get done?
- **Asked:** Dec 2, 2026 (added to this dry run). Options: See what to cook tonight from food that's about to go off (recommended); Keep track of what's in the kitchen; Find quick recipes
- **Answer:** See what to cook tonight
- **Holds up:** the plan

### Q-signin · How do people sign in?
- **Asked:** Nov 18, 2026. Options: Sign in with Apple and Google (recommended); Email and password; No accounts in version 1
- **Answer:** Sign in with Apple and Google
- **Holds up:** the sign-in screens

### Q-receipts · How should receipts be read?
- **Asked:** Nov 18, 2026. Options: On the phone itself (recommended); By a receipt service
- **Answer:** On the phone
- **Holds up:** adding food by receipt

### Q-price · What should Plus cost?
- **Asked:** Nov 18, 2026. Options: $2.99 a month (recommended); $1.99 a month; $19.99 a year; Something else. No price comparison shown: the market check found no plan prices
- **Answer:** $2.99 a month
- **Holds up:** the Plus screen

### Q-paylib · Plus through RevenueCat?
- **Asked:** Dec 2, 2026 (added to this dry run). Options: Use RevenueCat; Let's talk about it (none recommended: a money question the user picks). Free until the app earns $2,500 a month, then 1% (RevenueCat's pricing page as `skills/app-services/sources.md` recorded it on Nov 25, 2026)
- **Answer:** Use RevenueCat
- **Holds up:** the Plus screen

### Q-countries · Where is Usewell for, first?
- **Asked:** Nov 18, 2026. Options: The US only (recommended); English-speaking countries; Everywhere the stores reach
- **Answer:** The US only
- **Holds up:** store preparation

### Q-support · Which email should people use to reach you?
- **Asked:** Dec 2, 2026 (added to this dry run). Options: Your usual email (recommended); A new address just for Usewell
- **Answer:** My usual email (the address goes in the decisions file and in app.json's `expo.extra.supportEmail`; left out of this example)
- **Holds up:** the first test version

### Q-crash · Should the app send crash reports to Expo once it's live?
- **Asked:** Dec 2, 2026 (added to this dry run). Options: Not in version 1 (recommended); Yes, from version 1
- **Answer:** Not in version 1
- **Holds up:** nothing in version 1

### Q-testers · Who could your Google testers be?
- **Asked:** Dec 2, 2026 (added to this dry run). Options: Family and friends (recommended); Coworkers; People who'd use Usewell; A mix of these
- **Answer:** Family and friends. Drafted ask shown for the user to send themselves; U-tester-list recorded, do-by Wed Dec 2
- **Holds up:** Google Play's launch

## Accounts

### A-recipes · A recipe service account
- **Asked:** Nov 18, 2026. Service: Spoonbase, free account
- **Answer:** Done (the user made it)
- **Holds up:** recipes

### A-pay · A RevenueCat account
- **Asked:** Dec 2, 2026 (added to this dry run). Service: RevenueCat, free until the app earns $2,500 a month, then 1%
- **Answer:** Done (the user made it; the connection's consent tap came next)
- **Holds up:** Plus

## Keys

### K-recipes · The recipe service's key
- **Asked:** Nov 18, 2026. Key name: SPOONBASE_KEY. Service: Spoonbase, a test key, for recipes. Where it goes: Expo, development and preview, sensitive, for the app's server code; and a network secret on Usewell keys, for Spoonbase's host (from its docs), for the recipe work's tests
- **Answer:** skipped (not added yet)
- **Holds up:** recipes

## Review window

### R-window · When can you usually look at something new?
- **Asked:** Nov 18, 2026. Options: Weekday evenings, 7 to 9 pm (recommended); Weekend mornings; Any time, as soon as it's ready
- **Answer:** Weekday evenings
- **Holds up:** the plan

## Skipped

- **K-recipes,** the recipe service's key. Holds up recipes. The build relay asks it again when the recipe work is next.
```

**The project's decisions,** under "Decided by the user": Q-core, Q-signin, Q-receipts, Q-price, Q-paylib, Q-countries, Q-support, Q-crash and Q-testers, each with its date and options. Under "To review": the reminder's default time (6 pm; undo by changing one setting) and the recipes' language (English; undo by changing one setting).

**The kit's settings:**

```json
"timeZone": "America/Chicago",
"reviewWindow": { "label": "Weekday evenings, 7 to 9 pm", "days": ["mon", "tue", "wed", "thu", "fri"], "from": "19:00", "to": "21:00" }
```

## Checked against the skill

- The questions came in the skill's order (section 1): the core job first, the other decisions with the payment question right after the price, then the support address, crash reports and the testers last (1 to 9), then the accounts (10 and 11), the key (12) and the review window (13, last).
- RevenueCat's question marked no option recommended and gave its fee, because the library is the user's pick (section 1, "Payments"); choosing it added its account, and the new count was said in one line when the accounts started.
- The testers question drafted an ask for the user to send themselves and recorded U-tester-list with a do-by about two weeks out (section 3a).
- One question at a time; each shows its number, its kind and what it holds up; two to four options, the recommended one first with one line on why.
- The price question shows no comparison, because the market check found no plan prices; its reason rests on what the user said in the description. "Something else" was offered; the price is the user's.
- The receipt decision came before the accounts, because it decided whether a receipt service was needed.
- Nothing was asked that the mockup had already settled (what Plus includes), and two cheap choices were decided and listed under "To review" instead of asked.
- The key was never asked for in the chat. Where it goes came from the keys skill: on Expo for the app's server code, and on Usewell keys for the build's tests, never the Project's environment. Only its name and where it goes were saved. Skipping it held up only recipes.
- Each answer was saved as it came, and the user's decisions also went into the project's decisions.
