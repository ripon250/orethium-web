import type * as API from '../../sdk/index.mjs';
type BrowserKey = ReturnType<typeof createKey>;
type Vault = {format:string;address:string;data:string;salt:string;iv:string};
import {proofBytes,statement,checkAttachment} from '../web/proof-format.js';
import { slh_dsa_sha2_128s as slh, slh_dsa_sha2_192f as fast } from '@noble/post-quantum/slh-dsa.js';
import { suite, packEnvelope, parseEnvelope, isHybrid, FAST } from '../web/envelope.js';
import { ml_dsa65 as dsa } from '@noble/post-quantum/ml-dsa.js';
import { sha3_256 } from '@noble/hashes/sha3.js';
import { sha512 } from '@noble/hashes/sha2.js';
import { hkdf } from '@noble/hashes/hkdf.js';
import { generateMnemonic, validateMnemonic, mnemonicToSeedWebcrypto } from '@scure/bip39';
import { wordlist } from '@scure/bip39/wordlists/english.js';
import QRCode from 'qrcode';
const enc = (s:string) => new TextEncoder().encode(s);
const bin = (s:string) => Uint8Array.from(atob(s), (c) => c.charCodeAt(0));
const b64 = (bytes:Uint8Array) => btoa(String.fromCharCode(...bytes));
const hex = (bytes:Uint8Array) =>
  Array.from(bytes, (b) => b.toString(16).padStart(2, '0'))
    .join('')
    .toUpperCase();
const hash = (label:string, payload:Uint8Array) =>
  sha3_256
    .create()
    .update(enc('OTH/v1/' + label + '\0'))
    .update(payload)
    .digest();
const random = (n:number) => crypto.getRandomValues(new Uint8Array(n));
function base32(a:Uint8Array) {
  let bits = 0,
    buffer = 0,
    res = '';
  const alphabet = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ234567';
  for (let x of a) {
    buffer = (buffer << 8) | x;
    bits += 8;
    while (bits >= 5) {
      bits -= 5;
      res += alphabet[(buffer >>> bits) & 31];
    }
  }
  return bits ? res + alphabet[(buffer << (5 - bits)) & 31] : res;
}
function alternate(uppercase:string) {
  let letters = 0;
  return uppercase.replace(/[A-Z]/g, (c) => (letters++ % 2 ? c.toLowerCase() : c));
}
function check(body:string) {
  return base32(hash('checksum', enc(body))).slice(0, 6);
}
function encodeAddress(raw:string, legacy = false) {
  if (legacy) return 'OTH' + raw + check('OTH' + raw);
  const body = 'OTH' + alternate(raw);
  const address = body + alternate(check(body));
  if (!/[a-z]/.test(address.slice(3))) throw Error('Address needs both letter cases');
  return address;
}
export function validAddress(value:unknown):boolean {
  if (
    typeof value !== 'string' ||
    !/^OTH[A-Za-z2-7]{51}[AQaq][A-Za-z2-7]{6}$/.test(value) ||
    !/[a-z]/.test(value.slice(3))
  )
    return false;
  try {
    return encodeAddress(value.slice(3, -6).toUpperCase()) === value;
  } catch {
    return false;
  }
}
export function upgradeAddress(value:string) {
  if (validAddress(value)) return value;
  if (
    typeof value !== 'string' ||
    !/^OTH[A-Z2-7]{51}[AQ][A-Z2-7]{6}$/.test(value) ||
    check(value.slice(0, -6)) !== value.slice(-6)
  )
    throw Error('Invalid OTH address or checksum');
  return encodeAddress(value.slice(3, -6));
}
const prefix = Uint8Array.from('308207b2300b0609608648016503040312038207a100'.match(/../g)!, (x) =>
  parseInt(x, 16),
);
export function legacyAddress(publicKey:string) {
  const der = bin(publicKey);
  if (
    der.length !== prefix.length + 1952 ||
    !prefix.every((byte, i) => der[i] === byte) ||
    b64(der) !== publicKey
  )
    throw Error('Expected a canonical ML-DSA-65 public key');
  return encodeAddress(base32(hash('address', der)), true);
}
const engine = (member:ReturnType<typeof suite>[number]) => (member.name === 'ml-dsa-65' ? dsa : member.name === 'slh-dsa-sha2-192f' ? fast : slh);
const seedLength = (tag?:number) => (tag === undefined ? 32 : suite(tag).reduce((n, m) => n + m.seed, 0));
const backupFormat = (tag?:number) => (tag === undefined ? 'OTH-LOCAL-1' : 'OTH-LOCAL-2-' + tag);
function createKey(seed:Uint8Array, algorithm?:number) {
  if (algorithm !== undefined) {
    const members = suite(algorithm);
    const secretKey = new Uint8Array(members.reduce((n, m) => n + m.secret, 0));
    let at = 0,
      dest = 0;
    try {
      const parts = members.map((member) => {
        const start = at;
        at += member.seed;
        const pair = engine(member).keygen(seed.subarray(start, at));
        try {
          secretKey.set(pair.secretKey, dest);
          dest += member.secret;
          return pair.publicKey;
        } finally {
          pair.secretKey.fill(0);
        }
      });
      const bundle = packEnvelope(algorithm, 'publicKey', parts);
      return {
        algorithm,
        address: encodeAddress(base32(hash('address', bundle))),
        publicKey: b64(bundle),
        secretKey,
      };
    } catch (e) {
      secretKey.fill(0);
      throw e;
    }
  }
  const { secretKey, publicKey: raw } = dsa.keygen(seed);
  const der = new Uint8Array([...prefix, ...raw]);
  const address = encodeAddress(base32(hash('address', der)));
  return { address, publicKey: b64(der), secretKey };
}
function canonical(v:unknown):string {
  if (Array.isArray(v)) return '[' + v.map(canonical).join(',') + ']';
  if (v && typeof v === 'object')
    return (
      '{' +
      Object.keys(v)
        .sort()
        .map((k) => JSON.stringify(k) + ':' + canonical(v[k as keyof typeof v]))
        .join(',') +
      '}'
    );
  return JSON.stringify(v);
}
export function sign(wallet:ReturnType<typeof createKey>, nonce:number, action:Record<string,unknown>, from = wallet.address) {
  const tx = { chainId: 'orethium-local-1', from, nonce, action, publicKey: wallet.publicKey };
  const message = enc('OTH/v1/transaction\0' + canonical(tx));
  const id = hex(hash('id', message));
  if (wallet.algorithm === undefined)
    return { ...tx, id, signature: b64(dsa.sign(message, wallet.secretKey)) };
  return { ...tx,id,signature:bundleSignature(wallet,message) };
}
function bundleSignature(wallet:BrowserKey,message:Uint8Array){
  const tag = wallet.algorithm!;
  parseEnvelope(bin(wallet.publicKey), 'publicKey', tag);
  let at = 0;
  const parts = suite(tag).map((member) => {
    const start = at;
    at += member.secret;
    return engine(member).sign(message, wallet.secretKey.subarray(start, at));
  });
  if (at !== wallet.secretKey.length) throw Error('Wallet key length mismatch');
  return b64(packEnvelope(tag, 'signature', parts));
}
export async function signStatement(wallet:BrowserKey,input:API.Challenge|{message:string;file?:Blob|null},context:API.Context,login=false){
  const packet=login?structuredClone(input) as API.Challenge:await statement(wallet as Pick<API.Wallet,'address'|'publicKey'>,input,context);
  if(!isHybrid(wallet.algorithm)||packet.address!==wallet.address||packet.publicKey!==wallet.publicKey)
    throw Error('Unlock the matching hybrid wallet.');
  if(login&&(Date.now()<packet.createdAt||Date.now()-packet.createdAt>=120000))throw Error('Expired challenge');
  const bytes=proofBytes(packet,context,login,false);
  return {...packet,signature:bundleSignature(wallet,bytes)};
}
export async function verifyStatement(input:API.Proof,file:Blob|null,context:API.Context){
  const packet=structuredClone(input);
  const bytes=proofBytes(packet,context);
  const bundle=bin(packet.publicKey),sig=bin(packet.signature);
  const {tag,parts}=parseEnvelope(bundle,'publicKey');
  const sigs=parseEnvelope(sig,'signature',tag).parts;
  if(!isHybrid(tag)||b64(bundle)!==packet.publicKey||b64(sig)!==packet.signature||
      encodeAddress(base32(hash('address',bundle)))!==packet.address||
      !suite(tag).every((member,i)=>engine(member).verify(sigs[i],bytes,parts[i])))
    throw Error('Signature or wallet mismatch.');
  await checkAttachment(packet,file);
  return {address:packet.address,verified:true};
}
const aad = (tag?:number) => enc('orethium-local-1/encrypted-wallet/' + (tag === undefined ? '1' : '2/' + tag));
async function derive(pass:string, salt:Uint8Array<ArrayBuffer>) {
  const key = await crypto.subtle.importKey('raw', enc(pass), 'PBKDF2', false, ['deriveKey']);
  return crypto.subtle.deriveKey(
    { name: 'PBKDF2', hash: 'SHA-256', salt, iterations: 600000 },
    key,
    { name: 'AES-GCM', length: 256 },
    false,
    ['encrypt', 'decrypt'],
  );
}
export async function createWallet(password:string, algorithm?:number) {
  return sealSeed(random(seedLength(algorithm)), password, algorithm);
}

// All three setup paths use the existing authenticated vault layout. The
// mnemonic is never persisted and is not recoverable from this sealed seed.
async function sealSeed(seed:Uint8Array<ArrayBuffer>, password:string, algorithm:number|undefined, expectedAddress?:string) {
  try {
    if (typeof password !== 'string' || password.length < 10) throw Error('Use at least 10 characters.');
    if (seed.length !== seedLength(algorithm)) throw Error('Invalid signing seed length.');
    const salt = random(16), iv = random(12);
    const key = await derive(password, salt);
    const locked = await crypto.subtle.encrypt(
      { name: 'AES-GCM', iv, additionalData: aad(algorithm) },
      key,
      seed,
    );
    const wallet = createKey(seed, algorithm);
    if (expectedAddress && wallet.address !== expectedAddress) {
      wallet.secretKey.fill(0);
      throw Error('The private key does not match the address.');
    }
    return {
      wallet,
      vault: {
        format: backupFormat(algorithm),
        address: wallet.address,
        salt: b64(salt),
        iv: b64(iv),
        data: b64(new Uint8Array(locked)),
      },
    };
  } finally {
    seed.fill(0);
  }
}
export async function unlock(vault:Vault, password:string) {
  return readVault(vault, password, false);
}
/** @typedef {{format:string, address:string, data:string, salt:string, iv:string}} EncryptedVault */
/**
 * @overload
 * @param {EncryptedVault} vault
 * @param {string} password
 * @param {false} exporting
 * @returns {Promise<ReturnType<typeof createKey>>}
 */
/**
 * @overload
 * @param {EncryptedVault} vault
 * @param {string} password
 * @param {true} exporting
 * @returns {Promise<string>}
 */
/**
 * @param {EncryptedVault} vault
 * @param {string} password
 * @param {boolean} exporting
 */
async function readVault(vault:Vault, password:string, exporting:false):Promise<ReturnType<typeof createKey>>;
async function readVault(vault:Vault, password:string, exporting:true):Promise<string>;
async function readVault(vault:Vault, password:string, exporting:boolean) {
  const algorithm = [1, 2, 3, 4].find((tag) => backupFormat(tag) === vault?.format);
  const size = seedLength(algorithm);
  if (
    vault?.format !== backupFormat(algorithm) ||
    typeof vault.address !== 'string' ||
    vault.address.length !== 61
  )
    throw Error('Choose an Orethium local wallet backup.');
  /** @type {[string, number][]} */
  const fields:[string,number][] = [
    [vault.data, size + 16],
    [vault.salt, 16],
    [vault.iv, 12],
  ];
  for (const [value, len] of fields) {
    if (
      typeof value !== 'string' ||
      value.length !== 4 * Math.ceil(len / 3) ||
      bin(value).length !== len ||
      b64(bin(value)) !== value
    )
      throw Error('Choose an Orethium local wallet backup.');
  }
  let seed;
  try {
    const key = await derive(password, bin(vault.salt));
    seed = new Uint8Array(
      await crypto.subtle.decrypt(
        { name: 'AES-GCM', iv: bin(vault.iv), additionalData: aad(algorithm) },
        key,
        bin(vault.data),
      ),
    );
    if (seed.length !== size) throw Error();
    const wallet = createKey(seed, algorithm);
    if (
      wallet.address !== vault.address &&
      (algorithm !== undefined || legacyAddress(wallet.publicKey) !== vault.address)
    ) {
      wallet.secretKey.fill(0);
      throw Error();
    }
    if (!exporting) return wallet;
    try {
      return privateSeedString(algorithm, seed, wallet.address);
    } finally {
      wallet.secretKey.fill(0);
    }
  } catch {
    throw Error('Wrong password or damaged wallet backup.');
  } finally {
    seed?.fill(0);
  }
}
export function newRecoveryPhrase(length = 12) {
  if (length !== 12 && length !== 24) throw Error('Select 12 or 24 recovery words.');
  return generateMnemonic(wordlist, length === 12 ? 128 : 256);
}
export function normalizePhrase(input:string) {
  if (typeof input !== 'string' || input.length > 320) throw Error('Enter a recovery phrase.');
  const words = input.normalize('NFKD').toLowerCase().trim().split(/\s+/u);
  const phrase = words.join(' ');
  if (![12,24].includes(words.length) || !validateMnemonic(phrase, wordlist))
    throw Error('Check all 12 or 24 English words and their order.');
  return phrase;
}
function checkRecoveryPassword(password:string) {
  if (typeof password !== 'string' || password.length < 12 || password.length > 256)
    throw Error('Use a wallet password of 12 to 256 characters.');
}
export async function recoverPhrase(input:string, password:string) {
  checkRecoveryPassword(password);
  const root = await mnemonicToSeedWebcrypto(normalizePhrase(input));
  try {
    const seed = hkdf(sha512, root, enc('OTH/v1/BIP39'), enc('orethium-local-1/wallet/04/0'), seedLength(FAST));
    return await sealSeed(seed, password, FAST);
  } finally {
    root.fill(0);
  }
}
// The private export is a canonical seed for both signing keys, including
// the matching address to detect copying errors. It is plaintext.
function privateSeedString(tag:number|undefined, seed:Uint8Array, address:string) {
  return ['OTHSK1','0'+tag,b64(seed).replaceAll('+','-').replaceAll('/','_').replace(/=+$/,''),address].join('.');
}
export async function exportPrivateSeed(vault:Vault, password:string) {
  if (!['OTH-LOCAL-2-3','OTH-LOCAL-2-4'].includes(vault?.format))
    throw Error('Private export requires a hybrid wallet.');
  return readVault(vault, password, true);
}
export async function importPrivateSeed(input:string, password:string) {
  checkRecoveryPassword(password);
  const error = () => Error('Enter an exact OTHSK1 hybrid private key.');
  if (typeof input !== 'string' || input.length > 256) throw error();
  const text = input.trim();
  const fields = /^OTHSK1\.0([34])\.([a-zA-Z0-9_-]{107,139})\.(OTH[A-Za-z2-7]{58})$/.exec(text);
  if (!fields || !validAddress(fields[3])) throw error();
  const tag = Number(fields[1]);
  let seed;
  try {
    seed = bin(fields[2].replaceAll('-','+').replaceAll('_','/'));
  } catch { throw error(); }
  try {
    if (seed.length !== seedLength(tag) || privateSeedString(tag, seed, fields[3]) !== text) throw error();
    return await sealSeed(seed, password, tag, fields[3]);
  } finally {
    seed.fill(0);
  }
}
export function qr(data:string) {
  return QRCode.toDataURL(data, {
    width: 360,
    margin: 3,
    errorCorrectionLevel: 'M',
    color: { dark: '#100e0b', light: '#ffffff' },
  });
}

// Browser-side certificate verification against a local genesis pin. This is a
// bounded light check. It does not execute ledger state transitions.
export function verifyTip({keys,genesis}:{keys:string[];genesis:API.LedgerState},block:API.Block,pin:string,head:string) {
  const domain='ORETHIUM/LOCAL-QUORUM/1/';
  const digest=(name:string,value:unknown)=>hex(sha3_256(enc(domain+name+'\0'+canonical(value)))).toLowerCase();
  const check=(ok:unknown)=>{if(!ok)throw Error('Block certificate does not match the pinned network.')};
  const raw:(key:string)=>Uint8Array=value=>{
    check(typeof value==='string' && value.length<=51968);
    const bytes=bin(value);check(b64(bytes)===value);
    return bytes;
  };
  check(Array.isArray(keys)&&[4,7].includes(keys.length)&&new Set(keys).size===keys.length);
  const first={height:0,prevHash:'0'.repeat(64),timestamp:genesis.timestamp,stateRoot:digest('STATE',genesis),txs:[]};
  check(digest('GENESIS',{block:first,keys})===pin && canonical(keys)===canonical(genesis.validatorKeys));
  check(block.hash===head);
  const tag=raw(keys[0])[0];
  if(keys.length===7)check(genesis.profile==='testnet'&&tag===FAST);
  const hybrid=isHybrid(tag);
  const distinct=[new Set(),new Set()];
  const parsed=keys.map(key=>{
    const bytes=raw(key);
    if(hybrid){
      const {parts}=parseEnvelope(bytes,'publicKey',tag);
      parts.forEach((part,i)=>distinct[i].add(b64(part)));
      return parts;
    }
    check(bytes.length===prefix.length+1952 && prefix.every((byte,i)=>bytes[i]===byte));
    return [bytes.subarray(prefix.length)];
  });
  if(hybrid)check(distinct.every(set=>set.size===keys.length));
  const {votes,hash,...body}=block;
  if(block.height===0){
    check(pin===hash && canonical(body)===canonical(first)&&Array.isArray(votes)&&votes.length===0);
    return {hybrid,votes:0,signatures:0};
  }
  check(Number.isSafeInteger(block.height)&&block.height>0&&digest('BLOCK',body)===hash);
  check(Array.isArray(votes) && votes.length>=(keys.length===7?5:3) && votes.length<=keys.length);
  const seen=new Set();
  for(const {id,signature} of votes) {
    check(Number.isInteger(id)&&id>=1&&id<=keys.length&&!seen.has(id));
    seen.add(id);
    const bytes=raw(signature);
    const proofs=hybrid?parseEnvelope(bytes,'signature',tag).parts:[bytes];
    const message=enc(domain+'VOTE\0'+id+'\0'+hash);
    check(proofs[0].length===3309&&dsa.verify(proofs[0],message,parsed[id-1][0]));
    if(hybrid)check((tag===FAST ? fast:slh).verify(proofs[1],message,parsed[id-1][1]));
  }
  return {hybrid,votes:seen.size,signatures:seen.size*(hybrid?2:1)};
}
