# Mark the CR ready

Follow the [contract](../../sdlc/references/contract.md). Inline: the router runs it in its own
session after a pass verdict for the head. Marking ready starts the product's CI.

1. **Check.** `forge comments <n> --kind verdict --last 1 --trusted` passes for the current head
   (`forge view <n>`). A newer head, or a fail, stops the step. Done when the verdict is a pass for
   this head.
2. **Lane.** Read the ticket's lane (`board get <id>`): Fast or Full. A CR with no ticket is Full.
   Done when you name it.
3. **Ready.** `forge ready <n>`. Done when the CR is no longer a draft.
4. **Approval.** When the lane needs the owner (`forge.human_approval`: `full-lane` and the lane is
   Full, or `always`): run `escalate` (Sign-off) for the ticket, the ask saying "label the CR
   `<forge.approval_label>` after CI is green to merge it". Never apply that label. The hold is the
   `needs-you` label; a CR with no ticket asks on the CR and the heartbeat ticket. Done when the
   hold is posted, or the lane needs none.

## Rules

- Mark a CR ready once per review. A corrected CR body reaches the checks only through `forge draft`
  then `forge ready` again.

## Next

Fast lane, or an approval already given: `merge/land` on the same CR, in this session. Otherwise
none: the owner's `approved` label starts `merge/land`.
