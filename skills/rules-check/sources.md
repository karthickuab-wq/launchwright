# Where the rules are: the starting list

The official pages the rules check starts from, by topic. Launchwright last read each one on the date shown. **This list says where to look, not what the rule is.** In a project, read every page again that day and write the rule from what the page says then (the skill, section 3). If a page has moved, find its new address on the same site and note the move under "Changes since the last check" in the project's rules file.

Every store and Expo address here is on a site the project's cloud environment must be allowed to reach: developer.apple.com, support.google.com, developer.android.com, docs.expo.dev and expo.dev. The laws' pages are on government sites, reached through `*.europa.eu`, `*.gov` (every US federal and state site, ca.gov and wa.gov included), `*.gov.uk` and ico.org.uk. The setup assistant's list of sites includes them all (`skills/setup-assistant/sites.md`); an environment made before Nov 30, 2026 may lack the law sites, and the skill's section 6 asks for them one at a time.

## Apple (every app for iPhone)

| Topic | Read it when | Page | Last read by Launchwright |
| --- | --- | --- | --- |
| App Review Guidelines, the whole page | Always. Note its "Last Updated" date | https://developer.apple.com/app-store/review/guidelines/ | Nov 18, 2026 (page dated Oct 16, 2026) |
| Upcoming and current requirements: Xcode and SDK versions, minimum iOS, age rating questions | Always | https://developer.apple.com/news/upcoming-requirements/ | Nov 18, 2026 |
| Privacy details on the product page (the privacy "nutrition label") and privacy manifests | Always | https://developer.apple.com/app-store/app-privacy-details/ | Nov 18, 2026 |
| Offering account deletion in your app, with Sign in with Apple and subscriptions | The app has accounts | https://developer.apple.com/support/offering-account-deletion-in-your-app/ | Nov 18, 2026 |
| Human Interface Guidelines: the pages the guidelines' design rules point to (accessibility, layout across screen sizes, sign-in) | Always, for the design rules the review enforces | https://developer.apple.com/design/human-interface-guidelines/ (it needs JavaScript; the page itself links its copy for automated tools, https://developer.apple.com/design/human-interface-guidelines.md, and each topic's copy is under the same path) | Nov 30, 2026 (no date on the page) |
| Accessibility Nutrition Labels: the accessibility features the product page lists | Always: a store answer at launch preparation | https://developer.apple.com/help/app-store-connect/manage-app-accessibility/overview-of-accessibility-nutrition-labels | Nov 30, 2026 (voluntary that day; Apple's page says they will become required, with no date) |

**Apple's terms for its sites: settled.** Every page above links Apple's Website Terms of Use in its footer (https://www.apple.com/legal/internet-services/terms/site.html, seen on the guidelines page Nov 18, 2026). As quoted in search results (www.apple.com couldn't be opened from Launchwright's build environment), those terms bar any "robot", "spider" or other automatic device used to access, copy or monitor the site; the same terms are why Launchwright never opens App Store or Apple Podcasts pages. developer.apple.com's robots.txt doesn't exclude these pages (read Nov 18, 2026). The owner decided on Nov 18, 2026 that the rules check keeps reading these developer guideline pages (decision D-24 in Launchwright's own build), so the list above stands as it is. App Store pages (apps.apple.com) stay never read.

Sections of the guidelines that most often shape a Launchwright app: 2.1 (complete apps, a demo account for review), 2.4.1 (iPhone apps should run on iPad), 4.1 (copycats), 4.2 (minimum functionality), 4.3 (spam), 3.1.1 (in-app purchase), 3.1.2 (subscriptions), 4.5.4 (push notifications), 4.8 (login services), 5.1.1 (privacy policy, permissions, data, account sign-in and deletion), 5.1.2 (data use and sharing, including with outside AI).

## Google (every app for Android)

| Topic | Read it when | Page | Last read by Launchwright |
| --- | --- | --- | --- |
| Testing before launch for new personal developer accounts (12 testers, 14 days) | Always, unless the user's Play account is an organisation's or older than Nov 13, 2023 | https://support.google.com/googleplay/android-developer/answer/14151465 | Nov 18, 2026 |
| Target API level for new apps and updates | Always | https://developer.android.com/google/play/requirements/target-sdk | Nov 18, 2026 |
| The Data safety form | Always (it's needed even when the app collects nothing) | https://support.google.com/googleplay/android-developer/answer/10787469 | Nov 18, 2026 |
| Account deletion, in the app and from a web link | The app has accounts | https://support.google.com/googleplay/android-developer/answer/13327111 | Nov 18, 2026 |
| Payments policy: when Google Play's billing must be used | The app charges for anything | https://support.google.com/googleplay/android-developer/answer/9858738 | Nov 18, 2026 |
| Subscriptions policy: clear offer terms, cancelling from the app | The app sells a subscription | https://support.google.com/googleplay/android-developer/answer/9900533 | Nov 18, 2026 |
| Android developer verification | Always, briefly: Google registers most Play apps itself | https://developer.android.com/developer-verification | Nov 18, 2026 |
| "Functionality, Content, and User Experience": limited functionality and content, broken functionality (the Policy Center's "Spam, Functionality, and User Experience") | Always, for every screen | https://support.google.com/googleplay/android-developer/answer/9898783 (answer 14983486 opened the same page) | Nov 30, 2026 (no date on the page) |
| Core app quality guidelines: user experience, accessibility (touch targets, contrast, descriptions), functionality, stability | Always, for every screen | https://developer.android.com/docs/quality-guidelines/core-app-quality | Nov 30, 2026 |
| Build accessible apps | Always, with the quality guidelines' accessibility checks | https://developer.android.com/guide/topics/ui/accessibility | Nov 30, 2026 (page dated Apr 22, 2026) |

Google's whole policy list is the Policy Center in Play Console Help, https://support.google.com/googleplay/android-developer/topic/9858052 (read Nov 18, 2026). Google's other copy of it, on play.google.com, couldn't be reached from Launchwright's build environment that day; use the Help copy. Open the policy for any feature the app has that the pages above don't cover (health, money, children, location in the background, user-made content, AI-generated content).

**Google's terms for its sites** (checked Nov 18, 2026). Google's Terms of Service bar automated access only "in violation of the machine-readable instructions on our web pages (for example, robots.txt files that disallow crawling, training, or other activities)" (https://policies.google.com/terms, as quoted in search results; policies.google.com and Google's Transparency Center, https://transparency.google/, couldn't be opened from Launchwright's build environment). So a Google page may be read when its site's robots.txt allows it. support.google.com's robots.txt disallows only its search, API and forum-attachment paths, so the Play Console Help pages above may be read by their address, never through the site's search. developer.android.com's robots.txt allows its documentation, which its Content License (https://developer.android.com/license) puts under Apache 2.0 and Creative Commons Attribution 2.5. Read again before relying on them if this date is more than a month old.

## Expo (every app built with Launchwright's Expo template)

| Topic | Read it when | Page | Last read by Launchwright |
| --- | --- | --- | --- |
| Which Android and iOS versions each Expo version targets, and the Xcode it needs | Always: check the template's Expo version meets Apple's and Google's current minimums | https://docs.expo.dev/versions/latest/ | Nov 18, 2026 |
| Plans: what the free plan includes, and what costs money | Always | https://expo.dev/pricing, https://docs.expo.dev/billing/plans/ and the billing FAQ, https://docs.expo.dev/billing/faq/ | Nov 18, 2026 |

## Each outside service the app uses

For AI services, sign-in, payments, notifications and maps, start from `skills/app-services/sources.md`. For anything else there's no starting list: every service is different. For each one in the description or the decisions, find on the service's own site, and read:
- its terms of use or developer terms: what an app may do with its data (showing it, keeping copies, how long), whether a credit line or logo must be shown, whether commercial use needs a paid plan, and whether the terms forbid reading by AI tools (if they do, stop and tell the user; don't use the page)
- its price page: what's free, and what costs money and when
- its privacy or data page: what it keeps about the app's users, which the app's own privacy answers must cover

## Using a person's own AI plan

Read when the app lets people use an AI subscription they already pay for (a chat plan from an AI company), instead of a key the app pays for. **This is what a test run found in Nov 2026, as a list of what to check, not as rules:** providers change this often, and Launchwright hasn't recorded their pages yet. For each provider the app would use, find on its own site the terms, usage policy or developer page that says whether another company's app or website may use a person's plan, and how. Record that page's address and the date read, and write the rule from what it says that day.

| Provider | What the test run found, Nov 2026 |
| --- | --- |
| GitHub Copilot | Let a hosted site use a person's own plan, for text only |
| Poe | Let a hosted site use a person's own plan, for text only |
| OpenAI | Only with OpenAI's approval |
| Anthropic | Didn't allow it |
| Google (Gemini) | Didn't allow it |
| Microsoft Copilot | Didn't allow it |
| Perplexity | Didn't allow it |
| xAI | Didn't allow it |

A person typing in their own API key is a different question: read the same provider's terms on API keys too, and the stores' rules on asking for one.

## Apps used by people under 18

Read when the app may be used by teenagers or anyone under 18, even if it isn't made for children: a school, study, exam or college-prep app, a game, a social app.
- **Apple:** the age rating questions (the requirements page above) and the guidelines' parts on kids.
- **Google:** the Families policy in the Policy Center above, and the target audience and content answers in Play Console.
- **Each outside service's terms,** for its age line. Some AI services bar apps or sites likely to be used by people under 18: in a test run in Nov 2026, the Gemini API's terms did. Read each service's terms again on the day, and record the page and the words that decide it.
- **Young people's privacy rules** in the countries the app is for first, once the question sweep has answered that.

## Laws for the app's features and places

The skill's section 2a says which of these an app needs. **Official pages only:** the law's own text or its regulator's guidance, never a law firm's or a blog's summary. Like everything here, this says where to look, not what the law says: read the page that day, copy the line that decides whether it reaches the app (a size, an age, a place), and note whether it's in force and from when. What Launchwright saw on Nov 30, 2026 is noted only so a later check can spot a change. For a US state with its own law that isn't listed, find the page on that state's own site (its attorney general or privacy agency) with a search limited to that site.

| Law | Read it when | Page | Last read by Launchwright |
| --- | --- | --- | --- |
| EU: the GDPR | Offered in the EU, and keeps or sends anything about people | https://eur-lex.europa.eu/eli/reg/2016/679/oj | Nov 30, 2026 |
| UK: the UK GDPR | Offered in the UK, the same | https://ico.org.uk/for-organisations/uk-gdpr-guidance-and-resources/ | Nov 30, 2026 (page dated Sep 21, 2026) |
| California: the CCPA, as amended | Offered in the US, the same | https://cppa.ca.gov/regulations/ (the law and its rules) and https://oag.ca.gov/privacy/ccpa (who it applies to) | Nov 30, 2026 (the agency listed the law and rules as in effect from Jan 1, 2026; the Attorney General's page dated Aug 28, 2026, with its size lines) |
| US: COPPA | Offered in the US and may be used by children under 13 | https://www.ftc.gov/business-guidance/resources/complying-coppa-frequently-asked-questions and https://www.ftc.gov/business-guidance/privacy-security/childrens-privacy | Nov 30, 2026 (the FAQ dated Jul 10, 2026, said the rule was amended Apr 22, 2025; read the amended rule's dates) |
| UK: the Age Appropriate Design Code (the Children's code) | Offered in the UK and likely to be used by under-18s | https://ico.org.uk/for-organisations/uk-gdpr-guidance-and-resources/childrens-information/childrens-code-guidance-and-resources/introduction-to-the-childrens-code/ | Nov 30, 2026 |
| EU: the European Accessibility Act | Offered in the EU and sells online or is a listed service | https://eur-lex.europa.eu/EN/legal-content/summary/accessibility-of-products-and-services.html and the law, https://eur-lex.europa.eu/eli/dir/2019/882/oj/eng | Nov 30, 2026 (the summary said it applies from Jun 28, 2025, and not to microenterprises that provide services) |
| US: the ADA, the Justice Department's web guidance | Offered in the US by a business open to the public | https://www.ada.gov/resources/web-guidance/ | Nov 30, 2026 (dated Mar 18, 2022; it didn't mention apps) |
| US: HIPAA, for app makers | The app keeps health data: read first whether HIPAA reaches it at all | https://www.hhs.gov/hipaa/for-professionals/special-topics/health-apps/index.html | Nov 30, 2026 (reviewed Apr 22, 2026) |
| US: the FTC's Health Breach Notification Rule | The app keeps health data and HIPAA doesn't reach it | https://www.ftc.gov/business-guidance/resources/complying-ftcs-health-breach-notification-rule-0 | Nov 30, 2026 (modified Jul 14, 2026) |
| Washington: the My Health My Data Act | Offered in the US and keeps health data | https://www.atg.wa.gov/protecting-washingtonians-personal-health-data-and-privacy | Nov 30, 2026 |
| California: the automatic renewal law (Business and Professions Code, sections 17600 and on) | Offered in the US and renews by itself | https://leginfo.legislature.ca.gov/faces/codes_displayText.xhtml?lawCode=BPC&division=7.&title=&part=3.&chapter=1.&article=9. | **Not read** Nov 30, 2026: the site refused Launchwright's build environment. A project asks the user for it (the skill's section 6) |
| US: the FTC's rule on renewing offers (the Negative Option Rule) | Offered in the US and renews by itself | https://www.ftc.gov/news-events/news/press-releases/2026/03/ftc-seeks-public-comment-response-advance-notice-proposed-rulemaking-regarding-negative-option | Nov 30, 2026 (Mar 11, 2026: the 2024 changes were vacated and a new rule was being considered; check which rule is in force) |
| EU: the consumer rights rules, cancelling online | Offered in the EU and sells online or by subscription | https://commission.europa.eu/law/law-topic/consumer-protection-law/consumer-contract-law/consumer-rights-directive_en | Nov 30, 2026 (it said Directive (EU) 2023/2673 entered into application on Jun 19, 2026) |
| UK: subscription contracts | Offered in the UK and renews by itself | https://www.gov.uk/government/publications/subscription-contracts | Nov 30, 2026 (dated Nov 18, 2026; no start date on the page, so read the guidance it links) |
| EU: the AI Act's transparency duties (Article 50) | Offered in the EU and uses AI that talks with people or makes content | https://digital-strategy.ec.europa.eu/en/faqs/transparency-obligations-under-article-50-ai-act | Nov 30, 2026 (dated Jul 24, 2026; it said Article 50 applies from Aug 2, 2026) |

## Web apps

For a web app with no store version, the stores' pages don't apply. A Launchwright web app is built with Expo and put live on Expo Hosting, so read Expo's plans pages above for what hosting costs and what the free plan includes, and Expo's terms for hosting as an outside service. If it takes payments, read the payment service's terms (`skills/app-services/sources.md`), since the stores' billing rules don't apply. Read the privacy and cookie rules of the countries the app is for first, when the question sweep has answered that. Every outside service still gets its own pages, as above.
