# 8. Run it
<!-- group: Operate -->

What you do after the first run: watch it, upgrade it, and, if you want, let it learn. The commands run in a
Claude Code session with the plugin (it puts `agentic-sdlc` on the Bash path) or after `npm install -g
github:dmitriywind/agentic-sdlc#v0.3.2` (the full tag of the release you want).

## Watch it

```bash
agentic-sdlc status
agentic-sdlc ledger summary
```

`status` is the short answer: what waits on you, what the next hourly run does, the last heartbeat, what is
broken. `ledger summary` reads the heartbeats: runs, outcomes, tokens per ticket and the failures that
repeat ([the summary feature](../../features/ledger/summary.feature)). The board page shows the same story on one screen.

Nothing of ours runs outside the tasks, so a stopped task is silent. Watch the age of the last heartbeat:
`agentic-sdlc status` and the board page show it. It catches what stops silently: runs rejected at the subscription usage limit, a task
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

1. Every run is a row in a heartbeat; `ledger runs` and `ledger summary` read them.
2. Every `learning.every_cycles` hourly runs, `learn/propose` takes the worst failure that repeats in at least
   `learning.min_evidence_runs` runs and opens **one** issue with the `idea` label: the target with its count, the
   cause, the exact change and how to measure it.
3. You label the idea `approved`, or close it. `plan/groom` turns an approved idea into a ticket, and it is
   built like any other. A closed idea is a target you declined; it is not proposed again.

The behaviour is in [the runs feature](../../features/ledger/runs.feature).

Next: [9. The parts](9-parts.md).
