import type * as M from './models.js';
import { find } from './dom.js';
const groups=['All','Windows','Android','Browser','iOS','Developers','Verification'];
const artwork=`<svg class="dl-art" viewBox="0 0 300 178" fill="none" aria-hidden="true">
<defs><linearGradient id="dl-sky"><stop stop-color="#8272fb"/><stop offset=".52" stop-color="#a8f5ff"/><stop offset="1" stop-color="#1fcbda"/></linearGradient>
<linearGradient id="dl-base" x2=".4" y2="1"><stop stop-color="#665ce9" stop-opacity=".56"/><stop offset="1" stop-color="#111d4a"/></linearGradient>
<pattern id="dl-grid" width="36" height="18" patternUnits="userSpaceOnUse"><path d="M0 9 18 0 36 9 18 18Z" stroke="#978ee0" stroke-width=".6" opacity=".35"/></pattern></defs>
<path d="M0 60H300V178H0z" fill="url(#dl-grid)"/>
<g stroke="url(#dl-sky)" stroke-linejoin="round">
<path d="m54 96 96-48 96 48v14l-96 48-96-48z" fill="#191e44"/><path d="m54 96 96-48 96 48-96 48z" fill="url(#dl-base)"/>
<path d="m65 77 85-42 85 42v13l-85 42-85-42z" fill="#15183e"/><path d="m65 77 85-42 85 42-85 42z" fill="url(#dl-base)"/>
<path d="m76 57 74-37 74 37v13l-74 37-74-37z" fill="#153553"/><path d="m76 57 74-37 74 37-74 37z" fill="#164864"/>
<path d="m94 57 56-28 56 28-56 28z" stroke-dasharray="3 4"/>
<path d="M86 105 49 124H18M223 111l34 17h23M195 91l56-28h26M94 74 49 52H13"/>
</g>
<g fill="#99ffe7"><circle cx="18" cy="124" r="3"/><circle cx="13" cy="52" r="3"/><circle cx="280" cy="128" r="3"/><circle cx="277" cy="63" r="3"/></g>
<path class="dl-arrow" d="M150 14v48m-17-17 17 17 17-17" stroke="#bffff4" stroke-width="6" stroke-linecap="round" stroke-linejoin="round"/>
</svg>`;
const size:(bytes:number)=>string=n=>n>=1048576?(n/1048576).toFixed(1)+' MB':n>=1024?(n/1024).toFixed(1)+' KB':n+' B';
const symbol=({id,group}: {id:string;group:string})=>group==='Verification'?'shield-check':group==='Developers'?'terminal':id.includes('miner')?'cpu':id==='portfolio'?'activity':'wallet';
export function downloadsPage({head,icon,a}: M.UI<'head'|'icon'|'a'>){
  return head('Distribution','Downloads','',a('/developers','Developer guides','book-open','btn compact'))+
    `<div class="downloads11">
      <section class="dl-intro"><div><small><i></i> Local release &nbsp; / &nbsp; v0.11.0 · Build 23</small>
      <h2>Orethium <span>for your device</span></h2><p>Use test accounts only. Windows builds are unsigned. Android apps are debug builds. iOS downloads contain source projects. The Rust tools include a local wallet portal, worker pairing and pool settlement.</p>
      <div class="dl-extra"><a href="/wallet" class="btn compact">${icon('wallet',16)}Web wallet</a><a href="/mining" class="btn compact">${icon('cpu',16)}Web miner</a><a href="/network?net=testnet" class="btn compact">${icon('network',16)}Testnet</a><a href="/developers/node-roles" class="btn compact">${icon('server',16)}Node tools</a></div></div>${artwork}</section>
      <div id="build-shelf" aria-live="polite"><p class="hint">Checking the signed build list…</p></div>
      <section class="dl-check"><div><h2>${icon('shield-check')} Verify a download</h2><p>Choose a file to compare its SHA-256 digest with this release. The file stays on your device.</p></div><label class="dl-choose">${icon('scan',16)} Choose a file<input type="file" id="dl-file"></label>
      <output id="dl-result" aria-live="polite"></output></section>
      <details class="dl-trust"><summary>How are files verified?</summary>
      <p>The node checks both signatures on the local build list, then verifies the bytes before each download. For independent checking, run this command from a trusted source folder. Keep the signed JSON beside your downloaded file.</p>
      <code>node tools/verify-downloads.mjs ../downloads YOUR_FILENAME</code>
      <p>Local development identity · SHA-256</p><code id="dl-pin"></code>
      <p>This identity belongs to the local development build. It does not establish an independent review, a Windows publisher certificate or a store release.</p></details>
    </div>`;
}
export async function mountDownloads({rpc,icon,esc,fail}: M.Studio){
  const shelf=find(document, '#build-shelf', HTMLElement)!,file=find(document, '#dl-file', HTMLInputElement)!,out=find(document, '#dl-result', HTMLElement)!;
  file.disabled=true;
  try{
    const {items,pin}:{items:{id:string;title:string;group:string;kind:string;description:string;size:number;name:string;sha256:string}[];pin:string}=await rpc('downloads');
    if(!shelf.isConnected)return;
    document.querySelector('#dl-pin')!.textContent=pin;
    if(!items.length){
      shelf.innerHTML='<p class="hint">No verified packages are installed on this node. Place the signed build list and packages in the download directory.</p>';
      file.disabled=true;
      return;
    }
    const selected=new URLSearchParams(location.search).get('platform')??'';
    const draw=(group: string)=>{
      const visible=items.filter(f=>group==='All'||f.group===group);
      shelf.innerHTML=`<div class="dl-filters" role="group" aria-label="Filter downloads">${groups.filter(g=>g==='All'||items.some(f=>f.group===g)).map(g=>
        `<button type="button" data-platform="${g}" aria-pressed="${g===group}">${g}${g==='All'?' · '+items.length:''}</button>`).join('')}</div>
        <div class="dl-cards">${visible.map(f=>`<article data-family="${esc(f.group)}"><div class="dl-label"><span>${icon(symbol(f),20)}</span><small>${esc(f.group)}</small><small>${esc(f.kind)}</small></div>
        <h3>${esc(f.title)}</h3><p>${esc(f.description)}</p>
        <div class="dl-actions"><a class="btn" href="/api/downloads/${esc(f.id)}" download="${esc(f.name)}">${icon('download',16)} Download</a><span>${size(f.size)}</span></div>
        <details><summary>SHA-256 <span>${f.sha256.slice(0,8)}…${f.sha256.slice(-6)}</span></summary><code>${esc(f.name)}</code><code>${f.sha256}</code>
        <button class="btn compact" data-hash="${f.sha256}">Copy checksum ${icon('copy',14)}</button></details></article>`).join('')}</div>`;
    };
    draw(groups.includes(selected)&&items.some(f=>f.group===selected)?selected:'All');
    shelf.onclick=async e=>{
      if (!(e.target instanceof Element)) return;
      const b=e.target.closest('button');
      if(!b)return;
      if(b.dataset.platform){
        const url=new URL(location.href);
        if(b.dataset.platform==='All')url.searchParams.delete('platform');
        else url.searchParams.set('platform',b.dataset.platform);
        history.replaceState(history.state,'',url);
        draw(b.dataset.platform);
        find(shelf, '[aria-pressed=true]', HTMLButtonElement)!.focus({preventScroll:true});
      }else if(b.dataset.hash){
        try{await navigator.clipboard.writeText(b.dataset.hash);b.textContent='Copied'}catch{fail(Error('Select and copy the full digest manually.'))}
      }
    };
    file.onchange=async()=>{
      const f=file.files![0];
      if(!f){out.textContent='';delete out.dataset.match;return}
      out.dataset.match='false';out.textContent='Checking file…';
      if(!items.some(x=>x.size===f.size)){out.textContent='No build matches this file size.';return}
      try{
        const bytes=new Uint8Array(await crypto.subtle.digest('SHA-256',await f.arrayBuffer()));
        if(f!==file.files![0])return;
        const digest=Array.from(bytes,x=>x.toString(16).padStart(2,'0')).join('');
        const item=items.find(x=>x.size===f.size&&x.sha256===digest);
        out.dataset.match=String(!!item);
        out.textContent=item?'Verified · '+item.name:'Checksum mismatch. Do not install this file.';
      }catch{if(f===file.files![0])out.textContent='Could not read the selected file.'}
    };
    file.disabled=false;
  }catch{if(shelf.isConnected){shelf.textContent='Could not verify this release. All downloads are blocked.';file.disabled=true}}
}
