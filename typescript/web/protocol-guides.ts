import type * as M from './models.js';
// Each displayed JavaScript sample is a complete Node module. The page only
// renders source text. It never creates keys or submits transactions itself.
const demo = (body: string, extra = '') => `import {
  generateFastWallet, createDevGenesis, applyBlock,
  signTx, UNIT${extra}
} from './ledger/index.mjs'

const owner = generateFastWallet()
const keys = Array.from({ length: 4 }, () => generateFastWallet().publicKey)
let state = createDevGenesis(owner.address, keys)
function send(wallet, action, at = state.timestamp + 1) {
  const account = state.accounts[wallet.address]
  const tx = signTx(wallet, (account?.nonce ?? 0) + 1, {
    ...action, network: state.network
  })
  state = applyBlock(state, [tx], state.height + 1, at)
  return tx.id
}

${body}`;

export const protocolGuides:M.Guide[] = [
  {
    slug: 'addresses', group: 'Protocol', title: 'Addresses and units',
    intro: 'Validate a destination, convert a decimal amount exactly and reconcile the initial supply. Every example uses disposable keys and local test balances.',
    sections: [
      {
        title: 'Run an isolated example',
        text: 'Save any one JavaScript block in these guides as example.mjs beside package.json in the Orethium project root. Run it with Node.js 24.21 or a compatible version supporting ML-DSA-65 and SLH-DSA-SHA2-192f. The samples execute in memory, so no running node or existing wallet is needed.',
        lang: 'Shell', code: 'node example.mjs',
        note: 'Each example stands alone. The chain ID is shared across local installations. Every version 0.11.0 action must also carry the installation’s network digest. Compare it with a trusted copy before signing.'
      },
      {
        title: 'Check all 61 characters',
        text: 'A new account starts at the address derived from its public key. Preserve exact case. After OTH, letters alternate between uppercase and lowercase, starting with uppercase. Digits 2 through 7 do not change the pattern. Validate the complete string before accepting a payment request.',
        rows: [
          ['Position', 'Contents'],
          ['1–3', 'The uppercase prefix OTH.'],
          ['4–55', 'A SHA3-256 commitment to the complete public key, including the signature suite tag for hybrid wallets, encoded in 52 mixed-case Base32 characters without padding.'],
          ['56–61', 'A checksum of the prefix and mixed-case body. Restart the alternating pattern at the first letter of the checksum.']
        ],
        lang: 'JavaScript', code: `import {
  generateFastWallet, validAddress, addressFromPublicKey
} from './ledger/index.mjs'

const { address, publicKey } = generateFastWallet()
console.log(address.length, validAddress(address))
console.log(addressFromPublicKey(publicKey) === address)
console.log(validAddress(address.toLowerCase()))
console.log(validAddress(address.toUpperCase()))`,
        note: 'Expect 61 true, then true, then two false results. Preserve the exact address in storage, QR codes and payment forms. An older uppercase wallet backup can restore its key under the new address format. This does not transfer balances from another network.'
      },
      {
        title: 'Convert amounts without rounding',
        text: 'An OTH has six decimal places. Keep user input as a decimal string until the SDK converts it to a positive safe integer. Sign and transmit that integer. Use a separate display formatter when showing the result to a user.',
        rows: [
          ['Display', 'Signed amount'],
          ['0.000001 OTH', '1'],
          ['1 OTH', '1000000'],
          ['12.345678 OTH', '12345678']
        ],
        lang: 'JavaScript', code: `import { amount, UNIT } from './sdk/index.mjs'

const units = amount('12.345678')
const whole = Math.floor(units / UNIT)
const fraction = String(units % UNIT).padStart(6, '0')
console.log(units, whole + '.' + fraction + ' OTH')`,
        note: 'The amount helper rejects zero, negatives, comma separators, scientific notation and more than six decimal places. For actions where zero has a special meaning, such as disabling a limit, pass the integer 0 directly.'
      },
      {
        title: 'Reconcile the 20% premine',
        text: 'The cap is one billion OTH. Genesis issues 200 million, with 149,960,000 OTH in the treasury, 50,000,000 OTH reserved for staking rewards and 10,000 OTH in each of four validator bonds. Faucet transfers, staking rewards and creator payments redistribute existing units. Only a finalized mining claim can increase the issued amount.',
        lang: 'JavaScript', code: `import {
  SUPPLY, UNIT, FEE, generateFastWallet, createDevGenesis, checkSupply
} from './ledger/index.mjs'

const keys = Array.from({ length: 4 }, () => generateFastWallet().publicKey)
const genesis = createDevGenesis(generateFastWallet().address, keys)
console.log(SUPPLY / UNIT, FEE, checkSupply(genesis))
console.log(genesis.issued / UNIT, (SUPPLY - genesis.issued) / UNIT)
console.log(genesis.accounts[genesis.treasury].balance)`,
        note: 'Expect a cap of 1000000000, zero standard transfer fee and true. The second line shows 200000000 issued and 800000000 mineable. The liquid treasury starts with 149960000000000 atomic units.'
      },
      {
        title: 'Verify all 25 mining eras',
        text: 'The first finalized block starts the clock. Halvings occur every two UTC years, with 105,192 slots per era. A ceiling rounds up to the next micro-OTH. The node uses the unrounded geometric weights to apportion the 800 million OTH mining allocation. It rounds cumulative totals down to whole micro-OTH and computes each budget by subtraction.',
        lang: 'JavaScript', code: `import assert from 'node:assert/strict'
import {
  emissionSchedule, MINING_CAP, PREMINE, SUPPLY
} from './ledger/emission.mjs'

const eras = emissionSchedule(Date.UTC(2032, 1, 29))
assert.equal(eras.length, 25)
assert.equal(eras[0].reward, 3_802_570_652)
for (let i = 1; i < eras.length; i++) {
  assert.ok(Math.abs(eras[i].budget * 2 - eras[i-1].budget) <= 2)
  assert.equal(eras[i].reward, Math.ceil(eras[i].budget / 105192))
  assert.equal(eras[i].startsAt, eras[i - 1].endsAt)
}
assert.equal(eras.at(-1).reward, 227)
assert.equal(eras.reduce((n, e) => n + e.budget, 0), MINING_CAP)
assert.equal(PREMINE + MINING_CAP, SUPPLY)
console.log(new Date(eras.at(-1).endsAt).toISOString())`,
        note: 'A reward slot opens about every ten minutes. Unused amounts carry forward to the end of era 25. The final era releases up to 227 micro-OTH per proof. The ledger simulation visits every slot.'
      }
    ]
  },
  {
    slug: 'signatures', group: 'Protocol', title: 'Signing and authorization',
    intro: 'Build a transaction that both the browser wallet and Node validators can verify. Understand where key ownership, transaction identity and ledger authorization are checked.',
    sections: [
      {
        title: 'Construct the signed message',
        text: 'Use signTx for an ordinary payment. Every signer signs an identical canonical UTF-8 message. A hybrid wallet requires ML-DSA-65 plus SLH-DSA-SHA2-192f for 0x04 or SLH-DSA-SHA2-128s for 0x03. The default committee accepts these two wallet suites. The message begins with OTH/v1/transaction followed by a zero byte and JSON with sorted keys. Arrays keep their original order. The regular cap is 8,192 bytes. Savings permits 20,480 bytes, token creation 143,360, multiTransfer 262,144 and double-vote reports 786,432.',
        rows: [
          ['Signed field', 'Required value'],
          ['chainId', 'orethium-local-1'],
          ['from', 'The OTH account whose next nonce this transaction consumes.'],
          ['nonce', 'The last accepted outgoing nonce plus one. A new account starts with nonce 1 for its first transaction.'],
          ['action', 'An object containing type, network and the exact fields defined for the action. Read network from /api/status. The SDK prepare and send methods add it before signing.'],
          ['publicKey', 'The full tagged key bundle, or the legacy SPKI DER key, encoded in padded Base64.']
        ],
        note: 'The signer does not normalize input text. Changing the spelling, capitalization or whitespace inside a signed string changes the message.'
      },
      {
        title: 'Verify a signature locally',
        text: 'The transmitted envelope adds id and signature. The uppercase 64-character transaction ID commits to the signed message. Signing the same intent twice produces the same ID even when the signature bytes differ.',
        lang: 'JavaScript', code: `import {
  generateFastWallet, createDevGenesis, signTx, verifyTx, authenticatedSigner
} from './ledger/index.mjs'

const payer = generateFastWallet()
const keys = Array.from({ length: 4 }, () => generateFastWallet().publicKey)
const { network } = createDevGenesis(payer.address, keys)
const action = {
  type: 'transfer', network, to: generateFastWallet().address, amount: 25
}
const tx = signTx(payer, 1, action)
console.log(verifyTx(tx), authenticatedSigner(tx) === tx.from)
console.log(tx.id === signTx(payer, 1, action).id)
const edited = { ...tx, action: { ...action, amount: 26 } }
console.log(verifyTx(edited))`,
        note: 'Expect true true, then true, then false. Only expose the public envelope. A generated wallet object also contains a private key and must stay local.'
      },
      {
        title: 'Legacy signer on a compatibility network',
        text: 'Use signingBytes to produce the exact message passed to a signer. For a legacy SPKI wallet only, return a raw 3,309-byte signature encoded in padded Base64 and assemble the envelope with makeTx. This example uses Node’s native signing implementation in the same process to demonstrate the interface.',
        lang: 'JavaScript', code: `import { sign } from 'node:crypto'
import {
  generateWallet, createDevGenesis, signingBytes, makeTx, verifyTx
} from './ledger/index.mjs'

const w = generateWallet()
const keys = Array.from({ length: 4 }, () => generateWallet().publicKey)
const { network } = createDevGenesis(generateWallet().address, keys)
const action = { type: 'stake', network, validator: 2, amount: 10 }
const args = [w.address, 1, action, w.publicKey]
const bytes = signingBytes(...args)
const signature = sign(null, bytes, {
  key: Buffer.from(w.privateKey, 'base64'),
  format: 'der', type: 'pkcs8'
})
const tx = makeTx(...args, signature.toString('base64'))
console.log(signature.length, verifyTx(tx))`,
        note: 'Expected output is 3309 true. This checks the envelope only. This legacy signature cannot be submitted on the default 0x04 network.'
      },
      {
        title: 'Check authority and replay protection',
        text: 'verifyTx checks the signature against the enclosed public key. applyBlockAsync can check signatures concurrently. The ledger still checks control, nonce, action rules and balances in transaction order. It compares the signing address with the account controller or, when no controller is set, the original account address. Cached public keys never replace signature verification.',
        rows: [
          ['Failure', 'How to respond'],
          ['Transaction ID mismatch', 'Rebuild the complete envelope from the approved action. Never edit a signed field.'],
          ['Wrong installation or missing network binding', 'Check the current installation and obtain the expected network digest. Prepare a fresh transaction for the intended network.'],
          ['Signer does not control this account', 'Check the current controller and select the corresponding key.'],
          ['Wrong nonce or replayed transaction', 'Look up the transaction ID and current account nonce before signing anything else.'],
          ['Unexpected or missing fields', 'Check the exact action schema and remove interface-only properties.']
        ]
      }
    ]
  },
  {
    slug: 'transfers', group: 'Protocol', title: 'Transfers and balances',
    intro: 'Send OTH, trace an invoice, test a batch failure and distinguish spendable funds from a local staking balance.',
    sections: [
      {
        title: 'Send an invoice payment',
        text: 'A transfer debits the sender and credits a separate checksummed recipient. The ledger creates the recipient account on first payment. Receiving OTH leaves the recipient’s outgoing nonce unchanged.',
        rows: [
          ['Field', 'Meaning'],
          ['type', 'transfer'],
          ['to', 'The full recipient address. Self-transfers are rejected.'],
          ['amount', 'A positive integer in atomic OTH units.'],
          ['memo', 'Optional public reference up to 120 characters. Avoid private customer details.']
        ],
        lang: 'JavaScript', code: demo(`const merchant = generateFastWallet()
const id = send(owner, {
  type: 'transfer', to: merchant.address,
  amount: 1250000, memo: 'INV-204'
})
const received = state.accounts[merchant.address]
console.log(id, received.balance / UNIT, received.nonce)`),
        note: 'The merchant receives 1.25 OTH and keeps nonce 0. A memo can repeat. Use the transaction ID to avoid crediting one payment twice.'
      },
      {
        title: 'Pay multiple recipients with one nonce',
        text: 'A hybrid signer can send a multiTransfer to 1–2,048 distinct addresses on devnet. The testnet starts at 512. Check payoutCap in the gateway status before preparing the list. Exclude the sender. Each payment has exactly two fields, to and amount. Use positive atomic units. The combined amount must fit the available balance and daily limit. An optional public memo of up to 120 characters covers the whole payout.',
        lang: 'JavaScript', code: demo(`const a = generateFastWallet().address
const b = generateFastWallet().address
const id = send(owner, {
  type: 'multiTransfer', memo: 'Payout 21',
  payments: [{ to: a, amount: UNIT }, { to: b, amount: 2 * UNIT }]
})
console.log(id, state.accounts[owner.address].nonce,
  state.accounts[a].balance / UNIT, state.accounts[b].balance / UNIT)`),
        note: 'Expect the transaction ID followed by 1 1 2. Any invalid entry rejects the whole payout. A block allows 4,096 multiTransfer entries in total. The canonical signed message is limited to 256 KiB and direct HTTP submission requires a body of at most 3 MiB.'
      },
      {
        title: 'Test an all-or-nothing batch',
        text: 'Build consecutive sender nonces for a batch. The SDK prepares signatures concurrently and returns them in request order. Each action sees the result of earlier actions in its group. A failure rejects the whole block. This example sends three OTH from a two-OTH account using the synchronous ledger. Direct website simulation and submission accept 1–256 signed transactions within a body of at most 3 MiB.',
        lang: 'JavaScript', code: demo(`const buyer = generateFastWallet()
const shop = generateFastWallet()
send(owner, {
  type: 'transfer', to: buyer.address, amount: 2 * UNIT
})
const pay = (nonce, amount) => signTx(buyer, nonce, {
  type: 'transfer', network: state.network, to: shop.address, amount
})
try {
  const batch = [pay(1, UNIT), pay(2, 2 * UNIT)]
  state = applyBlock(state, batch, 2, 2)
} catch (error) {
  console.log(error.message)
}
const buyerState = state.accounts[buyer.address]
console.log(buyerState.balance / UNIT, buyerState.nonce)`),
        note: 'The result is Insufficient OTH balance followed by 2 and 0. Neither debit nor nonce was committed. A client timeout requires checking the latest chain state separately.'
      },
      {
        title: 'Move OTH into and out of stake',
        text: 'Stake moves liquid OTH into a delegation for validator 1 through 4. Choose the same validator when releasing it. Omitting validator selects 1. Stake activates at a ten-block boundary and earns after a complete active epoch. Releasing active stake early forfeits its unsettled share. Validator votes remain equal.',
        lang: 'JavaScript', code: demo(`const user = generateFastWallet()
send(owner, {
  type: 'transfer', to: user.address, amount: 10 * UNIT
})
send(user, { type: 'stake', validator: 2, amount: 7 * UNIT })
send(user, { type: 'unstake', validator: 2, amount: 2 * UNIT })
const a = state.accounts[user.address]
console.log(a.balance / UNIT, a.staked / UNIT, a.nonce)`),
        note: 'Expect 5 liquid OTH, 5 bonded OTH and a nonce of 2. A transfer of 6 OTH would fail until the user releases more stake.'
      },
      {
        title: 'Estimate the cost',
        text: 'Ordinary local transfers are free. Relays charge the consenting sponsor a fixed 0.001 OTH, and swaps have a trading fee. Every accepted action consumes the next nonce of the account in the from field.',
        rows: [
          ['Operation', 'Balance impact'],
          ['transfer', 'The sender pays exactly amount.'],
          ['relay', 'The sender pays amount and the sponsor pays 1,000 atomic units to the treasury.'],
          ['claimRewards', 'Previously earned OTH moves from the accrued balance to the account’s liquid balance.'],
          ['stake and unstake', 'Only the split between liquid and bonded OTH changes.'],
          ['grant', 'No funds move or become reserved when a grant is created.'],
          ['spend', 'The grant owner pays the fixed recipient. The agent uses its nonce.'],
          ['createEscrow', 'Locks the full amount immediately and counts it toward the daily OTH spending limit.'],
          ['mine', 'A valid signed proof earns up to the current ceiling, limited by the remaining unlocked budget.'],
          ['sendToken', 'Transfers token units without a creator payment.'],
          ['swap', 'The quote includes the 0.30% pool fee and any creator fee, paid in OTH on buys and sells.']
        ]
      }
    ]
  },
  {
    slug: 'account-policy', group: 'Protocol', title: 'Limits and recovery',
    intro: 'Set a daily OTH spending cap and prepare for a lost signing key. Recovery requires a preconfigured group of guardians and a replacement key.',
    sections: [
      {
        title: 'Set a daily debit limit',
        text: 'The limit action takes an integer amount up to the full native supply. Zero means unrestricted. A first cap or a stricter cap takes effect immediately. Raising or removing an active cap takes 24 hours. Setting the current cap again cancels a pending increase.',
        lang: 'JavaScript', code: demo(`send(owner, { type: 'limit', amount: 5 * UNIT })
send(owner, { type: 'limit', amount: 0 })
const account = state.accounts[owner.address]
console.log(account.dailyLimit / UNIT)
console.log(account.pendingLimit.amount)
console.log(account.pendingLimit.readyAt - state.timestamp)`),
        note: 'The active cap remains 5 OTH. The pending cap is 0 and becomes eligible in 86,400,000 milliseconds. The ledger applies it when the account is next touched.'
      },
      {
        title: 'Display the available budget',
        text: 'Spending days start at midnight UTC. Compare the stored day field to the block timestamp divided by 86,400,000 and rounded down. A stale day means the current day has zero spending. For an effective cap of zero, show the full liquid balance. Otherwise subtract current spending from the effective cap, clamp at zero and never display more available OTH than the liquid balance.',
        rows: [
          ['Operation', 'Daily OTH budget'],
          ['Direct transfer or agent payment', 'Counts against the account paying OTH.'],
          ['Pool creation or token purchase', 'Counts the entire authorized OTH deposit or purchase, including any creator fee.'],
          ['Vault funding', 'Counts the full deposit. A later vault payment draws from escrow.'],
          ['Sponsored payment', 'The sender uses its daily budget for the transfer. The sponsor uses its own budget for the fee.'],
          ['Incoming OTH or token sale', 'Adds liquid OTH without restoring the daily allowance.'],
          ['Staking, token or collectible transfers', 'Does not consume the OTH allowance.']
        ],
        note: 'The ledger tracks outgoing OTH even while unrestricted. Setting a cap during the day includes amounts already spent.'
      },
      {
        title: 'Register guardians and review a request',
        text: 'Choose two to eight independent guardians. Their signing keys must be distinct and separate from the owner, standby and replacement. When a guardian changes keys, the ledger removes their seat and vote. Your threshold stays the same. If the remaining votes fall below quorum, a fresh 24-hour wait begins once quorum is restored.',
        rows: [
          ['Action', 'Who signs and what changes'],
          ['guardians', 'The owner supplies guardians and threshold. An empty list with threshold 0 removes all guardians.'],
          ['recover', 'A guardian supplies owner and newKey. A guardian can change its selection until a threshold is reached.'],
          ['cancelRecovery', 'The current controller cancels a pending request. This action takes no other fields.'],
          ['claim', 'The approved replacement key supplies owner after the 24-hour wait.']
        ],
        note: 'Check the guardian count after any key change. If it falls below your threshold, register enough independent guardians while you still control the wallet. Replacing the list clears pending recovery.'
      },
      {
        title: 'Rehearse recovery in memory',
        text: 'The example advances the disposable block clock to the exact eligible time. On a running network, wait for the block timestamp to reach readyAt. Claim with the new key, then use the original address and its own next nonce for later spending.',
        lang: 'JavaScript', code: demo(`const first = generateFastWallet()
const second = generateFastWallet()
const next = generateFastWallet()
send(owner, {
  type: 'guardians', threshold: 2,
  guardians: [first.address, second.address]
})
for (const guardian of [first, second]) {
  send(guardian, {
    type: 'recover', owner: owner.address, newKey: next.address
  })
}
const pending = state.accounts[owner.address].recovery
send(next, {
  type: 'claim', owner: owner.address
}, pending.readyAt)
const recovered = { ...next, address: owner.address }
send(recovered, {
  type: 'transfer', to: first.address, amount: UNIT
})
console.log(state.accounts[first.address].balance / UNIT)
console.log(state.accounts[owner.address].controller === next.address)`),
        note: 'Expect 1 and true. Claim keeps the original balances and address, clears guardians and any pending cap change, and revokes outgoing grants. Set up fresh guardians after recovery.'
      }
    ]
  },
  {
    slug: 'budgets', group: 'Protocol', title: 'Recurring agent budgets',
    intro: 'Authorize a separate account to pay one fixed recipient. Choose a lifetime allowance or a recurring budget, then monitor and revoke access.',
    sections: [
      {
        title: 'Define the permission',
        text: 'The owner signs a grant action. The grant ID is its transaction ID. No OTH is locked or paid at creation. The owner must still have enough liquid OTH and daily allowance when the agent spends.',
        rows: [
          ['Field', 'Constraint'],
          ['agent', 'An OTH account authorized to sign spend actions. It must differ from the owner.'],
          ['to', 'The sole payment destination. It must differ from the owner and may equal the agent.'],
          ['amount', 'A positive allowance in atomic OTH units per period or for the grant lifetime.'],
          ['expiresAt', 'Absolute Unix time in milliseconds, strictly after creation and at most 365 days later.'],
          ['periodMs', 'Optional duration up to 365 days. Omit or use zero for a lifetime allowance.']
        ]
      },
      {
        title: 'Pay twice and revoke',
        text: 'This example allows 20 OTH per 30-day period and expires after 90 days. The agent pays the merchant 12 OTH in the first period and 20 OTH at the beginning of the second. The owner then revokes all remaining access.',
        lang: 'JavaScript', code: demo(`const agent = generateFastWallet()
const merchant = generateFastWallet()
const start = 1000
const id = send(owner, {
  type: 'grant', agent: agent.address, to: merchant.address,
  amount: 20 * UNIT, periodMs: 30 * DAY,
  expiresAt: start + 90 * DAY
}, start)
send(agent, { type: 'spend', id, amount: 12 * UNIT })
send(agent, {
  type: 'spend', id, amount: 20 * UNIT
}, start + 30 * DAY)
send(owner, { type: 'revoke', id })
const g = state.grants[id]
console.log(g.period, g.spent / UNIT, g.totalSpent / UNIT)
console.log(g.revoked, state.accounts[merchant.address].balance / UNIT)`, ', DAY'),
        note: 'Expect 1, 20 and 32, then true and 32. Periods are numbered from zero. Revocation prevents subsequent payments and does not reverse completed transfers.'
      },
      {
        title: 'Handle boundaries and failed charges',
        text: 'Periods start at the grant block’s startsAt time. Unused budget expires at the next boundary. A period is a fixed duration, so 30 days can differ from one calendar month. When the block timestamp equals expiresAt the permission is already expired.',
        rows: [
          ['Condition', 'Recommended handling'],
          ['Grant budget exceeded', 'Compare amount with limit minus spent. Wait for a new period if one remains.'],
          ['Daily spending limit exceeded', 'Check the owner’s effective OTH cap and prior spending.'],
          ['Insufficient OTH balance', 'Ask the owner to fund the account before retrying.'],
          ['Unauthorized, expired or revoked grant', 'Confirm the agent address, grant ID, expiration and revocation flag.'],
          ['Unexpected or missing spend fields', 'Include type, network, id and amount. The destination is fixed by the grant.']
        ],
        note: 'The ledger does not schedule automatic charges. An external agent must submit each spend. Check the last transaction ID before retrying an uncertain payment.'
      }
    ]
  },
  {
    slug: 'escrow', group: 'Protocol', title: 'Timed OTH escrow',
    intro: 'Reserve OTH for one recipient. The recipient can claim during a fixed interval. If the interval passes unused, the sender can sign a refund.',
    sections: [
      {
        title: 'Set both deadlines',
        text: 'Sign createEscrow with a different mixed-case recipient address, a positive amount in micro-OTH and two UTC timestamps in milliseconds. Set unlockAt after the expected creation block and expiresAt after unlockAt. The maximum time from creation to expiry is 365 days. Allow time for confirmation.',
        rows: [
          ['Block time', 'Eligible signed action'],
          ['Before unlockAt', 'Funds are locked. Neither party can move them.'],
          ['At or after unlockAt and before expiresAt', 'Only the recipient can sign claimEscrow.'],
          ['At or after expiresAt', 'Only the sender can sign refundEscrow for an unclaimed lock.'],
          ['After settlement', 'The record stays available for inspection. Further claims and refunds are rejected.']
        ],
        note: 'A lock uses the full amount of the sender’s daily spending allowance for that payment. An incoming refund restores the balance without reducing the amount already spent for the day. The parties cannot change the destination or cancel early.'
      },
      {
        title: 'Claim at the unlock boundary',
        text: 'Run this isolated ledger example beside package.json. It advances a disposable block timestamp to the first eligible millisecond. In the running app, validators use the proposed block time. Changing the browser display clock cannot release funds.',
        lang: 'JavaScript', code: demo(`const beneficiary = generateFastWallet()
const id = send(owner, {
  type: 'createEscrow', to: beneficiary.address,
  amount: 7 * UNIT, unlockAt: 1000, expiresAt: 2000
})
const settlement = send(beneficiary, {type: 'claimEscrow', id}, 1000)
const lock = state.escrows[id]
console.log(lock.status, lock.settlement === settlement)
console.log(state.accounts[beneficiary.address].balance / UNIT)`),
        note: 'Expect claimed, true and 7. The creation transaction ID identifies the lock. The settlement field holds the transaction ID that moved the funds.'
      },
      {
        title: 'Refund an expired lock',
        text: 'Expiry changes which signer can receive the payment. It does not move funds automatically. The ledger counts an expired, unrefunded lock as held OTH until the sender submits a refund. The returned funds belong to the original account even after key rotation.',
        lang: 'JavaScript', code: demo(`const id = send(owner, {
  type: 'createEscrow', to: generateFastWallet().address,
  amount: 3 * UNIT, unlockAt: 1000, expiresAt: 2000
})
const before = state.accounts[owner.address].balance
send(owner, {type: 'refundEscrow', id}, 2000)
console.log(state.escrows[id].status)
console.log((state.accounts[owner.address].balance - before) / UNIT)`),
        note: 'Expect refunded and 3. Before the first lock, state.escrows can be absent. List records with Object.values(state.escrows ?? {}). This feature covers native test OTH only.'
      }
    ]
  },
  {
    slug: 'assets', group: 'Protocol', title: 'Tokens and collectibles',
    intro: 'Design a token with a public profile and an optional creator fee. Check ownership, send units and issue a collectible using the same mixed-case OTH addresses.',
    sections: [
      {
        title: 'Define a token',
        text: 'Open Tokens to issue a fixed supply to your wallet. Choose Launchpad to add a permanent market in the same batch. A createToken signature commits to the profile, artwork, supply and creator fee. All validators check those fields. The issuer cannot change them after confirmation.',
        rows: [
          ['Field', 'Validation'],
          ['symbol', '2–12 uppercase ASCII letters or digits. Start with a letter. OTH is reserved.'],
          ['name', 'Plain text up to 40 UTF-16 units with visible content.'],
          ['supply', 'A positive safe integer in atomic token units. One displayed token equals 1,000,000 units.'],
          ['profile', 'Optional object containing description, logo, banner, website, x, telegram and discord. Omit any field you do not need.'],
          ['creatorFeeBps', 'Optional fixed fee from 0 to 500 whole basis points. The default is zero. A value of 125 charges 1.25% on market swaps.'],
          ['tiered', 'Set true to use market valuation bands. Omit creatorFeeBps or set it to zero in that case.'],
          ['feePolicy', 'Optional signed payout rule. Choose creator, holders, charity or split. The default pays the issuer.']
        ],
        note: 'Check the issuer address as well as the ticker. Profiles are public. Signing a link does not prove ownership of the site or freeze its future content.'
      },
      {
        title: 'Prepare a logo and banner',
        text: 'Choose PNG, JPEG or WebP files up to 8 MB and 32 megapixels each in the token form. The browser centers and crops the image before compressing it to WebP. Check the live preview before signing. SDK users supply the final compressed data URLs directly.',
        rows: [
          ['Profile field', 'Signed value'],
          ['logo', 'Square crop in the browser. Up to 24 KiB of decoded WebP bytes and 512 × 512 pixels.'],
          ['banner', '3∶1 browser crop. Up to 72 KiB of decoded WebP bytes and 1600 × 900 pixels.'],
          ['Image format', 'Use data:image/webp;base64, followed by canonical Base64 for a static image. Animation, remote images, SVG, EXIF and XMP are rejected.'],
          ['description', 'Plain text up to 280 UTF-16 units. Use LF for line breaks. Avoid markup and control characters.']
        ],
        note: 'The token signature covers the actual artwork bytes. Compact receipts omit both images. Read state.tokens[symbol].profile to render them, or fetch the full signed block to verify the original action. Ledger checks validate the container and dimensions. Browsers decode the pixels.'
      },
      {
        title: 'Add a website and community links',
        text: 'The form turns a bare domain into an HTTPS link. For X and Telegram, an @handle also works. SDK callers should supply full HTTPS URLs. The ledger accepts up to 240 printable ASCII characters per URL, with a named host and no credentials or explicit port.',
        rows: [
          ['Field', 'Allowed destination'],
          ['website', 'HTTPS domain, with an optional path.'],
          ['x', 'x.com or twitter.com with a profile path.'],
          ['telegram', 't.me or telegram.me with a channel, profile or invite path.'],
          ['discord', 'discord.gg or discord.com with an invite or channel path.']
        ],
        note: 'Social hosts also accept www. Blank fields are omitted from stored profiles. No validator opens a link during verification.'
      },
      {
        title: 'Send tokens and verify ownership',
        text: 'The sendToken action names a symbol, recipient and amount. Inspect the token’s balances map for holdings. A recipient can own tokens before receiving its first native payment.',
        lang: 'JavaScript', code: demo(`const holder = generateFastWallet()
send(owner, {
  type: 'createToken', symbol: 'DEMO',
  name: 'Demo credits', supply: 1000 * UNIT,
  creatorFeeBps: 125,
  profile: {
    description: 'Disposable test credits',
    website: 'https://example.org/'
  }
})
send(owner, {
  type: 'sendToken', symbol: 'DEMO',
  to: holder.address, amount: 25 * UNIT
})
const token = state.tokens.DEMO
console.log(token.balances[owner.address] / UNIT)
console.log(token.balances[holder.address] / UNIT)
console.log(token.supply / UNIT, token.creatorFees)`),
        note: 'The issuer keeps 975 units. The recipient receives 25. Total supply remains 1,000 and creatorFees stays zero because direct sends have no creator payment. Include any market reserve when reconciling token supply.'
      },
      {
        title: 'Create and transfer one collectible',
        text: 'Use issueNft with a name up to 40 characters and an optional uri up to 256 characters. The ledger accepts a blank value or a supported HTTPS or IPFS reference. It records the text without downloading content. Each issuing transaction ID identifies one collectible.',
        lang: 'JavaScript', code: demo(`const collector = generateFastWallet()
const id = send(owner, {
  type: 'issueNft', name: 'First edition',
  uri: 'https://example.org/metadata/edition-1.json'
})
send(owner, {
  type: 'transferNft', id, to: collector.address
})
const item = state.nfts[id]
console.log(item.owner === collector.address)
console.log(item.creator === owner.address)`),
        note: 'Both checks return true. Only the current owner can transfer the item. A repeated name or metadata URI does not imply the same ID. Treat external metadata as untrusted input.'
      }
    ]
  },
  {
    slug: 'pools', group: 'Protocol', title: 'Pools and swaps',
    intro: 'Create an OTH market, calculate a quote from reserves and protect an order with a minimum output and a deadline.',
    sections: [
      {
        title: 'Initialize one market',
        text: 'Only the token issuer can sign createPool for its symbol. Supply positive integer amounts in oth and token. The ledger debits both assets from the issuer and records the reserves in state.pools under the symbol.',
        rows: [
          ['Pool field', 'Meaning'],
          ['owner', 'The issuer that created this market.'],
          ['oth', 'Native OTH held in the pool, in atomic units.'],
          ['token', 'Issued token units held in the pool.'],
          ['feeBps', '30 basis points of pool input, equivalent to 0.30%.'],
          ['creatorFeeBps', 'Fixed fee from the signed token definition. The pool initializer cannot override it.'],
          ['tiered, supply', 'Whether the rate follows valuation bands, and the fixed token supply used in that calculation.']
        ],
        note: 'Each symbol supports one pool. The original one million position units stay locked. Use addLiquidity for later deposits and removeLiquidity to redeem unlocked units. Position units cannot be transferred.'
      },
      {
        title: 'Price both fees',
        text: 'Buyers specify their full OTH budget. The creator fee is deducted before the rest enters the pool. Sellers specify token input. The pool computes gross OTH output first, then deducts the creator fee. Each fee rounds down to whole micro-OTH. The pool separately retains 0.30% of its input.',
        lang: 'JavaScript', code: `import { quoteDetails, UNIT } from './ledger/index.mjs'

const pool = {
  oth: 500 * UNIT, token: 100000 * UNIT,
  feeBps: 30, creatorFeeBps: 125
}
const buy = quoteDetails(pool, 'buy', 100 * UNIT)
console.log(buy.creatorFee / UNIT, buy.poolIn / UNIT)
pool.oth += buy.poolIn
pool.token -= buy.poolOut
const sell = quoteDetails(pool, 'sell', buy.out)
console.log(sell.creatorFee / UNIT, sell.out / UNIT)`,
        note: 'The first line prints 1.25 OTH to the issuer and 98.75 OTH entering the pool. The second line shows the payment to the issuer and the net OTH returned on a sale. A quote can change before execution.'
      },
      {
        title: 'Quote, buy and sell',
        text: 'The demo issuer creates a token and its OTH market. A second wallet trades in both directions. The quote helper returns the net amount after fees. Each trade sets its minimum at 99% of that output, rounded up to a whole atomic unit. This 1% tolerance is only an example.',
        lang: 'JavaScript', code: demo(`const symbol = 'DEMO'
const trader = generateFastWallet()
send(owner, {type: 'transfer', to: trader.address, amount: UNIT})
send(owner, {
  type: 'createToken', symbol, name: 'Demo credits',
  supply: 1000 * UNIT, creatorFeeBps: 125
})
send(owner, {
  type: 'createPool', symbol, oth: 100 * UNIT, token: 500 * UNIT
})
function trade(side, amount) {
  const out = quote(state.pools[symbol], side, amount)
  const minOut = Number((BigInt(out) * 99n + 99n) / 100n)
  if (minOut < 1) throw Error('Order too small')
  send(trader, {
    type: 'swap', symbol, side, amount, minOut,
    expiresAt: state.timestamp + 60000
  })
  return out
}
const bought = trade('buy', UNIT)
const back = trade('sell', bought)
console.log(bought / UNIT, back / UNIT)
console.log(state.tokens[symbol].creatorFees / UNIT)`, ', quote'),
        note: 'The account receives less than one OTH back. The issuer receives both creator payments automatically. The creatorFees counter tracks cumulative micro-OTH paid for that token, including any self-trades. It is a historical total. The account balance already includes the payments.'
      },
      {
        title: 'Protect the execution price',
        text: 'Approve amount in the input asset and minOut in the output asset. Both must be positive integers. The transaction succeeds only if the actual output reaches the signed minimum and the block timestamp is strictly earlier than expiresAt.',
        rows: [
          ['Failure', 'Next check'],
          ['Swap expired', 'Refresh both the quote and absolute deadline. Use milliseconds.'],
          ['Swap would return less than the minimum', 'Show the changed quote and ask for fresh approval.'],
          ['Daily spending limit exceeded', 'Check the OTH allowance for a purchase or pool deposit.'],
          ['Insufficient token balance', 'Check the seller’s units for the exact symbol.'],
          ['Market already exists', 'Read the existing pool by symbol. Do not resubmit creation.']
        ]
      }
    ]
  },
  {
    slug: 'token-fees', group: 'Protocol', title: 'Token fees and payouts',
    intro: 'Choose the OTH charge on each buy and sell, then choose who receives it. Both choices are permanent after launch. Direct wallet transfers and initial liquidity deposits carry no creator fee.',
    sections: [
      {
        title: 'Choose a fixed rate or a valuation band',
        text: 'For a fixed rate, use creatorFeeBps from 0 to 500. For a variable rate, use tiered true with no fixed fee. Validators compute fully diluted valuation from the fixed token supply times the current OTH reserve divided by the current token reserve. Whole OTH thresholds select the band immediately before each trade.',
        rows: [
          ['Example valuation in test OTH', 'Creator charge'],
          ['Below 420', '0.300%'],
          ['420 to below 1,470', '0.950%'],
          ['1,470 to below 2,460', '0.900%'],
          ['54,030 to below 58,940', '0.275%'],
          ['98,240 and above', '0.050%']
        ],
        lang: 'JavaScript', code: `import { CREATOR_TIERS, creatorFeeMilliPct } from './web/tiers.js'
import { UNIT } from './ledger/index.mjs'
const pool = {
  tiered: true, supply: 1000 * UNIT,
  token: 500 * UNIT, oth: 210 * UNIT
}
console.log(CREATOR_TIERS.length, creatorFeeMilliPct(pool))
console.table(CREATOR_TIERS.map(([minOTH, rate]) => ({
  minOTH, percent: rate / 1000
})))`,
        note: 'Expect 25 bands and a rate of 950 thousandths of one percent at 420 OTH. The table is local to this development network. Valuation reflects the pool ratio and can move sharply with small reserves.'
      },
      {
        title: 'Sign a rate ceiling',
        text: 'A tiered swap must include maxCreatorFeeMilliPct from 0 to 950. Use quoteDetails to read the exact rate and net output. Signing the current rate as a ceiling rejects any higher rate at execution. Sign minOut separately to bound the net output. Omit the rate ceiling on fixed-rate pools.',
        lang: 'JavaScript', code: demo(`const buyer = generateFastWallet()
const symbol = 'TIDE'
send(owner, {type:'transfer',to:buyer.address,amount:UNIT})
send(owner, {
  type:'createToken', symbol, name:'Tide', supply:1000 * UNIT,
  tiered:true, feePolicy:{mode:'creator'}
})
send(owner, {
  type:'createPool', symbol, token:500 * UNIT, oth:210 * UNIT
})
const q = quoteDetails(state.pools[symbol], 'buy', UNIT)
send(buyer, {
  type:'swap', symbol, side:'buy', amount:UNIT,
  maxCreatorFeeMilliPct:q.feeMilliPct, minOut:q.out, expiresAt:60000
})
console.log(q.feeMilliPct, state.tokens[symbol].creatorFees)`, ', quoteDetails'),
        note: 'Expect 950 and 9500. The first value means 0.950%. The second is 0.0095 OTH paid in 9,500 atomic units. The separate pool fee is already included in q.out.'
      },
      {
        title: 'Route the payment',
        text: 'Set feePolicy.mode at creation. Every payout uses OTH. The creator fee counter records all fees collected, even when the issuer receives none.',
        rows: [
          ['Mode', 'Who receives the payment'],
          ['creator', 'All creator fees go immediately to token.owner.'],
          ['charity', 'Set charity to one OTH address other than the issuer. An optional name up to 64 characters is a label supplied by the creator. Verify the address independently.'],
          ['split', 'Supply shares for 2–8 distinct addresses. Each positive integer bps counts toward an exact total of 10,000. The largest fractional remainders receive leftover micro-OTH, with ties decided by the signed order.'],
          ['holders', 'Fees accumulate in feeVault. Every tenth block updates eligible balances and attempts a proportional payout.']
        ],
        lang: 'JavaScript', code: demo(`const partner = generateFastWallet()
send(owner, {
  type:'createToken', symbol:'PAIR', name:'Partner credits',
  supply:1000 * UNIT, creatorFeeBps:125,
  feePolicy:{mode:'split', shares:[
    {address:owner.address, bps:6000},
    {address:partner.address, bps:4000}
  ]}
})
console.log(state.tokens.PAIR.feePolicy.mode)`),
        note: 'This example creates a 60/40 split. A 1.25 OTH fee would credit 0.75 OTH to the issuer and 0.50 OTH to the partner. No fee accrues before a market swap.'
      },
      {
        title: 'Reconcile holder distributions',
        text: 'The first ten-block boundary records wallet balances after all transactions. Each later boundary weights each wallet by the smaller of its previous snapshot and current token balance. The treasury and pool reserve do not participate. A wallet present at both boundaries can qualify even if its balance changed between them. Zero eligible weight delays distribution. Rounding dust stays in the vault.',
        rows: [
          ['Token field', 'Meaning'],
          ['creatorFees', 'All micro-OTH collected for the token, including amounts still awaiting payout.'],
          ['feePaid[address]', 'Cumulative amount credited to this wallet. Read a missing entry as zero.'],
          ['feeVault', 'Undistributed OTH in atomic units. The sum of this field and every feePaid entry equals creatorFees.'],
          ['holderSnapshot', 'Eligible positive wallet balances recorded at the last boundary.'],
          ['lastFee, lastPayout', 'Latest nonzero charge and latest distribution, or null. A scheduled holder payout records the boundary height without a separate transaction ID.']
        ],
        note: 'Payouts already count toward spendable balances. Historical totals must never be added again. These local test payments have no external settlement.'
      }
    ]
  },
  {
    slug: 'voting', group: 'Protocol', title: 'Proposals and voting',
    intro: 'Open a seven-day advisory poll, submit a boolean vote and read the result. Wallet polls are separate from the signatures validators use to certify blocks.',
    sections: [
      {
        title: 'Check participation rules',
        text: 'An account can create or vote on a proposal when its liquid and staked OTH balances together are positive. Voting uses one vote per eligible account. The amount held has no effect on vote weight.',
        rows: [
          ['Action', 'Required fields'],
          ['propose', 'A public title with visible text, at most 100 characters.'],
          ['vote', 'The proposal transaction ID in id, and a boolean yes field. Use true for approval or false for rejection.']
        ],
        note: 'The author can vote but receives no automatic vote. Anyone can create multiple accounts. Polls cannot establish one vote per person.'
      },
      {
        title: 'Open and count a poll',
        text: 'Fund a second account, open a proposal and record one vote in each direction. Look up the proposal using the original transaction ID. The votes map associates each voting address with its public choice.',
        lang: 'JavaScript', code: demo(`const voter = generateFastWallet()
send(owner, {
  type: 'transfer', to: voter.address, amount: UNIT
})
const id = send(owner, {
  type: 'propose', title: 'Extend the local testing window?'
})
send(owner, { type: 'vote', id, yes: true })
send(voter, { type: 'vote', id, yes: false })
const poll = state.proposals[id]
console.log(poll.yes, poll.no)
console.log(Object.hasOwn(poll.votes, voter.address))
console.log(poll.votes[voter.address])`),
        note: 'The tally is 1 to 1. The final two outputs are true and false. Use an own-property check to distinguish a recorded no vote from an account that has never voted.'
      },
      {
        title: 'Handle duplicate and late votes',
        text: 'Voting closes exactly seven 24-hour periods after the creation block. A second vote from the same account fails even if the voter changes its choice. Once the block timestamp reaches endsAt, further votes are rejected and the totals remain available.',
        rows: [
          ['Result', 'Interpretation'],
          ['Unknown proposal', 'Check the creation transaction ID on the selected installation.'],
          ['Account already voted', 'Read the existing votes entry. There is no edit operation.'],
          ['Voting has ended', 'Show the final tally and close the voting control.'],
          ['Voting requires a funded account', 'Confirm that liquid or staked OTH is positive at execution.']
        ],
        note: 'Poll results are advisory. They do not move funds, change software, select validators or update account rules.'
      }
    ]
  }
];
