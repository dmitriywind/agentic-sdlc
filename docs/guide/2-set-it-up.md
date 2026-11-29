# Set it up
<!-- group: Start -->

You install a plugin, run one command in Claude Code, and finish a short list of to-dos on GitHub. Setup writes one file into your repo, `.agents/binding.yml`.

## What you need

- A GitHub repository for your product.
- Node 22.18 or later.
- A Claude subscription with Claude Code `2.1.225` or later and access to cloud tasks.
- No `ANTHROPIC_API_KEY`. Runs use your subscription login, and the cloud environment refuses to start if the key is set.

## What your product needs

These belong to your product, not to agentic-sdlc. The factory reads them and does not create them.

1. Two or more GitHub environments. List them in `product.environments`, the staging-like one first and production last.
2. A CI check on every pull request. CI that skips draft pull requests is optional.
3. A trunk ruleset that requires those CI checks. Without it a red change can merge.
4. Deploys to the environments: staging on every merge to the trunk, production when a `release/*` branch is pushed or a Release is published.
5. End-to-end or smoke tests after the staging deploy.
6. Monitoring that opens an issue labeled `signal`.

## Install

1. In Claude Code, add the marketplace and install the plugin:
   - `/plugin marketplace add dmitriywind/agentic-sdlc`
   - `/plugin install agentic-sdlc@agentic-sdlc`
2. Install the plugin on claude.ai too, so the cloud tasks load it.
3. Install the Claude GitHub App on the repo only: `https://github.com/apps/claude/installations/new`.
4. Create a Claude cloud environment for the repo, with this setup script (the version is the plugin's release tag):

   ```sh
   set -eu
   [ -z "${ANTHROPIC_API_KEY:-}" ] || { echo "ANTHROPIC_API_KEY is set: remove it from this environment" >&2; exit 1; }
   npm install -g "github:dmitriywind/agentic-sdlc#v0.3.2"
   ```

5. In your project, run `/agentic-sdlc:setup`.

Inside Claude Code the plugin puts `agentic-sdlc` on the PATH. To run a command from this guide, ask Claude Code to run it, for example `agentic-sdlc doctor` or `agentic-sdlc status`.

## What `/agentic-sdlc:setup` does

It starts with `agentic-sdlc status`. If everything is set up it answers from the state and stops. Otherwise it works through these steps.

1. Runs `agentic-sdlc init`. This writes `.agents/binding.yml` and never overwrites an existing one. It fills the repo and the trunk from your `origin` remote.
2. Reads your project and `forge whoami` (your login, the repo, the default branch).
3. Fills the binding from what it finds. A value it cannot find stays `unresolved` and goes on your list.
4. Runs `board bootstrap`. This creates the six labels and the ledger issue, and sets `heartbeat.ticket`.
5. Opens a pull request that carries the binding, with the ticket id in it. You merge it. The tasks need the binding on the trunk.
6. Creates the four cloud tasks with `/schedule`, once the binding pull request is merged. If it is not merged yet, setup creates no task and ends with the to-do "merge the binding PR, then run setup again".
7. Publishes the board page, if you chose the connector.
8. Runs `validate --json` and `doctor` until both are clean. It stops after three rounds without progress.
9. Prints a checklist of your to-dos, marked by what it verified.

| Task | Trigger | Filter |
|---|---|---|
| `sdlc-issues` | GitHub Issue opened; labeled | none |
| `sdlc-prs` | GitHub Pull request opened; synchronized; labeled | Head branch starts with `feature/` |
| `sdlc-releases` | GitHub Release published | none |
| `sdlc-cycle` | Schedule, hourly | none |

Each task runs on `models.fast`. Use `models.balanced` if a task stalls. If `/schedule` cannot attach a GitHub trigger, add it on the task page at `https://claude.ai/code/routines`. Running setup again updates a task and never duplicates it.

### The board page (optional)

The board page needs a custom connector named `GitHub` on claude.ai, with the URL `https://api.githubcopilot.com/mcp/`. Add it at `https://claude.ai/customize/connectors`, then install its GitHub app on the repo owner: `https://github.com/apps/claude-github-mcp-connector/installations/new`. Without the connector the page is read-only.

## Check that it works

1. `agentic-sdlc status` prints JSON. Look at `installed`, `problems`, `unresolved` and `person`. `person` lists your open to-dos.
2. `agentic-sdlc validate` checks the binding and the skills. It prints each `problem:` and `warn:` line on stderr and ends with `validate: ok` only when there is no problem.
3. `agentic-sdlc doctor` runs `validate`, then checks trunk protection and probes the board, the forge, git, the six labels and the ledger issue. Each probe prints `ok` or `fail`. It ends with `todo:` lines for anything on your side. No ruleset or branch protection on the trunk is a `warn:` line. A ruleset with no required checks is a `fail` line and exits 1. Fix a `fail` line and run it again.

Proof: [init](../../features/install/init.feature), [doctor](../../features/install/doctor.feature), [validate](../../features/install/validate.feature), [status](../../features/cycle/status.feature).
