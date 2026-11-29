# 6. Shipping
<!-- group: Understand -->

A merge makes the ticket Done and "Not shipped". Your CD then deploys to GitHub environments, and the
**steward** reads those deployments and moves the ticket's **Shipped** field. You choose when production
changes: the board page's **Release** button. Merge, deploy, release, and make a deploy fail below.

<!-- viz: ship -->
```mermaid
flowchart LR
  m["Merge"]:::ci --> s["On staging"]:::board --> r["In release"]:::board --> p["On production"]:::board
```

## Staging and production

Your CD deploys the trunk to the first environment of `product.environments` (staging-like; `staging` here) on every merge and records a GitHub deployment. Each
hour `steward/staging` runs `agentic-sdlc steward staging`: every Done ticket merged at or before the newest
successful deployment becomes `On staging`. It also reads the end-to-end and smoke runs after the deploy and files
one Signal when they are red. Nothing is posted when it is green
([the steward feature](../../features/gates/steward.feature)).

Production deploys from the `release/*` branch or from the published Release, as your CD sets it up.
`steward/production` runs when a Release is published, and in the hourly run only while a deployment needs attention: a green
deployment sets `On production` on the tickets of the release.

## The Release button

The board page offers the newest merged commit whose Done tickets are all on the first environment (staging), with its tickets and the
next version. The button is blocked, and the page names why, while:

- a closed ticket is not yet deployed to staging;
- the newest staging deployment is red or does not cover the commit;
- a P0 ticket or a Signal from a failed deploy is open;
- `product.evidence` lists kinds and `commands.evidence_check` fails.

Pressing it opens one issue with the `release` label, naming the commit and its tickets. `ship/cut` checks the
rule again on that commit, pushes `release/<version>`, creates a GitHub Release on it and stamps the tickets
`In release`; then it closes the issue. A changed commit or a rule that no longer holds stops the cut: the issue
is closed as not planned with the reason, and you press Release again. A P0 fix ships the same way: the button
offers the newest commit whose tickets are all on staging, so a fix can ship when the tickets before it are
ready, even if newer tickets are not. The version never repeats (`vcs.version_scheme`: CalVer `YYYY.MM.N` or
semver).

## When a deploy fails

- `steward <env>` files one Signal (`source: deploy`, `env: <env>`) with the evidence. A rerun comments on it.
- The tickets keep the Shipped value they had: a failure never reopens a Done ticket. `intake/triage` turns the
  Signal into a new ticket with a regression case.
- A failed production deploy is never fixed by the steward: the Signal is triaged like any other, with its P0
  rule.
- An open deploy Signal blocks the Release button until it is closed.

Next: [7. Install](7-install.md).
