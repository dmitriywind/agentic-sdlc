# Source: src/dispatch.ts "stepLimits", "limitsText"; src/ports.ts "limitsOf"; src/binding.ts "validateBinding"
@cli:dispatch
Feature: A step's caps reach its run
  A step may cap its turns, tokens and minutes. A step that sets no cap inherits the default's, and the caps go into
  the start record and the instruction the subagent is given.

  Background:
    Given the skill pack of the CLI package

  Rule: The caps are handed to the run

    Scenario: A step's own caps win and the default fills the rest
      Given the executor "default" is '{"max_turns":80,"max_minutes":20}'
      And the executor "build" is '{"max_tokens":5000,"max_turns":30}'
      When dispatch runs "build/build --ticket 5"
      Then the result "limits.max_turns" is "30"
      And the result "limits.max_tokens" is "5000"
      And the result "limits.max_minutes" is "20"
      And the result "instruction" contains "at most 30 turns, 5000 tokens, 20 minutes"
