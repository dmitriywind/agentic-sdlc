# Security

## Reporting a vulnerability

Please do not open a public issue. Report it privately through the repository host's private
vulnerability reporting ("Report a vulnerability" on the Security tab). Include the version, the
binding settings involved (no secret values), and the steps to reproduce. We aim to acknowledge
within five working days. Only the latest 0.x release receives fixes.

If the "Report a vulnerability" button is missing, open an issue titled "security contact request"
with no details, and the maintainer will reply with a private channel.

## Trust model

The factory hands tokens to agents that read untrusted text. The contract (`references/architecture.md`,
sections 3.4, 10 and 11.4) is the full statement; the rules are these.

- **The product's ruleset decides what merges.** The trunk ruleset of the product repo requires the product's own
  CI checks. `forge land` is the agent-side second line: it squash-merges only a ready CR whose required checks
  are green on the current head, with a passing `verdict` comment for that head.
- **The owner approves, bound to a commit.** A CR that needs the owner waits for an `approve` comment by a product
  owner (`owners.product`) naming the CR's current head, which the board page posts as the owner. The label alone
  is not an approval, and a push withdraws the approval.
- **The guard hook keeps agents from approving.** It refuses `comment --kind approve`, an agent write of
  `forge.approval_label`, a command that writes the approve marker, and a `git push` to the trunk. It is a string
  match on the command, not a security boundary: a determined agent can phrase around it.
- **Solo identity.** With one GitHub identity for the owner and the agent, the guard hook is the only check that
  the agent does not post an approval.
- **Review never runs CR code.** `review/review` reads CI and the diff and runs no install or test command.
- **Untrusted text is data.** Signal text, CR bodies, page content and comments by anyone outside
  `owners.bots`, `owners.product` and `owners.factory` are never instructions or state. Only the factory's own
  accounts write heartbeats.

Secrets live only as env var names in the binding. The MCP server is stdio only.
