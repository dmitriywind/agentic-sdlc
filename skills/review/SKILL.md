---
name: review
description: Use when the queue lists a CR with action review (a draft CR opened or pushed to), or when a review has passed and the CR must be marked ready.
user-invocable: false
metadata:
  steps:
    review: { tier: balanced }
    ready: { tier: fast }
---

# Review

Every step follows the [contract](../sdlc/references/contract.md).

| Step | Runs on | Tier | Ends with |
|---|---|---|---|
| [`review`](steps/review.md) | a CR the queue lists with action `review` | balanced | a verdict for the head; findings go to `build/feedback` in the same run |
| [`ready`](steps/ready.md) | a pass verdict; inline | router, inline | the CR ready and the lane picked; a lane that needs approval adds `needs-you` |

Rules for every step:

- The step that built a CR never reviews it; the review starts from a fresh context.
- Read the diff, the ticket and the spec, not the builder's notes.
- `review/review` never runs the CR's code: no install, test or build command; it reads the evidence
  `build/verify` left.
- Two questions drive the verdict: is the diff correct, and does it meet the ticket. The hunt and
  the security and compliance passes serve those two.
