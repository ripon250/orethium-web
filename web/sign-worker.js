import { sign } from './crypto.js';
// A mining worker can only construct a mine action for its original account.
// There is no route from this mode back to arbitrary transaction signing.
function miningOnly(wallet, from, network) {
  self.onmessage = ({data}) => {
    try {
      const {nonce, epoch, solution} = data;
      if (!Number.isSafeInteger(nonce) || nonce < 1 ||
          !Number.isSafeInteger(epoch) || epoch < 0 ||
          !Number.isInteger(solution) || solution < 0 || solution > 0xffffffff)
        throw Error('Invalid claim');
      const tx = sign(wallet,nonce,{type:'mine',network,epoch,solution},from);
      self.postMessage({tx});
    } catch {
      wallet.secretKey.fill(0);
      self.postMessage({error:'Mining signature failed.'});
      self.close();
    }
  };
}
self.onmessage = ({ data: { wallet, actions, nonce, from, mineNetwork } }) => {
  if (mineNetwork) return miningOnly(wallet,from,mineNetwork);
  try {
    const txs = actions.map((action, i) => sign(wallet, nonce + i, action, from));
    self.postMessage({ txs });
  } catch {
    self.postMessage({ error: 'Could not sign with the selected wallet.' });
  } finally {
    wallet.secretKey.fill(0);
    self.close();
  }
};
