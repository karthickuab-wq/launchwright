# Where the app services' facts come from

The pages behind `skills/app-services/SKILL.md`, by service, with the date Launchwright last read each one. **This list says where to look, not what's true today.** Prices, libraries and rules move: in a project, read the page again that day and write what it says then into project/rules.md (the rules check, section 3). If a page has moved, find its new address on the same site.

These sites aren't on the environment's sites list (`skills/setup-assistant/sites.md`, "Not here"): a service's docs site is added when the question sweep chooses the service.

## Store rules every service brings

| Topic | Page | Last read by Launchwright |
| --- | --- | --- |
| Apple 3.1.1 (in-app purchase), 4.5.4 (push notifications), 4.8 (login services), 5.1.2(i) (sharing personal data, including with outside AI) | https://developer.apple.com/app-store/review/guidelines/ | Nov 25, 2026 |

Google's payments and subscriptions policies, and both stores' account-deletion rules, are in `skills/rules-check/sources.md`.

## AI in the app

| Topic | Page | Last read by Launchwright | What it said then |
| --- | --- | --- | --- |
| Gemini prices, free tier and its data use | https://aistudio.google.com/docs/pricing (ai.google.dev's pricing page sends here) | Nov 25, 2026 | Gemini 3.5 Flash-Lite $0.30 in / $2.50 out per 1M tokens; Gemini 3.8 Flash $0.75 / $3.75, doubling on Jan 1, 2027. The free tier's data is used to improve Google's products. |
| OpenAI prices | https://developers.openai.com/api/docs/pricing | Nov 25, 2026 | gpt-6.2-sol $2 in / $10 out per 1M tokens |
| Claude prices | Anthropic's pricing page in the Claude docs | Not read on the web yet; Nov 3, 2026 from the Claude API reference | Claude Haiku 5.5 $0.10 in / $0.50 out per 1M tokens |
| Server code on Expo Hosting (where a secret key lives) | The starter's README and `skills/keys/SKILL.md`, section 3 | Nov 24, 2026 | |
| API routes from SDK 58 | https://docs.expo.dev/router/web/api-routes/ | Nov 3, 2026 | "In SDK 58 and later, API routes are enabled by default with web.output: "server"". "To combine API routes with HTML generated at build time, use web.output: "static" and enable apiRoutes in the expo-router config plugin", as plugins: [["expo-router", { "apiRoutes": true }]]; that exports to dist/server, with the client's files in dist/client. **Unverified** with the kit's screenshots, web flows and deploy until the first app with server code |

Each service's key page, billing page and spending limits: not read yet. The first app that uses one reads them. In a project this file is part of the protected kit, so write what they say in project/rules.md with the date, and say so in the report, so a kit update can carry it here.

## Sign-in

| Topic | Page | Last read by Launchwright |
| --- | --- | --- |
| Google sign-in in an Expo app | https://docs.expo.dev/guides/google-authentication/ | Nov 25, 2026 |
| Sign in with Apple (the module, its setting, name and email on the first sign-in only) | https://docs.expo.dev/versions/latest/sdk/apple-authentication/ | Nov 25, 2026 |
| Firebase in an Expo app, if accounts live there | https://docs.expo.dev/guides/using-firebase/ | Nov 25, 2026 |

## Payments

| Topic | Page | Last read by Launchwright | What it said then |
| --- | --- | --- | --- |
| Expo's in-app purchases guide (RevenueCat or expo-iap; both need a development build) | https://docs.expo.dev/guides/in-app-purchases/ | Nov 25, 2026 (page updated Sep 25, 2026) | |
| RevenueCat in an Expo app | https://www.revenuecat.com/docs/getting-started/installation/expo | Nov 25, 2026 | Real purchases need a development build; its Expo Go preview mode says they "will not function". The page didn't say whether the app keys are public. |
| RevenueCat's keys | https://www.revenuecat.com/docs/projects/authentication | Dec 2, 2026 | Public keys ("SDK API keys" on the dashboard) set up its library in the app; secret keys start sk_ and "Never embed secret API keys in your app or website" |
| RevenueCat's price | https://www.revenuecat.com/pricing | Nov 25, 2026 | Free up to $2,500 of monthly tracked revenue, then 1% |

Apple's Paid Apps agreement and Google's payments profile (merchant account): not read yet. The first app that sells something reads both stores' help pages on them, and writes what they say in project/rules.md, as above.

## Setting payments up through a connection

Read Dec 2, 2026 for Launchwright's owner's requirement that Claude sets payments up after the user makes the account. The Stripe and RevenueCat rows come from a research note made that day from their official docs (kept with Launchwright's requirements, not in the kit), the rest from the pages named.

| Topic | Page | Last read by Launchwright | What it said then |
| --- | --- | --- | --- |
| Stripe's MCP server | https://docs.stripe.com/mcp | Dec 2, 2026 (research note) | mcp.stripe.com with an OAuth consent; can be held to a sandbox; makes products, prices, payment links, checkout sessions, webhook endpoints and the customer portal; its sign-in's refresh lasts 14 days, so the user connects again; from Jan 11, 2027 only OAuth or agent keys |
| Making a Stripe webhook endpoint | https://docs.stripe.com/api/webhook_endpoints/create | Dec 2, 2026 | "Returns the webhook endpoint object with the secret field populated", so the signing secret comes back in the answer |
| Stripe's keys | https://docs.stripe.com/api/authentication | Dec 2, 2026 | Test secret keys start sk_test_; live, use a restricted key (rk_live_) with only the permissions needed; keys never in code or in the browser |
| RevenueCat's MCP server | https://www.revenuecat.com/docs/tools/mcp/setup and its tools reference | Dec 2, 2026 (research note) | mcp.revenuecat.ai/mcp with an OAuth consent; makes projects, apps, products, entitlements, offerings and packages; its store tools send products to App Store Connect and Google Play; reads the public SDK keys (list-app-public-api-keys) |
| RevenueCat's store keys | RevenueCat's "Connect a store" page and its command-line tool's page | Dec 2, 2026 (research note) | Apple's In-App Purchase key and Google's service account file are uploaded on the dashboard, or with its command-line tool at a computer, which needs two-step sign-in in a terminal |
| RevenueCat Web Billing | https://www.revenuecat.com/docs/web/web-billing/configuring-overview | Dec 2, 2026 | Its own billing for the web, with Stripe as the payment gateway; needs a Stripe account connected to it (RevenueCat's Stripe app, which has no API, from the research note); can make a Stripe sandbox for test purchases; customers in India not supported |
| Paddle's MCP server | https://developer.paddle.com/sdks/ai/paddle-mcp/ | Dec 2, 2026 | mcp.paddle.com/mcp for live (OAuth, starting with read access by the user's role, or a live key); sandbox-mcp.paddle.com/mcp takes only a sandbox key, no OAuth; covers the whole API through one run tool, products and prices included; "doesn't gate destructive operations" |
| Making a Paddle webhook destination | https://developer.paddle.com/api-reference/notification-settings/create-notification-setting | Dec 2, 2026 | The answer includes endpoint_secret_key, the destination's signing secret |
| Lemon Squeezy | https://docs.lemonsqueezy.com/migration/faq | Dec 2, 2026 | "no longer accepting new sign-ups"; stops processing payments on Mar 31, 2027; points stores to Stripe Managed Payments. So it isn't offered |
| A claude.ai connector in a cloud session | https://code.claude.com/docs/en/mcp | Dec 2, 2026 | A connector delivered to a cloud session is signed in by the session's proxy with the consent given on claude.ai, and is reconnected at claude.ai's connectors page, not from the session. Whether it reaches a Project's threads: not stated, so **to confirm** |

## Payments on the web

| Topic | Page | Last read by Launchwright | What it said then |
| --- | --- | --- | --- |
| Stripe's fees | https://stripe.com/pricing | Dec 2, 2026 | US cards 2.9% + 30¢ a sale; +1.5% for cards from other countries; +1% when currency is converted; no monthly fee. Checkout costs nothing extra (a custom domain for Checkout is $10 a month). Stripe Tax from 0.5% a sale (no-code) where the seller is registered |
| Stripe as merchant of record (Managed Payments) | https://support.stripe.com/questions/managed-payments-pricing and https://docs.stripe.com/payments/managed-payments/eligibility | Dec 2, 2026 | 3.5% of the whole amount, tax included, on top of the usual fees; covers sales tax and VAT in 75+ countries; digital products only (software, games, digital media, online courses), no physical goods or professional services; the business must be in a listed country (US, Canada, most of Europe, Australia, Hong Kong, Japan, Singapore) and pass Stripe's review |
| Stripe Checkout and fulfilling orders | https://docs.stripe.com/checkout/quickstart and https://docs.stripe.com/checkout/fulfillment | Dec 2, 2026 | Stripe hosts the payment page; the server makes a Checkout Session with the stripe package and sends the person to its address; "Webhooks are required for fulfillment", with the thank-you page checking too; fulfil each payment once |
| Paddle's fees | https://www.paddle.com/pricing | Dec 2, 2026 | 5% + 50¢ a checkout sale, no monthly fee; under $10, ask Paddle |
| What Paddle takes | https://www.paddle.com/help/start/intro-to-paddle/what-am-i-not-allowed-to-sell-on-paddle | Dec 2, 2026 | Software companies (SaaS, consumer software, games); no physical products, and no human services not tied to software |
| Paddle's review of the site | https://www.paddle.com/help/start/account-verification/what-is-domain-verification | Dec 2, 2026 | The site live on a secure address; what's sold and its price; terms, refund policy and privacy policy in the site's menu; the company or brand name in the terms. Its sandbox needs no review |
| Packages, on npm | npm view | Dec 2, 2026 | stripe 23.2.0 (Stripe's own); @paddle/paddle-node-sdk 3.13.0 and @paddle/paddle-js 1.6.6; @revenuecat/purchases-js 1.79.0; react-native-purchases 12.1.0 |
| Keys on Expo's hosting | https://docs.expo.dev/eas/hosting/environment-variables/ | Dec 2, 2026 | "Secrets cannot be deployed with Expo Hosting"; only plain text and sensitive variables; they go up with the deployment |
| API routes and secrets | https://docs.expo.dev/router/web/api-routes/ | Dec 2, 2026 (page dated Nov 3, 2026) | As read Nov 3; also: a secret in a +api file stays out of the client bundle, but client code that imports one bundles it |
| A custom domain on Expo's hosting | https://docs.expo.dev/eas/hosting/custom-domain/ | Dec 2, 2026 (page dated Nov 2, 2026) | "a premium feature and isn't available on the free plan"; needs a production deployment first; three records, in order: a TXT record proving the domain, a CNAME for the secure certificate, then an A record (a root domain) or a CNAME (a subdomain) to Expo; root domains and subdomains both work |
| Expo's plans | https://expo.dev/pricing | Dec 2, 2026 | Free: no custom domain. Starter $19 a month, Production $199 a month: one custom domain per project; 100,000 requests a month, then $2 per million |

## Notifications

| Topic | Page | Last read by Launchwright | What it said then |
| --- | --- | --- | --- |
| Push overview | https://docs.expo.dev/push-notifications/overview/ | Nov 25, 2026 (page updated Nov 2, 2026) | Expo Go has no push since SDK 53 |
| Push setup (credentials, the iPhone push key) | https://docs.expo.dev/push-notifications/push-notifications-setup/ | Nov 25, 2026 | Apple's push key is made by Expo's own tool during a build; cloud builds from GitHub not covered |
| Android's credentials (the Firebase file, the FCM V1 key on expo.dev) | https://docs.expo.dev/push-notifications/fcm-credentials/ | Nov 25, 2026 | The google-services file holds only public identifiers and can be committed |
| Cost and limits | https://docs.expo.dev/push-notifications/faq/ | Nov 25, 2026 | "There is no cost associated with sending notifications"; 600 a second per project |

## Maps

| Topic | Page | Last read by Launchwright | What it said then |
| --- | --- | --- | --- |
| Expo Maps | https://docs.expo.dev/versions/latest/sdk/maps | Nov 25, 2026 | Apple Maps from iOS 17, some features iOS 18; Google Maps on Android needs a key in the app's settings |

Expo Maps' page (https://docs.expo.dev/versions/latest/sdk/maps/, read Nov 29, 2026) puts the Android key in `android.config.googleMaps.apiKey`, which the starter's Maps form of app.config.js fills from EXPO_PUBLIC_GOOGLE_MAPS_ANDROID_KEY (D-38). Google Maps Platform's key restrictions and price page, and Expo's page on environment variables read by an app.config file: not read yet. The first app with a map on Android reads them, and writes what they say in project/rules.md, as above.

## Crash reports (Expo Observe, optional)

| Topic | Page | Last read by Launchwright | What it said then |
| --- | --- | --- | --- |
| What it is and costs | https://docs.expo.dev/eas/observe/introduction/ | Dec 2, 2026 | "a performance monitoring service"; "100,000 events per month on the Free plan and 500,000 on paid plans, roughly 10,000 and 50,000 monthly active users. Beyond that, pricing is usage-based"; error reporting "(in preview)"; JavaScript errors "On SDK 57 and later"; native crashes "On SDK 57 with `expo-observe` 57.0.21 and later"; not in Expo Go; "deletes all collected data after 90 days"; set up with `npx expo install expo-observe` and `ObserveRoot` around the root layout |
| What it sends, and the store privacy answers | https://docs.expo.dev/eas/observe/reference/store-privacy-declarations/ | Dec 2, 2026 | Every record carries a random per-install client ID, a session ID, the device model, system, language, app version and update channel, and the IP address, from which Expo stores the country; startup metrics and error reporting are on by default. Google: Diagnostics, Device or other IDs, Approximate location, Crash logs (App interactions only with navigation or events), "Collected", purpose "Analytics", "Required, unless your app lets every user opt out". Apple: Performance Data, Other Diagnostic Data, Device ID, Coarse Location, Crash Data (Product Interaction only with navigation or events), not linked, not tracking; its privacy manifest "does not declare Coarse Location" |
| Reading it from Claude | https://docs.expo.dev/eas/ai/mcp/ | Dec 2, 2026 | The Expo connector's `observe_errors`, `observe_error_occurrences` and `observe_error_breakdown` tools list and explain errors and crashes |

## On the web

| Topic | Page | Last read by Launchwright | What it said then |
| --- | --- | --- | --- |
| A web file beside a phone screen | https://docs.expo.dev/router/advanced/platform-specific-modules/ | Nov 25, 2026 (page updated Feb 26, 2026), read for the launch kit | Platform extensions on route files "are supported in the src/app directory only if a non-platform version also exists" |

Sign in with Apple for the web (Apple's developer pages), and which services' libraries have a web version: not read yet. The first web app or web build that needs one reads them, and writes what they say in project/rules.md, as above.
