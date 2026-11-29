# Source: src/board/page.ts "boardPage"; templates/board/index.html
@board:page
Feature: The board page shows the owner the whole board and lets the owner act
  `agentic-sdlc board page --out <dir>` writes one web page and its data file. The page has one column for each of the nine
  stages of the flow (Intake, Plan, Build, Review, Checks, Merge, Staging, Release, Production), found from the board status,
  the pull request's state and the shipped field; each card names its current step and who it waits for. The data file also
  holds the latest runs of the heartbeat ticket's ledger and the release candidate with what blocks it. The page shows the
  file read-only; with the claude.ai GitHub connector it acts (label changes, comments, a new Signal, the Release issue) and
  checks the open P0 and deploy Signals again before it opens the Release issue. It also lists the open pull requests and their
  current head live, and Approve reads the head at the click. Every project value comes from the binding.

  Background:
    Given the github-issues board adapter
    And the binding sets "board.statuses" to the list "Ideas, Signals, Backlog, Ready, In progress, In review, Done, Cancelled"
    And the binding sets "board.done_statuses" to the list "Done, Cancelled"
    And the binding sets "product.environments" to the list "staging, production"

  Scenario: The data file holds the open tickets, the tickets done lately and the milestone totals
    Given the board has no milestone support
    And the repo has these issues:
      | number | labels  | state  | closed at            | state reason | state line                   | milestone |
      | 1      |         |        |                      |              | status=Ready, priority=High  | M0        |
      | 2      |         | closed | 2026-11-27T10:00:00Z | completed    | status=Done                  | M0        |
      | 3      |         | closed | 2026-10-01T10:00:00Z | completed    | status=Done                  | M0        |
      | 4      |         | closed | 2026-11-27T10:00:00Z | not_planned  | status=Cancelled             | M0        |
      | 5      | signal  |        |                      |              |                              |           |
    When the factory builds the board page on "2026-11-28T12:00:00Z"
    Then the board data lists the open tickets "1, 5"
    And the board data lists the open tickets with the statuses "1=Ready, 5=Signals"
    And the board data lists the done tickets "2"
    And the board data has the milestone "M0" with 1 open and 2 closed

  Scenario: A ticket's hold, kind and priority come from the human label and the state line
    Given the repo has these issues:
      | number | labels    | state line                              |
      | 1      | needs-you | status=In review, priority=High, kind=bug |
    When the factory builds the board page on "2026-11-28T12:00:00Z"
    Then the board data marks the ticket "1" as held, kind "bug", priority "High"

  Scenario: The data file lists the open milestones by due date, the later one last
    Given the repo has these milestones:
      | number | title | due        | open | closed | state  |
      | 1      | Later |            | 2    | 0      | open   |
      | 2      | M2    | 2026-12-31 | 1    | 4      | open   |
      | 3      | M1    | 2026-12-01 | 3    | 1      | open   |
      | 4      | Old   | 2026-01-01 | 0    | 5      | closed |
      | 5      | Z     |            | 0    | 0      | open   |
    And the binding sets "board.later_milestone" to "Later"
    When the factory builds the board page on "2026-11-28T12:00:00Z"
    Then the board data lists the milestones "M1, M2, Z, Later"
    And the board data has the milestone "M2" as number 2, due "2026-12-31", with 1 open and 4 closed

  Scenario: The page has the nine stages and asks for the GitHub connector
    When the factory builds the board page on "2026-11-28T12:00:00Z"
    Then the page lists the stages "intake, plan, build, review, checks, merge, staging, release, production"
    And the page asks for the connector "GitHub" with the tools "list_issues, issue_read, issue_write, add_issue_comment, list_pull_requests, pull_request_read"

  Scenario: The page is told the bot logins, so a stranger's pull request never takes a card
    When the factory builds the board page on "2026-11-28T12:00:00Z"
    Then the page lists the bot logins "bot"

  Scenario: Each card sits in the stage its GitHub state says and names who it waits for
    Given the repo has these issues:
      | number | labels | state  | closed at            | state reason | state line                          |
      | 1      | signal |        |                      |              |                                     |
      | 2      | idea   |        |                      |              |                                     |
      | 3      |        |        |                      |              | status=Backlog                      |
      | 4      |        |        |                      |              | status=Ready, priority=High         |
      | 5      |        |        |                      |              | status=In progress                  |
      | 6      |        |        |                      |              | status=In review                    |
      | 7      |        |        |                      |              | status=In review                    |
      | 8      |        |        |                      |              | status=In review, lane=Full         |
      | 9      |        | closed | 2026-11-27T10:00:00Z | completed    | status=Done, shipped=On staging     |
      | 10     |        | closed | 2026-11-27T10:00:00Z | completed    | status=Done, shipped=In release     |
      | 11     |        | closed | 2026-11-27T10:00:00Z | completed    | status=Done, shipped=On production  |
    And these pull requests are open:
      | number | draft | closes | checks  |
      | 20     | yes   | 5      | none    |
      | 21     |       | 6      | pending |
      | 22     |       | 7      | failure |
      | 23     |       | 8      | success |
    When the factory builds the board page on "2026-11-28T12:00:00Z"
    Then the board data places the cards "1=intake:intake/triage:agent, 2=intake:approve idea:you, 3=plan:plan/groom:agent, 4=build:build/build:agent, 5=review:review/review:agent, 6=checks:product CI:product, 7=checks:steward/pr:agent, 8=merge:approve PR:you, 9=staging:product CD:product, 10=release:product CD:product, 11=production:-:-"

  Scenario: An approved pull request goes to the agent to land, and a hold waits for the owner
    Given the repo has these issues:
      | number | state line                  |
      | 1      | status=In review, lane=Full |
      | 2      | status=In review, lane=Full |
    And these pull requests are open:
      | number | draft | closes | checks  | labels    |
      | 20     |       | 1      | success |           |
      | 21     |       | 2      | success | needs-you |
    And the binding sets "owners.product" to "po"
    And the pull request 20 has an approve comment by "PO" for the head "h20"
    When the factory builds the board page on "2026-11-28T12:00:00Z"
    Then the board data places the cards "1=merge:merge/land:agent, 2=merge:approve PR:you"
    And the board data gives the card "1" the head "h20"

  Scenario Outline: Only a product owner's approve comment for the current head counts, else the pull request waits for you
    Given the repo has these issues:
      | number | state line                  |
      | 1      | status=In review, lane=Full |
    And these pull requests are open:
      | number | draft | closes | checks  |
      | 20     |       | 1      | success |
    And the binding sets "owners.product" to "po"
    And the pull request 20 has an approve comment by <who> for the head "<head>"
    When the factory builds the board page on "2026-11-28T12:00:00Z"
    Then the board data places the cards "1=<card>"

    Examples:
      | who        | head | card                   |
      | "po"       | h20  | merge:merge/land:agent |
      | "po"       | h19  | merge:approve PR:you   |
      | "stranger" | h20  | merge:approve PR:you   |

  Scenario: The approval label alone is not an approval
    Given the repo has these issues:
      | number | state line                  |
      | 1      | status=In review, lane=Full |
    And these pull requests are open:
      | number | draft | closes | checks  |
      | 20     |       | 1      | success |
    And the binding sets "owners.product" to "po"
    And the pull request 20 was labeled "approved" by "po"
    When the factory builds the board page on "2026-11-28T12:00:00Z"
    Then the board data places the cards "1=merge:approve PR:you"

  Scenario: The Release button offers the newest commit whose tickets are all on staging
    Given the repo has these issues:
      | number | state  | closed at            | state reason | state line                      |
      | 1      | closed | 2026-11-20T10:00:00Z | completed    | status=Done, shipped=On staging |
      | 2      | closed | 2026-11-21T10:00:00Z | completed    | status=Done, shipped=On staging |
      | 3      | closed | 2026-11-22T10:00:00Z | completed    | status=Done                     |
    And these pull requests are merged, newest first:
      | number | closes | merge sha |
      | 32     | 3      | ccc       |
      | 31     | 2      | bbb       |
      | 30     | 1      | aaa       |
    And the newest staging deployment is "success"
    And the repo has the tags "v2026.11.1, v2026.11.2, v2026.10.7"
    When the factory builds the board page on "2026-11-28T12:00:00Z"
    Then the board data says the release candidate is "bbb" as version "2026.11.3" with the tickets "1, 2"
    And the board data says the release is not blocked

  Scenario: The release is blocked by a red staging, an open P0 and an open deploy Signal, each named
    Given the repo has these issues:
      | number | labels | state  | closed at            | state reason | state line                                 |
      | 1      |        | closed | 2026-11-20T10:00:00Z | completed    | status=Done, shipped=On staging            |
      | 4      |        |        |                      |              | status=Ready, priority=P0                  |
      | 5      | signal |        |                      |              | status=Signals, source=deploy              |
    And these pull requests are merged, newest first:
      | number | closes | merge sha |
      | 30     | 1      | aaa       |
    And the newest staging deployment is "failure"
    When the factory builds the board page on "2026-11-28T12:00:00Z"
    Then the board data says the release is blocked by "the newest staging deployment is failure; open P0 #4; open deploy Signal #5"

  Scenario: A merged ticket that is not on staging blocks every commit from it up
    Given the repo has these issues:
      | number | state  | closed at            | state reason | state line  |
      | 3      | closed | 2026-11-22T10:00:00Z | completed    | status=Done |
    And these pull requests are merged, newest first:
      | number | closes | merge sha |
      | 32     | 3      | ccc       |
    And the newest staging deployment is "success"
    When the factory builds the board page on "2026-11-28T12:00:00Z"
    Then the board data says the release is blocked by "every merged commit has a ticket not yet on staging: #3"

  Scenario: With three environments the first one gates the release and the last one is production
    Given the binding sets "product.environments" to the list "dev, staging, production"
    And the repo has these issues:
      | number | state  | closed at            | state reason | state line                      |
      | 1      | closed | 2026-11-20T10:00:00Z | completed    | status=Done, shipped=On dev     |
      | 2      | closed | 2026-11-21T10:00:00Z | completed    | status=Done, shipped=On staging |
      | 3      | closed | 2026-11-22T10:00:00Z | completed    | status=Done, shipped=On production |
    And these pull requests are merged, newest first:
      | number | closes | merge sha |
      | 32     | 3      | ccc       |
      | 31     | 2      | bbb       |
      | 30     | 1      | aaa       |
    And the newest dev deployment is "success"
    And the repo has the tags "v2026.11.1"
    When the factory builds the board page on "2026-11-28T12:00:00Z"
    Then the board data says the release candidate is "ccc" as version "2026.11.2" with the tickets "1, 2"
    And the board data says the release is not blocked

  Scenario: One environment has nothing to release to
    Given the binding sets "product.environments" to the list "production"
    When the factory builds the board page on "2026-11-28T12:00:00Z"
    Then the board data says the release is blocked by "a release needs two environments"

  Scenario: Semver bumps the patch of the newest tag
    Given the binding sets "vcs.version_scheme" to "semver"
    And the repo has these issues:
      | number | state  | closed at            | state reason | state line                      |
      | 1      | closed | 2026-11-20T10:00:00Z | completed    | status=Done, shipped=On staging |
    And these pull requests are merged, newest first:
      | number | closes | merge sha |
      | 30     | 1      | aaa       |
    And the newest staging deployment is "success"
    And the repo has the tags "v1.2.3, v1.10.0"
    When the factory builds the board page on "2026-11-28T12:00:00Z"
    Then the board data says the release candidate is "aaa" as version "1.10.1" with the tickets "1"

  Scenario: The data file lists the latest runs of the heartbeat ticket, newest first
    Given the binding sets "heartbeat.ticket" to "9"
    And the binding sets "owners.bots" to the list "bot"
    And the heartbeat ticket 9 holds these runs:
      | at                   | step         | model  | result | ticket |
      | 2026-11-28T09:00:00Z | build/build  | sonnet | done   | 4      |
      | 2026-11-28T10:00:00Z | review/review | sonnet | failed | 4      |
    When the factory builds the board page on "2026-11-28T12:00:00Z"
    Then the board data lists the runs "review/review=failed#4, build/build=done#4"

  Scenario: The page takes its values from the binding, and ticket text cannot open a script
    Given the binding sets "priorities" to the list "P0, </script><b>"
    When the factory builds the board page on "2026-11-28T12:00:00Z"
    Then the page names the repo "o/r" and the environments "staging, production"
    And the page maps the shipped value "In release" to the environment "staging"
    And the page holds no "</script><b>"

  Scenario: A board that is not GitHub Issues has no page
    Given the binding sets "board.adapter" to "local"
    When the factory builds the board page on "2026-11-28T12:00:00Z"
    Then the verb fails matching "needs the github-issues board"

  Scenario: The release candidate follows merge order, not update order
    Given the repo has these issues:
      | number | state  | closed at            | state reason | state line                      |
      | 1      | closed | 2026-11-20T10:00:00Z | completed    | status=Done, shipped=On staging |
      | 2      | closed | 2026-11-21T10:00:00Z | completed    | status=Done, shipped=On staging |
    And these pull requests are merged, listed by last update:
      | number | closes | merge sha | merged at            |
      | 30     | 1      | aaa       | 2026-11-20T10:00:00Z |
      | 31     | 2      | bbb       | 2026-11-21T10:00:00Z |
    And the newest staging deployment is "success"
    And the repo has the tags "v2026.11.1"
    When the factory builds the board page on "2026-11-28T12:00:00Z"
    Then the board data says the release candidate is "bbb" as version "2026.11.2" with the tickets "1, 2"
