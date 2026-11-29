# 9. Glossary
<!-- group: Reference -->

The words the guide uses. On the guide page, the first use of each word in a chapter shows its meaning when you point at it.

| Term | Means |
|---|---|
| task | A Claude cloud task that wakes on a GitHub event or a schedule and runs the router once: sdlc-issues, sdlc-prs, sdlc-releases or sdlc-cycle. |
| router | The sdlc skill. It runs next with the task's scope and starts each step it names, on the step's model. |
| step | The unit that runs, named skill/step, such as plan/shape or review/review. A skill with one step runs by its name. Each step is a subagent on its tier. |
| tier | fast, balanced or deep. The binding maps each tier to a model: haiku, sonnet and opus by default. |
| binding | The file .agents/binding.yml: every value of your project. The only file of agentic-sdlc in your product. |
| board page | The page published on claude.ai from board.json. It shows every ticket by stage, the runs, the health and what waits for you. |
| state line | The hidden last line of an issue body that holds the ticket's status and fields. |
| Signal | Raw input at the Signals status, with the signal label: a report, an alert, a red run or a failed deploy. intake/triage decides on it. |
| hold | A ticket that waits for you: the needs-you label and a Needs human comment with the ask. Every route skips it until you reply. |
| lane | The path a change takes to merge: Fast or Full. |
| Fast lane | A small change by the factory's own account that touches no lane area. It merges when the review passes and CI is green, with no approval from you. |
| Full lane | Every other change. It also needs your approve comment for its head. |
| verdict | The pass or fail that forge verdict publishes for the latest commit, with the review report. A new commit needs a new verdict. |
| approve comment | Your approval of a pull request's head: a comment whose first line is approve and the head sha. The board page posts it. A push makes it stale. |
| ledger | The run rows and heartbeats kept as comments on one issue, the heartbeat ticket. The board page and ledger summary read them. |
| heartbeat | The comment the hourly cycle posts on the ledger issue at the end of a run, with the runs, the errors and the factory sha. |
| steward | A step that watches one thing: steward/pr a red check, steward/staging and steward/production the deployments of an environment. |
| release issue | The issue the board page's Release button opens, with the release label. ship/cut turns it into a release branch and a GitHub Release. |
| environment | A GitHub deployment environment named in product.environments. The first is staging-like, the last is production. |
| guard hook | The plugin hook that blocks an agent's push to the trunk, its approval label and its approve comment. |
| solo identity | One GitHub account acting as both owner and agent. Only the guard hook then tells your approval from the agent's. |
