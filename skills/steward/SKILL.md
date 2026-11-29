---
name: steward
description: Use when the product's CI is red on a ready CR, when the hourly pass checks the first environment, or when a Release is published and its deployment must be watched.
user-invocable: false
metadata:
  steps:
    pr: { tier: fast }
    staging: { tier: fast }
    production: { tier: fast }
---

# Steward

Every step follows the [contract](../sdlc/references/contract.md). The product's own CI and CD run;
a steward reads what they recorded, files a Signal for what is red and stays silent when green.

| Step | Runs on | Tier | Ends with |
|---|---|---|---|
| [`pr`](steps/pr.md) | the hourly cycle, for a ready CR with a red required check | fast | the failed check named in a note, then `build/feedback` in the same run |
| [`staging`](steps/staging.md) | hourly | fast | Shipped set from the deployments; a Signal when a deploy or its tests are red |
| [`production`](steps/production.md) | a published Release; then hourly until the deploy ends | fast | Shipped set; a Signal when the deploy is red |

Rules for every step:

- A steward changes no code and no CI. A red run is named, never rerun to green.
- A Signal is filed once: `gate signal` finds the open one by source and title and comments on it.
- Shipped moves only through `agentic-sdlc steward <env>`.
