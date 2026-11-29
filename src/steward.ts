// `agentic-sdlc steward <env>`: GitHub deployments drive Shipped. Reads the environment's deployments (`forge deployments`); every Done
// ticket merged at or before the newest successful deployment is `On <env>`; a failed newest deployment files a Signal.
import type { PortCli } from './ports.ts';
import { shippedOptions } from './binding.ts';
import { UsageError, guard, parseArgs } from './forge/util.ts';
import { depsOf, signal, type Deps } from './gates.ts';

/** Merge shas of the merged CRs that close each ticket: the merged list is read once (paginated), and a ticket it does not place is
 * searched for alone. A search that fails is reported for that ticket and never stops the run. */
async function mergeShas(d: Deps, ids: string[], errors: string[]): Promise<Map<string, (string | undefined)[]>> {
  const out = new Map<string, (string | undefined)[]>();
  let merged: Awaited<ReturnType<Deps['forge']['list']>> = [];
  if (ids.length) try { merged = await d.forge.list({ state: 'merged' }); } catch (e) { errors.push(`merged list: ${(e as Error).message}`); }
  for (const id of ids) { const s = merged.filter((c) => c.closes.includes(id)).map((c) => c.mergeSha); if (s.length) out.set(id, s); }
  if (d.forge.closing) for (const id of ids.filter((x) => !out.has(x))) {
    try { const s = (await d.forge.closing(id)).map((c) => c.mergeSha); if (s.length) out.set(id, s); }
    catch (e) { errors.push(`${id}: closing search: ${(e as Error).message}`); }
  }
  return out;
}

/**
 * Does the environment's steward have anything to do? Its newest deployment is still running; or it succeeded and a Done ticket is not yet
 * On this environment; or it failed and no Signal was filed for it. Anything else leaves the cycle idle.
 */
export async function stewardWork(d: Pick<Deps, 'binding' | 'board' | 'forge'>, env: string): Promise<boolean> {
  const newest = (await d.forge.deployments(env, 1))[0];
  if (!newest) return false;
  if (['failure', 'error'].includes(newest.state)) {
    const label = (d.binding.board.labels as { signal?: string }).signal ?? 'signal';
    return !(await d.board.list({ label, state: 'all' })).some((x) => x.title.includes(`(deployment ${newest.id})`));
  }
  if (newest.state !== 'success') return ['in_progress', 'queued', 'pending'].includes(newest.state);
  const opts = shippedOptions(d.binding.product.environments), rank = (s?: string) => opts.indexOf(s || opts[0]);
  return (await d.board.list({ status: ['Done'], state: 'all' })).some((x) => x.status === 'Done' && rank(x.fields.shipped) < rank(`On ${env}`));
}

export async function steward(d: Deps, env: string): Promise<{ env: string; sha?: string; shipped: string[]; signal?: string; unknown?: true; errors?: string[] }> {
  const envs = d.binding.product.environments;
  if (!envs.includes(env)) throw new UsageError(`unknown environment ${env}; one of ${envs.join(', ')}`);
  const deployments = await d.forge.deployments(env);
  const out: { env: string; sha?: string; shipped: string[]; signal?: string; unknown?: true; errors?: string[] } = { env, shipped: [] };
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
  const errors: string[] = [];
  const byId = await mergeShas(d, todo.map((x) => x.id), errors);
  for (const x of todo) {
    const anc = (byId.get(x.id) ?? []).map((s) => (s ? isAnc(s, ok.sha) : undefined));
    if (anc.includes(undefined)) out.unknown = true;
    if (!anc.length || !anc.every((v) => v === true)) continue; // no merge found, or one the VCS cannot place: that ticket waits
    // Read again: a later environment's steward may have written a newer value meanwhile; never lower it.
    if (rank((await d.board.get(x.id)).fields.shipped) >= rank(target)) continue;
    await d.board.set(x.id, 'shipped', target);
    out.shipped.push(x.id);
  }
  if (errors.length) out.errors = errors;
  return out;
}

export const cli: PortCli = (argv, base) =>
  guard(async () => {
    const a = parseArgs(argv, []);
    if (!a.pos[0]) throw new UsageError('steward <env> is required');
    return steward(depsOf(base), a.pos[0]);
  });
