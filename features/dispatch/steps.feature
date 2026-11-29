# Source: src/dispatch.ts "cli", "stepLimits", "modelFor"; references/architecture.md section 7
@cli:dispatch
Feature: Dispatch takes step ids and finds the step's overrides
  `agentic-sdlc dispatch <skill>[/<step>]` starts one step of the CLI's own pack. The id is `<skill>/<step>`, or the
  skill alone when it has one step. The step's overrides (model, caps) are the first entry the binding holds for the
  step, then for its skill, then the default.

  Background:
    Given the skill pack of the CLI package

  Rule: The id names a step of the CLI's own pack

    Scenario Outline: An unknown id or a bare multi-step skill is a usage error that lists the valid ids
      When dispatch runs "<id> --ticket 1"
      Then the exit code is 2
      And the output matches "unknown step '<id>'.*valid ids: .*build/build.*plan/shape"

      Examples:
        | id   |
        | plan |

  Rule: A product holds only its binding

    Scenario: A stray .agents/skills folder is not read
      Given the project has the file ".agents/skills/build/SKILL.md" holding "---\nname: build\n---\nstray"
      And the project has the file ".agents/skills/stray/SKILL.md" holding "---\nname: stray\nmetadata:\n  tier: fast\n---\n"
      When dispatch runs "build/build --ticket 1"
      Then the exit code is 0
      When dispatch runs "stray --ticket 1"
      Then the exit code is 2

  Rule: The overrides are looked up by step, then by skill, then by default

    Background:
      Given the executor "default" is '{"max_turns":1}'
      And the executor "plan" is '{"max_turns":2}'
      And the executor "plan/shape" is '{"max_turns":3}'

    Scenario Outline: The most specific entry wins
      When dispatch runs "<id> --ticket 1"
      Then the result "limits.max_turns" is "<turns>"

      Examples:
        | id          | turns |
        | plan/shape  | 3     |
        | plan/groom  | 2     |
        | build/build | 1     |

  Rule: A step on the factory or an environment needs no ticket or CR

    Scenario Outline: learn/propose and the steward steps start with neither
      When dispatch runs "<id>"
      Then the result "kind" is "harness"

      Examples:
        | id                 |
        | learn/propose      |
        | steward/staging    |
        | steward/production |

    Scenario: steward/pr works on a CR, so it needs one
      When dispatch runs "steward/pr"
      Then the exit code is 2

    Scenario: Any other step with neither is a usage error
      When dispatch runs "build/build"
      Then the exit code is 2

  Rule: Every step that is not CLI glue is dispatched at its own tier, and the output states the model

    Scenario Outline: The steps the router once ran itself start as subagents of their tier
      Given the binding sets "models.fast" to "m-fast"
      And the binding sets "models.balanced" to "m-balanced"
      When dispatch runs "<id> --ticket 1"
      Then the result "tier" is "<tier>"
      And the result "model" is "<model>"

      Examples:
        | id            | tier     | model      |
        | build/open-pr | fast     | m-fast     |
        | review/ready  | fast     | m-fast     |
        | merge/land    | fast     | m-fast     |
        | escalate      | fast     | m-fast     |
        | review/review | balanced | m-balanced |

    Scenario: executors.<skill>/<step>.model overrides the tier's model for that step alone
      Given the binding sets "models.fast" to "m-fast"
      And the executor "merge/land" is '{"model":{"id":"custom"}}'
      When dispatch runs "merge/land --ticket 1"
      Then the result "model" is "custom"
