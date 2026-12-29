import type * as M from './models.js';
import { findAll } from './dom.js';
export function liveRate(r: M.PerformanceSample){return r ? r.tps.toFixed(2)+' TPS · '+r.transactions+' transactions · '+r.credits+' credits · '+r.votes+' votes excluded' : 'Waiting for local status'}
function operationsView({ head, state, panel, icon, tabs, a, kv, num, evidence, btn, esc }: M.UI<'head'|'panel'|'icon'|'tabs'|'a'|'kv'|'num'|'evidence'|'btn'|'esc'>&{state:M.State}) {
  const part = location.pathname.split('/')[2],
    r = evidence.servers,
    q = evidence.throughput,
    g = evidence.readiness;
  const nav = tabs([
    ['/network', 'Validator status'],
    ['/operations', 'Server tests'],
    ['/operations/speed', 'Throughput'],
    ['/operations/release', 'Readiness'],
    ['/community', 'Community lab'],
  ]);
  const jump = (slug: string, label: string) => a('/developers/' + slug, label, 'arrow-up-right', 'textlink');
  const check = (t: string, v: unknown, ok = true) =>
    `<div class="opcheck ${ok ? '' : 'waiting'}">${icon(ok ? 'circle-check' : 'clock-3', 16)}<span>${t}</span><b>${v}</b></div>`;
  const f = (n: number) => num(Math.round(n));
  if (part === 'speed') {
    const best = q.featured, x = evidence.fast;
    const max = Math.max(...q.results.map((x) => Math.max(...x.trials)));
    const runs: {size:string|number;label?:string;tps:number;pipeline?:boolean;capturedAt?:string}[] = [{ size: '0.3', label: 'Baseline · 32', tps: q.baseline.tps }, ...q.results];
    const rows = runs
      .map(
        (x, i) =>
          `<button type="button" data-measure="${i}" class="runrow" aria-pressed="${best.capturedAt === x.capturedAt}"><span>${x.label || x.size + ' TX · ' + (x.pipeline ? 'Overlap' : 'Sequential')}</span><svg aria-hidden="true" viewBox="0 0 500 24" preserveAspectRatio="none"><rect width="500" height="24" rx="5" fill="#27273e"/><rect class="fill" width="${(500 * x.tps) / max}" height="24" rx="5" fill="${i === 0 ? '#a796f3' : '#60ebdc'}"/></svg><strong>${x.tps.toFixed(1)}</strong></button>`,
      )
      .join('');
    return (
      head(
        'Benchmark • Signing through commit',
        'Payment throughput',
        `Sustained local runs reached ${evidence.sustained[0].tps.toFixed(2)} and ${evidence.sustained[1].tps.toFixed(2)} TPS. Compare the shorter trials below or rerun them with fresh keys.`,
      ) +
      nav +

      `<section class="velocity">
        <div class="v-intro"><div class="eyebrow">${icon('shield-check',17)} Hybrid 04 · Both signatures required</div>
        <h2>${x.pipeline.medianTPS.toFixed(2)} <span>TPS</span></h2>
        <strong>V0.11 · Individually signed · 3-trial median</strong>
        <p>One computer, four validators. Every payment and vote uses ML-DSA-65 and SLH-DSA-SHA2-192f. Six batches of 24 instructions settle together after the last signature check.</p>
        <div class="actions"><button id="runfast" class="btn primary">${icon('play',15)} Run hybrid test</button><button class="textlink" id="releasefast">Release data ↗</button></div>
        </div>
        <div class="v-chart"><div class="v-ring"><svg viewBox="0 0 260 260" aria-hidden="true">
          <g fill="none" transform="rotate(130 130 130)">
            <circle cx="130" cy="130" r="117" pathLength="360" stroke="#414057" stroke-width="7" stroke-dasharray="1 4"/>
            ${[x.pipeline.medianTPS,x.matched.medianTPS,x.baselineTPS].map((v,i)=>`<circle cx="130" cy="130" r="${102-i*14}" pathLength="360" stroke="#38354a" stroke-width="8" stroke-dasharray="280 360"/><circle class="sweep" cx="130" cy="130" r="${102-i*14}" pathLength="360" stroke="${['#ddff53','#5defd9','#ba9cf9'][i]}" stroke-width="8" stroke-linecap="round" stroke-dasharray="${280*v/x.pipeline.medianTPS} 360"/>`).join('')}
          </g></svg>
          <div><b>${(x.matched.medianTPS/x.baselineTPS).toFixed(2)}×</b><small>32 payments</small></div>
        </div>
        <div class="v-legend">${[['Atomic · 144',x.pipeline.medianTPS],['Matched · 32',x.matched.medianTPS],['V0.5 · 32',x.baselineTPS]].map(([k,v])=>`<div><i></i>${k}<b>${Number(v).toFixed(2)} TPS</b></div>`).join('')}</div></div>
      </section>
      <div class="v-live">${icon('activity',18)}<b>Live node · 60s</b><span id="recent-rate">${liveRate(state.recentPerformance)}</span></div>
      <div id="fast-result" aria-live="polite"></div>
      <section class="v-panels">
        ${panel('gauge','Payment trials', x.pipeline.runs.map((u,i)=>kv('Run 0'+(i+1),u.tps.toFixed(2)+' TPS')).join('')+kv('Batch size','24 payments')+kv('P95 receipt interval',Math.round(x.pipeline.p95ReceiptIntervalMs)+' ms')+'<p class="hint">Each trial sent six batches over HTTP. The median includes signing, votes and local storage. The 32-payment test used four batches of eight.</p>')}
        ${panel('layers-3','Bulk payouts',kv('Credits per second',f(x.payout.medianCreditsPerSecond))+kv('Payout TPS',x.payout.medianTPS.toFixed(2))+kv('Recipients per payout',f(x.payout.recipients))+kv('Payouts per trial','4')+kv('Pinned credits/s',f(x.pinnedPayout.medianCreditsPerSecond))+kv('Pinned payout TPS',x.pinnedPayout.medianTPS.toFixed(3))+'<p class="hint">The pinned run verifies signed receipts and sends two lists per block. One signature pair covers a full list. One payout counts as one transaction, even when it credits 2,048 wallets.</p>'+a('/payments/batch','Prepare a payout','arrow-up-right','textlink'))}
        ${panel('server','Four HTTP servers',kv('Signed payments',num(r.measurements.finalizedDistinctPayments))+kv('Batch size',r.measurements.paymentsPerBatch+' payments')+kv('Signing to commit',r.measurements.endToEndTps.toFixed(2)+' TPS')+kv('P95 batch time',r.measurements.p95BatchMs.toFixed(1)+' ms')+'<p class="hint">Separate test on one host. The client waited for each receipt before sending the next batch.</p>'+a('/operations','Run server test','arrow-up-right','textlink'))}
      </section>
      <p class="hint v-scope">${esc(x.cpu)} · ${x.logicalCores} logical cores · Node ${esc(x.node)} · 3 trials per workload. Setup, faucet, recipient keys and final replay excluded. Local measurements only. ${jump('speed','Measurement guide')}</p>
      <section class="v-long panel">
      <div class="v-longtitle"><div class="eyebrow">${icon('activity',16)} Sustained transfers · 256 recipients</div><button id="savelong" class="textlink">Save trials ↗</button></div>
      <p class="hint">V0.11 · One run shared a process with the signer. The second ran the RPC server in a separate process. Each ran for at least 60 seconds on one computer. Every payment used two signatures. Certificates and balances were checked after timing.</p>
      ${evidence.sustained.map(d=>`<div class="v-trial"><b>${d.tps.toFixed(2)} TPS</b><span>${d.batchSize} · ${d.dedicatedRPC?'Separate':'Shared'} RPC</span><span>${f(d.payments)} payments</span><span>${(d.elapsedMs/1000).toFixed(2)} seconds</span><span>${f(d.votes)} votes excluded</span></div>`).join('')}
      </section>
      <div class="eyebrow v-archive">${icon('database',15)}Historical measurements · ML-DSA only · V0.3 – V0.5</div>` +
      `<section class="speedgrid"><div class="panel"><div class="eyebrow">${icon('activity', 18)}Median finality rate <span>TX / second</span></div><div class="bars">${rows}</div><p class="hint">Select a result to inspect its measurements. Overlap lets the wallet sign the next batch while validators commit the current batch. Each new setting ran three times.</p></div>
     <section class="panel performance"><div class="eyebrow">${icon('gauge')}Selected run</div><div id="measurement"></div></section></section>
     `
    );
  }
  if (part === 'release') {
    return (
      head(
        'Local review • v0.11.0',
        'Release readiness',
        'Review the local rehearsal, check signing thresholds and see which public launch decisions are still open.',
      ) +
      nav +
      `<div class="gatebar"><div>${icon('shield-check', 25)}<div>Local rehearsal <strong>${g.localPassed ? 'Passed' : 'Review needed'}</strong></div></div><div>${icon('lock', 24)}<div>Public testnet<strong>Closed</strong></div></div><div>${icon('lock-keyhole', 24)}<div>Mainnet<strong>Blocked</strong></div></div></div>
      <div class="split below"><div class="stack">${panel('check-check', 'Rehearsal results', check('Genesis accounting', '200M issued · 1B cap') + check('Source manifest', g.manifest.files + ' files') + check('Recovery after restart', g.recovery.restartVerified ? 'Passed' : 'Pending', g.recovery.restartVerified) + check('Finality without quorum', 'Blocked') + check('Signed upgrade votes', g.approvals.upgradeVotes + ' of 4') + check('Signed grant votes', g.approvals.grantVotes + ' of 4') + '<p class="hint">Test keys and sample proposals only. These votes do not upgrade the network, authorize a payment or certify the release.</p>')}
      ${panel('users', 'Community testing', `<p class="hint">Organize testers, track findings, draft grants and plan upgrade reviews on this computer.</p>${a('/community', 'Open community lab', 'arrow-up-right', 'btn compact')}`)}</div>
      <div class="stack">${panel('lock', 'Outstanding decisions', g.blockers.map((b, i) => `<div class="blocker"><b>0${i + 1}</b><span>${esc(b)}</span></div>`).join('') + `<div class="actions">${jump('release', 'Release policy')}</div>`)}
      ${panel('fingerprint', 'Local key protection', kv('Faucet & validators', 'AES-256-GCM') + kv('Vault', state.vault === 'windows-user' ? 'Windows CurrentUser' : 'Scrypt passphrase') + kv('Validator signature', [3,4].includes(atob(state.validatorKeys[0]).charCodeAt(0))?'ML-DSA + SLH-DSA':'ML-DSA-65') + `<p class="hint">The browser API uses loopback HTTP. Keys in use rely on the operating system. No independent security audit has been completed.</p>${jump('vault', 'Backup guide')}`)}</div></div>`
    );
  }
  const tiers = ['01', '02', '03', '04']
    .map(
      (id, i) =>
        `<div class="rack"><div class="racktitle"><i></i>V${id}</div><div class="tower">${Array.from({ length: 4 }, (_, k) => `<div class="rackunit"><b></b><i></i><i></i></div>`).join('')}</div><div class="rackline"></div></div>`,
    )
    .join('');
  return (
    head(
      'Peer operations • Single host',
      'Local operations',
      'Launch four temporary local servers. Stop a proposer, verify the remaining quorum and check the recovered history.',
    ) +
    nav +
    `<section class="op-services" aria-label="Live local services">
      <div class="op-services-header"><div class="eyebrow">${icon('activity',17)} Service status</div>
      ${jump('preview-services','Local setup')}</div>
      <div class="op-service-grid">
      ${[['network','Validator mesh'],['layers-3','Verified Explorer'],['cpu','Mining pool']].map(([mark,title],i)=>
        '<article data-local-service="'+i+'"><div><span>'+icon(mark,17)+title+'</span><i></i></div><strong>Checking</strong><p>Reading local status</p><a class="textlink" hidden>Open '+title+icon('arrow-up-right',15)+'</a></article>'
      ).join('')}</div>
      <div class="op-guides">${jump('private-operators','Private validators')}${jump('deposit-index','Deposit index')}${jump('mining-pools','Pool guide')}</div>
    </section>
    <section class="rigintro"><div class="rigleft"><div class="eyebrow">${icon('server', 17)}Independent server test</div><h2>Four servers. Six links.</h2><p>Each server creates and protects its own signing and key-exchange keys. All four approve the same network configuration before they start.</p><div class="actions"><button id="drill" class="btn primary">${icon('play', 16)}Run server test</button>${jump('servers', 'Setup guide')}</div><p class="hint" id="drillnote" aria-live="polite">Temporary test data only. The preview ledger and wallet stay untouched.</p></div>
   <div class="rackart" aria-label="Illustration of four local servers"><div class="rackrow">${tiers}</div><div class="rackfoot">ML-KEM-768 · TLS 1.3 · HYBRID 04</div></div></section>
   <div id="drillreport" aria-live="polite"></div>
   <div class="split below">${panel('shield-check', 'Recorded checks', check('Encrypted signing keys', '4 of 4') + check('Encrypted KEM keys', '4 of 4') + check('Altered configuration', 'Rejected') + check('Invalid payment', 'Rejected') + check('Wrong password', 'Rejected') + check('Certificate replay', 'Passed') + `<p class="hint">Results from the release test. Four loopback API ports and four peer ports share one computer. Public admission is disabled.</p>`)}
   ${panel('layers-3', 'Other experiments', `<div class="stack">${a('/operations/speed', 'Compare signed transfer rates', 'gauge')}${a('/operations/release', 'Check release readiness', 'list-filter')}${a('/network', 'Inspect the active preview mesh', 'network')}${a('/mining', 'Try a proof of work', 'cpu')}</div>`)}</div>`
  );
}
function mountOperations({ rpc, notify, fail, downloadJson, popup, btn, modal, esc, evidence }: M.UI<'rpc'|'notify'|'fail'|'downloadJson'|'popup'|'btn'|'modal'|'esc'|'evidence'>) {
  const $ = (s: string) => document.querySelector<HTMLButtonElement>(s)!,
    q = evidence.throughput;
  const services=$('.op-services');
  if(services){
    const update=(id:number,ok:boolean,label:string,detail:string,url?:string)=>{
      const card=services.querySelector<HTMLElement>('[data-local-service="'+id+'"]')!;
      card.dataset.status=ok?'online':'waiting';
      card.querySelector('strong')!.textContent=label;
      card.querySelector('p')!.textContent=detail;
      const link=card.querySelector('a')!;
      link.hidden=!url;
      if(!url){link.removeAttribute('href');return}
      link.href=url;
      if(id!==0){link.target='_blank';link.rel='noopener noreferrer'}
    };
    const endpoint=(s: {online:boolean;port:number},path: string)=>s?.online&&Number.isSafeInteger(s.port)&&s.port>0&&s.port<=65535
      ?'http://127.0.0.1:'+s.port+path:undefined;
    const checkServices=async()=>{
      if(!services.isConnected)return;
      if(!document.hidden){
        try{
          const s=await rpc('status');
          if(!services.isConnected)return;
          const peers=s.validators.filter((v:M.Validator)=>v.online&&v.height===s.height).length;
          const {reader,pool}=s.companions||{};
          const sync=reader?.online&&reader.connected&&reader.tip===s.tip&&reader.height===s.height;
          update(0,peers===4,peers+' / 4 at tip','Block #'+s.height+' · '+s.quorum+' votes required','/network');
          update(1,sync,sync?'In sync':!reader?'Separate launch':!reader.online?'Unavailable':reader.connected?'Catching up':'Offline',
            reader?.online?'Block #'+reader.height+' · Read only':'Start both services with npm run preview',endpoint(reader,'/explorer'));
          update(2,pool?.online,pool?.online?'Viewer online':pool?'Unavailable':'Optional',
            pool?.online?'Read only · Check shares and payouts':'Set OTH_POOL_DIR to enable the viewer',endpoint(pool,'/'));
        }catch{
          for(let i=0;i<3;i++)update(i,false,'Unavailable','Waiting for the local node');
        }
      }
      if(services.isConnected)setTimeout(checkServices,3500);
    };
    checkServices();
  }
  const measurements = $('#measurement');
  if (measurements) {

    const btnRun=$('#runfast'), areaFast=$('#fast-result');
    $('#savelong').onclick=()=>downloadJson('Orethium-sustained.json',evidence.sustained);
    $('#releasefast').onclick=()=>downloadJson('Orethium-'+evidence.fast.version+'-performance.json',evidence.fast);
    let querying=false;
    async function poll(launch=false){
      if(!areaFast.isConnected||querying) return;
      querying=true;
      btnRun.disabled=true;
      try{
        const x=await rpc('benchmark',launch?{confirm:'hybrid-06'}:undefined);
        if(!areaFast.isConnected)return;
        if(x.running){
          areaFast.innerHTML=`<div class="v-new measuring"><b>Testing · ${Math.max(0,Math.floor((Date.now()-x.started)/1000))} s</b><span>Generating keys, finalizing payments and replaying all three workloads. You can leave this page.</span></div>`;
          setTimeout(()=>poll(),1450);
          return;
        }
        btnRun.disabled=false;
        const r=x.last?.report;
        if(x.last?.passed){
          areaFast.innerHTML=`<div class="v-new" data-finished="true"><b>Latest test · replay verified</b><span>${r.pipeline.medianTPS.toFixed(2)} TPS · ${r.matched.medianTPS.toFixed(2)} matched TPS · ${Math.round(r.payout.medianCreditsPerSecond).toLocaleString('en-US')} credits/s</span><button class="textlink" id="latestfast">Save report ↗</button></div>`;
          $('#latestfast').onclick=()=>downloadJson('Orethium-local-performance.json',r);
        } else if(x.last) areaFast.textContent=x.last.message;
      }catch(e){btnRun.disabled=false;areaFast.textContent=(e instanceof Error ? e.message : String(e))}
      finally {querying=false}
    }
    btnRun.onclick=()=>{
      popup('Run hybrid test?',`<p>This runs nine isolated trials on your computer. It may use significant CPU and memory for several minutes. Only disposable test wallets are used. Your node and its ledger stay separate.</p><div class="actions"><button id="startfast" class="btn primary">Start test</button>${btn('close','Cancel')}</div>`);
      $('#startfast').onclick=()=>{modal.close();poll(true)};
    };
    poll();
    const select = (idx: number) => {
      const x = idx
        ? q.results[idx - 1]
        : { ...q.baseline, size: 32, trials: [q.baseline.tps], count: 768 };
      findAll(document, '.runrow', HTMLButtonElement)
        .forEach((b) => b.setAttribute('aria-pressed', String(+b.dataset.measure! === idx)));
      measurements.innerHTML = `<strong>${x.tps.toLocaleString('en-US', { maximumFractionDigits: 1 })} <small>TPS</small></strong><p>${idx ? 'v0.5 · ' + x.size + ' per batch' : 'v0.3 historical run'} · ${x.count.toLocaleString('en-US')} transfers</p>${x.trials.map((v, i) => `<div class="opcheck"><span>Trial 0${i + 1}</span><b>${Number(v).toFixed(2)} TPS</b></div>`).join('')}<div class="opcheck"><span>Batch P95</span><b>${(('p95' in x && x.p95) || 114.878).toFixed(1)} ms</b></div><div class="opcheck"><span>Relative to v0.3</span><b>${(x.tps / q.baseline.tps).toFixed(2)}×</b></div>`;
    };
    findAll(document, '.runrow', HTMLButtonElement).forEach((b) => { b.onclick = () => select(+b.dataset.measure!); });
    select(1 + q.results.findIndex((x) => x.capturedAt === q.featured.capturedAt));
    return;
  }
  const area = $('#drillreport'),
    go = $('#drill'),
    note = $('#drillnote');
  if (!area) return;
  const paint = (r: typeof evidence.servers, recent: boolean) => {
    const m = r.measurements,
      f = r.recovery;
    area.innerHTML = `<div class="eyebrow">${recent ? 'Latest test' : 'Release test'} · ${esc(new Date(r.capturedAt).toLocaleString('en-US'))}<button class="textlink" id="exportdrill">Save report ↗</button></div>
     <div class="opnumbers"><div><small>Servers back at tip</small><strong>${f.matchingTips} / 4</strong></div><div><small>Votes during outage</small><strong>${f.votesDuringOutage} / 4</strong></div><div><small>Finalized payments</small><strong>${m.finalizedDistinctPayments}</strong></div><div><small>HTTP test · TPS</small><strong>${m.endToEndTps.toFixed(1)}</strong></div></div><p class="hint">V0${f.stoppedLeader} stopped. V0${f.fallbackLeader} proposed the next block. The returning server fetched ${f.missingBlocksPulled} missed block${f.missingBlocksPulled === 1 ? '' : 's'}. All four tips matched after replay.</p>`;
    $('#exportdrill').onclick = () => downloadJson('Orethium-server-test.json', r);
  };
  const update = async (launch: boolean) => {
    if (!area.isConnected) return;
    try {
      go.disabled = true;
      const x = await rpc('drill', launch ? { confirm: 'local-servers' } : undefined);
      if (!area.isConnected) return;
      area.closest('.wrap')!.classList.toggle('drilling', x.running);
      if (x.last?.passed) paint(x.last.report, true);
      if (x.running) {
        note.textContent =
          'Testing four isolated servers · ' +
          Math.max(0, Math.floor((Date.now() - x.started) / 1000)) +
          ' s elapsed';
        setTimeout(() => update(false), 850);
      } else {
        go.disabled = false;
        if (x.last)
          note.textContent = x.last.passed
            ? 'Test passed. Four servers agreed on the same signed history.'
            : x.last.message;
      }
    } catch (e) {
      go.disabled = false;
      note.textContent = (e instanceof Error ? e.message : String(e));
    }
  };
  paint(evidence.servers, false);
  go.onclick = () => {
    popup(
      'Run server test?',
      `<p>This starts four temporary servers and processes 96 timed payments and additional verification transfers on this computer. The test stops and restarts a validator, verifies the history and removes its temporary data. It can use significant CPU and memory for several seconds.</p><div class="actions"><button id="testnow" class="btn primary">Start test</button>${btn('close', 'Cancel')}</div>`,
    );
    $('#testnow').onclick = () => {
      modal.close();
      update(true);
    };
  };
  update(false);
}
export { operationsView, mountOperations };
