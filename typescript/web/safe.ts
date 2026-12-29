type Owner = {state:M.State;from:string;signer?:string};
import type * as M from './models.js';
import { find, findAll } from './dom.js';
// The website never keeps a second private key. For every deposit or
// withdrawal a fresh worker authenticates a user-selected backup, signs
// a reviewed intent, returns a public proof, and is terminated.
let dispose: (()=>void)|undefined;
export function stopSafe() {
  dispose?.();
  dispose = undefined;
}
const esc = (s: unknown) => String(s ?? '').replace(/[&<>"']/g,c=>({
  '&':'&amp;', '<':'&lt;', '>':'&gt;', '"':'&quot;', "'":'&#39;'
})[c]!);
const passwordField = (name: string,title: string) => `<label>${title}<input name="${name}" required
    type="password" autocomplete="off" minlength="16" maxlength="256"
    placeholder="16 or more characters" spellcheck="false"></label>`;

export function safePage({state,head,a,from,wallet,algorithm,money,copied,icon}: M.UI<'head'|'a'|'money'|'copied'|'icon'>&{state:M.State;from:string;wallet:boolean;algorithm?:number}) {
  const safes = Object.values<M.Safe>(state.safes ?? {}).filter(item=>item.owner===from).reverse();
  const liquid = state.accounts[from]?.balance ?? 0;
  const total = safes.reduce((n,item)=>n+item.balance,0);
  const incompatible = wallet && algorithm === 2;
  const unlocked = wallet && from && !incompatible;
  const vaults = safes.map(s=>`<article class="saferecord">
    <div><b>${money(s.balance)} OTH</b><small>${s.balance?'Held':'Empty'} · ${new Date(s.createdAt).toLocaleDateString('en-GB')}</small></div>
    <div class="safekey"><small>Public key</small>${copied(s.key,10)}</div>
    <div class="safekey"><small>Vault ID</small>${copied(s.id,10)}</div>
    <div class="safechoices">${s.balance && unlocked?`<button type="button" class="btn compact" data-safewithdraw="${esc(s.id)}">Withdraw ${icon('arrow-up-right',16)}</button>`:''}
      ${a('/explorer/tx/'+s.id,'View deposit','external-link','textlink')}</div>
  </article>`).join('');
  return head('Wallet security · Local test OTH','Savings vault',
    'Keep OTH behind two signatures. Your wallet and a separately backed up key must both approve deposits and withdrawals.') +
  `<section id="safeDesk">
    <div class="safeheader">
      <div class="safeemblem" aria-hidden="true">${icon('lock-keyhole',31)}</div>
      <div class="safevalue"><span>In savings</span><strong>${money(total)} <em>OTH</em></strong></div>
      <div class="safeowner"><span>Available · ${money(liquid)} OTH</span>${from?copied(from,13):'<b>No wallet selected</b>'}</div>
      <div class="safechoices">${a('/security','Security','shield-check','btn compact')}${a('/wallet',wallet?'Wallet':'Unlock wallet','wallet',wallet?'btn compact':'btn primary')}</div>
    </div>
    <div class="safegroup">
      <section class="panel safecontrols">
        ${unlocked?`<div id="safeGenerate">
          <h2><span>01</span> Save your second key</h2>
          <p>Generate a fresh SLH-DSA key for this account. Use a different password from your wallet. Keep the file and password separately.</p>
          <form id="safeKeyForm" autocomplete="off">
            <div class="safeformrow">${passwordField('secret','New key password')}${passwordField('repeat','Repeat password')}</div>
            <button type="submit" class="btn compact">${icon('download',16)} Download encrypted key</button>
            <div class="safestatus" role="status" aria-live="polite"></div>
          </form>
        </div>
        <div id="safeTransfer">
          <h2 id="safeTitle"><span>02</span> Fund a new vault</h2>
          <p id="safeHint">Select the downloaded key file to verify your backup before depositing. Each deposit creates a separate vault.</p>
          <form id="safeTransferForm" autocomplete="off">
            <label>Encrypted key backup<input type="file" name="backup" accept=".json,application/json" required></label>
            <label id="safeRecipient" hidden>Recipient address<input type="text" name="to" maxlength="61" autocomplete="off" autocapitalize="off" spellcheck="false" placeholder="OTH…"></label>
            <label>Amount in OTH<input type="text" name="amount" required inputmode="decimal" placeholder="0.00"></label>
            <div class="safechoices"><button class="btn primary" type="submit" id="safeReview">Review deposit ${icon('arrow-right',17)}</button>
              <button type="button" id="safeReset" class="btn compact" hidden>New deposit</button></div>
            <div class="safestatus" role="alert"></div>
          </form>
        </div>`:incompatible?
        `<div class="safelocked">${icon('shield-check',44)}<h2>Choose a wallet with ML-DSA</h2>
          <p>This wallet uses SLH-DSA alone. Savings needs an ML-DSA or hybrid wallet plus a separate SLH-DSA key file. Open a compatible wallet first.</p>
          ${a('/wallet','Choose wallet','arrow-right','btn primary')}</div>`:
        `<div class="safelocked">${icon('fingerprint',44)}<h2>Start with your wallet</h2>
          <p>Unlock the OTH account that will own this vault. Generate the second key here, save the encrypted file and select it again before signing.</p>
          ${a('/wallet','Open wallet','arrow-right','btn primary')}</div>`}
      </section>
      <div class="safestack">
        <section class="panel safevaults"><h2>${icon('layers-3',21)} My vaults <small>${safes.length}</small></h2>
        ${vaults||`<p>${from?'No deposits yet. After a deposit finalizes, choose its vault here to withdraw part or all of its balance.':'Select an account to view its saved OTH.'}</p>`}</section>
        <section class="panel safeexplain">
          <h2>${icon('shield-check',22)} Two approvals</h2>
          <ol>
            <li>${icon('key-round',19)}<div><strong>Encrypted file</strong><p>Review the amount and destination. Unlock the file to authorize the exact details with SLH-DSA-SHA2-128s.</p></div></li>
            <li>${icon('fingerprint',19)}<div><strong>Wallet signature</strong><p>Review once more and sign with your ML-DSA or hybrid wallet. The block must receive at least three validator votes.</p></div></li>
          </ol>
          <div class="safewarning">${icon('triangle-alert',18)}<span>Lost file or password means lost access. Wallet recovery cannot replace the second key.</span></div>
          <p>Deposits and withdrawals each count toward your daily spending limit. The vault earns no interest. Both approvals run in this browser on one device. Use test OTH only.</p>
        </section>
      </div>
    </div>
  </section>`;
}

function readPassword(input: HTMLInputElement) {
  const value = input.value;
  input.value = '';
  if (value.length < 16 || value.length > 256 || value.trim().length < 16 || !value.isWellFormed())
    throw Error('Use at least 16 characters, excluding leading or trailing spaces.');
  return new TextEncoder().encode(value);
}

export function mountSafe({state,from,signer,live,rpc,units,validAddress,downloadJson,
  popup,modal,review,money,copied,kv,icon,notify}: M.UI<'rpc'|'units'|'validAddress'|'downloadJson'|'popup'|'modal'|'review'|'money'|'copied'|'kv'|'icon'|'notify'>&Owner&{live:()=>Owner}) {
  const root = document.querySelector('#safeDesk');
  if (!root) return;
  const keyForm = find(root, '#safeKeyForm', HTMLFormElement)!;
  const transfer = find(root, '#safeTransferForm', HTMLFormElement)!;
  if (!signer || !keyForm || !transfer) return;
  const get = (selector: string) => root.querySelector<HTMLElement>(selector)!;
  const status = (form: HTMLFormElement,msg: string,bad=false) => {
    const el = form.querySelector('.safestatus')!;
    el.textContent = msg;
    el.classList.toggle('bad',bad);
  };
  const backupInput=find(transfer,'[name=backup]',HTMLInputElement)!;
  const destinationInput=find(transfer,'[name=to]',HTMLInputElement)!;
  const network = state.network;
  let selected: M.Safe|null, generatedKey: string|undefined, cancel: (()=>void)|undefined, disposed = false;
  const current = () => {
    const c = live();
    if (disposed || !root.isConnected || c.signer !== signer || c.from !== from || c.state?.network !== network)
      throw Error('Wallet or network changed. Open the vault again.');
    return c.state;
  };
  function workerJob(data: {op:string;password:Uint8Array<ArrayBuffer>;[key:string]:unknown}):Promise<{backup?:{key:string};proof?:string}> {
    if (cancel) throw Error('An approval is already in progress.');
    return new Promise((resolve,reject)=>{
      const worker = new Worker('/safe-worker.js',{type:'module'});
      const timer = setTimeout(()=>end(Error('Approval timed out. Please try again.')), 120000);
      function end(error:Error|null,value?:{backup?:{key:string};proof?:string}) {
        clearTimeout(timer);
        worker.terminate();
        cancel = undefined;
        if (error) reject(error);
        else if(value) resolve(value);
        else reject(Error('Empty response from backup worker.'));
      }
      cancel = () => end(Error('Operation canceled.'));
      worker.onerror = event => {
        event.preventDefault();
        end(Error('The signing worker is unavailable. Reload this local website.'));
      };
      worker.onmessage = event => end(event.data.error ? Error(event.data.error) : null,event.data);
      try {worker.postMessage(data,[data.password.buffer]);}
      catch {end(Error('Could not start the signing worker.'));}
    });
  }
  const shutdown = () => {
    disposed = true;
    cancel?.();
    keyForm.reset();
    transfer.reset();
    const pw = modal.querySelector<HTMLInputElement>('#safeAuthorize input[type=password]');
    if (pw) pw.value = '';
    window.removeEventListener('pagehide',shutdown);
  };
  dispose = shutdown;
  window.addEventListener('pagehide',shutdown,{once:true});

  // Use dedicated listeners. File contents and passwords never enter the
  // generic action builder, history, localStorage or the HTTP request body.
  function handle(form: HTMLFormElement,callback: ()=>Promise<void>) {
    form.addEventListener('submit',async event=>{
      event.preventDefault();
      event.stopPropagation();
      const button = form.querySelector<HTMLButtonElement>('button[type=submit]')!;
      if (button.disabled || disposed) return;
      button.disabled = true;
      try {
        status(form,'');
        current();
        await callback();
      } catch(error) {
        if (!disposed && form.isConnected) status(form,(error instanceof Error ? error.message : String(error)),true);
      } finally {
        for (const field of form.querySelectorAll<HTMLInputElement>('input[type=password]')) field.value = '';
        button.disabled = false;
      }
    });
  }

  handle(keyForm,async()=>{
    const secret=find(keyForm,'[name=secret]',HTMLInputElement)!, repeat=find(keyForm,'[name=repeat]',HTMLInputElement)!;
    if (secret.value !== repeat.value) throw Error('The two key passwords differ.');
    repeat.value = '';
    const password = readPassword(secret);
    status(keyForm,'Generating an independent key and encrypting its backup…');
    const {backup} = await workerJob({op:'create',password,network,owner:from});
    current();
    if(!backup) throw Error('The worker returned no encrypted backup.');
    generatedKey = backup.key;
    downloadJson('Orethium-safe-'+backup.key.slice(0,12)+'.json',backup);
    backupInput.value = '';
    status(keyForm,'Download requested for key '+backup.key.slice(0,12)+'… Select the file below to confirm it opens.');
  });

  function configure(s: M.Safe|null) {
    selected = s;
    keyForm.reset();
    transfer.reset();
    status(transfer,'');
    get('#safeGenerate').hidden = !!s;
    get('#safeTransfer').classList.toggle('withdrawing',!!s);
    get('#safeTitle').innerHTML = s ? 'Withdraw OTH' : '<span>02</span> Fund a new vault';
    get('#safeHint').textContent = s
      ? 'Vault '+s.id.slice(0,12)+'… · '+money(s.balance)+' OTH available. Select its matching encrypted key.'
      : 'Select the downloaded key file to verify your backup before depositing. Each deposit creates a separate vault.';
    get('#safeRecipient').hidden = !s;
    destinationInput.required = !!s;
    destinationInput.value = s ? from : '';
    get('#safeReset').hidden = !s;
    get('#safeReview').innerHTML = (s?'Review withdrawal':'Review deposit')+' '+icon('arrow-right',17);
    get('#safeTransfer').scrollIntoView({block:'center'});
  }
  findAll(root, '[data-safewithdraw]', HTMLButtonElement).forEach(el=>{
    el.onclick=()=>{
      try {
        const s = current().safes?.[el.dataset.safewithdraw!];
        if (!s || s.owner !== from || !s.balance) throw Error('Choose an active vault for this account.');
        if (!cancel) configure(s);
      } catch (error) {notify((error instanceof Error ? error.message : String(error)),true);}
    };
  });
  get('#safeReset').onclick=()=>{if (!cancel) configure(null);};

  handle(transfer,async()=>{
    if (cancel) throw Error('Finish the key operation first.');
    const backup=backupInput, to=destinationInput, amount=find(transfer,'[name=amount]',HTMLInputElement)!;
    const file = backup!.files![0];
    const value = units(amount.value);
    const vault = selected;
    const destination = to!.value.trim();
    if (vault && !validAddress(destination)) throw Error('Check all 61 characters of the recipient address.');
    if (!file || !file.size || file.size > 4096) throw Error('Select an encrypted savings key JSON file.');
    let packet;
    try {packet = JSON.parse(await file.text());}
    catch {throw Error('The key backup must be a valid JSON file.');}
    const snapshot = current();
    if (vault !== selected || file !== backup!.files![0] || value !== units(amount.value) || destination !== to!.value.trim())
      throw Error('Vault details changed. Review the current selection again.');
    if (packet?.format !== 'OTH-SAFE-1' || !/^[0-9a-f]{64}$/.test(packet.key) ||
        typeof packet.key !== 'string' || packet.owner !== from || packet.network !== network)
      throw Error('Choose the savings key for this account and network.');
    const expectedKey = vault?.key || generatedKey || packet.key;
    if (packet.key !== expectedKey) throw Error('This file does not match the selected key. Choose the correct backup.');
    if (vault && snapshot.safes?.[vault.id]?.balance < value) throw Error('Amount exceeds the vault balance.');
    if (!vault && (snapshot.accounts[from]?.balance ?? 0) < value) throw Error('Amount exceeds your available wallet balance.');
    const action = vault ? {type:'withdrawSafe',id:vault.id,to:destination,amount:value}
      : {type:'createSafe',key:expectedKey,amount:value};
    const nonce = (snapshot.accounts[from]?.nonce ?? 0)+1;
    popup('Review savings '+(vault?'withdrawal':'deposit'),
      `<p class="safereview">1 of 2 · Confirm the SLH-DSA signature</p>`+
      kv('Amount',money(value)+' OTH')+kv('Owner',copied(from,0))+
      (signer!==from?kv('Controller',copied(signer,0)):'')+
      (vault?kv('Destination',copied(destination,0))+kv('Vault ID',copied(vault.id,0))
        : kv('Destination','New savings vault'))+
      kv('SLH public key',copied(expectedKey,0))+kv('Network',copied(network,0))+kv('Nonce',nonce)+
      `<form id="safeAuthorize" autocomplete="off">
        ${passwordField('safePassword','Unlock the selected key file')}
        <p class="hint">This signs only the details above. Confirm with your wallet in the next step. Keep this file and password to withdraw.</p>
        <button type="submit" class="btn primary">${icon('key-round',16)} Sign with second key</button>
        <div class="safestatus" role="alert"></div>
      </form>`);
    const approval = modal.querySelector('#safeAuthorize') as M.Form;
    let cancelApproval: (()=>void)|undefined;
    const clear = () => {
      approval.reset();
      // The wallet may already have removed this password form on close.
      // Cancel only the worker started by this review, even if detached.
      if (cancelApproval && cancel === cancelApproval) cancelApproval();
    };
    modal.addEventListener('close',clear,{once:true});
    handle(approval,async()=>{
      const password = readPassword(approval.elements.safePassword);
      const active = () => modal.open && approval.isConnected && !disposed;
      async function checkState() {
        const head = await rpc('status');
        const state = current();
        if (!active() || head.network !== network || head.tip !== state.blocks.at(-1)!.hash ||
            (state.accounts[from]?.nonce ?? 0)+1 !== nonce)
          throw Error('The account or block changed. Cancel and review again.');
      }
      try {
        status(approval,'Checking account and network…');
        await checkState();
        status(approval,'Checking your backup and signing in a separate worker…');
        const signing = workerJob({op:'sign',password,network,owner:from,signer,nonce,action,
          backup:packet,expectedKey});
        cancelApproval = cancel;
        const {proof} = await signing;
        if (!active()) return;
        await checkState();
        modal.removeEventListener('close',clear);
        approval.reset();
        review({...action,proof});
      } finally {
        if (password.byteLength) password.fill(0);
      }
    });
    approval.elements.safePassword.focus();
  });
}
