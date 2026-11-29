# Source: src/status.ts "liveStatus" and "cli"; skills/setup/SKILL.md "Answer from the state"
@cli:status
Feature: Status says what waits on the person and what the next cycle does
  `agentic-sdlc status` composes validate, the holds, the open CRs that wait for the owner's approval, `next` and the ledger into one
  compact report: the setup skill answers "what now" from it alone.

  Background:
    Given a cycle on the local board

  Scenario: A hold and a CR waiting for the owner's approval are both listed, with the label that approves
    Given these tickets:
      | id | status    | labels      |
      | 3  | Ready     | needs-human |
      | 4  | In review |             |
    And the open CR "9" closes "4" and waits for an approval by "po"
    When the person asks for the status
    Then the status waits on the hold of "3"
    And the status waits on the approval of CR "9" by "po" with the label "approved"

  Scenario: A CR whose current head the owner approved with an approve comment waits for nothing
    Given these tickets:
      | id | status    |
      | 4  | In review |
    And the open CR "9" closes "4" and waits for an approval by "po"
    And the owner "po" approved the head "h1" of CR "9"
    When the person asks for the status
    Then the status waits on no approval

  Scenario: An approval of an older head, or by a stranger, is not an approval
    Given these tickets:
      | id | status    |
      | 4  | In review |
      | 5  | In review |
    And the open CR "9" closes "4" and waits for an approval by "po"
    And the open CR "10" closes "5" and waits for an approval by "po"
    And the owner "po" approved the head "h0" of CR "9"
    And the owner "stranger" approved the head "h1" of CR "10"
    When the person asks for the status
    Then the status waits on the approval of CR "9" by "po" with the label "approved"
    And the status waits on the approval of CR "10" by "po" with the label "approved"

  Scenario: The steps only the person can take include merging the binding PR
    When the person steps are listed
    Then the person steps include "Merge the binding PR"
