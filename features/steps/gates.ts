// The signal gate and the steward run in-process against in-memory board, forge and VCS fakes (features/support/fakes.ts).
// A scenario's CRs are named by number; CR "n" has the head "h<n>". State kept on w.state: gate (the last result), error (what it threw).
import assert from 'node:assert/strict';
import { signal, type Deps } from '../../src/gates.ts';
import { steward } from '../../src/steward.ts';
import { Given, When, Then, type DataTable } from '../support/steps.ts';
import type { World } from '../support/world.ts';

const list = (v: string) => v.split(',').map((x) => x.trim()).filter(Boolean);

/** Runs a gate against the scenario's fakes; keeps its result in `gate`, or what it threw in `error`. */
const run = async (w: World, fn: (d: Deps) => unknown) => {
  w.state.error = undefined;
  w.state.gate = undefined;
  try { w.state.gate = await fn(w.gateDeps()); } catch (e) { w.state.error = e as Error; }
};
const result = (w: World) => {
  assert.ok(!w.state.error, `the gate failed: ${w.state.error?.message}`);
  return w.state.gate;
};
const show = (v: unknown) => (v === undefined ? '<absent>' : Array.isArray(v) ? v.join(', ') : String(v));
const item = (w: World, id: string) => {
  const i = w.gate.items.find((x) => x.id === id);
  assert.ok(i, `no ticket ${id}`);
  return i;
};

// ---- Given: the board and the forge ----
Given('these tickets are on the board:', (w, t: DataTable) => {
  for (const r of t.hashes()) {
    const { id, status, labels, title, ...fields } = r;
    w.gate.ticket(id, status, Object.fromEntries(Object.entries(fields).filter(([, v]) => v !== '')), list(labels ?? ''));
    if (title) w.gate.items.at(-1)!.title = title;
  }
});
Given('these CRs are on the forge:', (w, t: DataTable) => {
  for (const r of t.hashes()) {
    const c: Record<string, unknown> = {};
    if (r.closes !== undefined) c.closes = list(r.closes);
    if (r.merge) c.mergeSha = r.merge;
    w.gate.cr(r.cr, c);
  }
});
Given('these deployments of {string} are on the forge, newest first:', (w, env: string, t: DataTable) => {
  w.gate.deployments.set(env, t.hashes().map((r) => ({ id: r.id, sha: r.sha, ref: 'main', state: r.state, createdAt: '', url: r.url ?? '' })));
});

// ---- Given: the VCS ----
Given('every merge is an ancestor of the deployed revision', (w) => { w.gate.ancestry = { known: new Map(), others: true }; });
Given('the ancestry of the merges in the deployed revision is:', (w, t: DataTable) => {
  w.gate.ancestry = { known: new Map(t.hashes().map((r) => [r.merge, r.ancestor === 'yes' ? true : r.ancestor === 'no' ? false : undefined])), others: false };
});
Given('the forge can search merged CRs by the ticket they close', (w) => { w.gate.searchByTicket = true; });
Given('the forge search index does not show the merge yet', (w) => { w.gate.indexTrails = true; });
Given('the merged list does not show the CR of the ticket {string} yet', (w, id: string) => { w.gate.listMisses.push(id); });
Given('the forge search of the ticket {string} fails', (w, id: string) => { w.gate.searchFails.push(id); });
Given('a deploy of a later environment sets Shipped of the ticket {string} to {string} while the steward runs', (w, id: string, value: string) => { w.gate.meanwhile.set(id, value); });

// ---- When ----
When('the steward runs for {string}', (w, env: string) => run(w, (d) => steward(d, env)));
When('the signal gate runs for the source {string} with the title {string} and the body {string}', (w, source: string, title: string, body: string) => run(w, (d) => signal(d, source, title, body)));
When('the signal gate runs for the source {string} with the title {string} in the environment {string} with the severity {string}', (w, source: string, title: string, env: string, severity: string) => run(w, (d) => signal(d, source, title, '', { env, severity })));

// ---- Then: the result of the last run ----
Then('the gate fails with {string}', (w, text: string) => assert.ok((w.state.error?.message ?? '').includes(text), `the gate said: ${w.state.error?.message ?? '(nothing)'}`));
Then('the gate result {string} is {string}', (w, key: string, value: string) => assert.equal(show(result(w)[key]), value, key));
Then('the gate result {string} lists {string}', (w, key: string, value: string) => assert.equal(show(result(w)[key]), value === 'nothing' ? '' : value, key));

// ---- Then: the board ----
Then('the ticket {string} has Shipped {string}', (w, id: string, v: string) => assert.equal(item(w, id).fields.shipped, v));
Then('the ticket {string} has the field {string} {string}', (w, id: string, field: string, v: string) => assert.equal((item(w, id).fields as Record<string, string>)[field], v));
Then('no Signal is opened', (w) => assert.deepEqual(w.gate.created, []));
Then('one Signal is opened with the labels {string}', (w, labels: string) => {
  assert.equal(w.gate.created.length, 1, JSON.stringify(w.gate.created));
  assert.deepEqual(w.gate.created[0].labels, list(labels));
});
Then('the Signal {string} is commented with {string}', (w, id: string, text: string) => { const c = w.gate.commented.filter((x) => x.id === id); assert.equal(c.length, 1, JSON.stringify(w.gate.commented)); assert.ok(c[0].body.includes(text), c[0].body); });
Then('the Signal body does not mention {string}', (w, text: string) => { assert.ok(w.gate.created.length, 'no Signal was opened'); assert.ok(!w.gate.created.at(-1)!.body.includes(text), w.gate.created.at(-1)!.body); });
Then('the Signal body mentions {string}', (w, text: string) => assert.ok(w.gate.created.at(-1)?.body.includes(text), String(w.gate.created.at(-1)?.body)));
Then('the forge was asked about the tickets {string} only', (w, ids: string) => assert.deepEqual(w.gate.asked, list(ids)));
Then('the merged list was read {int} time', (w, n: number) => assert.equal(w.gate.listed, n));
