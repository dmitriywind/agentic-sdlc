// `board page --apply <dir>`: the board page cannot clear a ticket's milestone or create or delete a milestone through its
// connector, so it stores those as documents in its `outbox` (one JSON file each here). The text is written by a viewer of
// the page: it is validated strictly and applied only through the Board port.
import { readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import type { Board } from '../ports.ts';

export interface Applied { id: string; ok: boolean; note?: string }

const title = (v: unknown): string => {
  if (typeof v !== 'string' || !v.trim() || v.length > 200 || /[\u0000-\u001f\u007f]/.test(v)) throw new Error('title must be 1 to 200 characters with no control character');
  return v;
};
const due = (v: unknown): string | undefined => {
  if (v === undefined) return undefined;
  if (typeof v !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(v) || new Date(v + 'T00:00:00Z').toISOString().slice(0, 10) !== v) throw new Error('due must be a date YYYY-MM-DD');
  return v;
};

async function apply(board: Board, d: Record<string, unknown>) {
  if (d.kind === 'milestone-clear') {
    if (typeof d.n !== 'number' || !Number.isInteger(d.n) || d.n < 1) throw new Error('n must be a positive integer');
    await board.milestone(String(d.n), null);
  } else if (d.kind === 'milestone-create') {
    if (!board.milestoneCreate) throw new Error('this board has no milestones');
    await board.milestoneCreate(title(d.title), due(d.due));
  } else if (d.kind === 'milestone-delete') {
    if (!board.milestoneDelete) throw new Error('this board has no milestones');
    await board.milestoneDelete(title(d.title));
  } else throw new Error('unknown kind');
}

/** Applies each waiting document in `dir`, oldest first. A bad document fails alone. */
export async function applyOutbox(board: Board, dir: string): Promise<Applied[]> {
  const docs: { id: string; at: number; doc?: Record<string, unknown>; err?: string }[] = [];
  for (const f of readdirSync(dir).filter((x) => x.endsWith('.json')).sort()) {
    const id = f.slice(0, -5);
    try {
      const raw = JSON.parse(readFileSync(join(dir, f), 'utf8'));
      const doc = raw && typeof raw.data === 'object' && raw.data ? raw.data : raw;
      if (!doc || typeof doc !== 'object' || Array.isArray(doc)) throw new Error('not an object');
      if (doc.state === 'waiting') docs.push({ id, at: Number.isFinite(doc.at) ? doc.at : 0, doc });
    } catch (e) { docs.push({ id, at: 0, err: `not a document: ${(e as Error).message}` }); }
  }
  const out: Applied[] = [];
  for (const d of docs.sort((x, y) => x.at - y.at || x.id.localeCompare(y.id))) {
    try {
      if (d.err) throw new Error(d.err);
      await apply(board, d.doc!);
      out.push({ id: d.id, ok: true });
    } catch (e) { out.push({ id: d.id, ok: false, note: (e as Error).message.slice(0, 200) }); }
  }
  return out;
}
