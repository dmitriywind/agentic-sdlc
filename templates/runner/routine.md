# Scheduling the factory cycle

One prompt, the cycle (`cycle-prompt.md`, installed at `.agents/cycle-prompt.md`), one run at a time. It runs `review/review` itself, as the same identity as every other step.
The `github-issues` board uses GitHub REST only, so a Claude cloud routine reaches it.
Setup step everywhere (a Claude cloud environment uses its own setup script, see `claude-routine.md`): `sh .agents/runner-setup.sh` (it also refuses `ANTHROPIC_API_KEY`). Gates run in the forge's CI whatever the runtime.

| Runtime | Template |
|---|---|
| Claude cloud scheduled task (routine) | `claude-routine.md` |

Secrets: the Claude subscription login plus `AGENTIC_FORGE_TOKEN` (or the names the binding gives).
Every `learning.every_cycles` cycles the sdlc skill runs `learn/improve`; the schedule does nothing extra.
Per-step model and caps: `executors` in the binding (`references/architecture.md` section 7 in the package).

Use the scheduler's own concurrency lock (one cycle at a time per
repo; GitHub Actions keeps one running and one pending run per group, and a newer pending run cancels the older pending one); never pick fixed offsets such as :15 and :45.
`dispatch`'s idempotency key skips a second dispatch of the same skill and subject inside `cycle.dedupe_minutes` (a double fire). It also skips one while the previous run has not finished, until `stall_minutes` pass. So a repeated review of an unchanged head is a no-op.

A dead-man check runs `.agents/bin/agentic-sdlc ledger stale --max-hours <h>` (exit 1 when the newest heartbeat is older).
`init` installs it as its own workflow, `.github/workflows/agentic-sdlc-dead-man.yml`, for every runtime: a cloud task stopped at the usage limit writes no heartbeat, so only a check outside it sees the stop.
In a public repo GitHub disables scheduled workflows after 60 days without repo activity, so the dead-man workflow stops too; keep a check that runs elsewhere if a public repo can go quiet.
