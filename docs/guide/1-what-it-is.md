# What it is
<!-- group: Start -->

agentic-sdlc delivers your product with Claude Code agents. Your GitHub issues are the board. Four Claude cloud **tasks** wake on GitHub events and once an hour. Each asks the `agentic-sdlc` CLI what is due, then starts that step on a model sized for it. A ticket goes from a raw signal to a merged, released change. Nothing is installed in your repo except one file, `.agents/binding.yml`. Your own CI and trunk ruleset decide what may merge.

<!-- viz: flow -->

## What you do

- Open an issue with the `signal` label, or let monitoring open one.
- Approve an idea or a pull request on the board page.
- Send a change back with a comment (label `rework`).
- Answer a hold: a ticket labeled `needs-you` waits for your reply.
- Press the Release button when you want to ship.

## What the agent does

- Triages signals, grooms the backlog and writes a spec for each ticket.
- Builds the change tests first, verifies it and opens a draft pull request.
- Reviews the diff in a fresh context and marks the pull request ready.
- Merges when the rules hold.
- Marks tickets shipped as deployments succeed, cuts releases and files a signal when a deployment fails.
- Asks you when a rule says a person must decide.

## What your product's own GitHub setup does

- Runs CI and requires its checks on the trunk with a ruleset.
- Deploys to your environments (staging, then production).
- Runs end-to-end or smoke checks after the staging deploy.
- Monitors production and opens issues labeled `signal`.

> The agent never approves its own work. The `approved` label and the approval comment belong to you, and a guard hook refuses both from an agent.

Next: [set it up](2-set-it-up.md). Proof: [the router](../../features/cycle/next.feature).
