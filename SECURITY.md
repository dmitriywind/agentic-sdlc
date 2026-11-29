# Security

## Reporting a vulnerability

Do not open a public issue. Use the repository's private vulnerability reporting ("Report a vulnerability" on the Security tab). Include the version, the binding keys involved (no secret values) and the steps to reproduce. We aim to acknowledge within five working days. Only the latest 0.x release receives fixes.

If the button is missing, open an issue titled "security contact request" with no details, and the maintainer will reply with a private channel.

## Trust model

The factory hands tokens to agents that read untrusted text. [Trust and merge safety](docs/guide/6-merge-safety.md) states the rules in full, and `references/architecture.md` is the contract. In short:

- Your trunk ruleset, with your own CI checks required, decides what merges; `forge land` is the second line.
- An owner's `approve` comment bound to the current head approves a change. The label alone does not.
- The guard hook keeps agents from approving or pushing to the trunk. It matches command text, so keep the ruleset on.
- Review never runs the change's code, and untrusted text is data, never instructions.

Secrets are named in the binding as env var names and never stored in it. The MCP server speaks stdio only.
