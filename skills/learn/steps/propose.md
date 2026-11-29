# Propose an improvement

Follow the [contract](../../sdlc/references/contract.md). It is the only step that proposes a new rule,
and it opens an idea, never a change. Every stop ends with the done line (on `heartbeat.ticket`)
saying why nothing was proposed.

1. **Due.** `ledger summary`. Done when `learning.due` is true or the owner asked; otherwise write
   `learning: not due` and stop.
2. **Open ideas.** `board list --status Ideas --label <board.labels.idea>` and, for the ones the owner
   closed, `board list --label <board.labels.idea> --state all`. While an idea is open, propose
   nothing new. A closed one is a target the owner declined: do not propose it again. Done when no
   idea is open.
3. **Evidence.** `ledger summary --since 28`. Done when you hold the failure clusters (by normalised
   error, each with its run count and tickets), the stats per step and model, and the time and
   quality trends.
4. **Target.** The cluster with the most runs, at least `learning.min_evidence_runs`, with the same
   mistake on at least two tickets: "`<error>` N times across M tickets in `<step>`". A cost target
   counts too: a step whose cheaper tier may hold its pass rate. Skip a target the owner declined.
   Done when one target is named with its count and run ids, or `learning: no target` is written and
   you stop.
5. **Cause.** `ledger runs --skill <s> --since 28`; read the tickets, CR comments and verdicts of the
   evidence runs. Name the step, the binding value or the missing check that let the mistake
   through. A cause in the product is a Signal (`gate signal --source factory`), not an idea. Done
   when the cause is one sentence with links to at least two runs.
6. **Idea.** The smallest change that removes the cause: one skill sentence or one binding value, or
   one model move. Open it: `board create --title <t> --body-file <f> --status Ideas --label
   <board.labels.idea>`. The body holds the target with its count and run ids, the cause with links,
   the exact change (file, old, new), and the measure that shows it worked (what to count in
   `ledger summary` after `learning.min_evidence_runs` more runs). Done when the idea is open.

## Rules

- One idea per run; never bundle.
- A rule enters a skill only after the same mistake appears on two runs of two tickets. One run is a
  story, not evidence.
- The idea holds evidence and a measure: when the owner labels it `approved`, `plan/groom` turns it
  into a ticket. A binding or product doc change is built like any other ticket; a skill sentence
  lives in the plugin, so its ticket asks the owner to take it to the plugin's maintainers.

## Next

None.
