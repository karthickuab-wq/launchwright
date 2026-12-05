---
name: name-and-home
description: Suggests three names for a confirmed app idea and checks each against Google Play, a web search and the stores' name rules (for a web-only app, the web and web addresses), keeping a web address the user owns, never reading App Store, Spotify, YouTube or Apple Podcasts pages; the user picks, after the market deep dive; the revised mockup follows, needing no accounts. Once it's approved, gives the app its own home - its own place on GitHub from the Launchwright starter, made with one tap of the user's - and, as the user chose at setup, either sets the rest up itself inside the home project or walks the user through the app's own Claude project with Where, Do and You'll see. Moves the idea's files across itself. Use after the market deep dive (or when it's skipped) for the name, once the revised mockup is approved for the home, when the user asks to name or rename a Launchwright app, when they ask to change who sets up app homes, or when they say set up followed by the new app's name.
---

# The name, and the app's own home

Spec screen 6, in two parts at two times (D-48). Right after the market deep dive (D-82), the idea gets its final name, chosen by the user from three that Claude has checked against the rivals the deep dive found (sections 2 to 5); the revised mockup comes next, with the name on it, and needs no accounts either. Once the revised mockup is approved, the app gets its own home: its own place on GitHub, made from Launchwright's starter (sections 6 and 7). What happens then is the user's choice from setup (the home's kit settings, appHomes): **automatic**, where Claude adds the new place to the home project and sets everything up there itself, or **self**, where the user makes the app its own Claude project. Either way, every later stage runs on the app's own place. The idea, its design guide and its mockup live in the idea's folder until this moment (the front door, section 3, "Before the app has its home"); only the one the user picks gets a home of its own (spec section 3, and choice 2 in its section 14).

This is the Researcher's job for the name check (spec section 2.2; top model, medium effort), and the coordinator's for the home. Follow the front door's phone and voice rules (`skills/launchwright/SKILL.md`, section 4) in every message: one question at a time, two to four answer options with the recommended one first, and **Where / Do / You'll see** for anything done outside the chat. As there, every line the user sees is written below as a quoted line; adapt the words to the moment, keep the shape.

## What's in this folder

| File | What it is |
| --- | --- |
| `skills/name-and-home/sources.md` | The stores' name rules, what the name check may and may never read, and what GitHub's and Expo's docs say about the home, each with its source and date |
| `skills/name-and-home/examples/usewell.md` | A dry run on the walkthrough's sample idea, with real searches and pages read on Nov 18, 2026. It made nothing real |

In a project, the kit keeps this folder as launchwright/skills/name-and-home/. It writes to the home project's ideas folder (ideas/<idea>/), and, in the app's own place, to the kit's settings (launchwright/kit.json) and the project folder (project/). With no home project, it writes beside the idea's description, wherever that is.

## The rules for the name check

1. **The name is the user's.** Claude suggests and checks; the user chooses, and may type a name of their own, which is checked the same way. Claude never picks for them, and never goes on without their tap.
2. **Never read these pages,** for any reason, by any tool: Apple's App Store pages (apps.apple.com) and Apple's other media pages, Spotify, YouTube, and Apple Podcasts (D-23; Apple's terms). Nor sites that copy App Store pages, such as app-tracking sites that show an App Store listing's text and ratings: they're the App Store's content by another road. `skills/market-check/sources.md`, "Never read these pages", has the reasons and dates; `sources.md` here, "What the check never reads", adds the copying sites. Any other site follows the market check's rule 4: a site the check reads again and again (a trademark listing, a list of apps, a review site) gets its robots.txt and its terms read once, before its second page, and is dropped if they bar automated reading or AI use; a company's own pages about itself are read one page at a time, with no terms check first, and reading stops if a page itself bars automated reading or AI use. For a site that's dropped, use the search result's title only.
3. **iPhone apps are found only through web search results.** A result's title and link may be used to say an app with that name exists, and nothing more: never a rating, a download count or a description from the result, and never by opening its page.
4. **Google Play: one listing at a time,** only `/store/apps/details` pages, found through web search, never through the store's own search (its robots.txt disallows it; `skills/market-check/sources.md`, "Google Play"). Open only the listings that bear on a clash: an app with the same or nearly the same name, closest first, at most three per name.
5. **It isn't a trademark search,** and Claude says so every time it shows the names. If a web search happens to show a trademark for the same word, say so as "seen in search results", with what it covers if the result says, and nothing more: never a judgement on whether it matters. Whether to ask a lawyer is the user's call.
6. **Every finding has its source and its date,** in the user's time zone (the kit's settings; with no kit settings, the time zone or city the user has said, or ask once), and is copied exactly: "10+ downloads", "Updated on Jan 28, 2026".
7. **Nothing is sent anywhere.** The check only runs web searches and reads public pages. It never signs in, never registers a name, a web address or an account, and never uses a paid tool.

## 1. When it runs

| When | What happens |
| --- | --- |
| **The market deep dive's suggestions are decided** (screen 5 answered), or the user skipped it | Sections 2 to 5, wherever the idea is (the front door, section 3, "Before the app has its home"); then the revised mockup (`skills/mockup/SKILL.md`, section 6). No accounts needed |
| **A new app's mockup is approved** (`skills/mockup/SKILL.md`, section 6) | Section 6, then section 7 |
| **The user asks** to name the app, or for more names | Section 2; "Suggest more" gives three new names |
| **The user wants to rename** an app that already has its home | Only the name check (sections 2 to 4). Renaming its place on GitHub, its project or its store listing is the user's step, and a store name may already be in use: say both in one line, and record the new name in the decisions |
| **There's no home project** (the idea was worked out in a chat, or in a project without the kit) | Sections 2 to 5 as they are, asking only the facts the check needs (section 2). Once the mockup is approved, section 6, "No home project": "Short mode made the home" when setup's short mode made launchwright-home, now or earlier (D-85), and "Otherwise" only when there's no home at all |
| **The user says "set up" and the app's name** in the app's own project, or Claude starts it in the home project | Section 7 |
| **The user asks to change who sets up app homes** ("set up my apps for me", "I'll make each app's project myself") | Section 6, "Who sets it up": record the new answer. It counts from the next app; apps that already have a home stay where they are |
| **The idea started in an app's own project** (the kit's type is expo or web, not home) | Only the name (sections 2 to 4, then section 5's records); it already has its home |

## 2. Three names

Read first, without saying anything to the user yet: the confirmed description (the working name, the pitch, who it's for, what version 1 does, where it runs), the market deep dive (the closest apps' names, so none of the three sounds like them, and the words people search for, which a name can use), and the source note (anything the user said about names, or a web address). With no home project, they're wherever the idea was saved: the current project's files or folder, or this conversation.

Then three facts, each from what's written if it's there, and asked only if it isn't, one question at a time. Never ask for a setup decision: the check doesn't need one.

1. **Where it runs.** A phone app (iPhone or Android, with or without the web) gets the stores' checks; a web-only app gets the web address checks instead (section 3). If the description doesn't say:
   > Is <working name> a phone app, or only a website?
   > • A phone app *(recommended: it can have a website too)*
   > • Only a website
2. **A web address they already own.** One named in the description, the source note or the chat counts. Otherwise ask once:
   > Do you already own a web address for <working name>?
   > • Not yet *(recommended: I'll look at web addresses for each name)*
   > • Yes, I'll type it
   The name that address spells (resumebyaipro.com is ResumeByAI Pro) is checked first, and is always one of the three, whatever the check finds: it's the user's, so it's never dropped or swapped out without saying.
3. **The time zone,** for the check's dates: the kit's settings; otherwise the time zone or city the user has said; otherwise ask once, in one line, before the first search.

Then pick names that:
- say something true about what the app does or how it feels, for the people in the description
- are easy to say aloud and to spell after hearing them once, since people recommend apps by voice
- differ from each other: one plain, one made-up word, one that says what it does, for example
- don't sound like a closest competitor from the market deep dive, or a big brand; where it fits, use the words people search for that it found
- for a phone app, follow the stores' name rules (`sources.md`, "The stores' name rules"): 30 characters or fewer, and shorter is better; no words the stores refuse in a name, such as "Free", "No Ads", "#1" or a price, and no emoji
- for a web-only app, work as a web address: short, with no spaces or signs that need spelling out. The stores' rules don't apply; if a store version is added later, the name is checked against them then

**A prototype's or a live app's own name.** When the idea came from a prototype (`skills/prototype-intake/SKILL.md`) or from an app the user already has (existing-app's "Build a new version from it"), the name it already goes by (from its title, its app settings or its pages, never a guess) is checked the same way and offered as one more option beside the three, marked "(its current name)". Only a name the user gave counts: a tool's default or template name is not one (the folder or package name a tool fills in, such as "vite-react-shadcn-ts", "my-app", "my-project", "lovable-project", "bolt", "replit", "v0-project", "expo-app", "myapp", "flutter_application_1", "React App", "Vite + React + TS", "Vite + React", "Create Next App", "nextjs-boilerplate", "sveltekit-app" or "untitled", or a name that only repeats the tool's own). When it's only a default, leave it out and say nothing. A real current name is the user's, so it's never dropped, whatever the check finds. When the user also owns a web address that spells another name, the web address's name is the recommended one (unless it clashes) and the current name is still offered; when both spell the same name, it's shown once.

Keep the working name as one of the three only if it still fits. Recommend the one with the fewest clashes and the clearest meaning, and say why in one line.

## 3. Check each name

**A phone app,** for each name, in this order:

1. **The stores' rules.** Count the characters, and check the words against `sources.md`, "The stores' name rules". A name that breaks one is replaced before anything is shown (but for the user's own web address's name: say what breaks and suggest the nearest that doesn't).
2. **Google Play.** A web search for the name limited to play.google.com. Open the closest listings (rule 4), one at a time, as `https://play.google.com/store/apps/details?id=<app id>&hl=en_US&gl=US` (change gl to the country the app is for first). Note each one's name as shown, maker, downloads, last updated, and what it does in a few words.
3. **iPhone.** A web search for the name and "app". Note any App Store result whose title is the same or nearly the same name, from the result's title only (rules 2 and 3). The App Store holds each name for one app only, so an exact match there may mean the name can't be used as it is (`sources.md`); the only sure check is when the app is set up in App Store Connect, at launch preparation.
4. **The web.** A web search for the name on its own, and as a company or brand. Note anything big with the same name, especially in the same field, and any trademark the results show (rule 5).

**A web-only app,** for each name:

1. **The web,** as step 4 above.
2. **Web addresses.** The .com and one other ending that fits the app (.app, .io, or the user's country's own). For each, a web search for the address, then open the address itself once to see whether a site answers there (a company's own page: rule 2). A site there means someone has it. No site doesn't mean it's free to buy: only a seller of web addresses can say, and looking it up or buying it there is the user's step (rule 7). The user's own address is theirs: note only whether it already shows a site.

Then sort each name into one of three:
- **Clear:** no app or business with the same name in the same field.
- **Worth a look:** the same name on a small app in another field, a near match, a trademark seen in search results, or (web only) the .com taken by a site in another field.
- **Clash:** an app or brand with the same name in the same field, an exact App Store match, or (web only) both addresses taken by sites in the same field. Replace it with another name and check that one, so the user always sees three that can be picked. The user's own address's name is never replaced: it stays, with its finding.

**A crowded field.** When names keep clashing, keep suggesting and checking new ones until three are clear or worth a look, up to 12 names in all. Count how many clashed, for screen 6. If 12 aren't enough, show the best three found, say so in one line, and offer "Suggest more".

## 4. Screen 6 · The names

> Three names for <working name>, checked in Google Play and on the web:
> • **<Name 1>**: <one line: clear, or what was found>
> • **<Name 2>**: <one line>
> • **<Name 3>**: <one line>
> I checked <n> names: <m> were already used by apps or brands in this space.
> I can't read the App Store, so for iPhone I checked search results only. This isn't a trademark search.
> The name is yours to choose. Or type one of your own, and I'll check it the same way.
>
> • <Name 1> *(recommended: <why, in a few words>)*
> • <Name 2>
> • <Name 3>
> • Suggest more

Leave out the "I checked" line when nothing clashed. For a web-only app, the first line says "checked on the web, with their web addresses", the App Store sentence is left out, and one line goes before the trademark sentence:

> A web address with no site may still be owned by someone. Buying one is your step, at a seller of web addresses.

The user's own address's name is marked in its line, "**<Name>** (your web address)", and is the recommended one unless the check found a clash; then recommend another and say why, and keep theirs in the list.

A prototype's or a live app's current name (section 2, never a tool's default) gets its own line and option after the three, "**<Name>** (its current name)", with what the check found. Recommend it when the check finds nothing worse than for the others, since people may already know it, unless the user owns a web address with another name: then that name is recommended and the current one stays in the list.

Name the most important finding in each line, plainly: "a book-tracking app with only a handful of downloads uses it in Google Play", "a trademark for kitchen appliances shows up in search results", "the .com has a site for a bakery". Keep the sources for the decisions file (section 5), not the message.

**The user picks a name with a finding** (worth a look): take it, say the finding once more in one line, and record it. Never ask twice.

**The user types their own name:** check it (section 3), then show it alone:

> **<Their name>**: <what was found>. This isn't a trademark search.
>
> • Use <their name> *(recommended)*
> • Show me the three again

If it's a clash, say so plainly and recommend one of the three instead; it's still their choice.

## 5. Record the name

In the home project, in the idea's folder (ideas/<idea>/), then commit and push to the home project's working branch, as its `AGENTS.md` says. With no home project, write them beside the idea's description, wherever it was saved; commit and push only if that's in a git repo, and otherwise tell the user in one line where they're saved.

1. **The description:** under Working name, add one line: "Chosen name: <Name> (screen 6, <date>)." Nothing else in the confirmed description changes.
2. **The source note** (source.md): "Named <Name> on <date>." When the app gets its home (section 6), add: "Moved to its own home, <home name>, on <date>." The home name is the name in lowercase with hyphens: usewell, nibble-soon.
3. **The check itself,** in a file named names.md next to the description: each name, its sort (clear, worth a look, clash), and every finding with its source and date; where it runs (phone app or web only); the user's own web address, if any; and how many names were checked and how many clashed. The user's choice goes in the project's decisions later (section 7), with this file.

Then the revised mockup (`skills/mockup/SKILL.md`, section 6), in the same message as its first step: the chosen name and the suggestions the user took, on the same page. The home waits until it's approved.

## 6. Screen 6 · The app's own home

**When:** once the user approves a new app's mockup (`skills/mockup/SKILL.md`, section 6), never before. It's the first step that needs accounts. If the one-time setup for building (GitHub and Expo, D-85) isn't done yet, first say plainly what building needs, in the front door's words (section 3, "Steps that wait for an account"), naming only what's still missing; the approved mockup stays in the idea's folder meanwhile, and nothing is lost:
> Your mockup is approved. Next is the one-time setup for building, less than 10 minutes of your time: your GitHub and Expo accounts, the place your builds run and your Launchwright home.
> Store and payment accounts come when you're ready to launch or charge money. Each one is set up only once, for every app you make.
> • Set them up now *(recommended: the build starts right after)*
> • Later

"Set them up now" runs those steps of the setup assistant, then this section. With them already done, skip the message and start here: that includes setup run early, before the mockup (D-85), in this conversation or another.
That holds even when this idea was worked out outside the home: the user says setup is done, or adding launchwright-home finds its kit settings with type home, whether or not appHomes was answered ("No home project", below).

**Who sets it up.** Read appHomes in the home's kit settings (launchwright/kit.json). It's automatic or self when setup asked (`skills/setup-assistant/SKILL.md`, step 8). Never decide it from anything else. If it's empty, ask once, and record the answer there with a file edit, then commit and push the home:

> <Name> needs a home: a place on GitHub for its files. Should I set it up for you, or do you want to do it yourself?
> • Set it up for me *(recommended: one tap from you, and I do the rest)*
> • I'll do it myself

"Set it up for me" is automatic: the app lives in the home project, next to your other apps, with no project of its own. "I'll do it myself" is self: the user makes the app its own Claude project, with Where / Do / You'll see. The user can change the answer any time by asking; it counts from the next app.

**What stays the user's, and why.** Two things, said in one line each the first time they come up, never as an apology:
- **The place on GitHub is one tap of theirs.** Claude's GitHub app can read and change places that already exist, but not make new ones: its permission for that ("Administration") is read only, and making a place from a template needs it to write. The cloud's own GitHub access reaches only places already added to the session (`sources.md`, "The app's own home"). A GitHub token that could make places could also delete them, so Launchwright never asks for one.
- **A Claude project is made only in Claude's own screens.** There's no tool for it, and Anthropic's terms don't allow driving those screens by script (`sources.md`). That's why the automatic way keeps each app inside the home project, which already exists.

> I can't make places on GitHub myself: my access can work on places you already have, but not make new ones. So that one tap is yours.

**Private or public.** Ask once, before the first step. Making something public is the user's call (spec choice 12):

> <Name> gets its own home now: a place on GitHub for its files. It's private unless you choose otherwise.
>
> • Keep it private *(recommended: it holds your plans and your time zone)*
> • Make it public

**Step 1, its place on GitHub, from the starter.** Both ways start here.

Chrome first, by the front door's rule (`skills/launchwright/SKILL.md`, section 4, "Chrome first, where it's connected"). If Claude in Chrome is connected to this conversation, offer it first: Claude makes the place in the user's own Chrome, where they're already signed in to GitHub. It makes something in their account, so it needs their yes, and the option is that yes:

> I can make it for you in your Chrome, where you're signed in to GitHub. Or you can tap it yourself.
> • Make it in my Chrome *(recommended: nothing for you to tap)*
> • I'll tap it myself

On "Make it in my Chrome": open the starter's template page (the link in the Where line below) in their Chrome, pick the owner the home project uses (their apps organization, if they have one), type <home name>, choose Private (or Public if they chose it), press "Create repository", and check that the new page shows a launchwright folder. Stop and hand back to the user at any sign-in, two-factor or "confirm access" prompt. Never use a browser in Claude's cloud for this: GitHub refused its sign-in in a test (Nov 27, 2026), and the user would have to type their GitHub password there. On "I'll tap it myself", or without Claude in Chrome (say nothing about it then), go straight to the tap:

> **Where:** this link, in Safari or Chrome, not the GitHub app (it can't use templates): github.com/karthickuab-wq/launchwright-starter/generate. If the GitHub app opens instead, press and hold the link and open it in your browser.
> **Do:** under "Owner", pick your apps organization if you have one. Name it <home name>, choose "Private", and tap "Create repository". If you don't see that button, turn on your browser's desktop site (Safari: the "aA" button, then "Request Desktop Website"; Chrome: the menu, then "Desktop site") and look again.
> **You'll see:** your new <home name> page on GitHub, with a folder called launchwright.
>
> • Done *(recommended)*
> • It says the name is taken
> • The page didn't open
> • I'll do it later

Write "Public" instead of "Private" if they chose public. The link opens the same page as the template's "Use this template" button (`sources.md`). Whether GitHub's phone-sized site shows the button isn't in GitHub's docs, so the desktop-site switch is there as the way round, not because it's known to be needed. If the name is taken (they already have something called that), suggest the name with "-app" on the end, and record the home name they used.

**"The page didn't open"** (GitHub shows "404" or "Page not found", or no "Create repository" even on the desktop site): first ask whether they're signed in to GitHub in that browser. If they are, the starter isn't there for them, and that's for the kit's owner to fix, not the user:
- the public starter should always open, so it's been moved or taken down.

Say so plainly in one line, record it as a blocking task for the kit's owner with the kit's status script (ask, id U-starter), and stop this step. Never send the user round the same link again.

> The starter page isn't there for you, so I can't make <Name>'s home from it yet. That's a problem on Launchwright's side, not yours. I've noted it, and everything else for your ideas carries on.

**GitHub access, if Claude can't reach the new place.** Don't decide it from setup's notes; check, by adding the new place (each way's step 2 does). If that says Claude's GitHub app can't see it, the user adds it once. With the app on "All repositories" at setup, this shouldn't come up: GitHub says such an install reaches every repository in the account, though its docs don't say in so many words that new ones are included, so the check is what decides (`sources.md`).

> Claude can only reach the places on GitHub you've let it reach. Let's add <home name>.
> **Where:** github.com in Safari or Chrome, with the desktop site on (Safari: "aA", then "Request Desktop Website"; Chrome: the menu, then "Desktop site"). Then your picture, Settings, Integrations, Applications, and the "Installed GitHub Apps" tab.
> **Do:** tap "Configure" next to Claude. Under "Repository access", add <home name>, and tap Save.
> **You'll see:** <home name> in the list.
>
> • Done *(recommended)*
> • I can't find it

Then try once more. The place's own settings page can't do this; only the Configure page can (lesson 17). In Chrome (the front door's rule), Claude opens the Configure page in the user's Chrome and adds <home name>; the Save tap is the user's, because it gives Claude's app more access:

> Your Chrome has GitHub's page for Claude's access open. I've added <home name> to the list: tap "Save" there.
> • Done *(recommended)*
> • I'm stuck

### Set it up for me (automatic)

The app lives in the home project, next to the home's own place, with no project of its own. After step 1, Claude does the rest; the user taps nothing more.

2. **Add <home name> to the home project,** from the home project's conversation, with the session's tool for adding a repository (add_repo, with push access): it's how Claude adds a repository to a project when asked in the conversation (`sources.md`). Every new thread in the home then starts with it, its rules loaded. If it works, say nothing. If it doesn't:
   - **Claude's GitHub app can't see it:** "GitHub access, if Claude can't reach the new place", above, then try again.
   - **It's under a different GitHub owner from the home's** (Claude can add only places from an owner the project already uses), **or there's no such tool here:** the user adds it once:
     > One tap so your home project can see <Name>.
     > **Where:** the Claude app, the Code tab, then Projects, then Launchwright home, then its settings, "Environment".
     > **Do:** add <home name> from the list. Typing its name won't link it: pick it from the list.
     > **You'll see:** <home name> in the project's list, next to launchwright-home.
3. **Write the app into the home's list.** In the home's place, add one line to apps.md in its project folder (make the file the first time, with the heading "Apps in this home"): "<Name>: <owner>/<home name>, made <date>, <phone app or web app>". Commit and push the home. Ask the project's memory to remember the same line, so every thread starts knowing which apps the home holds.
4. **Start "set up <Name>" yourself,** as a new thread in the home project, titled "Set up <Name>". Its brief names the app and its place, <owner>/<home name>, and says to work only in that place's folder. It runs section 7. The user opens nothing and pastes nothing.
5. **Tell the user,** in the same message as the thread starting:
   > <Name> has its home, kept in your Launchwright home. I'm bringing your idea and mockup across and starting the rules check now. Everything for <Name> carries on here.
   > • Got it *(recommended)*

**Several apps in one home.** Each app keeps its own place on GitHub, with its own rules, project files, status and status page (the project's rules, `AGENTS.md`, "A home project that holds apps"). Every piece of work names its app and its place, works only in that place's folder, and never writes one app's files into another's. When the user's message doesn't say which app and more than one is under way, the front door asks which (`skills/launchwright/SKILL.md`, section 1). Every place added to a project comes with every new thread, rules and all, so a home with many apps makes each thread start a little slower (`sources.md`). If that gets in the way, an app that's live and quiet can come out of the project's settings ("Environment"; the docs don't name the control, so ask for a screenshot), and a thread that needs it later adds it to itself.

### I'll do it myself (self)

The app gets its own Claude project. After step 1:

2. **Bring the idea across first.** Start a thread in the home project, titled "Bring <Name>'s idea across", that adds <owner>/<home name> to itself (add_repo, with push access; for that thread only) and runs section 7's steps 1 to 4 there: the kit's settings, the idea's files and the decisions, pushed to the app's place. So the new project finds everything when the user opens it. If the thread can't reach the place, "GitHub access, if Claude can't reach the new place", above.
3. **Its own Claude project,** on the app's own place only. The home project's place isn't added: every thread would load its rules too.

   > This step is yours: Claude projects are made only in Claude's own screens.
   > **Where:** the Claude app, the Code tab, then Projects, then "New project". Or claude.ai/code in Safari or Chrome.
   > **Do:** name it "<Name>". Under Context, tap the plus button and pick <home name> from the list. Typing its name won't link it: pick it from the list. Tap Create. Then open the project's settings, "Environment", and choose "Launchwright".
   > **You'll see:** "<Name>" open, with <home name> in its context and Launchwright as its environment.
   >
   > • Done *(recommended)*
   > • I'm stuck

   If setup found a Plugins section in a project's settings (the home project's decisions, under Setup: the plugin's path), add one line to the Do: "Then, in the project's settings, Plugins, add Launchwright." Otherwise say nothing about plugins.

**Then, the hand-over:**

> All set, and your idea and mockup are already in <Name>'s home. Open its project and say "set up <Name>": I'll check everything and start the rules check. Everything for <Name> happens there from now on.
> **Where:** the Claude app, the Code tab, then Projects, then <Name>.
> **Do:** start a new chat there and say "set up <Name>".
> **You'll see:** Claude checks <Name>'s home and starts on its rules.
>
> • Got it *(recommended)*

### No home project

**Short mode made the home, now or earlier (D-85).** When setup's short mode made the home project (`skills/setup-assistant/SKILL.md`, step 8), whether "Set them up now" has just run it here or the user ran it early, before this mockup, from the side-step offer (in this conversation, or another: the user says so, or adding launchwright-home finds its kit settings with type home), <Name> goes into that home like any other app, and setup isn't offered again. First carry the idea across, since a chat's own folder can be lost when the chat ends: add launchwright-home to this session (add_repo, with push access), copy the idea's folder (description.md, source.md, market.md, names.md, design.md, rules-early.md when there is one, and the mockup folder; from its handoff page when it was worked out in a plain chat, `skills/launchwright/SKILL.md`, "Before the app has its home", then rebuild the approved screens from the screens file with the mockup skill's `--save mockup/approved` step) into its ideas/<idea>/, check each file arrived whole, and commit and push the home. Then the rest of this section runs in the home project, by the appHomes answer setup recorded there, now or earlier (never asked again when answered; if it's empty, asked once, as in "Who sets it up" above), as for an idea worked out in the home:

> <Name>'s idea and mockup are in your Launchwright home now. Let's give <Name> its own home from there.
> **Where:** the Claude app, the Code tab, then Projects, then Launchwright home.
> **Do:** start a new chat there and say "<Name>'s mockup is approved".
> **You'll see:** Claude picks up <Name> and starts on its home.
>
> • Done *(recommended)*

If this session can't add launchwright-home, leave the files where they are and say so in one line: section 7 finds them there, or asks for them (section 7, step 3, "No home project").

Otherwise, with no home project at all (no kit settings where the idea was worked out, and short mode never made launchwright-home), there's no home to keep the app in, so it gets its own project, the do-it-yourself way: step 1, then the self way's steps. For its step 2, add <owner>/<home name> to this session (add_repo, with push access) and run section 7's steps 1 to 4 here, copying the idea's files from where they were saved (section 7, step 3, "No home project"). If this session can't add it, leave them where they are: section 7 in the new project finds them there, or asks. Then offer setup once, in one line, after the hand-over: with a home project, the next app needs only one tap.

**"I'm stuck"** asks for a screenshot and works through it. **"Later"** records a user task with a do-by date of the next day, with the kit's status script's ask command at the do-by level, under the id U-home; nothing else for this idea can start until it's done, so say so in one line. Another idea can carry on meanwhile.

## 7. Setting up the app: "set up <Name>"

Who runs it: in the automatic way, the home project's "Set up <Name>" thread, in <home name>'s folder. In the do-it-yourself way, the home's "Bring <Name>'s idea across" thread runs steps 1 to 4, and then the first thread in the app's own project ("set up <Name>") finds them done and goes on from step 5. With no home project, steps 1 to 4 run where the idea was worked out, if that session reached the new place, or else in the new project. Before saying anything to the user:

1. **Check the home.** The app's place is in this thread (a repository of the project, or added to this thread), holds the starter (launchwright/kit.json, AGENTS.md, the project folder, the app folder), and its kit settings have no name yet. If they already have a name, steps 2 to 4 are done: check project/description.md is the idea's, not the kit's template, and go to step 5. If the place is missing, say which step to look at, with its Where / Do / You'll see again, and stop:
   > I can't see <home name> yet. Check that Claude can reach it on GitHub.
   > • I've fixed it, check again *(recommended)*
   > • I'm stuck
2. **Fill the kit's settings** (launchwright/kit.json) with a file edit: name is the chosen name; type is expo when the description says it runs on iPhone or Android, web when it runs only on the web; appPath is app; timeZone is copied from the home project's kit settings (with no home project, the time zone the name check used), and so is merges, the user's answer on whether finished changes go in on their own (empty if the home has none). The review window stays empty: the question sweep asks it.
   The app folder already holds the phone app starter and its Expo workflows (spec section 2.5). For a phone app, leave it as it is: the build plan's first piece makes it the app. For a web-only app, replace the app folder's files, except its .eas folder, with the web starter the kit keeps, and say in the report that the web workflows come with the next kit update, which the user accepts on GitHub. If the kit holds no web starter yet, record type web, leave the app folder alone, and say so in the report: the build plan's first piece then stops at its handoff check instead of building on the wrong starter.
3. **Move the idea's files,** the design guide and the mockup with them, nothing left behind: description.md, market.md, source.md, names.md and design.md, and rules-early.md when there is one (the rules check's early path writes it beside the description: `skills/rules-check/SKILL.md`), copied into the project folder (project/), over the kit's unfilled templates (rules-early.md goes in beside them); and the idea's mockup folder (the screens file, the styles file and the approved screens) copied into the app's mockup folder, over anything the starter holds there. Check each file arrived whole before going on. A built page isn't copied: the published page keeps its link, and a new build comes from the screens file. Find them in this order, and stop at the first place that has them:
   - **Already in project/:** an earlier thread put them there. Nothing to copy.
   - **In this place's own ideas folder** (ideas/<idea>/ in the app's place, as when the user kept the idea there): copy them from there into project/, and leave that folder as it is.
   - **In the home project** (launchwright-home, ideas/<idea>/): in the home's own threads it's already here, next to this place. In the app's own project, add launchwright-home to this thread only, the way a cloud thread adds a repository its task needs (`sources.md`, "The app's own home"): same GitHub owner, so no step for the user, and the next thread starts without it. If the thread can't add it, ask the user to add it to this project for now:
     > I need to read your idea from your home project once. Can you add it here for a minute?
     > **Where:** this project's settings, then "Environment".
     > **Do:** add launchwright-home, picking it from the list.
     > **You'll see:** launchwright-home listed with <home name>.
     Once the files are across, ask them to take it out again, by screenshot of the same page (the docs don't name the control), so later threads don't load the home project's rules.
   - **No home project:** first the idea's handoff page, when it was worked out in a plain chat (its link is in this conversation, or the user's message gives it): each file is there whole, under its own name; rebuild the approved screens from its screens file (`skills/mockup/SKILL.md`, the `--save mockup/approved` step). Otherwise beside the description wherever idea intake saved it: the project's files (the Library), a folder the user named, or only this conversation. Copy them from there, or write them out from the conversation if that's all there is. Ask only if they can't be found:
     > I can't find your idea's notes. Where are they?
     > • In this project's files *(recommended)*
     > • I'll paste them here
   Then project/decisions.md, under "Decided by the user": "<date>: named <Name>, from <the three names>; see names.md." Any finding they chose past goes with it. And "<date>: home kept private" (or public). Then every line under "Decided by the user" in the source note (the style chosen, the mockup's approval with its page's link), in order, with their dates. Then copy every turned-down suggestion into "Suggestions turned down" there (add the heading if it's missing): each line under that name in the source note, and each market check tweak marked "Taken: no", with its date. From here on that list is the one every stage reads (`skills/launchwright/SKILL.md`, section 4).
   Read nothing else from the home project, and never write there from this thread. The home project's own thread recorded the move in its source note (section 5), and, in the automatic way, in its list of apps (section 6).
4. **Commit and push** to the app's place, on its working branch, from its own folder, as its `AGENTS.md` says. Then record when the idea started, once, from the Started line of the moved source.md: `node launchwright/scripts/status.mjs milestone idea --at <that time>` (a date alone, with no time, is fine). It's how the status page measures the time from the idea to the app on the phone (`skills/status-page/SKILL.md`). A source.md with no Started line records nothing.
5. **Tell the user, and go on.** The "Bring <Name>'s idea across" thread stops here and reports; the hand-over (section 6) tells the user the rest. Otherwise one message: what's done in one line, then the rules check, which runs next on the app's place and shows screen 7 (`skills/rules-check/SKILL.md`). In the automatic way, the user was already told, so go straight on.
   > <Name>'s home is ready, and your idea and mockup are in it.

The design direction and the mockup came before the home (D-48). After the rules check, the question sweep (`skills/question-sweep/SKILL.md`).

## 8. Two parts of the home that come later

Screen 6's spec also gives the app its own keys environment and connects it to Expo's GitHub app. Neither can be done usefully now, so each waits for the stage that needs it, and screen 6 says nothing about them:

- **The keys environment** is made the first time the app needs a key, by the keys skill (`skills/keys/SKILL.md`, section 4, "Row 1"). Until then it would sit empty, and every app doesn't need one.
- **Expo's project and its link to GitHub** come when the build plan's task U-expo-link is due, before the app's first build: every build runs on Expo's servers from the app's home, so Expo needs its own project for the app, linked to that home (`sources.md`, "Expo's link to GitHub"). The Expo account is already there from the one-time setup (D-85). For the user's first app, Expo first asks to connect their GitHub, which short mode leaves for here (setup step 4, "Connections"): about a minute more. There's no computer step: no tool of Claude's makes an Expo project (Expo's connector has none, and the guard keeps Expo's setup commands from Claude), so the user makes it on Expo's website, from the phone's browser. First tell them the short name to type, the slug in the app's settings file, which must match exactly:
  > One step so Expo can build <Name> from the cloud. About 5 minutes, on your phone.
  > **Where:** expo.dev in your phone's browser, signed in, then Projects.
  > **Do:** create a new project named <slug>. Then open its GitHub settings, link <home name>, the place on GitHub with <Name>'s files, and accept what Expo's GitHub app asks for if it asks. Set "Base directory" to app, and save.
  > **You'll see:** <home name> linked, with app as the base directory. Send me a screenshot of the project's main page too, with its ID.

  In Chrome (the front door's rule): making the Expo project needs the "Make it in my Chrome" yes, as a cloud project in their name; linking GitHub and anything Expo's GitHub app asks for are the user's taps; Claude reads the project's ID from its main page itself, with no screenshot needed.

  Then Claude writes the project's ID and the Expo account's name into the app's settings file (the app folder's app.json, as extra.eas.projectId and owner), and, for a phone app, the update address for quick test updates (updates.url, `https://u.expo.dev/` followed by the project's ID; D-38), commits and pushes: the same lines Expo's own setup commands would write. They go in app.json, never in app.config.js: Expo reads app.json first and passes it to app.config.js, which only turns updates off for store builds, and the starter check makes sure it keeps the rest unchanged. The project's ID and the account's name aren't secrets. Expo's docs give the GitHub page's address (expo.dev, then accounts, the account, projects, the project, then github) but not the website's labels for making a project, so if the user can't find them, ask for a screenshot and find them with them; record the labels in `sources.md`. The base directory is needed because the app's files sit in the app folder, not at the top.

  **With Expo Launch** (setup step 9's public path), the app's first iPhone launch at launch.expo.dev may make the Expo project itself: unverified. Then this step only links the home and sends the screenshot, and Claude checks the slug matches.

## 9. Picking up later

The user may stop anywhere. Everything is in files, so a new thread picks up from them:
- **ideas/<idea>/names.md is there, no name chosen:** show screen 6 again from it, if the check is less than a week old; otherwise check again.
- **A name is chosen and the mockup isn't approved yet:** the revised mockup picks up (`skills/mockup/SKILL.md`, section 6), by its own files in the idea's folder; the style choices came before the name (D-82).
- **The mockup is approved, the home steps aren't done:** ask which step they reached, and go on from there.
- **In the home, the project folder's apps.md lists the app but its place's kit settings have no name:** start "Set up <Name>" again (section 6, the automatic way, step 4).
- **In the app's own place, the kit's settings have a name:** the move is done; go on to the rules check if project/rules.md is still the kit's template.

## 10. Never

- Read an App Store, Spotify, YouTube or Apple Podcasts page, or a site that copies one (rule 2).
- Choose the name for the user, or say a name is free to use, safe, or not a trademark. Drop or replace the name of a web address the user owns without saying so.
- Register, buy or reserve anything: a web address, a store name, an account.
- Make a place on GitHub without the user's own tap, or, in their Chrome, without their yes; make any other tap that's theirs in their Chrome (the front door's section 4); use a browser in Claude's cloud for GitHub; or ask for or use a GitHub token to make places.
- Make a Claude project or an environment for the user, or change their settings: they do each with Where / Do / You'll see. Adding the new app's place to the home project, when they chose "Set it up for me", is the one change Claude makes there.
- Make anything public without the user's choice.
- Write to the home project from the app's own project, or anywhere from the home project but its own place and, to set the app up, the new app's place. Write one app's files into another app's place.
