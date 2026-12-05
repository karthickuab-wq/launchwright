---
name: mockup
description: Makes the app's clickable, phone-sized mockup page, with a note on each button, a comment box on every screen kept by the page, and a list of screens; first the main flow at final quality, then every screen; after the market deep dive and the name, a revised mockup with the changes the user chose, until the user approves. Also makes before-and-after mockups for an app the user already has, and is the page the design-direction skill uses to show its three style choices. Use after the design guide is saved (the first mockup), after the name is picked (the revised mockup), or when a change to an existing app needs a before-and-after.
---

# The mockup

The mockup is the first thing the user sees of their app, and it sets their trust in everything that follows. It's one page, sized for a phone, that shows the app's screens as they'll really look, with the app's real content. The user taps through it, reads what each button does, and comments on any screen. Claude applies or answers every comment and updates the page until the user approves.

Follow the phone and voice conventions in the front door (`skills/launchwright/SKILL.md`, section 4). Every line the user sees is a quoted line here.

## What's in this folder

| File | What it is |
| --- | --- |
| `skills/mockup/page.html` | The page itself, the same for every app: the phone-sized frame, the notes, the comment box, the list of screens, and versions of a screen side by side. make-page.mjs writes each screen into it as its own section, moved between with plain links. Never edit it for one app |
| `skills/mockup/make-page.mjs` | Checks an app's screens file and builds the page from it, every version of every screen as its own section; once the mockup is approved, saves its screens for the build |
| `skills/mockup/check-mockup.mjs` | Checks the built page as it is, with no browser: every link lands on a screen, every screen has Back and Next, and each comment box is tied to its screen. Where there's a browser, also takes screenshots |
| `skills/mockup/examples/usewell/screens.html` | A new app's mockup: Usewell, the sample recipe app, nine screens |
| `skills/mockup/examples/before-after/screens.html` | An existing app's before-and-after: a groomer's booking screens, now and after |

In a project, the kit keeps this folder as launchwright/skills/mockup/, and the app's mockup lives in the project's mockup folder:
- mockup/screens.html (made by this skill): the app's screens, its theme and its settings. This is what Claude writes.
- mockup/approved/ (made by this skill, when the mockup is approved): the approved screens saved for the build, one file per screen, with styles.css (their shared styles) and a README.md listing them (section 6). The build starts each screen from here.
- mockup/index.html (made by this skill): the built page, which is what gets published.

A new app's mockup comes before the app has a project of its own, with no accounts or setup needed (D-48): the mockup folder above is then the idea's own mockup folder, the scripts run from the home project's launchwright folder or the plugin's own folder, and decisions go in the idea's source note. The front door says where (section 3, "Before the app has its home"); name-and-home moves the whole folder into the app's home once the mockup is approved.

## When it runs

- **A new app, the first mockup:** after the design guide is saved (design.md, in the idea's folder), with the idea's working name. It reads the confirmed description and the design guide, both in the idea's folder, and an early rules note (rules-early.md) if there is one. The market deep dive comes after the user has seen it (D-82).
- **A new app, the revised mockup:** once the deep dive's suggestions are decided and the name is picked (section 6, "The revised mockup"). It reads market.md for the suggestions taken, and names.md for the name. There's no rules list yet: the rules check runs once the app has its home, and a screen a store rule requires that the approved mockup lacks (account deletion, say) is added then, as a rule the app must meet, and shown to the user at the rules check's screen 7. Plan the screens the description itself calls for in section 1.
- **An app the user already has:** for each change in the upgrade plan, a before-and-after (section 6).
- **Design direction:** that skill shows its three style choices through this page (section 7).

## 1. Plan the screens

From the description's "Version 1 does" list, write down every screen the app needs: first open and sign-in, each main feature, settings, and the paid plan if there is one. Then pick the **main flow**: opening the app and doing its main thing, in three to five screens. For Usewell it's Today, then a recipe, then "I cooked it".

Give each screen:
- **an id** of small letters, digits and dashes, such as `today`. Not `settings`, `sidebar`, `customize`, `upgrade`, `downloads` or anything starting `comment-`: claude.ai keeps those for itself. Call a settings screen `prefs` or `account`.
- **a name** the user sees, such as "Today", and **a one-line about**, such as "What to use first".
- **a group** for the list of screens, such as "Main flow", "Your kitchen" or "Settings".

## 2. Write the screens file

The screens file is plain HTML, in this order (see `skills/mockup/examples/usewell/screens.html`):

1. **Settings,** as meta lines:
   - `mockup-app`: the app's name.
   - `mockup-title`: the page's title, such as "Usewell mockup".
   - `mockup-kind`: `new`, `before-after` or `styles`.
   - `mockup-flow`: the main flow's screen ids, in order, separated by spaces. The page opens on the first.
2. **The theme,** in one style block: the design guide's colours, corners and type sizes as the variables on `.app` (`--bg`, `--surface`, `--ink`, `--muted`, `--line`, `--accent`, `--accent-ink`, `--accent-soft`, `--warn`, `--radius`, `--title` and the rest at the end of the page's style), then any styles of the app's own. Start every class of the app's own with a short prefix (Usewell uses `uw-`), so it can't clash with the page's.
3. **One template per screen:** `<template data-screen="today" data-name="Today" data-group="Main flow" data-about="What to use first">`, holding the screen's HTML.

Inside a screen:
- **Building blocks** come with the page, themed by the variables: `a-pad` (the screen's padding), `a-title`, `a-sub`, `a-eyebrow`, `a-h2`, `a-row` (a list item, with `a-ic` and `a-tag`), `a-card`, `a-btn` (also `ghost` and `dark`), `a-link`, `a-chips`, `a-steps`, `a-hero`, `a-field` with `a-input`, `a-setrow` with `a-toggle`, `a-notif` (a notification; its empty `ap` square shows a bell), `a-foot`, a bar that keeps a long screen's main button in view, and `a-tabs`, a tab bar that stays at the bottom. Use them, and add the app's own where the design needs it.
- **Icons:** in a tab bar and anywhere an icon stands for an action, use the page's line icons, `<span class="i" data-icon="home"></span>`, which take the theme's colours: `home`, `list`, `plus`, `settings`, `sun`, `calendar`, `search`, `person`, `heart`, `chat`, `bell`, `star`, `cart`, `box`. Emoji keep their own colours whatever the style, so keep them for food, pets and other things in pictures, not for controls.
- **Every button and link gets a note:** `data-note="Opens the recipe."`, one plain sentence on what it does in the real app. The notes list already shows the button's name above its note, so the note doesn't start by repeating it ("Today: what to use first" reads "Today / Today: …"); the check refuses that. A button whose words don't say what it is (an icon, a + sign) also gets an `aria-label`. If the note's label should differ from the button's words, add `data-note-label`.
- **Taps that move:** `data-go="recipe"` opens that screen, and `data-go="back"` goes back (to the first screen that taps to this one, because the page can't know where the user came from). Put `data-go` on a `<button>` or an `<a>`: the page makes each a plain link. Every tab, back button and main action goes somewhere, so the user can tap through without the list.
- **No script, and no style inside a screen.** The page works with no script, so a screen holds none (no `<script>`, no `onclick`), and no button or link sits inside another. Styles go in the one style block at the top, because every screen is on the page at once: a version's own look goes under its `data-theme`.
- **A row that scrolls sideways on purpose** (a row of days, say) gets `data-scroll-x`, so the check doesn't call it too wide.
- **Pictures:** no images from the web, because the page must open offline and as a Claude artifact page, which blocks them. Use emoji on tinted tiles, CSS shapes and gradients, or a small inline SVG.

**Quality, because this sets the user's trust:**
- **Real content only,** from the description (and the market deep dive, once it has run): real food, real names, real times, real prices marked as samples. Never lorem ipsum or "placeholder"; the build refuses them.
- **The design guide, exactly:** its colours, type, spacing and tone. Its do's and don'ts are rules.
- **A real phone's sizes:** tap targets at least 44 pixels, body text at least 16 pixels, nothing wider than 390 pixels.
- **One clear action per screen,** with the main button where a thumb reaches it.
- **The first flow at final quality,** not a wireframe. Look at every screenshot (section 4) as a demanding designer would before the user sees it.

## 3. Build the page

In a project:

```
node launchwright/skills/mockup/make-page.mjs mockup/screens.html mockup/index.html
```

In the plugin, for the examples: `node skills/mockup/make-page.mjs skills/mockup/examples/usewell/screens.html <page to write>`.

Add `--tz <the user's time zone>` (such as `--tz America/Chicago`) when you know it: the page's bar and its list of screens show when it was updated, in that zone, and a short version that changes with every rebuild. The page follows the front door's checklist for pages (`skills/launchwright/SKILL.md`, section 4, "Pages", D-83).

It refuses, and lists each problem with its line, when a screen has no name or a bad id, a button or link has no note, a tap leads to a screen that doesn't exist or isn't on a button or link, a screen holds a script, a style block or a tap inside a tap, the main flow names a missing screen, anything loads from the network, there's placeholder text, or the page would pass 256 KiB.

**Moving between screens.** The front door's rule for pages holds for the mockup (`skills/launchwright/SKILL.md`, section 4, "Pages"), and the built page meets it with no script: every version of every screen is its own section, each tap is a plain link to its screen's section, and the page's styles show one at a time, opening on the main flow's first screen. Back and Next at the bottom follow the main flow, then the list's order, and Screens opens the list. Notes and Comment open their panels with no script too. The page's small script only adds extras: it keeps each screen's comment with that screen and sends it, and makes Copy all work. Where a viewer runs no script, the words stay in that screen's box while the page is open, and a plain line under the box says to copy them into the chat.

If the project's guard refuses to run a script from the skills folder, build the page by hand instead, in the shape make-page.mjs writes (its opening notes list each part): copy `skills/mockup/page.html`, put the screens file's settings and style block in place of its `<!--MOCKUP:SCREENS-->` line, and write each version of each screen as its own section in place of its `<!--MOCKUP:PAGE-->` line, with the main flow's first screen last. Then check every rule above yourself, and every rule the check below makes, and say in your report that the guard refused, with its words.

## 4. Check it, with screenshots

```
node launchwright/skills/mockup/check-mockup.mjs mockup/index.html --shots <a folder outside the repo>
```

It reads the built page as it is, in plain Node, without running its script, and checks that every link lands on a screen of the page and nothing loads from the network; that every tap is a plain link; that every screen has Back and Next, and the list reaches every screen; that every screen and version can be reached from the first; that the page opens on one screen and shows one at a time; that the notes match the noted buttons; that each screen has its own comment box, tied to that screen and version, with the plain line under it; that the page's script is old-style and only adds extras; and that the page is under 256 KiB. It also runs the kit's shared page check (`scripts/check-page.mjs`), which opens the page as a strict phone viewer does: no script, storage and history that throw, nothing from the network, and a visible version stamp. A screen reachable only from the list is a warning: fine for a first-open screen, but usually a missing tap.

With `--shots`, where there's a browser, it also opens every screen by its address with the page's script off, checks that nothing is wider than a 390 × 844 phone, that the bottom bar stays at the bottom and its buttons are at least 44 pixels tall, and takes a screenshot of each, plus the notes and the comment box open. With `--scale 2` the screenshots are sharp enough to show a person.

The links check needs no browser. The screenshots need Playwright and its browser, and it installs nothing: where there's none, it says so, and the links check still counts. Publish anyway, and say in your report that the screenshots weren't taken.

Then, where there are screenshots, **look at every one yourself** before the user sees the page: spacing, alignment, text that wraps badly, colours against the design guide, anything that looks like a wireframe. Fix it and check again. Screenshots aren't committed: they're images, and the user sees the page itself.

### The friction pass

Not for the design direction's style choices (section 7): only for a new app's mockup and a before-and-after. With the screenshots open, go through every screen once more as the app's own user would: the people the description names, on a busy day, using it for the first time. For a before-and-after, only the screens the change touches. On each screen, look for:
- **Taps to the main job:** more than three from opening the app to the thing they came for.
- **Typing:** anything they type that the app could pick, scan, remember or fill in for them.
- **Waiting:** a step where they'd wait with nothing to look at.
- **Words:** a label or message they might not understand.
- **Dead ends:** no clear way on or back, or an empty screen that doesn't say what to do.
- **Setup first:** a sign-up, a permission or settings before they get anything useful.

The moments the description says would put them off (under "Who it's for, and the problem") and, for the revised mockup, the complaints the market deep dive found are the first places to look. What keeps to the description and the design guide and adds nothing (clearer words, a bigger button) is fixed like any other quality problem. Anything else, such as a step removed, a screen added or a feature changed, is a suggestion for the user, never made on Claude's own (`skills/launchwright/SKILL.md`, section 4): keep at most two, the ones that matter most for the main job, and drop any already under "Suggestions turned down".

At most two suggestions for the whole mockup, asked once: with screen 10 (or with a before-and-after), right after its two options, one at a time, as a checkpoint's open questions are, each naming the screen. Later rebuilds raise none. A yes changes the screens file, and the description too when it changes what version 1 does; a no is written down as the front door says, and the screen stays as it is. If the user taps Approved (on a new app's first mockup, "Next: the market deep dive") while a suggestion they've been shown is still open, the screens are approved as they are, and that suggestion is recorded as "no answer" under "Suggestions turned down" (the front door says where). A second one not shown yet is still asked after, and holds up only the screens it would change. No suggestions is the usual case, and nothing is asked then.

## 5. Show it to the user

Publish the built page as a Claude artifact page, the first time with the title and a short icon word such as "phone". Then give the page the comments capability, so comments typed in the page's own box are kept by the page and sent to Claude: `declare_capabilities` with `{ "comments": {} }` (the first publish warns that the page uses comments without declaring them; declaring is what clears that). On each later change, republish the same page from the file, so its link and its comments stay. **When the user says a change isn't there,** ask them to look at the time at the top of the page: an older time is an older copy, so ask them to reload it, or close it and open the link again.

A plain cloud session may not have the tool that publishes artifact pages. If it doesn't, build and check the page, record the status as usual, and the next Project thread publishes it (spec section 2.6).

**Screen 9 · The first look.** Build only the main flow first, at final quality, and publish it:

> Here's the main flow, as it'll really look. Open it, tap through, and comment anywhere, or just tell me in the chat.
> [link to the mockup page]
> • Love it, show me the rest *(recommended)*
> • I've left comments

The page has a Comment button on every screen. Under it, the user types or talks with the keyboard's microphone, and taps Send to Claude. Where the page can't send (opened outside the Claude app, or the user said no to the page commenting), it keeps the comment on their phone, and its "Copy all my comments" button lets them paste every comment into the chat. Where the viewer runs no script at all, the words stay in that screen's box while the page is open, and the line under the box says to copy them into the chat.

**Screen 10 · The full mockup.** Add every other screen to the same screens file, build, check, and republish the same page:

> All 9 screens are in the mockup, each with notes and a comment box. Tap Screens at the bottom to jump between them. Comment there, or just tell me in the chat.
> [link to the mockup page]
> • Next: the market deep dive *(only when no comments are open)*
> • I've left comments

For a new app, the first mockup isn't approved yet: "Next: the market deep dive" opens it (`skills/market-check/SKILL.md`), and the name and the revised mockup come after it (section 6, "The revised mockup"). For an app the user already has, and for style choices, there's no deep dive: offer "Approved" instead, with the same note.

## 6. Comments, the revised mockup, and approval

**The revised mockup (a new app).** Once the market deep dive's suggestions are decided and the name is picked (`skills/name-and-home/SKILL.md`, section 5), change the same screens file: the chosen name wherever the working name was, and each suggestion the user took, on its screen, the way they chose it (market.md, "Taken: yes"). Nothing else changes. Build, check, and update the same page, so its link and its comments stay, then:

> Here's Usewell's revised mockup, with its new name and the 2 changes you chose. Tap through it, comment anywhere, or just tell me in the chat.
> [link to the mockup page]
> • Approved *(only when no comments are open)*
> • I've left comments

With the deep dive skipped, only the name changes. The approval below is this mockup's.


When the user says they've left comments, read them with `read_comments` on the page, each thread in full. Each comment starts with the screen it's on, and sits on that screen.

For each comment:
- **A change Claude can make** within the design guide and the description: make it in the screens file.
- **A change to the description or the plan** (a new feature, a different price, dropping a screen the plan needs): don't make it silently. Ask, one question at a time, after the others are done:
  > Adding meal plans to version 1 makes the build about a night longer.
  > • Keep it for later *(recommended: version 1 ships sooner)*
  > • Add it now
- **A question:** answer it in the comment's thread.

Then build, check, republish, and reply in each comment's thread with one line on what changed. Tell the user in the chat:

> I've made 4 of your 5 changes; the page shows them now. One needs your call: meal plans in version 1?

If the user pastes their comments into the chat instead, or just says a change there ("make that button bigger"), treat it the same way: it's a comment on the screen it names (ask which screen only when it isn't clear), and the page is rebuilt and republished at the same link.

**Approved** only when every comment is applied or answered. Record it in the project's decisions (project/decisions.md; for a new app, the idea's source note, under "Decided by the user"): the date, the page's link and version, and what changed. Then save the approved screens (below). For a new app, the app gets its home next (in a plain chat, the handoff page first: `skills/launchwright/SKILL.md`, "Before the app has its home"; then `skills/name-and-home/SKILL.md`, section 6), which moves the mockup across, then the rules check and the question sweep (an idea that started in the app's own project already has its home: the rules check comes next); for an app the user already has, the question sweep starts (`skills/question-sweep/SKILL.md`).

**Saving the approved screens for the build.** The build starts each screen from what the user approved, rather than drawing it again (`skills/build-plan/SKILL.md`, section 4). So once it's approved:

```
node launchwright/skills/mockup/make-page.mjs mockup/screens.html --save mockup/approved
```

It writes one file per screen (its templates, with its name, group, step in the main flow and where its taps lead), styles.css (the page's building blocks, then the app's own theme and styles), and a README.md listing the screens. Commit and push them with the approval. For a new app, before its home, run it on the idea's mockup folder (its screens file, saving to its approved folder); the home step moves both across. It saves nothing while the screens file has a problem, and changes nothing when the folder already holds the same screens, so running it again is safe. After a later change to an approved screen, approve it again and save again (a user's point at a checkpoint that changes a screen's look is their approval: the fix piece changes the screens file and saves again): it rewrites what changed and removes the files of screens that are gone, never a file it didn't make. If the guard refuses the script, copy each screen's templates into its own file and the screens file's style block into styles.css by hand, and say in your report that the guard refused, with its words.

## 7. Versions of a screen: before-and-after, and style choices

A screen can have more than one version. Give each version its own template with the same `data-screen` id and a `data-variant` label; only the first needs the name, group and about. A version can use its own theme: `data-theme="now"` puts the class `theme-now` on the app for that version, so the screens file's `.app.theme-now` variables apply. The page writes each version out as its own section, and shows the versions as links under its header. A tap on one version leads to the same-named version of the next screen, if it has one (Now leads to Now), else to the version the page opens on.

**An app the user already has (spec screen E6).** Set `mockup-kind` to `before-after`. For each screen the change touches, one version "Now", drawn from the app as it is today (from the safety net's screenshots, so it's faithful, including what's wrong with it) with its own theme, and one "After", in the design guide. The page opens on "After". Screens the change doesn't touch can be added with one version, in a group called "Not changing", so the path makes sense. See `skills/mockup/examples/before-after/screens.html`.

> Here's the booking screen as it is and as it will be. Switch between Now and After at the top, and comment on either, or just tell me in the chat.
> [link to the mockup page]
> • Love the after *(recommended)*
> • I've left comments

When the user approves, save the screens as section 6 says. Each screen's file keeps both versions: the build changes the app to match "After", and "Now" shows what it's changing from. The style choices below are never saved this way; the design guide holds the choice.

**Style choices (design direction).** Set `mockup-kind` to `styles`, and give the one screen three versions, each named after its style ("Calm and airy", "Bold and playful", "Clean and serious") with its own theme. The design-direction skill writes the screen and asks the question; this page only shows it.

## What's Claude-only here

Everything in this folder is portable except publishing: the page is plain, self-contained HTML that opens in any browser, and its comment box keeps comments on the phone wherever the page can't send them. Publishing as a Claude artifact page, the comments capability, and reading the comments with `read_comments` are Claude's. A port publishes the page its own way and reads pasted comments.
