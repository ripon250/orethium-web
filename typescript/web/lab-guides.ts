import type * as M from './models.js';
export const labGuides:M.Guide[] = [
  {
    slug: 'wasm',
    group: 'Contracts',
    title: 'WebAssembly contracts',
    intro: 'Run a public counter offline, trace its state changes and inspect the exact instructions a validator accepts.',
    sections: [
      {
        title: 'Run your first counter',
        text: 'Open a terminal in the Orethium project root with Node.js 24.21 or newer. The offline runner creates a fresh contract in memory. Each number on the command line becomes the input to the next call.',
        code: `node runtime/cli.mjs list
node runtime/cli.mjs run 1 5 7 -2
node runtime/cli.mjs inspect 1`,
        lang: 'Shell',
        note: 'The first call starts at zero. The three calls return 5, 12 and 10. Starting the command again resets the counter. No wallet or running node is needed.',
      },
      {
        title: 'Choose a state transition',
        text: 'Every supported module exports one function named step. It receives the previous value and the signed input, then returns the next value. Compare the same inputs across all three bundled examples.',
        rows: [
          ['Example', 'Rule', 'Inputs 5, 12, -10, -20'],
          ['1 · Running total', 'Add each adjustment.', '5, 17, 7, -13'],
          ['2 · High score', 'Keep the larger value.', '5, 12, 12, 12'],
          ['3 · Stock remaining', 'Add the change and apply a zero floor.', '5, 17, 7, 0'],
        ],
        code: `node runtime/cli.mjs run 1 5 12 -10 -20
node runtime/cli.mjs run 2 5 12 -10 -20
node runtime/cli.mjs run 3 5 12 -10 -20`,
        lang: 'Shell',
      },
      {
        title: 'Read the function signature',
        text: 'This is the complete running total module in WebAssembly text format. The first two instructions push the previous value and input onto the operand stack. The final instruction adds them. One result must remain.',
        code: `(module
  (func (export "step") (param i32 i32) (result i32)
    local.get 0
    local.get 1
    i32.add))`,
        lang: 'WAT',
        note: 'Inputs range from -2,147,483,648 to 2,147,483,647. Arithmetic wraps at 32 bits. For example, adding one to the maximum produces the minimum. Avoid this model for money and access control.',
      },
      {
        title: 'Check the execution budget',
        text: 'The validator parses the binary before instantiating it. Straight-line execution gives each accepted expression a fixed instruction count. The running total uses 42 bytes, three instructions and two stack entries at its peak.',
        rows: [
          ['Limit', 'Accepted form'],
          ['Module', 'At most 512 bytes with just type, function, export and code sections in that order.'],
          ['Function', 'At most 96 body bytes, no extra locals, one i32 result.'],
          ['Execution', 'At most 32 instructions and 16 simultaneous stack values.'],
          ['Values', 'local.get 0, local.get 1 and canonical i32.const values.'],
          ['Operations', 'i32 arithmetic using add, sub and mul. Comparisons using eqz, eq, ne, lt_s, gt_s, le_s and ge_s. The select instruction chooses one of two values.'],
          ['Isolation', 'No imports, memory, calls, loops, branches, network requests or wallet access.'],
        ],
        note: 'The limits apply together. A small module can still fail if it uses an unsupported operation or carries a debug section.',
      },
      {
        title: 'Inspect a saved module',
        text: 'Export the first example to a new file and inspect the serialized binary. The CLI reports its canonical base64 code, byte count, instruction count and peak stack depth. Export refuses to overwrite an existing file.',
        code: `node runtime/cli.mjs export 1 counter.wasm
node runtime/cli.mjs inspect counter.wasm
node runtime/cli.mjs run counter.wasm 8 -3
node --test runtime/runtime.test.mjs`,
        lang: 'Shell',
        note: 'The final simulation returns 8 and 5. The runtime tests also cover invalid module layouts, duplicate deployments, integer limits and restoration from a serialized snapshot.',
      },
    ],
  },
  {
    slug: 'wasm-deploy',
    group: 'Contracts',
    title: 'Build and deploy a contract',
    intro: 'Write a contract that doubles each incoming adjustment. Deploy it, submit two signed calls and read the committed result on a temporary local network.',
    sections: [
      {
        title: 'Write the scoring rule',
        text: 'Save this source as double.wat in the project root. The function multiplies the new input by two before adding it to the previous score. A sequence of 3, 2 and -1 should return 6, 10 and 8.',
        code: `(module
  (func (export "step") (param i32 i32) (result i32)
    local.get 0
    local.get 1
    i32.const 2
    i32.mul
    i32.add))`,
        lang: 'WAT',
      },
      {
        title: 'Compile and inspect',
        text: 'If WABT is installed, run its wat2wasm compiler with the default binary settings. Omit debug names and custom sections. Confirm the output before submitting it. You can also skip compilation and use the same embedded bytes in the next example.',
        code: `wat2wasm double.wat -o double.wasm
node runtime/cli.mjs inspect double.wasm
node runtime/cli.mjs run double.wasm 3 2 -1`,
        lang: 'Shell',
        rows: [
          ['Inspector field', 'Expected result'],
          ['bytes', '45'],
          ['instructions', '5'],
          ['maxStack', '3'],
        ],
      },
      {
        title: 'Submit one signed batch',
        text: 'Save this script as double-demo.mjs in the project root. It starts an isolated network with a one-use vault password, creates a temporary signer and requests test funds. The deploy helper computes the expected contract ID in an empty map. The SDK binds all three actions to the new network digest before signing and submitting them.',
        code: `import assert from 'node:assert/strict'
import { randomBytes } from 'node:crypto'
import { mkdtempDisposableSync, readFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { start } from './server.mjs'
import { deploy, inspect } from './runtime/index.mjs'
import { Orethium, generateFastWallet } from './sdk/index.mjs'

const embedded = 'AGFzbQEAAAABBwFgAn9/AX8DAgEABwgBBHN0ZXAAAAoMAQoAIAAgAUECbGoL'
const code = process.argv[2]
  ? readFileSync(process.argv[2]).toString('base64')
  : embedded
assert.equal(code, embedded, 'Expected the double.wat example')
console.log(inspect(code))

const folder = mkdtempDisposableSync(join(tmpdir(), 'oth-score-'))
let node
try {
  const password = randomBytes(32).toString('hex')
  node = await start({ dir: folder.path, port: 0, password, hybridValidators: 4 })
  const client = new Orethium(node.url)
  const wallet = generateFastWallet()
  await client.faucet(wallet.address)

  const name = 'Double score'
  const id = deploy({}, wallet.address, code, name)
  const block = await client.send(wallet,
    { type: 'deploy', name, code },
    { type: 'call', id, input: 3 },
    { type: 'call', id, input: 2 }
  )
  const record = (await client.state()).contracts[id]
  assert.equal(record.value, 10)
  assert.equal(record.calls, 2)
  assert.equal(record.lastCaller, wallet.address)
  console.log({ id, height: block.height, value: record.value })
} finally {
  try { await node?.close() }
  finally { folder.remove() }
}`,
        lang: 'JavaScript',
        note: 'The script closes its own four-validator instance and removes its temporary folder. Keep the explicit directory and port settings so the example stays separate from your preview. Never print the generated wallet object.',
      },
      {
        title: 'Verify the receipt',
        text: 'Run the first command for the embedded binary. Run the second if you compiled double.wasm. Each invocation uses a fresh network, so the identifier changes. The faucet transfer occupies height 1. The deployment and both calls share height 2.',
        code: `node double-demo.mjs
node double-demo.mjs double.wasm`,
        lang: 'Shell',
        rows: [
          ['Record', 'What to verify'],
          ['id', 'CTR_ followed by 64 uppercase hexadecimal characters. Owner, code and name determine the ID.'],
          ['owner', 'The account that deployed the module. Any authenticated account can call the contract.'],
          ['value', '10 after the second call. The deployment starts at zero.'],
          ['calls', '2 because deployment does not count as a call.'],
          ['lastCaller', 'The address used for the second signed call.'],
        ],
      },
      {
        title: 'Diagnose a rejected batch',
        text: 'The SDK reads the sender nonce, assigns consecutive nonces and signs each action concurrently. Simulation runs the actions in order before submission. An invalid action prevents the whole batch from committing. A successful simulation cannot reserve a nonce if another process uses the same account.',
        rows: [
          ['Symptom', 'Check'],
          ['Duplicate deployment', 'The same owner has already deployed this exact code and name. Reuse its ID or choose a different name.'],
          ['Unknown contract', 'Confirm the owner, base64 bytes and name. Place deployment before the first call.'],
          ['Invalid name', 'Use 1–40 ASCII letters, digits, spaces, underscores or hyphens with no surrounding whitespace.'],
          ['Invalid input', 'Supply a signed 32-bit integer as a number. Fractional and string values fail.'],
          ['Nonce mismatch', 'Read the committed account and contract state again before deciding whether to sign a new batch.'],
        ],
      },
    ],
  },
  {
    slug: 'staking-lab',
    group: 'Experiments',
    title: 'Staking and validator elections',
    intro: 'Compare weighted voting groups in an offline simulation with synthetic balances. The running network has four fixed validators. Active stake influences proposer order there, while a certificate still needs three distinct votes.',
    sections: [
      {
        title: 'Reproduce the published experiment',
        text: 'Run these commands from the project root. The first prints the full scenario as JSON. The second reruns it with fresh ML-DSA-65 identities and compares the calculated results against staking/example-results.json. The third exercises the rules independently.',
        code: `node staking/cli.mjs
node staking/cli.mjs --check
node --test staking/staking.test.mjs`,
        lang: 'Shell',
        note: 'Five fictional accounts start with 1,000 units each. The simulation never reads a wallet, contacts the network, issues coins or pays rewards.',
      },
      {
        title: 'Follow a delegation',
        text: 'Each operator must meet the minimum self-bond. Active delegations add voting weight. At the next boundary the model ranks eligible candidates by descending weight, breaks ties by ascending validator ID and fills the available seats. A bond can stay locked even if its candidate loses the election.',
        rows: [
          ['Epoch', 'Committee', 'Change'],
          ['0', 'Empty', 'Opening delegations reserve 1,000 units pending activation.'],
          ['1', 'A 300 · B 300 · C 300', 'Bob requests exit of his 200-unit self-bond.'],
          ['2', 'A 300 · C 300 · D 100', 'Bob loses eligibility. His funds enter the unbonding delay.'],
          ['3', 'D 350 · A 300 · C 300', 'A new 250-unit delegation raises D to first place.'],
          ['4', 'D 350 · A 300 · C 300', 'Bob recovers 180 units after the simulated penalty.'],
          ['5', 'D 350 · A 300 · C 300', 'The guest recovers the full 100 units previously delegated to B.'],
        ],
      },
      {
        title: 'Check a strict supermajority',
        text: 'Add each eligible signer’s weight once. The threshold is the floor of twice the elected weight divided by three, plus one. Every signature must refer to the same laboratory, epoch, height, round and target. The denominator stays fixed for the epoch.',
        rows: [
          ['Signers', 'Signed weight', 'Outcome'],
          ['A and B in epoch 1', '600 of 900', 'Fails. Exactly two thirds falls one unit short.'],
          ['A and C in epoch 3', '600 of 950', 'Fails. The threshold is 634.'],
          ['A and D in epoch 3', '650 of 950', 'Passes. The same number of validators holds more voting weight.'],
        ],
      },
      {
        title: 'Create a smaller experiment',
        text: 'Save this script as vote-demo.mjs in the project root and run node vote-demo.mjs. The first candidate has 200 of 300 units. Its vote falls short until the second signer participates. Use fresh laboratory identities for each experiment.',
        code: `import { createLab, makeLabIdentity, signLabVote } from './staking/index.mjs'

const a = makeLabIdentity()
const b = makeLabIdentity()
const laboratory = 'TwoSeats'
const lab = createLab({
  laboratory,
  balances: { one: 100, two: 100, guest: 100 },
  validators: [
    { id: 'A', operator: 'one', publicKey: a.publicKey },
    { id: 'B', operator: 'two', publicKey: b.publicKey }
  ],
  seats: 2, minimumSelfBond: 100,
  unbondEpochs: 2, penaltyBps: 1000
})
lab.delegate('one', 'A', 100)
lab.delegate('two', 'B', 100)
lab.delegate('guest', 'A', 100)
lab.advanceEpoch()

const proposal = {
  laboratory, epoch: 1, height: 1,
  round: 0, target: 'a'.repeat(64)
}
const left = signLabVote(a.privateKey, { ...proposal, validator: 'A' })
const right = signLabVote(b.privateKey, { ...proposal, validator: 'B' })
console.log(lab.tally([left]))
console.log(lab.tally([left, right]))`,
        lang: 'JavaScript',
      },
      {
        title: 'Review conflicting votes',
        text: 'The published scenario verifies two different signed targets from B at the same voting coordinates. The report arrives while Bob is unbonding. The example withholds 10% of his historical self-bond and disqualifies B. Delegated units return to their owners after the delay.',
        note: 'All 5,000 units remain accounted for at epoch 5. There are 4,030 available, 950 bonded and 20 withheld. These settings are experimental. The caller controls the clock and accounts, so the laboratory cannot establish public-network liveness or economic security.',
      },
    ],
  },
  {
    slug: 'transport',
    group: 'Experiments',
    title: 'Hybrid TLS transport',
    intro: 'Trace a signed payment across one temporary TLS connection on this computer. This isolated exercise complements the six persistent peer links used when all four local validators are connected.',
    sections: [
      {
        title: 'Run the loopback check',
        text: 'Run from the project root with a Node.js build that supports ML-DSA-65 and the X25519MLKEM768 TLS group. The first command prints your Node.js and OpenSSL versions. The second starts the receiver on a temporary IPv4 loopback port and prints a JSON report after it exits.',
        code: `node -p "process.version + ' / OpenSSL ' + process.versions.openssl"
node transport/demo.mjs
node --test transport/transport.test.mjs`,
        lang: 'Shell',
        note: 'The local reference run used Node.js 24.21.0 and OpenSSL 3.5.8. Unsupported connection settings stop the demonstration. The implementation does not fall back to a classical-only group.',
      },
      {
        title: 'Separate the security checks',
        text: 'The launcher provisions a fresh shared session key and exchanges the peers’ public keys over local process communication. OpenSSL handles TLS. Each peer then signs application messages bound to this TLS session. A separate wallet key authorizes the payment.',
        rows: [
          ['Layer', 'Report field', 'Expected value'],
          ['Transport', 'transport', 'TLSv1.3'],
          ['Hybrid key exchange', 'group', 'X25519MLKEM768'],
          ['Cipher suite', 'cipher', 'TLS_CHACHA20_POLY1305_SHA256'],
          ['Application protocol', 'applicationProtocol', 'oth-pq-probe/1'],
          ['Peer proofs', 'peerSignature', 'ML-DSA-65'],
          ['Session binding', 'channelBinding', 'tls-exporter'],
        ],
      },
      {
        title: 'Follow the payment and receipt',
        text: 'The receiver signs its destination address. The sender checks that proof and sends a signed transfer for one test OTH. The receiver executes it on a fresh in-memory ledger and signs the receipt. The sender independently replays the transfer and compares the transaction ID and state commitment.',
        rows: [
          ['Result', 'Interpretation'],
          ['mutualProofVerified', 'The peer proofs match the expected session, keys, message stages and payloads.'],
          ['transactionSignatureVerified', 'The receiver accepted the wallet signature and ledger checks.'],
          ['receiptVerified', 'The signed receipt agrees with the sender’s independent replay.'],
          ['ephemeralPaymentOTH', 'The temporary recipient received exactly one test OTH.'],
          ['previewLedgerTouched', 'Expected to be false. The experiment uses its own in-memory state.'],
        ],
        note: 'Transaction IDs, fingerprints and state commitments change on every run because the participants use fresh keys. Compare the negotiated parameters and verification outcomes instead of copying a previous identifier.',
      },
      {
        title: 'Use the experiment in a test suite',
        text: 'Save this module as transport-check.mjs in the project root. Run node transport-check.mjs. A failed handshake, mismatched proof or unexpected value causes a nonzero exit.',
        code: `import assert from 'node:assert/strict'
import { demonstrateTransport } from './transport/demo.mjs'

const result = await demonstrateTransport()
assert.equal(result.loopback, '127.0.0.1')
assert.equal(result.separateProcesses, true)
assert.equal(result.transport, 'TLSv1.3')
assert.equal(result.group, 'X25519MLKEM768')
assert.equal(result.mutualProofVerified, true)
assert.equal(result.transactionSignatureVerified, true)
assert.equal(result.receiptVerified, true)
assert.equal(result.ephemeralPaymentOTH, 1)
assert.equal(result.previewLedgerTouched, false)
console.log('Local transport check passed')`,
        lang: 'JavaScript',
      },
      {
        title: 'Interpret failures and trust limits',
        text: 'If the hybrid group is unavailable, check the actual Node.js executable and OpenSSL build first. If the receiver times out, check whether this computer allows local child processes and loopback sockets. The framing tests also exercise fragmented reads and reject messages above 32 KiB.',
        note: 'The launcher supplies the initial trust relationship. The handshake uses a one-time shared key and ML-DSA peer proofs above TLS. A matching receipt demonstrates agreement between the two test processes. Use the mesh tests to check live validator forwarding, voting and catch-up on this host.',
      },
    ],
  },
]
