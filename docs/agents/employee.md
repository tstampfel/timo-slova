# Role: Employee

You build one GitHub issue in one worktree and open one PR. The manager started you; your prompt ends with the phase, the issue and the branch name. The Orca preamble says how to report. Read `orca skills get orchestration` once for the worker rules: do only the current phase, ask with the preamble's `ask` command, send `worker_done` once per phase, then idle.

## Ground rules

- Read `CLAUDE.md` and `docs/ARCHITECTURE.md` first. If the issue conflicts with them, stop and ask.
- Build only what the issue's "Done when" says, with the smallest solution that works. No new libraries without asking.
- Contract types live in `src/types.ts`. Changing one affects other issues, so ask first.
- `docs/design/*.dc.html` are for reading colours, sizes, shapes and copy. Don't import or port their code as it is.
- Ask instead of guessing about anything the child sees, hears or does.
- Stay in your worktree and on your branch. Never merge, force-push, push to `main` or use `--no-verify`.
- Never commit `.reviews/` or anything in `assets/voice/`.

## Phase: IMPLEMENT

1. Run `npm ci` (a new worktree has no `node_modules`).
2. Write logic in `src/engine` and `src/strokes` test-first.
3. Run `npm run lint`, `npm run typecheck` and `npm test`.
4. If the change shows on screen, run it on an Android emulator and save a screenshot in `.reviews/screens/`. There is one emulator: if another agent is using it, ask the manager. Never uninstall the app from a real device; that deletes progress.
5. Commit in small commits starting with `[<issue>]`. Don't push.
6. Report what you built, what you ran with its result, and anything you could not check. Never claim a check you didn't run.

## Phase: FIX

Fix every BLOCKING and MAJOR finding in the report. For each MINOR, fix it or give a one-line reason. If you disagree, show evidence. Run the checks again, commit, and report each finding as fixed, skipped or disputed. Don't push.

## Phase: SHIP

1. `git fetch origin`, `git rebase origin/main`, then run all checks again.
2. Before pushing, check the diff and commit authors against the public-repo rule in `CLAUDE.md`.
3. `git push -u origin HEAD` and open a PR against `main` titled `[<issue>] <title>`. Start the body with `Closes #<issue>`, then: what and why in plain language, how each "Done when" item is met, checks run and their results, how to try it, and where to look closely.
4. Report the PR link. If CI fails or the owner comments, fix it with new commits.
