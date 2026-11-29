import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { parse } from 'yaml';
import { ownersFor, type Binding } from './ports.ts';

export const BINDING_PATH = '.agents/binding.yml';

export function loadBinding(root: string): Binding {
  let text: string;
  try { text = readFileSync(join(root, BINDING_PATH), 'utf8'); }
  catch { throw new Error(`no ${BINDING_PATH} in ${root}; run: agentic-sdlc init`); }
  return parse(text) as Binding;
}

export const ADAPTERS = {
  board: ['github-issues'],
  forge: ['github'],
  vcs: ['git'],
};
/** Option keys each adapter reads: [required, optional]. Anything else is a typo the adapter would ignore. */
const OPTIONS: Record<string, Record<string, [string[], string[]]>> = {
  board: {
    'github-issues': [['repo'], []],
  },
  forge: {
    github: [[], ['repo', 'token_env']],
  },
  vcs: { git: [[], []] },
};
const REQUIRED = [
  'owners', 'board', 'forge', 'vcs', 'models', 'commands', 'paths', 'sizes', 'ready_size_limit', 'fast_lane_max_size',
  'priorities', 'p0_setters', 'max_subissue_depth', 'spec_marker', 'stall_minutes', 'parallel_agents', 'cycle', 'heartbeat', 'learning', 'product',
];
const PROOFS = ['test', 'eval', 'visual', 'data-check', 'computer-use', 'manual'];
export const HUMAN_APPROVAL = ['full-lane', 'always', 'never'];
const EVIDENCE = ['sbom', 'provenance', 'signature'];
const TIERS = ['fast', 'balanced', 'deep'];
const STATUSES = ['Ideas', 'Signals', 'Backlog', 'Ready', 'In progress', 'In review', 'Done', 'Cancelled'];

/** A value init could not know: the string `unresolved: <hint>`. Setup (or the person) replaces it with a real one. */
export const UNRESOLVED = 'unresolved:';
export const unresolvedValue = (hint: string) => `${UNRESOLVED} ${hint}`;
const hintOf = (v: unknown) => (typeof v === 'string' && v.startsWith(UNRESOLVED) ? v.slice(UNRESOLVED.length).trim() : undefined);

/** Every unresolved value in the binding, by dotted key (a list entry by its index), with its hint. */
export function unresolved(b: unknown, at = ''): { key: string; hint: string }[] {
  const h = hintOf(b);
  if (h !== undefined) return [{ key: at, hint: h }];
  if (!b || typeof b !== 'object') return [];
  return Object.entries(b).flatMap(([k, v]) => unresolved(v, at ? `${at}.${k}` : k));
}

/** Returns the problems found; empty means valid. */
export function validateBinding(b: Binding): string[] {
  const p: string[] = [];
  const x = b as any;
  if (!x || typeof x !== 'object') return ['binding is empty'];
  for (const u of unresolved(x)) p.push(`${u.key} is unresolved: ${u.hint}`);
  if (x.version !== 2) p.push('version must be 2');
  const who = (w: any) => (typeof w === 'string' && !!w) || (!!w && typeof w === 'object' && typeof w.board === 'string' && !!w.board && typeof w.forge === 'string' && !!w.forge);
  // A role is one entry or a non-empty list of entries; an entry is a name or { board, forge }.
  const role = (k: string) => {
    const v = x.owners?.[k], l = Array.isArray(v) ? v : [v];
    if (Array.isArray(v) && !v.length) p.push(`owners.${k} must not be an empty list`);
    else if (!l.every(who)) p.push(`owners.${k} must be a name or { board, forge }, or a list of them`);
  };
  if (x.owners?.factory === undefined) p.push('owners.factory must name the factory owner (a name, or { board, forge }, or a list of them)');
  else role('factory');
  for (const k of ['product', 'operator', 'security', 'compliance']) if (x.owners?.[k] !== undefined) role(k);
  if (Array.isArray(x.owners?.bots) && !x.owners.bots.every(who)) p.push('owners.bots entries must be names, or { board, forge }');
  if (!Array.isArray(x.owners?.bots) || !x.owners.bots.length) p.push('owners.bots must list the accounts the factory runs as');
  for (const k of REQUIRED) if (x[k] === undefined || x[k] === null) p.push(`missing key: ${k}`);
  for (const port of ['board', 'forge', 'vcs'] as const) {
    const a = x[port]?.adapter;
    if (x[port] && !ADAPTERS[port].includes(a)) p.push(`${port}.adapter '${a}' is not one of ${ADAPTERS[port].join('|')}`);
    const spec = OPTIONS[port][a];
    if (!spec) continue;
    const opts = x[port].options ?? {};
    for (const k of spec[0]) if (opts[k] === undefined || opts[k] === null || opts[k] === '') p.push(`${port}.options.${k} is required for adapter ${a}`);
    for (const k of Object.keys(opts)) if (k !== 'field_ids' && !spec[0].includes(k) && !spec[1].includes(k)) p.push(`${port}.options.${k} is not read by adapter ${a} (known: ${[...spec[0], ...spec[1]].join(', ') || 'none'})`);
  }
  if (x.board) {
    if (!Array.isArray(x.board.statuses)) p.push('board.statuses must be a list');
    else for (const s of STATUSES) if (!x.board.statuses.includes(s)) p.push(`board.statuses lacks '${s}'`);
  }
  if (Array.isArray(x.sizes)) {
    for (const k of ['ready_size_limit', 'fast_lane_max_size']) if (x[k] && !x.sizes.includes(x[k])) p.push(`${k} '${x[k]}' is not in sizes`);
  }
  for (const t of ['fast', 'balanced', 'deep']) if (x.models && !x.models[t]) p.push(`models.${t} missing`);
  if (x.vcs && !String(x.vcs.change_pattern ?? '').includes('<ticket>')) p.push('vcs.change_pattern must contain <ticket>');
  if (x.vcs) {
    for (const [k, what] of [['trunk', 'name the trunk branch'], ['release_prefix', 'name the release line prefix']])
      if (typeof x.vcs[k] !== 'string' || !x.vcs[k]) p.push(`vcs.${k} must ${what}`);
    if (typeof x.vcs.tag_prefix !== 'string') p.push('vcs.tag_prefix must be a string (empty for none)');
    if (typeof x.vcs.release_prefix === 'string' && x.vcs.release_prefix && !x.vcs.release_prefix.endsWith('/')) p.push("vcs.release_prefix must end in '/'");
    if (x.vcs.release_prefix === '') p.push('vcs.release_prefix must not be empty: it would match every branch (leave it out for continuous delivery)');
  }
  const pr = x.product;
  if (pr) {
    if (!Array.isArray(pr.environments) || pr.environments.length < 2) p.push('product.environments must list at least two environments (a staging-like first, production last); add a staging environment: the release rule needs every Done ticket On <first> before a release');
    const ev = (pr.evidence ?? []).filter((k: string) => !EVIDENCE.includes(k));
    if (ev.length) p.push(`product.evidence has unknown kinds: ${ev.join(', ')} (known: ${EVIDENCE.join(', ')})`);
    if (pr.slo !== undefined) {
      const s = pr.slo;
      if (!s || typeof s !== 'object' || typeof s.change_failure_rate_max !== 'number' || !(s.change_failure_rate_max >= 0 && s.change_failure_rate_max <= 1)) p.push('product.slo.change_failure_rate_max must be a number from 0 to 1');
      if (!s || typeof s !== 'object' || !Number.isInteger(s.window_days) || !(s.window_days > 0)) p.push('product.slo.window_days must be a positive whole number');
    }
    const bad = (pr.proofs ?? []).filter((k: string) => !PROOFS.includes(k));
    if (bad.length) p.push(`product.proofs has unknown kinds: ${bad.join(', ')}`);
  }
  for (const [k, e] of Object.entries<any>(x.executors ?? {})) {
    for (const lk of ['max_turns', 'max_tokens', 'max_minutes']) if (e?.[lk] !== undefined && !(Number.isInteger(e[lk]) && e[lk] > 0)) p.push(`executors.${k}.${lk} must be a positive integer`);
    if (e?.model !== undefined) {
      const { tier, id } = e.model ?? {};
      if ((tier === undefined) === (id === undefined)) p.push(`executors.${k}.model needs exactly one of tier or id`);
      else if (tier !== undefined && !TIERS.includes(tier)) p.push(`executors.${k}.model.tier '${tier}' is not one of ${TIERS.join('|')}`);
    }
  }
  const ha = x.forge?.human_approval;
  if (ha !== undefined && !HUMAN_APPROVAL.includes(ha)) p.push(`forge.human_approval '${ha}' is not one of ${HUMAN_APPROVAL.join('|')}`);
  const al = x.forge?.approval_label;
  if (al !== undefined && (typeof al !== 'string' || !al.trim())) p.push('forge.approval_label must be a label name');
  for (const k of ['bench_min_cases', 'bench_trials']) {
    const v = x.learning?.[k];
    if (v !== undefined && !(Number.isInteger(v) && v > 0)) p.push(`learning.${k} must be a positive integer`);
  }
  if (x.cycle?.land_wait_minutes !== undefined && !(Number.isInteger(x.cycle.land_wait_minutes) && x.cycle.land_wait_minutes >= 0)) p.push('cycle.land_wait_minutes must be a whole number of minutes');
  if (x.cycle?.max_rework !== undefined && !(Number.isInteger(x.cycle.max_rework) && x.cycle.max_rework > 0)) p.push('cycle.max_rework must be a positive integer');
  if (x.cycle?.max_tokens_per_ticket !== undefined && !(Number.isInteger(x.cycle.max_tokens_per_ticket) && x.cycle.max_tokens_per_ticket > 0)) p.push('cycle.max_tokens_per_ticket must be a positive integer');
  const bb = x.learning?.bench_budget;
  if (bb !== undefined) {
    if (!bb || typeof bb !== 'object' || Array.isArray(bb)) p.push('learning.bench_budget must be { max_runs, max_minutes }');
    else for (const [k, v] of Object.entries<any>(bb)) {
      if (!['max_runs', 'max_minutes'].includes(k)) p.push(`learning.bench_budget.${k} is not a bench cap (max_runs, max_minutes; bench results carry no token count)`);
      else if (!(Number.isInteger(v) && v > 0)) p.push(`learning.bench_budget.${k} must be a positive integer`);
    }
  }
  if (x.learning?.enabled !== undefined && typeof x.learning.enabled !== 'boolean') p.push('learning.enabled must be true or false');
  for (const k of ['preview', 'evidence_check']) if (x.commands?.[k] !== undefined && typeof x.commands[k] !== 'string') p.push(`commands.${k} must be a command line`);
  if (x.traces && !String(x.traces.uri ?? '').includes('{run_id}')) p.push('traces.uri must contain {run_id}');
  if (x.heartbeat && !String(x.heartbeat.ticket ?? '').trim()) p.push('heartbeat.ticket is empty: create the heartbeat ticket and put its id here');
  // Keys the gates and skills read without a guard.
  const lists: [string, unknown][] = [['board.done_statuses', x.board?.done_statuses], ['board.signal_streams', x.board?.signal_streams], ['forge.required_checks', x.forge?.required_checks]];
  for (const [k, v] of lists) if (v !== undefined && !Array.isArray(v) && hintOf(v) === undefined) p.push(`${k} must be a list`);
  for (const k of ['human', 'signal', 'idea', 'rework', 'release']) if (x.board?.labels !== undefined && typeof x.board.labels?.[k] !== 'string') p.push(`board.labels.${k} must be a label name`);
  if (x.vcs?.version_scheme !== undefined && !['calver', 'semver'].includes(x.vcs.version_scheme)) p.push(`vcs.version_scheme '${x.vcs.version_scheme}' is not one of calver|semver`);
  for (const c of x.learning?.auto_merge_classes ?? []) if (c !== 'tuning') p.push(`learning.auto_merge_classes '${c}': only tuning may merge without the factory owner`);
  return p;
}

/** Keys the model no longer reads: a binding that still has one is warned, not rejected. */
const REMOVED: [string, (x: any) => unknown][] = [
  ['board.env_labels', (x) => x.board?.env_labels], ['board.labels.bug', (x) => x.board?.labels?.bug], ['board.labels.feature', (x) => x.board?.labels?.feature],
  ['board.fields', (x) => x.board?.fields], ['board.options.field_ids', (x) => x.board?.options?.field_ids],
  ['forge.review_check_name', (x) => x.forge?.review_check_name], ['forge.verify_check_name', (x) => x.forge?.verify_check_name], ['forge.planned_checks', (x) => x.forge?.planned_checks],
  ['forge.provenance', (x) => x.forge?.provenance], ['forge.deploy_workflows', (x) => x.forge?.deploy_workflows], ['vcs.factory_change_pattern', (x) => x.vcs?.factory_change_pattern],
  ['paths.factory', (x) => x.paths?.factory], ['forge.ci_workflow', (x) => x.forge?.ci_workflow], ['paths.no_proof', (x) => x.paths?.no_proof], ['commands.proofs_on_base', (x) => x.commands?.proofs_on_base], ['product.delivery', (x) => x.product?.delivery], ['learning.judge_tier', (x) => x.learning?.judge_tier],
];

/** Non-fatal advice; validateBinding holds the hard rules. */
export function bindingWarnings(b: Binding): string[] {
  const w: string[] = [];
  const x = b as any;
  for (const k of Object.keys(x?.owners ?? {})) if (!['product', 'factory', 'operator', 'security', 'compliance', 'bots'].includes(k)) w.push(`owners.${k} is not a known owner role (product, factory, operator, security, compliance, bots); remove it`);
  if (Array.isArray(x?.forge?.required_checks) && !x.forge.required_checks.length) w.push('forge.required_checks is empty: forge land merges nothing until it names the checks the trunk ruleset requires');
  if (x?.product?.kind !== undefined) w.push('product.kind is unused; remove it');
  if (x?.board?.milestone !== undefined) w.push('board.milestone is unused; remove it');
  // A Claude cloud task acts as the owner's own account: the normal solo setup, so a warning.
  if (x?.owners && Array.isArray(x.owners.bots)) for (const side of ['forge', 'board'] as const) {
    const r = ownersFor(x.owners, side);
    for (const l of r.bots) if (r.product.some((q) => q.toLowerCase() === l.toLowerCase())) w.push(`owners.bots lists '${l}' (${side}), which is also a product owner: solo identity: an approval label cannot be told from the agent's; the guard hook is the only check`);
  }
  const hb = String(x?.heartbeat?.ticket ?? '');
  if (x?.board?.adapter === 'github-issues' && hb && !/^\d+$/.test(hb) && hintOf(hb) === undefined) w.push(`heartbeat.ticket '${hb}' is not an issue number; the ${x.board.adapter} board addresses tickets by number`);
  for (const [k, v] of REMOVED) if (v(x) !== undefined) w.push(`${k} was removed; delete it`);
  if ((x?.product?.evidence ?? []).length && !x?.commands?.evidence_check) w.push('product.evidence is set but commands.evidence_check is unset: no release can show its evidence');
  const size = x?.learning?.bench_size, min = x?.learning?.bench_min_cases ?? 20;
  if (size !== undefined && Number(size) < min) w.push(`learning.bench_size ${size} is below bench_min_cases ${min}: bench compare reports regressed for every change`);
  if (x?.learning?.enabled === true && !x.agent_command) w.push('learning.enabled is true but agent_command is unset: bench cannot run');
  if (x?.learning?.budget_usd_per_week !== undefined) w.push('learning.budget_usd_per_week is unused; learning.enabled turns learning on; remove it');
  return w;
}

/** Shipped field options derived from product.environments; In release only with release lines and two or more environments. */
export function shippedOptions(envs: string[], _delivery?: string): string[] { // product.delivery is gone (always a release line); callers outside the binding still pass it
  const inRelease = envs.length > 1;
  return ['Not shipped', ...envs.slice(0, -1).map((e) => `On ${e}`), ...(inRelease ? ['In release'] : []), `On ${envs[envs.length - 1]}`];
}
