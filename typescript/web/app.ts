import type * as M from './models.js';
import type { Handoff } from './portable.js';
import { readHandoff, handoffFields, isHandoffOption, handoffInput, handoffDetails } from './portable.js';
import { isPilot,networkPicker,devnetHistory,pilotView,mountPilot,leavePilot,pilotSearch } from './pilot.js';
import { landingNetwork,updateLandingNetwork } from './landing-network.js';
import { isField, textFields, upload } from './dom.js';
import {deskPage,mountDesk} from './desk11.js';
import {downloadsPage,mountDownloads} from './downloads.js';
import {commercePage,mountCommerce,commerceDetails} from './commerce.js';
import {shieldPage,mountShield,shieldDetails} from './shield.js';
import {suitePage,mountSuite,clearNotes} from './suite.js';
import { walletLayout, walletDialogs } from './wallet.js';
import {advancedGuides} from './advanced-guides.js';
import {signOut,identityPage,mountIdentity} from './identity.js';
import { mediaPage, mountMedia } from './media.js';
import { assetControls, mountAssetControls } from './asset-controls.js';
import { explorerView, mountExplorer } from './explorer.js';
import { inside, builder, mountBuilder } from './insights.js';
import {safePage,mountSafe,stopSafe} from './safe.js';
import {agilityPage,mountAgility} from './agility.js';
import {parsePayouts,paymentTools,mountPayouts,payoutDetails,payoutCredit,payoutTotal} from './payments.js';
import {creatorFeeMilliPct} from './tiers.js';
import {destinations,displayAmount,stakingRewards,evidenceReport} from './routing.js';
import {studio,studioAction,mountStudio,clearStudio,tokenLogo,profileView,feeLine,swapEstimate} from './studio.js';
import { miningView, mountMining, stopMining, checkProof } from './mining.js';
import { communityPage, mountCommunity } from './community.js';
import { operationsView, mountOperations, liveRate } from './operations.js';
import { fieldGuides } from './field-guides.js';
import { phases } from './phases.js';
import { upgradeGuides } from './upgrade-guides.js';
import { motionButton, atmosphere, journey, initMotion } from './motion.js';
import { guides } from './guides.js';
import { protocolGuides } from './protocol-guides.js';
import { labGuides } from './lab-guides.js';
import { evidence } from './results.js';
import { icon } from './icons.js';
import { education } from './education.js';
import { createWallet, unlock, sign, qr, validAddress, verifyTip } from './crypto.js';
const $ = (s: string) => document.querySelector<HTMLElement>(s)!;
const main = $('#main'),
  modal = $('#modal') as HTMLDialogElement,
  money = displayAmount,
  num = (n: unknown) => Number(n).toLocaleString('en-US');
const esc = (v: unknown) =>
  String(v ?? '').replace(
    /[&<>"']/g,
    (m) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[m]!,
  );
const literal = (v: string, text = esc(v)) =>
  /^OTH[A-Za-z2-7]{58}$/.test(v) ? '<span class="address">' + text + '</span>' : text;
const cut = (v: string, n = 9) =>
  literal(v, v?.length > n + 6 ? esc(v.slice(0, n)) + '…' + esc(v.slice(-5)) : esc(v));
const when = (ms?: number) =>
  ms
    ? new Date(ms).toLocaleString('en-GB', {
        day: '2-digit',
        month: 'short',
        hour: '2-digit',
        minute: '2-digit',
        second: '2-digit',
      })
    : 'Genesis';
const pretty = (t: string) => esc(t.replace(/([a-z])([A-Z])/g, '$1 $2'));
const a = (url: string, name: string, ico = '', cls = 'btn') =>
  `<a class="${cls}" href="${url}">${name}${ico ? icon(ico, 17) : ''}</a>`;
const btn = (kind: string, name: string, ico = '', cls = 'btn', extra = '') =>
  `<button type="button" class="${cls}" data-do="${kind}" ${extra}>${ico ? icon(ico, 17) : ''}${name}</button>`;
const badge = (n = 'Local devnet', ok = true) =>
  `<span class="badge ${ok ? '' : 'bad'}"><i></i>${n}</span>`;
const copied = (v: string, n = 9) =>
  `<span class="pair"><span title="${esc(v)}">${n ? cut(v, n) : literal(v)}</span>${btn('copy', '', 'copy', 'iconbtn', `data-value="${esc(v)}" aria-label="Copy"`)}</span>`;
const label = (i: string, n: string) => `<span class="kicker">${icon(i, 15)}${n}</span>`;
// Only static heading words are decorated. Leave markup and identifiers intact.
const heading = (t: string) => typeof t==='string' && /^[A-Za-z][A-Za-z &-]+ [A-Za-z]{2,20}$/.test(t)
  ? '<span class="title-run">'+t.replace(/([A-Za-z]+)$/,'<em>$1</em>')+'</span>' : t;
const mini = (i: string, t: string, other = '') => `<div class="rowtitle"><h2>${icon(i, 21)}${heading(t)}</h2>${other}</div>`;
const kv = (k: string, v: unknown) => `<div class="kv"><span>${k}</span><b>${v}</b></div>`;
const empty = (i: string, t: string, p: string) => `<div class="empty">${icon(i, 29)}<h3>${t}</h3><p>${p}</p></div>`;
const linkAcct = (v: string) => `<a class="mono" href="/explorer/account/${v}">${cut(v)}</a>`;
const field = (name: string, title: string, placeholder = '', type = 'text', extra = '') =>
  `<label>${title}<input name="${name}" type="${type}" placeholder="${esc(placeholder)}" required ${extra}></label>`;
const select = (name: string, title: string, values: (string|number)[][], selected: string|number|null = null) =>
  `<label>${title}<select name="${name}" required>${values.map(([v, l]) => `<option value="${esc(v)}"${v===selected?' selected':''}>${esc(l)}</option>`).join('')}</select></label>`;
const amt = (title = 'Amount in OTH', name = 'amount', extra = '') =>
  field(name, title, '0.00', 'text', 'inputmode="decimal" ' + extra);
const to = (name = 'to', t = 'Recipient address') =>
  field(
    name,
    t,
    'OTH…',
    'text',
    'spellcheck="false" autocapitalize="off" autocomplete="off" maxlength="61"',
  );
const submit = (name: string, i = 'arrow-right') => `<button class="btn primary">${name}${icon(i, 17)}</button>`;
const form = (op: string, fields: string, text: string, detail = '', extra = '') =>
  `<form data-op="${op}" ${extra}>${fields}${detail ? `<p class="hint instruction">${icon('badge-info',18)}<span>${detail}</span></p>` : ''}${submit(text)}</form>`;
const tabs = (values: string[][]) =>
  `<nav class="tabs">${values.map(([r, t]) => a(r, t, '', location.pathname === r ? 'active' : '')).join('')}</nav>`;
const coin = '<img src="/assets/oth.png" width="32" height="32" alt="">';
const brand = `<a class="brand" href="/"><span class="logo-art">${coin}</span><span>Ore<span>thium</span></span></a>`;
const pages: Record<string,string> = {
  orderbook:'Limit orders', liquidity:'Liquidity', decisions:'Council actions', checkout:'Point of sale',
  downloads:'Downloads', suite:'Network pulse', 'security/shield':'Payment shield', commerce:'Commerce',
  names:'Name service', certificates:'File credentials', notes:'Sealed notes', connect:'Orethium Connect', proposals:'Protocol council',
  'security/sign-in':'Wallet sign-in', media:'Media studio', 'tokens/controls':'Token controls',
  'security/safe':'Protected savings', 'payments/batch':'Batch payments', 'payments/escrow':'Timed escrow', 'security/agility':'Crypto agility',
  mining: 'Mining',
  community: 'Community lab',
  operations: 'Network operations',
  roadmap: 'Release status',
  launchpad: 'Launchpad',
  merchant: 'Merchant dashboard',
  handoff: 'Offline wallet',
  multisig: 'Shared vaults',
  sponsors: 'Fee sponsors',
  keys: 'Key rotation',
  learn: 'Inside Orethium',
  lab: 'Network lab',
  wallet: 'Wallet',
  network: 'Network',
  explorer: 'Explorer',
  ecosystem: 'Ecosystem',
  developers: 'Developers',
  staking: 'Staking',
  tokens: 'Assets',
  swap: 'Exchange',
  payments: 'Payments',
  agents: 'Agent permissions',
  governance: 'Governance',
  security: 'Security',
  contracts: 'Contracts',
  faucet: 'Faucet',
};
const modules = [
  ['wallet', 'wallet', 'Manage keys and send OTH.'],
  ['tokens', 'layers-3', 'Issue tokens and collectibles.'],
  ['swap', 'arrow-left-right', 'Exchange OTH and local tokens.'],
  ['staking', 'landmark', 'Delegate, earn and claim test OTH.'],
  ['payments', 'qr-code', 'Create invoices and track payments.'],
  ['security', 'shield-check', 'Set limits and choose guardians.'],
  ['agents', 'bot', 'Delegate a time-limited budget.'],
  ['governance', 'vote', 'Propose and vote on changes.'],
  ['contracts', 'blocks', 'Deploy a WebAssembly program.'],
  ['faucet', 'droplet', 'Receive local test coins.'],
  ['network', 'network', 'Inspect the validator quorum.'],
  ['developers', 'terminal', 'Explore the API and tools.'],
  ['launchpad', 'rocket', 'Launch a token and open its first pool.'],
  ['merchant', 'shopping-bag', 'Reconcile node-backed invoices.'],
  ['handoff', 'qr-code', 'Sign offline and return a signed transfer.'],
  ['multisig', 'users', 'Require several member approvals.'],
  ['sponsors', 'coins', 'Manage relay fee allowances.'],
  ['keys', 'key-round', 'Change the key that controls an account.'],
  ['roadmap', 'list-filter', 'Review all seven phases.'],
  ['mining', 'cpu', 'Auto-credit mining rewards from your CPU, GPU or paired device.'],
  ['operations', 'server', 'Test four independent local servers.'],
  ['community', 'users', 'Track test findings, grants and upgrades.'],
  ['lab', 'gauge', 'Inspect local performance.'],
  ['learn', 'book-open', 'Learn how Orethium works.'],
  ['payments/batch','layers-3','Pay up to 2,048 wallets in one hybrid transaction.'],
  ['payments/escrow','clock-3','Lock OTH for a claim window.'],
  ['security/safe','shield-check','Require a second key to spend locked OTH.'],
  ['security/agility','fingerprint','Verify a dual-signature checkpoint.'],
  ['security/sign-in','fingerprint','Create a read-only local session.'],
  ['media','radio','Publish a message or media. Sign a file locally.'],
  ['tokens/controls','shield-check','Manage allowances, lock units and retire supply.'],
  ['orderbook','layers-3','Post and fill escrow-backed buy or sell orders.'],
  ['liquidity','coins','Open or withdraw a proportional position.'],
  ['decisions','vote','Fund a grant or propose mining adjustments.'],
  ['checkout','shopping-bag','Create a checkout or export a private statement.'],
  ['downloads','download','Wallets, miners, SDKs and verified local builds.'],
  ['suite','activity','Inspect block activity and open the new tools.'],
  ['security/shield','shield-check','Delay payments, enroll a standby and manage trusted contacts.'],
  ['commerce','coins','Stream payments, vest tokens and swap through OTH.'],
  ['names','link','Register and pay .oth names.'],
  ['certificates','badge-check','Check a file against the on-chain register.'],
  ['notes','lock-keyhole','Send an encrypted note.'],
  ['connect','blocks','Create and review portable payment requests.'],
  ['proposals','vote','Review stake-weighted improvement proposals.'],
];
const vaultKey = 'orethium.local.v1.vaults',
  activeKey = 'orethium.local.v1.active';
// Keep the public app usable if browser data becomes unreadable. Refuse to
// overwrite the original records and never accept an orphaned active address.
function readVaults(): Parameters<typeof unlock>[0][] | null {
  try {
    const rows=JSON.parse(localStorage.getItem(vaultKey)??'[]');
    if(!Array.isArray(rows)||rows.some(v=>!v||typeof v.address!=='string'||
      !/^OTH[A-Za-z2-7]{58}$/.test(v.address)||
      !['format','salt','iv','data'].every(k=>typeof v[k]==='string'&&v[k].length>0))||
      new Set(rows.map(v=>v.address)).size!==rows.length)return null;
    return rows;
  } catch {return null}
}
const vaultWarning='Local wallet storage is unreadable. The original data is unchanged. Keep this browser profile and restore a verified backup in a separate profile.';
const initialVaults=readVaults();
const selectedVault=initialVaults?.length?localStorage.getItem(activeKey):null;
let state: M.State|null,
  vaults = initialVaults??[],
  storageDamaged = initialVaults===null,
  wallet: M.WalletKey|null = null,
  active = vaults.find(v=>v.address===selectedVault)?.address || vaults[0]?.address || '',
  controlling = '',
  pending: M.Pending|null = null,
  timer: ReturnType<typeof setTimeout>,
  toastId: ReturnType<typeof setTimeout>,
  online = true,
  busy = false;
const me = () => controlling || active;
const account = () => requireState().accounts[me()] || { balance: 0, nonce: 0, staked: 0, guardians: [] };
function spendingView() {
  const ac = account();
  return ac.pendingLimit && ac.pendingLimit.readyAt <= Date.now()
    ? { ...ac, dailyLimit: ac.pendingLimit.amount, pendingLimit: null }
    : ac;
}
function quorumReady() {
  if (!online) return false;
  const active = requireState().validators.filter((v) => v.online && v.height === requireState().height);
  const linked = (a: M.Validator, b: M.Validator) => a.links?.includes(b.id) && b.links?.includes(a.id);
  return active.some((a) =>
    active.some((b) => linked(a, b) && active.some((c) => linked(a, c) && linked(b, c))),
  );
}
const validators = () =>
  online ? requireState().validators.filter((v) => v.online && v.height === requireState().height).length : 0;
const transactions = () => {
  const offers=new Map();
  return requireState().blocks.flatMap(b=>b.txs.map(t=>{
    const entry={...t,height:b.height,time:b.timestamp};
    if(t.paymentStatus==='settled'){
      // Keep the signed inclusion height and expose when funds actually moved.
      entry.action={...t.action,type:t.action.type==='atomicPayout'?'multiTransfer':'transfer'};
    }
    if(t.action.type==='placeOrder')offers.set(t.id,t.from);
    if(t.action.type==='fillOrder'||t.action.type==='cancelOrder'){
      entry.maker=offers.get(t.action.id);
      offers.delete(t.action.id);
    }
    return entry;
  })).reverse();
};
const myTx = () =>
  transactions().filter(
    (t) =>
      t.from === me() ||
      t.maker === me() ||
      t.action.to === me() ||
      payoutCredit(t.action,me())!==undefined ||
      t.action.owner === me() ||
      requireState().grants[t.action.id]?.owner === me() ||
      requireState().grants[t.action.id]?.to === me(),
  );
const route = () => location.pathname.split('/')[1];
const addrLink = () => isPilot() ? a('/wallet?net=testnet','Wallet','wallet','btn quiet') :
  wallet
    ? a('/wallet', cut(me(), 7), 'wallet', 'btn quiet')
    : a('/wallet', 'Wallet', 'wallet', 'btn quiet');
function notify(msg: string, error = false) {
  clearTimeout(toastId);
  const el = $('#toast');
  el.textContent = msg;
  el.className = error ? 'show err' : 'show';
  toastId = setTimeout(() => (el.className = ''), 4500);
}
function popup(title: string, body: string) {
  modal.innerHTML = `<div class="rowtitle"><h2>${title}</h2>${btn('close', '', 'x', 'iconbtn', 'aria-label="Close"')}</div>${body}<div role="alert" class="dialogerror"></div>`;
  if (!modal.open) modal.showModal();
}
function fail(err: unknown) {
  const msg = (err instanceof Error && err.message) || String(err);
  if (modal.open && $('.dialogerror')) $('.dialogerror').textContent = msg;
  else notify(msg, true);
}
const signatureLabel = (w: M.WalletKey|null) => ['ML-DSA-65 · Legacy','ML-DSA-65','SLH-DSA · SHA2-128s','Hybrid · 128s','Hybrid · 192f'][w?.algorithm??0];
let cancelSignature: (()=>void)|null,approval: AbortController|null;
const activeProofs=new Set<()=>void>();
function cancelReview(){
  approval?.abort();
  cancelSignature?.();
  pending=null;
}
function signedActions(key: M.WalletKey,request: M.Pending,network: string) {
  const actions=(request.batch||[request.action]).map(x=>({...x,network}));
  if(!key.algorithm||key.algorithm===1)
    return actions.map((x,i)=>sign(key,request.nonce+i,x,request.from) as M.Tx);
  return new Promise<M.Tx[]>((resolve,reject)=>{
    const worker=new Worker('/sign-worker.js',{type:'module'});
    let finished=false;
    /** @param {{error?:string,txs?:unknown[]}} result */
    const done=(result: {error?:string;txs?:M.Tx[]})=>{
      if(finished)return;
      finished=true;
      const {error,txs}=result??{};
      worker.terminate();
      clearTimeout(deadline);
      cancelSignature=null;
      if(error || !Array.isArray(txs) || txs.length!==actions.length) reject(Error(error||'Signature missing.'));
      else resolve(txs);
    };
    const deadline=setTimeout(()=>done({error:'Signing timed out. Review the transaction again.'}),120000);
    cancelSignature=()=>done({error:'Signing canceled.'});
    worker.onerror=()=>done({error:'Local signing worker unavailable.'});
    worker.onmessage=({data})=>done(data);
    try{worker.postMessage({wallet:key,actions,nonce:request.nonce,from:request.from})}
    catch {cancelSignature()}
  });
}
modal.addEventListener('close',()=>{
  if(!modal.open){
    cancelReview();
    signedHandoff=null;
  }
});
// Release the potentially large payout list once its review or receipt closes.
modal.addEventListener('close',()=>{
  if(!modal.open&&modal.querySelector('[data-payout-total]')){
    pending=null;
    modal.replaceChildren();
  }
});
let miningSession: ReturnType<typeof beginMining>|undefined;
function lock(keepMining = false) {
  clearNotes();
  signOut(rpc);
  cancelReview();
  for(const stop of activeProofs)stop();
  stopSafe();
  if(!keepMining) stopMining();
  wallet?.secretKey.fill(0);
  wallet = null;
  controlling = '';
  pending = null;
  clearTimeout(timer);
}
function idle() {
  if (wallet) {
    clearTimeout(timer);
    timer = setTimeout(() => {
      const mining=!!miningSession && route()==='mining' && !document.hidden;
      lock(mining);
      modal.close();
      if(mining) {
        shell();
        notify('Wallet locked for spending. Only mining claims remain enabled until Stop.');
      } else {
        render();
        notify('Wallet locked after 10 minutes');
      }
    }, 600000);
  }
}
function useKey(w: M.WalletKey) {
  lock();
  wallet = w;
  active = w.address;
  localStorage.setItem(activeKey, active);
  idle();
}
async function rpc(path:string, data?:object|null, signal?:AbortSignal) {
  const r = await fetch(
    '/api/' + path,
    data
      ? {
          method: 'POST',
          signal,
          headers: { 'Content-Type': 'application/json', 'X-OTH-Local': requireState().token },
          body: JSON.stringify(data),
        }
      : { cache: 'no-store', signal },
  );
  const body = await r.json();
  if (!r.ok) throw Object.assign(Error(body.error || 'Request failed'),{status:r.status});
  return body;
}
const checkpointKey='orethium.local.v7.checkpoint';
function pauseContinuity(){
  leavePilot();
  lock();modal.close();state=null;
  for(const selector of ['#header','#footer'])$(selector).replaceChildren();
  main.innerHTML='<section class="wrap panel" role="alert"><h2>Network checkpoint unavailable</h2><p>Signing is paused. Check site storage permissions and available space. Preserve any existing data and verify the original node before reloading.</p></section>';
  return false;
}
function verifyContinuity(next: M.State,checkpoint: {height:number;genesis:string;network:string;hash:string}|undefined=undefined){
  let previous;
  try{
    const raw=localStorage.getItem(checkpointKey);
    if(raw===null){
      if(state)return pauseContinuity();
    }else{
      previous=JSON.parse(raw);
      if(!previous||!Number.isSafeInteger(previous.height)||previous.height<0||
         ![previous.genesis,previous.tip,previous.network].every(s=>typeof s==='string'&&/^[0-9a-f]{64}$/.test(s)))
        return pauseContinuity();
    }
  }catch{return pauseContinuity()}
  const now={network:next.network,genesis:next.blocks[0].hash,height:next.height,tip:next.blocks.at(-1)!.hash};
  let savedHash=previous&&next.blocks[previous.height]?.hash;
  if(previous&&next.readOnly&&next.pruned){
    savedHash=next.blocks.find(b=>b.height===previous.height)?.hash;
    if(previous.height>0&&previous.height<next.firstHeight&&checkpoint&&checkpoint.height===previous.height&&
       checkpoint.genesis===now.genesis&&checkpoint.network===now.network)savedHash=checkpoint.hash;
  }
  if(previous && (previous.network!==now.network || previous.genesis!==now.genesis || savedHash!==previous.tip)){
    leavePilot();lock();stopMining();modal.close();state=null;
    for(const selector of ['#header','#footer'])$(selector).replaceChildren();
    main.innerHTML='<section class="wrap panel"><h2>Network history changed</h2><p>Signing is paused. Verify the new genesis and tip outside this browser. Restore the original node or use another local port for a fresh network.</p>'+kv('Saved genesis',esc(previous.genesis))+kv('Observed genesis',esc(now.genesis))+kv('Saved height',esc(previous.height))+kv('Observed height',esc(now.height))+'</section>';
    return false;
  }
  try{localStorage.setItem(checkpointKey,JSON.stringify(now))}catch{return pauseContinuity()}
  return true;
}
let stateRequest = 0;
async function reload(signal?:AbortSignal) {
  const request = ++stateRequest;
  const result=await rpc('state',null,signal);
  // A delayed background read must not roll back a more recent submission.
  if(request!==stateRequest)return;
  if(!result.emission || !['0.7.0','0.8.0','0.9.0','0.10.0','0.11.0'].includes(result.version)){
    lock();modal.close();state=null;
    main.innerHTML='<div class="wrap panel"><h2>Open the updated Orethium node</h2><p>This tab is connected to an earlier test network. Use the matching 0.11 development node.</p><a class="btn primary" href="http://127.0.0.1:19748/">Open 0.11.0</a></div>';
    return;
  }
  let checkpoint;
  if(result.readOnly&&result.pruned){
    try{
      const saved=JSON.parse(localStorage.getItem(checkpointKey)??'null');
      if(Number.isSafeInteger(saved?.height)&&saved.height>0&&saved.height<result.firstHeight)
        checkpoint=await rpc('checkpoint/'+saved.height,null,signal);
    }catch{
      if(request===stateRequest)return pauseContinuity();
      return;
    }
    if(request!==stateRequest)return;
  }
  if (!verifyContinuity(result,checkpoint)) return;
  state=result;
  online = true;
  if(wallet&&controlling&&controlling!==active&&requireState().accounts[controlling]?.controller!==active){
    lock();
    modal.close();
    render();
    notify('Account control changed. Unlock your signing wallet again.',true);
    return;
  }
  refreshWalletView();
}
function nav(path: string) {
  if (modal.open) modal.close();
  history.pushState(null, '', path);
  render();
  window.scrollTo(0, 0);
  if(['#continuity','#payout-comparison','#validator-mesh'].includes(location.hash))document.getElementById(location.hash.slice(1))?.scrollIntoView();
}
let homeTab = 'blocks';
const routesUX = [
  ['/', 'Home', 'globe'],
  ['/explorer', 'Explorer', 'scan'],
  ['/network', 'Network', 'activity'],
  ['/tokens', 'Assets', 'layers-3'],
  ['/ecosystem', 'Apps', 'layout-grid'],
  ['/learn', 'Learn', 'book-open'],
  ['/developers', 'Docs', 'terminal'],
];
const spotlight: [string,string,string,number][] = [
  ['tokens', 'Token studio', 'Create assets', 0],
  ['swap', 'Swap', 'Trade tokens', 1],
  ['security', 'Security', 'Wallet policies', 2],
  ['contracts', 'Contracts', 'Deploy Wasm', 3],
];
function shell() {
  const r = route();
  document.body.dataset.route = r;
  document.body.className = r === 'wallet' ? 'walletPage' : '';
  if(state?.readOnly){
    document.title='Read-only Explorer · Orethium';
    $('#header').innerHTML='<div class="wrap top">'+brand.replace('href="/"','href="/explorer"')+
      '<div class="right">'+badge(online&&state.connected?'Read only':'Stale',online&&state.connected)+motionButton()+'</div></div>';
    $('#footer').innerHTML='<div class="wrap foot">Independent replay · Local test assets'+
      a('/api/network','Network JSON','arrow-up-right','textlink')+a('/api/openapi.json','API schema','arrow-up-right','textlink')+'</div>';
    return;
  }
  const current = [
    'launchpad',
    'merchant',
    'handoff',
    'multisig',
    'sponsors',
    'keys',
    'roadmap',
    'mining',
    'community',
    'payments',
    'governance',
    'agents',
    'staking',
    'swap',
    'security',
    'faucet',
  ].includes(r)
    ? 'ecosystem'
    : r === 'contracts'
      ? 'developers'
      : r === 'lab' || r === 'operations'
        ? 'network'
        : r;
  const link = ([url, t, i]: string[]) =>
    `<a class="${url === '/' + current ? 'on' : ''}" href="${url}${isPilot()&&['/explorer','/network','/wallet','/faucet'].includes(url)?'?net=testnet':''}">${icon(i, 17)}<span>${t}</span></a>`;
  const links = routesUX.map(link).join('');
  document.title = `${pages[location.pathname.slice(1)] || pages[r] || 'Overview'}${isPilot()?' · Testnet':''} · Orethium`;
  $('#header').innerHTML = `<div class="wrap top">${brand}<nav>${links}<a href="/downloads" class="top-builds ${r==='downloads'?'on':''}" aria-label="Downloads" title="Downloads">${icon('download',17)}<span>Downloads</span></a></nav><div class="right">
 ${btn('search', '', 'search', 'iconbtn glass', 'aria-label="Search the blockchain"')}${motionButton()}${addrLink()}${btn('menu', '', 'menu', 'iconbtn menu glass', 'aria-label="Menu" aria-expanded="false"')}</div></div>
 <nav class="wrap mobile">${links}${link(['/wallet', 'Wallet', 'wallet'])}${link(['/faucet', 'Faucet', 'droplet'])}${link(['/downloads','Downloads','download'])}</nav>`;
  $('#footer').innerHTML =
    `<div class="wrap foot">${brand}<div>Local ${isPilot()?'testnet':'devnet'} · Test assets only</div>${a('/downloads', 'Downloads', 'download', 'btn compact')}${a('/roadmap', 'Roadmap', 'list-filter', 'textlink')}${a('/lab', 'Network lab', 'activity', 'textlink')}${a('/developers', 'Documentation', 'arrow-up-right', 'textlink')}</div>
 <nav class="dock">${routesUX
   .filter((t) => !['/tokens', '/learn'].includes(t[0]))
   .map(link)
   .join('')}</nav>`;
}
const pageIcons = Object.fromEntries(modules.map(([path,ico])=>[path,ico]));
const actionTitle=(full: string,short: string)=>'<span class="wide-title">'+full+'</span><span class="short-title">'+short+'</span>';
function head(k:string, title:string, _description?:string, actions = '') {
  const symbol=pageIcons[location.pathname.slice(1)]||pageIcons[route()]||({ecosystem:'layout-grid'}[route()])||'scan';
  return `<section class="ex-header oth-head"><div><span class="ex-marker">${icon(symbol,17)}${k}</span><h1>${title}</h1></div>${actions}</section>`;
}
function artTile(i: number) {
  return `<span class="gem gem${i}" aria-hidden="true"></span>`;
}
function liveHead() {
  const up = online ? validators() : 0;
  return `<a href="/network" class="livepulse" title="Open validator console"><span class="pulseicon">${icon('activity', 21)}</span><span><b>${up}/4 Validators</b><small>${!online ? 'Offline' : quorumReady() ? 'Quorum online' : 'Quorum paused'}</small></span><span class="equalizer">${requireState().validators.map((v) => `<i class="${online && v.online && v.height === requireState().height ? 'ok' : ''}"></i>`).join('')}</span>${icon('chevron-right', 14)}</a>`;
}
function firstSteps() {
  const actions = [
    ['/wallet', 'Create a wallet', 'Save your encrypted backup and copy your address.',
      `<g transform="rotate(-10 60 48)">
        <rect x="19" y="21" width="75" height="53" rx="10" fill="#39286a" stroke="#d3bfff"/>
        <path d="M22 34 74 9Q80 6 82 12L93 36" fill="#9481f8" stroke="#ece6ff" stroke-width="1.7"/>
        <path d="M38 33 79 14 82 20 53 34" fill="#352764"/>
        <rect x="19" y="29" width="79" height="51" rx="10" fill="url(#od-glass-0)" stroke="#dccaff" stroke-width="1.7"/>
        <path d="M24 38H92M27 72H88" stroke="#eedaff" stroke-opacity=".65" stroke-dasharray="3 4" stroke-linecap="round"/>
        <path d="M83 44H101V63H83A9.5 9.5 0 0 1 83 44" fill="#352c6d" stroke="#d6c4ff" stroke-width="1.6"/>
        <circle cx="84" cy="53.5" r="4" fill="#f6e7ff"/><circle cx="38" cy="54" r="8.5" fill="none" stroke="#fff" stroke-opacity=".8" stroke-width="3"/>
      </g>`],
    ['/faucet', 'Request 1,000 OTH', 'Paste your address into the faucet to claim test coins.',
      `<ellipse cx="60" cy="75" rx="44" ry="9" stroke="currentColor" opacity=".45" fill="none"/>
       <ellipse cx="60" cy="75" rx="29" ry="5" stroke="#9ffff4" opacity=".8" fill="none"/>
       <path d="M60 7C54 24 34 35 34 52a26 26 0 1 0 52 0C86 35 66 24 60 7Z" fill="url(#od-glass-1)" stroke="#98ffeb" stroke-width="1.8"/>
       <path d="M60 11 46 49 60 72 75 47Z" fill="#9affea" opacity=".45"/>
       <path d="M60 11 46 49 60 46ZM46 49 60 46 60 72Z" fill="#d0fff5" opacity=".78"/>
       <path d="M60 46 75 47 60 72Z" fill="#005d91" opacity=".72"/><path d="M41 52Q40 44 50 32" stroke="white" stroke-width="3" fill="none" stroke-linecap="round"/>`],
    ['/payments', 'Make a payment', 'Create an invoice in a second wallet. Pay it from the first.',
      `<g stroke="currentColor" stroke-linecap="round" opacity=".7"><path d="m19 67 16-6m-7 14 11-4M5 65l6-2M23 42l-10 3"/></g>
       <path d="M15 42 106 10 78 79 56 64 40 76 38 52Z" fill="url(#od-glass-2)" stroke="#ffedb5" stroke-linejoin="round" stroke-width="1.6"/>
       <path d="M15 42 106 10 38 52Z" fill="#fff0bd"/>
       <path d="M38 52 106 10 51 57 40 76Z" fill="#b56224"/><path d="M51 57 56 64 40 76Z" fill="#743c2a"/>
       <path d="M78 79 51 57 106 10" fill="none" stroke="#fff4d6" stroke-width="2" stroke-linejoin="round"/>`],
  ];
  return `<section class="newhere getready"><h3>${icon('rocket',22)}${heading('Your first transfer')}</h3><div class="od-steps">${actions.map(([url,title,description,art],i)=>`
    <a href="${url}"><span>0${i+1}</span>${icon('arrow-up-right',18)}
      <svg class="od-art" aria-hidden="true" viewBox="0 0 120 92">
        <defs><linearGradient id="od-glass-${i}" x1=".2" y1="0" x2=".7" y2="1"><stop stop-color="#fff"/><stop offset=".31" stop-color="currentColor"/><stop offset=".7" stop-color="${['#7759df','#099eb2','#e99730'][i]}"/><stop offset="1" stop-color="${['#483398','#005581','#ac5619'][i]}"/></linearGradient></defs>
        <path d="m16 14 2 5 5 2-5 1-2 6-2-6-5-1 5-2ZM100 63l1 4 4 1-4 1-1 4-1-4-4-1 4-1Z" fill="currentColor"/>${art}
      </svg>
      <span class="od-step-copy"><b>${esc(title)}</b><small>${esc(description)}</small></span>
    </a>`).join('')}</div></section>`;
}
function feed() {
  const blocks = requireState().blocks.slice(-5).reverse(),
    txs = transactions().slice(0, 5),
    accs = Object.entries<M.LocalAccount>(requireState().accounts).slice(-5).reverse();
  const tabs = ['blocks', 'transactions', 'accounts']
    .map((item) =>
      btn(
        'feed',
        item === 'transactions' ? 'Transfers & calls' : item,
        '',
        homeTab === item ? 'sel' : '',
        `data-tab="${item}" aria-pressed="${homeTab===item}"`,
      ),
    )
    .join('');
  const cube=(i: number)=>`<svg class="od-cube" aria-hidden="true" viewBox="0 0 72 78">
    <defs><linearGradient id="od-core${i}" x1="0" x2=".8" y1="0" y2="1">
      <stop stop-color="#efffff"/><stop offset=".36" stop-color="currentColor"/><stop offset="1" stop-color="#19346f"/>
    </linearGradient></defs>
    <path d="M6 56 36 72 66 56 36 40Z" fill="currentColor" fill-opacity=".09" stroke="currentColor" stroke-opacity=".5"/>
    <g stroke-linejoin="round" stroke="currentColor" stroke-width="1.6">
      <path d="M10 21 36 7 62 21V50L36 65 10 50Z" fill="#0b1436"/>
      <path d="M10 21 36 7 62 21 36 36Z" fill="url(#od-core${i})"/>
      <path d="M10 21 36 36V65L10 50Z" fill="currentColor" fill-opacity=".29"/>
      <path d="M62 21 36 36V65L62 50Z" fill="currentColor" fill-opacity=".085"/>
      <path d="M10 44 36 59 62 44M10 28 36 43 62 28" fill="none" opacity=".62"/>
      <path d="M19 21 36 12 53 21 36 31Z" fill="#112a50"/>
    </g><path d="M26 21 36 16 46 21 36 27Z" fill="#f4feff"/>
    <path d="M10 21 36 36 62 21M36 36V65" stroke="#efffff" stroke-width="1.6" stroke-opacity=".74" fill="none"/>
    <path d="m16 36 7 4m20 7 13-7" stroke="currentColor" stroke-width="3" stroke-linecap="round"/>
  </svg>`;
  const block=(b: M.Block,i: number)=>`<a class="lineitem od-block" href="/explorer/block/${Number(b.height)}">
    ${cube(i)}<div class="od-height"><b>Block #${num(b.height)}</b><small>${b.height?esc(when(b.timestamp)):'Initial allocation'}</small></div>
    <span class="od-hash">${cut(b.hash,6)}</span><div class="push"><b>${num(b.txs.length)} TX</b><small>${b.height ? num(b.votes.length)+' votes' : 'Genesis'}</small></div>
    ${icon('chevron-right',16)}</a>`;
  const listing=homeTab==='blocks'?blocks.map(block).join(''):homeTab==='accounts'?
    accs.map(([v,ac])=>`<a class="lineitem" href="/explorer/account/${encodeURIComponent(v)}"><span class="tile">${icon('wallet')}</span><div><b>${v===requireState().treasury?'Test treasury':'Wallet'}</b><small>${cut(v)}</small></div><div class="push">${money(ac.balance)} OTH</div>${icon('chevron-right',15)}</a>`).join(''):
    txs.map(txRow).join('')||empty('send','No transfers yet',a('/faucet','Get test OTH','arrow-up-right','textlink'));
  const single=homeTab==='blocks'&&blocks.length===1;
  return `<section class="feed"><div class="feedtop"><h2>${icon('activity',24)}${heading('Live feed')}</h2><nav aria-label="Activity type">${tabs}</nav></div>
    <div class="feedlisting${single?' od-genesis':''}">${listing}</div>
    <div class="od-tail"><span class="${quorumReady()?'is-online':''}">${!online?'Offline':quorumReady()?'Local devnet':'Quorum paused'}</span>${a('/explorer/'+encodeURIComponent(homeTab),'View all '+esc(homeTab),'arrow-right','textlink')}</div>
  </section>`;
}
function home() {
  const tip = requireState().blocks.at(-1)!;
  const onlineStatus = quorumReady();
  return `<section class="hero">${atmosphere(true)}<div class="heroText">
 <div class="overline">${badge(onlineStatus ? 'Online' : 'Offline', onlineStatus)}<i></i> Local devnet · v0.11.0 · Build 22</div>
 <h1>Orethium<br><span>Layer one.</span></h1>
 <p>Mine OTH, create tokens and send payments<br class="large"> with post-quantum signatures.</p>
 <div class="actions"><a class="btn primary" href="/wallet">${icon('wallet', 17)}Open wallet</a><a class="btn" href="/explorer">${icon('scan', 17)}Explorer</a><a class="btn" href="/faucet">${icon('droplet', 17)}Faucet</a></div>
 </div>${liveHead()}</section>
 <section class="hotlinks">${spotlight.map(([key, name, subtitle, n]) => `<a class="hot h${n}" href="/${key}">${artTile(n)}<div><b>${name}</b><small>${subtitle}</small></div>${icon('arrow-up-right', 16)}</a>`).join('')}</section>
 <a class="ticker" href="/explorer/block/${tip.height}"><strong>${icon('box', 17)}Latest block</strong><b>#${tip.height}</b><span>${tip.height ? 'Finalized · ' + tip.votes.length + ' validator votes' : 'Genesis · 200M OTH premined'}</span><em>${cut(tip.hash, 10)}</em>${icon('arrow-up-right', 16)}</a>
 ${newApps()}<a class="coinstrip" href="/mining"><div>${coin}<b>OTH</b></div><div><span>Maximum supply</span><b>1 billion</b></div><div><span>Premine · 20%</span><b>200M OTH</b></div><div><span>Mineable · 80%</span><b>800M OTH</b></div><div><span>Halving</span><b>2 years</b></div><div><span>Mining window</span><b>50 years</b></div>${icon('arrow-up-right',20)}</a>${landingNetwork()}<div class="dashgrid od-dash">${feed()}
    <section class="panel supply">${mini('coins','OTH supply',a('/network','Network','arrow-up-right','textlink'))}
      <div class="od-meter">
        <a class="od-orbit" href="/mining" aria-label="View the mining schedule">
          <svg viewBox="0 0 144 144" aria-hidden="true">
            <defs><linearGradient id="od-issued"><stop stop-color="#fff5c3"/><stop offset="1" stop-color="#ffb64c"/></linearGradient></defs>
            <circle cx="72" cy="72" r="68" fill="none" stroke="#b2c2f2" stroke-opacity=".43" stroke-width="4" pathLength="240" stroke-dasharray="1 3"/>
            <circle cx="72" cy="72" r="58" fill="none" stroke="#304366" stroke-width="8"/>
            <circle cx="72" cy="72" r="58" fill="none" stroke="url(#od-issued)" stroke-width="8" stroke-linecap="round" transform="rotate(-90 72 72)" pathLength="100" stroke-dasharray="${100*requireState().issued/requireState().supply} 100"/>
            <circle cx="72" cy="14" r="4" fill="#fff8cd" transform="rotate(${360*requireState().issued/requireState().supply} 72 72)"/>
          </svg>${coin}
        </a>
        <div><strong>${(100*requireState().issued/requireState().supply).toLocaleString('en-US',{maximumFractionDigits:4,roundingMode:'trunc'})}%</strong><small>Of maximum supply</small><b>${money(requireState().supply)} OTH cap</b></div>
      </div>
      <div class="od-issued"><small>Issued OTH</small><strong>${money(requireState().issued)}</strong></div>
      ${kv('Mined to date',money(requireState().economy.mined)+' OTH')}
      <div class="supplyrow"><div>Validators<b>${validators()} / 4</b></div><div>Vote policy<b>${esc(committeeLabel())}</b></div></div>
      ${kv('Standard transfer fee','0 OTH')}${kv('Block height','#'+num(tip.height))}
    </section>
    ${firstSteps()}
    <section class="panel shortcut">${mini('layout-grid','More apps',a('/ecosystem','View all','arrow-up-right','textlink'))}
      <div class="od-apps">${[modules[3],modules[4],modules[6],modules[7]].map(([key,ico])=>`<a href="/${key}"><span>${icon(ico,23)}</span><b>${esc(pages[key])}</b>${icon('arrow-up-right',16)}</a>`).join('')}</div>
    </section>
  </div>${meshSummary()}${explainer()}${deepDive()}${buildSection()}`;
}
function deepDive() {
  return inside({state:requireState(),hybrid:hybridNetwork(),evidence,a,kv,label,money,coin});
}
function buildSection() {
  return builder({library,btn,a,label,esc});
}
function metric(k: string, val: unknown, ic: string, sub = '') {
  return `<div class="metric"><span>${icon(ic, 17)}${k}</span><b>${val}${sub ? ` <small>${sub}</small>` : ''}</b></div>`;
}
function metrics() {
  return `<section class="metrics chain-totals">${metric('Issued supply', money(requireState().issued), 'coins', 'OTH')}${metric('Block height', '#' + num(requireState().height), 'box')}${metric('Validators', validators() + ' <em>/ 4</em>', 'network')}${metric('Wallet default', 'Hybrid', 'shield-check')}</section>`;
}
function cards(items: string[][]) {
  return `<section class="cardgrid">${items.map(([key, ic, desc]) => `<a class="appcard" href="/${key}">${spotlight.some((v) => v[0] === key) ? artTile(spotlight.find((v) => v[0] === key)![3]) : '<span class="tile">' + icon(ic, 24) + '</span>'}<span>${icon('arrow-up-right')}</span><h3>${pages[key]}</h3><p>${desc}</p></a>`).join('')}</section>`;
}
function txRow(t: M.Transfer,view?: string|number) {
  const viewer=typeof view==='string'?view:me();
  const act = t.action,
    out = t.from === viewer,
    spec = act.type==='swap' && act.side==='buy'?'OTH':act.symbol || 'OTH';
  if(t.paymentStatus==='staged'){
    return '<a class="lineitem" href="/explorer/tx/'+t.id+'"><span class="tile">'+icon('layers-3',18)+'</span><div><b>Payment plan · '+num(act.part+1)+' / '+num(act.parts)+'</b><small>'+cut(t.id,7)+'</small></div><div class="push"><b>Staged</b><small>No funds moved</small></div>'+icon('chevron-right',15)+'</a>';
  }
  if(act.type==='multiTransfer'){
    const credit=payoutCredit(act,viewer),displayAmount=credit??payoutTotal(act.payments);
    return `<a class="lineitem" href="/explorer/tx/${t.id}"><span class="tile">${icon(out?'arrow-up-right':credit?'arrow-down-left':'layers-3',18)}</span><div><b>Batch payment</b><small>${num(act.payments.length)} recipients · ${cut(t.id,6)}</small></div><div class="push"><b>${credit?'+':out?'−':''}${money(displayAmount)} OTH</b><small>${when(t.time)}</small></div>${icon('chevron-right',15)}</a>`;
  }
  return `<a class="lineitem" href="/explorer/tx/${t.id}"><span class="tile">${icon(act.type === 'transfer' ? (out ? 'arrow-up-right' : 'arrow-down-left') : 'activity', 18)}</span><div><b>${pretty(act.type)}</b><small>${cut(t.id, 7)}</small></div><div class="push"><b>${act.amount !== undefined ? money(act.amount) + ' ' + esc(spec) : '#' + t.height}</b><small>${when(t.time)}</small></div>${icon('chevron-right', 15)}</a>`;
}
function explorer() {
  return explorerView({state:requireState(),esc,kv,money,num,copied,cut,pretty,actionDetails,transactions});
}
function policyView(t: M.Policy,detail=false){return destinations(t,requireState().pools[t.symbol],me(),{esc,kv,copied},detail)}
function actionDetails(action: M.Action) {
  if(action.type==='atomicPayout'||action.type==='atomicTransfer')return kv('Commitment',copied(action.plan))+
    kv('Instruction',num(action.part+1)+' / '+num(action.parts))+kv('Deadline',when(action.until))+
    (action.payments?kv('Recipients',num(action.payments.length))+kv('Planned amount',money(payoutTotal(action.payments))+' OTH'):
      kv('Planned amount',money(action.amount)+' OTH'));
  if(['addLiquidity','removeLiquidity'].includes(action.type))return kv('Action',pretty(action.type))+kv('Market',esc(action.symbol)+'/OTH')+
    kv('Position units',action.shares)+kv(action.type==='addLiquidity'?'Maximum debit':'Minimum return',money(action.oth)+' OTH + '+money(action.token)+' '+esc(action.symbol))+kv('Deadline',new Date(action.expiresAt).toLocaleString());
  if(['placeOrder','fillOrder'].includes(action.type)){
    const buy=(action.side==='buy')===(action.type==='placeOrder');
    const fee=Number(BigInt(action.oth)*BigInt(action.maxCreatorFeeMilliPct)/100000n);
    return kv('Action',pretty(action.type))+kv('Your side',buy?'Buy':'Sell')+kv('Quantity',money(action.token)+' '+esc(action.symbol))+
      kv('Gross',money(action.oth)+' OTH')+kv('Maximum creator fee',money(fee)+' OTH')+
      kv(buy?'Your debit':'Maximum token debit',buy?money(action.oth)+' OTH':money(action.token)+' '+esc(action.symbol))+
      (buy?'':kv('Minimum proceeds',money(action.oth-fee)+' OTH'))+
      (action.id?kv('Order ID',copied(action.id)):'<p class="hint">The offered amount stays in escrow until filled or canceled.</p>')+
      kv('Deadline',new Date(action.expiresAt).toLocaleString());
  }
  if(action.type==='executeChange'||action.type==='voteChange'){
    const p=requireState().changes?.[action.id];
    if(p?.terms)return kv('Action',action.type==='voteChange'?(action.yes?'Vote yes':'Vote no'):'Settle proposal')+kv('Proposal',esc(p.title))+kv('ID',copied(action.id))+
      (p.terms.to?kv('Grant',money(p.terms.amount)+' OTH')+kv('Beneficiary',copied(p.terms.to,0))+kv('Refund wallet',copied(p.author,0)):kv('Change','Adaptive proof target · 18 to 22 bits'));
  }
  const detail=commerceDetails(action,studioContext());
  if(detail)return detail;
  if(action.type==='sealedNote')return kv('Action','Encrypted note')+kv('To',copied(action.to,0))+kv('Content','AES-256-GCM · '+(atob(action.ciphertext).length-16)+' bytes')+'<p class="hint">The text is encrypted. Sender and destination are public.</p>';
  if(action.type==='publish')return '<p class="hint">Public and permanent on this devnet. A recipient tag provides no privacy.</p>'+
    kv('Publish',esc(action.kind))+kv('Title','<span class="post-original">'+esc(action.title)+'</span>')+kv('Caption','<span class="post-original">'+esc(action.caption||'—')+'</span>')+
    (action.recipient?kv('Tagged address',copied(action.recipient,0)):'')+kv('Media type',esc(action.mime))+
    kv('Bytes',action.size)+kv('SHA-256',copied(action.digest,0));

  if(action.type==='multiTransfer'){
    const credit=payoutCredit(action,me());
    return kv('Action','Batch payment')+kv('Shared reference',esc(action.memo)||'None')+
      (credit?kv('Your credit',money(credit)+' OTH'):'')+
      payoutDetails(action.payments,{kv,money,copied});
  }
  const profile = action.type==='createToken' ? profileView({...action,profile:requireState().tokens[action.symbol]?.profile||action.profile},true)+policyView(action,true) : '';
  return profile + Object.entries(action)
    .filter(([k])=>!['profile','creatorFeeBps','tiered','feePolicy'].includes(k))
    .filter(([k]) => k !== 'network')
    .map(([k, v]) =>
      kv(
        k==='expected'?'Allowance revision':k==='maxCreatorFeeMilliPct'?'Fee rate cap':pretty(k),
        k==='proof' && ['createSafe','withdrawSafe'].includes(action.type)?'SLH-DSA · 7,856 bytes':
        ['first', 'second'].includes(k) && action.type === 'reportDoubleVote'
          ? esc(JSON.parse(v as string).hash)
          : ['amount', 'oth', 'minOut', 'supply', 'token'].includes(k)
            ? money(v as number)
            : k==='maxCreatorFeeMilliPct' ? v as number/1000+'%' : k === 'expiresAt'||k==='unlockAt'
              ? new Date(v as number).toLocaleString()
              : k === 'code'
                ? copied(v as string, 15)
                : k === 'periodMs'
                  ? v as number / 86400000 + ' days'
                  : Array.isArray(v)
                    ? v.map((s) => literal(s)).join('<br>')
                    : literal(String(v)),
      ),
    )
    .join('');
}
function controlledAccounts(){
  return Object.keys(requireState().accounts).filter(k=>requireState().accounts[k].controller===active && validAddress(k));
}
function walletPage() {
  if(storageDamaged)return head('Personal vault','Wallet')+
    panel('shield-check','Wallet storage paused','<p role="alert">'+vaultWarning+'</p>'+a('/explorer','Open explorer','arrow-up-right'));
  const w = spendingView(),
    pick = vaults.length
      ? select(
          'wallet',
          'Active wallet',
          vaults.map((v) => [
            v.address,
            `Wallet ${vaults.indexOf(v) + 1} · ${v.address.slice(0, 10)}…${v.address.slice(-6)}`,
          ]),
          active,
        )
      : '';
  const top = head(
    'Personal vault',
    'Wallet',
    'Keep your keys in this browser. Send and receive local OTH.',
    '<div class="actions">' +
      a('/handoff', actionTitle('Offline signing','Offline'), 'qr-code', 'btn compact') +
      a('/multisig', actionTitle('Shared vaults','Vaults'), 'users', 'btn compact') + a('/security/safe',actionTitle('Protected savings','Savings'),'shield-check','btn compact') +
      '</div>',
  );
  const owned=controlledAccounts();
  const controlled=owned.length?select('controlled','Sign for',[active,...owned].map(x=>[x,x]),me()):'';
  return walletLayout({state:requireState(),wallet,w,me:me(),active,online,signature:signatureLabel(wallet),top,
    pick,controlled,recent:wallet ? myTx() : [],coin,esc,money,a,btn,icon,mini,copied,cut,form,
    field,tokenLogo,txRow,when,hybrid:fastNetwork()});
}
function refreshWalletView(){
  if(route()!=='wallet'||!state||!wallet)return;
  const fragment=document.createElement('template');
  fragment.innerHTML=walletPage();
  for(const part of ['balance','policy','assets','activity']){
    const selector='[data-wo-live="'+part+'"]';
    const next=fragment.content.querySelector(selector);
    if(!next)continue;
    const old=main.querySelector(selector);
    if(old && !old.isEqualNode(next))old.replaceWith(next);
  }
  const current=main.querySelector('select[name=controlled]')?.closest('label');
  const next=fragment.content.querySelector('select[name=controlled]')?.closest('label');
  if(!next)current?.remove();
  else if(!current)main.querySelector('.wo-protect')?.before(next);
  else if(!current.isEqualNode(next))current.replaceWith(next);
}
const walletPanel=walletDialogs({modal,popup,btn,field,form,icon,validAddress,money,esc,to,a,downloadJson});
function netPage() {
  const blocks = requireState().blocks;
  return (
    head(
      'Validator console',
      'Network',
      'Four local processes. Three votes finalize a block. Blocks are proposed on demand.',
    ) +
    tabs([
      ['/network', 'Validator status'],
      ['/operations', 'Server tests'],
      ['/operations/speed', 'Throughput'],
      ['/operations/release', 'Readiness'],
      ['/lab', 'Measurements'],
      ['/lab/progress', 'Ten workstreams'],
    ]) +
    meshSummary() +

    metrics() +
    `<div class="split"><div class="panel">${mini('network', 'Validators', badge(validators() + '/4 online', quorumReady()))}
 ${requireState().validators.map((v) => `<div class="lineitem node"><span class="tile">${icon('server')}</span><div><b>Validator 0${v.id}</b><small>${copied(v.identity, 8)}</small></div><div class="push">${badge(online ? (v.online ? 'Online' : 'Stopped') : 'Unknown', online && v.online)}<small>Block #${v.height}</small></div>${btn('validator', v.online ? 'Stop' : 'Start', v.online ? 'pause' : 'play', 'btn compact', `data-id="${v.id}" data-mode="${v.online ? 'stop' : 'start'}"`)}</div>`).join('')}
 <p class="hint">One node can stop without interrupting transfers. Restart stopped validators to restore quorum.</p></div>
 <div class="panel">${mini('scan', 'Chain status')}${kv('Chain ID', esc(requireState().chainId))}${kv('Genesis', copied(blocks[0].hash))}${kv('State root', copied(blocks.at(-1)!.stateRoot))}${kv('Finalized transactions', num(transactions().length))}${kv('Treasury', linkAcct(requireState().treasury))}${kv('Treasury balance', money(requireState().accounts[requireState().treasury].balance) + ' OTH')}${kv('Committee', '4 peers · 3 votes')}${btn('checkpoint', 'Propose empty block', 'box')}</div></div>` +
    devnetHistory() + networkTools()
  );
}
function requireKey() {
  return !wallet
    ? `<div class="notice">${icon('lock', 17)}<span>Unlock your wallet to sign.</span>${a('/wallet', 'Open wallet', 'arrow-right', 'textlink')}</div>`
    : `<div class="notice">${icon('wallet', 17)}${a('/wallet', cut(me()), '', 'textlink')}<span class="push">${money(account().balance)} OTH</span></div>`;
}
const panel = (i: string, t: string, body: string) => `<div class="panel">${mini(i, t)}${body}</div>`;
function split(left: string, right: string) {
  return (
    requireKey() +
    `<div class="split"><div class="stack">${left}</div><div class="stack">${right}</div></div>`
  );
}
// The same three-tier validator and circuit board are used in both illustrations.
// Scope SVG paint servers to the section so each view works independently.
function validatorArt(id: string) {
  const top = 'M-56 -4L-7 -29Q0 -32 7 -29L56 -4Q64 0 56 4L7 29Q0 32 -7 29L-56 4Q-64 0 -56 -4Z';
  const studs = Array.from({length:6}, (_,i) => `<path d="M${12+i*4} ${26-i*2}v5" stroke-width="1.8"/>`).join('');
  const planes = Array.from({length:3},(_,i) => `<g transform="translate(0 -${i*17})">
    <path d="M-60 0v10q0 2 4 4l49 25q7 3 14 0l49-25q4-2 4-4V0Z" fill="url(#${id}-side)" stroke="#09122b" stroke-width="1.5"/>
    <path d="${top}" fill="url(#${id}-top)" stroke="currentColor" stroke-opacity=".7"/>
    <path d="${top}" fill="currentColor" opacity=".13"/>
    <path d="M-56 5L-7 30Q0 33 7 30L56 5" stroke="currentColor" fill="none" stroke-width="1.6"/>
    <g stroke="currentColor" stroke-linecap="round">${studs}<path d="M-48 14l16 8m4 2 4 2" stroke-width="2.5"/></g>
    <path d="M-48 14l16 8" stroke="white" stroke-opacity=".65" stroke-width="1"/>
  </g>`).join('');
  return `<defs>
   <linearGradient id="${id}-side"><stop stop-color="#415575"/><stop offset=".06" stop-color="#243753"/><stop offset=".46" stop-color="#17213d"/><stop offset=".5" stop-color="#4a5986"/><stop offset=".54" stop-color="#151e37"/><stop offset=".92" stop-color="#0d1329"/><stop offset="1" stop-color="#3e4868"/></linearGradient>
   <linearGradient id="${id}-top" x2=".74" y2="1"><stop stop-color="#8692c1"/><stop offset=".22" stop-color="#374267"/><stop offset=".67" stop-color="#182745"/><stop offset="1" stop-color="#6377a4"/></linearGradient>
   <pattern id="${id}-board" patternUnits="userSpaceOnUse" width="100" height="50"><path d="M0 0L100 50M0 50L100 0" fill="none" stroke="#879edc" stroke-opacity=".13" stroke-width=".85"/><circle cx="50" cy="25" r="1.45" fill="#b2c7ff" fill-opacity=".32"/></pattern>
   <radialGradient id="${id}-halo"><stop stop-color="#fff"/><stop offset=".42" stop-color="#fff" stop-opacity=".73"/><stop offset="1" stop-color="#fff" stop-opacity="0"/></radialGradient>
   <mask id="${id}-falloff"><ellipse cx="0" cy="5" rx="126" ry="82" fill="url(#${id}-halo)"/></mask>
   <g id="${id}-peer">
    <ellipse cx="0" cy="5" rx="126" ry="82" fill="currentColor" opacity=".26" mask="url(#${id}-falloff)"/>
    <path d="${top}" transform="translate(0 11) scale(1.45)" fill="none" stroke="currentColor" stroke-opacity=".25"/>
    <path d="${top}" transform="translate(0 11) scale(1.18)" fill="#090e21" stroke="currentColor" stroke-opacity=".55"/>
    ${planes}
    <g transform="translate(0 -34)">
     <path d="${top}" transform="scale(.83)" stroke="white" fill="none" opacity=".45"/>
     <path d="M0 -18L35 0 0 18 -35 0Z" fill="#0c162c" stroke="currentColor"/>
     <path d="M0 -13L25 0 0 13 -25 0Z" fill="currentColor" opacity=".25"/>
     <path d="M0 -9L18 0 0 9 -18 0Z" fill="currentColor"/>
     <path d="M0 -6L12 0 0 6 -12 0Z" fill="white" opacity=".75"/>
    </g>
   </g>
  </defs>`;
}
// Preserve the devnet's measured mutual links. A gateway exposes height,
// tip and provider health, so the pilot diagram depicts agreement only.
let selectedMesh='',pilotSummary: M.Mesh|null=null;
function meshSummary() {
  const usePilot=isPilot()||(!route()&&(selectedMesh?selectedMesh==='testnet':!!pilotSummary));
  const controls=route()?'':'<div class="mesh-toggle" role="group" aria-label="Validator mesh network">'+
    ['devnet','testnet'].map((name,i)=>'<button type="button" data-mesh="'+name+'" aria-pressed="'+(usePilot===!!i)+'">'+name+' · '+(i?7:4)+'</button>').join('')+'</div>';
  const content=usePilot?pilotMeshBody(pilotSummary):devnetMeshBody();
  return '<section class="meshcard stellarMesh" id="validator-mesh" data-committee="'+(usePilot?7:4)+'">'+controls+content+'</section>';
}
function refreshMesh(summary: M.Mesh|null){
  const mesh=main.querySelector<HTMLElement>('#validator-mesh');
  const changed=JSON.stringify(pilotSummary)!==JSON.stringify(summary);
  pilotSummary=summary;
  if(!mesh||(!changed&&mesh.dataset.committee===(isPilot()||(!route()&&(selectedMesh?selectedMesh==='testnet':!!summary))?'7':'4')))return;
  const focus=mesh.querySelector('button:focus')?.getAttribute('data-mesh');
  const template=document.createElement('template');
  template.innerHTML=meshSummary();
  mesh.replaceWith(template.content);
  if(focus)main.querySelector<HTMLElement>('[data-mesh="'+focus+'"]')?.focus({preventScroll:true});
}
function pilotMeshBody(summary: M.Mesh|null){
  const {status:s,providers:peers}=summary??{};
  const live=!!(s?.connected&&s.quorum===5&&s.profile==='testnet'&&peers?.length===7);
  const points=[[330,224],[218,77],[442,77],[565,224],[442,371],[218,371],[95,224]];
  const nodes=points.map(([x,y],i)=>{
    const record=live?peers.find(p=>p.id===i+1):undefined;
    const synced=!!record?.ready&&record.height===s!.height&&record.hash===s!.tip;
    const reader=synced&&record.index===s!.sourceIndex;
    const name=reader?'Reader':synced?'Synced':!live?'Unknown':!record?.ready?'Offline':'Behind';
    return {x,y,id:i+1,synced,reader,name};
  });
  const count=nodes.filter(n=>n.synced).length;
  let wires='';
  for(const left of nodes)for(const right of nodes){
    if(left.id>=right.id)continue;
    const active=left.synced&&right.synced;
    const path='M'+left.x+' '+(left.y+6)+'L'+right.x+' '+(right.y+6);
    wires+='<g class="'+(active?'pilot-sync':'wireoff')+' '+(left.reader||right.reader?'leadRay':'peerRay')+'">'+
      '<path class="m-track" d="'+path+'"/><path class="m-trace" d="'+path+'"/>'+
      (active?'<path class="m-packet" pathLength="200" d="'+path+'"/>':'')+'</g>';
  }
  const art=nodes.map(v=>`<g transform="translate(${v.x} ${v.y})" class="meshPeer ${v.reader?'captain':v.synced?'serving':'inactive'}">
    <title>Validator 0${v.id} · ${v.name}</title>
    <use href="#m-peer" transform="scale(.84)"/>
    ${v.synced?'<path class="m-beam" d="M0 -32V-64"/><circle class="m-voltage" r="3.5" cy="-65"/>':''}
    <g transform="translate(0 54)"><g class="m-tag">
      <rect x="-70" y="-15" width="140" height="30" rx="8"/>
      <circle cx="-58" r="3.5" fill="currentColor"/>
      <text x="-48" y="5">V0${v.id}</text><text class="m-status" x="20" text-anchor="middle" y="5">${v.name}</text>
    </g></g></g>`).join('');
  const description=!live?'The seven-validator pilot is unavailable. Start the pilot to check which operators agree on the same block.':
    (nodes[0].name==='Offline'?'The founding validator is offline. ':'')+'Five votes finalize a block. Lines connect providers reporting the same height and block hash. Gold marks the current RPC reader.';
  const action=route()==='network'?a('/explorer?net=testnet','Verify a block','scan','btn compact'):a('/network?net=testnet','Inspect testnet','arrow-up-right','btn compact');
  return `<div class="meshvisual"><div class="meshmap" aria-hidden="true"></div><svg class="meshGraphic" viewBox="0 0 660 456" role="img" aria-label="Testnet · ${live?count+' of seven synchronized. '+nodes.map(v=>'V0'+v.id+' '+v.name).join(', '):'Provider status unavailable'}">
    ${validatorArt('m')}<rect width="660" height="456" fill="url(#m-board)" class="m-board"/>
    <path d="M0 69L222 181 330 127 438 181 660 69M0 387L222 275 330 329 438 275 660 387" class="m-etch"/>
    ${wires}${art}</svg></div>
    <div class="meshinfo"><div class="meshCaption">${icon('network',17)} Local testnet · RPC status</div>
    <h2>Validator <span>mesh</span></h2><p>${description}</p>
    <div class="meshmets"><div><strong>${live?count:'—'}<em> / 7</em></strong>In sync</div><div><strong>5<em> / 7</em></strong>Quorum</div><div><strong>${live?'#'+num(s.height):'—'}</strong>Finalized</div></div>
    <div class="actions">${action}${a('/wallet?net=testnet','Test wallet','wallet','textlink')}</div></div>`;
}
function devnetMeshBody() {
  const { validators: vs, economy: e } = requireState();
  const up = validators(), ready = quorumReady();
  const active = (v: M.Validator) => online && v.online && v.height === requireState().height;
  const leader = ready && vs.find((v) => v.leader && active(v));
  const points = [[300,96],[507,201],[300,306],[93,201]];
  let links = 0, wires = '';
  vs.forEach((v, i) => vs.slice(i+1).forEach((u, j) => {
    const [x, y] = points[i], [a, b] = points[i+j+1];
    const ok = active(u) && active(v) && u.links?.includes(v.id) && v.links?.includes(u.id);
    const path = `M${x} ${y+7}L${a} ${b+7}`;
    if(ok) links++;
    wires += `<g class="${ok ? 'wireon' : 'wireoff'} ${leader&&[v,u].includes(leader) ? 'leadRay' : 'peerRay'}">
      <path d="${path}" class="m-track"/><path d="${path}" class="m-trace"/>
      ${ok ? `<path class="m-packet" d="${path}" pathLength="200"/>` : ''}</g>`;
  }));
  const nodes = vs.map((v,i) => {
    const [x,y] = points[i], on = active(v), lead = v === leader;
    const status = on ? (lead ? 'Lead' : 'Synced') : !online ? 'Unknown' : v.online ? 'Behind' : 'Offline';
    return `<g transform="translate(${x} ${y})" class="meshPeer ${!on ? 'inactive' : lead ? 'captain' : 'serving'}">
      <title>Validator ${v.id} · ${status} · Block ${v.height}</title>
      <use href="#m-peer"/>
      ${on ? '<path class="m-beam" d="M0 -34V-74"/><circle class="m-voltage" r="3.5" cy="-75"/>' : ''}
      <g transform="translate(0 64)"><g class="m-tag">
        <rect x="-61" y="-14" width="122" height="28" rx="8"/>
        <circle cx="-49" r="3.5" fill="currentColor"/>
        <text x="-39" y="5">V0${v.id}</text><text class="m-status" x="20" text-anchor="middle" y="4.5">${status}</text>
      </g></g></g>`;
  }).join('');
  const diagram = `<div aria-hidden="true" class="meshmap"></div><svg class="meshGraphic" viewBox="0 0 600 407" role="img" aria-label="${links} mutual peer links between ${up} synchronized validators. ${leader?'Next proposer V0'+leader.id:'Proposals paused'}">
   ${validatorArt('m')}
   <rect width="600" height="407" fill="url(#m-board)" class="m-board"/>
   <path d="M-14 89L206 201 300 152 394 201 614 89M-14 327L207 215 300 264 393 215 614 327M23 0L189 85 215 72 254 92M577 0L411 85 385 72 346 92M10 400L180 314 220 334 300 294 380 334 420 314 590 400" class="m-etch"/>
   ${wires}${nodes}</svg>`;
  return `<div class="meshvisual">${diagram}</div><div class="meshinfo">
   <div class="meshCaption">${icon('network',17)} Devnet · Peer links</div>
   <h2>Validator <span>mesh</span></h2>
   <p>Each validator checks the proposed block and keeps its own copy of the chain. Three votes finalize a block. Active stake determines who proposes next.</p>
   <div class="meshmets"><div><strong>${links}<em> / 6</em></strong>Peer links</div><div><strong>${leader ? 'V0' + leader.id : 'Paused'}</strong>Next lead</div><div><strong>${num(e.epoch)}</strong>Epoch</div></div>
   <div class="actions">${a(route() === 'network' ? '/developers/peers' : '/network', route() === 'network' ? 'Peer protocol' : 'Inspect network', 'arrow-up-right', 'btn compact')}${a('/staking', 'Delegate OTH', 'arrow-up-right', 'textlink')}</div>
   </div>`;
}
const compactOth = (n: number) =>
  (n / 1e6).toLocaleString('en-US', { notation: 'compact', maximumFractionDigits: 2 });
function stakingStudio() {
  const e = requireState().economy,
    ac = account(),
    rewards = stakingRewards(requireState(), me()),
    attendance = e.participation,
    v = e.validators,
    d = ac.delegations || {};
  const options = v.map((item) => [
    item.id,
    'V0' + item.id + ' · ' + money(item.delegated) + ' OTH delegated',
  ]);
  const stake = Object.values<M.LocalAccount>(requireState().accounts).reduce((sum, a) => sum + a.staked, 0),
    remaining = e.epochLength - (requireState().height % e.epochLength);
  const columns = ['Self bond', 'Active delegation', 'Your bond', 'Slashed'];
  const positions = v.map((x) => {
    const values = [x.selfStake, x.active, d[x.id]?.amount, x.slashed];
    const cells = values.map((value, i) =>
      `<span data-label="${columns[i]}">${money(value)}</span>`).join('');
    return `<div class="bondrow"><b>V0${x.id}</b>${cells}</div>`;
  }).join('');
  return (
    head(
      'Delegation · Reward reserve',
      'Staking',
      'Delegate test OTH to a validator, follow activation and claim rewards from the fixed reserve.',
    ) +
    `<div class="metrics">${metric('Epoch', e.epoch, 'clock-3')}${metric('To next epoch', remaining, 'activity', 'blocks')}${metric('Delegated', compactOth(stake), 'coins', 'OTH')}${metric('Reserve', compactOth(e.reserve), 'database', 'OTH')}</div>` +
    split(
      panel(
        'landmark',
        'Delegate OTH',
        form(
          'stake',
          select('validator', 'Validator', options) + amt(),
          'Review delegation',
          'New bonds activate at the next 10-block boundary. Rewards accrue for complete active epochs.',
        ),
      ) +
        panel(
          'arrow-left-right',
          'Release OTH',
          form(
            'unstake',
            select(
              'validator',
              'Validator',
              v.map((x) => [x.id, 'V0' + x.id + ' · ' + money(d[x.id]?.amount) + ' OTH bonded']),
            ) + amt(),
            'Review release',
            'Release is immediate. Withdrawn active stake loses its share for this unfinished epoch.',
          ),
        ),
      panel(
        'coins',
        'Your position',
        `<div class="yieldbox"><small>Claimable rewards</small><strong>${money(rewards.total)} OTH</strong><progress value="${e.epochLength - remaining}" max="${e.epochLength}"></progress><small>Epoch ${e.epoch} · ${remaining} blocks left</small></div>` +
          kv('Self-bond rewards', money(rewards.self) + ' OTH') +
          kv('Delegation rewards', money(rewards.delegated) + ' OTH') +
          kv('Available', money(ac.balance) + ' OTH') +
          kv('Your delegated balance', money(ac.staked) + ' OTH') +
          kv('Active', money(Object.values<{active:number}>(d).reduce((n, x) => n + x.active, 0)) + ' OTH') +
          `<div class="actions">${btn('claimRewards', 'Claim rewards', 'coins', 'btn primary', rewards.total ? '' : 'disabled')}${btn('epoch', 'Advance epoch', 'arrow-right')}</div><p class="hint">Claim both reward balances together. Advance epoch requests ${remaining} empty blocks. Test coins have no market value.</p>`,
      ) +
        panel(
          'database',
          'Reward accounting',
          kv('Reserve balance', money(e.reserve) + ' OTH') +
            kv('Budget per epoch', money(e.epochReward) + ' OTH') +
            kv('Distributed', money(e.distributed) + ' OTH') +
            kv('Claimed', money(e.claimed) + ' OTH') +
            kv('Unclaimed', money(e.distributed - e.claimed) + ' OTH') +
            kv('Reward policy', attendance?.start == null ? 'Stake only' : attendance.start > e.epoch ? 'Check-ins from epoch ' + attendance.start : 'Signed check-ins') +
            (attendance ? kv('Checked in', attendance.members.map(id=>'V0'+id).join(' · ') || 'None yet') : '') +
            '<p class="hint">' + (attendance?.start != null && attendance.start <= e.epoch ?
              'A validator must sign a check-in each epoch. Missed self-bond and delegation rewards stay in reserve.' :
              'Active stake earns even if a validator is offline. A quorum of operators can activate signed check-ins for the next epoch.') + ' No new coins are minted.</p>',
        ),
    ) +
    `<section class="panel below">${mini('users', 'Validator bonds', a('/developers/economics', 'Rules', 'arrow-up-right', 'textlink'))}<div class="bondtable"><div class="bondrow"><b>ID</b>${columns.map(label => `<span>${label}</span>`).join('')}</div>${positions}</div><p class="hint">All amounts in OTH. Four enrolled validators rotate the proposal role. Each distinct voter still has one vote.</p></section>`
  );
}
function networkTools() {
  const e = requireState().economy,
    rows = Object.values<{penalty:number}>(e.evidence);
  return `<div class="split below">${panel('shield-check', 'Peer security', kv('Node keys', 'AES-256-GCM') + kv('Key protection', requireState().vault === 'windows-user' ? 'Windows user' : 'Passphrase') + kv('Key establishment', 'X25519MLKEM768') + kv('Transport', 'TLS 1.3') + kv('Peer identity', committeeLabel()) + kv('Network ID', copied(requireState().network, 11)) + kv('Genesis pin', copied(requireState().blocks[0].hash, 11)) + `<p class="hint">Six local connections are possible. Peer membership is provisioned at genesis. The browser uses loopback HTTP on this computer.</p><div class="actions">${a('/api/snapshot', 'Export snapshot', 'download')}${a('/developers/snapshots', 'Verify offline', 'arrow-up-right', 'textlink')}</div>`)}
 ${panel(
   'scale',
   'Double-vote reports',
   kv('Processed evidence', rows.length) +
     kv('Penalty total', money(rows.reduce((n, r) => n + r.penalty, 0)) + ' OTH') +
     form(
       'reportDoubleVote',
       select(
         'validator',
         'Validator',
         e.validators.map((v) => [v.id, 'V0' + v.id]),
       ) +
         fileField('first', 'First signed block') +
         fileField('second', 'Conflicting signed block'),
       'Review evidence',
       'Select two signed JSON blocks up to 4 MiB each for the same past height. Each complete body and selected vote must fit 384 KiB. A confirmed conflict returns 10% of the remaining self-bond to the treasury.',
     ),
 )}</div>`;
}
function fileField(name: string, title: string, required = true) {
  return `<label>${title}<input type="file" accept=".json,application/json" name="${name}" ${required ? 'required' : ''}></label>`;
}
function controls() {
  return `<div class="actions controls">${a('/security', 'Wallet policies', 'shield-check')}${a('/multisig', 'Shared vaults', 'users')}${a('/keys', 'Rotate key', 'key-round')}${a('/sponsors', 'Fee sponsors', 'coins')}${a('/handoff', 'Offline wallet', 'qr-code')}${a('/security/safe','Protected savings','shield-check')}${a('/security/agility','Crypto agility','fingerprint')}${a('/security/sign-in','Sign in','key-round')}</div>`;
}
function hiddenId(id: string, key = 'id') {
  return `<input name="${key}" type="hidden" value="${esc(id)}">`;
}
function vaultsPage() {
  const vaults = Object.values<M.Multisig>(requireState().multisigs).filter((v) => v.members.includes(me()));
  const payments = Object.values<M.Approval>(requireState().payments).filter((x) => vaults.some((v) => v.id === x.vault));
  return (
    head(
      'Smart wallets',
      'Shared vaults',
      'Set a threshold for outgoing shared payments. Each approval is a separately signed on-chain action.',
    ) +
    controls() +
    split(
      panel(
        'users',
        'Create a shared vault',
        form(
          'createMultisig',
          `<label>Other member addresses · One per line<textarea name="members" spellcheck="false" autocapitalize="off" rows="3" required placeholder="OTH…"></textarea></label>` +
            field('threshold', 'Required approvals', '2', 'number', 'min="2" max="8" value="2"') +
            amt('Initial deposit in OTH'),
          'Review vault',
          'You are included as the first member. Membership is permanent. Loss of enough signing keys can make the balance inaccessible.',
        ),
      ) +
        panel(
          'vote',
          'Payment approvals',
          payments
            .reverse()
            .map((p) => {
              const v = requireState().multisigs[p.vault],
                expired = p.expiresAt <= Date.now(),
                active = p.status === 'pending' && !expired;
              return `<div class="record"><h3>${money(p.amount)} OTH · ${active ? 'Awaiting votes' : p.status === 'pending' ? 'Expired' : esc(p.status)}</h3>${kv('To', copied(p.to, 0))}${kv('Vault', copied(v.id))}${kv('Approvals', p.approvals.length + ' / ' + v.threshold)}${kv('Expires', when(p.expiresAt))}${active ? `<div class="actions">${!p.approvals.includes(me()) ? btn('approvePayment', 'Approve payment', 'check', 'btn primary', `data-id="${p.id}"`) : ''}${me() === p.proposer ? btn('cancelPayment', 'Cancel', 'x', 'btn', `data-id="${p.id}"`) : ''}</div>` : ''}</div>`;
            })
            .join('') || empty('vote', 'No proposals', 'Propose a payment from a shared vault.'),
        ),
      panel(
        'lock-keyhole',
        'Your vaults',
        vaults
          .map(
            (v) =>
              `<div class="record"><h3>${money(v.balance)} OTH · ${v.threshold} of ${v.members.length}</h3>${kv('Vault ID', copied(v.id))}${v.members.map((x) => kv('Member', copied(x))).join('')}${form('proposePayment', hiddenId(v.id, 'vault') + to() + amt(), 'Propose payment', 'Your signature counts as the first approval. The last approval pays the recipient.')}${form('fundMultisig', hiddenId(v.id) + amt('Additional OTH'), 'Fund vault')}</div>`,
          )
          .join('') ||
          empty('users', 'No shared vaults', 'Create a vault with at least one other wallet.'),
      ),
    )
  );
}
function rotatePage() {
  const r = account().rotation;
  const waiting = Object.entries<M.LocalAccount>(requireState().accounts).filter(
    ([, v]) => v.rotation?.newKey === active && v.rotation.expiresAt > Date.now(),
  );
  return (
    head(
      'Smart wallets',
      'Key rotation',
      'Both wallets sign to move control. A 192f account requires a 192f replacement.',
    ) +
    controls() +
    split(
      panel(
        'key-round',
        'Request a new controller',
        kv('Account', me() ? copied(me()) : 'Locked') +
          kv('Current signing key', active ? copied(active) : 'Locked') +
          (r
            ? kv('Requested key', copied(r.newKey, 0)) +
              kv('Expires', when(r.expiresAt)) +
              btn('cancelRotation', 'Cancel request', 'x')
            : '') +
          form(
            'rotate',
            to('newKey', 'New wallet address'),
            'Review rotation',
            'Back up the new wallet first. Existing grants are revoked upon acceptance. The original account keeps its address.',
          ),
      ),
      panel(
        'fingerprint',
        'Accept with the new key',
        waiting
          .map(
            ([id, x]) =>
              `<div class="record">${kv('Original address', copied(id, 0))}${kv('Expires', when(x.rotation!.expiresAt))}${form('acceptRotation', hiddenId(id, 'owner'), 'Accept control')}</div>`,
          )
          .join('') ||
          '<p>After requesting a rotation, unlock the replacement wallet. Accept the request within 24 hours. Use Sign for in Wallet to choose the original account.</p>',
      ),
    )
  );
}
function sponsorPage() {
  const e = requireState().economy,
    grants = Object.values<M.Sponsorship>(requireState().sponsorships).filter((x) => [x.beneficiary, x.sponsor].includes(me()));
  return (
    head(
      'Smart wallets',
      'Fee sponsors',
      'Authorize a fee budget for a specific sender. A sponsored relay costs ' +
        money(e.fee) +
        ' OTH. Standard transfers stay free.',
    ) +
    controls() +
    split(
      panel(
        'coins',
        'Sponsor a sender',
        form(
          'sponsor',
          to('beneficiary', 'Beneficiary') +
            amt('Fee allowance in OTH') +
            field('days', 'Valid days', '7', 'number', 'min="1" max="365" value="7"'),
          'Review sponsorship',
          'A relay spends the beneficiary’s own principal. The sponsor pays the fee from their available balance.',
        ),
      ) +
        panel(
          'receipt-text',
          'Network fees',
          kv('Per relay', money(e.fee) + ' OTH') +
            kv('Total collected', money(e.fees) + ' OTH') +
            kv('Destination', linkAcct(requireState().treasury)),
        ),
      panel(
        'users',
        'Allowances',
        grants
          .map((x) => {
            const own = x.sponsor === me(),
              expired = x.expiresAt <= Date.now(),
              live = !x.revoked && !expired && x.limit - x.spent >= e.fee;
            return `<div class="record"><h3>${x.revoked ? 'Revoked' : expired ? 'Expired' : live ? 'Active' : 'Exhausted'}</h3>${kv('Sponsor', copied(x.sponsor))}${kv('Beneficiary', copied(x.beneficiary))}${kv('Remaining', money(x.limit - x.spent) + ' OTH')}${kv('Expires', when(x.expiresAt))}${live ? (own ? btn('revokeSponsor', 'Revoke', 'x', 'btn', `data-id="${x.id}"`) : form('relay', hiddenId(x.id) + to() + amt(), 'Review sponsored payment')) : ''}</div>`;
          })
          .join('') ||
          empty('coins', 'No allowances', 'Received and issued approvals will appear here.'),
      ),
    )
  );
}
// Keep decisions about trading in the swap form. Expanding a market is read-only.
function assetDirectory<T extends M.Token|M.Pool>(rows: T[], mode: string, renderBody: (token:M.Token,entry:T)=>string) {
  if (!rows.length) return '';
  const markets = mode !== 'tokens';
  const label = markets ? 'Find a market' : 'Find an asset';
  const cards = rows.map((entry, index) => {
    const t = markets ? requireState().tokens[entry.symbol] : entry as M.Token;
    const reserve = markets ? money('oth' in entry?entry.oth:0) + ' OTH' : money(t.supply);
    const title = markets ? 'OTH reserve' : 'Supply';
    return `<details class="market-entry" name="asset-list" data-ticker="${esc(t.symbol)}"${mode==='swap'&&index===0?' open':''}>
      <summary>${tokenLogo(t,true)}<span class="market-name"><b>${esc(t.symbol)}</b><small>${esc(t.name)}</small></span>
      <span class="market-size"><small>${title}</small><b>${reserve}</b></span>${icon('chevron-down',16)}</summary>
      <div class="market-body">${renderBody(t,entry)}</div></details>`;
  }).join('');
  return `<div class="market-index">
    <label class="market-search">${icon('search',16)}
      <input type="search" data-market-search aria-label="${label}" placeholder="${label} by name or symbol" autocomplete="off" maxlength="64" spellcheck="false">
      <output aria-live="polite">${rows.length}</output>
    </label>
    ${cards}<p class="hint" data-market-empty hidden>No match. Try a shorter name or a token symbol.</p>
  </div>`;
}
function filterDirectory(input: HTMLInputElement|HTMLSelectElement|HTMLTextAreaElement) {
  const index = input.closest('.market-index')!;
  const query = input.value.trim().toLowerCase();
  let count = 0;
  for (const row of index.querySelectorAll<HTMLElement>('.market-entry')) {
    row.hidden = ![row.dataset.ticker, row.querySelector('.market-name small')!.textContent]
      .some(text => text?.toLowerCase().includes(query));
    if (!row.hidden) count++;
  }
  index.querySelector('output')!.textContent = String(count);
  index.querySelector<HTMLElement>('[data-market-empty]')!.hidden = count > 0;
}
function launchpad() {
  const pools = Object.values<M.Pool>(requireState().pools).reverse();
  return (
    studioHeader(true) + studio({field,amt,launch:true,unlocked:!!wallet}) +
    '<div class="split below">' + (
      panel(
        'layers-3',
        'Market directory',
        assetDirectory(pools, 'launchpad', (t,p) =>
          profileView(t) + policyView(t) + kv('Issuer', linkAcct(t.owner)) +
          kv('Token supply', money(t.supply)) + kv('Market balance', money(p.oth) + ' OTH') +
          kv('Tokens in pool', money(p.token)) +
          `<div class="market-links">${a('/explorer/token/'+t.symbol,'Explorer','arrow-up-right','textlink')}${a('/swap?market='+p.symbol,'Open market','arrow-right','textlink')}</div>`
        ) ||
          empty(
            'rocket',
            'No markets yet',
            'Launch a token with liquidity or add a pool from the exchange.',
          ),
      ) +
        panel(
          'scale',
          'How pricing works',
          '<p>Each trade changes the pool reserves. The initial OTH reserve divided by the token reserve sets the starting ratio. A 0.30% pool fee applies to the pool input. The optional creator fee is paid in OTH on buys and sells.</p>' +
            a('/developers/pools', 'Pricing guide', 'arrow-up-right', 'textlink'),
        )
    )+'</div>'
  );
}
function merchantPage() {
  return (
    head(
      'Commerce',
      'Merchant dashboard',
      'Create payment requests and reconcile receipts from finalized blocks. References are stored on this local node.',
    ) +
    tabs([
      ['/payments', 'Wallet invoices'],
      ['/payments/batch', 'Batch pay'],['/payments/escrow','Escrow'],
      ['/merchant', 'Gateway'],
    ]) +
    `<div class="split"><div class="stack">${panel(
      'shopping-bag',
      'Create a checkout',
      form(
        'checkout',
        to('recipient', 'Settlement wallet').replace('<input', `<input value="${esc(me())}"`) +
          field('reference', 'Order reference', 'ORD-001', 'text', 'maxlength="48"') +
          amt(),
        'Generate checkout',
        'One exact payment closes the invoice for all wallets. Reuse the order reference and amount to retrieve it. Keep personal details out of references.',
      ),
    )}
 ${panel('search', 'Look up merchant', form('merchant', to('recipient', 'Settlement wallet').replace('<input', `<input value="${esc(me())}"`), 'Show invoices', 'Only a public address is needed to review local payments.'))}</div>
 <div class="stack"><div class="panel" id="orders">${mini('history', 'Payment history')}<p>Enter a merchant address or create a checkout to begin.</p></div></div></div>`
  );
}
let invoices: M.Invoice[] = [],merchantQuery=0;
async function merchantList(recipient: string) {
  if (!validAddress(recipient)) return;
  const target = $('#orders');
  if (!target) return;
  const query=++merchantQuery;
  target.dataset.recipient=recipient;
  const rows: M.Invoice[] = await rpc('gateway?recipient=' + recipient);
  if(query!==merchantQuery||!target.isConnected)return;
  invoices = rows;
  const paid = rows.filter((x) => x.status !== 'open'),
    dup = rows.filter((x) => x.status === 'duplicate').length;
  target.innerHTML =
    mini(
      'history',
      'Payment history',
      btn('merchantRefresh', 'Refresh', 'refresh-cw', 'textlink', `data-to="${recipient}"`),
    ) +
    kv('Wallet', copied(recipient)) +
    kv('Orders settled', paid.length + ' / ' + rows.length) +
    kv('Invoice value paid', money(paid.reduce((n, x) => n + x.units, 0)) + ' OTH') +
    kv('Duplicate payments', dup) +
    (rows
      .map(
        (x) =>
          `<div class="record"><h3>${esc(x.reference)} · ${money(x.units)} OTH</h3>${kv('Status', x.status)}${kv('Created', when(x.created))}${x.payments.map((p) => kv('Block #' + p.height, a('/explorer/tx/' + p.id, cut(p.id), 'arrow-up-right', 'textlink'))).join('')}${x.status === 'open' ? btn('checkoutQR', 'Show checkout', 'qr-code', 'btn compact', `data-order="${esc(x.id)}"`) : ''}</div>`,
      )
      .join('') || empty('shopping-bag', 'No invoices', 'Create one on this page.')) +
    (rows.length
      ? `<div class="actions">${btn('exportOrders', 'Export receipts', 'download')}</div>`
      : '');
}
function downloadJson(name: string, value: unknown) {
  const href = URL.createObjectURL(
    new Blob([JSON.stringify(value, null, 2)], { type: 'application/json' }),
  );
  const a = document.createElement('a');
  a.href = href;
  a.download = name;
  a.click();
  setTimeout(() => URL.revokeObjectURL(href), 15000);
}
let signedHandoff: M.Tx|null, requestHandoff: Handoff;
function offlineControls(type:string) {
  if(!isHandoffOption(type))return '';
  return handoffFields[type].map(key=>{
    switch(key){
      case 'validator':return field(key,'Validator number','1–7','text','inputmode="numeric" maxlength="1"');
      case 'amount':return amt(type==='sendToken'||type==='lockToken'?'Token amount · up to 6 decimals':'Amount in OTH');
      case 'to':return to(key,type==='shieldAdd'||type==='shieldRemove'?'Trusted contact':'Recipient address');
      case 'spender':return to(key,'Approved spender');
      case 'id':return field(key,'Original transaction ID','64 uppercase hexadecimal characters','text','spellcheck="false" maxlength="64"');
      case 'symbol':return field(key,'Issued token symbol','ORE','text','spellcheck="false" maxlength="12"');
      case 'yes':return select(key,'Vote',[['','Choose your vote'],['yes','Yes'],['no','No']]);
      case 'expected':return field(key,'Current allowance revision','1','text','inputmode="numeric" maxlength="16"');
      case 'delayMs':return field(key,'Cancellation window · milliseconds','30000 to 2592000000','text','inputmode="numeric" maxlength="10"');
      case 'unlockAt':return field(key,'Unlock time · Unix milliseconds UTC','Use a future timestamp','text','inputmode="numeric" maxlength="16"');
      case 'expiresAt':return field(key,'Expiry · Unix milliseconds UTC','After unlock, within 365 days','text','inputmode="numeric" maxlength="16"');
    }
  }).join('');
}
function offlineBuilder() {
  const options=Object.keys(handoffFields).map(key=>[key,pretty(key)]);
  return panel('shield-check','Hybrid 04 actions',form('prepareAction',to('from','Sender address')+
    select('offlineAction','Action',options,'stake')+
    '<div class="stack" data-action-fields>'+offlineControls('stake')+'</div>',
    'Create action request','Check public IDs against your own node. The offline wallet cannot check balances, deadlines or ownership.'));
}
function offlineReview(order:Handoff) {
  const {action}=order;
  return kv('Action',pretty(action.type))+kv('Sender',copied(order.from,0))+kv('Chain ID',literal(order.chainId))+
    kv('Network ID',copied(action.network,0))+kv('Nonce',order.nonce)+
    ('amount' in action?kv('Amount',money(action.amount)+' '+('symbol' in action?esc(action.symbol)+' · '+action.amount+' atomic units':'OTH')):'')+
    (action.type==='multiTransfer'?payoutDetails(action.payments,{kv,money,copied}):'')+
    handoffDetails(action).map(([label,value])=>kv(label,/^(OTH[A-Za-z2-7]{58}|[0-9A-F]{64})$/.test(value)?copied(value,0):literal(value))).join('');
}
function handoff() {
  return (
    head(
      'Offline signing',
      'Wallet handoff',
      'Prepare an unsigned action here. Use the extension or mobile wallet to review and sign offline. Bring back only the signed transaction.',
    ) +
    `<div class="notice">${icon('shield-check', 19)}<span>Network ID</span>${copied(requireState().network, 0)}</div><div class="split"><div class="stack">${panel('file-text', '01 · Build a request', form('prepare', to('from', 'Sender address') + to() + amt() + `<label>Optional memo<input name="memo" maxlength="120"></label>`, 'Create unsigned request', 'The builder reads the next nonce from the current account. No wallet secret is required.'))}${panel('layers-3','Batch request',form('prepareBatch',to('from','Sender address')+'<label>Up to 64 recipients<textarea name="recipients" required rows="4" placeholder="OTH… 1.25"></textarea></label><label>Optional memo<input name="memo" maxlength="120"></label>','Create batch request','One address and OTH amount per line. Hybrid 04 wallets only.'))}</div>
 <div class="stack">${panel('fingerprint', '02 · Return the signed file', form('offline', fileField('packet', 'Signed JSON file', false) + `<label>Or paste signed JSON<textarea name="signed" spellcheck="false" rows="5" placeholder="OTH-SIGNED-1"></textarea></label>`, 'Verify and simulate', 'Never paste a seed, password, vault backup or private key. Use a supported signed action. Batch payments require Hybrid 04.'))}
 ${offlineBuilder()}
 ${panel('wallet', 'Wallet clients', `<p>Use the offline wallet built for the browser extension, Android or iOS. Compare all fields, the network ID and the sender on both devices.</p>${a('/developers/wallet-clients', 'Installation and handoff', 'arrow-up-right', 'textlink')}`)}</div></div>`
  );
}
function contractCheck(c: M.Program) {
  return `<details class="inspect"><summary>Verify and test program</summary>${form('verifyWasm', hiddenId(c.id) + `<label>Optional expected module · Base64<textarea name="code" spellcheck="false" rows="2"></textarea></label>` + field('input', 'Sandbox input', '5', 'number', 'value="5" min="-2147483648" max="2147483647"'), 'Test without committing', 'Compare supplied bytecode to the deployment and run a read-only call on a copy.')}</details>`;
}
async function extraForm(op: string, d: M.Fields, f: HTMLFormElement) {
  switch (op) {
    case 'prepareAction':
    case 'prepareBatch':
    case 'prepare': {
      const from = d.from.trim(), network=requireState().network;
      if (!validAddress(from)) throw Error('Use a valid sender address.');
      const action=op==='prepareAction'?handoffInput(d,network,units):op==='prepareBatch'
        ? {type:'multiTransfer',network,memo:d.memo.trim(),payments:parsePayouts({...d,delivery:'multi'},units,from).payments}
        : {type:'transfer',network,memo:d.memo.trim(),to:d.to.trim(),amount:units(d.amount)};
      const next = await rpc('account/' + from);
      if (!f.isConnected) return;
      const current=textFields(f);
      if (network!==requireState().network||Object.keys(current).length!==Object.keys(d).length||Object.keys(d).some(key=>current[key]!==d[key]))
        throw Error('Action changed. Build the request again.');
      requestHandoff = readHandoff({format:'OTH-REQUEST-1',chainId:requireState().chainId,from,nonce:next.nonce+1,action},from,validAddress,true);
      popup(
        'Unsigned action',
        offlineReview(requestHandoff) +
          `<div class="example"><div>Request${btn('copycode', 'Copy', 'copy', 'textlink')}</div><pre><code>${esc(JSON.stringify(requestHandoff))}</code></pre></div>` +
          btn('downloadRequest', 'Download request', 'download', 'btn primary'),
      );
      return;
    }
    case 'offline': {
      signedHandoff = null;
      const packetFile=upload(f,'packet');
      if (packetFile && d.signed.trim()) throw Error('Use one signed action. Remove the file or clear the pasted text.');
      if (packetFile && !packetFile.size) throw Error('Choose a non-empty signed action file.');
      const unchanged=()=>{
        if(!f.isConnected)return false;
        if(upload(f,'packet')!==packetFile || textFields(f).signed!==d.signed)
          throw Error('Action changed. Verify the current action again.');
        return true;
      };
      if (packetFile?.size > 65536 || d.signed.length > 65536) throw Error('Unexpected signed action size.');
      let packet;
      try {
        packet = JSON.parse(packetFile?.size ? await packetFile.text() : d.signed);
      } catch {
        throw Error('Choose a signed action or paste valid JSON.');
      }
      if (!unchanged()) return;
      const tx = packet?.txs?.[0];
      if (
        packet?.format !== 'OTH-SIGNED-1' ||
        packet.chainId !== requireState().chainId ||
        !Array.isArray(packet.txs) ||
        packet.txs.length !== 1 ||
        tx?.action?.network !== requireState().network ||
        tx.chainId !== requireState().chainId ||
        Object.keys(tx).sort().join(',') !== 'action,chainId,from,id,nonce,publicKey,signature'
      )
        throw Error('Choose one signed action for this network.');
      const order=readHandoff({format:'OTH-REQUEST-1',chainId:tx.chainId,from:tx.from,nonce:tx.nonce,action:tx.action},
        tx.from,validAddress,atob(tx.publicKey).charCodeAt(0)===4);
      const check = await rpc('simulate', { txs: [tx] });
      if (!unchanged()) return;
      signedHandoff = tx;
      popup(
        'Verified action',
        offlineReview(order) +
          kv('Next balance', money(check.available) + ' OTH') +
          btn('submitPacket', 'Submit signed action', 'send', 'btn primary'),
      );
      return;
    }
    case 'checkout': {
      const inv = await rpc('gateway', {
        recipient: d.recipient.trim(),
        units: units(d.amount),
        reference: d.reference.trim(),
      });
      await merchantList(inv.recipient);
      if (inv.status !== 'open') return notify('This order was already paid.');
      return invoice(inv);
    }
    case 'merchant':
      if (!validAddress(d.recipient.trim())) throw Error('Invalid merchant address');
      return merchantList(d.recipient.trim());
    case 'verifyWasm': {
      const result = await rpc('contracts/verify', {
        id: d.id,
        ...(d.code.trim()?{code:d.code.trim()}:{}),
        input: Number(d.input),
      });
      popup(
        result.matches ? 'Program verified' : 'Different bytecode',
        kv('Bytecode', result.source) +
          kv('SHA3-256', copied(result.sha3, 0)) +
          kv('Module bytes', result.details.bytes) +
          kv('Instructions', result.details.instructions) +
          (result.matches ? kv('Before', result.before) + kv('After simulation', result.after) : '') +
          '<p class="hint">The ledger is unchanged. Matching module identity does not establish application safety.</p>',
      );
      return;
    }
    case 'launch': {
      ensureWallet();
      const definition=studioAction(f,units,requireState(),me()), {symbol,supply}=definition,
        
        token = units(d.token),
        oth = units(d.oth);
      if (token > supply) throw Error('Market allocation exceeds the new supply.');
      if (requireState().tokens[symbol] || symbol === 'OTH') throw Error('Ticker already reserved.');
      const batch = [
        definition,
        { type: 'createPool', symbol, token, oth },
      ];
      pending = { batch, from: me(), nonce: account().nonce + 1, tip:requireState().blocks.at(-1)!.hash };
      popup(
        'Launch and lock liquidity',
        kv('Sender', copied(me(), 0)) +
          profileView(definition, true) + policyView(definition,true) +
          kv('Issued', money(supply)) +
          kv('Kept', money(supply - token)) +
          kv('Locked', money(token) + ' ' + esc(symbol) + ' + ' + money(oth) + ' OTH') +
          `<p class="hint">You are signing two actions. The initial reserves cannot be withdrawn by the issuer.</p><div class="actions">${btn('confirm', 'Sign both actions', 'fingerprint', 'btn primary')}${btn('close', 'Cancel')}</div>`,
      );
      return;
    }
  }
}
function roadmapPage() {
  const total = phases.reduce((n, x) => n + x[2].length, 0),
    k = Number(location.pathname.split('/')[2] || 1);
  return (
    head(
      'Development roadmap',
      'Release status',
      `Seven phases and four external follow-ups. ${total} entries with their current scope and working links.`,
    ) +
    `<div class="notice">${icon('triangle-alert', 20)}<b>Local release · 0.11.0</b><span>Public testnet closed · Mainnet disabled</span>${a('/operations/release', 'Release gates', 'arrow-up-right', 'textlink')}</div>
 <section class="road">${phases.map(([title, desc, items], i) => `<details class="phase" ${i === k - 1 ? 'open' : ''}><summary><span class="pnum">${i === 7 ? '↗' : '0' + (i + 1)}</span><h2>${title}</h2><small>${items.length} items</small>${icon('chevron-down')}</summary><p>${desc}</p><div class="roadrows">${items.map(([item, slug, status]) => `<a href="/${slug}">${icon(status ? 'circle-dashed' : 'circle-check', 16)}<span>${item}</span><em class="${status ? 'scope' : ''}">${status || 'Local'}</em>${icon('arrow-up-right', 15)}</a>`).join('')}</div></details>`).join('')}</section>`
  );
}
function newApps() {
  return `<section class="newrail">${[
    ['mining', 'cpu', 'Mine OTH'],
    ['media','radio','Media studio'],
    ['staking', 'landmark', 'Staking rewards'],
    ['launchpad', 'rocket', 'Launchpad'],
    ['merchant', 'shopping-bag', 'Merchants'],
    ['roadmap', 'list-filter', 'Roadmap'],
  ]
    .map(
      ([key, i, title]) => `<a href="/${key}">${icon(i, 17)}${title}${icon('arrow-up-right', 14)}</a>`,
    )
    .join('')}</section>`;
}
function studioHeader(launch=false) {
  return head('Asset studio',launch?'Token launchpad':'Create token',launch?'Issue a token and open its OTH market in one signed batch.':'Give your token a name, artwork and a fixed supply. Review every detail before you sign.') +
  '<div class="studiohead">'+tabs([['/tokens','Tokens'],['/launchpad','Launchpad'],['/tokens/collectibles','Collectibles'],['/tokens/controls','Controls']])+
  (wallet ? a('/wallet',cut(me(),9),'wallet','textlink'):a('/wallet','Open wallet','wallet','textlink'))+'</div>';
}
function tokenPage() {
  const nfts = Object.values<M.NFT>(requireState().nfts),
    tokens = Object.values<M.Token>(requireState().tokens),
    owned = nfts.filter((n) => n.owner === me());
  const isNft = location.pathname.endsWith('/collectibles');
  const mainHead = isNft ? head('Asset studio','Collectibles','Issue a unique collectible or transfer one from your wallet.')+
    tabs([['/tokens','Tokens'],['/launchpad','Launchpad'],['/tokens/collectibles','Collectibles'],['/tokens/controls','Controls']]) : studioHeader();
  if (isNft)
    return (
      mainHead +
      split(
        panel(
          'image',
          'Issue collectible',
          form(
            'issueNft',
            field('name', 'Name', 'Edition 01', 'text', 'maxlength="40"') +
              `<label>Metadata URI · Optional<input name="uri" placeholder="IPFS or HTTPS" maxlength="256"></label>`,
            'Issue collectible',
            'Only the reference is recorded. Remote metadata stays off this page.',
          ),
        ) +
          (owned.length
            ? panel(
                'send',
                'Transfer collectible',
                form(
                  'transferNft',
                  select(
                    'id',
                    'Collectible',
                    owned.map((n) => [n.id, n.name]),
                  ) + to(),
                  'Transfer ownership',
                ),
              )
            : ''),
        panel(
          'layers-3',
          'Collection',
          nfts
            .map(
              (n) =>
                `<div class="record"><h3>${esc(n.name)}</h3>${kv('Identifier', copied(n.id))}${kv('Owner', linkAcct(n.owner))}${kv('Creator', linkAcct(n.creator))}${n.uri ? kv('Reference', copied(n.uri)) : ''}</div>`,
            )
            .join('') || empty('image', 'No collectibles', 'Issue the first local edition.'),
        ),
      )
    );
  const issuer=studio({field,amt,unlocked:!!wallet});
  const selected=new URLSearchParams(location.search).get('asset');
  if (selected !== null && !Object.hasOwn(requireState().tokens, selected)) {
    return mainHead + panel('coins', 'Token unavailable',
      '<p>This symbol is missing from the current ledger. Select an issued asset to see its balance or transfer tokens.</p>' +
      a('/tokens', 'Browse assets', 'arrow-right', 'textlink'));
  }
  tokens.sort((a,b)=>Number(b.symbol===selected)-Number(a.symbol===selected));
  const send = tokens.length
    ? panel(
        'send',
        'Transfer token',
        form(
          'sendToken',
          select(
            'symbol',
            'Asset',
            tokens.map((t) => [t.symbol, t.symbol]),
          ) +
            to() +
            amt('Token amount'),
          'Transfer token',
        ),
      )
    : '';
  if(selected && Object.hasOwn(requireState().tokens,selected)){
    const t=requireState().tokens[selected];
    const history=transactions().filter(x=>x.action.symbol===selected);
    const issued=history.find(x=>x.action.type==='createToken');
    return head('Token profile',esc(t.name),'Inspect the issuing wallet, fixed supply and distribution of swap fees.')+
      '<div class="deskbar">'+a('/tokens','Back to token studio','arrow-left','textlink')+a('/swap?market='+selected,'Open exchange','arrow-right','textlink')+'</div>'+
      '<div class="split"><div class="stack">'+panel('coins',esc(t.symbol),profileView(t)+kv('Issuer',linkAcct(t.owner))+kv('Fixed supply',money(t.supply))+kv('Wallets holding tokens',Object.values<number>(t.balances).filter(n=>n>0).length)+kv('Your balance',money(t.balances[me()]))+(issued?a('/explorer/tx/'+issued.id,'Signed profile','arrow-up-right','textlink'):''))+send+
      '</div><div class="stack">'+panel('badge-percent','Fee distribution',policyView(t,true)+
        (t.lastFee?kv('Latest collection',money(t.lastFee.amount)+' OTH'):'')+Object.entries<number>(t.feePaid||{}).filter(([,n])=>n).sort((x,y)=>y[1]-x[1]).map(([address,n])=>kv(linkAcct(address),money(n)+' OTH')).join(''))+
        panel('history','Recent transactions',history.slice(0,8).map(txRow).join(''))+'</div></div>';
  }
  return (
    mainHead +
    issuer+'<div class="split below assetlist">'+
      (send||panel('book-open','Token standard','<p>Each symbol is unique on this network. One token can be divided into a million units. Add a market from Launchpad or open one later from Swap.</p>'+a('/developers/assets','Read the guide','arrow-right','textlink')))+
      panel(
        'coins',
        'Issued assets',
        assetDirectory(tokens, 'tokens', t =>
          profileView(t) + kv('Issuer',linkAcct(t.owner)) + kv('Supply',money(t.supply)) +
          kv('Your balance',money(t.balances[me()])) + policyView(t) +
          `<div class="market-links">${a('/explorer/token/'+t.symbol,'Explorer','chart-no-axes-combined','textlink')}${a('/tokens?asset='+t.symbol,'View token','arrow-up-right','textlink receiptlink')}${a('/swap?market='+t.symbol,requireState().pools[t.symbol]?'View market':'Liquidity','arrow-right','textlink')}</div>`
        ) || empty('coins','No tokens issued','Your first signed token will appear here.'),
      )+'</div>'
  );
}
function exchangePage() {
  const selected = new URLSearchParams(location.search).get('market');
  const unavailable = selected !== null && !Object.hasOwn(requireState().pools, selected);
  const pools = Object.values<M.Pool>(requireState().pools).sort((a, b) =>
    Number(b.symbol === selected) - Number(a.symbol === selected));
  const mine = Object.values<M.Token>(requireState().tokens).filter(t =>
    t.owner === me() && !requireState().pools[t.symbol] && (!unavailable || t.symbol === selected));
  const notice = selected!==null && Object.hasOwn(requireState().tokens, selected)
    ? esc(selected) + ' has no OTH liquidity pool. Only its issuer can open one.'
    : 'The requested market is missing from this ledger.';
  return (
    head('Local markets', 'Exchange', 'Swap local tokens against OTH in constant-product pools.') +
    split(
      panel(
        'arrow-left-right',
        'Swap',
        unavailable
          ? empty('arrow-left-right', 'Market unavailable', notice) +
            a('/swap', 'Browse available markets', 'arrow-right', 'textlink')
          : pools.length
          ? form(
              'swap',
              select(
                'symbol',
                'Pool',
                pools.map((t) => [t.symbol, 'OTH / ' + t.symbol]),
              ) +
                select('side', 'Direction', [
                  ['buy', 'Buy with OTH'],
                  ['sell', 'Sell for OTH'],
                ]) +
                amt('Input amount') +
                `<div id="quote"></div>` +
                select('slip', 'Maximum slippage', [
                  [50, '0.50%'],
                  [10, '0.10%'],
                  [100, '1.00%'],
                ]),
              'Review swap',
              'Quotes include the pool fee and any OTH creator fee. Sign within two minutes. The final sale fee depends on the execution price.',
            )
          : empty('arrow-left-right', 'No markets yet', 'An issuer must open the first pool.'),
      ) +
        panel(
          'plus',
          'Open a pool',
          mine.length
            ? form(
                'createPool',
                select(
                  'symbol',
                  'Your token',
                  mine.map((t) => [t.symbol, t.symbol]),
                ) +
                  amt('OTH deposit', 'oth') +
                  amt('Token deposit', 'token'),
                'Create permanent pool',
                'The opening position stays locked. Manage later deposits and withdrawals in Liquidity.',
              )
            : empty(
                'coins',
                'No eligible assets',
                a('/tokens', 'Issue a new token', 'arrow-up-right', 'textlink'),
              ),
        ),
      panel(
        'layers-3',
        'Liquidity',
        assetDirectory(pools, 'swap', (t,p) =>
          profileView(t) + policyView(t) + kv('OTH reserve', money(p.oth)) +
          kv(p.symbol + ' reserve', money(p.token)) + kv('Your tokens', money(t.balances[me()])) +
          `<div class="market-links">${a('/explorer/token/'+t.symbol,'Explorer','chart-no-axes-combined','textlink')}${a('/tokens?asset='+t.symbol,'View token','arrow-up-right','textlink')}</div>`
        ) ||
          '<p>Each issuer can create one permanent pool per token. Prices change with the reserves. No external assets or oracles are used.</p>',
      ),
    )
  );
}
function quote(data: M.Fields) {
  return swapEstimate(requireState().pools[data.symbol],data.side,units(data.amount),data.slip);
}
function govPage() {
  return (
    head(
      'Public decisions',
      'Governance',
      'Seven-day advisory votes. Each funded address can vote once.',a('/proposals','Stake ballots','vote'),
    ) +
    split(
      panel(
        'vote',
        'New proposal',
        form(
          'propose',
          field('title', 'Proposal', 'What should change?', 'text', 'maxlength="100"'),
          'Publish proposal',
          'Local polls are advisory. They cannot alter network code or move funds.',
        ),
      ),
      panel(
        'list-filter',
        'Proposals',
        Object.values<M.Proposal>(requireState().proposals)
          .reverse()
          .map((p) => {
            const voted = Object.hasOwn(p.votes, me()),
              end = Date.now() >= p.endsAt;
            return `<div class="record"><h3>${esc(p.title)}</h3>${kv('Author', linkAcct(p.author))}${kv('Closes', when(p.endsAt))}${kv('Result', `${p.yes} Yes · ${p.no} No`)}${end || voted ? `<p>${end ? 'Closed' : 'Vote recorded'}</p>` : `<div class="actions">${[true, false].map((y) => btn('vote', y ? 'Yes' : 'No', y ? 'check' : 'x', 'btn', `data-id="${p.id}" data-yes="${y}"`)).join('')}</div>`}</div>`;
          })
          .join('') || empty('vote', 'No proposals', 'Start a local poll.'),
      ),
    )
  );
}
function agentPage() {
  const groups = Object.values<M.Grant>(requireState().grants).filter((g) => g.owner === me() || g.agent === me());
  return (
    head(
      'Scoped permissions',
      'Agents',
      'Give an app or another wallet a budget for one recipient. Revoke it at any time.',
    ) +
    split(
      panel(
        'bot',
        'New permission',
        form(
          'grant',
          to('agent', 'Agent wallet') +
            to() +
            amt('Budget in OTH') +
            select('periodMs', 'Budget reset', [
              [0, 'No reset'],
              [86400000, 'Every 24 hours'],
              [604800000, 'Every 7 days'],
              [2592000000, 'Every 30 days'],
            ]) +
            field('days', 'Expires in days', '30', 'number', 'min="1" max="365" value="30"'),
          'Review permission',
          'The agent authorizes its own payments. The owner’s daily limit also applies.',
        ),
      ),
      panel(
        'key-round',
        'Permissions',
        groups
          .map((g) => {
            const live = !g.revoked && g.expiresAt > Date.now(),
              mine = g.owner === me();
            return `<div class="record"><h3>${live ? 'Active' : g.revoked ? 'Revoked' : 'Expired'}</h3>${kv('Agent', copied(g.agent))}${kv('Recipient', copied(g.to))}${kv('Used this period', money(g.spent) + ' / ' + money(g.limit) + ' OTH')}${kv('Reset', g.periodMs ? g.periodMs / 86400000 + ' days' : 'None')}${kv('Ends', when(g.expiresAt))}${live ? (mine ? btn('revoke', 'Revoke', 'x', 'btn compact', `data-id="${g.id}"`) : form('spend', amt() + `<input type="hidden" name="id" value="${g.id}">`, 'Make payment')) : ''}</div>`;
          })
          .join('') ||
          empty('key-round', 'No permissions', 'Your granted and received permissions appear here.'),
      ),
    )
  );
}
function fastNetwork() {return state?.validatorKeys?.length===4 && state.validatorKeys.every(x=>atob(x).charCodeAt(0)===4)}
function hybridNetwork() {
  return requireState().validatorKeys.length===4 && requireState().validatorKeys.every(x=>[3,4].includes(atob(x).charCodeAt(0)));
}
const committeeLabel=()=>hybridNetwork()?'Hybrid · 2 of 2':'ML-DSA-65';
async function checkCurrentCertificate(signal?:AbortSignal) {
  const current=requireState();
  const pin=JSON.parse(localStorage.getItem(checkpointKey)||'null');
  if(!pin||pin.genesis!==current.blocks[0].hash||pin.tip!==current.blocks.at(-1)!.hash)throw Error('Check your network pin before signing.');
  const [committee,block]:[Parameters<typeof verifyTip>[0],M.SignedBlock]=await Promise.all([rpc('committee',null,signal),rpc('block/'+current.height,null,signal)]);
  const summary=verifyTip(committee,block,pin.genesis,pin.tip);
  if(current!==state||committee.genesis.network!==current.network||block.height!==current.height||summary.hybrid!==hybridNetwork())throw Error('Network changed. Review the block again.');
  return summary;
}
function securityPage() {
  if(location.pathname==='/security/shield')return shieldPage({...studioContext(),from:me(),signer:wallet?.address});
  if(location.pathname==='/security/sign-in')return identityPage(studioContext());
  if(location.pathname==='/security/safe')return safePage({algorithm:wallet?.algorithm,state:requireState(),head,a,from:me(),wallet:!!wallet,money,copied,icon});
  if(location.pathname==='/security/agility')return agilityPage({head,state:requireState(),panel,icon,a,kv,copied});
  const acc = spendingView();
  return (
    head('Wallet policies', 'Security', 'Protect outgoing OTH payments and prepare for key recovery.') +
    '<section class="deskbar"><strong>Network pin</strong>'+copied(requireState().blocks[0].hash,10)+'<small>Saved on first use · Height #'+requireState().height+'</small>'+a('/security/shield','Open shield','shield','textlink')+a('/security/agility','Rotate test keys','shield-check','textlink')+'</section>'+
    `<section class="agility chainproof">
      <div class="ag-hero">
        <div class="ag-seal" aria-hidden="true"><div><span>${icon('shield-check',44)}<b>${hybridNetwork()?'2 / 2':'1 / 1'}</b></span></div></div>
        <div class="ag-intro">
          <div class="eyebrow">${icon('network',16)} Local consensus · Block #${requireState().height}</div>
          <h2>${hybridNetwork()?'Two signatures per vote':'Single-signature committee'}</h2>
          <p>${hybridNetwork()?'At least three validators sign each block with both key families. One valid signature alone cannot authorize a vote.':'This test committee uses ML-DSA-65. Your wallet protection is selected separately.'}</p>
          <div class="ag-family">
          <div>${icon('layers-3',20)}<span><b>ML-DSA-65</b><small>Lattice · FIPS 204</small></span></div>
          ${hybridNetwork()?'<div>'+icon('fingerprint',20)+'<span><b>SLH-DSA · '+(fastNetwork()?'192f':'128s')+'</b><small>Hash based · FIPS 205</small></span></div>':''}
          </div>
          <div class="actions">${btn('verifyTip','Check block votes','shield-check','btn primary')}${a('/security/safe','Protected savings','arrow-up-right','textlink')}</div>
        </div>
      </div>
    </section>`+
    controls() +
    split(
      panel(
        'shield',
        'Daily limit',
        kv('Current limit', acc.dailyLimit ? money(acc.dailyLimit) + ' OTH' : 'Off') +
          kv(
            'Spent today',
            money(acc.day === Math.floor(Date.now() / 86400000) ? acc.spentToday : 0) + ' OTH',
          ) +
          (acc.pendingLimit
            ? kv('Pending', money(acc.pendingLimit.amount) + ' · ' + when(acc.pendingLimit.readyAt))
            : '') +
          form(
            'limit',
            amt('New limit in OTH'),
            'Set limit',
            'Use 0 to disable. Increases or removal take 24 hours. Transfers, agent payments, sponsor fees, deposits into pools or shared vaults and token purchases count. Resets at midnight UTC.',
          ),
      ) +
        panel(
          'users',
          'Guardians',
          kv('Current threshold', `${acc.threshold || 0} of ${acc.guardians?.length || 0}`) +
            ((acc.threshold??0)>(acc.guardians?.length??0)?'<p class="hint" role="alert">Recovery unavailable. A guardian changed keys. Register enough independent guardians to restore your threshold.</p>':'')+
            (acc.guardians || []).map((v, i) => kv('Guardian ' + (i + 1), copied(v))).join('') +
            form(
              'guardians',
              '<label>Guardian addresses · one per line<textarea name="guardians" rows="4" placeholder="OTH…"></textarea></label>' +
                field('threshold', 'Required approvals', '2', 'number', 'min="0" max="8"'),
              'Replace guardian set',
              'Use 2–8 independent signing keys. A guardian who changes keys loses their place and vote. Review the list after rotation. An empty list and threshold 0 remove all guardians.',
            ),
        ),
      panel(
        'key-round',
        'Recovery status',
        acc.recovery
          ? kv('New controller', copied(acc.recovery.newKey)) +
              kv('Approvals', acc.recovery.approvals.length) +
              kv('Ready', acc.recovery.readyAt ? when(acc.recovery.readyAt) : 'Waiting for approvals') +
              btn('cancelRecovery', 'Cancel recovery', 'x')
          : '<p>No recovery in progress. The new key can claim control after the approval threshold and a 24-hour delay.</p>',
      ) +
        panel(
          'fingerprint',
          'Approve as guardian',
          form(
            'recover',
            to('owner', 'Original address') + to('newKey', 'Replacement wallet'),
            'Approve recovery',
            'A 192f account needs 192f guardians and a 192f replacement. A 128s account accepts either hybrid profile.',
          ),
        ) +
        panel(
          'lock-keyhole',
          'Claim with replacement key',
          form(
            'claim',
            to('owner', 'Original address'),
            'Claim account',
            'Once claimed, select the recovered account in the wallet to act for it.',
          ),
        ),
    )
  );
}
function paymentIndex(address: string) {
  const byMemo=new Map();
  for(const tx of transactions()){
      const a=tx.action,request=a.type==='requestPay';
      const memo=request?a.reference:a.memo;
      if(!memo)continue;
      const amount=request?(a.to===address?a.amount:undefined):payoutCredit(a,address);
      if(amount&&!byMemo.has(amount+'/'+memo))byMemo.set(amount+'/'+memo,tx);
  }
  return (amount: number,memo: string)=>byMemo.get(amount+'/'+memo);
}
const invoiceWarning='Local invoice history is unreadable. Preserve this browser profile before restoring your invoice records.';
function savedInvoices(){
  try{
    const rows=JSON.parse(localStorage.getItem('oth.invoices.'+requireState().network+'.'+me())??'[]');
    if(Array.isArray(rows)&&rows.every(inv=>inv&&Number.isSafeInteger(inv.units)&&inv.units>0&&
      inv.units<=requireState().supply&&typeof inv.memo==='string'&&inv.memo.length>0&&inv.memo.length<=120&&
      inv.memo.isWellFormed()&&!/[\p{Cc}\p{Cf}\p{Zl}\p{Zp}]/u.test(inv.memo)&&
      (inv.recipient===undefined||inv.recipient===me())))return rows;
  }catch{/* Never replace an unreadable history with a new list. */}
  return null;
}
function paymentPage() {
  if(['/payments/batch','/payments/escrow'].includes(location.pathname))return paymentTools({state:requireState(),from:me(),hybrid:[3,4].includes(wallet?.algorithm??0)||fastNetwork(),form,head,tabs,split,kv,panel,money,field,to,amt,copied,btn,a});
  const q = new URLSearchParams(location.search);
  const receiver = q.get('to'),
    memo = q.get('memo') || '',
    value = q.get('amount');
  const create = panel(
    'receipt-text',
    'Request a payment',
    form(
      'invoice',
      amt() + field('memo', 'Invoice reference', 'INV-001', 'text', 'maxlength="79"'),
      'Generate payment link',
      'Each link is single-use for the exact recipient, amount and reference. It works on this computer.',
    ),
  );
  let paid;
  if(receiver&&memo&&q.get('network')===requireState().network){
    try{paid=paymentIndex(receiver)(units(value),memo)}catch{/* Invalid amounts are rejected on review. */}
  }
  const pay = receiver
    ? panel(
        'scan',
        'Payment request',
        kv('To', copied(receiver, 0)) +
          kv('Reference', esc(memo)) +
          kv('Amount', esc(value) + ' OTH') +
          (paid?a('/explorer/tx/'+paid.id,'Already paid · View receipt','arrow-up-right'):btn('payrequest', 'Review payment', 'send', 'btn primary')),
      )
    : '';
  const saved=savedInvoices();
  const find=saved?.length?paymentIndex(me()):null;
  const list = saved===null?'<p role="alert">'+invoiceWarning+'</p>':saved
    .map(inv => {
      const receipt=find!(inv.units,inv.memo);
      return `<div class="record"><h3>${esc(inv.memo)}</h3>${kv('Amount', money(inv.units) + ' OTH')}${kv('Status', receipt ? a('/explorer/tx/' + receipt.id, 'Paid', 'arrow-up-right', 'textlink') : 'Waiting')}${btn('invoice', 'View QR', 'qr-code', 'btn compact', `data-memo="${esc(inv.memo)}" data-units="${esc(inv.units)}"`)}</div>`;
    })
    .join('');
  return (
    head('Merchant tools', 'Payments', 'Request OTH and match receipts against finalized transfers.') +
    tabs([
      ['/payments', 'Wallet invoices'],
      ['/payments/batch', 'Batch pay'],['/payments/escrow','Escrow'],
      ['/merchant', 'Gateway'],
    ]) +
    split(
      (pay?'<div data-ledger-fragment="request">'+pay+'</div>':'') + create,
      panel(
        'history',
        'Local invoices',
        '<div data-ledger-fragment="invoices">'+(list || empty('qr-code', 'No invoices', 'Saved to this browser for the selected wallet.'))+'</div>',
      ),
    )
  );
}
async function invoice(inv: M.PaymentRequest) {
  const url = new URL('/payments', location.origin);
  url.search = new URLSearchParams({
    to: inv.recipient || me(),
    network: requireState().network,
    amount: String(inv.units / 1e6),
    memo: inv.memo,
  }).toString();
  popup(
    'Payment request',
    `<img class="qr" src="${await qr(url.href)}" alt="Local payment QR">${kv('Amount', money(inv.units) + ' OTH')}${kv('Reference', esc(inv.memo))}${kv('Link', copied(url.href, 22))}<p class="hint">Localhost only. Open in another wallet on this computer.</p>`,
  );
}
function contractPage() {
  const existing = Object.values<M.Program>(requireState().contracts);
  return (
    head(
      'WebAssembly',
      'Contracts',
      'Deploy and call small, deterministic integer programs. No network access or external imports.',
    ) +
    split(
      panel(
        'blocks',
        'Deploy program',
        form(
          'deploy',
          select(
            'sample',
            'Template',
            requireState().examples.map((e, i) => [i, e.name]).concat([['custom', 'Custom compatible WASM']]),
          ) +
            `<div id="moduleInfo"><p class="hint">${esc(requireState().examples[0].description)}</p></div>` +
            field('name', 'Unique program name', 'My counter', 'text', 'maxlength="40"'),
          'Review deployment',
          'Programs expose a single integer state. Any wallet may call a public program.',
        ),
      ) +
        panel(
          'code-xml',
          'Interface',
          `<pre>step(state: i32, input: i32) → i32</pre><p>Only a bounded subset of integer operations is accepted. See runtime/examples in the source package.</p>`,
        ),
      panel(
        'cpu',
        'Deployed programs',
        existing
          .map(
            (c) =>
              `<div class="record"><h3>${esc(c.name)}</h3>${kv('Program', copied(c.id))}${kv('Owner', copied(c.owner))}${kv('Value', c.value)}${kv('Calls', c.calls)}${form('call', `<input type="hidden" name="id" value="${c.id}">` + field('input', 'Integer input', '5', 'number', 'min="-2147483648" max="2147483647"'), 'Call program')}${contractCheck(c)}</div>`,
          )
          .join('') ||
          empty('blocks', 'No programs yet', 'Choose a template and deploy it with your wallet.'),
      ),
    )
  );
}
const library = [
  ...guides.filter((g) => g.group !== 'Operations'),
  ...advancedGuides,
  ...protocolGuides,
  ...labGuides,
  ...upgradeGuides,
  ...fieldGuides,
  ...guides.filter((g) => g.group === 'Operations'),
];
const groupIcons: Record<string,string> = {
  'Getting started': 'rocket',
  Integration: 'terminal',
  'HTTP API': 'cable',
  Protocol: 'network',
  Contracts: 'blocks',
  Experiments: 'cpu',
  Operations: 'server',
};
const groups = [...new Set(library.map((g) => g.group))];
const flow = [
  [
    'key-round',
    'Sign in your wallet',
    'Check the amount and the full address. Your wallet signs the transfer on this device. Only the signed transaction leaves your browser.',
    '/developers/signatures',
  ],
  [
    'network',
    'Check on four nodes',
    'Each available validator checks the signatures, balance and permissions. It also checks the nonce to prevent a second payment from the same request.',
    '/developers/architecture',
  ],
  [
    'badge-check',
    'Verify the result',
    'Three validator votes finalize the block. Look up the transaction ID in the explorer to check the recipient, the block hash and the votes.',
    '/explorer',
  ],
];
function explainer() {
  return `<section class="learnintro stellarIntro"><div class="sectionline"><h2>${heading('How a payment works')}</h2>${route() === 'learn' ? a('/developers/transactions', 'Signing guide', 'arrow-up-right', 'textlink') : a('/learn', 'Learn more', 'arrow-up-right', 'textlink')}</div>${journey(flow, requireState(), online, quorumReady(), validatorArt('p'))}</section>`;
}
// Only guide copy passes through this formatter. Treat every segment as plain text.
function guideCopy(value: string){
  const parts=String(value??'').split(/(\b(?:[\w-]+\.(?:mjs|js|json|wasm|toml|html)|OTH_[A-Z_]+|orethium-local-1|ML-DSA-65|SLH-DSA-SHA2-(?:128s|192f)|X25519MLKEM768|SHA3-256|SHA-256|DPAPI|SQLite|PowerShell|WebAssembly|ML-KEM-768|AES-256-GCM|[\d,]+(?:\.\d+)? (?:OTH|KiB|MiB))\b)/g);
  return parts.map((part,i)=>i%2?'<span class="ink-term">'+esc(part)+'</span>':esc(part)).join('');
}
function factNote(glyph: string,lead: string,body: string){
  return `<div class="fact-note">${icon(glyph,18)}<p><strong>${esc(lead)}</strong> ${guideCopy(body)}</p></div>`;
}
function learnPage() {
  const leader=quorumReady()&&requireState().validators.find(v=>v.leader&&v.online&&v.height===requireState().height);
  const total = requireState().issued,
    treasury = requireState().accounts[requireState().treasury].balance;
  const pairs = [
    [
      'What is Orethium?',
      'Orethium is an independent experimental Layer 1. It keeps its own account balances, executes its own programs and records its own blocks. OTH is the native coin. The current network runs on this computer.',
    ],
    [
      'Which network should I choose?',
      'Devnet keeps your local history and uses three of four votes. Testnet uses five of seven, with the first validator offline in the pilot. Choose a separate wallet on each network. Testnet balances reset when the pilot exits.',
    ],
    [
      'What is a batch payment?',
      'One sender can sign a list of recipients with both keys. In the four-validator example, one block for 64 recipients used 98.41% less serialized block data than 64 separate blocks. Each independent sender still signs their own transaction.',
    ],
    [
      'How do I try a payment?',
      'On devnet, create a wallet and save an encrypted backup. Claim 1,000 OTH from the faucet. Create a second wallet, copy its address and unlock the first wallet. Send a small amount and open the receipt in Explorer.',
    ],
    [
      'What does post-quantum mean here?',
      'The new network defaults to ML-DSA-65 plus SLH-DSA-SHA2-192f. The hybrid committee requires both signatures on each vote. Local validator links use hybrid X25519MLKEM768 key establishment and authenticate each peer with a channel-bound signature. These protections do not cover a compromised device, lost password or an approval you meant to reject.',
    ],
    [
      'Why does the height sometimes stay still?',
      'This network creates blocks when transactions arrive or when you request an empty block in Network. Finalization needs three votes on devnet or five on the isolated testnet.',
    ],
    [
      'Can I recover a lost wallet?',
      'Restore with your encrypted backup and its password, your exported private key or the recovery words you recorded during setup. Previously enrolled guardians can approve a replacement key. Recovery requires 24 hours of continuous quorum. A guardian who changes signing keys must be enrolled again. There is no administrator reset.',
    ],
    [
      'Do the test coins have a price?',
      'There is no market price, sale or public network. Swaps use local test assets, and staking distributes test OTH from an existing reserve.',
    ],
    [
      'How does mining change the supply?',
      'Mining starts at up to 3,802.570652 OTH per reward-bearing block. Every two years the allocation halves, subject to micro-OTH rounding. Unclaimed units stay unissued after 25 eras, 50 years. The premine includes validator bonds and staking rewards.',
    ],
    [
      'What is next for the network?',
      'Delegation changes the proposer schedule on the local peer mesh. Public networking, production fee policy, multiple independent operators and external security reviews remain future work.',
    ],
  ];
  return (
    head(
      'Field guide',
      'Inside Orethium',
      'Follow a payment from the first signature to a finalized block.',
      `<div class="actions">${a('/wallet', 'Start with a wallet', 'wallet', 'btn primary')}${a('/lab/progress', 'Project status', 'activity')}</div>`,
    ) +
    `<div class="split learnpanel">${panel('coins', 'OTH distribution', kv('Maximum supply','1,000,000,000 OTH') + kv('Premine · 20%', '200,000,000 OTH') + kv('Mineable · 80%', '800,000,000 OTH') + kv('Issued so far', money(total) + ' OTH') + kv('Local treasury', money(treasury) + ' OTH') + kv('Outside treasury', money(total - treasury) + ' OTH') + kv('Decimals', '6') + kv('Standard transfer fee', '0 OTH') + kv('Sponsored relay fee', money(requireState().economy.fee) + ' OTH') + factNote('coins','Faucet payments come from the treasury.','Each block accounts for wallet balances, validator bonds and pool reserves.'))}
 ${panel('activity', 'Devnet facts', kv('Validators', validators() + ' / 4') + kv('Required votes', '3 of 4') + kv('Current block', a('/explorer/block/' + requireState().height, '#' + requireState().height, 'arrow-up-right', 'textlink')) + kv('Latest transactions',num(requireState().blocks.at(-1)!.txs.length)) + kv('Epoch',num(requireState().economy.epoch)) + kv('Next proposer',leader?'V0'+leader.id:'Paused') + kv('Issued tokens',num(Object.keys(requireState().tokens).length)) + kv('Block votes', committeeLabel()) + kv('Commitments', 'SHA3-256') + factNote('network','Four local peers verify every block.','Active stake determines who proposes next. A public launch requires independent operators.'))}</div>` +
    landingNetwork() + explainer() +
    `<div class="sectionline"><h2>${heading('Common questions')}</h2>${a('/developers', 'Developer guides', 'book-open', 'textlink')}</div><div class="faq question-list">${pairs.map(([q, answer], i) => `<details ${!i ? 'open' : ''}><summary><span class="q-number">${String(i+1).padStart(2,'0')}</span><span>${esc(q)}</span><span class="q-switch" aria-hidden="true"></span></summary><p>${guideCopy(answer)}</p></details>`).join('')}</div>`
  );
}
function documentLinks(query = '', selected = '') {
  const words = query.toLowerCase().trim().split(/\s+/);
  const matches = library.filter((g) => {
    const index = [
      g.title,
      g.intro,
      g.group,
      g.slug,
      ...g.sections.flatMap((s) => [s.text, s.title, s.code, s.note, s.rows?.flat().join(' ')]),
    ]
      .join(' ')
      .toLowerCase();
    return words.every((w) => index.includes(w));
  });
  return (
    groups
      .map((group) => {
        const items = matches.filter((g) => g.group === group);
        if (!items.length) return '';
        return `<section class="guidegroup"><h3>${icon(groupIcons[group] || 'book-open', 15)}${esc(group)}</h3>${items.map((g) => `<a class="${selected === g.slug ? 'reading' : ''}" href="/developers/${g.slug}">${esc(g.title)}${icon('chevron-right', 13)}</a>`).join('')}</section>`;
      })
      .join('') || '<p class="hint">No matching guides. Try a shorter term.</p>'
  );
}
function guideSection(item: M.Guide['sections'][number], index: number) {
  const rows = item.rows?.length
    ? `<div class="specsheet"><table><thead><tr>${item.rows[0].map((c) => `<th>${esc(c)}</th>`).join('')}</tr></thead><tbody>${item.rows
        .slice(1)
        .map((row) => `<tr>${row.map((c) => `<td>${esc(c)}</td>`).join('')}</tr>`)
        .join('')}</tbody></table></div>`
    : '';
  const code = item.code
    ? `<div class="example"><div><span>${icon('terminal', 16)}${esc(item.lang || 'Example')}</span>${btn('copycode', 'Copy', 'copy', 'textlink')}</div><pre tabindex="0"><code>${esc(item.code)}</code></pre></div>`
    : '';
  const note = item.note
    ? `<aside class="tip">${icon('badge-info', 17)}<p>${guideCopy(item.note)}</p></aside>`
    : '';
  return `<section id="section-${index}" class="chapter"><h3><span class="chapter-index">${String(index + 1).padStart(2, '0')}</span>${heading(esc(item.title))}</h3><div class="guide-copy">${item.text.split('\n').map(line=>'<p>'+guideCopy(line)+'</p>').join('')}</div>${rows}${code}${note}</section>`;
}
const contextGuides: Record<string,string[]> = {
  wallet: ['account-policy', 'Limits and recovery'],
  security: ['account-policy', 'Account policies'],
  agents: ['budgets', 'Spending permissions'],
  network: ['operations', 'Local node operations'],
  explorer: ['catalog', 'Token and receipt API'],
  media: ['publications','Publishing guide'],
  'tokens/controls':['token-controls','Allowance and supply rules'],
  'security/sign-in':['identity','Sign-in API'],
  contracts: ['wasm-deploy', 'Deploy a contract'],
  tokens: ['assets', 'Tokens and collectibles'],
  swap: ['pools', 'Pool pricing and swaps'],
  staking: ['staking-lab', 'Validator selection lab'],
  governance: ['voting', 'Voting rules'],
  faucet: ['addresses', 'Addresses and units'],
  payments: ['transfers', 'Transfer verification'],
  lab: ['testing', 'Test methodology'],
  ecosystem: ['architecture', 'Local architecture'],
};
function contextHelp(key: string) {
  const sub=location.pathname.slice(1);
  if(Object.hasOwn(contextGuides,sub))key=sub;
  if (!Object.hasOwn(contextGuides, key)) return '';
  const entry = contextGuides[key];
  const info = education[key];
  const book = `<svg class="oth-guide-art" viewBox="0 0 490 196" aria-hidden="true" focusable="false">
    <defs>
      <radialGradient id="oh-halo">
        <stop stop-color="#78aeff" stop-opacity=".59"/><stop offset=".48" stop-color="#6660e8" stop-opacity=".29"/><stop offset="1" stop-color="#6f51ee" stop-opacity="0"/>
      </radialGradient>
      <radialGradient id="oh-sun">
        <stop stop-color="#fff9cc"/><stop offset=".2" stop-color="#ffd076" stop-opacity=".86"/><stop offset="1" stop-color="#ff8257" stop-opacity="0"/>
      </radialGradient>
      <linearGradient id="oh-cover" x2="1" y2=".3">
        <stop stop-color="#60f2f6"/><stop offset=".08" stop-color="#075a86"/><stop offset=".39" stop-color="#203364"/><stop offset=".82" stop-color="#64508d"/><stop offset="1" stop-color="#fecf83"/>
      </linearGradient>
      <linearGradient id="oh-edge">
        <stop stop-color="#a9ffff"/><stop offset=".29" stop-color="#56dfed"/><stop offset=".72" stop-color="#ffbd7e"/><stop offset="1" stop-color="#fff7c7"/>
      </linearGradient>
      <linearGradient id="oh-page" x1=".1" y1=".5" x2=".98" y2=".68">
        <stop stop-color="#43e8dd" stop-opacity=".78"/><stop offset=".09" stop-color="#318da8"/><stop offset=".45" stop-color="#294d88"/>
        <stop offset=".78" stop-color="#73619c"/><stop offset=".96" stop-color="#ea955c"/><stop offset="1" stop-color="#ffd68c"/>
      </linearGradient>
      <linearGradient id="oh-foil" x1=".1" y1=".5" x2="1" y2=".72">
        <stop stop-color="#ffe69c"/><stop offset=".11" stop-color="#ce823d"/><stop offset=".5" stop-color="#754775"/>
        <stop offset=".8" stop-color="#8d6095"/><stop offset=".95" stop-color="#f3ac5a"/><stop offset="1" stop-color="#ffdf91"/>
      </linearGradient>
      <linearGradient id="oh-gilding">
        <stop stop-color="#ffbc66"/><stop offset=".4" stop-color="#fff6be"/><stop offset=".73" stop-color="#fad987"/><stop offset="1" stop-color="#fffce2"/>
      </linearGradient>
      <path id="oh-star" d="M0-8Q.7-.8 5.8 0Q.7.8 0 8Q-.7.8-5.8 0Q-.7-.8 0-8Z"/>
      <path id="oh-leaf" d="M245 90Q207 39 141 51L109 114Q181 99 245 152Z"/>
      <path id="oh-ruling" d="M133 99Q179 94 222 125"/>
      <g id="oh-binding" stroke-linejoin="round">
        <path d="M245 99Q197 60 123 65L88 134V140Q176 130 238 177L245 178Z" fill="#080f2b" stroke="#928bd5"/>
        <path d="M245 100Q197 55 123 65L88 134Q171 123 245 173Z" fill="url(#oh-cover)" stroke="url(#oh-edge)" stroke-width="2"/>
        <path d="M245 95Q189 57 128 63L98 124V131Q176 119 245 166Z" fill="#1e204f" stroke="#dea16c"/>
        <g stroke="url(#oh-edge)" stroke-width=".95">
          <path d="M98 128Q176 116 245 163M98 125Q176 113 245 160" fill="none"/>
          <path d="M245 156Q181 110 99 122L127 60Q182 43 245 89Z" fill="#373267"/>
          <path d="M245 154Q181 104 102 118L134 54Q197 42 245 92Z" fill="url(#oh-cover)"/>
        </g>
      </g>
    </defs>
    <ellipse cx="245" cy="108" rx="244" ry="105" fill="url(#oh-halo)"/>
    <g stroke="#938de0" fill="none">
      <path d="M14 93 44 62 95 82 127 27 174 31M393 25 410 65 457 84 472 49M63 152 39 139 57 99M401 146 445 161 469 120" opacity=".4"/>
      <ellipse cx="245" cy="121" rx="209" ry="65" opacity=".35"/>
      <ellipse cx="245" cy="118" rx="185" ry="60" stroke-dasharray="2 7" opacity=".7"/>
      <ellipse cx="245" cy="110" rx="210" ry="36" transform="rotate(-12 245 110)" opacity=".54"/>
    </g>
    <g fill="#ada4ff">${[[14,93],[44,62],[95,82],[127,27],[174,31],[393,25],[410,65],[457,84],[472,49],[63,152],[39,139],[57,99],[401,146],[445,161],[469,120]].map(([x,y])=>`<circle cx="${x}" cy="${y}" r="1.9"/>`).join('')}</g>
    <g class="oth-shimmer" fill="#fff0a7">
      <use href="#oh-star" x="80" y="44"/><use href="#oh-star" x="316" y="28"/><use href="#oh-star" x="158" y="164"/>
      <circle cx="58" cy="114" r="3"/><circle cx="200" cy="40" r="1.8"/><circle cx="451" cy="130" r="1.7"/>
    </g>
    <g fill="#86fff0">
      <use href="#oh-star" x="412" y="89"/><use href="#oh-star" x="332" y="162"/><use href="#oh-star" x="214" y="19"/>
      <circle cx="442" cy="57" r="2.7"/><circle cx="93" cy="165" r="1.4"/><circle cx="386" cy="45" r="2"/>
    </g>
    <g stroke-linecap="round" stroke-linejoin="round">
      <use href="#oh-binding"/><use href="#oh-binding" transform="translate(490 0) scale(-1 1)"/>
      <path d="M298 121 315 117 329 157 317 154 311 166Z" fill="#f8bc65" stroke="#ffe29c"/>
      <path d="M301 123 312 119 325 153 316 150 312 159Z" fill="#be6c46"/>
      <use href="#oh-leaf" stroke="url(#oh-edge)" stroke-width="2.5" fill="url(#oh-page)"/>
      <use href="#oh-leaf" stroke="url(#oh-gilding)" stroke-width="2.5" fill="url(#oh-foil)" transform="translate(490 0) scale(-1 1)"/>
      <path d="M238 91Q202 48 145 57L120 106Q183 98 237 140Z" fill="none" stroke="#adfff8" opacity=".9"/>
      <path d="M252 91Q288 48 345 57L370 106Q307 98 253 140Z" fill="none" stroke="#fff3c7" opacity=".89"/>
      <g stroke-width="1.8" fill="none">
        <g stroke="#d3fff3" opacity=".8">
          <path d="M146 67Q182 64 202 82M143 75Q170 73 188 82M139 83Q164 81 179 87M135 91Q166 88 188 100"/>
          <use href="#oh-ruling"/>
        </g>
        <g transform="translate(490 0) scale(-1 1)" stroke="#ffe9b0">
          <use href="#oh-ruling"/><use href="#oh-ruling" transform="translate(6 -8)"/>
          <path d="M147 68Q184 64 214 93M144 76Q183 74 217 103M140 84Q179 80 218 112"/>
        </g>
        <path d="M196 95 209 93 220 110 206 110Z" stroke="#bafffb" fill="#71eee5" fill-opacity=".45"/>
      </g>
      <path d="M245 90V152" stroke="#fffde6" stroke-width="2"/>
    </g>
    <ellipse cx="245" cy="96" rx="54" ry="68" fill="url(#oh-sun)" opacity=".7"/>
    <path d="M245 100V36M240 91 227 51M251 87 266 43M234 84 213 58M254 82 277 53" fill="none" stroke="#fff0c5" opacity=".55"/>
    <g class="oth-guide-gem">
      <ellipse cx="245" cy="38" rx="48" ry="36" fill="url(#oh-sun)" opacity=".6"/>
      <path d="M245 7 264 36 245 64 226 36Z" stroke="#ffdc85" fill="#d68241"/>
      <path d="M245 7 245 30 226 36Z" fill="#fffcd2"/>
      <path d="M245 7 245 30 264 36Z" fill="#ffca69"/>
      <path d="M226 36 245 42 245 64Z" fill="#ffbd52"/>
      <path d="M245 30 264 36 245 42 226 36Z" fill="#fff5ad"/>
      <path d="M245 32 255 36 245 40 235 36Z" fill="white"/>
    </g>
  </svg>`;
  const rows = info.items.map(({question, answer}, i) =>
    `<details>
      <summary><span class="oth-ordinal" aria-hidden="true">${String(i + 1).padStart(2,'0')}</span><span>${esc(question)}</span><span class="oth-expand" aria-hidden="true">${icon('chevron-down',17)}</span></summary>
      <p>${guideCopy(answer)}</p>
    </details>`).join('');
  return `<section class="fieldnotes oth-help" aria-labelledby="oth-help-title">
    <div class="oth-intro">
      ${label('book-open', 'Quick guide')}
      <h2 id="oth-help-title">${heading(esc(info.title))}</h2>
      <p>${esc(info.text)}</p>
      ${book}
    </div>
    <div class="faq">${rows}</div>
  </section>
  <div class="related oth-next-guide">${icon('book-open', 18)}<span>Related guide</span>${a('/developers/' + entry[0], entry[1], 'arrow-up-right', 'textlink')}</div>`;
}
function consoleView() {
  return `<section class="tryit"><h3>${icon('terminal', 17)} Try a local read</h3><p>Query this node without a wallet. No transaction is sent.</p>
 <form data-op="read">${select('endpoint', 'GET', [
   ['status', '/api/status'],
   ['testnet/status', '/api/testnet/status'],
   ['testnet/providers', '/api/testnet/providers'],
   ['network','/api/network'],
   ['assets','/api/assets'],
   ['portfolio/'+requireState().treasury,'/api/portfolio/… (Treasury)'],
   ['tokens?sort=new','/api/tokens?sort=new'],
   ['tokens?sort=popular','/api/tokens?sort=popular'],
   ['publications','/api/publications'],
   ['openapi.json','/api/openapi.json'],
   ['block/' + requireState().height, '/api/block/' + requireState().height],
   ['account/' + requireState().treasury, '/api/account/… (Treasury)'],
 ])}${submit('Run query', 'play')}</form><div class="response" aria-live="polite"></div></section>`;
}
function devPage() {
  const slug = location.pathname.split('/')[2] || 'start',
    idx = library.findIndex((v) => v.slug === slug),
    article = library[idx];
  if (!article)
    return empty(
      'book-open',
      'Article not found',
      a('/developers', 'Open guides', 'book-open', 'textlink'),
    );
  const totals = library.reduce((n, g) => n + g.sections.filter((s) => "code" in s && s.code).length, 0);
  const hero = head(
    'Documentation · v0.11',
    'Developer hub',
    `${library.length} guides · ${totals} code examples · API & SDK`,
    `<div class="actions">${a('/contracts', actionTitle('Contract studio','Contracts'), 'code-xml', 'btn primary')}${a('/developers/api-read', actionTitle('API reference','API docs'), 'arrow-up-right')}${a('/api/openapi.json',actionTitle('OpenAPI JSON','OpenAPI'),'code-xml','btn compact')}</div>`,
  );
  const faceted = `<label class="docsearch">${icon('search', 17)}<input type="search" id="findguide" placeholder="Search docs" aria-label="Search documentation" autocomplete="off" spellcheck="false"></label><div id="results">${documentLinks('', slug)}</div>`;
  const guideTools=slug==='continuity'?
    [['/network?net=testnet','Testnet status'],['/wallet?net=testnet','Test wallet'],['/payments/batch?net=testnet','Batch payout']]:
    slug==='node-roles'?[['/network','Validator storage'],['/decisions','Service grants'],['/downloads?platform=Developers','Node downloads']]:
    slug==='start'?[['/developers/continuity','Testnet guide'],['/developers/node-roles','Node operators']]:[];
  const pageNav = `<div class="booknav">${idx > 0 ? a('/developers/' + library[idx - 1].slug, '← ' + esc(library[idx - 1].title), '', 'textlink') : ''}${idx < library.length - 1 ? a('/developers/' + library[idx + 1].slug, esc(library[idx + 1].title) + ' →', '', 'textlink') : a('/developers', 'Back to start ↑', '', 'textlink')}</div>`;
  return (
    hero +
    `<div class="docs"><aside class="docmenu panel">${btn('guideToggle', 'Browse all ' + library.length + ' guides', 'menu', 'btn docToggle', 'aria-expanded="false"')}<div class="docindex">${faceted}</div></aside><article class="article panel">${label(groupIcons[article.group] || 'book-open', esc(article.group))}<h2>${heading(esc(article.title))}</h2><p class="doc-lead">${guideCopy(article.intro)}</p>${guideTools.length?'<div class="ct-more">'+guideTools.map(([href,t])=>a(href,t,'arrow-up-right','textlink')).join('')+'</div>':''}<nav class="chapters">${article.sections.map((v, i) => btn('jump', esc(v.title), 'chevron-right', 'textlink', `data-section="${i}"`)).join('')}</nav>${['start', 'api-read','catalog','continuity'].includes(slug) ? consoleView() : ''}${article.sections.map(guideSection).join('')}${pageNav}</article></div>`
  );
}
function faucetPage() {
  return (
    head('Test funds', 'Faucet', 'Transfer 1,000 local OTH from the development treasury.') +
    `<div class="split">${panel('droplet', 'Request test coins', form('faucet', to().replace('<input', `<input value="${esc(me())}"`), 'Request 1,000 OTH', 'Test coins have no market value.'))}${panel('coins', 'Treasury', kv('Balance', money(requireState().accounts[requireState().treasury].balance) + ' OTH') + kv('Address', linkAcct(requireState().treasury)) + kv('Total issued', money(requireState().issued)+' OTH') + a('/wallet', 'Open wallet', 'arrow-right', 'textlink'))}</div>`
  );
}
function proofWorker(mode:string,input:unknown,file?:Blob|null){
  if(mode!=='verify')ensureWallet();
  const signer=wallet;
  return new Promise((resolve,reject)=>{
    const worker=new Worker('/proof-worker.js',{type:'module'});
    const stop=()=>finish('Wallet locked. Signing canceled.');
    const finish=(error:string,result?:unknown)=>{
      activeProofs.delete(stop);
      clearTimeout(timer);worker.terminate();
      if(error)reject(Error(error));else resolve(result);
    };
    const timer=setTimeout(()=>finish('Signature check timed out.'),60000);
    worker.onerror=()=>finish('Proof worker failed.');
    worker.onmessage=({data})=>finish(mode!=='verify'&&signer!==wallet?'Wallet changed.':data.error,data.value);
    if(mode!=='verify')activeProofs.add(stop);
    try{worker.postMessage({mode,input,file,wallet:mode==='verify'?null:signer,context:{origin:location.origin,network:requireState().network}})}
    catch{finish('Could not start the proof worker.')}
  });
}
function requireState(){
  if(!state)throw Error('Network state unavailable. Reload to reconnect.');
  return state;
}
function studioContext(){
  return {state:requireState(),wallet,invoice,me:me(),icon,a,btn,head,panel,kv,mini,tabs,empty,esc,cut,copied,when,notify,fail,
    review,ensureWallet,downloadJson,rpc,nav,linkAcct,validAddress,unit:1000000,units,money,
    signProof:(input: unknown)=>proofWorker('sign',input) as Promise<M.Proof>,verifyProof:(packet:unknown,file?:Blob|null)=>proofWorker('verify',packet,file) as Promise<{verified:boolean;address:string}>};
}
let updateDesk: ReturnType<typeof mountDesk>|null,updateCommerce: ReturnType<typeof mountCommerce>|null,updateMining: ReturnType<typeof mountMining>|null,updateAssets: ReturnType<typeof mountAssetControls>|null;
let landingPending=false;
async function refreshLanding(){
  if(landingPending||document.hidden||!main.querySelector('.ln-home'))return;
  landingPending=true;
  try{
    const {status,providers}=await rpc('testnet/summary',null,AbortSignal.timeout(12000));
    updateLandingNetwork(status,providers);
    if(!route())refreshMesh(status?.connected?{status,providers}:null);
  }catch{updateLandingNetwork(null,null);if(!route())refreshMesh(null)}
  finally{landingPending=false}
}
function operatorLinks(){
  const path=location.pathname;
  const tools: Record<string,string[][]>={
    '/network':[['/network?net=testnet','Seven validators'],['/developers/node-roles','Run a node'],['/decisions','Service grants']],
    '/operations':[['/network?net=testnet','Outage rehearsal'],['/developers/node-roles','Node roles'],['/decisions','Service grants']],
    '/operations/release':[['/developers/node-roles','Review source'],['/downloads?platform=Verification','Signed files']],
    '/suite':[['/network?net=testnet','Seven validators'],['/wallet?net=testnet','Testnet wallet'],['/developers/node-roles','Run a node']],
    '/ecosystem':[['/network?net=testnet','Testnet'],['/wallet?net=testnet','Test wallet'],['/explorer?net=testnet','Test explorer'],['/developers/node-roles','Host an explorer']],
    '/mining':[['/developers/node-roles','Host a pool'],['/decisions','Pool grants']],
    '/governance':[['/decisions','Fund a service'],['/developers/node-roles','Operator rewards']],
    '/staking':[['/network?net=testnet','Testnet quorum'],['/developers/node-roles','Validator enrollment']],
    '/payments':[['/payments/batch?net=testnet','Testnet payouts'],['/developers/continuity','Batch payment guide']],
    '/decisions':[['/developers/node-roles','Service evidence'],['/proposals','Stake voting']],
    '/community':[['/developers/node-roles','Host a mirror'],['/network?net=testnet','Testnet status']],
    '/lab/progress':[['/network?net=testnet','Shutdown rehearsal'],['/developers/continuity','Testnet guide']],
    '/roadmap':[['/network?net=testnet','Local pilot'],['/developers/node-roles','Operator roles']]
  };
  const rows=tools[path];
  return rows?'<div class="ct-more">'+rows.map(([url,t])=>a(url,t,'arrow-up-right','textlink')).join('')+'</div>':'';
}
function render() {
  clearNotes();
  stopSafe();
  stopMining();
  const pilot=!!state&&!state.readOnly&&isPilot();
  leavePilot(pilot);
  if (!state) return;
  if(pilot&&wallet)lock();
  shell();
  if(pilot){
    updateDesk=updateCommerce=updateMining=updateAssets=null;
    main.innerHTML='<div class="wrap inner">'+pilotView(head)+'</div>';
    if(route()==='network'){
      pilotSummary=null;
      main.querySelector('.ct-metrics')?.insertAdjacentHTML('afterend',meshSummary());
    }
    mountPilot({root:main.querySelector('[data-pilot-root]')!,rpc,nav,mesh:refreshMesh});
    initMotion();
    return;
  }
  const views: Record<string,()=>string> = {
    ...Object.fromEntries(['suite','certificates','names','notes','connect','proposals'].map(key=>[key,()=>suitePage(key,studioContext())])),
    ...Object.fromEntries(['orderbook','liquidity','decisions','checkout'].map(key=>[key,()=>deskPage(key,studioContext())])),
    downloads:()=>downloadsPage(studioContext()),
    commerce:()=>commercePage(studioContext()),
    learn: learnPage,
    lab: labPage,
    '': home,
    wallet: walletPage,
    explorer,
    network: netPage,
    staking: stakingStudio,
    launchpad,
    merchant: merchantPage,
    handoff,
    multisig: vaultsPage,
    keys: rotatePage,
    sponsors: sponsorPage,
    roadmap: roadmapPage,
    operations: () => operationsView({ head, state:requireState(), panel, icon, tabs, a, kv, num, evidence, btn, esc }),
    community: () => communityPage({ head, icon }),
    mining: () =>
      miningView({ head, state:requireState(), from: me(), wallet: !!wallet, panel, a, kv, money, copied, icon }),
    tokens: ()=>location.pathname==='/tokens/controls'?assetControls(studioContext()):tokenPage(),
    media: ()=>mediaPage(studioContext()),
    swap: exchangePage,
    governance: govPage,
    agents: agentPage,
    security: securityPage,
    payments: paymentPage,
    contracts: contractPage,
    developers: devPage,
    faucet: faucetPage,
    ecosystem: () =>
      head('Local applications', 'Ecosystem', 'One wallet for every app on the Orethium devnet.') +
      '<div class="suite-callout">'+a('/suite','Network pulse & new tools','arrow-up-right','btn primary')+a('/downloads','Downloads','download','btn compact')+'</div>'+cards(modules),
  };
  const name = route(),
    view = Object.hasOwn(views, name)
      ? views[name]
      : () => empty('compass', 'Page not found', a('/', 'Go home', 'arrow-right', 'textlink'));
  main.innerHTML = `<div class="wrap ${name ? 'inner' : 'overview'}">${view()}${contextHelp(name)}</div>`;
  if(!state.readOnly){
    const header=main.querySelector('.ex-header');
    header?.insertAdjacentHTML('afterend',networkPicker(false)+operatorLinks());
    const history=main.querySelector('[data-history]');
    if(history)mountPilot({root:history,rpc,nav,devnet:true});
    if(['/operations/speed','/lab'].includes(location.pathname))header?.insertAdjacentHTML('afterend',landingNetwork());
    refreshLanding();
  }
  const more:Record<string,[string,string]>={
    mining:['/downloads','Download miners'],wallet:['/downloads','Download apps'],developers:['/downloads?platform=Developers','SDKs & source'],suite:['/downloads','Download center'],
    explorer:['/suite','Network pulse'],governance:['/proposals','Protocol council'],media:['/certificates','Verify a file'],
    merchant:['/connect','Request payment'],payments:['/commerce','Streams & milestones'],swap:['/commerce?tab=swap','Token routes'],
    'tokens/controls':['/commerce','Vest tokens'],staking:['/proposals','Vote with stake'],keys:['/security/shield','Standby recovery']
  };
  const path=location.pathname.slice(1);
  if(!state.readOnly&&Object.hasOwn(more,path)){
    const target=main.querySelector('.ex-header');
    if(target&& !main.querySelector('a[href="'+more[path][0]+'"]'))target.insertAdjacentHTML('afterend','<div class="suite-callout">'+a(...more[path],'arrow-up-right','btn compact')+'</div>');
  }
  const extra:Record<string,[string,string]>={swap:['/orderbook','Order book'],proposals:['/decisions','Council actions'],merchant:['/checkout','Point of sale'],commerce:['/liquidity','Liquidity positions']};
  if(!state.readOnly&&Object.hasOwn(extra,path)){
    const bar=main.querySelector('.suite-callout')||main.querySelector('.ex-header');
    if(bar)bar.insertAdjacentHTML('beforeend',a(...extra[path],'arrow-up-right','btn compact'));
  }
  initMotion();
  mountStudio();
  if(location.pathname==='/security/sign-in'){
    const signer=wallet;
    mountIdentity({...studioContext(),login:(challenge: unknown)=>proofWorker('login',challenge),live:()=>wallet===signer});
  }
  updateDesk=main.querySelector('.trade11')?mountDesk(studioContext(),name):null;
  if(name==='downloads')mountDownloads(studioContext());
  updateCommerce=name==='commerce'?mountCommerce(studioContext()):null;
  if(location.pathname==='/security/shield')mountShield({...studioContext(),refreshView:()=>render()});
  if(main.querySelector('.suite10'))mountSuite({...studioContext(),currentState:requireState});
  if(name==='media')mountMedia(studioContext());
  updateAssets=location.pathname==='/tokens/controls'?mountAssetControls(studioContext()):null;
  if(name==='explorer'){
    if(state.readOnly)for(const el of main.querySelectorAll<HTMLAnchorElement>('a[href]')){
      if(el.origin===location.origin&&!/^\/(?:explorer(?:\/|$)|api\/)/.test(el.pathname))el.remove();
    }
    mountExplorer({nav,notify,rpc});
  }
  if(!name)mountBuilder(esc);
  if(location.pathname==='/payments/batch')mountPayouts({units,from:me(),money});
  if(location.pathname==='/security/safe')mountSafe({state,from:me(),signer:wallet?.address,live:()=>({state:requireState(),from:me(),signer:wallet?.address}),rpc,units,validAddress,downloadJson,popup,modal,review,money,copied,kv,icon,notify});
  if(location.pathname==='/security/agility')mountAgility({state,downloadJson,rpc});
  if (name === 'operations')
    mountOperations({ rpc, notify, fail, downloadJson, popup, btn, modal, esc, evidence });
  updateMining=name==='mining'
    ?mountMining({ beginMining, state, from: me(), wallet: !!wallet, review, qr, rpc, downloadJson, fail, icon, a, money, kv })
    :null;
  if (name === 'community')
    mountCommunity({ rpc, notify, fail, downloadJson, esc, icon }).catch(fail);
  if (name === 'merchant' && validAddress(me())) merchantList(me()).catch(fail);
}
function units(value: unknown, zero = false) {
  const s = String(value).trim();
  if (!/^\d{1,10}(\.\d{1,6})?$/.test(s))
    throw Error('Enter a valid amount with at most six decimal places.');
  const [a, b = ''] = s.split('.'),
    n = Number(a) * 1e6 + Number(b.padEnd(6, '0'));
  if (!Number.isSafeInteger(n) || (!n && !zero)) throw Error('Enter a positive amount.');
  return n;
}
function ensureWallet() {
  if (!wallet) throw Error('Open and unlock your wallet first.');
}
function review(draft: M.Draft) {
  const action=draft as M.Action;
  ensureWallet();
  if (action.to !== undefined && !validAddress(action.to))
    throw Error('Check the recipient address and its capitalization.');
  if (action.guardians?.some((x) => !validAddress(x)))
    throw Error('Check guardian addresses and capitalization.');
  if(action.guardians){
    const signers=[me(),...action.guardians].map(addr=>requireState().accounts[addr]?.controller??addr);
    if(new Set(signers).size!==signers.length)throw Error('Choose independent guardian keys, separate from one another and your own signing key.');
  }
  pending = { action:structuredClone(action), from: me(), nonce: account().nonce + 1, tip:requireState().blocks.at(-1)!.hash };
  const recipient=action.to;
  const direct=['fundService','fundProposal','transfer','requestPay','sendName','shieldSend','fundStream','fundMilestone','createEscrow'].includes(action.type)&&(!action.symbol||action.symbol==='OTH');
  const previous=recipient&&myTx().some(t=>t.from===me()&&t.action.to===recipient&&['transfer','sendToken','sendName','requestPay'].includes(t.action.type));
  const permission=['grant','approveToken','sponsor','rotate','shieldNominate','offerName','guardians','proposePayment'].includes(action.type);
  const notice=permission?'Changes authority or grants approval. Check every address and limit.':
    recipient&&!previous?'New destination in direct payment history. Verify the full address through a trusted channel.':'';
  const impact=direct?kv('Liquid OTH after debit',money(account().balance-action.amount)+' OTH'):'';

  popup(
    'Review transaction',
    kv('Network', 'Local · Test only') +
      kv('Sign from', copied(me(), 0)) + kv('Protection',signatureLabel(wallet)) +
      actionDetails(action) + shieldDetails(action,studioContext()) + impact +
      (notice?'<p class="hint instruction">'+icon('triangle-alert',18)+'<span>'+notice+'</span></p>':'') +
      (action.type==='burnToken'?'<p class="hint">Burning destroys these units permanently. No OTH is burned.</p>':'') +
      (['claimEscrow','refundEscrow'].includes(action.type)?kv('Settlement',money(requireState().escrows[action.id].amount)+' OTH')+kv('Credit to',copied(me(),0)):'')+
      (action.type === 'mine' ? kv('Estimated reward', money(requireState().emission.reward)+' OTH')+'<p class="hint">The final reward depends on block time and earlier claims.</p>' : '') +
      (action.type === 'swap' ? kv('Pool fee', '0.30% of pool input')+feeLine(requireState().pools[action.symbol],swapEstimate(requireState().pools[action.symbol],action.side,action.amount,0))+policyView(requireState().tokens[action.symbol],true)+(action.side==='sell'?'<p class="hint">The creator fee is estimated from the current pool. Your minimum applies after fees.</p>':'') : '') +
      kv(
        'Network fee',
        action.type === 'relay' ? money(requireState().economy.fee) + ' OTH · Sponsor pays' : '0 OTH',
      ) +
      `<div class="actions">${btn('confirm', 'Sign and submit', 'fingerprint', 'btn primary')}${btn('close', 'Cancel')}</div>`,
  );
}
// Session lifetime is limited to the visible mining screen. The signing
// worker receives a copy of the unlocked key once. It never accepts transfers.
function beginMining(from: string){
  ensureWallet();
  if(miningSession || from!==me() || document.hidden || route()!=='mining' || modal.open || !online)
    throw Error('Check the selected account and network before starting.');
  if(hybridNetwork() && ![3,4].includes(wallet!.algorithm??0))
    throw Error('Unlock a hybrid wallet for this network.');
  const signer=wallet!.address, network=requireState().network, genesis=requireState().blocks[0].hash;
  const worker=new Worker('/sign-worker.js',{type:'module'});
  const controller=new AbortController();
  const session={from,claim,close,signal:controller.signal};
  function close(){
    if(miningSession!==session)return;
    miningSession=undefined;
    controller.abort();
    worker.terminate();
    if(!wallet)queueMicrotask(()=>{if(state&&!wallet&&route()==='mining'&&document.querySelector('.minewrap[data-active="false"]'))render()});
  }
  function alive(){
    controller.signal.throwIfAborted();
    if(!state||document.hidden||route()!=='mining'||modal.open||state.network!==network||
       state.blocks[0].hash!==genesis||(state.accounts[from]?.controller??from)!==signer)
      throw Error('Mining stopped. Check the wallet, controller and network.');
  }
  function signProof(nonce:number,epoch:number,solution:number,signal:AbortSignal):Promise<M.Claim>{
    return new Promise((resolve,reject)=>{
      const finish=(tx: M.Claim|null,error?: string)=>{
        worker.onmessage=worker.onerror=null;
        signal.removeEventListener('abort',aborted);
        if(error||!tx)reject(Error(error||'Missing mining signature.'));
        else resolve(tx);
      };
      const aborted=()=>finish(null,'Claim signing stopped.');
      signal.throwIfAborted();
      signal.addEventListener('abort',aborted,{once:true});
      worker.onerror=()=>finish(null,'Cannot open the local signer.');
      worker.onmessage=({data})=>finish(data.tx,data.error);
      worker.postMessage({nonce,epoch,solution});
    });
  }
  async function refreshState(signal: AbortSignal,through=0){
    // A WebSocket hint can supersede the in-flight /state read after
    // submission. Reconcile the certified height using reads only. Never
    // resubmit a mined proof or report a reward from an older snapshot.
    for(let attempt=0;attempt<3;attempt++){
      await reload(signal);
      alive();
      if(requireState().height>=through)break;
    }
    if(requireState().height<through)throw Error('Waiting for the certified mining block.');
    refreshPanels();
    shell();
  }
  async function claim(job: M.Job,solution: number,onSubmit: (id:string)=>void){
    alive();
    if(job.network!==network||job.from!==from||!await checkProof(job,solution))
      throw Error('The returned work does not match your mining job.');
    const signal=AbortSignal.any([controller.signal,AbortSignal.timeout(120000)]);
    const matches=()=>state && (state.accounts[from]?.nonce??0)+1===job.nonce &&
      state.economy.epoch===job.epoch && (state.difficulty?.bits??18)===(job.networkBits??18);
    const status=await rpc('status',null,signal);
    if(status.network!==network)throw Error('The mining network changed.');
    if(status.tip!==requireState().blocks.at(-1)!.hash || !matches() || !status.emission?.canMine){
      await refreshState(signal);
      return null;
    }
    const startTip=status.tip;
    try{await checkCurrentCertificate(signal)}
    catch(e){
      if(state&&startTip!==state.blocks.at(-1)!.hash)return null;
      throw e;
    }
    alive();
    const tx=await signProof(job.nonce,job.epoch,solution,signal);
    alive();
    if(!matches())return null;
    if(tx.from!==from||tx.nonce!==job.nonce||tx.action?.type!=='mine'||
       tx.action.epoch!==job.epoch||tx.action.network!==network||tx.action.solution!==solution||
       !/^[0-9A-F]{64}$/.test(tx.id))throw Error('The signed claim does not match the proof.');
    const txs=[tx];
    try{await rpc('simulate',{txs},signal)}
    catch(e){
      if(e instanceof Error && "status" in e && e.status===400){
        await refreshState(signal);
        if(!matches()||!requireState().emission.canMine)return null;
      }
      throw e;
    }
    alive();
    signal.throwIfAborted();
    if(!matches()||!verifyContinuity(requireState()))return null;
    const anchor={network,genesis,tip:requireState().blocks.at(-1)!.hash,height:requireState().height,hybrid:hybridNetwork()};
    const before=requireState().accounts[from]?.mined??0;
    // Stop aborts any work before dispatch. Never repeat an uncertain write.
    // Once sent, finish checking the specific receipt even if Stop is pressed.
    onSubmit(tx.id);
    const timeout=AbortSignal.timeout(90000);
    try{
      const ack=await rpc('submit',{txs},timeout);
      const block=await certifiedResult(ack,{txs},anchor,timeout);
      if(controller.signal.aborted)return null;
      await refreshState(timeout,block.height);
      if(requireState().blocks[block.height]?.hash!==block.hash)throw Error('Missing certified history.');
      const after=requireState().accounts[from];
      if(!after||after.nonce!==tx.nonce||!Number.isSafeInteger(after.mined)||after.mined===undefined||after.mined<=before)
        throw Error('Check the updated mining balance.');
      return {id:tx.id,amount:after.mined-before};
    }catch(error){
      if(controller.signal.aborted)return null;
      if(error instanceof Error && "status" in error && error.status===400 && /budget exhausted|nonce|epoch expired|invalid mining proof/i.test(error.message)){
        await refreshState(timeout);
        if(!matches()||!requireState().emission.canMine)return null;
      }
      throw Object.assign(Error('Check the claim in Explorer before starting again.'),{claimId:tx.id});
    }
  }
  try{worker.postMessage({mineNetwork:network,from,wallet})}
  catch(e){worker.terminate();throw e}
  miningSession=session;
  return session;
}

// The write response contains IDs, not a quorum certificate. Read the full
// block and check the signatures against the locally pinned committee.
async function certifiedResult(ack: M.Block,expected: {txs?:M.Tx[];to?:string},anchor: M.Anchor,signal?: AbortSignal){
  const mismatch=()=>Error('Could not verify the finalized block for this request.');
  if(!Number.isSafeInteger(ack?.height)||ack.height<=anchor.height||
     !/^[a-f0-9]{64}$/.test(ack.hash)||!Array.isArray(ack.txs))throw mismatch();
  const [committee,block]:[Parameters<typeof verifyTip>[0],M.SignedBlock]=await Promise.all([
    rpc('committee',null,signal),rpc('block/'+ack.height,null,signal)
  ]);
  const pin=JSON.parse(localStorage.getItem(checkpointKey)??'null');
  if(!pin||pin.genesis!==anchor.genesis||pin.network!==anchor.network||
     committee.genesis?.network!==anchor.network||block?.height!==ack.height||
     (block.height===anchor.height+1&&block.prevHash!==anchor.tip)||
     !Array.isArray(block.txs)||block.txs.length!==ack.txs.length||
     block.txs.some((tx,i)=>tx.id!==ack.txs[i]?.id||tx.action?.network!==anchor.network))throw mismatch();
  const verified=verifyTip(committee,block,anchor.genesis,ack.hash);
  if(verified.hybrid!==anchor.hybrid)throw mismatch();
  if(expected.txs){
    if(block.txs.length!==expected.txs.length||expected.txs.some((signed,i)=>{
      const tx=block.txs[i];
      return tx.id!==signed.id||tx.from!==signed.from||tx.nonce!==signed.nonce||tx.signature!==signed.signature;
    }))throw mismatch();
  }else if(expected.to){
    const [tx]=block.txs;
    if(block.txs.length!==1||tx.from!==committee.genesis.treasury||tx.action.type!=='transfer'||
       tx.action.to!==expected.to||tx.action.amount!==1000*1000000)throw mismatch();
  }else if(block.txs.length)throw mismatch();
  return block;
}
// Once dispatch starts, cancellation cannot guarantee that no debit occurred.
// Preserve the original signed IDs, including after a failed certificate read.
async function submitReviewed(txs: M.Tx[],operation='submit',to?:string){
  const anchor={network:requireState().network,genesis:requireState().blocks[0].hash,tip:requireState().blocks.at(-1)!.hash,
    height:requireState().height,hybrid:hybridNetwork()};
  const expected=operation==='submit'?{txs}:operation==='faucet'?{to}:{};
  const signal=AbortSignal.timeout(90000);
  if(modal.open)popup('Checking settlement','<p role="status">Request sent. Waiting for a signed block. Do not submit again.</p>');
  let block;
  try {
    const ack=await rpc(operation,expected,signal);
    block=await certifiedResult(ack,expected,anchor,signal);
  } catch(error) {
    pending=null;
    waitingForUpdate=true;
    if(!state)return;
    popup('Check submission status',
      '<p role="alert">No verified receipt was received. Check the explorer before trying again.</p>'+
      '<p class="hint">'+esc((error instanceof Error ? error.message : String(error)))+'</p>'+
      (txs.length?'':a('/explorer','Check the explorer','arrow-up-right','textlink'))+
      txs.map((tx,i)=>kv('Transaction '+(i+1),copied(tx.id,10))+
        a('/explorer/tx/'+tx.id,'Check transaction '+(i+1),'arrow-up-right','textlink')).join('')+
      '<div class="actions">'+btn('close','Close','check','btn primary')+'</div>');
    return;
  }
  return receipt(block);
}
async function receipt(b: M.SignedBlock) {
  if(b.txs[0]?.action.type==='createToken')clearStudio(b.txs.length>1?'launch':'createToken');
  pending = null;
  // The node has already committed this block. An interrupted follow-up read
  // must never leave a sign-and-submit dialog suggesting another payment.
  let stale=false;
  try{await reload()}catch{
    stale=true;
    online=false;
    waitingForUpdate=true;
  }
  if(!state)return;
  if(stale)refreshWalletView();
  else render();
  modal.close();
  const tx = b.txs[0];
  const payouts=tx?.action.type==='multiTransfer'?tx.action.payments:
    b.txs.length>1&&b.txs.every(t=>t.action.type==='transfer'&&t.from===tx.from)?b.txs.map(t=>t.action):null;
  popup(
    'Finalized',
    (stale?'<p role="alert">Payment history is catching up. This block finalized. Do not submit again.</p>':'')+
    `<div class="done">${icon('circle-check', 34)}<b>Block #${b.height}</b></div>${tx ? kv('Action', pretty(tx.action.type)) + kv(b.txs.length>1?'First transaction ID':'Transaction ID', copied(tx.id)) : ''}${b.txs.length>1?kv('Transactions finalized',b.txs.length):''}${kv('Validator votes', b.votes.length + ' / 4')}${payouts?payoutDetails(payouts,{kv,money,copied}):''}${tx?.action.type==='publish'?a('/media/'+tx.id,'Open publication','arrow-up-right','textlink'):''}${tx?.action.type==='createToken'?a('/tokens?asset='+tx.action.symbol,'View token','arrow-up-right','textlink'):''}<div class="actions">${btn('close', 'Done', 'check', 'btn primary')}${a('/explorer/' + (tx&&!(payouts&&b.txs.length>1) ? 'tx/' + tx.id : 'block/' + b.height), 'View record', 'arrow-up-right')}</div>`,
  );
}
async function action(b: HTMLElement) {
  const { do: k, id, mode } = b.dataset;
  if(!k)return;
  if(k==='verifyTip'){
    const report=await checkCurrentCertificate();
    return popup('Certificate checked',
      '<div class="done">'+icon('shield-check',32)+'<b>'+(report.votes?report.signatures+' valid signatures':'Genesis verified')+'</b></div>'+
      kv('Block','#'+requireState().height)+kv('Validator votes',report.votes+' / 4')+kv('Per vote',committeeLabel())+
      kv('Block hash',copied(requireState().blocks.at(-1)!.hash,12))+
      '<p class="hint">Your browser checked the committee against the saved genesis and verified this block. Genesis has no votes. Complete state replay is available in the offline tools.</p>'+
      '<div class="actions">'+btn('close','Done','check','btn primary')+'</div>');
  }
  if (k === 'epoch') {
    const n = requireState().economy.epochLength - (requireState().height % requireState().economy.epochLength);
    return popup(
      'Advance epoch',
      `<p>Request ${n} empty blocks on the local mesh. This advances stake activation and reward accounting for all accounts. A partial sequence can finalize if a validator stops.</p><div class="actions">${btn('mineEpoch', 'Propose ' + n + ' blocks', 'box', 'btn primary', `data-count="${n}"`)}${btn('close', 'Cancel')}</div>`,
    );
  }
  if (k === 'mineEpoch') {
    const n = Number(b.dataset.count);
    if (n !== requireState().economy.epochLength - (requireState().height % requireState().economy.epochLength))
      throw Error('Epoch changed. Try again.');
    for (let i = 0; i < n; i++) {
      b.textContent = 'Block ' + (i + 1) + ' / ' + n;
      const current = await rpc('status');
      if (current.epoch !== requireState().economy.epoch) break;
      await rpc('checkpoint', {});
    }
    await reload();
    modal.close();
    render();
    notify('Epoch ' + requireState().economy.epoch + ' finalized.');
    return;
  }
  if (k === 'submitPacket') {
    if (!signedHandoff) throw Error('Repeat the signature check.');
    const tx = signedHandoff;
    signedHandoff = null;
    return submitReviewed([tx]);
  }
  if (k === 'downloadRequest') return downloadJson('Orethium-request.json', requestHandoff);
  if (k === 'merchantRefresh') return merchantList(b.dataset.to!);
  if (k === 'exportOrders') return downloadJson('Orethium-receipts.json', invoices);
  if (k === 'checkoutQR') {
    const original=invoices.find(row=>row.id===b.dataset.order);
    if(!original)throw Error('Refresh the merchant history to reopen this invoice.');
    const [fresh]=await rpc('gateway?id='+original.id+'&recipient='+original.recipient);
    if(!fresh||fresh.units!==original.units||fresh.memo!==original.memo)throw Error('Invoice changed. Refresh the merchant history.');
    if(fresh.status!=='open')return notify('This order was already paid.');
    return invoice(fresh);
  }
  if (k === 'claimRewards' || k === 'cancelRotation') return review({ type: k });
  if (['approvePayment', 'cancelPayment', 'revokeSponsor'].includes(k)) return review({ type: k, id });
  if(k==='escrowRefresh'){await reload();render();return}
  if(k==='claimEscrow'||k==='refundEscrow'){
    const e=requireState().escrows?.[id!];if(!e)throw Error('Unknown lock');
    return review({type:k,id})
  }
  if (k === 'close') return modal.close();
  if (k === 'search') {
    popup(
      isPilot()?'Search testnet':'Search the network',
      form(
        'search',
        field(
          'value',
          isPilot()?'Address, block height or transaction ID':'Address, token ticker, block or transaction',
          'OTH…, #1 or TX ID',
          'search',
          'autocapitalize="off" spellcheck="false"',
        ),
        'Search',
      ),
    );
    modal.querySelector('input')?.focus();
    return;
  }
  if (k === 'guideToggle') {
    b.setAttribute('aria-expanded', String($('.docindex').classList.toggle('expanded')));
    return;
  }
  if (k === 'jump') {
    document.getElementById('section-' + b.dataset.section)?.scrollIntoView();
    return;
  }
  if (k === 'copycode') {
    const source = b.closest('.example,.build-code')!.querySelector('code')!.textContent;
    await navigator.clipboard.writeText(source);
    b.innerHTML=icon('check',15)+'Copied';
    setTimeout(() => {
      b.innerHTML=icon('copy',15)+'Copy';
    }, 1500);
    return;
  }
  if (k === 'feed') {
    homeTab = b.dataset.tab!;
    $('.feed').outerHTML = feed();
    return;
  }
  if (k === 'copy') {
    await navigator.clipboard.writeText(b.dataset.value!);
    b.classList.add('copied');
    b.innerHTML = icon('check', 17);
    setTimeout(() => {
      b.classList.remove('copied');
      b.innerHTML = icon('copy', 17);
    }, 1300);
    return;
  }
  if (k === 'menu') {
    b.setAttribute('aria-expanded', String($('.mobile').classList.toggle('shown')));
    return;
  }
  if(k==='saveSnapshot')return;
  if(walletPanel.start(k,{wallet,active}))return;
  if(k==='walletSendToken'){
    ensureWallet();
    const sym=b.dataset.symbol;
    if(!sym)throw Error('Choose a token.');
    const token=Object.hasOwn(requireState().tokens,sym)?requireState().tokens[sym]:undefined;
    if(!token?.balances?.[me()])throw Error('Token balance unavailable.');
    return popup('Send token',form('sendToken',select('symbol','Asset',[[sym,sym]])+to()+amt('Token amount'),
      'Review transfer','Available balance · '+money(token.balances[me()])+' '+esc(sym)));
  }
  if (k === 'create')
    return popup(
      'Create wallet',
      (fastNetwork()?'<div class="wo-grid">'+btn('words','Use recovery words','key-round')+'</div>':'')+
      form(
        'create',
        select('algorithm', 'Signature protection', [
          ...(fastNetwork()?[
          ['4','Hybrid · ML-DSA-65 + SLH-DSA-192f'],
          ['3','Hybrid · ML-DSA-65 + SLH-DSA-128s']
          ]:[
          ['3','Hybrid · ML-DSA + SLH-DSA'],
          ['1','ML-DSA-65 only'],
          ['2','SLH-DSA-SHA2-128s only']]),
        ])+
        '<p class="hint">Both signatures are mandatory on the new network. Use a hybrid address to receive funds. The 192f profile signs faster with larger signatures. Keep your encrypted backup safe.</p>'+
        field(
          'password',
          'Password',
          'At least 10 characters',
          'password',
          'minlength="10" autocomplete="new-password"',
        ) +
          field(
            'repeat',
            'Confirm password',
            'Repeat password',
            'password',
            'autocomplete="new-password"',
          ),
        'Create wallet',
        'This form saves an encrypted key without recovery words. Download a backup and store its password separately.',
      ),
    );
  if (k === 'restore')
    return popup(
      'Import backup',
      form(
        'restore',
        field('file', 'Encrypted backup', '', 'file', 'accept=".json"') +
          field('password', 'Password', 'Backup password', 'password', 'autocomplete="off"'),
        'Import wallet',
        'This updates the saved backup for its matching address. Other addresses are unchanged.',
      ),
    );
  if (k === 'lock') {
    lock();
    render();
    return;
  }
  if (k === 'validator') {
    const v = await rpc('validator', { mode, id: Number(id) });
    requireState().validators = v;
    render();
    notify('Validator ' + id + ' ' + (mode === 'start' ? 'online' : 'stopped'));
    return;
  }
  if (k === 'checkpoint') return submitReviewed([],'checkpoint');
  if (k === 'vote') return review({ type: 'vote', id, yes: b.dataset.yes === 'true' });
  if (k === 'revoke') return review({ type: 'revoke', id });
  if (k === 'cancelRecovery') return review({ type: 'cancelRecovery' });
  if (k === 'payrequest') {
    const q = new URLSearchParams(location.search);
    if(['network','to','amount','memo'].some(name=>q.getAll(name).length>1))
      throw Error('The payment link contains duplicate fields. Ask for a new link.');
    if (q.get('network') !== requireState().network)
      throw Error('Request is missing the current network ID. Ask for a new invoice.');
    const memo=q.get('memo')||'',amount=units(q.get('amount')),to=q.get('to');
    if(!to||!validAddress(to))throw Error('Invalid recipient.');
    if(amount>requireState().supply)throw Error('Amount exceeds the OTH supply cap.');
    if(memo&&paymentIndex(to)(amount,memo))throw Error('This request was already paid.');
    if(/^OTH-[a-f0-9]{8}(?:-[a-f0-9]{4}){3}-[a-f0-9]{12}$/.test(memo)){
      const [inv]=await rpc('gateway?id='+memo.slice(4));
      if(!inv||inv.recipient!==to||inv.units!==amount)throw Error('This payment does not match the merchant invoice.');
      if(inv.status!=='open')throw Error('This request was already paid.');
    }
    return review({
      type: 'transfer',
      to,amount,memo,
    });
  }
  ensureWallet();
  if (k === 'confirm') {
    if (!pending || pending.from !== me() || (pending.tip&&pending.tip!==requireState().blocks.at(-1)!.hash)) throw Error('Review this action again.');
    const request=pending,key=wallet!,controller=new AbortController();
    const signal=AbortSignal.any([controller.signal,AbortSignal.timeout(150000)]);
    const current=()=>key===wallet&&request===pending&&modal.open&&me()===request.from&&state?.blocks.at(-1)!.hash===request.tip;
    approval=controller;
    try{
      const headCheck=await rpc('status',null,signal);
      if(!current()||headCheck.network!==requireState().network||headCheck.tip!==request.tip||!verifyContinuity(requireState()))throw Error('Network or account changed. Refresh, then review again.');
      await checkCurrentCertificate(signal);
      if(!current())throw Error('Transaction canceled.');
      const txs=await signedActions(key,request,requireState().network);
      if(!current())throw Error('Transaction canceled.');
      await rpc('simulate',{txs},signal);
      signal.throwIfAborted();
      if(!current())throw Error('Transaction canceled.');
      approval=null;
      return submitReviewed(txs);
    }catch(err){
      if(!controller.signal.aborted)throw err;
    }finally{
      if(approval===controller)approval=null;
    }
  }
  if (k === 'send')
    return popup(
      'Send OTH',
      form(
        'transfer',
        to() +
          amt() +
          `<label>Memo · Optional<input name="memo" maxlength="120" placeholder="Reference"></label>`,
        'Review transfer',
        'Available balance · ' + money(account().balance) + ' OTH',
      ),
    );
  if (k === 'receive')
    return popup(
      'Receive OTH',
      `<img class="qr" src="${await qr(me())}" alt="Address QR code">${kv('Address', copied(me(), 0))}<p class="hint">Copy all 61 characters exactly as shown. OTH is uppercase and the rest is case-sensitive. Use this address only on the local Orethium devnet.</p>`,
    );
  if (k === 'claimFaucet') return submitReviewed([],'faucet',me());
  if (k === 'invoice'){
    const rows=savedInvoices();
    if(!rows)throw Error(invoiceWarning);
    const inv=rows.find(x=>x.memo===b.dataset.memo&&String(x.units)===b.dataset.units);
    if(!inv)throw Error('This invoice has changed. Refresh the list.');
    return invoice(inv);
  }
  if (k === 'backup') {
    const vault = vaults.find((v) => v.address === active);
    const url = URL.createObjectURL(new Blob([JSON.stringify(vault)], { type: 'application/json' }));
    const anchor = document.createElement('a');
    anchor.href = url;
    anchor.download = active + '.wallet.json';
    anchor.click();
    setTimeout(() => URL.revokeObjectURL(url), 30000);
    return;
  }
}
async function submitForm(f: HTMLFormElement) {
  const op = f.dataset.op!,
    d = textFields(f);
  if (['offline', 'prepare', 'prepareBatch', 'prepareAction', 'merchant', 'checkout', 'verifyWasm', 'launch'].includes(op))
    return extraForm(op, d, f);
  if (op === 'read') {
    if (!['status','testnet/status','testnet/providers','network','assets','portfolio/'+requireState().treasury,'tokens?sort=new','tokens?sort=popular','publications','openapi.json', 'block/' + requireState().height, 'account/' + requireState().treasury].includes(d.endpoint))
      throw Error('Refresh to use the latest block.');
    const value = await rpc(d.endpoint);
    $('.response').innerHTML =
      '<div class="example"><div><span>200 OK · JSON</span>' +
      btn('copycode', 'Copy', 'copy', 'textlink') +
      '</div><pre tabindex="0"><code>' +
      esc(JSON.stringify(value, null, 2)) +
      '</code></pre></div>';
    return;
  }
  if (op === 'search') {
    if(isPilot()&&!requireState().readOnly)return nav(pilotSearch(d.value));
    const v = d.value.trim().replace(/^#/, '');
    const block = requireState().blocks.find(
      (b) => b.hash.toUpperCase() === v.toUpperCase() || String(b.height) === v,
    );
    if (block) return nav('/explorer/block/' + block.height);
    if (validAddress(v)) return nav('/explorer/account/' + v);
    if (Object.hasOwn(requireState().tokens,v.toUpperCase())) return nav('/explorer/token/'+v.toUpperCase());
    if (/^oth/i.test(v)) throw Error('Check the OTH prefix, capitalization and address checksum.');
    if (/^[A-F0-9]{64}$/i.test(v)) return nav('/explorer/tx/' + v.toUpperCase());
    throw Error('Enter an OTH address, token symbol, block number, block hash or transaction ID.');
  }
  const recovery=['wordCheck','recoverWords','importSecret','revealSecret','walletSnapshot'].includes(op) &&
    await walletPanel.submit(f,d,{state:requireState(),active,vault:vaults.find(v=>v.address===active),current:()=>active});
  if(recovery===true)return;
  if (recovery||['create', 'unlock', 'restore'].includes(op)) {
    let v, w;
    if(recovery){
      v=recovery.vault;
      w=recovery.wallet;
    } else if (op === 'create') {
      if (d.password !== d.repeat) throw Error('Passwords do not match.');
      const result = await createWallet(d.password, Number(d.algorithm));
      v = result.vault;
      w = result.wallet;
    } else {
      if (op === 'restore') {
        const file=upload(f,'file');
        if (!file?.size || file.size > 8192) throw Error('Select an encrypted Orethium backup file.');
        const raw = JSON.parse(await file.text());
        v = { format: raw.format, address: raw.address, salt: raw.salt, iv: raw.iv, data: raw.data };
      } else v = vaults.find((v) => v.address === d.wallet);
      if(!v)throw Error('Wallet no longer available.');
      w = await unlock(v, d.password);
    }
    if(typeof w === 'string') throw Error('Unlock did not return a signing key.');
    if(fastNetwork()&&![3,4].includes(w.algorithm??0)){
      w.secretKey.fill(0);
      throw Error('This network accepts only hybrid wallets. Use a 03 or 04 backup.');
    }
    // Upgrade only the label of a vault that has passed authenticated decryption and key matching.
    const previous = v.address;
    const next = { ...v, address: w.address };
    if(!f.isConnected || (modal.contains(f)&&!modal.open)){
      w.secretKey.fill(0);
      return;
    }
    try {
      // Merge with other tabs without discarding newly saved addresses.
      const saved=readVaults();
      if(!saved)throw Error(vaultWarning);
      if(op==='unlock'&&JSON.stringify(saved.find(x=>x.address===previous))!==JSON.stringify(v))
        throw Error('Wallet storage changed. Select the wallet again.');
      const updated=saved.filter(x=>x.address!==previous || previous===next.address);
      const index=updated.findIndex(x=>x.address===next.address);
      if(index<0)updated.push(next);
      else if(recovery||op==='restore')updated[index]=next;
      localStorage.setItem(vaultKey,JSON.stringify(updated));
      vaults=updated;
      useKey(w);
    }catch(e){w.secretKey.fill(0);lock();throw e}
    f.reset();
    modal.close();
    render();
    notify(
      previous !== next.address
        ? 'Wallet unlocked. Copy the new mixed-case address from Receive and save a fresh backup.'
        : op === 'create'
          ? 'Wallet created. Save your encrypted backup.'
          : 'Wallet unlocked.',
    );
    return;
  }
  if (op === 'faucet') return submitReviewed([],'faucet',d.to.trim());
  ensureWallet();
  if (op==='batchPay'){
    const {batch,payments,multi,total,memo}=parsePayouts(d,units,me());
    if((multi||fastNetwork())&&![3,4].includes(wallet!.algorithm??0))throw Error('Unlock a hybrid wallet to sign this payment.');
    if(total>account().balance)throw Error('The combined total exceeds your available balance.');
    pending={...(multi?{action:batch[0]}:{batch}),from:me(),nonce:account().nonce+1,tip:requireState().blocks.at(-1)!.hash};
    return popup('Review batch',kv('From',copied(me(),0))+kv('Protection',signatureLabel(wallet))+
      kv('Delivery',multi?'One hybrid transaction':'Separate transactions')+
      kv('Transactions',batch.length)+kv('Network fee','0 OTH')+
      kv('Balance after',money(account().balance-total)+' OTH')+kv('Shared reference',esc(memo)||'None')+
      payoutDetails(payments,{kv,money,copied})+
      '<div class="actions">'+btn('confirm',multi?'Sign one payout':'Sign '+num(payments.length)+' payment'+(payments.length===1?'':'s'),'fingerprint','btn primary')+btn('close','Cancel')+'</div>');
  }
  if(op==='createEscrow'){
    const unlockAt=new Date(d.unlockAt).getTime(),expiresAt=new Date(d.expiresAt).getTime();
    if(!(unlockAt>Date.now()&&expiresAt>unlockAt&&expiresAt<=Date.now()+365*86400000))throw Error('Choose a future start and later expiry within 365 days.');
    return review({type:op,to:d.to.trim(),amount:units(d.amount),unlockAt,expiresAt});
  }
  if (op === 'invoice') {
    const label=d.memo.trim();
    if(label.length>79||!label.isWellFormed()||/[\p{Cc}\p{Cf}\p{Zl}\p{Zp}]/u.test(label))throw Error('Use up to 79 printable characters.');
    const amount=units(d.amount);
    if(amount>requireState().supply)throw Error('Amount exceeds the OTH supply cap.');
    const inv = { units: amount, memo: (label?label+'-':'') + 'INV-' + crypto.randomUUID() };
    const k = 'oth.invoices.' + requireState().network + '.' + me();
    const rows=savedInvoices();
    if(!rows)throw Error(invoiceWarning);
    localStorage.setItem(k, JSON.stringify([inv,...rows]));
    render();
    return invoice(inv);
  }
  if(op==='createToken')return review(studioAction(f,units,requireState(),me()));
  // The form cannot override the action selected by the wallet.
  /** @type {Record<string, string | number | string[]>} */
  const value:Record<string,string|number|string[]> = { ...d, type: op };
  if (op === 'reportDoubleVote') {
    return review(await evidenceReport(Number(d.validator), upload(f,'first'), upload(f,'second')));
  }
  if (op === 'createMultisig') {
    value.members = [me(), ...d.members.trim().split(/\s+/).filter(Boolean)];
    value.threshold = Number(d.threshold);
    if (value.members.some((x) => !validAddress(x)))
      throw Error('Check the member addresses and letter case.');
  }
  if ('validator' in d) value.validator = Number(d.validator);
  for (const key of ['to', 'agent', 'newKey', 'owner', 'beneficiary'])
    if (key in d) {
      value[key] = d[key].trim();
      if (!validAddress(value[key])) throw Error('Check the OTH address and its capitalization.');
    }
  if ('symbol' in d) value.symbol = d.symbol.trim().toUpperCase();
  for (const key of ['amount', 'supply', 'token', 'oth'])
    if (key in d) value[key] = units(d[key], op === 'limit');
  if (op === 'grant' || op === 'sponsor') {
    value.expiresAt = Date.now() + Number(d.days) * 86400000;
    if (op === 'grant') value.periodMs = Number(d.periodMs);
    delete value.days;
  }
  if (op === 'guardians') {
    value.guardians = d.guardians.trim().split(/\s+/).filter(Boolean);
    value.threshold = Number(d.threshold);
  }
  if (op === 'deploy') {
    value.code = d.sample === 'custom' ? d.wasm.trim() : requireState().examples[Number(d.sample)].code;
    delete value.sample;
    delete value.wasm;
  }
  if (op === 'call') value.input = Number(d.input);
  if (op === 'swap') {
    value.minOut = quote(d).min;
    if(requireState().pools[d.symbol].tiered)value.maxCreatorFeeMilliPct=creatorFeeMilliPct(requireState().pools[d.symbol]);
    value.expiresAt = Date.now() + 120000;
    delete value.slip;
  }
  review({...value,type:op});
}
async function guard(el: HTMLElement|null, fn: ()=>unknown) {
  if (busy) return;
  busy = true;
  if (el instanceof HTMLButtonElement || el instanceof HTMLInputElement) el.disabled = true;
  try {
    await fn();
  } catch (e) {
    fail(e);
  } finally {
    busy = false;
    if (el instanceof HTMLButtonElement || el instanceof HTMLInputElement) el.disabled = false;
    if(waitingForUpdate)refresh();
  }
}
document.addEventListener('click', (e) => {
  idle();
  if (!(e.target instanceof Element)) return;
  const link = e.target.closest('a[href]');
  if (
    link &&
    !e.ctrlKey &&
    !e.metaKey &&
    !e.shiftKey &&
    link instanceof HTMLAnchorElement && link.origin === location.origin &&
    !link.pathname.startsWith('/api/') &&
    !link.download
  ) {
    e.preventDefault();
    if (!busy) nav(link.pathname + link.search + link.hash);
    return;
  }
  const meshButton=e.target.closest('button[data-mesh]');
  if(meshButton&&!route()){
    selectedMesh=meshButton.getAttribute('data-mesh')!;
    refreshMesh(pilotSummary);
    if(selectedMesh==='testnet')refreshLanding();
    return;
  }
  const b = e.target.closest('button[data-do]');
  if (!(b instanceof HTMLButtonElement)) return;
  if(b.dataset.do==='close'&&approval&&modal.contains(b)){
    cancelReview();
    modal.close();
    return;
  }
  guard(b, () => action(b));
});
document.addEventListener('keydown', idle);
document.addEventListener('submit', (e) => {
  if(!(e.target instanceof HTMLFormElement)) return;
  if(e.target.matches('[data-asset-form],[data-shield-form],[data-suite],[data-pilot]'))return;
  e.preventDefault();
  const form=e.target;
  guard(e.submitter, () => submitForm(form));
});
document.addEventListener('change', (e) => {
  if (!isField(e.target)) return;
  const { name, value } = e.target;
  if (wallet && state && (name === 'wallet' || name === 'controlled')) {
    // A select requests a choice. Only the wallet and ledger can supply the
    // address used in the next view, explorer links and signing context.
    if(!(e.target instanceof HTMLSelectElement) || e.target!==main.querySelector('.vault select[name="'+name+'"]'))return;
    if(name==='wallet'){
      const choice=vaults.find(v=>v.address===value);
      if(!choice || !validAddress(choice.address)){render();return;}
      if(choice.address===active)return;
      lock();
      active=choice.address;
      localStorage.setItem(activeKey,active);
    }else{
      const choice=[active,...controlledAccounts()].find(address=>address===value);
      if(!choice){render();return;}
      controlling=choice===active?'':choice;
    }
    render();
  }
  if (name==='offlineAction' && e.target instanceof HTMLSelectElement) {
    const fields=e.target.closest('form[data-op="prepareAction"]')?.querySelector('[data-action-fields]');
    if(fields)fields.innerHTML=offlineControls(value);
  }
  if (name === 'sample')
    $('#moduleInfo').innerHTML =
      value === 'custom'
        ? field('wasm', 'Module · Base64', 'AGFzbQ…')
        : `<p class="hint">${esc(requireState().examples[Number(value)].description)}</p>`;
});
document.addEventListener('input', (e) => {
  if (!isField(e.target)) return;
  if (e.target.matches('[data-market-search]')) {
    filterDirectory(e.target);
    return;
  }
  if (e.target.id === 'findguide') {
    $('#results').innerHTML = documentLinks(e.target.value, location.pathname.split('/')[2] || 'start');
    return;
  }
  const f = e.target.closest('form');
  if (f?.dataset.op === 'swap') {
    const symbol = f.elements.namedItem('symbol');
    if (!(symbol instanceof HTMLSelectElement)) return;
    if (e.target === symbol) {
      const filter = $('[data-market-search]') as HTMLInputElement|null;
      if (filter) {
        filter.value = '';
        filterDirectory(filter);
        for (const row of document.querySelectorAll('.market-entry'))
          if (row instanceof HTMLDetailsElement) row.open = row.dataset.ticker === e.target.value;
      }
    }
    try {
      const q = quote(textFields(f));
      $('#quote').innerHTML =
        feeLine(requireState().pools[symbol.value],q)+kv('Expected', money(q.out) + ' ' + q.unit) + kv('Minimum', money(q.min) + ' ' + q.unit);
    } catch {
      $('#quote').textContent = '';
    }
  }
});
window.addEventListener('popstate', () => {
  modal.close();
  render();
});
window.addEventListener('pagehide', () => lock());
window.addEventListener('pageshow', (e) => {
  if (e.persisted) render();
});
let refreshing=false,waitingForUpdate=false,panelUpdateDue=false;
function refreshPanels(){
  if(!requireState().readOnly&&isPilot())return true;
  if(updateAssets)return updateAssets(studioContext());
  if(updateDesk)return updateDesk(studioContext());
  if(updateCommerce)return updateCommerce(studioContext());
  if(updateMining)return updateMining(requireState(),miningSession?.from??me(),!!wallet||!!miningSession);
  if(route()==='merchant'){
    const recipient=$('#orders')?.dataset.recipient;
    if(recipient)merchantList(recipient).catch(fail);
    return true;
  }
  if(!['/payments','/proposals'].includes(location.pathname))return false;
  const fresh=document.createElement('template');
  fresh.innerHTML=route()==='payments'?paymentPage():suitePage('proposals',studioContext());
  for(const panel of fresh.content.querySelectorAll('[data-ledger-fragment]')){
    const old=main.querySelector('[data-ledger-fragment="'+panel.getAttribute("data-ledger-fragment")+'"]');
    if(old&&!old.isEqualNode(panel))old.replaceWith(panel);
  }
  return true;
}
window.addEventListener('storage',event=>{
  if(event.key===vaultKey||event.key===null){
    const saved=readVaults();
    const previous=vaults.find(v=>v.address===active);
    const next=saved?.find(v=>v.address===active);
    const changed=JSON.stringify(previous)!==JSON.stringify(next);
    vaults=saved??[];
    storageDamaged=saved===null;
    if(storageDamaged||changed){
      lock();
      modal.close();
      active=next?.address??vaults[0]?.address??'';
      render();
      notify(storageDamaged?vaultWarning:'Wallet storage changed. Unlock again to continue.',true);
    }else if(state&&route()==='wallet'&&!modal.open&&!busy){
      const input=main.querySelector<HTMLInputElement>('[name=password]');
      if(!input?.value)render();
    }
  }
  if(state&&location.pathname==='/payments'&&event.key==='oth.invoices.'+state.network+'.'+me())refreshPanels();
});
function refresh(){
  if(!state||document.hidden)return;
  if(refreshing||busy||modal.open){waitingForUpdate=true;return}
  waitingForUpdate=false;
  refreshing=true;
  refreshOnce().finally(()=>{
    refreshing=false;
    if(waitingForUpdate&&!busy&&!modal.open)refresh();
  });
}
modal.addEventListener('close',()=>{if(waitingForUpdate)refresh()});
async function refreshOnce() {
  try {
    const s = await rpc('status');
    if(state && s.recentPerformance) {
      state.recentPerformance=s.recentPerformance;
      const rate=$('#recent-rate');
      if(rate)rate.textContent=liveRate(s.recentPerformance);
    }
    if (busy || modal.open) {waitingForUpdate=true;return}
    const changed=
      !state ||
      !online ||
      (state.readOnly && state.connected!==s.connected) ||
      (!state.readOnly && s.started && state.nodeStarted && state.nodeStarted!==s.started) ||
      state.blocks.at(-1)!.hash !== s.tip ||
      JSON.stringify(state.validators) !== JSON.stringify(s.validators);
    if (changed||panelUpdateDue) {
      if(changed)await reload();
      if (!state) return;
      if(busy||modal.open){waitingForUpdate=true;panelUpdateDue=true;return}
      panelUpdateDue=false;
      if(refreshPanels()){shell();return}
      if (
        !busy &&
        !modal.open &&
        route() !== 'developers' && !(route()==='wallet'&&wallet) && !['/security/agility','/security/safe','/security/sign-in'].includes(location.pathname) &&
        (!main.querySelector('form') ||
          (!main.querySelector('form :focus') &&
            !Array.from<HTMLInputElement|HTMLTextAreaElement>(main.querySelectorAll('form input,form textarea')).some(
              (el) => el.value !== el.defaultValue,
            )))
      )
        render();
      else if (!busy) shell();
    }else if(['orderbook','decisions','proposals'].includes(route()))refreshPanels();
  } catch {
    if (online) {
      online = false;
      refreshWalletView();
      if (state) {
        if (!route() || route() === 'learn' || route() === 'network'&&!isPilot()) render();
        else shell();
      }
      notify('Local validators unreachable', true);
    }
  }
}
let eventStream: WebSocket|null;
function subscribe() {
  if (!state || eventStream || document.hidden) return;
  const s = (eventStream = new WebSocket('ws://' + location.host + '/api/events'));
  s.onmessage = (event) => {
    const item = JSON.parse(event.data);
    if (item.type !== 'ready' || item.tip !== state?.blocks?.at(-1)?.hash) refresh();
  };
  s.onclose = () => {
    eventStream = null;
    setTimeout(subscribe, 3500);
  };
}
window.addEventListener('pagehide', () => eventStream?.close());
document.addEventListener('visibilitychange', () => {
  if (!document.hidden) {
    subscribe();
    refresh();
  }
});
async function init(retrySeconds=2) {
  try {
    await reload(AbortSignal.timeout(30000));
  } catch (e) {
    // Retry only an interrupted startup read. A failed continuity check
    // returns normally with no state and must stay paused for inspection.
    if(state)throw e;
    main.innerHTML=`<div class="wrap pending" role="status">Local network unavailable. Retrying in ${retrySeconds} seconds.</div>`;
    setTimeout(()=>init(Math.min(retrySeconds*2,30)),retrySeconds*1000);
    return;
  }
  if (!state) return;
  render();
  if(['#continuity','#payout-comparison','#validator-mesh'].includes(location.hash))document.getElementById(location.hash.slice(1))?.scrollIntoView();
  subscribe();
  setInterval(refresh, 4000);
  if(!state.readOnly)setInterval(refreshLanding,8000);
}
init();
function labPage() {
  const r = evidence;
  const site = location.pathname.endsWith('/progress');
  const intro = head(
    'Development report',
    'Network lab',
    'Historical ML-DSA-only measurements and implementation status. See Throughput for a separate hybrid sample.',
  );
  const headings = tabs([
    ['/network', 'Validator status'],
    ['/operations', 'Server tests'],
    ['/operations/speed', 'Throughput'],
    ['/operations/release', 'Readiness'],
    ['/lab', 'Measurements'],
    ['/lab/progress', 'Ten workstreams'],
  ]);
  const status = [
    [
      'Post-quantum authorization',
      'New hybrid wallets require ML-DSA-65 and SLH-DSA signatures. The hybrid committee also uses both for votes and peer proofs. Hybrid TLS protects direct validator connections.',
      'security',
      'shield-check',
    ],
    [
      'Transaction finality',
      'Four validator processes, durable votes, replay and catch-up. Public consensus remains open.',
      'network',
      'network',
    ],
    [
      'Wallet protections',
      'Encrypted backups, spending limits and delayed guardian recovery.',
      'wallet',
      'wallet',
    ],
    [
      'Fees and supply',
      'Standard transactions are free. Sponsored relays cost 0.001 OTH. The fixed genesis supply is reconciled after each block. Production pricing is undecided.',
      'faucet',
      'coins',
    ],
    [
      'Participation',
      'Delegate, claim test OTH and release bonds. Proposal priority rotates within four enrolled validators.',
      'staking',
      'landmark',
    ],
    [
      'Developer tools',
      'A bounded WASM runtime, JavaScript SDK, TypeScript declarations and Rust verifier.',
      'contracts',
      'blocks',
    ],
    [
      'Tokens and markets',
      'Fixed-supply tokens, collectibles and local swap pools. The opening position stays locked.',
      'tokens',
      'layers-3',
    ],
    [
      'Merchant payments',
      'Create QR invoices with unique references and check payment status.',
      'payments',
      'qr-code',
    ],
    [
      'Agent permissions',
      'Restrict a delegate to one recipient, spending budget, reset period and expiry.',
      'agents',
      'bot',
    ],
    [
      'Key lifecycle',
      'Replace a lost key under a guardian policy. Future algorithm migration still needs protocol work.',
      'security',
      'key-round',
    ],
  ];
  if (site)
    return (
      intro +
      headings +
      `<div class="progress">${status.map(([title, desc, path, i], k) => `<a href="/${path}"><span>${String(k + 1).padStart(2, '0')}</span>${icon(i, 21)}<div><h3>${title}</h3><p>${desc}</p></div>${icon('arrow-up-right', 19)}</a>`).join('')}</div>`
    );
  const stat = (title: string, value: unknown, description: string) =>
    `<section class="stat"><h3>${title}</h3><b>${value}</b><p>${description}</p></section>`;
  const bars = Object.entries({Median:r.latency.median, P95:r.latency.p95, Maximum:r.latency.max})
    .map(
      ([name, n]) =>
        `<div class="barline"><span>${name}</span><svg viewBox="0 0 100 6" preserveAspectRatio="none"><rect width="100" height="6" fill="#292929"/><rect width="${(100 * n) / r.latency.max}" height="6" fill="#ff672d"/></svg><b>${n.toFixed(1)} MS</b></div>`,
    )
    .join('');
  return (
    intro +
    headings +
    `<div class="stats">${stat('Finalized throughput', r.tps.toFixed(1) + ' TPS', 'Signing through commit')}${stat('Distinct payments', num(r.txs), `${r.rounds} batches of ${r.batch}`)}${stat('Elapsed time', (r.elapsed / 1000).toFixed(2) + ' S', 'Single-machine test')}</div><div class="split">
 <div class="stack">${panel('activity', 'Batch latency', bars + `<p class="hint">Signing the next batch overlaps consensus for the previous batch. Four wallets paid one another in a ring. Excludes HTTP, the browser, warm-up and wide-area networking.</p>`)}
 ${panel('cpu', 'Execution only', kv('Serial', num(r.serial) + ' TX/S') + kv('Four workers', num(r.parallel) + ' TX/S') + '<p>Median of five runs of 512 pre-signed transfers. This isolates ledger execution. It excludes signing, consensus and storage.</p>')}</div>
 <div class="stack">${panel('server', 'Test environment', kv('Captured', r.date) + kv('Processor', esc(r.cpu)) + kv('Node', r.node) + kv('Validators', '4 local processes') + kv('Layout checks', r.screenChecks))}
 ${panel('shield-check', 'Peer transport test', kv('TLS 1.3', r.hybrid) + kv('Peer proofs', 'ML-DSA-65') + '<p>Direct validator links use hybrid TLS with channel-bound peer signatures. The launcher manages process lifecycle over IPC.</p>')}</div></div>`
  );
}

export type Studio = ReturnType<typeof studioContext>;
export type Controls = {
  a:typeof a; btn:typeof btn; head:typeof head; kv:typeof kv; icon:typeof icon;
  esc:typeof esc; cut:typeof cut; mini:typeof mini; copied:typeof copied;
  panel:typeof panel; tabs:typeof tabs; label:typeof label; coins:typeof coin;
  pretty:typeof pretty; num:typeof num; when:typeof when; money:typeof money;
  field:typeof field; form:typeof form; to:typeof to; amt:typeof amt; split:typeof split;
  downloadJson:typeof downloadJson; validAddress:typeof validAddress; units:typeof units;
  review:typeof review; popup:typeof popup; modal:typeof modal; notify:typeof notify;
  nav:typeof nav; rpc:typeof rpc; fail:typeof fail; qr:typeof qr;
  actionDetails:typeof actionDetails; transactions:typeof transactions; tokenLogo:typeof tokenLogo;
  txRow:typeof txRow; beginMining:typeof beginMining; evidence:typeof evidence;
};
