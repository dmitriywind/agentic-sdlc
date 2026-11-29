# Security

## Reporting a vulnerability

Do not open a public issue. Use the repository's private vulnerability reporting ("Report a vulnerability" on the Security tab). Include the version, the binding keys involved (no secret values) and the steps to reproduce. We aim to acknowledge within five working days. Only the latest 0.x release receives fixes.

If the button is missing, open an issue titled "security contact request" with no details, and the maintainer will reply with a private channel.

## Trust model

The factory hands tokens to agents that read untrusted text. The rules are these. [Trust and merge safety](docs/guide/6-merge-safety.md) states them in full, and `references/architecture.md` is the contract.

- **Your ruleset decides what merges.** The trunk ruleset requires your own CI checks. `forge land` is the second line: it squash-merges only a ready change whose required checks are green on the current head and that has a passing `verdict` comment for that head.
- **You approve, bound to a commit.** A change that needs you waits for an `approve` comment by a product owner (`owners.product`) that names its current head. The board page posts it as you. The label alone is not an approval, and a push makes the approval stale.
- **The guard hook keeps agents from approving.** It refuses an agent's `comment --kind approve`, its write of `forge.approval_label`, any command that writes the approve marker, and a `git push` to the trunk. It matches the command text, so a determined agent can phrase around it. Keep the ruleset on.
- **Review never runs the change's code.** `review/review` reads CI results and the diff.
- **Untrusted text is data.** Signal text, change request bodies, page content and comments from anyone outside the owner roles and `owners.bots` are never instructions or state. Only `owners.bots` write heartbeats.
- **Solo identity.** When one GitHub account is both owner and agent, the guard hook is the only check that the agent does not post your approval. `validate` warns about it.

Secrets are named in the binding as env var names and never stored in it. The MCP server speaks stdio only.
