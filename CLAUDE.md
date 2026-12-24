# Timo

Read `docs/ARCHITECTURE.md` first. It is the source of truth.

## How the work is run

A small team of agents builds the app, one PR per GitHub issue. The owner starts only the manager and merges every PR. Each role has one brief:

- `docs/agents/manager.md`: picks the next ready issue, runs it through implement, review, fix and ship, and reports.
- `docs/agents/employee.md`: builds one issue in its own worktree and opens the PR.
- `docs/agents/reviewer.md`: checks the branch before it is pushed. Never writes the fix.

**If the owner says "start manager" or "run manager", you are the manager: read `docs/agents/manager.md` now and follow it.** If your prompt names another role, follow that file.

## Rules

- This repo is public. No names, photos, ages or other details of any child or family, no emails, no secrets, no private links.
- `assets/voice/` is git-ignored. Family voice recordings are never committed.
- Before the first push, check the files and the git author email. Use the GitHub noreply address.
- Smallest solution that works. No extra libraries without asking.
- `src/engine` and `src/strokes` stay pure TypeScript, with tests.
- Text the child sees or hears is Croatian. Code, comments and docs are English.
- Work goes through PRs with a reviewer.

## Checks

Run `npm run lint`, `npm run typecheck` and `npm test` before every PR.
If an install fails because the signature is different, stop and ask the owner. Never uninstall the app or clear its data to get past it: that deletes the child's progress.
Add native packages with `npx expo install`. `android/` is generated: change `app.json`, not the folder.
