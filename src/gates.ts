// Gates agents run on demand: `gate signal` and `gate evidence`. Merge safety is `forge land`; deploy state is `steward`. Mechanism only: every process value comes from the binding.
import { existsSync, readFileSync, readdirSync } from 'node:fs';
import { dirname, join, relative, resolve } from 'node:path';
import { parse } from 'yaml';
import type { AdapterContext, Binding, Board, Forge, PortCli, Vcs } from './ports.ts';
import { fill, shell } from './bench.ts';
import { UsageError, guard, parseArgs } from './forge/util.ts';
import { createBoard, VERBS as BOARD_VERBS } from './board/index.ts';
import { createForge, VERBS as FORGE_VERBS } from './forge/index.ts';
import { createVcs, VERBS as VCS_VERBS } from './vcs/index.ts';
import { GROUPS } from './cli.ts';
import { forbiddenHits, readSkills, scorerTargets } from './skills.ts';
import { OPTIONS as BENCH_OPTIONS } from './bench.ts';
import { OPTIONS as LEDGER_OPTIONS } from './ledger.ts';
import { FLAGS as DISPATCH_FLAGS } from './dispatch.ts';

export { approvalWho } from './forge/flow.ts';

export interface Deps {
  binding: Binding;
  root: string;
  board: Board;
  forge: Forge;
  vcs: Vcs;
  /** Is commit a an ancestor of b? undefined when the VCS cannot tell (the steward then ships nothing). */
  isAncestor?: (a: string, b: string) => boolean | undefined;
}


/** Glob to RegExp: `**` any depth, `*` within a segment, `?` one char. */
export function globToRegExp(glob: string): RegExp {
  let re = '';
  for (let i = 0; i < glob.length; i++) {
    const c = glob[i];
    if (c === '*') {
      if (glob[i + 1] === '*') {
        i++;
        if (glob[i + 1] === '/') { i++; re += '(?:.*/)?'; } else re += '.*';
      } else re += '[^/]*';
    } else if (c === '?') re += '[^/]';
    else re += c.replace(/[.+^${}()|[\]\\]/g, '\\$&');
  }
  return new RegExp(`^${re}$`);
}
export const matchesAny = (path: string, globs: string[]) => globs.some((g) => globToRegExp(g).test(path));

/** Old and new path of every file in a git diff; null when any header does not parse (quoted or ambiguous). */
export function diffPaths(diff: string): string[] | null {
  const out: string[] = [];
  for (const raw of diff.split('\n')) {
    if (!raw.startsWith('diff --git ')) continue;
    const rest = raw.slice('diff --git '.length).replace(/\r$/, '');
    // ponytail: git's C-quoted form ("a/...") is not decoded; such a CR fails closed to guardrail.
    if (rest.includes('"') || !rest.startsWith('a/')) return null;
    const cuts = [...rest.matchAll(/ b\//g)].map((m) => m.index!);
    const cut = cuts.length === 1 ? cuts[0] : cuts.find((i) => rest.slice(2, i) === rest.slice(i + 3));
    if (cut === undefined) return null;
    out.push(rest.slice(2, cut), rest.slice(cut + 3));
  }
  return out;
}


const redact = (s: string, max = 120) =>
  String(s ?? '').replace(/[\x00-\x1f]/g, ' ').replace(/\b[A-Za-z0-9_+/=-]{32,}\b/g, '[redacted]').slice(0, max);

/**
 * Files a Signal once: an open Signal with the same source and title (case and spaces aside) gets the new body as a comment; else a
 * Signal is created at Signals with the `signal` label. The source, the optional environment and severity (a priority) go through
 * the board's fields. Source and title are the dedupe key. Text is redacted.
 */
export async function signal(d: Deps, source: string, title: string, body = '', opts: { env?: string; severity?: string } = {}) {
  if (!/^[a-z][a-z0-9-]*$/.test(source)) throw new UsageError('signal: --source is a lower-case word (a-z, 0-9, -)');
  const t = redact(title, 200).trim();
  if (!t) throw new UsageError('signal: --title is empty');
  if (opts.severity !== undefined && !d.binding.priorities.includes(opts.severity)) throw new UsageError(`signal: --severity is one of ${d.binding.priorities.join(', ')}`);
  const text = String(body ?? '').split('\n').map((l) => redact(l, 500)).join('\n').slice(0, 4000);
  const key = (s: string) => s.toLowerCase().replace(/\s+/g, ' ').trim();
  const label = (d.binding.board.labels as { signal?: string }).signal ?? 'signal';
  // ponytail: GitHub lists a new issue a few seconds late, so the same Signal filed twice inside that window makes two issues.
  // Real sources repeat minutes apart; add a second look after the create only if a burst source appears.
  const open = (await d.board.list({ label })).find((x) => key(x.title) === key(t) && (x.fields.source ?? source) === source && !d.binding.board.done_statuses.includes(x.status));
  if (open) {
    await d.board.comment(open.id, text || t);
    return { created: false, id: open.id, commented: true };
  }
  const item = await d.board.create({ title: t, body: text, status: 'Signals', labels: [label] });
  await d.board.set(item.id, 'source', source);
  if (opts.env) await d.board.set(item.id, 'env', opts.env);
  if (opts.severity) await d.board.set(item.id, 'priority', opts.severity);
  return { created: true, id: item.id };
}


/** Every markdown file under `dir`, as paths relative to `dir`. */
const mdFiles = (dir: string): string[] =>
  readdirSync(dir, { withFileTypes: true }).flatMap((e) => (e.isDirectory() ? mdFiles(join(dir, e.name)).map((f) => `${e.name}/${f}`) : e.name.endsWith('.md') ? [e.name] : []));

/** The verbs of each group that has them, from the CLI's own tables. A group with no verb (init, dispatch ...) is absent. */
export function cliVerbs(): Record<string, Set<string>> {
  const out: Record<string, Set<string>> = { board: new Set(Object.keys(BOARD_VERBS)), forge: new Set(Object.keys(FORGE_VERBS)), vcs: new Set(Object.keys(VCS_VERBS)) };
  for (const g of ['gate', 'ledger', 'bench']) out[g] = new Set(GROUPS[g][2].split(':')[0].split(/\s+/).filter((w) => /^[a-z][a-z-]*$/.test(w)));
  return out;
}

/** The flags a verb of a CLI group takes, when the group's tables say; undefined for a group the check does not know. */
export function cliFlags(group: string, verb: string): Set<string> | undefined {
  const table = { board: BOARD_VERBS, forge: FORGE_VERBS, vcs: VCS_VERBS }[group];
  if (table) { const v = table[verb]; return new Set([...(v?.value ?? []), ...(v?.bool ?? [])]); }
  if (group === 'ledger') return new Set(Object.keys(LEDGER_OPTIONS));
  if (group === 'bench') return new Set(Object.keys(BENCH_OPTIONS));
  if (group === 'dispatch') return new Set(DISPATCH_FLAGS);
  return undefined;
}

/**
 * Every call of the CLI a skill file names in a code span: `agentic-sdlc board move <id> ...` or the short `board move <id> ...`
 * (a span may wrap over lines). `verb` is the verb, or the step id for `dispatch`; `rest` the words after it; `line` the 1-based line.
 */
export function cliCalls(text: string): { group: string; verb: string; rest: string; line: number }[] {
  const out: { group: string; verb: string; rest: string; line: number }[] = [];
  const re = /`(?:agentic-sdlc\s+)?(board|forge|vcs|gate|ledger|bench|dispatch)\s+([a-z][a-z0-9-]*(?:\/[a-z][a-z0-9-]*)?)([^`]*)`/g;
  for (const m of text.matchAll(re)) out.push({ group: m[1], verb: m[2], rest: m[3], line: text.slice(0, m.index).split('\n').length });
  return out;
}

/**
 * A skill pack in `dir`: the loader's problems (frontmatter, steps and their files), links between skill files, forbidden
 * content (FORBIDDEN in skills.ts), every CLI call a skill file names (the verb exists, each `--flag` is one of its verb's,
 * a `dispatch` names a step). `rel` is the folder file names in messages are relative to.
 */
export function skillPackCheck(dir: string, rel: string): { errors: string[]; warnings: string[]; pack: ReturnType<typeof readSkills> } {
  const pack = readSkills(dir);
  const errors = [...pack.errors], warnings = [...pack.warnings];
  const verbs = cliVerbs();
  const ids = new Set(pack.steps.map((x) => x.id));
  for (const sk of pack.skills) for (const f of mdFiles(sk.dir)) {
    const file = join(sk.dir, f), name = `${sk.name}/${f}`;
    const text = readFileSync(file, 'utf8');
    const at = (line: number) => `${relative(rel, file).replaceAll('\\', '/')}:${line}`;
    for (const m of text.matchAll(/\]\(([^)\s]+)\)/g)) {
      const link = m[1].split('#')[0];
      if (!link || /^[a-z][a-z0-9+.-]*:/i.test(link)) continue;
      if (!existsSync(resolve(dirname(file), link))) errors.push(`${f === 'SKILL.md' ? sk.name : name}: broken link ${m[1]}`);
    }
    for (const h of forbiddenHits(text)) errors.push(`${at(h.line)}: forbidden '${h.match}' (${h.reason})`);
    for (const c of cliCalls(text)) {
      if (c.group === 'dispatch') {
        if (!ids.has(c.verb)) errors.push(`${at(c.line)}: 'dispatch ${c.verb}' is not a step id (${[...ids].join(' ')})`);
      } else if (!verbs[c.group].has(c.verb)) { errors.push(`${at(c.line)}: '${c.group} ${c.verb}' is not a verb (${c.group}: ${[...verbs[c.group]].join(' ')})`); continue; }
      const known = cliFlags(c.group, c.verb);
      if (known) for (const m of c.rest.matchAll(/(?<![\w-])--([a-z][a-z-]*)/g))
        if (!known.has(m[1])) errors.push(`${at(c.line)}: '--${m[1]}' is not a flag of '${c.group} ${c.verb}' (${[...known].map((k) => `--${k}`).join(' ') || 'none'})`);
    }
  }
  return { errors, warnings, pack };
}

/**
 * The installed skill pack (`.agents/skills`, checked by `skillPackCheck`) and the scorers' `applies_to`.
 * A top-level tier still passes, with a warning.
 */
export function skillRegression(root: string): { errors: string[]; warnings: string[] } {
  const dir = join(root, '.agents', 'skills');
  if (!existsSync(dir)) return { errors: [`${dir} does not exist`], warnings: [] };
  const { errors, warnings, pack } = skillPackCheck(dir, root);
  const sdir = join(root, '.agents', 'scorers');
  const targets = scorerTargets(pack);
  if (existsSync(sdir)) for (const f of readdirSync(sdir).filter((n) => n.endsWith('.md'))) errors.push(...scorerErrors(f, readFileSync(join(sdir, f), 'utf8'), targets));
  return { errors, warnings };
}

/** A scorer file's frontmatter: name, applies_to (list or "*"), scale. */
function scorerErrors(f: string, text: string, targets: Set<string>): string[] {
  let fm: any;
  try { fm = parse(/^---\r?\n([\s\S]*?)\r?\n---/.exec(text)?.[1] ?? ''); } catch { return [`scorers/${f}: frontmatter is not YAML`]; }
  if (!fm || typeof fm !== 'object') return [`scorers/${f}: no frontmatter`];
  const errors: string[] = [];
  if (typeof fm.name !== 'string' || !fm.name) errors.push(`scorers/${f}: frontmatter name missing`);
  const at = fm.applies_to;
  if (at !== '*' && !(Array.isArray(at) && at.length && at.every((s: unknown) => typeof s === 'string' && s))) errors.push(`scorers/${f}: applies_to must be "*" or a list of step ids or skills`);
  else if (Array.isArray(at)) for (const t of at) if (!targets.has(t)) errors.push(`scorers/${f}: applies_to '${t}' names no step or skill (steps: ${[...targets].join(', ')})`);
  if (!['pass-fail', '0-4'].includes(fm.scale)) errors.push(`scorers/${f}: scale ${fm.scale} invalid`);
  return errors;
}


/** The gates' dependencies from the binding: the ports and a git ancestry read. */
export function depsOf(base: Omit<AdapterContext, 'options'>): Deps {
  const ctxOf = (options: Record<string, unknown>): AdapterContext => ({ ...base, options });
  const b = base.binding;
  const d: Deps = {
    binding: b, root: base.root,
    board: createBoard(ctxOf(b.board.options)), forge: createForge(ctxOf(b.forge.options)), vcs: createVcs(ctxOf(b.vcs.options ?? {})),
  };
  const git = (args: string[]) => base.exec('git', args, { cwd: base.root });
  d.isAncestor = (x, y) => {
    try { git(['merge-base', '--is-ancestor', x, y]); return true; } catch (e) { return (e as { status?: number }).status === 1 ? false : undefined; }
  };
  return d;
}

export const cli: PortCli = (argv, base) =>
  guard(async () => {
    const [gate, ...rest] = argv;
    const a = parseArgs(rest, []);
    switch (gate) {
      case 'evidence': {
        const sha = a.need('sha');
        const kinds = base.binding.product.evidence ?? [];
        if (!kinds.length) return { ok: true, kinds, reason: 'product.evidence is empty' };
        const cmd = base.binding.commands?.evidence_check;
        if (!cmd) throw new Error('product.evidence is set but commands.evidence_check is unset');
        shell(base.exec, fill(cmd, { sha }), base.root);
        return { ok: true, kinds, sha };
      }
      case 'signal': return signal(depsOf(base), a.need('source'), a.need('title'), a.get('body'), { env: a.get('env'), severity: a.get('severity') });
      default: throw new UsageError(`unknown gate: ${gate ?? ''}`);
    }
  });
