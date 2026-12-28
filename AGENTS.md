# AGENTS.md

This file provides guidance to Claude Code when working in this repository.

## Project

**dungeon-master** (`@ak--47/dungeon-master`) is a Node.js ES module that generates realistic fake Mixpanel data at scale: events, profiles, group profiles, SCDs, lookup tables, ad spend, mirror datasets, organic text. It is an **npm module** (`import DUNGEON_MASTER from '@ak--47/dungeon-master'`) — not a CLI, server, or cloud function.

The default export accepts: a config object, a path to a `.js`/`.mjs`/`.json` dungeon file, an array of paths, or a raw JS source string. An optional second argument merges overrides into every dungeon. Input detection lives in [lib/core/dungeon-loader.js](lib/core/dungeon-loader.js).

## Where to look first

| Topic | Doc |
|---|---|
| Simulation-to-Mixpanel contracts, parameter effects, evidence, and story design | [docs/alignment/README.md](docs/alignment/README.md) |
| Documentation navigation and repair history | [docs/README.md](docs/README.md) |
| Exact identity, funnel, TTC, session, frequency, retention, and attribution rules | [docs/alignment/counting-contracts.md](docs/alignment/counting-contracts.md) |
| Parameter-to-story examples and acceptance templates | [docs/alignment/story-recipes.md](docs/alignment/story-recipes.md) |
| Completed 1.8.2 live measurements, failures, and remaining limits | [docs/alignment/live-report.md](docs/alignment/live-report.md) |
| Offline checks and generated report locations | [docs/alignment/validation.md](docs/alignment/validation.md) |
| Authorized live imports, query isolation, budgets, and readiness | [docs/alignment/live-validation.md](docs/alignment/live-validation.md) |
| Offline input inventory and scoped coverage | [docs/alignment/inventory.md](docs/alignment/inventory.md), [docs/alignment/coverage.md](docs/alignment/coverage.md) |
| Retained sweep results and historical repair checkpoints | [docs/alignment/sweep-results.md](docs/alignment/sweep-results.md), [docs/alignment/archive/1.8.1/README.md](docs/alignment/archive/1.8.1/README.md) |
| User-facing API, config reference, examples, full preset tables | [README.md](README.md) |
| Hook encyclopedia, recipes, Mixpanel counting semantics | [HOOKS.md](HOOKS.md) |
| Per-version upgrade guides (1.3 → 1.9) | [docs/guides/](docs/guides/) |
| Per-dungeon stories + verify scripts (vertical dungeons) | [dungeons/vertical/README.md](dungeons/vertical/README.md) |
| Full `Dungeon` interface | [types.d.ts](types.d.ts) |
| Changelog | [CHANGELOG.md](CHANGELOG.md) |

If a question is about the user-facing API, presets, hook recipes, or property type helpers — read those docs, not this one. This file (`CLAUDE.md` imports it) is only the project agent contract.

Start alignment work with these docs; normal authoring does not require reopening
the analytics checkout or rerunning a long sweep. Revisit source and executable
checks when extending a counting contract or investigating a new mismatch.
Historical reports preserve superseded claims; the current reference and live
report explain which repairs closed them.

Keep prose in `docs/`, runnable checks and machine-readable evidence in `tests/`.
The retained live evidence is [tests/alignment/live/evidence.json](tests/alignment/live/evidence.json).
Do not rewrite historical JSON paths or fingerprints just to modernize references.
Default sweep and coverage Markdown outputs belong in `docs/alignment`; custom
sweep prefixes retain adjacent JSON/Markdown output. After moving docs, run
[tests/alignment/documentation.test.js](tests/alignment/documentation.test.js)
and the skill-contract tests using the offline no-prune configuration.

## Repo layout

```
lib/
├── core/           # Context, config-validator, HookedArray storage, dungeon-loader
├── generators/     # event, funnel, profile, scd, adspend, mirror, text, product
├── orchestrators/  # user-loop (main loop), mixpanel-sender (import)
├── utils/          # utils (RNG, TimeSoup, streaming), logger, mixpanel, function-registry
├── hook-helpers/   # atoms (cohort/mutate/timing/inject/identity)
├── hook-patterns/  # high-level recipes (one per Mixpanel analysis)
├── verify/         # emulateBreakdown + verifyDungeon + Mixpanel-aligned counting primitives
└── templates/      # default data, phrase banks, AI instruction templates, macro/soup presets
scripts/                 # run-dungeon, dungeon-to-json, json-to-dungeon, run-many, verify-runner
dungeons/technical/      # engine fixtures
dungeons/user/           # one folder per customer
dungeons/vertical/       # one folder per vertical: <name>/<name>.js + <name>.verify.mjs + <name>.sql
tests/{unit,integration,e2e,engine,alignment}/ # executable tests and evidence JSON
docs/alignment/          # current contracts, recipes, validation, and live report
docs/alignment/archive/1.8.1/ # preserved historical repair checkpoints
docs/guides/             # per-version upgrade guides through 1.9.0
plans/                   # specs and plans (gitignored, local only): see Plans below. A finished folder moves whole, with its request docs, measurement scripts and reply
```

## Commands

```bash
npm test                    # full Vitest suite
npm run typecheck           # tsc --noEmit
npm run lint                # oxlint
npm run check:memory        # MEMORY.md word cap (npm test runs it too)
npm run dev                 # nodemon scratch.mjs
npm run prune               # clear ./data and ./tmp
```

Dungeon authoring + verification (shipped in the npm package):

```bash
node scripts/run-dungeon.mjs <path>              # run one dungeon
node scripts/run-many.mjs <dir> [--parallel N]   # run many concurrently
node scripts/verify-runner.mjs <path> [prefix]   # full-fidelity run for hook verification
node scripts/verify-stories.mjs <path> [--data-prefix P] [--in-memory] [--json]
                                                 # evaluate the dungeon's `stories` export: five-tier
                                                 # verdicts (NAILED/STRONG/WEAK/NONE/INVERSE) + hook
                                                 # coverage; disk mode reads verify-runner shards
node scripts/dungeon-to-json.mjs <path>          # JS → JSON
node scripts/json-to-dungeon.mjs <path>          # JSON → JS
node scripts/extract-dungeon-schema.mjs <path>   # extract schema
```

## Tests

Three vitest tiers + a direct-run engine tier. **Use `npx vitest run tests/<tier>` directly** — no npm script wrappers (keeps `package.json` slim).

| Tier | Criterion | Wall | Allowed | Forbidden |
|------|-----------|------|---------|-----------|
| `tests/unit/` | pure-function tests on helpers, validators, primitives | ~5s | function calls, in-memory fixtures | `DUNGEON_MASTER()`, file I/O |
| `tests/integration/` | one generation pass at small scale | ~50s | `DUNGEON_MASTER()` ≤300 users, in-memory output | `writeToDisk: true`, network, GCS |
| `tests/e2e/` | full pipeline — disk writes, file loads, GCS, multi-run | ~50s | all of the above | n/a |

```bash
npx vitest run tests/unit                          # ~5s
npx vitest run tests/integration
npx vitest run tests/e2e
npx vitest run tests/unit tests/integration        # fast inner loop (skip e2e)
npx vitest run tests/integration/features.test.js  # single file
npx vitest tests/unit                               # watch mode
```

**Always pipe vitest output through `tail -50`** (`... 2>&1 | tail -50`) — captures the summary without flooding the transcript. Don't rerun expensive suites just to re-read the summary.

`tests/e2e/sanity.test.js` runs in the default suite (the historical hang after its Module Integration block is resolved). `tests/e2e/engine-shape-full-sweep.test.js` skips itself unless `RUN_FULL_SWEEP=1`.

### Engine tests (direct-run, NOT vitest)

`tests/engine/` houses scale regression tests. Invoke with `node` directly. Outputs land in `./tmp/` (gitignored).

```bash
node tests/engine/sweep-engine.mjs [--workers 4] [--tier short|normal|long|all]   # 194-combo strict-bar sweep on simplest.js
node tests/engine/sweep-bias.mjs                  # bornRecentBias × born% exploration
node tests/engine/test-bunchiness.mjs <path>      # last-14d / first-14d / spike chart
node tests/engine/test-nosedive.mjs <path>        # end-of-window nosedive check
node tests/engine/smoke-test-all.mjs              # tiny-scale generation across all dungeons (PASS/FAIL)
```

Engine tests are NOT shipped in the npm package and NOT run as part of `npm test`. The vitest gate at [tests/e2e/engine-shape-full-sweep.test.js](tests/e2e/engine-shape-full-sweep.test.js) wraps `sweep-engine.mjs` and runs only when `RUN_FULL_SWEEP=1` is set.

## Engine guarantees

Pure-engine output (no hooks) on `dungeons/technical/simplest.js` satisfies a strict per-macro shape bar across the documented safe ranges. The canary is [tests/unit/engine-shape-canary.test.js](tests/unit/engine-shape-canary.test.js); the full 194-combo sweep runs pre-release via `RUN_FULL_SWEEP=1`. See [validation workflows](docs/alignment/validation.md), [live release evidence](docs/alignment/live-report.md), and [the engine sweep](tests/engine/sweep-engine.mjs). Do not assume these checks run automatically on every commit; inspect the current CI configuration.

### Safe ranges

| Knob | Safe range | Validator behavior outside range |
|------|-----------|----------------------------------|
| `numDays` | `[14, 365]` | Warn below 14, no clamp |
| `percentUsersBornInDataset` | `[0, 100]` | Hard clamp to [0,100]. **Per-preset clamp** when a NAMED preset is in play (`macro: 'growth'` or `macro: { preset: 'growth', … }`) AND this field is explicit: flat→12, steady→12, growth→30, viral→55, decline→5. A macro object WITHOUT `preset` is a custom macro — no cap (1.7.0). Every clamp lands in `result.warnings`. |
| `bornRecentBias` | `[-0.5, 0.5]` | User-explicit values clamped; compound: `born > 60 && bias > 0.4` clamps bias to 0.3. Macro presets exempt (viral=0.6 allowed). |
| `preExistingSpread` | `'uniform'` (default) or `'pinned'` | n/a |
| `avgEventsPerUserPerDay` | `[0.1, 50]` | Clamped to 50 above; `numEvents` recomputed |
| `avgActiveDaysPerUser` | `[1, numDays * 0.5]` | Clamped to `floor(numDays/2)` above. **Incompatible with `engagementDecay`** — unconditional warn since 1.6.4, see [HOOKS.md §2.5](HOOKS.md). **`retentionCurve` wins** when both are set. |
| `retentionCurve` | n/a | Takes precedence over `avgActiveDaysPerUser`; the active-day plan is built from the curve. |
| `macro` | `'flat' \| 'steady' \| 'growth' \| 'viral' \| 'decline'` (default `'flat'`) | Throws on unknown name |

The per-macro born% clamp is a **shape contract**: born above the cap breaks the macro's characteristic curve via cumulative-acquisition. To go higher, switch macros — or drop `preset` and own the shape with a custom macro object.

### The 6 strict-bar conditions

For the resolved combo's macro, ALL of:

1. `tail_ratio = mean(events_last_W) / mean(events_first_W)` ∈ macro's tail band, where `W = min(14, floor(numDays/2))`
2. `lastDay >= 0.5 * sameDowMean` (0.45 in `avgActiveDaysPerUser` mode), where `sameDowMean` is the same weekday averaged over up to 4 prior weeks. Relaxed in 1.9.0: "today" is always rough in a streaming dataset, and stories live in the history; this only catches a real last-day collapse.
3. `rightEdgeSpike = max(events_last_W) / median(events_window) < macro_spike_cap`
4. `min(events_last_7d) >= macro_l7c * mean(events_last_7d)` — no multi-day collapse
5. `futureEvents == 0` — no events past `FIXED_NOW`
6. `signupFloor`: every day in last 7 has `signup_count >= 0.05 * mean(daily signups)`. Bypassed when mean < 5/day or `macro === 'decline'`.

Per-macro bars (defined in `tests/engine/sweep-engine.mjs` `STRICT_BARS` and mirrored in `tests/unit/engine-shape-canary.test.js`):

| Macro   | tail band     | spike cap | l7c min |
|---------|---------------|-----------|---------|
| flat    | `[0.65, 1.6]` | 2.5       | 0.5     |
| steady  | `[0.65, 1.8]` | 2.5       | 0.45    |
| growth  | `[0.65, 2.5]` | 3.5       | 0.45    |
| viral   | `[0.5, 5.0]`  | 7.0       | 0.3     |
| decline | `[0.4, 2.0]`  | 3.0       | 0.3     |

v1.5.1 recalibration (TODO #10 follow-up): bars widened to absorb the cleaner per-user event distribution introduced by the `numEvents` overshoot fix (`chance.normal(dev=budget/3)` replaced the dice-roll era's heavy-tail-smoothed budget). Macros' intended shapes (flat cumulative-acquisition uptick, steady/growth born-late tail drop at low rate) now show through more visibly; bars reflect that envelope.

The harness pins `datasetEnd` to most-recent past Wednesday-EOD-UTC for full calendar-day determinism.

**Hooks can intentionally violate the strict bar.** Decline-with-churn (engagementDecay + churn cohorts) can produce `tail_ratio < 0.4`; viral hooks with persona-driven late-cohort lift can exceed the spike cap. Engine guarantees apply to no-hook configs only — hook authors should document intentional deviations in the dungeon's overview JSDoc.

## Identity model knobs

| Knob | Default | Behavior |
|------|---------|----------|
| `avgDevicePerUser` | 0 | 0 = no `device_id`; 1 = single sticky; >1 = per-user pool (normal-distributed, sd≈value/2, ≥1), sticky per session |
| `EventConfig.isAuthEvent` | false | Marks identity stitch step. In `isFirstFunnel` for born-in users: pre-auth steps stamped `device_id` only, post-auth `user_id` only. Engine stamps both ON the auth event. |
| `Funnel.attempts` | none | `{ min, max, conversionRate? }` — failed-prior-attempt count. Total passes = failedPriors + 1. Failed attempts truncate before first `isAuthEvent` step. |
| `EventConfig.isAttributionEvent` | false | When `hasCampaigns: true`, only flagged events get UTMs (~25%). Without flags, ~25% of all events get UTMs (legacy fallback). |
| `hasAnonIds` | false | @deprecated alias for `avgDevicePerUser: 1`. |

Every event gets `user_id` by default unless the per-step stamping mode is `device_only` (pre-auth funnel step) or the user is born-in-dataset and never reached the `isAuthEvent`. Hook meta on `funnel-pre`/`funnel-post`/`everything` carries the full identity context; see [types.d.ts](types.d.ts) JSDoc for `HookMetaFunnelPre` / `HookMetaFunnelPost` / `HookMetaEverything`.

## Hook authorship — rules Claude must respect

Full hook reference: [HOOKS.md](HOOKS.md). Per-user execution order: `user → scd-pre → funnel-pre → event → funnel-post → everything`. Storage-only hooks (`ad-spend`, `group`, `mirror`, `lookup`) fire when records push to a HookedArray.

The rules below are non-negotiable when authoring or modifying hooks:

1. **Schema-first.** Hooks do NOT add new properties. Every property in the final output must be defined in the dungeon config (`events` properties, `userProps`, `superProps`) with a default. Hooks modify existing values, filter events, and inject events cloned from existing ones. If a hook needs a boolean flag (e.g. `payday`), define it in the event's `properties` as `[false]` and let the hook flip it to `true`.
2. **Properties are FLAT on event records** — `record.amount`, NOT `record.properties.amount`.
3. **Injected events must be cloned** from an existing one — never constructed from scratch. Prefer `cloneEvent(template, { time, user_id })` from `hook-helpers`, which stamps the clone a fresh, deterministic `insert_id`. A bare spread (`{...existingEvent, time: newTime}`) also works: the engine re-stamps any duplicate or missing `insert_id` across the user's final stream (deterministically), because a clone that keeps its source's id is silently deduplicated away by Mixpanel at ingest. Never mint an id with `randomUUID()` in a hook.
4. Spliced events need `user_id` (not `distinct_id`) and a valid ISO `time` string.
5. Use `dayjs` for time operations; use the seeded `chance` instance for randomness.
6. **`event`/`user`/`scd` hooks fire ONCE** — storage skips re-running them to prevent double-fire mutations (`price *= 2` won't apply twice).
7. **`everything` is the only place to drop events.** Return a filtered array. Do NOT return `{}` from event hooks (creates broken events).
8. **Engine auto-sorts by time after `everything`** (default `autoSortAfterEverything: true`). Cloned events with arbitrary timestamps no longer need hand-sort calls.
9. **Validator auto-promotes funnel-step events to `isStrictEvent: true`.** Set `isStrictEvent: false` explicitly to opt out.
10. **Touchpoint cap = 10** (`maxTouchpointsPerUser` default). Engine stamps UTMs on up to N eligible events per user, sampled across lifetime. Attribution-biasing hooks should OVERWRITE engine-stamped values, not stamp fresh.
11. **Future-time guard is unconditional.** Events with `time > FIXED_NOW` are dropped before storage.

After creating or modifying a dungeon, run `/verify-dungeon` to validate schema integrity (catches flag stamping — undeclared columns) and verify that engineered hook patterns appear in the output. The verifier matches Mixpanel's exact counting semantics — read [HOOKS.md §2](HOOKS.md) before targeting any Mixpanel report.

## Skills pipeline

Schema → hooks → verify → provision → build, with release validation. Canonical skills live at [.claude/skills/](.claude/skills/); `.agents/skills` and `.github/skills` are shared symlinks.

| Skill | What it does |
|-------|--------------|
| `/create-dungeon <description>` | SCHEMA ONLY — designs events, funnels, superProps, userProps, identity-model knobs (`isAuthEvent`, `attempts`, `avgDevicePerUser`). Does NOT write the `hook` function. Output: `dungeons/user/<name>/<name>.js` (one folder per customer). |
| `/write-hooks <dungeon-path> <story>` | Writes the `hook` function on an existing dungeon using atoms + patterns, plus the `stories` named export — one machine-checkable story per hook (spec: [lib/templates/story-spec.schema.json](lib/templates/story-spec.schema.json) + `DungeonStory` in [types.d.ts](types.d.ts)). Iterates with `/verify-dungeon` until stories PASS. |
| `/verify-dungeon <dungeon-path>` | Schema integrity (flag stamping) + story verification. Primary check is `scripts/verify-stories.mjs` (mechanical five-tier verdicts); the LLM investigates only failures and `duckdb`-type assertions. Legacy no-stories dungeons fall back to the emulator (`emulateBreakdown`) / DuckDB flow. Always asserts identity-model invariants (stitch count, pre-existing user stamping). |
| `/analyze-soup <dungeon-path>` | Run a dungeon and analyze its time distribution at week/day/hour granularities. |
| `/create-project <dungeon-path>` | Provisions a real Mixpanel project for an existing dungeon via the power-tools API (createProject + setTimezone UTC + mintServiceAccount + addGroupKey + setBusinessContext), then writes `credentials` back into the dungeon. Always creates fresh. Needs `BEARER_TOKEN` + `ORG_ID` in `.env`. Orchestrator: [.claude/skills/create-project/provision.mjs](.claude/skills/create-project/provision.mjs). |
| `/headless-build <dungeon-path>` | AFTER data is loaded: builds the demoable Mixpanel environment with `mixpanel_headless` — dashboards whose narrative is computed live, Lexicon enrichment, cohorts, custom properties, behaviors/metrics/formulas, annotations — then re-measures every hook story **against the live project** and fails on a miss. Build code lives in `dungeons/user/<name>/build/`. |
| `/warehouse-metrics <dungeon-path>` | AFTER a warehouse dungeon has run: loads the emitted `-WAREHOUSE-*` tables into BigQuery, connects the dataset to Mixpanel with the existing powertools macro, previews each metric SQL, and saves warehouse metrics when the CRUD endpoints are available. Dry-run is the review path; the direct live script does not prompt, so explicit operator consent is required before live execution. If the list route 404s, it still loads/connects and writes `warehouse/GAPS.md` for manual setup. |
| `/powertools <task>` | Calls the Mixpanel Power Tools API: schema export (get-schema), event volumes, project CRUD, query methods, macros, or snapshotting a prod project's schema to copy it into a dungeon. Companion to `/create-project`, which handles provisioning. |
| `/audit-dm4 [--since ISO-date] [--limit N] [dungeons]` | Audits recent production dungeons built by DM4: measures their local output, traces trends that miss their claims to causes in both codebases, and writes recommendations for DM4 prompts, rendering, calibration, and verification. Recommendations only; no runtime fixes or live imports. |

Use the existing `scripts/verify-runner.mjs` — do not create a new runner.

Use `/release-check <version>` before shipping the npm module. It checks tests,
determinism, docs, skill metadata, and package contents. GitHub merge and npm
publishing each require explicit authorization; the skill does not publish by default.

## Config surface

`credentials`, `switches`, and `identity` each accept a nested sub-object **and**
a flat top-level form. **The sub-object form is canonical** — emit that. When a key
is set in both places the top-level value wins, with a `verbose`-gated warning.
Generators should emit one form, never both. Full table in [README.md](README.md#config-reference).

`hasAttributionFlags` is derived, not settable — the validator overwrites it from
`events[].isAttributionEvent`.

`groupKeys` accepts the tuple form (`[key, cardinality]`, `[key, cardinality, events]`)
or the named form (`{ key, cardinality, events? }`). The validator normalizes to tuples,
so hooks and the verifier only ever see tuples.

**1.7.0 declarative knobs** (prefer these over hooks when they fit): `funnels[].conditions`
with operator maps (`{ in, nin, eq, neq, gt, gte, lt, lte }`) for one segment on one funnel;
`experiment.stampProfile` (default true) puts `Experiment: <name>` on the profile;
`(ctx) => value` property functions read `ctx.profile` / `ctx.event` / `ctx.time`;
`stickyEventProps` projects profile keys onto every event (schema-first — keys must be
declared; the schema validator knows about them); `campaignPerUser` pins one campaign per
user; `personas[].ttcModifier`; `{ __weights: { a: 60, b: 40 } }` and `autoPowerLaw: false`;
`worldEvents[].volumeMultiplier > 1` clones (fresh `insert_id`, spread across the window).
Every validator clamp and run-level aggregate lands in `result.warnings` (always present).
`singleCountry` accepts ISO code or name and throws on a miss. `strictEventCount` is exact
when capacity allows. `isChurnEvent` in the standalone pool caps per-user volume and washes
out `eventMultiplier` — the run warns when it does.

**1.8.0 metric-table surfaces:** `standaloneEvents` emits identity-less cadence rows that
import as events. `warehouseMetrics` materializes local warehouse source tables plus a
manifest from the run's own event stream. `warehouseMetrics` is NOT part of
`sendToMixpanel`; deploy it afterward with `/warehouse-metrics` from the emitted
`-WAREHOUSE-MANIFEST.json` and table files.

## Critical gotchas

- **ESM only** (`"type": "module"` in `package.json`).
- **Time model:** events generate directly inside the resolved dataset window `[FIXED_BEGIN, FIXED_NOW]`. No shift step. `FIXED_BEGIN` / `FIXED_NOW` come from the validated `datasetStart` / `datasetEnd` pair when pinned, else from the derived window. Test fixtures rely on this stability.
- **No global state** beyond `FIXED_NOW`/`FIXED_BEGIN` constants. All state flows through a `Context` object built per run.
- **Property value functions receive a `ValueContext`** (`{ profile?, event?, time?, config }`, 1.7.0). A function that declares a parameter is context-aware: it skips the source-string cache in `choose()` and, on funnel steps, resolves inside `makeEvent` with the step's final time (`featureCtx.fixedTimeMs`). Bound natives (`chance.x.bind(chance)`) are still called with no argument. Technical fixtures under `dungeons/technical/` instantiate their own unseeded `new Chance()` for some props (`title`, group `name`), so profile/group output from those files is not run-to-run stable — compare events, not profiles, when checking determinism against them.
- **Seeded RNG everywhere** via `chance` — same seed + same config + `concurrency: 1` = identical output, **including `insert_id`** (1.8.5). Ids are SHA-1 hashes laid out 8-4-4-4-12 (`hashInsertId` in [utils.js](lib/utils/utils.js)): the generator and engine clone paths use `context.nextInsertId()` (seed + scope + ordinal); hook-helper clones hash the template id with the clone's event, time, and identity. Never use `randomUUID()` for an id. A seeded re-import into the same project dedupes; unseeded runs salt with a random UUID. Event count, order, timestamps, every property, profiles, groups — all byte-identical. `strictEventCount: true` forces `concurrency: 1`.
- **Hooks are a single function** on the dungeon config receiving `(record, type, meta)`. Type discriminates the record shape and metadata. See [HOOKS.md §1](HOOKS.md) for the full type table.
- **Progress callback** (`onProgress`): fault-tolerant, throttled (default 500ms), disabled after 3 throws. Three phases — `generation`, `import`, `step`. Return value includes `progress: { updates, errors, disabled }`.
- **Test count + wall time are not pinned.** `npm test` reports current numbers; treat any specific count in older docs as historical.

<!-- ak-repo-setup:plans v5 -->
## Plans

Specs and plans for work on this repo go in `plans/`, not in root files or an ad-hoc `docs/` folder. Research and raw material go in
`research/`. One file (`<yyyy-mm-dd>-<desc>.md`) or one folder per effort. Move it whole when its state changes.

- `plans/active/`: work in progress. Parked work stays here, with `Parked <yyyy-mm-dd>: waits for <what>` at the top.
- `plans/completed/`: shipped. First move each open item to `TODO.md`: nobody reads a completed plan for work.
- `plans/abandoned/`: stopped. Add one line at the top: the date and why.
- The folder is the state. The top of a plan says only what comes next. Correct it in the commit that does the work: a
  stale "not started" makes a later session build it again.
- Code names a plan by its name (`2026-01-02-x.md` section 3), never by its path: comments and test titles too. The path changes when
  the plan moves, and that edit to a source file deploys the service.
- `plans/` is local only (gitignored).
<!-- /ak-repo-setup:plans -->

<!-- ak-repo-setup:research v5 -->
## Research

`research/` at the repo root is local only: git ignores it, always. Make the folder when you need it.

- **Put here:** anything sensitive (customer data, quotes, revenue, Slack or call text), raw files and exports, research notes, and scratch work.
- **Keep out of git:** never `git add -f` a file from it, and never copy sensitive text from it into a commit, a PR, `MEMORY.md` or `TODO.md`.
- Research that leads to work on this repo: write the plan in `plans/`, with no sensitive text.
  Nothing tracked may depend on a file in `research/`: another clone does not have it.
<!-- /ak-repo-setup:research -->

<!-- ak-repo-setup:todo v5 -->
## TODO

[TODO.md](TODO.md) holds small tasks for later: each fits in one session and needs no plan. Newest first, one
`## <task> (<priority>; noted <yyyy-mm-dd>)` section each. Remove a task when it ships. A task that needs a spec
becomes a plan in `plans/active/`.
<!-- /ak-repo-setup:todo -->

<!-- ak-repo-setup:memory v5 -->
## Memory

[MEMORY.md](MEMORY.md) says why this repo is the way it is. Git says what changed. Never write the same thing in both.
For what shipped and when, read `git log`, merged PRs and releases, not `MEMORY.md`.

- **Add** a decision and its reason (who made it, what was rejected), or something learned that the code does not show (a
  measured fact, an outside limit, a dead end). Never secrets or customer data.
- **Never add** what shipped, a release, files changed, versions, PR lists or test counts. Most commits and releases need no entry.
- **Read it** before you change behavior a past decision set. Never `@`-import it.
- **A reversed decision**: add a new entry that says what it replaces. Move the old one to the archive.
- **It archives itself** at 5,000 words: move whole entries word for word, oldest first, into
  `memory-archive/YYYY-MM.md`, and never edit them there. Look there for early choices. Run `node scripts/check-memory-cap.mjs`
  before each commit.
<!-- /ak-repo-setup:memory -->

<!-- ak-repo-setup:guardrails v5 -->
## Guardrails

- No AI attribution in any commit, tag, PR, issue or release: no Co-Authored-By trailer for an AI tool, no
  "Generated with" footer. `.claude/hooks/block-ai-attribution.sh` blocks it, and `.claude/settings.json` turns
  Claude Code's attribution off.
- oxlint lints each JS or TS file an agent writes (`.claude/hooks/oxlint-on-edit.sh`). Fix what it reports.
  Repo rules and overrides go in `oxlint.config.mts`; ak-repo-setup never rewrites that file.
- The hook files in `.claude/hooks/` come from ak-repo-setup. Do not edit them here. Change them in ak-repo-setup,
  then run its apply in this repo.
<!-- /ak-repo-setup:guardrails -->
