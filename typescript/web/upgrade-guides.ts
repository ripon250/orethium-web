import type * as M from './models.js';
export const upgradeGuides:M.Guide[] = [
  {
    slug: 'peers',
    group: 'Protocol',
    title: 'Peer transport and consensus',
    intro: 'Follow a proposal between four enrolled validators over six authenticated TCP connections.',
    sections: [
      {
        title: 'Trust at launch',
        text: 'Each CLI validator owns separate ML-DSA-65 and SLH-DSA-SHA2-192f keys plus a SQLite journal using WAL and synchronous=FULL. On first boot the supervisor pins the four public keys and genesis hash in committee.json. Each pair receives a fresh shared secret at startup. Both ends prove enrolled identity with both signatures over a TLS exporter binding, genesis and ordered peer IDs. These peers share one operating system and a bootstrap process.',
      },
      {
        title: 'Read the topology',
        text: 'Check each node’s mutually reported links, identity and selected proposer. The RPC client talks to the local web server over HTTP. Only the validator connections use X25519MLKEM768. A peer that fails its channel verification cannot join the mesh.',
        code: "import { Orethium } from './sdk/index.mjs'\nconst node = new Orethium()\nconst status = await node.status()\nconsole.table(status.validators.map(v => ({\n  peer: v.id, next: v.leader, group: v.group,\n  connected: v.links.join(','), height: v.height\n})))",
        lang: 'JavaScript',
      },
      {
        title: 'Forward and commit',
        text: 'A follower forwards the batch to the highest ranked available leader. For eight or more transactions, peers prepare the block concurrently and check their hashes agree before voting. Each voter persists its proposal lock before signing. Three distinct votes certify a block. The hybrid committee requires both signatures on every vote. The proposer sends voting peers just the height, hash and votes. Each matches this certificate to its locally verified block and checks all votes before saving it. Catch-up uses complete signed blocks.',
      },
      {
        title: 'Run the partition test',
        text: 'Use the disposable test below to stop a proposer and observe progress with three votes. It also creates a 2–2 split, checks that neither side advances and verifies replay after healing.',
        code: 'node network/mesh-check.mjs',
        lang: 'Shell',
      },
    ],
  },
  {
    slug: 'economics',
    group: 'Protocol',
    title: 'Delegation and rewards',
    intro:
      'Staking moves existing test coins between accounts, bonds and a capped reserve. Each 10-block epoch distributes up to 25 OTH.',
    sections: [
      {
        title: 'Reconcile genesis',
        text: 'The network cap is 1,000,000,000 OTH. Genesis issues 200,000,000. The treasury starts with 149,960,000, four validators bond a combined 40,000 and 50,000,000 funds the staking reserve. Reward claims and faucet transfers use existing coins. Only mining can issue the other 800,000,000.',
        code: `import { Orethium, UNIT } from './sdk/index.mjs'

const { supply, issued, emission } = await new Orethium().status()
if (emission.premine + emission.mineable !== supply ||
    emission.premine + emission.mined !== issued) {
  throw Error('Issuance mismatch')
}
console.log(issued / UNIT, emission.remaining / UNIT)`,
        lang: 'JavaScript',
      },
      {
        title: 'Separate epochs from mining eras',
        text: 'Staking settles every ten blocks. Mining uses 25 eras of 105,192 roughly ten-minute slots. One mining claim per block can earn up to the current subsidy. Empty checkpoints advance staking height without skipping slots. Unused budget carries forward until the last slot closes.',
        note: 'Read the Mining test OTH guide for proof bytes and device limits. Check networkBits in /api/status for the current epoch. The target starts at 18 bits and can rise to 22. A proof requests a reward. The enrolled validators still finalize each block.',
      },
      {
        title: 'Activate and claim',
        text: 'Use a funded test wallet. Choose validator 1 through 4. Delegation becomes active at the next boundary and earns a share after a complete active epoch. A new bond at height 3 activates at 10 and first earns at 20. The advance button proposes real empty blocks. Release is immediate and forfeits eligibility on removed active stake for the current epoch.',
        code: "// node is an Orethium client. wallet is a funded test key.\nawait node.send(wallet, {type:'stake',validator:2,amount:100_000_000})\n// In Staking, advance to the next two epoch boundaries.\nconst account = await node.account(wallet.address)\nif (account.rewards > 0) await node.send(wallet, {type:'claimRewards'})",
        lang: 'JavaScript',
      },
      {
        title: 'Compute a share',
        text: 'Multiply the epoch budget by the active units in each bond, then divide by all active stake. Round down to integer units. Residual fractions stay in reserve. Claim rewards collects self-bond and delegation earnings in one transaction.',
        note: 'The default policy pays active stake regardless of uptime. Standalone operators can use --participate. Three of four or five of seven seats must opt in during one epoch. From the next epoch onward, each seat must sign a check-in in blocks 1 through 9 of each epoch. Missed shares for that validator and its delegates remain in reserve. Voting weight stays unchanged.',
      },
      {
        title: 'Report a conflict',
        text: 'Network accepts two block JSON files with different block hashes for one past height. The same enrolled validator must have signed both. Repeated evidence for that validator and height is rejected. The penalty sends ten percent of the remaining self-bond to the treasury. A disconnected peer alone does not trigger a penalty.',
        note: 'Upload signed JSON blocks up to 4 MiB each. The browser keeps the complete block body and the selected vote. Each record must fit 384 KiB and the full signed report must fit 768 KiB. Keep original evidence if a large batch exceeds those bounds.',
      },
      {
        title: 'Reproduce the model',
        text: 'This ledger simulation checks 330 blocks across three scenarios and includes complete release of delegated principal. With 40,000 extra OTH concentrated at V01 it gets 50 of 80 scheduled turns. Spreading those funds evenly gives 20 each. The measurement excludes live voting, network outages and market economics.',
        code: 'node tools/economic-simulation.mjs',
        lang: 'Shell',
      },
    ],
  },
  {
    slug: 'events',
    group: 'HTTP API',
    title: 'JSON-RPC and WebSockets',
    intro:
      'Use named RPC parameters for reads and signed submissions. Subscribe to events to discover when to refresh the certified tip.',
    sections: [
      {
        title: 'Call a method',
        text: 'Send JSON-RPC 2.0 requests to POST /api/rpc. Use the token from GET /api/session in the x-oth-local header. The SDK does this automatically. Methods include oth_status, oth_account, oth_recentPerformance, oth_block, oth_transaction, oth_economy, oth_verifyContract, oth_simulate and oth_submit.',
        code: "import { Orethium } from './sdk/index.mjs'\nconst node = new Orethium()\nconst s = await node.rpc('oth_status')\nconst b = await node.rpc('oth_block', {height:s.height})\nconsole.log(s.network, b.hash, b.votes.length)",
        lang: 'JavaScript',
      },
      {
        title: 'Use a batch',
        text: 'The full node accepts one to sixteen requests in a JSON array of up to 3 MiB. Send oth_block, oth_transaction, oth_publication and oth_receipt separately. Choose distinct IDs to match responses or omit id for a notification. Each operation commits independently. Use a single oth_submit with txs for atomic changes. Signed batches can also use the direct /api/submit and /api/simulate routes, which accept 1–256 transactions in a body of at most 3 MiB.',
        code: '{"jsonrpc":"2.0","id":42,"method":"oth_block","params":{"height":0}}',
        lang: 'JSON',
      },
      {
        title: 'Listen for changes',
        text: 'The socket at /api/events sends ready, block and validators messages. It accepts no application data. A block event includes transaction IDs and voter numbers. On reconnect fetch the current height and replay any gaps over HTTP. Verify a payment against its signed block before relying on an event.',
        code: "import { Orethium } from './sdk/index.mjs'\nconst node = new Orethium()\nconst stream = node.events(e => console.log(e.type, e.height, e.tip))\nsetTimeout(() => stream.close(), 10_000)",
        lang: 'JavaScript',
      },
    ],
  },
  {
    slug: 'shared',
    group: 'Protocol',
    title: 'Shared vaults and rotation',
    intro:
      'Separate collective spending from recovery. A member controls its own account and shares authority over a vault balance.',
    sections: [
      {
        title: 'Deposit and propose',
        text: 'Create a vault with two to eight distinct members including the creator. Choose a threshold before depositing. Vault membership cannot be edited. The proposal author automatically casts the first approval. The payment expires after seven days.',
        code: "const opened = await node.send(owner, {\n  type:'createMultisig', members:[owner.address,other.address],\n  threshold:2, amount:10_000_000\n})\nconst proposed = await node.send(owner, {\n  type:'proposePayment', vault:opened.txs[0].id,\n  to:recipient, amount:1_000_000\n})\nawait node.send(other, {type:'approvePayment', id:proposed.txs[0].id})",
        lang: 'JavaScript',
      },
      {
        title: 'Fund or cancel',
        text: 'Use fundMultisig with id and amount to add funds. The author may cancel a pending payment using cancelPayment and the proposal ID. When the threshold is reached the same transaction debits the shared balance and credits the recipient. Keep enough valid members to reach the threshold.',
      },
      {
        title: 'Rotate a controller',
        text: 'The current key requests the new signing address. Sign the acceptance using the new key within 24 hours. The original account address and funds remain in place. Recheck all permissions after the change. Use guardian recovery instead if the existing key is unavailable.',
        code: "await node.send(oldKey,{type:'rotate',newKey:next.address})\nawait node.send(next,{type:'acceptRotation',owner:oldKey.address})",
        lang: 'JavaScript',
      },
    ],
  },
  {
    slug: 'sponsorship',
    group: 'Protocol',
    title: 'Sponsored transfers',
    intro:
      'A sponsor authorizes a fee budget for a specific sender. The sender signs each transfer and still pays its principal.',
    sections: [
      {
        title: 'Issue a budget',
        text: 'Use integer atomic amounts. A sponsored relay charges 1,000 atomic units to the sponsor, equivalent to 0.001 test OTH. A 10,000-unit budget covers ten such fees. It does not reserve the balance in advance.',
        code: "const approval = await node.send(sponsor,{\n  type:'sponsor',beneficiary:sender.address, amount:10_000,\n  expiresAt:Date.now()+86_400_000\n})\nconst id=approval.txs[0].id\nawait node.send(sender,{type:'relay',id,to:recipient,amount:2_000_000})\nawait node.send(sponsor,{type:'revokeSponsor',id})",
        lang: 'JavaScript',
      },
      {
        title: 'Review spending',
        text: 'A relay charges the sponsor and credits the treasury atomically with the payment. Insufficient remaining allowance, expiration, revocation, limits or insufficient balances prevent execution. Standard transfers stay free on this development network.',
      },
    ],
  },
  {
    slug: 'wallet-clients',
    group: 'Integration',
    title: 'Offline wallet clients',
    intro:
      'Hybrid 04 wallets review 30 actions offline. Build an unsigned request on Handoff, approve it in the extension or mobile client, then return the signed file to your local node.',
    sections: [
      {
        title: 'Choose a client',
        text: 'Extract the browser extension and load the folder with manifest.json as an unpacked extension. The Android package is a debug build for Android 9 or later. The iOS bundle includes an Xcode project for iOS 16 or later and the shared UI folder. Compile and sign it on macOS. Only the Chromium and shared web flows have been exercised here.',
      },
      {
        title: 'Choose an offline backup',
        text: 'New offline wallets issue OTH-LOCAL-2-4 backups. They require ML-DSA-65 and SLH-DSA-SHA2-192f. Restore Hybrid 04 for this format. The older restore option opens OTH-LOCAL-2-3 with ML-DSA-65 and SLH-DSA-SHA2-128s, or OTH-LOCAL-1 for a legacy network. A 0x04 committee accepts only hybrid payments. Restoring a backup preserves the original address and signature policy.',
      },
      {
        title: 'Prepare a request',
        text: 'Open Handoff. Enter the public sender address, recipient and decimal amount. The request includes the sender’s next nonce and the network digest derived from the OTH/EMISSION/3 domain, treasury address and four ordered validator keys. Copy or download only the unsigned request. A request from an earlier installation will fail network checks.',
        code: "const {network,chainId} = await node.status()\nconst {nonce} = await node.account(from)\nconst request = {format:'OTH-REQUEST-1',chainId,from,nonce:nonce+1,\n  action:{type:'transfer',to,amount:1_000_000,memo:'',network}}\nconsole.log(JSON.stringify(request))",
        lang: 'JavaScript',
      },
      {
        title: 'Choose one of 30 actions',
        text: 'Use the transfer form for one recipient or the batch form for up to 64 distinct recipients. The Hybrid 04 selector covers staking and reward claims, token sends and locks, allowance revocation, NFT transfer, order cancellation, escrow, stream and milestone settlement, payment cancellation, voting, permission and sponsorship revocation, file revocation, recovery and rotation cancellation, and Shield contacts, delayed payments and recovery controls. Older wallets support only direct transfers here.',
      },
      {
        title: 'Use exact amounts and deadlines',
        text: 'Enter decimal OTH or issued tokens with up to six places. One unit equals 1,000,000 atomic units. The wallet shows issued-token amounts in atomic units. Copy the full uppercase transaction ID from Explorer. Choose Yes or No explicitly when voting. Enter absolute unlock and expiry times as Unix milliseconds UTC. Set an escrow expiry after unlock and within 365 days of creation. A Shield delay is a duration of 30,000 to 2,592,000,000 milliseconds. The offline device checks request fields. Validators enforce ownership, balances and deadlines against the current block.',
      },
      {
        title: 'Confirm on both sides',
        text: 'Check the action, amount, mixed-case addresses, network ID, memo, nonce, IDs, vote and times on both devices before signing. Verify the referenced proposal or transaction independently. Return only the OTH-SIGNED-1 packet, then verify and simulate it in Handoff. A signed packet can be submitted by anyone holding it. Keep passwords, seeds and backup JSON out of the Handoff fields.',
      },
      {
        title: 'Rust transfer SDK',
        text: 'Use HybridSigningKey with application-managed RustCrypto keys for a 0x04 transfer. Verify the network, recipient and next nonce before signing. Only the public transaction goes to the node for simulation and submission. The command-line verifier remains read-only.',
        code: '// In a fallible function with the recovered ML-DSA-65 and\n// SLH-DSA-SHA2-192f signing keys and a checked sender address.\nlet key = orethium_local::HybridSigningKey::from_keys(ml, slh);\nassert_eq!(key.address()?, sender);\nlet tx = key.sign_transfer(\n    &network, next_nonce, &recipient, 1_000_000, "One OTH",\n)?;\nlet id = &tx["id"];',
        note: 'HybridSigningKey::generate() creates a disposable pair in memory with no backup. The separate signing_address and sign_transfer helpers use legacy single-signature keys for compatibility networks.',
        lang: 'Rust',
      },
    ],
  },
  {
    slug: 'program-check',
    group: 'Contracts',
    title: 'Verify a deployed program',
    intro: 'Confirm deployment identity and run a call on a copy of ledger state.',
    sections: [
      {
        title: 'Check bytecode',
        text: 'Choose an existing deployment under Contracts. Paste the expected Base64 module to compare it with the on-chain bytes. The runtime recomputes the program ID from owner, name and bytes, counts instructions and reports the SHA3-256 digest. Omitting code checks only the internal deployment reference.',
        code: "const result = await node.rpc('oth_verifyContract',{\n  id:programId, code:expectedBase64, input:7\n})\nif (!result.matches) throw Error('Bytecode mismatch')\nconsole.log(result.sha3, result.before, result.after)",
        lang: 'JavaScript',
      },
      {
        title: 'Test locally',
        text: 'The simulated call works on a copy. A match proves byte identity for that deployment and cannot establish source provenance or correctness. Test valid and rejected instructions with the bundled fixtures.',
        code: 'node --test runtime/runtime.test.mjs',
        lang: 'Shell',
      },
    ],
  },
  {
    slug: 'checkout',
    group: 'Integration',
    title: 'Checkout and launchpad',
    intro:
      'Track merchant references separately from customer keys. Use an atomic signed batch for a token and its first pool.',
    sections: [
      {
        title: 'Create a local invoice',
        text: 'POST /api/gateway with recipient, units and reference. An existing reference for the same recipient and amount returns the same ID. A different amount fails. This database is local and readable by local clients. Avoid sensitive order references.',
        code: "const order = await node.request('gateway',{\n  recipient, units:12_500_000, reference:'LOCAL-0001'\n})\nconst [current] = await node.request('gateway?id='+order.id)\nconsole.log(current.status,current.payments.length)",
        lang: 'JavaScript',
      },
      {
        title: 'Match the receipt',
        text: 'The ledger accepts one settlement for the exact recipient, amount and invoice reference. The first confirmed match wins across payers, including direct transfers, sponsored payments, portable requests and payouts. A staged payment leaves the invoice open. Verify settlement before fulfillment. The gateway handles local test assets only.',
      },
      {
        title: 'Open a local market',
        text: 'Launchpad signs the token and its first pool with consecutive nonces. The browser simulates both and submits a single batch. A failed pool opening rolls back issuance. The example uses an existing SDK client named node and a funded test key named issuer. It commits 300 WAVE and 10 OTH permanently. Use a fresh symbol on every run.',
        code: `const symbol = 'WAVE'
const receipt = await node.send(issuer,
  {
    type:'createToken', symbol, name:'Wave', supply:1_000_000_000,
    profile:{website:'https://example.org/', description:'Test launch'},
    tiered:true, feePolicy:{mode:'holders'}
  },
  {type:'createPool', symbol, token:300_000_000, oth:10_000_000}
)
const state = await node.state()
const token = state.tokens[symbol]
console.log(receipt.txs.length, token.balances[issuer.address])
console.log(token.feePolicy.mode, token.feeVault)`,
        lang: 'JavaScript',
        note: 'Expect two transactions and 700,000,000 token units left with the issuer. Holder fees start at zero. The first ten-block boundary records holdings. Later boundaries can distribute collected fees to eligible wallets.',
      },
      {
        title: 'Review signed launch details',
        text: 'Open the full block for signed artwork and the original fee policy. The compact receipt excludes logo and banner bytes to avoid duplicating the same images on every refresh. Use the transaction ID and the issuer address to link the launch to its token record.',
        code: `// Continue from the launch example.
const full = await node.block(receipt.height)
const creation = full.txs.find(tx => tx.id === receipt.txs[0].id)
if (full.hash !== receipt.hash || creation?.from !== issuer.address ||
    creation.action.type !== 'createToken' ||
    creation.action.symbol !== symbol) throw Error('Launch mismatch')
console.log(creation.action.tiered, creation.action.feePolicy.mode)`,
        lang: 'JavaScript',
        note: 'For a signed percentage ceiling and an example trade, open Token fees and payouts. Use the full replay verifier for certificate and balance checks.',
      },
    ],
  },
  {
    slug: 'snapshots',
    group: 'Operations',
    title: 'Snapshot export and replay',
    intro:
      'A snapshot includes public validator keys, genesis, signed history and the current ledger state. It excludes wallet secrets and the merchant database.',
    sections: [
      {
        title: 'Export a snapshot',
        text: 'Copy the trusted genesis hash from a separate record of enrollment. Export through Network or use the CLI. Never treat a hash embedded in an untrusted snapshot as an independent pin. For verified mirror import, export and storage modes, follow Node roles and storage.',
        code: 'node tools/snapshot.mjs export ledger.json GENESIS_HASH',
        lang: 'Shell',
      },
      {
        title: 'Check before restoring',
        text: 'The verifier checks the genesis parameters, every vote certificate, transaction authorization, previous hash, state commitment and total supply. The restore command creates a new SQLite replica. It cannot sign blocks or replace a running validator. It refuses to overwrite a file.',
        code: 'node tools/snapshot.mjs verify ledger.json GENESIS_HASH\nnode tools/snapshot.mjs restore ledger.json GENESIS_HASH replica.sqlite',
        lang: 'Shell',
      },
      {
        title: 'Recover a peer',
        text: 'To catch up, start the lagging peer in Network. It verifies signed history received over direct peer links. Back up the entire stopped installation, including vault.oth, faucet.oth, network, merchant.sqlite and community.sqlite, separately from the public export. Preserve access to the original Windows profile or vault passphrase.',
      },
    ],
  },
  {
    slug: 'release',
    group: 'Operations',
    title: 'Release gates and monitoring',
    intro:
      'Current decision for public funds and mainnet is no-go. The release pack contains operator, review and grant drafts.',
    sections: [
      {
        title: 'Check node health',
        text: 'Run the read-only monitor in another terminal. A healthy four-node network reports six links. Three peers can finalize. If fewer than three communicate, review the local journals before restarting. A quiet block height is normal on an idle on-demand chain.',
        code: 'node tools/monitor.mjs http://127.0.0.1:19748 --once\nnode tools/monitor.mjs http://127.0.0.1:19748 --interval 5',
        lang: 'Shell',
      },
      {
        title: 'Decentralization limits',
        text: 'The website starts four peers together on one computer. For separately enrolled servers with fixed loopback ports, private directories and no common runtime supervisor, see network/SERVERS.md. The earlier network/OPERATORS.md lab uses one shared initializer and local discovery. These exercises share a host. Public admission, independent remote operators, wide-area benchmarks and external consensus review remain open.',
      },
      {
        title: 'Security and custody',
        text: 'The supervised server encrypts signing files with AES-256-GCM. The default Windows vault uses CurrentUser DPAPI. Outside Windows, provide OTH_KEY_PASSWORD with at least 16 private characters at creation and on each restart. This scrypt mode is also available on Windows. The local HTTP API, launcher, operating system and unlocked processes remain part of the trust boundary. No independent audit covers this build. Use dedicated test keys only.',
      },
      {
        title: 'Public work',
        text: 'Read the release folder for the community test plan, private security reporting draft, external feedback requests and grant planning notes. There is no funded bounty or awarded grant. Publishing and public activation require separate authorization.',
      },
    ],
  },
];
