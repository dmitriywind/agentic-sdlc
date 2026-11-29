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

  Scenario: Existing labels are reported beside the created ones
    Given the github-issues board adapter
    And the binding sets "heartbeat.ticket" to "unresolved: the heartbeat ticket id"
    And the repo has the labels "idea, rework"
    When the factory bootstraps the board
    Then the bootstrap created the labels "signal, needs-you, approved, release"
    And the bootstrap found the labels "idea, rework"

  Scenario: Old 0.2 labels the binding knows move into the state line once, on open and closed issues
    Given the github-issues board adapter
    And the binding sets "heartbeat.ticket" to "unresolved: the heartbeat ticket id"
    And the binding sets "board.statuses" to the list "Ready, Done"
    And the binding sets "sizes" to the list "S, M"
    And the binding sets "priorities" to the list "High, Low"
    And the binding sets "board.signal_streams" to the list "deploy"
    And the binding sets "product.environments" to the list "staging, production"
    And the repo has the labels "status:Ready, status:Done"
    And the repo has these issues:
      | number | labels                                                                                     | state  | state reason | state line   |
      | 5      | status:Ready, size:M, priority:High, lane:Fast, signal:deploy, bug, env:staging, needs-you |        |              |              |
      | 6      | status:Done, shipped:On staging, release_version:2026.11.1, feature                        | closed | completed    | status=Done  |
      | 7      | size:S, rework                                                                             |        |              | status=Ready |
      | 8      | needs-you                                                                                  |        |              |              |
      | 9      | status:Done                                                                                | closed | completed    |              |
      | 10     | priority:Urgent, size:L, lane:Sideways, bug                                                |        |              |              |
    When the factory bootstraps the board
    Then the bootstrap migrated the issues "5, 6, 7, 9, 10"
    And the issue 5 has the labels "bug, needs-you, signal"
    And the issue 5 has the state "status=Ready, size=M, priority=High, lane=Fast, source=deploy, kind=bug, env=staging"
    And the issue 6 has the labels "release_version:2026.11.1, feature"
    And the issue 6 has the state "status=Done, shipped=On staging, kind=feature"
    And the issue 7 has the labels "rework"
    And the issue 7 has the state "status=Ready, size=S"
    And the issue 9 has the labels ""
    And the issue 9 has no state line
    And the issue 10 has the labels "priority:Urgent, size:L, lane:Sideways, bug"
    And the issue 10 has the state "kind=bug"
    When the factory bootstraps the board
    Then the bootstrap migrated the issues ""

  Scenario: A stranger's issue with a state line in its body and no trusted state comment gets one, once
    Given the github-issues board adapter
    And the binding sets "heartbeat.ticket" to "unresolved: the heartbeat ticket id"
    And the repo has these issues:
      | number | author   | state line           |
      | 5      | stranger | status=Ready, size=S |
      | 6      | stranger | status=Ready         |
      | 7      | fo       | status=Ready         |
      | 8      | stranger |                      |
    And the issue 6 has the comment by "bot" saying '<!-- agentic-sdlc:state {"status":"In progress"} -->'
    When the factory bootstraps the board
    Then the bootstrap migrated the issues "5"
    And the issue 5 has the state comment "Ready"
    When the factory bootstraps the board
    Then the bootstrap migrated the issues ""

  Scenario: A repo with no status label shows no 0.2 trace, so no issue is touched
    Given the github-issues board adapter
    And the binding sets "heartbeat.ticket" to "unresolved: the heartbeat ticket id"
    And the binding sets "sizes" to the list "S, M"
    And the repo has these issues:
      | number | labels  |
      | 5      | size:M, bug |
    When the factory bootstraps the board
    Then the bootstrap migrated the issues ""
    And the issue 5 has the labels "size:M, bug"
    And the issue 5 has no state line
