---
name: verify
description: |
  Run dungeon-master's fixed checks before a commit or PR: lint, types, the Vitest suite and the memory cap. Use when AK
  says "verify the repo", "run checks", "check everything", before /wrap, or after an engine or script change. For a
  dungeon's data use /verify-dungeon; for a release use /release-check. Reports each check pass or fail.
---

# verify

**`npm test` empties `data/` and `tmp/` first.** Look in both before you run it. If they hold output that AK may need,
ask AK, or move it out of those folders.

Run every check. Lint and types can run at the same time as the tests. On a failure, fix the cause, then run them all
again.

```bash
npm run lint
npm run typecheck
set -o pipefail; npm test 2>&1 | tail -50   # Vitest, then the memory cap
```

## Rules

- `npm test` leaves out the alignment suite. A change to counting or generation also needs
  `node tests/alignment/run.mjs`.
- Never add a disable comment, `any`, `@ts-ignore`, a looser bar or a skipped test to make a check pass. Fix the cause.
- `Cannot find module` or `command not found`: run `npm ci`, then run the checks again.
- Report each check with its result: pass, or fail with the first error lines.
- This skill stays out of the npm package (`files` in `package.json`): it is for people who change the engine.
