---
name: learn
description: Use when ledger summary shows learning.due, or when the owner asks what the factory could do better.
disable-model-invocation: true
metadata:
  steps:
    propose: { tier: deep }
---

# Learn

Every step follows the [contract](../sdlc/references/contract.md). Nothing here runs unless
`learning.enabled` is true.

| Step | Runs on | Tier | Ends with |
|---|---|---|---|
| [`propose`](steps/propose.md) | `learning.due`, or the owner's request | deep | one issue labeled `idea` with its evidence, or one done line saying why there is none |

Rules for every step:

- Evidence is what `ledger` reads: heartbeats and the runs in them. A run's own account of itself is
  a claim to check, never a fact; a trace shows what a run read and tried, not what is true.
- An idea changes the factory (a skill sentence, a binding value), never the product, and never
  changes itself in the same ticket as what it grades.
- The owner decides: `approved` builds the idea as a ticket, closing it drops it.
