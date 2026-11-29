---
name: intake
description: Use when a ticket is at Signals, a problem raised by monitoring, a person or a failed deploy that needs a decision.
user-invocable: false
metadata:
  steps:
    triage: { tier: fast }
---

# Intake

Every step follows the [contract](../sdlc/references/contract.md). Board fields:
[board.md](../sdlc/references/board.md).

| Step | Runs on | Tier | Ends with |
|---|---|---|---|
| [`triage`](steps/triage.md) | a ticket at Signals | fast | Backlog (then `plan/groom` in the same run), Ideas or Cancelled |

Rules for every step:

- Only the redacted evidence bundle enters a ticket.
- A Signal reaches the board by the label `board.labels.signal` or by `gate signal`; only this step
  decides it.
