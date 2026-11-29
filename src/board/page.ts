// `board page`: the board as one web page for the owner (templates/board/index.html) and its data file.
// The page is read-only: the data file holds the board (status and fields from each issue's state line), the milestone totals
// and the tickets done lately. The columns are the binding's statuses.
import type { Binding, Board, Item } from '../ports.ts';
import { shippedOptions } from '../binding.ts';

const DAYS = 14;

export interface BoardPage { html: string; data: unknown; title: string; capabilities: unknown }

export async function boardPage(d: { board: Board; binding: Binding; template: string; now?: Date }): Promise<BoardPage> {
  const b = d.binding, bb = b.board;
  if (bb.adapter !== 'github-issues') throw new Error(`board page: needs the github-issues board (this one is ${bb.adapter})`);
  const [owner, repo] = String(bb.options?.repo ?? '').split('/');
  if (!owner || !repo) throw new Error('board page: board.options.repo is not owner/name');
  const envs = b.product?.environments ?? [], doneAt = bb.done_statuses ?? ['Done', 'Cancelled'];
  const since = new Date((d.now ?? new Date()).getTime() - DAYS * 864e5).toISOString();

  const all = await d.board.list({ state: 'all' });
  const human = bb.labels?.human ?? 'needs-you';
  const row = (i: Item) => ({
    n: Number(i.id), t: i.title, s: i.status, z: i.fields.size ?? '', p: i.fields.priority ?? '', l: i.fields.lane ?? '', sh: i.fields.shipped ?? '',
    h: i.labels.includes(human), k: i.fields.kind === 'bug' ? 'bug' : '', m: i.milestone ?? '', c: i.statusChangedAt ?? '',
  });
  const items = all.filter((i) => !doneAt.includes(i.status)).map(row);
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

  // A Shipped value to the index of its environment: -1 not deployed; "In release" is still on the one before the last.
  const ship: Record<string, number> = {};
  for (const o of shippedOptions(envs)) ship[o] = o === 'Not shipped' ? -1 : o === 'In release' ? Math.max(0, envs.length - 2) : envs.indexOf(o.slice(3));
  const cfg = {
    owner, repo, statuses: (bb.statuses ?? []).filter((s) => !doneAt.includes(s)), priorities: b.priorities ?? [], envs, ship,
  };
  const title = `${repo} board`;
  // JSON inside a script element: no "<" may start a tag there.
  const json = JSON.stringify(cfg).replaceAll('<', '\\u003c');
  if (!d.template.includes('/*CFG*/{}/*END*/')) throw new Error('board page: the template has no CFG marker');
  const html = d.template.replace('/*CFG*/{}/*END*/', () => json).replace('__TITLE__', () => title.replace(/[<>&]/g, ''));
  return {
    html, title,
    data: { at: (d.now ?? new Date()).toISOString(), repo: `${owner}/${repo}`, milestones, envs: envRows, items, done },
    capabilities: { db: {} },
  };
}
