# Roadmap

This repo's backlog, in order. A finished item leaves this file; the git log and the release tags
are the history.

## Now

| Item | Done when |
|---|---|
| Step zero for the outside orchestrator | Each open item in [the ticket flow](ticket-flow.html) (issue #37) has a yes or no with a run link: the agent's own pushes and labels wake a task; auto mode on a cheap model; plugin agents run as subagents on their own model; a draft PR is marked ready and a GitHub Release is made over REST behind the proxy; the GitHub event cap per task; every board and forge verb the tasks call works over REST behind the proxy. |
| The first real pilot cycle | On a real product repository, the four tasks run: three `sdlc-cycle` runs in a row write a heartbeat with no `errors`, and one ticket goes from Signal to Done and out in a release with no hand fix. |

## Next

| Item | Why |
|---|---|
| Ledger-driven learning | Learn from heartbeat `errors`, rework counts and escalation clusters the ledger already holds, instead of a bench of 60 replays (20 cases, 3 trials) per side. |
| Sub-issue counts in `board list` | `list` leaves `children` empty; only `get` reads sub-issues, so `next` calls `get` per initiative. |
| MCP tools for `status`, `board bootstrap` and `forge whoami` | A session with MCP and no shell cannot set up, repair or answer what waits. |
