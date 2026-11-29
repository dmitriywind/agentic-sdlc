# Watch the environments before the last

Follow the [contract](../../sdlc/references/contract.md). The environments are `product.environments`
without the last, in order (staging, usually).

1. **Deployments.** For each such environment `<env>`: `agentic-sdlc steward <env>`. It sets Shipped to
   `On <env>` on the Done tickets merged at or before the newest successful deployment, and files a
   Signal (`source: deploy`, `env: <env>`) when the newest deployment failed. Done when each prints
   its result; list the tickets it shipped and any Signal in the done line.
2. **Tests after the deploy.** The checks that run after a deploy (end-to-end, smoke) are the product's
   own: `forge runs --ref <vcs.trunk> --failed`, filtered to the workflow that runs them. A red run
   on the commit of the newest deployment files one Signal: `gate signal --source ci --env <env>
   --title "<workflow> red on <env>" --body "<the failed run and its first error>"`. Done when each
   environment is green, pending or has its Signal.

## Rules

- Nothing is posted when everything is green.
- A deployment that is still running is not red: leave it for the next hour.

## Next

None.
