# TODO

Small tasks for later: each fits in one session and needs no plan. Newest first. Remove a task when it ships.
A task that needs a spec becomes a plan in `plans/active/`.

One section per task: `## <task> (<priority>; noted <yyyy-mm-dd>)`, then what to do and how to check it.

## Make the time math faster (deferred; noted 2026-12-14)

The main bottleneck is date and time work. `TimeSoup` creates dayjs objects and calls `toISOString()` on every event.
Do all time math on numeric Unix timestamps, and convert to an ISO string once at the end. Places: `TimeSoup` in
[lib/utils/utils.js](lib/utils/utils.js), timestamps in [lib/generators/events.js](lib/generators/events.js) and
[lib/orchestrators/user-loop.js](lib/orchestrators/user-loop.js). Keep seeded generation deterministic inside the
resolved dataset window, with no forward-shift pass. Check: the determinism tests pass.
