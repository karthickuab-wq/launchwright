# The account list: which companies the user has accounts with

Launchwright's owner, Dec 4, 2026: "make it very clear that we are not storing the login details, just the fact that the user has an account with a company/service provider."

The list holds **names of companies and the date each was added. Nothing else, ever:** no password, sign-in, user name, email address, account number, key or code. Logins stay with each company and in the user's own browser. Launchwright has no server, so the list is never stored anywhere of Launchwright's.

## Where it is kept

- **A line in the message that starts a build,** if the user gives one, such as "Accounts I already have: RevenueCat, Stripe".
- **A copy in GitHub, only if the user says yes to it:** one file, accounts.md, in the project folder of the user's Launchwright home (beside apps.md). The sweep asks for it once (below).
- **Never in a public repository.** If the home's repository is public, the file isn't kept and the question below isn't asked.
- **Only where the home can be read.** An app whose own project or folder doesn't include the home (the user set its home up themselves) can't read the file: there, use the starting message's line, ask about accounts as usual, and don't ask the question below.
- **The one home file an app's work may change.** accounts.md and the "Account list" line in the home's project/decisions.md are written in the home's own place, on a commit of their own, never mixed with the app's work.

## Asking to keep the list, once

When the sweep makes its list (the sweep's section 1) and the app needs an account that isn't GitHub's, Expo's, Apple's or Google's (those are in setup's records), the home can be read and isn't public, and the home's project/decisions.md has no "Account list" line yet, add one question right after the accounts, with the id A-list, counted like any other:

> Question 6 of 9 · an account · holds up nothing: it only saves later apps asking again
> **Should I keep a list of the companies you have accounts with?** Later apps then never ask you to sign up again. It's names and dates only, never a login or password, in a file in your Launchwright home on GitHub.
> • Yes, keep the list *(recommended: later apps won't ask again)*
> • No, ask me each time

Record the answer in the home's project/decisions.md under "Decided by the user", as "Account list: yes" or "Account list: no", with the date. On yes, make the file in the form below, with setup's accounts and any the user already has; a company the user still has to sign up for goes in only once that account exists. On no, make nothing; each app's sweep asks about its own accounts again.

## Reading it (the question sweep, and any step that would ask for an account)

- Read the starting message's line, if there is one, and the home's accounts.md, if there is one. Read only the names; nothing else in either is used or copied anywhere.
- In accounts.md, use only lines in the form below. If it holds anything else (a line that isn't a name and a date, an address, a number), use none of it, copy none of it, and tell the user in one line that the file holds more than names and dates.
- A company on the list is never a sign-up step again: say "your <Company> account" and go straight to what this app needs there (a connection, a project, a key). The only question it can bring is which of the user's accounts with that company to use, when that matters.

## When a company isn't on the list

The list can be missing a company the user does have: a list that was lost or never kept, or an account made outside Launchwright. So before asking about a company that isn't on the list:

- **Where Claude in Chrome is connected** (the front door's section 4, "Chrome first"), open the company's own sign-in or dashboard page in a tab of its own, at the address its own docs give.
  - **The page shows the user signed in:** they have an account. Read nothing else on the page (no name, email or account details), add the company to the list as below, and say so in one line: "You're signed in to Cloudflare in your Chrome, so you have an account there." Add "It's on your account list now." only when the name really went on a list. Carry on with the step.
  - **The page asks them to sign in:** a signed-out page can't tell whether they have an account, so ask:
    > Cloudflare needs you in your Chrome. Do you have an account there?
    > • I'll sign in *(the sign-in is yours: Claude never types it)*
    > • I'll sign up
    > • Later
    After they sign in or sign up themselves, check the page shows them signed in, then add the company as below. "Later" leaves the company off the list and holds only the step that needs it, as any "Later" does (the sweep's rule 3).
- **Without Chrome** (a phone, Chrome closed, or a no to Chrome), ask the usual account question, and add the company once they say they have one.

## Adding to it

When the user makes a new account during a sweep or a build, says they have one, or a build finds them signed in (above), add the company to accounts.md if the file is there, on a commit of its own in the home's place (never mixed with the app's work), and say so in one plain line: "RevenueCat is on your account list now, so later apps won't ask." Never make the file without the user's yes (above).

The app's own question notes (project/questions.md) keep saying whether its account is made, so a build that stops can pick up where it was. That's the same fact, still with no login.

## The file's form

```
# Accounts I have

Names only, never logins. This file says which companies I have an account with, so a Launchwright build never asks me to sign up twice. It holds no password, sign-in, user name, email address or key: those stay with each company and in my own browser. It's here because I said yes to keeping this list in my Launchwright home.

- GitHub · since 2026-11-23
- RevenueCat · since 2026-12-04
```

The heading and the paragraph always come first, as written. Then one company per line, as `- <name> · since <YYYY-MM-DD>`, newest last.
