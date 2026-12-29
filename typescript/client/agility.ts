type Anchor = {network:string;genesis:string;height:number;tip:string};
type Pin = {format:string;anchor:Anchor;generation:number;threshold:number;signers:{algorithm:string;id:string;publicKey:string}[]};
type Pair = {secretKey:Uint8Array;publicKey:Uint8Array};
type Rotation = {format:string;prior:string;successor:Pin;approvals:string[];attestation:string[]};
type Check = (algorithm:string,key:Uint8Array,message:Uint8Array,signature:Uint8Array)=>boolean;
// The browser worker and offline CLI share this policy and strict wire format.
// All signing and verification is delegated to the installed noble libraries.
import { ml_dsa65 } from '@noble/post-quantum/ml-dsa.js';
import { slh_dsa_sha2_128s } from '@noble/post-quantum/slh-dsa.js';
import { sha3_256 } from '@noble/hashes/sha3.js';
import { bytesToHex, hexToBytes, utf8ToBytes } from '@noble/hashes/utils.js';

const algorithms = ['ML-DSA-65', 'SLH-DSA-SHA2-128S'];
const engines = [ml_dsa65, slh_dsa_sha2_128s];
const assert = (ok:unknown, message:string) => { if (!ok) throw Error(message); };
const digest:(data:unknown)=>string = data => bytesToHex(sha3_256(utf8ToBytes(JSON.stringify(data))));
const lowerHex = (x:unknown, len = 32) =>
  typeof x === 'string' && x.length === 2 * len && /^[a-f0-9]+$/.test(x);
const pair:(value:unknown)=>boolean = xs => Array.isArray(xs) && xs.length === 2 && Object.hasOwn(xs,0) && Object.hasOwn(xs,1);
function schema(x:object, fields:string[]) {
  assert(x && typeof x === 'object' && Object.getPrototypeOf(x) === Object.prototype &&
    Object.keys(x).length === fields.length && fields.every(k => Object.hasOwn(x, k)),
    'Incorrect object shape');
}
const fingerprint = (name:string, key:string) => digest(['OTH/AGILITY/SIGNER/1', name, key]);

export function assertAnchor(a:Anchor) {
  schema(a, ['network', 'genesis', 'height', 'tip']);
  assert(lowerHex(a.network) && lowerHex(a.genesis) && lowerHex(a.tip) &&
    Number.isSafeInteger(a.height) && a.height >= 0 && !Object.is(a.height, -0) &&
    (a.height === 0 ? a.tip === a.genesis : a.tip !== a.genesis), 'Invalid checkpoint anchor');
  return [a.network, a.genesis, a.height, a.tip];
}

// Key IDs include the algorithm. Both roles, their order, threshold, network,
// genesis, exact height and block digest are part of the locally trusted pin.
export function pinId(pin:Pin) {
  schema(pin, ['format', 'anchor', 'generation', 'threshold', 'signers']);
  assert(pin.format === 'OTH-AGILITY-PIN-1' && [1,2].includes(pin.generation) &&
    pin.threshold === 2 && pair(pin.signers), 'Unsupported policy or missing signer');
  const ids = pin.signers.map((s,i) => {
    schema(s, ['algorithm','id','publicKey']);
    assert(s.algorithm === algorithms[i] && lowerHex(s.publicKey, engines[i].lengths.publicKey),
      'Incorrect algorithm or public key');
    assert(s.id === fingerprint(s.algorithm, s.publicKey), 'Signer ID does not match public key');
    return [s.algorithm, s.id];
  });
  return digest([pin.format, ...assertAnchor(pin.anchor), pin.generation, pin.threshold, ids]);
}

function policy(anchor:Anchor, generation:number, keys:Pair[]) {
  const signers = keys.map((k,i) => {
    const algorithm = algorithms[i], publicKey = bytesToHex(k.publicKey);
    return {algorithm, id:fingerprint(algorithm,publicKey), publicKey};
  });
  return {format:'OTH-AGILITY-PIN-1',anchor:{...anchor},generation,threshold:2,signers};
}
function message(role:string, previous:string, current:string) {
  return utf8ToBytes(JSON.stringify(['OTH/AGILITY/1',role,previous,current]));
}
function signBoth(keys:Pair[], bytes:Uint8Array) {
  return keys.map((k,i) => bytesToHex(engines[i].sign(bytes,k.secretKey)));
}

// An optional independent verifier can only add requirements. It never replaces
// either signature verification or selects an algorithm from untrusted input.
function checkBoth(pin:Pin, proofs:string[], bytes:Uint8Array, alsoVerify?:Check) {
  assert(pair(proofs), 'Both signatures required');
  for (const [i, signer] of pin.signers.entries()) {
    const engine = engines[i];
    assert(lowerHex(proofs[i],engine.lengths.signature), 'Incorrect signature encoding');
    const publicKey = hexToBytes(signer.publicKey);
    const signature = hexToBytes(proofs[i]);
    assert(engine.verify(signature,bytes,publicKey), algorithms[i] + ' verification failed');
    if (alsoVerify) assert(alsoVerify(algorithms[i],publicKey,bytes,signature) === true,
      'Independent verification failed');
  }
}

export function verifyRotation(pin:Pin, receipt:Rotation, expectedPinId:string, alsoVerify?:Check) {
  const previous = pinId(pin);
  assert(lowerHex(expectedPinId) && expectedPinId === previous, 'Trusted pin mismatch');
  assert(pin.generation === 1, 'Rotation already applied');
  schema(receipt, ['format','prior','successor','approvals','attestation']);
  assert(receipt.format === 'OTH-AGILITY-ROTATION-1' && receipt.prior === previous,
    'Wrong source pin or receipt format');
  const next = receipt.successor;
  const current = pinId(next);
  assert(next.generation === 2, 'Expected generation two');
  assert(assertAnchor(next.anchor).every((value,i) =>
    value === assertAnchor(pin.anchor)[i]), 'Wrong network, genesis, height or tip');
  assert(next.signers.every((s,i) => s.id !== pin.signers[i].id), 'Both signers must rotate');
  checkBoth(pin,receipt.approvals,message('approve-rotation',previous,current),alsoVerify);
  checkBoth(next,receipt.attestation,message('attest-checkpoint',previous,current),alsoVerify);
  return {verified:true, previous, current, signaturesChecked:4, threshold:2, ...pin.anchor};
}

export function rehearse(anchor:Anchor) {
  assertAnchor(anchor);
  const keys:Pair[] = [];
  try {
    for (let n=0;n<2;n++) for (const engine of engines) keys.push(engine.keygen());
    const oldKeys=keys.slice(0,2), newKeys=keys.slice(2);
    const pin=policy(anchor,1,oldKeys), successor=policy(anchor,2,newKeys);
    const prior=pinId(pin), current=pinId(successor);
    const receipt = {
      format:'OTH-AGILITY-ROTATION-1', prior, successor,
      approvals:signBoth(oldKeys,message('approve-rotation',prior,current)),
      attestation:signBoth(newKeys,message('attest-checkpoint',prior,current)),
    };
    return {pin,receipt,result:verifyRotation(pin,receipt,prior)};
  } finally {
    for (const key of keys) key.secretKey.fill(0);
  }
}

// Bound the JSON before parsing. A file carries no executable content or
// user-provided algorithms, URLs or code. The serializer emits ordinary JSON.
export function readPublicJson(text:string) {
  assert(typeof text === 'string' && text.length > 0 && text.length <= 65536 &&
    utf8ToBytes(text).length <= 65536, 'File must be 1–65,536 bytes');
  // Constrain imported documents to the two emitted serializations. This
  // also rejects duplicate object member names before a pin is trusted.
  const normalized = text.trim().replaceAll('\r\n','\n');
  const value = JSON.parse(normalized);
  assert(normalized === JSON.stringify(value) || normalized === JSON.stringify(value,null,2),
    'Use an original or compact JSON export without duplicate fields');
  return value;
}
