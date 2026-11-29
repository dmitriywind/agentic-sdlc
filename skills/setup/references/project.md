# Reading the project for the binding

Each binding key below names where its value comes from. Read files with your file tools; ask the
CLI for anything on the forge. A key whose source says nothing stays `unresolved` with a reason.

| Key | Source | When the source says nothing |
|---|---|---|
| `owners.product`, `owners.factory` | the `login` of `agentic-sdlc forge whoami` (one person: both) | unresolved |
| `owners.bots` | the account the cloud tasks act as; when they run as the person, that same `login` | unresolved |
| `board.options.repo`, `forge.options.repo` | `repo` of `forge whoami` (init reads the origin remote) | unresolved |
| `vcs.trunk` | `defaultBranch` of `forge whoami` | unresolved |
| `commands.install` | the lockfile's install command (a frozen or clean install), else the manifest's install | unresolved |
| `commands.fast_check` | the manifest script for typecheck, else lint, else a build that type-checks | the `verify` command |
| `commands.verify` | the manifest's test script, or what the trunk CI workflow runs as its test step | unresolved |
| `forge.required_checks` | the check names the trunk ruleset requires, else those the CI workflow reports on a CR | unresolved |
| `forge.ci_workflow` | the `name:` of the CI workflow file that runs on a push to the trunk | delete the key when no workflow runs on a trunk push |
| `product.environments` | the GitHub environment names the product deploys to, in order (first staging, last production); a library: where it publishes | keep the template's |
| `paths.*` file keys | the file at that path, or the project's file that does that job (contributing guide as review checklist, testing guide as test standard) | delete the key |
| `paths.lane_areas` | folders for authentication, payments, secrets or data migration, when the project has them | `[]` |

Manifests to look in: `package.json` scripts, `pyproject.toml`, `Makefile`, `Cargo.toml`, `go.mod`,
`*.csproj`, `Gemfile`, `pom.xml`, `build.gradle`; the language is the one whose manifest is at the root.
Prefer a command the CI workflow already runs: it is known to pass there.

A command is the exact line a person would type at the repository root; it must exit non-zero on
failure. Never put a secret or a token in a command: name its env var.

## One person, one account

With one account as owner and as the account the tasks act as, list that login in the owner roles and
in `owners.bots`. The person approves a CR with `forge.approval_label`; no step of the pack writes that
label.
