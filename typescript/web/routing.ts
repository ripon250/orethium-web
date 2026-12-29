import type * as M from './models.js';
import {creatorFeeMilliPct, CREATOR_TIERS} from './tiers.js';
import {validAddress} from './crypto.js';
import {icon} from './icons.js';
const modes:Record<string,string>={creator:'Creator',split:'Split wallets',charity:'Charity',holders:'Holder rewards'};
// Token units and accumulated fees can approach Number.MAX_SAFE_INTEGER.
// Split before formatting so adjacent micro-units never round together.
export function displayAmount(n: number|bigint|string|undefined|null) {
  // Preserve the UI's six-place rounding for non-ledger estimates.
  if(typeof n==='number'&&!Number.isInteger(n) || typeof n==='string'&&!/^[+-]?\d+$/.test(n))
    return (Number(n||0)/1e6).toLocaleString('en-US',{maximumFractionDigits:6});
  const value=BigInt(n??0);
  const unsigned=value<0n?-value:value;
  const fraction=String(unsigned%1_000_000n).padStart(6,'0').replace(/0+$/,'');
  return (value<0n?'-':'')+(unsigned/1_000_000n).toLocaleString('en-US')+(fraction?'.'+fraction:'');
}
const cash=displayAmount;
// An account can be both a validator bond beneficiary and a delegator.
export function stakingRewards(state: M.State, owner: string) {
  const delegated=owner ? state.accounts[owner]?.rewards ?? 0 : 0;
  const self=owner ? state.economy.validators.find(v=>v.address===owner)?.rewards ?? 0 : 0;
  return {self,delegated,total:self+delegated};
}

// The vote signs the digest of the entire body, excluding the certificate.
// Preserve every transaction and the selected validator's full signature.
export async function evidenceReport(validator: number, firstFile: File, secondFile: File) {
  if (!Number.isSafeInteger(validator) || validator<1 || validator>7) throw Error('Select a validator.');
  const size=(value: string)=>new TextEncoder().encode(value).length;
  async function read(file: File) {
    if (!file?.size || file.size>4*1024*1024) throw Error('Select two signed JSON blocks up to 4 MiB each.');
    let block;
    try { block=JSON.parse(await file.text()); } catch { throw Error('Select readable signed block JSON.'); }
    const {height,prevHash,timestamp,stateRoot,txs,hash,votes}=block??{};
    if (!Number.isSafeInteger(height) || height<1 || !Number.isSafeInteger(timestamp) || timestamp<1 ||
        ![hash,prevHash,stateRoot].every(h=>typeof h==='string' && /^[a-f0-9]{64}$/.test(h)) ||
        !Array.isArray(txs) || !Array.isArray(votes) || votes.length>7) throw Error('Expected a signed block with its complete body.');
    const matching=votes.filter(v=>v?.id===validator);
    if (matching.length!==1 || typeof matching[0].signature!=='string')
      throw Error('Each block must include exactly one vote from this validator.');
    const record=JSON.stringify({height,prevHash,timestamp,stateRoot,txs,hash,
      votes:[{id:validator,signature:matching[0].signature}]});
    if (size(record)>384*1024) throw Error('The full block body and selected vote exceed 384 KiB. Keep the original evidence.');
    return {record,height,hash};
  }
  const first=await read(firstFile), second=await read(secondFile);
  if (first.height!==second.height || first.hash===second.hash)
    throw Error('Choose different blocks at the same height.');
  const report={type:'reportDoubleVote',validator,first:first.record,second:second.record};
  // Reserve room for the chain ID, network, sender, nonce and wallet public key.
  if (size(JSON.stringify(report))>764*1024) throw Error('Both records must fit one 768 KiB signed report. Keep the original evidence.');
  return report;
}
export function previewUnits(value: string){
  if(typeof value!=='string'||!/^\d{1,10}(\.\d{1,6})?$/.test(value.trim()))return;
  const [whole,part='']=value.trim().split('.');
  const units=Number(whole)*1e6+Number(part.padEnd(6,'0'));
  if(Number.isSafeInteger(units)&&units>0)return units;
}
const pct=(m: number)=>Number((m/1000).toFixed(3))+'%';
export const rateOf=(t: M.Policy,p: M.Pool|undefined)=>t.tiered?(p?pct(creatorFeeMilliPct(p))+' · Tiered':'Tiered · 0.05–0.95%'):pct(10*(t.creatorFeeBps||0));
export function destinations(t: M.Policy,p: M.Pool|undefined,me: string,{esc,kv,copied}: M.UI<'esc'|'kv'|'copied'>,detail=false) {
  const policy=t.feePolicy||{mode:'creator'};
  if(!t.tiered&&!t.creatorFeeBps)return kv('Creator fee','Off');
  const recipient=(name: string,address: string)=>kv(name,copied(address,detail?0:9));
  let html=kv('Token fee',rateOf(t,p))+kv('Route',modes[policy.mode]);
  if(policy.mode==='charity'){
    html+=kv('Charity label',esc(policy.name||'Unspecified'))+recipient('Destination',policy.charity!)+'<p class="hint">Local test address. Charity identity is unverified.</p>';
  }else if(policy.mode==='split'){
    for(const item of policy.shares!)html+=recipient((item.bps/100)+'% share',item.address);
  }else if(policy.mode==='holders'){
    html+=kv('Holding period','Two epoch snapshots')+kv('Awaiting distribution',cash(t.feeVault)+' OTH');
    if(t.lastPayout)html+=kv('Last distribution',cash(t.lastPayout.total)+' OTH · Block #'+t.lastPayout.height);
  }else if(t.owner)html+=recipient('Creator',t.owner);
  if(t.owner){
    html+=kv('Collected in total',cash(t.creatorFees)+' OTH');
    if(me)html+=kv('Paid to your wallet',cash(t.feePaid?.[me])+' OTH');
  }
  return html;
}
export function routingFields(){
  return `<div class="feepolicy"><label>Fee schedule<select name="schedule">
  <option value="tiered">Market tiers · 0.05–0.95%</option><option value="custom">Flat rate · 0.01–5%</option><option value="off">No creator fee</option></select></label>
  <label data-activefee>Pay fees to<select name="mode">${Object.entries(modes).map(([k,n])=>`<option value="${k}">${n}</option>`).join('')}</select></label></div>
  <div data-bands><details><summary>${icon('layers-3',15)} View all 25 fee tiers ${icon('chevron-down',16)}</summary>
  <p>Swaps and order fills use the token supply × its pool price in OTH just before the trade. The rate changes when that value crosses a threshold.</p>
  <div class="bandgrid">${CREATOR_TIERS.map(([threshold,m])=>`<div><span>≥ ${threshold.toLocaleString('en-US')} OTH</span><b>${pct(m)}</b></div>`).join('')}</div></details></div>
  <div data-flat class="rategroup"><div class="pickrate">${[.3,.5,1,2,5].map(n=>`<button type="button" data-pct="${n}" aria-pressed="false">${n}%</button>`).join('')}</div>
  <label class="pctedit"><input name="creatorRate" aria-label="Creator fee percent" type="number" min="0.01" max="5" step="0.01" inputmode="decimal" value="0.3" required><span>%</span></label></div>
  <div data-routebox="charity" class="routebox"><label>Charity name<input name="charityName" maxlength="64" placeholder="Local test fund"></label><label>Charity wallet<input name="charity" required maxlength="61" autocapitalize="off" placeholder="OTH…" spellcheck="false"></label><p>Choose a different wallet. This test network cannot verify a nonprofit or send real donations.</p></div>
  <div data-routebox="split" class="routebox"><label>Two to eight wallets · One per line<textarea name="shares" rows="4" placeholder="OTH… 60&#10;OTH… 40" spellcheck="false" required maxlength="620"></textarea></label><p>Enter a mixed-case wallet address, a space, then its percentage. The shares must total 100%. Include your own address to receive a share.</p></div>
  <div data-routebox="holders" class="routebox"><h3>${icon('users',17)} Automatic holder rewards</h3><p>Every 10 blocks, the ledger compares each wallet’s last two balances and uses the lower one. The first snapshot starts eligibility. The next can pay out in proportion to qualifying holdings. Pool tokens do not count. Leftover units stay in the vault.</p></div>
  <p class="hint"><strong id="feeExample"></strong> Fees apply to swaps and filled limit orders. Direct transfers stay free. Pool swaps also charge 0.30% of the pool input.</p>`;
}
export function displayPolicy(el: (selector:string)=>HTMLElement,v: M.Fields,f: HTMLFormElement){
  const on=v.schedule!=='off',tiered=v.schedule==='tiered';
  function show(box: string,enabled: boolean){
    const node=el(box);
    node.hidden=!enabled;
    node.querySelectorAll<HTMLInputElement>('input,button,select,textarea').forEach(c=>{
      c.disabled=!enabled;
    });
  }
  show('[data-bands]',tiered);show('[data-flat]',v.schedule==='custom');show('[data-activefee]',on);
  for(const key of ['split','holders','charity'])show('[data-routebox="'+key+'"]',on&&v.mode===key);
  const rate=Number(v.creatorRate||0),mode=modes[v.mode||'creator'];
  const [oth,token,supply]=[v.oth,v.token,v.supply].map(previewUnits);
  const launch=oth&&token&&supply&&token<=supply;
  const display=tiered&&launch?pct(creatorFeeMilliPct({tiered:true,oth,token,supply})):tiered?'Tiered':rate+'%';
  el('#showRate').textContent=on?display:'Off';
  el('#showMode').textContent=on?mode:'No fee';
  el('#feeExample').textContent=on?(tiered?(launch?'Opening rate '+display+'. ':'0.05–0.95 OTH per 100 OTH traded. '):f.querySelector<HTMLInputElement>('[name=creatorRate]')!.validity.valid?rate+' OTH per 100 OTH traded. ':'Choose 0.01–5%. ')+mode+'. ':'No creator charges. ';
  for(const b of f.querySelectorAll<HTMLElement>('[data-pct]'))b.setAttribute('aria-pressed',String(Number(b.dataset.pct)===rate));
}
export function signedPolicy(v: M.Fields,from: string){
  if(v.schedule==='off')return {creatorFeeBps:0};
  const feePolicy:M.FeeDraft={mode:v.mode};
  const config=v.schedule==='tiered'?{tiered:true as const}:{creatorFeeBps:Math.round(Number(v.creatorRate)*100)};
  if(!config.tiered && !(config.creatorFeeBps>=1&&config.creatorFeeBps<=500&&config.creatorFeeBps/100===Number(v.creatorRate)))throw Error('Use 0.01–5% with up to two decimals.');
  if(v.mode==='charity'){
    if(!validAddress(v.charity.trim())||from===v.charity.trim())throw Error('Enter a different, valid OTH charity wallet.');
    feePolicy.charity=v.charity.trim();
    if(v.charityName.trim())feePolicy.name=v.charityName.trim();
  }
  if(v.mode==='split'){
    feePolicy.shares=v.shares.trim().split(/\r?\n/).filter(row=>row.trim()).map((row,i)=>{
      const [address,percent,more]=row.trim().split(/\s+/);
      if(!validAddress(address)||!percent||more||!/^\d{1,3}(?:\.\d{1,2})?%?$/.test(percent))throw Error('Check wallet and percentage on row '+(i+1));
      return {address,bps:Math.round(Number(percent.replace('%',''))*100)};
    });
    if(feePolicy.shares.length<2||feePolicy.shares.length>8||new Set(feePolicy.shares.map(x=>x.address)).size!==feePolicy.shares.length||feePolicy.shares.some(x=>x.bps<=0)||feePolicy.shares.reduce((n,s)=>n+s.bps,0)!==10000)throw Error('Use 2–8 different wallets. Positive shares must total exactly 100%.');
  }
  return {...config,feePolicy};
}
