// Contextual help only. The application renders these strings as plain text.
export const education:Record<string,{title:string;text:string;items:{question:string;answer:string}[]}> = {
  wallet: {
    title: 'Your first transfer',
    text: 'Back up your wallet, claim test coins and send a small amount to a second wallet you control.',
    items: [
      {
        question: 'Which part of my address should I copy?',
        answer: 'Copy all 61 characters. The prefix is uppercase OTH. The next 58 characters are case-sensitive. Compare the full destination with the recipient’s copy before confirming.'
      },
      {
        question: 'What does my backup contain?',
        answer: 'It contains your encrypted wallet key. Save one backup per wallet and keep each password separately. Balances belong to the selected network. Importing a key does not move coins between installations.'
      },
      {
        question: 'Why is my testnet balance different?',
        answer: 'Devnet and testnet have separate ledgers. Choose a fresh wallet for the pilot and request 100 test OTH there. The balance disappears when the pilot exits. Your devnet ledger stays in place.'
      },
      {
        question: 'Why is a saved wallet missing?',
        answer: 'Check the browser profile, server address and port. Each combination has separate storage. If you cleared site data, import your encrypted backup and enter its original password.'
      }
    ]
  },
  media:{
    title:'Before you sign',
    text:'Choose Publish to share content publicly or Sign proof to keep the source file on your device.',
    items:[
      {question:'Can I delete a publication?',answer:'There is no deletion action. Review every word, image and file before you confirm. A recipient tag is public.'},
      {question:'What leaves my device with a proof?',answer:'The exported JSON includes your statement, address, network, public key, signature and optional file digest. Share it only with the intended verifier.'},
      {question:'What does verification establish?',answer:'The signature matches a wallet and the supplied bytes match the digest. Check the signer separately before relying on a claim.'}
    ]
  },
  'tokens/controls':{
    title:'Control your balance',text:'These actions apply to issued tokens. OTH balances and the native supply are separate.',
    items:[
      {question:'What happens when I approve a spender?',answer:'That wallet can move up to the remaining cap before expiry, subject to your available balance. Revoke a grant when it is no longer needed.'},
      {question:'How do I unlock my tokens?',answer:'After the unlock time, select the lock and sign a release. You cannot use locked units in transfers, burns or swaps.'},
      {question:'Can I cancel a burn?',answer:'A finalized burn is permanent. Check the amount and exact symbol before signing.'}
    ]
  },
  'security/sign-in':{
    title:'Check the request',text:'Confirm the origin, wallet address and statement before signing a short-lived challenge.',
    items:[
      {question:'Can this session send funds?',answer:'No. The handle works only for the local session check and sign-out requests.'},
      {question:'Can a saved proof be used here?',answer:'No. Each sign-in requires a fresh challenge and a different signing purpose.'},
      {question:'When do I have to sign again?',answer:'After ten minutes, a server restart or sign-out. The server may also evict older sessions when its limit is reached.'}
    ]
  },
  explorer: {
    title: 'Trace a payment',
    text: 'Use the transaction ID on your receipt to check the sender, recipient, amount and block that recorded the payment.',
    items: [
      {
        question: 'What can I search for?',
        answer: 'Paste a token symbol, full wallet address, transaction ID or block hash, or enter a block number. Keep mixed-case addresses exactly as copied. An unused address may have no record yet.'
      },
      {
        question: 'Who confirmed the transaction?',
        answer: 'Open the transaction, follow its block number and check Signed by. Each listed validator signed that block. View signed block opens the full record, including the signatures.'
      },
      {
        question: 'How are popular tokens ranked?',
        answer: 'The list counts distinct swap traders, then gross OTH volume and direct transfers. A wallet count cannot identify unique people. The watchlist stays in this browser.'
      },
      {
        question: 'Why does one payment have many credits?',
        answer: 'A batch payout uses one transaction ID for every recipient. Choose the same network as the sender, check the block and match your own address and amount to its list of credits.'
      },
      {
        question: 'What does the nonce tell me?',
        answer: 'The nonce counts accepted transactions sent by an account. Incoming funds leave it unchanged. If an app times out, search for the original transaction before sending another payment.'
      }
    ]
  },
  network: {
    title: 'Check the validator group',
    text: 'Devnet needs three votes from four validators. The optional testnet needs five from seven. Each hybrid vote carries two signatures.',
    items: [
      {
        question: 'Why has the block height stopped changing?',
        answer: 'This network creates blocks on demand. A transfer or an empty block proposal advances the height. Simply viewing a balance leaves the chain unchanged.'
      },
      {
        question: 'How can I test a validator restart?',
        answer: 'On devnet, start with all four online. Stop one validator and propose an empty block. Check for three distinct votes in Explorer. Start the stopped validator and watch its height catch up.'
      },
      {
        question: 'What happens if two validators are offline?',
        answer: 'Devnet pauses with two remaining. Testnet can continue with five. If a provider drops out, check the active source and latest finalized height. Look up a pending transaction by ID before trying again.'
      },
      {
        question: 'Does a small cache remove old payments?',
        answer: 'The default cache holds eight recent blocks plus genesis. Older records stay on disk. Optional pruning requires verified archive copies. Account data and explorer indexes can still grow.'
      }
    ]
  },
  lab: {
    title: 'Read the measurements',
    text: 'These results come from saved tests on one computer. Opening the page does not start a benchmark or change your balances.',
    items: [
      {
        question: 'Which number includes signing and confirmation?',
        answer: 'Finalized throughput counts distinct payments from signing through commit. The separate execution test starts with signed transactions and leaves out validator voting and disk writes.'
      },
      {
        question: 'What does the 98.41% saving measure?',
        answer: 'One sender paid 64 recipients on devnet. One payout used 268,682 bytes of signed block JSON. The same credits across 64 separate blocks used 16,850,927 bytes. Database overhead, backups and network traffic were excluded.'
      },
      {
        question: 'How do I read P95 latency?',
        answer: 'At least 95% of the measured batches finished within that time. Each sample covers a whole batch. A payment made through the website also involves browser and HTTP work.'
      },
      {
        question: 'Why can the same test give a different result?',
        answer: 'Hardware, other running programs and shared accounts affect timing. Payments to one merchant share a balance, while separate sender and recipient pairs can run in parallel.'
      }
    ]
  },
  tokens: {
    title: 'Choose an asset type',
    text: 'Use a token for interchangeable units and a collectible for an individual ownership record. Both are local test assets.',
    items: [
      {
        question: 'Who receives swap fees?',
        answer: 'The token issuer selects one destination at launch. Choose the creator, up to eight split wallets, a named test address or eligible holders. Direct OTH payments and direct token transfers carry no creator fee.'
      },
      {
        question: 'How do I choose a token symbol?',
        answer: 'Use 2–12 uppercase letters and digits, beginning with a letter. Each symbol can be used once. OTH is reserved for the native coin.'
      },
      {
        question: 'Can I increase the supply later?',
        answer: 'No. The issuer receives the entire initial supply. Holders can burn their own units permanently. Check the amount before you sign. Issuing a token leaves the amount of issued OTH unchanged.'
      },
      {
        question: 'What happens to a collectible when I transfer it?',
        answer: 'The owner changes while the identifier, creator and optional metadata reference stay the same. Only the reference is recorded. The network does not store the linked file.'
      }
    ]
  },
  swap: {
    title: 'Review a trade',
    text: 'Each local pool holds OTH and one issued token. The ratio of those reserves and the size of your order determine the quote.',
    items: [
      {
        question: 'Why is there no pool for my token?',
        answer: 'Only the issuer can open the one pool for that symbol. Supply both OTH and tokens to initialize it. The opening position stays locked. Later providers can withdraw their unlocked units in Liquidity.'
      },
      {
        question: 'What does maximum slippage protect?',
        answer: 'It sets the least you will accept. If the quote is 100 tokens, a 0.50% tolerance requires at least 99.5 tokens. A tighter limit can cause more orders to fail when reserves change.'
      },
      {
        question: 'Why did my quote change or expire?',
        answer: 'Each trade changes the reserves. The quote includes the 0.30% pool fee and any token-specific creator fee. A signed ceiling protects you if the tier rises. The wallet gives the swap two minutes to complete. Review a fresh quote after expiry.'
      }
    ]
  },
  contracts: {
    title: 'Try a small program',
    text: 'A contract stores one public integer. Each successful call takes an input, updates the stored value and increments the call count.',
    items: [
      {
        question: 'What should I try first?',
        answer: 'Deploy Running total under a new name. Call it with 5, then with 7. Starting from zero, the value should reach 12 after two calls if nobody else has called it.'
      },
      {
        question: 'Can another wallet change my program’s value?',
        answer: 'Yes. The owner field identifies the deployer. Any wallet can sign a valid call to a public program. Keep private information and financial records out of its state.'
      },
      {
        question: 'Why was my WebAssembly file rejected?',
        answer: 'The runtime accepts a small integer-only format with a single step function. Imports, loops, external memory and network access are unavailable. Compare the module with a supplied template.'
      }
    ]
  },
  payments: {
    title: 'Match invoices to transfers',
    text: 'Create a request, copy its link and open it with a second wallet on this computer. Each invoice gets its own reference.',
    items: [
      {
        question: 'When should I use Batch pay?',
        answer: 'Use it to pay multiple distinct addresses from one wallet. Check each row and the total. One signature pair covers the whole payout. Devnet allows up to 2,048 recipients. The pilot starts at 512.'
      },
      {
        question: 'Why does a payment still show as waiting?',
        answer: 'The recipient, exact amount and full reference must match one finalized transfer. A changed memo or two partial payments will leave the invoice waiting. Check the transfer in Explorer.'
      },
      {
        question: 'Can I scan the QR code on another phone?',
        answer: 'The invoice link points to this computer’s loopback address. Another device would look for a node on itself. Use another wallet in a browser on this computer.'
      },
      {
        question: 'Who can see my invoice details?',
        answer: 'Wallet invoices stay in this browser. The merchant API stores its invoices on the local server. After payment, the amount, addresses and memo appear in the ledger. Use a short reference without personal details.'
      }
    ]
  },
  staking: {
    title: 'Understand bonded OTH',
    text: 'Choose a validator and delegate test OTH. The bond becomes active at the next ten-block boundary and starts earning a share of the local reward reserve.',
    items: [
      {
        question: 'How does bonding affect a transfer?',
        answer: 'If you have 1,000 OTH and bond 250, you can spend up to 750 OTH before other limits apply. Release bonded coins first if you need a larger available balance.'
      },
      {
        question: 'When can I release my coins?',
        answer: 'Choose the validator you delegated to. Released funds are available at finalization. Pending units leave first. Releasing active units before the next boundary forfeits their unsettled earnings.'
      },
      {
        question: 'Will I earn rewards or become a validator?',
        answer: 'At most 25 test OTH per ten blocks comes from the reserve. A delegation made at block 1 activates at block 10 and first earns at block 20. Claim your accrued share to make it spendable. Delegation does not add you to the four-validator committee.'
      }
    ]
  },
  agents: {
    title: 'Set a spending permission',
    text: 'Give another wallet permission to pay one recipient from your OTH balance. The agent uses its own key for each payment.',
    items: [
      {
        question: 'Does a permission automatically send funds?',
        answer: 'No. The agent must submit each payment. Your available balance, daily OTH limit and remaining permission budget must all cover the amount.'
      },
      {
        question: 'When does the budget reset?',
        answer: 'Each period starts from the time the permission was created. A 10 OTH daily budget renews every 24 hours. Unused amounts expire. Choose No reset for one budget across the full term.'
      },
      {
        question: 'How do I change the recipient?',
        answer: 'Revoke the old permission, wait for confirmation and issue a new one with the correct address. Revocation blocks future spending. Already finalized payments remain in the ledger.'
      }
    ]
  },
  governance: {
    title: 'Run an advisory poll',
    text: 'A proposal opens a seven-day vote. The results record community preferences on this local network.',
    items: [
      {
        question: 'Who can propose or vote?',
        answer: 'An address with a positive available or bonded OTH balance can participate. Each funded address gets one vote per proposal, regardless of the amount it holds.'
      },
      {
        question: 'Can I change a vote?',
        answer: 'A finalized vote cannot be changed. Review the proposal and your selection before signing. Votes are visible in the local ledger.'
      },
      {
        question: 'What happens when voting closes?',
        answer: 'The final yes and no counts remain visible. Polls cannot spend treasury funds, install an upgrade or change validator membership.'
      },
      {
        question: 'How does an operator receive a service grant?',
        answer: 'A sponsor reserves test OTH and supplies a report digest in Council actions. Voters with active stake review the report. After review, execution pays the operator if the vote passes or refunds the sponsor.'
      }
    ]
  },
  security: {
    title: 'Protect an account',
    text: 'Set a daily OTH limit for spending and choose guardians in advance if you want a recovery option after losing your key.',
    items: [
      {
        question: 'Which payments count toward my daily limit?',
        answer: 'Transfers, agent payments, sponsor fees, OTH deposits into vaults or pools and token purchases count. Bonding, token transfers and collectible transfers are outside this limit. The spending day resets at midnight UTC.'
      },
      {
        question: 'When does a limit change take effect?',
        answer: 'A new restriction or lower limit takes effect at confirmation. Raising an existing limit or switching it off takes 24 hours. Enter zero to request removal.'
      },
      {
        question: 'How does guardian recovery work?',
        answer: 'Choose 2–8 distinct guardians. Once the required number approve the same replacement key, a 24-hour wait begins. The current controller may cancel before the replacement key claims the account.'
      },
      {
        question: 'What should I do after a claim?',
        answer: 'Unlock the replacement wallet and select the original account under Sign for. Your address and balances remain. Configure guardians again and review any spending permissions you need to reissue.'
      }
    ]
  },
  faucet: {
    title: 'Fund a test wallet',
    text: 'Devnet transfers 1,000 OTH per request from its treasury. The pilot wallet has a separate dispenser for 100 test OTH per request. Test coins have no market value.',
    items: [
      {
        question: 'Which address should I enter?',
        answer: 'Copy the complete address from Receive in the destination wallet. Keep the uppercase OTH prefix and the exact case of the remaining 58 characters. Never paste a password or backup file.'
      },
      {
        question: 'Does the faucet create new coins?',
        answer: 'No. Devnet genesis set aside 149,960,000 OTH for the treasury, 50,000,000 for rewards and 40,000 for validator bonds. The faucet and the pilot dispenser both move existing coins.'
      },
      {
        question: 'How can I check that a request succeeded?',
        answer: 'Open the receipt in Explorer and compare the recipient with your wallet. If confirmation was interrupted, check the address history before requesting more test coins.'
      }
    ]
  },
  ecosystem: {
    title: 'Explore with two wallets',
    text: 'Create two test wallets and back up both. Switch between them to see the sender’s and recipient’s views of the same local ledger.',
    items: [
      {
        question: 'How can I test a checkout?',
        answer: 'Fund one wallet with the faucet. Create a payment request in the other wallet. Open the link with the funded wallet, pay it, then switch back to check the invoice status.'
      },
      {
        question: 'How can I test a token market?',
        answer: 'Issue a fixed-supply token in Assets. Open a pool in Exchange using a small amount of that token and test OTH. The initial position stays locked. Try a swap from the second wallet.'
      },
      {
        question: 'Which activity is shared across apps?',
        answer: 'Finalized transfers, permissions, assets and votes appear on one installation’s ledger. Wallet invoices stay in the current browser profile. Merchant API invoices use the local server database.'
      }
    ]
  }
};
