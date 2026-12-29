import type * as M from './models.js';
import { find, textFields, upload } from './dom.js';
import {creatorFeeMilliPct} from './tiers.js';
import {lockStatement,readStatement} from './statements11.js';
const routes:Record<string,string>={orderbook:'Limit orders',liquidity:'Liquidity',decisions:'Council actions',checkout:'Point of sale'};
const btn=(label: string,id='',task='')=>`<button class="btn primary" ${task?'type="button" data-task="'+task+'" data-id="'+id+'"':'type="submit"'}>${label} ↗</button>`;
const form=(action: string,body: string,label: string)=>`<form data-desk="${action}">${body}${btn(label)}</form>`;
const field=(name: string,label: string,attr='')=>`<label>${label}<input name="${name}" required autocomplete="off" spellcheck="false" ${attr}></label>`;
const amount=(n: string,label: string)=>field(n,label,'inputmode="decimal" placeholder="0.000000"');
const card=(ctx: M.Studio,ico: string,title: string,body: string)=>`<article><h2>${ctx.icon(ico,18)}${title}</h2>${body}</article>`;
const pair=(first: string,second: string)=>`<div class="pair11">${first}${second}</div>`;
const choose=(key: string,label: string,values: string[])=>`<label>${label}<select name="${key}">${values.map(x=>'<option>'+x+'</option>').join('')}</select></label>`;
const now=(s: M.State)=>Math.max(Date.now(),s.timestamp);
const symbolFor=(s: M.State)=>{
  const raw=new URLSearchParams(location.search).get('market')??'';
  return Object.hasOwn(s.pools,raw)?raw:Object.keys(s.pools).sort()[0];
};
const withinMarketLimit=(n: number)=>Number.isSafeInteger(n)&&n>0&&n<=1_000_000_000_000_000;
const unlocked=(pool: M.Pool,me: string)=>(pool.positions?.balances[me]??(me===pool.owner?1_000_000:0))-(me===pool.owner?1_000_000:0);
export const liquidityQuote=(pool: M.Pool,n: number,add: boolean,me: string)=>{
  if(!Number.isSafeInteger(n)||n<1)throw Error('Use positive whole position units');
  const denominator=BigInt(pool.positions?.total??1000000);
  if(add&&!Number.isSafeInteger(Number(denominator)+n))throw Error('Position exceeds total unit limit');
  if(!add&&n>unlocked(pool,me))throw Error('Insufficient unlocked liquidity');
  const part=(reserve: number)=>Number((BigInt(reserve)*BigInt(n)+(add?denominator-1n:0n))/denominator);
  const token=part(pool.token),oth=part(pool.oth);
  if(!withinMarketLimit(token)||!withinMarketLimit(oth))throw Error('Choose a different position size');
  return {token,oth};
};
function trading(ctx: M.Studio,key: string,symbol=symbolFor(ctx.state)){
  const {state:s,me,a,kv,money,esc,cut}=ctx;
  if(!symbol)return card(ctx,'layers-3','No open pools','<p>Launch a test token with liquidity to open a market.</p>'+a('/launchpad','Launchpad','arrow-up-right'));
  const p=s.pools[symbol],rate=creatorFeeMilliPct(p);
  const select=`<label>Market<select id="trade-pair">${Object.keys(s.pools).sort().map(k=>'<option value="'+k+'" '+(k===symbol?'selected':'')+'>'+k+' / OTH</option>').join('')}</select></label>`;
  const summary=select+kv('Pool balance',money(p.oth)+' OTH')+kv('Token reserve',money(p.token)+' '+symbol)+
    kv('Your available tokens',money(s.tokens[symbol].balances[me])+' '+symbol)+kv('Current creator fee',rate/1000+'%');
  if(key==='liquidity'){
    const total=p.positions?.total??1000000;
    return pair(card(ctx,'coins','Pool positions',summary+kv('Total units',total.toLocaleString('en-US'))+kv('Your unlocked units',unlocked(p,me).toLocaleString('en-US'))),
      card(ctx,'layers-3','Manage liquidity',form('position',choose('direction','Action',['Add','Remove'])+
       field('shares','Position units','type="number" min="1" step="1" value="1000"')+
       '<output id="position-cost"></output><p>The original million units stay locked. Deposits round up and withdrawals round down. Signed amounts limit both assets for one minute. Pool prices can change.</p>','Review position')));
  }
  const orders=Object.entries<M.Order>(s.limitOrders??{}).filter(([,o])=>o.symbol===symbol);
  const book=(side: string)=>{
    const rows=orders.filter(([,o])=>o.side===side).sort((a,b)=>{
      const delta=BigInt(a[1].oth)*BigInt(b[1].token)-BigInt(b[1].oth)*BigInt(a[1].token);
      return delta===0n?a[1].height-b[1].height:(delta>0n?1:-1)*(side==='buy'?-1:1);
    });
    return card(ctx,'activity',side==='buy'?'Bids · Buy '+symbol:'Asks · Sell '+symbol,
      rows.map(([id,o])=>{
        const past=o.expiresAt<=now(s),owner=o.maker===me;
        return `<div class="row11"><div class="order11"><b>${money(o.token)} ${symbol}</b><span class="tag11">${money(o.oth)} OTH</span></div>
          <p>${esc(cut(o.maker,7))} · ${past?'Expired':new Date(o.expiresAt).toLocaleString()} · Cap ${o.maxCreatorFeeMilliPct/1000}%</p>
          ${owner||past?btn(past?'Return escrow':'Cancel order',id,'cancelOrder'):btn(side==='buy'?'Sell to bid':'Buy this ask',id,'fillOrder')}</div>`;
      }).join('')||'<p>No orders on this side for '+symbol+'.</p>');
  };
  return pair(card(ctx,'scan','Market overview',summary+
    '<p>Orders lock the offered asset until filled or canceled. Take a specific order in full. The creator fee comes from the seller’s gross OTH proceeds.</p>'+a('/swap','Instant swap','arrow-up-right','btn compact')),
    card(ctx,'layers-3','Place a limit order',form('order',choose('side','I want to',['Buy','Sell'])+
      amount('token','Quantity · '+symbol)+amount('oth','Total price · OTH')+
      choose('hours','Expires in hours',['1','6','24','72','168'])+'<output id="order-price"></output>','Review order')))+pair(book('buy'),book('sell'));
}
function decisions(ctx: M.Studio){
  const {a,state:s,esc,copied,kv,money}=ctx;
  const proposals=Object.entries<M.Change>(s.changes??{}).filter(([,p])=>p.terms);
  const description=field('title','Public title','maxlength="72"')+field('summary','Public summary','maxlength="480"');
  return pair(card(ctx,'coins','Sponsor a grant',form('fundProposal',description+field('to','Beneficiary','maxlength="61" placeholder="OTH…"')+amount('amount','Escrow · OTH'),'Review grant')+
     '<p>Your own OTH is reserved. After seven days of voting and a two-day review, a majority with one-third participation pays the beneficiary. Otherwise the sponsor receives a refund.</p>'),
    card(ctx,'cpu','Mining difficulty',kv('Network target',(s.difficulty?.bits??18)+' bits')+
      kv('Policy',s.difficulty?'Approved · Epoch '+s.difficulty.startsEpoch:'Fixed')+
      '<p>Require two thirds of all snapshot stake to enable adjustment from 18 to 22 bits, at most one bit per epoch. Each accepted claim counts once. Voting takes seven days with two days of review.</p>'+
      (s.difficulty?'':form('proposeTarget',description,'Review protocol change'))+a('/proposals','Vote in council','vote','btn compact')))+
    card(ctx,'server','Fund network service',form('fundService',description+
      choose('role','Service',['archive','rpc','pool','explorer','snapshot','validator'])+
      field('evidence','Evidence · SHA-256','pattern="[0-9a-f]{64}" maxlength="64" placeholder="64 lowercase hex digits"')+
      field('to','Operator address','maxlength="61" placeholder="OTH…"')+amount('amount','Escrow · OTH'),'Review service grant')+
      '<p>Share the report with voters. Its digest identifies the file. Voters assess the work before funds can be released under the same grant rules.</p>')+
    card(ctx,'vote','Execution queue',proposals.map(([id,p])=>`<div class="row11"><h3>${esc(p.title)}</h3>
      ${p.terms.role?kv('Service',esc(p.terms.role))+kv('Proof digest',copied(p.terms.evidence!,0)):''}
      ${p.terms.to?kv('Recipient',copied(p.terms.to,0))+kv('Reserved',money(p.terms.amount)+' OTH'):kv('Rule',p.terms.rule==='payout-limit-v1'?'2,048 recipients':'Adaptive mining')}
      ${kv('Review ends',new Date(p.reviewAt).toLocaleString())}${p.settled?kv('Settled',p.settled.outcome):now(s)>=p.reviewAt?btn('Review settlement',id,'executeChange'):a('/proposals','Voting record','arrow-up-right','textlink')}</div>`).join('')||'<p>There are no funded grants or protocol changes yet. A proposal requires active stake on the network.</p>');
}
function checkout(ctx: M.Studio){
  const {me,esc,a}=ctx;
  const merchant=(label: string)=>'<label>'+label+'<textarea rows="3" class="case11" name="recipient" maxlength="61" required autocomplete="off" autocapitalize="off" spellcheck="false" placeholder="OTH…">'+esc(me)+'</textarea></label>';
  return pair(card(ctx,'shopping-bag','Checkout counter',form('counter',
    merchant('Settlement wallet')+
    field('reference','Order reference','maxlength="48" placeholder="Order 1001"')+
    amount('amount','Unit price · OTH')+field('count','Quantity','type="number" value="1" min="1" max="10000" step="1"')+
    '<output id="checkout-total"></output>','Create payment QR')+'<p>Use a unique reference for each sale. Give customers the local payment link on this host. Check the settlement record before delivery.</p>'+a('/merchant','Open invoice history','arrow-up-right','btn compact')),
   card(ctx,'lock-keyhole','Private statements',form('statement',merchant('Public wallet')+
      choose('scope','Include invoices',['Paid','Open','Duplicate','All']),'Encrypt & download')+
     '<p>Each export gets a separate viewing key. Send it privately and keep it apart from the file. Invoice references and payment details on the node remain visible.</p><output class="case11" id="export-key"></output>'+
     form('read',field('file','Statement file','type="file" accept=".json"')+field('key','One-time viewing key','type="password" maxlength="44"'),'Open locally')+
     '<output class="case11" id="read-result"></output>'));
}
export function deskPage(key: string,ctx: M.Studio){
  return ctx.head('Local network',routes[key],'',ctx.a('/wallet','Wallet','wallet','btn compact'))+
    '<section class="trade11"><nav class="tbar">'+Object.entries(routes).map(([k,label])=>'<a href="/'+k+'" '+(k===key?'aria-current="page"':'')+'>'+label+'</a>').join('')+
    '<a href="/downloads">Downloads ↗</a></nav>'+(key==='decisions'?decisions(ctx):key==='checkout'?checkout(ctx):trading(ctx,key))+'</section>';
}
export function mountDesk(ctx: M.Studio,key: string){
  const {money,fail,units,review,rpc,validAddress,downloadJson}=ctx;
  let s=ctx.state,pool=s.pools[symbolFor(s)];
  const root=find(document, '.trade11', HTMLElement)!,symbol=symbolFor(s),market=find(root, '#trade-pair', HTMLSelectElement);
  if(market)market.onchange=()=>ctx.nav('/'+key+'?market='+market.value);
  function total(v: M.Fields){
    const n=units(v.amount)*Number(v.count);
    if(!Number.isInteger(Number(v.count))||Number(v.count)<1||Number(v.count)>10000||!Number.isSafeInteger(n)||n>1e15)throw Error('Invalid total');
    return n;
  }
  let refreshPosition: ()=>void;
  for(const f of root.querySelectorAll('form')){
    let revision=0;
    f.addEventListener('input',()=>{
      revision++;
      if(f.dataset.desk==='read')root.querySelector('#read-result')!.textContent='';
    });
    const output=f.querySelector('output');
    if(output){
      const refreshQuote=()=>{
        const v=textFields(f);
        try{
          if(v.direction){
            const cost=liquidityQuote(pool,Number(v.shares),v.direction==='Add',ctx.me);
            output.textContent=money(cost.oth)+' OTH + '+money(cost.token)+' '+symbol;
          }else if(v.side)output.textContent='Unit price · '+(units(v.oth)/units(v.token)).toPrecision(7)+' OTH';
          else output.textContent='Total · '+money(total(v))+' OTH';
        }catch{output.textContent=''}
      };
      f.oninput=refreshQuote;
      if(f.dataset.desk==='position')refreshPosition=refreshQuote;
      refreshQuote();
    }
    f.onsubmit=async e=>{
      e.preventDefault();e.stopPropagation();
      const request=++revision;
      const current=()=>f.isConnected&&request===revision;
      const v=textFields(f),type=f.dataset.desk!;
      const submitter=e.submitter;
      if(submitter instanceof HTMLButtonElement)submitter.disabled=true;
      try{
        if(type==='order'){
          const oth=units(v.oth),token=units(v.token);
          if(!withinMarketLimit(oth)||!withinMarketLimit(token)||token>s.tokens[symbol].supply)
            throw Error('Orders must fit the token supply and the one-billion-unit limit for each asset.');
          return review({type:'placeOrder',symbol,side:v.side.toLowerCase(),oth,token,maxCreatorFeeMilliPct:creatorFeeMilliPct(pool),expiresAt:now(s)+Number(v.hours)*3600000});
        }
        if(type==='position'){
          const shares=Number(v.shares),add=v.direction==='Add';
          return review({type:add?'addLiquidity':'removeLiquidity',symbol,shares,...liquidityQuote(pool,shares,add,ctx.me),expiresAt:now(s)+60000});
        }
        if(type==='counter'){
          const inv=await rpc('gateway',{recipient:v.recipient.trim(),reference:v.reference.trim(),units:total(v)});
          if(!current())return;
          if(inv.status!=='open')throw Error('This order is already settled');
          return await ctx.invoice(inv);
        }
        if(type==='statement'){
          const account=v.recipient.trim();
          if(!validAddress(account))throw Error('Check the merchant address');
          const rows=(await rpc('gateway?recipient='+account)).filter((x:M.Invoice)=>v.scope==='All'||x.status===v.scope.toLowerCase());
          const {packet,secret}=await lockStatement({network:s.network,account,rows});
          if(!current())return;
          root.querySelector('#export-key')!.textContent='Save this viewing key before leaving · '+secret;
          downloadJson('Orethium-statement.json',packet);
          return;
        }
        if(type==='read'){
          root.querySelector('#read-result')!.textContent='';
          const file=upload(f,'file');
          if(!file?.size)throw Error('Select a statement file.');
          if(file.size>1500000)throw Error('Statement file too large');
          const rows=await readStatement(JSON.parse(await file.text()),v.key.trim(),s.network,validAddress);
          if(!current())return;
          f.reset();
          root.querySelector('#read-result')!.textContent='Local copy · Check finality separately\n'+rows.map(r=>r.reference+' · '+money(r.units)+' OTH · '+r.status).join('\n');
          return;
        }
        const action={type,title:v.title.trim(),summary:v.summary.trim()};
        if(type==='fundService')Object.assign(action,{role:v.role,evidence:v.evidence.trim()});
        if(type==='fundProposal'||type==='fundService')Object.assign(action,{to:v.to.trim(),amount:units(v.amount)});
        review(action);
      }catch(e){if(current())fail(e)}finally{if(submitter instanceof HTMLButtonElement)submitter.disabled=false}
    };
  }
  root.onclick=e=>{
    if (!(e.target instanceof Element)) return;
    const b=e.target.closest('[data-task]');if(!(b instanceof HTMLButtonElement))return;
    const {task:type,id}=b.dataset;
    if(!type||!id)return;
    try{
      if(type==='fillOrder'){
        const order=s.limitOrders?.[id];
        if(!order||order.expiresAt<=now(s))throw Error('This order has expired or closed.');
        if(creatorFeeMilliPct(pool)>order.maxCreatorFeeMilliPct)throw Error('The current creator fee exceeds this order’s cap.');
        return review({type,id,symbol,side:order.side,token:order.token,oth:order.oth,maxCreatorFeeMilliPct:creatorFeeMilliPct(pool),expiresAt:Math.min(order.expiresAt,now(s)+60000)});
      }
      review({type,id});
    }catch(error){fail(error)}
  };
  // Refresh the live book and the quote used for the next review as a pair.
  // Never replace an in-progress trade form or the checkout's viewing key.
  return (next:M.Studio)=>{
    if(!root.isConnected)return false;
    if(key==='checkout')return true;
    const fresh=document.createElement('template');
    if(key==='decisions'){
      fresh.innerHTML=decisions(next);
      const current=root.querySelector('.pair11 article:last-child')!,policy=fresh.content.querySelector('.pair11 article:last-child')!;
      if(!current.isEqualNode(policy))current.replaceWith(policy);
      const queue=root.querySelector(':scope > article')!;
      if(!queue.isEqualNode(fresh.content.lastElementChild))queue.replaceWith(fresh.content.lastElementChild!);
    }else{
      if(!market||!next.state.pools[symbol])return false;
      pool=next.state.pools[symbol];
      fresh.innerHTML=trading(next,key,symbol);
      const [summary,,...sides]=root.querySelectorAll('article');
      const [copy,,...books]=fresh.content.querySelectorAll('article');
      if(!summary.isEqualNode(copy)){
        const select=copy.querySelector('#trade-pair')!;
        market.replaceChildren(...select.children);
        select.replaceWith(market);
        summary.replaceWith(copy);
      }
      sides.forEach((side,i)=>{if(!side.isEqualNode(books[i]))side.replaceWith(books[i])});
    }
    s=next.state;
    refreshPosition?.();
    return true;
  };
}
