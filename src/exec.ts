import { execFileSync } from 'node:child_process';

/** Runs a command and returns stdout. Throws on a non-zero exit. Tests pass a fake. */
export type Exec = (cmd: string, args: string[], opts?: { cwd?: string; input?: string; env?: NodeJS.ProcessEnv }) => string;

export const exec: Exec = (cmd, args, opts = {}) =>
  execFileSync(cmd, args, { encoding: 'utf8', cwd: opts.cwd, input: opts.input, env: opts.env ?? process.env, stdio: ['pipe', 'pipe', 'pipe'], maxBuffer: 256 * 1024 * 1024 });

/** One value for a shell command line: POSIX single quotes, Windows double quotes. */
function quote(v: string, win = process.platform === 'win32'): string {
  if (/[\r\n\0]/.test(v)) throw new Error(`refusing a command value with a newline or NUL: ${JSON.stringify(v)}`);
  if (!win) return `'${v.replaceAll("'", `'\\''`)}'`;
  if (v.includes('"')) throw new Error(`refusing a command value with a double quote: ${v}`);
  return `"${v.replace(/(\\+)$/, '$1$1')}"`; // a trailing backslash must not escape the closing quote
}

/** Fills `{name}` placeholders with quoted values; unknown placeholders stay. */
export const fill = (tpl: string, vars: Record<string, string>, win?: boolean): string =>
  tpl.replace(/\{(\w+)\}/g, (m, k: string) => (vars[k] === undefined ? m : quote(vars[k], win)));

/**
 * Runs a command line in the platform shell. On Windows the line travels in an env var: Node's
 * argv quoting (`\"`) is not what cmd parses, and a value's `%` is then never expanded.
 */
export const shell = (exec: Exec, cmd: string, cwd: string): string =>
  process.platform === 'win32'
    ? exec('cmd', ['/d', '/v:off', '/c', '%AGENTIC_SDLC_CMD%'], { cwd, env: { ...process.env, AGENTIC_SDLC_CMD: cmd } })
    : exec('sh', ['-c', cmd], { cwd });

/** HTTP JSON call for REST adapters. Tests pass a fake. */
export type Http = (method: string, url: string, opts?: { headers?: Record<string, string>; body?: unknown; tries?: number; timeoutMs?: number }) => Promise<any>;

/** The wait between HTTP retries. Tests swap it with setSleep. */
let sleep = (ms: number) => new Promise<void>((r) => setTimeout(r, ms));
/** Waits `ms` through the swappable sleep: a poller calls this so tests need no clock. */
export const pause = (ms: number) => sleep(ms);
export const setSleep = (f: (ms: number) => Promise<void>) => { const prev = sleep; sleep = f; return prev; };

let HTTP_TIMEOUT_MS = 30_000;
/** Tests shorten the per-request timeout. */
export const setHttpTimeout = (ms: number) => { const prev = HTTP_TIMEOUT_MS; HTTP_TIMEOUT_MS = ms; return prev; };
const TRIES = 3;
const MAX_WAIT_MS = 30_000;

/** Retry-After in ms (seconds or an HTTP date), else exponential backoff from 1s; capped at 30s. */
function retryWait(retryAfter: string | null, attempt: number, now = Date.now()): number {
  let ms = 1000 * 2 ** (attempt - 1);
  if (retryAfter) {
    const secs = Number(retryAfter);
    const at = Date.parse(retryAfter);
    if (Number.isFinite(secs)) ms = secs * 1000;
    else if (!Number.isNaN(at)) ms = at - now;
  }
  return Math.min(MAX_WAIT_MS, Math.max(0, ms));
}

/** An error message with every URL (and the given strings, such as the one that was called) replaced by `<url>`: a URL may hold a secret. */
function scrubUrl(message: string, ...urls: (string | undefined)[]): string {
  let out = message.replace(/[a-z][a-z0-9+.-]*:\/\/\S+/gi, '<url>');
  for (const u of urls) {
    if (!u) continue;
    const parts = [u];
    try { const x = new URL(u); parts.push(x.origin, x.username, x.password); } catch { /* not a URL: only the string itself */ }
    for (const p of parts.sort((a, b) => b.length - a.length)) if (p.length > 2) out = out.split(p).join('<url>');
  }
  return out;
}

/**
 * Retries 429 for every method, and 5xx except on POST: a POST that failed with 5xx may still have
 * started something (a session, a comment), so it is not sent twice.
 */
export const http: Http = async (method, url, opts = {}) => {
  const tries = opts.tries ?? TRIES;
  for (let attempt = 1; ; attempt++) {
    let res: Response, text: string;
    try {
      res = await fetch(url, {
        method,
        headers: { 'content-type': 'application/json', accept: 'application/json', ...opts.headers },
        body: opts.body === undefined ? undefined : JSON.stringify(opts.body),
        signal: AbortSignal.timeout(opts.timeoutMs ?? HTTP_TIMEOUT_MS),
      });
      text = await res.text();
    } catch (e) {
      // A fetch error can quote the URL, which may hold a secret.
      const cause = (e as { cause?: { message?: string } }).cause?.message;
      throw new Error(scrubUrl(`${method} request failed: ${(e as Error).message}${cause ? ` (${cause})` : ''}`, url));
    }
    // A 2xx whose body is not JSON (an endpoint answering `accepted`) still succeeded: the write is not repeated.
    if (res.ok) { try { return text ? JSON.parse(text) : {}; } catch { return { raw: text }; } }
    const retry = res.status === 429 || (res.status >= 500 && method.toUpperCase() !== 'POST');
    if (!retry || attempt >= tries) throw new Error(`${method} ${new URL(url).host} -> ${res.status}: ${text.slice(0, 300)}`);
    await sleep(retryWait(res.headers.get('retry-after'), attempt));
  }
};

/** True for a `gh` call that only reads: `gh api` GET, and the view and list subcommands. */
function ghReads(args: string[]): boolean {
  if (args[0] === 'api') {
    const i = args.findIndex((a) => a === '-X' || a === '--method');
    if (i >= 0) return String(args[i + 1]).toUpperCase() === 'GET';
    return !args.some((a) => ['--input', '-f', '-F', '--field', '--raw-field'].includes(a));
  }
  return /^(view|list|field-list|item-list)$/.test(args[1] ?? '');
}

/** What gh printed when a call failed: the error message and the captured stderr. */
const failureText = (e: unknown) => `${(e as Error)?.message ?? ''}\n${String((e as { stderr?: unknown })?.stderr ?? '')}`;

/** Seconds gh asked to wait ("Retry-After: 30", "retry after 30 seconds"), when it printed one. */
const retryAfterOf = (text: string) => /retry[- ]after[:= ]+(\d+)/i.exec(text)?.[1] ?? null;

/**
 * Runs `gh` through `exec`, trying up to 3 times. A read retries on HTTP 429, a 403 that names a rate limit
 * and HTTP 5xx; a write retries only on 429 and rate limits, because a write that failed with a 5xx may have
 * happened. The wait is gh's retry-after hint, else 1s then 2s (setSleep swaps the wait in tests).
 */
export async function ghRetry(exec: Exec, args: string[], opts?: Parameters<Exec>[2]): Promise<string> {
  const read = ghReads(args);
  for (let attempt = 1; ; attempt++) {
    try { return exec('gh', args, opts); }
    catch (e) {
      const text = failureText(e);
      const limited = /HTTP 429|rate limit|too many requests/i.test(text);
      const server = /HTTP 5\d\d/i.test(text);
      if (!(limited || (read && server)) || attempt >= TRIES) throw e;
      await sleep(retryWait(retryAfterOf(text), attempt));
    }
  }
}
