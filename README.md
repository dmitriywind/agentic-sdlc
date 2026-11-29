# agentic-sdlc

agentic-sdlc delivers a product with Claude Code agents, and your GitHub issues are the board. It runs from outside your repo: the only file it adds to the product is `.agents/binding.yml`. Four Claude cloud tasks wake on GitHub events and on an hourly schedule, and each moves a ticket one step, from a signal to a merged and released change. Your own CI and trunk ruleset decide what merges, and you answer the few questions a rule reserves for a person, from your phone.

## Install

You need Claude Code 2.1.225 or later and Node 22.18 or later.

1. Install the plugin in Claude Code (`/plugin marketplace add dmitriywind/agentic-sdlc`, then `/plugin install agentic-sdlc@agentic-sdlc`) and on claude.ai.
2. Install the Claude GitHub App on the repo.
3. Create a Claude cloud environment whose setup script installs the CLI: `npm install -g "github:dmitriywind/agentic-sdlc#v0.3.2"` (the full script is in the guide).
4. In the product repo, run `/agentic-sdlc:setup`. It writes the binding, creates the labels and the ledger issue, opens a pull request with the binding and ends with your to-dos. You merge that pull request, then setup creates the four tasks.

The full path, with what your product needs, is [Set it up](docs/guide/2-set-it-up.md). The CLI ships from the repository only. The npm package named `agentic-sdlc` is a different project.

## Read more

- [The guide](docs/guide.html): the flow, the four tasks, your part, the binding, the CLI.
- [The architecture](references/architecture.md): the contract for the ports, the verbs, the binding and the tasks.
- [Security](SECURITY.md): the trust model and how to report a problem.
- [Contributing](CONTRIBUTING.md): build, test and release.

This repo does not run its own factory.

## License

Apache-2.0
