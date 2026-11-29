# 5. Review and merge
<!-- group: Understand -->

`build/open-pr` opens a **draft** pull request. `review/review` then grades it, your CI runs its checks, and
`merge/land` merges it. The review never runs the change's code: your CI runs it, and the review reads the
result. It publishes one verdict for the latest commit with `forge verdict`. On a pass, `review/ready` marks the
pull request ready, which starts your CI, and `forge land` is the only way anything merges. Switch the lane
(Fast or Full) below to see what changes.

<!-- viz: review -->
```mermaid
sequenceDiagram
  participant I as build
  participant CI as Your CI
  participant R as review/review
  participant G as GitHub
  I->>G: Draft pull request, Closes #n
  R->>G: forge verdict: report, Verdict PASS
  R->>G: forge ready
  G->>CI: Required checks
  R->>G: forge land: merge when green
```

## One account

The factory acts on GitHub as one account, yours. The review is a fresh agent context with no edit
tools that may run only `agentic-sdlc` commands, not a second account. So nothing can prove that an agent
did not post its own verdict: what stops a bad merge is your trunk ruleset, which requires your CI checks
whoever merges.

## What `forge land` checks

`forge land` squash-merges, pinned to the head it read, only when all of these hold on the current head:

| Check | Holds when |
|---|---|
| Not a draft | `review/ready` marked the pull request ready. |
| Required checks | Every entry of `forge.required_checks` (your product's CI checks) is green. `land` waits for running ones, up to `cycle.land_wait_minutes`; a red one is `blocked`. |
| Verdict | The newest trusted verdict for this head passes. A new commit needs a new verdict. |
| Approval | When the lane needs you: your `approved` label came after the head's last push. |

The states are `merged`, `waiting` (checks still running: `sdlc-cycle` lands it on a later hour) and `blocked`
([the land feature](../../features/forge/land.feature), [the verdict feature](../../features/forge/verdict.feature)).
`land` arms no GitHub auto-merge.

## Who must approve

| Lane | Is | Needs |
|---|---|---|
| Fast | A ticket whose Lane is Fast: Size at or below `fast_lane_max_size`, no risk trigger, no path in `paths.lane_areas`. | Nothing more, unless `forge.human_approval: always`. |
| Full | Everything else: a Full ticket, a change with no ticket, one that touches `paths.lane_areas`, or one whose diff cannot be read. | Your `approved` label, unless `forge.human_approval: never`. |

On a Full lane, `review/ready` puts `needs-you` on the ticket and asks you to label the pull request `approved`
after CI is green. A push removes the approval: the router removes a stale label before the next review, and
`land` ignores one older than the head. Who may add the label, and what that means with one account, is in
[3. Your part](3-your-part.md).

## When review says no

| Finding | Where it goes |
|---|---|
| A criterion not met, a bug, a security issue | A fail verdict. The queue says `rework`: `build/feedback` writes one fix list, `build` fixes each item and pushes. After `cycle.max_rework` reworks, you are asked. |
| The spec or scope is wrong | `build/feedback` closes the draft pull request and sends the ticket back to Backlog; the next spec gets a new pull request. |
| A pull request you opened | `build` never pushes to it: a note gives you the findings. |
| You add the `rework` label | The same as a fail verdict, with your comments as the findings. |
| A red required check | `steward/pr` names the failed check in a note, then `build/feedback`. A cause in the change: `build` fixes it. A cause elsewhere becomes a Signal, and the pull request waits until it closes. |
| Behind the trunk | `sync`: brought up to date, then reviewed again. |
| A check pending past `stall_minutes` | `escalate`: you are asked. |
| You close it without a merge | The next hourly run does not rebuild it: it holds the ticket and asks what you want. |

A private repo on GitHub Free has no draft pull requests and no enforced ruleset: a draft is a pull
request with the `draft` label, and the merge happens once every required check is green, with no
rule to stop it. `doctor` warns ([the cloud feature](../../features/forge/cloud.feature)).

Next: [6. Shipping](6-shipping.md).
