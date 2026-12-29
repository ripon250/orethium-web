type PilotContext = M.UI<'rpc'> & {nav:M.Studio['nav']|null;root:Element;standalone?:boolean;devnet?:boolean;mesh?:(data:M.Mesh|null)=>void};
type Status = M.Mesh['status'] & {genesis:string;network:string;validatorSuite:number;gateway:boolean;disposable:boolean;validatorCount:number};
import type * as M from './models.js';
// The pilot has its own identity, signing session and data source. Devnet keys are never passed here.
import {createWallet,unlock,sign,validAddress,verifyTip} from './crypto.js';
import {parsePayouts} from './payments.js';
import {icon} from './icons.js';

const safe=(v: unknown)=>String(v??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]!));
const check=(ok:unknown,reason:string)=>{if(!ok)throw Error(reason)};
const format=(n: number)=>(n/1e6).toFixed(6)+' OTH';
const pretty:(err:unknown)=>string=err=>err instanceof Error?err.message:'Could not complete the request.';
const paths=['/network','/wallet','/explorer','/payments/batch','/faucet'];
const names=['Network','Wallet','Explorer','Batch payments','Faucet'];
const glyphs=['network','wallet','scan','layers-3','droplet'];
const link=(href: string,text: string,glyph='arrow-up-right',cls='textlink')=>
  '<a href="'+href+'" class="'+cls+'">'+text+icon(glyph,16)+'</a>';
const title=(glyph: string,name: string,aside='')=>'<div class="rowtitle"><h2>'+icon(glyph,19)+name+'</h2>'+aside+'</div>';
const item=(name: string,value: unknown)=>'<div class="kv"><span>'+name+'</span><b>'+value+'</b></div>';
const card=(glyph: string,name: string,body: string,aside='')=>'<section class="panel ct-card">'+title(glyph,name,aside)+body+'</section>';
const pinView='<details class="ct-pin"><summary>Network identity</summary><small>Genesis pin</small><code id="pin"></code><small>Network ID</small><code id="network-id"></code></details>';
const short=(x: string)=>safe(x.slice(0,12)+'…'+x.slice(-7));
const test=(page: string)=>page+'?net=testnet';
const inspectLink=(id: string,caption: string)=>link('/explorer?net=testnet&q='+encodeURIComponent(id),caption);
export function isPilot(){
  return paths.includes(location.pathname)&&new URLSearchParams(location.search).get('net')==='testnet';
}
export function networkPicker(pilot: boolean){
  const path=location.pathname;
  if(!paths.includes(path))return '';
  return '<div class="ct-picker" id="continuity"><nav aria-label="Select network">'+
    [false,true].map(t=>'<a href="'+(t?test(path):path)+'" '+(pilot===t?'aria-current="page"':'')+'>'+icon(t?'network':'blocks',16)+(t?'Testnet':'Devnet')+'</a>').join('')+
    '</nav>'+(pilot?'<span class="ct-status" id="connection" role="status">Verifying network…</span>':'<span>Local devnet · 4 validators</span>')+'</div>';
}
export function pilotSearch(value: string){
  const q=value.trim().replace(/^#/,'');
  check(validAddress(q)||/^(?:0|[1-9]\d{0,14}|[a-f0-9]{64})$/i.test(q),'Enter a block height, transaction ID or valid OTH address.');
  return '/explorer?net=testnet&q='+encodeURIComponent(q);
}
function pilotMetrics(){
  return '<div class="ct-metrics">'+[
    ['box','Finalized block','height'],['shield-check','Votes required','quorum'],
    ['server','Reading from','cache'],['activity','TPS · Last minute','speed']
  ].map(([i,label,id])=>'<div>'+icon(i,18)+'<span>'+label+'</span><strong id="'+id+'">—</strong></div>').join('')+'</div>';
}
function walletView(faucetOnly: boolean,batch=false){
  return '<div class="wo-layout ct-accounts"><section class="panel vault">'+
    '<section class="balancecard wo-card"><span class="wo-lines" aria-hidden="true"></span><div class="wo-over"><img src="/assets/oth.png" width="32" height="32" alt="">Testnet balance<span class="wo-signal"><i></i><span id="wallet-block">Connecting</span></span></div>'+
    '<h2 id="balance">Test wallet</h2><div class="ct-id"><span class="address" id="identity">Create or import a test wallet</span><button id="copy-test" class="iconbtn" title="Copy wallet address" aria-label="Copy wallet address" hidden>'+icon('copy',16)+'</button></div>'+
    '<div class="wo-foot">'+icon('fingerprint',17)+'Hybrid 04<span id="key-status">Locked</span></div></section>'+
    '<div class="wo-grid wo-access">'+
    '<button id="new" class="btn primary" disabled>'+icon('plus')+'Create test wallet</button>'+
    '<label class="btn ct-upload">'+icon('upload')+'Import encrypted wallet<input type="file" id="restore" accept=".json" disabled></label>'+
    '<button id="backup" class="btn" disabled>'+icon('download')+'Save encrypted backup</button>'+
    '<button id="lock" class="btn" disabled>'+icon('lock')+'Lock</button></div>'+
    '<form id="unlock" data-pilot hidden><label for="password">Vault password · 12+ characters for new keys</label>'+
    '<input id="password" type="password" autocomplete="off" required><button id="open" class="btn primary">Unlock</button></form>'+
    '<output id="feedback" role="status"></output><div id="receipt"></div></section>'+
    '<div class="ct-stack"><section class="panel ct-card">'+title('droplet','Testnet faucet','<span class="ct-tag">Test only</span>')+
    '<p>Use a separate test key. Balances reset when the pilot stops. Save the encrypted backup before leaving this tab.</p>'+
    '<button class="btn primary" id="faucet" disabled>'+icon('droplet',17)+'Request 100 test OTH</button></section>'+
    (faucetOnly?card('wallet','Use your OTH','<p>Send a signed payment, then check the receipt against the validator votes.</p>'+link(test('/wallet'),'Open test wallet')):
    '<section class="panel ct-card">'+title('layers-3','Send a payout','<span id="cap" class="ct-tag">Hybrid 04</span>')+
    '<p id="hold">Unlock a test wallet to send OTH. Each payout signs the complete list of recipients once.</p>'+
    '<form data-pilot id="send" hidden>'+(batch?'<label>Import CSV · Optional<input type="file" id="test-csv" accept=".csv,.txt,text/csv,text/plain"></label>':'')+
    '<label for="recipients">One address and OTH amount per line</label>'+
    '<textarea id="recipients" required rows="4" maxlength="262144" placeholder="OTH… 1.25" autocapitalize="off" spellcheck="false"></textarea>'+
    '<output id="test-total" aria-live="polite"></output><button class="btn primary">Review payout '+icon('arrow-right',16)+'</button></form>'+
    '<div id="review" hidden><pre id="terms"></pre><div class="actions"><button class="btn primary" id="confirm">Sign &amp; send</button><button class="btn" id="cancel">Cancel</button></div></div></section>')+
    '<div class="ct-small">'+icon('lock-keyhole',15)+'Auto-lock after 3 minutes · ML-DSA + SLH-DSA</div></div></div>';
}
function inspector(){
  return card('scan','Verify on testnet','<form class="ct-search" id="search" data-pilot>'+
    '<label for="number">Block height, transaction ID or OTH address</label><input id="number" type="search" maxlength="90" placeholder="Latest block" autocomplete="off" spellcheck="false" autocapitalize="off">'+
    '<button class="btn primary">Inspect '+icon('arrow-right',16)+'</button></form><div id="result" aria-live="polite">Checking the latest block…</div>');
}
export function pilotView(head: M.Head,standalone=false){
  const path=standalone?'/wallet':location.pathname;
  const i=paths.indexOf(path);
  const navigation=paths.map((p,n)=>'<a href="'+test(p)+'" '+(n===i?'aria-current="page"':'')+'>'+icon(glyphs[n],16)+names[n]+'</a>').join('');
  const stats=pilotMetrics();
  const providers=card('network','RPC providers','<div id="replicas"></div><p id="retention"></p>'+pinView,'<span id="available" class="ct-tag">Checking…</span>');
  const panel=i===0?stats+'<div class="ct-pair"><div class="ct-stack">'+providers+operatorView()+'</div><div class="ct-stack">'+inspector()+outageView()+'</div></div>':
    i===2?stats+'<div class="ct-pair">'+inspector()+'<div class="ct-stack">'+card('blocks','Recent blocks','<div id="recent"></div>')+pinView+'</div></div>':
    walletView(i===4,i===3)+(standalone?stats+'<div class="ct-pair">'+providers+inspector()+'</div>':pinView);
  return head('Local testnet',names[i])+'<div class="ct-root" data-pilot-root>'+
    (standalone?'<span id="connection" class="ct-status" role="status">Connecting…</span>':
      '<div class="ct-bar">'+networkPicker(true)+'<nav class="ct-links" aria-label="Testnet tools">'+navigation+'</nav></div>')+
    '<div class="ct-error" id="pilot-error" role="alert" hidden></div>'+panel+
    (standalone?'':'<div class="ct-more">'+link('/developers/continuity','Testnet guide','book-open')+link('/developers/node-roles','Operator guide','server')+'</div>')+'</div>';
}
function operatorView(){
  return card('terminal','Operate a node','<p>Run each command from the extracted source folder. Configure your own pins and data directories before starting a service.</p>'+
    [['Rehearse a shutdown','npm run continuity'],['Run a verified explorer','npm run mirror -- serve'],['Start a wallet gateway','npm run gateway'],['Inspect a mining pool','node pool/operator.mjs report PATH_TO_POOL']].map(([label,cmd])=>
      '<details class="ct-pin"><summary>'+label+'</summary><code>'+cmd+'</code></details>').join(''),
    link('/downloads?platform=Developers','Source'));
}
function outageView(){
  return card('activity','Founder offline','<svg viewBox="0 0 480 190" aria-label="Seven-validator rehearsal" role="img" id="graph"></svg>'+
    '<div class="ct-toolbar"><span id="timeline">Reading report…</span><button id="advance" class="btn compact">Next stage</button></div><p id="outage"></p>','<span class="ct-tag">Recorded drill</span>');
}
export function devnetHistory(){
  return '<div class="ct-root ct-pair" data-history>'+card('server','Validator storage',
    '<div id="replicas"></div><p id="retention"></p>'+pinView,'<span id="cache" class="ct-tag">Block cache</span>')+
    card('shield-check','Verify a devnet block','<form class="ct-search" data-pilot id="search"><label for="number">Height · Blank for latest</label>'+
      '<input id="number" type="number" min="0" placeholder="Latest"><button class="btn primary">Verify '+icon('arrow-right',16)+'</button></form><div id="result" aria-live="polite">Checking votes…</div>')+'</div>';
}
function units(value:string):number{
  check(/^\d{1,10}(\.\d{1,6})?$/.test(value),'Invalid amount');
  const [whole,fraction='']=value.split('.');
  const n=Number(whole)*1e6+Number(fraction.padEnd(6,'0'));
  check(n>0&&Number.isSafeInteger(n),'Invalid amount');
  return n;
}
let active: (M.WalletKey&{until:number})|null,vault: Parameters<typeof unlock>[0]|null,walletPin: string,deadline: ReturnType<typeof setTimeout>,version=0,signing=false,creating=false;
let stopView=()=>{};
function clearKey(){
  ++version;
  clearTimeout(deadline);
  active?.secretKey.fill(0);
  active=null;
  creating=false;
}
export function leavePilot(staying=false){
  stopView();
  stopView=()=>{};
  if(!staying)clearKey();
}
window.addEventListener('pagehide',()=>leavePilot());
export function mountPilot({root,rpc,nav,standalone=false,devnet=false,mesh=undefined}: PilotContext){
  const el=<T extends HTMLElement=HTMLElement>(id: string)=>/** @type {HTMLElement} */(root.querySelector<T>('#'+id)!);
  const input=(id: string)=>/** @type {HTMLInputElement} */(el<HTMLInputElement>(id));
  const text=(id: string,value: unknown)=>{const target=el(id);if(target)target.textContent=String(value)};
  let closed=false,checking=false,last='',staged: {action:M.Draft;from:string;nonce:number;tip:string}|null,meta: Parameters<typeof verifyTip>[0],anchor: string,poll,disposable=false;
  const source=devnet||standalone?'':'testnet/';
  const request=async(path: string,data: object|undefined=undefined)=>{
    check(!closed,'Page changed.');
    const result=await rpc(source+path,data,AbortSignal.timeout(30000));
    check(!closed,'Page changed.');
    return result;
  };
  const showError=(err: unknown)=>text('feedback',pretty(err));
  const visible=(id: string,show: unknown)=>{if(el(id))el(id).hidden=!show};
  function updateKey(){
    if(!el('identity'))return;
    const enabled=active&&active.address===vault?.address;
    text('balance',enabled?'Checking balance…':vault?'Wallet locked':'Test wallet');
    text('identity',vault?.address??'Create or import a test wallet');
    text('key-status',enabled?'Unlocked':'Locked');
    text('open',creating?'Create & encrypt':'Unlock');
    input('new').disabled=input('restore').disabled=signing;
    input('lock').disabled=!enabled;
    input('backup').disabled=!vault;
    input('open').disabled=false;
    if(input('confirm'))input('confirm').disabled=signing;
    input('faucet').disabled=!enabled||signing;
    visible('faucet',disposable);
    visible('copy-test',!!vault);
    visible('hold',!enabled);
    visible('unlock',!enabled&&(creating||!!vault));
    visible('send',enabled&&!staged);
    visible('review',!!staged);
    input('password').value='';
    if(input('recipients')&&!enabled){input('recipients').value='';text('test-total','')}
    text('terms','');
  }
  function lockWallet(){
    clearKey();
    staged=null;
    updateKey();
    text('feedback','Wallet locked. Unlock to sign again.');
  }
  function statusCheck(s: Status){
    check(s.genesis===anchor&&s.network===meta.genesis.network&&s.validatorSuite===4&&
      (devnet?s.profile==='devnet'&&!s.gateway:s.gateway&&
        (standalone||s.profile==='testnet'&&s.disposable===true&&s.quorum===5&&s.validatorCount===7)),
    'Network changed. Verify the network pin and reload.');
  }
  async function certified(s: Status,h=s.height){
    const b:M.SignedBlock=await request('block/'+h);
    check(b.height===h,'Unexpected block height.');
    const proof=verifyTip(meta,b,anchor,h===s.height?s.tip:b.hash);
    return {b,proof};
  }
  async function checkedTip(){
    const s=await request('status');
    statusCheck(s);
    check(devnet||s.connected,'No testnet provider is ready.');
    await certified(s);
    return s;
  }
  function blockView({b,proof}: {b:M.SignedBlock;proof:ReturnType<typeof verifyTip>},txid=''){
    const txs=txid?b.txs.filter(t=>t.id===txid):b.txs;
    check(!txid||txs.length===1,'Transaction missing from certified block.');
    return '<div class="ct-block">'+item('Block #'+b.height,b.height?proof.signatures+' vote signatures verified':'Verified genesis')+
      '<code>'+safe(b.hash)+'</code>'+item('Transactions',b.txs.length)+
      txs.map(t=>{
        const payments=t.action.payments??(t.action.to?[{to:t.action.to,amount:t.action.amount}]:[]);
        return '<div class="ct-tx">'+item(safe(t.action.type),txid||devnet||standalone?short(t.id):inspectLink(t.id,short(t.id)))+
          '<code>'+safe(t.id)+'</code>'+item('From','<span class="address">'+safe(t.from)+'</span>')+
          (payments.length?'<details><summary>'+payments.length+' recipient'+(payments.length===1?'':'s')+'</summary>'+
          payments.map(p=>item('<span class="address">'+safe(p.to)+'</span>',Number.isSafeInteger(p.amount)?format(p.amount):'—')).join('')+'</details>':'')+'</div>';
      }).join('')+'</div>';
  }
  let lookup=0;
  async function inspect(s: Status){
    const seq=++lookup;
    const q=input('number').value.trim().replace(/^#/,'');
    let html;
    if(!devnet&&validAddress(q)){
      const acct=await request('account/'+q);
      check(acct.address===q,'Unexpected account.');
      html='<code>'+safe(q)+'</code>'+item('Balance',format(acct.balance))+item('Staked',format(acct.staked))+item('Nonce',Number(acct.nonce));
    }else{
      const id: string|undefined=!devnet&&/^[a-f0-9]{64}$/i.test(q)?q.toUpperCase():'';
      const h=id?(await request('transaction/'+id)).height:q===''?s.height:Number(q);
      check(Number.isSafeInteger(h)&&h>=0&&h<=s.height,'Choose an existing block height, address or transaction.');
      html=blockView(await certified(s,h),id);
    }
    if(seq===lookup&&!closed)el('result').innerHTML=html;
  }
  function lookupNow(status: Status){
    inspect(status).catch(err=>text('result',pretty(err)));
  }
  async function refresh(){
    if(checking||closed)return;
    checking=true;
    try{
      const s=await request('status');
      const initial=!meta;
      if(initial){
        const committee=await request('committee');
        check(committee.keys.length===(s.profile==='testnet'?7:4),'Unexpected committee.');
        meta=committee;
        anchor=s.genesis;
      }
      statusCheck(s);
      const changed=last!==s.tip;
      if(changed)await certified(s);
      check(devnet||s.connected,'No testnet provider is ready.');
      if(!devnet&&walletPin!==anchor){
        clearKey();vault=null;walletPin=anchor;
      }
      disposable=s.disposable;
      visible('pilot-error',false);
      text('connection',(s.profile==='testnet'?'Testnet':'Devnet')+' · Gateway online');
      text('pin',anchor);text('network-id',s.network);
      text('height','#'+s.height.toLocaleString('en-US'));
      text('wallet-block','Block #'+s.height);
      text('quorum',s.quorum+' / '+meta.keys.length);
      text('speed',s.recentPerformance.tps.toFixed(2));
      text('cap','Up to '+s.payoutCap?.toLocaleString('en-US'));
      text('cache',devnet?'Cache · '+s.history.cachedBlocks+' / '+s.history.hotBlocks:'RPC '+(s.sourceIndex+1));
      if(el('replicas')){
        const parts:(M.Mesh['providers'][number] & {online?:boolean;checkpointHeight?:number})[]=devnet?s.history.validators:await request('providers');
        if(!devnet&&mesh&&el('graph')){
          const {profile,connected,quorum,height,tip,sourceIndex}=s;
          mesh({status:{profile,connected,quorum,height,tip,sourceIndex},providers:parts});
        }
        const ready=parts.filter(p=>p.ready).length;
        text('available',ready+' / '+parts.length+' ready');
        el('replicas').innerHTML=parts.map(p=>{
          const ok=devnet?p.online:p.ready,source=!devnet&&p.index===s.sourceIndex;
          const label=devnet?'Validator 0'+p.id:'RPC '+(p.index+1)+(p.id?' · V0'+p.id:'');
          const value=devnet?(!ok?'Offline':s.history.archives.includes(p.id)?'Archive':s.history.pruneEvery?'Checkpoint #'+p.checkpointHeight:'Full history'):
            (ok?(source?'Reading':'Ready')+' · #'+p.height:'Unavailable');
          return '<div class="ct-peer '+(ok?'':'ct-off')+'">'+icon('server',17)+'<b>'+safe(label)+'</b><span>'+safe(value)+'</span></div>';
        }).join('');
        text('retention',devnet?(s.history.pruneEvery?'Archives retain full history. Other validators prune every '+s.history.pruneEvery+' blocks after verification.':
          'Pruning is off. Older blocks leave memory and remain on disk. State and indexes continue to grow.'):
          'The gateway checks a local replica and forwards signed payments through available providers. '+(s.disposable?'The first validator is offline for this rehearsal.':''));
      }
      if(el('recent')&&changed){
        const blocks=await Promise.all(Array.from({length:Math.min(s.height+1,5)},(_,n)=>certified(s,s.height-n)));
        el('recent').innerHTML=blocks.map(({b})=>'<a class="ct-peer" href="'+pilotSearch(String(b.height))+'">'+icon('box',17)+'<b>Block #'+b.height+'</b><span>'+b.txs.length+' TX · '+b.votes.length+' votes</span>'+icon('chevron-right',15)+'</a>').join('');
      }
      if(el('identity')&&(!last||!bound)){
        if(!bound)setupWallet();
        updateKey();
        if(active)scheduleLock();
      }
      if(active&&el('identity'))await balance();
      if(el('result')&&(!last||changed&&!input('number').value))lookupNow(s);
      last=s.tip;
    }catch(err){
      if(closed)return;
      if(!devnet){
        if(mesh&&el('graph'))mesh(null);
        if(active)lockWallet();
        for(const id of ['new','restore','faucet','open','confirm'])if(input(id))input(id).disabled=true;
        text('connection','Testnet unavailable');
        text('pilot-error','Testnet unavailable. Start the local pilot with npm run preview:testnet. If it was reset, restart the local website to verify its new identity. Your devnet is separate.');
        visible('pilot-error',true);
        for(const id of ['height','speed','cache','quorum','wallet-block','available','replicas','recent'])text(id,'—');
      }
      text('result',pretty(err));text('retention',pretty(err));
      last='';
    }finally{checking=false}
  }
  async function balance(){
    const address=active?.address;
    if(!address)return;
    const account=await request('account/'+address);
    if(active?.address===address)text('balance',format(account.balance));
  }
  let bound=false;
  function scheduleLock(){
    clearTimeout(deadline);
    deadline=setTimeout(lockWallet,Math.max(0,active!.until-Date.now()));
  }

  function setupWallet(){
    bound=true;
    el('new').onclick=()=>{
      if(signing||vault&&!confirm('Replace the test wallet? Save its encrypted backup first.'))return;
      clearKey();staged=null;creating=true;
      updateKey();text('feedback','Choose a password and save your encrypted backup.');
      input('password').focus();
    };
    input('restore').onchange=async()=>{
      try{
        const file=input('restore').files?.[0];
        if(!file||signing||vault&&!confirm('Replace the test wallet? Save its encrypted backup first.'))return;
        check(file.size<=8192,'Select an encrypted Orethium wallet.');
        const {format,address,data,salt,iv}=JSON.parse(await file.text());
        if(closed||signing)return;
        check([format,address,data,salt,iv].every(x=>typeof x==='string')&&validAddress(address),'Invalid wallet file.');
        clearKey();staged=null;
        vault={format,address,data,salt,iv};
        updateKey();
        text('feedback','Check the test address and enter its password.');
        input('password').focus();
      }catch(err){showError(err)}finally{input('restore').value=''}
    };
    el('unlock').onsubmit=async event=>{
      event.preventDefault();
      if(signing||!last||active)return;
      const pass=input('password').value,seq=++version;
      input('password').value='';
      input('open').disabled=true;
      try{
        if(creating)check(pass.length>=12,'Use at least 12 characters.');
        const created=creating?await createWallet(pass,4):null;
        const key=created?created.wallet:await unlock(vault!,pass);
        if(typeof key==='string')throw Error('Expected an unlocked signing key.');
        if(closed||seq!==version||key.algorithm!==4||key.address!==(created?.vault??vault)?.address){
          key.secretKey.fill(0);
          throw Error('Use a matching hybrid 04 wallet.');
        }
        if(created)vault=created.vault;
        creating=false;
        active={...key,until:Date.now()+180000};
        scheduleLock();updateKey();
        text('feedback','Unlocked for three minutes. Save a backup before leaving.');
        await balance();
      }catch(err){showError(err)}finally{input('open').disabled=!last}
    };
    el('backup').onclick=()=>{
      if(!vault)return;
      const a=document.createElement('a');
      a.href=URL.createObjectURL(new Blob([JSON.stringify(vault)],{type:'application/json'}));
      a.download='OTH-'+anchor.slice(0,10)+'-'+vault.address+'.json';
      a.click();setTimeout(()=>URL.revokeObjectURL(a.href),1000);
    };
    el('copy-test').onclick=async()=>{
      try{await navigator.clipboard.writeText(vault!.address);text('feedback','Address copied.')}
      catch{text('feedback','Select the address on the card to copy it.')}
    };
    el('lock').onclick=lockWallet;
    el('faucet').onclick=async()=>{
      if(!active||signing||!disposable)return;
      input('faucet').disabled=true;
      const seq=version;
      try{
        await checkedTip();
        check(active&&seq===version&&Date.now()<active.until,'Unlock your wallet again.');
        const r=await request('demo-coins',{to:active.address});
        const {b}=await certified(await request('status'),r.height);
        check(b.hash===r.hash,'Check your balance before retrying.');
        text('feedback','Test coins received at block #'+r.height);
        await balance();await refresh();
      }catch(err){showError(err)}finally{input('faucet').disabled=!active}
    };
    if(!el('send'))return;
    const recipients=input('recipients');
    recipients.oninput=()=>{
      if(!recipients.value.trim()){text('test-total','');return}
      try{
        const parsed=parsePayouts({delivery:'multi',recipients:recipients.value,memo:''},units,active?.address);
        text('test-total',parsed.payments.length+' to receive · '+format(parsed.total));
      }catch(err){text('test-total',pretty(err))}
    };
    if(input('test-csv'))input('test-csv').onchange=async()=>{
      const csv=input('test-csv'),file=csv.files?.[0],seq=version;
      if(!file)return;
      try{
        check(file.size<=262144,'Choose a CSV file up to 256 KB.');
        const rows=new TextDecoder('utf-8',{fatal:true}).decode(await file.arrayBuffer());
        if(closed||seq!==version||!active)return;
        parsePayouts({delivery:'multi',recipients:rows,memo:''},units,active.address);
        recipients.value=rows;recipients.dispatchEvent(new Event('input'));
      }catch(err){showError(err)}finally{csv.value=''}
    };
    el('send').onsubmit=async event=>{
      event.preventDefault();
      if(signing||!active)return;
      const seq=++version;
      try{
        const from=active.address;
        const {payments,total}=parsePayouts({delivery:'multi',recipients:input('recipients').value,memo:''},units,from);
        const s=await checkedTip(),account=await request('account/'+from);
        check(payments.length<=s.payoutCap,'Use up to '+s.payoutCap+' recipients on this network.');
        check(account.balance>=total,'Your testnet balance is too low.');
        if(seq!==version)return;
        staged={action:{network:s.network,type:'multiTransfer',payments},from,nonce:account.nonce+1,tip:s.tip};
        text('terms',['From '+from,'Network '+s.network,'Nonce '+staged.nonce,...payments.map(p=>p.to+'  '+format(p.amount)),'Total '+format(total)].join('\n'));
        visible('send',false);visible('review',true);
        text('feedback','Review every recipient. This is one hybrid transaction.');
      }catch(err){showError(err)}
    };
    el('cancel').onclick=()=>{
      staged=null;visible('review',false);visible('send',!!active);text('terms','');
    };
    el('confirm').onclick=async()=>{
      if(signing||!active||!staged)return;
      signing=true;
      input('confirm').disabled=true;
      const review=staged;
      let id:string|undefined;
      try{
        const s=await checkedTip();
        check(staged===review&&active?.address===review.from&&review.tip===s.tip&&Date.now()<active.until,'Network or key changed. Review again.');
        const tx=sign(active,review.nonce,review.action);
        id=tx.id;
        const receipt=await request('submit',{txs:[tx]});
        const block:M.SignedBlock=await request('block/'+receipt.height);
        verifyTip(meta,block,anchor,receipt.hash);
        check(block.height===receipt.height&&block.txs.filter(t=>t.id===id).length===1,'Unexpected receipt');
        text('feedback','Finalized #'+receipt.height+' · '+id);
        if(!standalone)el('receipt').innerHTML=inspectLink(id,'Verify receipt');
        input('recipients').value='';text('test-total','');
        await balance();await refresh();
      }catch(err){text('feedback',pretty(err)+(id?' Check this ID before retrying · '+id:''))}
      finally{signing=false;input('confirm').disabled=false;el('cancel').click()}
    };
  }
  if(el('search')){
    if(!devnet&&!standalone)input('number').value=new URLSearchParams(location.search).get('q')??'';
    el('search').onsubmit=async e=>{
      e.preventDefault();
      try{
        if(!devnet&&!standalone&&input('number').value.trim())return nav!(pilotSearch(input('number').value));
        if(!devnet&&!standalone&&location.search.includes('&q='))return nav!(test('/explorer'));
        lookupNow(await checkedTip());
      }catch(err){text('result',pretty(err))}
    };
  }
  if(el('graph'))rehearsal().catch(()=>text('timeline','Local report unavailable'));
  if(active)scheduleLock();
  refresh();
  poll=setInterval(()=>{if(!document.hidden)refresh()},4000);
  const wake=()=>{if(!document.hidden)refresh()};
  document.addEventListener('visibilitychange',wake);
  stopView=()=>{
    closed=true;++version;creating=false;
    clearInterval(poll);
    document.removeEventListener('visibilitychange',wake);
  };
  function draw(total: number,removed: number[]){
    const svg=el('graph'),ns='http://www.w3.org/2000/svg';
    svg.replaceChildren();
    function add(name: string,attrs: Record<string,number|string>){
      const element=document.createElementNS(ns,name);
      for(const [k,v] of Object.entries(attrs))element.setAttribute(k,String(v));
      svg.append(element);
      return element;
    }
    const positions=Array.from({length:total},(_,i)=>{
      const angle=i*2*Math.PI/total-Math.PI/2;
      return {x:240+196*Math.cos(angle),y:95+72*Math.sin(angle),id:i+1};
    });
    for(const a of positions)for(const b of positions){
      if(a.id<b.id&&!removed.includes(a.id)&&!removed.includes(b.id))
        add('line',{x1:a.x,y1:a.y,x2:b.x,y2:b.y});
    }
    for(const p of positions){
      const off=removed.includes(p.id);
      add('circle',{cx:p.x,cy:p.y,r:21,class:off?'off':'on'});
      add('text',{x:p.x,y:p.y+4}).textContent=off?'OFF':'V0'+p.id;
    }
  }
  async function rehearsal(){
    const report=await rpc('rehearsal');
    if(!report.outage){text('timeline','Report unavailable');input('advance').disabled=true;return}
    const {outage,validatorProcesses:n}=report;
    const stages:[number[],string,string][]=[
      [[outage.founder],'Founder stopped',report.application.independentTransfers+' independently signed payments shared '+report.application.transferBlocks+' block. A pool reward and 64-recipient payout also settled.'],
      [[outage.founder,outage.second],'Five votes available','The elected proposer stopped. The five remaining validators signed a new block.'],
      [Array.from({length:n},(_,i)=>i+1).filter(id=>!report.votes.find((v:{signers:number[]})=>v.signers.length===5).signers.slice(0,4).includes(id)),'Quorum lost','Four validators could not finalize a payment. The verified tip stayed unchanged. The diagram illustrates the threshold.'],
      [[], 'All peers restored','All '+report.verification.matchingTips+' validator tips matched after recovery. This test ran separate processes on one computer.']
    ];
    let index=0;
    function render(){
      const [removed,label,copy]=stages[index];
      draw(n,removed);
      text('timeline','0'+(index+1)+' / 04 · '+label);
      text('outage',copy);
      text('advance',index===3?'Replay ↻':'Next stage →');
    }
    el('advance').onclick=()=>{index=(index+1)%stages.length;render()};
    render();
  }
  
}
