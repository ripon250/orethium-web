import type * as M from './models.js';
import { find, findAll, isField, textFields } from './dom.js';
import {routingFields,displayPolicy,signedPolicy,previewUnits,displayAmount} from './routing.js';
import {creatorFeeMilliPct} from './tiers.js';
import {icon} from './icons.js';

const socials = [
  ['website','Website','example.org','globe'],
  ['x','X','x.com/handle','x'],
  ['telegram','Telegram','t.me/community','send'],
  ['discord','Discord','discord.gg/invite','messages-square']
];
const domains:Record<string,string[]> = {x:['x.com','twitter.com'],telegram:['t.me','telegram.me'],discord:['discord.com','discord.gg']};
const esc = (value: unknown)=>String(value??'').replace(/[&<>"']/g, c=>({'&':'&amp;', '<':'&lt;', '>':'&gt;', '"':'&quot;', "'":'&#39;'}[c]!));
const drafts = new Map();
const active = new WeakMap();
export const rateText = (bps: number)=>Number((Number(bps||0)/100).toFixed(2))+'%';

function webLink(field: string,raw: string){
  if(!raw.trim())return '';
  const invalid=()=>{throw Error('Enter a valid HTTPS '+field+' link.')};
  let value=raw.trim();
  if(/^@[A-Za-z\d_]+$/.test(value) && ['x','telegram'].includes(field))value=domains[field][0]+'/'+value.slice(1);
  if(!/^[a-z]+:/i.test(value))value='https://'+value;
  if(!/^https:\/\/[!-~]+$/i.test(value) || /["'<>\x60\\]/.test(value) || /%(?![a-f0-9]{2})/i.test(value))invalid();
  let u;
  try{u=new URL(value)}catch{return invalid()}
  if(!u.hostname.includes('.')||u.username||u.password||u.port||u.href.length>240||!/\.[a-z]{2,63}$/.test(u.hostname) ||
    u.hostname.split('.').some(x=>!/^[a-z\d](?:[a-z\d-]{0,61}[a-z\d])?$/.test(x)))invalid();
  if(domains[field]&&(!domains[field].includes(u.hostname.replace(/^www\./,'')) || !/^\/[^/]+/.test(u.pathname)))invalid();
  return u.href;
}

export function tokenLogo(t: {profile?:Record<string,string>;symbol:string},small=false) {
  const u=t.profile?.logo;
  return `<span class="assetmark ${small?'tiny':''}">${u?`<img alt="${esc(t.symbol)} logo" src="${esc(u)}">`:esc(t.symbol?.slice(0,2)||'◇')}</span>`;
}
function profileLinks(p: Record<string,string>,review: boolean){
  let links='';
  for(const [key,name,,ico] of socials) {
    if(!p[key])continue;
    let url;
    try{url=webLink(key,p[key])}catch{continue}
    links+=`<a href="${esc(url)}" title="${esc(url)}" target="_blank" rel="noopener noreferrer nofollow ugc">${icon(ico,14)}${review?esc(url):name}${icon('arrow-up-right',12)}</a>`;
  }
  return links?`<div class="profiles ${review?'full':''}">${links}</div>`:'';
}
export function profileView(t: {profile?:Record<string,string>;symbol:string;name:string},review=false){
  const p=t.profile||{};
  return `<div class="tokenbio">${p.banner?`<img class="profilebanner" alt="${esc(t.symbol)} banner" src="${esc(p.banner)}">`:''}
  <div class="assetline">${tokenLogo(t)}<div><h3>${esc(t.name)}</h3><strong>${esc(t.symbol)}</strong></div></div>
  ${p.description?`<p>${esc(p.description)}</p>`:''}${profileLinks(p,review)}</div>`;
}

const mediaField = (key: string,title: string,ratio: string)=>`<div class="mediaslot">
<label class="dropart" data-upload="${key}">
<input type="file" aria-label="Upload ${key}" accept="image/png,image/jpeg,image/webp" data-file="${key}">
<span class="art-icon">${icon(key==='logo'?'image-up':'gallery-horizontal-end',24)}</span>
<span><b>${title}</b><small>${ratio} · <span>Upload</span></small></span></label>
<button type="button" hidden data-remove="${key}" aria-label="Remove ${key}">${icon('x',14)}</button></div>`;

const section=(n: number,label: string,badge='')=>`<h2 class="stepname"><span>0${n}</span>${label}${badge?`<small>${badge}</small>`:''}</h2>`;
export function studio({field,amt,launch=false,unlocked=false}: M.UI<'field'|'amt'>&{launch?:boolean;unlocked?:boolean}) {
  return `<div class="artboard">
    <form data-op="${launch?'launch':'createToken'}" id="studioForm" class="panel createlab" autocomplete="off">
    ${section(1,'Token identity','Fixed supply')}
    <div class="artpair">${mediaField('logo','Coin logo','1:1')}${mediaField('banner','Banner','3:1')}</div>
    <small class="arttip">Drop or select a PNG, JPG or WebP · 8 MB each · Center cropped</small>
    <div class="identityfields">${field('name','Token name','Aurora','text','maxlength="40"')}${field('symbol','Symbol','AURA','text','maxlength="12" minlength="2" pattern="[A-Za-z][A-Za-z0-9]{1,11}" spellcheck="false"')}${amt('Fixed supply','supply')}</div>
    <label><span>Description <output id="lettercount">0 / 280</output></span><textarea name="description" rows="2" maxlength="280" placeholder="What is this token for?"></textarea></label>
    ${section(2,'Social links','Optional')}
    <div class="socialgrid">${socials.map(([k,t,placeholder,ico])=>`<label><span>${icon(ico,15)}${t}</span><input name="${k}" spellcheck="false" autocapitalize="off" maxlength="240" inputmode="url" placeholder="${placeholder}"></label>`).join('')}</div>
    ${section(3,'Creator fee','Paid in OTH')}
    ${routingFields()}
    ${launch?section(4,'Opening liquidity','Permanent')+`<div class="socialgrid">${amt('Tokens in pool','token')}${amt('OTH in pool','oth')}</div>`:''}
    <p class="commitnote">${icon('lock-keyhole',17)}<span>${launch?'Pool deposits are permanent. You keep the remaining tokens.':'Your wallet receives the entire supply.'} You cannot edit the profile, fee or supply after signing. Upload only public artwork.</span></p>
    <div class="submitrow"><button class="btn primary">${icon(launch?'rocket':'sparkles',17)}${launch?'Review launch':'Create token'}${icon('arrow-right',17)}</button>
    <button type="button" data-resetdraft>Clear draft</button></div>
    <div class="inlineerror" role="alert"></div>
    </form>
    <aside class="previewcol"><div class="mintpreview panel">
    <div class="labline"><b>${icon('radio',17)} Live preview</b><small>Draft</small></div>
    <div class="previewbody"></div>
    <div class="previewfacts"><div><span>Fixed supply</span><b id="showSupply"></b></div><div><span>Creator fee</span><b id="showRate"></b></div></div>
    <div class="paperline">${icon('shield-check',16)} <b id="showMode"></b><i></i>6 decimals</div>
    </div>
    <div class="mintguide"><h3>${icon('fingerprint',18)} ${unlocked?'Review before signing':'Sign with your wallet'}</h3>
    <p>${unlocked?'Confirm the ticker, supply and fee. Your signature covers the artwork and links.':'Create or unlock a test wallet. Your draft stays in this tab while you switch pages.'}</p>
    <a class="textlink" href="${unlocked?'/developers/assets':'/wallet'}">${unlocked?'Token guide':'Open wallet'}${icon('arrow-up-right',15)}</a></div>
    </aside></div>`;
}
async function raster(file: File,kind: string) {
  const banner=kind==='banner',ratio=banner?3:1;
  if(!file||file.size>8_000_000||!['image/png','image/jpeg','image/webp'].includes(file.type))throw Error('Choose a PNG, JPG or WebP up to 8 MB.');
  let bmp;
  try{bmp=await createImageBitmap(file)}catch{throw Error('That image could not be opened. Choose another file.')}
  try{
    if(!bmp.width||!bmp.height||bmp.width*bmp.height>32e6)throw Error('Choose an image up to 32 megapixels.');
    const h=Math.min(bmp.height,bmp.width/ratio), w=h*ratio;
    const canvas=document.createElement('canvas');
    for(const size of (banner?[1200,960,768,576,384]:[384,288,224,160,112])){
      canvas.width=size;canvas.height=size/ratio;
      const c=canvas.getContext('2d');
      if(!c)throw Error('Canvas unavailable.');
      c.imageSmoothingQuality='high';
      c.drawImage(bmp,(bmp.width-w)/2,(bmp.height-h)/2,w,h,0,0,size,size/ratio);
      for(const quality of [.92,.78,.6]){
        const value=canvas.toDataURL('image/webp',quality);
        if(!value.startsWith('data:image/webp;base64,'))throw Error('Use a browser that can export WebP artwork.');
        if(value.split(',')[1].length <= (banner?72:24)*1024*4/3)return value;
      }
    }
    throw Error('Image is too complex. Choose a smaller file.');
  }finally{bmp.close()}
}
export function studioAction(f: HTMLFormElement,units: M.Studio['units'],state: M.State,from: string){
  const data=textFields(f), d=active.get(f);
  if(d.waiting.size)throw Error('Wait for the image preview.');
  const symbol=data.symbol.trim().toUpperCase(), name=data.name.trim();
  if(!name||/[<>]/.test(name))throw Error('Enter a token name.');
  if(symbol==='OTH'||state.tokens[symbol])throw Error('This ticker is already taken. Choose another symbol.');
  const profile={...d.images};
  if(data.description.trim()){
    profile.description=data.description.trim().replaceAll('\r\n','\n');
    if(/[<>\p{Cc}\p{Cf}\p{Zl}\p{Zp}]/u.test(profile.description.replaceAll('\n','')))throw Error('Use plain text in your description.');
  }
  for(const [k] of socials)if(data[k].trim())profile[k]=webLink(k,data[k]);
  return {type:'createToken',symbol,name,supply:units(data.supply),profile,...signedPolicy(data,from)};
}
export function clearStudio(key: string){drafts.delete(key)}
export function mountStudio(){
  const f=find(document, '#studioForm', HTMLFormElement);
  if(!f)return;
  const key=f.dataset.op,root=f.closest('.artboard')!,el=(s: string)=>root.querySelector<HTMLElement>(s)!;
  const d=drafts.get(key)||{images:{},values:{},waiting:new Map()};
  drafts.set(key,d);active.set(f,d);
  for(const [k,v] of Object.entries<string>(d.values)){
    const field=f.elements.namedItem(k);
    if(isField(field))field.value=v;
  }
  const err=el('.inlineerror')!;
  const refresh=()=>{
    for(const c of f.querySelectorAll('[name]'))if(isField(c))c.disabled=false;
    const v=d.values=textFields(f), profile={...d.images,description:v.description.trim()};
    for(const [k] of socials)if(v[k].trim()){try{profile[k]=webLink(k,v[k])}catch{}}
    const symbol=v.symbol.trim().toUpperCase(),name=v.name.trim();
    const t={symbol,name,profile};
    el('.previewbody').innerHTML=`<div class="samplebanner">${profile.banner?`<img src="${profile.banner}" alt="Banner preview">`:''}</div>
    <div class="assetline">${tokenLogo(t)}<div><h3>${esc(name||'Token name')}</h3><strong>${esc(symbol||'Ticker')}</strong></div></div>
    <p>${esc(profile.description||'Your description will appear here.')}</p>${profileLinks(profile,false)}`;
    const supply=previewUnits(v.supply);
    el('#showSupply').textContent=supply?displayAmount(supply):'—';
    el('#lettercount').textContent=v.description.length+' / 280';
    displayPolicy(el!,v,f);
    for(const k of ['logo','banner']){
      const box=el(`[data-upload="${k}"]`)!, art=d.images[k];
      el(`[data-remove="${k}"]`).hidden=!art;
      box.querySelector('small span')!.textContent=d.waiting.has(k)?'Processing':art?'Replace':'Upload';
      box.querySelector('.art-icon')!.innerHTML=art?`<img alt="" src="${art}">`:icon(k==='logo'?'image-up':'gallery-horizontal-end',24);
    }
  };
  d.repaint=refresh;
  const update=()=>{err.textContent='';refresh()};
  for(const box of findAll(f, '[data-upload]', HTMLElement)){
    const k=box.dataset.upload!,input=box.querySelector('input')!;
    const load=async (file: File)=>{
      if(!file)return;
      const tag=Symbol();d.waiting.set(k,tag);update();
      try{
        const value=await raster(file,k);
        if(d.waiting.get(k)===tag)d.images[k]=value;
      }catch(error){if(d.waiting.get(k)===tag){err.textContent=(error instanceof Error ? error.message : String(error));box.querySelector('input')!.focus()}}
      finally{if(d.waiting.get(k)===tag)d.waiting.delete(k);input.value='';d.repaint()}
    };
    input.onchange=()=>load(input.files![0]);
    box.ondragover=e=>{e.preventDefault();box.classList.add('dragging')};
    box.ondragleave=()=>box.classList.remove('dragging');
    box.ondrop=e=>{e.preventDefault();box.classList.remove('dragging');if(e.dataTransfer)load(e.dataTransfer.files[0])};
    el(`[data-remove="${k}"]`).onclick=()=>{delete d.images[k];d.waiting.delete(k);update()};
  }
  for(const btn of findAll(f, '[data-pct]', HTMLButtonElement))btn.onclick=()=>{find(f,'[name=creatorRate]',HTMLInputElement)!.value=btn.dataset.pct!;update()};
  el('[data-resetdraft]').onclick=()=>{f.reset();d.images={};d.waiting.clear();update();find(f,'[name=name]',HTMLInputElement)!.focus()};
  f.oninput=update;
  f.onchange=e=>{if(e.target instanceof HTMLSelectElement)update()};
  refresh();
}

export function swapEstimate(pool: M.Pool,side: string,input: number,slip: number|string) {
  const buy=side==='buy',rate=BigInt(creatorFeeMilliPct(pool));
  const charge=(n: number)=>Number(BigInt(n)*rate/100000n);
  const net=BigInt(buy?input-charge(input):input)*9970n;
  const gross=Number(BigInt(buy?pool.token:pool.oth)*net/(BigInt(buy?pool.oth:pool.token)*10000n+net));
  const creatorFee=charge(buy?input:gross);
  const out=buy?gross:gross-creatorFee;
  const min=Number((BigInt(out)*BigInt(10000-Number(slip))+9999n)/10000n);
  if(!min)throw Error('Amount too small for this pool');
  return {out,min,creatorFee,unit:buy?pool.symbol:'OTH'};
}
export function feeLine(pool: M.Pool,q: ReturnType<typeof swapEstimate>){
  return `<div class="kv"><span>Creator fee · ${creatorFeeMilliPct(pool)/1000+'%'}</span><b>${displayAmount(q.creatorFee)} OTH</b></div>`;
}
