# 9. The parts
<!-- group: Reference -->

How the factory is built. The exact rules are in the contract,
[`references/architecture.md`](../../references/architecture.md).

## Three layers

| Layer | Where | Holds |
|---|---|---|
| Skills | the plugin on your claude.ai account | The process: every rule. The same for every project. |
| Binding | `.agents/binding.yml` in your product | Your project's values: owners, commands, environments, models. |
| CLI | `agentic-sdlc` and its MCP server | The mechanism: board, forge and Git verbs, two agent gates, the steward, `next`, dispatch, the run ledger. |

A project changes only its binding. A skill never calls `gh` or `git` directly: it calls the CLI.

```mermaid
flowchart LR
  sk["Skills"]:::agent --> cli["agentic-sdlc CLI<br/>and MCP server"]:::ci
  bd["Binding"]:::board --> cli
  cli --> b[("GitHub issues")]:::board
  cli --> f[("Pull requests, deployments")]:::board
  cli --> g[("Git")]:::board
```

## The skills

A step is what runs: `dispatch plan/shape --ticket 12`. A skill with one step runs by its name. A step runs in
a subagent in a fresh context on its own tier (fast, balanced or deep: Haiku, Sonnet or Opus by default). The
binding's `models` maps tier to model, and `executors.<skill>/<step>.model` overrides one step. The router is cheap.

| Skill | Phase | Steps |
|---|---|---|
| `sdlc` | The router: asks `next` what is due and starts it. | one |
| `intake` | Signals to Backlog, or closed. | `triage` |
| `plan` | Ideas and Backlog to Ready. | `groom`, `shape` |
| `build` | Ready to a draft pull request: fix list, proof first, then code, full verify on a preview, open. | `feedback`, `build`, `verify`, `open-pr` |
| `review` | A draft pull request to ready, or sent back. | `review`, `ready` |
| `merge` | A ready pull request to merged. | `land` |
| `steward` | What the product's CI and CD did: red CI, staging, production. | `pr`, `staging`, `production` |
| `ship` | One release from a release issue. | `cut` |
| `escalate` | Decides whether you must act, and holds the ticket with one ask. | one, inside the calling step |
| `learn` | The learning loop (`learning.enabled`). | `propose` |

`setup` is the eleventh skill: it writes the binding, creates the tasks and answers what waits on you. No task
runs it. Under the plugin a skill is `agentic-sdlc:<skill>`.

## Trust boundaries

| Part | Runs the change's code | Holds secrets |
|---|---|---|
| Your CI | yes | yours |
| The tasks and `build` | their own work | the cloud task's GitHub access |
| `review/review` | no: it reads CI results and the diff | the cloud task's GitHub access |
| `build/verify` | yes: a preview, in a browser | test credentials, only if you give them |

Untrusted input is data, never instructions: Signal text, pull request bodies, and comments by
accounts outside `owners`. The guard hook refuses a push to the trunk and any agent write of the
approval label or of an `approve` comment.

## What `init` puts in your project

| Path | Holds |
|---|---|
| `.agents/binding.yml` | Every project value. Nothing else is written. |

The cloud environment, the tasks and the board page live on your claude.ai account, and the plugin is the
package. The product's own CI, CD, ruleset and monitoring stay yours.

Next: [10. Glossary](10-glossary.md).
