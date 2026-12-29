import type * as M from './models.js';
import { find, textFields } from './dom.js';
import {swapEstimate} from './studio.js';
import {creatorFeeMilliPct} from './tiers.js';

const day = 86_400_000;
const fraction = (value: number,n: number,d: number) => Number(BigInt(value)*BigInt(n)/BigInt(d));
const stamp = (ms: number) => new Date(ms).toLocaleString('en-GB',{
  day:'numeric',month:'short',year:'numeric',hour:'2-digit',minute:'2-digit',second:'2-digit',timeZoneName:'short',
});
const valueAt = (ms: number) => new Date(ms-60_000*new Date(ms).getTimezoneOffset()).toISOString().slice(0,19);
const vested = (s: Pick<M.Stream,'amount'|'cliffAt'|'startsAt'|'endsAt'>,now: number) => now < s.cliffAt ? 0 : now >= s.endsAt ? s.amount :
  fraction(s.amount,now-s.startsAt,s.endsAt-s.startsAt);
const check = (ok: unknown,msg: string) => { if (!ok) throw Error(msg); };
const rate = (n: number) => (n/1000)+'%';
const hint = (ctx: M.Studio,msg: string) => `<p class="hint instruction">${ctx.icon('badge-info',17)}<span>${msg}</span></p>`;
const note = (text: string) => `<div class="cm-note">${text}</div>`;
const submit = (ctx: M.Studio,title: string) => ctx.wallet ?
  `<button type="submit" class="btn primary">${title}${ctx.icon('arrow-right',17)}</button>` :
  ctx.a('/wallet',ctx.me?'Unlock wallet':'Open wallet','wallet','btn primary');
const amountField = (title: string) => `<label>${title}<input name="amount" required inputmode="decimal" placeholder="0.00" autocomplete="off"></label>`;
const dateField = (field: string,title: string,at: number) => `<label>${title}<input type="datetime-local" step="1" value="${valueAt(at)}" name="${field}" required></label>`;
const options = (ctx: M.Studio,list:string[],pick?:string) => list.map(k => `<option ${k===pick?'selected':''} value="${ctx.esc(k)}">${ctx.esc(k)}</option>`).join('');
const available = ({state,me}: M.Studio,symbol: string) => symbol==='OTH' ? (state.accounts[me]?.balance ?? 0) :
  (state.tokens[symbol]?.balances[me] ?? 0);
const modes = [
  ['stream','clock-3','Streams & vesting'],
  ['milestone','layers-3','Milestones'],
  ['swap','arrow-left-right','Token routes'],
];

function booking(ctx: M.Studio,kind: string) {
  const stream = kind==='stream';
  const start = Date.now()+5*60_000;
  const fields = stream ?
    `<label>Asset<select name="symbol">${options(ctx,['OTH',...Object.keys(ctx.state.tokens)])}</select></label>` :
    `<label>Stages<input type="number" value="3" name="stages" min="1" max="24" required></label>`;
  const dates = stream ?
    `<div class="cm-pair">${dateField('startsAt','Start · Local',start)}${dateField('endsAt','End · Local',start+30*day)}</div>
    <label>First claim · Local, optional<input name="cliffAt" type="datetime-local" step="1"></label>` :
    dateField('expiresAt','Release deadline · Local',start+7*day);
  return ctx.panel(stream?'clock-3':'layers-3',stream?'New schedule':'Milestone escrow',
    `<form data-book="${kind}">
      <div class="cm-pair">${fields}${amountField(stream?'Total amount':'Total OTH')}</div>
      <output data-budget></output>
      <label>Recipient address<input name="to" required placeholder="OTH…" maxlength="61" class="address" spellcheck="false" autocapitalize="off" autocomplete="off"></label>
      <label>Public reference<input name="reference" placeholder="Project 01" maxlength="64" required></label>
      ${dates}
      ${hint(ctx,stream?'The full amount locks at finalization and cannot be recalled. Leave the first claim blank for immediate accrual from the start.':'Only you can release stages. After the deadline you can reclaim the unpaid balance. No automatic release or dispute resolution.')}
      ${submit(ctx,stream?'Review funding':'Review milestone')}
    </form>`);
}

function guide(ctx: M.Studio,kind: string) {
  const stream = kind==='stream';
  const steps = stream ?
    [['Fund','Deposit OTH for a payment stream or choose a token for a vesting grant.'],
     ['Accrue','The balance grows linearly. Set a first claim date to withhold access until that date.'],
     ['Claim','The recipient signs to collect earned units. The final claim includes all rounding dust.']] :
    [['Reserve','Fund up to 24 stages in one deposit. Each stage earns a near-equal share.'],
     ['Approve','Review the work off chain. Sign each release separately, in order.'],
     ['Reconcile','The recipient keeps released funds. Sign a refund for any remainder after expiry.']];
  return `<div class="panel cm-guide">${ctx.mini('activity',stream?'Vesting curve':'Release plan')}
    <div class="cm-flow">${steps.map(([key],i)=>`<div><span>0${i+1}</span>${key}</div>`).join('')}</div>
    <output class="cm-estimate" data-estimate aria-live="polite"></output>
    ${steps.map(([key,value])=>`<div class="cm-step"><b>${key}</b><span>${value}</span></div>`).join('')}
    ${note('Schedules must end within 365 days of funding. The finalized block time determines eligibility.')}
  </div>`;
}

function swaps(ctx: M.Studio) {
  const {state,a,mini,panel,icon} = ctx;
  const symbols = Object.keys(state.pools);
  const initial = symbols.find(k=>available(ctx,k)>0) ?? symbols[0];
  const other = symbols.find(k=>k!==initial);
  const action = symbols.length >= 2 ?
    `<form data-book="swap">
       <div class="cm-pair">
         <label>Sell<select name="symbol">${options(ctx,symbols,initial)}</select></label>
         <label>Receive<select name="outputSymbol">${options(ctx,symbols,other)}</select></label>
       </div>
       <output data-budget></output>
       ${amountField('Input amount')}
       <div class="cm-pair"><label>Slippage per minimum<select name="slip">
         <option value="0">Exact quote</option><option value="10">0.10%</option>
         <option value="50" selected>0.50%</option><option value="100">1.00%</option>
       </select></label><label>Validity<select name="minutes"><option value="1">1 minute</option>
       <option value="5" selected>5 minutes</option><option value="15">15 minutes</option></select></label></div>
       ${hint(ctx,'Both pools charge 0.30% on their inputs. Each creator rate is capped at the quoted rate. The intermediate buy counts toward your OTH daily limit.')}
       ${submit(ctx,'Review swap')}
     </form>` :
    `<div class="cm-start">${icon('arrow-left-right',32)}<h3>${symbols.length} of 2 markets available</h3>
      <p>Open two distinct OTH markets to route a token swap. Each market needs funded reserves.</p>
      <div class="actions">${a('/launchpad','Launch a market','arrow-right','btn primary')}${a('/swap','Exchange','arrow-up-right')}</div></div>`;
  return `<div class="cm-grid">${panel('arrow-left-right','Token swap',action)}
    <div class="panel cm-guide">${mini('activity','Route preview')}
    <div class="cm-flow" data-flow><div><span>01</span>Sell</div><div><span>02</span>OTH</div><div><span>03</span>Buy</div></div>
    <output class="cm-estimate" data-estimate aria-live="polite">Your quote appears when both markets are available.</output>
    ${note('One signature request covers both pools. If either minimum fails, neither swap settles.')}
    ${a('/explorer/tokens','Browse tokens','arrow-up-right','textlink')}
    </div></div>`;
}

function contracts(ctx: M.Studio,kind: string) {
  const {state,me,wallet,mini,money,kv,esc,copied,icon,a} = ctx;
  const stream = kind==='stream';
  const records = Object.values<M.Stream|M.Milestone>((stream?state.streams:state.milestones) ?? {})
    .filter(r=>r.from===me || r.to===me).reverse();
  const button = (type: string,id: string,name: string) => wallet ?
    `<button type="button" class="btn" data-settle="${type}" data-record="${id}">${name}${icon('arrow-right',16)}</button>` :
    a('/wallet','Unlock to sign','wallet','btn');
  const card = (record: M.Stream | M.Milestone) => {
    const r = record as M.Stream & M.Milestone;
    const outgoing = r.from===me;
    const now = Math.max(state.timestamp,Date.now());
    const unit = stream ? r.symbol : 'OTH';
    const units = (n: number) => money(n)+' '+esc(unit);
    const paid = stream ? r.claimed : fraction(r.amount,r.releases.length,r.stages);
    const due = stream ? vested(r,now)-r.claimed : 0;
    const finished = paid===r.amount || !!r.refund;
    const progress = stream ? paid/r.amount : r.releases.length/r.stages;
    let action='';
    if (!finished && stream && !outgoing && due) action = button('claimStream',r.id,'Claim vested units');
    if (!finished && !stream && outgoing) action = now >= r.expiresAt ?
      button('refundMilestone',r.id,'Refund remainder') : button('releaseMilestone',r.id,'Release stage '+(r.releases.length+1));
    return `<article class="cm-card">
      <div class="cm-tag">${outgoing?'Outgoing':'Incoming'} · ${r.refund?'Refunded':finished?'Paid':stream?'Vesting':'Funded'}</div>
      <h3>${esc(r.reference)}</h3>
      ${kv(outgoing?'To':'From',copied(outgoing?r.to:r.from))}
      ${kv('Funded',units(r.amount))}
      <progress max="1" value="${progress}" aria-label="Paid portion"></progress>
      ${kv(stream?'Claimed':'Paid',units(paid))}
      ${stream?kv('Available now',units(due))+kv('First claim',stamp(r.cliffAt))+kv('Ends',stamp(r.endsAt)):
        kv('Stages released',r.releases.length+' / '+r.stages)+kv(r.refund?'Refunded':'Remaining',units(r.amount-paid))+kv('Deadline',stamp(r.expiresAt))}
      ${kv('Agreement',copied(r.id))}
      ${action}
    </article>`;
  };
  return `<div class="panel cm-records">${mini('wallet',stream?'Your schedules':'Your milestones',a('/wallet','Wallet','arrow-up-right','textlink'))}
    ${records.length?`<div class="cm-cards">${records.map(card).join('')}</div>`:
     note(me?'Incoming and outgoing agreements will appear here.':'Choose a wallet to display incoming and outgoing agreements.')}
  </div>`;
}

export function commercePage(ctx: M.Studio) {
  const selected = new URLSearchParams(location.search).get('tab');
  const kind = modes.find(([key])=>key===selected)?.[0] ?? 'stream';
  const tabs = modes.map(([key,ico,name])=>
    `<a class="btn" href="/commerce?tab=${key}" ${kind===key?'aria-current="page"':''}>${ctx.icon(ico,17)}${name}</a>`).join('');
  return ctx.head('Payments & markets','Commerce')+
    `<section class="cm-desk" data-mode="${kind}"><nav aria-label="Commerce tools" class="cm-nav">${tabs}</nav>
    ${kind==='swap'?swaps(ctx):
      `<div class="cm-grid">${booking(ctx,kind)}${guide(ctx,kind)}</div><div data-agreements>${contracts(ctx,kind)}</div>`}
    </section>`;
}

function values(form: HTMLFormElement,ctx: M.Studio,validate: boolean) {
  const {state,me,units,validAddress} = ctx;
  const d = textFields(form);
  const amount = units(d.amount);
  const symbol = d.symbol ?? 'OTH';
  const now = Math.max(Date.now(),state.timestamp);
  if(validate)check(amount <= available(ctx,symbol),'Insufficient available balance.');
  if (form.dataset.book==='swap') {
    const outputSymbol = d.outputSymbol;
    const first = state.pools[symbol], second = state.pools[outputSymbol];
    check(first && second && symbol!==outputSymbol,'Choose two distinct token markets.');
    const slip = Number(d.slip);
    check([0,10,50,100].includes(slip),'Choose a listed slippage tolerance.');
    const sell = swapEstimate(first,'sell',amount,slip);
    const buy = swapEstimate(second,'buy',sell.out,slip);
    return {sell,buy,action:{type:'swapRoute',symbol,outputSymbol,amount,minBridge:sell.min,minOut:buy.min,
      sellFeeCap:creatorFeeMilliPct(first),buyFeeCap:creatorFeeMilliPct(second),expiresAt:now+Number(d.minutes)*60_000}};
  }
  const base = {to:d.to.trim(),reference:d.reference.trim(),amount};
  if (validate) {
    check(validAddress(base.to) && base.to!==me,'Enter another valid OTH address in its original case.');
    check(base.reference && !/[<>\p{Cc}\p{Cf}\p{Zl}\p{Zp}\p{Cs}]/u.test(base.reference),'Choose a plain public reference.');
  }
  if (form.dataset.book==='milestone') {
    const stages = Number(d.stages), expiresAt = new Date(d.expiresAt).getTime();
    check(Number.isInteger(stages) && stages>0 && stages<=24 && amount>=stages,'Choose 1–24 stages with at least one atomic unit each.');
    check(expiresAt>now && expiresAt-now<=365*day,'Choose a deadline within the next 365 days.');
    return {action:{type:'fundMilestone',...base,stages,expiresAt}};
  }
  const startsAt = new Date(d.startsAt).getTime(), endsAt = new Date(d.endsAt).getTime();
  const cliffAt = d.cliffAt ? new Date(d.cliffAt).getTime() : startsAt;
  check(startsAt>now && startsAt<endsAt && endsAt-now<=365*day,'Start in the future and end within 365 days.');
  check(startsAt<=cliffAt && cliffAt<=endsAt,'First claim must fall between start and end.');
  return {action:{type:'fundStream',...base,symbol,startsAt,cliffAt,endsAt}};
}

function quote(ctx: M.Studio,form: HTMLFormElement) {
  const {kv,money,esc} = ctx;
  const {action:r,sell,buy} = values(form,ctx,false);
  if ('outputSymbol' in r) return kv('Estimated receipt',money(buy!.out)+' '+esc(r.outputSymbol))+
    kv('Intermediate minimum',money(r.minBridge)+' OTH')+kv('Final minimum',money(r.minOut)+' '+esc(r.outputSymbol))+
    kv('Sell creator fee',money(sell!.creatorFee)+' OTH · '+rate(r.sellFeeCap!))+
    kv('Buy creator fee',money(buy!.creatorFee)+' OTH · '+rate(r.buyFeeCap!));
  if ('stages' in r) return kv('First stage',money(fraction(r.amount,1,r.stages))+' OTH')+
    kv('Final stage',money(r.amount-fraction(r.amount,r.stages-1,r.stages))+' OTH')+kv('Expires',stamp(r.expiresAt));
  const qty = (n: number)=>money(n)+' '+esc(r.symbol);
  return kv('At first claim',qty(vested(r,r.cliffAt)))+
    kv('At midpoint',qty(vested(r,r.startsAt+Math.floor((r.endsAt-r.startsAt)/2))))+
    kv('At completion',qty(r.amount));
}

export function mountCommerce(ctx: M.Studio) {
  const root = find(document, '.cm-desk', HTMLElement);
  if (!root) return;
  const form = find(root, 'form[data-book]', HTMLFormElement);
  const estimate = root.querySelector('[data-estimate]')!;
  const mode = root.dataset.mode!;
  const records = root.querySelector('[data-agreements]');
  const asset = find(root, 'form[data-book] [name=symbol]', HTMLSelectElement);
  const outputAsset = find(root, 'form[data-book] [name=outputSymbol]', HTMLSelectElement)!;
  let refreshQuote: ()=>void;
  if (form) {
    const update = () => {
      const symbol = asset?.value ?? 'OTH';
      form.querySelector('[data-budget]')!.textContent = ctx.me ?
        'Available · '+ctx.money(available(ctx,symbol))+' '+symbol : 'Sign in with a wallet to see your available balance';
      if (mode==='swap') {
        const row = root.querySelectorAll('[data-flow] div');
        row[0].lastChild!.textContent=symbol;
        row[2].lastChild!.textContent=outputAsset.value;
      }
      if (!find(form, '[name=amount]', HTMLInputElement)!.value) {
        estimate.textContent = mode==='swap'?'Enter an amount to see both swap legs.':'Enter an amount to preview the release schedule.';
        return;
      }
      try { estimate.innerHTML=quote(ctx,form); }
      catch (error) { estimate.textContent=(error instanceof Error ? error.message : String(error)); }
    };
    refreshQuote=update;
    form.addEventListener('input',update);
    form.addEventListener('submit',e => {
      e.preventDefault();
      e.stopPropagation();
      try { ctx.ensureWallet(); ctx.review(values(form,ctx,true).action); }
      catch (error) { ctx.fail(error); }
    });
    update();
  }
  if (records) {
    records.addEventListener('click',e => {
      if (!(e.target instanceof Element)) return;
      const button = e.target.closest('[data-settle]');
      if (!(button instanceof HTMLButtonElement)) return;
      try {
        ctx.ensureWallet();
        const type = button.dataset.settle, id = button.dataset.record;
        if(!type||!id)throw Error('Settlement unavailable.');
        ctx.review(type==='releaseMilestone' ? {type,id,stage:ctx.state.milestones[id].releases.length+1} : {type,id});
      } catch (error) { ctx.fail(error); }
    });
    const tick = () => {
      if(!root.isConnected)return;
      if(!records.contains(document.activeElement) && !window.getSelection()?.toString()) {
        const html = contracts(ctx,mode);
        if (records.innerHTML!==html) records.innerHTML=html;
      }
      setTimeout(tick,5000);
    };
    setTimeout(tick,5000);
  }
  // Keep edited fields in place while advancing both the displayed quote and
  // the snapshot used for the next signature review.
  return (next:M.Studio) => {
    if(!root.isConnected || next.me!==ctx.me || next.state.network!==ctx.state.network)return false;
    if(!form)return false; // A new market may have made a route available.
    const symbols=mode==='swap'?Object.keys(next.state.pools):['OTH',...Object.keys(next.state.tokens)];
    for(const select of [asset,outputAsset]){
      if(!select)continue;
      if(!symbols.includes(select.value))return false;
      if(select.options.length!==symbols.length||Array.from<HTMLOptionElement>(select.options).some((o,i)=>o.value!==symbols[i]))
        select.innerHTML=options(next,symbols,select.value);
    }
    ctx=next;
    if(records)records.innerHTML=contracts(ctx,mode);
    refreshQuote();
    return true;
  };
}

// Show the signer the beneficiary, exact units and fee bounds rather than raw
// action JSON. Historical receipts retain the exact signed minimums.
export function commerceDetails(a: M.Action,ctx: M.Studio) {
  const {state,kv,money,esc,copied} = ctx;
  const qty = (n: number,k='OTH') => money(n)+' '+esc(k);
  if (a.type==='swapRoute') return kv('Action','Atomic token route')+
    kv('Sell',qty(a.amount,a.symbol))+kv('Minimum via OTH',qty(a.minBridge))+
    kv('Minimum received',qty(a.minOut,a.outputSymbol))+
    kv('Sell creator fee cap',rate(a.sellFeeCap))+kv('Buy creator fee cap',rate(a.buyFeeCap))+
    kv('Each pool fee','0.30% of pool input')+kv('Expires',stamp(a.expiresAt));
  if (a.type==='fundStream' || a.type==='fundMilestone') {
    const stream = a.type==='fundStream';
    return kv('Action',stream?'Fund vesting schedule':'Fund milestone escrow')+
      kv('Public reference',esc(a.reference))+kv('Deposit',qty(a.amount,a.symbol))+
      kv('Recipient',copied(a.to,0))+(stream?kv('Start',stamp(a.startsAt))+
      kv('First claim',stamp(a.cliffAt))+kv('End',stamp(a.endsAt))+
      note('The beneficiary alone can claim. Funding is irreversible.'):
      kv('Stages',a.stages)+kv('Deadline',stamp(a.expiresAt))+note('Approve releases individually. Refund any unpaid remainder after expiry.'));
  }
  const labels:Record<string,string> = {claimStream:'Claim accrued units',releaseMilestone:'Release a stage',refundMilestone:'Refund unpaid amount'};
  if (!Object.hasOwn(labels,a.type)) return '';
  const stream = a.type==='claimStream';
  const record = stream?state.streams?.[a.id]:state.milestones?.[a.id];
  if(!record) return '';
  const amount = 'symbol' in record ? record.amount : a.type==='releaseMilestone' ?
    fraction(record.amount,a.stage,record.stages)-fraction(record.amount,a.stage-1,record.stages) :
    record.amount-fraction(record.amount,record.releases.length,record.stages);
  return kv('Action',labels[a.type])+kv('Agreement',copied(a.id))+
    kv('Reference',esc(record.reference))+kv('Recipient',copied(a.type==='refundMilestone'?record.from:record.to,0))+
    (a.stage&&'stages' in record?kv('Stage',a.stage+' / '+record.stages):'')+
    kv(stream?'Total funded':'Settlement',qty(amount,'symbol' in record?record.symbol:'OTH'))+
    (stream?note('The claim pays all newly accrued units at the finalized block time.'):'');
}
