# Source: src/forge/github.ts "view", "viewBySha", "diff", "list", "approvals", "run"; src/ports.ts "parseCloses"; references/architecture.md section 3.2
@cli:forge
Feature: The github forge reads a CR from the REST API
  The forge port gives a CR as one value: its checks, its draft state, how far behind the trunk it is, the ticket it
  closes. The github adapter builds it from the pull, the check runs and the commit statuses of its head, and takes
  only numbers and hex shas as ids, so nothing else reaches `gh api`.

  Background:
    Given the github forge for the repo "o/r"

  Rule: A CR is built from the pull, the check runs and the commit statuses of its head

    Scenario: The newest check run of a name counts, and the commit statuses are checks too
      Given the repo has the open pull request 5 at the head "h"
      And the head "h" has the check runs:
        | id | name | status      | conclusion |
        | 3  | ci   | completed   | success    |
        | 2  | e2e  | in_progress |            |
        | 1  | ci   | completed   | failure    |
      And the head "h" has the commit statuses:
        | context | state |
        | review  | error |
      When the forge runs view on "5"
      Then the forge reads "checks" as "ci=success, e2e=pending, review=failure"

  Rule: The head's push time is the one the PR's timeline records

    Scenario: A sha reused from another branch has no push of its own, and the force push of the head decides
      Given the repo has the open pull request 5 at the head "h"
      And the CR 5 has the timeline:
        | event                 | sha   | at                   |
        | committed             | other | 2026-11-01T10:00:00Z |
        | head_ref_force_pushed | h     | 2026-11-03T09:00:00Z |
      When the forge runs view on "5"
      Then the forge reads "pushedAt" as "2026-11-03T09:00:00.000Z"

    Scenario: A commit's own date is the author's clock, never the time of a push
      Given the repo has the open pull request 5 at the head "h"
      And the CR 5 has the timeline:
        | event     | sha | at                   |
        | committed | h   | 2026-11-02T09:00:00Z |
      When the forge runs view on "5"
      Then the forge reads "pushedAt" as nothing

    Scenario: A head the timeline never mentions has an unknown push time
      Given the repo has the open pull request 5 at the head "h"
      And the CR 5 has the timeline:
        | event     | sha   | at                   |
        | committed | other | 2026-11-01T10:00:00Z |
      When the forge runs view on "5"
      Then the forge reads "pushedAt" as nothing

  Rule: The deployments of an environment come newest first with their latest status

    Scenario: Each deployment carries the state of its newest status; one with none is pending
      Given the repo has the deployments of "staging":
        | id | sha  | ref    | created              | state   | url |
        | 12 | bbbb | main   | 2026-11-02T10:00:00Z | failure | u2  |
        | 11 | aaaa | main   | 2026-11-01T10:00:00Z | success | u1  |
        | 10 | 9999 | main   | 2026-10-31T10:00:00Z |         |     |
      And the repo has the deployments of "production":
        | id | sha  | ref    | created              | state   | url |
        | 20 | cccc | main   | 2026-11-02T10:00:00Z | success | u3  |
      When the forge CLI runs "deployments --env staging"
      Then the exit code is 0
      And the output says "\"id\":\"12\",\"sha\":\"bbbb\",\"ref\":\"main\",\"state\":\"failure\""
      And the output says "\"state\":\"success\",\"createdAt\":\"2026-11-01T10:00:00Z\",\"url\":\"u1\""
      And the output says "\"id\":\"10\",\"sha\":\"9999\",\"ref\":\"main\",\"state\":\"pending\""
