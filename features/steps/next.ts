// The cycle's next work: `next` run in-process on the local board (.agents/board.json, written by the fixtures) and a
// fake forge port holding the scenario's open CRs; the routes are the package's skills/sdlc/routes.yml.
// `ledger heartbeat` runs as the CLI. State on w.state: crs (the open CRs), next (the result of `next`).
import assert from 'node:assert/strict';
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { next } from '../../src/next.ts';
import { liveStatus, personSteps } from '../../src/status.ts';
import { createLocalBoard } from '../support/fakes.ts';
import { stamp } from '../../src/comments.ts';
import { parseHeartbeat } from '../../src/ledger.ts';
import type { AdapterContext, CR, Forge } from '../../src/ports.ts';
import { Given, When, Then, type DataTable } from '../support/steps.ts';
import { usePack } from '../support/skillfix.ts';
import type { World } from '../support/world.ts';

type Db = { items: Record<string, unknown>[]; comments: Record<string, Record<string, unknown>[]> };
const file = (w: World) => w.path('.agents', 'board.json');
const load = (w: World): Db => JSON.parse(readFileSync(file(w), 'utf8'));
const save = (w: World, db: Db) => writeFileSync(file(w), JSON.stringify(db));
const item = (id: string, status: string, labels: string[] = [], fields: Record<string, string> = {}, createdAt = '2026-11-01T00:00:00Z') =>
  ({ id, title: id, url: '', status, labels, fields, children: [], assignees: [], createdAt, updatedAt: createdAt });

Given('a cycle on the local board', (w) => {
  w.binding({
    owners: { product: 'po', factory: 'fo', bots: ['bot'] }, heartbeat: { ticket: '1' }, parallel_agents: 3,
    board: { labels: { human: 'needs-human', release: 'release', rework: 'rework' }, done_statuses: ['Done', 'Cancelled'] },
    priorities: ['P0', 'High', 'Default', 'Low'], cycle: { max_implementations: 1, min_ready: 2, failure_limit: 2 },
    models: { fast: 'f', balanced: 'b', deep: 'd' }, product: { environments: ['staging', 'production'] }, forge: { required_checks: ['ci'] },
  });
  mkdirSync(w.path('.agents'), { recursive: true });
  save(w, { items: [item('1', 'Cancelled')], comments: {} });
  usePack(w);
});
Given('these tickets:', (w, t: DataTable) => {
  const db = load(w);
  for (const r of t.hashes()) db.items.push(item(r.id, r.status, (r.labels ?? '').split(',').map((x) => x.trim()).filter(Boolean), r.priority ? { priority: r.priority } : {}, r.created || undefined));
  save(w, db);
});
Given('the owner replied to the ask on {string}', (w, id: string) => {
  const db = load(w);
  db.comments[id] = [
    { id: '1', author: 'bot', createdAt: '2026-11-01T00:00:00Z', body: `${stamp('ask', 'Sign-off')}\n\nmay it ship?` },
    { id: '2', author: 'po', createdAt: '2026-11-01T01:00:00Z', body: 'yes' },
  ];
  save(w, db);
});
Given('the open CR {string} closes {string}', (w, n: string, ticket: string) => {
  const cr: CR = { n, url: '', title: '', source: `${ticket}/x`, target: 'main', headSha: 'h1', baseSha: 'b', draft: false, state: 'open', behind: false, closes: [ticket], checks: [], body: '', author: 'bot', pushedAt: new Date().toISOString() };
  (w.state.crs ??= []).push(cr);
});
Given('parallel_agents is {int}', (w, n: number) => w.binding({ parallel_agents: n }));
Given('the cycle report {string} with a build run on {string} that ended {string}', (w, name: string, ticket: string, outcome: string) => {
  w.write(name, JSON.stringify({ runs: [{ id: 'r1', skill: 'build/build', ticket, outcome, tokens: 10 }], did: [`built ${ticket}`] }));
});

Given('the CR {string} has the required check {string} red', (w, n: string, check: string) => {
  w.state.crs.find((c: CR) => c.n === n).checks = [{ name: check, state: 'failure' }];
});
Given('the CR {string} carries the label {string}', (w, n: string, label: string) => { (w.state.crs.find((c: CR) => c.n === n).labels ??= []).push(label); });
Given('the CR {string} is from the branch {string}', (w, n: string, branch: string) => { w.state.crs.find((c: CR) => c.n === n).source = branch; });

Given('the CR {string} lives in the repo {string}', (w, n: string, repo: string) => { w.state.crs.find((c: CR) => c.n === n).headRepo = repo; });
Given('the CR {string} was opened by {string}', (w, n: string, author: string) => { w.state.crs.find((c: CR) => c.n === n).author = author; });
Given('the CR {string} closed unmerged and closes {string}', (w, n: string, ticket: string) => {
  (w.state.crs ??= []).push({ n, url: '', title: '', source: `${ticket}/old${n}`, target: 'main', headSha: 'h0', baseSha: 'b', draft: false, state: 'closed', behind: false, closes: [ticket], checks: [], body: '', author: 'bot' } as CR);
});
Given('the newest deployment of {string} is {string}', (w, env: string, state: string) => { (w.state.deployments ??= {})[env] = [{ id: '7', sha: 's1', ref: 'main', state, createdAt: '', url: '' }]; });
const ask = async (w: World, scope?: 'issues' | 'prs' | 'releases', head?: string) => {
  const ctx = w.adapterContext() as AdapterContext;
  const crs: CR[] = w.state.crs ?? [];
  // An open list holds the open CRs; `all` adds the closed ones. A deployment is running unless the scenario says otherwise.
  const running = [{ id: '1', sha: 's0', ref: 'main', state: 'in_progress', createdAt: '', url: '' }];
  const forge = { list: async (q: { state?: string } = {}) => crs.filter((c) => q.state === 'all' || c.state === 'open'), comments: async () => [], labelEvents: async () => [], deployments: async (env: string) => w.state.deployments?.[env] ?? running } as unknown as Forge;
  w.state.next = await next({ b: ctx.binding, root: w.root, board: createLocalBoard(ctx), forge, classOf: async () => ({ class: 'product-fast', who: [] }), scope, head_branch: head });
};
When('the cycle asks what is next', (w) => ask(w));
When('the {word} task asks what is next', (w, scope: 'issues' | 'prs' | 'releases') => ask(w, scope));
When('the prs task for the branch {string} asks what is next', (w, branch: string) => ask(w, 'prs', branch));

const rows = (list: { step: string; ticket?: string; cr?: string }[]) => list.map((x) => ({ step: x.step, ticket: x.ticket ?? '', cr: x.cr ?? '' }));
const want = (t: DataTable) => t.hashes().map((r) => ({ step: r.step, ticket: r.ticket, cr: r.cr }));
Then('the cycle is idle', (w) => assert.equal(w.state.next.idle, true, JSON.stringify(w.state.next)));
Then('there is no work', (w) => assert.deepEqual([...w.state.next.work, ...w.state.next.later], []));
Then('the work is:', (w, t: DataTable) => assert.deepEqual(rows(w.state.next.work), want(t), JSON.stringify(w.state.next)));
Then('the later work is:', (w, t: DataTable) => assert.deepEqual(rows(w.state.next.later), want(t)));
Then('the work of the ticket {string} is {string} with the trigger {string}', (w, ticket: string, step: string, trigger: string) => {
  const hit = w.state.next.work.find((x: { ticket?: string }) => x.ticket === ticket);
  assert.deepEqual([hit?.step, hit?.trigger ?? ""], [step, trigger], JSON.stringify(w.state.next));
});
Then('the holds to release are {string}', (w, ids: string) => assert.deepEqual(w.state.next.holds, ids.split(',').map((x) => x.trim()).filter(Boolean)));

const hbComments = (w: World) => (load(w).comments['1'] ?? []) as { body: string }[];
Then('the heartbeat posted is a cycle heartbeat whose run {string} has the tier {string}', (w, id: string, tier: string) => {
  const hb = hbComments(w).map((c) => parseHeartbeat(c.body)).find(Boolean);
  assert.ok(hb, 'no heartbeat was posted');
  const run = hb.runs.find((r: { id: string }) => r.id === id);
  assert.deepEqual([hb.kind, run?.tier, run?.model], ['cycle', tier, 'd']);
});
Then('the heartbeat posted is an event heartbeat of the scope {string} with the run {string}', (w, scope: string, id: string) => {
  const hb = hbComments(w).map((c) => parseHeartbeat(c.body)).find(Boolean);
  assert.ok(hb, 'no heartbeat was posted');
  assert.deepEqual([hb.kind, hb.scope, hb.runs.some((r: { id: string }) => r.id === id)], ['event', scope, true]);
});
Then('the last comment on the heartbeat ticket is that heartbeat', (w) => {
  const all = hbComments(w);
  assert.equal(all.length, 1);
  assert.ok(parseHeartbeat(all[0].body));
});
Then('the last comment on the heartbeat ticket is the done line of the key {string}', (w, key: string) => {
  assert.equal(String(hbComments(w).at(-1)?.body).split('\n')[0], stamp('done', key));
});


// ---- status: what waits on the person (src/status.ts "liveStatus"), on the same fixtures ----
Given('the open CR {string} closes {string} and waits for an approval by {string}', (w, n: string, ticket: string, who: string) => {
  const cr: CR = { n, url: `cr${n}`, title: '', source: `${ticket}/x`, target: 'main', headSha: 'h1', baseSha: 'b', draft: false, state: 'open', behind: false, closes: [ticket], checks: [], body: '', author: 'bot', pushedAt: new Date().toISOString() };
  (w.state.crs ??= []).push(cr);
  (w.state.approvers ??= {})[n] = who;
});
Given('the owner {string} approved the head {string} of CR {string}', (w, who: string, sha: string, n: string) => {
  ((w.state.comments ??= {})[n] ??= []).push({ id: '1', author: who, createdAt: '2026-11-01T00:00:00Z', body: stamp('approve', sha) });
});
When('the person steps are listed', (w) => { w.state.person = personSteps(w.adapterContext().binding, []); });
Then('the person steps include {string}', (w, step: string) => assert.ok(w.state.person.some((p: { step: string }) => p.step === step), JSON.stringify(w.state.person)));
When('the person asks for the status',async (w) => {
  const ctx = w.adapterContext() as AdapterContext;
  const crs: CR[] = w.state.crs ?? [];
  const forge = { list: async () => crs, comments: async (n: string) => w.state.comments?.[n] ?? [] } as unknown as Forge;
  const classOf = async (cr: CR) => (w.state.approvers?.[cr.n] ? { class: 'product-full', who: [w.state.approvers[cr.n]] } : { class: 'product-fast', who: [] });
  w.state.status = await liveStatus({ b: ctx.binding, root: w.root, board: createLocalBoard(ctx), forge, crs, classOf });
});
Then('the status waits on the hold of {string}', (w, id: string) =>
  assert.ok(w.state.status.waiting.some((x: { kind: string; ticket?: string }) => x.kind === 'hold' && x.ticket === id), JSON.stringify(w.state.status.waiting)));
Then('the status waits on the approval of CR {string} by {string} with the label {string}', (w, n: string, who: string, label: string) =>
  assert.deepEqual(w.state.status.waiting.find((x: { kind: string; cr?: string }) => x.kind === 'approval' && x.cr === n), { kind: 'approval', cr: n, url: `cr${n}`, ticket: w.state.crs.find((c: CR) => c.n === n).closes[0], class: 'product-full', who: [who], label }));
Then('the status waits on no approval', (w) => assert.deepEqual(w.state.status.waiting.filter((x: { kind: string }) => x.kind === 'approval'), []));

// ---- the error budget (src/ledger.ts "errorBudget", read by `next`) ----
Given('a deploy Signal {string} was filed just now', (w, id: string) => {
  const db = load(w);
  db.items.push(item(id, 'Signals', ['signal'], { source: 'deploy' }, new Date().toISOString()));
  save(w, db);
});
Then('the cycle reports the error budget as exhausted', (w) => assert.equal(w.state.next.budget, 'exhausted', JSON.stringify(w.state.next)));
Then('the cycle reports no error budget', (w) => assert.equal(w.state.next.budget, undefined, JSON.stringify(w.state.next)));
