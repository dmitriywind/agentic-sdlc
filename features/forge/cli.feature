# Source: src/forge/index.ts "cli", "VERBS"; src/forge/util.ts "parseStrict", "bodyFile", "guard"
@cli:forge
Feature: The forge CLI prints JSON and exits with a clear code
  `agentic-sdlc forge <verb>` prints its result as JSON on stdout. Exit 0 is success, 1 a failure of the forge, 2 a
  usage error: a verb or a flag it does not know, a flag without its value, a value of the wrong kind, a file it cannot
  read. `--k=v` is the same as `--k v`.

  Background:
    Given the github forge for the repo "o/r"
    And the repo has the open pull request 7

  Rule: The result is JSON on stdout

    Scenario: A CR is found by its sha, with the flag as --k=v
      Given the commit "abc1234" is listed under the pull requests "7 head abc1234"
      When the forge CLI runs "view --sha=abc1234"
      Then the exit code is 0
      And the result "n" is "7"

  Rule: The approval label is the owner's

    Scenario Outline: An agent never adds the approval label, in any case; removing it and other labels is fine
      When the forge CLI runs "label 7 <op> <label>"
      Then the exit code is <code>

      Examples:
        | op     | label    | code |
        | add    | approved | 2    |
        | add    | Approved | 2    |
        | remove | approved | 0    |
        | add    | rework   | 0    |

  Rule: The verbs that CI used to need are gone

    Scenario Outline: A removed verb is a usage error
      When the forge CLI runs "<verb> 7"
      Then the exit code is 2

      Examples:
        | verb      |
        | status    |
        | automerge |

  Rule: A deployment query names its environment

    Scenario: --env is required and --limit is a positive integer
      When the forge CLI runs "deployments"
      Then the exit code is 2
      When the forge CLI runs "deployments --env staging --limit 0"
      Then the exit code is 2
