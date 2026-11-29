/* ---------- A ticket's journey: one ticket, six scenarios you step through ---------- */
// The facts come from docs/guide/2-a-ticket.md, 3-your-part.md, 5-review-and-merge.md and 6-shipping.md; the times are an example.
{
const COLS = ['Signals', 'Backlog', 'Ready', 'In progress', 'In review', 'Done'];
// What forge land checks on the head of the pull request (guide chapter 5).
const CHECKS = ['Ready', 'Your CI', 'Verdict', 'Approval'];
const C = {
  draft: ['pend', 'pending · still a draft'],
  ready: ['pass', 'pass · marked ready'],
  run: ['pend', 'running'],
  green: ['pass', 'pass · every required check green'],
  red: ['fail', 'fail · a test is red on the new head'],
  revWait: ['pend', 'pending · waits for a verdict'],
  revNew: ['pend', 'pending · needs a verdict on the new head'],
  revPass: ['pass', 'pass · Verdict PASS for this head'],
  revFail: ['fail', 'fail · Verdict REMEDIATION REQUIRED'],
  fast: ['pass', 'pass · not needed in the Fast lane'],
  humWait: ['pend', 'pending · waits for your approval'],
  humPass: ['pass', 'pass · approved for this head'],
};
const allDraft = { Ready: C.draft, 'Your CI': C.run, Verdict: C.revWait, Approval: C.fast };
const CRIT = [
  ['Signing out shows “Goodbye, see you soon.”', 'test'],
  ['With a known first name it says “Goodbye, Ada.”; with none, just “Goodbye.”', 'test'],
  ['The message reads well in the light and the dark theme.', 'visual'],
];
const COMMITS = [['a41c9e2', 'test: goodbye on sign-out', 'fails on the old code'], ['7d03b51', 'feat: show the goodbye message', 'makes it pass']];

// Steps shared by the scenarios. A step: t (clock tick), who (actor chips), label (step chip), col (ticket status),
// focus (column to light, when not the ticket's), add (tags, only ever added), ck (check patches), commit, set (other state), art, say.
const signal = () => ({ t: 'Any time', who: [['world', 'A user']], label: 'Signal', col: 'Signals', add: ['signal'], art: 'signal',
  say: 'A user asks for a goodbye message when they sign out. Someone opens an issue with the signal label: it lands on the board as a Signal.' });
const triage = (t) => ({ t, who: [['agent', 'intake/triage'], ['agent', 'plan/groom']], label: 'Triage', col: 'Backlog', add: ['kind: feature', 'Default'], art: 'triage',
  say: 'The Issue opened event wakes sdlc-issues. intake/triage reads the signal as data: it is real and wanted. It accepts it into Backlog as a feature, and plan/groom sets Priority Default in the same run.' });
const shape = (t) => ({ t, who: [['agent', 'plan/shape']], label: 'Shape', col: 'Ready', add: ['XS', 'Fast'], art: 'shape',
  say: 'plan/shape writes three acceptance criteria, each with the proof that will show it done, and sets Size XS and Lane Fast. The ticket is Ready.' });
const build = (t) => ({ t, who: [['agent', 'build/build'], ['agent', 'build/verify']], label: 'Build', col: 'In progress', commit: COMMITS, art: 'branch',
  say: 'build/build claims the ticket and starts a change line named after it. It commits the failing test first, then the code. build/verify then runs the full commands.verify and uses the feature on a preview.' });
const draft = (t) => ({ t, who: [['agent', 'build/open-pr']], label: 'Draft PR', col: 'In review', ck: allDraft, set: { cr: 'draft' }, art: 'cr',
  say: 'build/open-pr opens draft pull request #3 with Closes #2 and moves the ticket to In review. A draft starts no required check.' });
const review = (t) => ({ t, who: [['agent', 'review/review']], label: 'Review', set: { verdict: 'PASS', finding: null }, ck: { Verdict: C.revPass }, art: 'review',
  say: 'The pull request opened event wakes sdlc-prs. review/review starts in a fresh context. It grades each criterion against the diff and the spec, without running the code, and publishes Verdict PASS for this head with forge verdict.' });
const ready = (t) => ({ t, who: [['agent', 'review/ready']], label: 'Ready', set: { cr: 'ready' }, ck: { Ready: C.ready, 'Your CI': C.run }, art: 'cr',
  say: 'review/ready checks the verdict is for this head, picks the Fast lane, and marks the pull request ready. That starts your CI.' });
const ci = () => ({ t: 'CI', who: [['ci', 'Your CI']], label: 'CI', ck: { 'Your CI': C.green }, art: 'cr',
  say: 'Your CI runs the product’s required checks on the ready pull request: all green.' });
const land = (t) => ({ t, who: [['agent', 'merge/land']], label: 'Merge', set: { cr: 'merged' }, art: 'cr',
  say: 'On the Fast lane merge/land runs right after review/ready and waits in the same session for CI. forge land sees a ready pull request, green checks and a passing verdict for this head, and squash-merges.' });
const done = () => ({ t: 'GitHub', who: [['world', 'GitHub']], label: 'Done', col: 'Done', set: { shipped: 'Not shipped' }, art: 'ticket',
  say: 'The merged pull request had Closes #2, so GitHub closes the issue and the board reads Done. Shipped is Not shipped. Done is final.' });
const staging = () => ({ t: 'Hourly · 11:00', who: [['ci', 'Your CD'], ['agent', 'steward/staging']], label: 'Staging', set: { shipped: 'On staging' }, art: 'ticket',
  say: 'Your CD deployed the trunk to the staging environment and recorded a deployment. steward/staging runs agentic-sdlc steward staging: Shipped becomes On staging.' });
const release = () => ({ t: 'Any time', cap: 'Any time: you press Release on the board page; the Issue event wakes sdlc-issues, which runs ship/cut.', who: [['you', 'You'], ['agent', 'ship/cut']], label: 'Release', set: { shipped: 'In release' }, art: 'ticket',
  say: 'You press Release on the board page: an issue labeled release names the newest commit whose tickets are all on staging. ship/cut checks the rule again, pushes release/2026.11.1, creates a GitHub Release on it and stamps #2 In release.' });
const prod = () => ({ t: 'Release', who: [['ci', 'Your CD'], ['agent', 'steward/production']], label: 'Production', set: { shipped: 'On production' }, art: 'ticket',
  say: 'The published Release wakes sdlc-releases. Your CD deployed production from release/2026.11.1; steward/production sets Shipped to On production. The ticket’s journey is over.' });
const c1 = 'Hourly · 09:00', c2 = 'PR event', c3 = 'Hourly · 10:00', c4 = 'PR event ';
const upToDraft = () => [signal(), triage('Issue event'), shape(c1), build(c1), draft(c1)];

const SCENARIOS = [
  ['happy', 'Happy path', [...upToDraft(), review(c2), ready(c2), ci(), land(c2), done(), staging(), release(), prod()]],
  ['bug', 'Review finds a bug', [...upToDraft(),
    { ...review(c2), set: { verdict: 'REMEDIATION REQUIRED', finding: 'Criterion 2 not met: with no name the message reads “Goodbye, undefined.”' }, ck: { Verdict: C.revFail },
      say: 'review/review grades the criteria against the diff: criterion 2 is not met. It publishes Verdict REMEDIATION REQUIRED, with one finding. The pull request stays a draft; nothing merges.' },
    { t: c2, who: [['agent', 'build/feedback']], label: 'Feedback', col: 'In progress', art: 'review',
      say: 'In the same run build/feedback reads the finding and writes one fix list: fix it here. The ticket goes back to In progress.' },
    { t: c2, who: [['agent', 'build/build'], ['agent', 'build/verify'], ['agent', 'build/open-pr']], label: 'Fix', col: 'In review', commit: [['c95e017', 'fix: no name, no comma', 'answers the finding']], ck: { Verdict: C.revNew }, art: 'branch',
      say: 'build/build fixes the finding on the same branch, test first. build/verify runs the full verify, and build/open-pr pushes to the pull request. The ticket returns to In review. The old verdict does not count for a new head.' },
    { ...review(c4), set: { verdict: 'PASS', finding: null }, ck: { Verdict: C.revPass }, say: 'The push wakes sdlc-prs, or the next hourly run finds it. review/review grades the new head in a fresh context: every criterion is DONE, Verdict PASS.' },
    ready(c4), ci(), land(c4), done()]],
  ['red', 'Red CI', [...upToDraft(), review(c2), ready(c2),
    { t: 'CI', who: [['ci', 'Your CI']], label: 'Red', ck: { 'Your CI': C.red }, art: 'cr',
      say: 'Your CI runs on the ready pull request and a required check goes red: a test fails. A red required check blocks the merge in your ruleset and in forge land.' },
    { t: c3, who: [['agent', 'steward/pr'], ['agent', 'build/feedback']], label: 'Feedback', col: 'In progress', set: { cr: 'draft' }, ck: { Ready: C.draft }, art: 'cr',
      say: 'The hourly run finds a ready pull request with a red check. steward/pr names the failed check in a note. build/feedback reads it: the cause is in the change, so it returns the pull request to draft and the ticket to In progress. A cause outside the change would become a new Signal instead.' },
    { t: c3, who: [['agent', 'build/build'], ['agent', 'build/open-pr']], label: 'Fix', col: 'In review', commit: [['e2b7f40', 'fix: goodbye after the trunk sync', 'makes the check green']], ck: { Verdict: C.revNew }, art: 'branch',
      say: 'build/build fixes the test failure on the same branch and pushes. The ticket returns to In review, and the queue asks for a verdict on the new head.' },
    { ...review('Hourly · 10:00'), set: { verdict: 'PASS', finding: null, cr: 'draft' }, ck: { Verdict: C.revPass }, say: 'review/review grades the new head in a fresh context: Verdict PASS.' },
    ready(c3), ci(), land(c3), done()]],
  ['hold', 'Needs a human', [signal(), triage('Issue event'),
    { t: c1, who: [['agent', 'plan/shape'], ['agent', 'escalate']], label: 'Hold', set: { hold: true }, art: 'hold',
      say: 'plan/shape is not sure it may decide criterion 2: may the goodbye show the user’s name? escalate finds no source that settles it and holds the ticket: board hold adds needs-you and posts one ask. The status stays Backlog.' },
    { t: c3, who: [['agent', 'sdlc-cycle']], label: 'Skipped', skip: true, art: 'hold', cap: 'Hourly · 10:00: the run reads the board and skips every ticket that carries needs-you.',
      say: 'The next hourly run reads the board, sees needs-you and skips the ticket. Other work goes on.' },
    { t: 'Any time', who: [['you', 'You']], label: 'You reply', set: { reply: true }, art: 'hold',
      say: 'You reply in a comment: first name only. A comment is not an event, so nothing wakes. Your reply counts because you are in owners; you need no label rights.' },
    { t: 'Hourly · 11:00', who: [['agent', 'sdlc-cycle']], label: 'Unhold', set: { hold: false }, art: 'hold',
      say: 'The hourly run reads board holds: your trusted reply is there, so board release removes needs-you. The hold is over.' },
    { ...shape('Hourly · 11:00'), say: 'plan/shape continues with your ruling in criterion 2 and sets Size XS and Lane Fast. The ticket is Ready; from here it runs as in the happy path.' }]],
  ['full', 'Full lane', [signal(), triage('Issue event'),
    { ...shape(c1), add: ['XS', 'Full'], set: { lane: 'Full', spec: true, cls: 'product-full' },
      say: 'Sign-out lives under auth/, a path listed in paths.lane_areas, so plan/shape sets Lane Full and writes a spec next to the three criteria. Size XS.' },
    build(c1), { ...draft(c1), ck: { ...allDraft, Approval: C.humWait }, set: { cr: 'draft', cls: 'product-full' } },
    review(c2),
    { ...ready(c2), ck: { Ready: C.ready, 'Your CI': C.run, Approval: C.humWait }, set: { cr: 'ready', hold: true },
      say: 'review/ready marks the pull request ready, which starts your CI. On the Full lane it also holds the ticket: needs-you, with one ask to press Approve on the board page after CI is green. Nothing merges.' },
    { ...ci(), ck: { 'Your CI': C.green, Approval: C.humWait }, say: 'Your CI runs the required checks: all green. forge land would still say blocked: the approval is missing.' },
    { t: 'Any time', who: [['you', 'You']], label: 'Approve', ck: { Approval: C.humPass }, art: 'cr',
      say: 'You read the change and press Approve on the board page. It adds the approved label and posts your approve comment for the head of pull request #3. The label event wakes sdlc-prs.' },
    { ...land('Label event'), set: { hold: false, cr: 'merged' }, say: 'merge/land runs forge land: the head is ready, every check is green, the verdict passes for this head and your approve comment names this head. It merges and releases the hold.' },
    done()]],
  ['deploy', 'Deploy fails', [...upToDraft(), review(c2), ready(c2), ci(), land(c2), done(), staging(), release(),
    { t: 'Release', who: [['ci', 'Your CD'], ['agent', 'steward/production']], label: 'Deploy fails', focus: 'Signals', set: { shipped: 'In release', sig2: true }, art: 'signal2',
      say: 'The production deploy fails. steward/production runs agentic-sdlc steward production: Shipped stays at the last good value, In release, and one Signal #4 opens with the evidence (source deploy, env production). Ticket #2 stays Done: a later failure never reopens it. The Release button stays blocked until #4 is closed; intake/triage turns it into a new ticket with a regression case.' }]],
];

function stateAt(steps, i) {
  const s = { col: 'Signals', tags: [], hold: false, cr: null, cls: 'product-fast', lane: 'Fast', spec: false, ck: {}, commits: [], verdict: null, finding: null, shipped: null, reply: false, sig2: false };
  for (const st of steps.slice(0, i + 1)) {
    if (st.col) s.col = st.col;
    for (const t of st.add ?? []) if (!s.tags.includes(t)) s.tags.push(t);
    if (st.commit) s.commits = [...s.commits, ...st.commit];
    if (st.ck) s.ck = { ...s.ck, ...st.ck };
    Object.assign(s, st.set);
  }
  return s;
}
// Consecutive steps with the same tick share one tick on the clock; its caption names what runs there.
function ticks(steps) {
  const segs = [];
  steps.forEach((st, k) => { if (!segs.length || segs.at(-1).t !== st.t) segs.push({ t: st.t, steps: [] }); segs.at(-1).steps.push(st); st.seg = segs.length - 1; });
  for (const g of segs) {
    const name = g.t.split(' · ')[0].trim(), kind = g.steps[0].who[0][0];
    const skills = [...new Set(g.steps.flatMap((st) => st.who.filter((w) => w[0] === 'agent').map((w) => w[1])))];
    const list = skills.join(', then ');
    g.cap = g.steps.find((st) => st.cap)?.cap
      ?? (name === 'Hourly' ? g.t + ': sdlc-cycle reads everything: ' + list + '. A finished step starts the next one while time is left.'
      : name === 'Issue event' ? 'Issue event: sdlc-issues wakes on the GitHub issue event and runs ' + list + '.'
      : name === 'PR event' || name === 'Label event' ? name + ': sdlc-prs wakes on the GitHub pull request event, for this pull request only: ' + list + '.'
      : g.t === 'CI' ? 'CI: your own CI runs on every push and every ready pull request, between runs. No agent runs it.'
      : g.t === 'GitHub' ? 'GitHub: closes the issue of a merged pull request that says Closes #n. No agent acts.'
      : g.t === 'Release' ? 'Release: the published Release wakes sdlc-releases; your CD deploys production, and the steward reads it.'
      : kind === 'you' ? 'Any time: you answer when you like; the next run reads your reply.'
      : 'Any time: input arrives on its own and waits on the board.');
  }
  return segs;
}

const tags = (list) => list.map((t) => '<span class="tag' + (t === 'needs-you' ? ' hold' : '') + '">' + esc(t) + '</span>').join('');
const comment = (by, body, you) => '<div class="jr-cm"><span class="jr-by"><i class="' + (you ? 'you' : '') + '"></i>' + by + '</span><div>' + body + '</div></div>';
const head = (kind, title) => '<div class="jr-ah"><span class="jr-kind">' + kind + '</span><b>' + title + '</b></div>';
const ART = {
  signal: (s) => head('Issue #2 · a Signal', 'Show a goodbye message')
    + comment('a user', 'When I sign out, the page just goes blank. Could it say goodbye?') + '<div class="jr-tags">' + tags(['signal']) + '</div>',
  triage: () => head('Comment on #2', 'Triage decision') + comment('factory bot · intake/triage', '<b>Accepted:</b> real and wanted. Kind <code>feature</code>, Priority <code>Default</code>. Moved to Backlog.'),
  shape: (s) => head('Comment on #2', 'Acceptance criteria') + comment('factory bot · plan/shape', '<ol class="jr-crit">' + CRIT.map(([c, p]) =>
    '<li><span>' + esc(c) + '</span><span class="tag jr-proof">proof: ' + p + '</span></li>').join('') + '</ol>')
    + '<div class="jr-kv"><span>Size <b>XS</b></span><span>Lane <b>' + s.lane + '</b></span>' + (s.spec ? '<span>Spec <b>written</b> · touches <code>auth/</code></span>' : '') + '</div>',
  hold: (s) => head('Comment on #2', 'Needs human')
    + comment('factory bot · escalate', '<span class="tag hold">Needs human</span> Criterion 2 needs a product ruling: may the goodbye show the user’s first name on a shared screen? Reply here; every skill skips #2 until then.')
    + (s.reply ? comment('you · owner', 'Yes, first name only.', true) : '<p class="muted jr-p">No reply yet. The ticket waits in Backlog.</p>')
    + (s.reply && !s.hold ? '<p class="muted jr-p">The hourly run removed <code>needs-you</code>.</p>' : ''),
  branch: (s) => head('Change line', '<code>feature/2-show-goodbye-message</code>') + '<ol class="jr-commits">' + s.commits.map(([h, m, n]) =>
    '<li><code>' + h + '</code><span>' + esc(m) + '</span><small class="muted">' + esc(n) + '</small></li>').join('') + '</ol>'
    + '<p class="muted jr-p">The proof comes first: the test is committed before the code that makes it pass.</p>',
  cr: (s) => head('Pull request #3', 'Show a goodbye message') + '<div class="jr-kv"><span class="tag">' + s.cls + '</span><span class="jr-st ' + s.cr + '">' + s.cr + '</span><span class="muted">closes #2</span></div>'
    + '<ul class="jr-checks">' + CHECKS.map((c) => { const [st, txt] = s.ck[c] ?? ['na', 'not run']; return '<li><span class="dot ' + st + '"></span><code>' + c + '</code><small>' + esc(txt) + '</small></li>'; }).join('') + '</ul>',
  review: (s) => head('Comment on PR #3', 'Review report') + comment('factory bot · review/review', '<ul class="jr-rows">' + CRIT.map(([c], k) => {
    const bad = s.finding && k === 1; return '<li><span>' + (k + 1) + '. ' + esc(c) + '</span><b class="' + (bad ? 'jr-bad' : 'jr-ok') + '">' + (bad ? 'NOT MET' : 'DONE') + '</b></li>'; }).join('') + '</ul>'
    + '<p class="jr-verdict ' + (s.finding ? 'jr-bad' : 'jr-ok') + '">Verdict: ' + s.verdict + '</p>' + (s.finding ? '<p class="jr-find">' + esc(s.finding) + '</p>' : '')),
  ticket: (s) => head('Ticket #2', 'Fields') + '<dl class="jr-fields"><dt>Status</dt><dd>' + s.col + '</dd><dt>Lane</dt><dd>' + s.lane + '</dd><dt>Pull request</dt><dd>#3 · ' + s.cr + '</dd><dt>Shipped</dt><dd><b>' + esc(s.shipped ?? '—') + '</b></dd></dl>',
  signal2: (s) => head('Issue #4 · a new Signal', 'Production deploy failed') + comment('factory bot · steward/production', 'The production deploy of release/2026.11.1 failed its health check on <code>/signout</code> (HTTP 500). Ticket #2 keeps its last good value: In release. Evidence: the deployment and its run log.')
    + '<div class="jr-tags">' + tags(['signal', 'source: deploy', 'env: production']) + '</div><p class="muted jr-p">Ticket #2 stays Done. The Release button is blocked until #4 is closed; intake/triage turns #4 into a new ticket with a regression case.</p>',
};

addStyle('journey', `
.jr { container-type: inline-size; }
.jr-top { display: grid; gap: 10px; }
.jr-ctl { display: flex; flex-wrap: wrap; gap: 8px; align-items: center; }
.jr-ctl .btn { min-width: 76px; }
.jr-hint { margin-left: auto; font-size: 13px; color: var(--muted); white-space: nowrap; }
.jr-steps { display: flex; flex-wrap: wrap; gap: 6px; list-style: none; margin: 0; padding: 0; }
.jr-chip { display: inline-flex; align-items: center; gap: 6px; min-height: 32px; padding: 4px 10px; border-radius: 8px; border: 1px solid var(--rule); background: var(--sheet); color: var(--muted); font: 500 13px var(--font); cursor: pointer; }
.jr-chip b { font: 500 12px var(--mono); }
.jr-chip:hover { border-color: var(--accent); }
.jr-chip.done { background: var(--accent-soft); color: var(--ink); border-color: transparent; }
.jr-chip[aria-current="step"] { background: var(--accent); color: var(--accent-ink); border-color: var(--accent); }
.jr-clock { display: grid; gap: 6px; padding: 10px 12px; border-radius: var(--r); background: var(--well); }
.jr-clockh { display: flex; justify-content: space-between; gap: 8px; font-size: 12px; color: var(--muted); text-transform: uppercase; letter-spacing: .08em; font-weight: 600; }
.jr-clockh i { font-style: normal; text-transform: none; letter-spacing: 0; font-weight: 400; }
.jr-ticks { display: flex; flex-wrap: wrap; gap: 4px 2px; align-items: center; list-style: none; margin: 0; padding: 0; }
.jr-ticks li { display: inline-flex; align-items: center; gap: 2px; }
.jr-ticks li + li::before { content: ""; width: 10px; height: 1px; background: var(--idle); margin-right: 2px; }
.jr-tick { font: 500 12px var(--mono); padding: 3px 9px; border-radius: 999px; border: 1px solid var(--rule); color: var(--muted); background: var(--sheet); white-space: nowrap; }
.jr-tick.past { color: var(--ink); }
.jr-tick.on { background: var(--accent); color: var(--accent-ink); border-color: var(--accent); }
.jr-cap { margin: 0; font-size: 14px; min-height: 2.9em; }
.jr-board { display: grid; grid-template-columns: repeat(6, minmax(0, 1fr)); gap: 6px; }
.jr-col { display: grid; grid-template-rows: auto 1fr; gap: 6px; min-width: 0; padding: 8px 6px; border-radius: var(--r); background: var(--well); transition: background .25s; }
.jr-col h4 { font-size: 12px; font-weight: 600; color: var(--muted); text-transform: uppercase; letter-spacing: .05em; line-height: 1.3; overflow-wrap: anywhere; }
.jr-col.on { background: var(--accent-soft); }
.jr-col.on h4 { color: var(--ink); }
.jr-cell { display: grid; align-content: start; gap: 6px; min-height: 150px; min-width: 0; }
.jr-card { display: grid; gap: 4px; min-width: 0; padding: 8px; border-radius: 8px; background: var(--sheet); border: 1px solid var(--rule); box-shadow: 0 1px 2px rgba(0,0,0,.06); font-size: 13px; line-height: 1.35; transition: opacity .25s; }
.jr-card .jr-id { font: 500 11px var(--mono); color: var(--muted); }
.jr-card b { font-weight: 600; overflow-wrap: anywhere; }
.jr-card.skip { opacity: .5; }
.jr-card small { font: 500 11px var(--mono); color: var(--you); }
.jr-card.new { border-color: var(--fail); }
.jr-tags { display: flex; flex-wrap: wrap; gap: 3px; min-width: 0; }
.jr-card .tag { white-space: nowrap; overflow: hidden; text-overflow: ellipsis; max-width: 100%; border-radius: 6px; }
.jr-detail { display: grid; grid-template-columns: minmax(0, 1fr) minmax(0, 1.3fr); gap: 14px; align-items: start; }
.jr-now { display: grid; gap: 8px; align-content: start; min-height: 170px; }
.jr-who { display: flex; flex-wrap: wrap; gap: 6px; align-items: center; font-size: 13px; color: var(--muted); }
.jr-who .actor { white-space: normal; }
.jr-now p { margin: 0; font-size: 16px; }
.jr-meta { font-size: 12px; color: var(--muted); font-family: var(--mono); }
.jr-art { display: grid; gap: 10px; align-content: start; min-width: 0; min-height: 300px; padding: 12px 14px; border: 1px solid var(--rule); border-radius: var(--r); background: var(--paper); font-size: 14px; line-height: 1.45; }
.jr-ah { display: grid; gap: 1px; }
.jr-ah b { font-size: 15px; overflow-wrap: anywhere; }
.jr-kind { font-size: 11px; text-transform: uppercase; letter-spacing: .08em; color: var(--muted); font-weight: 600; }
.jr-cm { display: grid; gap: 4px; padding: 8px 10px; border-radius: 8px; background: var(--sheet); border: 1px solid var(--rule); min-width: 0; overflow-wrap: break-word; }
.jr-by { display: flex; align-items: center; gap: 6px; font: 500 12px var(--mono); color: var(--muted); }
.jr-by i { width: 14px; height: 14px; border-radius: 50%; background: var(--agent-soft); border: 1px solid var(--agent); flex: none; }
.jr-by i.you { background: var(--you-soft); border-color: var(--you); }
.jr-p { margin: 0; font-size: 13px; }
.jr-crit, .jr-commits, .jr-checks, .jr-rows { margin: 0; padding: 0; list-style: none; display: grid; gap: 6px; }
.jr-crit { counter-reset: c; }
.jr-crit li { counter-increment: c; display: grid; grid-template-columns: auto minmax(0, 1fr) auto; gap: 8px; align-items: start; }
.jr-crit li::before { content: counter(c) "."; font: 500 12px var(--mono); color: var(--muted); padding-top: 2px; }
.jr-proof { background: var(--ci-soft); color: var(--ci); }
.jr-kv { display: flex; flex-wrap: wrap; gap: 6px 14px; align-items: center; font-size: 13px; }
.jr-st { font: 500 11px var(--mono); padding: 2px 8px; border-radius: 999px; text-transform: uppercase; letter-spacing: .04em; background: var(--well); color: var(--muted); border: 1px solid var(--rule); }
.jr-st.ready { background: var(--accent-soft); color: var(--accent); border-color: transparent; }
.jr-st.merged { background: var(--ci-soft); color: var(--ci); border-color: transparent; }
.jr-commits li { display: grid; grid-template-columns: auto minmax(0, 1fr); gap: 0 10px; }
.jr-commits code { grid-row: span 2; align-self: start; }
.jr-commits small { font-size: 12px; }
.jr-checks li { display: grid; grid-template-columns: 10px minmax(0, 9.5em) minmax(0, 1fr); gap: 8px; align-items: center; }
.jr-checks code { background: none; padding: 0; font-size: 13px; overflow-wrap: anywhere; }
.jr-checks small { font-size: 12px; color: var(--muted); }
.jr-rows li { display: grid; grid-template-columns: minmax(0, 1fr) auto; gap: 10px; align-items: baseline; font-size: 13px; }
.jr-rows b, .jr-verdict { font: 600 12px var(--mono); }
.jr-verdict { margin: 6px 0 0; font-size: 13px; }
.jr-ok { color: var(--pass); } .jr-bad { color: var(--fail); }
.jr-find { margin: 4px 0 0; padding: 6px 8px; border-radius: 6px; background: var(--fail-soft); font-size: 13px; }
.jr-fields { display: grid; grid-template-columns: auto minmax(0, 1fr); gap: 6px 16px; margin: 0; }
.jr-fields dt { color: var(--muted); font-size: 13px; } .jr-fields dd { margin: 0; }
.jr-foot { font-size: 13px; }
@container (max-width: 640px) {
  .jr-board { grid-template-columns: minmax(0, 1fr); gap: 4px; }
  .jr-col { grid-template-columns: 92px minmax(0, 1fr); grid-template-rows: none; align-items: center; padding: 6px 8px; }
  .jr-cell { min-height: 0; }
  /* On a phone the step text sits under the clock, so Next and its effect stay on one screen. */
  .jr-detail { display: contents; }
  .jr-now { min-height: 150px; order: 1; }
  .jr-board, .jr-art, .jr > .legend { order: 2; }
  .jr-col { min-height: 36px; padding-block: 4px; }
  .jr-art { min-height: 0; }
  .jr-hint { display: none; }
  .jr-checks li { grid-template-columns: 10px minmax(0, 1fr); }
  .jr-checks small { grid-column: 2; }
}
`);

let jrCount = 0;
VIZ.journey = function journey(el) {
  const id = 'jr' + ++jrCount;
  el.className = 'panel jr';
  el.tabIndex = 0;
  el.setAttribute('aria-label', 'A ticket’s journey, step by step. Use the left and right arrow keys to step.');
  el.innerHTML = '<div class="seg" role="radiogroup" aria-label="Scenario">' + SCENARIOS.map(([k, label], n) =>
    '<label><input type="radio" name="' + id + '" value="' + n + '"' + (n ? '' : ' checked') + '><span>' + label + '</span></label>').join('') + '</div>'
    + '<div class="jr-top"><div class="jr-ctl"><button class="btn" type="button" data-go="-1">Back</button><button class="btn primary" type="button" data-go="1">Next</button>'
    + '<button class="btn" type="button" data-play aria-pressed="false">Play</button><span class="jr-hint"><kbd>←</kbd> <kbd>→</kbd> to step</span></div>'
    + '<ol class="jr-steps" aria-label="Steps"></ol></div>'
    + '<div class="jr-clock"><div class="jr-clockh"><span>The clock</span><i>example times</i></div><ol class="jr-ticks"></ol><p class="jr-cap"></p></div>'
    + '<div class="jr-board">' + COLS.map((c) => '<section class="jr-col" data-col="' + c + '"><h4>' + c + '</h4><div class="jr-cell"></div></section>').join('') + '</div>'
    + '<div class="jr-detail"><div class="jr-now" aria-live="polite"></div><div class="jr-art"></div></div>'
    + '<div class="legend"><span>Who acts:</span><span class="actor world">the world</span><span class="actor agent">an agent skill</span><span class="actor ci">your CI or CD</span><span class="actor you">you</span><span>Example ticket #2 of a pilot run.</span></div>';
  const card = document.createElement('article'), card2 = document.createElement('article');
  card.className = 'jr-card';
  card2.className = 'jr-card new';
  card2.innerHTML = '<span class="jr-id">#4</span><b>Production deploy failed</b><span class="jr-tags">' + tags(['signal', 'source: deploy', 'env: production']) + '</span>';
  const cell = (c) => el.querySelector('[data-col="' + c + '"] .jr-cell');
  let sc = 0, steps = SCENARIOS[0][2], segs = ticks(steps), i = 0, timer = null;

  function load(n) {
    sc = n; steps = SCENARIOS[n][2]; segs = ticks(steps); i = 0;
    $('.jr-steps', el).innerHTML = steps.map((st, k) => '<li><button class="jr-chip" type="button" data-step="' + k + '"><b>' + (k + 1) + '</b>' + esc(st.label) + '</button></li>').join('');
    $('.jr-ticks', el).innerHTML = segs.map((g) => '<li><span class="jr-tick">' + esc(g.t) + '</span></li>').join('');
    card.remove(); card2.remove();
    render(false);
  }
  function render(move = true) {
    const st = steps[i], s = stateAt(steps, i);
    const before = move && card.isConnected ? card.getBoundingClientRect() : null;
    card.classList.toggle('skip', !!st.skip);
    card.innerHTML = '<span class="jr-id">#2</span><b>Show a goodbye message</b><span class="jr-tags">' + tags(s.hold ? [...s.tags, 'needs-you'] : s.tags) + '</span>' + (st.skip ? '<small>skipped: on hold</small>' : '');
    const target = cell(s.col);
    if (card.parentElement !== target) target.append(card);
    if (s.sig2) { if (card2.parentElement !== cell('Signals')) cell('Signals').append(card2); } else card2.remove();
    if (before && !reduced) {
      const after = card.getBoundingClientRect(), dx = before.left - after.left, dy = before.top - after.top;
      if (dx || dy) card.animate([{ transform: 'translate(' + dx + 'px,' + dy + 'px)' }, { transform: 'none' }], { duration: 420, easing: 'cubic-bezier(.2,.7,.2,1)' });
    }
    const focus = st.focus ?? s.col;
    el.querySelectorAll('.jr-col').forEach((c) => c.classList.toggle('on', c.dataset.col === focus));
    el.querySelectorAll('.jr-tick').forEach((t, k) => { t.classList.toggle('on', k === st.seg); t.classList.toggle('past', k < st.seg); });
    $('.jr-cap', el).textContent = segs[st.seg].cap;
    $('.jr-now', el).innerHTML = '<span class="jr-meta">Step ' + (i + 1) + ' of ' + steps.length + ' · ' + esc(st.t) + '</span>'
      + '<div class="jr-who">' + st.who.map(([k, n]) => '<span class="actor ' + k + '">' + esc(n) + '</span>').join('<span aria-hidden="true">→</span>') + '</div>'
      + '<p>' + esc(st.say) + '</p>';
    $('.jr-art', el).innerHTML = ART[st.art](s);
    el.querySelectorAll('.jr-chip').forEach((b, k) => { b.classList.toggle('done', k < i); if (k === i) b.setAttribute('aria-current', 'step'); else b.removeAttribute('aria-current'); });
    const prevB = $('[data-go="-1"]', el), nextB = $('[data-go="1"]', el);
    // A button that turns disabled while focused would drop focus to the page: hand it to the other one first.
    if (i === 0 && document.activeElement === prevB) nextB.focus({ preventScroll: true });
    if (i === steps.length - 1 && document.activeElement === nextB) prevB.focus({ preventScroll: true });
    prevB.disabled = i === 0;
    nextB.disabled = i === steps.length - 1;
  }
  const go = (n) => { const m = Math.max(0, Math.min(steps.length - 1, n)); if (m !== i) { i = m; render(); } };
  function stop() { clearInterval(timer); timer = null; const p = $('[data-play]', el); p.textContent = 'Play'; p.setAttribute('aria-pressed', 'false'); }
  function play() {
    if (i === steps.length - 1) { i = 0; render(false); }
    const p = $('[data-play]', el); p.textContent = 'Pause'; p.setAttribute('aria-pressed', 'true');
    timer = setInterval(() => { if (!el.isConnected) return stop(); go(i + 1); if (i === steps.length - 1) stop(); }, 2600);
  }
  // Any click other than Play stops the playback, inside the panel or out of it.
  const outside = (e) => { if (!el.isConnected) return document.removeEventListener('pointerdown', outside, true); if (timer && !e.target.closest?.('[data-play]')) stop(); };
  document.addEventListener('pointerdown', outside, true);
  el.addEventListener('click', (e) => {
    const g = e.target.closest('[data-go]'), k = e.target.closest('[data-step]');
    if (g) { stop(); go(i + Number(g.dataset.go)); }
    if (k) { stop(); go(Number(k.dataset.step)); }
    if (e.target.closest('[data-play]')) { if (timer) stop(); else play(); }
  });
  el.addEventListener('change', (e) => { if (e.target.name === id) { stop(); load(Number(e.target.value)); } });
  el.addEventListener('keydown', (e) => {
    if (e.target.matches('input') || (e.key !== 'ArrowRight' && e.key !== 'ArrowLeft')) return;
    e.preventDefault(); stop(); go(i + (e.key === 'ArrowRight' ? 1 : -1));
  });
  load(0);
};
}
