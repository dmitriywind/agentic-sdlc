# Source: src/next.ts "next"; skills/sdlc/routes.yml; src/ledger.ts "writeHeartbeat"; skills/sdlc/SKILL.md "Run one cycle"
@cli:next
Feature: The router asks the CLI what to do next and has the cycle write the heartbeat
  `agentic-sdlc next` reads the board, the holds, the forge queue and the ledger once and applies the routes of
  skills/sdlc/routes.yml: the holds to release, then the work in the order of the groups, at most parallel_agents
  dispatches now and the rest later. An event task asks for its own scope; the hourly cycle asks for everything.
  `ledger heartbeat` posts the cycle's heartbeat and the done line that ends its claim.

  Background:
    Given a cycle on the local board
    And parallel_agents is 10

  Rule: A board with nothing to route leaves only the stewards' hourly look

    Scenario: Ideas, a held ticket and Done work give no ticket work
      Given these tickets:
        | id | status  | labels      |
        | 2  | Ideas   |             |
        | 3  | Ready   | needs-human |
        | 4  | Done    |             |
      When the cycle asks what is next
      Then the work is:
        | step               | ticket | cr |
        | steward/production |        |    |
        | steward/staging    |        |    |

  Rule: The staging steward is listed only with two or more environments

    Scenario: One environment is production, so only the production steward looks
      Given the binding sets "product.environments" to the list "production"
      When the cycle asks what is next
      Then the work is:
        | step               | ticket | cr |
        | steward/production |        |    |

  Rule: A ticket routes by the first row its status and fields match

    Scenario: A Signal goes to triage, oldest first, and one Ready ticket to build under cycle.max_implementations
      Given these tickets:
        | id | status  | labels | priority | created              |
        | 2  | Signals |        |          | 2026-11-02T00:00:00Z |
        | 3  | Signals |        |          | 2026-11-01T00:00:00Z |
        | 4  | Ready   |        | Low      | 2026-11-01T00:00:00Z |
        | 5  | Ready   |        | High     | 2026-11-03T00:00:00Z |
      When the cycle asks what is next
      Then the work is:
        | step               | ticket | cr |
        | intake/triage      | 3      |    |
        | intake/triage      | 2      |    |
        | steward/production |        |    |
        | steward/staging    |        |    |
        | build/build        | 5      |    |

    Scenario: A release issue goes to ship/cut
      Given these tickets:
        | id | status  | labels  |
        | 6  | Backlog | release |
      When the cycle asks what is next
      Then the work is:
        | step               | ticket | cr |
        | ship/cut           | 6      |    |
        | steward/production |        |    |
        | steward/staging    |        |    |

  Rule: An answered hold is released first, and the ticket then routes

    Scenario: The owner replied to the ask on a held Ready ticket
      Given these tickets:
        | id | status | labels      |
        | 7  | Ready  | needs-human |
      And the owner replied to the ask on "7"
      When the cycle asks what is next
      Then the holds to release are "7"
      And the work is:
        | step               | ticket | cr |
        | steward/production |        |    |
        | steward/staging    |        |    |
        | build/build        | 7      |    |

  Rule: A ticket at In review routes by the queue row of its CR

    Scenario: A CR with no verdict for its head is reviewed, and a Backlog ticket is groomed
      Given these tickets:
        | id | status    | labels |
        | 8  | In review |        |
        | 9  | Backlog   |        |
      And the open CR "21" closes "8"
      When the cycle asks what is next
      Then the work is:
        | step               | ticket | cr |
        | steward/production |        |    |
        | steward/staging    |        |    |
        | review/review      | 8      | 21 |
        | plan/groom         | 9      |    |

    Scenario: A red required check on a CR goes to steward/pr
      Given these tickets:
        | id | status    |
        | 8  | In review |
      And the open CR "21" closes "8"
      And the CR "21" has the required check "ci" red
      When the cycle asks what is next
      Then the work is:
        | step               | ticket | cr |
        | steward/production |        |    |
        | steward/staging    |        |    |
        | steward/pr         | 8      | 21 |

    Scenario: The owner's rework label sends the CR back to build/feedback
      Given these tickets:
        | id | status    |
        | 8  | In review |
      And the open CR "21" closes "8"
      And the CR "21" carries the label "rework"
      When the cycle asks what is next
      Then the work is:
        | step               | ticket | cr |
        | steward/production |        |    |
        | steward/staging    |        |    |
        | build/feedback     | 8      | 21 |

  Rule: At most parallel_agents dispatches start now

    Scenario: Three Signals with two agents: two now, the rest later
      Given these tickets:
        | id | status  | labels | priority | created              |
        | 2  | Signals |        |          | 2026-11-01T00:00:00Z |
        | 3  | Signals |        |          | 2026-11-02T00:00:00Z |
        | 4  | Signals |        |          | 2026-11-03T00:00:00Z |
      And parallel_agents is 2
      When the cycle asks what is next
      Then the work is:
        | step          | ticket | cr |
        | intake/triage | 2      |    |
        | intake/triage | 3      |    |
      And the later work is:
        | step               | ticket | cr |
        | intake/triage      | 4      |    |
        | steward/production |        |    |
        | steward/staging    |        |    |

  Rule: An event task asks for its own scope and never the whole board

    Background:
      Given these tickets:
        | id | status    | labels  | priority | created              |
        | 2  | Signals   |         |          | 2026-11-01T00:00:00Z |
        | 5  | Ready     |         | High     | 2026-11-01T00:00:00Z |
        | 6  | Backlog   | release |          | 2026-11-01T00:00:00Z |
        | 8  | In review |         |          | 2026-11-01T00:00:00Z |
        | 9  | In review |         |          | 2026-11-01T00:00:00Z |
      And the open CR "21" closes "8"
      And the open CR "22" closes "9"
      And the CR "21" is from the branch "feature/eight"
      And the CR "22" is from the branch "feature/nine"

    Scenario: The issues task gets the Signals and the release issue, and no CR row
      When the issues task asks what is next
      Then the work is:
        | step          | ticket | cr |
        | intake/triage | 2      |    |
        | ship/cut      | 6      |    |

    Scenario: The prs task gets the CR of its head branch and nothing else
      When the prs task for the branch "feature/eight" asks what is next
      Then the work is:
        | step          | ticket | cr |
        | review/review | 8      | 21 |

    Scenario: A head branch with no open CR gets nothing
      When the prs task for the branch "feature/none" asks what is next
      Then there is no work

    Scenario: An event task never releases a hold: the hourly cycle does
      Given these tickets:
        | id | status | labels      |
        | 7  | Ready  | needs-human |
      And the owner replied to the ask on "7"
      When the issues task asks what is next
      Then the holds to release are ""

    Scenario: The releases task gets the production steward
      When the releases task asks what is next
      Then the work is:
        | step               | ticket | cr |
        | steward/production |        |    |

  Rule: The heartbeat ends the cycle's claim

    Scenario: ledger heartbeat fills the run rows, posts the heartbeat and then the done line of the claim
      Given the cycle report "report.json" with a build run on "7" that ended "done"
      When I run "ledger heartbeat --file report.json"
      Then the exit code is 0
      And the heartbeat posted is a cycle heartbeat whose run "r1" has the tier "deep"
      And the last comment on the heartbeat ticket is the done line of the key "1-sdlc"

  Rule: An event pass leaves a record and takes no claim

    Scenario: ledger heartbeat with a scope posts an event heartbeat and no done line
      Given the cycle report "report.json" with a build run on "7" that ended "done"
      When I run "ledger heartbeat --scope prs --file report.json"
      Then the exit code is 0
      And the heartbeat posted is an event heartbeat of the scope "prs" with the run "r1"
      And the last comment on the heartbeat ticket is that heartbeat

    Scenario: A scope the router does not know is a usage error
      When I run "ledger heartbeat --scope nope"
      Then the exit code is 2

  Rule: The CLI refuses a scope it does not know

    Scenario Outline: A bad scope call is a usage error
      When I run "next <args>"
      Then the exit code is 2

      Examples:
        | args                           |
        | --scope nope                   |
        | --scope prs                    |
        | --scope issues --idle-exit     |
