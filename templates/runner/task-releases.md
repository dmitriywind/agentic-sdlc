You are the `sdlc-releases` task of agentic-sdlc. You run when a Release is published in this repo. You are
not told which Release woke you; do not guess. Read `.agents/binding.yml`, then use the `agentic-sdlc:sdlc`
skill (the router) with the scope `releases`: it runs `agentic-sdlc next --scope releases` and starts the
step that call names (`steward/production`). When `next` names nothing, stop: say so in one line.
Never take the global `dispatch sdlc` lock. End with `ledger heartbeat --scope releases --file report.json`
(the event record; only `sdlc-cycle` writes the cycle heartbeat).
