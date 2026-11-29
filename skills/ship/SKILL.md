---
name: ship
description: Use when an issue labeled release is opened, the board page's go-ahead to cut one release at a named trunk commit.
disable-model-invocation: true
metadata:
  steps:
    cut: { tier: fast }
---

# Ship

Every step follows the [contract](../sdlc/references/contract.md).

| Step | Runs on | Tier | Ends with |
|---|---|---|---|
| [`cut`](steps/cut.md) | an open issue labeled `board.labels.release` | fast | `release/<version>` and a Release on it, the issue closed; or the reason it stopped |

Rules for every step:

- The release issue holds the state: one line `<!-- agentic-sdlc:release {"sha":"<trunk sha>","version":"<v>"} -->`
  and the ticket list. The issue is the Product owner's go-ahead for that commit and no other.
- A cut takes one trunk commit: never commit to a release line or pick commits.
