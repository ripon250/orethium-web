import type * as M from './models.js';
import { find, isField, textFields, upload } from './dom.js';
import {sealMemo,openMemo,readRequest,ballotStatus} from './portable.js';

const menu=[
  ['suite','Pulse','activity'], ['security/shield','Shield','shield-check'], ['commerce','Commerce','coins'],
  ['names','Names','link'],['certificates','Verify','badge-check'], ['notes','Notes','lock-keyhole'],
  ['connect','Connect','blocks'],['proposals','Council','vote']
];
const topics=[
 ['downloads','Downloads','Get apps, miners, development tools and signed build information.'],
 ['orderbook','Order book','Review bids and asks or place a fixed price order.'],
 ['liquidity','Liquidity','Deposit both assets or withdraw an unlocked pool position.'],
 ['checkout','Point of sale','Create a QR checkout or encrypt a statement for a reviewer.'],
 ['decisions','Council actions','Sponsor a grant or activate a mining rule after a stake vote.'],
 ['security/shield','Payment shield','Schedule a transfer, manage trusted addresses or enroll a recovery wallet.'],
 ['commerce','Commerce','Stream funds, vest tokens, release milestones and route swaps through OTH.'],
 ['names','Name service','Claim a .oth name and review its full destination before payment.'],
 ['certificates','File credentials','Check a file, certify an update or revoke an earlier version.'],
 ['notes','Sealed notes','Send encrypted text. Share the one-time key through a separate channel.'],
 ['connect','Wallet requests','Generate or open a portable payment request with an expiry and reference.'],
 ['proposals','Protocol council','Vote with a snapshot of active delegations. Review the two-day waiting period.'],
 ['operations','Node operations','Monitor validators and the independent reader, then rehearse an outage.']
];
const act=(kind: string,text: string,extra='',style='')=>`<button type="button" class="btn ${style}" data-saction="${kind}" ${extra}>${text}</button>`;
const field=(title: string,name: string,attrs='')=>`<label>${title}<input name="${name}" required autocapitalize="off" spellcheck="false" autocomplete="off" ${attrs}></label>`;
const actionForm=(op: string,html: string,button: string)=>`<form data-suite="${op}">${html}<button class="btn primary">${button} <span aria-hidden="true">↗</span></button></form>`;
const hint=(body: string)=>`<p class="s-help">${body}</p>`;
const payAmount=field('Amount in OTH','amount','inputmode="decimal" placeholder="0.000000" maxlength="17"');
const address=field('Destination address','to','placeholder="OTH…" maxlength="61"');
const choose=(title: string,name: string,values: string[])=>`<label>${title}<select name="${name}">${values.map(x=>`<option>${x}</option>`).join('')}</select></label>`;
const date=(n: number)=>new Date(n).toISOString().slice(0,16).replace('T',' ')+' UTC';
const fileInput=field('Local file · up to 64 MiB','file','type="file"');
const grid=(...items: string[])=>`<section class="s-grid">${items.join('')}</section>`;
const row=(body: string)=>`<article class="s-item">${body}</article>`;
const control=(id: string,op: string,label: string)=>act(op,label,'data-id="'+id+'"');
const txLink=(id: string,ctx: M.Studio)=>ctx.a('/explorer/tx/'+id,'Receipt','arrow-up-right','textlink');
const list=(items: string[],empty: string)=>items.join('')||hint(empty);
const tipTime=(s: M.State)=>Math.max(s.timestamp,s.serverTime??0,Date.now());
function dashboard(ctx: M.Studio){
  const {state:s,icon,esc,a}=ctx;
  const data=metrics(s);
  const recent=data.slice(-32),max=Math.max(...recent.map(b=>b.txs),1);
  const stats=[['Finalized height','#'+s.height],['Transactions',data.reduce((n,b)=>n+b.txs,0).toLocaleString('en-US')],
    ['Validator votes',data.reduce((n,b)=>n+b.votes,0).toLocaleString('en-US')],['Created tokens',Object.keys(s.tokens).length]];
  const width=800/recent.length;
  const graph=recent.map((b,i)=>{
    const x=i*width+4,h=99*b.txs/max;
    return `<a href="/explorer/block/${b.height}" aria-label="Block ${b.height}, ${b.txs} transactions"><title>Block #${b.height} · ${b.txs} transactions · ${b.votes} votes</title><rect x="${x}" y="5" height="112" rx="4" width="${width-8}" fill="#8e99e017"/><rect x="${x}" y="${112-h}" height="${h+5}" rx="3" width="${width-8}" fill="url(#pulseBars)"/></a>`;
  }).join('');
  const counts=new Map();
  for(const b of s.blocks) for(const tx of b.txs) counts.set(tx.action.type,(counts.get(tx.action.type)||0)+1);
  const first=[...counts].sort((a,b)=>b[1]-a[1]).slice(0,5);
  return `<section class="s-overview"><div class="s-chart">
    <div class="s-line"><h2>${icon('activity')} Block activity</h2>${act('metrics','Export CSV')}</div>
    <div class="s-metrics">${stats.map(([key,v])=>`<div><small>${key}</small><b>${v}</b></div>`).join('')}</div>
    <svg class="s-graph" viewBox="0 0 800 125" preserveAspectRatio="none" role="group" aria-label="Transactions by finalized block">
    <defs><linearGradient id="pulseBars" x1="0" x2="0" y1="0" y2="1"><stop stop-color="#55f4de"/><stop offset="1" stop-color="#8879ff"/></linearGradient></defs>${graph}</svg>
    <div class="s-line"><small>#${recent[0].height}</small><small>Transactions per block</small><small>#${s.height}</small></div></div>
    <div class="s-types"><h2>${icon('layers-3')} Top actions</h2>
    ${list(first.map(([key,n])=>`<div class="s-type"><div class="s-line"><span>${esc(key.replace(/([a-z])([A-Z])/g,'$1 $2'))}</span><b>${n}</b></div><meter min="0" max="${first[0][1]}" value="${n}"></meter></div>`),'Waiting for the first signed transaction.')}
    ${a('/explorer','Explore the ledger','arrow-up-right','textlink')}</div></section>
    <div class="s-line s-sub"><h2>Tools &amp; services</h2>${a('/developers/suite','Integration guide','book-open','textlink')}</div>
    <div class="s-tiles">${topics.map(([key,name,desc],i)=>`<a class="s-tile" href="/${key}"><div class="s-line"><span>${icon(menu.find(x=>x[0]===key)?.[2]||'network',21)}</span><small>${String(i+1).padStart(2,'0')} ${icon('arrow-up-right',15)}</small></div><h3>${name}</h3><p>${desc}</p></a>`).join('')}</div>`;
}
function metrics(s: M.State){
  return s.blocks.map(b=>({height:b.height,timestamp:b.timestamp,txs:b.txs.length,votes:b.votes.length,hash:b.hash}));
}
function names(ctx: M.Studio){
  const {state:s,me,panel,esc,copied,kv}=ctx;
  const now=tipTime(s);
  const n=field('Choose a name','name','placeholder="alex.oth" maxlength="28"');
  const rows=Object.entries<M.NameRecord>(s.names??{}).filter(([,r])=>r.until>now).map(([name,r])=>{
    const button=(op: string,title: string)=>act(op,title,'data-name="'+esc(name)+'"');
    return row(`<div class="s-line"><h3>${esc(name)}</h3><small>${r.owner===me?'You own this name':'Active'}</small></div>${kv('Owner',copied(r.owner))}${kv('Expires',date(r.until))}
      ${r.offer&&r.offer.until>now?kv('Offered to',copied(r.offer.to))+kv('Accept by',date(r.offer.until)):''}
      <div class="actions">${r.owner===me?(r.until-now<=30*86400000?button('renewName','Renew'):'')+(r.offer?button('cancelName','Cancel offer'):'')+
        actionForm('offerName','<input type="hidden" name="name" value="'+esc(name)+'">'+address,'Offer name'):button('pick','Select for payment')}
      ${r.offer?.to===me&&r.offer.until>now?button('acceptName','Accept ownership'):''}</div>`);
  });
  return grid(panel('link','Claim a name',actionForm('registerName',n,'Review registration')+hint('Use 3–24 lowercase letters or digits. Start with a letter. Registration lasts one year. Keep 1 test OTH in your wallet. Up to eight active names.')),
    panel('send','Pay by name',actionForm('sendName',n+'<output data-resolved></output>'+payAmount,'Review payment')+hint('Confirm the full address with the recipient. A change of owner or revision invalidates the payment.')))+
    panel('list-filter','Name directory',list(rows,'No active names. Register one to try an address lookup.'));
}
function files(ctx: M.Studio){
  const {state:s,panel,esc,me,kv,copied}=ctx;
  const options=Object.entries<M.Certificate>(s.certificates??{}).filter(([,f])=>f.issuer===me&&!f.next&&f.revokedAt===null);
  return grid(panel('scan','Verify a file',actionForm('match',fileInput,'Check file history')+'<div id="s-match" aria-live="polite"></div>'+hint('The bytes stay here. A matching digest shows what an address signed. Check the issuer separately.')),
    panel('badge-check','Issue certificate',actionForm('certifyFile',fileInput+field('Public title','title','maxlength="72"')+choose('Category','kind',['document','image','video','software','audio','other'])+
    `<label>Version history<select name="previous"><option value="">New record</option>${options.map(([id,f])=>`<option value="${id}">Update ${esc(f.title)} · V${f.version} · ${id.slice(0,9)}</option>`).join('')}</select></label>`,'Review certificate')+hint('Only the digest, size and public metadata go on chain. Keep the original file.')))+
    panel('file-text','Public register',list(Object.entries<M.Certificate>(s.certificates??{}).reverse().map(([id,f])=>row(`<div class="s-line"><h3>${esc(f.title)} · V${f.version}</h3>${txLink(id,ctx)}</div>${kv('Issuer',copied(f.issuer))}${kv('SHA-256',copied(f.digest))}
    ${kv('Status',f.revokedAt!==null?'Revoked':f.next?'Superseded':'Current')}${f.previous?kv('Previous',txLink(f.previous,ctx)):''}${f.next?kv('Next',txLink(f.next,ctx)):''}${me===f.issuer&&f.revokedAt===null?control(id,'revokeFile','Review revocation'):''}`)),'Certificates will appear here after finalization.'));
}
function notes(ctx: M.Studio){
  const {panel,state:s,me,copied,kv}=ctx;
  const inbox=s.blocks.flatMap(b=>b.txs).filter(t=>t.action.type==='sealedNote'&&(t.from===me||t.action.to===me)).reverse();
  return grid(panel('lock-keyhole','Seal text',
    actionForm('seal',address+'<label>Private text<textarea autocomplete="off" name="note" required maxlength="2048" spellcheck="false"></textarea></label>','Generate a one-time key')+
    '<div id="s-sealed"></div>'+hint('Each note uses a new AES-256-GCM key. Share it separately over a trusted channel. Anyone with the key can read the text. Addresses, timing and length stay public.')),
    panel('key-round','Open a note',list(inbox.map(t=>row(kv('From',copied(t.from))+kv('To',copied(t.action.to))+txLink(t.id,ctx)+
      actionForm('open','<input type="hidden" name="id" value="'+t.id+'">'+field('One-time key','key','type="password" maxlength="44"'),'Decrypt locally')+'<output class="s-private"></output>')),'Unlock a wallet to see its signed notes. Decryption keys are never saved by this page.')));
}
function connect(ctx: M.Studio){
  const {panel,me,esc,a}=ctx;
  return grid(panel('qr-code','Request a payment',
    actionForm('makeRequest',field('Receiving address','to',`value="${esc(me)}" maxlength="61"`)+payAmount+field('Unique reference','reference','placeholder="order-1042" maxlength="48"')+
      choose('Valid for · minutes','minutes',['15','30','60','180']),'Download request')+hint('Give the JSON file to the payer. The exact address, reference and amount can settle once across all wallets. Use a new reference for each order.')),
    panel('scan','Review a request',actionForm('requestPay',field('OTH-PAY-1 · JSON','request','type="file" accept=".json,application/json"'),'Inspect payment')+
    hint('Anyone can create a request. Confirm the recipient and reference independently. Importing a file grants no wallet permissions.')+
    '<div class="actions">'+a('/security/sign-in','Sign in','fingerprint')+a('/agents','Permissions','sliders-horizontal')+a('/merchant','Invoices','shopping-bag')+'</div>'));
}
function council(ctx: M.Studio){
  const now=Math.max(Date.now(),tipTime(ctx.state));
  const {state:s,me,kv,panel,esc,money,copied,a}=ctx;
  return grid(panel('vote','Submit an OIP',actionForm('proposeChange',field('Title','title','maxlength="72"')+choose('Topic','category',['protocol','treasury','grants','security','community'])+
    '<label>Public summary<textarea name="summary" required maxlength="480"></textarea></label>'+field('Specification · SHA-256','digest','minlength="64" maxlength="64"'),'Review proposal')),
    panel('clock-3','Decision rules',kv('Vote weight','Active delegated OTH')+kv('Voting period','7 days')+kv('Quorum','One third of snapshot')+kv('Approval','More yes than no')+kv('Review delay','48 hours')+
    hint('Ordinary OIPs are advisory. Funded grants and network rules have binding terms. Review the beneficiary or rule before voting. Weights are fixed at submission.')+a('/staking','Delegate OTH','arrow-up-right','textlink')))+
    panel('layers-3','Improvement proposals','<div data-ledger-fragment="proposals">'+list(Object.entries<M.Change>(s.changes??{}).reverse().map(([id,p])=>{
      const status=p.settled?p.settled.outcome:p.terms&&now>=p.closes?
        (now<p.reviewAt?'Review delay':'Ready for settlement'):ballotStatus(p,now);
      return row(`<div class="s-line"><h3>${esc(p.title)}</h3>${txLink(id,ctx)}</div><p>${esc(p.summary)}</p>${kv('Status',status)}${p.terms?(p.terms.to?kv('Escrow grant',money(p.terms.amount)+' OTH')+kv('Payee',copied(p.terms.to,0)):kv('Binding · two thirds','Mining target 18–22 bits')):''}${kv('Specification',copied(p.digest))}${kv('Snapshot','#'+p.height+' · '+money(p.total)+' OTH')}${kv('Closes',date(p.closes))}${kv('Yes / No',money(p.yes)+' / '+money(p.no))}${kv('Your weight',money(p.weights[me])+' OTH')}
        ${Object.hasOwn(p.ballots,me)?kv('Your ballot',p.ballots[me]?'Yes':'No'):status==='Voting open'&&p.weights[me]?'<div class="actions">'+control(id,'yes','Vote yes')+control(id,'no','Vote no')+'</div>':''}`);
    }),'Activate a delegation before opening the first proposal.')+'</div>');
}
const tools:Record<string,(ctx:M.Studio)=>string>={suite:dashboard,names,certificates:files,notes,proposals:council,connect};
export function suitePage(key: string,ctx: M.Studio){
  const name={suite:'Network pulse',names:'Name service',notes:'Sealed notes',certificates:'File credentials',connect:'Orethium Connect',proposals:'Protocol council'}[key];
  return ctx.head('Orethium · Local tools',name!,'',ctx.a('/wallet',ctx.wallet?ctx.cut(ctx.me,6):'Open wallet','wallet'))+
    `<div class="suite10"><nav class="s-nav" aria-label="Network tools">${menu.map(([k,label,i])=>`<a href="/${k}" ${key===k?'aria-current="page"':''}>${ctx.icon(i,16)}${label}</a>`).join('')}</nav>${tools[key](ctx)}</div>`;
}
let discard: (()=>void)|null;
export function clearNotes(){discard?.();discard=null}
async function digest(file: File){
  if(!file?.size||file.size>64*1024**2)throw Error('Choose a non-empty file up to 64 MiB.');
  const bytes=await crypto.subtle.digest('SHA-256',await file.arrayBuffer());
  return Array.from(new Uint8Array(bytes),n=>n.toString(16).padStart(2,'0')).join('');
}
export function mountSuite(ctx: M.Studio&{currentState?:()=>M.State}){
  const {state:s,review,fail,downloadJson,validAddress,units,me,esc,kv,copied,ensureWallet}=ctx;
  const root=find(document, '.suite10', HTMLElement)!;
  clearNotes();
  const current=()=>ctx.currentState?.()??s;
  const byName=(n: string)=>current().names?.[n.trim().toLowerCase()];
  const pay=find(root, '[data-suite="sendName"]', HTMLFormElement)!;
  const payName=pay && find(pay,'[name=name]',HTMLInputElement);
  function resolveName(){
    const record=byName(payName!.value);
    pay.querySelector('output')!.textContent=record?.until>tipTime(current())?record.owner:'No active registration';
  }
  if(pay)payName!.oninput=resolveName;
  let sealed: M.Draft|undefined;
  const revisions=new WeakMap();
  root.addEventListener('input',event=>{
    if (!isField(event.target))return;
    const form=event.target.form;
    if(!form)return;
    revisions.set(form,(revisions.get(form)??0)+1);
    if(form.dataset.suite==='match')root.querySelector('#s-match')!.replaceChildren();
    if(form.dataset.suite==='open')form.parentElement!.querySelector('output')!.textContent='';
  });
  function reset(){
    sealed=undefined;
    root.querySelector('#s-sealed')?.replaceChildren();
    for(const el of root.querySelectorAll('.s-private,input[name="key"],textarea[name="note"]')){
      if(el.matches('output'))el.textContent='';
      else if (isField(el)) el.value='';
    }
  }
  if(root.querySelector('#s-sealed')){
    discard=reset;
    find(root, '[data-suite="seal"]', HTMLFormElement)!.oninput=()=>{sealed=undefined;root.querySelector('#s-sealed')!.replaceChildren()};
  }
  async function submit(form: M.Form){
    const revision=revisions.get(form);
    const unchanged=()=>form.isConnected&&revisions.get(form)===revision;
    const type=form.dataset.suite!,v=textFields(form);
    const name=v.name?.trim().toLowerCase();
    if(type==='registerName')return review({type,name});
    if(['offerName','sendName'].includes(type)){
      const entry=byName(name);
      if(!entry||entry.until<=tipTime(current()))throw Error('Resolve an active name first');
      if(type==='sendName'&&s.names?.[name]?.revision!==entry.revision){
        resolveName();
        throw Error('Registration changed. Reopen Names and check the new owner before paying.');
      }
      return review({type,name,revision:entry.revision,to:type==='offerName'?v.to.trim():entry.owner,...(type==='sendName'?{amount:units(v.amount)}:{})});
    }
    if(type==='certifyFile'||type==='match'){
      const file=upload(form,'file');
      const hash=await digest(file);
      if(!unchanged())return;
      if(type==='match'){
        const matches=Object.entries<M.Certificate>(current().certificates??{}).filter(([,f])=>f.digest===hash&&f.size===file.size);
        root.querySelector('#s-match')!.innerHTML=kv('SHA-256',copied(hash))+
          list(matches.map(([id,f])=>row(kv('Match',esc(f.title))+kv('Issuer',copied(f.issuer,0))+kv('Version',f.version)+
            kv('Status',f.revokedAt!==null?'Revoked':f.next?'Superseded':'Current')+txLink(id,ctx))),'No file with this digest is registered at this tip.');
        return;
      }
      return review({type,digest:hash,size:file.size,title:v.title.trim(),kind:v.kind,...(v.previous?{previous:v.previous}:{})});
    }
    if(type==='proposeChange')return review({type,title:v.title.trim(),category:v.category,digest:v.digest.trim().toLowerCase(),summary:v.summary.trim()});
    if(type==='makeRequest'){
      const packet={format:'OTH-PAY-1',network:s.network,to:v.to.trim(),amount:units(v.amount),reference:v.reference.trim(),expiresAt:Date.now()+Number(v.minutes)*60000};
      readRequest(packet,s.network,validAddress);
      return downloadJson('OTH-'+packet.reference+'.json',packet);
    }
    if(type==='requestPay'){
      const request=upload(form,'request');
      if(!request?.size||request.size>2048)throw Error('Expected a request file under 2 KiB');
      const action=readRequest(JSON.parse(await request.text()),s.network,validAddress);
      if(unchanged())review(action);
      return;
    }
    if(type==='seal'){
      ensureWallet();
      if(!validAddress(v.to.trim())||v.to.trim()===me)throw Error('Choose a different valid wallet');
      const packet=await sealMemo(v.note,{network:s.network,from:me,to:v.to.trim()});
      if(!form.isConnected||discard!==reset||form.elements.note.value!==v.note||form.elements.to.value!==v.to)return;
      form.elements.note.value='';
      sealed=packet.action;
      const box=root.querySelector('#s-sealed')!;
      box.innerHTML=hint('Save this key privately before signing. It disappears when you leave, lock or send. Keep the key off chain.')+
        '<input readonly class="s-private" type="password" autocomplete="off" aria-label="Note key"><div class="actions">'+act('reveal','Show key')+
        act('sealedNote','Review sealed note')+act('discard','Discard')+'</div>';
      box.querySelector('input')!.value=packet.key;
      return;
    }
    if(type==='open'){
      const box=form.parentElement!.querySelector('output')!;
      box.textContent='';
      form.elements.key.value='';
      const record=await ctx.rpc('transaction/'+v.id);
      if(!record.verified||record.tx?.id!==v.id||record.tx?.action.network!==s.network||![record.tx.from,record.tx.action.to].includes(me))throw Error('This receipt did not verify.');
      const result=await openMemo(v.key.trim(),record.tx);
      if(unchanged()&&discard===reset)box.textContent=result;
    }
  }
  root.onsubmit=async event=>{
    event.preventDefault();event.stopPropagation();
    if (!(event.target instanceof HTMLFormElement)) return;
    const b=event.submitter;
    if(b instanceof HTMLButtonElement)b.disabled=true;
    try{await submit(event.target as M.Form)}catch(error){fail(error)}finally{if(b instanceof HTMLButtonElement)b.disabled=false}
  };
  root.onclick=event=>{
    if (!(event.target instanceof Element)) return;
    const b=event.target.closest('[data-saction]');
    if(!(b instanceof HTMLButtonElement))return;
    const {saction:type,id,name=''}=b.dataset;
    if(!type)return;
    try{
      if(type==='metrics'){
        const lines=['height,timestamp_ms,transactions,votes,block_hash',...metrics(s).map(r=>Object.values(r).join(','))];
        const el=document.createElement('a');
        el.download='orethium-blocks-'+s.height+'.csv';
        el.href=URL.createObjectURL(new Blob([lines.join('\r\n')],{type:'text/csv'}));
        el.click();setTimeout(()=>URL.revokeObjectURL(el.href),30000);return;
      }
      if(type==='pick'){payName!.value=name;resolveName();find(pay,'[name=amount]',HTMLInputElement)!.focus();return}
      if(type==='reveal'){
        const input=find(root, '#s-sealed input', HTMLInputElement)!;
        input.type=input.type==='password'?'text':'password';
        b.textContent=input.type==='password'?'Show key':'Hide key';return;
      }
      if(type==='discard')return reset();
      if(type==='sealedNote'&&sealed)return review(sealed);
      if(type==='yes'||type==='no')return review({type:'voteChange',id,yes:type==='yes'});
      if(type==='revokeFile')return review({type,id});
      if(['cancelName','renewName','acceptName'].includes(type))review({type,name,revision:byName(name).revision});
    }catch(error){fail(error)}
  };
}
