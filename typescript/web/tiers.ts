// Shared by the UI and every local validator. Tier numbers follow the SOL
// creator schedule published at https://pump.fun/docs/fees (7 Dec 2026).
// Orethium uses whole test OTH thresholds and the actual fixed token supply.
// Rows are [inclusive lower FDV bound in OTH, thousandths of one percent].
export const CREATOR_TIERS = Object.freeze([
  [0,300], [420,950], [1470,900], [2460,850], [3440,800],
  [4420,750], [9820,700], [14740,650], [19650,600], [24560,550],
  [29470,500], [34380,450], [39300,400], [44210,350], [49120,300],
  [54030,275], [58940,250], [63860,225], [68770,200], [73681,175],
  [78590,150], [83500,125], [88400,100], [93330,75], [98240,50],
].map(row => Object.freeze(row)));

export function creatorFeeMilliPct(pool:{tiered:boolean;creatorFeeBps?:number;supply:number;oth:number;token:number}):number {
  if (!pool.tiered) {
    const rate = pool.creatorFeeBps === undefined ? 0 : pool.creatorFeeBps;
    if (!Number.isSafeInteger(rate) || rate < 0 || rate > 500) throw Error('Invalid fixed creator fee');
    return rate*10;
  }
  if (![pool.supply,pool.oth,pool.token].every(value => Number.isSafeInteger(value) && value > 0))
    throw Error('A tiered quote needs a positive supply and both reserves');
  // Multiplication occurs before integer division. The price never rounds at
  // a floating-point boundary even when reserves are near their upper limit.
  const fdv = BigInt(pool.supply)*BigInt(pool.oth)/(BigInt(pool.token)*1_000_000n);
  for (let i = CREATOR_TIERS.length-1; i > 0; i--) {
    if (fdv >= BigInt(CREATOR_TIERS[i][0])) return CREATOR_TIERS[i][1];
  }
  return CREATOR_TIERS[0][1];
}
