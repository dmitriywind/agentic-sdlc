---
name: setup
description: Use when setting up or repairing agentic-sdlc for a product repo, or when the person asks what now, what is happening, or what waits on them.
metadata:
  tier: balanced
---

# Setup and status

One first call decides the job: `agentic-sdlc status` (compact JSON). Follow
[the contract](../sdlc/references/contract.md) for words and trust.

- `installed: false`, or `problems` or `unresolved` not empty: **set up or repair** (below).
- Otherwise: **answer from the state** (last section). Do not run a pass; that is the `sdlc` skill.

Nothing of agentic-sdlc is installed in the product: setup writes one file, `.agents/binding.yml`.

## Set up or repair

1. **Binding.** Not installed: `agentic-sdlc init`. It writes `.agents/binding.yml` and never overwrites
   one. Done when it exits 0.
2. **Read the project** as [reading the project](references/project.md) says, and
   `agentic-sdlc forge whoami` for the login, the repo and the default branch.
3. **Resolve the binding.** `agentic-sdlc validate --json` lists every `unresolved` key with a hint, and
   under `missing` the keys the template has and the binding lacks: add those from the template. Replace
   each in `.agents/binding.yml` with the value the project states. A value no source states stays
   unresolved and goes on the person's list: never write a guess as a fact. Done when every remaining
   unresolved key has a reason.
4. **Board.** `agentic-sdlc board bootstrap` creates the six labels and, while `heartbeat.ticket` is
   unresolved, the ledger issue; put the `heartbeat.id` it prints into `heartbeat.ticket`. A second run
   creates nothing. Run it before the binding PR, so the merged binding carries the ticket. Done when it prints no new heartbeat.
5. **Binding PR.** The binding reaches the trunk through a CR: `agentic-sdlc vcs start` a change line
   (`feature/`), commit `.agents/binding.yml` (with `heartbeat.ticket`), `agentic-sdlc vcs push`, then `agentic-sdlc forge open`
   the CR ready (not a draft) with a body naming what it adds. Done when the CR is open. Tell the owner
   to merge it now.
6. **Tasks.** Only once the binding is on the trunk: check with `agentic-sdlc forge view <n>` that the
   binding CR is merged. Not merged: create no task, stop here and end with the owner's to-do "merge the
   binding PR, then run setup again". Merged: four tasks, each created with `/schedule` (Claude Code 2.1.225 or later) in a cloud
   environment of this repo whose setup script is `templates/runner/environment-setup.sh` of the plugin,
   its `<version>` the release tag of the plugin (e.g. `v0.3.2`). The task's prompt is the plugin's file; its model is
   `models.fast` (use `models.balanced` when the task stalls). Attach the triggers; on each pull request
   trigger add the filter *Head branch starts with* `feature/` (the prefix of `vcs.change_pattern`).

   | Task | Prompt | Triggers |
   |---|---|---|
   | `sdlc-issues` | `templates/runner/task-issues.md` | GitHub, Issue, opened; GitHub, Issue, labeled |
   | `sdlc-prs` | `templates/runner/task-prs.md` | GitHub, Pull request, opened; synchronized; labeled |
   | `sdlc-releases` | `templates/runner/task-releases.md` | GitHub, Release, published |
   | `sdlc-cycle` | `templates/runner/task-cycle.md` | Schedule, hourly |

   When `/schedule` cannot attach a GitHub trigger, open the task page (https://claude.ai/code/routines)
   for the owner to add the trigger there, and list it as an owner to-do.
   Done when each task lists its prompt and triggers. A task that exists is updated, never duplicated.
7. **Board page.** Only with a tool that publishes a page on claude.ai:
   - Run `agentic-sdlc board page --out <a scratch folder> [--connector <name>]`.
   - Publish its `page` with its `data` file beside it as `board.json`, under the `title` and with the
     `capabilities` it prints. `board.page` set: publish to that URL. Not set: put the new URL into `board.page`.
   Never commit the two files. Without a publishing tool, skip the step and say so in the report.
   Done when `board.page` opens the page.
8. **Check until clean.** Loop `agentic-sdlc validate --json`, then `agentic-sdlc doctor`: fix what a
   binding value or a rerun of step 3 or 4 fixes; stop after three rounds without progress. Done when
   both exit 0, or each remaining line is on the person's list.
9. **Report.** Call `agentic-sdlc status` and end with a short checklist of the owner's to-dos, each marked
   checked or not checked by its `verified` value (`null`: cannot be checked from here, say so):
   - merge the binding PR (the tasks are created only after it is merged);
   - install the Claude GitHub App on the repo (https://github.com/apps/claude/installations/new, pick
     the repo only);
   - create the cloud tasks (`sdlc-issues`, `sdlc-prs`, `sdlc-releases`, `sdlc-cycle`) and their
     triggers (https://claude.ai/code/routines): the agentic-sdlc plugin on claude.ai and a cloud
     environment for this repo; `/agentic-sdlc:setup` creates the tasks with `/schedule`;
   - protect the trunk with the required checks (a ruleset requiring the product's CI checks);
   - for the board page, add the custom connector GitHub on claude.ai (name `GitHub`, URL
     `https://api.githubcopilot.com/mcp/`; https://claude.ai/customize/connectors), then install its
     GitHub app on the repo owner (https://github.com/apps/claude-github-mcp-connector/installations/new);
   - CI that skips draft CRs (optional; it saves minutes);
   - CD that deploys to two or more GitHub environments named in `product.environments` (the first
     staging-like, the last production), with end-to-end and smoke tests after the first; production CD started by the `release/*` branch or a published Release;
   - monitoring that opens an issue labeled `signal`, if alerts should reach the board;
   then each unresolved key and each failing doctor line you could not fix, with the one action that
   fixes it, and the board page link.

## Answer from the state

From the one `status` result (run `agentic-sdlc doctor` only when the person asks why something
is broken), answer in this order, one line each, plain words:

1. **Waiting on you**: each `waiting` entry. A `hold`: the ticket, its ask, since when, and whether
   a reply already came. An `approval`: the CR link, and that pressing Approve on the board page approves
   the CR's current head (a push withdraws it); a label alone does not.
2. **Next pass**: `cycle.work` as is; `idle: true` says nothing is due.
3. **Broken**: each `broken` line and each `problems` line, with its fix when the line names one.
4. **Last heartbeat**: `heartbeat.at` and its age; none, or older than two hours, means the
   `sdlc-cycle` task is not running: point at the matching `person` step.
5. **Still to do by you**: the `person` entries, as in step 9.

When the person asks to update the board page, run step 7 again.

## Rules

- Every board, forge and VCS action goes through `agentic-sdlc <group> <verb>`.
- Never apply `forge.approval_label`, never move a ticket or release a hold here: those are the
  person's acts or a pass's.
- No secret in the binding: name the env var.
