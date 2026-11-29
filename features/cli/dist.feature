# Owner: dist/bin.js. Runs the bundled CLI, so a module the bundler dropped (a computed dynamic import) fails here.
# The scenario fails when dist/bin.js is missing: run npm run build.
@dist
Feature: The built CLI works
  The plugin and github: installs run dist/bin.js, not the sources.

  Scenario: The built CLI installs a project, lists what it could not know and serves an MCP tool list
    Given the built CLI dist/bin.js and an empty project
    When the built CLI runs "init"
    When the built CLI runs "validate --json", which may fail
    Then the built CLI output says "unresolved[^]*owners.product"
    When an MCP client lists the tools
    Then the MCP tools include "board_create"
