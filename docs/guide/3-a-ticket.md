# A ticket's journey
<!-- group: Understand -->

A ticket passes through nine stages. Pick a stage to see who acts, what starts it, which step runs on which model, and what it leaves.

<!-- viz: journey -->

## How to read a stage

- **Agent** steps are blue. A task starts one, and it runs as a subagent on its tier's model.
- **You** are amber. A step waits for you to act.
- **Your product's own setup** is grey and dashed: your CI and your deploys.
- **Goes back** is red and dashed. A failed review, a red check or a failed deployment sends work back or files a new signal.

## The board statuses

A ticket has one status: `Ideas`, `Signals`, `Backlog`, `Ready`, `In progress`, `In review`, `Done` or `Cancelled`. It lives in a hidden last line of the issue body. Stages 5 to 9 are not statuses. They show where the pull request or deployment stands while the ticket is `In review` or `Done`.

## The lanes

The Fast lane merges when review passes and CI is green. The Full lane also waits for your approval on the board page. A change takes the Fast lane only if all of these hold:

1. A bot account opened it, and it closes exactly one ticket.
2. The ticket's lane is `Fast` and its size is within `fast_lane_max_size`.
3. It touches none of the paths in `paths.lane_areas`.

Anything else is Full. See [trust and merge safety](6-merge-safety.md).

Proof: [the router](../../features/cycle/next.feature), [the queue](../../features/forge/queue.feature), [steward](../../features/gates/steward.feature).
