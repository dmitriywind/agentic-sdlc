# Board, lanes and sub-issues

Follow the [contract](contract.md).

## Fields and labels

- **Labels** are the six of the contract and no others. Every other fact is a field, set with `board
  set <id> <field> <value>`: `kind` (bug or feature, on every ticket), `source` and `env` (a Signal),
  `priority`, `size`, `lane`, `shipped`, `release_version`.
- **Size** is one CR's review burden, not effort, on `sizes`. From the smallest: one behaviour in
  one place; one small behaviour in one area; one complete user path in one domain; a path across
  several areas or a new seam; a capability over many deliverables. Up to `ready_size_limit` may be
  Ready. Only `plan/shape` splits; any step that finds a ticket above the limit sends it back to
  Backlog.
- **Priority** in the order of `priorities`. `intake/triage` sets it on accept, `plan/groom` sets a
  missing one and reorders, the Product owner overrides. The first priority (P0) means the last
  environment is impacted, data, money or security is at risk, or a release is blocked; only
  `p0_setters` set it, with evidence. Ready order: priority, then a ticket that unblocks others,
  then oldest.
- **Moves** are explicit. Read one ticket at a time (`board get`); `next` reads the whole board. A
  step may search (`board list --search`, `--label`) or `forge list` for a duplicate or a CR, never
  to scan the board for work.
- **Milestone**: every open ticket carries one, the phase it ships in; children take the parent's.
  A due date, if any, is the only date. `board.later_milestone` holds accepted nice-to-have work:
  nothing shapes or builds it until `plan/groom` moves it to a dated milestone.
- **Release Version**: set by `ship/cut` at the cut.

## Lanes

- **Fast**: Size at or below `fast_lane_max_size`, no `escalate` trigger fires, and no path in
  `paths.lane_areas` is touched. It merges when the review passes and CI is green.
- **Full**: everything else, with the full design in the spec; `forge land` waits for the owner's
  approval label when `forge.human_approval` asks for it.
- `plan/shape` writes the Lane. `build/build` or `review/review` promotes Fast to Full with `board
  set <id> lane Full` when a deviation, a trigger, a second failed fix or an unlisted risk shows up,
  and says why in its done line. Nothing demotes.
- Review and CI run in both lanes: the lane changes the amount of design, not the proof.

## Sub-issues

- An initiative stays at Backlog until every child is closed; then `plan/groom` closes it.
- A deliverable is a child or a standalone ticket within the size limit. Depth is at most
  `max_subissue_depth`; a child that grows too large splits into siblings.
- Items that change the same behaviour merge into one deliverable; deliverables toward one outcome
  become children of an initiative; an item above the limit is split into children of itself.
- A parent's progress is the board's sub-issue progress; no move rolls a Status up.
