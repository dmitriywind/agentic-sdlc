// In-memory board, forge and VCS for the gates and the steward: what a scenario programs and then inspects.
import type { CR, Deployment, Item } from '../../src/ports.ts';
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
