import type * as M from './models.js';
// Data only. Snippets are displayed and copied, never evaluated by the site.
const sandbox = (body: string, imports = 'Orethium, generateFastWallet, amount') =>
  "import { randomBytes } from 'node:crypto'\n" +
  "import { mkdtempDisposableSync } from 'node:fs'\n" +
  "import { tmpdir } from 'node:os'\n" +
  "import { join } from 'node:path'\n" +
  "import { start } from './server.mjs'\n" +
  "import { " + imports + " } from './sdk/index.mjs'\n\n" +
  "const scratch = mkdtempDisposableSync(join(tmpdir(), 'oth-guide-'))\n" +
  "let app\ntry {\n" +
  "  // The one-use password is only for this disposable installation.\n" +
  "  const password = randomBytes(32).toString('hex')\n" +
  "  app = await start({ dir: scratch.path, port: 0, password, hybridValidators: 4 })\n" +
  body.split('\n').map(line => line ? '  ' + line : '').join('\n') +
  "\n} finally {\n  await app?.close()\n  scratch.remove()\n}";

export const guides:M.Guide[] = [
  {
    slug:'start', group:'Getting started', title:'Quick start',
    intro:'Run a local Orethium network, check its four validators and complete a signed OTH payment. All balances are for testing on this computer.',
    sections:[
      {
        title:'Check the runtime',
        text:'Open a terminal in the folder containing server.mjs and package.json. Build 23 starts a native Rust committee with npm start. The wallet and explorer use a separate web Devnet with Rust vote checks. Each network has its own genesis, keys and balances.\nUse Node.js 24.21 or later with ML-DSA-65, SLH-DSA-SHA2-192f, SQLite and the X25519MLKEM768 TLS group.',
        lang:'Shell',
        code:`node --version
node -e "for (const key of ['ml-dsa-65','slh-dsa-sha2-192f']) console.log(require('node:crypto').generateKeyPairSync(key).publicKey.asymmetricKeyType)"
node -e "console.log(typeof require('node:sqlite').DatabaseSync)"`,
        note:'The last two checks should print ml-dsa-65, slh-dsa-sha2-192f and function. The temporary key pairs are discarded.'
      },
      {
        title:'Install the verified Rust executable',
        text:'On Windows x64, extract the Build 23 Rust download. Pass the path to oth.exe to the installer below. It checks the release digest before copying the binary. For a trusted local build on any supported platform, build the release target and set OTH_RUST_SHA256 from an independently verified digest.',
        code:'npm run install:native -- "C:\\path\\to\\oth.exe"', lang:'PowerShell',
        note:'Keep the binary in rust/target/release. A missing binary or a different digest stops startup. See docs/BUILD-23.md for native node settings.'
      },
      {
        title:'Start the web development network',
        text:'Windows protects node keys with DPAPI under your current user profile.\nOn other systems, set OTH_KEY_PASSWORD before the first launch. Use a unique passphrase of at least 16 characters. This enables the scrypt vault, which also works on Windows. Keep this passphrase separate from wallet passwords and use it on every restart.\nRun the command below once to start the HTTP server and four local validators. Leave that terminal open.',
        code:'node server.mjs', lang:'Shell',
        rows:[
          ['Location','Purpose'],
          ['http://127.0.0.1:19748/','Default application URL. Use the printed port if you overrode OTH_PORT.'],
          ['/network','Check validator identities, current height, storage and genesis commitment.'],
          ['/network?net=testnet','Inspect the optional seven-validator pilot. See the Testnet and failover guide.'],
          ['/wallet','Create a browser wallet and save an encrypted backup.'],
          ['/mining','Inspect the release calendar or start continuous CPU, GPU or paired device mining.'],
          ['/tokens','Upload public artwork, add social links and select a fee policy.'],
          ['/launchpad','Create a token and its opening market together.'],
          ['/explorer','Find a payment by transaction ID or inspect a block.']
        ],
        note:'A new network begins at height zero. A stationary height is expected between submissions because blocks are proposed on demand.'
      },
      {
        title:'Read the current status',
        text:'In a second PowerShell window, check for the chain ID orethium-local-1, four validator entries and a quorum of three.\nThe cap is 1,000,000,000 OTH. Issuance starts at 200,000,000 OTH and increases through mining. The API reports integer micro-OTH.',
        code:`$base = 'http://127.0.0.1:19748'
$s = Invoke-RestMethod "$base/api/status"
$s | Select-Object version, vault, protection, chainId, network, height, epoch, quorum, tip
$s.validators | Format-Table id, online, height
$s.emission | Select-Object era, startedAt, endsAt, canMine, closed
$unit = [Math]::Pow(10, $s.decimals)
$s.supply / $unit
$s.issued / $unit
$s.emission.mined / $unit`,lang:'PowerShell'
      },
      {
        title:'Run a disposable payment',
        text:'Save this self-contained example as first-payment.mjs beside server.mjs and run node first-payment.mjs. It starts a separate loopback node on a free port, creates two test wallets, funds the sender and transfers 2.5 OTH. It closes that node and removes only the scratch directory it created.',
        lang:'JavaScript', code:sandbox(`const node = new Orethium(app.url)
const alice = generateFastWallet()
const bob = generateFastWallet()
await node.faucet(alice.address)
const receipt = await node.send(alice, {
  type: 'transfer', to: bob.address, amount: amount('2.5')
})
const recipient = await node.account(bob.address)
console.log(receipt.height, receipt.txs[0].id)
console.log(recipient.balance)`),
        note:'The transfer should be in block 2 and Bob should hold 2,500,000 atomic units. This run leaves no payment in your regular explorer.'
      },
      {
        title:'Choose your next step',
        text:'For a payment with the founding validator offline, follow Testnet and failover. For a local archive or pruned observer, open Node roles and storage. The SDK and HTTP guides cover client integration.',
        note:'Version 0.11.0 binds each action to the installation’s network digest. Record network and the genesis hash from a trusted initialization. Use fresh keys for a separate test network.'
      }
    ]
  },
  {
    slug:'continuity',group:'Getting started',title:'Testnet and failover',
    intro:'Send a test payout while the founding validator is offline. Use Network, Wallet, Batch pay and Explorer on the same site.',
    sections:[
      {
        title:'Choose a ledger',
        text:'Keep the main Orethium preview running. In another terminal, run the command below from the project folder. Wait for the pilot to report its genesis pin. Open Network and choose Testnet. The homepage mesh also lets you switch views. Gold marks the next proposer on devnet and the active RPC reader on testnet. Testnet lines show providers agreeing on a block, while devnet lines show observed peer connections.',
        lang:'Shell',code:'npm run preview:testnet',
        rows:[
          ['Network','Voting rule','Balances'],
          ['Devnet','3 of 4 validators','The node keeps its ledger after a normal restart.'],
          ['Testnet','5 of 7 validators','The pilot removes its temporary ledger when it exits.'],
          ['Mainnet','Disabled','No public balances or live trading.']
        ],
        note:'This test runs on one computer. A successful payment with one process offline demonstrates quorum behavior. Testing loss of an entire host requires independently operated machines.'
      },
      {
        title:'Check the gateway',
        text:'Select /api/testnet/status in Try a local read above, or run the example in PowerShell. Compare the genesis with the pin printed by the trusted pilot launcher. The network ID in a signed action identifies the installation. The chain ID alone cannot distinguish the two ledgers.',
        lang:'PowerShell',code:`$pilot = 'http://127.0.0.1:19748/api/testnet'
$status = Invoke-RestMethod "$pilot/status"
$status | Select-Object profile, genesis, network, connected, quorum, height, payoutCap
$providers = Invoke-RestMethod "$pilot/providers"
$providers | Format-Table index, id, ready, height`,
        note:'The pilot stops validator 01 after funding its dispenser. A complete startup leaves six reachable validators. A provider can be reachable while syncing. Check its ready flag and height.'
      },
      {
        title:'Fund a test wallet',
        text:'Choose Testnet in Wallet. Create a fresh encrypted wallet for this exercise. Use at least 12 characters for the password and save the encrypted backup before leaving. The wallet locks after three minutes. Request 100 test OTH. Confirm the address and balance before preparing a payout. A backup restores control of an address. It cannot restore a deleted pilot ledger.',
        rows:[
          ['Site path','Purpose'],
          ['/network?net=testnet','Compare provider health, quorum and network identity.'],
          ['/wallet?net=testnet','Create or import an encrypted test wallet.'],
          ['/faucet?net=testnet','Request test coins from the pilot dispenser.'],
          ['/payments/batch?net=testnet','Review recipients and approve one payout.'],
          ['/explorer?net=testnet','Check the finalized record on the same ledger.']
        ]
      },
      {
        title:'Review a payout',
        text:'Enter one destination and a positive OTH amount per line, separated by a space. Use distinct mixed-case addresses and up to six decimal places. Check the sender, every row and the total. Both hybrid signatures authorize the entire list. Follow the receipt to check the finalized height.',
        rows:[
          ['Devnet measurement','Signed transactions','Block JSON'],
          ['64 separate blocks','64','16,850,927 bytes'],
          ['4 blocks of 16','64','4,355,613 bytes'],
          ['1 multiTransfer','1','268,682 bytes']
        ],
        note:'One sender credited the same 64 recipients with 0.001 OTH each. Four validators signed each devnet block. The 98.41% reduction compares the first and last rows. Database overhead, backups and network traffic are outside this measurement.'
      },
      {
        title:'Read a receipt',
        text:'Query a receipt by its original transaction ID. Read the credits for its block and match the addresses and amounts to your reviewed list. Save the transaction ID with the network ID.',
        lang:'PowerShell',code:`$pilot = 'http://127.0.0.1:19748/api/testnet'
$id = Read-Host 'Finalized transaction ID'
Invoke-RestMethod "$pilot/transaction/$id" | ConvertTo-Json -Depth 6
$height = Read-Host 'Finalized block height'
$offset = 0
do {
  $page = Invoke-RestMethod "$pilot/credits/$($height)?offset=$offset&limit=100"
  $page.items | ConvertTo-Json -Depth 6
  $offset = $page.nextOffset
} while ($null -ne $offset)`,
        rows:[
          ['Under /api/testnet','Purpose'],
          ['GET status, providers','Current network, payout limit and endpoint readiness.'],
          ['GET summary','Homepage overview. Check available before reading status and providers.'],
          ['GET committee, block/{height}','Public enrollment and certified block.'],
          ['GET account/{address}','Liquid balance in micro-OTH and last confirmed nonce.'],
          ['POST demo-coins','Send a to field with a valid test address.'],
          ['POST submit','Submit a txs array of signed suite 04 transfer or multiTransfer actions.']
        ],
        note:'For writes, send JSON with X-OTH-Local from the main site’s /api/session. The bridge allows up to 64 signed transactions per request within 1 MiB. Send only signed envelopes. Keep keys, recovery words and passwords on the signing device.'
      },
      {
        title:'Handle an interruption',
        text:'The gateway can forward a signed payment through another eligible operator. If a request times out, look up its original ID and nonce before creating a replacement. Up to 16 transfers with disjoint accounts can share a block while keeping their own signatures. Five votes still have to certify the block.',
        rows:[
          ['Symptom','Next check'],
          ['No new blocks','Confirm a payment is pending and at least five testnet validators can vote.'],
          ['Pilot unavailable','Check the pilot terminal. OTH_GATEWAY_PORT on the pilot must match OTH_TESTNET_PORT on the site. The default is 19760. A site setting of 0 disables access.'],
          ['Genesis changed','Confirm the replacement pilot independently. Update OTH_TESTNET_GENESIS if set, restart the main preview and reload the wallet.']
        ],
        note:'The main server pins the first accepted pilot for its lifetime. Set OTH_TESTNET_GENESIS before startup to require a specific independently obtained hash. Leave the devnet data directory in place when restarting.'
      }
    ]
  },
  {
    slug:'architecture',group:'Getting started',title:'Local architecture',
    intro:'Follow a payment through the four-validator devnet. The optional seven-validator testnet has its own genesis, accounts and votes. Both previews run on this computer.',
    sections:[
      {
        title:'Process boundaries',
        text:'The browser signs locally. The HTTP process supervises four validators on this computer and submits transactions to an available peer. The validators exchange proposals, votes, certificates and synchronization records directly over six persistent TLS 1.3 connections when all four are online.',
        rows:[
          ['Source','Responsibility'],
          ['client/browser.js','Browser key creation, encrypted vaults, QR codes and signing. The site loads the built web/crypto.js bundle.'],
          ['server.mjs','Static assets, origin checks, serialized write queue, faucet and read endpoints.'],
          ['services/vault.mjs','Vault creation, profile or passphrase protection and role-specific AES-256-GCM keys for the supervised node.'],
          ['ledger/index.mjs','Account authority, nonces, balances, permissions and deterministic transitions.'],
          ['ledger/economy.mjs','Proposer schedule, epoch rewards, delegation accounting and double-vote penalties.'],
          ['ledger/emission.mjs','Premine, halving dates, two-year eras and the 50-year issuance cutoff.'],
          ['ledger/mining.mjs','Proof challenge, signed account binding and solution verification.'],
          ['ledger/escrow.mjs','Timed OTH locks, recipient claims, sender refunds and supply reconciliation.'],
          ['ledger/token-profile.mjs','Static image bounds, social domains and profile validation.'],
          ['ledger/fee-policy.mjs','Swap fee routing, recipient accounting and periodic holder payouts.'],
          ['network/mesh.mjs','Launch and enroll validators, supervise connectivity and replay certified blocks for HTTP reads.'],
          ['network/mesh-validator.mjs','Select the proposer, forward transactions, check commitments and exchange signed votes.'],
          ['transport/mesh.mjs','Loopback TLS links using X25519MLKEM768, temporary pairwise secrets and channel proofs bound to the committee.'],
          ['network/journal.mjs','An independent SQLite journal per validator for proposal locks and certified blocks.'],
          ['tools/gateway.mjs','Reads a verified mirror and routes signed testnet payments to eligible operators.'],
          ['services/mirror.mjs','Replays signed history and serves a read-only explorer, index and snapshots.']
        ]
      },
      {
        title:'Genesis and the unit of account',
        text:'The 20% premine funds 149,960,000 test OTH in the treasury, 50,000,000 in the staking reserve and 10,000 in each of four validator bonds. Mining can issue another 800,000,000. The ledger reconciles issued coins across liquid accounts, stake, unclaimed rewards, reserves, market pools, multisig funds, outstanding escrow and holder fee vaults.',
        rows:[
          ['Field','Definition'],
          ['Chain ID','orethium-local-1'],
          ['Network','SHA3-256 of the compact UTF-8 JSON array starting with OTH/EMISSION/3, followed by the treasury address and four ordered validator public keys. Sign the lowercase hexadecimal digest in each action.'],
          ['Atomic unit','One millionth of one OTH. All amounts use safe integers.'],
          ['Cap','1,000,000,000 OTH or 1,000,000,000,000,000 atomic units.'],
          ['Issued','200,000,000 OTH plus the aggregate reward credited by finalized mining claims.'],
          ['Emission clock','The first finalized block sets the start. Each of 25 eras lasts two years and contains 105,192 slots. Unused budget expires after 2,629,800 slots.'],
          ['Genesis hash','SHA3-256 commitment to the initial block and ordered validator public keys.'],
          ['State root','SHA3-256 commitment to the canonical post-block ledger state.']
        ]
      },
      {
        title:'One block from proposal to commit',
        text:'The receiving validator forwards requests to the active proposer. Active stake affects proposer order. For new batches of eight or more transactions, peers compute candidates concurrently and compare block hashes before voting. Smaller batches use a full proposal request. Voters persist a lock before signing. After commit, voting peers receive just the height, hash and votes. They match the certificate to their verified proposal and check the signatures before saving the complete block.',
        rows:[
          ['Observed condition','Result'],
          ['Four validators agree','The block can carry four votes.'],
          ['One offline, three agree','The block can commit with three votes. The returning validator verifies missed history.'],
          ['Two or fewer ready','The remaining validators lack quorum and cannot finalize a block.'],
          ['A validator rejects the proposed transition','Certification stops. A conflicting proposal cannot replace a locked one.']
        ],
        note:'Each validator has one vote regardless of its stake. All participants share one operating-system account. This setup tests local agreement and recovery, with a fixed set of operators.'
      },
      {
        title:'Which transfers run in parallel',
        text:'Validators can verify both signature families concurrently while applying state changes in order. For transfer-only batches of at least eight, a follower also groups shared senders and recipients together, including indirect connections. Two worker threads can process disjoint groups. The proposer and supervisor independently check the ordered results.',
        rows:[
          ['Workload','Execution path'],
          ['Eight independent sender and recipient pairs','Eligible for parallel validator execution.'],
          ['Eight customers paying one merchant','Concurrent signature checks with one ordered sequence of balance changes.'],
          ['Mixed actions or small batches','One ordered sequence of state changes.'],
          ['Journal replay','Synchronous verification and ordered execution.']
        ],
        note:'The standalone TLS lab demonstrates one connection. The staking lab tests an alternative voting model. The running network uses six links at full connectivity, stake-weighted proposer rotation and equal votes.'
      }
    ]
  },
  {
    slug:'sdk',group:'Integration',title:'JavaScript and TypeScript SDK',
    intro:'Import the local ES module directly. The JavaScript client uses Node.js and fetch. Its companion declaration file supplies TypeScript types.',
    sections:[
      {
        title:'Connect with an explicit URL',
        text:'Save each JavaScript sample as a separate .mjs file beside server.mjs. Run it with node followed by the filename. This read-only example uses the default local endpoint. Replace the port if the server printed a different URL.',
        lang:'JavaScript',code:`import { Orethium, UNIT } from './sdk/index.mjs'

const node = new Orethium('http://127.0.0.1:19748')
const status = await node.status()
const account = await node.account(status.treasury)
console.log({
  height: status.height,
  treasuryOTH: account.balance / UNIT,
  ready: status.validators.filter(
    v => v.online && v.height === status.height
  ).length
})`,
        note:'The constructor accepts HTTP on 127.0.0.1. Pass the server origin, without /api. Each fetch has a 15-second timeout.'
      },
      {
        title:'Choose a method',
        text:'The client fetches the current token from /api/session before each write. HTTP methods return promises and reject on an unsuccessful response. Use the returned transaction IDs to reconcile a payment.',
        rows:[
          ['Method','Result'],
          ['status()','Version, chain ID, installation digest, cap, issued OTH, emission schedule, epoch, tip, height, quorum and validator connectivity.'],
          ['state()','Full state snapshot and compact blocks. Avoid logging the session token.'],
          ['account(address)','Balance, bonded amount, optional rewards and mining history, and nonce. Rejects invalid OTH checksums.'],
          ['block(height)','Full block and vote signatures for a nonnegative integer height.'],
          ['faucet(to)','A compact receipt for a treasury transfer of 1,000 test OTH.'],
          ['prepare(wallet, ...actions)','Read network and nonce, assign consecutive nonces, sign concurrently and return the envelopes in request order without submitting.'],
          ['send(wallet, ...actions)','Prepare the batch, simulate the resulting balances and submit the same signed envelopes.'],
          ['payMany(wallet, payments, memo)','Simulate and submit one multiTransfer with a single nonce and optional public memo. Requires a hybrid wallet.'],
          ['streamTransfers(wallet, actions, options)','Sign each transfer separately. Every recipient is paid at the last step. Pass pin to check a trusted suite 04 genesis.'],
          ['streamPayouts(wallet, payments, options)','Use up to 32 signed parts. The cap per part starts at 512 addresses on testnet and 2,048 on devnet. Supply a trusted genesis pin and an optional shared memo.'],
          ['submit(txs)','Send already signed transactions directly. Returns a compact receipt.'],
          ['request(path, data)','Request a relative API path. Omitting data selects GET. An object selects POST.'],
          ['rpc(method, params)','Call a local JSON-RPC method and return its result.'],
          ['events(onMessage)','Subscribe to local WebSocket updates. Call close on the returned connection when finished.']
        ]
      },
      {
        title:'Choose one payout or a stream',
        text:'Use payMany for up to 2,048 distinct destinations on devnet. Check payoutCap on a testnet gateway first. Use streamTransfers for 1–4,096 individually signed payments. Set batchSize to 1–48, with a default of 16 and a gateway maximum of 16. Both stream methods check the whole list before signing. Validators record the signed parts in order. The final part checks the full plan, current balance, spending policy and invoice status before paying everyone together.',
        lang:'JavaScript',code:sandbox(`const node = new Orethium(app.url)
const wallet = generateFastWallet()
const a = generateFastWallet().address
const b = generateFastWallet().address
await node.faucet(wallet.address)
const payout = await node.payMany(wallet, [
  { to: a, amount: amount('1') },
  { to: b, amount: amount('2') }
], 'Two recipients')
const stream = await node.streamTransfers(wallet, [
  { type: 'transfer', to: a, amount: amount('0.25') },
  { type: 'transfer', to: b, amount: amount('0.75') }
], { batchSize: 1 })
console.log(payout.txs.length, stream.length, (await node.account(wallet.address)).nonce)`),
        note:'Expect 1 2 3. Read paymentStatus in onBlock. Staged parts consume nonces and move no funds. Only settled means paid. An AbortSignal can stop the next submission. After a timeout check the original receipt and nonce before retrying. SDK plans expire after 30 minutes.'
      },
      {
        title:'Keep amounts exact',
        text:'Use amount with a positive decimal string of up to six fractional digits. It returns atomic units. The helper rejects zero, negative values, scientific notation, excess precision and unsafe integers. Balance and policy checks run separately in the ledger.',
        lang:'JavaScript',code:`import { amount, UNIT, generateFastWallet, validAddress } from './sdk/index.mjs'

const test = generateFastWallet()
console.log(validAddress(test.address))
console.log(amount('0.000001'))
console.log(amount('12.000001'))
console.log(UNIT)`,
        note:'The four lines print true, 1, 12000001 and 1000000. generateFastWallet returns a plaintext private key in memory. Never print the wallet object or pass it to the server.'
      },
      {
        title:'Type-check a client',
        text:'Save this file as read-account.mts in the project root. A TypeScript installation using NodeNext module resolution reads sdk/index.d.mts beside the implementation. validAddress performs a runtime checksum check before narrowing a string to Address.',
        lang:'TypeScript',code:`import { Orethium, validAddress } from './sdk/index.mjs'
import type {
  Address, Block, Receipt, CreateTokenAction, Emission
} from './sdk/index.mjs'

const node = new Orethium()

export async function readAccount(raw: string) {
  if (!validAddress(raw)) throw new Error('Invalid OTH address')
  const address: Address = raw
  return node.account(address)
}

export async function expand(receipt: Receipt): Promise<Block> {
  const full = await node.block(receipt.height)
  if (full.hash !== receipt.hash) throw new Error('Receipt mismatch')
  return full
}

export const draft = {
  type: 'createToken', symbol: 'DEMO', name: 'Demo',
  supply: 1000000000, tiered: true,
  feePolicy: { mode: 'holders' }
} satisfies CreateTokenAction

export async function calendar(): Promise<Emission> {
  return (await node.status()).emission
}`,
        note:'Run tsc --noEmit --strict --target ES2022 --module NodeNext --moduleResolution NodeNext read-account.mts with a separately installed compiler. Use the named action types to check fields. The generic Action type remains open and the ledger enforces all bounds.'
      },
      {
        title:'Inspect assets and locked balances',
        text:'The LocalState type exposes token profiles, fee policies, accrued amounts, market reserves and optional escrows. Read a fresh snapshot for consistent totals. Avoid printing the complete snapshot because it contains a session token.',
        lang:'JavaScript',code:`import { Orethium, UNIT } from './sdk/index.mjs'
const state = await new Orethium().state()
for (const t of Object.values(state.tokens)) {
  const paid = Object.values(t.feePaid).reduce((sum, n) => sum + n, 0)
  if (paid + t.feeVault !== t.creatorFees) throw Error('Fee mismatch')
  console.log(t.symbol, t.feePolicy.mode, paid / UNIT)
}
const locks = Object.values(state.escrows ?? {})
console.log(locks.filter(e => e.status === 'locked').length)`,
        note:'A clean network reports zero locked records. A lock can still be awaiting a refund after its claim window expires.'
      }
    ]
  },
  {
    slug:'transactions',group:'Integration',title:'Sign, simulate and submit',
    intro:'Prepare a transaction locally, preview the state change, submit the same bytes and verify the resulting receipt. Use test keys and test OTH only.',
    sections:[
      {
        title:'Understand the envelope',
        text:'The ledger verifies seven fields. A 61-character address begins with uppercase OTH followed by 58 case-sensitive characters. Preserve every letter and digit exactly as copied. Do not change the case of either sender or recipient addresses.',
        rows:[
          ['Field','Wire value'],
          ['chainId','The exact string orethium-local-1.'],
          ['from','The 61-character account whose next nonce will be used.'],
          ['nonce','Positive safe integer exactly one above the account’s last accepted nonce.'],
          ['action','An object with type, network and the action-specific fields. The SDK reads the network from status and rejects a supplied network that differs.'],
          ['publicKey','Padded Base64 of the tagged public bundle. Legacy wallets use a canonical ML-DSA-65 SPKI.'],
          ['id','Uppercase hexadecimal SHA3-256 digest of the domain-separated transaction message.'],
          ['signature','Base64 of the same tag and its mandatory signatures. Legacy SPKI wallets send 3,309 raw bytes.']
        ]
      },
      {
        title:'Choose a wallet suite',
        text:'The first byte selects the required signatures. The default 0x04 committee accepts only 0x04 and 0x03 wallets. Each signs the same message with both keys, with ML-DSA first in both bundles. Signing exposes the public keys. A 0x03 account can move to a 0x04 controller. Once an account requires 0x04, its controller, recovery approvals, granted agents and sponsored recipients must also use 0x04.',
        rows:[
          ['Prefix','Public bundle','Signature bundle'],
          ['0x01 · ML-DSA-65','1,953 bytes','3,310 bytes'],
          ['0x02 · SLH-DSA-SHA2-128s','33 bytes','7,857 bytes'],
          ['0x03 · ML-DSA-65 + SLH-DSA-SHA2-128s','1,985 bytes','11,166 bytes'],
          ['0x04 · ML-DSA-65 + SLH-DSA-SHA2-192f','2,001 bytes','38,974 bytes'],
          ['0xFF · Reserved','Rejected','Rejected']
        ],
        lang:'JavaScript',code:`import { generateFastWallet, keyVersion } from './sdk/index.mjs'
const wallet = generateFastWallet()
console.log(keyVersion(wallet.publicKey), wallet.address)`,
        note:'generateFastWallet() selects suite 4, equivalent to generateEnvelopeWallet(4). Its signature is 51,968 characters in padded Base64. Use generateEnvelopeWallet(3) for the other hybrid suite. Suites 1 and 2 and the legacy generateWallet() format require a compatibility network.'
      },
      {
        title:'Build and sign locally',
        text:'Use signTx for a wallet controlling its own address. It signs the canonical encoding of chain ID, sender, nonce, action and public key. Object keys are sorted and array order is preserved. Ordinary messages allow 8 KiB, protected savings 20 KiB, token creation 140 KiB, multiTransfer 256 KiB and double-vote evidence 768 KiB. The transaction ID excludes the signature.',
        lang:'JavaScript',code:`import { generateFastWallet, amount, signTx } from './sdk/index.mjs'
import { verifyTx, createDevGenesis } from './ledger/index.mjs'

const author = generateFastWallet()
const keys = Array.from({ length: 4 }, () => generateFastWallet().publicKey)
const { network } = createDevGenesis(generateFastWallet().address, keys)
const tx = signTx(author, 1, {
  type: 'transfer', network,
  to: generateFastWallet().address,
  amount: amount('1.25')
})
console.log(tx.id, verifyTx(tx))`,
        note:'This offline example verifies a signature only. It neither funds the account nor proves the account has sufficient funds, a current nonce or an authorized controller.'
      },
      {
        title:'Test the whole flow',
        text:'Save this example as submit.mjs beside server.mjs and run node submit.mjs. It uses a new disposable node. The simulation predicts 998,750,000 available atomic units. The live test balance changes only when the signed batch commits.',
        lang:'JavaScript',code:sandbox(`const node = new Orethium(app.url)
const from = generateFastWallet()
const to = generateFastWallet().address
await node.faucet(from.address)
const txs = await node.prepare(from, {
  type: 'transfer', to, amount: amount('1.25'), memo: 'Test 001'
})
const [tx] = txs
const preview = await node.request('simulate', { txs })
if (preview.available !== amount('998.75')) throw Error('Wrong preview')
const receipt = await node.submit(txs)
const full = await node.block(receipt.height)
if (full.hash !== receipt.hash || full.txs[0].id !== tx.id) {
  throw Error('Wrong receipt')
}
console.log(tx.id, (await node.account(to)).balance)`),
        note:'The recipient should receive 1,250,000 atomic units. Matching the receipt against the same server checks consistency. Run the history verifier for signature and state validation.'
      },
      {
        title:'Batch safely and handle timeouts',
        text:'A direct simulation or submission accepts 1–256 signed transactions in a JSON body of at most 3 MiB. With 0x04 signatures the byte limit applies well before 256. Check the UTF-8 size after signing. Use consecutive nonces per sender and preserve their order. A rejected transaction prevents the entire proposed batch from committing. A successful simulation cannot reserve funds, guarantee a timestamp or lock a nonce.',
        rows:[
          ['Situation','Next step'],
          ['Two requests use the same account','Serialize signing and submission per sender. Refresh the account after a rejection.'],
          ['The response times out','Look for the signed ID in the explorer and compare the sender nonce. A pending block can commit during recovery.'],
          ['The transaction is already final','Use its receipt. A fresh nonce would authorize a second payment.'],
          ['The controlling key changed','Use the recovered account in the browser’s Sign for selector. The basic SDK helper uses the signing wallet’s own address.']
        ]
      }
    ]
  },
  {
    slug:'api-read',group:'HTTP API',title:'Read endpoints',
    intro:'Read the node over HTTP at http://127.0.0.1:19748 by default. These GET routes return JSON with no-store caching. Query the smallest endpoint that answers your question.',
    sections:[
      {
        title:'GET /api/status',
        text:'No body or parameters. Use this lightweight read for a health check. A listening server can still have fewer than three validators ready. Compare each online validator’s last acknowledged height to the current height.',
        lang:'Shell',code:'curl -sS http://127.0.0.1:19748/api/status',
        rows:[
          ['Response field','Meaning'],
          ['chainId, network, version','Shared chain identifier, installation-specific digest and server release.'],
          ['validatorSuite, recentPerformance','Committee suite number and a rolling one-minute summary. Both fields also appear in /api/state.'],
          ['vault, protection','Vault method windows-user or scrypt, and AES-256-GCM for the supervised treasury and validator key files.'],
          ['height, epoch, tip','Finalized block height, settled epoch count and current block hash.'],
          ['treasury, supply, issued, decimals','Treasury address, hard cap, issued amount and decimal precision.'],
          ['emission','Projected release status. Before block 1 the proposed start time is provisional. Afterward the first block timestamp fixes all 2,629,800 reward slots.'],
          ['emission.nominalReward, reward','Maximum per proof for the era and current estimate after applying the unlocked budget. Final payment depends on block time and earlier claims.'],
          ['emission.eras','25 entries with era, firstSlot, lastSlot, startsAt, endsAt, reward, budget and cumulative. Times are UTC milliseconds and monetary values are micro-OTH.'],
          ['quorum','Three votes on devnet. The local seven-seat pilot requires five.'],
          ['history','Cache, archive IDs and per-validator checkpoint information for devnet.'],
          ['validators[]','Each entry includes id, online, height, identity, pid, links, leader and transport details. The process ID can be null while offline.']
        ],
        note:'For the optional pilot, use GET /api/testnet/status and GET /api/testnet/providers. Testnet and failover covers the bridge, pin, payment limits and separate receipts.'
      },
      {
        title:'GET /api/performance',
        text:'Read the most recent 60 seconds of finalized blocks by block timestamp. The lower boundary is exclusive. endMs marks the snapshot time in UTC milliseconds. Divide transactions by periodSeconds to obtain tps. The denominator remains 60 even if the node just started. Votes are counted separately.',
        lang:'JavaScript',code:`import { Orethium } from './sdk/index.mjs'
const node = new Orethium()
const http = await node.request('performance')
const rpc = await node.rpc('oth_recentPerformance')
for (const row of [http, rpc]) {
  console.log(row.endMs, row.periodSeconds, row.blocks, row.transactions,
    row.credits, row.votes, row.tps)
}`,
        note:'Each transfer or relay adds one credit. A multiTransfer adds one credit per payment but counts as one transaction. Other actions add zero credits. HTTP and RPC requests sample the rolling window at different times.'
      },
      {
        title:'GET /api/account/{address}',
        text:'Replace the path parameter with a complete checksummed OTH address. Preserve the mixed case after the prefix. A valid unused address returns zero balance, staked amount and nonce. A checksum failure returns HTTP 400. Use the values as integers and divide by 1,000,000 for OTH display.',
        lang:'PowerShell',code:`$base = 'http://127.0.0.1:19748'
$address = (Invoke-RestMethod "$base/api/status").treasury
Invoke-RestMethod "$base/api/account/$address"`,
        rows:[
          ['Field','Meaning'],
          ['address, balance, staked, nonce','Returned for valid addresses, including those without any ledger history.'],
          ['day, spentToday, dailyLimit, pendingLimit','Stored policy values for existing accounts. Day and pending changes can update when the account is next touched.'],
          ['controller, guardians, threshold, recovery, rotation','Signing authority, guardians and any pending change of key. A null controller uses the original account key.'],
          ['requireHybrid, requireFast','Optional flags set by the signer history. The first requires both signature families. The second requires suite 0x04.'],
          ['delegations, rewards','Optional per-validator amounts and active stake, plus accrued OTH awaiting a claim.'],
          ['mined','Cumulative mining rewards already credited. A missing value means this account has never mined OTH.']
        ]
      },
      {
        title:'GET /api/block/{heightOrHash}',
        text:'Use an unpadded decimal height or a hexadecimal block hash. Hash lookup ignores letter case. An unknown block returns HTTP 404. Height zero is genesis and has no transactions or validator votes.',
        lang:'PowerShell',code:`$base = 'http://127.0.0.1:19748'
$tip = (Invoke-RestMethod "$base/api/status").tip
$block = Invoke-RestMethod "$base/api/block/$tip"
$block | Select-Object height, hash, prevHash, timestamp, stateRoot
$block.votes | Select-Object id`,
        rows:[
          ['Response field','Meaning'],
          ['height, hash, prevHash','Block number, commitment and predecessor. Genesis links to 64 zeroes.'],
          ['timestamp, stateRoot','Unix milliseconds and the commitment to state after applying the block.'],
          ['txs[]','Full envelopes including chainId, from, nonce, action, publicKey, id and signature.'],
          ['votes[]','Objects with a numeric validator id and Base64 signature. The compact receipts use numbers instead.']
        ]
      },
      {
        title:'GET /api/committee',
        text:'No parameters. The keys array contains four Base64 public keys in validator order. The default CLI committee uses four 0x04 bundles. Compatibility committees can use four 0x03 bundles. Mixed committees are rejected. Legacy committees use ML-DSA-65 SPKI DER. Validator 1 corresponds to keys[0]. The genesis object is the initial ledger state. Fetch /api/block/0 separately for its committed block header.',
        lang:'JavaScript',code:`import { Orethium } from './sdk/index.mjs'
import { genesisBlock } from './network/protocol.mjs'

const node = new Orethium()
const { keys, genesis } = await node.request('committee')
const first = await node.block(0)
if (genesisBlock(genesis, keys).hash !== first.hash) {
  throw Error('Committee or genesis mismatch')
}
console.log(keys.length, first.hash)`,
        note:'The example checks consistency with the responding node. For independent trust, compare the resulting hash with a copy recorded separately when the installation was trusted.'
      },
      {
        title:'GET /api/state',
        text:'No parameters. This complete snapshot grows with history. Use it to initialize an application. Prefer the status and account endpoints for frequent reads. GET /api/session returns just the token needed for writes.',
        rows:[
          ['Response fields','Content'],
          ['chainId, network, height, timestamp, treasury','Installation identifiers, finalized height, block time and treasury.'],
          ['supply, issued, emission','Cap, issued atomic units and a time-sensitive preview of the mining calendar.'],
          ['version, vault','Server release and vault method. The wrapping key stays inside the node.'],
          ['accounts, tokens, nfts, pools','Maps keyed by account address, token symbol, collectible ID and pool symbol. Token records contain profile artwork, payout policy and historical fee credits.'],
          ['escrows','Optional map keyed by creation transaction ID. Check status, unlockAt and expiresAt before signing a claim or refund.'],
          ['safes','Optional savings records keyed by deposit transaction ID. Balance is locked to the owner and a separate SLH-DSA-SHA2-128s key.'],
          ['proposals, grants, contracts','Additional state maps keyed by record ID.'],
          ['economy, validatorKeys','Delegation totals, epoch, reserve, rewards, evidence and the four enrolled identities.'],
          ['multisigs, payments, sponsorships','Shared vaults, payment requests and sponsored fee permissions keyed by their transaction IDs.'],
          ['blocks','Ordered compact blocks from genesis. Transactions omit signatures, public keys, chain ID and uploaded logo and banner data. Votes are validator numbers.'],
          ['validators, examples, serverTime','Validator process status, available program templates and server wall-clock time in Unix milliseconds.'],
          ['token','Per-process request token required for writes. It changes on restart.']
        ],
        note:'Do not log or publish the full response. It includes the local write token. Use a block read to inspect a complete signed transaction.'
      }
    ]
  },
  {
    slug:'api-write',group:'HTTP API',title:'Write endpoints',
    intro:'Use POST for simulations, payments and local operator controls. Check the target network and session before sending a signed request.',
    sections:[
      {
        title:'Request contract',
        text:'Fetch /api/session and copy token into the x-oth-local header. Use Content-Type application/json, optionally followed by a charset. The server checks the host and any supplied Origin. Send requests to the exact loopback address printed by the process.',
        rows:[
          ['Requirement','Limit or behavior'],
          ['Direct /api/submit and /api/simulate','JSON object with 1–256 signed transactions. The encoded request body must be at most 3,145,728 bytes.'],
          ['Pilot /api/testnet/submit','JSON object with a txs array of 1–64 signed suite 04 transfers or multi-recipient payouts, up to 1 MiB.'],
          ['Pilot /api/testnet/demo-coins','Send the test wallet address in to for a 100 OTH pilot payment.'],
          ['Full node /api/rpc','Send one object or 1–16 calls in an array, up to 3 MiB in total. Send oth_block, oth_transaction, oth_publication and oth_receipt separately.'],
          ['Other POST requests','Each body can contain up to 1,048,576 bytes.'],
          ['Write token','Required even for simulation and empty blocks. Refresh it after restarting the server.'],
          ['Devnet queue','Writes run in order. At most 32 operations may be active or waiting. Pilot requests use a separate limit.'],
          ['Success','HTTP 200 with the JSON result directly in the response body.'],
          ['Failure','A JSON object with an error string. Inspect the status before using any receipt fields.']
        ],
        note:'A local process can read the token. It is a request safeguard and provides no user authentication. Never expose these routes publicly.'
      },
      {
        title:'POST /api/faucet',
        text:'Supply a valid destination in the to field. The treasury cannot pay itself. This route signs a 1,000 OTH test transfer from the treasury and returns a compact block receipt. Save the following as faucet.mjs beside server.mjs and run node faucet.mjs to see a raw HTTP request on an isolated node.',
        lang:'JavaScript',code:sandbox(`const base = app.url + '/api/'
const session = await fetch(base + 'session')
if (!session.ok) throw Error('Unable to read session')
const { token } = await session.json()
const { address } = generateFastWallet()
const response = await fetch(base + 'faucet', {
  method: 'POST',
  headers: {
    'content-type': 'application/json',
    'x-oth-local': token
  },
  body: JSON.stringify({ to: address })
})
const result = await response.json()
if (!response.ok) throw Error(result.error)
console.log(result.height, result.txs[0].id, result.votes)`,'generateFastWallet')
      },
      {
        title:'POST /api/simulate',
        text:'Send a JSON object containing txs, an ordered array of 1–256 complete signed envelopes. The node can check signatures concurrently. It applies actions in order to a copy of current state at the next height. Simulation neither advances the chain nor checks whether a validator quorum is online.',
        rows:[
          ['Response field','Meaning'],
          ['from','The from address of the first transaction.'],
          ['available','That account’s liquid atomic balance after simulating the entire batch.'],
          ['staked','That account’s bonded atomic balance after simulating the entire batch.']
        ],
        note:'Simulation does not return every affected account or asset. A later submission can fail if another write commits first or a deadline passes.'
      },
      {
        title:'POST /api/submit',
        text:'Send the same txs array in a JSON object as for simulation. A validator forwards the batch to the active proposer. The compact receipt carries the block header, ordered transaction summaries and validator numbers. Fetch the full block by height to inspect signatures.',
        rows:[
          ['Receipt field','Value'],
          ['height, hash, prevHash','Committed block height, block commitment and predecessor.'],
          ['timestamp, stateRoot','Block time in milliseconds and post-execution state commitment.'],
          ['txs[]','Each item contains from, id, nonce and action. The compact createToken action omits logo and banner bytes.'],
          ['votes[]','Numeric IDs of validators whose signatures passed certificate verification.']
        ],
        note:'Only submit signed public transaction envelopes. No HTTP endpoint needs a private key, recovery seed, backup file or wallet password.'
      },
      {
        title:'POST /api/validator and POST /api/checkpoint',
        text:'The validator route takes a numeric id from 1 to 4 and mode equal to start or stop. It returns the updated status array. The checkpoint route takes an empty object and proposes a block with zero transactions. It requires quorum and returns a compact receipt.',
        lang:'JavaScript',code:sandbox(`const node = new Orethium(app.url)
await node.request('validator', { id: 4, mode: 'stop' })
const block = await node.request('checkpoint', {})
console.log(block.height, block.txs.length, block.votes)
const members = await node.request('validator', {
  id: 4, mode: 'start'
})
console.log(members.map(v => v.height))`,'Orethium'),
        note:'Run this as a separate .mjs file in the project root. The disposable network should report one empty block with three votes, then four validators at height one.'
      }
    ]
  },
  {
    slug:'node-roles',group:'Operations',title:'Node roles and storage',
    intro:'Choose a validator, RPC provider, explorer or archive role. Practice recovery and check what each service can do when another goes offline.',
    sections:[
      {
        title:'Choose a role',
        text:'A validator checks transactions and votes. A mirror independently verifies certified history and answers reads. A gateway routes signed requests. A pool distributes mining jobs and settles worker payments. Adding a reader or a miner creates no extra validator votes.',
        rows:[
          ['Role','Operating guide in the source package'],
          ['Validator','network/COMMITTEE.md covers signed enrollment and the seven-seat plan.'],
          ['Replacement operator','network/HANDOFF.md covers a coordinated change of signers at an epoch boundary.'],
          ['RPC and explorer','network/MIRRORS.md covers read-only serving and independent history verification.'],
          ['Wallet gateway','NETWORK-20.md covers approved endpoints, genesis and enrollment pins.'],
          ['Pool operator','pool/README.md covers worker enrollment, authenticated links and settlement.']
        ],
        note:'Current membership requires signed approval. Replacing signers preserves the committee size. Moving from four to seven seats requires a new network.'
      },
      {
        title:'Inspect validator storage',
        text:'This read shows the devnet cache, checkpoint heights and designated archives. The default cache holds genesis plus eight recent signed blocks. Older bodies load from SQLite. New journal records use compact binary storage and keep both signatures.',
        lang:'PowerShell',code:`$node = 'http://127.0.0.1:19748'
$history = (Invoke-RestMethod "$node/api/status").history
$history | Select-Object hotBlocks, cachedBlocks, archives, pruneEvery
$history.validators | Format-Table id, cachedBlocks, checkpointHeight, retainedFrom`,
        note:'Pruning starts disabled. Back up the complete stopped installation before changing OTH_PRUNE_EVERY. Eligible validators checkpoint only after the designated archives pass verification. Standalone validators retain full history. State and indexes can still grow.'
      },
      {
        title:'Start an explorer mirror',
        text:'With the devnet and its reader running, enter the genesis hash from a trusted installation record. The example creates a new full mirror directory and binds port 19761 on loopback. Open /explorer on that port to inspect the independent copy.',
        lang:'PowerShell',code:`$env:OTH_GENESIS = Read-Host 'Trusted devnet genesis'
$env:OTH_MIRROR_DIR = Join-Path $HOME ('OrethiumMirror-' + [guid]::NewGuid())
$env:OTH_MIRROR_MODE = 'full'
$env:OTH_MIRROR_PORT = '19761'
$env:OTH_MIRROR_SOURCES = 'http://127.0.0.1:19748,http://127.0.0.1:19749'
npm run mirror -- serve`,
        rows:[
          ['Mode','Retained history'],
          ['full','All signed blocks, current state and indexes.'],
          ['archive','Full history plus a state copy at each height for historical queries.'],
          ['pruned','Recent blocks, states and index entries plus older hash checkpoints. Set OTH_MIRROR_RETAIN before first start.']
        ],
        note:'The mode is fixed for a database. These two local providers share one computer. For real redundancy choose independently administered providers and compare their identities.'
      },
      {
        title:'Verify a community snapshot',
        text:'Stop the full mirror with Ctrl+C. From the same terminal, export to a fresh file and verify it against the trusted genesis. A new observer can import the file after configuring its own empty directory. Share only the export. Never share a validator home or private key.',
        lang:'PowerShell',code:`$file = Join-Path $HOME ('oth-snapshot-' + [guid]::NewGuid() + '.json')
node tools/mirror.mjs export $file
node tools/mirror.mjs verify $file`,
        note:'The JSON limit is 256 MiB. Use incremental sync for larger histories. A verified snapshot can be old. Compare height and tip with current providers before relying on the result.'
      },
      {
        title:'Rehearse quorum loss',
        text:'Run this disposable exercise in a fresh terminal. It stops the founding validator, then another proposer. Five voters can still certify a payment. Four cannot. After recovery, compare the finalized hashes on all seven validators. The exercise leaves the website ledger alone.',
        lang:'Shell',code:'npm run continuity',
        note:'A single host failure can stop every local process. To survive losing the founding host, keep at least five of seven seats, wallet access, RPC providers and archives independently available elsewhere.'
      },
      {
        title:'Fund a service',
        text:'Open Council actions on devnet. Select an operator role, a recipient and an amount of existing test OTH. Attach the lowercase SHA-256 digest of a report that voters can independently read. Confirm the evidence and destination before locking funds.',
        lang:'PowerShell',code:"$file = Read-Host 'Path to the operator report'\n(Get-FileHash -LiteralPath $file -Algorithm SHA256).Hash.ToLowerInvariant()",
        rows:[
          ['Action','Settlement rule'],
          ['fundService','After seven days of voting and two days of review, execute the proposal. At least one third of snapshot stake must vote and yes must exceed no. Otherwise the sponsor receives a refund.'],
          ['upgradePayouts','Testnet needs two thirds of total snapshot stake in favor. After review and execution, the cap rises from 512 to 2,048 recipients in the next block.']
        ],
        note:'The sponsor funds the reward. Service performance requires human review. Advisory polls use different rules and cannot pay operators.'
      },
      {
        title:'Check a release',
        text:'Use a clean source extraction and keep all working data outside it. Review the source digest and check the signed download catalog against the files you received. Adjust the directory to the folder holding the catalog and downloads. The source manifest and ZIP have separate hashes.',
        lang:'Shell',code:'npm run review:source\nnode tools/verify-downloads.mjs ../downloads',
        note:'The source reviewer tool can check two distinct signed reports against independently obtained public key pins. A successful local build does not establish independent approval or mainnet readiness.'
      }
    ]
  },
  {
    slug:'operations',group:'Operations',title:'Operate a local node',
    intro:'Choose a persistent data directory, exercise validator recovery and restart safely. A wallet backup and a node backup preserve different information.',
    sections:[
      {
        title:'Select the installation',
        text:'Run one network per data directory. The web server defaults to port 19748 and requires the verified Rust executable described in Quick start. When server.mjs sits in a project directly inside outputs, the default data path is ../../work/orethium-run-v12. Other installations default to data-local-v12 inside the project. Keep older journals separate. Set OTH_DATA explicitly for an isolated installation.',
        lang:'PowerShell',code:`$env:OTH_PORT = '19748'
$env:OTH_DATA = Join-Path $env:LOCALAPPDATA 'Orethium\\Lab-080-19748'
node server.mjs`,
        note:'This example uses port 19748 for a second test installation. Check that the port is free. Reusing its directory resumes its history. A different port has separate browser storage. Version 0.11.0 can resume a 0.7.0 journal. Keep installations created before 0.7.0 separate.'
      },
      {
        title:'Know what to protect',
        text:'The supervised server uses a separate AES-256-GCM key for each signing file. By default Windows protects the vault root with DPAPI under CurrentUser. Outside Windows, set OTH_KEY_PASSWORD to a private passphrase of 16 or more characters before first launch. This selects scrypt protection, also available on Windows. Preserve the original profile or passphrase. Vault encryption leaves ledger and merchant records readable to local users with file access. Restrict file permissions and encrypt backups.',
        rows:[
          ['Location','What it contains'],
          ['vault.oth','Wrapped vault root and protection method. The method is fixed when the vault is created.'],
          ['faucet.oth','Encrypted treasury wallet. This key signs test faucet requests.'],
          ['network/validator-1.oth through validator-4.oth','Four encrypted validator private keys. Genesis commits to the original public identities.'],
          ['network/committee.json','Ordered validator identities and the trusted genesis hash for local restart checks.'],
          ['network/*.sqlite and related files','Supervisor lock and validator journals containing pending proposals and certified blocks. Validator journals use WAL and synchronous=FULL. Preserve all sidecar files.'],
          ['merchant.sqlite','Invoices created with the merchant API. These are separate from wallet invoices saved by the browser.'],
          ['community.sqlite','Local test reports, proposals and feedback drafts. These records are separate from validator journals.'],
          ['Browser storage','Encrypted wallet vaults, selected address and browser-specific invoice records. Back up each signing wallet separately.']
        ]
      },
      {
        title:'Exercise catch-up',
        text:'On a disposable installation open Network. Stop validator 4, then propose an empty block. Inspect the newest block in Explorer. Three votes should be visible and validator 4 should remain behind. Start validator 4 and compare the four heights again.',
        note:'Do not stop the remaining validators while testing a payment. A disconnected peer needs to verify missed certificates before it can resume voting at the tip.'
      },
      {
        title:'Stop, back up and resume',
        text:'Pause submissions, record the current height, tip and genesis hash, then press Ctrl+C in the server terminal. Wait for the process to exit. Copy the entire stopped data directory to protected storage. Restart with the same OTH_DATA and original files. Use the original Windows profile for a windows-user vault or the original OTH_KEY_PASSWORD for a scrypt vault. Reload the browser to obtain the new request token.',
        lang:'PowerShell',code:`$base = 'http://127.0.0.1:19748'
$genesis = Invoke-RestMethod "$base/api/block/0"
$status = Invoke-RestMethod "$base/api/status"
$genesis.hash
$status | Select-Object height, tip
node tools/verify.mjs $base`,
        note:'Compare genesis before and after restart. Pending proposals can finish during recovery. Inspect the relevant transaction IDs before retrying interrupted payments. Never mix keys and journals from separate runs.'
      }
    ]
  },
  {
    slug:'rust',group:'Operations',title:'Rust client and verification',
    intro:'Use the Rust CLI to inspect accounts and verify signed history independently of the JavaScript signature implementation. The fixed four-validator Devnet needs three distinct votes and the seven-validator Testnet needs five. Use the JavaScript gateway and verified handoff history after signer replacement. Verification needs no wallet secrets. The Rust library can generate hybrid 0x04 wallets and sign direct OTH transfers offline. See the wallet clients guide and rust/examples/interop.rs.',
    sections:[
      {
        title:'Build the locked crate',
        text:'Install stable Rust with Cargo and a native linker compatible with your system. From the project root run these commands. Keep Cargo.lock so dependency versions match. The first build may need network access to download crates.',
        lang:'Shell',code:`cargo test --manifest-path rust/Cargo.toml --locked
cargo build --manifest-path rust/Cargo.toml --release --locked`,
        note:'The default executable is rust/target/release/oth.exe on Windows or rust/target/release/oth on Linux and macOS. Use your configured output directory if CARGO_TARGET_DIR is set.'
      },
      {
        title:'Check amounts and addresses',
        text:'These PowerShell commands run two offline conversions and then read the local treasury address from a running node. The first conversion should print 12000001 and the second should print 12.000001. The address command validates the checksum offline. The account command queries the node.',
        lang:'PowerShell',code:`$oth = './rust/target/release/oth.exe'
& $oth to-units 12.000001
& $oth from-units 12000001

$env:OTH_PORT = '19748'
$s = Invoke-RestMethod "http://127.0.0.1:$env:OTH_PORT/api/status"
& $oth address $s.treasury
& $oth account $s.treasury
& $oth status`
      },
      {
        title:'Verify with a genesis pin',
        text:'Run verify with a trusted 64-character lowercase hexadecimal genesis hash recorded independently. Omitting the hash checks consistency against the server’s committee. A newly initialized network normally has a different genesis commitment.',
        lang:'PowerShell',code:`$oth = './rust/target/release/oth.exe'
$pin = Read-Host 'Trusted genesis hash'
if ($pin -cnotmatch '^[a-f0-9]{64}$') { throw 'Invalid genesis hash' }
& $oth verify $pin
if ($LASTEXITCODE -ne 0) { throw 'History check failed' }`,
        rows:[
          ['Verifier','Scope'],
          ['Rust CLI','Genesis commitment, predecessor links, timestamps, block hashes, transaction IDs, signatures, controller rotations, guardian approvals, nonces, grant budgets, savings proofs and distinct committee votes.'],
          ['JavaScript tools/verify.mjs','Replays ledger actions, checks authorizations, nonces, state commitments and supply using the committee from the server.'],
          ['Both','Operate on the history served at the observed tip. Neither establishes network-wide freshness.']
        ],
        note:'The verify command checks signed history. For independent native state execution, use validate with a trusted genesis pin on a compatible Suite 04 history.'
      },
      {
        title:'Test a standalone Rust committee',
        text:'The native validator runs separately from the web preview. Test both committee sizes in a disposable directory. The test sends signed OTH, stops the active proposer, checks that payments halt below quorum and replays each journal.',
        lang:'PowerShell',code:`cargo build --locked --release --manifest-path rust/Cargo.toml --bin oth
node rust/node-interop.mjs rust/target/release/oth.exe`,
        note:'Use the Rust cluster command to supervise four or seven local seats from one terminal. Pipe the vault passphrase through standard input. See the Build 23 operator guide for initialization and recovery. Keep the enrollment commitment offline. Never copy a voting identity into two running validators.'
      },
      {
        title:'Open the Rust wallet and pair a worker',
        text:'Start a private Rust cluster first. Use its trusted genesis hash and local validator RPC port. The native wallet can send OTH, stake, check token balances and sign mining claims. It keeps a separate balance from the application preview.',
        lang:'PowerShell',code:'oth portal GENESIS_PIN SOURCE_PORT 19890',
        note:'Visit http://127.0.0.1:19890/ on the same machine. Compare the genesis, save an encrypted backup and start a worker only when ready. Stop ends automatic claims. See docs/POOL-23.md for separate pool settlement.'
      },
      {
        title:'Require agreement before signing',
        text:'The Build 23 web launcher requires a Rust execution check before each local validator vote. Use a fresh, unpruned Devnet and a verified binary. The Rust worker checks the proposer, both signatures, balances and the proposed state root. An unsupported operation blocks the vote.',
        lang:'PowerShell',code:`$bin = Resolve-Path rust/target/release/oth.exe
$env:OTH_RUST_SHA256 = (Get-FileHash $bin -Algorithm SHA256).Hash.ToLowerInvariant()
$env:OTH_DATA = Join-Path $PWD 'data-local-native18'
$env:OTH_RUST_VALIDATOR = '1'
$env:OTH_TESTNET_PORT = '0'
$env:OTH_PORT = '19848'
npm run start:web`,
        note:'Use the full application profile for tokens, smart contracts, protected accounts and governance. Never reuse a live wallet or copy a private key into an RPC request.'
      },
      {
        title:'Read the verified ledger',
        text:'Pin the trusted genesis in a separate terminal. Add the verified binary digest to that session before starting the local RPC listener. Use up to four comma-separated ports serving the same history. The TypeScript reader in sdk/native.ts exposes head, account and supply queries. The Rust reader also checks transfer receipts against its verified history. Use the original ID to reconcile before sending again. For local submissions, start a separate loopback gateway with the pinned genesis. Prepare up to 48 individual transfers using signTransfers04 in the Node SDK. Each payment needs both signatures. Check every receipt before retrying a timeout.',
        lang:'PowerShell',code:`$env:OTH_PORT = '19848'
$pin = Read-Host 'Trusted genesis hash'
& ./rust/target/release/oth.exe validate $pin
node tools/native-rpc.mjs $pin 19848 19779
# Separate terminal with the same trusted pin
& ./rust/target/release/oth.exe gateway $pin 19848 19780`,
        rows:[['Read method','Result'],['oth_getHead','Verified tip, votes and state root'],['oth_getAccount','Mixed-case address, balance, stake and nonce'],['oth_getSupply','Cap, issued amount and decimals']]
      },
      {
        title:'Pair the native miner',
        text:'Download the Rust tools for Windows or build locally. Export a pairing ticket in the mining dashboard and limit access to the file. The wallet keeps its signing keys. Start with two CPU threads. Stop with Ctrl+C and revoke pairing in the wallet.',
        lang:'PowerShell',code:`$pin = Read-Host 'Trusted genesis hash'
& ./rust/target/release/oth.exe mine ./pair.json $pin 2`,
        note:'Use proof for offline solo and pool jobs. The GPU commands prepare browser work and verify the result. See docs/BUILD-23.md for the complete workflow.'
      },
      {
        title:'Reproduce cross-language checks',
        text:'Build the Rust CLI and examples. The envelope test compares addresses and signatures across all five encodings. The interop script starts disposable compatibility and 0x04 networks. It tests an offline Rust transfer, a controller upgrade, a 2,048-recipient payout and rejection of an incorrect genesis pin.',
        lang:'PowerShell',code:`cargo build --manifest-path rust/Cargo.toml --release --locked --bins --examples
node rust/envelope-check.mjs ./rust/target/release/examples/wallet_verify.exe
node rust/interop.mjs ./rust/target/release/oth.exe ./rust/target/release/examples/interop.exe
node rust/testnet-interop.mjs ./rust/target/release/oth.exe`
      }
    ]
  },
  {
    slug:'testing',group:'Operations',title:'Tests and measurements',
    intro:'Use disposable networks for development checks. Distinguish application behavior, signed payment throughput and standalone execution when reporting results.',
    sections:[
      {
        title:'Prepare the development checkout',
        text:'Run from the folder containing package-lock.json. npm ci installs the locked packages and replaces the existing node_modules directory. Rebuild the bundled wallet or icon module only when you change those sources. The packaged preview already includes both outputs.',
        lang:'Shell',code:`npm ci
npm run build
npm run build:icons
npm test`,
        note:'If PowerShell blocks npm.ps1, use npm.cmd in place of npm. The complete test suite also checks hybrid TLS and requires a compatible Node.js and OpenSSL build.'
      },
      {
        title:'Choose a focused test',
        text:'The Node tests use throwaway wallets and isolated test state. The browser test starts a fresh node and headless Google Chrome with Playwright. It requires the development dependencies and Chrome installed on the host.',
        rows:[
          ['Command','What it checks'],
          ['node --test test/app.test.mjs','Browser vault signing, HTTP validation, batch rollback, funding and persistence across restart.'],
          ['node --test network/tests/mesh.test.mjs','The current four-validator mesh, peer links, quorum, catch-up and replay.'],
          ['node --test ledger/economy.test.mjs','Reward boundaries, multisig payments, key rotation, sponsor budgets, signed evidence and supply checks.'],
          ['node --test ledger/mining.test.mjs','Proof fixtures, calendar boundaries, cumulative mining limits and supply reconciliation.'],
          ['node --test ledger/token-profile.test.mjs','Signed profile validation, artwork limits, exact creator fees and minimum output.'],
          ['node --test ledger/fee-policy.test.mjs','Tiered rates, signed fee limits, split routing and holder distributions.'],
          ['node --test ledger/escrow.test.mjs','Escrow deadlines, signer roles, balance conservation, batch rollback and journal replay.'],
          ['node --test ledger/batch.test.mjs','Signed message compatibility, concurrent signature verification and ordered account changes.'],
          ['node network/server-check.mjs','Disposable fixed-port validator servers with separate private directories and individual enrollment. See network/SERVERS.md.'],
          ['node --test network/tests/network.test.mjs','Compatibility tests for the earlier single-coordinator harness.'],
          ['node --test ledger/parallel.test.mjs','Transfer partition equivalence, atomic rejection and serial fallback.'],
          ['npm run test:browser','Two wallets, payments, application workflows, backup import and screen overflow checks at several widths.']
        ]
      },
      {
        title:'Audit the current local history',
        text:'The replay command is read-only. Give it the exact origin of a running development network. It compares the initial ledger with genesis, walks blocks in order, verifies each certificate and recomputes the ledger and supply. Read the final verified flag, height and tip together.',
        lang:'Shell',code:'node tools/verify.mjs http://127.0.0.1:19748',
        note:'Use a quiet interval when comparing results to the explorer. The verifier works against a captured tip and more blocks can arrive while it runs.'
      },
      {
        title:'Measure the default 0x04 network',
        text:'Run the hybrid test on a quiet host. Each scenario uses local HTTP and four validator processes. Compare medians across three runs. Keep recipient credits, signed transactions and validator votes separate. The recorded results are in evidence/performance.json.',
        lang:'PowerShell',code:`$env:UV_THREADPOOL_SIZE = '8'
node tools/performance.mjs`
      },
      {
        title:'Repeat the historical 0.5 benchmark',
        text:'These isolated tests use the single-signature workload behind the historical chart. Run them separately on the same machine. Record the Node version, processor, workload size and timing boundary. The second run overlaps signing of the following batch with the current commit. Only one proposal is active at a time.',
        lang:'Shell',code:`node tools/benchmark.mjs --batches 24 --size 32
node tools/benchmark.mjs --batches 24 --size 32 --pipeline
node ledger/parallel-benchmark.mjs 512`,
        rows:[
          ['Metric','Interpretation'],
          ['endToEndTps','Distinct finalized payments divided by the signing-through-commit interval. Four senders form a connected ring.'],
          ['commitOnlyTps','The same payments divided by time awaiting each signed proposal. With --pipeline this interval may include signing work for the next batch.'],
          ['batchLatencyMs','Batch-level percentiles. With --pipeline adjacent signing-through-commit intervals may overlap. Use elapsedMs for total throughput.'],
          ['Standalone transfer executor','Compares median execution over five rounds of previously signed transfers. Excludes signing, consensus, networking and persistence.']
        ],
        note:'The four-validator benchmark excludes HTTP, browser use and wide-area networking. A single-host run does not demonstrate a public network capacity.'
      }
    ]
  },
  {
    slug:'troubleshooting',group:'Operations',title:'Troubleshooting',
    intro:'Start with the URL printed by the server, the process status and the signed transaction ID. Preserve your data directory and backups while diagnosing a failed request.',
    sections:[
      {
        title:'Identify the active network',
        text:'In PowerShell, set the correct port and inspect the genesis hash, current tip and validator table. A new port can hide a wallet stored under a different browser origin. A new data directory can give the same port a new genesis.',
        lang:'PowerShell',code:`$base = 'http://127.0.0.1:19748'
(Invoke-RestMethod "$base/api/block/0").hash
$status = Invoke-RestMethod "$base/api/status"
$status | Select-Object chainId, height, tip
$status.validators | Format-Table id, online, height, error`,
        rows:[
          ['Symptom','Check'],
          ['Connection refused','Confirm that the node is running and the port is correct. Open the HTTP URL rather than a local file.'],
          ['EADDRINUSE','A process already owns the port. Use the existing installation or assign a free port to a separate data directory.'],
          ['Database locked','Make sure just one supervisor owns the directory. Preserve all journals.'],
          ['Vault cannot open','Use the original Windows account and profile or the correct OTH_KEY_PASSWORD. Check for missing vault.oth, faucet.oth and encrypted validator files. Restore a complete stopped copy if necessary.'],
          ['Genesis, key or certificate mismatch','Stop writes. Confirm OTH_DATA points to a complete matching installation. Compare against a trusted stopped backup.']
        ]
      },
      {
        title:'Interpret an HTTP failure',
        text:'The server returns an error property in JSON. Read it alongside the HTTP status. Avoid logging full request bodies or snapshots that contain the write token.',
        rows:[
          ['Status','Likely cause and action'],
          ['400','Check the error string. Common causes include a malformed body, wrong nonce, invalid policy, full queue or unavailable quorum. Unknown POST paths also report 400 after the request checks.'],
          ['403','Use the exact IPv4 loopback origin and refresh the session token. A server restart invalidates old tokens.'],
          ['404','An unknown GET endpoint or block was requested. Verify the path and compare the height with /api/status.'],
          ['405','Use GET for reads or POST with a JSON body for changes. Other HTTP methods are unsupported.']
        ]
      },
      {
        title:'Resolve a rejected or uncertain payment',
        text:'Check the explorer before submitting again. A timeout only means the caller stopped waiting. The node may already have certified the block or may retry a locked proposal after recovery.',
        rows:[
          ['Message or symptom','Safe next step'],
          ['Invalid OTH address or checksum','Copy the complete mixed-case address from Receive. Regenerate older payment links instead of editing addresses by hand.'],
          ['Wrong installation or missing network binding','Check the network digest against the intended installation. Prepare a fresh signed envelope with node.prepare.'],
          ['Wrong nonce or replayed transaction','Look up the signed ID and sender nonce. If it committed, retain the receipt. Otherwise reconcile competing submissions before signing another payment.'],
          ['Insufficient OTH balance','Check the available atomic balance. Bonds, unsettled escrows and reserves are separate.'],
          ['Current creator fee exceeds the signed maximum','Read the latest pool reserves. Review the new fee and minimum output before signing a fresh order.'],
          ['Mining budget exhausted for this minute','Read emission.nextUnlockAt. Recheck the address, account nonce and epoch before sending any new claim.'],
          ['Escrow claim window has expired','The recipient can no longer claim. The sender can sign refundEscrow if the record remains locked.'],
          ['No quorum','Start stopped validators in Network and wait for at least three ready workers at the tip.'],
          ['Validator rejected proposal','Inspect the reported error. Preserve the journals and resolve the underlying transition disagreement before retrying.'],
          ['No new blocks','Blocks are created on demand. A successful read or simulation leaves the height unchanged.']
        ]
      },
      {
        title:'Recover access to a test wallet',
        text:'First confirm the original browser profile, protocol, host and port. Import the encrypted wallet backup with its original password. Compare the restored address to the expected account. The backup does not restore browser-only invoice records.',
        note:'There is no password reset. Guardian recovery is available only for an account with previously configured guardians. It grants a replacement key control of the account without decrypting the original wallet. Keep private keys, wallet files and passwords out of logs and support messages.'
      }
    ]
  },
];
