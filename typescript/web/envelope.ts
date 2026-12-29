/** Shared wire codec. A suite is a closed, ordered list, never a mask. */
export const ML = 0x01,
  SLH = 0x02,
  HYBRID = 0x03,
  FAST = 0x04,
  RESERVED = 0xff;
const ml = Object.freeze({
  name: 'ml-dsa-65',
  publicKey: 1952,
  signature: 3309,
  seed: 32,
  secret: 4032,
});
const slh = Object.freeze({
  name: 'slh-dsa-sha2-128s',
  publicKey: 32,
  signature: 7856,
  seed: 48,
  secret: 64,
});
const fast = Object.freeze({
  name: 'slh-dsa-sha2-192f', publicKey: 48, signature: 35664, seed: 72, secret: 96
});
const suites = [null, Object.freeze([ml]), Object.freeze([slh]), Object.freeze([ml, slh]), Object.freeze([ml,fast])];
export const isHybrid:(tag:unknown)=>boolean = tag=> tag===HYBRID || tag===FAST;
export const signatureSize:(tag:number)=>number = tag=>1+suite(tag).reduce((total,member)=>total+member.signature,0);
export function suite(tag:number) {
  if (!Number.isInteger(tag) || tag < ML || tag > FAST)
    throw new Error('Unsupported or reserved signature suite');
  return suites[tag]!;
}
function layout(tag:number, kind:string) {
  if (kind !== 'publicKey' && kind !== 'signature') throw new Error('Invalid envelope kind');
  return suite(tag).map((x) => x[kind]);
}
export function packEnvelope(tag:number, kind:string, parts:Uint8Array[]) {
  const widths = layout(tag, kind);
  if (!Array.isArray(parts) || parts.length !== widths.length) throw new Error('Wrong component count');
  const out = new Uint8Array(1 + widths.reduce((n, w) => n + w, 0));
  out[0] = tag;
  let at = 1;
  for (const [i, width] of widths.entries()) {
    const bytes = parts[i];
    if (!(bytes instanceof Uint8Array) || bytes.length !== width)
      throw new Error('Invalid ' + kind + ' component');
    out.set(bytes, at);
    at += width;
  }
  return out;
}
export function parseEnvelope(bytes:Uint8Array, kind:string, expected?:number) {
  if (!(bytes instanceof Uint8Array)) throw new Error('Expected envelope bytes');
  const tag = bytes[0],
    widths = layout(tag, kind);
  if (expected !== undefined && tag !== expected) throw new Error('Signature suite mismatch');
  if (bytes.length !== 1 + widths.reduce((n, w) => n + w, 0))
    throw new Error('Invalid ' + kind + ' envelope length');
  let at = 1;
  return {
    tag,
    parts: widths.map((width) => {
      const start = at;
      at += width;
      return bytes.subarray(start, at);
    }),
  };
}
