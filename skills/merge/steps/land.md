# Land a CR

Follow the [contract](../../sdlc/references/contract.md). A dispatched step.

1. **Land.** `forge land <n>`. It merges (squash) only when the head is not a draft, every
   `forge.required_checks` entry is green on it, a trusted verdict passes for it and, when the lane
   needs it, the owner's `approve` comment names this head (the approval label alone is not an approval). It waits up to
   `cycle.land_wait_minutes` for green checks. Done when it prints a state.
2. **Result.**
   - `merged`: when the ticket carries `board.labels.human`, `board release <id>`. GitHub closes the
     issue through `Closes <id>`, which the board reads as Done. Done.
   - `waiting`: stop. On the fast lane the run's wait ran out; the cycle task lands it on a later
     hour.
   - `blocked` with `needsHuman`: the owner's approval is missing or stale. When it says "approve on
     the board page" (a label with no `approve` comment for this head), hold with `needs-you`: run
     `escalate` (Sign-off) asking the owner to approve the CR on the board page. Otherwise, with the
     ticket not held, run `escalate` (Sign-off) with the CR's link and the same ask. Stop.
   - `blocked` without it: name each `blocking` check in the done line. A red required check is
     `steward/pr`'s, which the hourly cycle starts. Stop.
   Done when the CR is merged, or the state and its reason are in the done line.

## Rules

- Never apply `forge.approval_label`, never merge around a red check, and never call `forge land`
  on a draft.

## Next

None. After a merge the product's CD deploys the trunk; `steward/staging` reads it.
