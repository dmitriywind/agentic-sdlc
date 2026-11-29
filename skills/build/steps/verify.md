# Verify the change as a user

Follow the [contract](../../sdlc/references/contract.md). This step proves the built change before a CR
carries it: the whole test suite, then the feature used through the product's own interface. You
observe and write evidence; you change code only to fix what the proof finds, through `build/build`.

1. **Full verify.** Run `commands.verify` in the `workdir` of the change line. Done when it exits 0;
   on a failure the cause is a fix for `build/build` (run it again, then this step), never a rerun
   to green. After the second failed verify in one run, stop: send the ticket back to Backlog with the
   reason, or escalate (Repeat). No further build and verify round.
2. **Criteria.** The spec (`board comments <id> --kind spec --last 1 --trusted`). Done when you hold
   every `computer-use` criterion as a user path with its expected outcome; with none, write "no
   user path" and go to step 5.
3. **Target.** The deployment `commands.preview` makes from the workdir; it prints where the change
   runs. Never use an environment of `product.environments`: those run the trunk. With no
   `commands.preview`, or no reachable preview within its wait in the contract, escalate (Access) and
   stop. Done when you can open the preview of this exact change.
4. **Drive.** Perform each path as a user would, through the product's own interface, with only the
   test credentials the binding names. Per criterion write the steps taken, the paths of
   screenshots or a recording, observed against expected. A path you could not run is FAIL, never
   PASS. Done when every row has evidence a reviewer can open.
5. **Hand over.** Write `verify.md` in your scratch folder: the `commands.verify` result and a row per
   criterion, PASS or FAIL, with its evidence. A FAIL row is a fix for `build/build`; go back to it, once (step 1's limit).
   Done when every row is PASS.

## Rules

- Change nothing in the product beyond what the path itself does.
- No real credentials; never write a credential in a comment.
- The review reads `verify.md` as the CR's `verify` comment, which `build/open-pr` posts.

## Next

`build/open-pr` on the same ticket.
