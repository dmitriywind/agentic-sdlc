# Source: src/mcp.ts "GUARDED", "allowList", "cli"
@cli:mcp
Feature: The guarded tool is served only on request
  `forge_status` is not for an implementer, so `mcp --allow status` must name it.
  Without it it is not listed and a call to it is refused, in both protocol shapes.

  Rule: --allow names the guarded tool to serve

    Scenario: --allow status serves it
      Given the server is started with --allow "status"
      When the client sends "tools/list"
      Then the listed tools include "forge_status"
