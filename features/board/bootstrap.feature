# Source: src/board/index.ts "bootstrap"; src/board/github-issues.ts "bootstrap"
@board:bootstrap
Feature: Board bootstrap creates what the board needs, once
  `agentic-sdlc board bootstrap` creates exactly the six labels (signal, idea, the human label, the approval label,
  rework, release) and, while heartbeat.ticket is unresolved, a heartbeat issue with no label and no state line, so it
  is off the board. A second run finds both and creates nothing.

  Scenario: The first run creates the missing labels and the heartbeat; the second creates nothing
    Given the github-issues board adapter
    And the binding sets "board.labels.human" to "needs-you"
    And the binding sets "heartbeat.ticket" to "unresolved: the heartbeat ticket id"
    And the repo has the labels "idea"
    When the factory bootstraps the board
    Then the bootstrap created the labels "signal, needs-you, approved, rework, release"
    And the bootstrap created a heartbeat ticket
    When the factory bootstraps the board
    Then the bootstrap created the labels ""
    And the bootstrap found the same heartbeat ticket

  Scenario: The statuses and fields of a ticket are never labels
    Given the github-issues board adapter
    And the binding sets "board.statuses" to the list "Signals, Ready"
    And the binding sets "board.signal_streams" to the list "owner"
    And the binding sets "heartbeat.ticket" to "unresolved: the heartbeat ticket id"
    When the factory bootstraps the board
    Then the repo has the labels exactly "signal, idea, needs-you, approved, rework, release"
