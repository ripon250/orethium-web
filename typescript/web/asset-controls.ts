import type * as M from './models.js';
import { find, findAll, textFields } from './dom.js';
import {tokenLogo} from './studio.js';

const modes = [
  ['approveToken','key-round','Approve'],
  ['transferFromToken','send','Transfer'],
  ['lockToken','lock-keyhole','Lock'],
  ['burnToken','trash-2','Burn'],
];
const year = 365 * 86_400_000;
const route = '/tokens/controls';
const dateValue = (ms: number) => new Date(ms - 60_000 * new Date(ms).getTimezoneOffset()).toISOString().slice(0,19);
const localDate = (ms: number) => new Date(ms).toLocaleString('en-GB', {
  day:'numeric', month:'short', year:'numeric', hour:'2-digit', minute:'2-digit', second:'2-digit', timeZoneName:'short',
});
const chosen = ({state,me}: M.Studio) => {
  const assets = Object.values<M.Token>(state.tokens);
  const code = new URLSearchParams(location.search).get('asset');
  return assets.find(t => t.symbol === code) ??
    assets.find(t => (t.balances[me] ?? 0) > 0 || Object.values<M.TokenLock>(t.locks ?? {}).some(x => x.owner === me) ||
      Object.values(t.allowances ?? {}).some(panel => panel[me])) ?? assets[0];
};
const active = (r: M.Allowance, now: number) => !r.revoked && r.remaining > 0 && r.expiresAt > now;
const status = (r: M.Allowance, now: number) => r.revoked ? 'Revoked' : !r.remaining ? 'Used' : r.expiresAt <= now ? 'Expired' : 'Active';
const grantsFor = (token: M.Token,me: string) => Object.entries<Record<string,M.Allowance>>(token.allowances ?? {}).flatMap(([owner,panel]) =>
  Object.entries<M.Allowance>(panel).filter(([spender]) => owner === me || spender === me)
    .map(([spender,r]) => ({owner,spender,...r})));
const locksFor = (token: M.Token,me: string) => Object.entries<M.TokenLock>(token.locks ?? {}).filter(([,lock]) => lock.owner === me);

function overview(ctx: M.Studio,token: M.Token,held: number) {
  const {state,me,esc,money,icon,copied,a} = ctx;
  const metric = (label: string,value: number,ico: string) => `<div>${icon(ico,16)}<span>${label}</span><b>${money(value)}</b></div>`;
  const options = Object.values<M.Token>(state.tokens).map(t =>
    `<option value="${esc(t.symbol)}"${token === t ? ' selected' : ''}>${esc(t.symbol)} · ${esc(t.name)}</option>`).join('');
  return `<div class="ac-overview">
    <div class="ac-selector">${tokenLogo(token)}<label>Issued token<select data-asset-select>${options}</select></label></div>
    <div class="ac-counts">
      ${metric('Available',token.balances[me],'wallet')}
      ${metric('Your locks',held,'lock')}
      ${metric('Supply',token.supply,'coins')}
      ${metric('Burned',token.burned??0,'trash-2')}
    </div>
    <div class="ac-footline">
      <span>${icon('user-round',16)}${me ? copied(me) : 'No wallet selected'}</span>
      ${ctx.wallet ? a('/tokens?asset='+token.symbol,'Token details','arrow-up-right','textlink') :
        a('/wallet',me?'Unlock wallet':'Open wallet','wallet','textlink')}
    </div>
  </div>`;
}

function forms(ctx: M.Studio,token: M.Token,grants: ReturnType<typeof grantsFor>) {
  const {me,wallet,esc,money,icon,mini,a} = ctx;
  const symbol = esc(token.symbol);
  const limits = grants.filter(r => r.spender === me && active(r,Date.now()));
  const amount = (name: string) => `<label>${name} · ${symbol}<input required name="amount" inputmode="decimal" placeholder="0.00" autocomplete="off"></label>`;
  const address = (key: string,text: string) => `<label>${text}<input name="${key}" required class="address" maxlength="61" autocomplete="off" spellcheck="false" autocapitalize="off" placeholder="OTH…"></label>`;
  const schedule = (key: string,text: string) => `<label>${text} · Local time<input type="datetime-local" step="1" name="${key}" required value="${dateValue(Date.now()+86_400_000)}"></label>`;
  const hint = (t: string) => `<p class="hint instruction">${icon('badge-info',17)}<span>${t}</span></p>`;
  const confirm = (label: string) => wallet ? `<button class="btn primary" type="submit">${label}${icon('arrow-right',17)}</button>` :
    a('/wallet',me?'Unlock to sign':'Open a wallet','wallet','btn primary');
  const create = `${address('spender','Spender address')}
    <output data-asset-revision aria-live="polite">Each spender gets a separate limit.</output>
    ${amount('Spending cap')}${schedule('expiresAt','Expires')}
    ${hint('This spender can transfer to any address, including their own. Approval reserves no funds. A new limit replaces the amount left.')}
    ${confirm('Review approval')}`;
  const spend = limits.length
    ? `<label>Token owner<select name="owner" required class="address">${limits.map(r => `<option value="${r.owner}">${r.owner} · ${money(r.remaining)} ${symbol}</option>`).join('')}</select></label>
       <output data-asset-limit aria-live="polite"></output>
       ${address('to','Recipient address')}${amount('Transfer amount')}
       ${hint('The owner pays from their available balance. You sign as the approved spender.')}
       ${confirm('Review transfer')}`
    : `<div class="ac-note">${icon('send',24)}<h3>No incoming allowance</h3>
      <p>Ask a holder of ${symbol} to approve your address. You can then transfer up to the amount left before expiry.</p>
      ${a('/tokens','Send your own tokens','arrow-right','textlink')}</div>`;
  const lock = `${amount('Lock amount')}${schedule('unlockAt','Unlocks')}
    ${hint('Locked units cannot move or earn holder fees while locked. Return here after the chosen time and sign a release to your own wallet.')}
    ${confirm('Review lock')}`;
  const burn = `${amount('Burn amount')}
    <div class="ac-warning">${icon('triangle-alert',19)}<p>Burning permanently destroys your available ${symbol} units and reduces supply. You cannot reverse it. OTH stays unchanged.</p></div>
    <label>Type ${symbol} to confirm<input required name="confirmSymbol" class="ac-exact" autocapitalize="characters" spellcheck="false" autocomplete="off" maxlength="12" placeholder="${symbol}"></label>
    ${confirm('Review burn')}`;
  const views:Record<string,string> = {approveToken:create,transferFromToken:spend,lockToken:lock,burnToken:burn};
  return `<div class="panel ac-editor">
    ${mini('sliders-horizontal','Manage tokens')}
    <div role="group" class="ac-switch" aria-label="Token action">${modes.map(([mode,ico,label],i) =>
      `<button type="button" data-asset-mode="${mode}" aria-pressed="${!i}" aria-controls="ac-${mode}">${icon(ico,17)}${label}</button>`).join('')}</div>
    ${modes.map(([mode,,label],i) =>
      `<form id="ac-${mode}" aria-label="${label} ${symbol}" data-asset-form="${mode}" ${i?'hidden':''}>${views[mode]}</form>`).join('')}
  </div>`;
}

function positions(ctx: M.Studio,token: M.Token,grants: ReturnType<typeof grantsFor>,locks: ReturnType<typeof locksFor>) {
  const {me,money,icon,mini,copied,wallet,esc} = ctx;
  const symbol = esc(token.symbol);
  const msg = (title: string,text: string) => `<div class="ac-placeholder"><h3>${title}</h3><p>${text}</p></div>`;
  const history = grants.map((r,i) => {
    const mine = r.owner === me;
    const show = active(r,Date.now());
    const button = (op: string,label: string) => `<button type="button" class="btn compact" data-asset-grant="${i}" data-asset-op="${op}">${label}</button>`;
    const controls = mine ? button('edit','Set limit') + (!r.revoked && r.remaining ? button('revoke','Revoke') : '') :
      show ? button('spend','Transfer') : '';
    return `<article class="ac-position" data-grant="${i}">
      <div class="ac-pair"><span>${mine?'Approved spender':'Approved by'}</span><span data-grant-state>${status(r,Date.now())}</span></div>
      <div class="ac-pair">${copied(mine ? r.spender : r.owner,12)}<span>Rev. ${r.revision}</span></div>
      <div class="ac-quant"><span data-spendable>${money(show?r.remaining:0)}</span> / ${money(r.limit)} ${symbol} left</div>
      <progress aria-label="Remaining allowance" value="${show?r.remaining:0}" max="${r.limit}"></progress>
      <div class="ac-meta">Expires ${esc(localDate(r.expiresAt))}</div>
      ${wallet && controls ? `<div class="ac-actions">${controls}</div>` : ''}
    </article>`;
  }).join('');
  const custody = locks.map(([id,r]) =>
    `<article class="ac-position" data-lock="${id}">
      <div class="ac-pair"><span>${money(r.amount)} ${symbol}</span><span data-lock-state></span></div>
      <div class="ac-meta">Unlocks ${esc(localDate(r.unlockAt))}</div>
      <div class="ac-pair">${copied(id,9)}
        ${wallet ? `<button type="button" class="btn compact" data-release="${id}" disabled>${icon('lock-keyhole',15)}Release</button>` : ''}
      </div>
    </article>`).join('');
  return `<div class="ac-side">
    <div class="panel">${mini('key-round','Allowances',`<span class="ac-total">${grants.length}</span>`)}
      ${history || msg('No permissions yet','Limits you give or receive for '+symbol+' appear here. You can change or revoke a limit you gave.')}
    </div>
    <div class="panel">${mini('clock-3','Time locks',`<span class="ac-total">${locks.length}</span>`)}
      ${custody || msg('No units locked','Choose Lock to set tokens aside for a time. Only this wallet can release them after maturity.')}
    </div>
  </div>`;
}

export function assetControls(ctx: M.Studio) {
  const {head,tabs,a,me} = ctx;
  const token = chosen(ctx);
  const top = head('Asset studio','Token controls','Manage spending limits, lock tokens or reduce their supply. These actions apply only to issued tokens.') +
    tabs([['/tokens','Tokens'],['/launchpad','Launchpad'],['/tokens/collectibles','Collectibles'],[route,'Controls']]);
  if (!token) {
    const topics = [
      ['key-round','Spending limits','Approve one wallet at a time. Set a cap and expiry, review how much remains or revoke access.'],
      ['send','Delegated transfers','Use an allowance from a holder to transfer their tokens. Every spend reduces that allowance.'],
      ['lock-keyhole','Time locks','Set aside your own tokens for up to 365 days. Sign a release to reclaim them after the deadline.'],
      ['trash-2','Permanent burns','Retire available tokens from your wallet. A burn reduces token supply and leaves OTH unchanged.'],
    ];
    return top + `<section class="ac-start">
      <div class="panel ac-welcome"><div>${ctx.mini('shield-check','No issued tokens yet')}
        <p>Create a token or receive one in your wallet to use these controls.</p></div>
        ${a('/tokens','Create a token','arrow-right','btn primary')}</div>
      <div class="ac-topics">${topics.map(([glyph,label,text])=>`<article class="panel">${ctx.mini(glyph,label)}<p>${text}</p></article>`).join('')}</div>
    </section>`;
  }
  const grants = grantsFor(token,me);
  const locks = locksFor(token,me);
  const held = locks.reduce((total,[,lock]) => total + lock.amount,0);
  return top + `<section class="ac-console" aria-label="Token controls">
    ${overview(ctx,token,held)}
    <div class="ac-columns">${forms(ctx,token,grants)}${positions(ctx,token,grants,locks)}</div>
  </section>`;
}

export function mountAssetControls(ctx: M.Studio) {
  const root = document.querySelector('.ac-console')!;
  if (!root) return;
  const {me,ensureWallet,review,units,money,validAddress,nav,fail} = ctx;
  let token = chosen(ctx);
  const {symbol} = token;
  // Keep the chosen asset selected through a spend or burn of the final unit.
  const query = new URLSearchParams(location.search);
  if (query.get('asset') !== symbol) {
    query.set('asset',symbol);
    history.replaceState(history.state,'',route+'?'+query.toString());
  }
  let grants = grantsFor(token,me);
  const one = (selector: string) => root.querySelector<HTMLElement>(selector)!;
  const ownGrant = (spender: string) => validAddress(spender) ? token.allowances?.[me]?.[spender] : undefined;
  const incoming = (owner: string) => token.allowances?.[owner]?.[me];
  const check = (ok: unknown,text: string) => { if (!ok) throw Error(text); };
  const update = () => {
    const allowance = ownGrant(find(root,'[name=spender]',HTMLInputElement)!.value.trim());
    const now = Date.now();
    one('[data-asset-revision]').textContent = allowance ?
      status(allowance,now) + ' · ' + money(active(allowance,now) ? allowance.remaining : 0) + ' ' + symbol + ' left · Rev. ' + allowance.revision :
      'Each spender gets a separate limit.';
    const selected = find(root,'[name=owner]',HTMLSelectElement)?.value;
    if (selected) {
      const grant = incoming(selected);
      if(!grant)return;
      const max = active(grant,now) ? Math.min(grant.remaining, token.balances[selected] ?? 0) : 0;
      one('[data-asset-limit]').textContent = money(max)+' '+symbol+' available · Rev. '+grant.revision;
    } else if(one('[data-asset-limit]'))one('[data-asset-limit]').textContent='Choose an active owner before reviewing.';
    for (const el of findAll(root, '[data-grant]', HTMLElement)) {
      const r = grants[Number(el.dataset.grant)];
      const cap = active(r,now) ? r.remaining : 0;
      el.querySelector('[data-grant-state]')!.textContent = status(r,now);
      el.querySelector('[data-spendable]')!.textContent = money(cap);
      el.querySelector('progress')!.value = cap;
      const spend = find(el, '[data-asset-op=spend]', HTMLButtonElement);
      if (spend) spend.disabled = !cap;
    }
    for (const el of findAll(root, '[data-lock]', HTMLElement)) {
      const ready = now >= token.locks![el.dataset.lock!].unlockAt;
      el.querySelector('[data-lock-state]')!.textContent = ready ? 'Ready' : 'Locked';
      const release = find(el, '[data-release]', HTMLButtonElement);
      if (release) release.disabled = !ready;
    }
  };
  function switchTo(mode: string) {
    for (const button of findAll(root, '[data-asset-mode]', HTMLButtonElement))
      button.setAttribute('aria-pressed',String(mode === button.dataset.assetMode));
    for (const view of findAll(root, '[data-asset-form]', HTMLFormElement)) view.hidden = view.dataset.assetForm !== mode;
    update();
  }
  one('[data-asset-select]').addEventListener('change',e => nav(route+'?asset='+encodeURIComponent(find(root,'[data-asset-select]',HTMLSelectElement)!.value)));
  one('[name=spender]').addEventListener('input',update);
  root.addEventListener('change',event=>{if(event.target instanceof HTMLSelectElement && event.target.name==='owner')update()});
  root.addEventListener('click',e => {
    if (!(e.target instanceof Element)) return;
    const b = e.target.closest('button');
    if (!b || b.disabled) return;
    const {assetMode,assetOp,assetGrant,release} = b.dataset;
    try {
      if (assetMode) return switchTo(assetMode);
      if (release) {
        ensureWallet();
        return review({type:'unlockToken',symbol,id:release});
      }
      if (!assetOp) return;
      ensureWallet();
      const r = grants[Number(assetGrant)];
      if (assetOp === 'revoke') return review({type:'revokeToken',symbol,spender:r.spender,expected:r.revision});
      const editing = assetOp === 'edit';
      const form = one(editing ? '#ac-approveToken' : '#ac-transferFromToken') as M.Form;
      form.reset();
      if (editing) form.elements.spender.value = r.spender;
      else form.elements.owner.value = r.owner;
      switchTo(form.dataset.assetForm!);
      form.elements[editing?'amount':'to'].focus();
    } catch (error) { fail(error); }
  });
  root.addEventListener('submit',e => {
    e.preventDefault();
    e.stopPropagation();
    try {
      ensureWallet();
      if (!(e.target instanceof HTMLFormElement)) return;
      const type = e.target.dataset.assetForm;
      const d = textFields(e.target);
      const amount = units(d.amount);
      const deadline = (field: string) => {
        const ms = new Date(d[field]).getTime();
        const now = Date.now();
        check(ms > now && ms - now <= year,'Choose a future local time within 365 days.');
        return ms;
      };
      if (type === 'transferFromToken') {
        const r = incoming(d.owner);
        if (!r||!active(r,Date.now())) throw Error('Refresh and choose a current allowance.');
        check(validAddress(d.to.trim()) && d.to.trim() !== d.owner,'Check the destination. It must differ from the owner.');
        check(amount <= Math.min(r.remaining,token.balances[d.owner] ?? 0),'Check the allowance and available token balance.');
        return review({type,symbol,owner:d.owner,to:d.to.trim(),amount,expected:r.revision});
      }
      check(amount <= (token.balances[me] ?? 0),'Amount exceeds your available token balance.');
      if (type === 'approveToken') {
        const spender = d.spender.trim();
        check(validAddress(spender) && spender !== me,'Choose a different wallet and check the full address.');
        return review({type,symbol,spender,amount,expiresAt:deadline('expiresAt'),expected:ownGrant(spender)?.revision ?? 0});
      }
      if (type === 'lockToken') return review({type,symbol,amount,unlockAt:deadline('unlockAt')});
      if (type === 'burnToken') {
        check(d.confirmSymbol.trim() === symbol,'Type the exact uppercase token symbol to confirm.');
        return review({type,symbol,amount});
      }
    } catch (error) { fail(error); }
  });
  // Display estimates follow the local clock. The validating block's timestamp
  // is authoritative for expiry and release. Stop scheduling after a rerender.
  let timer: ReturnType<typeof setTimeout>;
  function tick() {
    clearTimeout(timer);
    if (!root.isConnected) return;
    const now = Date.now();
    update();
    const boundaries = [...grants.map(r=>r.expiresAt), ...locksFor(token,me).map(([,r])=>r.unlockAt)];
    const next = boundaries.reduce((ms,at) => at > now ? Math.min(ms,at-now) : ms,Infinity);
    if (next !== Infinity) timer=setTimeout(tick,Math.min(30_000,next+20));
  }
  tick();
  // Keep the editor and its draft, but use the new balances and revisions for
  // both the display and the next review. Never substitute another grantor.
  return (next:M.Studio)=>{
    if(!root.isConnected||next.me!==me||!next.state.tokens[symbol])return false;
    token=next.state.tokens[symbol];
    grants=grantsFor(token,me);
    const template=document.createElement('template');
    template.innerHTML=assetControls(next);
    const fresh=(selector: string)=>template.content.querySelector<HTMLElement>(selector)!;
    for(const selector of ['.ac-counts','.ac-side','[data-asset-select]']){
      const old=one(selector),current=fresh(selector);
      if(!old.isEqualNode(current))old.replaceChildren(...current.childNodes);
    }
    const form=one('#ac-transferFromToken') as M.Form,copy=fresh('#ac-transferFromToken') as M.Form;
    const owner=form.elements.owner,choices=copy.elements.owner;
    if(owner&&choices){
      const previous=owner.value;
      if(!owner.isEqualNode(choices))owner.replaceChildren(...choices.children);
      owner.value=previous;
    }else if(!!owner!==!!choices){
      form.replaceChildren(...copy.childNodes);
    }
    tick();
    return true;
  };
}
