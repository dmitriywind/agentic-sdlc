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

  Rule: The prs task without a head branch gets every open CR and no ticket row

    Background:
      Given these tickets:
        | id | status    | labels | priority | created              |
        | 5  | Ready     |        | High     | 2026-11-01T00:00:00Z |
        | 8  | In review |        |          | 2026-11-01T00:00:00Z |
        | 9  | In review |        |          | 2026-11-01T00:00:00Z |
      And the open CR "21" closes "8"
      And the open CR "22" closes "9"

    Scenario: Each open CR gets its action and the Ready ticket gets nothing
      When the prs task asks what is next
      Then the work is:
        | step          | ticket | cr |
        | review/review | 8      | 21 |
        | review/review | 9      | 22 |

    Scenario: The CR of a held ticket waits with its ticket
      Given these tickets:
        | id | status    | labels      |
        | 10 | In review | needs-human |
      And the open CR "23" closes "10"
      When the prs task asks what is next
      Then the work is:
        | step          | ticket | cr |
        | review/review | 8      | 21 |
        | review/review | 9      | 22 |

  Rule: A change request by a stranger neither moves a ticket nor counts as a rework

    Scenario: Three closed CRs by a stranger leave a Ready ticket at build
      Given these tickets:
        | id | status | priority |
        | 5  | Ready  | High     |
      And the CR "31" closed unmerged and closes "5"
      And the CR "32" closed unmerged and closes "5"
      And the CR "33" closed unmerged and closes "5"
      And the CR "31" was opened by "mallory"
      And the CR "32" was opened by "mallory"
      And the CR "33" was opened by "mallory"
      When the cycle asks what is next
      Then the work of the ticket "5" is "build/build" with the trigger ""

    Scenario: An open CR by a stranger that closes a ticket is not the ticket's CR
      Given these tickets:
        | id | status    |
        | 8  | In review |
      And the open CR "21" closes "8"
      And the CR "21" was opened by "mallory"
      When the cycle asks what is next
      Then the work of the ticket "8" is "build/feedback" with the trigger ""

  Rule: The event's CR lives in the product's repository, not in a fork

    Background:
      Given the binding sets "forge.options.repo" to "o/r"
      And these tickets:
        | id | status    |
        | 8  | In review |
        | 9  | In review |
      And the open CR "21" closes "8"
      And the open CR "22" closes "9"
      And the CR "21" is from the branch "feature/same"
      And the CR "22" is from the branch "feature/same"
      And the CR "21" lives in the repo "fork/r"
      And the CR "22" lives in the repo "o/r"

    Scenario: A fork's branch of the same name is not the event's CR
      When the prs task for the branch "feature/same" asks what is next
      Then the work is:
        | step          | ticket | cr |
        | review/review | 9      | 22 |

  Rule: A ticket's CR is the one the factory's bot opened

    Scenario: A person's CR listed first does not hide the bot's CR
      Given these tickets:
        | id | status    |
        | 8  | In review |
      And the open CR "20" closes "8"
      And the open CR "21" closes "8"
      And the CR "20" was opened by "mallory"
      When the cycle asks what is next
      Then the work is:
        | step               | ticket | cr |
        | steward/production |        |    |
        | steward/staging    |        |    |
        | review/review      | 8      | 21 |

  Rule: A ticket whose CRs keep closing unmerged goes to a person instead of another build

    Scenario: Three closed CRs at the cap send a Ready ticket to escalate
      Given these tickets:
        | id | status | priority |
        | 5  | Ready  | High     |
      And the CR "31" closed unmerged and closes "5"
      And the CR "32" closed unmerged and closes "5"
      And the CR "33" closed unmerged and closes "5"
      When the cycle asks what is next
      Then the work of the ticket "5" is "escalate" with the trigger "Repeat"

    Scenario: The closed CRs count against the cap of the open CR that needs rework
      Given these tickets:
        | id | status    |
        | 5  | In review |
      And the open CR "21" closes "5"
      And the CR "21" has the required check "ci" red
      And the CR "31" closed unmerged and closes "5"
      And the CR "32" closed unmerged and closes "5"
      And the CR "33" closed unmerged and closes "5"
      When the cycle asks what is next
      Then the work of the ticket "5" is "escalate" with the trigger "Repeat"

    Scenario: Two closed CRs are still under the cap
      Given these tickets:
        | id | status | priority |
        | 5  | Ready  | High     |
      And the CR "31" closed unmerged and closes "5"
      And the CR "32" closed unmerged and closes "5"
      When the cycle asks what is next
      Then the work of the ticket "5" is "build/build" with the trigger ""

  Rule: Only pure CLI glue runs inline: every other step is dispatched and counts against parallel_agents

    Scenario: The hand-off to In review is a dispatched step
      Given these tickets:
        | id | status | priority |
        | 5  | Ready  | High     |
        | 6  | Ready  | High     |
      And the open CR "21" closes "5"
      And the open CR "22" closes "6"
      And parallel_agents is 2
      When the cycle asks what is next
      Then the work is:
        | step               | ticket | cr |
        | steward/production |        |    |
        | steward/staging    |        |    |
      And the later work is:
        | step               | ticket | cr |
        | build/open-pr      | 5      |    |
        | build/open-pr      | 6      |    |

  Rule: A steward looks only when its environment has something to do

    Scenario: A deployment that succeeded with nothing left to ship leaves the cycle idle
      Given the newest deployment of "staging" is "success"
      And the newest deployment of "production" is "success"
      When the cycle asks what is next
      Then the cycle is idle

    Scenario: A succeeded deployment with a Done ticket not yet shipped is looked at
      Given the newest deployment of "staging" is "success"
      And the newest deployment of "production" is "success"
      And these tickets:
        | id | status |
        | 4  | Done   |
      When the cycle asks what is next
      Then the work is:
        | step               | ticket | cr |
        | steward/production |        |    |
        | steward/staging    |        |    |

    Scenario: A failed deployment with no Signal is looked at
      Given the newest deployment of "staging" is "failure"
      And the newest deployment of "production" is "success"
      When the cycle asks what is next
      Then the work is:
        | step            | ticket | cr |
        | steward/staging |        |    |

    Scenario: The releases task looks whatever the deployment says
      Given the newest deployment of "production" is "success"
      When the releases task asks what is next
      Then the work is:
        | step               | ticket | cr |
        | steward/production |        |    |

  Rule: The error budget of product.slo is reported spent when failures outrun the changes shipped

    Scenario: A deploy failure with nothing shipped spends the budget
      Given the change failure rate may be at most "0.5" over 30 days
      And a deploy Signal "7" was filed just now
      When the cycle asks what is next
      Then the cycle reports the error budget as exhausted

    Scenario: Without product.slo there is no budget to spend
      Given a deploy Signal "7" was filed just now
      When the cycle asks what is next
      Then the cycle reports no error budget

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
        | --scope issues --idle-exit     |
