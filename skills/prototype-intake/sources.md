# Sources: putting a prototype on GitHub

How each tool puts a project on GitHub, from each tool's own docs. Read Dec 3, 2026. Menus move: when a step here doesn't match what the user sees, use the generic step in `skills/prototype-intake/SKILL.md`, section 2, and read the tool's page again.

## Lovable

- From the project: the project's settings, then **Git**, then **GitHub**, or the **+** button next to Lovable's message box, under **Project → GitHub**. With a GitHub connection already there, tap **Connect** next to it; with none, **Add connection**, then **Add account**, choose the account, the repositories, and **Install & Authorize**.
- Lovable makes a **new private repository** and keeps it in sync both ways, on one branch (usually main). It doesn't connect a project to a repository that already exists.
- Source: [Lovable docs, GitHub integration](https://docs.lovable.dev/integrations/github).

## Bolt

- From the project: the **GitHub icon** at the top right, **Log in to GitHub**, **Authorize**, **Install the GitHub App**, choose the repositories, **Install & Authorize**. Back in the project, the GitHub icon again, a name for the new repository, **Create repository**.
- Two-way: Bolt commits each working change, and pulls in changes made outside it.
- Source: [Bolt support, Git and GitHub](https://support.bolt.new/integrations/git).

## v0

- From the project: the **Project menu** (`...`), **Settings**, **GitHub**, **Connect**, the owner under **Git Scope**, a **Repository Name**, **Create Repository**. v0 makes a private repository and pushes the project's code to it; from then on the repository is the code's source.
- Source: [v0 docs, GitHub](https://v0.app/docs/github).

## Replit

- In the Project Editor: **Tools**, then **Git**, **Initialize Git Repository** if there's none, then connect it to GitHub in the Git pane, commit, and **Push updates**. The page didn't name the button that connects GitHub, so give that step generically.
- Source: [Replit docs, Git interface](https://docs.replit.com/references/version-control/git-interface).

## Not read

- Each tool's published-app address (the domain a published prototype gets) wasn't on the pages above. Check it on the tool's own docs that day before reading a published link that isn't on the user's own domain; if it can't be confirmed, ask for screenshots instead.
- Other tools (Cursor, Windsurf, Firebase Studio, Google AI Studio and the like): use the generic step.
