import type * as M from './models.js';
// Readable from the developer hub. No code is run from this guide.
const init="import {Orethium} from './sdk/index.mjs'\nconst node = new Orethium()\n";
/**
 * @typedef {{title:string, text:string, code?:string, lang?:string, rows?:string[][], note?:string}} GuideSection
 */
/** @type {{slug:string, group:string, title:string, intro:string, sections:GuideSection[]}[]}
 */
export const advancedGuides:M.Guide[]=[
  {slug:'catalog',group:'HTTP API',title:'Token and receipt API',
   intro:'Build a local market directory from signed activity. The read console can query the live leaderboards.',
   sections:[
     {title:'Find a market',text:'Use the default new sort for creation order. Popular includes tokens with at least one swap or transfer. The order uses distinct swap traders, gross OTH volume, direct transfers, then the later creation and symbol. Multiple wallets can belong to the same person.',
      code:init+"const {items, tip} = await node.tokens({sort:'popular',limit:10})\nconsole.table(items)\nconsole.log(tip)",lang:'JavaScript'},
     {title:'Follow a token',text:'Use the exact symbol returned by the directory. Holders include time-locked units. The pool is counted separately. Price is the ratio of pool reserves. Supply and volume use millionths. Large cumulative volumes can be decimal strings.',
      rows:[['GET path','Result'],['/api/tokens?sort=new','Most recently issued first'],['/api/token/{symbol}','Current overview'],['/api/token/{symbol}/holders','Liquid, locked, total and share'],['/api/token/{symbol}/activity','Newest first, including burns and grants']],
      code:init+"const [first] = (await node.tokens()).items\nif (first) {\n  console.table((await node.holders(first.symbol)).items)\n  console.table((await node.activity(first.symbol)).items)\n}",lang:'JavaScript'},
     {title:'Verify a receipt',text:'Open a transaction in Explorer or use the endpoint below. The node checks the block body, distinct validator votes and transaction signature. A trusted genesis pin and independent replay are still necessary to check the node itself.',
      code:init+"const [first] = (await node.tokens()).items\nif (first) console.log(await node.receipt(first.createdTx))",lang:'JavaScript',
      note:'List pages return height, tip, total, limit, offset and items. Check the tip between pages. Restart your read if it changes. The OpenAPI 3.1 document is at /api/openapi.json.'}
   ]},
  {slug:'publications',group:'Protocol',title:'Publish text and media',
   intro:'Every published byte becomes public. Use a portable proof when only a signature should leave the device.',
   sections:[
    {title:'Prepare the content',text:'Use a title of 1 to 80 UTF-16 units and an optional caption of up to 1,600. A text post requires a nonblank caption. A tagged recipient gets no special decryption rights. The node stores the post permanently in its local history.',
     rows:[['Content','Accepted input'],['Text','UTF-8 caption, LF for new lines'],['Image','PNG, JPEG or WebP up to 384 KiB'],['Video','WebM or MP4 up to 1,536 KiB']],
     note:'Use content you have permission to share. Remove private information and embedded location metadata first. There is no edit or delete operation.'},
    {title:'Sign and submit',text:'This example writes one public post to a local development ledger with a disposable hybrid wallet. The SDK prepares, simulates and signs with the local installation ID. Never paste a private key into a website.',
     code:init+"import {buildPublication, generateFastWallet} from './sdk/index.mjs'\nconst author = generateFastWallet()\nconst action = await buildPublication({kind:'text', title:'Test', caption:'Local example'})\nconst block = await node.send(author,action)\nconsole.log(block.txs[0].id)",lang:'JavaScript'},
    {title:'Read the original',text:'The feed omits media bytes. Detail returns a signed record and the block certificate check result. Decode only after checking the digest, type and size. File headers do not guarantee a playable stream or safe content.',
     code:init+"import {matchPublication} from './sdk/index.mjs'\nconst [latest] = (await node.publications({limit:1})).items\nif (latest) {\n  const {publication} = await node.publication(latest.tx.id)\n  await matchPublication(publication.tx.action)\n}",lang:'JavaScript',
     note:'A sender may publish at most 64 posts and 8 MiB of content per 256-block window. The first window covers blocks 1 through 256. A block also has a 3 MiB encoded transaction limit.'}
   ]},
  {slug:'identity',group:'Integration',title:'Sign in with a wallet',
   intro:'Prove control of a hybrid signing key. Each challenge is bound to the origin, installation, wallet and a fresh nonce.',
   sections:[
    {title:'Request a session',text:'Set OTH_NETWORK to the installation ID you have independently checked. The client validates the fixed purpose and signs a two-minute challenge. This example uses a new disposable identity for each run.',
     code:init+"import {generateFastWallet} from './sdk/index.mjs'\nconst wallet = generateFastWallet()\nconst {session} = await node.signIn(wallet, process.env.OTH_NETWORK)\ntry {\n  console.log(await node.session(session))\n} finally {\n  await node.signOut(session)\n}",lang:'JavaScript'},
    {title:'Keep credentials separate',text:'POST JSON with the local request token in X-OTH-Local. The session handle is an additional secret. Keep it in memory and never include it in a URL. The node consumes each challenge on the first verification attempt.',
     rows:[['POST path','JSON fields'],['/api/auth/challenge','address and publicKey'],['/api/auth/verify','proof containing the signed challenge'],['/api/auth/session','session'],['/api/auth/logout','session']],
     note:'The read-only identity expires after ten minutes. A session grants no permission to transfer OTH. Browser lock attempts to sign out. Closing the tab discards its handle. The server may retain the session until expiry.'},
    {title:'Verify identity narrowly',text:'The proof identifies the signing key. It does not identify a person or grant control over a rotated account. A login signature is valid only under its dedicated domain. Never accept a message proof as a login.'}
   ]},
  {slug:'file-proofs',group:'Integration',title:'Sign a private file',
   intro:'Share a portable JSON proof containing a signed statement, the file size and a SHA-256 digest.',
   sections:[
    {title:'Create a portable proof',text:'The wallet signs on the device. The proof discloses your statement, public key, address, origin, network, nonce, device time and optional file commitment. The proof contains no original file bytes. An observer can still guess and test small files.',
     code:"import {generateFastWallet,createProof,verifyProof} from './sdk/index.mjs'\nconst context={origin:'http://127.0.0.1:19748',network:process.env.OTH_NETWORK}\nconst wallet=generateFastWallet()\nconst file=new Blob(['Example'])\nconst proof=await createProof(wallet,{message:'I reviewed this copy',file},context)\nconsole.log(await verifyProof(proof,file,context))",lang:'JavaScript'},
    {title:'Check before relying on a proof',text:'Use the original file, up to 16 MiB, or null for a statement only. Supply the expected origin and network yourself. Compare the verified address with a known signer. The claimed time comes from the signer. This proof has no trusted timestamp, encryption or revocation registry.'}
   ]},
  {slug:'token-controls',group:'Protocol',title:'Limit and retire token units',
   intro:'Give another wallet a small, expiring allowance. Lock your units until a chosen time or burn them permanently.',
   sections:[
    {title:'Use the latest revision',text:'Approvals are per owner, token and spender. A fresh pair starts at revision zero. Use the exact current revision as expected. Grants replace the limit. Each spend, revocation or replacement advances the revision. A grant reserves no balance.',
     code:"const action = {type:'approveToken', symbol, spender, amount:250000,\n  expected:0, expiresAt:Date.now()+3600000}\nawait node.send(ownerWallet,action)\n// Check the current revision again before a delegated spend.\nawait node.send(spenderWallet,{type:'transferFromToken',symbol,\n  owner:ownerWallet.address,to:recipient,amount:100000,expected:1})",lang:'JavaScript'},
    {title:'End an allowance',text:'Use revokeToken with symbol, spender and expected. Changing the controlling key revokes outstanding grants from the owner. The chain checks expiration using block time. Single grants and locks can extend up to 365 days.',
     note:'An allowance applies only to the named created token. It cannot debit native OTH.'},
    {title:'Lock or retire units',text:'A lock moves liquid units to a timed record. Keep the transaction ID. At maturity the owner submits unlockToken with that ID. Burning lowers outstanding supply permanently. Existing pool reserves remain in the pool.',
     rows:[['Signed action','Fields'],['lockToken','symbol, amount and unlockAt'],['unlockToken','symbol and id'],['burnToken','symbol and amount']]}
   ]},
  {slug:'run-explorer',group:'Integration',title:'Run your own Explorer',
   intro:'Start a separate read-only replica with its own Explorer, HTTP API, JSON-RPC service and live updates.',
   sections:[
    {title:'Start the full node',text:'Install the verified Rust executable as described in Quick start. Use Node.js 24.21 or later from the extracted orethium directory. Keep this terminal open. The full node hosts the wallet and RPC on port 19748. Both servers bind only to this computer.',
     code:"node server.mjs",lang:'Shell'},
    {title:'Verify the installation',text:'In a second terminal, get the genesis hash directly from your trusted committee file. The packaged installation uses data-local-v12 for ledger continuity. Compare the network and genesis shown in the descriptor. Keep all signing material on the operator machine.',
     code:"$env:OTH_GENESIS = (Get-Content ./data-local-v12/network/committee.json -Raw | ConvertFrom-Json).genesis\nnode services/reader.mjs",lang:'PowerShell',
     note:'Only the public genesis hash is required. For a separate source, verify the hash with the operator independently.'},
    {title:'Use the read service',text:'Open the replica on port 19749. It recreates the allocation, checks the committee votes and executes each block. If the source goes offline the latest verified state stays available with connected set to false.',
     code:"curl http://127.0.0.1:19749/api/network\ncurl http://127.0.0.1:19749/api/status",lang:'Shell',
     rows:[['Setting','Default'],['OTH_UPSTREAM','http://127.0.0.1:19748'],['OTH_READER_PORT','19749'],['Explorer','/explorer'],['Read-only JSON-RPC','POST /api/rpc'],['WebSocket','/api/events']]}
   ]},
  {slug:'wallet-integration',group:'Integration',title:'Add OTH to a wallet',
   intro:'Discover native OTH and issued tokens using public addresses. Orethium uses its own ledger, signatures and address checksums. Wallets need a native adapter.',
   sections:[
    {title:'Identify the network',text:'Pin the genesis independently, compare the installation identifier and preserve address case. One OTH contains 1,000,000 micro-OTH. Each issued token also has six decimals.',
     code:init+"const chain = await node.network()\nif (chain.genesis !== process.env.OTH_GENESIS) throw Error('Wrong genesis')\nconsole.log(chain.network, chain.rpc, chain.events)\nconsole.table((await node.assets()).items)",lang:'JavaScript'},
    {title:'Load balances',text:'Use the full asset ID as your database key. Split available, staked and locked amounts. For pagination pass nextOffset as offset until it is null. Restart a multipage read if the tip changes.',
     code:init+"const address = process.env.OTH_ADDRESS\nconst p = await node.portfolio(address)\nconsole.log(p.native.liquid, p.native.staked, p.nfts)\nconsole.table(p.tokens.items)",lang:'JavaScript',
     rows:[['Method','Named parameters'],['oth_network','Empty object'],['oth_assets','Optional symbol, limit and offset'],['oth_portfolio','Address and optional paging'],['oth_credits','Height, optional address and paging'],['oth_quote','Symbol, side, amount, slippageBps and optional ttlSeconds']]},
    {title:'Follow finalized state',text:'Use events to trigger a fresh read. Reconcile missed blocks on reconnect. Never request a phrase or private key over RPC.',
     code:init+"const channel = node.events(event => console.log(event.type, event.height, event.tip))\nprocess.once('SIGINT', () => channel.close())",lang:'JavaScript',
     note:'Use the English words with the Orethium derivation. The vault password protects this local copy. There is no additional BIP39 passphrase. Back up the encrypted vault separately.'}
   ]},
  {slug:'exchange-integration',group:'Integration',title:'Integrate an exchange',
   intro:'Index explicit deposits, prepare a withdrawal and quote native OTH markets. Use test assets throughout integration.',
   sections:[
    {title:'Track deposit legs',text:'The adapter verifies the pinned committee, returned block bodies and subsequent certificates. Credit only approved symbols and addresses you control. Save eventId as a unique key and advance each block cursor in the same database transaction.',
     code:init+"import {connectExchange} from './sdk/exchange.mjs'\nconst desk = await connectExchange(node, process.env.OTH_GENESIS)\nconst result = await desk.scan({addresses:[process.env.OTH_ADDRESS],\n  symbols:['OTH'], confirmations:2,\n  commit:async block => console.log(block.cursor, block.credits)})\nconsole.log(result.cursor)",lang:'JavaScript',
     note:'This example prints events. Production accounting needs durable storage, asset approval and reconciliation. Swaps, staking, claims and contract effects are outside this delivery feed.'},
    {title:'Request a swap quote',text:'Buy spends OTH and sell spends the token. Set a maximum slippage in basis points. Review the output, minimum, creator fee and expiry before signing. This example uses 25 basis points and only reads.',
     code:init+"const market = (await node.assets()).items.find(item => item.market)\nif (market) console.log(await node.quote(market.symbol, {\n  side:'buy', amount:1000000, slippageBps:25, ttlSeconds:60\n}))",lang:'JavaScript'},
    {title:'Authorize withdrawals',text:'Use an isolated signer and your own authorization policy. The adapter builds a native or issued-token transfer with the pinned installation and an explicit nonce. Simulate the exact signed bytes on the full node. Confirm the transaction ID in committed history before retrying.',
     rows:[['Step','Operation'],['Offline signing','desk.withdrawal(wallet, approvedRequest)'],['Preflight','POST /api/simulate'],['Broadcast','POST /api/submit'],['Settlement','GET /api/transaction/{id}']],
     note:'An integration does not constitute an exchange listing, an endorsement or a liquidity commitment.'}
   ]},
  {slug:'preview-services',group:'Integration',title:'Start all local services',
   intro:'Launch four validators, the full node and a read-only Explorer. Include the optional pool viewer without running a miner.',
   sections:[
    {title:'Use the preview launcher',text:'Install the verified Build 23 Rust executable first. From the extracted orethium directory, run the command below or open Start-Preview.cmd on Windows. Close any older server using these ports first. The launcher keeps the original ledger directory and displays your local links. Press Ctrl+C once to stop the group.',
     code:"node tools/preview.mjs --pool",lang:'Shell',
     note:'The first pool launch creates an encrypted test operator account in a separate directory. Outside Windows, set OTH_KEY_PASSWORD and OTH_POOL_PASSWORD privately before first use. Keep a separate backup of each vault. Leave off --pool and unset OTH_POOL_DIR to skip the pool.'},
    {title:'Check the three services',text:'Go to Operations for a live comparison of validator height and the verified Explorer tip. The Explorer replays each signed block in another process. An offline reader keeps its last verified view. Its tip may lag while syncing. To add the seven-validator testnet, open another terminal, run npm run preview:testnet and choose Testnet in Network.',
     rows:[['Service','Local default','Setting'],['Wallet and full RPC','127.0.0.1:19748','OTH_PORT'],['Verified Explorer','127.0.0.1:19749','OTH_READER_PORT'],['Pool viewer','127.0.0.1:19849','OTH_DASH_PORT']]},
    {title:'Keep the installation pinned',text:'On later launches, supply the independently saved genesis hash. A mismatch stops startup before creating a replacement ledger. OTH_DATA selects your existing node directory. OTH_POOL_DIR selects a dedicated pool directory. An existing pool must belong to this network.',
     code:"$env:OTH_GENESIS = Read-Host 'Verified genesis hash'\nnode tools/preview.mjs --pool",lang:'PowerShell'},
    {title:'Inspect the pool',text:'The dashboard reads round history, accepted shares and confirmed payout references. It has no settlement or enrollment controls. Empty history is expected before workers submit valid tickets. Use the mining pool guide to authorize a worker and review claims manually.',
     code:"curl http://127.0.0.1:19849/api/rounds",lang:'Shell'}
   ]},
  {slug:'private-operators',group:'Integration',title:'Private validator hosts',
   intro:'Use four enrolled operators to rehearse a separate permissioned network. For the seven-seat configuration, follow network/COMMITTEE.md in the source package.',
   sections:[
    {title:'Rehearse on this computer',text:'Use the loopback exercise first. It assembles a new committee, checks the approved configuration and stops one proposer. Three remaining voters must finalize a payment. The restarted peer must catch up. All test data is separate from the preview.',
     code:"node network/server-check.mjs --private-rehearsal",lang:'Shell',
     note:'The test runs four independent processes on one physical host. It cannot measure latency, uptime or operator independence across four machines.'},
    {title:'Create the enrollment',text:'For a private test, each operator runs init-private on their own host using a new directory, their assigned ID and a fixed private IPv4 address. Use four separate peer ports. Keep the local HTTP port on loopback. Exchange only the public enrollment and approval files. The example shows operator one.',
     code:"node network/server.mjs init-private ./operator-1 1 10.20.0.11 28101 28201",lang:'Shell'},
    {title:'Approve the exact configuration',text:'Follow network/PRIVATE-HOSTS.md for the plan, approval and installation commands. Compare each public identity, address, port, treasury and plan pin through an independent channel. Each host must verify all four approvals. Configure the private network to allow peer connections only among these machines.',
     code:"$pin = Read-Host 'Independently approved plan pin'\nnode network/server.mjs serve-private ./operator-1 $pin",lang:'PowerShell',
     note:'The web preview and private enrollment are separate networks. Never publish a validator API, wallet vault or operator directory.'},
    {title:'Start the operator Explorer',text:'On the same host as a synced validator, point a separate reader at its local API. Check the signed plan pin and genesis hash independently. Compare the reader tip with the operator before indexing deposits.',
     code:"$pin = Read-Host 'Verified plan pin'\n$genesis = Read-Host 'Verified genesis hash'\nnode network/operator-reader.mjs 28201 $pin $genesis 19750",lang:'PowerShell'}
   ]},
  {slug:'deposit-index',group:'Integration',title:'Track exchange deposits',
   intro:'Save explicit incoming OTH and token deliveries in a watch-only SQLite journal. Each finalized block updates the delivery records and the checkpoint together.',
   sections:[
    {title:'Define a receiving policy',text:'Use a new private directory outside the source folder. Obtain the two network identifiers from a trusted record. Enter a complete mixed-case OTH public address you control. Confirmations count the delivery block. A setting of two requires one successor.',
     code:"$dir = New-Item -ItemType Directory -Path ../oth-desk -ErrorAction Stop\n$policy = Join-Path $dir.FullName 'policy.json'\n$db = Join-Path $dir.FullName 'deposits.sqlite'\n@{\n  genesis = Read-Host 'Genesis hash'\n  network = Read-Host 'Network digest'\n  addresses = @((Read-Host 'Receiving address'))\n  symbols = @('OTH')\n  confirmations = 2\n} | ConvertTo-Json | Set-Content -LiteralPath $policy -Encoding utf8",lang:'PowerShell',
     note:'Only include approved asset symbols. Never place passwords or signing material in a policy. Keep the policy and database together.'},
    {title:'Index certified deliveries',text:'Run init once. Sync resumes from the saved height and block hash. Follow polls the verified reader until you stop it. A changed policy or inconsistent history stops the scan. A unique identifier distinguishes each leg of a batch payment.',
     code:"node exchange/cli.mjs init $policy $db\nnode exchange/cli.mjs sync $policy $db\nnode exchange/cli.mjs follow $policy $db",lang:'PowerShell'},
    {title:'Reconcile the journal',text:'Compare the saved events with certified history. Review transfers between custody accounts separately before crediting customers. Delivery totals are cumulative. Use the portfolio API for spendable balances after outgoing transfers.',
     code:"node exchange/cli.mjs verify $policy $db\nnode exchange/cli.mjs history $policy $db\nnode exchange/cli.mjs balances $policy $db",lang:'PowerShell',
     note:'This index has no spending authority. External exchange integration requires its own accounting, authorization and settlement checks.'}
   ]},

  {slug:'mining-pools',group:'Integration',title:'Run a mining pool',
   intro:'Divide work between local devices, verify shares and reconcile signed OTH payouts. No public listener or mining starts on page load.',
   sections:[
    {title:'Create an operator account',text:'Start the full node first. From the project root in a second Windows terminal, enter the worker’s complete mixed-case payout address. Use new paths in a private directory outside the release tree. Keep the pool vault separate from wallet backups. Windows protects it with DPAPI. Other platforms require OTH_POOL_PASSWORD with at least 16 characters.',
     code:"$recipient = Read-Host 'Worker payout address'\nnode pool/operator.mjs init ../pool-data\nnode pool/operator.mjs enroll ../pool-data desk01 $recipient ../worker01.json\nnode pool/operator.mjs serve ../pool-data",lang:'PowerShell',
     note:'The worker file is a private access credential. Never include it in a QR code, commit it to source control or copy it to the offline app.'},
    {title:'Connect one device',text:'In a separate terminal, inspect the worker and ticket. Confirm the installation, pool and payout addresses. Type MINE to start continuous work. The worker waits when there is no budget. In a separate attended terminal, run node pool/operator.mjs auto ../pool-data and confirm AUTO PAY to enable automatic claims and proportional payouts for the reviewed roster. Stop each session with Ctrl+C.',
     code:"node pool/worker.mjs status ../worker01.json\nnode pool/worker.mjs run ../worker01.json",lang:'Shell',
     rows:[['Loopback POST','Purpose'],['/v1/job','One range of 65,536 candidates per ticket'],['/v1/share','One response with ordered, distinct candidates'],['/v1/status','Your shares, payment amount and transaction IDs']],
     note:'Worker requests use port 19848 and a bearer credential. The pool measures work with a share target of 13–16 bits. To claim a reward, a proof must meet the current network target of 18–22 bits. Bitcoin Stratum jobs and stock Bitcoin ASIC firmware use a different format.'},
    {title:'Use an offline worker',text:'Export a public ticket instead of running the desktop CPU worker. Load ticket.json in the offline app on the device. Start one session. Copy the full worker response into result.json on the computer, then submit that file. Pending tickets can be fetched again.',
     code:"node pool/worker.mjs export ../worker01.json ../ticket.json\n# After the device returns the response\nnode pool/worker.mjs submit ../worker01.json ../result.json",lang:'Shell'},
    {title:'Review and settle',text:'Read the report. Only a won round is ready for the claim. Enter the exact round ID when prompted. After finalization, review every payout and the actual reward in micro-OTH. To authorize the single batch payment, enter its approval digest. Inspect both transaction IDs in Explorer.',
     code:"node pool/operator.mjs report ../pool-data\n$round = Read-Host 'Winning round'\nnode pool/operator.mjs claim ../pool-data $round\n$approval = Read-Host 'Reviewed payment digest'\nnode pool/operator.mjs pay ../pool-data $round $approval",lang:'PowerShell',
     note:'This local pool uses one operator and zero fees. The pool receives the reward before distributing it. Participants trust the operator to pay. An expired round earns nothing. Keep the local node and worker port private.'}
   ]}
];

advancedGuides.push(...[
  {
    "slug": "suite",
    "group": "Protocol",
    "title": "Orethium 0.10 tools",
    "intro": "Open /suite to explore the local ledger and the new workflows. Use disposable accounts and test assets throughout.",
    "sections": [
      {
        "title": "Explore a local installation",
        "text": "Run the launcher from the project directory. It starts the node and separately verifying Explorer. The pool viewer starts with no active mining. Keep all three listeners on loopback.",
        "code": "node tools/preview.mjs --pool",
        "lang": "Shell",
        "rows": [
          [
            "Page",
            "What to check"
          ],
          [
            "/suite",
            "Historical block activity and CSV export"
          ],
          [
            "/security/shield",
            "Trusted contacts, standby and pending transfers"
          ],
          [
            "/commerce",
            "Vesting, milestones and routed exchange"
          ],
          [
            "/notes",
            "Sealed text with a separately shared key"
          ],
          [
            "/certificates",
            "Versioned file commitments"
          ],
          [
            "/proposals",
            "Improvement proposals and public voting"
          ]
        ]
      },
      {
        "title": "Check identity and finality",
        "text": "Check your genesis hash against an independently kept record. Resolve names immediately before a payment and include the returned revision in the signed action. Test actions use integer millionths. Both signatures must verify before execution.",
        "code": "import {Orethium} from './sdk/index.mjs'\nconst reader=new Orethium('http://127.0.0.1:19749')\nconsole.log(await reader.network())",
        "lang": "JavaScript"
      },
      {
        "title": "Reproduce the workflow",
        "text": "The following tests create fresh validators and browser profiles. They require local Chrome, Node.js 24.21 or later and installed development dependencies.",
        "code": "node tools/suite-ui.mjs\nnode tools/shield-ui.mjs\nnode tools/commerce-ui.mjs",
        "lang": "Shell"
      }
    ]
  },
  {
    "slug": "names-connect",
    "group": "HTTP API",
    "title": "Names and wallet requests",
    "intro": "Prepare a transaction for explicit review in a local wallet. No application receives a secret key.",
    "sections": [
      {
        "title": "Names and ownership",
        "text": "Register three to 24 lowercase letters or digits followed by .oth. Start with a letter. Names last 365 days and can be renewed in the last 30 days. The recipient must accept a transfer within one day or before expiry. Re-resolve after any ownership or revision change.",
        "code": "import {Orethium} from './sdk/index.mjs'\nimport {payResolvedName} from './sdk/connect.mjs'\nconst node=new Orethium()\nconst {network}=await node.network()\nconst entry=await node.request('names/riverside.oth')\nconsole.log(payResolvedName(entry, 500000, network))",
        "lang": "JavaScript",
        "note": "Register riverside.oth first. Confirm the full owner address independently."
      },
      {
        "title": "Create a request file",
        "text": "Export the result as JSON. In /connect, verify the address, amount and reference before approving it. Use a unique reference for each order. The ledger allows only one payment for the exact address, reference and amount across all payers.",
        "code": "import {requestPayment} from './sdk/connect.mjs'\nconst request=requestPayment({network,to,amount:3500000,\n  reference:'order-4021',expiresAt:Date.now()+900000})\nconsole.log(JSON.stringify(request))",
        "lang": "JavaScript",
        "note": "Supply the network digest and merchant address. A request file is unsigned. It cannot authorize a payment or authenticate a merchant."
      },
      {
        "title": "Confirm a receipt",
        "text": "Check the network, full recipient, action, amount, reference and block. Record each event identifier once. The exchange directory includes an optional local notification receiver and delivery journal. Sign webhook deliveries with a separate hybrid key."
      }
    ]
  },
  {
    "slug": "shield-commerce",
    "group": "Protocol",
    "title": "Shield and Commerce",
    "intro": "Understand spending restrictions, pending transfers and conditional settlement.",
    "sections": [
      {
        "title": "Delay and release",
        "text": "Shield reserves OTH at confirmation. The sender can cancel before maturity. A release transaction after maturity pays the original recipient. A cancellation leaves the daily debit counted. Add a contact in advance and wait for activation before restricting destinations.",
        "rows": [
          [
            "Action",
            "Signed fields"
          ],
          [
            "shieldSend",
            "to, amount, delayMs"
          ],
          [
            "shieldCancel",
            "id"
          ],
          [
            "shieldRelease",
            "id"
          ],
          [
            "shieldNominate",
            "backup"
          ],
          [
            "shieldEnroll",
            "owner, id"
          ]
        ]
      },
      {
        "title": "Standby authority",
        "text": "Enrollment requires consent from the standby wallet and a waiting period. One suspension lasts 48 hours. The original controller may veto handover. Recovery needs a separate signed claim during the second day. A compromised controller may oppose recovery. Keep standby devices independent."
      },
      {
        "title": "Streams and stages",
        "text": "Streams irrevocably fund OTH or an issued token. Accrual begins at the start, becomes claimable at the cliff and settles the remainder at the end. Milestones are signed OTH releases by the payer. After expiry the payer may reclaim the unpaid remainder."
      },
      {
        "title": "Two-pool routing",
        "text": "Swap one issued asset for another through OTH. Review both fee policies, the signed intermediate and final price bounds, deadline and full debit against your daily OTH cap. Both legs must succeed or the ledger discards both."
      }
    ]
  },
  {
    "slug": "credentials-notes",
    "group": "Protocol",
    "title": "File records and sealed text",
    "intro": "Keep original files on your device. Separate public metadata from encrypted content.",
    "sections": [
      {
        "title": "File history",
        "text": "The browser hashes up to 64 MiB locally. Submit a title, category, byte size and SHA-256 digest. A subsequent version must reference the current unrevoked head signed by the same account. Revoking a certificate leaves history visible. Verify issuer identity independently.",
        "code": "import {Orethium} from './sdk/index.mjs'\nconst node=new Orethium()\nconst result=await node.request('certificates/'+digest)\nconsole.table(result.items)",
        "lang": "JavaScript",
        "note": "Use a lowercase 64-character SHA-256 digest. The lookup reveals that digest to the node."
      },
      {
        "title": "Seal and read",
        "text": "AES-256-GCM binds the public network, sender and recipient to each note. Share the random one-time key separately. Only the ciphertext, IV and addressing metadata enter the signed transaction. Both wallet signatures remain mandatory. Payment amounts and accounts remain public."
      },
      {
        "title": "Key handling",
        "text": "Anyone with the key and ciphertext can read the message. The page clears its display when you leave or lock the wallet. A compromised device or web origin can still see the key. Keep actual private data out of the devnet."
      }
    ]
  },
  {
    "slug": "certified-operations",
    "group": "Protocol",
    "title": "Compact reads and approvals",
    "intro": "Check a historical block, review software and distinguish governance advice from upgrade authority.",
    "sections": [
      {
        "title": "Binary block retrieval",
        "text": "The compact transport encodes public transaction materials once where possible. Verification restores the original block and validates its certificate and transaction signatures. A light read provides historical inclusion. The verifying reader replays all transitions.",
        "code": "$pin = Read-Host 'Trusted genesis hash'\nnode tools/light10.mjs $pin 1 http://127.0.0.1:19749 http://127.0.0.1:19748",
        "lang": "PowerShell"
      },
      {
        "title": "Approval rehearsal",
        "text": "Each release proposal binds the sequence, version and artifact digests to a pinned panel. The rehearsal requires three of four separate hybrid approvals. It tests an observation window and rollback floor with disposable keys and synthetic time.",
        "code": "node tools/release10.mjs demo",
        "lang": "Shell",
        "note": "A successful rehearsal supplies no independent release approval."
      },
      {
        "title": "Stake-weighted proposals",
        "text": "An OIP captures active delegation weights at submission. Each eligible account can cast one public vote within seven days. Participation must reach one third of the snapshot. A majority in favor enters a 48-hour review delay. No decision executes code or spends treasury funds."
      },
      {
        "title": "Work accounting",
        "text": "A pool can weight shares by their target. The network target starts at 18 bits and can rise to 22 after an approved adjustment proposal is executed. It stays fixed within an epoch. Changing the target leaves the issuance schedule unchanged. Verify paid-round signatures and the certified payout before treating a receipt as settled."
      }
    ]
  }
]);
