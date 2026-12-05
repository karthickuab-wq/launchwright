# Launchwright privacy policy

Last updated: December 4, 2026

Launchwright is a plugin for Claude. It runs inside your own Claude account, and it works with your own GitHub and Expo accounts. Launchwright has no servers of its own, so it never receives or stores anything about you or your apps.

## What Launchwright collects

Nothing. Launchwright collects no analytics, does no tracking, and has no account of its own for you to make.

## Where your information goes

Everything Launchwright makes stays in places you own:

- **Your ideas, plans and notes:** in your own Claude chats and projects, and in your own GitHub repositories once an app has its own place there.
- **Which companies you have accounts with:** only each company's name and the date, never a login, password, user name, email address or key, so a build never asks you to sign up twice. A build reads the names from the message that starts it, or, only if you say yes to keeping the list, from an accounts.md file in your Launchwright home on GitHub. It's never written to a public repository.
- **Your app's code:** pushed to your own GitHub repository; Expo builds it from there, under your Expo account.
- **Payment and other services your app uses (only if it needs them):** with your consent on each provider's own screen, Claude sets up your app's products, prices and payment links in your own Stripe, RevenueCat or Paddle account, through that provider's connector. The build also tries your app's other services with your test keys. Test or sandbox mode always comes first, and going live is your own step.
- **Your store and setup pages (only where Claude in Chrome is connected):** Claude fills in your app's name, store listing text and pictures, products and the review replies you approved on Apple's developer site, App Store Connect, Play Console, Firebase, Google Cloud, Expo and GitHub, and on the sign-up, billing, project and key pages of the services your app uses, all in your own Chrome, saving each page as it goes. It also fills in Play Console's invite for a Google service account in your own Google Cloud project, so Expo can upload your app. Agreeing to terms, declarations, sending that invite, submitting for review and sending a reply stay your own taps. For in-app purchases, RevenueCat sends the products you set up to both stores.
- **Your Expo builds (where Expo's connector is connected):** during the build, Claude reads your Expo builds, their logs and how many builds are left, and your TestFlight testers' feedback (each tester's comment, device and screenshot).
- **Test versions and store uploads:** built on your own Expo account. Expo uploads no version of your app to Apple or Google until you approve it on Expo's website. The one exception is Expo Launch, if you choose it: Expo Launch sends your app to TestFlight itself.
- **A public home (only if you choose it):** if you pick Expo Launch, or make an app's GitHub repository public, anyone can read that repository, including its project notes (ideas, plans and market notes), and Expo Launch builds from it.
- **Test links and server code:** at each checkpoint, a web app's test version and your app's server code go to a preview link on expo.app under your Expo account, with sample data and test keys only. Anyone with the link can open it. Before a web app goes live, its new version also goes to a release link there for you to look at.
- **Web pages:** a web app's site, your app's server code, your app's privacy and support pages and the landing page are put live at their real address on Expo Hosting, under your Expo account, only after your Approve tap on Expo's website.
- **Your status page and mockup pages:** private pages in your own Claude account, which only you can open unless you share them.

Claude itself handles what you type and the files Launchwright reads, under the terms and privacy policy of your Claude account. GitHub and Expo handle your files under their own terms.

## Keys and passwords

Launchwright never asks for, reads or stores a password, and never asks you to type a key into the chat.
When your app needs a key for a service, Launchwright tells you where to paste it yourself:

- **Expo's website**, for your app's builds and its server code.
- **The app's own keys environment in Claude's cloud settings**, as a network secret, for a test key the build's sessions use to set up or test the service. Claude's proxy adds that key to requests for the sites you list, so no session, file or agent can read it.

## What Launchwright reads on the web

When a skill needs a fact, the agent uses its own web search and reads public pages: searches with words from your idea and the names it suggests, Google Play listing pages, the closest rival apps' and websites' own pages, official reports and statistics, pages people write themselves on sites whose terms allow reading, a podcast's own site or RSS feed, your own prototype's published link when you share it, and, when the cloud can't reach a rival's or maker's site, that site in your own connected Chrome, the web addresses a suggested name might use (to see whether a site is there), services' own pricing, rules and docs pages, and government and regulators' pages for the laws an app's features bring. What goes into a search is handled by that search engine under its own terms.

## Expo's simulated phones

Only when you say yes, because Expo charges for it, your app's test version runs on Expo's simulated phones under your own Expo account.

## Your mail, reviews and crash reports, for feedback

Only where you connect them. At a checkpoint, Claude searches your connected Gmail only for the feedback file you mailed yourself from the test version. After launch, the checks you turn on read your app's store reviews and crash reports (through Expo's connector, or App Store Connect and Play Console in your own Chrome) and the mail to your app's support address and from Apple and Google about your app. Replies are left as drafts for you to send, or pasted into the store's reply box for your own tap, and the summaries are kept in a feedback file in your app's own repository.

## Crash reports from your app (optional)

Off unless you turn it on. With Expo Observe, a store version of your app sends Expo its startup times, errors and crashes, each with a random install ID, a session ID, the phone's model, system and language, the app's version and the IP address. Expo keeps them 90 days, and your app's store privacy answers list them.

## Quick test updates (phone apps)

Each time your Android test version opens, it asks Expo's update service, under your Expo account, for a newer version, sending a random install ID and, after a failed launch, the error's text. Store versions never ask, so they send nothing to Expo's update service.

## A waitlist (optional)

If you add a waitlist to your app's landing page, the email addresses people type go from your app's own server to the email service you picked, under your account there. Launchwright itself receives none of them.

## Links Launchwright won't open

Launchwright never opens Spotify, YouTube, Apple Podcasts or App Store pages. For an idea from one of them, it asks you to paste the description or transcript.

## Children

Launchwright is meant for adults building their own apps. It isn't directed at children.

## Changes

Changes to this policy are made in this file, and the date at the top changes with them. The history of every change is in this repository.

## Contact

Questions about this policy: admin@brainary.co.
