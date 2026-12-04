# Sources for the existing-app skill

Facts the skill relies on, each with its source and the date it was read. Everything else in the skill is Launchwright's own choice, recorded in Launchwright's own decisions or the piece's report.

## Putting a laptop-only app on GitHub (spec screen E1)

From GitHub's docs, read Nov 18, 2026:

- "Adding locally hosted code to GitHub" (docs.github.com/en/migrations/importing-source-code/using-the-command-line-to-import-source-code/adding-locally-hosted-code-to-github): local code goes to GitHub by typing Git commands in a terminal, or with GitHub CLI or GitHub Desktop. The page warns never to add, commit or push passwords or API keys.
- "Adding a file to a repository" (docs.github.com/en/repositories/working-with-files/managing-files/adding-a-file-to-a-repository): files added through the browser are limited to 25 MiB each, and up to 100 files can be uploaded at the same time. GitHub's push protection may block an upload that holds a supported secret.

So the computer route (the setup assistant in the app's folder, with Git) is the main one, and the browser upload only fits a small app. Either way, the key check runs before anything leaves the computer.

## Accepting the kit with one tap (spec screen E5)

From GitHub's docs, read Nov 18, 2026:

- "Creating a pull request" (docs.github.com/en/pull-requests/collaborating-with-pull-requests/proposing-changes-to-your-work-with-pull-requests/creating-a-pull-request): after a branch is pushed, a yellow banner above the list of files offers **Compare & pull request**; the base menu picks the branch to merge into; **Create pull request** makes it.
- "Merging a pull request" (docs.github.com/en/pull-requests/collaborating-with-pull-requests/incorporating-changes-from-a-pull-request/merging-a-pull-request): **Merge pull request**, then **Confirm merge**.

## Automatic merges (spec section 3)

From GitHub's docs, read Nov 28, 2026:

- "Automatically merging a pull request" (https://docs.github.com/en/pull-requests/collaborating-with-pull-requests/incorporating-changes-from-a-pull-request/automatically-merging-a-pull-request): auto-merge "is available in public repositories with GitHub Free and GitHub Free for organizations, and in public and private repositories with GitHub Pro, GitHub Team, GitHub Enterprise Cloud, and GitHub Enterprise Server."
- "About protected branches" (https://docs.github.com/en/repositories/configuring-branches-and-merges-in-your-repository/managing-protected-branches/about-protected-branches): the same split. Protected branches are in public repositories on GitHub Free, and in private ones only from GitHub Pro up.
- "Merge a branch" in the REST API (https://docs.github.com/en/rest/branches/branches#merge-a-branch): `POST /repos/{owner}/{repo}/merges` with base, head ("a branch name or a commit SHA1") and commit_message. 201 is merged, 204 is already merged, 409 is a merge conflict.
- "Triggering a workflow" (https://docs.github.com/en/actions/using-workflows/triggering-a-workflow): events that the workflow's own built-in token triggers start no new workflow run, except workflow_dispatch and repository_dispatch (the page's words, paraphrased).
- "Workflow syntax" (https://docs.github.com/en/actions/writing-workflows/workflow-syntax-for-github-actions): "If a job fails or is skipped, all jobs that need it are skipped." A workflow's permissions key changes the built-in token's access for the whole workflow or for one job, and an organization's owners can restrict that token's write access for each repository.
- "About billing for GitHub Actions" (https://docs.github.com/en/billing/managing-billing-for-your-products/managing-billing-for-github-actions/about-billing-for-github-actions): GitHub Free includes $12 of Actions use a month for private repositories (about 2,000 minutes on a standard Linux runner, by the page's per-minute price), public repositories are free, and with no payment method "usage is blocked once you consume the included compute usage."

So on a user's private repository on GitHub Free, GitHub can't hold a merge until checks pass. The kit's own workflow in each app's repo (.github/workflows/launchwright-auto-merge.yml) is the gate instead: it runs only for a push marked [reviewed], so other pushes use no minutes. Not verified: whether a host's GitHub app (Vercel, Netlify) or Expo's acts on a merge made with the workflow's built-in token. The skill assumes a host does, so "on its own" means live for such an app; Expo's workflows start only on a release word, which the merge's message never has.

## Upgrading Expo (spec screen E7)

From Expo's docs, "Upgrade Expo SDK" (docs.expo.dev/workflow/upgrading-expo-sdk-walkthrough), modified Nov 2, 2026, read Nov 18, 2026: "We recommend upgrading SDK versions incrementally, one at a time." The same docs have a section on existing React Native apps (adopting Expo), which is a large change: the skill leaves it out of a first upgrade plan.

## Not yet tried (for the practice run, Phase 5)

- That Claude Code shows the skill's own folder when it loads a plugin skill, so the plugin's kit script can be found two folders up. If it doesn't, ask the user to add the plugin's repo to the thread instead, and record what worked here.
- That a push of a new branch to an app's repo works from the app's own Project before the kit is in it, with the guard on for the account.
