# 4. The tasks
<!-- group: Understand -->

Four Claude cloud tasks run the factory. A task is a wake-up: it is not told which issue, pull request or
label woke it. Its prompt names a scope, and the `sdlc` skill, the **router**, runs `agentic-sdlc next` with
that scope. `next` reads the board and the pull requests once and prints the steps that are due, so the
decision costs no model call. The router then starts each step as a subagent in a fresh context on that step's own
model tier. Only `sync`, `note` and `ask` are CLI glue the router runs itself. When a step ends it names the
next, and the router runs that in the same session.

| Task | Wakes on | Scope and what it starts |
|---|---|---|
| `sdlc-issues` | an Issue opened or labeled | `next --scope issues`: `intake/triage`, `plan/groom` (a new Backlog ticket, an approved idea), `ship/cut` for a release issue |
| `sdlc-prs` | a Pull request opened, synchronized or labeled, head branch starts with `feature/` | `next --scope prs`: `review/review`, `review/ready`, `merge/land`, `build/feedback`. With `--head <branch>` (the checked-out branch, when it is not the trunk) it works on that pull request only; without it, on every open pull request |
| `sdlc-releases` | a Release published | `next --scope releases`: `steward/production` |
| `sdlc-cycle` | every hour | `next --idle-exit`, everything: `steward/pr`, `steward/staging` and `steward/production` (only when a deployment needs attention), `plan/shape`, `build/build`, `learn/propose`, replies to `needs-you`, and any step whose event was missed |

Only `sdlc-cycle` takes the global lock and writes the heartbeat. An event task claims each step on its own
subject, so two events never start the same step twice. The tasks are created by `setup` with `/schedule`
([the platform notes](../platform.md) say what Claude lets a trigger do).

Step through one hourly run below, and try the cases that stop or change it.

<!-- viz: cycle -->
```mermaid
flowchart LR
  c1["1. Claim"]:::agent --> c2["2. Read state"]:::agent --> c3["3. Triage"]:::agent
  c3 --> c4["4. Route"]:::agent --> c5["5. Review"]:::agent --> c6["6. Heartbeat"]:::board
```

A ticket routes by its status. A pull request routes by the one next action the queue gives it:
`review` (no verdict for its latest commit), `red` (a required check is red on a ready pull request:
`steward/pr` names it), `rework` (a failed review, a red draft or your `rework` label: `build/feedback` sorts
the findings), `sync` (behind the trunk), `land` (`forge land` merges it), `wait`, or `escalate` (stalled, or
sent back `cycle.max_rework` times). The routes, their order and the caps are data in
[`skills/sdlc/routes.yml`](../../skills/sdlc/routes.yml). The behaviour is in
[the next feature](../../features/cycle/next.feature) and [the queue feature](../../features/forge/queue.feature).

## Rules that keep it safe

| Rule | Why |
|---|---|
| One hourly run at a time; a second start stops at the claim. | Two runs never take the same ticket. |
| A second start of the same step on the same subject is skipped inside `cycle.dedupe_minutes`, and while the first run has not finished, until `stall_minutes`. | A double fire does no harm ([the idempotency feature](../../features/dispatch/idempotency.feature)). |
| The claim ends with a done line on every exit, and goes stale after `cycle.time_budget_minutes`. | A run that died never blocks the next one. |
| Nothing new starts after `cycle.time_budget_minutes`. | The heartbeat is written before the session ends. |
| A step may carry caps (`executors.<step>.max_turns`, `max_tokens`, `max_minutes`); a run that hits one is `capped`, a failure. | A runaway run costs a bounded amount ([the limits feature](../../features/dispatch/limits.feature)). |
| A ticket over `cycle.max_tokens_per_ticket` gets no further run and goes to you. | One ticket cannot spend without limit. |
| A failed step goes into the heartbeat's `errors`; the run goes on. | One failure does not stop other work. |
| A step that failed in the last `cycle.failure_limit` heartbeats on the same trunk commit is held for you. | No endless retries. |
| A ticket is sent back at most `cycle.max_rework` times (failed reviews and pull requests closed without a merge both count), then it is held for you. | No endless rework. |

Next: [5. Review and merge](5-review-and-merge.md).
