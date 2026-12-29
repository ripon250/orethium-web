type MarketSnapshot = Omit<M.Market,'createdAt'|'createdHeight'|'createdTx'|'lastActivity'> & {
  createdAt:number|null;createdHeight:number|null;createdTx:string|null;lastActivity:number|null;
};
type Reserve = Pick<M.Pool,'oth'|'token'|'supply'|'tiered'|'creatorFeeBps'> & {units?:number};
type Book = {ordinal:number;traders:Set<string>;pool:Reserve|null;supply:number;volume:bigint;
  locks:Map<string,number>;events:M.TokenEvent[];summary:MarketSnapshot};
import type * as M from './models.js';
// Read-only, deterministic projections of committed Orethium history. No wall clock,
// remote prices or browser APIs. Pass the complete ordered block list at the same tip.
import { creatorFeeMilliPct } from './tiers.js';

const integer = (n: bigint) => n <= BigInt(Number.MAX_SAFE_INTEGER) ? Number(n) : String(n);
const byText = (a: string|bigint,b: string|bigint) => a<b ? -1 : a>b ? 1 : 0;
const transfers = new Set(['sendToken','transferFromToken']);
const kinds = new Set(['createToken','createPool','swap','fillOrder','cancelOrder','addLiquidity','removeLiquidity','placeOrder',...transfers,'burnToken','lockToken',
  'unlockToken','approveToken','revokeToken','fundStream','claimStream']);

export function tokenHolders(state: M.State,symbol: string) {
  if (!Object.hasOwn(state.tokens,symbol)) return [];
  const {balances,locks={},supply}=state.tokens[symbol];
  const locked=new Map<string,number>();
  for(const {owner,amount} of Object.values<M.TokenLock>(locks))locked.set(owner,(locked.get(owner)||0)+amount);
  // A vested grant cannot be redirected. Unclaimed units belong to the fixed
  // beneficiary for ownership projections, but cannot be spent until claimed.
  for(const s of Object.values<M.Stream>(state.streams ?? {})) {
    if(s.symbol===symbol)locked.set(s.to,(locked.get(s.to)||0)+(s.amount-s.claimed));
  }
  for(const o of Object.values<M.Order>(state.limitOrders??{}))if(o.side==='sell'&&o.symbol===symbol)
    locked.set(o.maker,(locked.get(o.maker)??0)+o.token);
  const addresses=new Set([...Object.keys(balances),...locked.keys()]);
  return [...addresses].map(address=>{
    const liquid=balances[address]||0, reserved=locked.get(address)||0, balance=liquid+reserved;
    return {address,liquid,locked:reserved,balance,sharePct:supply?balance/supply*100:0};
  }).filter(row=>row.balance>0).sort((a,b)=>b.balance-a.balance||byText(a.address,b.address));
}

// Swap actions store input and a signed minimum, never actual output. Replay
// reserve changes from pool creation using the same integer rounding as the ledger.
// The OTH leg records gross value, including the creator fee once on both sides.
function settle(pool: Reserve,action: {amount:number;side:string}) {
  const buy=action.side==='buy', input=action.amount;
  const rate=BigInt(creatorFeeMilliPct(pool));
  const fee=(n: number)=>Number(BigInt(n)*rate/100000n);
  const paid=buy?input-fee(input):input;
  const weighted=BigInt(paid)*9970n;
  const gross=Number(BigInt(buy?pool.token:pool.oth)*weighted/
    (BigInt(buy?pool.oth:pool.token)*10000n+weighted));
  const amount=buy?gross:input,oth=buy?input:gross,creatorFee=fee(oth);
  pool.oth+=buy?paid:-gross;
  pool.token+=buy?-gross:input;
  return {amount,oth,creatorFee};
}

// Replay both legs under the original transaction ID. The intermediate sale
// must be replayed even for a query that filters on just the destination.
function* projectAction(tx: M.Entry,books: Map<string,Book>,streams: Map<string,M.Action&{claimed:number}>,orders: Map<string,M.Action>,at: number) {
  const a=tx.action;
  // A closed order no longer exists in state.limitOrders. Join it to its
  // original offer so the token history retains both wallets and cancellations.
  if(a.type==='placeOrder')orders.set(tx.id,{...a,maker:tx.from});
  if(a.type==='fillOrder'||a.type==='cancelOrder'){
    const offer=orders.get(a.id);
    if(!offer)throw Error('Token activity requires complete order history.');
    orders.delete(a.id);
    yield {...offer,...a};
    return;
  }
  if (a.type==='swapRoute') {
    const pool=books.get(a.symbol)?.pool;
    if(!pool)throw Error('Token activity requires complete route history.');
    const sale={type:'swap',side:'sell',symbol:a.symbol,amount:a.amount};
    const {oth,creatorFee}=settle({...pool},sale);
    yield sale as M.Action;
    yield {type:'swap',side:'buy',symbol:a.outputSymbol,amount:oth-creatorFee} as M.Action;
    return;
  }
  if(a.type==='fundStream' && a.symbol!=='OTH')streams.set(tx.id,{...a,claimed:0});
  if(a.type==='claimStream') {
    const s=streams.get(a.id);
    if(!s)return;
    const earned=at>=s.endsAt?s.amount:Number(
      BigInt(s.amount)*BigInt(at-s.startsAt)/BigInt(s.endsAt-s.startsAt));
    yield {...a,symbol:s.symbol,to:s.to,amount:earned-s.claimed};
    s.claimed=earned;
    return;
  }
  yield a;
}

function collect(state: M.State,blocks: M.Block[],only?:string) {
  const map=new Map<string,Book>();
  const streams=new Map<string,M.Action & {claimed:number}>(),orders=new Map<string,M.Action>();
  for(const t of Object.values<M.Token>(state.tokens)){
    const pool=state.pools?.[t.symbol];
    const people=tokenHolders(state,t.symbol);
    const initialSupply=t.initialSupply??t.supply;
    map.set(t.symbol,{ordinal:0,traders:new Set(),pool:null,supply:initialSupply,volume:0n,locks:new Map(),events:[],
      summary:{symbol:t.symbol,name:t.name,owner:t.owner,supply:t.supply,initialSupply,burned:t.burned||0,
        locked:people.reduce((n,x)=>n+x.locked,0),holders:people.length,transfers:0,swaps:0,
        traders:0,volumeOth:0,liquidityOth:pool?.oth||0,tokenReserve:pool?.token||0,
        priceOth:pool?.token?pool.oth/pool.token:null,creatorFees:t.creatorFees||0,
        createdAt:null,createdHeight:null,createdTx:null,lastActivity:null,popularityRank:null}});
  }
  let ordinal=0;
  for(const block of blocks||[])for(const tx of block.txs)for(const action of projectAction(tx,map,streams,orders,block.timestamp)) {
    const {type,symbol}=action;
    const book=map.get(symbol);
    if(!book || !kinds.has(type))continue;
    const m=book.summary;
    m.lastActivity=block.timestamp;
    const event:M.TokenEvent & {route?:string[]}={id:tx.id,height:block.height,timestamp:block.timestamp,type,
      from:type==='transferFromToken'?action.owner:tx.from, signer:tx.from,
      to:action.to??action.spender??null,side:action.side??null,amount:action.amount??null,
      oth:null,creatorFee:null,priceOth:null};
    switch(type) {
      case 'createToken':
        book.ordinal=++ordinal;
        m.createdAt=block.timestamp;m.createdHeight=block.height;m.createdTx=tx.id;
        event.amount=action.supply;event.to=tx.from;
        break;
      case 'createPool':
        book.pool={oth:action.oth,token:action.token,supply:book.supply,
          tiered:state.tokens[symbol].tiered,creatorFeeBps:state.tokens[symbol].creatorFeeBps};
        event.oth=action.oth;event.amount=action.token;
        break;
      case 'placeOrder':event.amount=action.token;event.oth=action.oth;break;
      case 'cancelOrder':
        event.to=action.maker;
        event.amount=action.side==='sell'?action.token:null;
        event.oth=action.side==='buy'?action.oth:null;
        break;
      case 'fillOrder':
        event.from=action.side==='sell'?action.maker:tx.from;
        event.to=action.side==='sell'?tx.from:action.maker;
        event.amount=action.token;event.oth=action.oth;
        event.creatorFee=Number(BigInt(action.oth)*BigInt(creatorFeeMilliPct(book.pool!))/100000n);
        book.volume+=BigInt(action.oth);book.traders.add(tx.from).add(action.maker);m.swaps++;break;
      case 'addLiquidity':case 'removeLiquidity':{
        const p=book.pool!,adding=type==='addLiquidity',total=BigInt(p.units??1000000);
        const part=(x: number)=>Number((BigInt(x)*BigInt(action.shares)+(adding?total-1n:0n))/total);
        event.oth=part(p.oth);event.amount=part(p.token);
        const sign=adding?1:-1;
        p.oth+=sign*event.oth;p.token+=sign*event.amount;p.units=Number(total)+sign*action.shares;
        break;
      }
      case 'swap': {
        if(!book.pool)throw Error('Token activity requires complete pool history.');
        const trade=settle(book.pool,action);
        Object.assign(event,trade);
        if(tx.action.type==='swapRoute')event.route=[tx.action.symbol,'OTH',tx.action.outputSymbol];
        book.volume+=BigInt(trade.oth);
        book.traders.add(tx.from);m.swaps++;
        break;
      }
      case 'sendToken':case 'transferFromToken':m.transfers++;break;
      case 'burnToken':book.supply-=action.amount;if(book.pool)book.pool.supply=book.supply;break;
      case 'lockToken':book.locks.set(tx.id,action.amount);break;
      case 'unlockToken':event.amount=book.locks.get(action.id)??null;book.locks.delete(action.id);break;
    }
    if(only===symbol){
      if(book.pool?.token)event.priceOth=book.pool.oth/book.pool.token;
      book.events.push(event);
    }
  }
  return map;
}

export function tokenMarkets(state: M.State,blocks=state.blocks) {
  const books=[...collect(state,blocks).values()];
  for(const {summary:m,traders,volume} of books) {
    m.traders=traders.size;
    m.volumeOth=integer(volume);
  }
  const active=books.filter(({summary:m})=>m.transfers || m.swaps);
  active.sort((a,b)=>b.summary.traders-a.summary.traders || byText(b.volume,a.volume) ||
    b.summary.transfers-a.summary.transfers || b.ordinal-a.ordinal || byText(a.summary.symbol,b.summary.symbol));
  active.forEach(({summary},i)=>{summary.popularityRank=i+1});
  return books.sort((a,b)=>b.ordinal-a.ordinal || byText(a.summary.symbol,b.summary.symbol))
    .map(book=>book.summary);
}

export function tokenActivity(state: M.State,symbol: string,blocks=state.blocks) {
  if(typeof symbol!=='string'||!Object.hasOwn(state.tokens,symbol))return [];
  return collect(state,blocks,symbol).get(symbol)!.events.reverse();
}
