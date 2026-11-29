import { ownersFor, type AdapterContext, type Forge, type PortCli } from '../ports.ts';
import { matches, parseKind, parseWritableKind, selectComments, stampBody } from '../comments.ts';
import { land, queue, verdict } from './flow.ts';
import { UsageError, bodyFile, guard, parseStrict, type VerbSpec } from './util.ts';
import { github } from './github.ts';

const adapters = { github };

export function createForge(ctx: AdapterContext): Forge {
  const make = adapters[ctx.binding.forge.adapter];
  if (!make) throw new Error(`unknown forge adapter: ${ctx.binding.forge.adapter}`);
  return make(ctx);
}

/** The flags each verb accepts; anything else is a usage error. */
export const VERBS: Record<string, VerbSpec> = {
  open: { value: ['source', 'title', 'body-file'], bool: ['draft'] },
  view: { value: ['sha'] },
  diff: {},
  list: { value: ['state', 'limit', 'since'], bool: ['checks'], num: ['limit'] },
  ready: {}, draft: {}, sync: {}, cut: {}, close: {},
  label: {},
  release: { value: ['target'] },
  deployments: { value: ['env', 'limit'], num: ['limit'] },
  comment: { value: ['body-file', 'kind', 'ref'] },
  comments: { value: ['last', 'marker', 'author', 'kind', 'ref'], bool: ['trusted'], num: ['last'] },
  verdict: { value: ['body-file'], bool: ['pass', 'fail'] },
  land: { value: ['wait'], num: ['wait'] },
  queue: {},
  approvals: {},
  runs: { value: ['ref', 'workflow'], bool: ['failed'] },
  run: {},
  whoami: {},
};

export const cli: PortCli = (argv, ctx) =>
  guard(async () => {
    const [verb, ...rest] = argv;
    if (!verb || !Object.hasOwn(VERBS, verb)) throw new UsageError(`unknown forge verb: ${verb ?? ''}`);
    const a = parseStrict('forge', verb, rest, VERBS[verb]);
    const f = createForge({ ...ctx, options: ctx.binding.forge.options });
    const n = () => {
      if (!a.pos[0]) throw new UsageError(`forge ${verb}: argument is required`);
      return a.pos[0];
    };
    const body = () => bodyFile(a);
    switch (verb) {
      case 'open': return f.open({ source: a.need('source'), title: a.need('title'), body: body(), draft: a.has('draft') });
      case 'view': return a.has('sha') ? f.viewBySha(a.get('sha')!) : f.view(n());
      case 'diff': return f.diff(n());
      case 'list': {
        const limit = a.get('limit'), since = a.get('since');
        if (limit !== undefined && !/^[1-9]\d*$/.test(limit)) throw new UsageError('--limit must be a positive integer');
        if (since !== undefined && Number.isNaN(Date.parse(since))) throw new UsageError('--since must be an ISO date');
        return f.list({ state: (a.get('state') ?? 'open') as 'open' | 'merged' | 'all', limit: limit ? Number(limit) : undefined, since, checks: a.has('checks') });
      }
      case 'ready': return f.ready(n());
      case 'draft': return f.draft(n());
      case 'sync': return f.sync(n());
      case 'close': return f.close(n());
      case 'cut': {
        if (!a.pos[1]) throw new UsageError('forge cut <revision> <version>');
        return f.cut(a.pos[0] ?? '', a.pos[1]);
      }
      case 'comment': {
        if (a.has('ref') && !a.has('kind')) throw new UsageError('forge comment: --ref needs --kind');
        const text = a.has('kind') ? stampBody(body(), parseWritableKind(a.get('kind')!), a.get('ref'), { specMarker: ctx.binding.spec_marker }) : body();
        return f.comment(n(), text);
      }
      case 'verdict': {
        if (a.has('pass') === a.has('fail')) throw new UsageError('forge verdict: exactly one of --pass or --fail');
        return verdict(f, { ...ctx, options: ctx.binding.forge.options }, n(), a.has('pass'), body());
      }
      case 'label': {
        const [op, name] = [a.pos[1], a.pos[2]];
        if ((op !== 'add' && op !== 'remove') || !name) throw new UsageError('forge label <n> add|remove <label>');
        // The approval label is the owner's: the agent never adds it.
        if (op === 'add' && name.toLowerCase() === (ctx.binding.forge.approval_label || 'approved').toLowerCase()) throw new UsageError(`forge label: '${name}' is the approval label (forge.approval_label); only the owner adds it`);
        return f.label(n(), op, name);
      }
      case 'release': {
        if (!a.pos[0]) throw new UsageError('forge release <version> --target <branch>');
        return f.release(`${ctx.binding.vcs.tag_prefix ?? ''}${a.pos[0]}`, a.need('target'));
      }
      case 'deployments': {
        const limit = a.get('limit');
        if (limit !== undefined && !/^[1-9]\d*$/.test(limit)) throw new UsageError('--limit must be a positive integer');
        return f.deployments(a.need('env'), limit ? Number(limit) : undefined);
      }
      case 'land': {
        const { depsOf, approvalWho } = await import('../gates.ts');
        const d = depsOf(ctx);
        return land(f, ctx.binding, n(), a.get('wait') === undefined ? undefined : Number(a.get('wait')), (cr) => approvalWho(d, cr));
      }
      case 'queue': {
        const { depsOf, approvalWho } = await import('../gates.ts');
        const d = depsOf(ctx);
        const open = async (id: string) => !ctx.binding.board.done_statuses.includes((await d.board.get(id)).status);
        const held = async (id: string) => (await d.board.get(id)).labels.includes(ctx.binding.board.labels.human);
        return queue(f, ctx.binding, (cr) => approvalWho(d, cr), Date.now(), open, held);
      }
      case 'comments': {
        if (a.has('kind') && a.has('marker')) throw new UsageError('forge comments: --kind and --marker together');
        if (a.has('ref') && !a.has('kind')) throw new UsageError('forge comments: --ref needs --kind');
        const marker = a.has('kind') ? matches(parseKind(a.get('kind')!), a.get('ref'), { specMarker: ctx.binding.spec_marker }) : a.get('marker');
        // Adapters return oldest first; the CLI answers newest first, as `board comments` does.
        return selectComments((await f.comments(n())).reverse(), {
          owners: ownersFor(ctx.binding.owners, 'forge'), authors: a.all('author'), trusted: a.has('trusted'),
          last: a.get('last') ? Number(a.get('last')) : undefined, marker,
        });
      }
      case 'approvals': return f.approvals(n());
      case 'run': return f.run(n());
      case 'whoami': if (!f.whoami) throw new Error('forge whoami: this forge adapter cannot say who it acts as'); return f.whoami();
      case 'runs': return f.runs({ ref: a.get('ref'), failed: a.has('failed'), workflow: a.get('workflow') });
      default: throw new UsageError(`unknown forge verb: ${verb}`);
    }
  });
