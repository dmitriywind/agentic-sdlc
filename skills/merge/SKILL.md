---
name: merge
description: Use when a CR has a pass verdict and is ready, on the fast lane right after review/ready, or when the owner has labeled the CR approved.
user-invocable: false
metadata:
  steps:
    land: { tier: fast }
---

# Merge

Every step follows the [contract](../sdlc/references/contract.md).

| Step | Runs on | Tier | Ends with |
|---|---|---|---|
| [`land`](steps/land.md) | the queue action `land`; inline | router, inline | a squash merge, or the reason it waits |

Only `forge land` merges, and only on a head the review passed with every required check green.
