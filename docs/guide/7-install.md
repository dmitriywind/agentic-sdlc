# 7. Install
<!-- group: Adopt -->

Two steps, once, on a computer with Claude Code 2.1.225 or later and Node 22.18 or later. After that you work
from the phone. Nothing of agentic-sdlc is installed in your product: setup writes one file, `.agents/binding.yml`.

## 1. Add the plugin to your claude.ai account

In Claude Code:

```text
/plugin marketplace add dmitriywind/agentic-sdlc
/plugin install agentic-sdlc@agentic-sdlc
```

The plugin brings the skills, the guard hook, a session-start hook, the MCP server, a subagent per model tier, the
read-only `sdlc-reviewer`, and `agentic-sdlc` on the Bash path. Because it belongs to your account, the cloud
tasks load it too.

## 2. Run the setup skill in the product repo

Open the repo in Claude Code and ask it to set up the factory. The `setup` skill:

1. runs `agentic-sdlc init`, which writes `.agents/binding.yml` from the git origin and never overwrites one;
2. reads the project and `agentic-sdlc forge whoami`, and replaces each `unresolved: <hint>` in the binding with
   what the project states, leaving the rest on your list (`forge.required_checks` and `forge.ci_workflow` come
   from the repo's workflow names);
3. runs `agentic-sdlc board bootstrap`: the six labels and the ledger issue
   ([the bootstrap feature](../../features/board/bootstrap.feature));
4. creates the four tasks with `/schedule`, in a cloud environment of this repo whose setup script is
   `templates/runner/environment-setup.sh`, each with its prompt from `templates/runner/` and its triggers;
5. publishes the board page as a claude.ai artifact and puts its link into `board.page`;
6. loops `validate --json` and `doctor` until they pass, or each line left is on your list, and ends with your
   to-dos.

The behaviour is in [the init feature](../../features/install/init.feature) and
[the validate feature](../../features/install/validate.feature). An earlier version copied files into the
product: `agentic-sdlc uninstall` removes those that are still unedited and keeps the binding
([the uninstall feature](../../features/install/uninstall.feature)). The CLI installs from Git only: the npm
package named `agentic-sdlc` is a different project.

## The four tasks

| Task | Prompt | Triggers |
|---|---|---|
| `sdlc-issues` | `task-issues.md` | GitHub, Issue, opened; GitHub, Issue, labeled |
| `sdlc-prs` | `task-prs.md` | GitHub, Pull request, opened; synchronized; labeled. Each with the filter head branch starts with `feature/` |
| `sdlc-releases` | `task-releases.md` | GitHub, Release, published |
| `sdlc-cycle` | `task-cycle.md` | Schedule, hourly |

A task that exists is updated, never duplicated.

## Your to-dos

The skill's list comes from the `person` list of `agentic-sdlc status`
([the status feature](../../features/cycle/status.feature)): each item says where to do it, and the ones the
CLI can check are marked. They are in the product's own setup.

| Step | Where |
|---|---|
| Install the Claude GitHub App on this repo only. | github.com/apps/claude |
| Add the agentic-sdlc plugin to your claude.ai account, and make a cloud environment if you have none. | claude.ai |
| Protect the trunk (`vcs.trunk`) with a ruleset that requires the product's CI checks. A private repo on GitHub Free cannot enforce it. | the repo's Settings > Rules |
| Make CI skip draft pull requests (optional; it saves minutes). | your CI |
| Deploy with GitHub environments named in `product.environments`, so each deploy is recorded, and run end-to-end and smoke tests after the staging deploy. Start the production deploy from the `release/*` branch or from a published Release. | your CD |
| Open an issue with the `signal` label from your monitoring, if alerts should reach the board. | your monitoring |
| Write the two docs every ticket is judged against: `paths.importance_doc` and `paths.guiding_narrative`. Without them product questions become holds. | the repo |

The event triggers, the filters and the cloud environment have not been tried on a real task: step zero in
[the roadmap](../roadmap.md) tests them.

<div class="callout ok">

**Done when** the `sdlc-cycle` task writes a heartbeat with no `errors`, and a pull request merges through
your checks. Run the first passes with two or three small tickets and read every comment they write.

</div>

Next: [8. Run it](8-run-it.md).
