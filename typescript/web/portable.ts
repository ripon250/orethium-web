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
