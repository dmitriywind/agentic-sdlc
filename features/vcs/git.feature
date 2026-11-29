# Owner: src/vcs/git.ts. Real git repositories in a temp folder, driven through the vcs port.
Feature: The git vcs port
  A change line is a worktree under .agents/work on a branch of its own. The port starts it, publishes it and cuts
  a release line from it, and it refuses any name or revision that git could read as an option.

  Rule: A change line is cut into a release line

    Background:
      Given a trunk with one commit, pushed to an origin
      And the change line "claude/feature/t-1-x" is started

    Scenario: Cut puts a release branch on the origin at the given commit
      Given the line "claude/feature/t-1-x" commits the file "b.txt" containing "2"
      When the line "claude/feature/t-1-x" cuts the release "2026.1" at its head
      Then the cut ref is "refs/heads/release/2026.1"
      And the origin has "release/2026.1" at the head of the line "claude/feature/t-1-x"

  Rule: Start finds the work that already exists

    Background:
      Given a trunk with one commit, pushed to an origin

    Scenario: A line deleted locally reopens from its branch on the origin
      Given the change line "claude/feature/t-2-x" is started
      And the line "claude/feature/t-2-x" commits the file "b.txt" containing "2"
      And the line "claude/feature/t-2-x" is pushed
      And the line "claude/feature/t-2-x" is deleted locally, worktree and branch
      When the change line "claude/feature/t-2-x" is started again
      Then the line "claude/feature/t-2-x" is at the commit that was pushed
      And the push reported the ref "claude/feature/t-2-x" at its head

    Scenario: A reused workdir fast-forwards to the work on the origin
      Given the change line "claude/feature/t-2-x" is started
      And the line "claude/feature/t-2-x" is pushed
      And another clone pushes a commit to "claude/feature/t-2-x"
      When the change line "claude/feature/t-2-x" is started again
      Then the line "claude/feature/t-2-x" is at the commit the other clone pushed

  Rule: A name, revision or path that git could read as an option is refused

    Scenario Outline: A name or revision cannot be an option
      Given a repository with a commit, and a later commit that adds "later.txt"
      When I try the vcs verb "<verb>" with "<first>" and "<second>"
      Then the call fails saying "not allowed"

      Examples:
        | verb           | first          | second |
        | cut            | -f             | 1      |
        | cut            | HEAD           | -f     |
        | start          | 7-x            |        |

  Rule: Tags are listed newest first, with the commit each points at

    Scenario: A prefix keeps only the tags that start with it
      Given a trunk with one commit, pushed to an origin
      And the trunk has the tags "v1.0, v1.1, other"
      When the tags with the prefix "v" are listed
      Then the tags listed are "v1.1, v1.0"
