import { rehearse, readPublicJson, verifyRotation } from './agility-crypto.js';

self.onmessage = ({ data }:MessageEvent<{action:'issue';anchor:object}|{action:'verify';pin:string;receipt:string;expected:string}>) => {
  try {
    if (data.action === 'issue') {
      self.postMessage({ok:true, ...rehearse(data.anchor)});
    } else if (data.action === 'verify') {
      const pin = readPublicJson(data.pin), receipt = readPublicJson(data.receipt);
      const result = verifyRotation(pin, receipt, data.expected);
      self.postMessage({ok:true, result});
    } else throw Error('Unknown operation');
  } catch (e) {
    self.postMessage({ok:false, error:e instanceof SyntaxError ? 'Invalid checkpoint JSON' : (e instanceof Error ? e.message : String(e))});
  }
};
