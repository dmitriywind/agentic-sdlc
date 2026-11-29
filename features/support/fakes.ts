// In-memory board, forge and VCS for the gates and the steward: what a scenario programs and then inspects.
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import type { AdapterContext, Board, Comment, CR, Deployment, Item } from '../../src/ports.ts';
import { MovedError } from '../../src/ports.ts';
import { BOARD_ADAPTERS } from '../../src/board/index.ts';
import { ADAPTERS } from '../../src/binding.ts';
import type { Deps } from '../../src/gates.ts';

/** The binding every gate scenario starts from. Steps change it through world.gate.binding. */
export const baseBinding = () => ({
  board: { statuses: ['Backlog', 'Done', 'Signals'], done_statuses: ['Done'], labels: { human: 'needs-you', signal: 'signal' } },
  vcs: { trunk: 'main', release_prefix: 'release/', tag_prefix: 'v' },
  priorities: ['P0', 'P1', 'P2'],
  models: { fast: 'f', balanced: 'b', deep: 'd' },
  product: { environments: ['staging', 'production'] },
  owners: { factory: 'fo', bots: ['factory-bot'] },
  forge: {},
}) as Record<string, any>; // eslint-disable-line @typescript-eslint/no-explicit-any

export class GateFakes {
  binding = baseBinding();
  items: Item[] = [];
  crs = new Map<string, Partial<CR>>();
  /** The deployments of every environment, newest first, as `forge deployments` lists them. */
  deployments = new Map<string, Deployment[]>();
  /** Tickets created by the gates (the Signals). */
  created: { title: string; body: string; status: string; labels: string[] }[] = [];
  /** Does the forge search merged CRs by ticket, as the github forge does? `asked` lists the tickets it was asked about. */
  searchByTicket = false;
  /** Merged CRs the search index does not show yet. */
  indexTrails = false;
  asked: string[] = [];
  /** Tickets whose merged CR the merged list does not show yet, and tickets whose search fails. */
  listMisses: string[] = [];
  searchFails: string[] = [];
  /** Comments written to tickets. */
  commented: { id: string; body: string }[] = [];
  /** How many times the forge was asked for the whole merged list. */
  listed = 0;
  /** Ancestry: undefined means the VCS cannot tell at all; otherwise by merge sha (default for the others). */
  ancestry?: { known: Map<string, boolean | undefined>; others: boolean };
  /** Shipped values a later environment's steward writes while this one runs. */
  meanwhile = new Map<string, string>();

  ticket(id: string, status: string, fields: Item['fields'] = {}, labels: string[] = []) {
    this.items.push({ id, title: id, url: '', status, labels, fields, children: [], assignees: [], createdAt: '', updatedAt: '' });
  }

  cr(n: string, c: Partial<CR> = {}) {
    this.crs.set(n, { headSha: `h${n}`, baseSha: 'base', source: `feature/${n}`, ...c });
  }

  deps(root = '.'): Deps {
    const get = (id: string) => this.items.find((i) => i.id === id);
    const cr = (n: string, c: Partial<CR>): CR => ({ n, url: '', title: '', source: '', target: 'main', headSha: '', baseSha: '', draft: false, state: c.mergeSha ? 'merged' : 'open', behind: false, closes: [], checks: [], body: '', author: 'bot', ...c });
    const board: any = { // eslint-disable-line @typescript-eslint/no-explicit-any
      get: async (id: string) => {
        const i = get(id);
        if (!i) throw new Error(`no item ${id}`);
        if (this.meanwhile.has(id)) i.fields.shipped = this.meanwhile.get(id)!;
        return i;
      },
      list: async (q: { status?: string[]; label?: string } = {}) => this.items.filter((i) => (!q.status || q.status.includes(i.status)) && (!q.label || i.labels.includes(q.label))),
      comment: async (id: string, body: string) => { this.commented.push({ id, body }); return { id: 'c', url: '' }; },
      set: async (id: string, f: string, v: string | null) => { if (v === null) delete (get(id)!.fields as any)[f]; else (get(id)!.fields as any)[f] = v; return get(id)!; }, // eslint-disable-line @typescript-eslint/no-explicit-any
      create: async (t: { title: string; body: string; status: string; labels?: string[] }) => {
        this.created.push({ ...t, labels: t.labels ?? [] });
        this.ticket(`n${this.created.length}`, t.status, {}, t.labels ?? []);
        this.items.at(-1)!.title = t.title;
        return this.items.at(-1)!;
      },
    };
    const mergedCrs = () => [...this.crs].map(([n, c]) => cr(n, c)).filter((c) => c.state === 'merged');
    const forge: any = { // eslint-disable-line @typescript-eslint/no-explicit-any
      deployments: async (env: string) => this.deployments.get(env) ?? [],
      list: async () => { this.listed++; return mergedCrs().filter((c) => !c.closes.some((id) => this.listMisses.includes(id))); },
    };
    if (this.searchByTicket) {
      forge.closing = async (id: string) => { this.asked.push(id); if (this.searchFails.includes(id)) throw new Error('search is down'); return this.indexTrails ? [] : mergedCrs().filter((c) => c.closes.includes(id)); };
    } else if (this.indexTrails) forge.closing = async () => [];
    const d: Deps = { binding: this.binding as any, root, board, forge, vcs: {} as Deps['vcs'] }; // eslint-disable-line @typescript-eslint/no-explicit-any
    if (this.ancestry) { const a = this.ancestry; d.isAncestor = (x) => (a.known.has(x) ? a.known.get(x) : a.others); }
    return d;
  }
}

// ---- the local board: a fake board in .agents/board.json, not part of the product ----
// A scenario that runs the CLI or the ports on a board with no tracker binds `board.adapter: local`. Importing this
// file registers the adapter (World.spawn preloads it into the CLI process), so the product ships only github-issues.

type Db = { items: Item[]; comments: Record<string, Comment[]> };

const words = (s = '') => s.toLowerCase().split(/\s+/).filter(Boolean);

export function createLocalBoard(ctx: AdapterContext): Board {
  const file = join(ctx.root, '.agents', 'board.json');
  const load = (): Db => (existsSync(file) ? JSON.parse(readFileSync(file, 'utf8')) : { items: [], comments: {} });
  const save = (db: Db) => { mkdirSync(dirname(file), { recursive: true }); writeFileSync(file, JSON.stringify(db, null, 2)); };
  const now = () => new Date().toISOString();
  const find = (db: Db, id: string) => {
    const it = db.items.find((i) => i.id === id);
    if (!it) throw new Error(`no item ${id}`);
    return it;
  };
  /** Runs a mutation, stamps updatedAt, saves, returns the item. */
  const edit = async (id: string, fn: (it: Item, db: Db) => void): Promise<Item> => {
    const db = load();
    const it = find(db, id);
    fn(it, db);
    it.updatedAt = now();
    save(db);
    return it;
  };
  const setStatus = (it: Item, s: string) => { it.status = s; it.statusChangedAt = now(); };

  return {
    async list(q = {}) {
      return load().items.filter((i) => (!q.status?.length || q.status.includes(i.status)) && (!q.label || i.labels.includes(q.label)) && words(q.search).every((w) => `${i.title} ${i.body ?? ''}`.toLowerCase().includes(w)));
    },
    async get(id) { return find(load(), id); },
    async create(t) {
      const db = load();
      const id = String(Math.max(0, ...db.items.map((i) => Number(i.id))) + 1);
      const at = now();
      const it: Item = {
        id, title: t.title, body: t.body, url: `local:${id}`, status: t.status, labels: t.labels ?? [], fields: {},
        milestone: t.milestone, parent: t.parent, children: [], assignees: [], createdAt: at, updatedAt: at, statusChangedAt: at,
      };
      db.items.push(it);
      if (t.parent) find(db, t.parent).children.push(id);
      save(db);
      return it;
    },
    move(id, status, onlyFrom) {
      return edit(id, (it) => {
        if (onlyFrom && it.status !== onlyFrom) throw new MovedError(id, onlyFrom, it.status);
        setStatus(it, status);
      });
    },
    set(id, field, value) {
      return edit(id, (it) => { if (value === null) delete it.fields[field]; else it.fields[field] = value; });
    },
    label(id, op, label) {
      return edit(id, (it) => { it.labels = it.labels.filter((l) => l !== label); if (op === 'add') it.labels.push(label); });
    },
    assign(id, user) { return edit(id, (it) => { it.assignees = user ? [user] : []; }); },
    milestone(id, name) { return edit(id, (it) => { if (name === null) delete it.milestone; else it.milestone = name; }); },
    async comment(id, body) {
      const db = load();
      find(db, id);
      const list = (db.comments[id] ??= []);
      const c: Comment = { id: String(list.length + 1), author: 'local', createdAt: now(), body, url: `local:${id}#${list.length + 1}` };
      list.push(c);
      save(db);
      return { id: c.id, url: c.url };
    },
    async comments(id, q = {}) {
      let list = [...(load().comments[id] ?? [])].reverse();
      if (q.marker) list = list.filter((c) => c.body.split('\n')[0].includes(q.marker!));
      return q.last ? list.slice(0, q.last) : list;
    },
    close(id, reason) {
      return edit(id, (it) => setStatus(it, reason === 'completed' ? 'Done' : 'Cancelled'));
    },
    async labels() { return [...new Set(load().items.flatMap((i) => i.labels))]; },
    async bootstrap(_labels, hb) {
      // Labels on a local board are free text: nothing to create. The heartbeat is Cancelled, so no route reads it.
      if (!hb) return { created: [] };
      const had = load().items.find((i) => i.title === hb.title && i.status === 'Cancelled');
      if (had) return { created: [], heartbeat: { id: had.id, created: false } };
      return { created: [], heartbeat: { id: (await this.create({ title: hb.title, body: hb.body, status: 'Cancelled' })).id, created: true } };
    },
    child(parent, child) {
      return edit(parent, (p, db) => {
        const c = find(db, child);
        c.parent = parent;
        if (!p.children.includes(child)) p.children.push(child);
      });
    },
  };
}

export function registerLocalBoard() {
  BOARD_ADAPTERS.local = createLocalBoard;
  if (!ADAPTERS.board.includes('local')) ADAPTERS.board.push('local');
}
registerLocalBoard();
