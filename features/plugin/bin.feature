# Source: bin/agentic-sdlc; hooks/mcp.mjs
@plugin
Feature: The plugin puts the CLI on the Bash path
  With the plugin enabled, an agent runs `agentic-sdlc <group> <verb>`. The project's pinned build runs when it
  exists; otherwise the plugin's own build runs.

  Scenario: A project that pins no build runs the plugin's build
    When bin/agentic-sdlc runs with --version in a project that pins no build
    Then the exit code is 0
    And it prints the package version

  Scenario: A build the project pins wins over the plugin's own
    Given a project that pins its own build
    And a plugin with a build of its own
    When the launcher "bin/agentic-sdlc" runs with "board list" for the project
    Then the exit code is 0
    And the build that ran is the project build

  Scenario: Without a pinned build the plugin's own build runs
    Given a plugin with a build of its own
    When the launcher "bin/agentic-sdlc" runs with "board list" for the project
    Then the build that ran is the plugin build

  Scenario: No build anywhere is an error that says where it looked
    Given a plugin with no build
    When the launcher "bin/agentic-sdlc" runs with "board list" for the project
    Then the exit code is 1
    And the launcher says "no dist/bin.js"

  Rule: The MCP launcher starts the server in the project and passes stdio through

    Scenario: hooks/mcp.mjs runs the build with mcp in the project folder
      Given a project that pins its own build
      When the launcher "hooks/mcp.mjs" runs with "--flag" for the project
      Then the build that ran is the project build
      And the build ran in the project folder with the arguments "mcp --flag"
      And the build got the standard input "ping"

    Scenario: hooks/mcp.mjs with no build anywhere exits 1
      Given a plugin with no build
      When the launcher "hooks/mcp.mjs" runs with "--flag" for the project
      Then the exit code is 1
      And the launcher says "no dist/bin.js"
