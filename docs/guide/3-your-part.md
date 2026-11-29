# 3. Your part
<!-- group: Understand -->

The factory asks you only when a rule says so. Each ask is one comment on the issue or the pull
request, and the ticket gets the `needs-human` label (a **hold**). Try a hold below: a step stops,
asks, and the ticket resumes after your reply.

<!-- viz: hold -->
```mermaid
sequenceDiagram
  participant K as A step
  participant B as Board
  participant Y as You
  K->>B: One ask comment, label needs-human
  Note over B: Every step skips the ticket
  Y->>B: Reply in a comment
  Note over B: The next cycle removes the label and resumes
```

## Every ask you can get

| You get | You do |
|---|---|
| An ask on a ticket (`needs-human`) | Reply in a comment. The next cycle releases the hold. |
| A Full-lane pull request waiting for approval | Look at the change, then add the `approved` label (`forge.approval_label`) to the pull request. |
| A factory change (class `guardrail`) | The same: review it, then add the `approved` label. |
| A `manual` criterion to confirm | Reply that you checked it on this version. |
| A release to approve (release-line delivery only) | Reply to the proposal, then approve the release workflow run. |

The approval label counts only for the commit you looked at: every push removes it, and a label
added before the latest push does not count. The agent cannot add it: the guard hook and the CLI
refuse. It counts only when the account that added it is an owner the change asks for
([the approval feature](../../features/gates/approval.feature), [the guard feature](../../features/guard/push-guard.feature)).

## Who you are

The binding names you in three roles:

| Setting | Means |
|---|---|
| `owners.product` | You decide the product: ideas, priorities, P0, Full-lane approvals. |
| `owners.factory` | You own the skills, the binding and the checks, and approve factory changes. |
| `owners.bots` | The account the factory acts as. In a cloud routine that is your own GitHub login. |

<div class="callout warn">

**One account in every role.** Your replies still count, since a reply carries no factory marker.
GitHub refuses your review of a pull request your account opened, so you approve with the `approved`
label. The gate takes your label although the factory acts as your account: the guard hook and the
CLI stop the agent from adding it. This is a deliberate act outside the agent's tools, not a second
person: an agent that got past the guard with a direct API call could add the label itself. For a
harder wall, run the factory as a second GitHub account and leave yours out of `owners.bots`.

</div>

Optional roles (`owners.operator`, `owners.security`, `owners.compliance`) take asks of their kind;
without them those asks come to you.

## A day from the phone

<div class="callout">

- **Morning.** GitHub notifications show new asks. Filter the issues on `needs-human`; reply to each.
- **A pull request waits.** Open it in the GitHub app, read the diff and the review comment, add the
  `approved` label.
- **An idea.** New issue with the **Signal** form. It is triaged on the next cycle. A thought you want
  to keep but not start: label it `status:Ideas`.
- **What is going on?** In a Claude Code session on the repo, ask what waits on you. The `setup` skill
  answers from `agentic-sdlc status`: holds, approvals, the next cycle, the last heartbeat, what is
  broken ([the status feature](../../features/cycle/status.feature)). Not yet tried in a cloud session
  from a phone.
- **The whole board on one page.** The `setup` skill publishes a board page on claude.ai and puts its link into
  `board.page`. The page shows what waits for you, each status from Ideas to In review, what is done, and what
  runs in each environment; each milestone shows the same split. With the GitHub connector on claude.ai you
  drag a ticket, change its fields and comment there, and each action writes to the issue. You can also create a
  ticket, cancel one (the issue is closed as not planned) and give a ticket a milestone at once. The connector cannot
  take a ticket out of a milestone or create or delete a milestone: the page queues those, shows them as
  "waiting", lets you remove a mistake, and the `setup` skill applies them at the next board update
  ([the board page feature](../../features/board/page.feature), [the outbox feature](../../features/board/outbox.feature)).
  Checked on a desktop browser; a comment, a drag and the new controls are not yet tried against GitHub.
- **Silence.** If no cycle ran in time, the dead-man check files a Signal, and GitHub notifies you.

</div>

Next: [4. The cycle](4-the-cycle.md).
