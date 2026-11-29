# Statuses and Shipped

Follow the [contract](contract.md). The statuses are `board.statuses`. The status lives in the
ticket's own state; GitHub's own events move a ticket in the end: a merged CR with `Closes <id>`
closes the issue, which reads as Done.

## Statuses

| Status | Meaning | Exit | Moved in by |
|---|---|---|---|
| Ideas | An improvement of the factory from `learn/propose`, with its evidence. | The owner labels it `approved` (Backlog) or closes it. | `learn/propose` |
| Signals | A problem to triage: label `signal`, a `source`, a redacted evidence bundle. | One decision: Backlog, Ideas or Cancelled. | monitoring, a person, `gate signal`, the stewards, `build/feedback` |
| Backlog | Accepted; to be groomed and shaped. A plain issue the owner opens starts here. | Ready, once shaped. | `intake/triage`, `plan/groom`, `plan/shape` (children), any step that sends a ticket back, the Product owner |
| Ready | The build queue: one deliverable within the size limit, criteria, lane and spec set. | `build/build` claims it. | `plan/shape` |
| In progress | Built on one change line. | A draft CR closing it, verified. | `build/build` |
| In review | An open CR closes it. | Merged to the trunk. | `build/open-pr` |
| Done | The CR merged and the issue closed as completed; where it runs is Shipped. | End. A later failure never moves it. | GitHub, on merge; `plan/groom` for an initiative |
| Cancelled | Rejected, superseded, will not fix; closed as not planned. | End. | `intake/triage`, `plan/groom`, `plan/shape`, the Product owner |

A failure never moves a Done ticket: a failed deploy opens a new Signal (`steward/*`), and the fix is
a new ticket. Going back is the contract's Send back: to Backlog when the spec or scope is wrong, to
In progress for rework.

## Open blocker

A ticket body line `Blocked by <id>` (one per line) names a blocker. It is open while that ticket's
Status is not in `board.done_statuses`. Humans or `plan/groom` write and remove the line; other
steps only read it.

## Shipped

- **Shipped** is where the product runs: Not shipped, `On <env>` per `product.environments`, and In
  release before the last one.
- `agentic-sdlc steward <env>` writes `On <env>` on the Done tickets merged at or before the newest
  successful deployment of that environment; `ship/cut` writes In release at the cut. Shipped never
  goes down.
- A failed newest deployment files a Signal (`source: deploy`, `env: <env>`); the tickets keep their
  Shipped value.
