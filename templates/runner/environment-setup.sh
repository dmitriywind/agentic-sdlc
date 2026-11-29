#!/bin/sh
# The setup script of the Claude cloud environment the four sdlc tasks run in (paste it into the environment's
# setup script field). Replace <version> with the agentic-sdlc release in use (the plugin's package.json version).
# The runs use the Claude subscription login: ANTHROPIC_API_KEY would bill the API, so refuse to start with it set.
set -eu
[ -z "${ANTHROPIC_API_KEY:-}" ] || { echo "ANTHROPIC_API_KEY is set: remove it from this environment" >&2; exit 1; }
npm install -g "github:dmitriywind/agentic-sdlc#v<version>"
