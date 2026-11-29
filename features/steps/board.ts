// The local board (.agents/board.json), driven through the CLI: tickets are numbered 1, 2, ... in the order given.
// State on w.state: tickets (the number of tickets created by a Given).
import assert from 'node:assert/strict';
import { readFileSync, writeFileSync } from 'node:fs';
import { Given, When, Then, type DataTable } from '../support/steps.ts';
import type { World } from '../support/world.ts';
import { bootstrap, createBoard } from '../../src/board/index.ts';
import { boardPage, type BoardPage } from '../../src/board/page.ts';
import { HEARTBEAT_MARKER } from '../../src/ledger.ts';
import type { AdapterContext, Board, Forge, Item, LogicalField, Vcs } from '../../src/ports.ts';

const run = (w: World, line: string) => {
  const o = w.cliLine(line);
  assert.equal(o.code, 0, `setup failed: ${line}\n${o.stderr}`);
  return o;
};

Given('the board has these tickets:', (w, t: DataTable) => {
  for (const [i, r] of t.hashes().entries()) {
    const body = `.body-${i}.md`;
    w.write(body, r.body ?? '');
    const flags = [`--title`, `'${r.title}'`, '--status', `'${r.status}'`, '--body-file', body];
    if (r.parent) flags.push('--parent', r.parent);
    if (r.milestone) flags.push('--milestone', r.milestone);
    for (const l of (r.labels ?? '').split(',').map((x) => x.trim()).filter(Boolean)) flags.push('--label', `'${l}'`);
    run(w, `board create ${flags.join(' ')}`);
  }
});

/** A comment as the board holds it, planted by a fixture: the CLI refuses a plain comment that opens with a factory marker. */
const plant = (w: World, id: string, body: string, author: string) => {
  const file = w.path('.agents', 'board.json');
  const db = JSON.parse(readFileSync(file, 'utf8'));
  const list = (db.comments[id] ??= []);
  list.push({ id: String(list.length + 1), author, createdAt: new Date().toISOString(), body, url: `local:${id}#${list.length + 1}` });
  writeFileSync(file, JSON.stringify(db));
};
Given('the comments on ticket {string} are:', (w, id: string, t: DataTable) => { for (const r of t.hashes()) plant(w, id, r.body, r.author); });

Given('the board lists the statuses {string}', (w, list: string) => w.binding({ board: { statuses: list.split(',').map((s) => s.trim()) } }));

/** The value at a dotted path of the CLI's JSON output, as text (a list is joined with ", "). */
const at = (w: World, path: string): string | undefined => {
  let v: any = w.last.json(); // eslint-disable-line @typescript-eslint/no-explicit-any
  for (const k of path.split('.')) v = v?.[k];
  return v === undefined ? undefined : Array.isArray(v) ? v.join(', ') : String(v);
};
Then('the result {string} is {string}', (w, path: string, value: string) => assert.equal(at(w, path), value));
Then('the result {string} contains {string}', (w, path: string, text: string) => assert.ok(String(at(w, path)).includes(text), String(at(w, path))));
Then('the result has no {string}', (w, path: string) => assert.equal(at(w, path), undefined));
Then('the {string} of the result entries are {string}', (w, key: string, values: string) =>
  assert.equal(w.last.json().map((e: Record<string, unknown>) => e[key]).join(', '), values));

// ---- the github-issues adapter, run in-process against a fake exec ----
// State on w.state, besides tickets: adapter (its name), options, board (made on first use), result and error of the last
// verb, issues/labels/milestones (the github-issues repo), failure (gh failures to inject), rest (the calls with their JSON input).
// An issue's status and fields are the JSON of the hidden state line at the end of its body.

type Any = any; // eslint-disable-line @typescript-eslint/no-explicit-any
type Rest = { args: string[]; input?: Any };

const DEFAULTS: Record<string, { options: Record<string, unknown>; env: Record<string, string> }> = {
  'github-issues': { options: { repo: 'o/r' }, env: {} },
};

// github-issues: a fake REST repo behind `gh api -X <method> <url>`; every call is kept with its JSON input
const iss = (number: number, labels: string[], extra: Record<string, unknown> = {}) =>
  ({ number, id: number * 10, title: `t${number}`, body: '', html_url: `u${number}`, user: { login: 'fo' }, labels: labels.map((name) => ({ name })), assignees: [], ...extra });
const STATE = /\n*<!-- agentic-sdlc:state (\{.*\}) -->\s*$/;
/** The state line as the issue body ends with it: `status=Ready, size=S` to its JSON. */
const stateLine = (kv: string, since = '2026-11-01T00:00:00Z') => `text\n\n<!-- agentic-sdlc:state ${JSON.stringify({ since, ...Object.fromEntries(csv(kv).map((x) => x.split('='))) })} -->`;
const stateOf = (i: Any): Record<string, string> => JSON.parse(STATE.exec(i.body ?? '')![1]);
const csv = (v: string) => v.split(',').map((x) => x.trim()).filter(Boolean);
const names = (ls: string[]) => ls.map((name) => ({ name }));
const issuesExec = (w: World) => (cmd: string, args: string[], o?: { input?: string }): string => {
  const s = w.state;
  const input = o?.input ? JSON.parse(o.input) : undefined;
  (s.rest ??= [] as Rest[]).push({ args: [cmd, ...args], input });
  w.calls.push([cmd, ...args].join(' '));
  if (s.failure && s.failure.done < s.failure.times) { s.failure.done++; throw new Error(s.failure.message); }
  const [method, url] = [args[2], args[3]];
  const [path, qs] = url.replace('repos/o/r/', '').split('?');
  const page = Number(new URLSearchParams(qs).get('page') ?? 1);
  const pageOf = (xs: Any[]) => JSON.stringify(xs.slice((page - 1) * 100, page * 100));
  const issues: Any[] = (s.issues ??= []);
  const labels: string[] = (s.repoLabels ??= []);
  const it = issues.find((i) => i.number === Number(path.split('/')[1]));
  if (path === 'issues' && method === 'GET') return pageOf(new URLSearchParams(qs).get('state') === 'all' ? issues : issues.filter((i) => i.state !== 'closed'));
  if (path === 'issues') { const i = { number: 100 + issues.length, id: 9000, ...input, labels: names(input.labels) }; issues.push(i); return JSON.stringify(i); }
  if (path === 'labels') { if (method === 'POST') labels.push(input.name); return method === 'GET' ? pageOf(names(labels)) : '{}'; }
  if (path === 'milestones') {
    const ms: Any[] = (s.milestones ??= []);
    if (method === 'POST') { const m = { number: 50 + ms.length, state: 'open', open_issues: 0, closed_issues: 0, title: input.title, due_on: input.due_on }; ms.push(m); return JSON.stringify(m); }
    return pageOf(new URLSearchParams(qs).get('state') === 'open' ? ms.filter((m) => (m.state ?? 'open') === 'open') : ms);
  }
  if (/^milestones\/\d+$/.test(path) && method === 'DELETE') { s.milestones = (s.milestones ?? []).filter((m: Any) => m.number !== Number(path.split('/')[1])); return ''; }
  if (/^issues\/\d+$/.test(path)) {
    if (method === 'PATCH') Object.assign(it, input, input.labels ? { labels: names(input.labels) } : {});
    return JSON.stringify(it);
  }
  if (path.endsWith('/comments')) return method === 'POST' ? JSON.stringify({ id: 5, html_url: 'c5' }) : pageOf(it.comments ?? []);
  if (path.endsWith('/sub_issues')) return '[]';
  if (path.endsWith('/parent')) throw new Error('404');
  return '{}';
};

const boardOf = (w: World): Board => {
  const s = w.state;
  if (s.board) return s.board;
  const name: string = s.adapter;
  w.binding({ owners: { factory: 'fo', bots: ['bot'] }, board: { adapter: name, fields: { size: 'Size', release_version: 'Release Version' } } });
  const ctx: AdapterContext = w.adapterContext(s.options);
  ctx.exec = issuesExec(w) as AdapterContext['exec'];
  ctx.env = w.env;
  const b = createBoard(ctx);
  return (s.board = s.noMilestones ? { ...b, milestones: undefined } : b);
};

/** Runs one board verb; its result or its error is what the next Then reads. */
const attempt = async (w: World, fn: (b: Board) => Promise<unknown>) => {
  w.state.result = undefined; w.state.error = undefined;
  try { w.state.result = await fn(boardOf(w)); } catch (e) { w.state.error = e; }
};
const failed = (w: World): Error => { assert.ok(w.state.error, 'the verb did not fail'); return w.state.error as Error; };

// ---- Given: the adapter and its tickets ----
Given('the {word} board adapter', (w, name: string) => {
  const d = DEFAULTS[name];
  assert.ok(d, `no adapter ${name}`);
  w.state.adapter = name;
  w.state.options = { ...d.options };
  Object.assign(w.env, d.env);
});
Given('the board adapter has no option {string}', (w, key: string) => { delete w.state.options[key]; });

Given('the repo has these issues:', (w, t: DataTable) => {
  (w.state.issues ??= []).push(...t.hashes().map((r) => iss(Number(r.number), csv(r.labels ?? ''), {
    ...(r['pull request'] ? { pull_request: {} } : {}),
    ...(r.state ? { state: r.state, closed_at: r['closed at'] } : {}),
    ...(r.title ? { title: r.title } : {}),
    ...(r['state line'] ? { body: stateLine(r['state line'], r.since || undefined) + (r['text after'] ? `\n${r['text after']}` : '') } : {}),
    ...(r['state reason'] ? { state_reason: r['state reason'] } : {}),
    ...(r.author ? { user: { login: r.author } } : {}), // the default author is the factory owner "fo"
    ...(r.assignee ?{ assignees: [{ login: r.assignee }] } : {}),
    ...(r.milestone ? { milestone: { title: r.milestone } } : {}),
  })));
});
Given('the repo has the labels {string}', (w, labels: string) => { (w.state.repoLabels ??= []).push(...csv(labels)); });
Given('the repo has the milestone {string} as number {int}', (w, title: string, number: number) => { (w.state.milestones ??= []).push({ number, title }); });
Given('the repo has these milestones:', (w, t: DataTable) => {
  (w.state.milestones ??= []).push(...t.hashes().map((r) => ({ number: Number(r.number), title: r.title, state: r.state || 'open', open_issues: Number(r.open), closed_issues: Number(r.closed), due_on: r.due ? `${r.due}T08:00:00Z` : null })));
});
Given('the board has no milestone support', (w) => { w.state.noMilestones = true; });
Given('the issue {int} has {int} comments saying {string}', (w, n: number, count: number, text: string) => {
  w.state.issues.find((i: Any) => i.number === n).comments = Array.from({ length: count }, (_, k) => ({ id: k, user: { login: 'bot' }, created_at: String(k), body: text, html_url: '' }));
});
Given('the comment {int} of the issue {int} says {string}', (w, k: number, n: number, text: string) => { w.state.issues.find((i: Any) => i.number === n).comments[k].body = text; });
Given('gh fails {int} times with {string} before it answers', (w, times: number, message: string) => {
  w.state.failure = { times, message, done: 0 };
  w.useFakeSleep();
});

// ---- When: one board verb ----
When('the factory gets the ticket {string}', (w, id: string) => attempt(w, (b) => b.get(id)));
When('the factory lists the tickets in the status {string}', (w, status: string) => attempt(w, (b) => b.list({ status: [status] })));
When('the factory lists every ticket, closed ones too', (w) => attempt(w, (b) => b.list({ state: 'all' })));
When('the factory moves the ticket {string} to {string}', (w, id: string, status: string) => attempt(w, (b) => b.move(id, status)));
When('the factory moves the ticket {string} to {string} only from {string}', (w, id: string, status: string, from: string) => attempt(w, (b) => b.move(id, status, from)));
When('the factory reads the comments of the ticket {string} with the marker {string}', (w, id: string, marker: string) => attempt(w, (b) => b.comments(id, { marker })));
When('the factory assigns the ticket {string} to {string}', (w, id: string, login: string) => attempt(w, (b) => b.assign(id, login)));
When('the factory sets the field {string} of the ticket {string} to {string}', (w, f: string, id: string, v: string) => attempt(w, (b) => b.set(id, f as LogicalField, v)));
When('the factory clears the field {string} of the ticket {string}', (w, f: string, id: string) => attempt(w, (b) => b.set(id, f as LogicalField, null)));
When('the factory closes the ticket {string} as {string}', (w, id: string, reason: string) => attempt(w, (b) => b.close(id, reason as 'completed' | 'not_planned')));
When('the factory creates a ticket at {string} with the labels {string}, the milestone {string} and the parent {string}', (w, status: string, labels: string, milestone: string, parent: string) =>
  attempt(w, (b) => b.create({ title: 'n', body: 'b', status, labels: csv(labels), milestone, parent })));

When('the factory lists the milestones', (w) => attempt(w, (b) => b.milestones!()));
When('the factory creates the milestone {string}', (w, title: string) => attempt(w, (b) => b.milestoneCreate!(title)));
When('the factory creates the milestone {string} due {string}', (w, title: string, due: string) => attempt(w, (b) => b.milestoneCreate!(title, due)));
When('the factory deletes the milestone {string}', (w, title: string) => attempt(w, (b) => b.milestoneDelete!(title)));

// ---- Then: what the verb returned, what it called ----
const items = (w: World) => w.state.result as Item[];
Then('the verb fails matching {string}', (w, re: string) => assert.match(failed(w).message, new RegExp(re)));
Then('no call reaches the board', (w) => assert.equal(w.calls.length, 0, w.calls.join('\n')));
Then('a call includes {string}', (w, text: string) => assert.ok(w.calls.some((c) => c.includes(text)), `no call includes ${text}:\n${w.calls.join('\n')}`));
Then('no call includes {string}', (w, text: string) => assert.ok(!w.calls.some((c) => c.includes(text)), `a call includes ${text}:\n${w.calls.join('\n')}`));
Then('the listed ticket ids are {string}', (w, ids: string) => assert.equal(items(w).map((i) => i.id).join(', '), ids));
Then('the listed tickets carry no body', (w) => assert.ok(items(w).every((i) => i.body === undefined)));
Then('the listed ticket {string} has the status {string}', (w, id: string, status: string) => assert.equal(items(w).find((i) => i.id === id)?.status, status));
Then('the listed ticket {string} has the fields {string}', (w, id: string, fields: string) =>
  assert.equal(Object.entries(items(w).find((i) => i.id === id)!.fields).map(([k, v]) => `${k}=${v}`).join(', '), fields));
Then('the listed ticket {string} has the labels {string}', (w, id: string, labels: string) => assert.equal(items(w).find((i) => i.id === id)!.labels.join(', '), labels));
Then('the comment ids are {string}', (w, ids: string) => assert.equal((w.state.result as { id: string }[]).map((c) => c.id).sort().join(', '), ids));
Then('the returned ticket has the status {string}', (w, status: string) => assert.equal((w.state.result as Item).status, status));
Then('the returned ticket has the fields {string}', (w, fields: string) => assert.equal(Object.entries((w.state.result as Item).fields).map(([k, v]) => `${k}=${v}`).join(', '), fields));

const milestoneOf = (w: World, title: string) => (w.state.result as Any[]).find((m) => m.title === title);
Then('the listed milestone {string} is number {int}, due {string}, with {int} open and {int} closed issues, state {string}', (w, title: string, number: number, due: string, open: number, closed: number, state: string) =>
  assert.deepEqual(milestoneOf(w, title), { title, number, ...(due ? { due } : {}), open, closed, state }));
Then('the returned milestone is {string}, number {int}', (w, title: string, number: number) => assert.deepEqual([w.state.result.title, w.state.result.number], [title, number]));
Then('the repo has the milestones exactly {string}', (w, titles: string) => assert.equal((w.state.milestones ?? []).map((m: Any) => m.title).join(', '), titles));
Then('the repo milestone {string} is due {string}', (w, title: string, due: string) => assert.equal(w.state.milestones.find((m: Any) => m.title === title).due_on, due));
Then('the issue {int} has no milestone', (w, n: number) => assert.equal(issueOf(w, n).milestone, null));

// github-issues: the REST calls and the repo they left
const rest = (w: World): Rest[] => w.state.rest ?? [];
const issueOf = (w: World, n: number): Any => w.state.issues.find((i: Any) => i.number === n);
Then('every call is a gh api call under the repo, never GraphQL, gh issue or gh project', (w) => {
  assert.ok(rest(w).length > 0);
  for (const { args } of rest(w)) {
    assert.deepEqual(args.slice(0, 3), ['gh', 'api', '-X'], args.join(' '));
    assert.ok(args[4].startsWith('repos/o/r/'), args.join(' '));
    assert.ok(!args.some((a) => /graphql|^issue$|^project$/.test(a)), args.join(' '));
  }
});
Then('the issue {int} has the labels {string}', (w, n: number, labels: string) => assert.equal(issueOf(w, n).labels.map((l: Any) => l.name).join(', '), labels));
Then('the issue {int} has the state {string}', (w, n: number, kv: string) => {
  const { since, ...rest } = stateOf(issueOf(w, n));
  assert.ok(since, 'the state line has no since');
  assert.equal(Object.entries(rest).map(([k, v]) => k + '=' + v).join(', '), kv);
});
Then('the issue {int} state line is stamped {string}', (w, n: number, since: string) => assert.equal(stateOf(issueOf(w, n)).since, since));
Then('the issue {int} state line is stamped now', (w, n: number) => assert.ok(Date.now() - Date.parse(stateOf(issueOf(w, n)).since) < 60_000));
Then('the issue {int} body starts with {string}', (w, n: number, text: string) => assert.ok(issueOf(w, n).body.startsWith(text), issueOf(w, n).body));
Then('the listed ticket {string} has the status changed at {string}', (w, id: string, at: string) => assert.equal(items(w).find((i) => i.id === id)?.statusChangedAt, at));
Then('the returned ticket has the body {string}', (w, body: string) => assert.equal((w.state.result as Item).body, body));
Then('every write is a PATCH of the issue, never a field call or a label call', (w) => {
  const writes = rest(w).filter((c) => c.args[3] !== 'GET');
  assert.ok(writes.length > 0);
  for (const c of writes) assert.ok(c.args[3] === 'PATCH' && /^repos\/o\/r\/issues\/\d+$/.test(c.args[4]), c.args.join(' '));
});
Then('the repo has the labels exactly {string}', (w, labels: string) => assert.equal(w.state.repoLabels.join(', '), labels));
Then('the issue {int} is open', (w, n: number) => assert.equal(issueOf(w, n).state ?? 'open', 'open'));
Then('the issue {int} is closed with the reason {string}', (w, n: number, reason: string) => { assert.equal(issueOf(w, n).state, 'closed'); assert.equal(issueOf(w, n).state_reason, reason); });
Then('the one patch sets the assignees to {string}', (w, logins: string) => {
  assert.equal(rest(w).find((c) => c.args[3] === 'PATCH')!.input.assignees.join(', '), logins);
  assert.ok(!rest(w).some((c) => c.args[4]?.endsWith('/assignees')));
});

// ---- holds: comments written by a given author at a given time, read straight from the local board ----
const boardDb = (w: World) => JSON.parse(readFileSync(w.path('.agents', 'board.json'), 'utf8'));
const setWriter = (w: World, id: string, i: number, author: string, at: string) => {
  const db = boardDb(w);
  db.comments[id][i].author = author;
  db.comments[id][i].createdAt = at;
  writeFileSync(w.path('.agents', 'board.json'), JSON.stringify(db));
};
Given('the ticket {string} gets the comment {string} written by {string} at {string}', (w, id: string, body: string, author: string, at: string) => {
  plant(w, id, body, 'local');
  setWriter(w, id, boardDb(w).comments[id].length - 1, author, at);
});
Given('the comment {int} of the ticket {string} was written by {string} at {string}', (w, i: number, id: string, author: string, at: string) => setWriter(w, id, i, author, at));
Then('the comment {int} of the ticket {string} reads:', (w, i: number, id: string, doc: string) => assert.equal(boardDb(w).comments[id][i].body.trimEnd(), doc.trimEnd()));
Then('the ticket {string} carries the labels {string}', (w, id: string, labels: string) =>
  assert.equal(boardDb(w).items.find((t: Item) => t.id === id).labels.join(', '), labels));

// ---- board bootstrap ----
When('the factory bootstraps the board', async (w) => {
  const board = boardOf(w);
  const b = JSON.parse(w.read('.agents/binding.yml'));
  w.state.prevHeartbeat = w.state.result?.heartbeat;
  await attempt(w, () => bootstrap(board, b));
  assert.ok(!w.state.error, String(w.state.error));
});
Then('the bootstrap created the labels {string}', (w, labels: string) => assert.equal(w.state.result.labels.created.join(', '), labels));
Then('the bootstrap found the labels {string}', (w, labels: string) => assert.equal(w.state.result.labels.existing.join(', '), labels));
Then('the bootstrap migrated the issues {string}', (w, ids: string) => assert.equal(w.state.result.migrated.join(', '), ids));
Then('the bootstrap created a heartbeat ticket', (w) => {
  const hb = w.state.result.heartbeat;
  assert.equal(hb.created, true);
  assert.deepEqual(issueOf(w, Number(hb.id)).labels, [], 'the heartbeat carries a label');
  assert.ok(!STATE.test(issueOf(w, Number(hb.id)).body ?? ''), 'the heartbeat carries a state line');
});
Then('the bootstrap found the same heartbeat ticket', (w) => assert.deepEqual(w.state.result.heartbeat, { id: w.state.prevHeartbeat.id, created: false }));

// ---- board page ----
// The forge the page reads: open and merged pull requests, their label history and the deployments; the vcs gives the tags.
const crOf = (r: Record<string, string>, state: 'open' | 'merged') => ({
  n: r.number, url: '', title: r.title || `pr${r.number}`, source: `feature/${r.number}`, target: 'main', headSha: `h${r.number}`, baseSha: '', ...(r['merge sha'] ? { mergeSha: r['merge sha'] } : {}),
  draft: r.draft === 'yes', state, behind: false, closes: csv(r.closes ?? ''), body: '', author: 'bot',
  checks: r.checks && r.checks !== 'none' ? [{ name: 'ci', state: r.checks }] : [],
});
Given('these pull requests are open:', (w, t: DataTable) => {
  w.state.openPrs = t.hashes().map((r) => crOf(r, 'open'));
  w.state.prEvents = Object.fromEntries(t.hashes().map((r) => [r.number, csv(r.labels ?? '').map((label) => ({ label, action: 'labeled' }))]));
});
const pushedAndLabeled = (w: World, n: number, pushed: string, label: string, actor: string, at: string, bot: boolean) => {
  w.state.openPrs.find((c: { n: string }) => c.n === String(n)).pushedAt = pushed;
  (w.state.prEvents[String(n)] ??= []).push({ label, action: 'labeled', actor, bot, at });
};
Given('the pull request {int} was pushed at {string} and labeled {string} by {string} at {string}', (w, n: number, pushed: string, label: string, actor: string, at: string) => pushedAndLabeled(w, n, pushed, label, actor, at, false));
Given('the pull request {int} was pushed at {string} and labeled {string} by the bot {string} at {string}', (w, n: number, pushed: string, label: string, actor: string, at: string) => pushedAndLabeled(w, n, pushed, label, actor, at, true));
Given('these pull requests are merged, newest first:', (w, t: DataTable) => { w.state.mergedPrs = t.hashes().map((r) => crOf(r, 'merged')); });
Given('the newest {word} deployment is {string}', (w, env: string, state: string) => { (w.state.deploys ??= {})[env] = [{ id: '1', sha: 'x', ref: 'main', state, createdAt: '', url: '' }]; });
Given('the repo has the tags {string}', (w, tags: string) => { w.state.tags = csv(tags); });
Given('the heartbeat ticket {int} holds these runs:', (w, n: number, t: DataTable) => {
  const runs = t.hashes().map((r, k) => ({ id: `r${k}`, at: r.at, skill: r.step, skillHash: '', tier: 'fast', model: r.model, outcome: r.result, ...(r.ticket ? { ticket: r.ticket } : {}), ...(r.error ? { error: r.error } : {}) }));
  (w.state.issues ??= []).push(iss(n, [], { title: 'agentic-sdlc heartbeat', comments: [{ id: 1, user: { login: 'bot' }, created_at: '2026-11-28T10:00:00Z', body: `${HEARTBEAT_MARKER}\n${JSON.stringify({ at: '2026-11-28T10:00:00Z', runs })}`, html_url: '' }] }));
});
When('the factory builds the board page on {string}', async (w, now: string) => {
  const asked = w.bindingPatch.board?.adapter; // the adapter the scenario set, before the fake board sets its own
  const board = boardOf(w);
  const b = JSON.parse(w.read('.agents/binding.yml'));
  if (asked) b.board.adapter = asked;
  b.board.options = w.state.options; // the options the fake adapter got
  const template = readFileSync(new URL('../../templates/board/index.html', import.meta.url), 'utf8');
  const s = w.state;
  const forge = { list: async (q: Any) => (q.state === 'merged' ? s.mergedPrs ?? [] : s.openPrs ?? []), labelEvents: async (n: string) => s.prEvents?.[n] ?? [], view: async (n: string) => s.openPrs.find((c: { n: string }) => c.n === n), deployments: async (env: string) => s.deploys?.[env] ?? [] } as unknown as Forge;
  const vcs = { tags: async () => (s.tags ?? []).map((name: string) => ({ name, sha: '' })) } as unknown as Vcs;
  s.result = undefined; s.error = undefined;
  try { s.result = await boardPage({ board, forge, vcs, binding: b, template, now: new Date(now) }); } catch (e) { s.error = e; }
});
const pageOf = (w: World) => { assert.ok(!w.state.error, String(w.state.error)); return w.state.result as BoardPage & { data: Any }; };
const cfgOf = (w: World) => JSON.parse(/const CFG=(\{.*\});/.exec(pageOf(w).html)![1]);
Then('the board data lists the open tickets {string}', (w, ids: string) => assert.equal(pageOf(w).data.items.map((i: Any) => i.n).join(', '), ids));
Then('the board data lists the done tickets {string}', (w, ids: string) => assert.equal(pageOf(w).data.done.map((i: Any) => i.n).join(', '), ids));
Then('the board data has the milestone {string} with {int} open and {int} closed', (w, t: string, open: number, closed: number) =>
  assert.deepEqual(pageOf(w).data.milestones.find((m: Any) => m.t === t), { t, open, closed }));
Then('the board data lists the milestones {string}', (w, titles: string) => assert.equal(pageOf(w).data.milestones.map((m: Any) => m.t).join(', '), titles));
Then('the board data has the milestone {string} as number {int}, due {string}, with {int} open and {int} closed', (w, t: string, n: number, due: string, open: number, closed: number) =>
  assert.deepEqual(pageOf(w).data.milestones.find((m: Any) => m.t === t), { t, n, ...(due ? { due } : {}), open, closed }));
Then('the page lists the columns {string}', (w, cols: string) => assert.equal(cfgOf(w).statuses.join(', '), cols));
Then('the board data lists the open tickets with the statuses {string}', (w, list: string) => assert.equal(pageOf(w).data.items.map((i: Any) => i.n + '=' + i.s).join(', '), list));
Then('the board data marks the ticket {string} as held, kind {string}, priority {string}', (w, n: string, kind: string, p: string) => {
  const i = pageOf(w).data.items.find((x: Any) => String(x.n) === n); assert.equal(i.h, true); assert.equal(i.k, kind); assert.equal(i.p, p);
});
Then('the page lists the stages {string}', (w, stages: string) => assert.equal(cfgOf(w).stages.join(', '), stages));
Then('the page asks for the connector {string} with the tools {string}', (w, server: string, tools: string) => {
  assert.equal(cfgOf(w).server, server);
  assert.deepEqual(pageOf(w).capabilities, { mcp: { servers: [{ server, tools: tools.split(', ') }] } });
});
Then('the board data places the cards {string}', (w, list: string) => {
  const d = pageOf(w).data;
  assert.equal(d.items.concat(d.done).map((i: Any) => `${i.n}=${i.st}:${i.step || "-"}:${i.w || "-"}`).sort().join(', '), list.split(', ').sort().join(', '));
});
Then('the board data says the release candidate is {string} as version {string} with the tickets {string}', (w, sha: string, v: string, tickets: string) => {
  const r = pageOf(w).data.release;
  assert.deepEqual([r.sha, r.version, r.tickets.map((t: Any) => t.n).join(', ')], [sha, v, tickets]);
});
Then('the board data says the release is blocked by {string}', (w, list: string) => assert.equal(pageOf(w).data.release.blockers.join('; '), list));
Then('the board data says the release is not blocked', (w) => assert.deepEqual(pageOf(w).data.release.blockers, []));
Then('the board data lists the runs {string}', (w, list: string) => assert.equal(pageOf(w).data.runs.map((r: Any) => `${r.step}=${r.out}${r.t ? '#' + r.t : ''}`).join(', '), list));

Then('the page names the repo {string} and the environments {string}', (w, repo: string, envs: string) => {
  const c = cfgOf(w); assert.equal(c.owner + '/' + c.repo, repo); assert.equal(c.envs.join(', '), envs);
});
Then('the page maps the shipped value {string} to the environment {string}', (w, value: string, env: string) => { const c = cfgOf(w); assert.equal(c.envs[c.ship[value]], env); });
Then('the page holds no {string}', (w, text: string) => assert.ok(!pageOf(w).html.includes(text)));
Then('the issue {int} has the milestone {string}', (w, n: number, title: string) => assert.equal(issueOf(w, n).milestone?.title, title));
Then('the issue {int} has exactly one state line', (w, n: number) => assert.equal((issueOf(w, n).body.match(/agentic-sdlc:state/g) ?? []).length, 1));
Then('the issue {int} has no state line', (w, n: number) => assert.ok(!STATE.test(issueOf(w, n).body ?? ''), 'the issue has a state line'));
