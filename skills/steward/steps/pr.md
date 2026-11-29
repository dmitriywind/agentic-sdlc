# Watch the CI of a ready CR

Follow the [contract](../../sdlc/references/contract.md). It starts on a ready CR the queue lists with a
red required check.

1. **Read.** `forge view <n>`: the checks on the head, the ticket. `forge runs --ref <source line>
   --failed`. Done when you hold each red check and its failed run.
2. **Name.** For each red check, one line: the check, the failing job or test, the first error, and
   whether the diff or something outside it caused it. Done when each red check has a line.
3. **Note.** One `forge comment <n> --kind note --ref <head sha> --body-file <f>` with the lines. A
   note for this head that already names the same checks is not posted again. Done when it is
   posted.

## Rules

- Never rerun a check, edit a workflow or merge around a red check.
- A pending check is not red: leave it until `stall_minutes` ends, then the queue escalates.

## Next

`build/feedback` on the same ticket and CR, in this session.
