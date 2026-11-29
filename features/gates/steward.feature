# Source: src/steward.ts "steward", "mergeShas"; src/forge/github.ts "deployments"
@gate:steward
Feature: The steward ships what the deployments ran
  `agentic-sdlc steward <env>` reads the GitHub deployments of the environment, newest first. Every Done ticket whose merged
  CRs are all at or before the newest successful deployment is `On <env>`; a ticket further along is never lowered. A failed
  newest deployment files a Signal with the source `deploy` and the environment. The binding of every scenario has the
  environments staging then production.

  Background:
    Given these tickets are on the board:
      | id | status  | shipped       |
      | 1  | Done    | Not shipped   |
      | 2  | Done    | Not shipped   |
      | 3  | Backlog | Not shipped   |
      | 4  | Done    | On production |
    And these CRs are on the forge:
      | cr | closes | merge |
      | m1 | 1      | m1    |
      | m2 | 2      | m2    |
      | m4 | 4      | m4    |

  Rule: The newest successful deployment ships the Done tickets merged in it

    Scenario: A Done ticket is On the environment; one further on, or not Done, is left alone
      Given these deployments of "staging" are on the forge, newest first:
        | id | sha  | state   |
        | 11 | sha1 | success |
      And every merge is an ancestor of the deployed revision
      When the steward runs for "staging"
      Then the gate result "sha" is "sha1"
      And the gate result "shipped" lists "1, 2"
      And the ticket "1" has Shipped "On staging"
      And the ticket "3" has Shipped "Not shipped"
      And the ticket "4" has Shipped "On production"

    Scenario: A merge that is not in the deployed revision ships nothing for that ticket
      Given these deployments of "staging" are on the forge, newest first:
        | id | sha  | state   |
        | 11 | sha1 | success |
      And the ancestry of the merges in the deployed revision is:
        | merge | ancestor |
        | m1    | yes      |
        | m2    | no       |
      When the steward runs for "staging"
      Then the gate result "shipped" lists "1"

    Scenario: A VCS that cannot tell the ancestry ships nothing
      Given these deployments of "staging" are on the forge, newest first:
        | id | sha  | state   |
        | 11 | sha1 | success |
      When the steward runs for "staging"
      Then the gate result "shipped" lists "nothing"
      And the ticket "1" has Shipped "Not shipped"
      And the gate result "unknown" is "true"

    Scenario: A merge the VCS cannot place (the deployed sha is not in a shallow checkout) is reported unknown, not silently skipped
      Given these deployments of "staging" are on the forge, newest first:
        | id | sha  | state   |
        | 11 | sha1 | success |
      And the ancestry of the merges in the deployed revision is:
        | merge | ancestor |
        | m1    | yes      |
        | m2    | unknown  |
      When the steward runs for "staging"
      Then the gate result "shipped" lists "1"
      And the gate result "unknown" is "true"

    Scenario: With no successful deployment nothing ships
      Given these deployments of "staging" are on the forge, newest first:
        | id | sha  | state       |
        | 11 | sha1 | in_progress |
      And every merge is an ancestor of the deployed revision
      When the steward runs for "staging"
      Then the gate result "shipped" lists "nothing"
      And the gate result "sha" is "<absent>"

  Rule: A later environment's value is never lowered

    Scenario: A slower deploy of an earlier environment keeps On production
      Given these deployments of "staging" are on the forge, newest first:
        | id | sha  | state   |
        | 11 | sha1 | success |
      And every merge is an ancestor of the deployed revision
      And a deploy of a later environment sets Shipped of the ticket "1" to "On production" while the steward runs
      When the steward runs for "staging"
      Then the gate result "shipped" lists "2"
      And the ticket "1" has Shipped "On production"

  Rule: The merged list is read once, and a search runs only for a ticket it does not place
    The github forge also searches merged CRs by the ticket they close; one failing search never stops the run.

    Background:
      Given these deployments of "staging" are on the forge, newest first:
        | id | sha  | state   |
        | 11 | sha1 | success |
      And every merge is an ancestor of the deployed revision
      And the forge can search merged CRs by the ticket they close

    Scenario: A merged list that places every ticket needs no search
      When the steward runs for "staging"
      Then the gate result "shipped" lists "1, 2"
      And the merged list was read 1 time
      And the forge was asked about the tickets "" only

    Scenario: Only a ticket the merged list does not show is searched for
      Given the merged list does not show the CR of the ticket "2" yet
      When the steward runs for "staging"
      Then the gate result "shipped" lists "1, 2"
      And the forge was asked about the tickets "2" only

    Scenario: A search that fails is reported for its ticket and the run goes on
      Given the merged list does not show the CR of the ticket "2" yet
      And the forge search of the ticket "2" fails
      When the steward runs for "staging"
      Then the gate result "shipped" lists "1"
      And the gate result "errors" is "2: closing search: search is down"

  Rule: A failed newest deployment files one Signal

    Scenario: The Signal names the source deploy and the environment
      Given these deployments of "staging" are on the forge, newest first:
        | id | sha          | state   | url    |
        | 12 | badbadbadbad | failure | ci-url |
        | 11 | sha1         | success |        |
      And every merge is an ancestor of the deployed revision
      When the steward runs for "staging"
      Then one Signal is opened with the labels "signal"
      And the ticket "n1" has the field "source" "deploy"
      And the ticket "n1" has the field "env" "staging"
      And the Signal body mentions "badbadbadbad"
      And the gate result "signal" is "n1"

    Scenario: The older success still ships its tickets while the newest failure files the Signal
      Given these deployments of "staging" are on the forge, newest first:
        | id | sha  | state   |
        | 12 | bad1 | failure |
        | 11 | sha1 | success |
      And every merge is an ancestor of the deployed revision
      When the steward runs for "staging"
      Then the gate result "shipped" lists "1, 2"

    Scenario: A re-run of the same failure opens no second Signal
      Given these tickets are on the board:
        | id | status  | labels | title                                            | source |
        | 9  | Signals | signal | Deploy to staging failed at bad1 (deployment 12) | deploy |
      And these deployments of "staging" are on the forge, newest first:
        | id | sha  | state   |
        | 12 | bad1 | failure |
      When the steward runs for "staging"
      Then no Signal is opened
      And the gate result "signal" is "9"

    Scenario: A Signal whose signal label triage removed is still found by its title
      Given these tickets are on the board:
        | id | status  | labels | title                                            | source |
        | 9  | Backlog |        | Deploy to staging failed at bad1 (deployment 12) | deploy |
      And these deployments of "staging" are on the forge, newest first:
        | id | sha  | state   |
        | 12 | bad1 | failure |
      When the steward runs for "staging"
      Then no Signal is opened
      And the gate result "signal" is "9"

    Scenario: A Signal already closed for the deployment is not filed again next run
      Given these tickets are on the board:
        | id | status    | labels | title                                            | source |
        | 9  | Cancelled | signal | Deploy to staging failed at bad1 (deployment 12) | deploy |
      And these deployments of "staging" are on the forge, newest first:
        | id | sha  | state   |
        | 12 | bad1 | failure |
      When the steward runs for "staging"
      Then no Signal is opened

    Scenario: A new failed deployment of the same environment is a new Signal
      Given these tickets are on the board:
        | id | status    | labels | title                                            | source |
        | 9  | Cancelled | signal | Deploy to staging failed at bad1 (deployment 12) | deploy |
      And these deployments of "staging" are on the forge, newest first:
        | id | sha  | state   |
        | 13 | bad2 | failure |
      When the steward runs for "staging"
      Then one Signal is opened with the labels "signal"

    Scenario: A failure that is not the newest deployment files nothing
      Given these deployments of "staging" are on the forge, newest first:
        | id | sha  | state   |
        | 12 | sha2 | success |
        | 11 | bad1 | failure |
      And every merge is an ancestor of the deployed revision
      When the steward runs for "staging"
      Then no Signal is opened

  Rule: The environment is one of the binding's

    Scenario: An unknown environment is refused
      When the steward runs for "mars"
      Then the gate fails with "unknown environment mars"
