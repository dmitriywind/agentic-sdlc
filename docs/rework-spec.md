# Rework spec: the outside orchestrator (issue #37)

Working spec for the rework branch `feature/outside-orchestrator`. The target behaviour is
`docs/ticket-flow.html` (read it). This file fixes the shared names and contracts so that parallel
slices agree. It is deleted when the rework lands; `references/architecture.md` then holds the
contract.

## Principles

- Nothing from agentic-sdlc is installed in the product repo. `init` writes only `.agents/binding.yml`.
  The skills, agents, hooks, MCP server and CLI come from the plugin (and the CLI's own package).
- GitHub's own state moves the work. Labels exist only for human actions and for intake.
- A process rule lives only in `skills/`; a project value only in the binding; `src/` is mechanism.
- Delete what the new model no longer needs (Ponytail: deletion over addition). No compatibility shims.

## Labels (exactly six; `board bootstrap` creates them)

| Binding key | Default | Meaning |
|---|---|---|
| `board.labels.signal` | `signal` | intake: a problem to triage (Status Signals) |
| `board.labels.idea` | `idea` | an SDLC idea from `learn/propose` (Status Ideas) |
| `board.labels.human` | `needs-you` | a hold: a question or an approval waits for the owner |
| `forge.approval_label` | `approved` | owner: on an idea, build it; on a PR, merge it. Stale after a new push |
| `board.labels.rework` | `rework` | owner: send a PR back with comments |
| `board.labels.release` | `release` | the board page's Release button: one release go-ahead |

Removed: `status:*`, `size:*`, `priority:*`, `lane:*`, `shipped:*`, `signal:<stream>`, `env:*`, `bug`,
`feature` labels; binding keys `board.env_labels`, `board.labels.bug`, `board.labels.feature`.
`board.signal_streams` stays as the allowed values of the `source` field.

## Board state storage (`github-issues` adapter)

- Status and every logical field live in one hidden line at the end of the issue body:
  `<!-- agentic-sdlc:state {"status":"Ready","since":"<iso>","priority":"High","size":"S",...} -->`
  (one line of JSON; keys are logical names: `status`, `since`, `size`, `priority`, `lane`, `shipped`,
  `release_version`, `kind` (bug|feature), `source` (a `signal_streams` value), `env`).
- Writes (`move`, `set`, `create`) rewrite that line with `PATCH /issues/{n}` (the `edited` event wakes no task).
- Read precedence: closed `completed` → Done, closed `not_planned` → Cancelled; open with a state line →
  its `status`; open with no state line: label `signal` → Signals, label `idea` → Ideas, label `release`
  or the heartbeat ticket → off the board, else Backlog (a plain issue the owner opens is Backlog).
- `statusChangedAt` = `since` (closed: `closed_at`).
- `board.fields` (logical → tracker name) and `board.options.field_ids` go away for `github-issues`.

## Forge and merge safety (agent side; no factory commit statuses, no CI gates)

- `forge.required_checks`: only the product's own CI checks (init default
  `"unresolved: the product CI checks the trunk ruleset requires"`). The product's ruleset enforces them.
- `forge land <n>`: merges (squash, REST) only when all hold on the current head sha: not a draft; every
  `forge.required_checks` entry green; a trusted `verdict` comment that passes for this head; and, when
  the lane needs approval (`forge.human_approval`: `full-lane` → Full lane only, `always`, `never`), an
  `approved` label whose latest `labeled` event is after the head's `pushedAt`. A stale approval counts
  as absent. Output as today (`merged|waiting|blocked`, `needsHuman`). No auto-merge arming.
- `forge label <n> add|remove <label>`: PR labels; refuses to add `forge.approval_label`.
- `forge release <version> --target <branch>`: creates a GitHub Release (tag `vcs.tag_prefix`+version
  made by GitHub on the target) over REST. Output `{ tag, url, id }`.
- `forge deployments --env <name> [--limit <n>]`: the product's GitHub deployments for an environment
  with their latest status: `[{ id, sha, ref, state, createdAt, url }]` newest first.
- Removed: `forge status`, `forge automerge`, `forge.review_check_name`, `forge.verify_check_name`,
  `forge.planned_checks`, `forge.provenance`, `forge.deploy_workflows`; gates `linkage`, `approval`,
  `review`, `proofs-on-base`, `provenance`, `skill-regression`, `merged`, `signal-on-red`,
  `branch-names`; `vcs.factory_change_pattern`, `paths.factory`, `commands.proofs_on_base`,
  `product.delivery` (always a release line now).
- Kept gates (run by agents, not CI): `gate signal` (label `signal`, field `source`, optional `--env`,
  `--severity`), `gate evidence`. `gate shipped` becomes `agentic-sdlc steward <env>`: reads
  `forge deployments --env <env>`; for each Done ticket whose merge sha is at or before the newest
  successful deployment's sha, sets `shipped` to `On <env>`; a failed newest deployment files a Signal
  (`source: deploy`, `env: <env>`). Output `{ env, sha?, shipped: [id], signal?: id }`.

## Tasks and the router

Four Claude tasks; each runs the router prompt from `templates/runner/task-<name>.md`:

| Task | Triggers | Router call |
|---|---|---|
| `sdlc-issues` | Issue opened; Issue labeled | `agentic-sdlc next --scope issues` |
| `sdlc-prs` | PR opened; PR synchronized; PR labeled (head branch starts with `feature/`, each trigger) | `agentic-sdlc next --scope prs --head "$(git branch --show-current)"` |
| `sdlc-releases` | Release published | `agentic-sdlc next --scope releases` |
| `sdlc-cycle` | Schedule hourly | `agentic-sdlc next` (everything; the only one that takes the global `dispatch sdlc` lock and writes the heartbeat) |

- The router is the `sdlc` skill: it runs `next`, then for each work entry `dispatch <step>` and runs the
  printed task as a subagent of the step's tier (plugin agents `sdlc-fast|balanced|deep`). Steps marked
  inline run in the router's own session.
- Event tasks claim per subject (the existing per-ticket/per-CR dispatch dedupe), never the global lock.
- `models` default: `{ fast: haiku, balanced: sonnet, deep: opus }`.

## Steps (names from the page; `skills/sdlc/routes.yml` routes them)

`intake/triage` (was plan/triage), `plan/groom`, `plan/shape`, `build/feedback` (new), `build/build`,
`build/verify` (new: full `commands.verify` + preview check, was review/verify's preview part),
`build/open-pr` (inline), `review/review`, `review/ready` (inline: mark ready, pick lane, add
`needs-you` on lanes that need approval), `steward/pr` (red CI → build/feedback), `merge/land`
(inline: `forge land`), `steward/staging`, `ship/cut`, `steward/production`, `learn/propose` (opens
`idea` issues; replaces learn/judge and learn/improve). Rework cap `cycle.max_rework` → `needs-you`.

## Release

- The board page's Release button opens an issue labeled `release` whose body holds
  `<!-- agentic-sdlc:release {"sha":"<trunk sha>","version":"<v>"} -->` and the ticket list.
- `ship/cut` (on that issue): checks the rule on that sha (every Done ticket merged at or before it is
  `On <first env>`; the first env's newest deployment is green; no open P0 and no open `source: deploy`
  Signal); pushes `release/<version>` at the sha (`vcs cut`), runs `forge release <version> --target
  release/<version>`, stamps `release_version` and `shipped: In release` on the tickets, closes the issue.
  A failed rule comments the reason and closes the issue as not planned.

## Setup

- `/agentic-sdlc:setup` (local session): writes the binding, runs `board bootstrap` (six labels + the
  ledger issue, title `agentic-sdlc heartbeat`), creates the four tasks with `/schedule` and their
  triggers, publishes the board page, runs `doctor`, and lists the owner's to-dos (GitHub App, plugin on
  claude.ai, cloud environment, trunk ruleset requiring product CI, CI skips drafts (optional), CD to
  GitHub environments named in `product.environments`, e2e/smoke after staging, production CD on
  `release/*`, monitoring opens `signal` issues).
- `init` writes only `.agents/binding.yml` (never overwrites). `uninstall` removes every file in
  `.agents/install.lock.json` still at its recorded hash, keeps edited ones, drops the `@AGENTS.md` /
  AGENTS.md block and merged `.claude/settings.json` entries, keeps the binding, and prints what it did.

## Rules for every slice

- Edit only the files your slice owns. Need a change elsewhere? Write it in your final report.
- Change the matching `features/**.feature` and steps in the same slice (behaviour tests only, no repo
  text greps). `npm run typecheck` and the features you touch must pass (`FEATURE=<area>/<name> npm run
  test:features` after `npx tsup`).
- Do not commit `dist/`, `docs/guide.html` or `templates/known-hashes.json`; the integrator rebuilds them.
- Commit on your worktree branch with a clear message. End the message with
  `Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>`.
