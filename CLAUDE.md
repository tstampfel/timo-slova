# Timo

Read `docs/ARCHITECTURE.md` first. It is the source of truth.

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
Add native packages with `npx expo install`. `android/` is generated: change `app.json`, not the folder.
