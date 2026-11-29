// `agentic-sdlc steward <env>`: GitHub deployments drive Shipped. Reads the environment's deployments (`forge deployments`); every Done
// ticket merged at or before the newest successful deployment is `On <env>`; a failed newest deployment files a Signal.
import type { PortCli } from './ports.ts';
import { shippedOptions } from './binding.ts';
import { UsageError, guard, parseArgs } from './forge/util.ts';
import { depsOf, signal, type Deps } from './gates.ts';

/** Merge shas of the merged CRs that close each ticket; per ticket when the forge can search, else one list.
 * The search index trails a merge by seconds to minutes, so a ticket search finds nothing for also reads the list. */
async function mergeShas(d: Deps, ids: string[]): Promise<Map<string, (string | undefined)[]>> {
  const out = new Map<string, (string | undefined)[]>();
  if (d.forge.closing) for (const id of ids) { const s = (await d.forge.closing(id)).map((c) => c.mergeSha); if (s.length) out.set(id, s); }
  const rest = ids.filter((id) => !out.has(id));
  const merged = rest.length ? await d.forge.list({ state: 'merged' }) : [];
  for (const id of rest) out.set(id, merged.filter((c) => c.closes.includes(id)).map((c) => c.mergeSha));
  return out;
}

export async function steward(d: Deps, env: string): Promise<{ env: string; sha?: string; shipped: string[]; signal?: string; unknown?: true }> {
  const envs = d.binding.product.environments;
  if (!envs.includes(env)) throw new UsageError(`unknown environment ${env}; one of ${envs.join(', ')}`);
  const deployments = await d.forge.deployments(env);
  const out: { env: string; sha?: string; shipped: string[]; signal?: string; unknown?: true } = { env, shipped: [] };
  // A failed newest deployment is a Signal, keyed on the deployment id in its title: any Signal for that id, closed included, means it was filed.
  const newest = deployments[0];
  if (newest && ['failure', 'error'].includes(newest.state)) {
    const tag = `(deployment ${newest.id})`;
    const label = (d.binding.board.labels as { signal?: string }).signal ?? 'signal';
    const filed = (await d.board.list({ label, state: 'all' })).find((x) => x.title.includes(tag));
    out.signal = filed ? filed.id : (await signal(d, 'deploy', `Deploy to ${env} failed at ${newest.sha.slice(0, 12)} ${tag}`, `Deploy to ${env} failed.\nsha: ${newest.sha}\nurl: ${newest.url}`, { env })).id;
  }
  const ok = deployments.find((x) => x.state === 'success');
  if (!ok) return out;
  out.sha = ok.sha;
  // A ticket ships only when every merged CR closing it is an ancestor of the deployed sha. A VCS that cannot tell ships nothing, and says so (unknown).
  const isAnc = d.isAncestor;
  if (!isAnc) return { ...out, unknown: true };
  const opts = shippedOptions(envs);
  const rank = (s?: string) => opts.indexOf(s || opts[0]);
  const target = `On ${env}`;
  const todo = (await d.board.list({ status: ['Done'], state: 'all' })).filter((x) => x.status === 'Done' && rank(x.fields.shipped) < rank(target));
  const byId = await mergeShas(d, todo.map((x) => x.id));
  for (const x of todo) {
    const anc = (byId.get(x.id) ?? []).map((s) => (s ? isAnc(s, ok.sha) : undefined));
    if (anc.includes(undefined)) out.unknown = true;
    if (!anc.length || !anc.every((v) => v === true)) continue; // no merge found, or one the VCS cannot place: that ticket waits
    // Read again: a later environment's steward may have written a newer value meanwhile; never lower it.
    if (rank((await d.board.get(x.id)).fields.shipped) >= rank(target)) continue;
    await d.board.set(x.id, 'shipped', target);
    out.shipped.push(x.id);
  }
  return out;
}

export const cli: PortCli = (argv, base) =>
  guard(async () => {
    const a = parseArgs(argv, []);
    if (!a.pos[0]) throw new UsageError('steward <env> is required');
    return steward(depsOf(base), a.pos[0]);
  });
