type Miner = {state:M.State;from:string;wallet:boolean};
type Run = ReturnType<M.UI<'beginMining'>['beginMining']> & {
  gpu?:Awaited<ReturnType<typeof import('./gpu.js').openGpu>>;
  pairId?:string;claims:number;earned:number;last?:string;id?:string;pending?:boolean;
};
import type * as M from './models.js';
import { find, findAll } from './dom.js';
// One explicit Start per visible session. Only public work reaches a miner.

let cancel: (()=>void)|null;
function stopMining() {
  cancel?.();
  cancel = null;
}
function jobFor(state: M.State, from: string) {
  return {
    format: 'OTH-WORK-1',
    ...(state.difficulty?.bits>18?{networkBits:state.difficulty.bits}:{}),
    network: state.network,
    from,
    nonce: (state.accounts[from]?.nonce || 0) + 1,
    epoch: state.economy.epoch,
  };
}
async function challenge(job: M.Job) {
  const bytes = new TextEncoder().encode(
    ['OTH/MINE/1', job.network, job.from, job.nonce, job.epoch].join('\n'),
  );
  return new Uint8Array(await crypto.subtle.digest('SHA-256', bytes));
}
const hexOf = (b: Uint8Array) => Array.from<number,string>(b, (x) => x.toString(16).padStart(2, '0')).join('');
async function checkProof(job: M.Job, solution: number) {
  if (!Number.isSafeInteger(solution) || solution < 0 || solution > 0xffffffff) return false;
  const buf = new Uint8Array(36);
  buf.set(await challenge(job));
  new DataView(buf.buffer).setUint32(32, solution, false);
  const h = new Uint8Array(await crypto.subtle.digest('SHA-256', buf));
  return !h[0] && !h[1] && h[2] < (1 << (24-(job.networkBits??18)));
}

// Keep the UI on the same signed schedule as block processing. The chart
// reads each era's integer reward from the node rather than approximating a
// century of releases with floats. Dates are shown in the protocol's UTC.
const oth = (units: number) =>
  (units / 1e6).toLocaleString('en-US', { maximumFractionDigits: 6 });
const utc = (ms: number) =>
  new Date(ms).toLocaleDateString('en-GB', {
    day: 'numeric', month: 'short', year: 'numeric', timeZone: 'UTC',
  });
const clock = (ms: number) => new Date(ms).toISOString().slice(11, 19) + ' UTC';

function schedule(m: M.Mining, icon: M.Studio['icon'], provisional: boolean) {
  const bars = m.eras
    .map(({ era, reward }) => {
      const y = 10 + 8 * Math.log2(m.eras[0].reward / reward);
      return `<rect data-era="${era}" x="${1000 / m.eras.length * (era - 1) + 2}" y="${y}" width="35" height="${214 - y}" rx="3">
        <title>Era ${era} · ${oth(reward)} OTH per proof</title>
      </rect>`;
    })
    .join('');
  const axis = m.eras.filter((_, i) => i % 6 === 0)
    .map(({ reward }) => `<span>${oth(reward)}</span>`).join('');
  const rules = [10, 58, 106, 154, 202]
    .map(y => `<path d="M0 ${y}H1000" vector-effect="non-scaling-stroke"/>`).join('');
  return `<section class="emissions" aria-labelledby="emission-title">
    <div class="emission-head">
      <div><div class="eyebrow">${icon('chart-no-axes-combined', 17)} OTH supply · 25 eras</div>
      <h2 id="emission-title">Mining schedule · 50 years</h2></div>
      <button class="btn compact" id="schedule-export">${icon('download', 15)} Save schedule</button>
    </div>
    <div class="emission-allocation">
      <div><span>Premine · 20%</span><strong>200M <small>OTH</small></strong></div>
      <div><span>Mineable · 80%</span><strong>800M <small>OTH</small></strong></div>
      <div><span>Supply cap</span><strong>1B <small>OTH</small></strong></div>
      <div><span>Halving interval</span><strong>2 <small>years</small></strong></div>
    </div>
    <div class="emission-grid">
      <div class="emission-chart">
        <div class="emission-caption"><strong>Maximum OTH per proof</strong><span>Log₂ scale</span></div>
        <div class="emission-plot">
          <div class="emission-axis" aria-hidden="true">${axis}</div>
          <svg id="reward-chart" viewBox="0 0 1000 214" preserveAspectRatio="none" role="img" aria-label="Reward allocations halve every two years, from ${oth(m.eras[0].reward)} to ${oth(m.eras.at(-1)!.reward)} OTH. Select an era with the slider for exact amounts.">
            <defs>
              <linearGradient id="era-violet" x1="0" y1="0" x2="0" y2="1">
                <stop stop-color="#b09aff"/><stop offset="1" stop-color="#6044ba" stop-opacity=".48"/>
              </linearGradient>
              <linearGradient id="era-lime" x1="0" y1="0" x2="0" y2="1">
                <stop stop-color="#efffab"/><stop offset="1" stop-color="#c9f841" stop-opacity=".72"/>
              </linearGradient>
            </defs>
            <g fill="none" stroke="#565077" stroke-dasharray="4 4">${rules}</g>
            <g fill="url(#era-violet)">${bars}</g>
          </svg>
          <div class="emission-slider">
            <input type="range" min="1" max="25" step="1" id="mining-year" aria-label="Era in mining schedule" aria-describedby="year-guide">
            <div class="year-marks" aria-hidden="true"><span>01</span><span>07</span><span>13</span><span>19</span><span>25</span></div>
          </div>
        </div>
        <p id="year-guide">${icon('sliders-horizontal', 15)} Drag to explore an era or select a bar. Each step down halves the reward.</p>
      </div>
      <div class="era-preview">
        <div class="era-pager">
          <button id="era-previous" aria-label="Previous era">${icon('chevron-left', 16)}</button>
          <button id="era-current" title="Return to current year">${icon('history', 15)} Jump to now</button>
          <button id="era-next" aria-label="Next era">${icon('chevron-right', 16)}</button>
        </div>
        <div aria-live="polite" aria-atomic="true">
          <div class="era-brow"><b id="era-year"></b><span id="era-index"></span></div>
          <div class="era-value"><strong id="era-reward"></strong> OTH</div>
          <div class="era-rate">Maximum per proof</div>
          <div class="era-detail"><span>Era budget</span><b id="era-budget"></b></div>
          <div class="era-detail"><span>Cumulative</span><b id="era-cumulative"></b></div>
          <div class="era-detail"><span>Slots <span id="era-years"></span></span><b id="era-dates"></b></div>
        </div>
      </div>
    </div>
    <p class="emission-note">${icon('badge-info', 17)}<span>${provisional ? 'Dates are estimates until block 1 sets the clock. ' : ''}A slot opens about every ten minutes. Each era contains 105,192 slots over two UTC years, with small timing adjustments for leap days. Unclaimed OTH carries forward until ${utc(m.endsAt)} at ${clock(m.endsAt)}. After that, mining closes and unclaimed OTH stays unissued.</span></p>
  </section>`;
}

function mountSchedule(m: M.Mining, downloadJson: M.Studio['downloadJson']) {
  const root = document.querySelector('.emissions')!;
  const item = (id: string) => root.querySelector('#' + id)!;
  const button = (id: string) => find(root, '#'+id, HTMLButtonElement)!;
  const slider = find(root, '#mining-year', HTMLInputElement)!;
  const bars = [...root.querySelectorAll('[data-era]')];
  const selectEra = (n: number) => {
    const index = n-1, era = m.eras[index];
    const name = 'Era '+String(n).padStart(2,'0');
    slider.valueAsNumber = n;
    slider.style.setProperty('--year-offset', (index / (m.eras.length-1) * 100) + '%');
    slider.setAttribute('aria-valuetext', name + ', up to '+oth(era.reward)+' OTH');
    bars.forEach((bar, i) => bar.classList.toggle('era-selected', i === index));
    item('era-year').textContent = name;
    item('era-index').textContent = 'Years '+(index*2+1)+'–'+(n*2);
    item('era-reward').textContent = oth(era.reward);
    item('era-budget').textContent = oth(era.budget) + ' OTH';
    item('era-cumulative').textContent = oth(era.cumulative) + ' OTH';
    item('era-years').textContent = era.firstSlot.toLocaleString('en-US')+'–'+era.lastSlot.toLocaleString('en-US');
    item('era-dates').textContent = `${utc(era.startsAt)} – ${utc(era.endsAt)}`;
    button('era-previous').disabled = index === 0;
    button('era-next').disabled = index === m.eras.length - 1;
  };
  slider.oninput = () => selectEra(slider.valueAsNumber);
  const move = (n: number) => selectEra(Math.max(1,Math.min(m.eras.length,slider.valueAsNumber+n)));
  button('era-previous').onclick = () => move(-1);
  button('era-next').onclick = () => move(1);
  button('era-current').onclick = () => selectEra(m.era);
  const chart=find(root, '#reward-chart', SVGSVGElement)!;
  chart.onclick = event => {
    const rect = chart.getBoundingClientRect();
    const index = Math.floor((event.clientX - rect.left) / rect.width * m.eras.length);
    selectEra(Math.max(1,Math.min(m.eras.length,index+1)));
  };
  button('schedule-export').onclick = () => downloadJson('OTH-schedule.json', {
    unitsPerOTH: 1_000_000, timestamps: 'Unix milliseconds UTC',eraYears:m.eraYears,halvingSlots:m.halvingSlots,
    premine:m.premine,mineable:m.mineable,cap:m.cap,eras:m.eras,
  });
  selectEra(m.era);
}
function availability(m: M.Mining) {
  if (m.closed) return 'Mining has ended. Unclaimed OTH stays unissued.';
  if (!m.canMine && !m.nextUnlockAt) return 'All mining rewards have been claimed.';
  return m.canMine
    ? `${oth(m.available)} OTH open to all miners`
    : `Budget claimed · Next unlock ${clock(m.nextUnlockAt!)}`;
}
function poolGuide(state: M.State, a: M.Studio['a'], icon: M.Studio['icon'], money: M.Studio['money']) {
  // A memo alone cannot establish who operates a pool or whether a split is fair.
  const recent=[];
  for(let i=state.blocks.length-1;i>=0&&recent.length<3;i--){
    const {txs}=state.blocks[i];
    for(let j=txs.length-1;j>=0&&recent.length<3;j--){
      const {action,id}=txs[j];
      if(action?.type!=='multiTransfer'||!/^OTH pool [a-f0-9]{64}$/.test(action.memo)||!/^[0-9a-f]{64}$/i.test(id))continue;
      const total=action.payments.reduce((sum,p)=>sum+p.amount,0);
      recent.push(a('/explorer/tx/'+id,money(total)+' OTH · '+action.payments.length+' paid','arrow-up-right','textlink'));
    }
  }
  return `<section class="pool-brief" aria-labelledby="pool-title">
    <div class="pool-line">
      <div><div class="eyebrow">${icon('network',17)}Local workers · Optional</div><h2 id="pool-title">Mining <span>pool</span></h2></div>
      <div class="actions">${a('/operations','Pool status','activity','btn compact')}${a('/developers/mining-pools','Pool setup','book-open','btn compact')}
        <a class="btn compact" href="/api/miner-download" download>Device miner ${icon('download',15)}</a></div>
    </div>
    <div class="pool-steps">
      <div><b><i>01</i>Assign work</b><p>Each device gets a separate range of 65,536 candidates. Only a public ticket goes to the offline miner.</p></div>
      <div><b><i>02</i>Verify shares</b><p>Share targets range from 13 to 16 bits. Each extra bit doubles the payout weight. A ${state.difficulty?.bits??18}-bit proof closes the round.</p></div>
      <div><b><i>03</i>Review payouts</b><p>The pool receives the reward first. An operator can authorize automatic splits for a fixed worker list or approve each payout.</p></div>
    </div>
    <details><summary>${icon('activity',16)} Recent tagged payouts <span>${recent.length} / 3</span>${icon('chevron-down',16)}</summary>
      <p>${recent.length?'The memo identifies a possible payout. Check the signer and amounts in the receipt.':'No pool payment tags on this ledger yet. This preview uses local test OTH.'}</p>
      <div class="actions">${recent.join('')}${a('/explorer/transactions','All transactions','arrow-up-right','textlink')}</div></details>
  </section>`;
}
function miningTotals(state: M.State, from: string, kv: M.Studio['kv'], money: M.Studio['money']) {
  const m = state.emission;
  return [
    kv('Wallet balance',from ? money(state.accounts[from]?.balance || 0)+' OTH' : 'Wallet locked'),
    kv('Reward slot',m.slot.toLocaleString('en-US')+' / 2,629,800'),
    kv('Available per proof',oth(m.reward)+' OTH'),
    kv('Your mined rewards', from ? money(state.accounts[from]?.mined || 0) + ' OTH' : 'Wallet locked'),
    kv('Mined on this network', money(m.mined) + ' OTH'),
    kv('Unmined', money(m.remaining) + ' OTH'),
    kv('Issued incl. premine', money(m.issued) + ' OTH'),
    kv('Next halving', m.nextHalvingAt ? utc(m.nextHalvingAt) : 'Final era'),
    kv('Mining closes', utc(m.endsAt)),
  ].join('');
}
function miningView({ state, from, wallet, a, head, kv, copied, money, icon, panel }: M.UI<'a'|'head'|'kv'|'copied'|'money'|'icon'|'panel'>&Miner) {
  const job = jobFor(state, from),
    e = state.economy, m = state.emission;
  if (m?.halvingSlots!==105192) return head('Earlier local network', 'Mining unavailable',
    'This server uses an earlier reward schedule. Open the latest local preview to mine under the 25-era schedule.');
  const eligible = !!(wallet && from);
  const choices = [
    ['cpu', 'cpu', 'CPU', 'One worker'],
    ['gpu', 'layers-3', 'GPU', 'WebGPU'],
    ['phone', 'qr-code', 'Phone', 'Pair or file'],
  ];
  const methods = choices
    .map(
      ([id, ico, t, d]) =>
        `<button class="device" data-miner="${id}" aria-pressed="${id === 'cpu'}">${icon(ico, 21)}<span>${t}<small>${d}</small></span></button>`,
    )
    .join('');
  const gate = eligible
    ? `<div class="jobaddress">${kv('Reward address', copied(from, 10))}${kv('Next nonce', '<span id="mine-nonce">'+job.nonce+'</span>')}</div>`
    : `<div class="notice">${icon('lock', 17)}<span>Receive rewards in a test wallet. You can start with zero OTH.</span>${a('/wallet', 'Open wallet', 'arrow-up-right', 'textlink')}</div>`;
  const total = miningTotals(state, eligible ? from : '', kv, money);
  return (
    head(
      'Proof of work · Local devnet',
      'Mine OTH',
      '800 million OTH are reserved for mining. Choose a device and authorize continuous claims to your test wallet.',
    ) +
    `<div class="minewrap" data-active="false"><section class="minehero">
   <div class="corerig"><div class="halo"><i></i><i></i><i></i><img src="/assets/oth.png" alt=""/></div><strong id="rig-label">Ready</strong><small id="rig-speed">Auto-credit · Until Stop</small><progress id="rigbar" aria-label="Current search progress" max="100" value="0"></progress></div>
   <div class="rigpanel"><div class="eyebrow">${icon('zap', 16)} Device selection <span id="mine-epoch">Epoch ${e.epoch}</span></div>
   <div class="devicelist">${methods}</div>
   <div class="rigstats"><div>Block reward · Up to<b id="mine-quote">${oth(m.nominalReward)} OTH</b></div><div>Difficulty<b id="mine-bits">${job.networkBits??18} bits</b></div><div>Epoch ends in<b id="mine-blocks">${e.epochLength - (state.height % e.epochLength)} blocks</b></div></div>
   <div class="mining-window"><span>${icon('clock-3', 15)} <span id="mine-open">${availability(m)}</span></span><b id="mine-era">Era ${m.era} / 25</b></div>
   ${gate}
   <div class="mine-tip">${icon('badge-info', 16)}<p id="minehint" aria-live="polite">Start authorizes automatic mining claims to this wallet only. Keep this tab visible. Stop ends the session.</p></div>
   <div class="actions" id="minecontrols"><button id="minestart" class="btn primary" ${eligible && !m.closed && m.remaining ? '' : 'disabled'}>${icon('play', 16)}Start CPU · Auto</button><button class="btn" disabled id="minestop">${icon('pause', 15)}Stop</button></div>
   <div class="mine-session" id="mine-session" hidden>
     <span>Confirmed <b id="mine-count">0</b></span><span>Session <b id="mine-earned">0 OTH</b></span>
     <span id="mine-last"></span>
   </div>
   <div id="phonejob"  hidden></div>
   <div class="actions" id="minesolution" hidden><label>Proof number<input id="solution" aria-label="Proof number" inputmode="numeric" autocomplete="off" maxlength="10" placeholder="Enter number"></label><button id="mineclaim" class="btn primary">Review claim ${icon('arrow-up-right', 15)}</button></div>
   </div></section></div>
   ${poolGuide(state,a,icon,money)}
   ${schedule(m, icon, !state.height)}
   <div class="split below mine-records">${panel('coins', 'Mining ledger', '<div id="mine-totals">'+total+'</div>')}
   ${panel('shield-check', 'Work and finality', `<p class="hint">A proof belongs to one network, wallet, nonce and epoch. A connected miner automatically requests fresh work as the nonce, difficulty or epoch changes.</p><p class="hint">At least three validators must sign the block. One mining reward is allowed per block. The payout can fall if another miner claims first. Staking uses a separate reserve from the premine.</p><p class="hint">Your spending wallet still locks after ten minutes. A separate signer can only sign mining claims until Stop, manual lock, leaving or hiding this page. Mining uses power. Stop if your device gets warm.</p><div class="actions">${a('/developers/mining', 'Mining guide', 'book-open', 'btn compact')}${a('/staking', 'Staking', 'arrow-up-right', 'textlink')}</div>`)}</div>`
  );
}
function mountMining({state,from,wallet,beginMining,review,qr,rpc,downloadJson,fail,icon,a,kv,money}: M.UI<'beginMining'|'review'|'qr'|'rpc'|'downloadJson'|'fail'|'icon'|'a'|'kv'|'money'>&Miner){
  const box=find(document, '.minewrap', HTMLElement)!;
  if(!box)return;
  mountSchedule(state.emission,downloadJson);
  const $=(id: string)=>find(box,'#'+id,HTMLElement)!;
  const button=(id: string)=>find(box,'#'+id,HTMLButtonElement)!;
  const solutionInput=find(box,'#solution',HTMLInputElement)!;
  const progressBar=find(box,'#rigbar',HTMLProgressElement)!;
  const choices=findAll(box,'[data-miner]',HTMLButtonElement);
  const title=(text: string)=>{$('rig-label').textContent=text};
  const info=(text: string)=>{$('minehint').textContent=text};
  const speed=(text: string)=>{$('rig-speed').textContent=text};
  const same=(x: M.Job,y: M.Job)=>x&&y&&x.network===y.network&&x.from===y.from&&x.nonce===y.nonce&&
    x.epoch===y.epoch&&(x.networkBits??18)===(y.networkBits??18);
  let job=jobFor(state,from), mode='cpu', disposed=false, session: Run|null=null, quoteTimer: ReturnType<typeof setTimeout>, interrupt: (()=>void)|null, qrSeq=0;
  function controls(){
    const active=!!session, m=state.emission;
    box.dataset.active=String(active);
    button('minestart').disabled=active||!wallet||!from||m.closed||!m.remaining;
    button('minestop').disabled=!active;
    button('mineclaim').disabled=active||!m.canMine;
    choices.forEach(el=>{ el.disabled=active; });
  }
  function updateQuote(m: M.Mining){
    if(disposed)return;
    state.emission=m;
    $('mine-quote').textContent=oth(m.nominalReward)+' OTH';
    $('mine-open').textContent=availability(m);
    $('mine-era').textContent='Era '+m.era+' / '+m.eras.length;
    const totals=document.getElementById('mine-totals');
    if(totals)totals.innerHTML=miningTotals(state,wallet?from:'',kv,money);
    controls();
    clearTimeout(quoteTimer);
    if(!m.closed && m.remaining){
      const delay=Math.max(500,Math.min(60000,(m.nextUnlockAt??m.endsAt)-Date.now()+75));
      quoteTimer=setTimeout(refreshQuote,delay);
    }
  }
  async function refreshQuote(){
    if(disposed||document.hidden)return;
    const snapshot=state;
    try{
      const status=await rpc('status',null,AbortSignal.timeout(10000));
      if(disposed||snapshot!==state)return;
      if(status.network!==job.network)throw Error('Network changed');
      updateQuote(status.emission);
    }catch{
      if(!disposed && snapshot===state)quoteTimer=setTimeout(refreshQuote,4000);
    }
  }
  updateQuote(state.emission);
  function stats(run: Run){
    $('mine-session').hidden=false;
    $('mine-count').textContent=run.claims.toLocaleString('en-US');
    $('mine-earned').textContent=oth(run.earned)+' OTH';
    $('mine-last').innerHTML=run.id?a('/explorer/tx/'+run.id,run.pending?'Check claim':'Receipt','arrow-up-right','textlink'):'';
  }
  function live(run: Run){
    return session===run&&!disposed&&!document.hidden&&!run.signal.aborted;
  }
  function closePair(id?: string){
    if(id)rpc('mining/session',{op:'close',id},AbortSignal.timeout(4000)).catch(()=>{});
  }
  function stop(reason='Stopped',message?:string){
    const run=session;
    if(!run)return;
    session=null;
    interrupt?.();
    run.gpu?.close();
    run.close();
    closePair(run.pairId);
    controls();
    if(disposed)return;
    title(reason);
    progressBar.value=0;
    speed(run.claims+' confirmed · '+oth(run.earned)+' OTH');
    if(mode==='phone')showPhone(job).catch(fail);
    info(message||(run.pending?'Stopped. The last claim was already sent. Check its receipt before restarting.':
      'Session ended. Confirmed rewards are in your wallet. Start a new session when ready.'));
  }
  const onHide=()=>document.hidden?stop('Paused','Work stopped while hidden. Start again when ready.'):refreshQuote();
  const onLeave=()=>stop();
  document.addEventListener('visibilitychange',onHide);
  window.addEventListener('pagehide',onLeave);
  cancel=()=>{
    disposed=true;
    stop();
    clearTimeout(quoteTimer);
    document.removeEventListener('visibilitychange',onHide);
    window.removeEventListener('pagehide',onLeave);
  };
  async function showPhone(data: M.Job | {format:string;network:string;from:string;port:number;token:string}){
    const seq=++qrSeq, paired=data.format==='OTH-PAIR-1', raw=JSON.stringify(data);
    const box=$('phonejob');
    document.getElementById('toast')?.classList.remove('show');
    $('minesolution').hidden=paired||!wallet;
    box!.innerHTML=`<div class="phonegrid">${wallet?'<img id="workqr" alt="Mining request QR">':''}<div>
      <a class="btn compact" download href="/api/miner-download">Save device miner ${icon('download',14)}</a>
      ${wallet?'<button class="btn compact" id="savework">Save '+(paired?'pairing':'job')+' file</button><button class="btn compact" id="copywork">Copy '+(paired?'pairing':'job')+'</button>':''}
      </div></div><p class="hint">${paired?'Private pairing · Import this code on the miner and press Start there. Stop here to revoke access.':'Offline fallback · This public code is for a single job. Return the proof below for manual review.'}</p>`;
    if(!wallet)return;
    button('savework').onclick=()=>downloadJson(paired?'OTH-pair.json':'OTH-work.json',data);
    button('copywork').onclick=async()=>{
      try{
        await navigator.clipboard.writeText(raw);
        if(seq===qrSeq)button('copywork').textContent='Copied';
      }catch{info('Clipboard unavailable. Use the job file instead.')}
    };
    const image=await qr(raw);
    const imageTarget=find(box!,'#workqr',HTMLImageElement);
    if(!disposed && mode==='phone' && seq===qrSeq && imageTarget)imageTarget.src=image;
  }
  async function choose(next: string){
    if(session||disposed)return;
    mode=next;
    choices.forEach(b=>b.setAttribute('aria-pressed',String(b.dataset.miner===mode)));
    const phone=mode==='phone';
    $('phonejob').hidden=!phone;
    $('minesolution').hidden=!phone||!wallet;
    button('minestart').innerHTML=icon('play',16)+(phone?'Pair miner · Auto':'Start '+mode.toUpperCase()+' · Auto');
    speed(phone?'Connected or offline':'Auto-credit · Until Stop');
    solutionInput.value='';
    progressBar.value=0;
    title(phone?'Device link':'Ready');
    info(phone?'Pair miner authorizes automatic claims to this wallet. Keep both screens open. Use the same computer or a local USB tunnel.':
      (mode==='gpu'?'WebGPU can fall back to CPU. ':'One CPU worker. ')+
      'Start authorizes automatic claims to this wallet only. Stop or hide this page to end mining.');
    if(phone)await showPhone(job);
  }
  const progress=(n: number,start: number)=>{
    const elapsed=Math.max(0.001,(performance.now()-start)/1000);
    speed(n.toLocaleString('en-US')+' checked · '+Math.round(n/elapsed).toLocaleString('en-US')+' H/S');
    progressBar.value=Math.min(100,n/2097152*100);
  };
  function delay(ms: number){
    return new Promise<void>(resolve=>{
      const timer=setTimeout(done,ms);
      function done(){
        clearTimeout(timer);
        if(interrupt===done)interrupt=null;
        resolve();
      }
      interrupt=done;
    });
  }
  function cpu(run: Run,seed: string,start: number,bits: number,began: number){
    return new Promise<number|null>((resolve,reject)=>{
      const w=new Worker('/pow-worker.js');
      const finish=(solution:number|null,error?:Error)=>{
        if(interrupt!==end)return;
        interrupt=null;
        w.terminate();
        clearTimeout(timer);
        if(error)reject(error);
        else resolve(solution);
      };
      const end=()=>finish(null);
      interrupt=end;
      const timer=setTimeout(()=>finish(null,Error('CPU worker stopped responding.')),90000);
      w.onmessage=({data})=>{
        if(!live(run)||interrupt!==end)return;
        progress(data.attempts,began);
        if(data.solution!==undefined)finish(data.solution);
        else if(data.finished)end();
      };
      w.onerror=()=>finish(null,Error('CPU worker unavailable.'));
      w.postMessage({hex:seed,start,bits});
    });
  }
  async function search(run: Run,work: M.Job){
    const seed=hexOf(await challenge(work));
    const start=crypto.getRandomValues(new Uint32Array(1))[0];
    const bits=work.networkBits??18, began=performance.now();
    if(!live(run)||!same(job,work))return null;
    title('Mining');
    info('Auto-credit on · Each verified claim goes to the selected wallet. Keep this page visible. Stop at any time.');
    if(mode==='cpu')return cpu(run,seed,start,bits,began);
    if(!run.gpu){
      const {openGpu}=await import('./gpu.js');
      if(!live(run))return null;
      const gpu=await openGpu();
      if(!live(run)){gpu.close();return null}
      run.gpu=gpu;
    }
    for(let n=0;n<2097152 && live(run)&&same(job,work);n+=65536){
      const answer=await run.gpu.scan(seed,(start+n)>>>0,65536,bits);
      if(!live(run))return null;
      progress(n+65536,began);
      if(answer!==null)return answer;
      await delay(25);
    }
    return null;
  }
  function waiting(m: M.Mining){
    title('Waiting');
    const seconds=Math.max(0,Math.ceil(((m.nextUnlockAt??m.endsAt)-Date.now())/1000));
    const clockText=Math.floor(seconds/60)+':'+String(seconds%60).padStart(2,'0');
    speed('Next reward slot · '+clockText);
    progressBar.value=Math.max(0,100*(1-seconds/(m.slotMs/1000)));
    info('Auto-credit on · No open reward right now. Hashing resumes automatically when a reward is available.');
  }
  async function runSession(run: Run){
    if(mode==='phone'){
      const pair=await rpc('mining/session',{op:'open',from},AbortSignal.timeout(10000));
      if(!live(run)){closePair(pair.id);return}
      run.pairId=pair.id;
      await showPhone({format:'OTH-PAIR-1',network:job.network,from,port:Number(location.port),token:pair.token});
    }
    while(live(run)){
      const m=state.emission;
      if(m.closed||!m.remaining)return stop('Complete',availability(m));
      const work=job;
      let solution;
      if(run.pairId){
        const answer=await rpc('mining/session',{op:'poll',id:run.pairId,claims:run.claims,earned:run.earned},
          AbortSignal.any([run.signal,AbortSignal.timeout(10000)]));
        if(!live(run))return;
        if(!answer.job||!same(answer.job,work)||answer.solution===null){
          if(!answer.job&&answer.nextUnlockAt)waiting({...m,nextUnlockAt:answer.nextUnlockAt});
          else{
            title('Paired mode');
            speed('Waiting for device proof');
            info('Import the private pairing file or QR on the device. Claims are signed here. Stop revokes the link.');
          }
          await delay(1000);
          continue;
        }
        solution=answer.solution;
      }else if(!m.canMine){
        waiting(m);
        await delay(1000);
        continue;
      }else solution=await search(run,work);
      if(!live(run))return;
      if(solution===null||!same(work,job))continue;
      title('Signing');
      progressBar.value=100;
      info('Checking the proof and signing a mining claim for this wallet only.');
      const receipt=await run.claim(work,solution,id=>{
        run.pending=true;
        run.id=id;
        stats(run);
        title('Confirming');
        info('Waiting for a certified block. A claim already sent can settle after Stop.');
      });
      if(!live(run))return;
      run.pending=false;
      if(receipt){
        run.earned+=receipt.amount;
        run.claims++;
        run.last=receipt.id;
      }
      run.id=run.last;
      stats(run);
      await delay(250);
    }
  }
  choices.forEach(b=>{ b.onclick=()=>choose(b.dataset.miner!).catch(fail); });
  button('minestop').onclick=()=>stop();
  button('minestart').onclick=async()=>{
    if(session||!wallet||!from||disposed||document.hidden||state.emission.closed||!state.emission.remaining)return;
    let run;
    try{
      run=beginMining(from) as Run;
      session=run;
      run.claims=run.earned=0;
      stats(run);
      controls();
      $('minesolution').hidden=true;
      title('Starting');
      await runSession(run);
    }catch(e){
      if(!run)return fail(e);
      if(session===run)stop(e instanceof Error && 'claimId' in e && e.claimId?'Check claim':'Stopped',(e instanceof Error ? e.message : String(e)));
    }
  };
  button('mineclaim').onclick = async () => {
    try {
      if(session)return;
      const original=job;
      const raw = solutionInput.value.trim(),
        solution = Number(raw);
      if (!wallet || !/^\d{1,10}$/.test(raw) || !(await checkProof(job, solution)))
        throw Error('Invalid proof for this job. Check the number, account and epoch.');
      const s = await rpc('status'),
        acc = await rpc('account/' + from);
      if ((s.networkBits??18)!==(job.networkBits??18) || s.network !== job.network || s.epoch !== job.epoch || Number(acc.nonce) + 1 !== job.nonce)
        throw Error('This job expired. Refresh Mining and start a new search.');
      updateQuote(s.emission);
      if (!s.emission.canMine) throw Error(availability(s.emission));
      if (!disposed && !session && same(original,job)) review({ type: 'mine', epoch: job.epoch, solution });
    } catch (e) {
      fail(e);
    }
  };
  return function updateMining(nextState: M.State,nextFrom: string,nextWallet: boolean){
    if(disposed||!box.isConnected||!wallet||!nextWallet||nextFrom!==from||
       nextState.network!==job.network||!nextState.emission)return false;
    const next=jobFor(nextState,nextFrom);
    const changed=!same(next,job);
    const updateSchedule=!state.height&&nextState.height||state.emission.era!==nextState.emission.era;
    state=nextState;
    job=next;
    if(changed){
      interrupt?.();
      solutionInput.value='';
      if(mode==='phone'&&!session)showPhone(job).catch(fail);
    }
    updateQuote(state.emission);
    $('mine-nonce').textContent=String(job.nonce);
    $('mine-epoch').textContent='Epoch '+job.epoch;
    $('mine-bits').textContent=(job.networkBits??18)+' bits';
    const {epochLength}=state.economy;
    $('mine-blocks').textContent=(epochLength-state.height%epochLength)+' blocks';
    const guide=document.querySelector('.pool-brief')!;
    const expanded=guide.querySelector('details')!.open;
    guide.outerHTML=poolGuide(state,a,icon,money);
    find(document, '.pool-brief details', HTMLDetailsElement)!.open=expanded;
    if(updateSchedule){
      document.querySelector('.emissions')!.outerHTML=schedule(state.emission,icon,false);
      mountSchedule(state.emission,downloadJson);
    }
    return true;
  };
}
export { mountMining, miningView, stopMining, checkProof };
