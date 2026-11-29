// `board page`: the board as one web page for the owner (templates/board/index.html) and its data file.
// The data file holds the nine stages' cards (status and fields from each issue's state line, PR state from the forge), the ledger's
// latest runs, the release candidate with what blocks it, and the milestone totals. The page shows it read-only; with the claude.ai
// GitHub connector it also acts (label changes, comments, new Signal, the Release issue) and re-checks the release rule live.
import type { Binding, Board, CR, Forge, Item, Vcs } from '../ports.ts';
import { ownersFor } from '../ports.ts';
import { shippedOptions } from '../binding.ts';
import { flattenRuns, readLedger } from '../ledger.ts';
import { approvedAt } from '../comments.ts';

const DAYS = 14, RUNS = 60;
const STAGES = ['intake', 'plan', 'build', 'review', 'checks', 'merge', 'staging', 'release', 'production'] as const;
type Stage = (typeof STAGES)[number];
type Who = 'agent' | 'you' | 'product' | '';

export interface BoardPage { html: string; data: unknown; title: string; capabilities: unknown }

/** CalVer `YYYY.MM.N` (N counts the month's releases, never reused) or semver (patch bump of the newest). */
function nextVersion(scheme: string, tags: string[], now: Date): string {
  if (scheme === 'semver') {
    const v = tags.map((t) => /^(\d+)\.(\d+)\.(\d+)$/.exec(t)).filter((m): m is RegExpExecArray => !!m).map((m) => m.slice(1).map(Number))
      .sort((a, b) => a[0] - b[0] || a[1] - b[1] || a[2] - b[2]).pop();
    return v ? `${v[0]}.${v[1]}.${v[2] + 1}` : '0.1.0';
  }
  const ym = `${now.getUTCFullYear()}.${String(now.getUTCMonth() + 1).padStart(2, '0')}`;
  const n = Math.max(0, ...tags.map((t) => new RegExp(`^${ym.replace('.', '\\.')}\\.(\\d+)$`).exec(t)).filter((m): m is RegExpExecArray => !!m).map((m) => Number(m[1])));
  return `${ym}.${n + 1}`;
}

export async function boardPage(d: { board: Board; forge?: Forge; vcs?: Vcs; binding: Binding; template: string; connector?: string; now?: Date }): Promise<BoardPage> {
  const b = d.binding, bb = b.board, now = d.now ?? new Date();
  if (bb.adapter !== 'github-issues') throw new Error(`board page: needs the github-issues board (this one is ${bb.adapter})`);
  const [owner, repo] = String(bb.options?.repo ?? '').split('/');
  if (!owner || !repo) throw new Error('board page: board.options.repo is not owner/name');
  const envs = b.product?.environments ?? [], doneAt = bb.done_statuses ?? ['Done', 'Cancelled'];
  const since = new Date(now.getTime() - DAYS * 864e5).toISOString();
  const lab = bb.labels ?? {} as NonNullable<typeof bb.labels>;
  const human = lab.human ?? 'needs-you', approvedLabel = b.forge?.approval_label ?? 'approved', reworkLabel = lab.rework ?? 'rework';
  const p0 = b.priorities?.[0] ?? 'P0';

  // A Shipped value to the index of its environment: -1 not deployed; "In release" is still on the one before the last.
  const ship: Record<string, number> = {};
  for (const o of shippedOptions(envs)) ship[o] = o === 'Not shipped' ? -1 : o === 'In release' ? Math.max(0, envs.length - 2) : envs.indexOf(o.slice(3));
  const last = envs.length - 1;

  const all = await d.board.list({ state: 'all' });

  // Pull requests, each with its checks, its hold (the needs-you label) and its approval (an owner comment for the head). ponytail: two calls per open PR.
  const prs = new Map<string, CR & { approved: boolean; held: boolean }>();
  if (d.forge) {
    try {
      for (const c of await d.forge.list({ state: 'open', checks: true })) {
        let approved = false, held = false;
        try {
          const ev = await d.forge.labelEvents(c.n);
          held = ev.filter((e) => e.label.toLowerCase() === human.toLowerCase()).at(-1)?.action === 'labeled';
        } catch { /* no label history: not held */ }
        try {
          // The same rule as forge land: a product owner's `approve` comment names the current head. The label alone is not an approval.
          approved = approvedAt(await d.forge.comments(c.n), ownersFor(b.owners, 'forge').product, c.headSha);
        } catch { /* no comments: not approved */ }
        prs.set(c.n, { ...c, approved, held });
      }
    } catch { /* no pull requests on the page */ }
  }
  const prOf = (i: Item) => [...prs.values()].find((c) => c.closes.includes(i.id));
  const linked = new Set([...prs.values()].filter((c) => all.some((i) => c.closes.includes(i.id))).map((c) => c.n));

  const place = (st: Stage, step: string, w: Who) => ({ st, step, w });
  const flow = (i: Item, c?: CR & { approved: boolean }) => {
    const idx = ship[i.fields.shipped ?? 'Not shipped'] ?? -1;
    if (i.status === 'Done') return idx === last && last >= 0 ? place('production', '', '') : i.fields.shipped === 'In release' ? place('release', 'product CD', 'product') : place('staging', 'product CD', 'product');
    if (c?.draft) return place('review', 'review/review', 'agent');
    if (c) {
      if (c.checks.some((k) => k.state === 'failure')) return place('checks', 'steward/pr', 'agent');
      if (c.checks.some((k) => k.state === 'pending' || k.state === 'missing')) return place('checks', 'product CI', 'product');
      return c.approved || i.fields.lane === 'Fast' ? place('merge', 'merge/land', 'agent') : place('merge', 'approve PR', 'you');
    }
    if (i.status === 'Signals') return place('intake', 'intake/triage', 'agent');
    if (i.status === 'Ideas') return place('intake', 'approve idea', 'you');
    if (i.status === 'Backlog') return place('plan', i.fields.priority ? 'plan/shape' : 'plan/groom', 'agent');
    return place('build', 'build/build', 'agent');
  };

  const row = (i: Item) => {
    const c = prOf(i), f = flow(i, c);
    const h = i.labels.includes(human) || !!(c && (c as { held: boolean }).held);
    return {
      n: Number(i.id), t: i.title, s: i.status, z: i.fields.size ?? '', p: i.fields.priority ?? '', l: i.fields.lane ?? '', sh: i.fields.shipped ?? '',
      h, k: i.fields.kind === 'bug' ? 'bug' : '', m: i.milestone ?? '', c: i.statusChangedAt ?? '', ...f, ...(h ? { w: 'you' } : {}), ...(c ? { pr: Number(c.n), hs: c.headSha } : {}),
    };
  };
  const items = all.filter((i) => !doneAt.includes(i.status)).map(row);
  // A PR that closes no ticket is a card of its own, numbered by the PR.
  for (const c of prs.values()) if (!linked.has(c.n)) {
    const f = c.draft ? place('review', 'review/review', 'agent') : flow({ status: 'In review', fields: {}, labels: [] } as unknown as Item, c);
    items.push({ n: Number(c.n), t: c.title, s: 'In review', z: '', p: '', l: '', sh: '', h: c.held, k: '', m: '', c: '', ...f, ...(c.held ? { w: 'you' as Who } : {}), pr: Number(c.n), hs: c.headSha, isPr: true } as (typeof items)[number]);
  }
  const done = all.filter((i) => i.status === 'Done' && (i.statusChangedAt ?? '') >= since).map(row).sort((x, y) => y.c.localeCompare(x.c));

  const ms = new Map<string, { t: string; open: number; closed: number }>();
  for (const i of all) {
    if (!i.milestone || i.status === 'Cancelled') continue;
    const m = ms.get(i.milestone) ?? { t: i.milestone, open: 0, closed: 0 };
    if (i.status === 'Done') m.closed++; else m.open++;
    ms.set(i.milestone, m);
  }
  const later = bb.later_milestone;
  // With real milestones (GitHub's own counts, number and due date): the open ones, by due date (none last), then title, the later one last.
  const real = d.board.milestones ? (await d.board.milestones()).filter((m) => m.state === 'open') : undefined;
  const milestones = real
    ? real.sort((x, y) => Number(x.title === later) - Number(y.title === later) || (x.due ?? '9').localeCompare(y.due ?? '9') || x.title.localeCompare(y.title))
      .map((m) => ({ t: m.title, n: m.number, ...(m.due ? { due: m.due } : {}), open: m.open, closed: m.closed }))
    : [...ms.values()].sort((x, y) => Number(x.t === later) - Number(y.t === later) || x.t.localeCompare(y.t));

  // The environments a ticket can be on; its place comes from the shipped field (the steward writes it from the deployments).
  const envRows = envs.map((name) => ({ name, last: null, good: null }));

  // The ledger: the newest runs of the heartbeat ticket's comments, trusted authors only. No ledger: no runs.
  let runs: { at: string; step: string; task: string; model: string; out: string; t: string; cr: string; err: string }[] = [];
  const hb = b.heartbeat?.ticket;
  if (hb) {
    try {
      const o = ownersFor(b.owners, 'board');
      runs = flattenRuns(await readLedger(d.board, String(hb), o.bots, [...o.product, ...o.factory]))
        .sort((x, y) => y.at.localeCompare(x.at)).slice(0, RUNS)
        .map((r) => ({ at: r.at, step: r.skill, task: String((r as { task?: string }).task ?? ''), model: r.model, out: r.outcome, t: r.ticket ?? '', cr: r.cr ?? '', err: (r.error ?? '').slice(0, 200) }));
    } catch { /* no ledger on the page */ }
  }

  const release = await releaseOf(d, all, envs, ship, p0, now);

  const cfg = {
    owner, repo, server: d.connector ?? 'GitHub', stages: STAGES, statuses: (bb.statuses ?? []).filter((s) => !doneAt.includes(s)), priorities: b.priorities ?? [], envs, ship,
    labels: { signal: lab.signal ?? 'signal', human, approved: approvedLabel, rework: reworkLabel, release: lab.release ?? 'release' }, p0,
    trunk: b.vcs?.trunk ?? 'master', bots: ownersFor(b.owners, 'board').bots.map((x) => x.toLowerCase()),
  };
  const title = `${repo} board`;
  // JSON inside a script element: no "<" may start a tag there.
  const json = JSON.stringify(cfg).replaceAll('<', '\\u003c');
  if (!d.template.includes('/*CFG*/{}/*END*/')) throw new Error('board page: the template has no CFG marker');
  const html = d.template.replace('/*CFG*/{}/*END*/', () => json).replace('__TITLE__', () => title.replace(/[<>&]/g, ''));
  return {
    html, title,
    data: { at: now.toISOString(), repo: `${owner}/${repo}`, milestones, envs: envRows, items, done, runs, release },
    capabilities: { mcp: { servers: [{ server: cfg.server, tools: ['list_issues', 'issue_read', 'issue_write', 'add_issue_comment', 'list_pull_requests', 'pull_request_read'] }] } },
  };
}

/**
 * The newest merged commit whose tickets (Done, merged at or before it) are all on the first environment, the tickets it would
 * release, the next version and what blocks the Release button (references/architecture.md, ship/cut checks the same rule).
 * ponytail: "merged at or before" is the order of `merged_at` (newest first), not a commit-graph check.
 */
async function releaseOf(d: { forge?: Forge; vcs?: Vcs; binding: Binding }, all: Item[], envs: string[], ship: Record<string, number>, p0: string, now: Date) {
  const blockers: string[] = [], b = d.binding, last = envs.length - 1;
  const out = { sha: '', version: '', tickets: [] as { n: number; t: string }[], blockers, env: envs[0] ?? '' };
  if (!d.forge || envs.length < 2) { blockers.push(!d.forge ? 'no forge: the page was built without a connection to the repo' : 'a release needs two environments'); return out; }
  const idx = (i: Item) => ship[i.fields.shipped ?? 'Not shipped'] ?? -1;
  const doneTickets = all.filter((i) => i.status === 'Done');
  // Merge order: `merged_at` descending (the forge lists by update, which a later comment changes).
  const merged = (await d.forge.list({ state: 'merged', limit: 100 })).filter((c) => c.mergeSha).sort((x, y) => (y.mergedAt ?? '').localeCompare(x.mergedAt ?? ''));
  const mergedAt = (i: Item) => merged.findIndex((c) => c.closes.includes(i.id)); // -1: older than the list, taken as ready
  let cand = -1, stuck: Item[] = [];
  for (let k = 0; k < merged.length; k++) {
    stuck = doneTickets.filter((i) => mergedAt(i) >= k && idx(i) < 0);
    if (!stuck.length) { cand = k; break; }
  }
  if (cand < 0) blockers.push(merged.length ? `every merged commit has a ticket not yet on ${envs[0]}: ${stuck.map((i) => `#${i.id}`).join(', ')}` : 'no merged commit');
  else {
    out.sha = merged[cand].mergeSha!;
    out.tickets = doneTickets.filter((i) => mergedAt(i) >= cand && idx(i) >= 0 && idx(i) < last).map((i) => ({ n: Number(i.id), t: i.title }));
    if (!out.tickets.length) blockers.push('nothing new to release');
  }
  try {
    const n = (await d.forge.deployments(envs[0], 1))[0];
    if (!n) blockers.push(`no deployment on ${envs[0]}`); else if (n.state !== 'success') blockers.push(`the newest ${envs[0]} deployment is ${n.state}`);
  } catch (e) { blockers.push(`${envs[0]} deployments unreadable: ${String((e as Error).message).slice(0, 80)}`); }
  for (const i of all.filter((x) => !['Done', 'Cancelled'].includes(x.status))) {
    if (i.fields.priority === p0) blockers.push(`open ${p0} #${i.id}`);
    if (i.fields.source === 'deploy') blockers.push(`open deploy Signal #${i.id}`);
  }
  if (!d.vcs) blockers.push('the version is unknown: the page was built without the git checkout');
  else {
    const prefix = b.vcs?.tag_prefix ?? 'v';
    out.version = nextVersion(b.vcs?.version_scheme ?? 'calver', (await d.vcs.tags(prefix)).map((t) => t.name.slice(prefix.length)), now);
  }
  return out;
}
