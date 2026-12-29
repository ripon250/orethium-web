// Private local exports only. Atom counts use integers, no signing material.
const aad=(network:string,account:string)=>new TextEncoder().encode(JSON.stringify(['OTH-STATEMENT-1',network,account]));
function b64(bytes:Uint8Array){
  let s='';
  for(let i=0;i<bytes.length;i+=16384)s+=String.fromCharCode(...bytes.subarray(i,i+16384));
  return btoa(s);
}
const un64:(x:string)=>Uint8Array<ArrayBuffer>=x=>Uint8Array.from(atob(x),n=>n.charCodeAt(0));
export async function lockStatement({network,account,rows}:{network:string;account:string;rows:object[]}){
  if(!Array.isArray(rows)||!rows.length||rows.length>500)throw Error('Choose 1 to 500 invoices');
  const raw=new TextEncoder().encode(JSON.stringify(rows));
  if(raw.byteLength>1048576)throw Error('Statement exceeds one MiB');
  const key=await crypto.subtle.generateKey({name:'AES-GCM',length:256},true,['encrypt']);
  const iv=crypto.getRandomValues(new Uint8Array(12));
  const ciphertext=new Uint8Array(await crypto.subtle.encrypt({name:'AES-GCM',iv,additionalData:aad(network,account)},key,raw));
  return {secret:b64(new Uint8Array(await crypto.subtle.exportKey('raw',key))),
    packet:{format:'OTH-STATEMENT-1',network,account,iv:b64(iv),ciphertext:b64(ciphertext)}};
}
export async function readStatement(packet:Awaited<ReturnType<typeof lockStatement>>['packet'],secret:string,network:string,validAddress:(address:string)=>boolean){
  try{
    if(packet?.format!=='OTH-STATEMENT-1'||packet.network!==network||!validAddress(packet.account)||
       typeof packet.iv!=='string'||packet.iv.length!==16||typeof packet.ciphertext!=='string'||packet.ciphertext.length>1400000||
       typeof secret!=='string'||secret.length!==44)throw Error();
    const iv=un64(packet.iv),bytes=un64(secret);
    if(iv.length!==12||bytes.length!==32||b64(iv)!==packet.iv||b64(bytes)!==secret)throw Error();
    const key=await crypto.subtle.importKey('raw',bytes,'AES-GCM',false,['decrypt']);
    const data=await crypto.subtle.decrypt({name:'AES-GCM',iv,additionalData:aad(network,packet.account)},key,un64(packet.ciphertext));
    const rows=JSON.parse(new TextDecoder('utf8',{fatal:true}).decode(data));
    if(!Array.isArray(rows)||rows.length<1||rows.length>500||rows.some(row=>row.recipient!==packet.account||
      !Number.isSafeInteger(row.units)||row.units<1||typeof row.reference!=='string'||row.reference.length>48||
      !['paid','open','duplicate'].includes(row.status)))throw Error();
    return rows;
  }catch{throw Error('Statement authentication failed. Check the file, network and one-time key.')}
}
