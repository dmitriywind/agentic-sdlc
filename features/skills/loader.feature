# Source: src/skills.ts "readSkills"; src/gates.ts "skillPackCheck"
@skill:loader
Feature: The skill loader and the pack check catch a broken pack
  One loader reads the pack for validate, dispatch, the pack check, the ledger and bench. A step is the unit that runs;
  its id is `<skill>/<step>`, or the skill name alone for a one-step skill. Problems come back as errors and warnings,
  and the steps that are sound still load. These scenarios use small fixture packs.

  Rule: Declared steps and step files agree

    Scenario: A step in the frontmatter with no file is an error, and the other steps still load
      Given a skills folder holding the standard fixture pack
      And the pack file "plan/steps/shape.md" is removed
      When the pack is read
      Then the pack has an error mentioning "step shape has no file steps/shape.md"
      And the steps are "build/feedback, build/build, build/verify, build/open-pr, escalate, intake/triage, learn/propose, merge/land, plan/groom, review/review, review/ready, sdlc, ship/cut, steward/pr, steward/staging, steward/production"

    Scenario: A file in steps/ that the frontmatter does not declare is an error
      Given a skills folder holding the standard fixture pack
      And the pack file "plan/steps/extra.md" is:
        """
        extra
        """
      When the pack is read
      Then the pack has an error mentioning "steps/extra.md is not in metadata.steps"

  Rule: The check reads what a skill file says

    Scenario: A broken relative link is an error
      Given a skills folder holding the standard fixture pack
      And the pack file "build/SKILL.md" is:
        """
        ---
        name: build
        description: d
        metadata:
          tier: deep
        ---
        see [the contract](../sdlc/references/nope.md)
        """
      When the pack is checked
      Then the pack has an error mentioning "broken link ../sdlc/references/nope.md"

  Rule: A skill may call the CLI verbs that exist and none that were removed

    Scenario: The steward, next and the forge's close, label, release and deployments calls are known
      Given a skills folder holding the standard fixture pack
      And the pack file "build/SKILL.md" is:
        """
        ---
        name: build
        description: d
        metadata:
          tier: deep
        ---
        Run `agentic-sdlc steward staging`, then `agentic-sdlc next --scope prs --head feature/x`.
        Then `agentic-sdlc forge close 5`, `agentic-sdlc forge label 5 add rework`,
        `agentic-sdlc forge release 1.2.0 --target release/1.2.0` and `agentic-sdlc forge deployments --env staging`.
        """
      When the pack is checked
      Then the pack has no errors

    Scenario Outline: A removed verb or a flag a verb does not take is an error
      Given a skills folder holding the standard fixture pack
      And the pack file "build/SKILL.md" is:
        """
        ---
        name: build
        description: d
        metadata:
          tier: deep
        ---
        Run `agentic-sdlc <call>`.
        """
      When the pack is checked
      Then the pack has an error mentioning "<error>"

      Examples:
        | call                      | error                                   |
        | forge status 5            | 'forge status' is not a verb            |
        | forge automerge 5         | 'forge automerge' is not a verb         |
        | gate shipped              | 'gate shipped' is not a verb            |
        | gate approval --cr 5      | 'gate approval' is not a verb           |
        | next --scope prs --since  | '--since' is not a flag of 'next '      |

  Rule: The package ships a sound pack

    Scenario: The skills of this package load and every CLI call they name exists
      When the package's own pack is checked
      Then the pack has no errors
