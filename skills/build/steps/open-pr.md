# Open or update the CR

Follow the [contract](../../sdlc/references/contract.md). Inline: the router runs it in its own
session, after `build/verify`.

1. **Push.** `vcs push`. Done when the push succeeded.
2. **CR.**
   - New: `forge open --source <change line> --title <t> --body-file <f> --draft`, filling
     `paths.pr_template` in plain words: the one `Closes <id>`, what changed, why, how to see it
     work, the step-4 list of `build/build`, the red output of the first proofs, and every deviation
     from the spec with its reason; then read `closes` back with `forge view <n>`. Then `board move
     <id> "In review" --only-from "In progress"`.
   - A CR a person opened closes the ticket: `board move <id> "In review" --only-from <found>`, and
     nothing else.
   - Rework: the push is enough.
   Done when `closes` lists exactly this ticket and it shows In review.
3. **Evidence.** `forge comment <n> --kind verify --ref <head sha> --body-file verify.md` with the
   file `build/verify` wrote. Done when it is posted.

## Rules

- Never mark the CR ready; `review/ready` does.
- A CR is always opened as a draft.

## Next

None: the new CR or push wakes `review/review`; the cycle starts it when the event was missed.
