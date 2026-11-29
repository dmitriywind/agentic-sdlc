# Source: hooks/guard.mjs, hooks/hooks.json
@cli:guard
Feature: Push guard
  A hook runs before each tool call of an agent. It blocks pushes to the trunk and the approval label by an agent,
  so that every change reaches the trunk through a CR and a review. The hook exits 2 to block a call and
  0 to allow it. The trunk named in the binding of the checkout decides what a push to the trunk is.

  Background:
    Given a checkout "work" on the branch "feat" of a project whose trunk is "main"
    And the agent works in "work"

  Rule: A push that reaches the trunk is blocked

    Scenario Outline: A push to the trunk or to many branches is blocked, and the agent is told why
      When the agent runs "<command>"
      Then the command is blocked
      And the agent is told "<told>"

      Examples:
        | command                   | told                                                 |
        | git push origin HEAD:main | push to the trunk 'main' is not allowed: open a CR.  |
        | git -C . push origin main | push to the trunk 'main' is not allowed: open a CR.  |
        | git push --all origin     | push your change line by name                        |
        | git push origin {feat,main} | push your change line by name                      |

    Scenario Outline: A push is read in the checkout of the trunk or of a change line
      Given a checkout "on-trunk" on the branch "main" of a project whose trunk is "main"
      And the agent works in "<where>"
      When the agent runs "<command>"
      Then the command is <verdict>

      Examples:
        | where    | command              | verdict |
        | work     | git push origin feat | allowed |
        | on-trunk | git push             | blocked |
        | on-trunk | git push origin feat | allowed |

  Rule: The trunk is the one the binding names

    Scenario: The binding is found from a subdirectory of the project
      Given a checkout "other" on the branch "feat" of a project whose trunk is "master"
      And the agent works in "other/sub"
      When the agent runs "git push origin master"
      Then the command is blocked

    Scenario Outline: Without a binding, main and master are both trunks
      Given a checkout "bare" on the branch "feat" of a project whose trunk is "master"
      And the checkout "bare" has no binding file
      And the agent works in "bare"
      When the agent runs "<command>"
      Then the command is <verdict>

      Examples:
        | command                   | verdict |
        | git push origin main      | blocked |
        | git push origin feature-x | allowed |

  Rule: A push is read in the checkout where it runs

    Background:
      Given a checkout "trunk-co" on the branch "main" of a project whose trunk is "main"
      And a checkout "feat-co" on the branch "feat" of a project whose trunk is "main"
      And the agent works in "work/sub"

    Scenario Outline: A push from another checkout is read there, and a cd that cannot be followed blocks it
      When the agent runs "<command>"
      Then the command is <verdict>

      Examples:
        | command                                | verdict |
        | cd {{trunk-co}} && git push            | blocked |
        | git -C {{trunk-co}} push               | blocked |
        | cd {{feat-co}} && git push origin feat | allowed |
        | cd $WT && git push origin feat         | blocked |

  Rule: A push built from a variable, an alias or a substitution is blocked

    Scenario Outline: A push whose words are not literal is blocked
      When the agent runs "<command>"
      Then the command is blocked

      Examples:
        | command                           |
        | B=main; git push origin $B        |
        | git -c alias.p=push p origin main |
        | echo $(git push origin main)      |

  Rule: The hook entry for MCP tools covers the label tools of the plugin and of a manual install

    Scenario: The label tools are guarded
      Then the hook entry that matches MCP tools matches "mcp__plugin_agentic-sdlc_agentic-sdlc__forge_label"
      And the hook entry that matches MCP tools matches "mcp__agentic-sdlc__forge_label"
      And the hook entry that matches MCP tools matches "mcp__agentic-sdlc__board_label"

  Rule: No agent writes the approval label
    With one account the label forge.approval_label is the owner's approval of a CR head, so the agent's
    own tools never apply it.

    Scenario Outline: A write of the approval label is blocked however it is made; other labels pass
      When the agent <call>
      Then the command is <verdict>

      Examples:
        | call                                                                                            | verdict |
        | runs "agentic-sdlc board label 7 add approved"                                                  | blocked |
        | runs "agentic-sdlc forge label 7 add approved"                                                  | blocked |
        | runs "agentic-sdlc forge label 7 remove approved"                                               | allowed |
        | runs "agentic-sdlc forge label 7 add rework"                                                    | allowed |
        | runs "gh pr edit 7 --add-label approved"                                                        | blocked |
        | runs "gh api repos/o/r/issues/7/labels -f labels[]=approved"                                    | blocked |
        | calls the MCP tool "mcp__agentic-sdlc__board_label" with '{"id":"7","op":"add","label":"Approved"}' | blocked |
        | calls the MCP tool "mcp__agentic-sdlc__forge_label" with '{"n":"7","op":"add","label":"approved"}' | blocked |
        | calls the MCP tool "mcp__agentic-sdlc__forge_label" with '{"n":"7","op":"add","label":"rework"}' | allowed |
        | calls the MCP tool "mcp__agentic-sdlc__board_label" with '{"id":"7","op":"add","label":"bug"}' | allowed |

    Scenario: The approval label is the one the binding names
      Given the checkout "work" has the binding file:
        """
        vcs:
          trunk: main
        forge:
          approval_label: "ship it" # the owner's label
        """
      When the agent runs "gh pr edit 7 --add-label 'ship it'"
      Then the command is blocked

  Rule: The sdlc-reviewer agent runs only the agentic-sdlc CLI in Bash

    Background:
      Given the agent is the subagent "agentic-sdlc:sdlc-reviewer"

    Scenario Outline: The reviewer may run a read-only CLI verb and nothing else
      When the agent runs "<command>"
      Then the command is <verdict>

      Examples:
        | command                                    | verdict |
        | agentic-sdlc forge view 3 2>/dev/null      | allowed |
        | npm test                                   | blocked |
        | agentic-sdlc forge view 3 && npm test      | blocked |
        | x=agentic-sdlc; $x forge view 3            | blocked |
        | ./node_modules/.bin/agentic-sdlc forge view 3 | blocked |
        | agentic-sdlc forge label 3 add approved    | blocked |

  Rule: Other agents and ordinary commands are not restricted

    Scenario Outline: An ordinary command passes
      Given the agent is the subagent "<agent>"
      When the agent runs "<command>"
      Then the command is allowed

      Examples:
        | agent                  | command                                              |
        | agentic-sdlc:sdlc-fast | npm test                                             |
        | main                   | git commit -m \"wip # push\" && git push origin feat |

  Rule: No agent writes the approve comment
    The owner's approval of a head is an `approve` comment the board page posts as the owner.

    Scenario Outline: A comment of the kind approve is blocked however it is made; other kinds pass
      When the agent <call>
      Then the command is <verdict>

      Examples:
        | call                                                                                           | verdict |
        | runs "agentic-sdlc forge comment 7 --body-file b.md --kind approve --ref abc1234"              | blocked |
        | runs "agentic-sdlc board comment 7 --kind=approve --ref abc1234 --body-file b.md"              | blocked |
        | runs "agentic-sdlc forge comment 7 --body-file b.md --kind note"                               | allowed |
        | runs "gh pr comment 7 --body '<!-- approve abc1234 -->'"                                       | blocked |
        | calls the MCP tool "mcp__agentic-sdlc__forge_comment" with '{"n":"7","kind":"approve","ref":"abc1234"}' | blocked |
        | calls the MCP tool "mcp__agentic-sdlc__forge_comment" with '{"n":"7","kind":"note"}'           | allowed |

  Rule: The guard fails closed, except on input that is not a tool call

    Scenario: Input that is not JSON is let through, and a hook that cannot run blocks the tool call
      When the hook receives the input "not json {"
      Then the command is allowed
      And every hook entry blocks the call when the hook fails
