# Source: src/forge/flow.ts "land", "approved", "approvalWho"; references/architecture.md section 3.2 "land"
@cli:forge
Feature: forge land merges only when the agent-side safety holds on the head
  `forge land <n> [--wait <minutes>]` squash-merges a CR only when, on its current head, it is not a draft, every
  forge.required_checks entry is green, a trusted verdict comment passes, and a lane that needs a human has a fresh
  `approved` label. It waits (bounded) only for a check still running. It never arms auto-merge and never merges a draft.

  Background:
    Given the forge requires the checks "ci"
    And the approval class of every CR is "product-fast"

  Rule: The checks and the verdict decide whether a CR lands

    Scenario Outline: A CR lands, waits or is blocked
      Given the CR "5" is "<cr>" with the checks "<checks>"
      And the CR "5" has the comments "<comments>"
      When the CR "5" is landed
      Then the land state is "<state>"
      And the checks blocking the land are "<blocking>"

      Examples:
        | cr    | checks     | comments                         | state   | blocking          | why                                   |
        | ready | ci=success | bot: pass for h1, 1m ago         | merged  | none              | everything holds                      |
        | ready | ci=pending | bot: pass for h1, 1m ago         | waiting | ci=pending        | a check still runs                    |
        | ready | ci=failure | bot: pass for h1, 1m ago         | blocked | ci=failure        | a red check                           |
        | ready |            | bot: pass for h1, 1m ago         | waiting | ci=missing        | a check that never reported           |
        | draft | ci=success | bot: pass for h1, 1m ago         | blocked | draft=draft       | never a draft                         |
        | ready | ci=success |                                  | blocked | verdict=missing   | no verdict                            |
        | ready | ci=success | bot: pass for old, 1m ago        | blocked | verdict=missing   | a verdict for another head            |
        | ready | ci=success | bot: fail for h1, 1m ago         | blocked | verdict=fail      | a failing verdict                     |
        | ready | ci=success | bot: conflict, 1m ago            | blocked | verdict=conflict  | a verdict with conflicting lines      |
        | ready | ci=success | mallory: pass for h1, 1m ago     | blocked | verdict=missing   | a stranger's verdict does not count   |
        | ready | ci=success | bot: pass for h1, 9m ago; bot: fail for h1, 2m ago | blocked | verdict=fail | the newest verdict decides |

    Scenario: A merge is one squash of exactly the head that was checked
      Given the CR "5" is "ready" with the checks "ci=success"
      And the CR "5" has the comments "bot: pass for h1, 1m ago"
      When the CR "5" is landed
      Then the CR "5" was merged at its head

    Scenario: A CR that is not safe is not merged
      Given the CR "5" is "ready" with the checks "ci=failure"
      And the CR "5" has the comments "bot: pass for h1, 1m ago"
      When the CR "5" is landed
      Then nothing was merged

  Rule: A lane that needs a human also needs a fresh approval label

    Background:
      Given the approval class of every CR is "product-full", owned by "po"
      And the CR "5" is "ready" with the checks "ci=success"
      And the CR "5" has the comments "bot: pass for h1, 1m ago"

    Scenario: No approval blocks the land and names who may approve
      When the CR "5" is landed
      Then the land state is "blocked"
      And the checks blocking the land are "approval=missing"
      And the land needs a human of "po"
      And nothing was merged

    Scenario: An approval after the head was pushed lands the CR
      Given the approval label was applied 2 minutes ago on the CR "5"
      When the CR "5" is landed
      Then the land state is "merged"
      And the CR "5" was merged at its head

    Scenario Outline: Only a product owner's label is an approval
      Given the label "approved" was applied by "<actor>" 2 minutes ago on the CR "5"
      When the CR "5" is landed
      Then the land state is "<state>"

      Examples:
        | actor   | state   | why                         |
        | po      | merged  | the product owner           |
        | bot     | blocked | a bot's label is not it     |
        | mallory | blocked | a stranger's label is not it |

    Scenario: A solo owner whose login is also in owners.bots approves
      Given the binding sets "owners.bots" to the list "bot, po"
      And the approval label was applied 2 minutes ago on the CR "5"
      When the CR "5" is landed
      Then the land state is "merged"

    Scenario: A GitHub App account never approves, even under an owner's login
      Given the binding sets "owners.bots" to the list "bot, po"
      And the label "approved" was applied by the app "po" 2 minutes ago on the CR "5"
      When the CR "5" is landed
      Then the land state is "blocked"

    Scenario: An approval from before the head was pushed is stale, so it is absent
      Given the approval label was applied 10 minutes ago on the CR "5"
      When the CR "5" is landed
      Then the land state is "blocked"
      And the checks blocking the land are "approval=missing"

    Scenario: An approval that was removed is absent
      Given the approval label was applied 4 minutes ago on the CR "5"
      And the approval label was removed 2 minutes ago on the CR "5"
      When the CR "5" is landed
      Then the land state is "blocked"

    Scenario Outline: forge.human_approval says which lanes need it
      Given the forge asks human approval "<mode>"
      And the approval class of every CR is "<lane>", owned by "po"
      When the CR "5" is landed
      Then the land state is "<state>"

      Examples:
        | mode      | lane         | state   |
        | full-lane | product-fast | merged  |
        | full-lane | product-full | blocked |
        | always    | product-fast | blocked |
        | never     | product-full | merged  |

  Rule: A CR lands only when the binding names the checks that make it safe

    Scenario Outline: No required checks, or an unresolved value, blocks the land
      Given the forge requires the checks "<checks>"
      And the CR "5" is "ready" with the checks "ci=success"
      And the CR "5" has the comments "bot: pass for h1, 1m ago"
      When the CR "5" is landed
      Then the land state is "blocked"
      And the checks blocking the land are "forge.required_checks=unset"
      And nothing was merged

      Examples:
        | checks |
        |        |

  Rule: A Fast lane needs a small ticket

    Scenario Outline: The lane is Fast only for a ticket marked Fast whose size is within fast_lane_max_size
      When the lane of a CR that closes a ticket of the Lane "<lane>" and the size "<size>" is decided
      Then the lane is "<class>"

      Examples:
        | lane | size | class        | why                          |
        | Fast | S    | product-fast | within the limit             |
        | Fast | M    | product-fast | the limit itself             |
        | Fast | L    | product-full | over the limit               |
        | Fast |      | product-full | no size                      |
        | Full | S    | product-full | the Lane field says Full     |
