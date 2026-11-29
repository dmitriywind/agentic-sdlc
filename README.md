# agentic-sdlc

agentic-sdlc delivers a product with Claude Code agents, and your GitHub issues are the board. It runs from outside your repo: the only file it adds to the product is `.agents/binding.yml`. Four Claude cloud tasks wake on GitHub events and on an hourly schedule, and each moves a ticket one step, from a signal to a merged and released change. Your own CI and trunk ruleset decide what merges, and you answer the few questions a rule reserves for a person, from your phone.

## Install

You need Claude Code 2.1.225 or later and Node 22.18 or later. The full steps are in [Set it up](docs/guide/2-set-it-up.md).

1. Add the plugin: `/plugin marketplace add dmitriywind/agentic-sdlc`, then `/plugin install agentic-sdlc@agentic-sdlc`.
2. In the product repo, ask Claude Code to run `/agentic-sdlc:setup`. It writes the binding and opens a pull request with it, creates the labels and the ledger issue, creates the four tasks, publishes the board page and ends with your to-dos.
3. Do your to-dos: install the Claude GitHub App on the repo, make a cloud environment (its setup script is [`templates/runner/environment-setup.sh`](templates/runner/environment-setup.sh)), require your CI checks in the trunk ruleset, and deploy to at least two GitHub environments.
4. Merge the binding pull request, then run `/agentic-sdlc:setup` again to create the tasks and check with `agentic-sdlc doctor`.

The CLI ships from Git only. The npm package named `agentic-sdlc` is a different project.

## Read more

- [The guide](docs/guide.html): the flow, the four tasks, your part, the binding, the CLI.
- [The architecture](references/architecture.md): the contract for the ports, the verbs, the binding and the tasks.
- [Security](SECURITY.md): the trust model and how to report a problem.
- [Contributing](CONTRIBUTING.md): build, test and release.

This repo does not run its own factory.

## License

Apache-2.0
