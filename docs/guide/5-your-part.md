# Your part
<!-- group: Use -->

You decide what to build, approve what merges and press Release. You do this on the board page, or on GitHub with labels and comments.

## The board page

Open the URL in `board.page`. It shows nine columns, one per stage: Intake, Plan, Build, Review, Checks, Merge, Staging, Release and Production. Each card shows its title, its number and the step that waits, with who acts. A card that needs you shows "needs you" and is orange.

At the top:

- Tiles count what waits for you and what sits in each group of stages. Click "waiting for you" to filter.
- **Health** shows the last run of each task, up to five failed runs and what waits for you.
- **Release** shows the next version and what blocks it.
- **Runs** lists the newest runs: time, task, step, model, result and subject.

Click a card to see its facts, its actions and its runs. The filter box matches a title or `#number`. Each column shows 8 cards and a "Show more" button.

Without the connector the page is read-only, from the last published snapshot. Ask Claude to publish the board again to refresh it.

## The six labels

| Label | Added by | Meaning |
|---|---|---|
| `signal` | you, a person or monitoring | Something to triage. Triage removes it. |
| `idea` | the agent | An idea the factory proposed. It waits for your approval. |
| `approved` | you only | You approve an idea or a pull request. No agent may add it. |
| `rework` | you | Send a pull request back. The agent removes it when it takes the work. |
| `needs-you` | the agent | A ticket is held and waits for your reply. |
| `release` | the Release button | Marks the release issue. |

## Actions

| Action | Where | What it does |
|---|---|---|
| New Signal | top bar | Opens an issue with the `signal` label. |
| Approve idea | an idea | Adds the `approved` label. `sdlc-issues` wakes on the label and runs `plan/groom`, usually at once, and the idea moves to the backlog. |
| Close idea | an idea | Closes the issue as not planned. |
| Approve PR | a pull request in Review, Checks or Merge | Posts an approval for the current head and adds the `approved` label. |
| Send back | a pull request in Review, Checks or Merge | Posts your text as a comment and adds `rework`. Your text is required. |
| Comment | any card | Adds a comment. |
| Release | Release panel | Opens a release issue. |

## Approve a pull request

Approve when the card reaches Merge and shows "approve PR". The approval binds to the head you saw. If the branch changed since the page loaded, the page refuses and says so. A later push voids the approval, and you approve again. The `approved` label alone is not an approval.

## Send a change back

Press Send back and write what is wrong. The agent reads your comment and fixes it. After `cycle.max_rework` rounds it stops and asks you.

## Answer a hold

A ticket labeled `needs-you` has a comment titled "Needs human" with the reason, evidence, options and a default. Reply in a comment on the issue. The next hourly run reads it and takes the label off. A bot's reply does not count.

## Release

Press `Release <version>` in the Release panel. The version is `YYYY.MM.N` (calver) or the next patch (semver). The button is disabled, with the reason shown, when any of these holds:

- There are fewer than two environments, or no merged commit.
- A merged commit has a ticket not yet on the first environment.
- Nothing is new to release.
- The newest staging deployment is missing or not successful.
- An open ticket has the first priority (P0).
- An open signal came from a deploy.

When you press it, the page re-reads open P0 and deploy signals, then opens an issue titled `Release <version>`. The next run cuts the release (`ship/cut`), which checks the same rule again.

Proof: [the board page](../../features/board/page.feature), [holds](../../features/board/hold.feature).
