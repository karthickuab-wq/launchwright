---
name: launch-kit
description: Makes the user's launch kit, so they can market their app from the same place they built it. Use after launch preparation's store answers are ready, when the user says "make my launch kit" or asks for launch posts, ad lines, a note for the press or a landing page, and after an update that's worth announcing. Claude writes the words and builds the landing page as a page of the app's own web build, at no extra cost. Nothing is ever posted for the user.
---

# The launch kit

Building the app is half the job; people still have to hear about it. The launch kit gives the user the words to announce their app, ready to post from the phone, and a landing page to point people to (D-35 in Launchwright's own build).

Everything the user sees follows the front door's phone and voice rules (`skills/launchwright/SKILL.md`, section 4). In a project, this skill lives in the kit at launchwright/skills/launch-kit/SKILL.md. The pages behind every fact here, with the dates they were read, are in `skills/launch-kit/sources.md`.

## The rules

1. **Nothing is posted, sent or published for the user.** Every post, email and ad is a draft they post themselves. The landing page goes live only through the same Approve tap on Expo as the app's server (section 4).
2. **True, and the app's own.** Every claim comes from the confirmed description, the design guide and what the app really does. No made-up reviews, ratings, user counts, quotes, prizes or press. No other app named. Never "Best", "#1" or a price in a picture (as the store answers).
3. **Screenshots stay real.** Launch preparation takes the store screenshots from the real app, and the landing page uses real screenshots too. Never a made-up screen in their place.
4. **No extra cost.** Claude's words and the landing page cost nothing beyond the user's Claude plan, and the landing page stays within Expo's free plan (section 4). The one exception is a waitlist's email service, priced first, on the user's yes (section 4).
5. **No keys of its own.** The words are written in the session, and the landing page is part of the app's own web build. The one key a launch kit can need is a waitlist's email service key, which is the app's own server key (section 4, "A waitlist").
6. **Say what AI made.** When a platform asks posters to label AI-made content, the post's draft says so, and the message with the drafts reminds the user (read each platform's rule that day).
7. **No tracking.** The landing page has no analytics, pixels or trackers (AGENTS.md, "Never").

## 1. When it opens

- **Launch preparation's store answers are ready** (`skills/launch-prep/SKILL.md`, section 3): offer it, once:
> Want a launch kit too? I'll write your launch posts and make a landing page, at no extra cost.
> • Make it *(recommended)*
> • Not now
- **The user asks** for any part of it: make that part.
- **After an update worth announcing** (`skills/after-launch/SKILL.md`, section 4): offer new posts for it.

## 2. What's in it

| Part | Who makes it | Cost to the user | What the user does |
| --- | --- | --- | --- |
| **Launch words** (section 3) | Claude, in the session | Nothing extra | Copies each one and posts it |
| **Landing page** (section 4) | Claude, as a page of the app's own web build on Expo Hosting | Nothing on Expo's free plan, within its limits | Taps Approve on Expo to put it live, then shares the link |

## 3. Launch words

Write them in the design guide's tone of voice, from the description and the store answers, for the places the user names (ask once, with the usual ones as options: X, Instagram, TikTok, LinkedIn, Facebook, Reddit, Product Hunt). For each place, read that day its length limit and its rules on promoting your own work (Reddit's communities often forbid it: say so, and suggest posting where it's welcome).

- **A launch post for each place,** its own length and style, with the store links (from the store answers, or a placeholder the user fills once the app is live).
- **Three short ad lines and one longer one,** in case they run ads.
- **A short note for the press or a blog,** and **a message to friends and family** asking them to try it and leave an honest review. Never ask for a good one or offer anything for a review: read both stores' rules on reviews that day.
- **A launch-day email to the waitlist,** when the landing page has one (section 4, "A waitlist"): short, with the store links, for the user to send from the email service themselves.

Keep them in project/marketing/launch-words.md (made by this skill), one "### " heading each with its place and length limit. Show them on one private page with a Copy button for each, sized for a phone, published the way the status page is (`skills/status-page/publish-claude.md`), titled "<the app's name>: launch words". Store text stays in the store answers: don't repeat it here.

The launch words page is written by hand, so it follows the front door's checklist for pages (`skills/launchwright/SKILL.md`, section 4, "Pages", D-83): one screen that shows every word with no script, each Copy button with "press and hold the text, then tap Copy" spelled out beside it, and a line `<p data-page-version>Updated <the time> · version <a number one more each time></p>` near the top. Run `node launchwright/scripts/check-page.mjs <the page>` and fix the page until it passes. When the user says the words didn't change, ask them to look at that line first.

## 4. Landing page

One page for the app: its name, its one-line promise, three things it does with real screenshots, the store buttons, and links to the privacy policy and support pages. Nothing to sign up for unless the user wants it: a sign-up box collects personal data, which needs somewhere to keep it and the privacy policy to say so. The one sign-up box the kit makes is a waitlist (below), only on the user's yes.

**Where it lives.** It's a page of the app's own web build, at its own address, /welcome, so it needs no new account or host. Never the home page: the starter's home flow, the checkpoint's screenshots and the store screenshots all start from it. For a phone app it's a web-only route beside the app's screens: welcome.web.tsx holds the page, and welcome.tsx beside it sends a phone straight to the home screen with Expo Router's Redirect (Expo Router's platform-specific route files, which need the shared file beside them, Expo's page). For a web app it's an ordinary page at the same address. The link the user shares is the production address with /welcome on the end.

**Left out of the app's own checks.** It isn't one of the app's screens: the checkpoint's screenshots skip it (`skills/checkpoint/SKILL.md`, section 4), it gets no phone flow, and it's never a store screenshot (launch preparation, section 3). Check it on its own before it goes live: a picture at a phone's size and one at a computer's width, reviewed the way the checkpoint's design review is.

**How it goes live.** It deploys with the app's server workflows (the build plan, "Who puts server code live"). For a phone app, a commit that says "[release-server]" puts the whole web build at the release link, the landing page with it, and the user's Approve tap puts it live. So a phone app with no server code gets the U-server task first (`skills/build-plan/SKILL.md`, section 6), and that commit takes any server code already on the working branch live too: make it only when that code is ready to be live. A phone app's landing page doesn't wait for the store versions, and they don't wait for it. For a web app, it goes out with the site's own "[release-web]" commit (launch preparation, section 6). Like any release, that "[release-server]" commit waits for the status script's send-check first, which refuses while an idea from the Later list is being built (launch preparation, section 6, "Nothing untested rides along").

**What Expo's free plan allows** (Expo's price page, read Nov 25, 2026; read it again that day): 100,000 requests a month, 1 GB of storage, and an address on expo.app, but no custom domain (that needs a paid plan). Deployments are kept 30 days on the free plan; **unverified:** whether the production address stays up past that with no new deploy. The first app with a landing page checks it on Expo's page; until then, the after-launch plan's monthly check-in (`skills/after-launch/SKILL.md`, section 2) opens the landing page's address and reads Expo's page.

**Beside the privacy and support pages.** Every app has /privacy and /support on the same web build and the same production address, live before a store app's first store send, or with a web app's site (launch preparation, section 2c). The landing page links to them and goes live the same way; a phone app that has them has done U-server already. If the landing page comes first, the two pages join it on that build later.

**Live only on the user's tap:** the release workflow's Approve on Expo, as for the server (launch preparation, section 6). Then share the link with them.

### A waitlist

A box on the landing page where people leave an email address to hear when the app is out. It's part of the landing page, a launch-kit piece, not one of the app's screens, so it isn't a version 1 feature and never goes on the Later list. Offer it once, as a suggestion (the front door's section 4, "Suggestions for the app's own users"), only for a phone app whose landing page goes live before its store versions are out. Never for a web app: its landing page goes live with the site itself, so there's nothing to wait for.
> One idea: a waitlist box on the landing page, so people who find Usewell before it's out can leave an email and hear the day it launches. It needs an account with an email service, and the privacy policy says so.
> • Add a waitlist
> • Not now

- **The service is the user's pick,** one question with nothing marked recommended: Kit, MailerLite or beehiiv, each with one line from its own price page read that day (how many subscribers its free plan takes, whether that plan includes the API the box needs, and what the cheapest plan that does costs), and "Something else". The sources list has what each said on Dec 3, 2026, including the free plans whose API was limited: read them again, and if a free plan won't do it, say what the box would cost on each, as a money question. Never steer between them.
- **The user makes the account,** unless the service is on the account list (`skills/question-sweep/accounts-list.md`), with Where, Do and You'll see from its sign-up page read that day, and makes its API key on the service's own site. The key is secret: it goes on Expo as a server key, never in the app or a chat (the keys skill, `skills/keys/SKILL.md`, section 3, row 2).
- **How it's built,** as its own piece through the build's usual path: the box sends the address to the app's own server route (an Expo Router API route on Expo Hosting, as app services' section 3 does for AI), and the route adds it with the service's own API, as its developer pages say that day (`skills/launch-kit/sources.md`, "The waitlist services"). The page loads nothing from the service, no embedded form, script or tracker (rule 7). The route takes one address of a valid shape per request, turns away a request whose Origin isn't the app's own production address or whose hidden honeypot field (a box people never see) is filled in, and answers the same way whether the address was new or already there; it keeps nothing itself, since Expo's API routes have no storage of their own. Each person confirms by the service's own email before they're on the list (double opt-in), set up the way that service's pages say (the sources list has each one's way), and that confirmation is what keeps a stranger from adding someone else.
- **What the person sees:** one line on what they'll get ("One email when Usewell launches"), the box, a button, and a link to the privacy policy. Nothing is added until they press the button.
- **The privacy policy** names the service and says what's kept and why, as a new draft the user approves (launch preparation, section 2c, "A changed policy"), before the box goes live.
- **Goes live** with the landing page, the same way. The user sends the launch email themselves, from the service: a draft of it goes in the launch words (section 3).

## 5. Never

- Never post, send, publish or schedule anything for the user.
- Never make a fake screen, review, rating, quote or number.
- Never make the landing page the app's home page, or add analytics or tracking to it.
