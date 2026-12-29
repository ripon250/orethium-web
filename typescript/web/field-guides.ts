import type * as M from './models.js';
// Legacy public fixture. The current domain has its own proof vector in ledger/mining.test.mjs.
const exampleJob = {
  format: 'OTH-WORK-1',
  network: '16acc727560430e49d3f20a15b43af60bc19f8d84a6f8478de0860dd62ceb31f',
  from: 'OTHYhI2r7VmPd4QaP2uKzXnLhSaGtGpSwBlCeDi3PcIrHaEoIjYnFcAQk3XdC',
  nonce: 1,
  epoch: 0,
};

export const fieldGuides:M.Guide[] = [
  {
    slug:'distribution',group:'Protocol',title:'Download and verify',
    intro:'Choose the right build for a local test wallet or self-hosted node.',
    sections:[
      {title:'Get a build',text:'Open Downloads, filter by platform and save the signed build list alongside your chosen package. Windows apps need their extracted support files. Android builds use development signatures. Build iOS projects in Xcode on macOS. Use only disposable test credentials.',
       lang:'PowerShell',code:'$url = "http://127.0.0.1:19748/api/downloads"\n(Invoke-RestMethod $url).items | Select-Object name, size, sha256'},
      {title:'Check the signature',text:'Run the verifier from an independently trusted copy of the code. It checks the pinned development key, both signatures and the complete bytes. Confirm the expected key fingerprint separately. A locally signed manifest cannot establish publisher identity on its own.',
       lang:'PowerShell',code:'node tools/verify-downloads.mjs ../downloads Orethium-Wallet-0.11.0-Windows-x64.zip'},
      {title:'Host your own mirror',text:'Point OTH_DOWNLOADS at the folder containing the signed build list and selected original packages. The server offers only exact catalog names. Bundling the downloads inside the web folder is unsupported. The API exposes a list of available files, then checks the requested download before sending its bytes.',
       lang:'PowerShell',code:'$env:OTH_DOWNLOADS = (Resolve-Path ../downloads).Path\nnode tools/preview.mjs --pool'},
    ],
  },
  {
    slug:'markets11',group:'Protocol',title:'Order book and grants',
    intro:'Read open orders, inspect reserves and see how approved changes settle.',
    sections:[
      {title:'Read a market',text:'Open the order book and select a created token. Prices use gross OTH for the entire token quantity. Choose a specific order to fill in full. The seller receives the remaining OTH after the creator deduction. Both sides limit it. Anyone can return expired escrow to the maker.',
       lang:'JavaScript',code:"const market = await fetch('/api/orderbook/NOVA?limit=20').then(r => r.json())\nconsole.table(market.items)"},
      {title:'Provide liquidity',text:'Reserve shares are separate from the token balance. The original million units remain locked. New positions use proportional deposits and withdrawals. Integer deposits round up and withdrawals round down. Both amounts and an expiry are signed before submission.'},
      {title:'Execute a grant',text:'An active stake snapshot is required. The sponsor deposits test OTH at creation. Voting lasts seven days. After two additional days, settlement pays the recipient when at least one third voted and yes exceeds no. Otherwise the funds return to the sponsor. An ordinary proposal remains advisory.'},
      {title:'Activate mining adjustments',text:'The target starts at 18 bits. Two thirds of all snapshot weight must support activation. After review, call executeChange on that proposal. Each complete epoch can change the target by one bit within the 18 to 22 bit range. Use the target of the parent epoch when checking a solution.',
       lang:'JavaScript',code:"const status = await fetch('/api/status').then(r => r.json())\nconsole.log(status.networkBits, status.epoch)"},
    ],
  },
  {
    slug: 'mining',
    group: 'Protocol',
    title: 'Mining test OTH',
    intro: 'Set up continuous mining, check an automatic credit and verify the 25-era release schedule.',
    sections: [
      {
        title: 'Start a mining session',
        text: 'Unlock a test wallet and open Mining. An empty account can earn its first balance. Check the reward address, next nonce and epoch before choosing a device. Start authorizes mining claims to the selected wallet only. Every accepted claim is credited directly, and the session continues until Stop. Leaving, hiding this tab, locking manually or a receipt error ends the session. A dedicated signer stays limited to mining if the spending wallet locks after ten minutes. Stop if the device gets warm.',
        rows: [
          ['Device', 'What to expect'],
          [
            'CPU',
            'One worker checks candidates with regular pauses. Stop, hide the tab or leave the page to end the search.',
          ],
          [
            'GPU',
            'WebGPU checks groups of 65,536 candidates. A software adapter may use the CPU. If WebGPU is unavailable, select CPU and start again.',
          ],
          [
            'Phone',
            'Choose Pair miner and import the private pairing QR or JSON in the device app. Start there. The signing wallet stays on the computer.',
          ],
        ],
        note: 'The displayed hash rate describes local search speed. The estimate can change if other miners claim first. A payout requires a signed claim and a finalized block.',
      },
      {
        title: 'Read the 25-era schedule',
        text: 'The 200 million OTH premine covers the treasury, validator bonds and staking reserve. Mining can issue up to 800 million more. The first finalized block starts the clock. Each two-year era contains 105,192 reward slots of about ten minutes. This keeps transaction throughput separate from issuance.',
        rows: [
          ['Era', 'Maximum per block in OTH', 'Era budget in OTH'],
          ['01', '3,802.570652', '400,000,011.920929'],
          ['02', '1,901.285326', '200,000,005.960464'],
          ['03', '950.642663', '100,000,002.980233'],
          ['24', '0.000454', '47.683717'],
          ['25', '0.000227', '23.841859'],
        ],
        note: 'Select an era on the chart. Save schedule exports all 25 rows in atomic units. The projected duration is 50 years. Each era runs from one two-year UTC anniversary to the next.',
      },
      {
        title: 'Check the budget before mining',
        text: 'Era budgets follow a geometric series with 24 halvings. The ledger rounds each cumulative era target down, then rounds the cumulative share of its open slots up to a whole micro-OTH. No more than one reward per block is allowed.',
        lang: 'JavaScript',
        code: `// Run in the console of a local Orethium page.
const { emission: m } = await fetch('/api/status').then(r => r.json())
console.assert(m.issued === m.premine + m.mined)
console.assert(m.eras.reduce((sum, e) => sum + e.budget, 0) === m.mineable)
console.assert(m.premine + m.mineable === m.cap)
console.assert(m.reward === Math.min(m.nominalReward, m.available))
console.log(m.canMine, m.reward / 1_000_000, m.nextUnlockAt)`,
        note: 'The active reward is the smaller of the proof ceiling and the available budget. Other miners may claim first. The connected miner waits without hashing when the available budget is zero. Any unused budget at the end of the last era stays unissued.',
      },
      {
        title: 'Connect a downloaded miner',
        text: 'Unlock a wallet and select Phone, then Pair miner. Transfer the private pairing file or QR image. Check the network and full address in the miner before Start continuous mining. Allow loopback access if prompted. Keep both screens visible. A device needs access to 127.0.0.1 on the node port. For an Android development device connected to the desktop by USB, use the command below.',
        lang: 'Shell', code: 'adb reverse tcp:19748 tcp:19748',
        note: 'Pairings grant proof submission only. Stop on the device ends hashing. Stop in the wallet revokes the link. Sessions expire after 60 seconds without wallet polling. Never send a wallet backup or seed.',
      },
      {
        title: 'Use an offline phone',
        text: 'Choose Phone and Save phone miner. Transfer the downloaded HTML file to the phone and open it in a browser that runs local JavaScript. Load a picture of the work QR code, choose the JSON file from Save job file or paste the text from Copy job. Compare the exact address, network, nonce and epoch before choosing Start on this device.',
        rows: [
          ['Input or result', 'How to handle it'],
          [
            'QR image',
            'Use a clear PNG, JPEG or WebP image. Crop around the code if the reader cannot find it.',
          ],
          [
            'Work JSON',
            'The OTH-WORK-1 job contains five required public fields and an optional networkBits target. An omitted target means 18 bits. It needs no password, seed or wallet backup.',
          ],
          [
            'Decimal proof',
            'Enter the returned digits in Proof number on the original computer. Keep the job open there until you review the claim.',
          ],
        ],
        note: 'The phone uses its CPU for up to 55 seconds or 2,097,152 candidates per start. Hiding the page stops work. The phone cannot sign or submit a claim.',
      },
      {
        title: 'Check a public test vector',
        text: 'Use this disposable request to check a client without a funded wallet. The known solution is decimal 155249. A live installation has its own network digest, account and nonce. The fixture cannot earn rewards in that installation.',
        lang: 'JSON',
        code: JSON.stringify(exampleJob, null, 2),
      },
      {
        title: 'Verify the exact bytes',
        text: 'Hash five UTF-8 lines with SHA-256. Use OTH/MINE/1, network, from, decimal nonce and decimal epoch in that order, separated by one LF with no trailing newline. Append the solution as four unsigned big-endian bytes to the raw 32-byte challenge. The SHA-256 digest of those 36 bytes must start with at least the current target number of zero bits. This fixture uses 18 bits. A live network can require 18 to 22. Run this example as an ES module in the project root.',
        lang: 'JavaScript',
        code: `import assert from 'node:assert/strict'
import { createHash } from 'node:crypto'
import { miningChallenge, validProof } from './ledger/mining.mjs'

const job = ${JSON.stringify(exampleJob, null, 2)}
const digest = miningChallenge(job.network, job.from, job.nonce, job.epoch)
assert.equal(digest, 'f9947da2027b11e36f56e00ff2df1bd555335adf9f7f58f6cdb09384eb51c590')
const bytes = Buffer.alloc(36)
bytes.write(digest, 0, 32, 'hex')
bytes.writeUInt32BE(155249, 32)
const hash = createHash('sha256').update(bytes).digest('hex')
assert.equal(hash, '00002983c5e2dff63360234f441354bd5316e844ab0ab199b2d2712fd56ff8d0')
console.log(validProof(digest, 155249))`,
        note: 'Expected output is true. The solution must be an integer from 0 through 4,294,967,295.',
      },
      {
        title: 'Review and sign a claim',
        text: 'Choose Review claim. The website checks the proof and current job before opening the transaction review. Confirm the account and sign only after that check. For a Node integration, the function below takes an Orethium client, a wallet for the sender, a reviewed live job and its decimal proof as a number. It signs locally, simulates the signed envelope and returns it. Submit that same envelope with node.submit([tx]).',
        lang: 'JavaScript',
        code: `import { miningChallenge, validProof } from './ledger/mining.mjs'
import { signTx } from './sdk/index.mjs'

export async function signClaim(node, wallet, job, solution) {
  const { network, epoch, networkBits } = await node.status()
  const from = wallet.address
  const nonce = (await node.account(from)).nonce + 1
  if (job.format !== 'OTH-WORK-1' || job.network !== network ||
      (job.networkBits ?? 18) !== networkBits ||
      job.from !== from || job.nonce !== nonce || job.epoch !== epoch) {
    throw Error('Request fresh work')
  }
  if (!validProof(miningChallenge(network, from, nonce, epoch), solution, networkBits)) {
    throw Error('Invalid proof')
  }
  const tx = signTx(wallet, nonce, { type: 'mine', network, epoch, solution })
  await node.request('simulate', { txs: [tx] })
  return tx
}`,
        note: 'Each accepted claim credits the wallet immediately. The treasury cannot claim. Epoch 0 work can land in block 10 after staking settlement. Block 11 requires epoch 1. An earlier outgoing transaction invalidates the old nonce. Three validator votes finalize a block. The wallet signs the work claim and validators calculate the payout at execution time.',
      },
    ],
  },
  {
    slug: 'servers',
    group: 'Operations',
    title: 'Independent validator servers',
    intro: 'Enroll four local servers with separate keys and fixed loopback ports.',
    sections: [
      {
        title: 'Choose the correct network',
        text: 'The devnet supervises four local validators. This manual example uses four independently started processes, four private directories and eight fixed IPv4 loopback ports. Each server has one validator link endpoint and one local HTTP endpoint. Use a new enrollment for seven seats. Keep these networks and their keys separate.',
        rows: [
          ['Source', 'Purpose'],
          ['network/SERVERS.md', 'Manual server enrollment, port assignment, API and recovery.'],
          ['network/MESH.md', 'Supervised validators backing the website.'],
          ['network/COMMITTEE.md', 'Seven-seat enrollment, five-vote quorum and controlled operator replacement.'],
          ['network/OPERATORS.md', 'Earlier local terminal exercise.'],
        ],
        note: 'Separate processes on one computer still share a host and operating system. This setup cannot establish independent organizational custody or wide-area resilience.',
      },
      {
        title: 'Run a disposable drill',
        text: 'Open Server tests under Network operations. Choose Run server test and confirm Start test. The temporary servers use fresh directories and credentials. The drill stops the next proposer, checks a payment with three voters, restarts the missing peer and compares all four tips after catch-up. After two warm-up batches, it measures 96 transfers in six sequential batches of 16. Transfers, peer proofs and votes all require ML-DSA-65 and SLH-DSA-SHA2-192f. Save report downloads the result as Orethium-server-test.json.',
        lang: 'Shell',
        code: 'node network/server-check.mjs',
        note: 'The command runs the drill separately from the website. The website permits one active drill and requires at least 30 seconds between starts. Test payments stay off the preview ledger.',
      },
      {
        title: 'Exchange public records only',
        text: 'Follow network/SERVERS.md from the project root. Choose eight unused ports, a fresh test treasury address and four private homes. Each participant runs init for their own ID and chooses a separate passphrase of at least 14 UTF-8 bytes. Keep all private commands, key material, passphrases and journals with their owner.',
        rows: [
          ['Step', 'Record and check'],
          [
            'init',
            'Share only enrollment.json from each home. Confirm each signed public identity, ID and pair of ports with its owner.',
          ],
          [
            'plan',
            'Build plan.json from four public enrollments and the treasury address. Independently compare the resulting configuration pin, treasury, genesis and ordered public identities.',
          ],
          [
            'approve',
            'Each server approves the same verified pin. Share only approval.json. These signed records carry public key-exchange ciphertexts.',
          ],
          [
            'install',
            'Each participant verifies and installs all four approvals. A block later needs three votes, while enrollment requires all four approvals.',
          ],
          [
            'serve',
            'Open one terminal per home. Start the assigned server and confirm three peer links on each before sending a payment.',
          ],
        ],
      },
      {
        title: 'Inspect the fixed-port API',
        text: 'Use a non-browser client on the same machine. These routes belong to network/server.mjs. The following port is the first HTTP port in the manual example. Match the configuration pin and network ID to the approved public plan.',
        lang: 'PowerShell',
        code: `$base = 'http://127.0.0.1:28201'
Invoke-RestMethod "$base/health"
Invoke-RestMethod "$base/status" | Select-Object id, network, pin, height, links`,
        rows: [
          ['Route', 'How to use it'],
          [
            'GET /health',
            'HTTP 503 signals a failed local readiness check. Confirm peer agreement separately.',
          ],
          ['GET /committee', 'Inspect public keys and genesis. Compare with a saved trusted pin.'],
          [
            'POST /submit',
            'Send a JSON object with txs containing 1–64 signed transactions, at most 1 MiB. Save the returned height and hash.',
          ],
          [
            'GET /block/N',
            'Replace N with a committed height. Compare the block hash, transaction ID and signed votes on another server.',
          ],
        ],
        note: 'For recovery, stop the process and preserve its entire private directory. Restart with the same credentials and ports. Verify the recovered tip before retrying a timed-out payment. Never erase a pending vote lock or run duplicate signers.',
      },
    ],
  },
  {
    slug: 'speed',
    group: 'Operations',
    title: 'Compare payment throughput',
    intro: 'Compare signed and finalized payments on the same hardware and workload.',
    sections: [
      {
        title: 'Measure one minute of payments',
        text: 'These tests sent individually signed transactions from one wallet to 256 rotating addresses for at least 60 seconds. Both ran on one physical machine. Each test loaded fresh keys, funded the sender before timing and verified every block after timing. Four votes per block were excluded from TPS. Each stream used eight batches. The larger batches raised throughput and the wait between receipts.',
        rows: [
          ['Batch', 'Signed payments', 'Seconds', 'TPS', 'P95 receipt interval'],
          ['24', '6,144', '61.85', '99.34', '402 ms'],
          ['40', '6,720', '63.00', '106.67', '576 ms'],
        ],
        lang: 'PowerShell',
        code: "$env:UV_THREADPOOL_SIZE = '8'\nnode tools/sustained.mjs\nnode tools/sustained.mjs --large",
        note: 'The dashboard button repeats only the short trials. These longer runs use substantially more CPU, memory and temporary disk space. Each is a single measurement.',
      },
      {
        title: 'Read the 0.6 hybrid results',
        text: 'Each 0x04 payment and every validator vote carries both signatures. The recorded test ran four validators on one Ryzen 5 7500X3D host, with Node.js 24.21.0 and eight signing threads. Each rate is the median of three trials. P95 is the nearest-rank 95th percentile of the intervals between receipts across all three trials.',
        rows: [
          ['Workload per trial', 'Transactions / second', 'Recipient credits / second', 'P95 interval'],
          ['4 blocks × 8 transfers', '42.681', '42.681', '261.57 ms'],
          ['6 blocks × 24 streamed transfers', '79.159', '79.159', '348.64 ms'],
          ['4 blocks × 1 payout to 2,048 recipients', '5.434', '11,128.372', '215.49 ms'],
        ],
        note: 'One payout signs a single transaction. The last trial type credited 8,192 destinations across four transactions, using the same 2,048 addresses in each block. Votes never count as transactions. These local measurements do not predict public network capacity.',
      },
      {
        title: 'Repeat the hybrid benchmark',
        text: 'Start in the project root. The timer starts at the first status and nonce read. It includes wallet signatures, local HTTP, execution, votes and persistence, ending with the final receipt. Network startup, recipient key generation, funding and final snapshot replay fall outside the timer. Review the original per-trial results in evidence/performance.json.',
        lang: 'PowerShell',
        code: `$env:UV_THREADPOOL_SIZE = '8'
node tools/performance.mjs`,
        note: 'For current activity, use GET /api/performance or the oth_recentPerformance RPC. They report a rolling 60-second window, including idle seconds. Compare that window only with other samples of the same duration and workload.',
      },
      {
        title: 'Read the historical 0.5 benchmark',
        text: 'The earlier chart measures an ML-DSA-only ring on one machine. Four funded wallets each paid the next wallet using four validator processes. Each v0.5 setting ran three times for 24 measured blocks per run. The chart selects the middle throughput of the three trials and shows the batch P95 from that same run.',
        rows: [
          ['Comparison', 'What stays constant'],
          [
            'Historical v0.3 and v0.5 sequential',
            'Use 32 payments per block, 24 blocks and 768 payments. The v0.3 result is a single run. The v0.5 result is a median of three.',
          ],
          [
            'Sequential and overlap',
            'Compare the two v0.5 rows with 32 payments per block to isolate the effect of overlapping wallet work.',
          ],
          [
            'Larger batches',
            'Compare overlap rows at 32, 64, 128 and 256. Each run has 24 measured blocks, so payment counts differ. The preferred entry peer also changes at 128.',
          ],
        ],
        note: 'The featured result is the highest median among the overlap settings. The 15 historical trials measure 36,864 payments altogether. Compare the full spread of trials before attributing a change to the code.',
      },
      {
        title: 'Interpret the historical timing fields',
        text: 'Divide distinct finalized payments by elapsed seconds from the start of signing to the last certified block and the supervisor’s verified update. This covers signatures, submission into the local mesh, execution, voting and persistence. Startup, warm-up, final replay checks, HTTP, the browser and wide-area transit are excluded.',
        rows: [
          ['Field', 'Meaning'],
          [
            'endToEndTps',
            'Distinct finalized payments multiplied by 1,000 and divided by elapsedMs. Use this field for the chart.',
          ],
          [
            'commitOnlyTps',
            'Count divided by total time awaiting signed proposals. Work on the next batch can overlap this interval.',
          ],
          [
            'signingThroughCommit.p95',
            'Nearest-rank 95th percentile of whole-batch times. For 24 batches this is the 23rd smallest duration.',
          ],
        ],
        note: 'A larger batch can increase throughput and also take longer to confirm. The separate four-server result includes HTTP and uses six sequential batches of 16 payments across payer and merchant pairs.',
      },
      {
        title: 'Trace a large batch',
        text: 'The supervisor prefers a follower for batches below 128 and the current proposer at 128 or more to avoid forwarding another large request. For batches of at least eight, peers independently prepare candidate blocks in parallel and check matching hashes. Signature checks can run concurrently even when accounts are connected. Balance changes in the ring stay ordered.',
        note: 'Each voter persists a lock before signing. Voting peers receive a certificate containing height, hash and votes and verify it against their prepared block. The benchmark checks four votes per measured block. The protocol needs at least three.',
      },
      {
        title: 'Repeat the historical comparison',
        text: 'Run from the project root on an otherwise idle host. Keep the Node version, hardware and power settings fixed. The first command waits for confirmation before preparing the next batch. The second signs the next batch while the preceding one commits. Both allow only one proposal in flight.',
        lang: 'Shell',
        code: `node tools/benchmark.mjs --batches 24 --size 32
node tools/benchmark.mjs --batches 24 --size 32 --pipeline`,
        note: 'Run node tools/throughput.mjs for the full 15-trial matrix. Without --save it prints the report and leaves the stored results alone. Inspect evidence/throughput-trials.json for individual recorded runs and evidence/throughput.json for their summary.',
      },
    ],
  },
  {
    slug: 'vault',
    group: 'Operations',
    title: 'Node vault and recovery',
    intro:
      'Protect the supervised node’s treasury and validator keys and preserve access across restarts.',
    sections: [
      {
        title: 'Choose the protection method before creation',
        text: 'This guide covers the supervised website launched by node server.mjs. The browser wallet and separately enrolled validator servers have their own credentials. A new installation records its vault method once. Changing an environment variable after creation cannot switch methods.',
        rows: [
          ['Method', 'Requirements'],
          [
            'windows-user',
            'On Windows, leave OTH_KEY_PASSWORD unset to use DPAPI under CurrentUser. Opening the vault requires the original Windows profile and access to its protected keys. Copying files alone is insufficient.',
          ],
          [
            'scrypt',
            'Set OTH_KEY_PASSWORD to a private passphrase of at least 16 characters before creation. This is required outside Windows and optional on Windows. Supply the same passphrase for every restart.',
          ],
        ],
        note: 'Avoid plaintext passwords in shell history, scripts and support reports. Store the passphrase separately from backups. There is no reset for a lost vault credential.',
      },
      {
        title: 'Find the correct installation',
        text: 'Use OTH_DATA to specify the installation directory. The default under the workspace outputs folder is ../../work/orethium-run-v12 relative to the project. Other installations use data-local-v12 inside the project. Keep earlier versions separate. Use the port in your startup message. Changing the HTTP port changes browser storage but does not select another ledger.',
        lang: 'PowerShell',
        code: `$url = 'http://127.0.0.1:19748'
$status = Invoke-RestMethod "$url/api/status"
$status | Select-Object version, vault, protection, network, height, tip
(Invoke-RestMethod "$url/api/block/0").hash`,
        note: 'Compare the reported network and genesis hash with a trusted record of first enrollment. A current server response alone cannot establish which installation you intended to open.',
      },
      {
        title: 'Understand the protected files',
        text: 'The implementation in services/vault.mjs generates a random 32-byte root. In passphrase mode, scrypt uses a 32-byte salt with N 65,536, r 8 and p 1. HKDF-SHA384 derives a separate 32-byte key for the treasury and each validator. AES-256-GCM authenticates each file with its role, a 12-byte nonce and a 16-byte tag.',
        rows: [
          ['Path', 'Contents'],
          [
            'vault.oth',
            'Protected root, method and the information needed to open it with the original credential.',
          ],
          ['faucet.oth', 'Encrypted treasury wallet for the local faucet.'],
          [
            'network/validator-1.oth through validator-4.oth',
            'Encrypted signing keys for the four enrolled peers.',
          ],
          [
            'network/committee.json and SQLite files',
            'Enrollment records, journals, pending locks and history. Preserve all SQLite sidecars.',
          ],
          [
            'merchant.sqlite and community.sqlite',
            'Local invoices and review records, separate from the public ledger.',
          ],
        ],
        note: 'Key encryption leaves history and application databases readable to users with file access. The operating system, supervisor and unlocked processes remain trusted.',
      },
      {
        title: 'Back up and resume',
        text: 'Pause writes. Record the height, tip, network ID and genesis hash. Stop the server with Ctrl+C and wait for the validator processes to exit. Copy the complete stopped directory to protected storage. Keep your browser wallet backups separately. A public snapshot can restore a read replica but lacks the vault, private keys and pending locks.',
        note: 'Never run duplicate signers. Before restoring, rule out newer votes by those keys. Restart with the original directory and credential. Verify the trusted genesis pin, expected tip and all four peer heights. If a file is missing or authentication fails, preserve the installation and investigate instead of replacing individual files.',
      },
    ],
  },
  {
    slug: 'readiness',
    group: 'Operations',
    title: 'Release checks and community testing',
    intro: 'Inspect the evidence for a local release and record feedback without exposing credentials.',
    sections: [
      {
        title: 'Run a local rehearsal',
        text: 'The Readiness page shows saved local evidence. The rehearsal creates four fresh encrypted 0x04 validator identities, checks the initial allocation and finalizes a one-OTH transfer from a 0x04 treasury with three voters. With only two voters it checks that the tip cannot advance. It restores the peers, checks catch-up, restarts the journals and replays two certified blocks. The local report itself is unsigned.',
        lang: 'Shell',
        code: `node release-tools/cli.mjs rehearse
node release-tools/cli.mjs gate
node release-tools/cli.mjs gate --public`,
        note: 'rehearse prints a fresh report. Only rehearse --save replaces evidence/readiness.json after success. The gate command reads saved evidence. A successful local gate exits 0. The public gate deliberately exits 2 for a readable report and keeps publicLaunch false. A failed local check or invalid input exits 1.',
      },
      {
        title: 'Verify the selected source files',
        text: 'Use a fresh filename for the manifest. The command records paths, byte lengths and SHA-256 digests for the source list defined in release-tools/checks.mjs. Verification reads the current selected files again. Matching hashes establish repeatable checks for those bytes only. Browser packages and mobile binaries require separate artifact verification.',
        lang: 'Shell',
        code: `node release-tools/cli.mjs manifest candidate.json
node release-tools/cli.mjs verify candidate.json
node release-tools/cli.mjs genesis`,
        note: 'The genesis command uses a disposable installation by default. To check your intended network, provide a saved public response from GET /api/committee as its JSON argument and compare the result with your independently retained genesis hash.',
      },
      {
        title: 'Inspect a synthetic ballot',
        text: 'The ballot command creates four temporary 0x04 reviewers and writes a public packet. Each approval requires ML-DSA-65 and SLH-DSA-SHA2-192f from the same reviewer. The threshold is three distinct reviewers. The exercise records four approvals for an example upgrade and three for a 250 OTH grant. It pays zero OTH and installs no code. The packet supplies its own roster and network, so verification cannot establish external authority.',
        lang: 'Shell',
        code: `node release-tools/cli.mjs ballot ballot.json
node release-tools/cli.mjs check-ballot ballot.json
node release-tools/cli.mjs review`,
        note: 'The review command replays release-tools/review.json by default. These synthetic events are separate from the review desk on your local installation.',
      },
      {
        title: 'Use the Community lab',
        text: 'Open Community lab and add two distinct tester aliases. Use one to create a record and the other to review it. Aliases are unverified. Anyone with local node access can read and update this log. Keep names, contact details, credentials and sensitive security evidence out of the records.',
        rows: [
          ['Area', 'Workflow'],
          [
            'Findings',
            'Describe reproduction and impact. Another alias can triage severity and bounty eligibility, request a retest and resolve or return the finding. A candidate flag makes no payment.',
          ],
          [
            'Grants',
            'Enter a measurable milestone and a proposed whole amount from 1 to 1,000 test OTH. A review can recommend, decline or request changes.',
          ],
          [
            'Upgrades',
            'Enter a three-part version, positive target height and rollback plan. Recommendations cannot activate an upgrade.',
          ],
          [
            'Export JSON',
            'Save the current local review log in OTH-COMMUNITY-1 format. Check its contents before sharing. If another edit wins the revision check, refresh and review the latest record before retrying.',
          ],
        ],
        note: 'The public testnet is closed and mainnet remains blocked. Independent protocol and wallet reviews, multi-host fault testing, funding, public genesis and upgrade authority remain unresolved. See release-tools/README.md and release-tools/COMMUNITY.md for the full procedures.',
      },
    ],
  },
];
