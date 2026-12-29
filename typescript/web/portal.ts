// The portal has its own origin and genesis. No key material is persisted
// here. Only a signed envelope can cross the wallet-to-ledger boundary.
import {createWallet,unlock,sign,validAddress} from './crypto.js';

type Vault = Awaited<ReturnType<typeof createWallet>>['vault'];
type Wallet = Awaited<ReturnType<typeof unlock>>;
type Head = {genesis:string;network:string;tip:string;height:number;leaderOrder:number[]};
type Holding = {account:{nonce:number;balance:number;staked:number;mined:number;rewards:number};
  tokens:{rows:{symbol:string;balance:number}[];next:string|null};head:Head};
type Work = {network:string;epoch:number;nonce:number;from:string;networkBits?:number};
type Projection = {job:Work|null;challenge:string|null;solution:number|null;head:Head;emission:{reward:number;closed:boolean}};
type Review = {action:Record<string,unknown>;nonce:number;tip:string;key:Wallet};
type Pair = {owner:string;file:{network:string;from:string;port:number;token:string}};
const el=(id:string)=>document.getElementById(id)!;
const button=(id:string)=>{const element=el(id);if(!(element instanceof HTMLButtonElement))throw Error('Missing button '+id);return element};
const input=(id:string)=>{const element=el(id);if(!(element instanceof HTMLInputElement))throw Error('Missing input '+id);return element};
const select=(id:string)=>{const element=el(id);if(!(element instanceof HTMLSelectElement))throw Error('Missing select '+id);return element};
const modal=(id:string)=>{const element=el(id);if(!(element instanceof HTMLDialogElement))throw Error('Missing modal '+id);return element};
const say=(id:string,s:string)=>{el(id).textContent=s};
const note=(s:string)=>say('note',s);
const amount=(n:number)=>(n/1e6).toLocaleString('en-US',{maximumFractionDigits:6});
const dialog=modal('approve');
let key:Wallet|undefined,vault:Vault|undefined,review:Review|undefined;
let account:Holding|undefined,genesis='',network='',cursor='',sequence=0,refresher=0;
let worker:Worker|undefined,owner='',round=0,running=false,busy=false;
let idle=Date.now();
const lockMessage='Locked. Open your encrypted backup to continue.';
function save(name:string,content:unknown){
  const url=URL.createObjectURL(new Blob([JSON.stringify(content)],{type:'application/json'}));
  const a=document.createElement('a');
  a.download=name;a.href=url;a.click();
  setTimeout(()=>URL.revokeObjectURL(url),30000);
}
async function rpc<T>(method:string,params:unknown[]=[]):Promise<T>{
  const id=++sequence;
  const res=await fetch('/rpc',{method:'POST',credentials:'omit',redirect:'error',cache:'no-store',
    headers:{'Content-Type':'application/json','X-OTH-Portal':'1'},signal:AbortSignal.timeout(55000),
    body:JSON.stringify({jsonrpc:'2.0',id,method,params})});
  if(!res.ok)throw Error('Request rejected. Check the validator and pairing status.');
  const data=await res.json();
  if(data.id!==id||data.error||!data.result)throw Error('No verified result. Check the network before retrying.');
  return data.result;
}
function check(head:Head){
  if(!head||!head.genesis||!head.network||(genesis&&(head.genesis!==genesis||head.network!==network)))
    throw Error('Network changed. Lock the wallet and reload.');
  if(!genesis){
    genesis=head.genesis;network=head.network;
    say('genesis',genesis);
    const validator=select('validator');
    for(let i=1;i<=head.leaderOrder.length;i++)validator.add(new Option('Validator '+i,String(i)));
  }
}
function controls(){
  for(const id of ['pair','start','review'])button(id).disabled=!key||busy||running||!account;
  button('stop').disabled=!running;
  button('lock').disabled=!key;
  button('open').disabled=button('create').disabled=busy||!!key;
  el('payments').hidden=!key;el('access').hidden=!!key;
}
function clearBalances(){
  account=undefined;
  say('balance','—');say('holdings','Test assets only');
  say('tokens',key?'Waiting for a verified balance.':'Open a wallet to view token balances.');
  el('more').hidden=true;
}
async function refresh(){
  const run=++refresher;
  const current=key;
  const history=await rpc<{head:Head;blocks:{height:number;transactions:number;votes:number}[]}>('oth_recentBlocks',[4]);
  const rewards=await rpc<{head:Head;bits:number;emission:{reward:number}}>('oth_getMining');
  const holding=current?await rpc<Holding>('oth_portfolio',[current.address,cursor,6]):undefined;
  if(run!==refresher||current!==key)return;
  check(history.head);check(rewards.head);
  say('connection','✓ Verified · Block '+history.head.height);
  say('reward',amount(rewards.emission.reward)+' OTH');say('bits',rewards.bits+' bits');
  const rows=history.blocks.map(b=>{
    const line=document.createElement('div'),left=document.createElement('span'),right=document.createElement('span');
    line.className='entry';left.textContent='#'+b.height;right.textContent=b.transactions+' TX · '+b.votes+' VOTES';line.append(left,right);return line;
  });
  el('blocks').replaceChildren(...rows);
  if(!rows.length)say('blocks','Genesis · waiting for the first payment');
  if(current&&holding){
    check(holding.head);
    account=holding;
    const a=holding.account;
    say('balance',amount(a.balance));
    say('holdings',amount(a.staked)+' staked · '+amount(a.mined)+' mined · '+amount(a.rewards)+' rewards');
    say('tokens',holding.tokens.rows.map(t=>t.symbol+'  '+amount(t.balance)).join('\n')||'No token holdings at this tip.');
    el('more').hidden=!holding.tokens.next&&!cursor;
    say('more',holding.tokens.next?'Next token page':'First token page');
  }
  controls();
}
async function schedule(){
  try{await refresh()}catch{
    say('connection','Verification unavailable');clearBalances();controls();
  }finally{setTimeout(schedule,4000)}
}
function stop(){
  round++;running=false;
  worker?.terminate();worker=undefined;
  const old=owner;owner='';
  if(old)void rpc('oth_closeWorker',[old]).catch(()=>{});
  say('mining','Mining stopped. A submitted claim may still finalize.');say('command','Awaiting pairing');controls();
}
function lock(){
  stop();dialog.close();review=undefined;key?.secretKey.fill(0);
  key=undefined;vault=undefined;cursor='';refresher++;clearBalances();
  for(const id of ['to','amount','password','backup'])input(id).value='';
  say('address','Open an encrypted wallet to continue.');say('summary','');controls();note(lockMessage);
}
function on(id:string,fn:()=>void|Promise<void>){
  el(id).onclick=async()=>{try{await fn()}catch(e){note(e instanceof Error?e.message:'Request failed.')}finally{controls()}};
}
function backup(){if(vault)save('OTH-'+vault.address.slice(-8)+'.json',vault)}
async function access(create:boolean){
  if(busy||key)return;
  busy=true;controls();
  const password=input('password').value;input('password').value='';
  const ticket=round;
  try{
    if(create&&password.length<16)throw Error('Choose a password of 16 or more characters.');
    if(!genesis)await refresh();
    let sealed:Vault,opened:Wallet;
    if(create){
      const generated=await createWallet(password,4);
      sealed=generated.vault;opened=generated.wallet;
    }else{
      const file=input('backup').files?.[0];
      if(!file||file.size>16384)throw Error('Select an encrypted backup under 16 KB.');
      const {format,address,data,salt,iv}=JSON.parse(await file.text());
      sealed={format,address,data,salt,iv};
      opened=await unlock(sealed,password);
    }
    if(!opened||typeof opened!=='object')throw Error('Wallet backup did not unlock.');
    if(opened.algorithm!==4||ticket!==round){opened.secretKey.fill(0);throw Error('Use a Suite 04 wallet.')}
    vault=sealed;key=opened;idle=Date.now();
    say('address',opened.address);
    if(create)backup();
    note('Suite 04 unlocked. Confirm the network before signing. Automatic lock after five minutes of inactivity outside mining.');
    await refresh();
  }finally{busy=false}
}
function units(){
  const raw=input('amount').value.trim();
  if(!/^(0|[1-9]\d{0,9})(?:\.\d{1,6})?$/.test(raw))throw Error('Enter an exact OTH amount with up to six decimal places.');
  const [whole,fraction='']=raw.split('.');
  const n=Number(whole)*1e6+Number(fraction.padEnd(6,'0'));
  if(!Number.isSafeInteger(n)||n<1||n>1e15)throw Error('Invalid amount.');
  return n;
}
function operation(){
  const type=select('operation').value;
  el('recipient').hidden=type!=='transfer';el('seat').hidden=!['stake','unstake'].includes(type);
  el('units').hidden=type==='claimRewards';
}
async function submit(r:Review){
  if(key!==r.key||r.action.network!==network)throw Error('Wallet changed.');
  const tx=sign(r.key,r.nonce,r.action);
  note('Awaiting a verified receipt for '+tx.id);
  try{
    const receipt=await rpc<{head:Head;ids:string[];previousTip:string}>('oth_submitActions',[r.tip,[tx]]);
    check(receipt.head);
    if(receipt.ids.length!==1||receipt.ids[0]!==tx.id||receipt.previousTip!==r.tip)throw Error();
    if(key===r.key)note('Confirmed in block #'+receipt.head.height+' · '+tx.id);
  }catch{throw Error('Unconfirmed. Inspect the original ID before retrying · '+tx.id)}
  await refresh();
}
on('create',()=>access(true));on('open',()=>access(false));on('save',backup);on('lock',lock);
on('more',async()=>{cursor=account?.tokens.next||'';await refresh()});
on('cancel',()=>{review=undefined;dialog.close()});
el('operation').onchange=operation;
on('review',()=>{
  if(!key||!account||running||busy)return;
  const type=select('operation').value;
  const action:Record<string,unknown>={type,network};
  if(type!=='claimRewards')action.amount=units();
  if(type==='transfer'){
    const to=input('to').value.trim();
    if(!validAddress(to)||to===key.address)throw Error('Enter a different valid OTH address.');
    action.to=to;action.memo='';
  }else if(type==='stake'||type==='unstake')action.validator=Number(select('validator').value);
  else if(type!=='claimRewards')throw Error('Unknown action.');
  const nonce=account.account.nonce+1;
  review={action,tip:account.head.tip,nonce,key};
  say('summary',[type.toUpperCase(),action.amount?amount(Number(action.amount))+' OTH':'',
    action.to?'TO\n'+action.to:'',action.validator?'VALIDATOR '+action.validator:'',
    'FROM\n'+key.address,'NETWORK\n'+network,'NONCE '+nonce].filter(Boolean).join('\n\n'));
  dialog.showModal();
});
on('send',async()=>{
  if(!review||running||busy)return;
  const r=review;review=undefined;dialog.close();busy=true;controls();
  try{await submit(r)}finally{busy=false}
});
const delay=(ms:number)=>new Promise<void>(ok=>setTimeout(ok,ms));
function mine(hex:string,bits:number,roundId:number){
  return new Promise<number|undefined>((resolve,reject)=>{
    const w=new Worker('/pow-worker.js');worker=w;
    const timer=setInterval(()=>{if(round!==roundId)finish()},250);
    function finish(value?:number){clearInterval(timer);w.terminate();if(worker===w)worker=undefined;resolve(value)}
    w.onerror=()=>{clearInterval(timer);w.terminate();reject(Error('Mining worker failed.'))};
    w.onmessage=({data})=>{
      if(round!==roundId)return finish();
      if(Number.isInteger(data.solution))return finish(data.solution);
      if(data.finished)return finish();
      say('mining','CPU active · '+Number(data.attempts).toLocaleString('en-US')+' attempts · Stop to end automatic claims.');
    };
    w.postMessage({hex,bits,start:crypto.getRandomValues(new Uint32Array(1))[0]});
  });
}
async function begin(paired:boolean){
  const current=key;
  if(!current||busy||running||!account)return;
  const ticket=++round;
  running=true;controls();
  try{
    if(paired){
      const pair=await rpc<Pair>('oth_openWorker',[current.address]);
      if(ticket!==round){await rpc('oth_closeWorker',[pair.owner]);return}
      owner=pair.owner;
      if(pair.file.network!==network||pair.file.from!==current.address||pair.file.port!==Number(location.port))throw Error('Pair mismatch.');
      save('oth-worker.json',pair.file);
      say('command','oth mine oth-worker.json '+genesis+' 1');
      el('command').closest('details')!.open=true;
    }
    while(ticket===round&&key===current){
      const next=await rpc<Projection>('oth_walletJob',[current.address,owner]);
      if(ticket!==round)break;
      check(next.head);
      const job=next.job;
      if(!job||!next.challenge){
        if(next.emission.closed)throw Error('Emission closed.');
        say('mining','Waiting for the next reward slot. Automatic claims are enabled.');
        await delay(5000);continue;
      }
      if(job.network!==network||job.from!==current.address)throw Error('Job mismatch.');
      let solution=next.solution;
      if(!paired){
        const value=await mine(next.challenge,job.networkBits??18,ticket);
        if(value===undefined||ticket!==round)continue;
        solution=value;
      }
      if(solution===null){say('mining','Paired · waiting for a proof from the local worker.');await delay(1500);continue}
      const fresh=await rpc<Projection>('oth_walletJob',[current.address,owner]);
      if(ticket!==round)break;
      check(fresh.head);
      if(fresh.challenge!==next.challenge||fresh.job?.networkBits!==job.networkBits)continue;
      say('mining','Signing the claim for this wallet.');
      await submit({key:current,tip:fresh.head.tip,nonce:job.nonce,action:{type:'mine',network,epoch:job.epoch,solution}});
    }
  }finally{if(ticket===round)stop()}
}
on('start',()=>begin(false));on('pair',()=>begin(true));on('stop',stop);
for(const event of ['pointerdown','keydown'])addEventListener(event,()=>{idle=Date.now()});
setInterval(()=>{if(key&&!running&&Date.now()-idle>=300000)lock()},5000);
addEventListener('pagehide',lock);
controls();void schedule();
