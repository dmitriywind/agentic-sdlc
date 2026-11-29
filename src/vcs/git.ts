import { existsSync } from 'node:fs';
import { join } from 'node:path';
import { isChangeLine, type AdapterContext, type Vcs } from '../ports.ts';

export function git(ctx: AdapterContext): Vcs {
  const { trunk, release_prefix } = ctx.binding.vcs;
  const g = (...a: string[]) => ctx.exec('git', a, { cwd: ctx.root }).trim();
  // A rev, tag name or path reaches git argv: never an option.
  const plain = (what: string, v: string) => {
    if (typeof v !== 'string' || !v || v.startsWith('-')) throw new Error(`vcs: ${what} not allowed: ${v}`);
    return v;
  };
  // A change line name reaches git argv and a path under .agents/work: no option, no path escape.
  const safeName = (name: string) => {
    if (!name || name.startsWith('-') || name.includes('..') || /[\s\\~^:?*[]/.test(name)) throw new Error(`change line name not allowed: ${name}`);
    g('check-ref-format', '--branch', name);
  };
  return {
    async start(name) {
      safeName(name);
      if (!isChangeLine(ctx.binding, name)) throw new Error(`vcs start: name not allowed: ${name} does not fit vcs.change_pattern (${ctx.binding.vcs.change_pattern}): pass the full name`);
      g('fetch', 'origin', trunk);
      const workdir = join(ctx.root, '.agents', 'work', name);
      // Only a missing remote branch means 'start from trunk'; a network or auth error is not.
      const fetchBranch = () => {
        try { g('fetch', 'origin', name); return true; } catch (e) {
          if (/couldn't find remote ref|could not find remote ref/i.test(String((e as Error).message) + String((e as { stderr?: unknown }).stderr ?? ''))) return false;
          throw e;
        }
      };
      // Reuse: take remote commits; a non-fast-forward keeps local work and the later push reports it.
      const catchUp = () => {
        if (!fetchBranch()) return;
        try { ctx.exec('git', ['merge', '--ff-only', `origin/${name}`], { cwd: workdir }); } catch { /* diverged */ }
      };
      if (existsSync(workdir)) { catchUp(); return { workdir, ref: name }; }
      g('worktree', 'prune');
      const has = (ref: string) => { try { g('rev-parse', '--verify', '--quiet', ref); return true; } catch { return false; } };
      if (has(`refs/heads/${name}`)) { g('worktree', 'add', workdir, name); catchUp(); }
      else {
        const remote = fetchBranch();
        if (remote) g('worktree', 'add', '-b', name, workdir, `origin/${name}`);
        else g('worktree', 'add', '-b', name, workdir, `origin/${trunk}`);
      }
      return { workdir, ref: name };
    },
    async head() { return { ref: g('rev-parse', '--abbrev-ref', 'HEAD'), sha: g('rev-parse', 'HEAD') }; },
    async push() {
      const ref = g('rev-parse', '--abbrev-ref', 'HEAD');
      // Delivery to the trunk goes through a CR; the ruleset is not on every forge.
      if (ref === trunk || ref === 'HEAD') throw new Error(`vcs push: refusing to push ${ref === 'HEAD' ? 'a detached HEAD' : `the trunk '${trunk}'`}: start a change line`);
      g('push', '-u', 'origin', ref);
      return { ref, sha: g('rev-parse', 'HEAD') };
    },
    async cut(rev, release) {
      plain('revision', rev); plain('release', release);
      const ref = `refs/heads/${release_prefix}${release}`;
      g('push', 'origin', `${rev}:${ref}`);
      return { ref };
    },
    async tags(prefix) {
      const out = g('tag', '--sort=-creatordate', '--format=%(refname:short) %(*objectname) %(objectname)', '-l', `${prefix ?? ''}*`);
      return out.split('\n').filter(Boolean).map((l) => { const [name, a, b] = l.split(' '); return { name, sha: a || b }; });
    },
  };
}
