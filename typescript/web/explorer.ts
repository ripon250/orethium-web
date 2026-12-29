type Explorer = M.UI<'esc'|'kv'|'money'|'num'|'copied'|'cut'|'pretty'|'actionDetails'|'transactions'> & {state:M.State};
type Listing<T> = {name:string;items:T[];fields:string[];cells:(row:T,index:number)=>unknown[];
  columns:string[];exportRow:(row:T,index:number)=>unknown[];options?:string;placeholder?:string;none?:string;ico?:string};
import type * as M from './models.js';
import { find, findAll, textFields } from './dom.js';
import { tokenMarkets, tokenHolders, tokenActivity } from './markets.js';
import { tokenLogo, profileView } from './studio.js';
import { creatorFeeMilliPct } from './tiers.js';
import { displayAmount as atomic } from './routing.js';
import { payoutCredit, payoutTotal } from './payments.js';
import { icon } from './icons.js';
import { validAddress } from './crypto.js';

const paths:Record<string,string>={overview:'Overview',tokens:'Created tokens',popular:'Popular',blocks:'Blocks',transactions:'Transactions',accounts:'Accounts',watchlist:'Watchlist'};
const keyFor = (state: M.State) => 'oth.explorer.stars.'+state.network;
function readStars(state: M.State) {
  try{
    const saved=JSON.parse(localStorage.getItem(keyFor(state))||'[]');
    return new Set<string>(saved.filter((v: unknown)=>typeof v==='string'&&Object.hasOwn(state.tokens,v)));
  }catch{return new Set<string>()}
}
function star(symbol: string,stars: Set<string>){
  const active=stars.has(symbol),text=(active?'Remove ':'Watch ')+symbol+(active?' from watchlist':'');
  return `<button class="ex-star" type="button" data-ex-watch="${symbol}" aria-label="${text}" title="${text}" aria-pressed="${active}"><svg viewBox="0 0 24 24" width="17" height="17" aria-hidden="true"><path d="m12 2 3.1 6.5L22 9.6l-5 5 1.2 7L12 18.2l-6.2 3.4L7 14.6l-5-5 6.9-1.1Z" stroke="currentColor" stroke-linejoin="round" stroke-width="1.7"/></svg></button>`;
}
const shortDate = (ts: number) => ts ? new Date(ts).toLocaleString('en-GB',{month:'short',day:'2-digit',hour:'2-digit',minute:'2-digit',second:'2-digit',hour12:false}) : 'Genesis';
const iso = (ts: number) => ts ? new Date(ts).toISOString() : '';
const pct = (value: number) => value>0&&value<.0001?'&lt;0.0001%':Number(value.toFixed(4))+'%';
const rate = (x: number|null) => x===null?'—':x.toLocaleString('en-US',{maximumSignificantDigits:7});
const route = (type: string,id='')=>'/explorer'+(type==='overview'?'':'/'+type)+(id?'/'+encodeURIComponent(id):'');
const oth=(n: number|string)=>atomic(n)+' OTH';
const compare=(a: string|number|bigint,b: string|number|bigint)=>a<b?-1:a>b?1:0;
const currentPage = (query: URLSearchParams) => Math.max(1,parseInt(query.get('page')??'',10)||1);
const pageSize=(query: URLSearchParams)=>[10,25,50,100].includes(Number(query.get('size')))?Number(query.get('size')):10;
function href(params: URLSearchParams,changes: Record<string,string|number>){
  const q=new URLSearchParams(params);
  for(const [key,value] of Object.entries<string|number>(changes)){
    if(value===''||value==null||key==='page'&&value===1)q.delete(key);
    else q.set(key,value as string);
  }
  return location.pathname+(q.size?'?'+q.toString():'');
}
function csvCell(item: unknown){
  let text=String(item??'');
  // Spreadsheets can skip whitespace and C0 controls before a formula marker.
  let start=0;
  while(start<text.length&&(text.charCodeAt(start)<0x20||/\s/.test(text[start])))start++;
  if(/^[\t\r\n]/.test(text)||/^[=+\-@]/.test(text.slice(start)))text="'"+text;
  return '"'+text.replace(/"/g,'""')+'"';
}
function exportCsv(title: string,cells: unknown[][]) {
  const url=URL.createObjectURL(new Blob(['\uFEFF',cells.map(row=>row.map(csvCell).join(',')).join('\r\n')+'\r\n'],{type:'text/csv;charset=utf-8'}));
  const anchor=document.createElement('a');
  anchor.href=url;
  anchor.download='Orethium-'+title.toLowerCase().replace(/[^a-z0-9]+/g,'-')+'.csv';
  anchor.click();
  setTimeout(()=>URL.revokeObjectURL(url),10000);
}
function chart(values: number[],label: string,style: string){
  if(values.length<2)return '';
  const min=Math.min(...values),max=Math.max(...values);
  const points=values.map((v,i)=>`${i*480/(values.length-1)},${max===min?43:76-(v-min)*68/(max-min)}`).join(' ');
  return `<svg class="ex-chart ${style}" viewBox="0 0 480 86" preserveAspectRatio="none" role="img" aria-label="${label}"><defs><linearGradient id="ex-fill-${style}" x1="0" y1="0" x2="0" y2="1"><stop stop-color="currentColor" stop-opacity=".3"/><stop offset="1" stop-color="currentColor" stop-opacity="0"/></linearGradient></defs><path stroke="currentColor" opacity=".18" fill="none" d="M0 9H480M0 43H480M0 76H480" stroke-dasharray="3 4"/><polygon points="0,86 ${points} 480,86" fill="url(#ex-fill-${style})"/><polyline points="${points}" fill="none" stroke="currentColor" stroke-width="2.2" vector-effect="non-scaling-stroke" stroke-linecap="round" stroke-linejoin="round"/></svg>`;
}
function renderExplorer(ctx: Explorer) {
  const {state,esc,kv,money,num,copied,cut,pretty,actionDetails,transactions}=ctx;
  const [, , type='overview',id='']=location.pathname.replace(/\/$/,'').split('/');
  const params=new URLSearchParams(location.search),active=({block:'blocks',tx:'transactions',account:'accounts',token:'tokens'})[type]||type;
  const pruned=state.readOnly&&state.pruned;
  const stars=readStars(state),blocks=state.blocks,all=transactions(),rows=tokenMarkets(state,pruned?[]:state.blocks);
  const seats=state.validatorKeys?.length??state.validatorCount??4;
  const popular=rows.filter(r=>r.popularityRank).sort((a,b)=>a.popularityRank!-b.popularityRank!);
  const ledger=blocks.at(-1)!;
  const link=(url: string,text: string,cls='ex-link')=>`<a class="${cls}" href="${esc(url)}">${text}</a>`;
  const acct=(address: string)=>link(route('account',address),cut(address,7),'ex-link address');
  const txLink=(txid: string)=>link(route('tx',txid),cut(txid,8));
  const height=(n: number)=>link(route('block',String(n)),'#'+num(n));
  const more=(dest: string,name='View all')=>link(dest,name+icon('arrow-up-right',14),'ex-link ex-go');
  const wrapper=(title: string,content: string,extra='',symbol='activity',cls='')=>`<section class="ex-card ${cls}"><div class="ex-title"><h2>${icon(symbol,19)}${title}</h2>${extra}</div>${content}</section>`;
  const notice=(title: string,body='')=>`<div class="ex-empty">${icon('scan-search',27)}<b>${title}</b>${body}</div>`;
  const tile=(name: string,value: unknown,sub='',ico='')=>`<div class="ex-stat"><small>${ico?icon(ico,15):''}${name}</small><b>${value}</b>${sub?`<span>${sub}</span>`:''}</div>`;
  const tokenLabel=(r: Pick<M.Token,'name'|'symbol'>)=>link(route('token',r.symbol),`${tokenLogo(state.tokens[r.symbol],true)}<span><b>${esc(r.symbol)}</b><small>${esc(r.name)}</small></span>`,'ex-asset');
  const recent=pruned?blocks.slice(1):blocks;
  const chartRows=recent.slice(-36);
  const nav=`<nav class="ex-nav" aria-label="Explorer sections">${Object.entries(paths).map(([path,name])=>`<a href="${route(path)}"${path===active?' aria-current="page"':''}>${name}${path==='watchlist'?` <span data-ex-star-count>${stars.size}</span>`:''}</a>`).join('')}</nav>`;
  const search=`<form data-op="search" class="search ex-search">${icon('search',19)}<input name="value" type="search" required maxlength="128" placeholder="Address, token, block or TX ID" autocomplete="off" spellcheck="false" autocapitalize="off" aria-label="Search blocks, tokens, transactions or addresses"><button aria-label="Search">${icon('arrow-right',20)}</button></form>`;
  const scope=state.profile==='testnet'?'Isolated testnet':'Local devnet';
  const windowNotice=pruned?`<p class="ex-caption" data-retention>Pruned mirror · History covers blocks #${num(state.firstHeight)}–#${num(state.height)}. Current balances include all verified blocks.</p>`:'';
  const top=`<div class="ex-header"><div><span class="ex-marker">${icon('scan',17)}Orethium · ${scope}</span><h1>Explorer</h1></div>${search}</div>${nav}${windowNotice}`;
  const noRecord=()=>notice('Record not found',more('/explorer','Back to explorer'));
  const query=(params.get('q')||'').slice(0,96).trim();
  const filter=(items: unknown[])=>items.filter(item=>item!=null).join(' ').toLowerCase().includes(query.toLowerCase());
  const tabbar=(tabs: string[][],current: string)=>`<nav class="ex-nav ex-sub" aria-label="Detail sections">${tabs.map(([key,title])=>`<a href="${esc(href(params,{tab:key,q:'',page:1,kind:'',sort:''}))}"${key===current?' aria-current="page"':''}>${title}</a>`).join('')}</nav>`;
  const choice=(name: string,label: string,options: (string|number)[][],value: string|number)=>`<label class="ex-choice"><span>${label}</span><select name="${name}" aria-label="${label}">${options.map(([id,title])=>`<option value="${esc(id)}"${String(value)===String(id)?' selected':''}>${esc(title)}</option>`).join('')}</select></label>`;
  const table=(labels: string[],data: unknown[][])=>`<table class="ex-table"><thead><tr>${labels.map(x=>`<th scope="col">${esc(x)}</th>`).join('')}</tr></thead><tbody>${data.map(row=>`<tr>${row.map((cell,i)=>`<td data-label="${esc(labels[i])}">${cell}</td>`).join('')}</tr>`).join('')}</tbody></table>`;
  // Export all matching rows, including pages beyond the visible one.
  let download:(()=>void)|undefined;
  function listing<T>({name,items,fields,cells,columns,exportRow,options='',placeholder='Filter records',none='No matching records',ico='list-filter'}: Listing<T>){
    const size=pageSize(params),total=items.length,last=Math.max(1,Math.ceil(total/size)),page=Math.min(last,currentPage(params)),offset=(page-1)*size;
    const local=items.slice(offset,offset+size).map((x,i)=>cells(x,offset+i));
    const getPage=(n: number,text: string)=>link(href(params,{page:n}),text,'ex-page');
    download=()=>exportCsv(name,[columns,...items.map(exportRow)]);
    return wrapper(name+` <span class="ex-count">${num(total)}</span>`,
      `<form class="ex-tools" data-ex-filter>
        <label class="ex-query">${icon('search',15)}<input type="search" name="q" value="${esc(query)}" aria-label="${esc(placeholder)}" placeholder="${esc(placeholder)}" maxlength="96" autocomplete="off" spellcheck="false"></label>
        ${options}<button class="ex-apply" type="submit">Filter</button>
        ${query||params.has('kind')||params.has('sort')?link(href(params,{q:'',kind:'',sort:'',page:1}),'Clear'):''}
      </form>`+
      (total?table(fields,local):notice(none))+
      `<div class="ex-pager">${choice('size','Rows',[10,25,50,100].map(n=>[n,n]),size)}
       <span>${total?num(offset+1)+'–'+num(Math.min(offset+size,total))+' of '+num(total):'0 results'}</span><div>
       ${page>1?getPage(page-1,icon('chevron-left',16)+' Previous'):''}
       ${page<last?getPage(page+1,'Next '+icon('chevron-right',16)):''}</div></div>`,
      `<button type="button" class="ex-plain" data-ex-csv${total?'':' disabled'}>${icon('download',15)}Export CSV</button>`,ico,'ex-list');
  }
  function summary(){
    const chartData=chartRows.map(b=>b.txs.length);
    const stats=`<div class="ex-metrics">
      ${tile('Block height',height(state.height),num(ledger.votes.length)+' tip votes','box')}
      ${tile('Transactions',num(all.length),pruned?'Retained blocks':'Finalized · all time','activity')}
      ${tile('Created tokens',num(rows.length),num(Object.keys(state.pools).length)+' funded pools','layers-3')}
      ${tile('Accounts',num(Object.keys(state.accounts).length),'Native ledger','wallet')}
      <div class="ex-pulse"><small>Transactions per block</small>${chart(chartData,'Transactions per block','blocks')||(pruned?'<p>One retained block</p>':'<p>Genesis · no activity yet</p>')}<span>Last ${chartData.length} block${chartData.length===1?'':'s'} · Peak ${num(Math.max(...chartData))}</span></div></div>`;
    const recentToken=(r: typeof rows[number],top: boolean)=>`<div class="ex-snapshot">${top?`<span class="ex-position">${r.popularityRank}</span>`:''}
      ${tokenLabel(r)}<div><b>${top?oth(r.volumeOth):num(r.holders)+' holder'+(r.holders===1?'':'s')}</b><small>${pruned?'Current':top?num(r.traders)+' trader'+(r.traders===1?'':'s'):height(r.createdHeight!)}</small></div>
      ${star(r.symbol,stars)}</div>`;
    const latest=wrapper('Created tokens',rows.slice(0,5).map(r=>recentToken(r,false)).join('')||notice('No tokens created yet',more('/tokens','Create a token')),more('/explorer/tokens'),'layers-3');
    const leaders=wrapper('Popular tokens',popular.slice(0,5).map(r=>recentToken(r,true)).join('')||notice('No token activity yet','<p>Rankings begin after a swap, filled limit order or direct transfer.</p>'),more('/explorer/popular','Rankings'),'chart-no-axes-combined');
    const recentBlocks=recent.slice(-6).reverse().map(b=>`<a class="ex-event" href="${route('block',String(b.height))}">${icon('box',21)}<span><b>Block #${num(b.height)}</b><small>${esc(shortDate(b.timestamp))}</small></span><span><b>${num(b.txs.length)} TX</b><small>${b.height?b.votes.length+' votes':'Genesis'}</small></span>${icon('chevron-right',15)}</a>`).join('');
    const recentTx=all.slice(0,6).map(t=>`<a class="ex-event" href="${route('tx',t.id)}">${icon('activity',21)}<span><b>${pretty(t.action.type)}</b><small>${cut(t.id,8)}</small></span><span><b>#${num(t.height)}</b><small>${esc(shortDate(t.time))}</small></span>${icon('chevron-right',15)}</a>`).join('');
    return stats+`<div class="ex-duo">${latest}${pruned?historyNotice():leaders}${wrapper('Latest blocks',recentBlocks,more('/explorer/blocks'),'box')}${wrapper('Latest transactions',recentTx||notice(pruned?'No retained transactions':'No transactions yet',more('/faucet','Request test OTH')))}</div>`;
  }
  function historyNotice(){
    return wrapper('Market history',notice('Full history required','<p>Use a full or archive mirror for token rankings, volume and price history.</p>'),'','chart-no-axes-combined');
  }
  function rankings() {
    const ranked=type==='popular',watch=type==='watchlist';
    if(pruned&&ranked)return historyNotice();
    const sort=params.get('sort')??'',kind=params.get('kind')??'';
    const items=(ranked?popular:rows).filter(r=>(!watch||stars.has(r.symbol))&&
      (kind==='pool'?r.liquidityOth>0:kind==='new'?!r.liquidityOth:true)&&filter([r.name,r.symbol,r.owner]));
    if(pruned)return listing({name:paths[type],items,ico:'layers-3',placeholder:'Symbol, name or issuer',
      fields:['Token','Holders','Price · OTH','Liquidity · OTH','Supply','Watch'],
      cells:r=>[tokenLabel(r),num(r.holders),rate(r.priceOth),atomic(r.liquidityOth),money(r.supply),star(r.symbol,stars)],
      columns:['symbol','name','issuer','holders','price_oth','liquidity_micro_oth','supply_atomic'],
      exportRow:r=>[r.symbol,r.name,r.owner,r.holders,r.priceOth,r.liquidityOth,r.supply]});
    if(sort==='liquidityOth'||sort==='holders'||sort==='swaps'||sort==='traders'||sort==='transfers')items.sort((a,b)=>b[sort]-a[sort]);
    if(sort==='volumeOth')items.sort((a,b)=>compare(BigInt(b.volumeOth),BigInt(a.volumeOth)));
    const sortMenu=choice('sort','Sort',[['',ranked?'Popularity':'Newest'],['holders','Holders'],['traders','Traders'],['swaps','Swaps'],['volumeOth','Volume'],['liquidityOth','Liquidity'],['transfers','Transfers']],sort);
    const kindMenu=choice('kind','Market',[['','All'],['pool','With pool'],['new','No pool']],kind);
    const fields=[ranked?'Rank':'Block','Token','Holders','Price · OTH','Volume · OTH','Liquidity · OTH','Traders','Transfers','Watch'];
    const text=ranked?'Ranked by distinct trading wallets, then gross OTH volume, direct transfers and newest issuance. Inactive tokens are excluded.':
      watch?'Stars are saved only in this browser, separately for each local network.':'All issuer-created tokens. Stars save tokens to this browser’s watchlist.';
    return `<p class="ex-caption">${text} Volume covers all finalized swaps and filled limit orders. Liquidity shows the pool’s OTH reserve.</p>`+
      listing({name:ranked?'Popular tokens':paths[type],items,fields,options:sortMenu+kindMenu,ico:'layers-3',
        placeholder:'Symbol, name or issuer',none:watch&&!stars.size?'Star a token to add it here':'No matching tokens',
        cells:r=>[ranked?'#'+r.popularityRank:height(r.createdHeight!),tokenLabel(r),num(r.holders),rate(r.priceOth),atomic(r.volumeOth),atomic(r.liquidityOth),num(r.traders),num(r.transfers),star(r.symbol,stars)],
        columns:['symbol','name','issuer','created_block','rank','holders','traders','price_oth','volume_micro_oth','liquidity_micro_oth','swaps','transfers','supply_atomic','locked_atomic','burned_atomic'],
        exportRow:r=>[r.symbol,r.name,r.owner,r.createdHeight,r.popularityRank,r.holders,r.traders,r.priceOth,r.volumeOth,r.liquidityOth,r.swaps,r.transfers,r.supply,r.locked,r.burned]});
  }
  function tokenDetail(){
    const r=rows.find(t=>t.symbol===id.toUpperCase());
    if(!r)return noRecord();
    const symbol=r.symbol,asset=state.tokens[symbol],pool=state.pools[symbol],holders=tokenHolders(state,symbol);
    const events=pruned?[]:tokenActivity(state,symbol),swaps=events.filter(e=>e.type==='swap'||e.type==='fillOrder');
    const history=events.filter(e=>['swap','createPool','addLiquidity','removeLiquidity'].includes(e.type)).slice(0,90).reverse();
    const samples=history.map(e=>e.priceOth).filter(v=>v!==null);
    const summary=wrapper('Token profile',profileView(asset)+
      kv('Issuer',acct(r.owner))+kv('Creation',r.createdTx?txLink(r.createdTx):'—')+
      kv('Supply',money(r.supply)+' '+symbol)+kv('Locked',money(r.locked))+kv('Burned',money(r.burned))+
      `<div class="ex-actions">${more('/tokens?asset='+symbol,'Open in studio')}${more('/tokens/controls?asset='+symbol,'Controls')}${pool?more('/swap?market='+symbol,'Open exchange'):''}</div>`,
      star(symbol,stars),'coins','ex-profile');
    const curve=pool?
      `<div class="ex-rate"><small>Pool ratio · OTH per ${symbol}</small><b>${rate(r.priceOth)}</b></div>`+
      (samples.length>1?
       `<div class="ex-trend">${chart(samples,'OTH per token across pool activity','price')}<div><span>Low ${rate(Math.min(...samples))}</span><span>${samples.length} pool events</span><span>High ${rate(Math.max(...samples))}</span></div></div>`:
       '<p class="ex-caption">Pool opened. Price history begins with the first swap.</p>')+
      kv('All-time volume',oth(r.volumeOth))+kv('OTH liquidity',oth(r.liquidityOth))+
      kv('Token reserve',money(r.tokenReserve)+' '+symbol)+
      kv('Creator rate',creatorFeeMilliPct(pool)/1000+'%')+kv('Fees collected',oth(r.creatorFees))+
      '<p class="ex-caption">The chart follows pool events in order. Prices are reserve ratios. Trade size and fees affect the amount received.</p>':
      notice('No funded pool','<p>The creator has not opened a trading pool for this token.</p>');
    const metrics=`<div class="ex-metrics ex-four">${tile('Holders',num(r.holders),'Wallets with a balance')}${tile('Transfers',num(r.transfers),'Direct token payments')}${tile('Swaps',num(r.swaps),num(r.traders)+' trading wallets')}${tile('Popularity',r.popularityRank?'#'+r.popularityRank:'—',more('/explorer/popular','See ranking'))}</div>`;
    const tabs=[['activity','Activity'],['holders','Holders'],['transfers','Transfers'],['swaps','Swaps']];
    const tab=pruned?'holders':tabs.find(([v])=>params.get('tab')===v)?.[0]||'activity';
    let ledgerRows;
    if(tab==='holders'){
      const concentration=holders.slice(0,10).reduce((total,x)=>total+x.sharePct,0);
      const visible=holders.map((h,i)=>({...h,rank:i+1})).filter(h=>filter([h.address]));
      ledgerRows=`<p class="ex-caption">Top ${Math.min(10,r.holders)} wallets hold ${pct(concentration)} of current supply. Balances include locked tokens. The pool is excluded from the wallet list.</p>`+
      listing({name:'Holders',items:visible,fields:['Rank','Address','Liquid','Locked','Total','Supply share'],ico:'users',placeholder:'Holder address',
        cells:h=>['#'+h.rank,acct(h.address)+(h.address===r.owner?'<small>Issuer</small>':''),money(h.liquid),money(h.locked),money(h.balance),`<span class="ex-share"><progress max="100" value="${h.sharePct}"></progress>${pct(h.sharePct)}</span>`],
        columns:['rank','address','liquid_atomic','locked_atomic','balance_atomic','supply_share_percent'],exportRow:h=>[h.rank,h.address,h.liquid,h.locked,h.balance,h.sharePct]});
    }else{
      const items=(tab==='swaps'?swaps:tab==='transfers'?events.filter(e=>['sendToken','transferFromToken'].includes(e.type)):events)
        .filter(e=>filter([e.from,e.to,e.signer,e.id,e.side,e.type,e.height]));
      const endpoints=(e: M.TokenEvent)=>{
        if(e.type==='swap')return e.side==='buy'?['Pool',e.from]:[e.from,'Pool'];
        if(e.type==='createPool'||e.type==='addLiquidity')return [e.from,'Pool'];
        if(e.type==='removeLiquidity')return ['Pool',e.from];
        if(e.type==='placeOrder')return [e.from,'Escrow'];
        if(e.type==='cancelOrder')return ['Escrow',e.to];
        return [e.from,e.to];
      };
      const wallet=(v: string|null)=>v?.startsWith('OTH')?v:'';
      const participant=(v: string|null)=>wallet(v)?acct(v!):v==='Pool'||v==='Escrow'?v:'—';
      ledgerRows=listing({name:symbol+' '+tab,items,placeholder:'Wallet, action or TX ID',
        fields:['Transaction','Action','Block','From','To',symbol,'Gross OTH','Fee · OTH'],
        cells:e=>[txLink(e.id)+`<small>${esc(shortDate(e.timestamp))}</small>`,pretty(e.type==='swap'&&e.side?e.side:e.type),height(e.height),
          ...endpoints(e).map(participant),
          e.amount===null?'—':money(e.amount),e.oth===null?'—':money(e.oth),e.creatorFee===null?'—':money(e.creatorFee)],
        columns:['id','time_utc','block','type','side','signer','source_wallet','destination_wallet','token_atomic','gross_micro_oth','creator_fee_micro_oth','post_price_oth'],
        exportRow:e=>[e.id,iso(e.timestamp),e.height,e.type,e.side,e.signer,...endpoints(e).map(wallet),e.amount,e.oth,e.creatorFee,e.priceOth]});
    }
    if(pruned)return `<div class="ex-duo">${summary}${historyNotice()}</div>`+ledgerRows;
    return `<div class="ex-duo">${summary}${wrapper('Market',curve,r.createdHeight===null?'':height(r.createdHeight!),'chart-candlestick')}</div>`+metrics+tabbar(tabs,tab)+ledgerRows;
  }
  function blockList(){
    const kind=params.get('kind')??'';
    const items=blocks.filter(b=>filter([b.height,b.hash,b.stateRoot])&&
      (kind==='filled'?b.txs.length:kind==='empty'?!b.txs.length:true)).reverse();
    return listing({name:'Blocks',items,ico:'box',placeholder:'Block, hash or state root',
      options:choice('kind','Contents',[['','All blocks'],['filled','With transactions'],['empty','Empty']],kind),
      fields:['Height','Local time','Transactions','Votes','Block hash','State root'],
      cells:b=>[height(b.height),esc(shortDate(b.timestamp)),num(b.txs.length),b.height?b.votes.length+' / '+seats:'Genesis',copied(b.hash),copied(b.stateRoot)],
      columns:['height','time_utc','transactions','votes','block_hash','parent_hash','state_root'],
      exportRow:b=>[b.height,iso(b.timestamp),b.txs.length,b.votes.length,b.hash,b.prevHash,b.stateRoot]});
  }
  function accountList(){
    const order=params.get('sort')??'';
    const rows=Object.entries<M.LocalAccount>(state.accounts).filter(([address])=>filter([address,address===state.treasury?'treasury':'']));
    const field=order==='staked'||order==='nonce'||order==='mined'?order:'balance';
    rows.sort(([,a],[,b])=>(b[field]||0)-(a[field]||0));
    return listing({name:'Accounts',items:rows,ico:'wallet',placeholder:'Wallet address',
      options:choice('sort','Sort',[['balance','Balance'],['staked','Bonded'],['mined','Mined'],['nonce','Nonce']],field),
      fields:['Address','Available OTH','Bonded OTH','Mined OTH','Nonce'],
      cells:([addr,x])=>[acct(addr)+(addr===state.treasury?'<small>Test treasury</small>':''),money(x.balance),money(x.staked),money(x.mined),num(x.nonce)],
      columns:['address','balance_micro_oth','bonded_micro_oth','mined_micro_oth','nonce'],exportRow:([addr,x])=>[addr,x.balance,x.staked,x.mined||0,x.nonce]});
  }
  const grantFor=(t: M.Transfer)=>t.action.type==='spend'?state.grants?.[t.action.id]:undefined;
  const destination=(t: M.Transfer)=>t.action.to||t.action.recipient||grantFor(t)?.to;
  const credit=(t: M.Transfer,addr?: string)=>t.paymentStatus==='staged'?undefined:
    addr&&grantFor(t)?.to===addr?t.action.amount:payoutCredit(t.action,addr);
  function valueFor(t: M.Transfer,addr?: string){
    const a=t.action;
    if(t.paymentStatus==='staged')return 'Staged · no credit';
    if(a.type==='multiTransfer')return oth(payoutCredit(a,addr)??payoutTotal(a.payments));
    if(a.type==='createToken')return money(a.supply)+' '+a.symbol;
    if(a.type==='createPool')return oth(a.oth);
    if(a.amount===undefined)return '—';
    return money(a.amount)+' '+esc(a.side==='buy'?'OTH':a.symbol||'OTH');
  }
  function transactionList(txs=all,addr?:string){
    const kind=params.get('kind')||'';
    const kinds=[...new Set<string>(txs.map(t=>t.action.type))].sort();
    const items=txs.filter(t=>(!kind||t.action.type===kind)&&
      (!query||filter([t.height,t.id,t.from,t.maker,destination(t),grantFor(t)?.owner,t.action.owner,t.action.memo,t.action.reference,t.action.type,t.action.symbol,t.action.outputSymbol])||
        t.action.payments?.some(p=>filter([p.to]))));
    return listing({name:'Transactions',items,ico:'receipt-text',placeholder:'Wallet, TX ID, symbol or memo',
      options:choice('kind','Action',[['','All actions'],...kinds.map(k=>[k,k.replace(/([a-z])([A-Z])/g,'$1 $2')])],kind),
      fields:['Transaction','Block','Action','Sender','Recipient',addr?'Amount · wallet':'Amount'],
      cells:t=>[txLink(t.id)+`<small>${esc(shortDate(t.time))}</small>`,height(t.height),
        `<span class="ex-type">${pretty(t.action.type)}</span>`,acct(t.from),
        t.action.type==='multiTransfer'?num(t.action.payments.length)+' wallets':destination(t)?acct(destination(t)):'—',
        (addr&&credit(t,addr)?'+':'')+valueFor(t,addr)],
      columns:['id','time_utc','height','action','sender','recipient','nonce','amount_display','reference'],
      exportRow:t=>[t.id,iso(t.time),t.height,t.action.type,t.from,destination(t),t.nonce,valueFor(t,addr),t.action.memo??t.action.reference]});
  }
  function blockDetail(){
    const b=blocks.find(b=>String(b.height)===id||b.hash.toLowerCase()===id.toLowerCase());
    if(!b&&pruned&&/^[1-9]\d*$/.test(id)&&Number(id)<state.firstHeight)
      return notice('Block pruned','<p>Use a full or archive mirror for this block.</p>'+more('/explorer/blocks','Retained blocks'));
    if(!b)return noRecord();
    const previous=b.height&&(!pruned||b.height>state.firstHeight)?more(route('block',String(b.height-1)),'Previous'):'';
    const next=b.height<state.height&&(!pruned||b.height)?more(route('block',String(b.height+1)),'Next'):'';
    const meta=kv('Finalized',b.height?esc(iso(b.timestamp)):'Genesis')+
      kv('Block hash',copied(b.hash,0))+kv('Previous hash',copied(b.prevHash,0))+kv('State root',copied(b.stateRoot,0))+
      kv('Signed by',b.votes.map(n=>'V0'+Number(typeof n==='number'?n:n.id)).join(' · ')||'Genesis')+
      '<div class="ex-actions">'+previous+next+more('/api/block/'+b.height,'Signed block JSON')+'</div>';
    return wrapper('Block #'+num(b.height),meta,more('/explorer/blocks','All blocks'),'box','panel ex-record')+transactionList(all.filter(t=>t.height===b.height));
  }
  function txDetail(){
    const t=all.find(x=>x.id===id.toUpperCase());
    if(!t)return noRecord();
    const block=blocks.find(b=>b.height===t.height);
    if(!block)return noRecord();
    const meta=kv('Transaction',copied(t.id,0))+kv('Sender',acct(t.from))+kv('Block',height(t.height))+
      kv('Time · UTC',esc(iso(t.time)))+kv('Nonce',num(t.nonce))+kv('Votes',block.votes.length+' / '+seats)+
      `<p class="ex-proof" data-ex-proof="${t.id}">Reading the node receipt…</p>`+
      `<div class="ex-actions">${more('/api/transaction/'+t.id,'Signed transaction JSON')}${more('/api/block/'+t.height,'Block JSON')}</div>`;
    const a=t.action,token=Object.hasOwn(state.tokens,a.symbol)?more(route('token',a.symbol),'Token detail'):'';
    const media=a.type==='publish'?more('/media/'+t.id,'Open publication'):'';
    const settlement=t.paymentStatus==='settled'?kv('Payment settled in',height(t.settlementHeight))+kv('Plan',copied(a.plan)):
      t.paymentStatus==='staged'?kv('Payment status','Staged · no funds moved'):'';
    const grant=grantFor(t);
    const details=settlement+actionDetails(a)+(a.to?kv('Recipient',acct(a.to)):'')+
      (grant?kv('Debited wallet',acct(grant.owner))+kv('Recipient',acct(grant.to)):'');
    return wrapper(t.paymentStatus==='staged'?'Staged instruction':'Finalized transaction',meta,more('/explorer/transactions','All transactions'),'circle-check','panel ex-record')+
      wrapper(pretty(a.type),details,media||token,'receipt-text','panel ex-record');
  }
  function accountDetail(){
    if(!validAddress(id))return noRecord();
    const ac=state.accounts[id];
    const related=all.filter(t=>[t.from,t.maker,destination(t),t.action.owner,t.action.spender,t.action.agent,t.action.sponsor].includes(id)||
      credit(t,id)!==undefined||state.grants?.[t.action.id]?.owner===id);
    // Delivery follows the final part in block order. A prefix included before
    // an ordinary transfer may settle later. Only one plan can settle per block.
    const plans=new Map();
    for(const t of related)if(t.paymentStatus==='settled'&&credit(t,id)!==undefined)plans.set(t.settlementHeight,t);
    const delivery=all.findLast(t=>t.paymentStatus==='settled'?
      t.action.part===t.action.parts-1&&plans.has(t.height):credit(t,id)!==undefined);
    const first=delivery?.paymentStatus==='settled'?plans.get(delivery.height):delivery;
    const metrics=kv('Address',copied(id,0))+kv('Available',oth(ac?.balance||0))+kv('Bonded',oth(ac?.staked||0))+
      kv('Mined rewards',oth(ac?.mined||0))+kv('Nonce',num(ac?.nonce||0))+
      (first?kv(pruned?'Earliest retained payment':'First incoming payment',txLink(first.id)):'')+
      (!ac&&!related.length?'<p class="ex-caption">No local activity recorded for this address.</p>':'');
    const tabs=[['activity','Activity'],['portfolio','Token balances'],['nfts','Collectibles']];
    const tab=tabs.find(([k])=>k===params.get('tab'))?.[0]||'activity';
    let list;
    if(tab==='portfolio'){
      const holdings=rows.filter(r=>filter([r.symbol,r.name])).flatMap(r=>{
        const holder=tokenHolders(state,r.symbol).find(h=>h.address===id);
        return holder?[{...r,...holder}]:[];
      });
      list=listing({name:'Token balances',items:holdings,
        fields:['Token','Liquid','Locked','Total','Supply share'],ico:'layers-3',placeholder:'Symbol or name',
        cells:r=>[tokenLabel(r),money(r.liquid),money(r.locked),money(r.balance),pct(r.sharePct)],
        columns:['symbol','liquid_atomic','locked_atomic','amount_atomic','share_percent'],exportRow:r=>[r.symbol,r.liquid,r.locked,r.balance,r.sharePct]});
    }else if(tab==='nfts'){
      list=listing({name:'Collectibles',items:Object.values<M.NFT>(state.nfts).filter(n=>n.owner===id&&filter([n.name,n.creator,n.id])),
        fields:['Collectible','Issued by','Issuance'],ico:'gallery-horizontal-end',placeholder:'Name, issuer or TX ID',
        cells:n=>[esc(n.name),acct(n.creator),txLink(n.id)],columns:['name','creator','id'],exportRow:n=>[n.name,n.creator,n.id]});
    }else list=transactionList(related,id);
    return wrapper(id===state.treasury?'Test treasury':'Account',metrics,more('/explorer/accounts','All accounts'),'wallet','panel ex-record')+
      tabbar(tabs,tab)+list;
  }
  const render:Record<string,()=>string>={overview:summary,tokens:rankings,popular:rankings,watchlist:rankings,token:tokenDetail,accounts:accountList,account:accountDetail,
    blocks:blockList,block:blockDetail,transactions:transactionList,tx:txDetail};
  const body=Object.hasOwn(render,type)?render[type]():noRecord();
  return {html:`<div class="ex-root">${top}${body}</div>`,download};
}
let pendingMount: {download?:(()=>void);state:M.State}|null;
function explorerView(ctx: Explorer){
  const {html,download}=renderExplorer(ctx);
  pendingMount={download,state:ctx.state};
  return html;
}
function mountExplorer({nav,notify,rpc}: M.UI<'nav'|'notify'|'rpc'>){
  const root=document.querySelector('.ex-root');
  if(!root||!pendingMount)return;
  const {download,state}=pendingMount;
  pendingMount=null;
  const params=new URLSearchParams(location.search);
  const tools=find(root, '[data-ex-filter]', HTMLFormElement)!;
  const apply=()=>nav(href(params,{...textFields(tools),page:1}));
  tools?.addEventListener('submit',event=>{
    event.preventDefault();
    event.stopPropagation();
    apply();
  });
  tools?.addEventListener('change',event=>{if(event.target instanceof HTMLSelectElement)apply()});
  const size=find(root, '[name=size]', HTMLSelectElement);
  size?.addEventListener('change',()=>nav(href(params,{size:size.value,page:1})));
  root.querySelector('[data-ex-csv]')?.addEventListener('click',()=>download?.());
  root.addEventListener('click',event=>{
    if (!(event.target instanceof Element)) return;
    const button=event.target.closest('[data-ex-watch]');
    if(!(button instanceof HTMLButtonElement))return;
    const symbol=button.dataset.exWatch;
    if(!symbol)return;
    if(!Object.hasOwn(state.tokens,symbol))return;
    const saved=readStars(state);
    if(saved.has(symbol))saved.delete(symbol);else saved.add(symbol);
    try{localStorage.setItem(keyFor(state),JSON.stringify([...saved]))}
    catch{notify('Browser storage is unavailable.',true);return}
    if(location.pathname==='/explorer/watchlist')return nav(location.pathname+location.search);
    root.querySelector('[data-ex-star-count]')!.textContent=String(saved.size);
    for(const target of findAll(root, '[data-ex-watch]', HTMLButtonElement)){
      if(target.dataset.exWatch===symbol)target.outerHTML=star(symbol,saved);
    }
    notify(saved.has(symbol)?'Added to watchlist':'Removed from watchlist');
  });
  const proof=find(root, '[data-ex-proof]', HTMLElement);
  if(!proof)return;
  const id=proof.dataset.exProof;
  rpc('transaction/'+id).then(record=>{
    if(!proof.isConnected)return;
    const b=state.blocks.find(b=>b.height===record.height);
    if(record.verified!==true||record.tx?.id!==id||!b||b.hash!==record.blockHash||record.votes!==b.votes.length||!b.txs.some(t=>t.id===id))
      throw Error('Receipt mismatch');
    proof.dataset.checked='yes';
    proof.textContent='Node verified the transaction signature and validator votes. This browser has not independently replayed the block.';
  }).catch(()=>{
    if(proof.isConnected)proof.textContent='Node verification unavailable or inconsistent with this view. Check the signed block before relying on this receipt.';
  });
}
export { csvCell, explorerView, mountExplorer };

