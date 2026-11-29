# agentic-sdlc architecture (the contract)

Status: normative. Every part of the package is built against this file; a change here changes the
parts in the same change. It holds mechanism only: process rules live in `skills/` (the words, roles,
trust and waits in `skills/sdlc/references/contract.md`), the step-by-step story in
[`docs/ticket-flow.html`](../docs/ticket-flow.html), cloud platform facts in [`docs/platform.md`](../docs/platform.md).

## 1. What the package is

A software factory that runs a product repo from outside it: a skill pack, a binding and a CLI of ports.
Nothing from agentic-sdlc is installed in the product repo except `.agents/binding.yml`.

| Layer | Home | Holds |
|---|---|---|
| Process | `skills/` (the Claude Code plugin, added to the owner's claude.ai account) | Every process rule. Generic. No project value. |
| Binding | `.agents/binding.yml` in the product | Every project value. |
| Ports | `src/`, the `agentic-sdlc` CLI and MCP server | Board, forge and VCS adapters, two agent gates, the steward, `next`, dispatch, the run ledger. Mechanism only. |

Claude Code on a Claude subscription is the one agent runtime. Four Claude cloud tasks run the loop (section
10): three wake on GitHub events, one on an hourly schedule. Each task runs the `sdlc` skill, the router,
which asks the CLI what is due (`next`) and starts each step as a subagent on that step's own model tier. The router itself is cheap (tier fast). GitHub's own state moves
the work: open or closed, draft or ready, merged, deployed. A label exists only where a person acts, or for
intake (six labels, section 3.1). The package ships no supervisor and no agent runner. Merge safety is the product's own: its CI
and its trunk ruleset, plus `forge land` on the agent side, which also needs the owner's `approve` comment for the head on a lane that needs the owner. Delivery is trunk-based on Git: one trunk,
short-lived change lines in, release lines out. No develop branch, no hotfix line.

## 2. Repository layout

```
.claude-plugin/          plugin.json (skills, hooks, MCP server) and marketplace.json (this repo as a one-plugin marketplace)
agents/                  plugin subagents: sdlc-fast, sdlc-balanced, sdlc-deep, sdlc-reviewer
bin/agentic-sdlc         plugin shim on the Bash PATH: the project's node_modules build, else the plugin's dist/bin.js
evals/                   skill-triggering evals for `claude plugin eval`
hooks/                   hooks.json, guard.mjs (PreToolUse), session-start.mjs (SessionStart), mcp.mjs (the plugin's MCP launcher)
skills/                  the phase skills, the router and setup (section 5)
  sdlc/                  the router; routes.yml (read by `next`, section 11.3); references/contract.md, statuses.md, board.md
  intake/ plan/ build/ review/ merge/ steward/ ship/ learn/ escalate/ setup/
scorers/                 scorer rubrics, read from the package by `ledger`
templates/
  binding.yml            every key init writes; unresolved values marked (section 4)
  board/index.html       the owner's board page `board page` fills
  runner/                task-issues.md, task-prs.md, task-releases.md, task-cycle.md (the four task prompts), environment-setup.sh
src/
  bin.ts cli.ts          entry and dispatch            exec.ts     the one process and HTTP helper (injectable)
  ports.ts               port types                    binding.ts  load and validate the binding
  install.ts             init, uninstall, validate, doctor        status.ts   status (section 10)
  board/                 github-issues.ts index.ts page.ts
  forge/                 github.ts flow.ts util.ts index.ts
  vcs/                   git.ts index.ts
  gates.ts               gate signal, gate evidence    steward.ts  steward <env> (section 3.4)
  comments.ts            the comment kinds (section 11.1)    skills.ts   the skill pack reader   pristine.ts line-ending-stable hash
  dispatch.ts            start a step                  next.ts     the router's work (section 11.3)
  ledger.ts              heartbeats, scores, measures
  mcp.ts                 the verbs as MCP tools
scripts/                 guide.mjs (docs/guide.html), guide/ (the page shell and components), prune-features.mjs
docs/                    the guide, the platform notes, and the ticket flow; never normative
features/                the behaviour as executable Gherkin features on node:test; fake exec, fake board and forge (features/support/fakes.ts), no network
```

## 3. Ports

A skill never calls a vendor CLI or `git` for a board, forge or VCS step: it calls the verb below or
its MCP tool, and the binding picks the adapter. Every verb prints JSON on stdout and exits 0 on
success, 1 on a refused or failed action (message on stderr), 2 on a usage error. Ids are strings.
A verb takes only the flags it lists: an unknown flag, a value flag with no value or an unreadable
`--body-file` is a usage error; `--k=v` equals `--k v`.

Retries: an HTTP adapter retries 429 and 5xx with backoff (3 tries, honouring `Retry-After`); a POST
retries only 429, since a 5xx may follow a write. The `gh` adapters retry a read (`gh api` GET, `view`,
`list`) on 429, a 403 that names a rate limit, and 5xx, and a write only on 429 and rate limits; they
wait the `Retry-After` hint `gh` prints, else 1s then 2s. Credentials come only from env vars the
binding names, never from a file in the repo.

### 3.1 Board (`agentic-sdlc board <verb>`)

| Verb | Effect | Output |
|---|---|---|
| `list [--status <s>]… [--label <l>] [--search <text>] [--state all]` | Open items without `body`; `--state all` adds closed ones (Done, Cancelled) for `steward` and `ledger measures`; `--search` matches title and body words. Asking for the release label also lists the release issues, which are off the board | `Item[]` |
| `get <id>` | One item with its fields and comment count | `Item` |
| `create --title <t> --body-file <f> --status <s> [--label <l>]… [--parent <id>] [--milestone <m>]` | New ticket | `Item` |
| `move <id> <status> [--only-from <s>]` | Set Status; with `--only-from`, refuse unless the item is still there. On github-issues a done status closes the issue (Cancelled: not planned, else completed) and an open status reopens a closed one | `Item` |
| `set <id> <field> <value>` / `set <id> <field> --clear` | Set or clear a logical field | `Item` |
| `label <id> add\|remove <label>` | Add or remove a label. Refuses to add `forge.approval_label` | `Item` |
| `assign <id> <user\|--none>` | Set or clear the assignee | `Item` |
| `milestone <id> <name>` / `milestone <id> --clear` | Set or clear the milestone (`github-issues`: it must exist) | `Item` |
| `comment <id> --body-file <f> [--kind <kind> [--ref <value>]]` | Comment; `--kind` stamps its marker (section 11.1) | `{ id, url }` |
| `comments <id> [--last <n>] [--kind <kind>] [--marker <text>] [--author <a>]… [--trusted]` | Newest first; `--last` counts after the filters. `--trusted` is `--author` for every `owners.bots` entry and every owner role | `Comment[]` |
| `close <id> --reason completed\|not_planned` | Close and move to Done or Cancelled | `Item` |
| `child <parent> <child>` | Link a sub-issue | `Item` |
| `hold <id> --kind <trigger> --body-file <f>` | Add `board.labels.human` and post the `ask` for the `escalate` trigger (lower case) | `Item` |
| `holds` | Held tickets. A reply is a comment after the last ask by an owner role, never by an `owners.bots`-only account; an account in both counts when its comment has no factory marker | `[{ id, kind, askedAt, replied, reply? }]` |
| `release <id>` | Remove `board.labels.human`; the Status stays | `Item` |
| `bootstrap` | Idempotent: create exactly the six labels (below) and, while `heartbeat.ticket` is unset or unresolved, the ledger issue, found again by its title `agentic-sdlc heartbeat`. On github-issues, only on a repo that still has a `status:*` label (0.2), it also moves 0.2 labels (`status:*`, `size:*`, `priority:*`, `lane:*`, `shipped:*`, `release_version:*`, `env:*`, `signal:<stream>`) of every issue into the state line and removes them; `bug` and `feature` labels stay (they set the `kind` field and remain) | `{ labels: { created, existing }, migrated: [id], heartbeat: { id, created } | null }` |
| `milestones` | The repo's milestones, open and closed. `github-issues` only (`GET milestones`) | `{ title, number, due?, open, closed, state }[]` (`due` is `YYYY-MM-DD`; `open` and `closed` count issues) |
| `milestone-create <title> [--due <YYYY-MM-DD>]` / `milestone-delete <title>` | Create a milestone (an open one with that title is returned, not an error) or delete it (its issues are left with none). `github-issues` only; CLI only, not MCP tools | `{ title, number, due?, open, closed, state }` |
| `page --out <dir> [--connector <name>]` | `github-issues` only. Writes the owner's board page `<dir>/index.html` (`templates/board/index.html` with the binding's repo, statuses, priorities, labels, environments and Shipped values) and `<dir>/board.json`. `board.json` holds the open tickets and the tickets Done in the last 14 days, each placed in one of nine stages (Intake, Plan, Build, Review, Checks, Merge, Staging, Release, Production) from the issue's state, its pull request's state and checks and its Shipped value, with the step it waits on and who acts; the newest 60 runs of the ledger; the open milestones; and the release candidate with what blocks it (section 3.4). The page reads and writes through the claude.ai connector `<name>` (default `GitHub`, the GitHub MCP server); without it the page is read-only. With it the owner changes the action labels, comments, files a Signal, cancels a ticket, sets a milestone and presses Release, which opens the release issue after the page reads the open P0 and deploy Signals again. Its Approve button on a PR adds `forge.approval_label` and posts the owner's `approve` comment (`<!-- approve <headSha> -->`) for the PR's current head. The page shows a PR as approved only for an `approve` comment by a product owner (`owners.product`) for the current head; otherwise the PR waits for "you" (the rule of `forge land`). Not an MCP tool | `{ page, data, title, capabilities }` |

**The six labels.** `board bootstrap` creates these and no others; nothing else on an issue is a label.

| Binding key | Default | Meaning |
|---|---|---|
| `board.labels.signal` | `signal` | Intake: a problem to triage (Status Signals) |
| `board.labels.idea` | `idea` | An SDLC idea from `learn/propose` (Status Ideas) |
| `board.labels.human` | `needs-you` | A hold: a question or an approval waits for the owner |
| `forge.approval_label` | `approved` | Owner only: on an idea, build it; on a PR, the board page adds it beside the owner's `approve` comment, which alone counts and binds to a head |
| `board.labels.rework` | `rework` | Owner only: send a PR back with comments |
| `board.labels.release` | `release` | The board page's Release button: one release go-ahead |

`Item = { id, title, url, status, kind?, labels[], fields, milestone?, parent?, children[], assignees[],
createdAt, updatedAt, statusChangedAt? }`. Logical fields: `size`, `priority`, `lane`, `shipped`,
`release_version`, `kind` (bug or feature), `source` (a `board.signal_streams` value, on a Signal), `env`.
`statusChangedAt` is when the ticket entered its status (`since` in the state line; for a closed issue,
`closed_at`). `list` does not read sub-issues (`children` is empty there); `get` does.

Adapters:

- `github-issues` (default): the repo's issues through `gh api repos/{owner}/{repo}/…`, REST only, so a
  Claude cloud session reaches it. Status and every logical field live in one hidden line at the end of the
  issue body, `<!-- agentic-sdlc:state {"status":"Ready","since":"<iso>","size":"S",…} -->`, one line of
  JSON with the logical names as keys. `move`, `set` and `create` rewrite that line with `PATCH
  /issues/{n}`: an `edited` event wakes no task. `board get` and `list` return the body without the line.
  Read precedence: closed as completed is Done, closed as not planned is Cancelled; open with a state line
  is its `status`; open with no state line is Signals with the `signal` label, Ideas with the `idea`
  label, else Backlog (a plain issue the owner opens is Backlog). An issue with the `release` label, the
  heartbeat ticket and a pull request are off the board. `create` and every label write create missing
  labels; `close` closes the issue with its state reason, so a merged CR with `Closes <id>` closes it and
  the board reads Done. GitHub has no compare-and-swap: `--only-from` reads, then writes. Option `repo`.

### 3.2 Forge (`agentic-sdlc forge <verb>`): GitHub

| Verb | Effect | Output |
|---|---|---|
| `open --source <b> --title <t> --body-file <f> [--draft]` | Open a CR into the trunk | `CR` |
| `view <n>` / `view --sha <sha>` | One CR; by sha, the CR whose merge commit it is | `CR` |
| `diff <n>` | Unified diff | text |
| `list [--state open\|merged\|all] [--limit <n>] [--since <iso>] [--checks]` | Newest update first; merged ones carry `mergeSha`. Without `--checks` each CR has `checks: []`, `behind` false and no `pushedAt` | `CR[]` |
| `ready <n>` / `draft <n>` | Leave or return to draft | `CR` |
| `sync <n>` | Bring the source up to the trunk tip | `CR` |
| `close <n>` | Close the CR without a merge | `CR` |
| `label <n> add\|remove <label>` | CR labels. Refuses to add `forge.approval_label` (the board page adds it); removing a label that is not there is not an error | `{ n, op, label }` |
| `verdict <n> --pass\|--fail --body-file <f>` | Post the review report for the head: the `verdict` marker for the head, the body, and the one `Verdict:` line (`PASS` or `REMEDIATION REQUIRED`) | `{ verdict, comment }` |
| `land <n> [--wait <minutes>]` | Squash-merge only when all hold on the current head: not a draft; every `forge.required_checks` entry green; a trusted `verdict` comment for this head that passes; and, when the lane needs the owner (section 11.4), an `approve` comment by a product owner for this head. The label alone blocks, with a `needsHuman` note "approve on the board page". Waits, bounded (default `cycle.land_wait_minutes`, 5 when unset), only for checks still running. It arms no auto-merge | `{ state: merged\|waiting\|blocked, blocking: [{ check, state }], needsHuman?: { class, who, note } }` |
| `queue` | Every open CR with its one next action (below) | `[{ n, ticket?, class, action, reason, reworks, since?, held, release?: true }]` |
| `comment <n> --body-file <f> [--kind <kind> [--ref <value>]]` | CR comment; the kinds `verdict`, `dispatch`, `scores` and `approve` are refused (section 11.1) | `{ id, url }` |
| `comments <n> [--last <k>] [--kind <kind>] [--marker <text>] [--author <a>]… [--trusted]` | As `board comments`; system notes dropped | `Comment[]` |
| `approvals <n>` | The CR's reviews | `{ user, state, sha }[]` |
| `release <version> --target <branch>` | Create a GitHub Release: the tag `vcs.tag_prefix` + version is made by GitHub on the target | `{ tag, url, id }` |
| `deployments --env <name> [--limit <n>]` | The product's GitHub deployments of an environment, newest first, each with its latest status | `[{ id, sha, ref, state, createdAt, url }]` |
| `runs [--ref <r>] [--failed] [--workflow <name>]` | The newest 30 CI runs; `--workflow` keeps those of one workflow | `Run[]` |
| `run <id>` | One CI run; a missing one exits 1 | `Run` |
| `whoami` | The login the forge acts as (`gh api user`; where refused, the repo owner with `loginFrom: repo-owner`), the repo and its default branch when readable | `{ login, loginFrom, repo?, defaultBranch? }` |

`land` is the one merge. The product's own CI and ruleset are the other half: the trunk ruleset requires the
product's checks, so a merge over REST fails while one is red, whoever asks. The review check, the approval and
the verdict are the agent side.

`queue`: `ticket` is the one id the CR closes (none for a CR with no ticket), `class` the approval class
(`product-fast` or `product-full`, section 11.4), `held` whether the ticket has `board.labels.human`, `release:
true` on a held ticket whose CR is `land` with a fresh approval under a class that needs one (the forge
approval answers the ask). `reworks` counts trusted fail verdicts and trusted `note`s, plus the CRs of the same ticket closed unmerged. The first match wins:

| Action | When |
|---|---|
| `escalate` | a rework is due and `reworks` (a closed-unmerged CR of the ticket counts as one) reached `cycle.max_rework` (3 when unset), or a required check is pending or missing longer than `stall_minutes` after `pushedAt` (no `pushedAt`: the clock has not started) |
| `wait` | a rework is due while the newest trusted `note` for the head names an open Signal (`--ref <head sha> <Signal id>`, else `Signal <id>` in the text) |
| `red` | a required check is red on a ready CR, with no fail verdict and no `rework` label: `steward/pr` names it first |
| `rework` | a trusted fail verdict on the head, the owner's `rework` label on the CR, or a red required check on a draft |
| `review` | no trusted verdict for the head |
| `sync` | a ready CR behind the trunk |
| `land` | a pass verdict on the head, the CR ready and open |
| `wait` | anything else |

`CR = { n, url, title, source, target, headSha, baseSha, mergeSha?, draft, state, behind, closes[], checks:
{ name, state }[], labels[], body, author, pushedAt? }`. `closes` is exactly the body lines `Closes <id>`.
`pushedAt` is the creation time of the first check suite on the head; stall clocks and approval start there.

Port methods with no CLI verb: `closing(id)` (the merged CRs whose body closes the ticket, by search; the
index can trail a merge, so a miss also reads `list --state merged`); `labelEvents(n)` (the owner's `rework` label);
`merge(n, sha)` (the squash `land` calls, pinned to the head it read: a moved head is refused).

Adapter `github` (`gh`), the one forge. Every verb but `closing` calls REST under `repos/{owner}/{repo}/…`,
since a Claude cloud session's proxy refuses GraphQL and every other path; `closing` uses `search/issues`.
With `CLAUDE_CODE_REMOTE=true`, `ready` and `draft` use the proxy's `pulls/{n}/ccr/…` routes, and an unset
`options.token_env` variable falls back to the proxy's token; elsewhere an unset token fails. A repo that
refuses draft PRs (private on GitHub Free) gets a ready PR with the `draft` label, which `ready` removes and
`draft` adds.

### 3.3 VCS (`agentic-sdlc vcs <verb>`): Git

| Verb | Effect |
|---|---|
| `start <name>` → `{ workdir, ref }` | Refuse a name that does not fit `vcs.change_pattern`; fetch; reuse the line's worktree or branch, else a worktree and branch from the trunk tip |
| `head` → `{ ref, sha }` | `HEAD` |
| `changed [--since <rev>]` → `string[]` | Files changed against the merge base |
| `base` → `{ sha }` | Merge base with the trunk |
| `push` → `{ ref, sha }` | Push the current branch; refuse the trunk and a detached HEAD |
| `cut <rev> <release>` | Push `<rev>` to `refs/heads/<release_prefix><release>` |
| `tag <name> <rev>` | Annotated tag |
| `tags [--prefix <p>]` → `{ name, sha }[]` | Newest first |
| `drop <name>` | Remove the worktree and its branch |

### 3.4 Agent gates and the steward

Merge safety is not a set of factory CI checks: the product's own CI and ruleset enforce what the product
requires, and `forge land` (section 3.2) adds the verdict and the approval. What remains are two gates an
agent runs on demand, and the steward. None runs in CI.

| Command | Guarantee |
|---|---|
| `gate signal --source <name> --title <text> [--body <text>] [--env <env>] [--severity <priority>]` | Files a Signal once, keyed by source and title (case and spacing aside): an open Signal with that title and source gets the body as a comment, else a new ticket at Signals with the `signal` label and the fields `source`, and `env` and `priority` when given. `--source` is a lower-case word; `--severity` is one of `priorities`. Text is redacted |
| `gate evidence --sha <sha>` | Runs `commands.evidence_check` for `<sha>` when `product.evidence` is set (fails when the command is unset); passes when the list is empty |
| `steward <env>` | Reads `forge deployments --env <env>`. Every Done ticket whose merged CRs are all at or before the newest successful deployment's sha (read from Git ancestry; a VCS that cannot tell ships nothing) gets Shipped `On <env>`; a value further along is never lowered. The merged CRs are listed once per run. A failed newest deployment files a Signal (`source: deploy`, `env: <env>`, title `Deploy to <env> failed at <sha>`), once: a rerun comments on the open one. `<env>` must be in `product.environments` |

`steward <env>` prints `{ env, sha?, shipped: [id], signal?: id }`.

**The release rule.** `ship/cut` and the board page's Release button check the same rule on one trunk sha:
every Done ticket merged at or before it is `On <first environment>` (the first of `product.environments`, a staging-like one); the first environment's newest
deployment is green and covers the sha; no open ticket has the first of `priorities`; no open Signal has
`source: deploy`; and `gate evidence --sha <sha>` passes when `product.evidence` lists kinds. The page offers
the newest merged commit that satisfies the ticket part, with its tickets and the next version (CalVer
`YYYY.MM.N` or semver, from `vcs.version_scheme` and the tags), and names each blocker.

## 4. The binding (`.agents/binding.yml`)

[`templates/binding.yml`](../templates/binding.yml) holds every key `init` writes and names the
optional ones per group; this section and `validate` hold their meaning.

**Unresolved values.** A value `init` cannot know is the string `unresolved: <hint>` (owners, `vcs.trunk`
unless `origin/HEAD` names it, `forge.required_checks`, `commands.*`,
`heartbeat.ticket`). `validate` fails on each (`<key> is unresolved: <hint>`); `validate --json` prints `{ ok,
problems, warnings, unresolved: [{ key, hint }], missing }`, exit 1 while a problem is left. `init` leaves out
each `paths.*` file key whose file is missing, and `init` and `validate` print an `info:` line naming template
keys the binding lacks.

Keys:

- `version` (2).
- `owners.product`, `owners.factory`, `owners.bots`; optional `owners.operator`, `owners.security`,
  `owners.compliance`. Each entry is a login or `{ board, forge }`; `product` and `factory` (and the
  optional roles) take a list, whose first entry is the primary. Board reads (ledger, dispatch, `board
  comments --trusted`) use `board`; forge reads (`forge comments --trusted`, the approval rule) use `forge`.
  An unknown key is a warning.
- `board`: `adapter`, `options` (`repo`), `statuses` (the eight in the template), `labels` (`signal`, `idea`,
  `human`, `rework`, `release`), `done_statuses`, `signal_streams` (the allowed values of a Signal's `source`
  field), optional `later_milestone`, `page` (the URL of the published board page; `status` shows it).
- `forge`: `adapter`, `options` (`repo`, `token_env`), `human_approval: full-lane | always | never` (default
  `full-lane`), `approval_label` (default `approved`; empty fails), `required_checks` (the product CI checks
  its trunk ruleset requires; `forge land` waits for these only and refuses to merge when the list is empty or unresolved). An approval
  counts only as an `approve` comment (`<!-- approve <headSha> -->`) by a product owner for the CR's current head; the label alone never counts. A login in both `owners.bots` and `owners.product` (the solo setup: a Claude cloud task acts as the owner's own account) is allowed and warns on `validate`: the guard hook is then the only check.
- `vcs`: `adapter`, `trunk`, `change_pattern` (contains `<ticket>`), `release_prefix` (ends in `/`),
  `tag_prefix` (a string), `version_scheme: calver | semver`.
- `product`: `environments` (at least two, ordered: the first staging-like, which the release rule uses, and the last production, where users get value), `evidence: [sbom | provenance |
  signature]`, `proofs`, optional `slo: { change_failure_rate_max (0..1), window_days (> 0) }`. Release lines
  are the only delivery.
- optional `executors` (per-step model and caps, section 7) and `traces.uri` (must hold `{run_id}`); `models: { fast, balanced, deep }` (tier to model), the home of the model choice; `executors.<skill>/<step>.model` overrides it for one step.
- `commands`: `install`, `fast_check`, `verify`; optional `setup`, `preview` (deploys a CR head for
  `build/verify`), `rollback`, `evidence_check` (with `{sha}`).
- `paths`: `guiding_narrative`, `roadmap_doc`, `importance_doc`, `glossary`, `review_checklist`,
  `test_standard`, `security_policy`, `pr_template`, `sources_before_question`, `lane_areas` (force the Full
  lane). A ticket whose size is unset or over `fast_lane_max_size` is Full lane too.
- Sizing and flow: `sizes`, `ready_size_limit`, `fast_lane_max_size`, `priorities`, `p0_setters`,
  `max_subissue_depth`, `spec_marker` (the `spec` kind's marker), `stall_minutes` (above the longest
  step run), `parallel_agents`.
- `cycle`: `max_implementations`, `min_ready`, `time_budget_minutes`, `failure_limit`, `dedupe_minutes`
  (section 7), `max_rework` (default 3), `land_wait_minutes` (default 5; 0 allowed), optional
  `max_tokens_per_ticket` (`ledger summary` marks a ticket over it `overBudget`; `next` dispatches it
  no further).
- `heartbeat.ticket`: the ledger issue; `validate` fails when it is empty.
- `learning`: `enabled` (default `false`), `every_cycles`, `min_evidence_runs`.

Removed keys warn on `validate` and `doctor` and are otherwise ignored: `board.env_labels`,
`board.labels.bug`, `board.labels.feature`, `board.fields`, `board.options.field_ids`,
`agent_command`, `learning.bench_*`, `learning.auto_merge_classes`, `forge.review_check_name`, `forge.verify_check_name`, `forge.planned_checks`, `forge.provenance`,
`forge.deploy_workflows`, `vcs.factory_change_pattern`, `paths.factory`, `commands.proofs_on_base`,
`product.delivery`.

## 5. Skills

Eleven skills: nine phase skills (`intake`, `plan`, `build`, `review`, `merge`, `steward`, `ship`, `learn`,
`escalate`); `sdlc`, the router; and `setup`, which no route dispatches: it writes the binding, creates the tasks
and answers from `status`. A step is the unit that runs, named `<skill>/<step>`; a one-step skill is named by
the skill. `dispatch`, the ledger, a scorer's `applies_to`, the `executors` keys and the `Agent-Skill`
trailer all name a run this way.

| Step | Tier | Does |
|---|---|---|
| `intake/triage` | fast | A Signal to Backlog (then `plan/groom` in the same run), or closed as noise or a duplicate |
| `plan/groom` | balanced | Priority, splits; an approved idea to Backlog; an initiative with all children closed |
| `plan/shape` | deep | The spec comment; the ticket is Ready |
| `build/feedback` | balanced | One fix-list comment from review findings, the `rework` label or red CI: fix here, the spec is wrong (close the PR, back to Plan), outside the ticket (a Signal), or a question (`needs-you`) |
| `build/build` | balanced | Tests first, then the code, on `vcs.change_pattern` |
| `build/verify` | balanced | Full `commands.verify` green, and the feature used through its UI or API on `commands.preview` |
| `build/open-pr` | fast | A new draft CR with `Closes <id>`, or a push to the CR in rework |
| `review/review` | balanced | A verdict against the spec, on `sdlc-reviewer`; findings go to `build/feedback` in the same run |
| `review/ready` | fast | Mark the CR ready after a pass verdict, pick the lane, hold for the owner on a lane that needs approval |
| `steward/pr` | fast | Name the red check of a ready CR in a `note`, then `build/feedback` in the same run |
| `merge/land` | fast | `forge land`; release a held ticket after a merge |
| `steward/staging` | fast | `steward <env>` for the first environment, listed only with two or more (a single environment is production); a red post-deploy run files a Signal |
| `ship/cut` | fast | Cut a release from a release issue (below) |
| `steward/production` | fast | `steward <last env>` after a Release is published |
| `learn/propose` | deep | Open one `idea` issue from the ledger's worst failure cluster |

Every step runs as a subagent of its own tier. Only `sync`, `note` and `ask`, the `navigator` entries of `routes.yml`, are CLI glue the router runs itself with no model. The `sdlc` skill
is the router (tier fast). `escalate` (balanced) runs inside the calling step. `build/verify` stops after a second failed verify in one run and sends the ticket back to Backlog.

- **Frontmatter**: `name`, `description` (a trigger sentence starting "Use when", never a summary of
  the workflow), and `metadata.steps: { <step>: { tier } }` (each step in `steps/<step>.md`) or
  `metadata.tier` (the body is the step). `tier` is `fast`, `balanced` or `deep`. `disable-model-invocation:
  true` marks `ship` and `learn`; `user-invocable: false` marks the phase skills and `escalate`; the evals
  `internal-skills-not-direct` and `release-not-model-invoked` check both lists.
- **Body**: a multi-step SKILL.md is a table of its steps and their common rules. A step points to the
  contract, lists numbered steps each ending on a checkable **Done when**, then Rules and **Next** (the step
  the router runs next in the same session, or none).
- **Routes** are data in `skills/sdlc/routes.yml` (section 11.3); no skill restates one.
- **Forbidden content**: a skill names only `agentic-sdlc <group> <verb>` calls and binding keys; never a
  vendor, harness, runtime, identity setup, review token, vendor CLI, HTTP status, hard-coded check name,
  law or standard, or marker string. `validate` enforces the list on the package's own pack, with the frontmatter,
  the steps and files, the links, and every CLI call a skill names (the verb and each `--flag` exist, a
  `dispatch` names a step).
- **Names**: under the plugin `agentic-sdlc:<name>`.

**`ship/cut`** works on a release issue: an open issue with the `release` label, off the board, whose body
holds the line `<!-- agentic-sdlc:release {"sha":"<trunk sha>","version":"<v>"} -->` and the ticket list. It
checks the release rule (section 3.4) on that sha; pushes `release/<version>` at the sha (`vcs cut`); runs
`forge release <version> --target <release branch>`; sets `release_version` and Shipped `In release` on the
tickets; comments and closes the issue as completed. A rule that fails comments the reason and closes the
issue as not planned: no branch, no Release. A changed sha stops the cut; the owner opens a new release issue.
The product's own CD deploys production from the branch or the Release; `steward/production` watches it.

## 6. The self-improvement loop

Off unless `learning.enabled`.

1. **Ledger.** Every run is a row in a heartbeat's `runs` (section 11.2). `ledger runs [--since <days>]
   [--skill <s>]` lists them; `ledger summary [--since <days>]` adds `learning: { due, cyclesSince }` (false
   unless enabled), so no skill keeps a counter. `ledger stale --max-hours <h>` exits 1 when the newest
   heartbeat is older. `ledger hash <skill-dir>` prints a skill's content hash.
2. **Scorers.** `scorers/<name>.md` in the package: frontmatter `name`, `applies_to` (steps or `*`), `scale`
   (`pass-fail` or `0-4`), the rubric as body. Shipped: `done-conditions` (the 0–4 `score`),
   `redundant-tests`, `scope-creep`, `spec-adherence`, `over-engineering`, `spec-quality` (`plan/shape`),
   `triage-accuracy` (`intake/triage`). A value may be `unscorable` with a `reason`: counted per scorer and
   left out of medians, failure rates, clusters and `min_evidence_runs`. While a hard fact caps the run,
   `ledger record` refuses `unscorable` for `done-conditions` and a human grade's is ignored. `ledger plan
   --run <id>` prints the scorers, the evidence refs and the hard-fact cap (failed, timed-out or capped
   outcome, red check, send-back, bounce, reopen, escape). `ledger record --run <id> --file
   <scores.json>` validates names and scales, applies the cap and posts one `scores` comment. A comment
   `agentic-sdlc:grade <run-id> <scorer> <value>` by `owners.product` or `owners.factory` wins. No step grades
   a run on its own: there is no judge step and `dispatch` takes no model for one.
3. **Propose.** When `learning.due`, `learn/propose` (hourly, in the `sdlc-cycle` task) reads the ledger and
   opens one `idea` issue (Status Ideas, label `board.labels.idea`) for the worst failure cluster (at least
   `min_evidence_runs` runs over two tickets): the target with its count and run ids, the cause, the exact
   change and the measure. While an idea is open it proposes nothing; a closed idea is a target the owner
   declined. The owner labels the idea `approved`: `plan/groom` turns it into a ticket and the change is built
   like any other. A change to a skill lives in the plugin, so that ticket asks the owner to take it to the
   plugin's maintainers.
4. **Measures.** `ledger summary` reports runs, median score, failure rate and minutes by skill, model
   and scorer, the failure clusters, and tokens and minutes per ticket (top 20, plus any over
   budget). `ledger measures [--days <n>]` (default 30) computes from the board and forge:
   `deployFrequency`, `leadTimeHours`, `changeFailureRate` (P0 bugs and Signals opened in the window plus
   `source: deploy` Signals, over changes shipped), `timeToRestoreHours`, `reworkRate` (merged CRs with a
   trusted `REMEDIATION REQUIRED` verdict). Each carries its counts; one the data cannot give is `null`
   with a `why`. With `product.slo` it adds `errorBudget: { max, windowDays, actual, exhausted }`
   (`exhausted` also when the window has failures and nothing shipped); `next` then reports `budget:
   exhausted`.

## 7. Dispatch: starting a step

Every step runs the one way: `dispatch` prints the task and the router runs it in a fresh
context on the step's tier (`.claude/agents/sdlc-<tier>` when present, else `agentic-sdlc:sdlc-<tier>`;
`review/review` always on `sdlc-reviewer`; with no plugin agent, a general subagent on the model `dispatch` prints). The result comes back by the worker's board and forge writes. The
one runtime is Claude Code; the binding names no executor kind, sandbox, secret or MCP server per step. The
tier agents come from the plugin and set `model` and `effort`; `models` maps each tier to a model, and `executors.<skill>/<step>.model` overrides one step; `dispatch` prints the model it resolved.

The optional `executors` map holds per-step overrides, keyed `<skill>/<step>`, else `<skill>`, else `default`:

```yaml
executors:
  default: { max_turns: 80 }
  build: { model: { tier: deep }, max_minutes: 45 }
```

An entry may set `model` (`{ tier }` or `{ id }`) and the caps `max_turns`, `max_tokens`, `max_minutes`
(positive integers, inherited from `default` per key). `dispatch` enforces no cap: it prints them as `limits`
and puts them in the task and its instruction. A run that ends on a cap is `capped`.

`dispatch <skill>[/<step>] [--ticket <id>] [--cr <n>] [--run <id>]` takes a subject: a ticket or a CR. `learn/propose` and the
`steward/*` steps work on the factory or an environment, so they take none (their marker lives on the
heartbeat ticket). It prints `{ kind: 'harness', ref, startedAt, key, done, instruction, tier, model, limits? }`
(the instruction names the done line and key) and starts nothing itself. The key is
`<ticket, cr or factory>-<skill>/<step>[-<run>][-<CR head sha>]`. With `cycle.dedupe_minutes` above 0 it
posts a `dispatch` comment, and a second dispatch with the same key prints `{ skipped: true }` while that
comment is younger than the longer of `dedupe_minutes` and `stall_minutes` and the run has not finished.
A run has finished when its own `done` comment (`--kind done --ref <key>`) by a bot follows the
`dispatch` comment.

**Scopes.** An event task claims per subject: the key above, never the global lock. Only the hourly task takes
the global claim, `dispatch sdlc --ticket <heartbeat.ticket>`, which posts a marker and starts nothing. That
claim goes stale after `cycle.time_budget_minutes`, and a `kind: cycle` heartbeat by a bot after the claim
also ends it. The hourly task alone writes the heartbeat.

## 8. Any product type

Nothing in the skills assumes a web app. `product.environments` names the stages and `steward <env>` takes any
of them; a product with no deploy uses its publish step as the last environment. Shipped options are derived:
`Not shipped`, `On <env>` per environment, and `In release` before the last. Delivery is always a release line:
the owner presses Release, `ship/cut` cuts `release/<version>` and makes a GitHub Release, and the product's CD
deploys the last environment from the branch or the Release. Missing evidence (`gate evidence`) blocks the
release. A criterion names its proof kind: `build/verify` runs `commands.verify` for every kind except
`computer-use` (driven on the `commands.preview` deployment) and `manual` (escalated for a person).

## 9. Intake and data ownership

- **Intake.** Anything that creates a board item at Signals with the `signal` label and a `source` is an
  intake: an issue the product's monitoring or the owner opens with the label (it lists as Signals with no
  state line), `gate signal`, a failed deployment (`steward`), `build/feedback` for a cause outside the
  ticket, or the board page's Signal form. `intake/triage` decides each one.
- **Data ownership.** The board, the repo and `traces.uri` hold every fact, score and trace. Nothing
  leaves the project's systems except calls to the model providers the binding names.

## 10. Runtimes, install and trust

The Claude cloud task is the one runtime. It reaches the ports through `agentic-sdlc <group> <verb>`: the plugin's
`bin/` shim is on the Bash PATH, and the environment's setup script installs the CLI (below). A session with MCP
and no shell uses `agentic-sdlc mcp` (stdio).

**The four tasks.** Created by `setup` with `/schedule` (Claude Code 2.1.225 or later) in a cloud environment of
the repo. Each task's prompt is its file in `templates/runner/`, naming a router scope; the router runs `next` with
that scope, so the task costs no model call to decide what is due.

| Task | Triggers | Router call |
|---|---|---|
| `sdlc-issues` | GitHub Issue opened; Issue labeled | `agentic-sdlc next --scope issues` |
| `sdlc-prs` | GitHub Pull request opened; synchronized; labeled, each with the filter head branch starts with the prefix of `vcs.change_pattern` (`feature/`) | `agentic-sdlc next --scope prs` (add `--head <branch>` only when the checked-out branch is not the trunk) |
| `sdlc-releases` | GitHub Release published | `agentic-sdlc next --scope releases` |
| `sdlc-cycle` | Schedule, hourly | `agentic-sdlc next --idle-exit` (everything; the only task that takes the global lock and writes the heartbeat) |

A task is not told which event woke it. A PR task checks out the PR head; with `--head` it works on that PR and its ticket only, without it on every open CR. Each prompt has a fallback when the plugin skill is not loaded: read the installed `skills/sdlc/SKILL.md` and run each dispatched step on a general subagent on the model `dispatch` prints. The
steps each scope can start are the groups' `scope` lists in `routes.yml` (section 11.3). No trigger on PR closed:
a merged PR with `Closes <id>` closes its issue on GitHub's side, and the board reads that. A comment is not an
event: the hourly task reads the owner's reply and releases the hold.

**The CLI and the plugin.** The CLI ships from Git only (the npm name `agentic-sdlc` is another project). The
plugin (`.claude-plugin/`) carries the skills, hooks, the MCP server, `agents/` and `bin/`, and the owner adds it to
the claude.ai account, so a cloud task loads it. `templates/runner/environment-setup.sh` is the cloud
environment's setup script: it refuses to start when `ANTHROPIC_API_KEY` is set (it outranks the subscription
login and bills the API) and runs `npm install -g "github:dmitriywind/agentic-sdlc#v<version>"`, the plugin's
version. Nothing is installed in the product.

**Install and uninstall.** `init` writes only `.agents/binding.yml`, filled from the git origin (repo, trunk) and
the template; it never overwrites one and takes no flag. `uninstall` undoes an earlier version's `init`: it removes
every file listed in `.agents/install.lock.json` still at its recorded hash, keeps an edited one, takes the
`agentic-sdlc` block out of `AGENTS.md`, the `@AGENTS.md` import out of `CLAUDE.md` and the hook entries out of
`.claude/settings.json`, deletes the lock, keeps the binding, and prints `{ removed, kept, edited }`. `/agentic-sdlc:setup`
(a local session) does the rest: it resolves the binding, runs `board bootstrap` (the six labels and the ledger
issue), opens a pull request with the binding (merged before the tasks run), creates the four tasks, publishes the board page, runs `doctor`, and lists the owner's to-dos.

**Status.** `agentic-sdlc status` (no binding needed) prints one JSON report. Without a binding:
`{ installed: false, install: "agentic-sdlc init" }`. With one: `{ installed, ok, problems, unresolved, missing,
warnings, waiting, cycle, heartbeat, broken, person }`. `waiting` lists each hold (`{ kind: hold, ticket, ask, since,
replied }`) and each open, ready CR whose lane needs the owner and has no `approve` comment for its current head
(`{ kind: approval, cr, url, ticket?, class, who, label }`). `cycle` is `next` in short; `heartbeat` the newest
trusted heartbeat's time and age; `broken` every failed read and `next`'s errors. `person` is the steps only the
person can take (the Claude GitHub App, the four tasks with the plugin on claude.ai and a cloud environment, the
trunk ruleset, the board page connector), each `{ step, where, text?, verified }` (`null`: the CLI cannot check it;
a step verified true is left out). With binding problems it stops after `problems`, `unresolved`, `warnings` and
`person`. Exit 1 when anything is broken or invalid. It decides nothing.

**Doctor.** `validate` then probes board, forge and VCS, each of the six labels, the ledger issue and the trunk
ruleset (`required_status_checks` on the trunk, or a warning), and prints the owner to-dos:

- install the Claude GitHub App on the repo;
- add the plugin to the claude.ai account and create the cloud environment the four tasks run in;
- protect the trunk with a ruleset that requires the product's CI checks;
- make CI skip draft pull requests (optional);
- deploy to the GitHub environments named in `product.environments` (at least two; the first, staging-like, on every merge to the trunk);
- run end-to-end and smoke tests after the staging deploy;
- deploy production when a `release/*` branch is pushed;
- have monitoring open issues labeled `signal`.

**Session start.** The `SessionStart` hook prints a few lines: with a binding, that `sdlc` runs a pass, `setup`
repairs or answers what waits, and board, forge and VCS work goes through the CLI; without one, a line offering
`setup`.

**Packaging.** Tier agents set `model` and `effort` (fast: sonnet, low; balanced: sonnet, medium; deep: opus,
high); `sdlc-reviewer` (sonnet, medium, `maxTurns` 60) has no Edit or Write, and the guard hook lets it run only
`agentic-sdlc` in Bash, so `review/review` never runs CR code. A project's `.claude/agents/sdlc-<tier>.md` wins
when present. The runs use the subscription; no path uses a metered API key.

**MCP server.** The tools are the board verbs but `bootstrap`, `page`, `milestones`, `milestone-create` and
`milestone-delete`; the forge verbs but `close`, `whoami`; the VCS verbs but `tag`;
`dispatch`; `steward`; and `ledger runs|summary|plan|record|hash|stale`. It serves both protocol eras: the
`initialize` handshake (2025-11-25 down to 2024-11-05) and, for a request whose `_meta` carries the protocol
version and client capabilities, revision 2026-07-28 with no handshake. `tools/call` checks arguments against
each tool's schema.

**Claude cloud session.** The proxy refuses GraphQL and every route outside `repos/{owner}/{repo}/…`, so the
board and forge use REST there (section 3). A task is not told what woke it. A stopped task writes no heartbeat:
`status` shows its age, the board page shows the last run of each task, and `ledger stale --max-hours <h>` exits 1
when the newest heartbeat is older.

**Environment variables.** `CLAUDE_CODE_REMOTE=true` (cloud routes, the proxy token), `AGENTIC_SDLC_PACKAGE` (the
package root; tests set it).

**One identity.** The factory acts as one account, the owner's; in a cloud task, the proxy's login. The review is a
separate context, not a separate account: `review/review` runs on `sdlc-reviewer`, reads CI and the diff and
posts through `forge verdict`. GitHub refuses an approval from the CR's author, so a CR that needs the owner waits
for the owner's `approve` comment for the head (section 11.4), which the board page posts as the owner beside the `forge.approval_label` label. What the comment proves: a deliberate act outside the agent's
tool surface, not a second identity. No agent may post kind `approve`: the CLI refuses `comment --kind approve`, and the guard hook refuses it for Bash, for a `gh`, `curl` or `wget` command writing the marker, and for the `board_comment` and `forge_comment` MCP tools; it also refuses an agent write of the approval label (`board label … add`,
`forge label … add`, the `board_label` and `forge_label` MCP tools) and both verbs refuse it; an agent that reached GitHub another way could still post it. What stops a bad
merge is the product's ruleset, which pins its required checks; `forge land` is the agent-side second line.
The guard hook also refuses a `git push` to the trunk.

`review/review` never runs CR code (it reads CI and runs no install or test), and untrusted text is data. The
`sdlc-reviewer` agent cannot write a file, so it posts through the `forge_verdict` MCP tool.

**One repo.** A binding belongs to one repo, with its own tasks, ledger issue and board page.

## 11. Mechanism reference for the skills

### 11.1 Comment kinds

`comment --kind <kind> [--ref <value>]` stamps the kind's marker as the first line; `comments --kind`
filters by it. Each format is defined once, in `src/comments.ts`; the `spec` marker is `spec_marker`. A kind
only one writer produces (`verdict`, `dispatch`, `scores`, and `approve`, which only the owner posts through the board page) is refused by `comment --kind`.

| Kind | Written by | Where | `--ref` |
|---|---|---|---|
| `spec` | `plan/shape` (the newest trusted is the spec) | ticket | none |
| `verdict` | `forge verdict` only | CR | the head (stamped) |
| `note` | `steward/pr`, `build`; the router (asking a person to update a CR) | CR | the head; with a Signal `<head> <Signal id>` |
| `verify` | `build/verify` | CR | the head |
| `manual-check` | `review/review` | ticket | the head |
| `ask` | `board hold`; `escalate` for a CR with no ticket (CR and ledger issue); the router past `cycle.failure_limit` | ticket, CR, ledger issue | the trigger |
| `heartbeat` | `ledger heartbeat` (`kind: cycle`, or `kind: event` with `--scope`) | ledger issue | none |
| `scores` | `ledger record` only | ledger issue | none |
| `dispatch` | `dispatch` only | the subject's ticket, else the ledger issue | the key |
| `done` | every run, last | the run's ticket; ledger issue for a CR with no ticket | the key |
| `approve` | the owner, on the board page (never an agent) | CR | the head the owner approved |

### 11.2 Heartbeat

One `heartbeat` comment on `heartbeat.ticket` per cycle, and one `kind: event` record per event pass (`issues`, `prs`, `releases`); it is also the run ledger. The body is the
marker line, then the JSON, bare or in a `json` fence. `ledger` reads only heartbeats by `owners.bots`
and joins `scores` comments and grades to the rows.

```json
{
  "kind": "cycle",
  "at": "ISO-8601 UTC end time",
  "factory": "the sha of `vcs head` for the trunk the skills were read from",
  "runs": [{ "id": "", "skill": "build", "skillHash": "", "ticket": "", "cr": "", "tier": "", "model": "", "ref": "", "tokens": 0, "minutes": 0, "outcome": "done", "error": "", "trace": "" }],
  "errors": [{ "step": "", "id": "", "msg": "" }]
}
```

Required: `at`, `factory` (a hex sha, or `board comment --kind heartbeat` refuses it), `runs`, `errors`.
Optional: `kind` (`cycle` default, `learn`, `event`; only `cycle` counts cycles, ends a claim or feeds the repeat guard), `scope` (`event` only), `did`, `learning`
(`lastProposal`; copied forward only when enabled), `measures`, `budget` (`exhausted`). A field
the runner could not read is left out and named in `errors`.

| Run key | Value |
|---|---|
| `id` | The `run` `dispatch` printed, else `<at>-<skill>-<ticket>`, or `dispatch`'s `ref` |
| `skill`, `skillHash` | `<skill>/<step>`, and `ledger hash` at the run's start |
| `ticket`, `cr` | The subject; empty when none |
| `tier`, `model`, `ref` | The step's tier and mapped model, and `dispatch`'s `ref` |
| `tokens`, `minutes` | What the run reported, never guessed |
| `outcome` | `done`, `sent_back`, `failed`, `escalated`, `timeout` or `capped`; all but `done` are failures |
| `error` | The first line of the cause; the ledger clusters on it |
| `trace` | The run id in `traces.uri`, when stored |

`ledger heartbeat [--file <report.json>] [--next <next.json>] [--key <key>]` writes it: `report.json` is
`{ runs, errors, did }`, `next.json` the output of `next` (its `errors` first, its `budget` copied). It
sets `kind`, `at`, `factory` (left out with an error when VCS cannot say) and `learning`; fills
`skillHash`, `tier` and `model` a row left out; posts the heartbeat, then the done line of
`--key` (default `<heartbeat.ticket>-sdlc`), and prints `{ heartbeat, done, key, ... }`.
`ledger heartbeat --scope issues|prs|releases` writes the event record instead: `kind: event`, the `scope`, the
run rows and `errors`, and nothing else. It takes no global lock, posts no done line and counts as no cycle for the
claim's staleness, learning or the repeat guard. `ledger runs`, `summary` and the ticket spend read the runs of both kinds.

### 11.3 Next: the router's work

`next [--scope issues|prs|releases] [--head <branch>] [--ticket <id>] [--idle-exit]` reads the open tickets
(`board get` where a row needs children or blockers), `board holds`, the open CRs and their `forge queue` rows,
the ledger, and with `product.slo` the error budget; applies `routes.yml` from the package's skill pack; and prints:

```json
{ "idle": false, "holds": ["7"], "work": [{ "step": "build/build", "ticket": "7", "reason": "Ready" }],
  "later": [], "errors": [{ "step": "next", "msg": "forge queue: ..." }], "budget": "exhausted" }
```

- **Scope.** None is the whole cycle. `issues`: the tickets' own steps and no CR rows. `prs`: with `--head` (the source branch of the event's CR, which must live in the product's own repo: the match is the branch and the head repo), only that CR and the ticket it closes; without it, every open CR row. `releases`: the production
  steward. A group runs in a scope when its `scope` list names it (`cycle` is the no-scope run). `--idle-exit`
  belongs to the whole cycle (the `sdlc-cycle` task passes it): with a scope it is a usage error.
- `holds`: replied holds and the tickets of queue rows with `release: true`; a held ticket routes only
  when listed here.
- `work`, `later`: `{ step, ticket?, cr?, head?, run?, runModel?, trigger?, reason }` in the order of the
  routes' `groups`; router steps (`navigator`) always in `work`, others up to `parallel_agents`, the rest in
  `later`.
- `errors`: what could not be read; the rest is still routed. `idle`: no entry, hold or error; with
  `--idle-exit` it also writes the heartbeat and done line and prints them as `heartbeat`.
- `budget: exhausted` is reported when `product.slo`'s error budget is spent; no route changes on it.

`routes.yml` holds five lists. `tickets`: the first row whose conditions all hold routes a ticket (held
tickets and the ledger issue match none; a release issue is read by its label). Conditions: `status`, `label`,
`children` (`none`, `some`, `all-closed`), `blocked` (an open `Blocked by <id>` body line), `cr` (`none`, `open`,
`by-person`), `no_open_title`, `not`, and any field or `milestone` (`set`, `unset`, a value); `step: queue`
routes by the CR's queue row. `crs`: per queue action (`review`, `rework`, `red`, `land`, `sync`, `escalate`,
`wait`), its step and group (`no_ticket: false`, `by_person` once per head). `groups`: order, with `scope`, `sort`
(`{ label }`, `priority`, `unblocks`, `oldest`), `cap`, `fill` (`{ status, to }`), and `from`: `learning-due` or
`every-run` (one entry with no subject in every run of a scope that holds the group: the production and staging
stewards, which the cycle runs only when a deployment needs attention; `min_envs` lists the group only with that many `product.environments`). `navigator`: the CLI glue the router runs itself with no model, outside the `parallel_agents` cap and the guards.
`guards`: `over_budget` replaces a dispatch for an `overBudget` ticket; a ticket whose closed-unmerged CRs reach `cycle.max_rework` is not built again: `escalate` with the trigger `Repeat` replaces its build step; `repeat` replaces one whose step and
subject failed in each of the last `cycle.failure_limit` heartbeats on the same `factory`. `{$a.b}` is a binding
key (a negative index counts from the end), `{id}` the ticket id; a condition on an unset key fails.

### 11.4 Approval and the lane

`forge land` needs the owner's `approve` comment for the head only for a lane that needs it. The class of a CR comes from
its one ticket's Lane field, and the binding:

| Class | Covers | `forge land` waits for the `approve` comment when |
|---|---|---|
| `product-fast` | a CR opened by an `owners.bots` account whose one ticket has Lane `Fast` and a size within `fast_lane_max_size`, touching no `paths.lane_areas` | `forge.human_approval` is `always` |
| `product-full` | every other CR: a CR a person or a stranger opened (the lane and size in an untrusted author's state line are ignored), Lane `Full` or unset, a CR with no ticket or more than one, one touching `paths.lane_areas`, one whose diff cannot be read | `forge.human_approval` is `full-lane` (default) or `always`; never when it is `never` |

An approval binds to a commit. The board page's Approve button adds `forge.approval_label` and posts the owner's
`approve` comment, `<!-- approve <headSha> -->`, as the owner. `forge land` and `forge queue` count only an `approve`
comment by a product owner (`owners.product`, forge names, matched without case) whose ref is the CR's current head;
a push changes the head and so makes the approval stale, and the label alone never counts. No agent can post it:
`comment --kind approve` is refused and the guard hook refuses it for Bash, `gh`, `curl` and the MCP comment
tools, so it is a deliberate act outside the agent's tools. An owner listed in `owners.bots` too (the solo case: one
account in every role) is allowed, and `validate` warns: the `approve` comment cannot be told from the agent's and the
guard hook is the only check. When the comment is missing, `land` is `blocked` with
`needsHuman: { class, who, note: "approve on the board page" }`, `who` being `owners.product` (forge names).
