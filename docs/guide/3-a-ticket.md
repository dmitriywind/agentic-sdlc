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

A ticket has one status: `Ideas`, `Signals`, `Backlog`, `Ready`, `In progress`, `In review`, `Done` or `Cancelled`. It lives in a hidden last line of the issue body. Stages 4 to 9 are not statuses. They show where the pull request or deployment stands while the ticket is `In review` or `Done`.

## The lanes

The Fast lane merges when review passes and CI is green. The Full lane also waits for your approval on the board page. A change takes the Fast lane only if all of these hold:

1. It closes exactly one ticket, and the ticket is readable.
2. The author is in `owners.bots`. A person's or a stranger's change is always Full.
3. The ticket's `lane` is `Fast` (`plan/shape` sets it) and its size is within `fast_lane_max_size`. No size means Full.
4. When `paths.lane_areas` is set, the diff touches none of its globs. A diff that cannot be read counts as inside them.

A change with no ticket is Full. `build/build` or `review/review` can promote Fast to Full. Nothing demotes. Review and CI run in both lanes: Fast means no approval step, not no checks. Who needs your approval is in [trust and merge safety](6-merge-safety.md).

Proof: [the router](../../features/cycle/next.feature), [the queue](../../features/forge/queue.feature), [steward](../../features/gates/steward.feature).
