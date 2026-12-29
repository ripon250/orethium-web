import {icon} from './icons.js';

// This is a diagram of the pilot committee. Colour reflects the RPCs that
// agree with the gateway tip, not measured connections between operators.
const seats:[number,number][]=[[172,115],[110,39],[234,39],[298,115],[234,191],[110,191],[46,115]];
function pilotMesh(){
  const edges=[],nodes=[];
  for(const [i,[x,y]] of seats.entries()){
    for(let j=i+1;j<seats.length;j++){
      const [u,v]=seats[j];
      const beam=i>0&&(j===i+1||j===i+2);
      edges.push(`<g data-link="${i}-${j}"><path d="M${x} ${y}L${u} ${v}"/>
        ${beam?`<path class="ln-spark" pathLength="100" d="M${x} ${y}L${u} ${v}"/>`:''}</g>`);
    }
    nodes.push(`<g transform="translate(${x} ${y})" data-seat="${i}">
      <ellipse class="ln-halo" rx="37" ry="23"/>
      <g stroke="currentColor" stroke-linejoin="round" fill="#0c152e">
        <path d="M-30 -5V6L0 21L30 6V-5" stroke-opacity=".55"/>
        <path d="M-30 1L0 16L30 1" stroke-width="2.6"/>
        <path d="M-30 -5 0 -20 30 -5 0 10Z"/>
        <path d="M-21 -5 0 -15.5 21 -5 0 5.5Z" stroke="none" fill="currentColor" fill-opacity=".29"/>
      </g>
      <path class="ln-core" d="M-10 -5 0 -10 10 -5 0 0Z" stroke="currentColor" stroke-width="2.5" fill="currentColor"/>
      ${i===0?'<path class="ln-cross" d="M-8 -9 8 -1M8 -9 -8 -1" stroke="currentColor" stroke-width="2.5" stroke-linecap="round"/>':''}
      <text x="0" y="37" text-anchor="middle" fill="currentColor">V0${i+1}</text>
    </g>`);
  }
  return `<svg class="ln-map" viewBox="0 0 344 236" aria-hidden="true">
    <g fill="none" stroke="currentColor" class="ln-links">${edges.join('')}</g>
    ${nodes.join('')}</svg>`;
}

// Same 64 devnet credits in all three cases. Values are serialized block
// JSON bytes as recorded in evidence/payouts20.json.
const samples=[
  ['64 blocks',16850927,'16.85 MB'],
  ['4 blocks',4355613,'4.36 MB'],
  ['1 batch',268682,'268.68 KB'],
];

export function landingNetwork(){
  return `<section class="ln-home" aria-label="Testnet and batch payments">
    <article class="ln-pilot">
      <div class="ln-body">
        <div class="ln-kicker">${icon('network',16)}Local testnet <span class="ln-state">Checking</span></div>
        <h2>Seven <em>validators</em></h2>
        <p>The pilot runs on one computer. Five votes finalize a block, even with the founder (V01) offline.</p>
        <div class="ln-stats">
          <span>RPCs in sync <b class="ln-count">—</b></span>
          <span>Votes needed <b>5 / 7</b></span>
          <a href="/explorer?net=testnet" aria-label="Open testnet explorer">Block ${icon('arrow-up-right',13)}<b class="ln-tip">—</b></a>
        </div>
        <div class="ln-actions">
          <a class="btn primary compact" href="/wallet?net=testnet">${icon('wallet',16)}Test wallet</a>
          <a class="btn compact" href="/network?net=testnet#continuity">View network${icon('arrow-right',16)}</a>
        </div>
      </div>
      ${pilotMesh()}
    </article>
    <article class="ln-batch" id="payout-comparison">
      <div class="ln-kicker">${icon('layers-3',16)}Batch payments · Devnet</div>
      <h2><em>98.41%</em> less block data</h2>
      <p>One sender paid 64 recipients in one batch vs. 64 separate blocks. Block JSON includes four votes per block.</p>
      <div class="ln-chart">${samples.map(([name,size,label])=>
        `<div><span>${name}</span><progress aria-label="${name} in bytes" max="${samples[0][1]}" value="${size}"></progress><b>${label}</b></div>`).join('')}
      </div>
      <a class="btn compact" href="/payments/batch">Create a batch${icon('arrow-up-right',16)}</a>
    </article>
  </section>`;
}

export function updateLandingNetwork(status:{profile:string;connected:boolean;quorum:number;height:number;tip:string}|null,providers:{id:number;index:number;hash:string;height:number;ready:boolean}[]|null){
  const panel=document.querySelector('.ln-home .ln-pilot');
  if(!panel)return;
  const live=status?.profile==='testnet'&&status.connected===true&&status.quorum===5&&
    Number.isSafeInteger(status.height)&&status.height>=0&&Array.isArray(providers)&&providers.length===seats.length;
  const synced=seats.map((_,i)=>live&&providers.some(p=>p.id===i+1&&p.ready===true&&
    p.height===status.height&&p.hash===status.tip));
  const count=synced.filter(Boolean).length;
  panel.querySelector('.ln-count')!.textContent=live?count+' / 7':'—';
  panel.querySelector('.ln-tip')!.textContent=live?'#'+status.height.toLocaleString('en-US'):'—';
  panel.querySelector('.ln-state')!.textContent=!live?'Offline':count<5?'Syncing':'Online';
  panel.classList.toggle('ln-ready',count>=5);
  panel.classList.toggle('ln-stopped',live&&providers.some(p=>p.index===0&&!p.ready));
  panel.querySelectorAll('[data-seat]').forEach((node,i)=>node.classList.toggle('ln-sync',synced[i]));
  panel.querySelectorAll('[data-link]').forEach(link=>{
    const [a,b]=link.getAttribute('data-link')!.split('-').map(Number);
    link.classList.toggle('ln-sync',synced[a]&&synced[b]);
  });
}
