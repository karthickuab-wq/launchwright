# What the platforms' docs say about running a build

Each fact the build relay relies on, with its source and the date it was read. Read a page again before relying on it if the date here is more than a month old, and update this file with what changed. These facts were first read for Launchwright's own build; they're kept here so a project has them too.

## Models and effort in a Project

- A Project's settings, under **General**, have Thread model and Thread effort, and Coordinator model and Coordinator effort. A new Project runs Opus everywhere: threads at high effort, which draws on the user's plan fastest, and the conversation at low. A different model for one task is asked for in the task. Source: [Claude Code: Projects](https://code.claude.com/docs/en/claude-projects), "Choose models and let Claude manage context", read Nov 18, 2026.
- Effort levels are low, medium, high, xhigh and max on current models. A level the model doesn't support falls back to the highest one below it. Source: [Claude Code: Model configuration](https://code.claude.com/docs/en/model-config), "Adjust effort level", read Nov 18, 2026.
- **So:** the relay names the model and effort when it starts each piece, records them with the status script, and offers the user once to set Thread effort and Coordinator effort to Medium, the balanced preset (the skill, section 2, step 2).

## Threads and usage limits

- Project threads run in auto mode, wait out usage limits and resume by themselves. A thread started by a scheduled task doesn't wait. Source: [Claude Code: Projects](https://code.claude.com/docs/en/claude-projects), read Nov 17, 2026.
- Waiting at the limit is on by default: "Auto-continue when usage limits reset", in the Project's settings under **General**. Source: Projects, "A thread hit the usage limit", read Nov 18, 2026.
- **So:** a thread waiting at a limit isn't stuck, and the relay never starts extra threads to make up time.

## What usage a build can see

- A Project's settings, under **Usage**, show the person token use by thread and by model. Source: [Claude Code: Projects](https://code.claude.com/docs/en/claude-projects), "Usage and cost", read Nov 18, 2026.
- In Claude Code on a computer, `/usage` shows plan usage bars and usage by model for the session. Source: [Claude Code: Costs](https://code.claude.com/docs/en/costs), "Using the /usage command", read Nov 18, 2026.
- A status line script on a computer gets `rate_limits` (5-hour and 7-day percentages used) on Pro, Max and Ultra. Source: [Claude Code: Status line](https://code.claude.com/docs/en/statusline), "Available data", read Nov 18, 2026.
- Nothing in the docs lets Claude in a thread read these figures itself, and Project threads don't load a repo's settings, so a status line can't help there. A thread at the plan's limit stops and, by default, continues when the limit resets. Projects use the plan faster than one session: each running thread is a full session, and the conversation uses tokens too. Source: Projects, "Usage and cost" and "A thread hit the usage limit", read Nov 18, 2026.
- **So:** the build measures per piece what it can (model, effort and time, from the status files). Per-model figures come from an optional screenshot of the Usage page at a checkpoint, never a stop (the skill, section 8).

## Expo's builds

Read Dec 2, 2026, for the rule that counts every build for the whole Expo account and never starts a failed one again blind (the skill, section 5, "Expo's builds"; D-49).

- **The Free plan:** "Up to 15 Android and 15 iOS builds" a month, "Low priority", a "45-minute build timeout", CI/CD minutes "Up to 60 minutes", and Expo Update "1,000 MAUs". Starter is "$19/month plus additional usage cost", with "$45 of credit, then usage-based pricing" for builds, a "2-hour build timeout" and high priority. The page gives project limits (Free 25, Starter 50) but doesn't say whether the build allowance is per account. Source: [Expo pricing](https://expo.dev/pricing), read Dec 2, 2026.
- **When the Free plan's builds are used up:** "Free plan accounts do not incur overage charges"; "new builds are unavailable until the quota resets on the first day of the next calendar month". The page doesn't say whether failed or cancelled builds count, or in which time zone the month turns. Usage is under Billing, in its Usage section. Source: [Expo billing FAQ](https://docs.expo.dev/billing/faq/), read Dec 2, 2026.
- **Emails at 80% and 100%:** "Expo sends email notifications to account Owners and Admins … when your account reaches 80% and 100% of your plan's included Expo Build credits", on by default. The page speaks of paid plans' build credits and doesn't say the Free plan gets them, so the kit never relies on them. "Builds that are canceled before any work is done are not charged"; it doesn't say whether failed builds are. The current period's usage is at Billing, then Usage. Source: [Usage-based pricing](https://docs.expo.dev/billing/usage-based-pricing/), read Dec 2, 2026.
- **Plans belong to the account:** the plan is on "your account's Billing" page, and the Free plan has "a limited quantity of low-priority builds", reset monthly; the page doesn't say whether one account's apps share them. Source: [Plans](https://docs.expo.dev/billing/plans/), page dated Nov 2, 2026, read Dec 2, 2026.
- **Expo's connector** lists builds for one project at a time ("Lists builds for a project, newest first", given the project's ID or its account and slug, filtered by platform or status) and reads a finished build's logs (build_logs); neither starts anything. The page names a paid plan only for its documentation search. Source: [Expo MCP](https://docs.expo.dev/eas/ai/mcp/), dated Nov 26, 2026, read Dec 2, 2026.
- **So:** where Expo doesn't say, the kit takes the careful answer: every build counts, failed and cancelled alike (the list can't show which cancelled ones did no work); every app on the account shares the 15; months are counted in UTC, and a build that waits for the 1st is booked from the 2nd.

## Packages before a build

- `npx expo install --check` "prompts you about packages that are installed incorrectly" and offers to install compatible versions; "It exits with non-zero in Continuous Integration (CI)", so it works as a check. The environment variables table's `CI` row: "When enabled, the CLI will disable interactive functionality, skip optional prompts, and fail on non-optional prompts", with the example `CI=1 npx expo install --check`; the page doesn't say how the CLI decides it's in CI by itself, so the kit always sets `CI=1` (read Dec 2, 2026). `--fix` fixes them without asking. The versions come from "a list of popular packages and the known working version combinations", and Expo calls the tool "best-effort". The page doesn't say whether the check needs the network; `EXPO_OFFLINE` skips "all network requests when applicable". Source: [Expo CLI reference](https://docs.expo.dev/more/expo-cli/), "Install" and the environment variables table, read Dec 2, 2026.
- `npm view <package> time` gives every version's publish time, `npm view <package> "time[<version>]"` one version's, and `--json` prints JSON. Source: [npm view](https://docs.npmjs.com/cli/v11/commands/npm-view), read Dec 2, 2026.
- npm also has a `before` setting (install only versions published on or before a date) and, in npm 11's docs, `min-release-age` (only versions published more than that many days ago). Source: [npm config](https://docs.npmjs.com/cli/v11/using-npm/config), read Dec 2, 2026. The kit doesn't rely on either, since the npm version in a project varies; it reads the time field instead.
- **So:** a version less than 48 hours old is never taken into a build (the kit's own margin, not a rule of npm's or Expo's), and the checkpoint and the first test builds run the check before a push that starts one (the skill, section 5).
