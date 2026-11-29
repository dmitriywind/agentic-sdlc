# Triage a signal

Follow the [contract](../../sdlc/references/contract.md). Order: a `source: security` Signal first,
then a Signal from the last environment of `product.environments` (`env`), then the oldest. A signal
body has four parts: what, why, constraints, open questions; a missing part is written as "none".

1. **Read.** `board get <id>` and `board comments <id>` (an issue with the label `signal` and no state
   yet lists at Signals; a repeated CI or deploy signal is one ticket with comments). Done when you
   can state the claim, its `source` and its evidence. A person's issue has no `source`: `board set
   <id> source owner`.
2. **Security.** For a security report, or any signal that describes active exploitation, follow
   `paths.security_policy`: acknowledge once through the contact the report gives, and keep exploit
   detail and personal data out of every ticket. A reporting duty with a deadline in that policy is
   escalated (Legal) at once, naming the deadline. Done when acknowledged, or noted that no contact
   was given, and any deadline is escalated.
3. **Still real.** For a deploy-failure Signal, first read the failed run (`forge runs --failed`) and
   the deployments (`forge deployments --env <env>`) and name the cause; change nothing. Then check
   the cause against the trunk tip and the changes since the reported build. Done when you name the
   file read or the change that already fixed it.
4. **Duplicate.** `board list --search "<keywords>"`. Done when you name the first ticket or write
   "none".
5. **Decide.** Exactly one, the reason in the done line:
   - Backlog (accept): `board move <id> Backlog --only-from Signals`, `board label <id> remove
     <board.labels.signal>`, `board set <id> kind <bug|feature>`, the Priority (`board set <id>
     priority <p>`), and the earliest open milestone unless the signal says otherwise.
   - Cancelled (duplicate, already fixed with the change named, or noise): the evidence stays;
     `board close <id> --reason not_planned`.
   - Snooze (plausible but unbacked, or not now): accept to Backlog as above and set its milestone to
     `board.later_milestone`. A signal never moves to Ideas.
   A request asking "why can't I do X" means X is wanted. Done when the board shows the new Status.

## Rules

- Only the redacted evidence bundle enters a ticket: never raw logs, user rows, tokens or addresses.
- P0 only with evidence of impact in the last environment. Then escalate (P0), naming the
  mitigation that needs no code change (turning off the change's flag, or the product's own
  rollback) for a person to run first. A P0 ticket's criteria include a regression case and a
  blameless postmortem comment (timeline, cause, how it was detected, what would have caught it
  earlier, follow-up tickets).
- A `source: maintenance` item (a dependency update, an advisory, an end of life, an expiry) is P0
  only with evidence of exploitation or impact; an advisory with no fix yet is escalated.
- A security report is filed by hand by this step.
- Escalate when the evidence cannot be redacted or real cannot be told from noise.

## Next

On Backlog: `plan/groom` on the same ticket. Otherwise none.
