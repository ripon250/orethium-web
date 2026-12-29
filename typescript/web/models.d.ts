import type {Account, Kind, TokenEvent, Allowance, Certificate, Escrow, Pool as PoolBase, Token as TokenBase, Tx, Wallet} from '../../sdk/index.mjs';
export type {Kind, TokenEvent, Allowance, Certificate, Escrow, Tx, Wallet};
// The UI frequently indexes dictionary data with addresses obtained from
// Object.keys. Missing entries have to be handled at the point of lookup.
type Amounts = Record<string,number>;
export type Token = Omit<TokenBase,'balances'|'feePaid'|'holderSnapshot'|'allowances'> & {
  balances:Amounts;feePaid:Amounts;holderSnapshot:Amounts;allowances?:Record<string,Record<string,Allowance>>;
};
export type Pool = Omit<PoolBase,'positions'> & {positions?:{total:number;balances:Amounts}};

export type LocalAccount = Omit<Account,'shield'> & {
  delegations?:Record<number,{amount:number;active:number}>;recovery?:{newKey:string;approvals:string[];readyAt:number};
  rotation?: {newKey:string;expiresAt:number};
  shield?: {contacts:Record<string,number>;restricted:boolean;exit?:{id:string;readyAt:number};standby?:{backup:string;createdAt:number;id:string;readyAt:number|null};incident?:{id:string;vetoed:boolean;claimAt:number;endsAt:number}};
};
export type Guide = {
  slug:string; group:string; title:string; intro:string;
  sections:{title:string; text:string; code?:string; lang?:string; rows?:string[][]; note?:string}[];
};
export type NFT = {id:string;owner:string;creator:string;name:string;uri:string};
export type Grant = {id:string;agent:string;owner:string;to:string;revoked:boolean;spent:number;limit:number;periodMs:number;expiresAt:number};
export type Sponsorship = {id:string;beneficiary:string;sponsor:string;revoked:boolean;spent:number;limit:number;expiresAt:number};
export type Multisig = {id:string;members:string[];threshold:number;balance:number};
export type Approval = {id:string;proposer:string;vault:string;amount:number;to:string;status:string;approvals:string[];expiresAt:number};
export type Proposal = {id:string;title:string;author:string;endsAt:number;votes:Record<string,boolean>;yes:number;no:number};
export type Program = {id:string;name:string;owner:string;value:number;calls:number};
export type Safe = {id:string;key:string;owner:string;balance:number;createdAt:number};
export type Order = {token:number;oth:number;maxCreatorFeeMilliPct:number;side:'buy'|'sell';height:number;symbol:string;maker:string;expiresAt:number};
export type Stream = {id:string;reference:string;cliffAt:number;startsAt:number;endsAt:number;from:string;to:string;claimed:number;amount:number;symbol:string};
export type TokenLock = {owner:string;unlockAt:number;amount:number};
export type Change = {
  author:string;title:string;summary:string;closes:number;reviewAt:number;yes:number;no:number;total:number;
  ballots:Record<string,boolean>;weights:Record<string,number>;height:number;digest:string;
  terms:{rule?:string;role?:string;evidence?:string;to?:string;amount?:number};settled?:{outcome:string};
};
export type NameRecord = {owner:string;until:number;revision:string;offer?:{to:string;until:number}};
export type ShieldTransfer = {id:string;from:string;to:string;amount:number;status:string;releaseAt:number;settledAt?:number;settlement?:string};
export type Claim = Tx & {id:string;from:string;nonce:number;action:{type:'mine';epoch:number;network:string;solution:number}};
export type FeeDraft = {mode:string;charity?:string;name?:string;shares?:{address:string;bps:number}[]};

import type * as SDK from '../../sdk/index.mjs';
import type { Controls } from './app.js';
export type { Studio } from './app.js';
export type UI<K extends keyof Controls> = Pick<Controls,K>;
export type Head = Controls['head'];
export type Validator = SDK.Validator;
export type Fields = Record<string,string>;
export type WalletKey = Parameters<typeof import('../client/browser.js').sign>[0];
export type Payment = {to:string;amount:number};
export type PaymentRequest = {recipient?:string;units:number;memo:string};
export type Invoice = PaymentRequest & {id:string;created:number;reference:string;status:string;payments:{id:string;height:number}[]};
export type Anchor = {height:number;network:string;genesis:string;tip:string;hybrid:boolean};
export type Policy = {symbol:string;tiered?:boolean;creatorFeeBps?:number;feePolicy?:FeeDraft} & Partial<Pick<Token,'balances'|'feeVault'|'holderSnapshot'|'feePaid'|'owner'|'lastPayout'|'lastFee'|'creatorFees'>>;
export type Draft = {type:string;guardians?:string[];[field:string]:unknown};
// The inspector projects fields from different finalized action kinds after
// selecting the matching kind. Drafts and signed requests are kept separate.
export type Action = Draft & Policy & {name:string;delayMs:number;mode:'enable'|'schedule'|'cancel'|'disable';stage:number;minOut:number;minBridge:number;sellFeeCap:number;buyFeeCap:number;cliffAt:number;
  kind:Kind;title:string;caption:string;mime:string;size:number;amount:number;id:string;to:SDK.Address;from:SDK.Address;maker:SDK.Address;owner:SDK.Address;spender:SDK.Address;
  symbol:string;side:'buy'|'sell';outputSymbol:string;shares:number;supply:number;network:string;until:number;
  startsAt:number;endsAt:number;oth:number;token:number;expiresAt:number;maxCreatorFeeMilliPct:number;
  part:number;parts:number;plan:string;payments:Payment[];memo:string;ciphertext:string;digest:string;recipient:string;
};
export type Form = HTMLFormElement & {elements:HTMLFormControlsCollection & Record<string,HTMLInputElement>};
export type Pending = {action?:Draft;batch?:Draft[];from:string;nonce:number;tip?:string};
export type Entry = Omit<Tx,'publicKey'|'chainId'|'signature'|'action'> & {
  action:Action;maker?:string;settlementHeight:number;paymentStatus?:'staged'|'settled'
};
export type Block = Omit<SDK.Receipt,'txs'|'votes'> & {txs:Entry[];votes:(number|{id:number})[]};
export type SignedBlock = Omit<SDK.Block,'txs'> & {txs:Array<Entry & Tx>};
export type Transfer = Entry & {height:number;time:number};
export type Job = {network:string;from:string;nonce:number;epoch:number;networkBits?:number;format?:string};
export type Mining = SDK.Emission;
export type State = {
  network:string;chainId:string;token:string;height:number;timestamp:number;supply:number;issued:number;treasury:string;
  emission:Mining;economy:SDK.LedgerState['economy'] & {
    participation?:{start:number|null;members:number[]};
    validators:{id:number;address:string;selfStake:number;active:number;delegated:number;rewards:number;slashed:number}[];
    epochReward:number;epochLength:number;evidence:Record<string,{validator:number;height:number;penalty:number}>;
  };difficulty:{bits:number;startsEpoch:number};
  blocks:Block[];validators:Validator[];validatorKeys:string[];accounts:Record<string,LocalAccount>;
  tokens:Record<string,Token>;pools:Record<string,Pool>;nfts:Record<string,NFT>;
  contracts:Record<string,Program>;examples:{name:string;code:string;description:string}[];
  payments:Record<string,Approval>;multisigs:Record<string,Multisig>;sponsorships:Record<string,Sponsorship>;
  proposals:Record<string,Proposal>;changes:Record<string,Change>;grants:Record<string,Grant>;
  safes:Record<string,Safe>;escrows:Record<string,Escrow>;shieldSends:Record<string,ShieldTransfer>;
  streams:Record<string,Stream>;limitOrders:Record<string,Order>;milestones:Record<string,Milestone>;
  certificates:Record<string,Certificate>;names:Record<string,NameRecord>;
  validatorCount:number;readOnly:boolean;pruned:boolean;connected:boolean;firstHeight:number;profile:string;
  serverTime?:number;nodeStarted:number;vault:string;recentPerformance:SDK.PerformanceSample;
};
export type Milestone={stages:number;releases:string[];expiresAt:number;reference:string;refund?:string;id:string;status:string;from:string;to:string;amount:number;createdAt:number};
export type Mesh = {
  status:{connected:boolean;quorum:number;profile:string;sourceIndex:number;tip:string;height:number};
  providers:{id:number;index:number;ready:boolean;height:number;hash:string}[];
};

export type {Market,Proof,Challenge,PerformanceSample} from '../../sdk/index.mjs';
export type Nomination=NonNullable<NonNullable<LocalAccount['shield']>['standby']>;
export type Incident=NonNullable<NonNullable<LocalAccount['shield']>['incident']>;
