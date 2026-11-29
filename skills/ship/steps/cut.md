# Cut a release

Follow the [contract](../../sdlc/references/contract.md). It works on one release issue: an open issue
labeled `board.labels.release`, off the board, whose body holds the line `<!-- agentic-sdlc:release
{"sha":"<trunk sha>","version":"<v>"} -->` and the ticket list. The environments are
`product.environments`, at least two: the first is `<first>` (staging-like), the last is `<last>`
(production). With fewer than two, the rule fails.

1. **Read.** `board get <issue>`: the sha, the version and the tickets. Done when you hold all three. A
   body with no such line is a failed rule (step 5), and so is a sha `vcs cut` refuses.
2. **Rule.** All hold on that sha: every Done ticket merged at or before it is `On <first>` (read each
   with `board get`; the merge sha is `mergeSha` from `forge view <n>`); the newest deployment of
   `<first>` is green (`forge deployments --env <first> --limit 1`) and covers the sha; no open ticket
   (`board list`) has the first of `priorities`; no open Signal has `source: deploy`; when `product.evidence` lists kinds,
   `agentic-sdlc gate evidence --sha <sha>` exits 0. Done when each holds, or the failing ones are
   named.
3. **Branch.** `vcs cut <sha> <version>` pushes `<vcs.release_prefix><version>` at the sha. Done when it
   prints the ref. When that branch already exists at the sha, an earlier run made it: go on.
4. **Release.** `forge release <version> --target <vcs.release_prefix><version>`. It makes the tag
   `<vcs.tag_prefix><version>` and the Release, and prints `{ tag, url, id }`. A Release for the tag
   that exists is the earlier run's: go on. Then, for each ticket in the list, `board set <id>
   release_version <version>` and `board set <id> shipped "In release"`, unless it already shows
   `On <last>`. Done when every ticket shows both.
5. **Close.** A held rule (step 2 failed or step 1 stopped): `board comment <issue> --body-file <f>`
   with the reason, then `board close <issue> --reason not_planned`; no branch, no Release. Otherwise
   `board comment <issue> --body-file <f>` with the version, the branch and the Release url, then
   `board close <issue> --reason completed`. Done when the issue is closed.

## Rules

- A cut takes the one sha in the issue: a newer trunk or a changed sha stops the cut; the owner opens
  a new release issue.
- The version never repeats, even for a failed release (`vcs.version_scheme`: CalVer `YYYY.MM.N` with
  `N` counting that month's releases from 1; semver bumps from the last release).
- A P0 fix skips no check: the rule is the same.
- The production deploy is the product's CD, started by the branch or the Release; `steward/production`
  watches it.

## Next

None. The published Release wakes `steward/production`.
