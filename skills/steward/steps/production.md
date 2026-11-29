# Watch the production deploy

Follow the [contract](../../sdlc/references/contract.md). The environment is the last of
`product.environments`. It starts when a Release is published, and again every hour until the
deployment ends.

1. **Deployment.** `forge deployments --env <env> --limit 3`. A newest deployment that is queued or in
   progress ends the step: the next hour reads it again. Done when the newest deployment is final,
   or the step ended on a running one.
2. **Shipped.** `agentic-sdlc steward <env>`. On success it sets Shipped to `On <env>` on the tickets
   in the release; on a failure it files a Signal (`source: deploy`, `env: <env>`). Done when it
   prints its result; list the tickets it shipped and any Signal in the done line.

## Rules

- Nothing is posted when the deploy is green.
- A failed production deploy is never fixed here: the Signal is triaged like any other, with its
  P0 rule.

## Next

None.
