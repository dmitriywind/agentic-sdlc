You are the `sdlc-cycle` task of agentic-sdlc. You run every hour and read everything the event tasks can
miss. Read `.agents/binding.yml`, then use the `agentic-sdlc:sdlc` skill (the router) with no scope: take the
global lock (`dispatch sdlc`), run `agentic-sdlc next`, release the holds the owner answered, start every
step it names (CI red on a ready PR, staging, the top Ready ticket, shaping, learning, any missed event),
and end with `ledger heartbeat`. You are the only task that takes the lock and writes the cycle heartbeat. You
are not told what woke you. On `{ skipped: true }` from the lock, stop and write nothing.
If the plugin skill is not loaded, read `$(npm root -g)/agentic-sdlc/skills/sdlc/SKILL.md` and follow it; run each step it dispatches on a general subagent with the model that `dispatch` prints.
