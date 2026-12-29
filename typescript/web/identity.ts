import type * as M from './models.js';
import { find, findAll } from './dom.js';
import {loginStatement} from './proof-format.js';
let session: {session:string;expiresAt:number;address:string}|undefined;
export function signOut(rpc:(path:string,body:object)=>Promise<unknown>){
  if(session)rpc('auth/logout',{session:session.session}).catch(()=>{});
  session=undefined;
}
export function identityPage({head,panel,kv,esc,copied,a,wallet,state}: M.Studio){
  return head('Wallet security','Sign in with OTH','Confirm control of an unlocked hybrid key without sending funds or sharing your private key.')+
    '<div class="split">'+panel('fingerprint','Identity check',
    kv('Site',esc(location.origin))+kv('Network',copied(state.network,10))+
    (wallet?kv('Signing wallet',copied(wallet.address,12)):a('/wallet','Unlock wallet','wallet','btn primary'))+
    '<div id="identity-check" aria-live="polite"></div>')+
    panel('shield-check','What you authorize',
      '<p>'+esc(loginStatement)+'</p><p>The challenge expires in two minutes and works once. This tab keeps the session handle in memory for up to ten minutes. Lock your wallet to sign out.</p>'+
      '<p>This identifies the key on this device. A rotated account, legal name or right to spend requires separate checks.</p>'+
      '<div class="actions">'+a('/media','Sign a statement or file','arrow-up-right','textlink')+a('/developers/identity','API example','book-open','textlink')+'</div>')+'</div>';
}
export function mountIdentity({rpc,esc,kv,copied,state,wallet,login,live}: M.Studio&{login:(challenge:unknown)=>Promise<unknown>;live:()=>boolean}){
  const el=find(document, '#identity-check', HTMLElement)!;
  if(!el||!wallet)return;
  const button=(key: string,label: string,primary='')=>`<button type="button" data-identity="${key}" class="btn ${primary}">${label}</button>`;
  let challenge: M.Challenge|null;
  function draw(message=''){
    if(!el.isConnected)return;
    if(session&&session.expiresAt<=Date.now())session=undefined;
    const html=session?
      kv('Signed in as',copied(session.address,10))+kv('Expires',esc(new Date(session.expiresAt).toLocaleTimeString()))+
      '<div class="actions">'+button('check','Check session','primary')+button('end','Sign out')+'</div>':
      challenge?kv('Nonce',copied(challenge.nonce,10))+kv('Issued',esc(new Date(challenge.createdAt).toLocaleTimeString()))+
      '<p>'+esc(challenge.message)+'</p><div class="actions">'+button('confirm','Sign in','primary')+button('cancel','Cancel')+'</div>':
      '<div class="actions">'+button('begin','Get challenge','primary')+'</div>';
    el.innerHTML=html+'<p class="hint">'+esc(message)+'</p>';
  }
  draw();
  el.onclick=async event=>{
    if (!(event.target instanceof Element)) return;
    const action=event.target.closest('[data-identity]')?.getAttribute('data-identity');
    if(!action)return;
    const checkedSession=session;
    for(const b of findAll(el, '[data-identity]', HTMLButtonElement))b.disabled=true;
    try{
      if(!live())throw Error('Wallet has changed');
      if(action==='begin'){
        const result=await rpc('auth/challenge',{address:wallet.address,publicKey:wallet.publicKey});
        const c=result.challenge;
        if(c.network!==state.network||c.origin!==location.origin||c.address!==wallet.address||
          c.publicKey!==wallet.publicKey||c.message!==loginStatement)throw Error('Challenge mismatch');
        challenge=c;
      }
      if(action==='cancel')challenge=null;
      if(action==='end')signOut(rpc);
      if(action==='confirm'){
        const proof=await login(challenge);
        challenge=null;
        if(!live()||!el.isConnected)return;
        const result=await rpc('auth/verify',{proof});
        if(!live()||!el.isConnected){await rpc('auth/logout',{session:result.session});return}
        session=result;
      }
      if(action==='check')await rpc('auth/session',{session:checkedSession!.session});
      draw(action==='check'?'Session verified.':'');
    }catch(e){
      if(action==='check'&&session===checkedSession)signOut(rpc);
      challenge=null;
      draw((e instanceof Error ? e.message : String(e)));
    }
  };
}
