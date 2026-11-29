# Source: src/binding.ts "loadBinding", "validateBinding" and "bindingWarnings"
@binding
Feature: A binding is validated before anything runs
  `agentic-sdlc validate` loads .agents/binding.yml and lists every broken rule as a problem. A binding with
  no problem is safe to run; a setting that would only show its fault in the first cycle is a warning, which does
  not fail validation.

  Background:
    Given a complete binding
    And the binding value "board.adapter" is '"github-issues"'
    And the binding value "board.options" is '{"repo":"o/r"}'
    And the binding value "board.labels" is '{"signal":"signal","idea":"idea","human":"needs-you","rework":"rework","release":"release"}'

  Rule: Each broken rule is reported on its own

    Scenario: A GitHub Issues board with its six labels is valid
      When the binding is validated
      Then validation finds no problems

    Scenario Outline: A broken key is named in a problem
      Given the binding value "<key>" is '<value>'
      When the binding is validated
      Then the problems mention "<problem>"

      Examples:
        | key                 | value                                        | problem                                                              |
        | board.adapter       | "x"                                          | board.adapter 'x'                                                    |
        | board.options       | {"repository":"o/r"}                         | board.options.repo is required                                       |
        | board.options       | {"repo":"o/r","stage":10}                    | board.options.stage is not read by adapter github-issues             |
        | board.labels        | {"human":"needs-you","signal":3}             | board.labels.signal must be a label name                             |
        | vcs.release_prefix  | ""                                           | vcs.release_prefix must not be empty                                 |
        | executors.x         | {"max_turns":0}                              | executors.x.max_turns must be a positive integer                     |
        | product.environments | ["production"]                             | add a staging environment: the release rule needs every Done ticket On <first> before a release |
        | product.slo         | {"change_failure_rate_max":1.5,"window_days":30} | change_failure_rate_max must be a number from 0 to 1             |

  Rule: A key the model dropped is a warning, never a problem

    Scenario Outline: A removed key still in the binding warns and does not fail validation
      Given the binding value "<key>" is '<value>'
      When the binding is validated
      Then validation finds no problems
      And the warnings mention "<key> was removed"

      Examples:
        | key                        | value                              |
        | board.env_labels           | ["env:staging"]                    |
        | board.fields               | {"size":"Size"}                    |
        | board.options.field_ids    | {"status":10}                      |
        | forge.review_check_name    | "review"                           |
        | forge.verify_check_name    | "Required"                         |
        | forge.planned_checks       | []                                 |
        | forge.provenance           | "warn"                             |
        | forge.deploy_workflows     | ["Deploy staging"]                 |
        | vcs.factory_change_pattern | "sdlc/<name>"                      |
        | paths.factory              | [".agents/**"]                     |
        | commands.proofs_on_base    | "npm test {files}"                 |
        | product.delivery           | "continuous"                       |
        | forge.ci_workflow          | "CI"                               |
        | paths.no_proof             | ["docs/**"]                        |
        | learning.judge_tier        | "fast"                             |
        | learning.bench_size        | 20                                 |
        | learning.bench_min_cases   | 20                                 |
        | learning.bench_trials      | 3                                  |
        | learning.bench_budget      | {"max_runs":10}                    |
        | learning.auto_merge_classes | ["tuning"]                        |
        | agent_command              | "claude -p"                        |
        | traces                     | {"uri":"s3://t/{run_id}"}          |

  Rule: A bot that is also a product owner is the solo setup, and warns

    Scenario: A cloud task acts as the owner's own account
      Given the binding value "owners.bots" is '["a"]'
      When the binding is validated
      Then validation finds no problems
      And the warnings mention "owners.bots lists 'a' (forge), which is also a product owner: solo identity: an approval label cannot be told from the agent's; the guard hook is the only check"

  Rule: An empty list of required checks is a warning

    Scenario: forge land merges nothing without checks
      Given the binding value "forge.required_checks" is '[]'
      When the binding is validated
      Then validation finds no problems
      And the warnings mention "forge.required_checks is empty"

  Rule: The product's own CI checks may stay unresolved until setup names them

    Scenario: required_checks left as the init hint is reported as unresolved, not as a bad list
      Given the binding value "forge.required_checks" is '"unresolved: the product CI checks the trunk ruleset requires"'
      When the binding is validated
      Then the problems mention "forge.required_checks is unresolved"
      And the problems do not mention "must be a list"

