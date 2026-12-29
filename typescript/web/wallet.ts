type WalletView = M.UI<'esc'|'money'|'a'|'btn'|'icon'|'mini'|'copied'|'cut'|'form'|'field'|'tokenLogo'|'txRow'|'when'> & {
  state:M.State;wallet:M.WalletKey|null;w:M.LocalAccount;me:string;active:string;online:boolean;
  signature:string;top:string;pick:string;controlled:string;recent:M.Transfer[];coin:string;hybrid:boolean;
};
import type * as M from './models.js';
import {newRecoveryPhrase, normalizePhrase, recoverPhrase, importPrivateSeed, exportPrivateSeed} from './crypto.js';

export function walletLayout(ctx: WalletView) {
  const {state,wallet,w,me,active,online,signature,top,pick,controlled,recent,coin,esc,money,
    a,btn,icon,mini,copied,cut,form,field,tokenLogo,txRow,when,hybrid}=ctx;
  const credit=(t: M.Token)=>t.balances[me]||0;
  const pending=new Map();
  const escrow=new Map();
  for(const order of Object.values<M.Order>(state.limitOrders??{})){
    if(order.maker!==me)continue;
    const bid=order.side==='buy',symbol=bid?'OTH':order.symbol;
    escrow.set(symbol,(escrow.get(symbol)??0)+(bid?order.oth:order.token));
  }
  for(const s of Object.values<M.Stream>(state.streams??{})){
    if(s.to===me && s.claimed<s.amount)pending.set(s.symbol,(pending.get(s.symbol)??0)+(s.amount-s.claimed));
  }
  const locked=(t: M.Token)=>Object.values<M.TokenLock>(t.locks||{}).reduce((n,l)=>n+(l.owner===me?l.amount:0),
    (pending.get(t.symbol)??0)+(escrow.get(t.symbol)??0));
  const assets=Object.values<M.Token>(state.tokens).filter(t=>credit(t)||locked(t)||t.owner===me||t.feePaid?.[me]);
  const signal=`<span class="wo-signal ${online?'':'wo-stale'}"><i></i>${online?'Block #'+state.height:'Offline'}</span>`;
  const card=`<section class="balancecard wo-card"><span class="wo-lines" aria-hidden="true"></span>
    <div class="wo-over">${coin}${wallet?'Available balance':'Orethium'} ${signal}</div>
    <h2>${wallet?money(w.balance)+' <small>OTH</small>':pick?'Wallet locked':'Your OTH wallet'}</h2>
    ${wallet?copied(me,13):'<p>'+(pick?cut(active,14):'Personal vault · Test assets only')+'</p>'}
    <div class="wo-foot">${icon('fingerprint',17)}${wallet?signature:'Local key storage'}<span>${wallet?'Unlocked':'Local devnet'}</span></div>
  </section>`;
  const creation=`<div class="wo-grid wo-access">
    ${btn('create','Create wallet','plus',pick?'btn':'btn primary')}${btn('restore','Import backup','upload')}
    ${hybrid?btn('words','New phrase','key-round')+btn('recoverWords','Restore phrase','history')+btn('importSecret','Import private key','lock-keyhole'):''}
    ${btn('walletSnapshot','View balances','scan')}
  </div>`;
  if(!wallet) return top+`<section class="wo-layout wo-locked">
    <div class="panel vault">${card}
      ${pick?form('unlock',pick+field('password','Password','Unlock locally','password','autocomplete="current-password"'),'Unlock wallet'):''}
      ${creation}
    </div>
    <div class="panel wo-basics">
      ${mini('shield-check','Wallet essentials',a('/security/shield','Shield','arrow-up-right','textlink'))}
      ${[
        ['key-round','Choose your recovery method',hybrid?'Create an encrypted wallet or choose New phrase for a wallet you can restore with 12 or 24 words.':'Choose a signing policy and save your encrypted wallet.'],
        ['fingerprint','Keep secrets offline','Record recovery words on paper. Anyone with those words or your private key can spend your funds.'],
        ['download','Save an encrypted backup','Keep the backup file and password apart. A new password cannot unlock an older backup.'],
        ['scan','Follow a public address','View OTH and token balances with just an address. Use only test assets here.'],
      ].map(([i,k,v])=>`<div class="wo-step">${icon(i,21)}<div><h3>${k}</h3><p>${v}</p></div></div>`).join('')}
    </div></section>`;
  const rows=assets.map(t=>{
    const symbol=esc(t.symbol),amount=credit(t),lock=locked(t);
    return `<div class="wo-token"><a href="/explorer/token/${symbol}" class="wo-row">
      ${tokenLogo(t,true)}<span><b>${symbol}</b><small>${esc(t.name)}</small></span>
      <span class="wo-sum">${money(amount)}${lock?'<small>'+money(lock)+' locked</small>':''}
      ${t.feePaid?.[me]?'<small>'+money(t.feePaid[me])+' OTH rewarded</small>':''}</span>
      </a>${amount?btn('walletSendToken','Send','arrow-up-right','btn compact','data-symbol="'+symbol+'"'):a('/tokens?asset='+symbol,'View','arrow-up-right','btn compact')}</div>`;
  }).join('');
  return top+`<section class="wo-layout">
    <div class="wo-stack">
      <section class="panel vault">
        <div data-wo-live="balance">${card}</div>
        <div class="wo-grid wo-actions">${btn('send','Send','arrow-up-right','btn primary')}${btn('receive','Receive','qr-code')}${btn('claimFaucet','Faucet','droplet')}${a('/mining','Mine','cpu')}</div>
        <div class="wo-metrics" data-wo-live="policy">
          <div>Bonded<b>${money(w.staked)} OTH</b></div>
          <div>Daily limit<b>${w.dailyLimit?money(w.dailyLimit)+' OTH':'Off'}</b></div>
          <div>Nonce<b>${w.nonce}</b></div>
          ${pending.has('OTH')?'<div>Unclaimed streams<b>'+money(pending.get('OTH'))+' OTH</b></div>':''}
          ${escrow.has('OTH')?'<div>Order escrow<b>'+money(escrow.get('OTH'))+' OTH</b></div>':''}
          ${w.mined?'<div>Mined<b>'+money(w.mined)+' OTH</b></div>':''}
          ${w.pendingLimit?'<div>New limit<b>'+money(w.pendingLimit.amount)+' · '+when(w.pendingLimit.readyAt)+'</b></div>':''}
        </div>
        ${pick}${controlled}
        <div class="wo-grid wo-protect">${btn('backup','Backup','download')}${btn('lock','Lock','lock')}${btn('manageKeys','Manage keys','key-round')}</div>
        <div class="wo-keys">${btn('create','Create','plus','textlink')}${btn('restore','Import','upload','textlink')}${btn('walletSnapshot','Balances','scan','textlink')}</div>
      </section>
    </div>
    <div class="wo-stack">
      <section class="panel" data-wo-live="assets">
        ${mini('layers-3','My assets',a('/swap','Swap','arrow-left-right','textlink'))}
        <a class="wo-row wo-native" href="/explorer/account/${encodeURIComponent(me)}">${coin}<span><b>OTH</b><small>Native coin</small></span><span class="wo-sum">${money(w.balance)}</span>${icon('chevron-right',14)}</a>
        ${rows||'<p class="hint">Issued tokens appear here after you create or receive them.</p>'}
        <div class="wo-links">${a('/explorer/tokens','All tokens','arrow-up-right','textlink')}${a('/tokens/controls','Token controls','sliders-horizontal','textlink')}${pending.size?a('/commerce','Claim streams','clock-3','textlink'):''}${escrow.size?a('/orderbook','Manage orders','arrow-up-right','textlink'):''}</div>
      </section>
      <section class="panel wo-activity" data-wo-live="activity">
        ${mini('activity','Activity',a('/explorer/account/'+encodeURIComponent(me),'Explorer','arrow-up-right','textlink'))}
        ${recent.slice(0,6).map(txRow).join('')||'<p class="hint">Claim 1,000 test OTH from the faucet to start your history.</p>'}
      </section>
    </div>
      <div class="panel wo-utilities">${mini('sliders-horizontal','Wallet tools')}<div class="wo-grid wo-tools">
        ${a('/security/shield','Shield','shield-check')}${a('/security','Security','key-round')}${a('/security/sign-in','Sign in','fingerprint')}${a('/media','Media','radio')}${a('/payments','Payments','qr-code')}${a('/staking','Staking','coins')}${a('/tokens','Assets','layers-3')}
      </div></div>
  </section>`;
}

// A portable, explicitly unverified balance view. No private wallet metadata,
// signing keys or transaction data enter this export.
export function walletSnapshot(state: M.State,address: string) {
  const account=state.accounts[address];
  return {
    format:'OTH-BALANCES-1',address,network:state.network,height:state.height,tip:state.blocks.at(-1)!.hash,
    available:account?.balance||0,staked:account?.staked||0,
    tokens:Object.values<M.Token>(state.tokens).filter(t=>t.balances[address]>0).map(t=>[t.symbol,t.balances[address]])
  };
}

export function walletDialogs({modal,popup,btn,field,form,icon,validAddress,money,esc,to,a,downloadJson}: M.UI<'modal'|'popup'|'btn'|'field'|'form'|'icon'|'validAddress'|'money'|'esc'|'to'|'a'|'downloadJson'>) {
  let generation=0, pendingPhrase='', timer: ReturnType<typeof setTimeout>;
  const secretKind='[data-wo-private]';
  const passField=(title='New password')=>field('password',title,'At least 12 characters','password','minlength="12" maxlength="256" autocomplete="new-password"');
  const passwords=()=>passField()+field('repeat','Confirm password','Repeat password','password','maxlength="256" autocomplete="new-password"');
  const warning=(text: string)=>`<p class="wo-warning">${icon('triangle-alert',18)}<span>${text}</span></p>`;
  const phraseFields=(label: string)=>field('phrase',label,'English words in order','password','autocapitalize="off" autocomplete="off" spellcheck="false" maxlength="320"');
  const close=()=>btn('close','Done','check','btn primary');
  function reset(){
    generation++;
    pendingPhrase='';
    clearTimeout(timer);
    if (modal.querySelector(secretKind+',input[type=password]')) modal.replaceChildren();
  }
  function conceal(){
    if (modal.querySelector(secretKind+',input[type=password]')) {
      modal.close();
      reset();
    }
  }
  modal.addEventListener('close',()=>{ if(!modal.open) reset(); });
  document.addEventListener('visibilitychange',()=>{ if(document.hidden)conceal(); });
  window.addEventListener('pagehide',conceal);
  function show(title: string,body: string){
    generation++;
    clearTimeout(timer);
    popup(title,'<div data-wo-private>'+body+'</div>');
    timer=setTimeout(conceal,120000);
  }
  function start(action: string,ctx: {wallet:M.WalletKey|null;active:string}){
    const {wallet,active}=ctx;
    if(action==='manageKeys'){
      popup('Manage keys',warning('Back up the active signing address. The active key can differ from an account you control.')+
        '<p class="wo-address">'+esc(active)+'</p><div class="wo-grid">'+btn('backup','Encrypted backup','download')+btn('recoverWords','Restore phrase','history')+
        ([3,4].includes(wallet?.algorithm??0)?btn('revealSecret','Export private key','key-round')+btn('importSecret','Import private key','lock-keyhole'):'')+'</div>');
    }else if(action==='words'){
      show('Recovery words',warning('Create a new wallet. Only proceed in private. Record every word on paper. Never share, photograph or paste your words into a website you do not trust.')+
        '<div class="wo-grid">'+btn('generate12','12 words','key-round')+btn('generate24','24 words','shield-check','btn primary')+'</div><p class="hint">24 words provide more randomness. Your local password protects this device. It is separate from recovery.</p>');
    }else if(action==='generate12'||action==='generate24'){
      pendingPhrase=newRecoveryPhrase(action==='generate12'?12:24);
      show('Write down your words',warning('Shown once. Keep the exact order. Hidden if you leave this page or after two minutes.')+
        '<ol class="wo-words" translate="no">'+pendingPhrase.split(' ').map(w=>'<li>'+w+'</li>').join('')+'</ol>'+btn('confirmWords','I recorded every word','check','btn primary'));
    }else if(action==='confirmWords'){
      if(!pendingPhrase)throw Error('Start a new recovery phrase.');
      show('Confirm your backup',form('wordCheck',phraseFields('Re-enter every word')+passwords(),'Create wallet','Use a unique password. The phrase itself will not be saved.'));
    }else if(action==='recoverWords'||action==='importSecret'){
      const phrase=action==='recoverWords';
      show(phrase?'Restore from words':'Import private key',warning('Use only Orethium test keys. Never enter a recovery phrase from another chain.')+
        form(action,(phrase?phraseFields('12 or 24 recovery words'):field('secret','Orethium private key','OTHSK1…','password','maxlength="256" autocapitalize="off" autocomplete="off" spellcheck="false"'))+
        passwords(),'Restore wallet','This replaces the local password for the recovered address. Existing backup files keep their original passwords.'));
    }else if(action==='revealSecret'){
      show('Reveal private key',warning('Anyone with this key can spend your funds. Use an encrypted backup whenever possible. Your key will appear unencrypted.')+
        form('revealSecret',field('password','Re-enter your wallet password','','password','autocomplete="off"')+
        '<label class="wo-confirm"><input type="checkbox" required>I am in private and understand the risk.</label>','Reveal private key'));
    }else if(action==='walletSnapshot'){
      popup('View balances',form('walletSnapshot',to('address','Public OTH address').replace('<input','<input value="'+esc(active)+'"'),'Read balances','Portfolios are public. Paste only a public OTH address.'));
    }else return false;
    return true;
  }
  async function submit(f: HTMLFormElement,d: M.Fields,ctx: {state:M.State;active:string;vault?:Parameters<typeof exportPrivateSeed>[0];current:()=>string}){
    const {state,active,vault}=ctx;
    const op=f.dataset.op!, epoch=generation;
    const alive=()=>epoch===generation&&f.isConnected&&modal.open&&!document.hidden;
    if(op==='walletSnapshot'){
      const address=d.address.trim();
      if(!validAddress(address))throw Error('Check the full OTH address.');
      const report=walletSnapshot(state,address);
      const text=JSON.stringify(report);
      if(text.length>12000)throw Error('Portfolio is too large for offline import. Use the explorer.');
      popup('Available assets','<div class="wo-metrics"><div>Available<b>'+money(report.available)+' OTH</b></div><div>Staked<b>'+money(report.staked)+' OTH</b></div><div>Height<b>#'+report.height+'</b></div></div>'+
        report.tokens.map(([sym,n])=>'<div class="kv">'+esc(sym)+'<b>'+money(n)+'</b></div>').join('')+
        '<p class="hint">Offline wallets can import this unsigned balance snapshot. Check the network and balances independently.</p><textarea readonly spellcheck="false" rows="4" class="wo-address" aria-label="Public balance snapshot">'+esc(text)+'</textarea><div class="wo-grid">'+btn('saveSnapshot','Save JSON','download')+a('/explorer/account/'+address,'Explorer','arrow-up-right')+'</div>');
      modal.querySelector<HTMLButtonElement>('[data-do="saveSnapshot"]')!.onclick=()=>downloadJson('Orethium-balances.json',report);
      return true;
    }
    if(op==='revealSecret'){
      f.reset();
      if(!vault)throw Error("The selected backup is unavailable.");
      const key=await exportPrivateSeed(vault,d.password);
      if(alive()&&active===ctx.current()) {
        show('Private signing key',warning('Plaintext key. Keep it offline and never send it to support. This view closes in 60 seconds.')+
          '<textarea class="wo-address" aria-label="Plaintext private key" spellcheck="false" translate="no" readonly rows="6"></textarea>'+close());
        modal.querySelector('textarea')!.value=key;
        clearTimeout(timer);
        timer=setTimeout(conceal,60000);
      }
      return true;
    }
    if(!['recoverWords','wordCheck','importSecret'].includes(op))return false;
    if(d.password!==d.repeat)throw Error('Passwords do not match.');
    if(op==='wordCheck'&&normalizePhrase(d.phrase)!==pendingPhrase)throw Error('Those words do not match the new recovery phrase.');
    f.reset();
    const recovered=await (op==='importSecret'?importPrivateSeed(d.secret,d.password):recoverPhrase(d.phrase,d.password));
    if(!alive()){
      recovered.wallet.secretKey.fill(0);
      return true;
    }
    pendingPhrase='';
    return recovered;
  }
  return {start,submit,conceal};
}

