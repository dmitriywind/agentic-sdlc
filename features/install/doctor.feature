# Source: src/install.ts "doctor", "trunkProtection", "labelNames", "OWNER_TODOS", "probeFailure"
@cli:doctor
Feature: Doctor checks the binding, the connections and the board, and lists the owner's to-dos
  `agentic-sdlc doctor` validates, then probes the board, the forge and the vcs, checks that the six labels and the
  heartbeat ticket are readable on the board and that the trunk's ruleset requires status checks, and prints the steps
  only the owner can take (`todo:` lines). It checks nothing in the product's files: nothing of the factory is installed
  there. A line starts with `ok`, `warn` or `fail`; a `fail` makes doctor exit 1.

  Rule: The trunk must enforce status checks

    Background:
      Given the binding sets "forge.options.repo" to "o/r"

    Scenario: A ruleset that requires checks blocks a merge
      Given the trunk rules require the checks:
        | context |
        | test    |
      When doctor checks the trunk protection
      Then doctor line 1 is "ok   trunk protection: required checks block merge"

    Scenario: A ruleset with no required check fails
      Given the trunk rules require the checks:
        | context |
      When doctor checks the trunk protection
      Then doctor line 1 is "fail trunk protection: no required status checks"

  Rule: A failed probe says why and shows no secret

    Scenario: The line holds the command and the first line of its error, with the value of every env var the binding names masked
      Given the binding sets "forge.options.token_env" to "GH_PAT_X"
      And the environment variable "GH_PAT_X" is "hunter2hunter2"
      When a probe fails with the message "Command failed: gh api repos/acme/shop/pulls\nHTTP 403: bad credentials hunter2hunter2\nmore"
      Then doctor line 1 is "Command failed: gh api repos/acme/shop/pulls (HTTP 403: bad credentials ***)"

  Rule: The forge probe reads check data

    Scenario: A token that cannot read checks fails doctor
      Given an installable package at version "9.9.9"
      And I run the install command "init"
      And the installed binding is the shipped template on a local board with the heartbeat ticket "1"
      And the forge lists one pull request but refuses check data
      When doctor runs against the fake forge
      Then the forge was asked for check runs
      And the exit code is 1
      And a line of the output matches "^fail forge\.list:"

  Rule: Doctor prints the owner's to-dos and checks the labels and the heartbeat ticket

    Scenario: The to-dos are listed, and each label and the heartbeat ticket are probed on the board
      Given an installable package at version "9.9.9"
      And I run the install command "init"
      And the installed binding is the shipped template on a local board with the heartbeat ticket "1"
      And the forge lists one pull request but refuses check data
      When doctor runs against the fake forge
      Then a line of the output matches "^todo: install the Claude GitHub App"
      And a line of the output matches "^todo: protect the trunk"
      And a line of the output matches "^(ok  |fail) label approved"
      And a line of the output matches "^(ok  |fail) heartbeat ticket"
      And no line of the output matches "launcher|cli pin|workflow"
