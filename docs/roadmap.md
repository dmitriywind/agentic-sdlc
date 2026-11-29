# Roadmap

This repo's backlog, in order. A finished item leaves this file; the git log and the release tags
are the history.

## Now

| Item | Done when |
|---|---|
| Step zero for the outside orchestrator | Each open item in [the ticket flow](ticket-flow.html) (issue #37) has a yes or no with a run link: the agent's own pushes and labels wake a task; auto mode on a cheap model; plugin agents run as subagents on their own model; a draft PR is marked ready and a GitHub Release is made over REST behind the proxy; the GitHub event cap per task. |
| The first real pilot cycle | On a real product repository, scheduled cloud routines run the cycle: three runs in a row write a heartbeat with no `errors`, and one ticket goes from Signal to Done with no hand fix. |
| Proof on real GitHub | Each is seen once on a real repo: a push removes the approval label and the gate then waits; the routine's Issue event trigger starts a cycle on a new Signal; every board and forge verb the cycle calls works over REST behind the cloud proxy. |
| The phone board page | A Claude artifact page over the GitHub connector: one column per stage of [the ticket flow](ticket-flow.html), found from GitHub's own state; every run from the ledger; the action labels and a Release button that is blocked until every closed ticket is on staging. |
| A guard for manual status moves | A workflow that reverses a status label change no rule allows, and says why in a comment. |

## Next

| Item | Why |
|---|---|
| Ledger-driven learning | Learn from heartbeat `errors`, rework counts and escalation clusters the ledger already holds, instead of a bench of 60 replays (20 cases, 3 trials) per side. |
| Sub-issue counts in `board list` | `list` leaves `children` empty; only `get` reads sub-issues, so `next` calls `get` per initiative. |
| MCP tools for `status`, `board bootstrap` and `forge whoami` | A session with MCP and no shell cannot install, repair or answer what waits. |
| The delivery workflow reads `product.environments` | It calls `gate shipped` with the fixed names `first-env` and `last-env`, which the gate refuses unless the binding names its environments so. |

## Candidates to cut

| Item | Why it may go |
|---|---|
| Release-line delivery | A second delivery mode that needs its own bot token; the one flow merges to trunk. |
