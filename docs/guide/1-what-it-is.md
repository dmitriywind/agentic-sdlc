# 1. What it is
<!-- group: Understand -->

agentic-sdlc delivers a product for you with Claude Code agents. Your GitHub issues are the board.
It runs from outside your repo: nothing from agentic-sdlc is installed in the product but one file,
`.agents/binding.yml`. Four Claude cloud **tasks** wake on GitHub events and on an hourly schedule. Each
asks the CLI what is due and starts that step, from a raw signal to a merged and released change. Your own
CI and trunk ruleset decide what may merge. You act when a rule says a person must decide, and you can do
that from a phone.

The skills (the process), your settings (the **binding**), the `agentic-sdlc` CLI and the four tasks
together are the **factory**. The whole flow is drawn in [the ticket flow](../ticket-flow.html).

```mermaid
flowchart LR
  you(["You"]):::you -->|"ideas, signals"| sig["Signals"]:::board
  sig --> bl["Backlog"]:::board --> rd["Ready"]:::board
  rd --> b["Build"]:::agent --> r["Review"]:::agent
  r --> m["Merge"]:::ci --> l["Staging"]:::board --> p["Release"]:::board
  you -.->|"approved, rework labels"| m
  you -.->|"Release button"| p
```

## What it guarantees

| Guarantee | How |
|---|---|
| No change merges without its checks | Your trunk ruleset requires the product's own CI checks, so a merge over REST fails while one is red. `forge land` checks the same list. |
| The reviewed code is the tested code | Your CI runs the tests. The review reads the result and the diff and never runs the change's code. |
| You are asked, not bypassed | A rule makes a step stop and ask you: a product ruling, security, money, something that cannot be undone, or a lane that needs your approval. |
| Every run leaves a record | Every run ends with a done line on its ticket, and the hourly run writes a heartbeat: what ran, on which model, what failed. |
| A release is your go-ahead | Only the Release button on the board page opens a release, and only when its rule holds. |

## Is it for you

<div class="callout ok">

**A good fit:** one developer with a product on GitHub, tests that run in CI, work you can write as
issues, and a Claude subscription.

</div>

<div class="callout warn">

**Not a fit:** a forge other than GitHub, work with no automated checks, or a need for a second
person to approve every change. It is early: the README states the status.

</div>

You need: a GitHub repository with CI that records deployments, Claude Code on your Claude subscription (no
API key), and a computer once, to run setup. After that the tasks run in the Claude cloud and you work from
the GitHub and Claude apps.

The behaviour of the parts is in [the features](../../features/) and the contract is
[`references/architecture.md`](../../references/architecture.md).

Next: [2. A ticket's journey](2-a-ticket.md).
