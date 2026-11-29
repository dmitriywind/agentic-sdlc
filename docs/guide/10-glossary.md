# 10. Glossary
<!-- group: Reference -->

The words the guide uses. On the guide page, the first use of each word in a chapter shows its
meaning when you point at it.

| Term | Means |
|---|---|
| factory | The skills, your settings (the binding), the CLI and the four tasks, working together. |
| task | A Claude cloud task that wakes on a GitHub event or a schedule and runs the router: sdlc-issues, sdlc-prs, sdlc-releases or sdlc-cycle. |
| cycle | One run of the hourly task sdlc-cycle: it reads everything, starts every step due and writes a heartbeat. |
| router | The sdlc skill: it runs next with the task's scope and starts each step it names, on the step's model. |
| ticket | One GitHub issue on the board. Its status lives in a hidden line in the issue body. |
| status | Where a ticket stands: Ideas, Signals, Backlog, Ready, In progress, In review, Done or Cancelled. |
| label | One of six: signal, idea, needs-you, approved, rework, release. Each is for a person's action or for intake. |
| Signal | Raw input on the board, with the signal label: a report, an alert, a red run, a failed deploy. intake/triage decides on it. |
| idea | A factory improvement that learn/propose opens, with its evidence. You label it approved or close it. |
| skill | One phase of the process, written for agents: sdlc, intake, plan, build, review, merge, steward, ship, learn, escalate and setup. |
| step | The unit that runs, named skill/step, such as plan/shape or review/review. A skill with one step runs by its name. |
| glue | `sync`, `note` and `ask`: CLI calls the router runs itself with no model. Every other step is a subagent of its tier. |
| binding | The file .agents/binding.yml: every value of your project. The only file in your product. |
| change request | A pull request. Its short-lived branch is the change line. |
| trunk | The one long-lived branch every change merges into. |
| check | A pass, pending or fail result on a pull request, from your own CI. The trunk ruleset requires them. |
| verdict | The pass or fail that forge verdict publishes for the latest commit, with the review report. A new commit needs a new verdict. |
| queue | The output of forge queue: every open pull request with its one next action. |
| land | What forge land does: merge only when the head is ready, checks are green, the verdict passes and any approval is fresh. The only way a change merges. |
| lane | Fast (small, low risk, opened by the factory's own account: merges when the review passes and CI is green) or Full (also needs your approval). |
| approval | Your `approve` comment for a pull request's head, posted by the board page's Approve button beside the `approved` label. A push makes it stale. |
| proof | How a criterion is shown done: a test, an eval, a visual check, a data check, computer-use or manual. |
| hold | The needs-you label with one ask: every step skips the ticket until an owner replies. |
| heartbeat | One comment per hourly run on the ledger issue: what ran, on which model, what failed. |
| ledger | The heartbeat issue and its comments: the record of every run. |
| steward | The steps and the command that read your CI and your deployments: steward/pr, steward/staging, steward/production and agentic-sdlc steward. |
| Shipped | A ticket field, not a status: where the merged change runs (On staging, In release, On production). |
| release | The go-ahead you give with the Release button: an issue labelled release that ship/cut turns into a branch and a GitHub Release. |
| board page | The claude.ai page that shows every ticket by stage, the runs and the Release button. |
