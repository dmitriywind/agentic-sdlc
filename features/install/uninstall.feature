# Source: src/install.ts "uninstall"
@cli:uninstall
Feature: Uninstall removes what an earlier init installed and keeps the binding
  An earlier version of init copied files into the product and listed each with its hash in `.agents/install.lock.json`.
  `agentic-sdlc uninstall` removes every listed file still at its recorded hash, keeps an edited one (`kept`), takes the
  agentic-sdlc block out of AGENTS.md, the `@AGENTS.md` import out of CLAUDE.md and the merged hook entries out of
  .claude/settings.json, deletes the lock, keeps the binding, and prints `{ removed, kept, edited }` as JSON.

  Background:
    Given an installable package at version "9.9.9"
    And the project has the file ".agents/binding.yml" holding "version: 2\n"

  Scenario: An unedited file is removed and an edited one is kept
    Given the project has the installed file ".agents/skills/sdlc/SKILL.md" holding "skill\n", recorded in the install lock
    And the project has the installed file ".github/workflows/gate.yml" holding "on: push\n", recorded in the install lock
    And the adopter appends "# mine\n" to the installed file ".github/workflows/gate.yml"
    When I run the install command "uninstall"
    Then the exit code is 0
    And the uninstall report lists ".agents/skills/sdlc/SKILL.md" under "removed"
    And the uninstall report lists ".github/workflows/gate.yml" under "kept"
    And the installed file ".agents/skills" is absent
    And the installed file ".github/workflows/gate.yml" exists
    And the installed file ".agents/install.lock.json" is absent
    And the installed file ".agents/binding.yml" holds "version: 2\n"

  Scenario: The AGENTS.md block and the CLAUDE.md import go, the adopter's text stays
    Given the project has the file "AGENTS.md" holding "# Mine\n\n<!-- agentic-sdlc:start -->\npointer\n<!-- agentic-sdlc:end -->\n"
    And the project has the file "CLAUDE.md" holding "# Claude\n\n@AGENTS.md\n"
    And the install lock says init added the import to CLAUDE.md
    When I run the install command "uninstall"
    Then the installed file "AGENTS.md" holds "# Mine\n"
    And the installed file "CLAUDE.md" holds "# Claude\n"
    And the uninstall report lists "AGENTS.md" under "edited"
    And the uninstall report lists "CLAUDE.md" under "edited"

  Scenario: An @AGENTS.md line the adopter wrote stays and is reported as kept
    Given the project has the file "CLAUDE.md" holding "# Claude\n\n@AGENTS.md\n"
    When I run the install command "uninstall"
    Then the installed file "CLAUDE.md" holds "# Claude\n\n@AGENTS.md\n"
    And the uninstall report lists "CLAUDE.md" under "kept"

  Scenario: A file only init wrote is removed with its content
    Given the project has the file "AGENTS.md" holding "<!-- agentic-sdlc:start -->\npointer\n<!-- agentic-sdlc:end -->\n"
    And the project has the file "CLAUDE.md" holding "@AGENTS.md\n"
    And the install lock says init added the import to CLAUDE.md
    When I run the install command "uninstall"
    Then the installed file "AGENTS.md" is absent
    And the installed file "CLAUDE.md" is absent
    And the uninstall report lists "AGENTS.md" under "removed"

  Scenario: The merged hook entries go, the adopter's settings stay
    Given the project has the file ".claude/settings.json" holding '{"model":"mine","hooks":{"PreToolUse":[{"matcher":"Bash","hooks":[{"type":"command","command":"node ${CLAUDE_PROJECT_DIR}/.agents/hooks/guard.mjs"}]}],"PostToolUse":[{"matcher":"Edit","hooks":[]}]}}'
    When I run the install command "uninstall"
    Then the installed file ".claude/settings.json" sets "model" to "mine"
    And the installed file ".claude/settings.json" sets "hooks.PostToolUse.matcher=Edit.matcher" to "Edit"
    And the installed file ".claude/settings.json" sets no "hooks.PreToolUse"
    And the uninstall report lists ".claude/settings.json" under "edited"

  Scenario: The launcher's MCP entry goes, another server stays, and a file left empty is deleted
    Given the project has the file ".mcp.json" holding '{"mcpServers":{"agentic-sdlc":{"type":"stdio","command":".agents/bin/agentic-sdlc","args":["mcp"]},"other":{"command":"x"}}}'
    When I run the install command "uninstall"
    Then the installed file ".mcp.json" sets "mcpServers.other.command" to "x"
    And the installed file ".mcp.json" sets no "mcpServers.agentic-sdlc"
    And the uninstall report lists ".mcp.json" under "edited"
    Given the project has the file ".mcp.json" holding '{"mcpServers":{"agentic-sdlc":{"command":"c"}}}'
    When I run the install command "uninstall"
    Then the installed file ".mcp.json" is absent

  Scenario: The ignore lines init added go, the adopter's lines stay, and an empty file is deleted
    Given the project has the file ".agents/.gitignore" holding ".cli/\nwork/\n!bin/\nmine/\n"
    When I run the install command "uninstall"
    Then the installed file ".agents/.gitignore" holds "mine/\n"
    Given the project has the file ".agents/.gitignore" holding ".cli/\nwork/\n!bin/\n"
    When I run the install command "uninstall"
    Then the installed file ".agents/.gitignore" is absent
    And the installed file ".agents/binding.yml" exists

  Scenario: A project with nothing installed reports nothing
    When I run the install command "uninstall"
    Then the exit code is 0
    And the uninstall report lists nothing under "removed"
    And the uninstall report lists nothing under "kept"
    And the uninstall report lists nothing under "edited"
