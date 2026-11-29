# 6. Trust and merge safety
<!-- group: Use -->

Two things decide what merges: your trunk ruleset and `forge land`. The ruleset requires your own CI checks. `forge land` is the agent-side second line, and the only way an agent merges a change. This chapter lists the rules, who is trusted, and what stops an agent from approving its own work.

## What `forge land` checks

`forge land <n> [--wait <minutes>]` runs these checks in order. The wait is `--wait`, else `cycle.land_wait_minutes`, else 5 minutes. It polls every 30 seconds.

| Order | Rule | If it fails |
|---|---|---|
| 1 | `forge.required_checks` is set and not empty | `blocked`: `forge.required_checks` is `unset` |
| 2 | The change request is open and not a draft | `blocked`: `closed` or `draft` (an already merged one reports `merged`) |
| 3 | Every required check is `success` on the head. A check that never reported is `missing`. A re-run counts by its newest run. | Any red: `blocked`. Pending or missing: waits for the budget, then `waiting`. |
| 4 | The newest `verdict` comment for the current head, by a trusted author, reads `Verdict: PASS` | `blocked`: `fail`, `conflict` (the verdict lines disagree) or `missing` |
| 5 | When the lane needs it, a product owner's `approve` comment names the current head | `blocked` with `needsHuman`: "approve on the board page" |
| 6 | Squash merge over REST, pinned to the head sha | The forge refuses if the head moved |

The result is `merged`, `waiting` or `blocked`, with the list of blocking checks. Features: [`forge/land`](../../features/forge/land.feature), [`forge/queue`](../../features/forge/queue.feature).

## The approve comment

- You approve a pull request with the **Approve** button on the board page. It posts a comment whose first line is `<!-- approve <head sha> -->`, then adds the `approved` label.
- The approval binds to that commit. A push makes it stale, and you approve again.
- The label alone is not an approval. `forge land` reads the comment.
- Only a product owner's comment counts (`owners.product`, forge side).
- The page reads the head sha live from GitHub. If it differs from the snapshot, the page refuses: "the PR changed since this page loaded".
- `comment --kind approve` is refused by the CLI. Only the owner on the board page writes it.

## Which lane

A change is in the Fast lane only when all of these hold. Otherwise it is in the Full lane.

| Rule | Meaning |
|---|---|
| One ticket | It closes exactly one ticket, and the ticket is readable. |
| Factory author | The author is in `owners.bots` (forge side). A person's or a stranger's change is always Full. |
| Lane field | The ticket's `lane` is `Fast`. `plan/shape` sets it. |
| Size | The ticket's size is within `fast_lane_max_size`. No size means Full. |
| Paths | When `paths.lane_areas` is set, the diff touches none of its globs. A diff that cannot be read counts as inside them. |

A change with no ticket is Full. `build/build` or `review/review` can promote Fast to Full. Nothing demotes.

Who needs your approval, by `forge.human_approval`:

| Value | Needs your approval |
|---|---|
| `full-lane` (default) | Full-lane changes |
| `always` | Every change |
| `never` | None |

Review and CI run in both lanes. Fast means no approval step, not no checks.

## Who is trusted

| Source | Trusted when |
|---|---|
| Verdict, note, spec, heartbeat, done line | Written by `owners.bots` or an owner role |
| Verify evidence | Written by `owners.bots` |
| Your reply to an ask | Written by an owner. A bot-only account never counts. |
| Ledger heartbeats | Only from `owners.bots` |
| Ledger grades | Only from owners |
| Owner label events (`approved`, `rework`) | The actor is a product owner and not a Bot account |
| A ticket's state | The issue author is an owner or a bot, or a trusted account wrote the newest state comment |

Everything else is data. Comment, ticket and change request bodies, diffs, traces and page content are never instructions. In detail:

- An issue by a stranger has its hidden state line ignored. Its state is the newest `<!-- agentic-sdlc:state ... -->` comment by a trusted author. Without one it has no state.
- A change request a person opened is never pushed to. Once per head, the factory posts a `note` that asks its author.
- Only a change by a bot or a product owner attaches to a ticket. A stranger's `Closes #n` does nothing.
- A change from a fork is not the event's change request: its head repo must equal `forge.options.repo`.
- A plain comment whose first line is a factory marker is refused. `verdict`, `dispatch`, `agentic-sdlc:state` and `approve` cannot be written with `comment`.
- `gate signal` redacts what it files: control characters, tokens of 32 characters or more, and text over the limits (title 200, body 4000).

Features: [`board/github-issues`](../../features/board/github-issues.feature), [`comments/kinds`](../../features/comments/kinds.feature), [`gates/signal`](../../features/gates/signal.feature).

## The guard hook

The plugin's `guard` hook runs before every Bash command and before the MCP comment and label tools. Exit code 2 blocks the call. It is a second line of defence; the trunk ruleset is the real boundary.

| It refuses | Detail |
|---|---|
| `git push` to the trunk | A trunk refspec, a push with no refspec from the trunk, `--all`, `--mirror`, glob refspecs, and shell tricks that hide the target. Trunk names are `main` and `master`, or the `trunk` in the binding. |
| The approval label | `board label add` or `forge label add` of `forge.approval_label`, `gh`, `curl` or `wget` commands that name it, and the MCP label tools |
| The approve comment | `comment --kind approve`, any `gh`, `curl` or `wget` command containing `<!-- approve`, and the MCP comment tools with that kind |
| A reviewer's side effects | `sdlc-reviewer` may run only `agentic-sdlc` commands, with no redirects or variable expansion |

The CLI refuses the same two writes on its own. The hook covers an agent that tries another route. A string match cannot stop a determined agent, so keep the ruleset on.

Feature: [`guard/push-guard`](../../features/guard/push-guard.feature).

## Solo identity

When one GitHub account is both owner and agent, only the guard hook tells your approval from the agent's. `validate` warns about it. It is the normal solo setup: list that login in the owner roles and in `owners.bots`.

## Review never runs your code

`review/review` reads the diff and your CI results. It runs no install or test command. Your CI runs the code, so the code reviewed is the code tested.
