import type {Account, Kind, TokenEvent, Allowance, Certificate, Escrow, Pool, Token, Tx, Wallet} from '../../sdk/index.mjs';
export type {Kind, TokenEvent, Allowance, Certificate, Escrow, Pool, Token, Tx, Wallet};
export type LocalAccount = Account & {
  rotation?: {newKey:string;expiresAt:number};
  shield?: {standby?:{backup:string;createdAt:number;id:string;readyAt:number|null};incident?:{id:string;vetoed:boolean;claimAt:number;endsAt:number}};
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
export type Stream = {from:string;to:string;claimed:number;amount:number;symbol:string};
export type TokenLock = {owner:string;unlockAt:number;amount:number};
export type Change = {
  title:string;summary:string;closes:number;reviewAt:number;yes:number;no:number;total:number;
  ballots:Record<string,boolean>;weights:Record<string,number>;height:number;digest:string;
  terms?:{rule?:string;role?:string;evidence?:string;to?:string;amount?:number};settled?:{outcome:string};
};
export type NameRecord = {owner:string;until:number;revision:string;offer?:{to:string;until:number}};
export type ShieldTransfer = {id:string;from:string;to:string;amount:number;status:string;releaseAt:number;settledAt?:number;settlement?:string};
export type Claim = {id:string;from:string;nonce:number;action:{type:'mine';epoch:number;network:string;solution:number}};
export type FeeDraft = {mode:string;charity?:string;name?:string;shares?:{address:string;bps:number}[]};
