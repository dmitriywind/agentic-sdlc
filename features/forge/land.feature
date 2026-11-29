# Source: src/forge/flow.ts "land", "approved", "approvalWho"; references/architecture.md section 3.2 "land"
@cli:forge
Feature: forge land merges only when the agent-side safety holds on the head
  `forge land <n> [--wait <minutes>]` squash-merges a CR only when, on its current head, it is not a draft, every
  forge.required_checks entry is green, a trusted verdict comment passes, and a lane that needs a human has an `approve` comment from a product owner for exactly that head. It waits (bounded) only for a check still running. It never arms auto-merge and never merges a draft.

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

    Scenario Outline: A required name counts green only when every entry with that name succeeds
      Given the CR "5" is "ready" with the checks "<checks>"
      And the CR "5" has the comments "bot: pass for h1, 1m ago"
      When the CR "5" is landed
      Then the land state is "<state>"
      And the checks blocking the land are "<blocking>"

      Examples:
        | checks               | state   | blocking   | why                                    |
        | ci=success, ci=success | merged  | none       | both entries succeed                   |
        | ci=success, ci=failure | blocked | ci=failure | one entry of the name is red           |
        | ci=success, ci=pending | waiting | ci=pending | one entry of the name still runs       |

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

  Rule: A lane that needs a human also needs the owner's approval of this head

    Background:
      Given the approval class of every CR is "product-full", owned by "po"
      And the CR "5" is "ready" with the checks "ci=success"
      And the CR "5" has the comments "bot: pass for h1, 1m ago"

    Scenario: No approval blocks the land and names who may approve
      When the CR "5" is landed
      Then the land state is "blocked"
      And the checks blocking the land are "approval=missing"
      And the land needs a human of "po"
      And the land asks to "approve on the board page"
      And nothing was merged

    Scenario: An approval of this head lands the CR
      Given "po" approved the head "h1" of the CR "5" 2 minutes ago
      When the CR "5" is landed
      Then the land state is "merged"
      And the CR "5" was merged at its head

    Scenario Outline: Only a product owner's approval comment counts
      Given "<actor>" approved the head "h1" of the CR "5" 2 minutes ago
      When the CR "5" is landed
      Then the land state is "<state>"

      Examples:
        | actor   | state   | why                              |
        | po      | merged  | the product owner                |
        | bot     | blocked | the factory's own account        |
        | mallory | blocked | a stranger                       |

    Scenario: A solo owner whose login is also in owners.bots approves
      Given the binding sets "owners.bots" to the list "bot, po"
      And "po" approved the head "h1" of the CR "5" 2 minutes ago
      When the CR "5" is landed
      Then the land state is "merged"

    Scenario: The label alone is not an approval
      Given the approval label was applied 2 minutes ago on the CR "5"
      When the CR "5" is landed
      Then the land state is "blocked"
      And the checks blocking the land are "approval=missing"
      And the land asks to "approve on the board page"

    Scenario: An approval of another head is absent
      Given "po" approved the head "h0" of the CR "5" 2 minutes ago
      When the CR "5" is landed
      Then the land state is "blocked"
      And the checks blocking the land are "approval=missing"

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

  Rule: A Fast lane needs a small ticket, opened by the factory's own bot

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

    Scenario Outline: Only a CR authored by an owners.bots login can be Fast
      When the lane of a CR by "<author>" that closes a ticket of the Lane "Fast" and the size "S" is decided
      Then the lane is "<class>"

      Examples:
        | author  | class        | why                      |
        | bot     | product-fast | the factory's own bot    |
        | mallory | product-full | a stranger               |
        | po      | product-full | a person, even an owner  |
