import { sha256 } from '@noble/hashes/sha2.js';
// Each worker belongs to one explicit, bounded request. It never receives private keys.
self.onmessage = ({ data: { hex, start, bits=18 } }:MessageEvent<{hex:string;start:number;bits?:number}>) => {
  if (!Number.isInteger(bits)||bits<18||bits>22||!/^[a-f0-9]{64}$/.test(hex) || !Number.isSafeInteger(start) || start < 0 || start > 0xffffffff)
    return self.close();
  const buf = new Uint8Array(36);
  buf.set(Uint8Array.from(hex.match(/../g)!, (pair) => parseInt(pair, 16)));
  const tail = new DataView(buf.buffer);
  const began = performance.now();
  let attempts = 0;
  function chunk() {
    const end = attempts + 4096;
    while (attempts < end) {
      const solution = (start + attempts++) >>> 0;
      tail.setUint32(32, solution, false);
      const h = sha256(buf);
      if (!h[0] && !h[1] && h[2] < (1 << (24-bits))) {
        postMessage({ attempts, solution });
        self.close();
        return;
      }
    }
    if (attempts >= 2097152 || performance.now() - began >= 57000) {
      postMessage({ attempts, finished: true });
      self.close();
      return;
    }
    postMessage({ attempts });
    setTimeout(chunk, 6);
  }
  chunk();
};
