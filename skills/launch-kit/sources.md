# Where the launch kit's facts come from

The pages behind `skills/launch-kit/SKILL.md`, with the date Launchwright last read each one. **This list says where to look, not what's true today.** Read a page again that day before relying on it.

## The landing page

| Topic | Page | Last read by Launchwright | What it said then |
| --- | --- | --- | --- |
| Expo's free plan for hosting | https://expo.dev/pricing | Nov 25, 2026 | 100,000 requests a month, 1 GB storage, 5 aliases, deployments kept 30 days, no custom domain on the free plan |
| What happens at a free plan's limit | https://docs.expo.dev/billing/faq/ | Nov 25, 2026 (page updated Nov 2, 2026) | Free accounts "do not incur overage charges"; the page doesn't say what happens to hosting at the limit |
| A web-only page beside the phone app's screen | https://docs.expo.dev/router/advanced/platform-specific-modules/ | Nov 25, 2026 (page updated Feb 26, 2026) | Platform extensions on route files "are supported in the src/app directory only if a non-platform version also exists" |

## Store rules

Apple's App Review Guidelines (https://developer.apple.com/app-store/review/guidelines/): 2.3 on accurate metadata, screenshots and app previews, and 5.6 on developer conduct and reviews. Read them in the rules check's copy that day (`skills/rules-check/sources.md`).

## The waitlist services

The skill's section 4, "A waitlist". Read each page again that day: plans and limits change.

| Topic | Page | Last read by Launchwright | What it said then |
| --- | --- | --- | --- |
| Kit's API | https://developers.kit.com/ | Dec 3, 2026 | Add a subscriber: POST https://api.kit.com/v4/subscribers with the X-Kit-Api-Key header and {"email_address": …}; it updates one that's already there. A subscriber made this way is active at once, with no confirmation; adding them to a form with double opt-in, POST https://api.kit.com/v4/forms/{form_id}/subscribers, sends the form's confirmation email. Use the form. |
| Kit's plans | https://kit.com/pricing | Dec 3, 2026 | "Free—up to 10,000 subscribers"; the API is listed on the free plan, but the docs say a free account can lose app access: try it the first time. |
| MailerLite's API | https://developers.mailerlite.com/docs/ | Dec 3, 2026 | Add a subscriber: POST https://connect.mailerlite.com/api/subscribers with "Authorization: Bearer <token>" and {"email": …}. New subscribers are unconfirmed when the account has double opt-in on, which the user turns on in MailerLite. |
| MailerLite's plans | https://www.mailerlite.com/pricing | Dec 3, 2026 | Free: 250 subscribers and 2,500 emails a month; its API row says "Limited" on the free plan, not explained (**unverified**: try it the first time). |
| beehiiv's API | https://developers.beehiiv.com/ | Dec 3, 2026 | Add a subscriber: POST https://api.beehiiv.com/v2/publications/{publicationId}/subscriptions with "Authorization: Bearer <token>" and {"email": …}. Confirmation follows the publication's own double opt-in setting; double_opt_override "on" sends the confirmation email. |
| beehiiv's plans | https://www.beehiiv.com/pricing | Dec 3, 2026 | Free: up to 2,500 subscribers, with "API and integrations" on the free plan's card. |

