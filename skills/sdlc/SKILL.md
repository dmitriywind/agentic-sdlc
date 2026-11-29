---
name: sdlc
description: Use when a scheduled or event task wakes the factory, when asked for the next step on a ticket or CR, or before editing a skill of this pack.
metadata:
  tier: fast
---

# SDLC: the router

A skill is a phase; a step is the unit that runs, named `<skill>/<step>`. Every step follows the
[contract](references/contract.md). Statuses and Shipped: [statuses.md](references/statuses.md).
Fields, lanes, sub-issues: [board.md](references/board.md).

| Skill | Steps (tier) | Starts on |
|---|---|---|
| `intake` | `triage` (fast) | a Signal |
| `plan` | `groom` (balanced), `shape` (deep) | a new Backlog ticket; an approved idea; hourly |
| `build` | `feedback`, `build`, `verify` (balanced), `open-pr` (fast) | review findings, `rework`, red CI; the top Ready ticket |
| `review` | `review` (balanced), `ready` (fast) | a draft CR; a pass verdict |
| `steward` | `pr`, `staging`, `production` (fast) | the hourly cycle (red CI on a ready CR; the first environment); a published Release |
| `merge` | `land` (fast) | the fast lane after `review/ready`; the owner's `approved` |
| `ship` | `cut` (fast) | a release issue |
| `learn` | `propose` (deep) | `learning.due` |
| `escalate` | one (balanced) | any step |

The routes are data: [routes.yml](routes.yml). Which step a ticket or a CR takes, the order, the caps
and the guards live there and nowhere else.

Every step has its own tier in its skill metadata: fast is haiku, balanced is sonnet, deep is opus
(agents `sdlc-fast`, `sdlc-balanced`, `sdlc-deep`). The binding can override the model per tier
(`models`) and per step (`executors.<skill>/<step>.model`); `dispatch` prints the model it resolved.
The router only routes: it does no step's work.

## One pass

A task wakes this skill and is not told what woke it; it names a scope (`issues`, `prs`, `releases`,
or none for the cycle). Run one pass and stop. The cycle's `next` call is `agentic-sdlc next --idle-exit`. On a fresh runner run `commands.install` first.

1. **Claim** (cycle only). `dispatch sdlc --ticket <heartbeat.ticket>`; on `{ skipped: true }` stop and
   write nothing. The event scopes take no global lock: each entry below is claimed on its own
   subject by `dispatch`.
2. **Next.** `agentic-sdlc next` with the task's scope (`--scope issues`, `--scope prs`, adding `--head
   <the checked-out branch>` only when that branch is not the trunk, `--scope releases`, none for the cycle), saved as `next.json`. Cycle
   only: an `idle: true` result has posted the heartbeat; stop. Done when you hold its output.
3. **Release holds** (cycle only). `board release <id>` for every id in `holds`.
4. **Approval.** Leave `forge.approval_label` on the CR. An approval binds to a commit: the board page's
   Approve button adds the label and posts an owner comment of kind `approve` whose ref is the head sha;
   `forge land` counts only that pair for the current head. A label alone is not an approval.
5. **Work.** Act on each `work` entry in order; start the next `later` entry as a run finishes.
   - CLI glue, run in this session (`sync`, `note`, `ask`; no model step): `sync` is `forge sync <cr>`; `note` is one `forge comment <cr>
     --kind note --ref <head>` asking the CR's author to update it; `ask` is one `board comment
     <heartbeat.ticket> --kind ask` to `owners.factory`.
   - Every other step: `dispatch <step>` with the entry's `--ticket` and `--cr`; run the task it prints
     as a subagent of the tier it prints (`sdlc-fast`, `sdlc-balanced`, `sdlc-deep`; `review/review` on
     `sdlc-reviewer`) in a fresh context with its own scratch folder. With no plugin agent, use a general subagent with the
     model `dispatch` prints. On `{ skipped: true }` leave the
     entry alone and list it as skipped, not as an error.
   - **Hand-off.** When a step ends, `dispatch` the step its file names under **Next**, on the same ticket and
     CR, as a subagent of that step's tier. A step that names none ends the entry. A failed step goes in `errors`; the
     pass goes on.
   Done when every entry is acted on, or `cycle.time_budget_minutes` is spent.
6. **Report.** Write `report.json`: `runs` (one row per run started: `id`, `skill` as
   `<skill>/<step>`, `ticket`, `cr`, `ref`, `tokens`, `minutes`, `outcome`, `error`, `trace`; `outcome` is
   `done`, `sent_back`, `failed`, `escalated`, `timeout` or `capped`), `errors` (`step`, `id`, `msg`) and
   `did` (one line per result, released holds included). The cycle runs `ledger heartbeat --file
   report.json --next next.json`; done when it prints the heartbeat and the done line. An event pass
   (a scope) runs `ledger heartbeat --scope <scope> --file report.json`: a `kind: event` record with
   its scope and its runs; it takes no lock and writes no done line.

Rules for a pass:

- Route only by `next`. Never start a step on a subject it did not give, and never skip one it gave.
- After `cycle.time_budget_minutes` start nothing new; wait for the running steps, then report.
- Every cycle exit after the claim ends with `ledger heartbeat`; without it the claim holds until the
  time budget passes.
- A run that ended on a cap of its step is `capped`, with the cap in `error`, and counts as failed.

## Editing skills

- Plain short sentences. A rule has one home; elsewhere a pointer, never a copy. Words come from the
  contract.
- A skill holds process only: project values are binding keys, mechanism is the CLI's, domain rules
  live in the docs the agent card routes to. A route is a row of `routes.yml`.
- A step file points to the contract, lists numbered steps each ending on a checkable **Done when**,
  then Rules and **Next**. State the behaviour wanted, not the one banned.
- A new rule enters a skill only through an `idea` the owner approved.
