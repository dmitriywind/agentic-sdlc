// A fixture package for tests that read skills: a skill pack with one-step skills and skills with step files, and the routes
// the router reads (skills/sdlc/routes.yml). The CLI reads its own package's skills; a test points AGENTIC_SDLC_PACKAGE at a
// temp folder that holds this pack in `skills/` (`usePack`). The step names follow the ticket flow.
import { mkdirSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import type { World } from './world.ts';

const fm = (name: string, meta: string, extra = '') => `---\nname: ${name}\ndescription: d\n${extra}metadata:\n${meta}---\nbody\n`;
const steps = (...s: [string, string][]) => `  steps:\n${s.map(([n, t]) => `    ${n}: { tier: ${t} }\n`).join('')}`;

/** The routes of the fixture pack: the routing grammar of src/next.ts, with the ticket flow's step names. */
export const ROUTES = `tickets:
  - { status: Ideas }
  - { status: Signals, step: intake/triage, group: triage }
  - { status: Backlog, label: "{$board.labels.release}", step: ship/cut, group: release }
  - { status: Backlog, children: all-closed, step: plan/groom, group: groom }
  - { status: Backlog, children: some }
  - { status: Backlog, priority: unset, step: plan/groom, group: groom }
  - { status: Backlog, blocked: false, not: { milestone: "{$board.later_milestone}" }, step: plan/shape, group: shape }
  - { status: Backlog }
  - { status: [Ready, In progress], cr: by-person, step: build/build, group: handoff }
  - { status: Ready, step: build/build, group: ready }
  - { status: In progress, step: build/build, group: in-progress }
  - { status: In review, cr: none, step: build/build, group: in-review }
  - { status: In review, cr: open, step: queue }
  - { status: Done, shipped: "On {$product.environments.0}", step: steward/production, group: production }
  - { status: [Done, Cancelled] }
crs:
  review: { step: review/review, group: review }
  rework: { step: build/feedback, group: in-review, no_ticket: false }
  land: { step: merge/land, group: in-review }
  sync: { step: steward/pr, group: in-review, by_person: note }
  escalate: { step: escalate, group: in-review }
  wait: {}
groups:
  - { name: learn, step: learn/propose, from: learning-due }
  - { name: triage, sort: [oldest] }
  - { name: release }
  - { name: handoff }
  - { name: in-review }
  - { name: in-progress }
  - { name: ready, sort: [priority, unblocks, oldest], cap: "{$cycle.max_implementations}" }
  - { name: groom }
  - { name: shape, fill: { status: Ready, to: "{$cycle.min_ready}" } }
  - { name: review }
  - { name: production }
navigator: [merge/land, steward/pr, note, escalate, ask, build/open-pr, review/ready]
guards:
  over_budget: { step: escalate, trigger: Money }
  repeat: { step: escalate, trigger: Repeat, no_ticket: ask }
`;

/** Files of the fixture pack, by path inside the package's skills folder. */
export function packFiles(): Record<string, string> {
  return {
    'sdlc/SKILL.md': fm('sdlc', '  tier: fast\n'),
    'sdlc/routes.yml': ROUTES,
    'sdlc/references/contract.md': 'contract\n',
    'intake/SKILL.md': fm('intake', steps(['triage', 'fast'])),
    'intake/steps/triage.md': 'triage\n',
    'plan/SKILL.md': fm('plan', steps(['groom', 'balanced'], ['shape', 'deep'])) + `see [the contract](../sdlc/references/contract.md)\n`,
    'plan/steps/groom.md': 'groom\n',
    'plan/steps/shape.md': 'shape, then [escalate](../../escalate/SKILL.md)\n',
    'build/SKILL.md': fm('build', steps(['feedback', 'deep'], ['build', 'deep'], ['verify', 'balanced'], ['open-pr', 'fast'])),
    'build/steps/feedback.md': 'feedback\n',
    'build/steps/build.md': 'build\n',
    'build/steps/verify.md': 'verify\n',
    'build/steps/open-pr.md': 'open-pr\n',
    'review/SKILL.md': fm('review', steps(['review', 'balanced'], ['ready', 'fast'])),
    'review/steps/review.md': 'review\n',
    'review/steps/ready.md': 'ready\n',
    'steward/SKILL.md': fm('steward', steps(['pr', 'fast'], ['staging', 'fast'], ['production', 'fast'])),
    'steward/steps/pr.md': 'pr\n',
    'steward/steps/staging.md': 'staging\n',
    'steward/steps/production.md': 'production\n',
    'merge/SKILL.md': fm('merge', steps(['land', 'fast'])),
    'merge/steps/land.md': 'land\n',
    'ship/SKILL.md': fm('ship', steps(['cut', 'balanced']), 'disable-model-invocation: true\n'),
    'ship/steps/cut.md': 'cut\n',
    'learn/SKILL.md': fm('learn', steps(['propose', 'deep'])),
    'learn/steps/propose.md': 'propose\n',
    'escalate/SKILL.md': fm('escalate', '  tier: fast\n'),
  };
}

export function writePack(skillsDir: string, files = packFiles()) {
  for (const [p, t] of Object.entries(files)) { mkdirSync(dirname(join(skillsDir, p)), { recursive: true }); writeFileSync(join(skillsDir, p), t); }
}

/** Writes the fixture pack to `<project>/skills` and makes the CLI read it as its own package (in this process and in children). */
export function usePack(w: World, files = packFiles()) {
  writePack(w.path('skills'), files);
  w.env.AGENTIC_SDLC_PACKAGE = w.root;
  const prev = process.env.AGENTIC_SDLC_PACKAGE;
  process.env.AGENTIC_SDLC_PACKAGE = w.root;
  w.onCleanup(() => { if (prev === undefined) delete process.env.AGENTIC_SDLC_PACKAGE; else process.env.AGENTIC_SDLC_PACKAGE = prev; });
}
