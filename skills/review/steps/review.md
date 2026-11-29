# Review a change request

Follow the [contract](../../sdlc/references/contract.md). A CR with no ticket (a dependency update)
has no spec: step 1 skips the ticket, and step 2 grades the CR's stated target, cause and proof.
The CR is a draft: CI has not run yet, and this step never reads it.

1. **Read.** `forge view <n>` and `forge diff <n>`; the ticket and its spec (`board comments <id>
   --kind spec --last 1 --trusted`). Done when you hold the head and every criterion, and `closes`
   lists exactly the change line's ticket.
2. **Criteria.** Grade each criterion DONE, PARTIAL, NOT DONE or DEVIATED, with `path:line` or a
   named proof. A criterion without proof is a finding.
   - `computer-use`: grade the newest `verify` comment for this head by a bot (`forge comments <n>
     --kind verify --author <each owners.bots entry>`). With none for this head, the criterion is
     NOT DONE.
   - `manual`: DONE only when the owner it names confirms it for this head on the ticket (`board
     comments <id> --author <each entry of that role>`). Otherwise,
     unless `board comments <id> --kind manual-check --last 1 --trusted` already asks for this
     head, post one `board comment <id> --kind manual-check --ref <head sha>` naming each such
     criterion and its owner; the criterion is PENDING.
   - A PENDING criterion is not a finding: stop with no verdict, and say so in the done line. Past
     its wait in the contract, escalate as the Waits table says.
   Done when every criterion has a grade, or the run stopped on a pending one.
3. **Standards.** Apply `paths.review_checklist` (when the file exists), `paths.test_standard` and the
   rules for the changed paths. Before calling a finding one defect or three, form an independent
   read from the raw facts. Done when each rule has a line: clear, or breached with `path:line`.
4. **Hunt.** One line per over-engineering finding: `path:line`, a tag, what to cut, what replaces
   it. Tags: `delete:` dead code or a speculative feature; `stdlib:` reinvented standard library;
   `native:` what the platform already does; `yagni:` an abstraction with one user; `dep:` an
   unneeded dependency; `shrink:` the same logic in fewer lines. Done when each is listed or "Lean
   already." is written.
5. **Verdict.** Write the report: the criterion table; findings, smallest fix first, each tagged
   with a pass (bugs, security or compliance) and a severity; the step 3 lines; the hunt; the head.
   Important: a criterion NOT DONE or PARTIAL; DEVIATED unless the spec was updated to match (then
   DONE); any bug, security, privacy or compliance finding; any risk the spec's risks and rollback
   do not list (this also promotes the Lane). Nit: everything else, at most 5 (beyond five Nits,
   keep the five that matter most and drop the rest), and every hunt line that is not a bug; a Nit
   never blocks a pass. Then `forge verdict <n> --pass|--fail --body-file <f>`: pass when every
   criterion is DONE and no Important finding is open. On exit 1 naming an Access problem, escalate
   (Access) and stop. Done when the output shows the verdict.

## Rules

- A new push clears the verdict; the next review reads the new head.
- Never rerun a check to green; this step reads none.
- Escalate when a risk stays open.

## Next

Pass: `review/ready` on the same ticket and CR, in this session. Fail: `build/feedback`, in this
session.
