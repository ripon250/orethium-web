import type {Address as OTHAddress} from '../../sdk/index.mjs';
type MediaElements = HTMLFormControlsCollection & Record<string,HTMLInputElement>;
import type * as M from './models.js';
import { find, findAll } from './dom.js';
// Publications and portable proofs have separate actions, reviews and destinations.
import { buildPublication, matchPublication, printable } from './publication.js';
import { fileCommitment } from './proof-format.js';
import { validAddress } from './crypto.js';
const kinds:Record<M.Kind,{name:string;icon:string;type:string;limit?:number}> = {
  text: {name:'Text', icon:'file-text', type:'text/plain'},
  image: {name:'Image', icon:'image', type:'image/png,image/jpeg,image/webp', limit:384*1024},
  video: {name:'Video', icon:'play', type:'video/mp4,video/webm', limit:1536*1024},
};
const mimeExtensions = new Map([
  ['text/plain','txt'], ['image/png','png'], ['image/jpeg','jpg'],
  ['image/webp','webp'], ['video/mp4','mp4'], ['video/webm','webm']
]);
const proofFileLimit = 16 * 1024 * 1024;
const byteSize = (n: number) => n < 1024 ? n + ' B' : n < 1048576 ? +(n/1024).toFixed(1)+' KiB' : +(n/1048576).toFixed(2)+' MiB';
const validID = (id: string) => /^[A-F0-9]{64}$/.test(id);
const checked = (condition: unknown,message: string) => { if(!condition) throw Error(message); };
const exact = (ctx: M.Studio,s: unknown) => `<bdi class="md-exact">${ctx.esc(s)}</bdi>`;
const modes = [['post','radio','Publish'],['sign','fingerprint','Sign proof'],['verify','shield-check','Verify proof']];

function artwork() {
  return `<svg class="md-illustration" viewBox="0 0 320 180" aria-hidden="true">
    <defs>
      <linearGradient id="md-teal" x2="1" y2="1"><stop stop-color="#c5fff3"/><stop offset=".4" stop-color="#62e8da"/><stop offset="1" stop-color="#247d9c"/></linearGradient>
      <linearGradient id="md-sky" x2=".25" y2="1"><stop stop-color="#4c3f9f"/><stop offset=".6" stop-color="#ae84d3"/><stop offset="1" stop-color="#ffe7aa"/></linearGradient>
      <linearGradient id="md-peak" x2="0" y2="1"><stop stop-color="#414187"/><stop offset="1" stop-color="#13284c"/></linearGradient>
    </defs>
    <g stroke="#aba7fc" stroke-width=".9" fill="none" opacity=".35"><ellipse cx="160" cy="91" rx="135" ry="50" transform="rotate(-15 160 91)" stroke-dasharray="6 5"/><ellipse cx="160" cy="91" rx="132" ry="65" transform="rotate(18 160 91)" /></g>
    <path d="M35 45h26M48 32v26M260 124h16m-8-8v16" stroke="#9cf9e8" opacity=".6"/>
    <g transform="translate(90 48) rotate(14 88 51)"><rect width="165" height="104" rx="12" fill="#184460" stroke="url(#md-teal)" stroke-width="2"/><path d="M10 16H154M10 88H154" stroke="#81efd6" stroke-dasharray="9 6" stroke-width="7"/></g>
    <g class="md-float"><g transform="translate(75 33) rotate(-10 87 53)">
      <rect width="168" height="109" rx="13" y="5" fill="#42468b" stroke="#99a1f4" stroke-width="1.5"/>
      <rect width="168" height="109" rx="13" fill="url(#md-sky)" stroke="#e2deff" stroke-width="2"/>
      <circle cx="113" cy="37" r="18" fill="#ffdd8b"/><circle cx="113" cy="37" r="24" stroke="#ffdfb4" fill="none" opacity=".55"/>
      <path d="M1 78L49 37 89 69 111 54 167 83V97Q167 108 155 108H12Q1 108 1 97Z" fill="#62539f"/>
      <path d="M1 91L43 67 71 78 130 48 167 68V97Q167 108 155 108H12Q1 108 1 97Z" fill="url(#md-peak)"/>
      <path d="M130 48L167 68V97Q167 108 155 108H127L141 84 118 74Z" fill="#162742"/>
      <path d="M15 15H54M15 21H40" stroke="#f3ecff" stroke-width="2.7" stroke-linecap="round"/>
    </g></g>
    <g transform="translate(231 111)"><path d="M0 -32Q11 -24 26 -22V-4Q26 20 0 31Q-26 20 -26 -4V-22Q-11 -24 0 -32Z" fill="url(#md-teal)" stroke="#adfff5" stroke-width="2"/>
     <path d="M-11 -1L-3 7 13 -10" fill="none" stroke="#113353" stroke-width="5" stroke-linecap="round" stroke-linejoin="round"/></g>
    <path fill="#ffe492" d="M248 19Q249 31 261 32Q249 33 248 45Q247 33 235 32Q247 31 248 19ZM61 123Q62 130 69 131Q62 132 61 139Q60 132 53 131Q60 130 61 123Z"/>
  </svg>`;
}
function author(ctx: M.Studio, proof=false) {
  const {wallet,icon,a,me,copied} = ctx;
  return `<div class="md-author">${icon('wallet',18)}${wallet ? `<span>${proof?'Signing wallet':'From'}</span>${copied(proof?wallet.address:me,11)}` : `<span>Unlock to sign</span>${a('/wallet','Open wallet','arrow-up-right','textlink')}`}</div>`;
}
function attachment(ctx: M.Studio,name: string,label: string,accept='',required=false) {
  return `<div class="md-drop"><label class="md-attachment"><span>${ctx.icon('upload',19)}${label}</span>
    <input type="file" name="${name}" ${accept?'accept="'+accept+'"':''} ${required?'required':''}></label>
    <button type="button" class="textlink" hidden>${ctx.icon('x',14)} Clear file</button></div>`;
}
function consent(message: string) {
  return `<label class="md-consent"><input name="consent" type="checkbox" required><span>${message}</span></label>`;
}
function submit(ctx: M.Studio, label: string, glyph='arrow-right') {
  return `<div class="md-error" role="alert"></div><button class="btn primary" type="submit">${label}${ctx.icon(glyph,17)}</button>`;
}
function composer(ctx: M.Studio) {
  const {mini,icon} = ctx;
  return `<section data-md-panel="post">
    ${mini('layers-3','New publication')}${author(ctx)}
    <form id="md-compose" autocomplete="off">
      <div role="group" class="md-types" aria-label="Publication type">${Object.entries(kinds).map(([key,k])=>`<button type="button" data-md-kind="${key}" aria-pressed="${key==='text'}">${icon(k.icon,17)}${k.name}</button>`).join('')}</div>
      <label>Title<input name="title" placeholder="Give your post a title" required maxlength="80"></label>
      <div id="md-asset" hidden>${attachment(ctx,'asset','Select file')}<p id="md-file-help"></p></div>
      <label><span class="md-spread"><span id="md-copy-label">Message</span><small id="md-counter">0 / 1,600</small></span><textarea name="caption" rows="4" maxlength="1600" placeholder="Write your public message" required></textarea></label>
      <label>Recipient · Optional<input name="recipient" class="md-address" autocomplete="off" autocapitalize="off" spellcheck="false" maxlength="61" placeholder="OTH…"></label>
      <div class="md-alert">${icon('triangle-alert',19)}<div><strong>Public and permanent</strong>
        <p>Anyone with this ledger can read or download your post. A recipient tag adds no privacy. Remove sensitive metadata before publishing.</p></div></div>
      ${consent('I can share this content and agree to store it publicly on the local chain.')}
      ${submit(ctx,'Review publication')}
    </form></section>`;
}
function proofTools(ctx: M.Studio) {
  const {mini,icon} = ctx;
  return `<section data-md-panel="sign" hidden>
    ${mini('fingerprint','Sign a statement')}${author(ctx,true)}
    <p class="md-note">Download a signed JSON proof. Your statement and the optional file digest stay off-chain. Your file remains on this device.</p>
    <form id="md-proof" autocomplete="off">
      <label>Statement<textarea name="message" maxlength="1600" required placeholder="State what you are signing" rows="5"></textarea></label>
      ${attachment(ctx,'file','Attach any file · Optional · 16 MiB maximum')}
      <div class="md-alert">${icon('badge-info',19)}<div><strong>Share the proof carefully</strong>
        <p>It includes your statement, address and public key. Anyone with the file can check a match. A signed proof grants no account access.</p></div></div>
      ${submit(ctx,'Review proof')}
      <div id="md-signed" class="md-result" hidden></div>
    </form>
    <dialog id="md-proof-review" aria-labelledby="md-review-title">
      <header class="md-spread"><h2 id="md-review-title">Review proof</h2><button type="button" class="iconbtn" data-md-cancel aria-label="Close">${icon('x',18)}</button></header>
      <div id="md-review-summary"></div>
      <p>This signs the statement for this origin and network. No transaction is sent. It cannot authorize a payment.</p>
      <div class="md-error" role="alert"></div>
      <div class="md-review-actions"><button type="button" class="btn primary" data-md-sign>${icon('fingerprint',18)} Sign and download</button><button type="button" class="btn compact" data-md-cancel>Cancel</button></div>
    </dialog>
  </section>
  <section data-md-panel="verify" hidden>
    ${mini('shield-check','Verify a proof')}
    <p class="md-note">Use the same site origin and local network as the signer. Verification works without unlocking a wallet.</p>
    <form id="md-verify" autocomplete="off">
      ${attachment(ctx,'proof','Signed proof · JSON','.json,application/json',true)}
      ${attachment(ctx,'file','Original file · Required if signed')}
      <p class="md-note">A valid signature connects the statement to a wallet key. It does not establish a person’s identity, ownership or publication time.</p>
      ${submit(ctx,'Verify signature','shield-check')}
      <div id="md-verified" class="md-result" hidden></div>
    </form>
  </section>`;
}
function studio(ctx: M.Studio) {
  const {icon,mini} = ctx;
  return `<div class="md-tabs" role="group" aria-label="Media tools">
     ${modes.map(([id,glyph,label])=>`<button type="button" data-md-mode="${id}" aria-pressed="${id==='post'}">${icon(glyph,17)}${label}</button>`).join('')}
    </div>
    <div class="md-grid">
      <div class="panel md-work">${composer(ctx)}${proofTools(ctx)}</div>
      <aside class="md-aside">
        <section class="panel md-view">${mini('scan','Local preview','<span class="md-chip">On device</span>')}
          <div id="md-preview"></div>
        </section>
        <section class="panel md-feed">${mini('history','Recent posts','<span id="md-total" class="md-chip"></span>')}
          <label class="md-search">${icon('search',16)}<input aria-label="Filter by author or recipient" id="md-filter" autocomplete="off" spellcheck="false" class="md-address" placeholder="Author or recipient · OTH…"></label>
          ${ctx.me?'<button type="button" id="md-mine" class="textlink">My posts and tags</button>':''}
          <div id="md-list"></div>
          <button id="md-more" type="button" class="textlink" hidden>Show more ${icon('chevron-down',15)}</button>
        </section>
      </aside>
    </div>`;
}
export function mediaPage(ctx: M.Studio) {
  const id = location.pathname.split('/')[2];
  if (id) return ctx.head('Local devnet · Public record','Publication details',
    'Check the content against the signed digest before viewing or downloading.') +
    `<section id="mediaStudio">${ctx.a('/media','Back to studio','arrow-left','textlink md-back')}
    <div id="md-detail" aria-live="polite"><section class="panel"><p>Checking the signed record…</p></section></div></section>`;
  return ctx.head('Local devnet · Signed records','Media studio',
    'Publish a message, image or video. For a portable signature without a public post, choose Sign proof.') +
    `<section id="mediaStudio">${studio(ctx)}</section>`;
}


// Render user-supplied bytes only in a media element with a fixed MIME allow list.
// Blob URLs live for this route only, including when the wallet locks automatically.
function mediaURL(root: HTMLElement,dispose: ()=>void) {
  let href: string|null;
  function release(){
    if(href) URL.revokeObjectURL(href);
    href = null;
  }
  const observer = new MutationObserver(()=>{
    if(!root.isConnected){release();dispose();observer.disconnect();}
  });
  observer.observe(document.querySelector('#main')!,{childList:true});
  return (blob?: Blob|null)=>{
    release();
    if(blob && root.isConnected) {
      const objectURL = URL.createObjectURL(blob);
      const prefix = 'blob:'+location.origin+'/';
      if(!objectURL.startsWith(prefix) ||
          !/^[a-f0-9]{8}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{12}$/i.test(objectURL.slice(prefix.length))){
        URL.revokeObjectURL(objectURL);
        throw Error('Invalid local media URL.');
      }
      href = objectURL;
    }
    return href;
  };
}
function player(ctx: M.Studio,kind: M.Kind,url: string,alt: string) {
  return kind==='image'?`<img class="md-picture" src="${url}" alt="${ctx.esc(alt)}">`:
    `<video class="md-picture" src="${url}" controls playsinline preload="metadata" aria-label="${ctx.esc(alt)}"></video>`;
}
function fallbackPreview(target: HTMLElement) {
  const el=target.querySelector('.md-picture');
  el?.addEventListener('error',()=>{
    const p=document.createElement('p');
    p.className='md-note';
    p.textContent='Playback unavailable. Check the file format and your browser’s codec support.';
    el.replaceWith(p);
  },{once:true});
}
function publicationFeed(root: HTMLElement,ctx: M.Studio) {
  const {state,icon,cut,when,esc} = ctx;
  const filter = root.querySelector<HTMLInputElement>('#md-filter')!, more=root.querySelector<HTMLButtonElement>('#md-more')!;
  const posts = state.blocks.flatMap(({txs,height,timestamp})=>txs
    .filter(tx=>tx.action?.type==='publish' && validID(tx.id) && Object.hasOwn(kinds,tx.action.kind))
    .map(tx=>({tx,height,timestamp}))).reverse();
  let limit=5;
  function draw() {
    const query=filter.value.trim();
    const results=posts.filter(({tx})=>!query||tx.from.includes(query)||tx.action.recipient?.includes(query));
    root.querySelector('#md-total')!.textContent=results.length.toLocaleString('en-US');
    root.querySelector('#md-list')!.innerHTML=results.slice(0,limit).map(({tx,height,timestamp})=>{
      const a=tx.action, k=kinds[a.kind];
      return `<a class="md-item md-${a.kind}" href="/media/${tx.id}"><span class="md-kind-icon">${icon(k.icon,19)}</span>
        <div><small>${k.name} · Block #${esc(height)} · ${when(timestamp)}</small>
        <strong>${exact(ctx,a.title)}</strong>
        <div class="md-by">${cut(tx.from,7)}${a.recipient?icon('arrow-right',13)+cut(a.recipient,7):''}</div></div>${icon('chevron-right',16)}</a>`;
    }).join('')||`<div class="md-no-posts">${icon('gallery-horizontal-end',24)}<p>${query?'No matching authors or recipients. Addresses are case-sensitive.':'Your first public post will appear here after the block is finalized.'}</p></div>`;
    more.hidden=results.length<=limit;
  }
  const mine=root.querySelector<HTMLButtonElement>('#md-mine');
  const updateFilter=()=>{
    if(mine)mine.textContent=filter.value===ctx.me?'Show all posts':'My posts and tags';
    limit=5;
    draw();
  };
  filter.oninput=updateFilter;
  if(mine) mine.onclick=()=>{
    filter.value=filter.value===ctx.me?'':ctx.me;
    updateFilter();
  };
  more.onclick=()=>{limit+=5;draw()};
  draw();
}
function displayMessage(ctx: M.Studio,message: string) {
  return `<p class="md-message">${exact(ctx,message)}</p>`;
}
async function readPublication(root: HTMLElement,ctx: M.Studio,localURL: ReturnType<typeof mediaURL>) {
  const {rpc,esc,icon,mini,kv,copied,a,when,linkAcct} = ctx;
  const target=root.querySelector<HTMLElement>('#md-detail')!, id=location.pathname.split('/')[2];
  try {
    checked(validID(id),'Enter the complete publication ID.');
    const {publication:p}=await rpc('publication/'+id);
    if(!root.isConnected)return;
    const tx=p?.tx, record=tx?.action;
    checked(p?.verified===true && tx.id===id && record?.type==='publish' && record.network===ctx.state.network,
      'The node could not verify this publication for the selected network.');
    const block=ctx.state.blocks[p.height];
    const entry=block?.txs.find(t=>t.id===id);
    checked(block && entry && block.hash===p.blockHash && entry.from===tx.from && entry.nonce===tx.nonce &&
      p.timestamp===block.timestamp && p.votes===block.votes.length &&
      validAddress(tx.from) && (!record.recipient||validAddress(record.recipient)) &&
      (!p.signer||validAddress(p.signer)) &&
      ['type','kind','title','caption','mime','size','digest','recipient'].every(field=>record[field]===entry.action[field]),
      'The publication does not match the current ledger. Refresh the page to check the latest tip.');
    checked(Object.hasOwn(kinds,record.kind) && mimeExtensions.has(record.mime) &&
      kinds[record.kind as M.Kind].type.split(',').includes(record.mime),'Unsupported media format.');
    checked(await matchPublication(record),'The content digest is incorrect.');
    if(!root.isConnected)return;
    const bytes=record.kind==='text'?new TextEncoder().encode(record.caption):
      Uint8Array.from(atob(record.data),c=>c.charCodeAt(0));
    const url=localURL(new Blob([bytes],{type:record.mime}));
    const name='Orethium-'+id.slice(0,12)+'.'+mimeExtensions.get(record.mime);
    target.innerHTML=`<div class="md-grid">
      <article class="panel md-record">
        <div class="md-spread"><span class="md-chip">${icon(kinds[record.kind as M.Kind].icon,16)}${record.kind}</span><small>${when(p.timestamp)}</small></div>
        <h2>${exact(ctx,record.title)}</h2>
        ${record.kind==='text'?'':player(ctx,record.kind,url!,record.title)}
        ${record.caption?displayMessage(ctx,record.caption):''}
        <div class="md-spread md-download"><a download="${name}" href="${url}" class="btn primary">${icon('download',17)} Download ${record.kind}</a>
          <small>${esc(record.mime)} · ${byteSize(record.size)}</small></div>
      </article>
      <section class="panel md-checks">
        ${mini('shield-check','Verification')}
        <div class="md-valid">${icon('circle-check',19)} Content digest matches</div>
        <p class="md-note">The node verified the record. This browser checked the SHA-256 digest and matched the record to the local block.</p>
        ${kv('Author',linkAcct(tx.from))}${p.signer&&p.signer!==tx.from?kv('Signer',linkAcct(p.signer)):''}
        ${record.recipient?kv('Recipient tag',linkAcct(record.recipient)):''}
        ${kv('Block',a('/explorer/block/'+p.height,'#'+esc(p.height),'arrow-up-right','textlink'))}
        ${kv('Validator votes',esc(p.votes)+' / 4')}
        ${kv('Transaction',copied(id))}${kv('Block hash',copied(p.blockHash))}
        <div class="md-hash"><small>SHA-256</small>${copied(record.digest,0)}</div>
        ${a('/explorer/tx/'+id,'Open transaction','arrow-up-right','textlink')}
      </section>
    </div>`;
    fallbackPreview(target);
  } catch(err) {
    if(root.isConnected)target.innerHTML=`<div class="panel"><div class="md-error" role="alert">${esc((err instanceof Error ? err.message : String(err)))}</div><p class="md-note">The content has been withheld.</p></div>`;
  }
}
function proofFields(ctx: M.Studio,{message,address,origin,network,file}: Pick<M.Proof,'message'|'origin'|'network'|'file'>&{address:string}) {
  const {kv,copied}=ctx;
  return `<div class="md-summary">${displayMessage(ctx,message)}
    ${kv('Signer',copied(address,0))}${kv('Origin',exact(ctx,origin))}
    ${kv('Network',copied(network,0))}
    ${file?kv('File size',file.size.toLocaleString('en-US')+' bytes')+kv('SHA-256',copied(file.digest,0)):kv('File','None')}
    </div>`;
}
function guardForm(form: HTMLFormElement,handler: (fields:MediaElements)=>Promise<void>) {
  form.onsubmit=async e=>{
    e.preventDefault();
    e.stopPropagation();
    const button=form.querySelector<HTMLButtonElement>('button[type=submit]')!, error=form.querySelector('.md-error')!;
    if(button.disabled)return;
    error.textContent='';
    button.disabled=true;
    try {await handler(form.elements as MediaElements)}
    catch(err) {error.textContent=(err instanceof Error ? err.message : String(err))||'Could not complete this request.'}
    finally {button.disabled=false}
  };
}
function proofs(root: HTMLElement,ctx: M.Studio) {
  const proof=root.querySelector<HTMLFormElement>('#md-proof')!, verify=root.querySelector<HTMLFormElement>('#md-verify')!;
  const dialog=root.querySelector<HTMLDialogElement>('#md-proof-review')!, signed=root.querySelector<HTMLElement>('#md-signed')!;
  const output=root.querySelector<HTMLElement>('#md-verified')!, confirm=dialog.querySelector<HTMLButtonElement>('[data-md-sign]')!;
  const summary=dialog.querySelector('#md-review-summary')!;
  const issue=dialog.querySelector('.md-error')!;
  let pending: {message:string;file:File|null;details:M.Proof['file']}|null,proofRevision=0,verifyRevision=0;
  proof.oninput=()=>{proofRevision++;signed.hidden=true;signed.replaceChildren()};
  verify.oninput=()=>{verifyRevision++;output.hidden=true;output.replaceChildren()};
  dialog.onclose=()=>{pending=null;summary.replaceChildren();issue.textContent=''};
  for(const button of dialog.querySelectorAll<HTMLButtonElement>('[data-md-cancel]')) button.onclick=()=>dialog.close();
  dialog.oncancel=e=>{if(confirm.disabled)e.preventDefault()};
  guardForm(proof,async fields=>{
    ctx.ensureWallet();
    const revision=proofRevision, message=fields.message.value, file=fields.file.files![0]||null;
    checked(printable(message,1600,true,true),'Write a plain text statement of up to 1,600 characters.');
    const details=await fileCommitment(file);
    if(!root.isConnected||proofRevision!==revision||proof.parentElement!.hidden)return;
    pending={message,file,details};
    summary.innerHTML=proofFields(ctx,{message,address:ctx.wallet!.address,origin:location.origin,network:ctx.state.network,file:details})+
      (file?ctx.kv('Local filename',exact(ctx,file.name)):'');
    dialog.showModal();
  });
  confirm.onclick=async ()=>{
    if(!pending||confirm.disabled)return;
    issue.textContent='';
    const input=pending;
    confirm.disabled=true;
    const cancel=dialog.querySelectorAll<HTMLButtonElement>('[data-md-cancel]');
    cancel.forEach(el=>{ el.disabled=true; });
    try {
      ctx.ensureWallet();
      const packet=await ctx.signProof({message:input.message,file:input.file});
      if(!root.isConnected||pending!==input)return;
      checked(packet && packet.address===ctx.wallet!.address && packet.message===input.message &&
        packet.file?.digest===input.details?.digest && packet.file?.size===input.details?.size &&
        packet.origin===location.origin && packet.network===ctx.state.network,'The signed proof differs from the review.');
      const download=()=>ctx.downloadJson('Orethium-proof-'+packet.createdAt+'.json',packet);
      signed.innerHTML=`<div class="md-valid">${ctx.icon('circle-check',18)} Proof signed locally</div><button type="button" class="textlink">Download again ${ctx.icon('download',16)}</button>`;
      signed.querySelector('button')!.onclick=download;
      signed.hidden=false;
      download();
      dialog.close();
    }catch(err){issue.textContent=(err instanceof Error ? err.message : String(err))}
    finally {
      confirm.disabled=false;
      cancel.forEach(el=>{ el.disabled=false; });
    }
  };
  guardForm(verify,async fields=>{
    const revision=verifyRevision;
    output.hidden=true;
    const json=fields.proof.files![0], original=fields.file.files![0]||null;
    checked(json && json.size<=128*1024,'Select a saved JSON proof up to 128 KiB.');
    checked(!original||original.size<=proofFileLimit,'Select a file up to 16 MiB.');
    let packet;
    try { packet=JSON.parse(await json.text()) }
    catch {throw Error('This file does not contain a JSON proof.')}
    checked(packet?.format==='OTH-PROOF-1','Select an Orethium proof.');
    checked(!packet.file||original,'Choose the original file for this proof.');
    checked(packet.file||!original,'This proof signs a statement only. Clear the original file.');
    const result=await ctx.verifyProof(packet,original);
    if(!root.isConnected||revision!==verifyRevision)return;
    checked(result?.verified===true && packet.address===result.address,'The signer could not be verified.');
    output.innerHTML=`<div class="md-valid">${ctx.icon('circle-check',18)} Signature verified${packet.file?' · File matched':''}</div>
      ${proofFields(ctx,packet)}${ctx.kv('Signer time',ctx.esc(new Date(packet.createdAt).toISOString()))}`;
    output.hidden=false;
  });
}

export function mountMedia(ctx: M.Studio) {
  const root=document.querySelector<HTMLElement>('#mediaStudio')!;
  if(!root)return;
  const narrow=matchMedia('(max-width:820px)');
  const movePreview=()=>{
    const view=root.querySelector('.md-view')!;
    if(narrow.matches)find(root, '#md-asset', HTMLElement)!.append(view);
    else root.querySelector('.md-aside')!.prepend(view);
  };
  const localURL=mediaURL(root,()=>narrow.removeEventListener('change',movePreview));
  if(root.querySelector<HTMLElement>('#md-detail'))return readPublication(root,ctx,localURL);
  for(const box of root.querySelectorAll('.md-drop')){
    const picker=box.querySelector('input')!, reset=box.querySelector('button')!;
    picker.oninput=()=>{
      reset.hidden=!picker.files!.length;
      box.closest('form')!.querySelector('.md-error')!.textContent='';
    };
    reset.onclick=()=>{
      picker.value='';
      picker.dispatchEvent(new Event('input',{bubbles:true}));
      picker.focus();
    };
  }
  movePreview();
  narrow.addEventListener('change',movePreview);
  publicationFeed(root,ctx);
  proofs(root,ctx);
  const post=find(root,'#md-compose',HTMLFormElement)!;
  const fields={
    asset:find(post,'[name=asset]',HTMLInputElement),
    title:find(post,'[name=title]',HTMLInputElement),
    caption:find(post,'[name=caption]',HTMLTextAreaElement),
    consent:find(post,'[name=consent]',HTMLInputElement)
  };
  const asset=fields.asset, caption=fields.caption, counter=root.querySelector('#md-counter')!;
  const preview=root.querySelector<HTMLElement>('#md-preview')!;
  const issue=post.querySelector('.md-error')!;
  let mode='post',kind:M.Kind='text',revision=0;
  async function previewAsset(media: HTMLImageElement|HTMLVideoElement,file: File,selectedKind: M.Kind) {
    // Validate the actual container using the publisher's rules before decoding.
    // A new selection or a route change disconnects the old preview element.
    try {
      const draft=await buildPublication({kind:selectedKind,title:'Local preview',file,recipient:''});
      if(!media.isConnected || asset!.files![0]!==file)return;
      const bytes=Uint8Array.from(atob(draft.data),c=>c.charCodeAt(0));
      media.src=localURL(new Blob([bytes],{type:draft.mime}))!;
    } catch {
      if(!media.isConnected || asset!.files![0]!==file)return;
      media.remove();
      issue.textContent='Cannot preview this file. Check its format and contents.';
    }
  }
  function previewCopy() {
    counter.textContent=caption!.value.length.toLocaleString('en-US')+' / 1,600';
    const title=preview.querySelector('[data-md-title]'), message=find(preview, '[data-md-caption]', HTMLElement);
    if(!title || !message)return;
    title.textContent=fields.title!.value || (kind==='text'?'Text post':'Untitled '+kind);
    message.textContent=caption!.value;
    message.hidden=!message.textContent;
  }
  function redraw() {
    localURL(null);
    if(mode!=='post'){
      preview.innerHTML=artwork()+`<h3>${mode==='sign'?'Off-chain proof':'Check the original'}</h3>
        <p>${mode==='sign'?'Only the file digest and size appear alongside your signed statement. Share the file separately.':'The statement, signature and any original file are checked in this browser.'}</p>
        <div class="md-context">${ctx.kv('Origin',exact(ctx,location.origin))}${ctx.kv('Network',ctx.copied(ctx.state.network,9))}</div>`;
      return;
    }
    const file=asset!.files![0], spec=kinds[kind];
    // Only the bundled illustration and fixed placeholders are markup.
    // The filename, preview URL and post copy stay in typed DOM properties.
    preview.innerHTML=artwork()+
      '<h3 data-md-title class="md-exact"></h3><p data-md-caption class="md-exact"></p><p id="md-placeholder"></p>';
    preview.querySelector('#md-placeholder')!.textContent=kind==='text'?'Start typing to preview your message.':'Choose a file to preview it here.';
    if(kind!=='text'&&file){
      if(file.size>0 && file.size<=(spec.limit??0) && spec.type.split(',').includes(file.type)){
        const media=kind==='image'?document.createElement('img'):document.createElement('video');
        media.className='md-picture';
        if(media instanceof HTMLImageElement)media.alt='Local image preview';
        else {
          media.controls=true;
          media.playsInline=true;
          media.preload='metadata';
          media.setAttribute('aria-label','Local video preview');
        }
        const info=document.createElement('small'), name=document.createElement('bdi');
        name.className='md-exact';
        name.textContent=file.name;
        info.append(name,' · '+byteSize(file.size));
        preview.querySelector('.md-illustration')!.replaceWith(media,info);
        fallbackPreview(preview);
        void previewAsset(media,file,kind);
      } else {
        issue.textContent='Choose a supported '+kind+' within the size limit.';
      }
    }
    previewCopy();
  }
  function changeKind(key: M.Kind) {
    kind=key;
    for(const b of findAll(root, '[data-md-kind]', HTMLButtonElement))b.setAttribute('aria-pressed',String(b.dataset.mdKind===key));
    const text=kind==='text';
    asset!.value='';
    asset!.dispatchEvent(new Event('input'));
    asset!.disabled=text;
    asset!.required=!text;
    asset!.accept=kinds[kind].type;
    caption!.required=text;
    caption!.placeholder=text?'Write your public message':'Add a public caption';
    root.querySelector('#md-copy-label')!.textContent=text?'Message':'Caption · Optional';
    find(root, '#md-asset', HTMLElement)!.hidden=text;
    root.querySelector('#md-file-help')!.textContent=kind==='image'?'PNG, JPEG or WebP · 384 KiB maximum':'MP4 or WebM · 1.5 MiB maximum';
    fields.consent!.checked=false;
    issue.textContent='';
    revision++;
    redraw();
  }
  for (const b of findAll(root, '[data-md-kind]', HTMLButtonElement)) b.onclick=()=>{
    if(kind!==b.dataset.mdKind)changeKind(b.dataset.mdKind as M.Kind);
  };
  for (const b of findAll(root, '[data-md-mode]', HTMLButtonElement)) b.onclick=()=>{
    if(mode===b.dataset.mdMode)return;
    mode=b.dataset.mdMode!;
    for(const option of findAll(root, '[data-md-mode]', HTMLButtonElement))option.setAttribute('aria-pressed',String(option===b));
    for(const section of findAll(root, '[data-md-panel]', HTMLElement))section.hidden=section.dataset.mdPanel!==mode;
    fields.consent!.checked=false;
    revision++;
    redraw();
  };
  post.oninput=e=>{
    revision++;
    if(e.target===fields.consent)return;
    fields.consent!.checked=false;
    issue.textContent='';
    if(e.target===asset)redraw();
    else previewCopy();
  };
  guardForm(post,async fields=>{
    ctx.ensureWallet();
    checked(fields.consent.checked,'Agree to public storage first.');
    const before=revision;
    const input={kind,title:fields.title.value,caption:caption!.value,
      recipient:fields.recipient.value.trim(),file:asset!.files![0]||null};
    checked(!input.recipient || validAddress(input.recipient),'Check the recipient address and capitalization.');
    const action=await buildPublication({...input,recipient:input.recipient as "" | OTHAddress});
    if(!root.isConnected || revision!==before || mode!=='post')return;
    ctx.review(action);
  });
  changeKind('text');
}

