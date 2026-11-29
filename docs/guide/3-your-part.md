# 3. Your part
<!-- group: Understand -->

The factory asks you only when a rule says so. Each ask is one comment on the issue or the pull
request, and the ticket gets the `needs-you` label (a **hold**). Try a hold below: a step stops,
asks, and the ticket resumes after your reply.

<!-- viz: hold -->
```mermaid
sequenceDiagram
  participant K as A step
  participant B as Board
  participant Y as You
  K->>B: One ask comment, label needs-you
  Note over B: Every step skips the ticket
  Y->>B: Reply in a comment
  Note over B: The next hourly run removes the label and resumes
```

## Every ask you can get

| You get | You do |
|---|---|
| An ask on a ticket (`needs-you`) | Reply in a comment. The next hourly run releases the hold. |
| An idea from `learn/propose` | Label it `approved` to build it, or close it. |
| A Full-lane pull request waiting for approval (`needs-you`) | Look at the change, then add the `approved` label to the pull request. |
| A pull request you want changed | Comment, then add the `rework` label. The agent fixes it and pushes. |
| A `manual` criterion to confirm | Reply that you checked it on this version. |
| A release to cut | Press **Release** on the board page. It opens one issue with the `release` label. |

The approval label counts only for the commit you looked at: a label applied before the latest push is stale,
and `forge land` treats a stale label as absent. The agent cannot add it: the guard hook and both `label`
verbs refuse. It counts only when you, an owner, applied it
([the land feature](../../features/forge/land.feature), [the guard feature](../../features/guard/push-guard.feature)).

## Who you are

The binding names you in three roles:

| Setting | Means |
|---|---|
| `owners.product` | You decide the product: ideas, priorities, P0, Full-lane approvals. |
| `owners.factory` | You own the skills, the binding and the ideas `learn/propose` opens. |
| `owners.bots` | The account the factory acts as. In a cloud task that is your own GitHub login. |

<div class="callout warn">

**One account in every role.** Your replies still count, since a reply carries no factory marker.
GitHub refuses your review of a pull request your account opened, so you approve with the `approved`
label. `forge land` takes your label although the factory acts as your account: the guard hook and the
CLI stop the agent from adding it. This is a deliberate act outside the agent's tools, not a second
person: an agent that got past the guard with a direct API call could add the label itself. For a
harder wall, run the factory as a second GitHub account and leave yours out of `owners.bots`.

</div>

Optional roles (`owners.operator`, `owners.security`, `owners.compliance`) take asks of their kind;
without them those asks come to you.

## A day from the phone

<div class="callout">

- **The whole board on one page.** `setup` publishes a board page on claude.ai and puts its link into
  `board.page`. One column per stage, from Intake to Production; each card shows its current step and who it
  waits for. It lists the newest runs, the health of the factory and every `needs-you`. With the GitHub
  connector on claude.ai it also acts: change the action labels, comment, file a Signal, cancel a ticket, set a
  milestone and press Release. The connector cannot clear a milestone or create or delete one: the page queues
  those as "waiting" and the `setup` skill applies them at the next board update
  ([the board page feature](../../features/board/page.feature), [the outbox feature](../../features/board/outbox.feature)).
  Checked on a desktop browser; not yet tried against GitHub.
- **A question.** GitHub notifications show new asks. Filter the issues on `needs-you`; reply to each.
- **A pull request waits.** Open it in the GitHub app, read the diff and the review comment, add `approved`,
  or comment and add `rework`.
- **An idea or a bug.** Open an issue with the `signal` label. The Issue event starts triage.
- **What is going on?** In a Claude Code session on the repo, ask what waits on you. The `setup` skill
  answers from `agentic-sdlc status`: holds, approvals, the next pass, the last heartbeat, what is
  broken ([the status feature](../../features/cycle/status.feature)). Not yet tried in a cloud session
  from a phone.
- **Silence.** If the last heartbeat is old, `status` and the board page say so: the `sdlc-cycle` task is
  not running.

</div>

## The to-dos only you can do

`setup` does the rest. These stay with you, in the product's own setup, and `status` lists the ones the CLI
cannot check:

- install the Claude GitHub App on the repo, add the plugin to your claude.ai account, make a cloud environment;
- a trunk ruleset that requires the product's CI checks (and the same names in `forge.required_checks`);
- CI that skips draft pull requests (optional);
- CD to GitHub environments named in `product.environments`, with end-to-end and smoke tests after staging, and
  production CD started by the `release/*` branch or a published Release;
- monitoring that opens an issue labelled `signal`, if alerts should reach the board.

Next: [4. The tasks](4-the-cycle.md).
