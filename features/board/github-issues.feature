# Source: src/board/github-issues.ts; references/architecture.md section 3.1
@board:github-issues
Feature: The github-issues board
  The board keeps a ticket's status and fields in one hidden line at the end of the issue body
  (`<!-- agentic-sdlc:state {"status":"Ready","since":"...","size":"S"} -->`), written with PATCH. Labels exist only
  for intake and human actions. The adapter speaks `gh api` under `repos/<owner>/<repo>/` only: never GraphQL,
  `gh issue` or `gh project`.

  Rule: The status is read from the issue's state, its state line or its labels

    Scenario: Each kind of issue reads at its status, and pull requests, release issues and the heartbeat are left out
      Given the github-issues board adapter
      And the binding sets "heartbeat.ticket" to "9"
      And the repo has these issues:
        | number | labels  | state  | state reason | state line                         | pull request | title                |
        | 1      |         |        |              | status=Ready, size=S, kind=bug     |              |                      |
        | 2      |         |        |              |                                    |              |                      |
        | 3      | signal  |        |              |                                    |              |                      |
        | 4      | idea    |        |              |                                    |              |                      |
        | 5      | release |        |              |                                    |              |                      |
        | 6      |         |        |              | status=Ready                       | yes          |                      |
        | 7      |         | closed | completed    | status=In review                   |              |                      |
        | 8      |         | closed | not_planned  | status=Ready                       |              |                      |
        | 9      |         |        |              |                                    |              | hb                   |
        | 10     | signal  |        |              | status=Backlog                     |              |                      |
        | 11     |         |        |              |                                    |              | agentic-sdlc heartbeat |
      When the factory lists every ticket, closed ones too
      Then the listed ticket ids are "1, 2, 3, 4, 7, 8, 10"
      And the listed ticket "1" has the status "Ready"
      And the listed ticket "2" has the status "Backlog"
      And the listed ticket "3" has the status "Signals"
      And the listed ticket "4" has the status "Ideas"
      And the listed ticket "7" has the status "Done"
      And the listed ticket "8" has the status "Cancelled"
      And the listed ticket "10" has the status "Backlog"
      And the listed ticket "1" has the fields "size=S, kind=bug"
      And every call is a gh api call under the repo, never GraphQL, gh issue or gh project

    Scenario: The state line of a stranger's issue is ignored whole
      Given the github-issues board adapter
      And the binding sets "owners.product" to "po"
      And the repo has these issues:
        | number | author   | labels | state line                                   |
        | 1      | stranger |        | status=Ready, size=S, lane=Fast, priority=P0 |
        | 2      | fo       |        | status=Ready, size=S, lane=Fast, priority=P0 |
        | 3      | po       |        | status=Ready, size=S, lane=Fast              |
        | 4      | bot      |        | status=Ready, size=S, lane=Fast              |
      When the factory lists every ticket, closed ones too
      Then the listed ticket "1" has the status "Backlog"
      And the listed ticket "1" has the fields ""
      And the listed ticket "2" has the fields "size=S, priority=P0, lane=Fast"
      And the listed ticket "3" has the fields "size=S, lane=Fast"
      And the listed ticket "4" has the fields "size=S, lane=Fast"

    Scenario: The status changed time is the state line's since, or the close time of a closed issue
      Given the github-issues board adapter
      And the repo has these issues:
        | number | labels | state  | closed at            | state reason | state line   | since                |
        | 1      |        |        |                      |              | status=Ready | 2026-11-20T08:00:00Z |
        | 2      |        | closed | 2026-11-27T10:00:00Z | completed    | status=Done  | 2026-11-01T00:00:00Z |
      When the factory lists every ticket, closed ones too
      Then the listed ticket "1" has the status changed at "2026-11-20T08:00:00Z"
      And the listed ticket "2" has the status changed at "2026-11-27T10:00:00Z"

    Scenario: Moving a stranger's issue posts a state comment and leaves its body, which is read back
      Given the github-issues board adapter
      And the repo has these issues:
        | number | author   | state line   |
        | 5      | stranger | status=Ready |
      When the factory moves the ticket "5" to "In progress"
      Then the issue 5 has the state comment "In progress"
      And the returned ticket has the status "In progress"

    Scenario: A state comment by a stranger does not count
      Given the github-issues board adapter
      And the repo has these issues:
        | number | author   |
        | 5      | stranger |
      And the issue 5 has the comment by "mallory" saying '<!-- agentic-sdlc:state {"status":"Ready","lane":"Fast"} -->'
      When the factory lists every ticket, closed ones too
      Then the listed ticket "5" has the status "Backlog"
      And the listed ticket "5" has the fields ""

    Scenario: A state comment counts only when the marker is its whole body
      Given the github-issues board adapter
      And the repo has these issues:
        | number | author   |
        | 5      | stranger |
      And the issue 5 has the comment by "bot" saying 'quoting <!-- agentic-sdlc:state {"status":"Ready","lane":"Fast"} --> in a remark'
      When the factory lists every ticket, closed ones too
      Then the listed ticket "5" has the status "Backlog"
      And the listed ticket "5" has the fields ""

    Scenario: A state comment posted by an untrusted login is an error naming the login and the binding key
      Given the github-issues board adapter
      And the repo has these issues:
        | number | author   | state line   |
        | 5      | stranger | status=Ready |
      And the CLI posts its comments as "mallory"
      When the factory moves the ticket "5" to "In progress"
      Then the verb fails matching "mallory.*owners\.bots"

    Scenario: The comments of a closed stranger's issue are not read on the list
      Given the github-issues board adapter
      And the repo has these issues:
        | number | author   | state  | state reason | closed at            |
        | 6      | stranger | closed | completed    | 2026-11-27T10:00:00Z |
        | 7      | stranger |        |              |                      |
      And the issue 6 has the comment by "bot" saying '<!-- agentic-sdlc:state {"status":"Done","shipped":"On staging"} -->'
      And the issue 7 has the comment by "bot" saying '<!-- agentic-sdlc:state {"status":"Ready"} -->'
      When the factory lists every ticket, closed ones too
      Then the listed ticket "6" has the status "Done"
      And the listed ticket "7" has the status "Ready"
      And no call includes "issues/6/comments"
      And a call includes "issues/7/comments"

  Rule: The list is the open tickets, without their bodies

    Scenario: A closed ticket is listed only when asked for, and no ticket carries its body
      Given the github-issues board adapter
      And the repo has these issues:
        | number | state  | state reason | state line   |
        | 1      |        |              | status=Ready |
        | 2      | closed | completed    | status=Done  |
      When the factory lists the tickets in the status "Done"
      Then the listed ticket ids are ""
      When the factory lists every ticket, closed ones too
      Then the listed ticket ids are "1, 2"
      And the listed tickets carry no body

  Rule: A move rewrites the state line with one PATCH and leaves the labels alone

    Scenario: A move from the right status changes the status and its time, and keeps the fields and the labels
      Given the github-issues board adapter
      And the repo has these issues:
        | number | labels   | state line               | since                |
        | 7      | needs-you | status=Backlog, size=M   | 2026-11-01T00:00:00Z |
      When the factory moves the ticket "7" to "In progress" only from "Backlog"
      Then the returned ticket has the status "In progress"
      And the issue 7 has the state "status=In progress, size=M"
      And the issue 7 state line is stamped now
      And the issue 7 body starts with "text"
      And the issue 7 has the labels "needs-you"
      And every write is a PATCH of the issue, never a field call or a label call

    Scenario: A move from another status than the one required is refused and writes nothing
      Given the github-issues board adapter
      And the repo has these issues:
        | number | state line   | since                |
        | 7      | status=Ready | 2026-11-01T00:00:00Z |
      When the factory moves the ticket "7" to "In progress" only from "Backlog"
      Then the verb fails matching "7 is at Ready, not Backlog"
      And the issue 7 has the state "status=Ready"
      And the issue 7 state line is stamped "2026-11-01T00:00:00Z"

    Scenario: A plain issue the owner opened is Backlog, and a move gives it a state line
      Given the github-issues board adapter
      And the repo has these issues:
        | number | labels |
        | 7      | signal |
      When the factory moves the ticket "7" to "Ready" only from "Signals"
      Then the returned ticket has the status "Ready"
      And the issue 7 has the state "status=Ready"
      And the issue 7 has the labels "signal"

  Rule: A move to a done status closes the issue, and a move of a closed issue to an open status reopens it

    Scenario: Done closes as completed, Cancelled as not planned, and a later move reopens
      Given the github-issues board adapter
      And the repo has these issues:
        | number | state line     | since                |
        | 7      | status=Backlog | 2026-11-01T00:00:00Z |
        | 8      | status=Ready   | 2026-11-01T00:00:00Z |
      When the factory moves the ticket "7" to "Done"
      Then the returned ticket has the status "Done"
      And the issue 7 is closed with the reason "completed"
      When the factory moves the ticket "8" to "Cancelled"
      Then the returned ticket has the status "Cancelled"
      And the issue 8 is closed with the reason "not_planned"
      When the factory moves the ticket "7" to "Ready"
      Then the returned ticket has the status "Ready"
      And the issue 7 is open

  Rule: Create, set and close write the state line

    Scenario: Create writes the state line, the labels it was given and the milestone
      Given the github-issues board adapter
      And the repo has the labels "idea"
      And the repo has these issues:
        | number | state line     |
        | 1      | status=Backlog |
      And the repo has the milestone "M1" as number 3
      When the factory creates a ticket at "Ready" with the labels "idea, rework", the milestone "M1" and the parent "1"
      Then the repo has the labels exactly "idea, rework"
      And the returned ticket has the status "Ready"
      And the returned ticket has the body "b"

    Scenario: A field is set in the state line, cleared, and a ticket closed as not planned is Cancelled
      Given the github-issues board adapter
      And the repo has these issues:
        | number | labels   | state line                | since                |
        | 7      | needs-you | status=In review, size=M  | 2026-11-01T00:00:00Z |
      When the factory sets the field "size" of the ticket "7" to "L"
      Then the returned ticket has the fields "size=L"
      When the factory sets the field "source" of the ticket "7" to "deploy"
      Then the returned ticket has the fields "size=L, source=deploy"
      When the factory clears the field "size" of the ticket "7"
      Then the returned ticket has the fields "source=deploy"
      And the issue 7 has the state "status=In review, source=deploy"
      When the factory closes the ticket "7" as "not_planned"
      Then the returned ticket has the status "Cancelled"
      And the issue 7 is closed with the reason "not_planned"
      And the issue 7 has the labels "needs-you"

  Rule: Comments are paged and newest first

    Scenario: Comments are narrowed to those carrying a marker
      Given the github-issues board adapter
      And the repo has these issues:
        | number | state line   |
        | 7      | status=Ready |
      And the issue 7 has 120 comments saying "hi"
      And the comment 110 of the issue 7 says "hb\nx"
      When the factory reads the comments of the ticket "7" with the marker "hb"
      Then the comment ids are "110"

  Rule: A write is retried on a rate limit but not on a server error; a read is retried on both

    Scenario Outline: A failing gh is retried or not
      Given the github-issues board adapter
      And the repo has these issues:
        | number | state line   |
        | 7      | status=Ready |
      And gh fails 1 times with "<error>" before it answers
      When the factory <call>
      Then <then>

      Examples:
        | error                                                  | call                          | then                                       |
        | gh: HTTP 502: Bad Gateway                              | gets the ticket "7"           | the returned ticket has the status "Ready" |
        | gh: HTTP 403: You have exceeded a secondary rate limit | assigns the ticket "7" to "x" | the one patch sets the assignees to "x"    |

  Rule: Milestones are listed through the REST milestones of the repo

    Scenario: The milestones come with their counts and due date
      Given the github-issues board adapter
      And the repo has these milestones:
        | number | title | due        | open | closed | state  |
        | 1      | M1    | 2026-12-01 | 3    | 4      | open   |
        | 2      | Later |            | 0    | 0      | open   |
        | 3      | Old   | 2026-01-01 | 0    | 9      | closed |
      When the factory lists the milestones
      Then the listed milestone "M1" is number 1, due "2026-12-01", with 3 open and 4 closed issues, state "open"
      And the listed milestone "Later" is number 2, due "", with 0 open and 0 closed issues, state "open"
      And the listed milestone "Old" is number 3, due "2026-01-01", with 0 open and 9 closed issues, state "closed"
      And every call is a gh api call under the repo, never GraphQL, gh issue or gh project

  Rule: A release issue is read, moved and closed by its number, a reopened issue is not Done, and the state line may sit anywhere

    Scenario: A release issue can be read and closed as completed and as not planned
      Given the github-issues board adapter
      And the repo has these issues:
        | number | labels  |
        | 5      | release |
        | 6      | release |
      When the factory gets the ticket "5"
      Then the returned ticket has the status "Backlog"
      When the factory closes the ticket "5" as "completed"
      Then the returned ticket has the status "Done"
      When the factory closes the ticket "6" as "not_planned"
      Then the returned ticket has the status "Cancelled"

    Scenario: A reopened issue ignores the done status left in its state line
      Given the github-issues board adapter
      And the repo has these issues:
        | number | labels | state line  |
        | 7      |        | status=Done |
        | 8      | idea   | status=Cancelled |
      When the factory gets the ticket "7"
      Then the returned ticket has the status "Backlog"
      When the factory gets the ticket "8"
      Then the returned ticket has the status "Ideas"

    Scenario: Text after the state line keeps the status, and a write leaves one state line at the end
      Given the github-issues board adapter
      And the repo has these issues:
        | number | state line   | text after |
        | 7      | status=Ready | edited by hand |
      When the factory gets the ticket "7"
      Then the returned ticket has the status "Ready"
      When the factory moves the ticket "7" to "In progress" only from "Ready"
      Then the issue 7 has the state "status=In progress"
      And the issue 7 has exactly one state line
