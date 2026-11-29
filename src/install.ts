// init / uninstall / validate / doctor. init writes only the binding; the skills, agents, hooks and MCP server come from the plugin.
import { execFileSync } from 'node:child_process';
import { existsSync, mkdirSync, readFileSync, readdirSync, rmSync, rmdirSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { parse, parseDocument } from 'yaml';
import { BINDING_PATH, bindingWarnings, loadBinding, unresolved, validateBinding } from './binding.ts';
import { createBoard } from './board/index.ts';
import { createForge } from './forge/index.ts';
import { createVcs } from './vcs/index.ts';
import type { Binding, PortCli } from './ports.ts';
import { lfSha } from './pristine.ts';
import { packageRoot, readSkills, scorerTargets, skillsDir } from './skills.ts';

export { packageRoot };

const START = '<!-- agentic-sdlc:start -->';
const END = '<!-- agentic-sdlc:end -->';
const INSTALL_LOCK = '.agents/install.lock.json';
/** The install lock key recording that init added the `@AGENTS.md` line to CLAUDE.md (any value). */
const CLAUDE_IMPORT = 'CLAUDE.md#@AGENTS.md';

/** Binding keys (top level and second level) that the template sets and this binding does not. */
export function missingBindingKeys(template: string, binding: string): string[] {
  const t = parse(template), b = parse(binding);
  const isMap = (x: unknown): x is Record<string, unknown> => !!x && typeof x === 'object' && !Array.isArray(x);
  if (!isMap(t) || !isMap(b)) return [];
  const out: string[] = [];
  for (const [k, v] of Object.entries(t)) {
    if (!(k in b)) out.push(k);
    else if (k === 'paths') continue;
    else if (isMap(v) && isMap(b[k])) for (const k2 of Object.keys(v)) if (!(k2 in (b[k] as object))) out.push(`${k}.${k2}`);
  }
  return out;
}
/** The template's binding keys the project's binding does not set; none when the package has no template to compare with. */
export function missingKeys(root: string): string[] {
  try { return missingBindingKeys(readFileSync(join(packageRoot(), 'templates/binding.yml'), 'utf8'), readFileSync(join(root, BINDING_PATH), 'utf8')); } catch { return []; }
}
const missingKeysLine = (keys: string[]) => keys.length ? `info: binding keys in the template that this binding does not set: ${keys.join(', ')}` : undefined;

/** owner/name of a GitHub origin remote, or undefined. */
function originRepo(root: string): string | undefined {
  try {
    const url = execFileSync('git', ['remote', 'get-url', 'origin'], { cwd: root, encoding: 'utf8', stdio: ['ignore', 'pipe', 'ignore'] }).trim();
    return /github\.com[:/]([^/]+\/[^/]+?)(?:\.git)?$/.exec(url)?.[1];
  } catch { return undefined; }
}

/** The branch origin/HEAD names (the remote's default branch), or undefined. */
function originHead(root: string): string | undefined {
  try {
    return execFileSync('git', ['symbolic-ref', '--short', 'refs/remotes/origin/HEAD'], { cwd: root, encoding: 'utf8', stdio: ['ignore', 'pipe', 'ignore'] }).trim().replace(/^origin\//, '') || undefined;
  } catch { return undefined; }
}

/** Write `.agents/binding.yml` from the template, filled from the git origin. Never overwrites an existing one. */
function init(root: string, argv: string[], log: string[]) {
  if (argv.length) throw new Error(`init takes no arguments (got '${argv[0]}'); it writes ${BINDING_PATH} and nothing else`);
  const template = join(packageRoot(), 'templates/binding.yml');
  if (!existsSync(template)) throw new Error(`package is missing templates/binding.yml (looked in ${packageRoot()})`);
  const bindingFile = join(root, BINDING_PATH);
  if (existsSync(bindingFile)) log.push(`kept ${BINDING_PATH}`);
  else {
    const doc = parseDocument(readFileSync(template, 'utf8'));
    doc.setIn(['board', 'adapter'], 'github-issues');
    doc.setIn(['forge', 'adapter'], 'github');
    doc.setIn(['vcs', 'adapter'], 'git');
    const repo = originRepo(root);
    if (repo) {
      doc.setIn(['forge', 'options', 'repo'], repo);
      doc.setIn(['board', 'options', 'repo'], repo);
      log.push(`set the repo ${repo} from git remote origin`);
    }
    const trunk = originHead(root);
    if (trunk) doc.setIn(['vcs', 'trunk'], trunk);
    // A paths file key whose file is not in the project is left out: the skills then read nothing there.
    const paths = doc.get('paths') as any; // eslint-disable-line @typescript-eslint/no-explicit-any
    for (const it of [...(paths?.items ?? [])]) {
      const k = String(it.key?.value ?? it.key), v = it.value?.toJSON?.() ?? it.value?.value;
      if (['lane_areas', 'no_proof', 'importance_doc'].includes(k)) continue;
      const kept = [v].flat().filter((f: unknown) => typeof f === 'string' && existsSync(join(root, f)));
      if (!kept.length) paths.delete(k);
      else if (Array.isArray(v) && kept.length < v.length) paths.set(k, kept);
    }
    mkdirSync(dirname(bindingFile), { recursive: true });
    writeFileSync(bindingFile, doc.toString({ lineWidth: 0, flowCollectionPadding: false }));
    log.push(`wrote ${BINDING_PATH}`);
  }
  const missing = missingKeysLine(missingBindingKeys(readFileSync(template, 'utf8'), readFileSync(bindingFile, 'utf8')));
  if (missing) log.push(missing);
  const open = unresolved(parse(readFileSync(bindingFile, 'utf8')));
  if (open.length) log.push(`${open.length} binding value${open.length === 1 ? ' is' : 's are'} unresolved (${open.map((u) => u.key).join(', ')}); the setup skill resolves them`);
  log.push('next: in Claude Code, install the plugin (/plugin marketplace add dmitriywind/agentic-sdlc, then /plugin install agentic-sdlc@agentic-sdlc) and run /agentic-sdlc:setup');
}

/** Remove the folders above `rel` while they are empty, never the root itself. */
function pruneEmpty(root: string, rel: string) {
  for (let d = dirname(join(root, rel)); d.length > root.length && existsSync(d) && !readdirSync(d).length; d = dirname(d)) rmdirSync(d);
}

/** A hook entry an older init merged into .claude/settings.json runs a script under ${CLAUDE_PROJECT_DIR}/.agents/hooks/. */
const isFactoryHook = (e: any) => JSON.stringify(e?.hooks ?? []).includes('${CLAUDE_PROJECT_DIR}/.agents/hooks/'); // eslint-disable-line @typescript-eslint/no-explicit-any

/**
 * Undo what an earlier init installed. A file of the install lock still at its recorded hash is removed; an edited one is
 * kept. The AGENTS.md block, the CLAUDE.md import and the .claude/settings.json hook entries go (`edited` lists the files
 * rewritten), then the lock. The binding stays.
 */
export function uninstall(root: string) {
  const removed: string[] = [], kept: string[] = [], edited: string[] = [];
  const lockFile = join(root, INSTALL_LOCK);
  const lock: Record<string, string> = existsSync(lockFile) ? JSON.parse(readFileSync(lockFile, 'utf8')) : {};
  for (const [rel, hash] of Object.entries(lock)) {
    if (rel === CLAUDE_IMPORT) continue; // a marker, not a file
    const file = join(root, rel);
    if (!existsSync(file)) continue;
    if (lfSha(readFileSync(file)) !== hash) { kept.push(rel); continue; }
    rmSync(file);
    removed.push(rel);
    pruneEmpty(root, rel);
  }
  /** Rewrite a text file with `next`, or remove it when nothing is left. */
  const rewrite = (rel: string, next: (text: string) => string) => {
    const file = join(root, rel);
    if (!existsSync(file)) return;
    const cur = readFileSync(file, 'utf8'), out = next(cur);
    if (out === cur) return;
    if (out.trim()) { writeFileSync(file, out); edited.push(rel); } else { rmSync(file); removed.push(rel); pruneEmpty(root, rel); }
  };
  rewrite('AGENTS.md', (t) => {
    const s = t.indexOf(START), e = t.indexOf(END);
    return s >= 0 && e > s ? (t.slice(0, s) + t.slice(e + END.length)).replace(/\n{3,}/g, '\n\n').replace(/^\n+/, '').replace(/\n+$/, '\n') : t;
  });
  // The `@AGENTS.md` line goes only when the lock says init added it; one the adopter wrote stays and is reported under `kept`.
  if (lock[CLAUDE_IMPORT]) rewrite('CLAUDE.md', (t) => t.replace(/^@AGENTS\.md[ \t]*\r?\n?/m, '').replace(/\n{3,}/g, '\n\n').replace(/^\n+/, '').replace(/\n+$/, '\n'));
  else if (existsSync(join(root, 'CLAUDE.md')) && /^@AGENTS\.md[ \t]*$/m.test(readFileSync(join(root, 'CLAUDE.md'), 'utf8'))) kept.push('CLAUDE.md');
  rewrite('.claude/settings.json', (t) => {
    const doc = JSON.parse(t || '{}');
    for (const [event, entries] of Object.entries<any[]>(doc.hooks ?? {})) { // eslint-disable-line @typescript-eslint/no-explicit-any
      const left = entries.filter((x) => !isFactoryHook(x));
      if (left.length) doc.hooks[event] = left; else delete doc.hooks[event];
    }
    if (doc.hooks && !Object.keys(doc.hooks).length) delete doc.hooks;
    return Object.keys(doc).length ? JSON.stringify(doc, null, 2) + '\n' : '';
  });
  // The launcher's MCP entry an older init registered, and the lines it added to .agents/.gitignore.
  rewrite('.mcp.json', (t) => {
    const doc = JSON.parse(t || '{}');
    if (doc.mcpServers) { delete doc.mcpServers['agentic-sdlc']; if (!Object.keys(doc.mcpServers).length) delete doc.mcpServers; }
    return Object.keys(doc).length ? JSON.stringify(doc, null, 2) + '\n' : '';
  });
  rewrite('.agents/.gitignore', (t) => t.split(/\r?\n/).filter((l) => !['.cli/', 'work/', '!bin/'].includes(l.trim())).join('\n').replace(/\s+$/, '\n'));
  // The launcher's MCP entry an older init registered, and the lines it added to .agents/.gitignore.
  rewrite('.mcp.json', (t) => {
    const doc = JSON.parse(t || '{}');
    if (doc.mcpServers) { delete doc.mcpServers['agentic-sdlc']; if (!Object.keys(doc.mcpServers).length) delete doc.mcpServers; }
    return Object.keys(doc).length ? JSON.stringify(doc, null, 2) + '\n' : '';
  });
  rewrite('.agents/.gitignore', (t) => t.split(/\r?\n/).filter((l) => !['.cli/', 'work/', '!bin/'].includes(l.trim())).join('\n').replace(/\s+$/, '\n'));
  if (existsSync(lockFile)) { rmSync(lockFile); pruneEmpty(root, INSTALL_LOCK); }
  return { removed, kept, edited };
}

/** Binding problems plus skill problems (the loader's, on the package's own skills); skill warnings go into `warnings`. */
export function validate(root: string, warnings: string[] = []): string[] {
  const problems: string[] = [];
  let binding: any; // eslint-disable-line @typescript-eslint/no-explicit-any
  try { binding = loadBinding(root); problems.push(...validateBinding(binding)); } catch (e) { problems.push((e as Error).message); }
  const pack = readSkills(skillsDir());
  problems.push(...pack.errors.map((m) => `skill ${m}`));
  warnings.push(...pack.warnings.map((m) => `skill ${m}`));
  // An executors key names a step or a skill (or default).
  const targets = scorerTargets(pack);
  for (const k of Object.keys(binding?.executors ?? {})) {
    if (k === 'default' || targets.has(k)) continue;
    warnings.push(`executors.${k} names no step or skill, so no dispatch uses it`);
  }
  return problems;
}

/** Env var names the binding gives under any `*_env` key: their values are secrets whatever the name says. */
const envNames = (x: unknown, out: string[] = []): string[] => {
  if (x && typeof x === 'object')
    for (const [k, v] of Object.entries(x)) { if (/_env$/.test(k) && typeof v === 'string') out.push(v); else envNames(v, out); }
  return out;
};
export const redact = (msg: string, env: NodeJS.ProcessEnv, named: string[] = []) => {
  for (const [k, v] of Object.entries(env)) if (v && v.length >= 8 && (named.includes(k) || /TOKEN|KEY|SECRET|PASS|AUTH|PAT$/i.test(k))) msg = msg.replaceAll(v, '***');
  return msg;
};
/** A failed command's message is "Command failed: <cmd>" then its stderr: keep the first stderr line, which says why. */
const firstLines = (msg: string) => {
  const [head, ...more] = msg.split('\n').map((l) => l.trim()).filter(Boolean);
  return more.length && /^Command failed/.test(head) ? `${head} (${more[0]})` : head ?? '';
};

/** One line for a failed doctor probe: why it failed, with no secret in it. */
export const probeFailure = (msg: string, env: NodeJS.ProcessEnv, binding: unknown) => firstLines(redact(msg, env, envNames(binding)));

/** Trunk rules: the product's ruleset requires status checks. */
export function trunkProtection(b: any, ctx: any): string[] { // eslint-disable-line @typescript-eslint/no-explicit-any
  const repo = b.forge.options?.repo;
  if (!repo) return ['trunk protection: check manually'];
  const open = `warn: trunk protection: ${b.vcs.trunk} has no enforced ruleset or branch protection, so nothing blocks a merge of a red change (a private repo on GitHub Free cannot enforce one)`;
  let rules: any[]; // eslint-disable-line @typescript-eslint/no-explicit-any
  try { rules = JSON.parse(ctx.exec('gh', ['api', `repos/${repo}/rules/branches/${b.vcs.trunk}`])); }
  catch (e) {
    if (/Upgrade to GitHub Pro/.test((e as Error).message)) return [open];
    return ['trunk protection: check manually (cannot read the trunk rules)'];
  }
  if (!rules.length) {
    let classic = false;
    try { classic = ctx.exec('gh', ['api', `repos/${repo}/branches/${b.vcs.trunk}`, '--jq', '.protected']).trim() === 'true'; } catch { /* read as unprotected */ }
    return classic ? ['trunk protection: classic branch protection is on; check its required checks manually'] : [open];
  }
  const checks = rules.filter((r) => r.type === 'required_status_checks').flatMap((r) => r.parameters?.required_status_checks ?? []);
  return checks.length ? ['ok   trunk protection: required checks block merge'] : ['fail trunk protection: no required status checks'];
}

/** The six labels by the binding's names (spec defaults where the binding names none). */
export function labelNames(b: any): string[] { // eslint-disable-line @typescript-eslint/no-explicit-any
  const l = b.board?.labels ?? {};
  return [l.signal ?? 'signal', l.idea ?? 'idea', l.human ?? 'needs-you', b.forge?.approval_label || 'approved', l.rework ?? 'rework', l.release ?? 'release'];
}

/** What only the owner can do (spec, Setup); doctor prints them, the setup skill walks through them. */
export const OWNER_TODOS = [
  'install the Claude GitHub App on the repo',
  'install the agentic-sdlc plugin on claude.ai and create the cloud environment the four tasks run in',
  'protect the trunk with a ruleset that requires the product CI checks',
  'make CI skip draft pull requests (optional)',
  'deploy to the GitHub environments named in product.environments (staging on every merge to the trunk)',
  'run e2e/smoke tests after the staging deploy',
  'deploy production when a release/* branch is pushed',
  'have monitoring open issues labeled signal',
];

/** Each paths.* file key (not a glob key) whose file is missing from the project root: the skills read nothing there. */
export function pathWarnings(root: string, b: Binding): string[] {
  const paths = ((b as any)?.paths ?? {}) as Record<string, unknown>; // eslint-disable-line @typescript-eslint/no-explicit-any
  return Object.entries(paths)
    .filter(([k, v]) => !['lane_areas', 'no_proof'].includes(k) && typeof v === 'string' && v && !existsSync(join(root, v)))
    .map(([k, v]) => `paths.${k} names ${v}, which does not exist in the project; the skills will read nothing there`);
}

/** Called with the group name as the first element: init | uninstall | validate | doctor. */
export const cli: PortCli = async (argv, ctx) => {
  const [verb, ...rest] = argv;
  const out = (s: string) => console.log(s);
  try {
    if (verb === 'init') {
      const log: string[] = [];
      init(ctx.root, rest, log);
      log.forEach(out);
      return 0;
    }
    if (verb === 'uninstall') {
      if (rest.length) { console.error('usage: agentic-sdlc uninstall'); return 2; }
      out(JSON.stringify(uninstall(ctx.root), null, 2));
      return 0;
    }
    if (verb === 'validate' || verb === 'doctor') {
      const json = rest[0] === '--json' && verb === 'validate';
      if (rest.length && !json) { console.error(`usage: agentic-sdlc ${verb}${verb === 'validate' ? ' [--json]' : ''}`); return 2; }
      const warnings: string[] = [];
      const problems = validate(ctx.root, warnings);
      try { { const lb = loadBinding(ctx.root); warnings.push(...bindingWarnings(lb), ...pathWarnings(ctx.root, lb)); } } catch { /* reported as a problem */ }
      if (json) {
        // One machine-readable call for the setup skill: what is wrong, what is doubtful, what init could not know.
        let open: { key: string; hint: string }[] = [];
        try { open = unresolved(loadBinding(ctx.root)); } catch { /* no binding: a problem */ }
        out(JSON.stringify({ ok: !problems.length, problems: problems.filter((p) => !/ is unresolved: /.test(p)), warnings, unresolved: open, missing: missingKeys(ctx.root) }, null, 2));
        return problems.length ? 1 : 0;
      }
      problems.forEach((p) => console.error(`problem: ${p}`));
      warnings.forEach((m) => console.error(`warn: ${m}`));
      const info = missingKeysLine(missingKeys(ctx.root));
      if (info) out(info);
      if (problems.length) return 1;
      out('validate: ok');
      if (verb === 'validate') return 0;
      const binding = loadBinding(ctx.root);
      const c = { ...ctx, binding };
      const board = createBoard({ ...c, options: binding.board.options });
      const probes: [string, () => Promise<unknown>][] = [
        ['board.list', () => board.list()],
        ['forge.list', () => createForge({ ...c, options: binding.forge.options }).list({ checks: true, limit: 1 })],
        ['vcs.head', () => createVcs({ ...c, options: binding.vcs.options ?? {} }).head()],
        ...labelNames(binding).map((l): [string, () => Promise<unknown>] => [`label ${l}`, async () => {
          if (!board.labels) return board.list({ label: l, state: 'all' });
          if (!(await board.labels()).some((x) => x.toLowerCase() === l.toLowerCase())) throw new Error(`the board has no label '${l}': run board bootstrap`);
        }]),
        ['heartbeat ticket', () => board.get(String(binding.heartbeat.ticket))],
      ];
      let bad = 0;
      trunkProtection(binding, ctx).forEach((l) => { out(l); if (l.startsWith('fail')) bad++; });
      for (const [name, run] of probes) {
        try { await run(); out(`ok   ${name}`); }
        catch (e) {
          bad++; out(`fail ${name}: ${probeFailure((e as Error).message, ctx.env, binding)}`);
        }
      }
      OWNER_TODOS.forEach((t) => out(`todo: ${t}`));
      return bad ? 1 : 0;
    }
    console.error('usage: agentic-sdlc init | uninstall | validate [--json] | doctor');
    return 2;
  } catch (e) {
    console.error(redact((e as Error).message, ctx.env));
    return 1;
  }
};
