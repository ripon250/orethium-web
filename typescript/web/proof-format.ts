import type * as API from '../../sdk/index.mjs';
type Message = Omit<API.Proof,'signature'>;
type Packet = (API.Challenge | Message) & {signature?:string};
import { printable, sha256, hex } from './publication.js';
export const loginStatement='Sign in to this Orethium node for a read-only session. No spending permission.';
function check(ok:unknown,message='Invalid proof format'){if(!ok)throw Error(message)}
function exact(obj:object,fields:string[]){
  check(obj && Object.getPrototypeOf(obj)===Object.prototype && Object.keys(obj).length===fields.length &&
    fields.every(k=>Object.hasOwn(obj,k)));
}
export function proofBytes(proof:Packet,context:API.Context,login=false,signed=true){
  const fields=['format','network','origin','address','publicKey','createdAt','nonce','message','file'];
  exact(proof,signed?[...fields,'signature']:fields);
  const {format,network,origin,address,publicKey,createdAt,nonce,message,file,signature}=proof;
  check(format===(login?'OTH-LOGIN-1':'OTH-PROOF-1'),'Wrong proof purpose');
  check(typeof network==='string'&&/^[0-9a-f]{64}$/.test(network)&&network===context.network,'Wrong proof network');
  check(typeof origin==='string'&&origin.length<=256&&/^https?:\/\//.test(origin)&&
    new URL(origin).origin===origin&&origin===context.origin,'Wrong proof origin');
  check(typeof address==='string'&&address.length===61 && typeof publicKey==='string'&&publicKey.length<=2732);
  check(Number.isSafeInteger(createdAt)&&createdAt>0&&createdAt<=8640000000000000);
  check(typeof nonce==='string'&&/^[0-9a-f]{64}$/.test(nonce));
  check(printable(message,1600,true,true),'Invalid proof statement');
  if(login)check(message===loginStatement&&file===null,'Invalid sign-in request');
  if(signed)check(typeof signature==='string'&&signature.length<=51968);
  let attachment=null;
  if(file!==null){
    exact(file,['size','digest']);
    check(Number.isSafeInteger(file.size)&&file.size>=1&&file.size<=16777216&&
      typeof file.digest==='string'&&/^[0-9a-f]{64}$/.test(file.digest),'Invalid file commitment');
    attachment={digest:file.digest,size:file.size};
  }
  // Fixed property order, including nested fields. No attacker-selected signing prefix.
  const payload={format,network,origin,address,publicKey,createdAt,nonce,message,file:attachment};
  return new TextEncoder().encode((login?'OTH/v1/login\0':'OTH/v1/proof\0')+JSON.stringify(payload));
}
export async function fileCommitment(file?:Blob|null){
  if(file==null)return null;
  check(file instanceof Blob && file.size>0&&file.size<=16777216,'Select a file of 1 byte to 16 MiB.');
  return {size:file.size,digest:await sha256(await file.arrayBuffer())};
}
export async function checkAttachment(proof:API.Proof,file:Blob|null){
  const current=await fileCommitment(file);
  check((current===null&&proof.file===null)||(current&&proof.file&&current.size===proof.file.size&&
    current.digest===proof.file.digest),'The file does not match this proof.');
}
export async function statement(wallet:Pick<API.Wallet,'publicKey'|'address'>,{message,file}:{message:string;file?:Blob|null},{origin,network}:API.Context):Promise<Message>{
  return {format:'OTH-PROOF-1',network,origin,address:wallet.address,publicKey:wallet.publicKey,
    createdAt:Date.now(),nonce:hex(crypto.getRandomValues(new Uint8Array(32))),message,file:await fileCommitment(file)};
}
