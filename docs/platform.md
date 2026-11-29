# GitHub and Claude: the details

What the [guide](guide/1-what-it-is.md) leaves out and the [contract](../references/architecture.md)
does not state as a rule: one-time settings, limits, and the trade-offs behind them. The design of the
flow is [the ticket flow](ticket-flow.html).

The GitHub adapter is tested by executable features against a fake process runner.

## GitHub

**Nothing of ours runs in your repo.** agentic-sdlc adds no workflow, ruleset, issue form or hook to the
product. What merges is decided by your own CI and your trunk ruleset; `forge land` is the agent-side
second line (a pass verdict for the head, and the owner's `approve` comment for the head where the lane needs it).

**The trunk ruleset.** Require the product's CI checks, and list the same names in `forge.required_checks`.
A merge over REST then fails while one is red, whoever asks. The routine acts as you, an admin: a ruleset
that lets admins bypass limits the agent only as far as it stays inside its tools. The ruleset is the real
boundary.

**Private repo on GitHub Free.** No draft pull requests and no enforced ruleset. A draft is a pull
request with the `draft` label, and `forge land` merges once the pull request is ready and every
required check is green. No rule can block that merge, so the review is the last check. `doctor`
warns.

**Deployments.** The steward reads GitHub deployments and their statuses, so your CD must record them: use
GitHub environments named in `product.environments` (at least two, the first staging-like and the last `production`). A deploy that records
nothing is invisible to the board and to the release rule.

**Release.** `ship/cut` pushes `release/<version>` and creates a GitHub Release over REST. Start your
production deploy from the `release/*` branch or from the published Release; the Release event also wakes
`sdlc-releases`.

**The approval.** GitHub refuses a review of a pull request by its own author, so the owner approves on the
board page: its Approve button adds the `approved` label and posts the owner's `approve` comment
(`<!-- approve <headSha> -->`). Only that comment counts, and only for the current head, so a push makes it
stale; the label alone blocks the merge. No agent can post it (the CLI refuses, and the guard hook refuses for
Bash, `gh`, `curl` and the MCP comment tools); an agent that reached GitHub another way still could, so it is a
deliberate act of the owner, not a second person. Solo: `owners.bots` may name the owner's own account
(`validate` warns), and the guard hook is then the only check.

## Claude Code

**Models.** Every step runs as a subagent on its own tier (fast, balanced or deep; Haiku, Sonnet or Opus by default). The
binding's `models` maps tier to model and `executors.<skill>/<step>.model` overrides one step. The router is cheap.

**Plugin.** The plugin carries the skills, the tier agents and the reviewer, the hooks and the MCP server. The
owner adds it to the claude.ai account, so a cloud task loads it; nothing is copied into the repo. The skills are
`agentic-sdlc:<skill>`. The cloud environment's setup script
([`templates/runner/environment-setup.sh`](../templates/runner/environment-setup.sh)) installs the CLI the
skills call; it refuses to start when `ANTHROPIC_API_KEY` is set, since that key outranks the subscription
login and bills the API.

**The four tasks.** `sdlc-issues`, `sdlc-prs`, `sdlc-releases` and `sdlc-cycle` are created with `/schedule`
(Claude Code 2.1.225 or later), each with its prompt from [`templates/runner/`](../templates/runner/task-cycle.md)
and its triggers (the contract, section 10). Facts that shape the design (source: code.claude.com/docs/en/routines,
checked on 29 November 2026):

- A run is not told which event or label woke it. The router asks `agentic-sdlc next` what is due; the prompts fall back to the installed `skills/sdlc/SKILL.md` when the plugin skill is not loaded.
- Every filter on a trigger must match, so each pull request trigger carries its own filter: head branch
  starts with `feature/`.
- A schedule runs at most once an hour. Each task has an hourly cap on GitHub events; events over the cap are
  dropped, so the hourly task reads everything an event may have missed.
- A comment is not an event: the hourly task reads the owner's reply and releases the hold. There is no
  trigger on a closed pull request; GitHub closes the issue of a merged pull request with `Closes <id>`.
- A review after a rework push may wait for the next hourly run.

**Cloud session.** The proxy refuses GraphQL and every route outside `repos/{owner}/{repo}/…`, so the board and
the forge use REST. A cloud session loads the plugin from the account, not from the repo. Auto-merge needs
GraphQL, so `forge land` waits for green checks in the session (up to `cycle.land_wait_minutes`) and merges; a
check that takes longer is merged by `sdlc-cycle` on a later hour.

**Subscription only.** No path bills a metered API key. Anthropic does not allow third-party products to offer
claude.ai login or rate limits; your own repo on your own subscription is not that case, but the Pro and Max
limits assume ordinary, individual use ([Agent SDK overview](https://code.claude.com/docs/en/agent-sdk/overview)).
Zero Data Retention, HIPAA and CMEK organizations cannot use cloud sessions
([Claude Code on the web](https://code.claude.com/docs/en/claude-code-on-the-web)).
