# agentic-sdlc

agentic-sdlc delivers a product for you with Claude Code agents, using your GitHub issues as the
board. It runs from outside your repo: nothing from agentic-sdlc is installed in the product but one
file, `.agents/binding.yml`. Four Claude cloud tasks wake on GitHub events and on an hourly schedule,
and each moves a ticket one step, from a signal to a merged and released change. Your own CI and trunk
ruleset decide what merges. You answer the few questions a rule reserves for a person, from your phone.

```mermaid
flowchart LR
  S[Signal] --> B[Backlog] --> R[Ready] --> D[Build] --> V[Review] --> M[Merge] --> L[Staging] --> P[Release]
  you([You]) -. approve idea, answer .-> B
  you -. Approve button or rework label .-> M
  you -. Release button .-> P
```

You approve an idea with the `approved` label and a pull request with the **Approve** button on the board
page, send a pull request back with the `rework` label, answer a question on an issue labelled `needs-you`,
and press **Release**. An approval binds to the commit you saw: a push makes it stale. Agents cannot approve; when the
factory acts as your own account (solo), only the guard hook stands between the two: see
[Your part](docs/guide/3-your-part.md). The design of the whole flow, with the four tasks and every
step, is [the ticket flow](docs/ticket-flow.html).

## Install

Once, on a computer with Claude Code 2.1.225 or later and Node 22.18 or later:

1. **Add the plugin to your claude.ai account.** In Claude Code: `/plugin marketplace add
   dmitriywind/agentic-sdlc`, then `/plugin install agentic-sdlc@agentic-sdlc`.
2. **Run the setup skill in the product repo.** Ask Claude Code to set up the factory. It writes the
   binding (and opens a pull request with it, which you merge), creates the six labels and the ledger issue,
   creates the four tasks with their triggers, publishes the board page, runs `doctor`, and ends with your to-dos.
3. **Do your to-dos in the product's own setup:** install the Claude GitHub App on the repo, make a
   cloud environment (its setup script is `templates/runner/environment-setup.sh`; replace `<version>` in its install line with the release tag, e.g. `v0.3.2`), require the product's
   CI checks in the trunk ruleset, deploy to at least two GitHub environments (the first staging-like, the last `production`), and
   have monitoring open issues labelled `signal`.

The CLI ships from Git only. The npm package named `agentic-sdlc` is a different project.

## A day from the phone

- Open the board page: every ticket in its stage, every run, and what waits on you.
- A pull request waits for you: read it, then press **Approve** on the board page (it approves the commit
  you read), or comment and add the `rework` label.
- A question on a ticket (`needs-you`): reply in a comment; the next hourly run picks the reply up.
- A new idea or bug: open an issue with the `signal` label. The issue event starts triage.
- Ready to ship: press **Release** on the board page. It is blocked while the newest commit has a ticket
  not yet on staging, staging is red, or a P0 or failed-deploy Signal is open.
- Ask a Claude Code session on the repo what waits on you; the `setup` skill answers from
  `agentic-sdlc status`.

## What it costs

- **Claude:** your subscription only; no API key path. Task runs draw the same usage as your
  interactive work and are refused at the usage limit. A schedule runs at most once an hour.
- **GitHub:** no workflows of ours run in your repo. Your own CI runs as it does today.

## Read more

- [The ticket flow](docs/ticket-flow.html): who acts, the four tasks, the steps, the six labels.
- [The guide](docs/guide/1-what-it-is.md), also as one page with interactive scenarios:
  [dmitriywind.github.io/agentic-sdlc](https://dmitriywind.github.io/agentic-sdlc/guide.html).
- [The contract](references/architecture.md): ports, verbs, binding keys, tasks, the trust model.
- [The behaviour](features/), as executable features (`npm test`).
- [The binding template](templates/binding.yml) and [the task prompts](templates/runner/task-cycle.md).
- [Contributing](CONTRIBUTING.md), [security](SECURITY.md).

This repo does not run its own factory: a broken factory gating its own repo could not be fixed
through itself.

## License

Apache-2.0
