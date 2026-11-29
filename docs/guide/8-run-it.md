# 8. Run it
<!-- group: Operate -->

What you do after the first run: watch it, upgrade it, and, if you want, let it learn. The commands run in a
Claude Code session with the plugin (it puts `agentic-sdlc` on the Bash path) or after `npm install -g
github:dmitriywind/agentic-sdlc#v<version>`.

## Watch it

```bash
agentic-sdlc status
agentic-sdlc ledger summary
agentic-sdlc ledger measures
```

`status` is the short answer: what waits on you, what the next hourly run does, the last heartbeat, what is
broken. `ledger summary` reads the heartbeats: runs, outcomes, tokens per ticket and the failures that
repeat ([the summary feature](../../features/ledger/summary.feature)). `ledger measures` prints deploy
frequency, lead time, change failure rate, time to restore and rework rate over 30 days
([the measures feature](../../features/ledger/measures.feature)); a measure the data cannot give is
`null` with a reason. The board page shows the same story on one screen.

Nothing of ours runs outside the tasks, so a stopped task is silent. Watch the age of the last heartbeat:
`status` and the board page show it, and `agentic-sdlc ledger stale --max-hours 3` exits 1 when no heartbeat
arrived in that time. It catches what stops silently: runs rejected at the subscription usage limit, a task
switched off, a run that shows Succeeded and did nothing.

Set `product.slo` (`change_failure_rate_max`, `window_days`) to give the factory an error budget. While
it is spent, `next` and the heartbeat say `budget: exhausted`.

## Upgrade

The plugin and the CLI move together. Update the plugin on your claude.ai account, and change the `<version>`
in the cloud environment's setup script (`templates/runner/environment-setup.sh`) to the same release. There is
nothing to upgrade in the product: no file of ours lives there. `agentic-sdlc validate` names the binding keys
the new template has and yours lacks, and no command rewrites `.agents/binding.yml`. Run `validate` and
`doctor` and watch one pass of each task.

## Learning (optional)

Off until you set `learning.enabled: true`. Then:

1. Every run is a row in a heartbeat. `ledger plan --run <id>` lists the scorers that apply and the evidence,
   and `ledger record --run <id> --file <scores.json>` stores one grade per scorer. Your own grade, a comment
   `agentic-sdlc:grade <run-id> <scorer> <value>`, wins. No step grades a run by itself.
2. Every `learning.every_cycles` hourly runs, `learn/propose` takes the worst failure that repeats in at least
   `learning.min_evidence_runs` runs and opens **one** issue with the `idea` label: the target with its count, the
   cause, the exact change and how to measure it.
3. You label the idea `approved`, or close it. `plan/groom` turns an approved idea into a ticket, and it is
   built like any other. A closed idea is a target you declined; it is not proposed again.
4. With `agent_command` set, the bench replays cases built from your merged tickets, and `bench compare` checks
   that a change does not lower the pass rate. With the defaults (20 cases, 3 trials) that is 60 replays per side,
   inside your subscription's limits; `learning.bench_budget` caps it.

The behaviour is in [the bench features](../../features/bench/) and
[the record feature](../../features/ledger/record.feature).

Next: [9. The parts](9-parts.md).
