# 7. The binding
<!-- group: Reference -->

`.agents/binding.yml` holds every value of your project. It is the only file of agentic-sdlc in your product. `agentic-sdlc init` writes it from the template and never overwrites it. A value written `unresolved: <hint>` is a placeholder: `validate` reports it as a problem until you set it. `/agentic-sdlc:setup` fills what it can read from the project. Feature: [`binding/validate`](../../features/binding/validate.feature).

`version` is `2`. The adapters are `github-issues` (board), `github` (forge) and `git` (vcs).

## Owners

| Key | Default | Meaning |
|---|---|---|
| `owners.product` | unresolved | Product owners. They approve Full-lane changes, answer asks and are trusted. |
| `owners.factory` | unresolved | Factory owners. They receive asks the product owner does not. Required. |
| `owners.operator`, `owners.security`, `owners.compliance` | absent | Optional roles. They receive asks routed to them and are trusted. |
| `owners.bots` | unresolved list | The accounts the factory runs as. Trusted authors. Must not be empty. |

A role is a name, a `{board, forge}` pair of names, or a list of them.

## Board

| Key | Default | Meaning |
|---|---|---|
| `board.adapter` | `github-issues` | The board adapter. |
| `board.options.repo` | from `origin` | `owner/name`. Required. |
| `board.statuses` | Ideas, Signals, Backlog, Ready, In progress, In review, Done, Cancelled | All eight are required. |
| `board.labels` | `signal`, `idea`, `needs-you` (`human`), `rework`, `release` | The label names. Each is a string. |
| `board.done_statuses` | Done, Cancelled | Statuses that close an issue. |
| `board.signal_streams` | alert, feedback, owner, security, ci, deploy, maintenance, factory | The allowed `source` values of a Signal. |
| `board.later_milestone` | absent | The milestone for accepted nice-to-have work. Nothing shapes or builds it. |
| `board.page` | absent | The URL of the published board page. `status` shows it. |

## Forge

| Key | Default | Meaning |
|---|---|---|
| `forge.adapter` | `github` | The forge adapter. |
| `forge.options.repo` | from `origin` | `owner/name`. Optional. |
| `forge.options.token_env` | absent | The name of an env var that holds `GH_TOKEN`. Unset in a Claude cloud session, the session proxy is used. |
| `forge.human_approval` | `full-lane` | `full-lane`, `always` or `never`. Which changes need your approval. |
| `forge.approval_label` | `approved` | The label only you apply. Not empty. |
| `forge.required_checks` | unresolved | The check names the trunk ruleset requires. An empty list warns, and `forge land` merges nothing until it is set. |

## Vcs

| Key | Default | Meaning |
|---|---|---|
| `vcs.adapter` | `git` | The vcs adapter. |
| `vcs.trunk` | unresolved; `init` reads `origin/HEAD` | The trunk branch. |
| `vcs.change_pattern` | `feature/<ticket>-<name>` | The change line name. Must contain `<ticket>`. `vcs start` refuses other names. |
| `vcs.release_prefix` | `release/` | The release branch is this prefix plus the version. Must end with `/`. |
| `vcs.tag_prefix` | `v` | The prefix of a release tag. May be empty. |
| `vcs.version_scheme` | `calver` | `calver` (`YYYY.MM.N`) or `semver` (patch bump of the newest `x.y.z`). |

## Product

| Key | Default | Meaning |
|---|---|---|
| `product.environments` | `[staging, production]` | At least two, in order. The first is staging-like, the last is production. |
| `product.evidence` | `[]` | Evidence kinds a release needs: `sbom`, `provenance`, `signature`. Needs `commands.evidence_check`. |
| `product.proofs` | test, eval, visual, data-check, computer-use, manual | The allowed proof kinds of a criterion. |
| `product.slo` | absent | `{change_failure_rate_max: 0..1, window_days}`. When the error budget is spent, `next` reports `budget: exhausted`. |

## Models and limits

| Key | Default | Meaning |
|---|---|---|
| `models` | `{fast: haiku, balanced: sonnet, deep: opus}` | The model of each tier. All three are required. |
| `executors.<skill>[/<step>]` and `executors.default` | absent | Override one step, one skill or all: `model` (`tier` or `id`, exactly one) and `max_turns`, `max_tokens`, `max_minutes`. The most specific key wins. A key that names no step or skill warns. |
| `parallel_agents` | `3` | How many steps start at once. The rest wait for the next pass. |
| `stall_minutes` | `60` | How long a check or a run may take before the queue escalates. An unfinished claim makes a second start skip until a done line or this limit (a cycle: `cycle.time_budget_minutes`). Keep it above your longest step. |

## Commands and paths

| Key | Default | Meaning |
|---|---|---|
| `commands.install` | unresolved | Installs dependencies in a fresh checkout. |
| `commands.fast_check` | unresolved | A quick check before the draft change request. |
| `commands.verify` | unresolved | The full test command. |
| `commands.preview` | absent | Deploys a change head for a driven preview. |
| `commands.evidence_check` | absent | Exits 0 when evidence exists for `{sha}`. |
| `paths.guiding_narrative`, `roadmap_doc`, `importance_doc`, `glossary`, `review_checklist`, `test_standard`, `security_policy`, `pr_template` | `docs/narrative.md`, `docs/roadmap.md`, `AGENTS.md`, `GLOSSARY.md`, `docs/review-checklist.md`, `docs/test-standard.md`, `SECURITY.md`, `.github/pull_request_template.md` | Files the skills read. `init` deletes a key whose file is missing. A missing file warns. |
| `paths.sources_before_question` | `[docs/narrative.md, GLOSSARY.md]` | Files read before a step asks you. |
| `paths.lane_areas` | `[]` | Globs that force the Full lane. |

## Work rules

| Key | Default | Meaning |
|---|---|---|
| `sizes` | `[XS, S, M, L, XL]` | The ordered sizes. |
| `ready_size_limit` | `M` | The largest size that may be Ready. Must be in `sizes`. |
| `fast_lane_max_size` | `S` | The largest size in the Fast lane. Must be in `sizes`. |
| `priorities` | `[P0, High, Default, Low]` | The first blocks a release. |
| `p0_setters` | `[owner, intake/triage]` | Who may set the first priority. |
| `max_subissue_depth` | `1` | How deep sub-issues nest. A child that grows too large splits into siblings. |
| `spec_marker` | `spec.md` | The first line of a spec comment. |

## Cycle, ledger and learning

| Key | Default | Meaning |
|---|---|---|
| `cycle.max_implementations` | `1` | Tickets built per cycle. |
| `cycle.min_ready` | `2` | `plan/shape` fills Ready up to this. |
| `cycle.time_budget_minutes` | `45` | After this, a cycle starts nothing new. |
| `cycle.failure_limit` | `2` | A step that failed in this many cycles in a row on the same factory sha escalates. |
| `cycle.dedupe_minutes` | `10` | The claim window. `0` turns the claim off. |
| `cycle.max_rework` | `3` | At this many rework rounds a ticket escalates. |
| `cycle.land_wait_minutes` | `5` | How long `forge land` waits for green checks. |
| `cycle.max_tokens_per_ticket` | absent | A ticket over this escalates as `Money`. |
| `heartbeat.ticket` | unresolved | The ledger issue number. `board bootstrap` creates it. |
| `learning.enabled` | `false` | Whether `learn/propose` runs. |
| `learning.every_cycles` | `20` | Cycles between proposals. |
| `learning.min_evidence_runs` | `5` | The fewest runs in a failure cluster that `learn/propose` may target. |

## What `validate` reports

`agentic-sdlc validate` prints each `problem:` and `warn:` line on stderr, and `validate: ok` only when there is no problem. It exits 1 on any problem. `--json` prints `{ ok, problems, warnings, unresolved, missing }`. `doctor` runs it first.

Problems:

- The binding is empty, `version` is not `2`, or a required key is missing (`missing key: <k>`).
- A value is unresolved (`<key> is unresolved: <hint>`).
- `owners.factory` is missing, an owner role has the wrong shape, or `owners.bots` is empty.
- An adapter is not in the list, or an adapter option is missing or unknown.
- `board.statuses` lacks one of the eight, or a list key is not a list.
- `ready_size_limit` or `fast_lane_max_size` is not in `sizes`.
- A `models` tier is missing.
- `vcs.change_pattern` lacks `<ticket>`, or `vcs.release_prefix` is empty or does not end with `/`.
- `product.environments` has fewer than two entries, or `product.evidence`, `product.slo` or `product.proofs` is invalid.
- An `executors` entry is invalid, or a `cycle`, `forge` or `learning` value has the wrong type.
- `heartbeat.ticket` is empty.
- A skill text names a CLI verb or flag that does not exist, or a forbidden vendor command.

Warnings:

- An unknown `owners.<role>`, an empty `forge.required_checks`, or an unused `product.kind` or `board.milestone`.
- A solo identity: an `owners.bots` login is also a product owner.
- `heartbeat.ticket` is not an issue number, or `product.evidence` is set without `commands.evidence_check`.
- A file named in `paths` is missing, or an `executors` key names no step.
- `learning.budget_usd_per_week` is set (it is unused; `learning.enabled` turns learning on).
- A skill warning, printed as `skill <message>`.

A key from an earlier version warns `<key> was removed; delete it`. The removed keys are `board.env_labels`, `board.labels.bug`, `board.labels.feature`, `board.fields`, `board.options.field_ids`, `forge.review_check_name`, `forge.verify_check_name`, `forge.planned_checks`, `forge.provenance`, `forge.deploy_workflows`, `vcs.factory_change_pattern`, `paths.factory`, `forge.ci_workflow`, `paths.no_proof`, `commands.proofs_on_base`, `product.delivery`, `learning.judge_tier`, `learning.bench_size`, `learning.bench_min_cases`, `learning.bench_trials`, `learning.bench_budget`, `learning.auto_merge_classes`, `agent_command` and `traces`.
