type SafeJob = {password:Uint8Array<ArrayBuffer>;network:string;owner:string};
import type * as M from './models.js';
// One operation per worker. The page receives either an authenticated
// encrypted backup or a public proof. No plaintext SLH key leaves this realm.
import {makeSafeKey, safePublicKey, signSafe} from './safe-crypto.js';

const FORMAT = 'OTH-SAFE-1';
const ALGORITHM = 'SLH-DSA-SHA2-128s';
const CIPHER = 'AES-256-GCM';
const KDF = 'PBKDF2-HMAC-SHA256';
const rounds = 600_000;
const hex:(bytes:Uint8Array)=>string = bytes => Array.from(bytes, n => n.toString(16).padStart(2, '0')).join('');
const exactHex = (value: unknown, bytes: number) => typeof value === 'string' &&
  value.length === bytes * 2 && /^[0-9a-f]+$/.test(value);
const unpack:(value:string)=>Uint8Array<ArrayBuffer> = value => Uint8Array.from(value.match(/../g)!, x => parseInt(x, 16));
const random = (n: number) => crypto.getRandomValues(new Uint8Array(n));
const requireValue = (valid: unknown) => { if (!valid) throw Error('Invalid safe request'); };

function header(network: string, owner: string, key: string, salt: string, iv: string) {
  requireValue(exactHex(network, 32) && /^OTH[A-Za-z2-7]{58}$/.test(owner) &&
    exactHex(key, 32) && exactHex(salt, 32) && exactHex(iv, 12));
  return {format: FORMAT, algorithm: ALGORITHM, cipher: CIPHER, kdf: KDF, rounds,
    network, owner, key, salt, iv};
}

async function encryption(password: Uint8Array<ArrayBuffer>, meta: ReturnType<typeof header>) {
  requireValue(password instanceof Uint8Array && password.length >= 16 && password.length <= 1024);
  const material = await crypto.subtle.importKey('raw', password, 'PBKDF2', false, ['deriveKey']);
  password.fill(0);
  const key = await crypto.subtle.deriveKey({
    name:'PBKDF2', salt:unpack(meta.salt), iterations:rounds, hash:'SHA-256',
  }, material, {name:'AES-GCM',length:256}, false, ['encrypt','decrypt']);
  const params = {name:'AES-GCM',iv:unpack(meta.iv),tagLength:128,
    additionalData:new TextEncoder().encode(JSON.stringify(meta))};
  return {params,key};
}

async function generate({password, network, owner}: SafeJob) {
  const pair = makeSafeKey();
  requireValue(exactHex(pair.secret,64));
  const meta = header(network,owner,pair.key,hex(random(32)),hex(random(12)));
  const plain = unpack(pair.secret);
  try {
    const {params,key} = await encryption(password,meta);
    const sealed = new Uint8Array(await crypto.subtle.encrypt(params,key,plain));
    return {backup:{...meta,sealed:hex(sealed)}};
  } finally {
    plain.fill(0);
  }
}

async function authorize({password, network, owner, signer, nonce, action, backup, expectedKey}: SafeJob&{nonce:number;action:M.Draft;backup:Record<string,string>;signer:string;expectedKey:string}) {
  const meta = header(network,owner,expectedKey,backup.salt,backup.iv);
  requireValue(Object.entries(meta).every(([k,v]) => backup[k] === v) &&
    Object.keys(backup).length === Object.keys(meta).length + 1 && exactHex(backup.sealed,80));
  requireValue(action.type === 'createSafe' ? action.key === meta.key : action.type === 'withdrawSafe');
  const {params,key} = await encryption(password,meta);
  const plain = new Uint8Array(await crypto.subtle.decrypt(params,key,unpack(backup.sealed)));
  try {
    const secret = hex(plain);
    requireValue(safePublicKey(secret) === meta.key);
    const proof = signSafe(secret,network,owner,nonce,action,signer);
    requireValue(exactHex(proof,7856));
    return {proof};
  } finally {
    plain.fill(0);
  }
}

self.onmessage = async ({data}) => {
  try {
    requireValue(data.op === 'create' || data.op === 'sign');
    self.postMessage(await (data.op === 'create' ? generate(data) : authorize(data)));
  } catch {
    // Never forward native exception details or any key material for logging.
    self.postMessage({error:data.op === 'create'
      ? 'Could not generate an encrypted backup in this browser.'
      : 'Could not authorize. Check the backup file, password, account and network.'});
  } finally {
    data.password?.fill(0);
    self.close();
  }
};
