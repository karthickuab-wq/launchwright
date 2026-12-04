---
name: app-services
description: How a Launchwright app adds AI, sign-in, payments (in-app, or a web app's checkout), push notifications or maps. Use when the description, the mockup or the question sweep shows the app needs one of the five, when the build plan makes a piece for one, and when the user asks to add one later. Says which choice is the user's, the library Expo recommends, where its key goes, which store rules come with it, what it costs, and what the user does from the phone.
---

# App services: AI, sign-in, payments, notifications and maps

Most apps people dream up need at least one of five things that come from outside the app: AI, a way to sign in, a way to pay, notifications, or a map. Each one brings a choice for the user, a library, sometimes an account and a key, and store rules that reject the app if they're missed. This skill puts all of that in one place, so the sweep asks the right question once, the plan makes the right pieces, and every builder does each one the same safe way (D-34 in Launchwright's own build).

Everything the user sees follows the front door's phone and voice rules (`skills/launchwright/SKILL.md`, section 4). In a project, this skill lives in the kit at launchwright/skills/app-services/SKILL.md. The pages behind every fact here, with the dates they were read, are in `skills/app-services/sources.md`.

## 1. When it opens

- **The question sweep makes its list** (`skills/question-sweep/SKILL.md`, section 1) and the description, the mockup or its comments show one of the five. This skill says which decision, account and key to add to the list (section 2).
- **The rules check lists its topics** (`skills/rules-check/SKILL.md`, section 2). Each service below names the rules it brings.
- **The build plan makes the pieces** (`skills/build-plan/SKILL.md`, section 4). Each service below says what its piece does and what the user's tasks are.
- **A builder runs a piece** that adds one of them: it follows the service's section here.
- **The user asks to add one later** ("add sign-in", "can it take payments?"): for a new app, go back to the sweep for that one question; for an app already live, the after-launch skill's change path (`skills/after-launch/SKILL.md`).

## 2. The five at a glance

Every one of the five is optional, per app. Add only what version 1 really uses (the sweep's rule 4).

| Service | The user's decision | Library (Expo's recommendation) | Account and key | Store rules it brings | Cost to the user |
| --- | --- | --- | --- | --- | --- |
| **AI in the app** | Which AI service (section 3) | None needed: the app's own server code calls the service's web API | An account with the chosen service; a secret key (keys skill, row 2) | Apple 5.1.2(i), sharing personal data with outside AI | Per use, from the service's price page, read that day |
| **Sign-in** | How people sign in (the sweep's usual question) | Google: the Google Sign-In library for React Native, with its config plugin. Apple: Expo's Apple authentication module | A Google Cloud project for Google's sign-in; Apple's comes with the Apple account from setup | Apple 4.8, login services; both stores' account-deletion rules | Free |
| **Payments** | What's free, what's paid, and the price (the sweep's usual questions), and which library (section 5), or for a web app which payment provider (section 5b) | RevenueCat's library for React Native, set up through its connection (section 5). A web app: the provider's own hosted checkout and official library (section 5b) | RevenueCat or a web provider: an account, set up by Claude through the provider's own connection (section 5a); a server key only when the app needs a server route | Apple 3.1.1 and 3.1.2; Google's payments and subscriptions policies. A web app: the provider's own terms (section 5b) | expo-iap: free. RevenueCat: free up to a set monthly revenue, then a share of it (section 5). The stores take their own cut either way. A web provider: its fee on each sale (section 5b) |
| **Notifications** | What the app sends, and whether it asks first | Expo's notifications module, through Expo's push service | Android: a Firebase project and its credentials on Expo. iPhone: Apple's push key | Apple 4.5.4, push notifications | Expo's push service: free |
| **Maps** | Only whether the app shows a map | Expo Maps: Apple Maps on iPhone, Google Maps on Android | Android: a Google Cloud key for Maps, as keys row 3 (section 7) | Location permission rules, if it shows where the person is | Apple Maps free; Google Maps, from Google's price page that day |

**Four of the five add native code:** sign-in, payments, notifications and maps. None of those works in Expo Go, and each needs a development build or a test version, which Launchwright already makes on Expo's servers. Each one added means the next checkpoint needs a fresh build, which counts against the free plan's builds for the month (`skills/checkpoint/sources.md`); the plan counts them. AI adds none: the app calls its own server route over the web, so it brings server code instead (section 3).

**On the web.** A phone app's web build still makes the checkpoint's screenshots and runs the web flows, so a native-only library mustn't break it. Give the screen that uses one a web file beside it that shows a plain stand-in (Expo Router's platform-specific files, `skills/app-services/sources.md`), and take that screen's store screenshot from the test version on the phone (launch preparation, section 3). For a web app, each service below says in one line what applies.

**iPhone permission reasons.** Every permission the app's packages need (photos, camera, microphone, location, contacts, calendar, Face ID, motion, tracking) gets its reason in app.json before any iPhone build, test version or store version: one plain sentence on what this app does with it, as the package's plugin option or under `expo.ios.infoPlist`, never the library's stock "Allow $(PRODUCT_NAME) to ..." wording. Claude writes them from the description; the user is never asked to. Apple refuses an upload whose code mentions such a permission without its reason, even when only a library's code does: every Expo app's code mentions the photo library (in expo-file-system, which Expo itself brings). For one the app never uses, write a plain, true sentence saying so, such as "Pantry Pal never opens your photo library; only a library inside it could, and the app never asks it to.", or, where the check offers it, turn that permission off in the package's plugin options instead. The starter's check enforces it. `npm run check` covers the packages the app lists. Before every iPhone build (the first test builds, each checkpoint's test version, each store version), with the app's packages installed, run the iPhone permission check from the project's top folder: `node launchwright/scripts/check-ios.mjs`. It's the kit's own script, updated with every kit update, so it holds for an app made before this check too (whose own `check:ready` doesn't look at iPhone reasons) and for an app the user already had; it finds the app's folder in the kit's settings, and also reads what the installed packages' iPhone code calls for. Then, except before the first test builds, `npm run check:ready` as usual.

**Crash reports, optional** (D-52). Not one of the five, and off unless the user turns it on: Expo Observe, from the sweep's Q-crash (`skills/question-sweep/SKILL.md`, section 1). Its library, expo-observe, needs Expo SDK 57 or later; its error reports are a preview. Once installed, a store version sends Expo the app's startup times by itself, and its unhandled errors and, from expo-observe 57.0.21, its native crashes, each with a random install ID, a session ID, the phone's model, system and language, the app's version and update channel, and the IP address (Expo works out the country from it). Expo keeps them 90 days. It's free up to 100,000 events a month, then priced by use. It adds to the store privacy answers: Apple's Crash Data, Performance Data, Other Diagnostic Data, Device ID and Coarse Location, not linked to the person and not tracking; Google's Crash logs, Diagnostics, Device or other IDs and Approximate location, collected, not shared, for Analytics (Expo's store privacy page for Observe, `skills/app-services/sources.md`, "Crash reports"). It adds native code, so the next test version is a new build. With it on, the Expo connector's observe tools read the errors after launch. Read Expo's Observe pages that day before adding it: the library, how it's set up, what it sends and its price.

**Prices and rules move.** Every price and rule in a question or a plan comes from the page read that day, never from this file (the sweep's rule 6). The figures in `skills/app-services/sources.md` are only where to start. A service's docs site isn't on the environment's sites list until the sweep chooses it (`skills/setup-assistant/sites.md`, "Not here"), so adding it is a one-line task for the user, with the service's account question.

**The user's tasks, Chrome first,** by the front door's rule (`skills/launchwright/SKILL.md`, section 4, "Chrome first, where it's connected"). Every "user's tasks" line below works that way where Claude in Chrome is connected: Claude opens the service's sign-up, billing, project or store page in the user's Chrome, does the clicks between, and fills in what the user already decided. Making a cloud project, or a store product with its price, acts in their account, so ask once first, with each product and price named, and the option as their yes:
> I can make these in your Chrome: the Firebase project "Pantry Pal", and "Pantry Pal Plus" at $3.99 a month on both stores. Apple never lets a product's ID be used again, even after it's deleted.
> • Make them in my Chrome *(recommended: nothing for you to type)*
> • I'll make them myself

The user's own taps: making the account and signing in; adding billing and a card, with the price said first; Apple's Paid Apps agreement and Google's payments profile, with the bank and tax details typed by them; any terms box; making and pasting each key (the keys skill); and a sandbox tester's password. Say which tab and which tap in one line. Without Chrome, the Where / Do / You'll see below are unchanged.

**A Create or Generate button whose result shows a credential is the user's tap** (the front door's list): an OAuth client's secret, a private-key download, a shared secret, a signing or webhook secret, or a service account key. For example, Google sign-in's OAuth client: once Create is pressed, Google shows the client secret in a dialog, only that once. Firebase's Google sign-in panel ("Web SDK configuration") shows a secret too: Claude never opens it, so turning Google sign-in on in Firebase is the user's step, with Where / Do / You'll see. Claude fills in the form up to that button, says it won't look at that tab again, takes no snapshot or screenshot of it, and checks by asking. Each next client's form, and the list it reads client IDs from, opens in a fresh tab (the front door's step 4: that tab is spent). The web client ID comes from the Clients list's "Client ID" column or from the google-services file, never from a client's own page or Firebase's panel:
> The form for your Google sign-in is filled in, in the "Credentials" tab. Tap "Create" there. Google shows a secret once: close that box. I won't look at that tab again, and I'll open the next form in a new tab.
> • Done *(recommended)*
> • I'm stuck

## 3. AI in the app

**The decision.** Ask it only when the app does something an AI does: writes, summarises, chats, reads a photo, suggests. Offer the services whose price pages you read today, cheapest first for what the app needs, with one line each:

> Question 2 of 8 · a decision · holds up the "Suggest a recipe" button
> **Which AI should power your app's suggestions?** You pay the AI service for each use; prices are from their own pages today.
> • [The cheapest for this job today] *(recommended: about [its price for one suggestion], from its page today)*
> • [The next cheapest] *(about [its price])*
> • [The third] *(about [its price])*
> • Something else

Fill in every name and price from the price pages read that day (Claude, Gemini and OpenAI's), never from this file or memory, and put them in order, cheapest first. If Gemini's free tier is in the list, its line says that Google uses free-tier data to improve its products. Recommend the one that's cheapest for the job on the day, and say why in one line. If the app's AI work needs something only one service does, recommend that one and say so. Never recommend a free tier for an app that sends people's own words or photos when that service uses free-tier data for itself.

**How it's built.**
1. **The key never goes in the app.** All three services call their keys secret. The app's own server code holds the key (keys skill, section 3, row 2): an Expo Router API route on Expo Hosting, with the key in an Expo environment variable marked Sensitive. The phone calls the app's own route; the route calls the AI service. That's how the kit already handles secret keys (build plan, "Who puts server code live").
   **Turning API routes on.** Expo's API routes page (read Nov 3, 2026, `skills/app-services/sources.md`) says that from SDK 58 API routes come by default only with web.output "server", and that routes beside pages made at build time need web.output "static" with apiRoutes turned on in the expo-router config plugin, which exports the server to dist/server and the pages to dist/client. The starter stays "static" with no API routes. An app with server code keeps "static", so the checkpoint still has a page per screen for its screenshots, and turns on apiRoutes in app.json's expo-router plugin entry. **Unverified** until the first app with server code: that the checkpoint's screenshots, the web flows (served with npx expo serve) and the server workflows' deploy all still work with the new layout. Check all three the first time, and write what was found in project/rules.md and the report.
2. **The model is one setting,** a plain (not secret) environment variable beside the key. When the service retires a model or changes a price, the fix is a one-line change, and the after-launch plan's monthly check-in brings it (section 8).
3. **Ask before sending anyone's data.** Apple's 5.1.2(i) says an app must "clearly disclose where personal data will be shared with third parties, including with third-party AI, and obtain explicit permission before doing so." So before the first time the app sends what someone typed, said or photographed, it shows who the data goes to (the service's name) and what for, with "Allow" and "Not now". Not now leaves the rest of the app working. The choice is kept, and can be changed in Settings. The privacy policy and both stores' privacy forms name the service (launch prep).
4. **A spending limit.** The user's task for the key includes setting a monthly limit on the service's billing page, if it offers one (read it that day; say so if it doesn't). The route also caps how often one person can call it.
5. **Tests use a fake.** The piece's tests stub the AI service's reply, so the build makes no paid calls. One test against the real service runs only with the user's test key and their yes.

**The user's tasks:** make the account on the service's website (the sweep's account question, with Where, Do and You'll see from the sign-up page read that day), add billing there, and add the key on Expo (keys skill, section 4). All three work in the phone's browser.

**On the web:** the same. The web page calls the app's own route, never the AI service.

## 4. Sign-in

**The decision** is the sweep's usual one, "How do people sign in?" (`skills/question-sweep/SKILL.md`, section 3), with "Sign in with Apple and Google" recommended.

**Google and Apple come as a pair on iPhone.** Apple's 4.8: an app that uses "a third-party or social login service (such as Facebook Login, Google Sign-In …)" for its main account "must also offer as an equivalent option another login service" that keeps data to name and email, lets people hide their email, and doesn't track them for ads without consent. Sign in with Apple does that. So never offer Google sign-in alone on iPhone; if the user picks "Google only", say this in one line and offer both.

**How it's built.**
- **Google:** the Google Sign-In library for React Native (or the newer one Expo's guide names), with its config plugin, as Expo's Google authentication guide says, read that day. It needs a Google Cloud project with sign-in set up for the app's iPhone and Android identifiers.
- **Apple:** Expo's Apple authentication module, with Sign in with Apple turned on in the app's settings (Expo's page: the iOS setting for Apple sign-in, or the module's config plugin). iPhone only.
- **Keep the name and email the first time.** Apple sends them only on the first sign-in (Expo's page), so the app saves them then.
- **Delete my account** goes in Settings whenever the app has accounts, and ends the Apple and Google links too (the rules check's account-deletion rules).
- If the app keeps accounts on a server, the server checks each sign-in's token; the plan decides where accounts live (often Firebase, `skills/rules-check/sources.md` for its pages).

**The user's tasks:** the Google Cloud project and its sign-in settings, on Google's website from the phone's browser, with Where, Do and You'll see read from Google's pages that day. In Chrome, making the project needs the yes above, and each OAuth client's Create is the user's tap, because its result shows a secret (section 2, "A Create or Generate button"). Apple's needs nothing new: it comes with the Apple account and the app's identifier from setup.

**On the web:** the Google Sign-In library for React Native is for phones only; a web app, or a phone app's web build, signs in to Google the web way Expo's Google guide gives, read that day. Expo's Apple module is iPhone only, so Sign in with Apple on the web needs its own web setup on Apple's developer site (Apple's page on Sign in with Apple for the web, read that day): a user task with Where, Do and You'll see, and the app's web address registered there.

## 5. Payments

**The decisions** are the sweep's usual ones: what's free and what's paid, and the price.

**In-app purchase is the rule for anything digital.** Apple's 3.1.1: unlocking "features or functionality within your app, (by way of example: subscriptions, in-game currencies, game levels, access to premium content, or unlocking a full version)" must use in-app purchase. Google's payments policy says the same for Google Play's billing (the rules check reads it). Physical goods and services used outside the app are different: the rules check reads which rule applies.

**Which library.** The kit offers only payments it can set up through an API once the user has made the account (Launchwright's owner, Dec 2, 2026). For in-app purchase that's RevenueCat, set up through its own connection (section 5a), which also sends the products to both stores. Expo's guide names a second library, expo-iap, but with it the products and prices are made by hand on each store's website, so it isn't offered for a new app; an app that already uses it keeps it (`skills/existing-app/SKILL.md`). RevenueCat takes a share once the app earns past a free amount, so it's still the user's choice, asked once as a money question, with nothing marked recommended. Fill in the figures from RevenueCat's price page read that day:
> Question 4 of 10 · a decision · holds up the paid plan screen
> **Plus goes through Apple's and Google's own payment systems, set up with RevenueCat. Is that OK?** It's free until the app earns [its free amount] a month, then [its share] of what it earns. It checks purchases and shows who's paying, and I set up its plans on both stores for you once you've made the account.
> • Use RevenueCat
> • Let's talk about it

On "Let's talk about it", give the facts for the app (what RevenueCat would take at its price, what it does), and leave the choice theirs. If they'd still rather not, the paid plan goes on the Later list until they decide (`skills/build-plan/SKILL.md`, section 3).

- **RevenueCat:** wraps Apple's and Google's purchase systems in one library (react-native-purchases), checks receipts on its own servers, and shows who's paying on its dashboard, so the app needs no server code for purchases. Past the free amount it takes its share of the app's revenue every month: say so plainly, with the figures from that day. Claude sets it up through RevenueCat's own connection (section 5a).

**How it's built.**
- **A Restore purchases button** on the paid screen, on both phones.
- **RevenueCat, set up through its connection** (section 5a), if it's chosen, once the user has made the account: Claude makes the RevenueCat project, the app's iPhone and Android entries, the products, the entitlement (what paying unlocks), the offering and its packages, and sends the products to App Store Connect and Google Play with RevenueCat's store tools (`skills/app-services/sources.md`, "Setting payments up through a connection"). Before it makes them, ask once, with each product and its price named, as section 2 does for products made in Chrome; the products go in the sandbox first.
- **RevenueCat's store connection** stays the user's: Apple's In-App Purchase key and Google's service account file are uploaded on RevenueCat's own dashboard, each made by the user and given only to RevenueCat, never to a chat, with Where / Do / You'll see from RevenueCat's page that day. RevenueCat's own command-line tool can do it at a computer, but it asks for two-step sign-in in a terminal there, so the dashboard is the phone's way. Claude never fills RevenueCat's credential fields, through its connection or any other way.
  In Chrome, making each is the user's tap (the front door's list), and App Store Connect's shared-secret dialog shows an existing secret as it opens, so that dialog is the user's to open.
- **RevenueCat's keys:** RevenueCat gives each app a key for Apple and one for Google. Its page on keys (read Dec 2, 2026) calls these SDK keys public, for setting up its library in the app, and says its secret keys must never go in an app or a website. So the two public keys go in the app as keys row 3, variables whose names start with EXPO_PUBLIC_; Claude reads them through RevenueCat's connection (section 5a) and they go on Expo as the keys skill says for a public key read this way (its section 4, "A public key read through a connection"). A secret RevenueCat key is never asked for: the connection does the setup.
- **Testing:** Expo's guide says in-app purchase libraries need a development build, and RevenueCat's Expo page says purchases need one ("real purchases will not function" in its Expo Go preview mode). Test purchases use Apple's and Google's sandbox testers, set up by the user.

**What it costs,** said every time (the sweep's rule 8): RevenueCat from its price page, read that day (on Nov 25, 2026: free up to $2,500 of monthly tracked revenue, then 1%); and the stores' own cut either way.

**The user's tasks:** the RevenueCat account and its connection's consent tap (section 5a); Apple's Paid Apps agreement in App Store Connect and Google's payments profile (its merchant account) in Play Console, which both stores need before anything can be sold, with the bank and tax details the user types there themselves (Claude never asks for them; read the steps from Apple's and Google's help pages that day, and give Where, Do and You'll see from them); the two key files on RevenueCat's dashboard (above); a sandbox tester on each store. All on the websites from the phone's browser.

**On the web:** in-app purchase doesn't apply, and RevenueCat's in-app library doesn't take payments in a web app. A web app takes payments as section 5b says. A phone app's web build shows the paid screen with a stand-in for the buy button (section 2), and a phone app keeps Apple's and Google's in-app purchase for anything digital (above): web payments are for web apps. A phone app may send people to buy on the web only where both stores' rules allow it for that country, read that day by the rules check; never assume it, because those rules differ by country and change.

### 5a. Setting payments up through the provider's connection

Making the account is always the user's: Claude never makes one. So are the provider's own checks on the user (identity, business, bank, payout and tax details), typed by them only: Claude never asks for them, reads them, or types them, and a tab where they typed them is spent (the front door's list). Everything after that is Claude's, through the provider's official MCP server, so the user copies nothing from one website to another (Launchwright's owner, Dec 2, 2026; the pages behind each point are in `skills/app-services/sources.md`, "Setting payments up through a connection").

| Provider | Its connection | What Claude makes through it |
| --- | --- | --- |
| **Stripe** | mcp.stripe.com, with Stripe's own consent screen. Its sign-in lasts 14 days, then the user connects again | Products, prices, payment links or checkout, and the customer portal. Test mode (a sandbox) first |
| **RevenueCat** | mcp.revenuecat.ai/mcp, with RevenueCat's own consent screen | The project, apps, products, entitlements, offerings and packages, and the products on both stores through its store tools. Its sandbox first |
| **Paddle** | mcp.paddle.com for live, with Paddle's own consent screen. Its sandbox takes only a sandbox key, no consent screen, so the sandbox goes through the keys skill (row 1) instead | Products and prices. The sandbox first |

**Never through a connection,** whatever the provider's tools allow:
- **A webhook endpoint.** Each provider's page on making one (read Dec 2, 2026) shows the endpoint's signing secret in the answer, so it would land in Claude's output. The user makes it on the provider's dashboard, with Where / Do / You'll see (section 5b).
- **A secret or restricted key,** or any field that takes a credential (RevenueCat's included).
- **Anything live before launch.** The live products and prices are made at launch, through the same connection, only after the user's yes naming each product and its price (`skills/launch-prep/SKILL.md`, "A web app").

**Where the connection lives.** The user adds the provider's server as a connector on claude.ai, and its consent screen is their tap. Claude Code's MCP page (read Dec 2, 2026) says a connector added on claude.ai reaches cloud sessions, which sign in to it with the consent given on claude.ai, so no session holds the sign-in; and a connector that needs signing in again is reconnected on claude.ai's connectors page, not from the session. **To confirm** with the first app that takes payments: that it reaches a Project's threads too. If it doesn't, the setup runs in a plain cloud session the user starts, the way the keys skill's section 6 starts one, and the plan says so.
> **Where:** claude.ai in your phone's browser, then Settings, then Connectors.
> **Do:** add a connector with the address I sent just before this, then tap Connect. Stripe opens: sign in, pick your test account, and allow it.
> **You'll see:** Stripe in your list of connectors, connected.

Send the address on its own line first. Read claude.ai's connectors page that day for the button names, and ask for a screenshot if they differ. Paddle's sandbox and any key a connection can't stand in for go through the keys skill (`skills/keys/SKILL.md`).

**Connecting again.** Stripe's sign-in through its connection lasts 14 days (`skills/app-services/sources.md`). So while the build or the app's upkeep still needs Stripe, the plan keeps a user task, U-pay-reconnect, due 13 days after each connection: reconnect Stripe on claude.ai's connectors page, about 2 minutes. Each time it's done, record it answered and add the next one 13 days on (`skills/build-plan/SKILL.md`, section 6). A provider whose sign-in lasts longer gets the same task at its own interval, from its page that day.

### 5b. Payments on the web

For a web app that sells something. The page never has a card field of its own: the person pays on the provider's own checkout page, and the app never sees a card number.

**The decision: who takes the payments.** Offer only providers the kit can set up through their connection or API once the user has made the account (section 5a), and mark none recommended: the user picks (Launchwright's owner, Dec 2, 2026). Leave out any that can't sell what the app sells, from each one's own list of what it accepts, read that day: on Dec 2, 2026 Paddle took software only, and Stripe as merchant of record digital products only. There are two kinds, and the question says the difference in plain words:
- **A card processor,** such as Stripe: a lower fee, and the app's owner is the seller, so registering for and paying sales tax and VAT is the user's. Stripe Tax can work out the tax for a fee, but registering and filing stay the user's.
- **A merchant of record,** such as Paddle, or Stripe as merchant of record: the provider is the seller on the receipt and handles sales tax and VAT, for a higher fee.

Not offered: Lemon Squeezy. Its own help page (read Dec 2, 2026) says it no longer accepts new sign-ups and stops taking payments on Mar 31, 2027.

> Question 3 of 8 · a decision · holds up the checkout
> **Who should take payments on your site?** A card processor costs less, and you handle sales tax and VAT yourself. A merchant of record costs more, and handles that tax for you. Fees are from each one's page today.
> • Stripe *(card processor: [its fee for one sale]; sales tax and VAT are yours)*
> • Stripe, as merchant of record *([its fee for one sale]; Stripe handles the tax; digital products only)*
> • Paddle *(merchant of record: [its fee for one sale]; handles the tax; software only)*

Fill in each fee for one sale at the app's own price, from the page read that day, never from this file. Keep the order: it isn't a ranking. If the user asks which is best, give the facts for their app (where they sell, what it sells, whether they want to handle tax), and leave the choice theirs.

**How it's built.**
1. **No server secret, where the app allows it.** Prefer a route that needs no key on the server: a payment link from the provider, made through its connection (Stripe's payment links, section 5a), or, for an app that's also in the stores with RevenueCat, RevenueCat Web Billing on the user's own Stripe account, so one paid plan works on the phone and on the web. Web Billing needs RevenueCat's Stripe app installed on the user's Stripe account, which has no API, so it's the user's tap with Where / Do / You'll see from RevenueCat's page that day. Someone has to know who paid: RevenueCat does with Web Billing (the app asks it with its public key, keys row 3), but a payment link alone unlocks nothing in the app, so it fits only a sale that needs no unlocking, such as a booking confirmed by the provider's email.
2. **A server route, when the app needs one:** a checkout tied to the signed-in person, a price that depends on them, or unlocking what they paid for. An Expo Router API route makes the checkout with the provider's official library and sends the person to the provider's hosted page: Stripe Checkout through the stripe package, Paddle's checkout through its paddle-js and paddle-node-sdk packages (each checked on npm that day, `skills/app-services/sources.md`). Turn on API routes as section 3 says (step 1).
3. **The server's key, typed by the user only into Expo.** A server route needs the provider's server key: for Stripe, a restricted key with only the permissions the route uses (Stripe's page on keys recommends restricted keys). The user makes it on the provider's dashboard and types it only into the app's variables on expo.dev, as Sensitive (keys row 2): Expo's hosting page (read Dec 2, 2026) says "Secrets cannot be deployed with Expo Hosting". Claude never makes, sees or types it.
4. **Unlocking what was paid for.** Stripe's page on fulfilling orders (read Dec 2, 2026) says a webhook is required, because a person can pay and lose their connection before the thank-you page loads, and recommends checking on that page too, so access comes at once. So the app has a webhook route that checks each message's signature with the provider's library and its signing secret, and the thank-you page checks the same payment; either one unlocks it, and a payment reported twice unlocks once. Who paid is tied to a person: sign-in (section 4) or the provider's own customer page; the plan decides where it's kept.
5. **The webhook endpoint is the user's,** on the provider's dashboard, because its signing secret shows when it's made (section 5a): its address is the app's webhook route on the preview link, then the live address at launch. The user copies the signing secret into Expo the same way as the server key (keys row 2). Give the events to tick from the provider's page that day.
6. **Test mode first.** Every piece uses the provider's sandbox or test mode, with the test keys and products. The piece's tests fake the provider's replies, so the build makes no payment. A real test-mode purchase is the user's, at the checkpoint, on the provider's checkout page with the test card the provider's docs give; Claude never types a card number, a test one included.
7. **Receipts and emails come from the provider.** The app sends no receipt of its own. A merchant of record sends its own receipts as the seller; with Stripe, the user turns its email receipts on in the dashboard's settings (read Stripe's page that day for where), or Claude does it through the connection where its tools allow.
8. **Terms of sale and a refund policy,** as pages of the site beside its privacy and support pages, linked from the checkout page and the footer. Claude drafts them from the decisions (the price, what's sold, how to cancel); they're the user's text to approve (launch preparation's rule 3), and never a claim that the app meets a law. Paddle's review of the site (read Dec 2, 2026) wants the terms, the refund policy and the privacy policy in the site's menu, the user's company or brand name in the terms, and the site live at a secure address before it takes live payments. So with Paddle the site goes live twice: first with its checkout still in test mode or hidden, then Paddle's review of that live site, then the live products and prices, and a second release that turns checkout on (`skills/launch-prep/SKILL.md`, "A web app").
9. **Its own address, if the user wants one.** A custom domain is a money question (the sweep's rule 8), asked with the free address first: the site works at its expo.app address. Expo's pricing page (read Dec 2, 2026) gives a custom domain only on a paid plan, one per project, from the Starter plan at $19 a month; the domain itself is bought from a domain seller the user picks, at that seller's price, as their own purchase. Expo's page on custom domains (read Dec 2, 2026) says the site needs a production version first, then three records added at the domain seller, one at a time and in this order: one that proves the domain is theirs, one for the secure address, then the one that points the domain at the site. Claude reads the exact names and values from the app's Hosting settings on expo.dev, on the user's screenshot, and sends each one on its own lines:
   > **Where:** expo.dev in your phone's browser, your app's project, Hosting settings, Custom domain.
   > **Do:** type your domain and save. Expo shows three records: send me a screenshot.
   > **You'll see:** the three records, each with a name and a value.

   Then one record at a time:
   > **Where:** your domain seller's website, signed in, your domain's DNS settings.
   > **Do:** add a record of the kind I sent, with the name and value I sent. Save it.
   > **You'll see:** the record in the list. Then on expo.dev, tap refresh until its check turns green.

**What it costs,** said every time: the provider's fee for one sale, from its page that day (Dec 2, 2026 figures are in `skills/app-services/sources.md`, only as where to start); Stripe Tax if the user wants it; and, only with a custom domain, Expo's paid plan and the domain's yearly price.

**The user's tasks,** each a plan task with a do-by date (`skills/build-plan/SKILL.md`, section 6): the provider's account and its own checks, with the bank, payout and tax details typed by them only; the connection's consent tap (section 5a), and connecting Stripe again every 14 days; with a server route, the server key and the webhook endpoint with its signing secret, both into Expo; with RevenueCat Web Billing, its Stripe app; approving the terms of sale and the refund policy; the custom domain, if chosen; and at launch, the live key and live signing secret into Expo's production environment (keys row 4), with the live products made through the connection after their yes.

**Rules:** no store reviews a web app, so the rules check reads the chosen provider's own terms, its list of what it won't take, its refund and dispute rules, and who owes the tax (`skills/rules-check/SKILL.md`, section 2), and the laws on selling online and on subscriptions where the site is offered (its section 2a).

## 6. Notifications

**The decision.** What the app sends ("a reminder the evening before"), and that it asks permission at a moment that makes sense, never on first launch with no reason given.

**How it's built.** Expo's notifications module, sending through Expo's push service ("There is no cost associated with sending notifications", Expo's FAQ; up to 600 a second per project). Expo Go can't test push since Expo SDK 53, so it's tested on the test version. A reminder the phone sets for itself needs no push at all: use a local notification and skip the credentials below.

Apple's 4.5.4 (read the rules check's copy that day): notifications can't be required for the app to work, can't carry sensitive personal information, and can't be used for promotion unless people opted in.

**Credentials, only for push from a server:**
- **Android:** a Firebase project. Its google-services file goes in the app's folder, named in the app's settings (Expo's page says it holds only public identifiers and can be committed), and its FCM service account key goes on expo.dev, under the app's credentials, "FCM V1 service account key".
- **iPhone:** Apple's push key. Expo's setup page makes it during the first build with Expo's own tool, which Launchwright doesn't run (D-29). **Unverified:** whether a cloud build from GitHub makes it, or the user makes it on Apple's website and adds it on expo.dev. The first app with push proves it, and the plan says so.

**The user's tasks:** the Firebase project, from the phone's browser. In Chrome, making the service account key and uploading it on expo.dev are the user's taps (the front door's list); Apple's push key, if made on Apple's website, is the user's Register, Download and upload. **Unverified:** whether the phone can upload the service account file on expo.dev (an iPhone refused a key file there on Nov 24, D-32); if it can't, it's a few minutes at a computer, said up front.

**The google-services file reaches the project from the phone.** It isn't a key, so it may come to Claude. Read Firebase's page that day for the exact taps. First, attached in the chat:
> **Where:** Firebase's website in your phone's browser, your project, its settings, your Android app.
> **Do:** download the google-services file. Then come back here, tap the attach button by the message box, and pick that file from Downloads. Send it.
> **You'll see:** the file on your message.

The session that gets it commits it in the app's folder, names it in the app's settings, and pushes. **Unverified:** whether the Claude app attaches a file of that kind. If it doesn't, the user uploads it on GitHub's website, onto the working branch, and the thread takes it from there:
> **Where:** github.com in your phone's browser, signed in, your app's home.
> **Do:** tap the button above the file list that shows "main", and pick the name I sent just before this. Open the app's folder, tap "Add file", then "Upload files", pick the file from Downloads, and tap "Commit changes".
> **You'll see:** the file in the app's folder.

Send the working branch's name on its own line first, so it's easy to pick. The service account key never goes either of these ways: it goes only to expo.dev, as above.

**On the web:** out of scope. Expo's push service is for phones (its overview page, read that day), so a web app has no notifications here, and a phone app's web build skips the permission ask.

## 7. Maps

**The decision** is usually none: if the mockup has a map, the app has one. Ask only if the description leaves it open.

**How it's built.** Expo Maps: Apple Maps on iPhone (iOS 17 or later; some features, such as tapping a marker, need iOS 18, Expo's page) and Google Maps on Android. Check those minimums against the template's own minimum iOS before planning. Showing where the person is adds the location permission rules (the rules check's privacy topics).

**The Android key** goes in the app's settings for Google Maps (Expo's page), so it's inside the app and anyone with the app can read it. So it's keys row 3: an EXPO_PUBLIC_ variable on Expo (development and preview now, production at launch, row 4), read into the Google Maps setting by the app's app.config.js beside app.json when Expo builds the app (the starter's file, which already turns updates off for store builds, D-38). The starter check accepts app.config.js in only two forms, spacing and comment lines aside, so with a map it becomes exactly this, with the variable named EXPO_PUBLIC_GOOGLE_MAPS_ANDROID_KEY (`android.config.googleMaps.apiKey` is the setting Expo Maps' page names, read Nov 29, 2026):

```js
module.exports = ({ config }) => ({ ...config, android: { ...config.android, config: { ...config.android.config, googleMaps: { apiKey: process.env.EXPO_PUBLIC_GOOGLE_MAPS_ANDROID_KEY } } }, updates: { ...config.updates, enabled: process.env.LW_STORE_BUILD !== '1' } });
```

Anything else in app.config.js is refused, and so is an app.config.ts or other config file in its place. Never write the key itself in app.json or any other committed file. **Unverified** until the first app with a map on Android: that the build reads the variable there (Expo's page on environment variables, read that day). Its safety is its restriction: read Google Maps Platform's page on keys that day, restrict the key to the app's Android identifier and signing fingerprint, as Google says, and record that in project/rules.md.

**The user's tasks:** a Google Cloud project with the Maps SDK for Android turned on and a restricted key, from the phone's browser. In Chrome, making the key and restricting it are the user's, in that key's tab, which Claude doesn't look at: give them the identifier and fingerprint to enter first, with Where / Do / You'll see from Google's page that day; the key on Expo, as the keys skill's section 4 says for row 3, with the variable's name sent first; billing on Google Cloud if Google's price page says the app's use needs it (read it that day and say what it costs).

**On the web:** Expo Maps has no web version, so a web app's map is out of this skill's scope for now (say so plainly), and a phone app's web build shows a stand-in where the map is (section 2).

## 8. Keeping up

The five change often. The rules check reads each service's pages again at every new app, before every launch and before every store version (`skills/rules-check/SKILL.md`). After launch, an app with an AI service gets a monthly check-in in its after-launch plan (`skills/after-launch/SKILL.md`, section 2), which reads the service's model list and prices: a model the app uses that's being retired, or a price that changes, gets a fix ready for the user's merge before its date.

## 9. What's recorded

- **The decision** in the sweep's file and the project's decisions, as the sweep says.
- **Each fact** a piece relied on (library, version, setting, key type, rule) in project/rules.md, with its source and the date read.
- **Each key** as the keys skill records it (its section 9), never the key itself.

## 10. Never

- Never put a secret key in the app, and never call an AI service straight from the phone.
- Never write a key in a committed file, the Maps key included: it comes from Expo's variable.
- Never send what someone typed, said or photographed to an AI service before they've said yes in the app.
- Never offer Google sign-in alone on iPhone.
- Never sell anything digital in the app outside in-app purchase.
- Never put a card field in the app or the site, or type a card number, a test one included: people pay on the provider's own page.
- Never make a payment provider's account, or ask for, read or type the user's identity, bank, payout or tax details.
- Never make a webhook endpoint, a secret key or a restricted key through a provider's connection, or fill a credential field there (section 5a).
- Never mark a payment provider or library as recommended: the user picks (section 5).
- Never make a paid call to an AI service, a payment or a notification to a real person during a build without the user's yes.
- Never make an account for the user, or see their password (the sweep, section 4).
