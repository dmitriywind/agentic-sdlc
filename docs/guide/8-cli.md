# 8. CLI and MCP
<!-- group: Reference -->

`agentic-sdlc [--root <dir>] [--version] <group> <verb> ...`. `--root` is a leading option only. Exit code 0 is success, 1 is a failure and 2 is a usage error. A verb that returns an object prints JSON. A verb that returns a string prints text. The binding loads on first use, and only for the groups that need it. Features: [`cli/options`](../../features/cli/options.feature), [`cli/dist`](../../features/cli/dist.feature).

A step calls these verbs and never a vendor CLI. `validate` checks that every verb and flag a skill names exists.

## board

The board is GitHub issues. An id is an issue number, and a status must be one of `board.statuses`.

| Verb | What it does | Output |
|---|---|---|
| `list [--status s]... [--label l] [--search text] [--state open\|all]` | Lists open items without bodies. `--state all` adds closed ones. Pull requests, release issues and the ledger issue are left out. | Array of items |
| `get <id>` | Reads one item with its body, children and parent | Item |
| `create --title --body-file --status [--label]... [--parent] [--milestone]` | Creates an item | Item |
| `move <id> <status> [--only-from s]` | Moves an item. `--only-from` refuses when the status differs. A done status closes the issue. | Item |
| `set <id> <field> <value>` or `--clear` | Sets a field: size, priority, lane, shipped, release_version, kind, source, env | Item |
| `label <id> add\|remove <label>` | Changes a label. Adding the approval label is refused. | Item |
| `assign <id> <user>` or `--none` | Assigns or clears the assignee | Item |
| `milestone <id> <name>` or `--clear` | Sets or clears the milestone | Item |
| `comment <id> --body-file f [--kind k [--ref r]]` | Posts a comment, stamped with the marker of its kind | `{id, url?}` |
| `comments <id> [--last n] [--kind k [--ref r] \| --marker text] [--author a]... [--trusted]` | Reads comments, newest first | Array |
| `hold <id> --kind trigger --body-file f` | Adds `needs-you`, then posts the ask | Item |
| `holds` | Lists held tickets with the trigger, the ask time and any reply | Array |
| `release <id>` | Removes `needs-you` | Item |
| `close <id> --reason completed\|not_planned` | Closes an item. `not_planned` reads as Cancelled. | Item |
| `child <parent> <child>` | Makes a sub-issue | Parent item |
| `bootstrap` | Creates the six labels and the ledger issue, migrates old labels into the state line | `{labels, migrated, heartbeat}` |
| `page --out <dir> [--connector <name>]` | Writes `index.html` and `board.json` for the board page | `{page, data, title, capabilities}` |

## forge

| Verb | What it does | Output |
|---|---|---|
| `open --source b --title t --body-file f [--draft]` | Opens a change request against the trunk | Change request |
| `view <n>` or `--sha <sha>` | Reads a change request with its checks, head and `closes` list | Change request |
| `diff <n>` | Reads the diff | Text |
| `list [--state open\|merged\|all] [--limit n] [--since iso] [--checks]` | Lists change requests. Checks are included only with `--checks`. | Array |
| `ready <n>`, `draft <n>`, `sync <n>`, `close <n>` | Marks ready, marks draft, brings the branch up to date, or closes | Change request |
| `label <n> add\|remove <label>` | Changes a label. Adding the approval label is refused. | `{n, op, label}` |
| `release <version> --target <branch>` | Creates the tag and the GitHub Release with generated notes | `{tag, url, id}` |
| `deployments --env e [--limit n]` | Lists the deployments of an environment | Array |
| `comment <n> --body-file f [--kind k [--ref r]]` | Posts a comment | `{id, url?}` |
| `comments <n> [...]` | Reads comments, with the same filters as `board comments` | Array |
| `verdict <n> --pass\|--fail --body-file f` | Publishes the verdict for the head. Exactly one flag. A body that contradicts it is refused. | `{verdict, comment}` |
| `land <n> [--wait m]` | Merges when the rules pass ([Trust and merge safety](6-merge-safety.md)) | `{state, blocking, needsHuman?}` |
| `queue` | Lists every open change request with its one next action | Array of rows |
| `runs [--ref r] [--failed] [--workflow w]` | Lists the newest 30 workflow runs | Array |
| `whoami` | Reads the login, the repo and the default branch | `{login, loginFrom, repo?, defaultBranch?}` |

The queue actions are `review`, `rework`, `red`, `land`, `sync`, `escalate` and `wait`. Features: [`forge/queue`](../../features/forge/queue.feature), [`forge/verdict`](../../features/forge/verdict.feature).

## vcs

| Verb | What it does | Output |
|---|---|---|
| `start <name>` | Starts a change line in a worktree under `.agents/work/<name>`. The name must fit `vcs.change_pattern`. | `{workdir, ref}` |
| `head` | Reads the current ref and sha | `{ref, sha}` |
| `push` | Pushes the change line. Refuses the trunk and a detached HEAD. | `{ref, sha}` |
| `cut <rev> <release>` | Pushes `<release_prefix><release>` at that commit | `{ref}` |

## gate

| Verb | What it does | Output |
|---|---|---|
| `gate signal --source s --title t [--body b] [--env e] [--severity p]` | Files a Signal, or comments on an open one with the same title and source. Text is redacted. | `{created, id}` or `{created: false, id, commented: true}` |
| `gate evidence --sha <sha>` | Checks the evidence `product.evidence` asks for, by running `commands.evidence_check` | `{ok, kinds, reason}` |

## steward

| Verb | What it does | Output |
|---|---|---|
| `steward <env>` | Reads the newest deployment of the environment. On `failure` or `error` it files one Signal per deployment. On `success` it sets Shipped to `On <env>` on every Done ticket merged at or before that commit. Shipped never goes down. | `{env, sha?, shipped[], signal?, unknown?, errors?}` |

## next

| Verb | What it does | Output |
|---|---|---|
| `next [--scope issues\|prs\|releases] [--head <branch>] [--ticket <id>] [--idle-exit]` | Says what is due: the steps to start now, the ones that wait, the holds to release and any errors. `--head` alone means scope `prs`. `--idle-exit` is for the cycle only: when nothing is due it writes the heartbeat. | `{idle, holds, work, later, errors, budget?}` |

Feature: [`cycle/next`](../../features/cycle/next.feature).

## dispatch

| Verb | What it does | Output |
|---|---|---|
| `dispatch <skill>[/<step>] --ticket <id> \| --cr <n> [--run <id>]` | Claims the run with a marker comment, resolves the step's tier and model, and prints how to start it. A recent unfinished claim returns `{skipped: true}`. | `{kind, startedAt, key, done, instruction, tier, model, limits?}` |
| `dispatch sdlc --ticket <heartbeat.ticket>` | Claims the whole cycle | `{kind: "claim", ...}` |

Without `--ticket` and `--cr` it is a usage error, except for `learn/propose`, `steward/staging` and `steward/production`. Features: [`dispatch/idempotency`](../../features/dispatch/idempotency.feature), [`dispatch/limits`](../../features/dispatch/limits.feature).

## ledger

| Verb | What it does | Output |
|---|---|---|
| `ledger runs [--since days] [--skill s]` | Lists the run rows | Array |
| `ledger summary [--since days]` | Totals by step, skill, model and scorer, failure clusters, tickets, and whether learning is due | Object |
| `ledger heartbeat [--scope issues\|prs\|releases] [--file report.json] [--next next.json] [--key k]` | Posts the run record on the ledger issue. The cycle also posts its done line. | Text |

## init, uninstall, validate, doctor, status

| Verb | What it does | Output |
|---|---|---|
| `init` | Writes `.agents/binding.yml` from the template and keeps an existing one. Sets the adapters, the repo and the trunk. Takes no arguments. | Log lines |
| `uninstall` | Removes the files an earlier version of `init` installed. Keeps the binding. | `{removed, kept, edited}` |
| `validate [--json]` | Checks the binding and the skill pack ([The binding](7-binding.md)) | Text, or JSON with `--json` |
| `doctor` | Runs `validate`, checks the trunk ruleset, probes the board and the forge, and lists your to-dos. Exits 1 on any `fail` line. | Text |
| `status` | The state for a person or a skill: what is installed, what is unresolved, what waits for you, the last cycle and your to-dos. Exits 1 on problems. | JSON |

`doctor` probes `board.list`, `forge.list`, `vcs.head`, each of the six labels and the ledger issue, and prints `ok` or `fail` for each. A trunk with no ruleset or branch protection is a warning. A ruleset with no required checks is a failure and exits 1. Features: [`install/doctor`](../../features/install/doctor.feature), [`cycle/status`](../../features/cycle/status.feature).

## mcp

`agentic-sdlc mcp` serves the verbs as MCP tools over stdio. The plugin starts it through `hooks/mcp.mjs`, which runs the project's `node_modules/agentic-sdlc` if present, else the plugin's own `dist/bin.js`. Tool names are `group_verb`. A `snake_case` argument becomes a `--kebab-case` flag, and `body` is sent as `--body-file`. Feature: [`mcp/tools`](../../features/mcp/tools.feature).

| Group | Tools |
|---|---|
| board (15) | `board_list`, `board_get`, `board_create`, `board_move`, `board_set`, `board_label`, `board_assign`, `board_milestone`, `board_comment`, `board_comments`, `board_hold`, `board_holds`, `board_release`, `board_close`, `board_child` |
| forge (17) | `forge_open`, `forge_view`, `forge_diff`, `forge_list`, `forge_ready`, `forge_draft`, `forge_sync`, `forge_close`, `forge_label`, `forge_release`, `forge_deployments`, `forge_comment`, `forge_comments`, `forge_verdict`, `forge_land`, `forge_queue`, `forge_runs` |
| vcs (4) | `vcs_start`, `vcs_head`, `vcs_push`, `vcs_cut` |
| other (4) | `dispatch`, `steward`, `ledger_runs`, `ledger_summary` |

Not exposed as tools: `board bootstrap`, `board page`, `forge whoami`, `next`, `gate`, `ledger heartbeat`, `status`, `init`, `validate` and `doctor`.

Read-only tools carry the read-only annotation. `board_close` and `forge_close` carry the destructive one.
