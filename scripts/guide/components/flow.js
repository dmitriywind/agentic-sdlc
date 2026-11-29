// VIZ.flow: the whole ticket flow as one theme-aware figure: ORCHESTRATION (who acts, GitHub, the four tasks, the tiers)
// above, TICKET FLOW (nine stages, the event on each arrow, the model of each step) below. Step names, events and tiers
// match skills/*/SKILL.md metadata and skills/sdlc/routes.yml. Colours are the page tokens, so it follows the theme.
{
const SVG = `<svg viewBox="0 0 1040 1500" role="img" aria-label="Top: monitoring, you and the board page act on the product's GitHub repo. Its issue, pull request and release events wake three Claude tasks, and an hourly task reads everything else. Each task runs a router that starts one step on that step's model, and the step writes back to GitHub. Bottom: nine stages from Intake to Production, with the native GitHub event on each arrow.">
  <defs>
    <marker id="flow-a" viewBox="0 0 8 8" refX="7" refY="4" markerWidth="8" markerHeight="8" orient="auto-start-reverse"><path d="M0,0 L8,4 L0,8 z" style="fill: currentColor"/></marker>
    <marker id="flow-r" viewBox="0 0 8 8" refX="7" refY="4" markerWidth="8" markerHeight="8" orient="auto-start-reverse"><path d="M0,0 L8,4 L0,8 z" style="fill: var(--loop)"/></marker>
  </defs>

  <!-- ===== Orchestration ===== -->
  <text x="20" y="22" font-size="12" font-weight="600" letter-spacing="1.2" style="font-family: var(--sans); fill: var(--muted)">ORCHESTRATION</text>
  <g font-size="13" font-weight="600" style="font-family: var(--sans)" fill="currentColor">
    <text x="20" y="52">Who acts</text><text x="300" y="52">GitHub · the product repo</text><text x="640" y="52">Claude tasks</text>
  </g>

  <rect x="20" y="70" width="200" height="44" rx="6" style="fill: var(--bg); stroke: var(--product)" stroke-width="1.5" stroke-dasharray="5 3"/>
  <rect x="20" y="128" width="200" height="44" rx="6" style="fill: var(--owner-tint); stroke: var(--owner)" stroke-width="1.5"/>
  <rect x="20" y="186" width="200" height="44" rx="6" style="fill: var(--owner-tint); stroke: var(--owner)" stroke-width="2.5"/>
  <rect x="300" y="70" width="260" height="160" rx="6" style="fill: var(--bg); stroke: currentColor" stroke-width="1.5"/>
  <g style="fill: var(--agent-tint); stroke: var(--agent)" stroke-width="1.5">
    <rect x="640" y="70" width="220" height="44" rx="6"/><rect x="640" y="128" width="220" height="44" rx="6"/>
    <rect x="640" y="186" width="220" height="44" rx="6"/><rect x="640" y="244" width="220" height="44" rx="6"/>
  </g>
  <g fill="none" style="stroke: var(--agent)" stroke-width="1.6" stroke-linecap="round">
    <circle cx="838" cy="266" r="11"/>
    <path d="M838 266 V259 M838 266 H844"/>
  </g>
  <rect x="640" y="312" width="380" height="64" rx="6" style="fill: var(--bg); stroke: var(--agent)" stroke-width="1.5"/>
  <g style="fill: var(--agent-tint); stroke: var(--agent)" stroke-width="1">
    <rect x="652" y="342" width="112" height="24" rx="12"/><rect x="776" y="342" width="112" height="24" rx="12"/><rect x="900" y="342" width="108" height="24" rx="12"/>
  </g>

  <g fill="none" stroke="currentColor" stroke-width="1.5">
    <path d="M220 92 H298" marker-end="url(#flow-a)"/>
    <path d="M220 150 H298" marker-end="url(#flow-a)"/>
    <path d="M120 172 V184" marker-end="url(#flow-a)"/>
    <path d="M220 200 H298" marker-end="url(#flow-a)"/>
    <path d="M298 218 H222" marker-end="url(#flow-a)"/>
    <path d="M560 92 H638" marker-end="url(#flow-a)"/>
    <path d="M560 150 H638" marker-end="url(#flow-a)"/>
    <path d="M560 208 H638" marker-end="url(#flow-a)"/>
    <path d="M860 92 H880 M860 150 H880 M860 208 H880 M860 266 H880 M880 92 V310"/>
    <path d="M880 296 V310" marker-end="url(#flow-a)"/>
    <path d="M640 352 H430 V232" marker-end="url(#flow-a)"/>
  </g>

  <g font-size="12" font-weight="500" style="font-family: var(--mono)" fill="currentColor">
    <text x="32" y="90">Monitoring</text><text x="32" y="148">You</text><text x="32" y="206">Board page</text>
    <text x="652" y="90">sdlc-issues</text><text x="652" y="148">sdlc-prs</text><text x="652" y="206">sdlc-releases</text><text x="652" y="264">sdlc-cycle</text>
    <text x="664" y="359">fast · Haiku</text><text x="788" y="359">balanced · Sonnet</text><text x="912" y="359">deep · Opus</text>
  </g>
  <g font-size="11" style="font-family: var(--sans); fill: var(--muted)">
    <text x="32" y="106">opens a signal issue</text><text x="32" y="164">comments, 4 action labels</text><text x="32" y="222">every ticket, every run</text>
    <text x="312" y="94">issues: the board, 6 labels</text>
    <text x="312" y="116">the ledger: the hourly heartbeat</text>
    <text x="312" y="138">pull requests: draft, ready, merged</text>
    <text x="312" y="160">product CI/CD and its deployments</text>
    <text x="312" y="182">releases</text>
    <text x="230" y="196">labels</text><text x="230" y="234">reads</text>
    <text x="566" y="86">Issue</text><text x="566" y="144">PR</text><text x="566" y="202">Release</text>
    <text x="652" y="106">Issue opened, labeled</text><text x="652" y="164">PR opened, synchronized, labeled</text>
    <text x="652" y="222">Release published</text><text x="652" y="280">every hour: CI, CD, the rest</text>
    <text x="890" y="140">each task:</text><text x="890" y="156">a router (the CLI</text><text x="890" y="172">call next) starts</text><text x="890" y="188">the due step</text>
    <text x="652" y="332">the step runs as a subagent on its tier's model</text>
    <text x="440" y="370">writes comments, PRs, merges</text>
  </g>

  <path d="M20 400 H1020" style="stroke: var(--rule)" stroke-width="1"/>

  <!-- ===== Ticket flow ===== -->
  <text x="20" y="424" font-size="12" font-weight="600" letter-spacing="1.2" style="font-family: var(--sans); fill: var(--muted)">TICKET FLOW</text>

  <g style="font-family: var(--sans)" fill="currentColor">
    <g font-size="14" font-weight="600">
      <text x="20" y="484">1 Intake</text><text x="20" y="604">2 Plan</text><text x="20" y="724">3 Build</text>
      <text x="20" y="844">4 Review</text><text x="20" y="964">5 Checks</text><text x="20" y="1084">6 Merge</text>
      <text x="20" y="1204">7 Staging</text><text x="20" y="1324">8 Release</text><text x="20" y="1444">9 Production</text>
    </g>
    <g font-size="11" style="font-family: var(--mono); fill: var(--muted)">
      <text x="20" y="502">signal · idea</text><text x="20" y="622">open issue</text><text x="20" y="742">spec, no ready PR</text>
      <text x="20" y="862">draft PR</text><text x="20" y="982">ready PR</text><text x="20" y="1102">ready PR</text>
      <text x="20" y="1222">closed · staging</text><text x="20" y="1342">release issue</text><text x="20" y="1462">closed · production</text>
    </g>
  </g>

  <g fill="none" stroke="currentColor" stroke-width="1.5">
    <path d="M315 518 V578" marker-end="url(#flow-a)"/>
    <path d="M715 518 V549 H315"/>
    <path d="M515 638 V698" marker-end="url(#flow-a)"/>
    <path d="M915 758 V789 H315 V818" marker-end="url(#flow-a)"/>
    <path d="M515 878 V909 H315 V938" marker-end="url(#flow-a)"/>
    <path d="M315 998 V1058" marker-end="url(#flow-a)"/>
    <path d="M315 1029 H515 V1058" marker-end="url(#flow-a)"/>
    <path d="M515 1118 V1149 H315 V1178" marker-end="url(#flow-a)"/>
    <path d="M515 1238 V1269 H315 V1298" marker-end="url(#flow-a)"/>
    <path d="M515 1358 V1389 H315 V1418" marker-end="url(#flow-a)"/>
    <path d="M600 489 H628" marker-end="url(#flow-a)"/>
    <path d="M400 609 H428" marker-end="url(#flow-a)"/>
    <path d="M400 729 H428" marker-end="url(#flow-a)"/><path d="M600 729 H628" marker-end="url(#flow-a)"/><path d="M800 729 H828" marker-end="url(#flow-a)"/>
    <path d="M400 849 H428" marker-end="url(#flow-a)"/>
    <path d="M400 969 H428" marker-end="url(#flow-a)"/>
    <path d="M400 1089 H428" marker-end="url(#flow-a)"/>
    <path d="M400 1209 H428" marker-end="url(#flow-a)"/>
    <path d="M400 1329 H428" marker-end="url(#flow-a)"/>
    <path d="M400 1449 H428" marker-end="url(#flow-a)"/>
  </g>
  <g font-size="11" style="font-family: var(--mono); fill: var(--fg)">
    <text x="325" y="452">Issue opened · signal</text>
    <text x="325" y="542">same run</text>
    <text x="525" y="674">hourly: top Ready ticket</text>
    <text x="325" y="811">PR opened (draft)</text>
    <text x="325" y="931">PR marked ready</text>
    <text x="325" y="1018">CI green</text>
    <text x="305" y="1050" text-anchor="end">other lanes</text>
    <text x="425" y="1024">fast lane</text>
    <text x="325" y="1144">merged · Closes #n</text>
    <text x="325" y="1264">every closed ticket on staging</text>
    <text x="325" y="1384">Release published</text>
  </g>

  <g fill="none" style="stroke: var(--loop)" stroke-width="1.5" stroke-dasharray="5 4">
    <path d="M230 849 H212 V729 H228" marker-end="url(#flow-r)"/>
    <path d="M600 1209 H1020 V436 H315 V458" marker-end="url(#flow-r)"/>
    <path d="M600 1449 H1020 V1209"/>
  </g>
  <g font-size="11" style="font-family: var(--mono); fill: var(--loop)">
    <text x="204" y="789" text-anchor="middle" transform="rotate(-90 204 789)">findings · rework</text>
    <text x="1012" y="840" text-anchor="middle" transform="rotate(-90 1012 840)">red run → Signal</text>
  </g>

  <!-- agent boxes -->
  <g style="fill: var(--agent-tint); stroke: var(--agent)" stroke-width="1.5">
    <rect x="230" y="460" width="170" height="58" rx="6"/><rect x="430" y="460" width="170" height="58" rx="6"/>
    <rect x="230" y="580" width="170" height="58" rx="6"/><rect x="430" y="580" width="170" height="58" rx="6"/>
    <rect x="230" y="700" width="170" height="58" rx="6"/><rect x="430" y="700" width="170" height="58" rx="6"/><rect x="630" y="700" width="170" height="58" rx="6"/><rect x="830" y="700" width="170" height="58" rx="6"/>
    <rect x="230" y="820" width="170" height="58" rx="6"/><rect x="430" y="820" width="170" height="58" rx="6"/>
    <rect x="430" y="940" width="170" height="58" rx="6"/>
    <rect x="430" y="1060" width="170" height="58" rx="6"/>
    <rect x="430" y="1180" width="170" height="58" rx="6"/>
    <rect x="430" y="1300" width="170" height="58" rx="6"/>
    <rect x="430" y="1420" width="170" height="58" rx="6"/>
  </g>
  <g style="fill: var(--owner-tint); stroke: var(--owner)" stroke-width="1.5">
    <rect x="630" y="460" width="170" height="58" rx="6"/>
    <rect x="230" y="1060" width="170" height="58" rx="6"/>
    <rect x="230" y="1300" width="170" height="58" rx="6"/>
  </g>
  <g style="fill: var(--bg); stroke: var(--product)" stroke-width="1.5" stroke-dasharray="5 3">
    <rect x="230" y="940" width="170" height="58" rx="6"/>
    <rect x="230" y="1180" width="170" height="58" rx="6"/>
    <rect x="230" y="1420" width="170" height="58" rx="6"/>
  </g>

  <g font-size="12" font-weight="500" style="font-family: var(--mono)" fill="currentColor">
    <text x="242" y="479">intake/triage</text><text x="442" y="479">learn/propose</text><text x="642" y="479">approve idea</text>
    <text x="242" y="599">plan/groom</text><text x="442" y="599">plan/shape</text>
    <text x="242" y="719">build/feedback</text><text x="442" y="719">build/build</text><text x="642" y="719">build/verify</text><text x="842" y="719">build/open-pr</text>
    <text x="242" y="839">review/review</text><text x="442" y="839">review/ready</text>
    <text x="242" y="959">product CI</text><text x="442" y="959">steward/pr</text>
    <text x="242" y="1079">approve PR</text><text x="442" y="1079">merge/land</text>
    <text x="242" y="1199">product CD</text><text x="442" y="1199">steward/staging</text>
    <text x="242" y="1319">Release button</text><text x="442" y="1319">ship/cut</text>
    <text x="242" y="1439">product CD</text><text x="442" y="1439">steward/production</text>
  </g>
  <g font-size="11" style="font-family: var(--sans); fill: var(--muted)">
    <text x="242" y="495">Signal → Backlog</text><text x="442" y="495">opens an SDLC idea</text><text x="642" y="495">label approved</text>
    <text x="242" y="615">priority, split</text><text x="442" y="615">writes the spec</text>
    <text x="242" y="735">comments → fix list</text><text x="442" y="735">tests first, then code</text><text x="642" y="735">full verify, preview</text><text x="842" y="735">opens or updates PR</text>
    <text x="242" y="855">diff against the spec</text><text x="442" y="855">marks ready, picks lane</text>
    <text x="242" y="975">ruleset requires it</text><text x="442" y="975">red → build/feedback</text>
    <text x="242" y="1095">label approved</text><text x="442" y="1095">waits for green, merges</text>
    <text x="242" y="1215">deploy, e2e, smoke</text><text x="442" y="1215">red → Signal</text>
    <text x="242" y="1335">opens a release issue</text><text x="442" y="1335">checks, branch, Release</text>
    <text x="242" y="1455">production deploy</text><text x="442" y="1455">red → Signal</text>
  </g>
  <g font-size="10.5" style="font-family: var(--mono); fill: var(--agent)">
    <text x="242" y="511">fast · Haiku</text><text x="442" y="511">deep · Opus</text>
    <text x="242" y="631">balanced · Sonnet</text><text x="442" y="631">deep · Opus</text>
    <text x="242" y="751">balanced · Sonnet</text><text x="442" y="751">balanced · Sonnet</text><text x="642" y="751">balanced · Sonnet</text><text x="842" y="751">fast · Haiku</text>
    <text x="242" y="871">balanced · Sonnet</text><text x="442" y="871">fast · Haiku</text>
    <text x="442" y="991">fast · Haiku</text>
    <text x="442" y="1111">fast · Haiku</text>
    <text x="442" y="1231">fast · Haiku</text>
    <text x="442" y="1351">fast · Haiku</text>
    <text x="442" y="1471">fast · Haiku</text>
  </g>
  <g font-size="10.5" style="font-family: var(--mono); fill: var(--muted)">
    <text x="642" y="511">on the board page</text>
    <text x="242" y="991">product's own</text>
    <text x="242" y="1111">on the board page</text>
    <text x="242" y="1231">records a deployment</text>
    <text x="242" y="1351">blocked until ready</text>
    <text x="242" y="1471">records a deployment</text>
  </g>
</svg>`;
VIZ.flow = (el) => {
  addStyle('flow', `
    .flow .scroll { overflow-x: auto; border: 1px solid var(--rule); border-radius: 8px; background: var(--bg); }
    .flow .scroll svg { display: block; width: 100%; min-width: 760px; height: auto; color: var(--fg); }
    .flow figcaption { color: var(--muted); font-size: 14px; margin-top: 10px; }`);
  el.innerHTML = '<figure class="flow" style="margin:20px 0"><div class="legend"><span><i class="sw agent"></i>Agent</span><span><i class="sw owner"></i>You</span>'
    + '<span><i class="sw product"></i>The product\'s own GitHub setup</span><span><i class="sw loop"></i>Goes back</span></div>'
    + '<div class="scroll" tabindex="0" role="group" aria-label="Ticket flow diagram, scrolls sideways on a phone">' + SVG + '</div>'
    + '<figcaption>Read the top first: an event wakes one task, and the hourly task reads the rest. Then read each row of the ticket flow left to right and go down. The text on an arrow is the GitHub event that starts the next step; "same run" means it follows at once. Red dashed lines go back.</figcaption></figure>';
};
}
