# Source: src/gates.ts "signal"
@gate:signal
Feature: Gate signal
  One verb files a Signal for any source: an alert, a silent factory, a failed deploy. The Signal is a ticket at Signals
  with the `signal` label; its source, and when given its environment and severity, are fields of the ticket. A Signal with the
  same source and title that is still open gets the new body as a comment, so a repeating alert is one ticket, not a flood.

  Scenario: A new Signal is created at Signals with its source and a redacted body
    When the signal gate runs for the source "alert" with the title "Disk full" and the body "host db1 token abcdefghijklmnopqrstuvwxyz0123456789"
    Then the gate result "created" is "true"
    And one Signal is opened with the labels "signal"
    And the ticket "n1" has the field "source" "alert"
    And the Signal body does not mention "abcdefghijklmnopqrstuvwxyz0123456789"

  Scenario: The environment and the severity are stored as fields
    When the signal gate runs for the source "alert" with the title "Disk full" in the environment "production" with the severity "P1"
    Then the ticket "n1" has the field "env" "production"
    And the ticket "n1" has the field "priority" "P1"

  Scenario: A severity the binding does not know is refused
    When the signal gate runs for the source "alert" with the title "Disk full" in the environment "production" with the severity "urgent"
    Then the gate fails with "--severity is one of P0, P1, P2"
    And no Signal is opened

  Scenario: The same source and title, case and spacing aside, comments on the open Signal
    Given these tickets are on the board:
      | id | status  | labels | title     | source |
      | 5  | Signals | signal | Disk full | alert  |
    When the signal gate runs for the source "alert" with the title "disk  FULL" and the body "again at 10:05"
    Then the gate result "created" is "false"
    And the gate result "id" is "5"
    And no Signal is opened
    And the Signal "5" is commented with "again at 10:05"

  Scenario: The same title from another source is a different Signal
    Given these tickets are on the board:
      | id | status  | labels | title     | source |
      | 5  | Signals | signal | Disk full | alert  |
    When the signal gate runs for the source "deploy" with the title "Disk full" and the body "x"
    Then the gate result "created" is "true"
