# Source: src/dispatch.ts "cli" (the start record), "modelFor"
@cli:dispatch
Feature: Every dispatch prints its key and its done line
  The start record names the run's key and the done line the run puts in its closing comment. Both are printed
  whether or not a dedupe window is set. A step resolves its model and tier from the binding.

  Background:
    Given the skill pack of the CLI package

  Rule: The model is the executor's, else the step's tier

    Scenario: A tier model of the binding is the step's model
      Given the models are fast "f", balanced "b" and deep "d"
      When dispatch runs "build/build --ticket 1"
      Then the result "model" is "d"
      And the result "tier" is "deep"

    Scenario: The default executor pins a model
      Given the models are fast "f", balanced "b" and deep "d"
      And the executor "default" is '{"model":{"id":"pinned"}}'
      When dispatch runs "build/build --ticket 1"
      Then the result "model" is "pinned"

  Rule: The start record names the key and the done line

    Scenario: The key and the done line are printed with no dedupe window
      When dispatch runs "review/review --cr 7"
      Then the result "key" is "7-review/review"
      And the result "done" is "<!-- agentic-sdlc:done 7-review/review -->"
