# Source: src/forge/flow.ts "nextAction", "signalOfHead", "queue", "approved"; references/architecture.md section 3.2 "queue"
@cli:forge
Feature: forge queue gives every open CR its one next action
  `forge queue` owns the CR decisions the skills only obey. For each open CR it names the one action the process must
  take: escalate, rework, review, sync, land or wait. The first rule that matches wins, in that order. Only comments
  by the binding's bots and owners count; a stranger's verdict or note is ignored. The approval is not weighed
  by the action (`forge land` blocks on it); it only releases a held ticket: a product owner's `approve` comment for the current head.

  Rule: escalate when rework has reached its cap or a required check is stuck

    Scenario Outline: The cap is reached, or a required check stalls past stall_minutes after the push
      When the next action is decided for the CR "<cr>" with the checks "<checks>" and the comments "<comments>"
      Then the next action is "escalate"
      And the reason is "<reason>"

      Examples:
        | rule                         | cr                             | checks     | comments                                                                                                   | reason                                          |
        | rework cap, 3 by default     | ready                          |            | bot: fail for h0, 30m ago; bot: fail for h1, 20m ago; bot: note, 10m ago saying red gate                  | rework cap                                      |
        | a required check is missing  | ready, pushed 120 minutes ago  |            |                                                                                                            | required check ci is missing past stall_minutes |

  Rule: rework when the head has a fail verdict, or red when a required check is red

    Scenario Outline: A trusted fail verdict for the head, or a red required check
      When the next action is decided for the CR "<cr>" with the checks "<checks>" and the comments "<comments>"
      Then the next action is "rework"
      And the reason is "<reason>"

      Examples:
        | rule                                 | cr    | checks     | comments                                                                  | reason                               |
        | a fail verdict for the head          | ready |            | bot: fail for h1, 1m ago                                                  | the review asks for remediation      |
        | the newest report for the head fails | ready |            | bot: pass for h1, 9m ago; bot: fail for h1, 2m ago                        | the review asks for remediation      |

    Scenario Outline: A red required check on a ready CR is red (steward/pr takes it first); on a draft it is rework
      When the next action is decided for the CR "<cr>" with the checks "ci=failure" and the comments "<comments>"
      Then the next action is "<action>"
      And the reason is "required check ci is red"

      Examples:
        | rule                            | cr    | comments                                                             | action |
        | a red required check            | ready |                                                                      | red    |
        | a stranger's notes do not count | ready | mallory: note, 1m ago; mallory: note, 1m ago; mallory: note, 1m ago | red    |
        | a draft CR                      | draft |                                                                      | rework |

    Scenario Outline: A Signal an open ticket names makes the CR wait instead
      Given every Signal a note names is open
      When the next action is decided for the CR "ready" with the checks "ci=failure" and the comments "<comments>"
      Then the next action is "wait"
      And the reason is "a Signal named by the note is open"

      Examples:
        | rule                                | comments                                                                                       |
        | even at the rework cap              | bot: note for h1, 1m ago saying Signal #7; bot: fail for h0, 30m ago; bot: fail for h1, 20m ago |

  Rule: review when no trusted verdict covers the head

    Scenario Outline: A draft, or a ready CR whose head changed, has no verdict yet
      When the next action is decided for the CR "<cr>" with the checks "<checks>" and the comments "<comments>"
      Then the next action is "review"
      And the reason is "no verdict for this head"

      Examples:
        | rule                                          | cr               | checks        | comments                                 |
        | a draft, nothing yet                          | draft            |               |                                          |
        | a draft, an untrusted verdict                 | draft            |               | mallory: pass for h1, 1m ago             |
        | a ready CR whose head changed                 | ready            |               | bot: pass for old, 1m ago                |
        | a verdict with conflicting lines              | ready            |               | bot: conflict, 1m ago                    |

  Rule: sync when a ready CR is behind the trunk

    Scenario: A ready CR that passed and is behind the trunk is synced
      When the next action is decided for the CR "ready, behind" with the checks "" and the comments "bot: pass for h1, 1m ago"
      Then the next action is "sync"
      And the reason is "behind the trunk"

  Rule: land when the head passed and the CR is open and ready

    Scenario Outline: A pass verdict for the head lands the CR
      When the next action is decided for the CR "<cr>" with the checks "<checks>" and the comments "<comments>"
      Then the next action is "land"
      And the reason is "the review passed this head"

      Examples:
        | rule                                            | cr                            | checks                                                      | comments                                                                           |
        | a pass for the head                             | ready                         |                                                             | bot: pass for h1, 1m ago                                                           |
        | at the cap, a pass for the head still lands     | ready                         |                                                             | bot: fail for a, 30m ago; bot: fail for b, 20m ago; bot: fail for c, 10m ago; bot: pass for h1, 1m ago |

  Rule: wait on anything else

    Scenario Outline: A CR with nothing to do yet
      When the next action is decided for the CR "<cr>" with the checks "" and the comments "bot: pass for h1, 1m ago"
      Then the next action is "wait"
      And the reason is "waiting on checks or approval"

      Examples:
        | rule                                    | cr            |
        | passed, the CR is still a draft         | draft         |
        | a merged CR is not landed again         | merged        |

  Rule: A note names the Signal that explains a red check

    Scenario Outline: The newest trusted note for the head names the Signal, or none does
      When the Signal of the head is read from the comments "<comments>"
      Then the Signal named for the head is "<signal>"

      Examples:
        | comments                                                                           | signal  | why                           |
        | bot: note for h1 signal 31, 1m ago                                                 | 31      | the second word of the ref    |
        | bot: note for h0 signal 31, 1m ago                                                 | none    | a ref for another head        |
        | bot: note for h1, 9m ago saying Signal 5; bot: note for h1, 1m ago saying fixed in the diff | none | the newest note decides  |
        | mallory: note for h1, 1m ago saying Signal 5                                       | none    | a stranger                    |

  Rule: A held ticket is released by a fresh approval alone

    Scenario Outline: A held ticket whose CR waits only to land, with the owner's approval of the head, is released
      Given the approval class of every CR is "product-full", owned by "po"
      And the ticket "12" is held
      And these CRs are open:
        | n | cr    | checks     | comments                 |
        | 5 | ready | ci=success | bot: pass for h1, 1m ago |
      And "po" approved the head "<head>" of the CR "5" 2 minutes ago
      When the queue is read
      Then the queue row of the CR "5" is held "true" and released "<released>"

      Examples:
        | head | released | why                                    |
        | h1   | true     | the approval names the head            |
        | h0   | false    | an approval of another head is absent  |

    Scenario: A held ticket is not released while its CR needs rework
      Given the approval class of every CR is "product-full", owned by "po"
      And the ticket "12" is held
      And these CRs are open:
        | n | cr    | checks     | comments                 |
        | 5 | ready | ci=failure | bot: pass for h1, 1m ago |
      And "po" approved the head "h1" of the CR "5" 2 minutes ago
      When the queue is read
      Then the queue row of the CR "5" is held "true" and released "false"

    Scenario: A lane that needs no human is never released by an approval
      Given the approval class of every CR is "product-fast"
      And the ticket "12" is held
      And these CRs are open:
        | n | cr    | checks     | comments                 |
        | 5 | ready | ci=success | bot: pass for h1, 1m ago |
      And "po" approved the head "h1" of the CR "5" 2 minutes ago
      When the queue is read
      Then the queue row of the CR "5" is held "true" and released "false"

  Rule: Only a product owner's approval counts, never a bot's or a stranger's

    Scenario Outline: An approval from the wrong account does not release the hold
      Given the approval class of every CR is "product-full", owned by "po"
      And the ticket "12" is held
      And these CRs are open:
        | n | cr    | checks     | comments                 |
        | 5 | ready | ci=success | bot: pass for h1, 1m ago |
      And "<actor>" approved the head "h1" of the CR "5" 2 minutes ago
      When the queue is read
      Then the queue row of the CR "5" is held "true" and released "<released>"

      Examples:
        | actor   | released | why                                  |
        | po      | true     | the product owner                    |
        | bot     | false    | the factory's own account            |
        | mallory | false    | not an owner                         |

  Rule: An owner's rework label after the ask releases the hold

    Scenario Outline: Send back labels the CR for rework, and the hold is released so the ticket routes to build/feedback
      Given the approval class of every CR is "product-full", owned by "po"
      And the ticket "12" is held since 10 minutes ago
      And these CRs are open:
        | n | cr                | checks     | comments                 |
        | 5 | ready, labeled rework | ci=success | bot: pass for h1, 1m ago |
      And the label "rework" was applied by "<actor>" <ago> minutes ago on the CR "5"
      When the queue is read
      Then the queue row of the CR "5" is held "true" and released "<released>"

      Examples:
        | actor   | ago | released | why                                  |
        | po      | 2   | true     | the owner, after the ask             |
        | po      | 20  | false    | before the ask: it answers another   |
        | bot     | 2   | false    | not the owner                        |
        | mallory | 2   | false    | not an owner                         |

  Rule: A row counts the reworks and says since when its state holds

    Scenario: Reworks count trusted fail verdicts and notes, since is the later of the push and the last trusted comment
      When the next action is decided for the CR "ready, pushed 50 minutes ago" with the checks "" and the comments "bot: fail for a, 40m ago; bot: note, 30m ago; mallory: note, 1m ago"
      Then the CR has been reworked 2 times
      And the state of the CR began 30 minutes ago

  Rule: The queue has one row per open CR

    Scenario: Each row names the ticket, the class, the action, the reworks and since when
      Given these CRs are open:
        | n | cr                         | checks     | comments                                                |
        | 5 | draft                      |            |                                                         |
        | 6 | ready, behind, no ticket   |            | bot: pass for h1, 1m ago                                |
        | 7 | ready                      | ci=failure | bot: note for h1, 1m ago saying Signal 31               |
        | 8 | ready, head h8             | ci=failure | bot: note for h8, 1m ago saying Signal 32               |
      And the Signal "31" is open
      And the approval class of every CR is "product-full"
      When the queue is read
      Then the queue rows are:
        | n | ticket | class        | action | reworks | since            |
        | 5 | 12     | product-full | review | 0       | 5 minutes ago    |
        | 6 |        | product-full | sync   | 0       | 1 minutes ago    |
        | 7 | 12     | product-full | wait   | 1       | 1 minutes ago    |
        | 8 | 12     | product-full | red    | 1       | 1 minutes ago    |

    Scenario: A CR whose lane cannot be decided is the full lane
      Given these CRs are open:
        | n | cr    | checks | comments |
        | 5 | ready |        |          |
      And the approval class of a CR cannot be decided
      When the queue is read
      Then the class of the first queue row is "product-full"
