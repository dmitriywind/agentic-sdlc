# Source: src/install.ts "init"
@cli:init
Feature: Init writes the binding and nothing else
  `agentic-sdlc init` writes `.agents/binding.yml` from the package's template, filled from the git origin. Nothing else
  is installed in the product: the skills, agents, hooks and MCP server come from the plugin, the CLI reads its own
  package. It refuses a command line it does not understand before it writes, and says what to run next.

  Background:
    Given an installable package at version "9.9.9"

  Rule: Init writes the binding and no other file

    Scenario: Init writes the binding and points at the setup skill
      When I run the install command "init"
      Then the exit code is 0
      And the installed file ".agents/binding.yml" sets "board.adapter" to "github-issues"
      And a line of the output matches "^next: .*/agentic-sdlc:setup"
      And the installed file ".agents/skills" is absent
      And the installed file ".agents/scorers" is absent
      And the installed file ".agents/bin" is absent
      And the installed file ".agents/cli.json" is absent
      And the installed file ".agents/install.lock.json" is absent
      And the installed file ".claude" is absent
      And the installed file ".mcp.json" is absent
      And the installed file ".github" is absent
      And the installed file "AGENTS.md" is absent
      And the installed file "CLAUDE.md" is absent

    Scenario: Init leaves the adopter's AGENTS.md, CLAUDE.md and settings as they are
      Given the project has the file "AGENTS.md" holding "# Mine\n"
      And the project has the file "CLAUDE.md" holding "# Claude\n"
      And the project has the file ".claude/settings.json" holding '{"model":"mine"}'
      When I run the install command "init"
      Then the installed file "AGENTS.md" holds "# Mine\n"
      And the installed file "CLAUDE.md" holds "# Claude\n"
      And the installed file ".claude/settings.json" holds '{"model":"mine"}'

  Rule: An existing binding is never overwritten

    Scenario: A second init keeps the binding
      Given the project has the file ".agents/binding.yml" holding "version: 2\nmine: true\n"
      When I run the install command "init"
      Then the exit code is 0
      And the installed file ".agents/binding.yml" holds "version: 2\nmine: true\n"
      And the output has the line "kept .agents/binding.yml"

  Rule: Init refuses what it does not support, before it writes anything

    Scenario Outline: A bad command line writes nothing
      When I run the install command "init <args>"
      Then the exit code is 1
      And the installed file ".agents" is absent

      Examples:
        | args             |
        | --ref main       |
        | --force          |
        | --upgrade        |
        | --no-plugin      |
        | --harness claude |

  Rule: Init reads the project

    Scenario: Init reads the repo from a GitHub origin
      Given the project is a git repository with the origin "https://github.com/acme/shop.git"
      When I run the install command "init"
      Then the installed file ".agents/binding.yml" sets "board.options.repo" to "acme/shop"
      And the installed file ".agents/binding.yml" sets "forge.options.repo" to "acme/shop"
