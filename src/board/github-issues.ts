// The repo's GitHub issues as the board, through `gh api repos/{owner}/{repo}/…` REST only (a Claude cloud
// session reaches nothing else). Status and the logical fields live in one hidden line at the end of the issue body,
// `<!-- agentic-sdlc:state {"status":"Ready","since":"<iso>","size":"S",...} -->`, written with PATCH (an `edited`
// event wakes no task). Labels carry only intake and human actions (signal, idea, needs-you, rework, release).
// Read precedence: closed completed -> Done, closed not_planned -> Cancelled; open with a state line -> its status;
// open without one: label signal -> Signals, label idea -> Ideas, else Backlog. The release issues and the heartbeat
// ticket are off the board's list (a release issue is still read, moved and closed by its number).
import type { AdapterContext, Board, Comment, Item, LogicalField, Milestone } from '../ports.ts';
import { MovedError, ownersFor } from '../ports.ts';
import { shippedOptions } from '../binding.ts';
import { ghRetry } from '../exec.ts';

const LOGICAL: LogicalField[] = ['size', 'priority', 'lane', 'shipped', 'release_version', 'kind', 'source', 'env'];
const PAGE = 100;
/** The values the binding knows for each state-line field a 0.2 label can carry (a label with another value is left alone). */
const KNOWN = (b: AdapterContext['binding']): Record<string, string[]> => ({
  status: b?.board?.statuses ?? [], size: b?.sizes ?? [], priority: b?.priorities ?? [], lane: ['Fast', 'Full'],
  shipped: shippedOptions(b?.product?.environments ?? []), source: b?.board?.signal_streams ?? [], env: b?.product?.environments ?? [],
});
/** The 0.2 label prefixes and the state-line field each moved to. */
const OLD: Record<string, string> = { status: 'status', size: 'size', priority: 'priority', lane: 'lane', shipped: 'shipped', release_version: 'release_version', signal: 'source', env: 'env' };
export const HEARTBEAT = { title: 'agentic-sdlc heartbeat', body: 'agentic-sdlc heartbeat comments. Not a ticket.' };

const STATE = /\n*<!-- agentic-sdlc:state (\{.*?\}) -->[ \t]*/g;
type State = Record<string, string>;
const parseState = (body?: string): State | undefined => {
  const m = [...(body ?? '').matchAll(STATE)].pop(); // the last state line, anywhere in the body
  try { return m ? JSON.parse(m[1]) : undefined; } catch { return undefined; }
};
// A state comment is nothing but the marker line: a person's comment that merely quotes one never counts.
const parseStateComment = (body?: string): State | undefined => (/^<!-- agentic-sdlc:state \{.*\} -->$/.test((body ?? '').trim()) ? parseState(body) : undefined);
const stripState = (body?: string) => (body ?? '').replace(STATE, '').replace(/\s+$/, '');
const withState = (body: string | undefined, st: State) => `${stripState(body)}\n\n<!-- agentic-sdlc:state ${JSON.stringify(st)} -->`;

export function createGithubIssuesBoard(ctx: AdapterContext): Board {
  const repo = String((ctx.options as { repo: string }).repo);
  const lab = ctx.binding?.board?.labels;
  const [signalLabel, ideaLabel, releaseLabel] = [lab?.signal ?? 'signal', lab?.idea ?? 'idea', lab?.release ?? 'release'].map((l) => l.toLowerCase());
  // Every gh call retries on a rate limit, and a read also on a 5xx (ghRetry).
  const api = async (method: string, path: string, body?: unknown) => {
    const args = ['api', '-X', method, `repos/${repo}/${path}`];
    if (body !== undefined) args.push('--input', '-');
    const out = await ghRetry(ctx.exec, args, body === undefined ? {} : { input: JSON.stringify(body) });
    return out.trim() ? JSON.parse(out) : null;
  };
  const all = async (path: string): Promise<any[]> => {
    const out: any[] = [];
    for (let page = 1; ; page++) {
      const r: any[] = (await api('GET', `${path}${path.includes('?') ? '&' : '?'}per_page=${PAGE}&page=${page}`)) ?? [];
      out.push(...r);
      if (r.length < PAGE) return out;
    }
  };
  const names = (i: any): string[] => (i.labels ?? []).map((l: any) => (typeof l === 'string' ? l : l.name));
  const has = (i: any, label: string) => names(i).some((l) => l.toLowerCase() === label);
  const heartbeat = (i: any) => String(i.number) === String(ctx.binding?.heartbeat?.ticket) || i.title === HEARTBEAT.title;
  const boarded = (i: any) => !i.pull_request && !has(i, releaseLabel) && !heartbeat(i);
  const done = ctx.binding?.board?.done_statuses ?? ['Done', 'Cancelled'];
  // An open issue ignores a done status in its state line (it was reopened).
  const statusOf = (i: any, st?: State): string => {
    const s = st?.status;
    return i.state === 'closed' ? (i.state_reason === 'not_planned' ? 'Cancelled' : 'Done')
      : s && !done.includes(s) ? s : has(i, signalLabel) ? 'Signals' : has(i, ideaLabel) ? 'Ideas' : 'Backlog';
  };
  // Anyone can open an issue and end its body with a state line, and the lane and the size decide the review path. So an issue
  // whose author is not trusted (an owner role or a bot of the binding) has its whole body line ignored: its state is the newest
  // `<!-- agentic-sdlc:state {...} -->` comment by a trusted author, which `move` and `set` post for it; none means no state.
  const o = ownersFor(ctx.binding?.owners, 'board');
  const trusted = new Set([...o.product, ...o.factory, ...o.operator, ...o.security, ...o.compliance, ...o.bots].map((x) => x.toLowerCase()));
  const isTrusted = (x: any) => trusted.has(String(x?.user?.login ?? '').toLowerCase());
  // ponytail: one comments read per open untrusted-author issue that has comments (4 at a time); cache or label it if a list of strangers' issues grows large.
  // `lite` skips the read for a closed issue: its status comes from `state`, and only its fields are lost.
  const stateOf = async (i: any, lite = false): Promise<State | undefined> => {
    if (isTrusted(i)) return parseState(i.body);
    if (i.comments === 0 || (lite && i.state === 'closed')) return undefined;
    return (await all(`issues/${i.number}/comments`)).filter((c) => isTrusted(c)).map((c) => parseStateComment(c.body)).filter(Boolean).pop();
  };
  /** Posts the state comment of a stranger's issue; the CLI's own identity must be trusted, or the next read would not see it. */
  const postState = async (i: any, st: State) => {
    const c = await api('POST', `issues/${i.number}/comments`, { body: `<!-- agentic-sdlc:state ${JSON.stringify(st)} -->` });
    if (!isTrusted(c)) throw new Error(`the state comment on #${i.number} was posted by '${c?.user?.login}', who is not trusted: add that login to owners.bots in the binding`);
  };
  const toItem = async (i: any, withBody = true): Promise<Item> => {
    const st = (await stateOf(i, true)) ?? {}, status = statusOf(i, st);
    const fields: Item['fields'] = {};
    for (const f of LOGICAL) if (st[f] !== undefined) fields[f] = String(st[f]);
    const since = i.state === 'closed' ? i.closed_at : st.since;
    return {
      id: String(i.number), title: i.title, url: i.html_url ?? '', status, labels: names(i), fields, milestone: i.milestone?.title ?? undefined,
      ...(st.kind ? { kind: st.kind } : {}),
      children: [], assignees: (i.assignees ?? []).map((a: any) => a.login), createdAt: i.created_at ?? '', updatedAt: i.updated_at ?? '', ...(withBody ? { body: stripState(i.body) } : {}),
      ...(since ? { statusChangedAt: since as string } : {}),
    };
  };
  let known: Set<string> | undefined;
  const ensureLabels = async (ls: string[]) => {
    known ??= new Set((await all('labels')).map((l) => String(l.name).toLowerCase()));
    for (const name of ls) if (!known.has(name.toLowerCase())) { await api('POST', 'labels', { name }); known.add(name.toLowerCase()); }
  };
  const issue = (id: string) => api('GET', `issues/${id}`);
  /** Rewrites the state line of the issue (a null value drops the key) in one PATCH, with `extra` fields beside the body. */
  const store = async (i: any, patch: Record<string, string | null>, extra: Record<string, unknown> = {}) => {
    const st = { ...((await stateOf(i)) ?? {}) };
    for (const [k, v] of Object.entries(patch)) { if (v === null) delete st[k]; else st[k] = v; }
    if (isTrusted(i)) return void await api('PATCH', `issues/${i.number}`, { ...extra, body: withState(i.body, st) });
    // A stranger's issue keeps its body: the state goes in a comment by the CLI's own identity (the newest one wins).
    if (Object.keys(extra).length) await api('PATCH', `issues/${i.number}`, extra);
    await postState(i, st);
  };
  const get = async (id: string): Promise<Item> => {
    const raw = await issue(id);
    // A release issue is read here (ship/cut reads, moves and closes it); it is only kept out of the plain list.
    if (raw.pull_request || heartbeat(raw)) throw new Error(`#${id} is not on the board`);
    const out = await toItem(raw);
    try {
      out.children = (await all(`issues/${id}/sub_issues`)).map((s) => String(s.number));
      const p = await api('GET', `issues/${id}/parent`);
      if (p?.number) out.parent = String(p.number);
    } catch { /* no parent */ }
    return out;
  };
  const move = async (id: string, status: string, onlyFrom?: string, extra?: Record<string, unknown>) => {
    const i = await issue(id);
    const cur = statusOf(i, await stateOf(i));
    if (onlyFrom && cur !== onlyFrom) throw new MovedError(id, onlyFrom, cur);
    // A done status closes the issue (Cancelled: not planned), a closed issue moved to an open status reopens it.
    const closes = done.includes(status) ? { state: 'closed', state_reason: status === 'Cancelled' ? 'not_planned' : 'completed' } : i.state === 'closed' ? { state: 'open' } : {};
    // GitHub has no compare-and-swap: a writer between this read and the write is not detected.
    await store(i, { status, since: new Date().toISOString() }, { ...closes, ...extra });
    return get(id);
  };
  const milestone = async (title: string) => {
    const m = (await all('milestones?state=all')).find((x) => x.title === title);
    if (!m) throw new Error(`${repo} has no milestone '${title}'`);
    return m.number as number;
  };

  /**
   * 0.2 kept status and fields in labels. Run only when the repo shows 0.2 traces (a `status:*` label). Moves each label whose
   * value the binding knows into the state line (never over a value it already holds) and drops it; any other label stays,
   * and so do the bare bug and feature labels (they only set `kind`). A closed issue only loses the converted labels: its
   * body is written only when a converted field needs it. The ids it changed.
   */
  const migrate = async (): Promise<string[]> => {
    if (![...known!].some((l) => l.startsWith('status:'))) return [];
    const ids: string[] = [], bindingKnows = KNOWN(ctx.binding);
    for (const i of (await all('issues?state=all')).filter((x) => !x.pull_request)) {
      const patch: Record<string, string> = {}, st = parseState(i.body) ?? {}, keep: string[] = [];
      let changed = false, signal = false;
      for (const l of names(i)) {
        const [k, ...v] = l.split(':'), val = v.join(':'), key = k.toLowerCase();
        const to = Object.hasOwn(OLD, key) ? OLD[key] : undefined;
        const value = v.length && to ? bindingKnows[to]?.find((x) => x.toLowerCase() === val.toLowerCase()) : undefined;
        if (to && value !== undefined && !(to === 'status' && i.state === 'closed')) { if (st[to] === undefined) patch[to] = value; if (key === 'signal') signal = true; changed = true; }
        else if (to && value !== undefined) changed = true; // a closed issue's status label: its close reason already says it
        else {
          if (!v.length && ['bug', 'feature'].includes(key) && st.kind === undefined && patch.kind === undefined) { patch.kind = key; changed = true; }
          keep.push(l);
        }
      }
      if (!changed) continue;
      if (signal && !keep.some((l) => l.toLowerCase() === signalLabel)) keep.push(lab?.signal ?? 'signal');
      if (Object.keys(patch).length) { if (st.since === undefined) patch.since = new Date().toISOString(); await store(i, patch, { labels: keep }); }
      else await api('PATCH', `issues/${i.number}`, { labels: keep });
      ids.push(String(i.number));
    }
    return ids;
  };

  /** An open stranger's issue whose body holds a state line but no trusted state comment gets one (its body line is ignored). The ids it changed. */
  const adopt = async (): Promise<string[]> => {
    const ids: string[] = [];
    for (const i of (await all('issues?state=open')).filter((x) => boarded(x) && !isTrusted(x))) {
      const st = parseState(i.body);
      if (!st || await stateOf(i)) continue;
      await postState(i, st);
      ids.push(String(i.number));
    }
    return ids;
  };

  const toMilestone = (m: any): Milestone => ({
    title: m.title, number: m.number, ...(m.due_on ? { due: String(m.due_on).slice(0, 10) } : {}), open: m.open_issues ?? 0, closed: m.closed_issues ?? 0, state: m.state === 'closed' ? 'closed' : 'open',
  });

  return {
    async milestones() { return (await all('milestones?state=all')).map(toMilestone); },
    async list(q = {}) {
      const words = (q.search ?? '').toLowerCase().split(/\s+/).filter(Boolean);
      // Open issues only, with no body: the list is read every cycle. state 'all' adds the closed ones (Done, Cancelled).
      const found = (await all(`issues?state=${q.state === 'all' ? 'all' : 'open'}`))
        // A release issue is off the board; asking for its label lists it (`next` routes it to ship/cut).
        .filter((i) => boarded(i) || (q.label?.toLowerCase() === releaseLabel && has(i, releaseLabel) && !i.pull_request && !heartbeat(i)))
        .filter((i) => words.every((w) => `${i.title}\n${stripState(i.body)}`.toLowerCase().includes(w)))
        ;
      const items: Item[] = [];
      for (let k = 0; k < found.length; k += 4) items.push(...(await Promise.all(found.slice(k, k + 4).map((i) => toItem(i, false)))));
      return items
        .filter((i) => (!q.status?.length || q.status.includes(i.status)) && (!q.label || i.labels.includes(q.label)));
    },
    get,
    async create(t) {
      await ensureLabels(t.labels ?? []);
      const body: Record<string, unknown> = { title: t.title, body: withState(t.body, { status: t.status, since: new Date().toISOString() }), labels: t.labels ?? [] };
      if (t.milestone) body.milestone = await milestone(t.milestone);
      const id = String((await api('POST', 'issues', body)).number);
      if (t.parent) await this.child(t.parent, id);
      return get(id);
    },
    move: (id, status, onlyFrom) => move(id, status, onlyFrom),
    async set(id, f, value) {
      await store(await issue(id), { [f]: value });
      return get(id);
    },
    async label(id, op, label) {
      const i = await issue(id);
      await ensureLabels(op === 'add' ? [label] : []);
      const labels = [...new Set([...names(i).filter((l) => !(op === 'remove' && l.toLowerCase() === label.toLowerCase())), ...(op === 'add' ? [label] : [])])];
      await api('PATCH', `issues/${i.number}`, { labels });
      return get(id);
    },
    async assign(id, user) {
      await api('PATCH', `issues/${id}`, { assignees: user ? [user] : [] });
      return get(id);
    },
    async milestone(id, name) {
      await api('PATCH', `issues/${id}`, { milestone: name === null ? null : await milestone(name) });
      return get(id);
    },
    async comment(id, body) {
      const c = await api('POST', `issues/${id}/comments`, { body });
      return { id: String(c.id), url: c.html_url };
    },
    async comments(id, q = {}) {
      let list: Comment[] = (await all(`issues/${id}/comments`))
        .map((c) => ({ id: String(c.id), author: c.user?.login ?? '', createdAt: c.created_at, body: c.body ?? '', url: c.html_url }))
        .reverse();
      if (q.marker) list = list.filter((c) => c.body.split('\n')[0].includes(q.marker!));
      return q.last ? list.slice(0, q.last) : list;
    },
    close(id, reason) {
      return move(id, reason === 'completed' ? 'Done' : 'Cancelled', undefined, { state: 'closed', state_reason: reason });
    },
    async child(parent, child) {
      await api('POST', `issues/${parent}/sub_issues`, { sub_issue_id: (await issue(child)).id });
      return get(parent);
    },
    async labels() { return (await all('labels')).map((l) => String(l.name)); },
    async bootstrap(ls, hb) {
      known = new Set((await all('labels')).map((l) => String(l.name).toLowerCase()));
      const uniq = [...new Set(ls)];
      const created = uniq.filter((l) => !known!.has(l.toLowerCase())), existing = uniq.filter((l) => known!.has(l.toLowerCase()));
      await ensureLabels(created);
      const migrated = [...await migrate(), ...await adopt()];
      if (!hb) return { created, existing, migrated };
      // The heartbeat is off the board by its title, so a second run finds it again.
      const had = (await all('issues?state=open')).find((i) => !i.pull_request && i.title === hb.title);
      if (had) return { created, existing, migrated, heartbeat: { id: String(had.number), created: false } };
      return { created, existing, migrated, heartbeat: { id: String((await api('POST', 'issues', { title: hb.title, body: hb.body, labels: [] })).number), created: true } };
    },
  };
}
