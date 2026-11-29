# Source: src/forge/github.ts "open", "ready", "draft", "sync", "merge", "close", "label", "release", "cut", "comment"; references/architecture.md section 3.2
@cli:forge
Feature: The github forge changes a CR through gh
  Opening, readying, drafting and syncing a CR go through gh or its REST route. A repo that cannot hold draft pull
  requests marks a draft with the `draft` label. A merge is one REST squash of a named head; labels and releases are REST too.

  Background:
    Given the github forge for the repo "o/r"

  Rule: A repo without draft pull requests marks a draft with the draft label

    Background:
      Given the repo refuses draft pull requests

    Scenario: A draft CR is opened ready, then labelled
      When the forge opens a draft CR from the branch "b" titled "T" with the body "Closes 1"
      Then the forge reads "draft" as "true"
      And a call includes "-X POST repos/o/r/issues/1/labels"

  Rule: A release is requested from the release workflow

    Scenario: The cut returns the run newer than any before it
      Given gh lists the release runs, call by call:
        | runs        |
        | 10 old      |
        | 11 new, 10 old |
      When the forge cuts the revision "abc" as the version "1.2.0"
      Then the forge reads "run" as "11"
      And the forge reads "url" as "new"
      And a call includes "workflow run agentic-sdlc-release.yml -f revision=abc -f version=1.2.0"

  Rule: A merge is a REST squash of the head that was checked

    Scenario: The merge names the head sha, so a head that moved is refused by GitHub
      Given the repo has the open pull request 5 at the head "abc1234"
      When the forge merges the CR "5" at the head "abc1234"
      Then a call includes "-X PUT repos/o/r/pulls/5/merge -f merge_method=squash -f sha=abc1234"
      And no call includes "--auto"

  Rule: Labels are added and removed over REST

    Scenario: A label is added to the CR, then removed; removing an absent one is quiet
      Given the repo has the open pull request 5
      When the forge CLI runs "label 5 add rework"
      Then the exit code is 0
      And the result "label" is "rework"
      And a call includes "-X POST repos/o/r/issues/5/labels"
      When the forge CLI runs "label 5 remove rework"
      Then the exit code is 0
      And a call includes "-X DELETE repos/o/r/issues/5/labels/rework"
      When the forge CLI runs "label 5 remove rework"
      Then the exit code is 0

  Rule: A release is created over REST, the tag made by GitHub on the target

    Scenario: The tag is the tag prefix and the version
      Given the binding sets "vcs.tag_prefix" to "v"
      When the forge CLI runs "release 1.2.0 --target release/1.2.0"
      Then the exit code is 0
      And the result "tag" is "v1.2.0"
      And the result "url" is "https://github.com/o/r/releases/tag/v1.2.0"
      And the result "id" is "77"
      And the forge made the call "releases" with "\"target_commitish\":\"release/1.2.0\""

  Rule: A CR is closed without a merge over REST

    Scenario: forge close sets the pull request state to closed
      Given the repo has the open pull request 5
      When the forge CLI runs "close 5"
      Then the exit code is 0
      And a call includes "-X PATCH repos/o/r/pulls/5 -f state=closed"
