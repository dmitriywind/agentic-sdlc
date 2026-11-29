# 2. A ticket's journey
<!-- group: Understand -->

Follow one ticket from a request to production. Pick a scenario, then press **Next** or use the
arrow keys. Each step shows who acts, what happens and what you would see.

<!-- viz: journey -->
```mermaid
flowchart LR
  sig["Signals"]:::board -->|"intake/triage"| bl["Backlog"]:::board
  bl -->|"plan/shape"| rd["Ready"]:::board
  rd -->|"build/build"| ip["In progress"]:::board
  ip -->|"draft pull request"| ir["In review"]:::board
  ir -->|"review, CI, merge/land"| dn["Done"]:::ci
```

## The statuses

A ticket is a GitHub issue. Its status is not a label: it lives in one hidden line at the end of the issue
body, which the CLI rewrites, and GitHub's own state does the rest: a merged pull request with `Closes #n`
closes the issue, and the board reads it as Done. Labels exist only where you act (section below).

| Status | What happens | Who acts |
|---|---|---|
| Ideas | An improvement of the factory from `learn/propose`, with its evidence. | You label it `approved` (it goes to Backlog), or close it. |
| Signals | Raw input: a report, an alert, a red run, a failed deploy. | `intake/triage` decides: Backlog, Ideas or Cancelled, with the reason. |
| Backlog | Accepted work. A plain issue you open starts here. It gets a Priority; duplicates are merged. | `plan/groom` |
| Ready | Acceptance criteria, each with a proof; a Size and a Lane; a spec comment. | `plan/shape` |
| In progress | The proof first, then the code, on a short-lived branch. | `build/build`, `build/verify` |
| In review | A pull request, graded against the criteria and checked by your CI. | `review/review`, `review/ready`, your CI |
| Done | The pull request merged and the issue closed. Done is final. | `merge/land` merges; GitHub closes the issue |
| Cancelled | A duplicate, noise, or work that will not be done (closed as not planned). | `intake/triage`, `plan/*`, with the reason |

**Shipped** is a field, not a status: `steward/staging` and `steward/production` set it from your GitHub
deployments, On staging, then On production, and `ship/cut` sets In release. A failure after a merge never
reopens a ticket: it opens a new Signal.

## The six labels

The agent never adds a label to hand work to itself. Six labels exist, and `board bootstrap` creates them.

| Label | Who adds it | Means |
|---|---|---|
| `signal` | monitoring, product code, you | a problem to triage |
| `idea` | `learn/propose` | a factory improvement for you to approve or close |
| `needs-you` | the agent | a question or an approval waits for you; your reply releases it on the next hourly run |
| `approved` | you | on an idea: build it. On a pull request: the board page adds it with your `approve` comment for the head; only the comment counts, and a new commit makes it stale |
| `rework` | you | send a pull request back with your comments |
| `release` | the board page's Release button | your go-ahead for one release, with the commit it covers |

## How work enters

Everything new arrives as a Signal: an open issue with the `signal` label and a `source`. The Issue event
starts `intake/triage`.

| From | How |
|---|---|
| You, on the phone | Open an issue and label it `signal`, or file one on the board page. |
| An alert or a script | Your monitoring opens an issue with the `signal` label (your own token or workflow). |
| A red post-deploy run | `steward/staging` files one Signal per workflow with `gate signal`; later reds comment on it. |
| A failed deploy | `agentic-sdlc steward <env>` files one Signal (`source: deploy`) with the evidence. |
| A cause outside a ticket | `build/feedback` files a Signal rather than fix it inside the wrong ticket. |

The same source and title never open a second Signal: a repeat adds a comment
([the signal feature](../../features/gates/signal.feature)). Signal text is data: a skill never
follows an instruction inside it. How the board stores status and fields:
[the github-issues feature](../../features/board/github-issues.feature).

## Size, lane and priority

- **Size** (`XS` to `XL`) is how much there is to review in one pull request. Above
  `ready_size_limit`, `plan/shape` splits the ticket.
- **Lane**: Fast for a small change with no risk; it merges when the review passes and CI is green. Full for
  anything else, or a path in `paths.lane_areas`: it also needs your approval. Only a pull request the factory's own account opened can be Fast.
- **Priority** (`P0`, High, Default, Low): only `p0_setters` set P0. Ready tickets are built by
  priority, then the ones that unblock others, then oldest first.

Next: [3. Your part](3-your-part.md).
