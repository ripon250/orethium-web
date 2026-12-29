export type NoteScope = {network:string; from:string; to:string};
export type Payment = {format:string; network:string; to:string; amount:number; reference:string; expiresAt:number};
// Shared by browser and SDK. No secrets are persisted here.
const utf8=new TextEncoder();
const b64:(buffer:ArrayBuffer|Uint8Array)=>string=value=>btoa(String.fromCharCode(...new Uint8Array(value)));
function decode(s:string,min:number,max=min){
  if(typeof s!=='string'||s.length>4*Math.ceil(max/3))throw Error('Invalid encoded length');
  const bytes=Uint8Array.from(atob(s),c=>c.charCodeAt(0));
  if(bytes.length<min||bytes.length>max||b64(bytes)!==s)throw Error('Invalid encoding');
  return bytes;
}
function scope({network,from,to}:NoteScope){
  if(typeof network!=='string'||!/^[0-9a-f]{64}$/.test(network)||
    ![from,to].every(x=>typeof x==='string'&&/^OTH[A-Za-z2-7]{58}$/.test(x))||from===to)
    throw Error('Choose two different wallets on this network');
  return utf8.encode(JSON.stringify(['OTH/SEALED/1',network,from,to]));
}
export async function sealMemo(text:string,{network,from,to}:NoteScope){
  if(typeof text!=='string'||!text.isWellFormed())throw Error('Enter valid UTF-8 text');
  const additionalData=scope({network,from,to});
  const bytes=utf8.encode(text);
  if(!bytes.length||bytes.length>2048)throw Error('Enter 1 to 2,048 UTF-8 bytes');
  const iv=crypto.getRandomValues(new Uint8Array(12));
  const key=await crypto.subtle.generateKey({name:'AES-GCM',length:256},true,['encrypt']);
  const packet=await crypto.subtle.encrypt({name:'AES-GCM',iv,additionalData,tagLength:128},key,bytes);
  return {key:b64(await crypto.subtle.exportKey('raw',key)),action:{type:'sealedNote',to,iv:b64(iv),ciphertext:b64(packet)}};
}
export async function openMemo(raw:string,tx:{from:string;action:{network:string;to:string;iv:string;ciphertext:string;type:string}}){
  try{
    const {network,to,iv,ciphertext,type}=tx.action;
    if(type!=='sealedNote')throw Error();
    const additionalData=scope({network,from:tx.from,to});
    const key=await crypto.subtle.importKey('raw',decode(raw,32),'AES-GCM',false,['decrypt']);
    const data=await crypto.subtle.decrypt({name:'AES-GCM',iv:decode(iv,12),additionalData,tagLength:128},key,decode(ciphertext,17,2064));
    return new TextDecoder('utf-8',{fatal:true,ignoreBOM:true}).decode(data);
  }catch{throw Error('Cannot authenticate this note. Check the key and transaction.')}
}
export function readRequest(r:Payment,network:string,validAddress:(address:string)=>boolean,now=Date.now()){
  if(!r||Object.getPrototypeOf(r)!==Object.prototype||
     Object.keys(r).sort().join(',')!=='amount,expiresAt,format,network,reference,to'||
     r.format!=='OTH-PAY-1'||typeof network!=='string'||!/^[a-f0-9]{64}$/.test(network)||r.network!==network||
     !validAddress(r.to)||!Number.isSafeInteger(r.amount)||r.amount<=0||r.amount>1e15||
     typeof r.reference!=='string'||!/^[A-Za-z0-9_-]{4,48}$/.test(r.reference)||
     !Number.isSafeInteger(r.expiresAt)||r.expiresAt<=now||r.expiresAt>now+86400000)
    throw Error('Invalid, expired or wrong-network payment request');
  return {type:'requestPay',to:r.to,amount:r.amount,reference:r.reference,expiresAt:r.expiresAt};
}
export function ballotStatus(p:{closes:number;yes:number;no:number;total:number;reviewAt:number},time:number){
  if(time<p.closes)return 'Voting open';
  if((p.yes+p.no)*3<p.total)return 'No quorum';
  if(p.yes<=p.no)return 'Declined';
  return time<p.reviewAt?'Review delay':'Recommended';
}

export type Recipient = {to:string;amount:number};
export type HandoffAction = {network:string} & (
  | ({type:'transfer';memo:string} & Recipient)
  | {type:'multiTransfer';memo:string;payments:Recipient[]}
  | {type:'stake'|'unstake';validator:number;amount:number}
  | {type:'claimRewards'|'cancelRotation'|'cancelRecovery'}
  | ({type:'sendToken';symbol:string} & Recipient)
  | {type:'revokeToken';symbol:string;spender:string;expected:number}
  | {type:'unlockToken';symbol:string;id:string}
  | {type:'transferNft';id:string;to:string}
  | {type:'cancelPayment'|'claimEscrow'|'refundEscrow'|'claimStream'|'refundMilestone'|'cancelOrder'|
      'revoke'|'revokeSponsor'|'shieldCancel'|'shieldVeto'|'shieldRetire'|'revokeFile';id:string}
  | {type:'vote'|'voteChange';id:string;yes:boolean}
  | {type:'shieldAdd'|'shieldRemove';to:string}
  | ({type:'shieldSend';delayMs:number} & Recipient)
  | ({type:'createEscrow';unlockAt:number;expiresAt:number} & Recipient)
  | {type:'lockToken';symbol:string;amount:number;unlockAt:number}
);
export type Handoff = {format:'OTH-REQUEST-1';chainId:string;from:string;nonce:number;action:HandoffAction};

// Parse before displaying or signing. Construct a fresh, deterministic projection
// so the native reply can be compared independent of JSON property order.
export function readHandoff(input:unknown,from:string,valid:(address:string)=>boolean,extended:boolean):Handoff {
  function exact(value:unknown, keys:string[]):asserts value is Record<string,unknown> {
    if(!value || Object.getPrototypeOf(value)!==Object.prototype ||
       Object.keys(value).length!==keys.length || !keys.every(k=>Object.hasOwn(value,k)))
      throw Error('Unexpected request fields.');
  }
  function units(n:unknown,limit=1e15) {
    if(typeof n!=='number'||!Number.isSafeInteger(n)||n<1||n>limit)throw Error('Check the amount or sequence number.');
    return n;
  }
  function recipient(to:unknown) {
    if(typeof to!=='string'||to===from||!valid(to))throw Error('Check the recipient address and letter case.');
    return to;
  }
  function symbol(value:unknown) {
    if(typeof value!=='string'||!/^[A-Z][A-Z0-9]{1,11}$/.test(value)||value==='OTH')throw Error('Invalid issued token symbol.');
    return value;
  }
  function id(value:unknown) {
    if(typeof value!=='string'||!/^[0-9A-F]{64}$/.test(value))throw Error('Invalid transaction ID.');
    return value;
  }
  exact(input,['format','chainId','from','nonce','action']);
  if(input.format!=='OTH-REQUEST-1'||input.chainId!=='orethium-local-1'||input.from!==from||!valid(from))
    throw Error('Expected a local request for this wallet.');
  const nonce=units(input.nonce,Number.MAX_SAFE_INTEGER);
  const a=input.action as Record<string,unknown>;
  if(!a||typeof a!=='object'||!('type' in a)||!('network' in a))throw Error('Missing action or network.');
  const {network,type}=a;
  if(typeof network!=='string'||!/^[a-f0-9]{64}$/.test(network))throw Error('Use the exact 64-character network ID.');
  if(type!=='transfer'&&!extended)throw Error('This action requires a Hybrid 04 wallet.');
  const fields=['type','network'];
  let action:HandoffAction;
  switch(type){
    case 'transfer':
    case 'multiTransfer': {
      const memo='memo' in a?a.memo:'';
      if(typeof memo!=='string'||memo.length>120||(memo&&!memo.trim())||/[\p{Cc}\p{Cf}\p{Zl}\p{Zp}\p{Cs}]/u.test(memo))
        throw Error('Memo must contain up to 120 printable characters.');
      if('memo' in a)fields.push('memo');
      if(type==='transfer'){
        exact(a,[...fields,'to','amount']);
        action={type,network,to:recipient(a.to),amount:units(a.amount),memo};
      }else{
        exact(a,[...fields,'payments']);
        if(!Array.isArray(a.payments)||!a.payments.length||a.payments.length>64)throw Error('Use 1–64 recipients.');
        const seen=new Set<string>();
        let remaining=1e15;
        const payments=a.payments.map((row:unknown)=>{
          exact(row,['to','amount']);
          const to=recipient(row.to),amount=units(row.amount,remaining);
          if(seen.has(to))throw Error('Duplicate recipient.');
          seen.add(to);
          remaining-=amount;
          return {to,amount};
        });
        action={type,network,payments,memo};
      }
      break;
    }
    case 'stake':
    case 'unstake':
      exact(a,[...fields,'validator','amount']);
      action={type,network,validator:units(a.validator,7),amount:units(a.amount)};
      break;
    case 'claimRewards':
    case 'cancelRotation':
    case 'cancelRecovery':
      exact(a,fields);
      action={type,network};
      break;
    case 'sendToken':
      exact(a,[...fields,'symbol','to','amount']);
      action={type,network,symbol:symbol(a.symbol),to:recipient(a.to),amount:units(a.amount)};
      break;
    case 'revokeToken':
      exact(a,[...fields,'symbol','spender','expected']);
      action={type,network,symbol:symbol(a.symbol),spender:recipient(a.spender),expected:units(a.expected,Number.MAX_SAFE_INTEGER-1)};
      break;
    case 'unlockToken':
      exact(a,[...fields,'symbol','id']);
      action={type,network,symbol:symbol(a.symbol),id:id(a.id)};
      break;
    case 'transferNft':
      exact(a,[...fields,'id','to']);
      action={type,network,id:id(a.id),to:recipient(a.to)};
      break;
    case 'shieldAdd':
    case 'shieldRemove':
      exact(a,[...fields,'to']);
      action={type,network,to:recipient(a.to)};
      break;
    case 'shieldSend': {
      exact(a,[...fields,'to','amount','delayMs']);
      const delayMs=units(a.delayMs,2_592_000_000);
      if(delayMs<30_000)throw Error('The minimum delay is 30 seconds.');
      action={type,network,to:recipient(a.to),amount:units(a.amount),delayMs};
      break;
    }
    case 'createEscrow': {
      exact(a,[...fields,'to','amount','unlockAt','expiresAt']);
      const unlockAt=units(a.unlockAt,Number.MAX_SAFE_INTEGER),expiresAt=units(a.expiresAt,Number.MAX_SAFE_INTEGER);
      if(unlockAt>=expiresAt||expiresAt-unlockAt>=31_536_000_000)
        throw Error('Expiration must be after unlock and within 365 days.');
      action={type,network,to:recipient(a.to),amount:units(a.amount),unlockAt,expiresAt};
      break;
    }
    case 'lockToken':
      exact(a,[...fields,'symbol','amount','unlockAt']);
      action={type,network,symbol:symbol(a.symbol),amount:units(a.amount),unlockAt:units(a.unlockAt,Number.MAX_SAFE_INTEGER)};
      break;
    case 'vote':
    case 'voteChange':
      exact(a,[...fields,'id','yes']);
      if(typeof a.yes!=='boolean')throw Error('Choose yes or no.');
      action={type,network,id:id(a.id),yes:a.yes};
      break;
    case 'claimEscrow':
    case 'refundEscrow':
    case 'claimStream':
    case 'refundMilestone':
    case 'cancelOrder':
    case 'revoke':
    case 'revokeSponsor':
    case 'shieldCancel':
    case 'shieldVeto':
    case 'shieldRetire':
    case 'revokeFile':
    case 'cancelPayment':
      exact(a,[...fields,'id']);
      action={type,network,id:id(a.id)};
      break;
    default: throw Error('Unsupported offline action.');
  }
  const order:Handoff={format:input.format,chainId:input.chainId,from,nonce,action};
  if(utf8.encode(JSON.stringify(order)).length>8192)throw Error('Request too large for offline review.');
  return order;
}


// The form and both review surfaces share this list. Verification above is
// independent of the controls and applies equally to imported requests.
type ExtraAction = Exclude<HandoffAction['type'],'transfer'|'multiTransfer'>;
export const handoffFields={
  stake:['validator','amount'],unstake:['validator','amount'],claimRewards:[],
  sendToken:['symbol','to','amount'],lockToken:['symbol','amount','unlockAt'],unlockToken:['symbol','id'],
  revokeToken:['symbol','spender','expected'],transferNft:['id','to'],cancelOrder:['id'],
  createEscrow:['to','amount','unlockAt','expiresAt'],claimEscrow:['id'],refundEscrow:['id'],
  claimStream:['id'],refundMilestone:['id'],cancelPayment:['id'],
  vote:['id','yes'],voteChange:['id','yes'],revoke:['id'],revokeSponsor:['id'],revokeFile:['id'],
  cancelRotation:[],cancelRecovery:[],shieldAdd:['to'],shieldRemove:['to'],shieldSend:['to','amount','delayMs'],
  shieldCancel:['id'],shieldVeto:['id'],shieldRetire:['id']
} as const satisfies Record<ExtraAction,readonly string[]>;

export function isHandoffOption(type:string):type is ExtraAction {
  return Object.hasOwn(handoffFields,type);
}
export function handoffInput(data:Record<string,string>,network:string,toUnits:(value:string)=>number) {
  const type=data.offlineAction;
  if(!isHandoffOption(type))throw Error('Choose a supported offline action.');
  const action:Record<string,unknown>={type,network};
  for(const key of handoffFields[type]){
    const value=data[key]?.trim();
    if(!value)throw Error('Complete all action fields.');
    if(key==='amount')action[key]=toUnits(value);
    else if(key==='yes'){
      if(value!=='yes'&&value!=='no')throw Error('Choose yes or no.');
      action.yes=value==='yes';
    }else if(key==='validator'||key==='expected'||key==='unlockAt'||key==='expiresAt'||key==='delayMs'){
      if(!/^[1-9][0-9]{0,15}$/.test(value)||!Number.isSafeInteger(Number(value)))
        throw Error('Use a positive whole number for '+key+'.');
      action[key]=Number(value);
    }else action[key]=value;
  }
  return action;
}

function utc(ms:number) {
  // Preserve exact integers even beyond the JavaScript Date range.
  const date=new Date(ms);
  return ms+' ms UTC'+(Number.isFinite(date.getTime())?' · '+date.toISOString():'');
}
export function handoffDetails(action:HandoffAction) {
  const rows:[string,string][]=[];
  if('symbol' in action)rows.push(['Issued token',action.symbol]);
  if('to' in action)rows.push([action.type==='shieldAdd'||action.type==='shieldRemove'?'Trusted contact':'Recipient',action.to]);
  if('validator' in action)rows.push(['Validator',String(action.validator)]);
  if('spender' in action)rows.push(['Spender',action.spender],['Allowance revision',String(action.expected)]);
  if('id' in action)rows.push(['Transaction ID',action.id]);
  if('yes' in action)rows.push(['Vote',action.yes?'Yes':'No']);
  if('delayMs' in action)rows.push(['Cancellation window',action.delayMs+' ms · '+action.delayMs/1000+' s']);
  if('unlockAt' in action)rows.push(['Unlock at',utc(action.unlockAt)]);
  if('expiresAt' in action)rows.push(['Expires at',utc(action.expiresAt)]);
  if('memo' in action)rows.push(['Public memo',action.memo||'No memo']);
  return rows;
}
