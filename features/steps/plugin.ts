// The plugin's CLI shim, bin/agentic-sdlc, run as a process, and the reviewer agent's tool boundary.
// State on w.state: agent (the frontmatter of the agent file being asked about).
import assert from 'node:assert/strict';
import { copyFileSync, mkdirSync, readFileSync, realpathSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { Given, When, Then } from '../support/steps.ts';
import { REPO, type World } from '../support/world.ts';

const list = (s: string) => s.split(/,\s*/).map((x) => x.trim()).filter(Boolean);
Given('the plugin agent {string}', (w, name: string) => {
  const m = /^---\r?\n([\s\S]*?)\r?\n---/.exec(readFileSync(join(REPO, 'agents', `${name}.md`), 'utf8'));
  assert.ok(m, 'the agent file has no frontmatter');
  w.state.agent = Object.fromEntries(m[1].split(/\r?\n/).map((l) => [l.slice(0, l.indexOf(':')), l.slice(l.indexOf(':') + 1).trim()]));
});
Then('the agent has no tool among {string}', (w, names: string) => assert.deepEqual(list(w.state.agent.tools).filter((t) => list(names).includes(t)), []));
Then('the agent disallows {string}', (w, names: string) => assert.deepEqual(list(names).filter((t) => !list(w.state.agent.disallowedTools).includes(t)), []));

When('bin/agentic-sdlc runs with --version in a project that pins no build', (w) => {
  w.env.CLAUDE_PROJECT_DIR = join(REPO, 'test');
  w.last = w.spawn([join(REPO, 'bin/agentic-sdlc'), '--version']);
});
// A build stub: prints where it ran and with what, then echoes its stdin. Stands for dist/bin.js of a project or of a plugin.
const stubBuild = (name: string) => `console.log(JSON.stringify({ build: '${name}', cwd: process.cwd(), argv: process.argv.slice(2) }));\nprocess.stdin.pipe(process.stdout);\n`;
const put = (file: string, text: string) => { mkdirSync(dirname(file), { recursive: true }); writeFileSync(file, text); };
/** A copy of the plugin's launcher at <root>/plugin/<rel>, with a package.json so it loads as a module, and no dist/ beside it. */
const pluginCopy = (w: World, rel: string) => {
  put(w.path('plugin', 'package.json'), '{"type":"module"}');
  mkdirSync(w.path('plugin', dirname(rel)), { recursive: true });
  copyFileSync(join(REPO, rel), w.path('plugin', rel));
  return w.path('plugin', rel);
};
Given('a project that pins its own build', (w) => { put(w.path('proj', 'node_modules', 'agentic-sdlc', 'dist', 'bin.js'), stubBuild('project')); });
Given('a plugin with a build of its own', (w) => { put(w.path('plugin', 'dist', 'bin.js'), stubBuild('plugin')); });
Given('a plugin with no build', () => {});
When('the launcher {string} runs with {string} for the project', (w, rel: string, args: string) => {
  const file = pluginCopy(w, rel);
  w.env.CLAUDE_PROJECT_DIR = w.path('proj');
  mkdirSync(w.path('proj'), { recursive: true });
  w.last = w.spawn([file, ...args.split(' ')], 'ping\n', w.root);
});
Then('the build that ran is the {word} build', (w, which: string) => assert.equal(JSON.parse(w.last.stdout.split('\n')[0]).build, which, w.last.output));
Then('the build ran in the project folder with the arguments {string}', (w, args: string) => {
  const out = JSON.parse(w.last.stdout.split('\n')[0]);
  assert.equal(realpathSync(out.cwd), realpathSync(w.path('proj')));
  assert.deepEqual(out.argv, args.split(' '));
});
Then('the build got the standard input {string}', (w, text: string) => assert.equal(w.last.stdout.split('\n')[1], text));
Then('the launcher says {string}', (w, text: string) => assert.ok(w.last.stderr.includes(text), w.last.stderr));

Then('it prints the package version', (w) => assert.equal(w.last.stdout.trim(), JSON.parse(readFileSync(join(REPO, 'package.json'), 'utf8')).version));

// ---- the session-start hook (hooks/session-start.mjs), run as a process on a project ----
const sessionStart = (w: World, plugin: boolean) => {
  w.env.CLAUDE_PROJECT_DIR = w.root;
  // The test process may itself run under a plugin: the variable is set or emptied, never inherited.
  w.env.CLAUDE_PLUGIN_ROOT = plugin ? REPO : '';
  w.last = w.spawn([join(REPO, 'hooks', 'session-start.mjs')]);
};
When('a session starts in the project under the plugin', (w) => sessionStart(w, true));
When('a session starts in the project without the plugin', (w) => sessionStart(w, false));
Then('the orientation has at most {int} words', (w, n: number) => {
  const words = w.last.stdout.trim().split(/\s+/).length;
  assert.ok(words <= n, `${words} words:\n${w.last.stdout}`);
});
Then('the orientation is one line', (w) => assert.equal(w.last.stdout.trim().split('\n').length, 1, w.last.stdout));
