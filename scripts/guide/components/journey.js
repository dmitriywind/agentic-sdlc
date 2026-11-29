// VIZ.journey: a stepper over the nine stages of a ticket. Facts come from skills/*/SKILL.md (tiers),
// skills/*/steps/*.md (what a step leaves, its Next) and skills/sdlc/routes.yml (what starts a step).
// who: agent (a step runs), owner (you act), product (the product's own GitHub setup acts).
{
const TIER = { fast: 'Haiku', balanced: 'Sonnet', deep: 'Opus' };
const S = (who, name, tier, what) => ({ who, name, tier, what });
const STAGES = [
  { n: 1, name: 'Intake', status: 'Signals', starts: 'An issue is opened with the signal label.', event: 'Issue opened · signal',
    steps: [S('agent', 'intake/triage', 'fast', 'Reads the signal as data. Accepts it into Backlog, or cancels a duplicate, a fixed one or noise.'),
      S('agent', 'learn/propose', 'deep', 'When learning is due, opens an SDLC idea in Ideas from the ledger.'),
      S('owner', 'approve idea', null, 'You put the approval label on an idea. It is not built without it.')],
    leaves: 'A Backlog ticket, or an idea waiting for you.', back: 'A red deployment or CI run in stages 7 and 9 files a new Signal here.' },
  { n: 2, name: 'Plan', status: 'Backlog', starts: 'Same run as triage; an approved idea; the hourly run.', event: 'same run · hourly',
    steps: [S('agent', 'plan/groom', 'balanced', 'Sets Priority, splits an initiative into children, removes duplicates.'),
      S('agent', 'plan/shape', 'deep', 'Writes the spec: acceptance criteria, each with its proof; sets Size and Lane. The ticket is Ready.')],
    leaves: 'A spec comment, Priority, Size, Lane; the ticket at Ready.', back: 'A ticket with no spec returns here from build.' },
  { n: 3, name: 'Build', status: 'Ready, In progress', starts: 'The hourly run takes the top Ready ticket.', event: 'hourly · top Ready ticket',
    steps: [S('agent', 'build/feedback', 'balanced', 'Turns review findings, a rework label or a red check into a fix list.'),
      S('agent', 'build/build', 'balanced', 'Claims the ticket, writes the test first, then the code.'),
      S('agent', 'build/verify', 'balanced', 'Runs the full verify command and uses the change on a preview.'),
      S('agent', 'build/open-pr', 'fast', 'Pushes and opens or updates the pull request (Closes #n).')],
    leaves: 'A draft pull request; the ticket at In review.', back: 'Findings, a rework label or a red check send the ticket back to build/feedback.' },
  { n: 4, name: 'Review', status: 'In review', starts: 'The pull request opens as a draft.', event: 'PR opened (draft)',
    steps: [S('agent', 'review/review', 'balanced', 'Reads the diff against the spec in a fresh context and never runs the change. Posts a verdict for this head.'),
      S('agent', 'review/ready', 'fast', 'On a pass, marks the pull request ready and picks the lane.')],
    leaves: 'A verdict on the head; a ready pull request.', back: 'A fail verdict goes to build/feedback.' },
  { n: 5, name: 'Checks', status: 'In review', starts: 'The pull request is marked ready.', event: 'PR marked ready',
    steps: [S('product', 'product CI', null, 'Your own checks, required by the trunk ruleset.'),
      S('agent', 'steward/pr', 'fast', 'When a required check is red, names each red check and its cause.')],
    leaves: 'Green required checks, or a note naming the red ones.', back: 'A red check goes to build/feedback.' },
  { n: 6, name: 'Merge', status: 'In review', starts: 'CI is green. The Fast lane goes on at once; other lanes wait for you.', event: 'CI green · fast lane',
    steps: [S('owner', 'approve PR', null, 'You approve on the board page. The approval binds to the head.'),
      S('agent', 'merge/land', 'fast', 'Waits for green and merges, only if every rule holds.')],
    leaves: 'A merged change; the ticket is Done.', back: 'A new head voids the approval.' },
  { n: 7, name: 'Staging', status: 'Done', starts: 'The merge deploys the trunk; the hourly run reads it.', event: 'merged · Closes #n',
    steps: [S('product', 'product CD', null, 'Your deploy, end-to-end and smoke checks record a deployment.'),
      S('agent', 'steward/staging', 'fast', 'Watches the environments before the last and marks the tickets shipped there.')],
    leaves: 'Tickets shipped on staging.', back: 'A red deployment files a Signal at stage 1.' },
  { n: 8, name: 'Release', status: 'Done', starts: 'You press the Release button on the board page.', event: 'release issue opened',
    steps: [S('owner', 'Release button', null, 'Blocked until the staging checks pass.'),
      S('agent', 'ship/cut', 'fast', 'Checks the evidence, cuts the release branch and publishes the Release.')],
    leaves: 'A release branch and a published Release.', back: 'A failed check stops the cut and says why.' },
  { n: 9, name: 'Production', status: 'Done', starts: 'A Release is published.', event: 'Release published',
    steps: [S('product', 'product CD', null, 'Your production deploy records a deployment.'),
      S('agent', 'steward/production', 'fast', 'Reads the newest deployment. On success the release is shipped.')],
    leaves: 'The release marked shipped.', back: 'A red deployment files a Signal at stage 1.' },
];
const CSS = `
  .jr .tabs { display: flex; gap: 6px; flex-wrap: wrap; margin-bottom: 14px; }
  .jr .tabs button { min-width: 40px; min-height: 40px; border: 1px solid var(--rule); background: var(--sheet); border-radius: 8px; font: 600 15px var(--sans); cursor: pointer; }
  .jr .tabs button[aria-selected="true"] { background: var(--agent-tint); border-color: var(--agent); color: var(--agent); }
  .jr h3 { margin: 0 0 2px; font-size: 20px; }
  .jr .sub { color: var(--muted); font: 12px var(--mono); margin-bottom: 12px; }
  .jr dl { display: grid; grid-template-columns: 110px 1fr; gap: 10px 14px; margin: 0; }
  .jr dt { color: var(--muted); font-size: 12px; text-transform: uppercase; letter-spacing: .06em; padding-top: 3px; }
  .jr dd { margin: 0; min-width: 0; }
  .jr ol { list-style: none; margin: 0; padding: 0; display: grid; gap: 8px; }
  .jr li { border: 1.5px solid; border-radius: 6px; padding: 8px 10px; display: grid; gap: 2px; }
  .jr li.agent { background: var(--agent-tint); border-color: var(--agent); }
  .jr li.owner { background: var(--owner-tint); border-color: var(--owner); }
  .jr li.product { border-color: var(--product); border-style: dashed; }
  .jr li b { font: 500 13px var(--mono); }
  .jr li .tier { font: 11px var(--mono); color: var(--muted); }
  .jr .back { border-left: 2px dashed var(--loop); padding-left: 10px; }
  .jr .nav { display: flex; justify-content: space-between; margin-top: 14px; }
  @media (max-width: 560px) { .jr dl { grid-template-columns: 1fr; gap: 2px; } .jr dd { margin-bottom: 8px; } }`;
VIZ.journey = (el) => {
  addStyle('journey', CSS);
  let cur = 0;
  el.innerHTML = '<div class="panel jr"><div class="legend"><span><i class="sw agent"></i>Agent step</span><span><i class="sw owner"></i>You</span>'
    + '<span><i class="sw product"></i>The product\'s own GitHub setup</span><span><i class="sw loop"></i>Goes back</span></div>'
    + '<div class="tabs" role="tablist" aria-label="Stages of a ticket"></div><div class="body" role="tabpanel" aria-live="polite"></div>'
    + '<div class="nav"><button class="btn prev" type="button">Previous stage</button><button class="btn next" type="button">Next stage</button></div></div>';
  const tabs = $('.tabs', el), body = $('.body', el);
  tabs.innerHTML = STAGES.map((s, i) => '<button type="button" role="tab" id="jr' + i + '" aria-label="Stage ' + s.n + ', ' + s.name + '">' + s.n + '</button>').join('');
  const draw = (focus) => {
    const s = STAGES[cur];
    tabs.querySelectorAll('button').forEach((b, i) => { b.setAttribute('aria-selected', String(i === cur)); b.tabIndex = i === cur ? 0 : -1; });
    body.setAttribute('aria-labelledby', 'jr' + cur);
    body.innerHTML = '<h3>' + s.n + ' ' + esc(s.name) + '</h3><div class="sub">board status: ' + esc(s.status) + '</div><dl>'
      + '<dt>Starts</dt><dd>' + esc(s.starts) + '<br><code>' + esc(s.event) + '</code></dd>'
      + '<dt>Steps</dt><dd><ol>' + s.steps.map((p) => '<li class="' + p.who + '"><b>' + esc(p.name) + '</b>'
        + (p.tier ? '<span class="tier">' + p.tier + ' · ' + TIER[p.tier] + '</span>' : '<span class="tier">' + (p.who === 'owner' ? 'you act' : 'not a model step') + '</span>')
        + '<span>' + esc(p.what) + '</span></li>').join('') + '</ol></dd>'
      + '<dt>Leaves</dt><dd>' + esc(s.leaves) + '</dd>'
      + '<dt>Goes back</dt><dd class="back">' + esc(s.back) + '</dd></dl>';
    $('.prev', el).disabled = cur === 0; $('.next', el).disabled = cur === STAGES.length - 1;
    if (focus) tabs.children[cur].focus();
  };
  tabs.addEventListener('click', (e) => { const i = [...tabs.children].indexOf(e.target.closest('button')); if (i >= 0) { cur = i; draw(); } });
  tabs.addEventListener('keydown', (e) => {
    const d = { ArrowRight: 1, ArrowDown: 1, ArrowLeft: -1, ArrowUp: -1 }[e.key];
    if (e.key === 'Home') cur = 0; else if (e.key === 'End') cur = STAGES.length - 1; else if (d) cur = (cur + d + STAGES.length) % STAGES.length; else return;
    e.preventDefault(); draw(true);
  });
  $('.prev', el).onclick = () => { cur--; draw(); };
  $('.next', el).onclick = () => { cur++; draw(); };
  draw();
};
}
