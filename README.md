# Launchwright

**Idea to store-ready app, built for you overnight on your Claude plan. No extra AI subscription.**

Launchwright is a Claude Code plugin for people who have an app idea but don't write code. You start from a podcast or YouTube link, an idea you describe by voice, or a document. Launchwright turns it into a confirmed app description, shows you a clickable mockup with comment boxes, digs into the market and suggests changes to that mockup, asks every question once up front, then builds the app in the cloud while you sleep, with a status page you can open from your phone at any time. It stops only for the few things that are yours to decide, and it prepares the App Store and Google Play submissions for you to approve.

**To start, say: "Launchwright, I have an app idea."** You can say it in your own words too, such as "I want to build an app" or "I want to make a website". Your idea and its clickable mockup need no accounts: account setup comes on the side, whenever you choose.

Three things to try first (more in [EXAMPLES.md](EXAMPLES.md)):

1. "Launchwright, I have an app idea: a pantry tracker that reminds me to use food before it goes off, and suggests a recipe from what's about to expire."
2. "Show me three style choices, then the clickable mockup."
3. "How does the market look for this idea?"

**Already made a prototype** in Replit, Lovable, Bolt, v0 or a similar tool? Say "I have a prototype" and share its GitHub link, the link where it runs, or screenshots. Launchwright turns its screens into the first mockup, reviews its code for what screenshots don't show (data, sign-in, payments, messages, AI calls, hidden screens), and rebuilds it on its own setup with your prototype as the plan, so it can be tested and go to the stores.

> **Status:** early release (version 0.2). It still changes often, and every change is tested before it's released.

## Installing it

You add it once, to your Claude account, from your phone's browser:

1. Open claude.ai in your phone's browser and sign in. Tap **Customize** (or **Plugins**), then **Plugins**.
2. Tap **Add**, then **Add marketplace**, and type **karthickuab-wq/launchwright**.
3. Tap **Add** on Launchwright. If it doesn't show, open **Manage marketplaces**, the marketplace's menu, then **Check for updates**.

Then open the Claude app and say **Launchwright, I have an app idea.** The idea, its look, its clickable mockup, the market deep dive and its name need no accounts and no setup. Only the app's own home on GitHub, the build and the store steps do.

Account setup runs on the side, whenever you choose: say "set me up". Apple's and Google's sign-ups and approvals can take a few days, so starting early helps, but your idea and mockup never wait for it. Setup works from the phone, and the app store sign-ups come first, because they take longest. One step needs a computer, once: Apple's signing key for iPhone apps, about 10 minutes, because an iPhone won't upload the key file. Each iPhone app then needs one more sitting at a computer before its first iPhone version, about 20 minutes, once for that app: Expo's tool asks you to sign in to Apple there and sets up the app's signing. Once you're set up, start each app in your Launchwright home project the same way.

At a computer with Claude in Chrome connected, Claude opens each setup page in your own Chrome and does the clicks, and tells you which tab and which tap is yours. Signing in, payments, terms, keys, bank details and approving an app are always your own taps. On the phone, you get the same steps to do yourself.

It's on for your whole Claude account, so its skills also appear in your other Claude chats; its safety check acts only in Launchwright projects. In another chat, it offers to help only when you say you want to build or make an app or a website; otherwise Claude answers as usual. To quiet it in one app, say **pause Launchwright** in that app's project (and **resume Launchwright** to turn it back on); its safety check stays on. To switch it off everywhere, open it under **Customize > Plugins** and use its **Disable plugin** switch, or **Remove** from its menu if there's no switch.

On a computer, Claude Code 2.1.275 or later can install it instead:

```
/plugin install launchwright --marketplace karthickuab-wq/launchwright
```

## What it sends, and where

Launchwright discloses everything it sends:

- **Your code:** pushed to your own GitHub repository; Expo builds it from there, under your Expo account.
- **Automatic merges (an app you already have, if you choose them):** a GitHub Actions workflow in your own repository runs your app's type check and tests on GitHub's servers, and merges the reviewed change into your main branch through GitHub's own API. It installs your app's packages from npm, as any build does; your code stays on GitHub. In a private repository it uses your GitHub Actions minutes, only for changes marked ready.
- **Store uploads:** only after you approve them, through Expo's submit service to Apple and Google. The one exception is Expo Launch, if you choose it: Expo Launch sends your app to TestFlight itself.
- **Quick test updates (phone apps):** at a checkpoint that adds no new native code, Expo's servers send the new version of your app's code to Expo's update service, under your Expo account, and only your Android test version downloads it. Each time it opens, the test version asks Expo's update service for a newer one, sending a random install ID and, after a failed launch, the error's text. Store versions never ask and never get these updates: their build turns updates off, so they send nothing to Expo's update service.
- **YouTube links:** nothing is sent. Launchwright never opens YouTube's own pages; it asks you to paste the video's description or transcript instead.
- **Launch kit:** the launch posts and store text are written by Claude and sent nowhere, and nothing is posted for you. The landing page goes live only as the next bullet says.
- **Test links and server code:** at each checkpoint, a web app's test version and your app's server code go to a preview link on expo.app under your Expo account, with sample data and test keys only. Anyone with the link can open it. Before a web app goes live, its new version also goes to a release link there for you to look at.
- **A public home (only if you choose it):** if you pick Expo Launch, or make an app's GitHub repository public, anyone can read that repository, including its project notes (ideas, plans and market notes), and Expo Launch builds from it.
- **Web pages:** a web app's site, your app's server code, your app's privacy and support pages and the landing page are put live at their real address on Expo Hosting, under your Expo account, only after your Approve tap on Expo's website.
- **What it reads on the web:** when a skill needs a fact, the agent uses its own web search and reads public pages: searches with words from your idea and the names it suggests, Google Play listing pages, the closest rival apps' and websites' own pages, official reports and statistics, pages people write themselves on sites whose terms allow reading, a podcast's own site or RSS feed, your own prototype's published link when you share it, and, when the cloud can't reach a rival's or maker's site, that site in your own connected Chrome, the web addresses a suggested name might use (to see whether a site is there), services' own pricing, rules and docs pages, and government and regulators' pages for the laws an app's features bring. Those search words go to that search engine. It never opens Spotify, YouTube, Apple Podcasts or App Store pages.
- **Payment and other services your app uses (only if it needs them):** with your consent on each provider's own screen, Claude sets up your app's products, prices and payment links in your own Stripe, RevenueCat or Paddle account, through that provider's connector. The build also tries your app's other services with your test keys. Test or sandbox mode always comes first, and going live is your own step.
- **Your store and setup pages (only where Claude in Chrome is connected):** Claude fills in your app's name, store listing text and pictures, products and the review replies you approved on Apple's developer site, App Store Connect, Play Console, Firebase, Google Cloud, Expo and GitHub, and on the sign-up, billing, project and key pages of the services your app uses, all in your own Chrome, saving each page as it goes. It also fills in Play Console's invite for a Google service account in your own Google Cloud project, so Expo can upload your app. Agreeing to terms, declarations, sending that invite, submitting for review and sending a reply stay your own taps. For in-app purchases, RevenueCat sends the products you set up to both stores.
- **Your Expo builds (where Expo's connector is connected):** during the build, Claude reads your Expo builds, their logs and how many builds are left, and your TestFlight testers' feedback (each tester's comment, device and screenshot).
- **Your mail, reviews and crash reports, for feedback (only where you connect them):** at a checkpoint, Claude searches your connected Gmail only for the feedback file you mailed yourself from the test version. After launch, the checks you turn on read your app's store reviews and crash reports (through Expo's connector, or App Store Connect and Play Console in your own Chrome) and the mail to your app's support address and from Apple and Google about your app. Replies are left as drafts for you to send, or pasted into the store's reply box for your own tap, and the summaries are kept in a feedback file in your app's own repository.
- **Crash reports from your app (optional, off unless you turn it on):** with Expo Observe, a store version of your app sends Expo its startup times, errors and crashes, each with a random install ID, a session ID, the phone's model, system and language, the app's version and the IP address. Expo keeps them 90 days, and your app's store privacy answers list them.
- **Simulated-phone tests (optional):** only when you say yes, because Expo charges for them, your app's test version runs on Expo's simulated phones, under your Expo account.
- **A waitlist (optional):** when you add one to your landing page, the email addresses people type go from your app's own server to the email service you picked (Kit, MailerLite, beehiiv or another service you pick), under your account there. Launchwright itself sends nothing.
- **What it runs:** in a Launchwright project, its safety check (a small Node script) looks at each command before it runs and refuses risky ones. The kit's own Node scripts and git run in your Claude session. They reach your own GitHub repository, npm's registry when they install your app's packages and its test tools, and, once, Playwright's download servers (cdn.playwright.dev and playwright.download.prss.microsoft.com) for the browser that checks your app really runs. The same check runs before each change goes into an app, on GitHub's own servers, where it also installs that browser and the system packages it needs. That check runs Expo's command-line tool with its usage reporting turned off.

It collects no analytics and does no tracking. It never changes Claude's permission settings, and its guard only ever blocks risky commands; it never approves anything on its own.

## Licence

Apache License 2.0. See [LICENSE](LICENSE).

## Privacy and help

- **Privacy:** [PRIVACY.md](PRIVACY.md). In short: Launchwright collects nothing, and everything it makes stays in your own accounts.
- **Help:** [SUPPORT.md](SUPPORT.md).
- **Trying it with sample data:** [REVIEWERS.md](REVIEWERS.md), and three prompts to start with in [EXAMPLES.md](EXAMPLES.md).
