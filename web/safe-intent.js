// Shared, displayable bytes for the offline custody key. Preserve the exact
// case of OTH addresses. Every variable string has a fixed alphabet.
function requireField(ok, message) { if (!ok) throw Error(message); }
const address = s => typeof s === 'string' && /^OTH[A-Za-z2-7]{58}$/.test(s);
const digest = s => typeof s === 'string' && /^[0-9a-f]{64}$/.test(s);
export function safeIntent(network, from, nonce, action, signer = from) {
  requireField(digest(network) && address(from) && address(signer), 'Invalid safe network, owner or signer');
  requireField(Number.isSafeInteger(nonce) && nonce > 0, 'Invalid safe nonce');
  requireField(action && Object.getPrototypeOf(action) === Object.prototype &&
    (!Object.hasOwn(action,'network') || action.network === network), 'Invalid safe action or network');
  const {type,amount}=action;
  const create = type === 'createSafe';
  requireField(create || type === 'withdrawSafe','Unsupported safe action');
  const fields = ['type','amount','network','proof',...(create ? ['key'] : ['id','to'])];
  requireField(Object.keys(action).every(k=>fields.includes(k)), 'Unexpected safe intent field');
  requireField(Number.isSafeInteger(amount) && amount > 0 && amount <= 1_000_000_000_000_000,
    'Invalid safe amount in atomic units');
  if (create) requireField(digest(action.key),'Invalid SLH-DSA public key');
  else requireField(typeof action.id === 'string' && /^[0-9A-F]{64}$/.test(action.id) &&
    address(action.to),'Invalid safe ID or recipient');
  return [
    'OTH/SAFE/1',
    'chain=orethium-local-1',
    'authorization=ML-DSA-65+SLH-DSA-SHA2-128s',
    'network='+network,
    'account='+from,
    'signer='+signer,
    'nonce='+nonce,
    'action='+type,
    'amount_micro_OTH='+amount,
    ...(create ? ['slh_public_key='+action.key] : ['vault='+action.id, 'recipient='+action.to]),
  ].join('\n');
}
