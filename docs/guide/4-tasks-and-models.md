# Tasks, router and models
<!-- group: Understand -->

Four tasks run the factory. Each runs one pass and stops. A task is not told which event woke it. It asks the router, `agentic-sdlc next`, what is due.

## The four tasks

| Task | Woken by | Router call | Can start |
|---|---|---|---|
| `sdlc-issues` | Issue opened; labeled | `next --scope issues` | `intake/triage`, `plan/groom`, `ship/cut` |
| `sdlc-prs` | Pull request opened; synchronized; labeled | `next --scope prs` | `review/review`, `review/ready`, `build/feedback`, `merge/land` |
| `sdlc-releases` | Release published | `next --scope releases` | `steward/production` |
| `sdlc-cycle` | Every hour | `next --idle-exit` | every step |

- `sdlc-prs` adds `--head <branch>` when the checked-out branch is not the trunk. The pass then works only on the pull request from that branch, and only if it comes from your own repo and not a fork.
- Only the hourly task starts `plan/shape`, `build/open-pr`, `build/build`, `steward/staging`, `steward/pr` and `learn/propose`. It also picks up work an event task missed.
- If the plugin and its guard hook are not loaded, a task makes no writes and stops with one line.
- On a fresh runner, a pass first runs `commands.install`.

## What `next` returns

`next` prints JSON with `idle`, `holds`, `work`, `later` and `errors`. Each `work` entry names a `step`, a `ticket` or `cr`, and a `reason`.

- At most `parallel_agents` steps start now. The rest go to `later`.
- A held ticket (label `needs-you`) is skipped until you reply. Only the hourly task releases holds.
- A ticket over `cycle.max_tokens_per_ticket` goes to `escalate` with trigger `Money`.
- A step that failed in each of the last `cycle.failure_limit` hourly runs on the same factory version goes to `escalate` with trigger `Repeat`.
- Rework counts a failing verdict, a note on a red check, and each closed, unmerged pull request of the ticket. At `cycle.max_rework` the ticket goes to `escalate` with trigger `Repeat`, not to `build`.
- Only pull requests by bot accounts or product owners attach to a ticket. A stranger's `Closes #N` does nothing.

## Every step is a subagent on its tier

The router runs on `fast`. Each step runs in a fresh context as a subagent on its own tier.

| Tier | Default model | Agent | Steps |
|---|---|---|---|
| `fast` | `haiku` | `sdlc-fast` | `intake/triage`, `build/open-pr`, `review/ready`, `merge/land`, `steward/pr`, `steward/staging`, `steward/production`, `ship/cut` |
| `balanced` | `sonnet` | `sdlc-balanced` | `plan/groom`, `build/feedback`, `build/build`, `build/verify`, `escalate` |
| `deep` | `opus` | `sdlc-deep` | `plan/shape`, `learn/propose` |

`review/review` runs on `sdlc-reviewer` (`sonnet`). It can read and search but cannot edit files, and it never runs the change's code.

Change a model in the binding:

- `models` maps each tier to a model.
- `executors.<skill>/<step>`, then `executors.<skill>`, then `executors.default` override a step with a `model` (a `tier` or an `id`) and the caps `max_turns`, `max_tokens` and `max_minutes`.

## Claims

A step posts a claim marker on its ticket before it runs, so two starters do not do the same work. A claim with no done line makes the second starter skip until a done line appears or the claim is older than `stall_minutes` (for the cycle, `cycle.time_budget_minutes`). A claim younger than `cycle.dedupe_minutes` is skipped even with a done line. The hourly task claims once for the whole pass, on the ledger issue. Every run ends with a done comment.

## The ledger

The ledger issue (`heartbeat.ticket`) holds one record per pass.

| Pass | Record |
|---|---|
| Hourly | A `heartbeat` comment: `kind: cycle`, the time, the factory version, `runs`, `errors`. Then a done line. |
| Event task | A record with `kind: event` and its `scope`. No done line. |

Each run row has: `id`, `at`, `skill`, `ticket` or `cr`, `tier`, `model`, `tokens`, `minutes` and `outcome` (`done`, `sent_back`, `failed`, `escalated`, `timeout` or `capped`). The board page shows the newest runs. `agentic-sdlc ledger summary` totals them. Only bot accounts write heartbeats, and only owners write grades.

Proof: [the router](../../features/cycle/next.feature), [dispatch](../../features/dispatch/idempotency.feature), [limits](../../features/dispatch/limits.feature), [the ledger](../../features/ledger/runs.feature).
