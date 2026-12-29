import {slh_dsa_sha2_128s as slh} from '@noble/post-quantum/slh-dsa.js';
import {bytesToHex,hexToBytes,utf8ToBytes} from '@noble/hashes/utils.js';
import {safeIntent} from '../web/safe-intent.js';
export {safeIntent};

function decode(secret:string) {
  if (typeof secret !== 'string' || !/^[a-f0-9]{128}$/.test(secret)) throw Error('Invalid SLH-DSA secret key');
  return hexToBytes(secret);
}
export function makeSafeKey() {
  const {secretKey,publicKey} = slh.keygen();
  try { return {key:bytesToHex(publicKey),secret:bytesToHex(secretKey)}; }
  finally {secretKey.fill(0);}
}
export function safePublicKey(secret:string) {
  const secretKey = decode(secret);
  try {return bytesToHex(slh.getPublicKey(secretKey));}
  finally {secretKey.fill(0);}
}
export function signSafe(secret:string, network:string, from:string, nonce:number, action:Parameters<typeof safeIntent>[3], signer=from) {
  const message=utf8ToBytes(safeIntent(network,from,nonce,action,signer));
  const secretKey=decode(secret);
  try {
    const publicKey=slh.getPublicKey(secretKey);
    if (action.type==='createSafe' && action.key!==bytesToHex(publicKey))
      throw Error('This SLH-DSA key does not match the deposit');
    const proof=slh.sign(message,secretKey);
    if(!slh.verify(proof,message,publicKey)) throw Error('SLH-DSA signature could not be verified');
    return bytesToHex(proof);
  } finally {secretKey.fill(0);}
}
