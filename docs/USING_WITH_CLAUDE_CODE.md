# Using this repo with Claude Code

This note is for Grace. The kit lives in a private GitHub repository that you and Andre share. Andre typically works in Cursor; you will work in Claude Code. Both tools should follow `AGENTS.md`.

You do not need to be a software engineer to do this. The loop is: pull the latest, make one small change on a branch, ask Claude to test it, open a pull request, and wait for a review.

## 1. Accept the GitHub invite

Andre (or someone acting for him) will add you to the private repository and GitHub will email you an invitation. Open the email, or visit [github.com/notifications](https://github.com/notifications), and accept it. If you do not yet have a GitHub account, create one with the email you want him to invite.

You should then be able to open the repository page while signed in. If you see a 404, the invite has not been accepted yet or is still on its way.

## 2. Install Claude Code

You need a Claude subscription (you already have one) and the Claude Code app or CLI.

- Official install and sign-in steps change occasionally. Follow the current guide at [https://code.claude.com/docs](https://code.claude.com/docs) or from inside your Claude account, under Claude Code.
- Sign in with the same Claude account that holds the subscription.
- You will also need [Git](https://git-scm.com/downloads) on your computer. On macOS, installing the Xcode command-line tools (`xcode-select --install`) is usually enough.

If a command is not found after install, close the terminal and open a new one so your `PATH` updates.

## 3. Clone the repository

On the repository page, click the green Code button, copy the HTTPS URL, and in a terminal:

```bash
git clone https://github.com/OWNER/REPO.git
cd REPO
```

Replace `OWNER/REPO` with the real values from the Code button. The first time you clone a private repo, GitHub will ask you to sign in. A personal access token or GitHub’s credential helper is fine; do not paste a token into any file in this project.

SSH also works if you already use it (`git@github.com:OWNER/REPO.git`).

## 4. Open it in Claude Code

Open the project folder you just cloned — the folder that contains `README.md` and `AGENTS.md` — in Claude Code (File → Open folder, or `claude` from that directory, depending on your install).

Claude Code should notice `CLAUDE.md` and `AGENTS.md`. If you want to be sure it has read the rules, ask:

> Please read AGENTS.md and README.md and summarise the rules that apply before you change anything.

## 5. A first prompt to try

Stay on the example data. A safe first request:

> I’m new to this repo. Please read AGENTS.md and README.md. Then show me how the headline KPIs are chosen on the Config tab and how the Summary tab looks them up. Do not change any files yet. After that, tell me how I would switch headline 5 from unfilled agenda slots to slides still outstanding.

You should get a short explanation pointing at Config cells `B14:B18` and the Summary catalog. If that looks right, you can ask it to make the change on a new branch (see below).

Another safe exploration, if you have Python on your machine:

> Walk me through running `python3 scripts/build_template.py` and then opening `web-app` with `python3 -m http.server 8000`. Do not modify source files.

## 6. The working loop

Do this for every change, including tiny ones.

1. **Pull the latest `main`.**

   ```bash
   git checkout main
   git pull origin main
   ```

2. **Create a new branch** with a short, descriptive name.

   ```bash
   git checkout -b change/headline-slides-outstanding
   ```

3. **Make one small change.** Ask Claude to do one thing: a headline swap, a new milestone, a field in the webhook map, a typo in the README. Resist “while you’re here” extras; they make review harder.

4. **Ask Claude to test it.** For example:

   > Please test this change. If you touched the workbook, rebuild with `python3 scripts/build_template.py` and check the Summary numbers still look sane. If you touched the web app, tell me how to refresh localhost:8000. If you touched Apps Script, run through the dry-run path in comments. Summarise what you ran and what you saw.

5. **Open a pull request** against `main`. You can do this on GitHub.com (Compare & pull request) or ask Claude to use `gh pr create` if the GitHub CLI is installed and signed in. Fill in the PR template: what changed, how it was tested, and the checklist (example data still labelled, no secrets, no real attendee data).

6. **Wait for review.** Do not merge until Andre (or whoever is reviewing) has looked at it, unless he has said otherwise. If review comments come in, push fixes to the **same branch**.

## 7. How to resolve a conflict

A conflict means your branch and `main` both edited the same part of a file. It is common and reversible.

```bash
git checkout your-branch-name
git fetch origin
git rebase origin/main
```

Git will list conflicted files. Open each one. Conflict markers look like this:

```
<<<<<<< HEAD
your version
=======
the version from main
>>>>>>> origin/main
```

Keep the combined result you actually want, delete the `<<<<<<<`, `=======` and `>>>>>>>` lines, save the file, then:

```bash
git add path/to/the/file
git rebase --continue
```

Repeat if another file conflicts. When the rebase finishes, push the branch. If GitHub rejects the push because the history changed, `git push --force-with-lease` is the usual next step **for that feature branch only**. Never force-push `main`.

If you would rather not rebase, `git merge origin/main` into your branch is also fine. Resolve the same markers, commit the merge, and push.

You can ask Claude Code to walk you through a specific conflict, but you should still look at the resolved file before it is committed. If you get stuck, `git rebase --abort` or `git merge --abort` returns you to where you were before you started.

## 8. What never goes in the repo

- Real attendee or speaker personal data (names, emails, phone numbers, employers of real people, exports from the live registration tool).
- Slack incoming webhook URLs, API keys, tokens, `.env` files, `credentials.json`, `.clasp.json`, or Apps Script secret values.
- “Published to web” URLs that point at a sheet containing personal data.

The example CSVs and the example workbook are fine — they are fictional and labelled. `.gitignore` already tries to exclude `.env` files and names like `*_real.csv`. That is a safety net, not a licence to put secrets in the working tree “just for now”.

If you accidentally commit a secret, do not just delete it in a later commit; the value is still in history. Tell Andre, rotate the webhook or key, and follow GitHub’s guidance on removing sensitive data.

## If something in this guide is out of date

Install steps for Claude Code and the exact GitHub buttons change. Trust the official Claude Code docs and the GitHub UI you see, and then ask Claude to update this file on a branch if a sentence is wrong.
