# Source: src/forge/flow.ts "buildReport", "verdict"; src/forge/index.ts "cli"; references/architecture.md section 3.2 "verdict"
@cli:forge
Feature: forge verdict posts the review report for the head
  `forge verdict <n> --pass|--fail --body-file <f>` stamps the verdict marker for the CR head and the one `Verdict:`
  line, and posts the report. CI's review gate turns the report into the status.

  Rule: The report is the marker for the head, the body, and one Verdict line last

    Scenario: A body that already carries the marker and the verdict is normalised
      When the report for the head "h1" is built as pass from:
        """
        <!-- verdict h1 -->
        all good
        Verdict: PASS
        """
      Then the report is:
        """
        <!-- verdict h1 -->
        all good

        Verdict: PASS
        """

  Rule: Only the report is posted; CI posts the status

    Background:
      Given the github forge for the repo "o/r"
      And the repo has the open pull request 5 at the head "abc1234"
      And a file "report.md" containing:
        """
        ok
        """

    Scenario: A pass posts the report and no status or review
      When the forge CLI runs "verdict 5 --pass --body-file report.md"
      Then the exit code is 0
      And the result "status" is "ci"
      And the comment posted on the CR "5" opens with "<!-- verdict abc1234 -->"
      And no call includes "statuses/abc1234"
      And no call includes "pulls/5/reviews"
