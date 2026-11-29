// What the process asks of a change request, decided from the binding: `forge verdict`, `forge land`, `forge queue`.
// Merge safety lives here, on the agent side: the product's own CI and ruleset are the other half.
// Built on the Forge port; no vendor call lives here.
import type { AdapterContext, Binding, Board, CR, Comment, Forge, LandResult, QueueAction, QueueRow, VerdictResult } from '../ports.ts';
import { ownersFor } from '../ports.ts';
import { diffPaths, matchesAny } from '../gates.ts';
import { isMarked, stamp, verdictOf } from '../comments.ts';
import { pause } from '../exec.ts';
import { UsageError } from './util.ts';

/** The report: the verdict marker for the head, the body without its own verdict lines, then the one `Verdict:` line. */
export function buildReport(body: string, headSha: string, pass: boolean): { text: string; verdict: VerdictResult['verdict'] } {
  const verdict = pass ? 'PASS' : 'REMEDIATION REQUIRED';
  const mark = stamp('verdict', headSha);
  const lines = body.replace(/\r\n/g, '\n').split('\n');
  if (lines[0]?.trim() === mark) lines.shift();
  const kept: string[] = [];
  for (const l of lines) {
    const m = /^Verdict:[ \t]*(.*?)[ \t]*$/.exec(l);
    if (!m) { kept.push(l); continue; }
    if (m[1] !== verdict && /^(PASS|REMEDIATION REQUIRED)$/.test(m[1])) throw new UsageError(`forge verdict: the body says "Verdict: ${m[1]}" but the flag is --${pass ? 'pass' : 'fail'}`);
    // The same verdict, or free text after `Verdict:`: dropped; the one line goes last.
  }
  return { verdict, text: `${mark}\n${kept.join('\n').trim()}\n\nVerdict: ${verdict}\n` };
}

/** `forge verdict`: posts the report as a comment; `forge land` reads it. */
export async function verdict(f: Forge, _ctx: AdapterContext, n: string, pass: boolean, body: string): Promise<VerdictResult> {
  const cr = await f.view(n);
  const { text, verdict: v } = buildReport(body, cr.headSha, pass);
  return { verdict: v, comment: await f.comment(n, text) };
}

/** The lane of a CR: its one ticket's Lane field (Fast only when it says so), and the forge accounts that must approve when the lane needs it. */
export type Classify = (cr: CR) => Promise<{ class: string; who: string[] }>;
const needsApproval = (b: Binding, klass: string) => { const m = b.forge.human_approval ?? 'full-lane'; return m === 'always' || (m === 'full-lane' && klass === 'product-full'); };

/**
 * product-fast or product-full, and who approves. The Lane field is agent-written: a path in paths.lane_areas forces Full whatever it says,
 * and an unreadable diff counts as in the area.
 */
export async function approvalWho(d: { binding: Binding; board: Board; forge: Forge }, cr: CR): Promise<{ class: string; who: string[] }> {
  const b = d.binding;
  const item = cr.closes.length === 1 ? await d.board.get(cr.closes[0]).catch(() => undefined) : undefined;
  // Only a CR the factory's own bot opened can be Fast: a person's or a stranger's CR is always Full.
  const bots = ownersFor(b.owners, 'forge').bots.map((x) => x.toLowerCase());
  let fast = bots.includes(String(cr.author ?? '').toLowerCase()) && String(item?.fields?.lane ?? '').toLowerCase() === 'fast';
  // A size over fast_lane_max_size, or none, is the Full lane whatever the Lane field says.
  const size = b.sizes?.indexOf(String(item?.fields?.size ?? '')) ?? -1, cap = b.sizes?.indexOf(b.fast_lane_max_size) ?? -1;
  if (fast && cap >= 0 && (size < 0 || size > cap)) fast = false;
  const areas = [b.paths?.lane_areas ?? []].flat();
  if (fast && areas.length) {
    const diff = await d.forge.diff(cr.n).catch(() => undefined);
    const paths = diff === undefined ? null : diffPaths(diff);
    if (!paths || paths.some((x) => matchesAny(x, areas))) fast = false;
  }
  const klass = fast ? 'product-fast' : 'product-full';
  return { class: klass, who: needsApproval(b, klass) ? ownersFor(b.owners, 'forge').product : [] };
}

/** The latest event of a label when it is a `labeled` by a product owner (never a GitHub App or bot account): anyone else's label is not the owner's say. */
async function ownerLabel(f: Forge, b: Binding, cr: CR, name: string): Promise<{ at: number } | undefined> {
  const o = ownersFor(b.owners, 'forge'), low = (x: string) => x.toLowerCase();
  const ev = (await f.labelEvents(cr.n)).filter((e) => low(e.label) === low(name)).at(-1);
  const who = low(ev?.actor ?? '');
  if (ev?.action !== 'labeled' || ev.bot || !o.product.map(low).includes(who)) return undefined;
  return { at: Date.parse(ev.at) };
}

/** True when a product owner's `approve` comment names the CURRENT head sha: an approval binds to a commit. The label alone is not an approval. */
async function approved(f: Forge, b: Binding, cr: CR): Promise<boolean> {
  const owners = ownersFor(b.owners, 'forge').product.map((x) => x.toLowerCase());
  return (await f.comments(cr.n)).some((c) => owners.includes(String(c.author ?? '').toLowerCase()) && isMarked(c.body, 'approve', cr.headSha));
}

/** A required check's state: every entry of that name counts (a check run and a status may share a name); undefined when none reported. */
const checkState = (cr: CR, name: string): 'success' | 'pending' | 'failure' | undefined => {
  const all = cr.checks.filter((c) => c.name === name).map((c) => c.state);
  return !all.length ? undefined : all.includes('failure') ? 'failure' : all.includes('pending') ? 'pending' : 'success';
};

/** True when the owner labeled the CR for rework after the hold's ask (`since`, an ISO time): the owner's Send back. */
const reworkAsked = async (f: Forge, b: Binding, cr: CR, since: string) => {
  const ev = await ownerLabel(f, b, cr, b.board?.labels?.rework ?? 'rework');
  return !!ev && ev.at > Date.parse(since);
};

/** The newest trusted report for the head, as its verdict line (CONFLICT when its lines disagree). */
const verdictFor = (cr: CR, comments: Comment[], b: Binding) => {
  const trusted = trustedOf(b);
  const report = comments.filter((c) => trusted.has(c.author?.toLowerCase()) && isMarked(c.body, 'verdict', cr.headSha))
    .sort((x, y) => Date.parse(y.createdAt) - Date.parse(x.createdAt))[0];
  return report ? verdictOf(report.body) : undefined;
};

/**
 * `forge land`: merges (squash) only when, on the current head, the CR is not a draft, every required check is green, a trusted
 * verdict passes, and a lane that needs it has a fresh approval. Waits (bounded) only for checks still running.
 */
export async function land(f: Forge, b: Binding, n: string, waitMinutes: number | undefined, classOf: Classify, step = 30_000): Promise<LandResult> {
  const budget = (waitMinutes ?? b.cycle?.land_wait_minutes ?? 5) * 60_000;
  const required = b.forge.required_checks;
  // No required checks, or a value init could not resolve: nothing says the head is green, so nothing lands.
  if (!Array.isArray(required) || !required.length) return { state: 'blocked', blocking: [{ check: 'forge.required_checks', state: 'unset' }] };
  for (let waited = 0; ; waited += step) {
    const cr = await f.view(n);
    if (cr.state === 'merged') return { state: 'merged', blocking: [] };
    if (cr.state === 'closed') return { state: 'blocked', blocking: [{ check: 'change request', state: 'closed' }] };
    if (cr.draft) return { state: 'blocked', blocking: [{ check: 'draft', state: 'draft' }] };
    const state = (name: string) => checkState(cr, name) ?? 'missing';
    const rows = required.map((check) => ({ check, state: state(check) as string })).filter((r) => r.state !== 'success');
    const red = rows.filter((r) => r.state === 'failure');
    if (red.length) return { state: 'blocked', blocking: red };
    if (rows.length) {
      if (waited + step > budget) return { state: 'waiting', blocking: rows };
      await pause(step);
      continue;
    }
    const v = verdictFor(cr, await f.comments(n), b);
    if (v !== 'PASS') return { state: 'blocked', blocking: [{ check: 'verdict', state: v === 'REMEDIATION REQUIRED' ? 'fail' : v ? 'conflict' : 'missing' }] };
    const { class: klass, who } = await classOf(cr);
    if (needsApproval(b, klass) && !(await approved(f, b, cr))) return { state: 'blocked', blocking: [{ check: 'approval', state: 'missing' }], needsHuman: { class: klass, who, note: 'approve on the board page' } };
    await f.merge(n, cr.headSha);
    return { state: 'merged', blocking: [] };
  }
}

const trustedOf = (b: Binding): Set<string> => {
  const o = ownersFor(b.owners, 'forge');
  return new Set([...o.bots, ...o.product, ...o.factory, ...o.operator, ...o.security, ...o.compliance].filter(Boolean).map((x) => x.toLowerCase()));
};

export interface Next { action: QueueAction; reason: string; reworks: number; since?: string }

/** The Signal a `note` names: the second word of its marker ref (`<!-- note <head> <signal> -->`), else `Signal <id>`, `Signal #<id>` or `Signal: <id>` in the text. */
export const noteSignal = (body: string): string | undefined => /^<!-- note \S+ ([^\s>]+) -->/.exec(body)?.[1] ?? /\bSignal[ \t]*[:#]?[ \t]*#?([A-Za-z][A-Za-z0-9]*-\d+|\d+)\b/i.exec(body)?.[1];

/** The Signal id the newest trusted `note` for the head names. */
export function signalOfHead(cr: CR, comments: Comment[], b: Binding): string | undefined {
  const trusted = trustedOf(b);
  const note = comments.filter((c) => trusted.has(c.author?.toLowerCase()) && isMarked(c.body, 'note', cr.headSha))
    .sort((x, y) => Date.parse(y.createdAt) - Date.parse(x.createdAt))[0];
  return note ? noteSignal(note.body) : undefined;
}

/**
 * The one next action of a CR (references/architecture.md 3.2; the first match wins: escalate, rework, review, sync, land, wait).
 * priorReworks: the closed-unmerged CRs of the same ticket, each one a rework against cycle.max_rework.
 * Pure: the CR with its checks, its comments (any order), the binding, the time in ms, and whether the Signal its newest note names is still open.
 * The approval is not weighed here: `land` is the action, and `forge land` blocks on a missing approval.
 */
export function nextAction(cr: CR, comments: Comment[], b: Binding, now: number, signalOpen = false, priorReworks = 0): Next {
  const trusted = trustedOf(b);
  const mine = comments.filter((c) => trusted.has(c.author?.toLowerCase())).sort((x, y) => Date.parse(y.createdAt) - Date.parse(x.createdAt));
  const reports = mine.filter((c) => isMarked(c.body, 'verdict'));
  const forHead = reports.find((c) => isMarked(c.body, 'verdict', cr.headSha));
  const v = forHead ? verdictOf(forHead.body) : undefined;
  const head = v === 'PASS' || v === 'REMEDIATION REQUIRED' ? v : undefined;
  // A rework is a trusted fail verdict or a `note` (the cause of a red check).
  const reworks = priorReworks + reports.filter((c) => verdictOf(c.body) === 'REMEDIATION REQUIRED').length + mine.filter((c) => isMarked(c.body, 'note')).length;
  const times = [cr.pushedAt, mine[0]?.createdAt].filter((t): t is string => !!t && !Number.isNaN(Date.parse(t)));
  const since = times.length ? new Date(Math.max(...times.map((t) => Date.parse(t)))).toISOString() : undefined;
  const required = b.forge.required_checks ?? [];
  const state = (name: string) => checkState(cr, name);
  const redCheck = required.find((name) => state(name) === 'failure');
  const stuck = required.find((name) => { const s = state(name); return s === undefined || s === 'pending'; });
  const stalled = !!stuck && !!cr.pushedAt && b.stall_minutes > 0 && now - Date.parse(cr.pushedAt) > b.stall_minutes * 60_000;
  const reworkLabel = (b.board?.labels?.rework ?? 'rework').toLowerCase();
  const labelled = (cr.labels ?? []).some((l) => l.toLowerCase() === reworkLabel);
  const needsRework = head === 'REMEDIATION REQUIRED' || !!redCheck || labelled;
  const cap = b.cycle?.max_rework ?? 3;
  let r: { action: QueueAction; reason: string };
  if (needsRework && !signalOpen && reworks >= cap) r = { action: 'escalate', reason: 'rework cap' };
  else if (stalled) r = { action: 'escalate', reason: `required check ${stuck} is ${state(stuck!) ?? 'missing'} past stall_minutes` };
  else if (needsRework) r = signalOpen ? { action: 'wait', reason: 'a Signal named by the note is open' }
    : head !== 'REMEDIATION REQUIRED' && !labelled && !cr.draft ? { action: 'red', reason: `required check ${redCheck} is red` }
      : { action: 'rework', reason: labelled ? 'the owner labeled it for rework' : head === 'REMEDIATION REQUIRED' ? 'the review asks for remediation' : `required check ${redCheck} is red` };
  else if (cr.state === 'open' && !head) r = { action: 'review', reason: 'no verdict for this head' };
  else if (cr.state === 'open' && !cr.draft && cr.behind) r = { action: 'sync', reason: 'behind the trunk' };
  else if (cr.state === 'open' && !cr.draft && head === 'PASS') r = { action: 'land', reason: 'the review passed this head' };
  else r = { action: 'wait', reason: 'waiting on checks or approval' };
  return { ...r, reworks, ...(since ? { since } : {}) };
}

/**
 * `forge queue`: every open CR with its one next action. `signalOpen` says whether a ticket id is an open Signal and `heldOf`
 * whether a ticket carries the human label, `priorOf` how many CRs of a ticket closed unmerged (the board; the time of the hold's ask when known). A held ticket whose CR is `land` with a fresh approval of a lane that needs one
 * is `release`: an approval on the forge alone answers the sign-off ask, and so does a `rework` label added after the ask. Only a product owner's label counts, never a bot's. A stale approval is absent, as in `land`.
 */
export async function queue(f: Forge, b: Binding, classOf: Classify, now = Date.now(), signalOpen: (id: string) => Promise<boolean> = async () => false, heldOf: (id: string) => Promise<boolean | string> = async () => false, priorOf: (id: string) => number = () => 0): Promise<QueueRow[]> {
  const rows: QueueRow[] = [];
  for (const cr of await f.list({ state: 'open', checks: true })) {
    const comments = await f.comments(cr.n);
    const sig = signalOfHead(cr, comments, b);
    const next = nextAction(cr, comments, b, now, sig ? await signalOpen(sig).catch(() => false) : false, cr.closes[0] ? priorOf(cr.closes[0]) : 0);
    const who = await classOf(cr).catch(() => ({ class: 'product-full', who: [] as string[] }));
    const asked = cr.closes[0] ? await heldOf(cr.closes[0]).catch(() => false) : false;
    const held = !!asked;
    // Held, and the owner approved a passed CR, or labeled it for rework after the ask (Send back): the hold is answered.
    const release = held && ((next.action === 'land' && needsApproval(b, who.class) && await approved(f, b, cr).catch(() => false))
      || (next.action === 'rework' && await reworkAsked(f, b, cr, typeof asked === 'string' ? asked : new Date(0).toISOString()).catch(() => false)));
    rows.push({
      n: cr.n, ...(cr.closes[0] ? { ticket: cr.closes[0] } : {}), class: who.class, action: next.action, reason: next.reason, reworks: next.reworks,
      ...(next.since ? { since: next.since } : {}), held, ...(release ? { release: true as const } : {}),
    });
  }
  return rows;
}
