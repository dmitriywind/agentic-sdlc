// agentic-sdlc dispatch <skill>[/<step>] [--ticket <id>] [--cr <n>] (at least one) [--run <id>]: start the step.
import { createBoard } from './board/index.ts';
import type { Binding, Board, Limits, PortCli } from './ports.ts';
import { limitsOf, ownersFor } from './ports.ts';
import { isMarked, matches, stamp } from './comments.ts';
import { findStep, readSkills, skillOf, skillsDir } from './skills.ts';

/** The caps as one sentence for a task text, empty when none is set. */
export const limitsText = (l: Limits = {}): string => {
  const parts = [l.max_turns && `${l.max_turns} turns`, l.max_tokens && `${l.max_tokens} tokens`, l.max_minutes && `${l.max_minutes} minutes`].filter(Boolean);
  return parts.length ? ` Limits for this run: at most ${parts.join(', ')}; stop at the first one you reach.` : '';
};
/** The model: the step's `executors` entry (id, or tier), else the step's own tier. */
export function modelFor(b: Binding, id: string, skillTier?: string): string | undefined {
  const ex = b.executors?.[id] ?? b.executors?.[skillOf(id)] ?? b.executors?.default ?? {};
  const tier = ex.model?.tier ?? skillTier;
  return ex.model?.id ?? (tier ? (b.models as Record<string, string> | undefined)?.[tier] : undefined);
}

/** The caps of a step: `executors.<skill>/<step>`, then `executors.<skill>`, each key falling back to `executors.default`. */
export function stepLimits(b: Binding, id: string): Limits {
  return limitsOf(b, b.executors?.[id] ?? b.executors?.[skillOf(id)] ?? {});
}

/** The flags `dispatch` takes. */
export const FLAGS = ['ticket', 'cr', 'run'];

export const cli: PortCli = async (argv, ctx) => {
  let onFail: (() => Promise<unknown>) | undefined;
  let sent = false;
  try {
    const f: Record<string, string> = {};
    const pos: string[] = [];
    const KNOWN = FLAGS;
    for (let i = 0; i < argv.length; i++) {
      if (!argv[i].startsWith('--')) { pos.push(argv[i]); continue; }
      const [name, inline] = argv[i].slice(2).split(/=(.*)/s, 2) as [string, string | undefined];
      if (!KNOWN.includes(name)) { console.error(`unknown flag --${name}`); return 2; }
      const v = inline ?? argv[++i];
      if (v === undefined || (inline === undefined && v.startsWith('--'))) { console.error(`--${name} needs a value`); return 2; }
      f[name] = v;
    }
    const [arg] = pos;
    const usage = 'usage: agentic-sdlc dispatch <skill>[/<step>] [--ticket <id>] [--cr <n>] (at least one; none for learn/propose, steward/staging and steward/production) [--run <id>]';
    if (!arg) { console.error(usage); return 2; }
    // The id names a step of the CLI's own pack: `<skill>/<step>`, or the skill alone when it has one step.
    const pack = readSkills(skillsDir());
    const step = findStep(pack, arg);
    if (!step) { console.error(`unknown step '${arg}'; ${pack.steps.length ? `valid ids: ${pack.steps.map((x) => x.id).join(', ')}` : 'the package holds no skills'}\n${usage}`); return 2; }
    const skill = step.id;
    // learn/propose and the staging and production stewards work on the factory or an environment, not a ticket: their marker lives on the heartbeat ticket. steward/pr works on a CR.
    if (!f.ticket && !f.cr && !['learn/propose', 'steward/staging', 'steward/production'].includes(skill)) { console.error(usage); return 2; }
    const ticket = f.ticket ?? '', cr = f.cr ?? '';
    const b = ctx.binding;
    const file = step.file.replaceAll('\\', '/'); // the CLI's own package, not the project
    const startedAt = new Date().toISOString();
    const run = f.run;

    // Idempotency: one marker comment per key on the ticket (a CR with no ticket or learn/propose has none:
    // the heartbeat ticket holds it). A marker by owners.bots younger than cycle.dedupe_minutes
    // means the same dispatch already started: a double fire. The next scheduled run is never skipped.
    // An event task claims per subject (this key); only the hourly cycle claims `dispatch sdlc`.
    let board: Board | undefined;
    const boardOf = () => (board ??= createBoard({ ...ctx, options: b.board.options }));
    const target = ticket || b.heartbeat?.ticket;
    const window = Number(b.cycle?.dedupe_minutes) || 0; // unset or 0: no check (the binding template sets 10)
    // The run's key (the done line's ref) is always given; the dispatch lock only runs with a dedupe window.
    let key = [ticket || cr || 'factory', skill, run].filter(Boolean).join('-');
    let locked = false;
    let isBot: ((c: { author?: string }) => boolean) | undefined;
    if (window > 0 && target) {
      let head = '';
      if (cr) {
        try {
          const { createForge } = await import('./forge/index.ts');
          head = (await createForge({ ...ctx, options: b.forge.options }).view(cr)).headSha;
        } catch { /* no head: the key still separates CR and skill */ }
      }
      key = [ticket || cr || 'factory', skill, run, head].filter(Boolean).join('-');
      locked = true;
      const trusted = ownersFor(b.owners, 'board').bots.map((a) => a.toLowerCase());
      const bot = isBot = (c: { author?: string }) => trusted.includes(String(c.author).toLowerCase());
      const all = (await boardOf().comments(target)).filter(bot);
      const mine = all.filter((c) => c.body.trimStart().startsWith(matches('dispatch', key))).sort((x, y) => Date.parse(y.createdAt) - Date.parse(x.createdAt))[0];
      const at = mine ? Date.parse(mine.createdAt) : NaN;
      // Finished: a later bot comment carrying the done line for the key (every dispatched run ends with one).
      // Other runs' comments never count. Timestamps may have whole seconds only, so a same-second comment counts.
      const later = (c: { id: string; createdAt: string }) => c.id !== mine?.id && Date.parse(c.createdAt) >= at;
      // A cycle's last act is its `kind: cycle` heartbeat (step 9), so that heartbeat ends the claim too: a cycle that
      // posted it but forgot the done line (found on the pilot) must not hold the lock until the time budget passes.
      const ends = (c: { body: string }) => c.body.includes(stamp('done', key)) || (skill === 'sdlc' && isMarked(c.body, 'heartbeat') && /"kind"\s*:\s*"cycle"/.test(c.body));
      const finished = mine && all.some((c) => later(c) && ends(c));
      // A cycle (`sdlc`) cannot outlive cycle.time_budget_minutes: a claim older than that is dead, whatever stall_minutes says.
      const stall = skill === 'sdlc' ? Number(b.cycle?.time_budget_minutes) || Number(b.stall_minutes) || 0 : Number(b.stall_minutes) || 0;
      const age = Number.isNaN(at) ? 0 : (Date.now() - at) / 60_000; // an unparseable time counts as just now: fail closed
      // A finished run never blocks: a re-run after it is a new run, not a double fire.
      if (mine && !finished && (age < window || age < stall)) {
        console.log(JSON.stringify({ skipped: true, key, since: mine.createdAt, comment: mine.id, reason: age < window ? 'double fire' : 'the previous run has not finished' }));
        return 0;
      }
    }
    /** Prints the start record; the marker was posted before the step started. */
    let marker: string | undefined;
    const done = async (kind: string, ref: string | null, extra: object = {}) => {
      console.log(JSON.stringify({ kind, ref, startedAt, ...(run ? { run } : {}), key, done: stamp('done', key), ...extra }));
      return 0;
    };
    const doneLine = stamp('done', key);
    // The cycle claims itself with `dispatch sdlc`: a marker only, never a run, and nothing else.
    if (skill === 'sdlc') {
      if (locked) await boardOf().comment(target!, `${stamp('dispatch', key)}\nagentic-sdlc: cycle claimed`);
      return await done('claim', null);
    }

    const skillTier = step.tier;
    const model = modelFor(b, skill, skillTier);
    const limits = stepLimits(b, skill);
    const hasLimits = Object.keys(limits).length > 0;
    const info = { model, ...(hasLimits ? { limits } : {}) };
    // Claim before start: a second fire sees the marker even while this step is still starting.
    if (locked) {
      marker = (await boardOf().comment(target!, `${stamp('dispatch', key)}\nagentic-sdlc: run step ${skill}${limitsText(limits)}; close with ${stamp('done', key)}`)).id;
      const k = key;
      // Two overlapping cycles can both pass the check above. Re-read: the earliest unfinished marker inside
      // the window owns the run, any later one stands down. Its own done line is not posted: it would end the owner's block.
      if (locked && isBot) {
        const all = (await boardOf().comments(target!)).filter(isBot);
        const markers = all.filter((c) => c.body.trimStart().startsWith(matches('dispatch', key)));
        const order = (x: { createdAt: string; id: string }, y: { createdAt: string; id: string }) =>
          (Date.parse(x.createdAt) - Date.parse(y.createdAt)) || String(x.id).localeCompare(String(y.id), undefined, { numeric: true });
        const me = markers.find((c) => c.id === marker);
        const owner = me && markers.find((c) => {
          const age = (Date.now() - Date.parse(c.createdAt)) / 60_000;
          const finished = all.some((d) => !markers.includes(d) && d.body.includes(stamp('done', key)) && Date.parse(d.createdAt) >= Date.parse(c.createdAt));
          return c !== me && order(c, me) < 0 && !finished && !(age >= window);
        });
        if (owner) {
          console.log(JSON.stringify({ skipped: true, key, since: owner.createdAt, comment: owner.id, reason: 'double fire' }));
          return 0;
        }
      }
      onFail = () => (sent ? Promise.resolve() : boardOf().comment(target!, `${stamp('done', k)}\nagentic-sdlc: ${skill} did not start`));
    }

    return await done('harness', null, { instruction: `load ${file} in a subagent at tier ${skillTier}${hasLimits ? `; ${limitsText(limits).trim()}` : ''}${doneLine ? `; the subagent puts the line ${doneLine} in its closing comment` : ''}; its dispatch key is ${key}${run ? `; its run id is ${run}` : ''}`, tier: skillTier, ...info });
  } catch (e) {
    if (onFail) await onFail().catch(() => undefined);
    console.error((e as Error).message);
    return 1;
  }
};
