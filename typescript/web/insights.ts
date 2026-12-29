import type * as M from './models.js';
import { findAll } from './dom.js';
import {icon} from './icons.js';

// Decorative geometry is separate from the real figures shown in each card.
function orbit(kind:string){
  const gold=kind==='coin';
  const hue=gold?'#ffcd6c':'#a780ff';
  const letters=gold?'gold':'iris';
  const arcs=Array.from({length:3},(_,i)=>`<g transform="translate(210 114) rotate(${-13+i*9})">
    <ellipse rx="${144+i*26}" ry="${26+12*i}" stroke="${hue}" opacity=".32"/>
    <ellipse class="halo-line" rx="${144+i*26}" ry="${26+12*i}" stroke="url(#${letters}Line)" stroke-width="1.8" stroke-dasharray="26 44 6 104 2 611"/>
    </g>`).join('');
  return `<svg class="orbit-field" viewBox="0 0 420 220" fill="none" aria-hidden="true">
    <defs><linearGradient id="${letters}Line"><stop stop-color="${hue}"/><stop offset=".55" stop-color="#fffff9"/><stop offset="1" stop-color="${hue}"/></linearGradient></defs>
    ${arcs}
    ${Array.from({length:37},(_,i)=>`<circle cx="${(i*113+14)%420}" cy="${(i*167+28)%202}" r="${i%5===0?1.5:.8}" opacity="${.35+(i%4)/6}" fill="${hue}"/>`).join('')}
    </svg>`;
}
function shield(){
  // Stacked bevels, inlaid check mark and two isolated signature paths.
  const shape='M110 8 Q148 34 190 39 L190 94 Q190 165 110 201 Q30 165 30 94 L30 39 Q72 34 110 8 Z';
  return `<svg viewBox="0 0 220 220" class="iris-shield" aria-hidden="true">
  <defs>
    <linearGradient id="irisEdge" x2=".8" y2=".95"><stop stop-color="#fff2ff"/><stop offset=".23" stop-color="#9c8fff"/><stop offset=".37" stop-color="#6444bb"/><stop offset=".55" stop-color="#f9ccff"/><stop offset=".74" stop-color="#895bd4"/><stop offset="1" stop-color="#4c2a96"/></linearGradient>
    <linearGradient id="irisInk" x2=".56" y2="1"><stop stop-color="#b36fff"/><stop offset=".47" stop-color="#533598"/><stop offset="1" stop-color="#161d51"/></linearGradient>
    <linearGradient id="irisLight" x2="0" y2="1"><stop stop-color="white"/><stop offset="1" stop-color="#5ff7db"/></linearGradient>
  </defs>
  <g transform="translate(6 8) skewY(-3)">
    <path d="${shape}" fill="#34216c" stroke="#b68dff" transform="translate(0 6)"/>
    <path d="${shape}" fill="url(#irisEdge)" stroke="#eedfff" stroke-width="1.6"/>
    <path d="${shape}" fill="url(#irisInk)" stroke="#3c1c82" stroke-width="3" transform="translate(11 10) scale(.9)"/>
    <path d="${shape}" fill="none" stroke="#ebc4ff" stroke-width="1.4" opacity=".8" transform="translate(16 15) scale(.855)"/>
    <path fill="#d6ceff" opacity=".15" d="M110 27Q83 45 46 53L46 94Q46 150 110 181Z"/>
    <path d="M63 89V72L80 62H92M156 88V72L141 63H130M95 152L74 136V122M125 152L148 137V122" stroke="#ceacff" stroke-width="1.7" fill="none"/>
    <g fill="#f0cbff"><circle cx="92" cy="62" r="3"/><circle cx="130" cy="63" r="3"/><circle cx="74" cy="122" r="3"/><circle cx="148" cy="122" r="3"/></g>
    <path d="M79 100L101 123L144 80" fill="none" stroke="#1d5566" stroke-width="16" stroke-linejoin="round" stroke-linecap="round" transform="translate(0 5)"/>
    <path d="M79 100L101 123L144 80" fill="none" stroke="url(#irisLight)" stroke-width="14" stroke-linejoin="round" stroke-linecap="round"/>
  </g></svg>`;
}
function rates(evidence: M.UI<'evidence'>['evidence']){
  const values=[evidence.hybridSample.transactionsPerSecond,evidence.fast.matched.medianTPS,evidence.fast.pipeline.medianTPS,...evidence.sustained.map(d=>d.tps)];
  const max=Math.max(...values);
  const bars=values.map((v,i)=>{
    const x=44+i*68,y=174-125*v/max;
    return `<g transform="translate(${x} 0)">
      <path d="M0 174V${y}l37 -1v${175-y}Z" fill="url(#mintFloor)" opacity=".85"/>
      <path d="M37 ${y-1}l10 -8V166L37 174Z" fill="#24b9ba" opacity=".75"/>
      <path d="M0 ${y}l10 -9H47l-10 8Z" stroke="#adfff4" fill="#76ffea"/>
      <path d="M0 174V${y}L37 ${y-1}V174" fill="none" stroke="#62ffda" stroke-width="1.4"/>
      <text x="23" y="${y-18}" fill="${i===4?'#fff':'#a2ebe5'}" font-size="14" font-weight="500" text-anchor="middle">${v.toFixed(2)}</text>
      <text x="21" y="201" fill="#b3c9dc" font-size="13" text-anchor="middle">${['V0.5','8 × 4','24 × 6','Shared','Separate'][i]}</text>
    </g>`;
  });
  return `<svg class="rates-field" role="img" aria-label="TPS by transfers per block and block count across the historical, short and minute-long tests, respectively ${values.map(v=>v.toFixed(2)).join(', ')}" viewBox="0 0 400 220">
  <defs><linearGradient id="mintFloor" x2="0" y2="1"><stop stop-color="#38f3d4"/><stop offset=".5" stop-color="#1d999e"/><stop offset="1" stop-color="#142d4f"/></linearGradient></defs>
  <path d="M22 174H379M22 142H379M22 110H379M22 78H379M22 46H379" stroke="#76f4df" opacity=".22" stroke-dasharray="4 6"/>
  ${bars.join('')}</svg>`;
}
export function inside({state,hybrid,evidence,a,kv,label,money,coin}: M.UI<'evidence'|'a'|'kv'|'label'|'money'>&{state:M.State;hybrid:boolean;coin:string}){
  const bonds=state.economy.validators.reduce((sum,v)=>sum+v.selfStake,0);
  const [short,long]=evidence.sustained;
  return `<section class="deepdive core-story">
    <div class="sectionline"><h2><span class="title-run">Inside <em>Orethium</em></span></h2>${a('/lab/progress','Project status','arrow-up-right','textlink')}</div>
    <div class="stories">
    <article class="fact story metal">
      ${label('coins','Native currency')}
      <div class="story-art">${orbit('coin')}<div class="coin-halo" aria-hidden="true">${coin}</div></div>
      <h3>One billion <em>OTH</em></h3>
      <p>20% was premined. The remaining 80% is mineable over 50 years. Each OTH divides into one million units.</p>
      <div class="story-data">${kv('Test treasury',money(state.accounts[state.treasury].balance)+' OTH')}${kv('Reward reserve',money(state.economy.reserve)+' OTH')}${kv('Validator bonds',money(bonds)+' OTH')}</div>
      ${a('/explorer/account/'+state.treasury,'Inspect treasury','arrow-up-right','textlink')}
    </article>
    <article class="fact story iris">
      ${label('fingerprint','Block authorization')}
      <div class="story-art">${orbit('shield')}${shield()}</div>
      <h3>${hybrid?'Dual <em>signatures</em>':'Validator <em>votes</em>'}</h3>
      <p>Your wallet signs the payment. Four validators check it independently. At least three must sign the block.</p>
      <div class="story-data">${kv('Lattice signature','ML-DSA-65')}${kv('Hash signature',hybrid?'SLH-DSA':'Legacy test')}${kv('Required per vote',hybrid?'Both signatures':'One signature')}</div>
      ${a('/developers/signatures','Signing guide','arrow-up-right','textlink')}
    </article>
    <article class="fact story mint">
      ${label('activity','Local performance')}
      <div class="story-art">${rates(evidence)}</div>
      <h3>${long.tps.toFixed(2)} <em>TPS</em></h3>
      <p>${long.payments.toLocaleString('en-US')} signed payments in ${(long.elapsedMs/1000).toFixed(2)} seconds on one machine. Includes wallet signing, HTTP and finalization.</p>
      <div class="story-data">${kv('Short · 24 per block',evidence.fast.pipeline.medianTPS.toFixed(2)+' TPS')}${kv('48 · Shared process',short.tps.toFixed(2)+' TPS')}${kv('48 · Separate RPC',long.tps.toFixed(2)+' TPS')}</div>
      ${a('/operations/speed','Compare all trials','arrow-up-right','textlink')}
    </article></div></section>`;
}

const examples=[
  ['JavaScript',`const response = await fetch(
  "${location.origin}/api/status"
)
const node = await response.json()
console.log(node.height, node.quorum)`],
  ['Shell',`curl -sS ${location.origin}/api/performance`],
  ['PowerShell',`$base = '${location.origin}'
$status = Invoke-RestMethod "$base/api/status"
$status.recentPerformance`]
];
function syntax(code:string,esc:(text:string)=>string){
  return code.split(/("[^"\n]*"|'[^'\n]*'|\b(?:const|await|fetch|console|curl|Invoke-RestMethod|log|json)\b)/g)
    .map((token,i)=>i%2?`<span class="${/^['"]/.test(token)?'sample-str':'sample-kw'}">${esc(token)}</span>`:esc(token)).join('');
}
export function builder({a,label,library,btn,esc}: M.UI<'a'|'label'|'btn'|'esc'>&{library:M.Guide[]}){
  const snippets=library.reduce((n,g)=>n+g.sections.filter(s=>s.code).length,0);
  return `<section class="docpromo build-deck">
    <div class="build-message">${label('terminal','Developer hub')}
      <h2>Build on <em>Orethium</em></h2>
      <p>Start with a live read of this node. Then explore the API, sign a transaction or deploy a WebAssembly contract.</p>
      <div class="build-links">${a('/developers','Read the docs','book-open','btn primary')}<span><b>${library.length}</b> Guides</span><span><b>${snippets}</b> Examples</span></div>
    </div>
    <div class="build-code">
      <div class="sample-top"><i></i><i></i><i></i><span>Local API</span>${btn('copycode','Copy','copy','textlink')}</div>
      <div class="sample-options" role="group" aria-label="Example language">${examples.map(([lang],i)=>`<button type="button" data-example="${i}" aria-pressed="${i===0}">${lang}</button>`).join('')}</div>
      <pre tabindex="0"><code>${syntax(examples[0][1],esc)}</code></pre>
      <div class="sample-foot">${icon('shield-check',16)} Read only · No wallet required</div>
    </div>
    <div class="build-jumps">${[['api-read','API reference','network'],['transactions','Transactions','layers-3'],['wasm-deploy','Deploy WASM','code-xml']].map(([slug,title,ico])=>a('/developers/'+slug,icon(ico,18)+title,'arrow-up-right','jump-card')).join('')}</div>
  </section>`;
}
export function mountBuilder(esc: M.Studio['esc']){
  const card=document.querySelector('.build-code');
  if(!card)return;
  findAll(card, '[data-example]', HTMLButtonElement).forEach(button=>{
    button.onclick=()=>{
      findAll(card, '[data-example]', HTMLButtonElement).forEach(b=>b.setAttribute('aria-pressed',String(b===button)));
      card.querySelector('pre code')!.innerHTML=syntax(examples[Number(button.dataset.example)][1],esc);
    };
  });
}
