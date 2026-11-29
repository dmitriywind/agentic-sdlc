# Source: src/board/outbox.ts "applyOutbox"; src/board/index.ts "page --apply"; templates/board/index.html (the outbox)
@board:outbox
Feature: The board page's outbox is applied at the next board update
  The page cannot clear a ticket's milestone or create or delete a milestone through its connector. It stores the
  wish as a document in its outbox; `agentic-sdlc board page --apply <dir>` applies each waiting document, oldest first,
  through the board. The text of a document is written by a viewer of the page: a document that is not strictly
  valid fails alone and nothing of it is applied.

  Background:
    Given the github-issues board adapter
    And the repo has these issues:
      | number | labels         | milestone |
      | 5      | status:Backlog | M1        |
    And the repo has these milestones:
      | number | title | due | open | closed | state |
      | 1      | M1    |     | 1    | 0      | open  |

  Scenario: A waiting document clears a milestone, creates one and deletes one
    Given the outbox holds the document "a":
      """
      {"kind":"milestone-clear","n":5,"state":"waiting","at":1}
      """
    And the outbox holds the document "b":
      """
      {"data":{"kind":"milestone-create","title":"M2","due":"2026-12-31","state":"waiting","at":2}}
      """
    And the outbox holds the document "c":
      """
      {"kind":"milestone-delete","title":"M1","state":"waiting","at":3}
      """
    When the factory applies the outbox
    Then the outbox result is "a:ok, b:ok, c:ok"
    And the issue 5 has no milestone
    And the repo has the milestones exactly "M2"
    And the repo milestone "M2" is due "2026-12-31T00:00:00Z"

  Scenario: The oldest document is applied first, and a document that is not waiting is left alone
    Given the outbox holds the document "x":
      """
      {"kind":"milestone-delete","title":"M2","state":"waiting","at":20}
      """
    And the outbox holds the document "y":
      """
      {"kind":"milestone-create","title":"M2","state":"waiting","at":10}
      """
    And the outbox holds the document "z":
      """
      {"kind":"milestone-delete","title":"M1","state":"failed","at":5}
      """
    When the factory applies the outbox
    Then the outbox result is "y:ok, x:ok"
    And the repo has the milestones exactly "M1"

  Scenario Outline: A document that is not valid fails alone and applies nothing
    Given the outbox holds the document "bad":
      """
      <document>
      """
    When the factory applies the outbox
    Then the outbox result is "bad:failed"
    And the outbox note of "bad" matches "<note>"
    And the issue 5 has the milestone "M1"
    And the repo has the milestones exactly "M1"

    Examples:
      | document                                                                        | note           |
      | {"kind":"label-delete","title":"M1","state":"waiting","at":1}                   | unknown kind   |
      | {"kind":"milestone-create","title":"","state":"waiting","at":1}                 | title must be  |
      | {"kind":"milestone-create","title":"a\u0007b","state":"waiting","at":1}         | title must be  |
      | {"kind":"milestone-delete","title":7,"state":"waiting","at":1}                  | title must be  |
      | {"kind":"milestone-create","title":"M2","due":"soon","state":"waiting","at":1}  | due must be    |
      | {"kind":"milestone-create","title":"M2","due":"2026-02-31","state":"waiting","at":1} | due must be |
      | {"kind":"milestone-clear","n":0,"state":"waiting","at":1}                       | n must be      |
      | {"kind":"milestone-clear","n":"5","state":"waiting","at":1}                     | n must be      |
      | not json                                                                        | not a document |
