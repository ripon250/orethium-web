import type * as M from './models.js';
import { find, isField } from './dom.js';
const DAY=86_400_000;
const esc = (value: unknown) => String(value ?? '').replace(/[&<>"']/g,ch=>({
  '&':'&amp;', '<':'&lt;', '>':'&gt;', '"':'&quot;', "'":'&#39;'
})[ch]!);
const localTime = (at: number) => new Date(at).toLocaleString('en-GB',{
  day:'numeric',month:'short',year:'numeric',hour:'2-digit',minute:'2-digit',second:'2-digit',timeZoneName:'short'
});
const duration = (ms: number) => ms%DAY===0 ? ms/DAY+' d' : ms%60_000===0 ? ms/60_000+' min' : ms/1000+' s';
const description:Record<string,string> = {
  shieldSend:'This reserves OTH now. Cancel before release time. After that, either party can sign to pay the fixed recipient.',
  shieldRelease:'Release the reserved OTH to the original recipient. Settlement is final.',
  shieldCancel:'Return the reserved OTH to the sender. The daily debit remains counted.',
  shieldAdd:'The new contact becomes eligible 24 hours after confirmation. The address is public.',
  shieldRemove:'The address loses trusted status now. Existing payment commitments stay in effect.',
  shieldNominate:'The nominated key can take over your wallet after enrollment and two waiting periods. Use an independent wallet you control.',
  shieldEnroll:'After 24 hours you can suspend the nominated account and request control. This role is public.',
  shieldFreeze:'Suspend new outgoing payments for 48 hours. The current controller may veto the handover. The standby key can act once.',
  shieldVeto:'Deny this recovery permanently. The 48-hour suspension continues until expiry.',
  shieldRetire:'Remove this standby key. A new nomination requires acceptance and a new waiting period.',
  shieldRecover:'Take control of the original address. All outgoing grants, approvals, sponsorships, contacts, guardians and standby roles on that account are cleared. Contact-only mode stays in effect if enabled.',
};
function shieldDetails(action: M.Action,{state,money,kv,copied}: M.Studio) {
  const {type,id,mode} = action;
  const reason = type==='shieldTrusted' ? ({
    enable:'Only active contacts can receive direct transfers. Swaps, spending approvals and other indirect debits will be disabled.',
    schedule:'A second signature from this account is needed after 24 hours to disable the restriction.',
    cancel:'Keep contact-only mode active. A future request restarts the waiting period.',
    disable:'Permit transfers to arbitrary addresses. Existing grants and approvals may become usable again.',
  })[mode] : Object.hasOwn(description,type) ? description[type] : '';
  if (!reason) return '';
  const send = (type==='shieldRelease'||type==='shieldCancel') && state.shieldSends?.[id];
  return (send ? kv('Reserved OTH',money(send.amount))+
    kv('Credit to',copied(type==='shieldRelease'?send.to:send.from,0))+
    kv('Release time',esc(localTime(send.releaseAt))) : '')+
    (type==='shieldSend'?kv('Waiting period',esc(duration(action.delayMs))):'')+
    `<p class="hint instruction sh-explain">${esc(reason)}</p>`;
}
function shieldPage({state,head,a,from,wallet,signer,money,copied,icon}: M.UI<'head'|'a'|'money'|'copied'|'icon'>&{state:M.State;from:string;wallet:M.WalletKey|null;signer?:string}) {
  const now=Math.max(state.timestamp,Date.now()), account=state.accounts[from], policy=account?.shield;
  const contacts=Object.entries<number>(policy?.contacts ?? {}), active=contacts.filter(([,at])=>at<=now);
  const locked=policy?.restricted, nominee=policy?.standby, incident=policy?.incident;
  const suspended=incident && now<incident.endsAt;
  const sends=Object.values<M.ShieldTransfer>(state.shieldSends ?? {}).filter(s=>s.from===from||s.to===from).reverse();
  const open=sends.filter(s=>s.status==='pending');
  const held=open.reduce((sum,s)=>sum+(s.from===from?s.amount:0),0);
  const assigned=Object.entries<M.LocalAccount>(state.accounts).filter(([,acc])=>signer && from===signer && acc.shield?.standby?.backup===signer);
  const info=(text: string,flag=false)=>`<div class="sh-note${flag?' sh-alert':''}">${icon(flag?'triangle-alert':'badge-info',17)}<span>${text}</span></div>`;
  const chip=(title: string,flag=false)=>`<small class="sh-chip${flag?' sh-wait':''}">${title}</small>`;
  const address=(name: string,title: string)=>`<label>${title}<input type="text" name="${name}" required autocomplete="off" autocapitalize="off" class="address" spellcheck="false" maxlength="61" placeholder="OTH…"></label>`;
  const openWallet=a('/wallet',from?'Unlock wallet':'Choose wallet','wallet','btn primary');
  const action=(title: string,params: M.Draft,style='')=>wallet?`<button type="button" class="btn compact ${style}" data-shield-action="${esc(JSON.stringify(params))}">${title}${icon('arrow-right',15)}</button>`:'';
  const submit=(text: string,primary=false)=>wallet?`<button type="submit" class="btn ${primary?'primary':'compact'}">${text}${icon('arrow-right',16)}</button>`:openWallet;
  const section=(iconName: string,title: string,body: string)=>`<section class="panel sh-panel"><h2>${icon(iconName,21)}${title}</h2>${body}</section>`;
  const row=(label: string,value: unknown,buttons='')=>`<div class="sh-row"><div><small>${label}</small>${value}</div><div class="sh-controls">${buttons}</div></div>`;
  const metric=(name: string,value: unknown)=>`<div class="sh-metric"><small>${name}</small><strong>${value}</strong></div>`;
  const healthItem=(title: string,value: string,url: string)=>`<a class="sh-check" href="${url}"><span><small>${title}</small><strong>${value}</strong></span>${icon('arrow-up-right',16)}</a>`;
  const grants=Object.values<M.Grant>(state.grants??{}).filter(g=>g.owner===from&&!g.revoked&&g.expiresAt>now);
  const fees=Object.values<M.Sponsorship>(state.sponsorships??{}).filter(g=>g.sponsor===from&&!g.revoked&&g.expiresAt>now&&g.limit>g.spent);
  const allowances=Object.values<M.Token>(state.tokens??{}).flatMap(t=>Object.entries<M.Allowance>(t.allowances?.[from]??{})
    .filter(([,g])=>!g.revoked&&g.expiresAt>now&&g.remaining>0)
    .map(([spender,g])=>({symbol:t.symbol,spender,...g})));
  const exposure=[
    ...grants.map(g=>row('Agent · '+money(g.limit-g.spent)+' OTH left in period',copied(g.agent,8),
      action('Revoke',{type:'revoke',id:g.id}))),
    ...fees.map(g=>row('Fee budget · '+money(g.limit-g.spent)+' OTH',copied(g.beneficiary,8),
      action('Revoke',{type:'revokeSponsor',id:g.id}))),
    ...allowances.map(g=>row('Allowance · '+money(g.remaining)+' '+esc(g.symbol),copied(g.spender,8),
      action('Revoke',{type:'revokeToken',symbol:g.symbol,spender:g.spender,expected:g.revision})))
  ].join('');
  const health=`<section class="panel sh-panel sh-health">
    <h2>${icon('activity',21)}Wallet health</h2>
    <div class="sh-review">
      ${healthItem('Daily spending cap',!from?'Choose wallet':account?.dailyLimit?money(account.dailyLimit)+' OTH':'No cap','/security')}
      ${healthItem('Guardian recovery',!from?'Choose wallet':account?.threshold?account.threshold+' of '+(account.guardians?.length??0):'No guardians','/security')}
      ${healthItem('Standby key',!from?'Choose wallet':incident?'Used':nominee?.readyAt!=null&&nominee.readyAt<=now?'Enrolled':nominee?'Pending':'Not set','#sh-standby')}
      ${healthItem('Address protection',!from?'Choose wallet':locked?'Trusted only':'Optional','#sh-contacts')}
      ${healthItem('Recovery backup','Check offline','/wallet')}
    </div>
    ${from?`<div class="sh-controls"><h3>Active permissions</h3>${chip((grants.length+fees.length+allowances.length)+' total',!!exposure)}</div>
      ${exposure?`<div class="sh-list">${exposure}</div>`:''}`:''}
    <p>Review agent budgets, fee sponsorships and token allowances. A restriction may temporarily block an active permission. Revoke any access you no longer need. Keep a verified backup offline. This page cannot check your saved files.</p>
    <div class="sh-controls">${a('/agents','Agents','arrow-up-right','textlink')}${a('/sponsors','Sponsors','arrow-up-right','textlink')}${a('/tokens/controls','Token controls','arrow-up-right','textlink')}</div>
  </section>`;
  const destination = contacts.length ? `<label>Use a saved address<select data-shield-choose>
    <option value="">ENTER ANOTHER ADDRESS</option>${contacts.map(([to,at])=>`<option value="${esc(to)}"${at>now?' disabled':''}>${esc(to.slice(0,10)+'…'+to.slice(-8))}${at>now?' · WAITING':''}</option>`).join('')}</select></label>`:'';
  const form=`<form data-shield-form="shieldSend">
    ${destination}${address('to','Recipient')}
    <div class="sh-split"><label>Amount · OTH<input name="amount" required inputmode="decimal" autocomplete="off" placeholder="0.00"></label>
    <label>Cancel window<select name="delayMs"><option value="30000">30 seconds</option><option value="600000" selected>10 minutes</option>
    <option value="3600000">1 hour</option><option value="86400000">24 hours</option><option value="604800000">7 days</option><option value="custom">Custom</option></select></label></div>
    <label hidden data-shield-custom>Delay · Seconds<input name="seconds" inputmode="numeric" type="number" min="30" max="2592000" step="1" placeholder="30 to 2592000" disabled></label>
    ${info('Reserve funds now. After the cancel window, either party can sign to release funds to the original recipient. Cancellation still counts toward the daily spending cap.')}
    ${submit('Review protected send',true)}</form>`;
  const transfers = [...open,...sends.filter(s=>s.status!=='pending').slice(0,6)].map(s=>{
    const mine=s.from===from, ready=now>=s.releaseAt, waiting=s.status==='pending';
    const actionBtn=waiting && ready ? action('Release',{type:'shieldRelease',id:s.id},'primary') :
      waiting && mine ? action('Cancel send',{type:'shieldCancel',id:s.id}) : '';
    return `<article class="sh-record">${row(mine?'To':'From',copied(mine?s.to:s.from,8),chip(waiting?ready?'Ready':'Reserved':esc(s.status),waiting&&!ready))}
      <strong>${money(s.amount)} OTH</strong><small>${waiting?'Releases after':'Settled'} · ${esc(localTime(waiting?s.releaseAt:s.settledAt!))}</small>
      <div class="sh-controls">${actionBtn}${a('/explorer/tx/'+esc(s.settlement??s.id),'Receipt','arrow-up-right','textlink')}</div></article>`;
  }).join('');
  const exit=policy?.exit;
  const contactControls=locked ?
    exit?`${info('Exit requested. Confirm after '+esc(localTime(exit.readyAt))+'.')}
      <div class="sh-controls">${action('Keep protection',{type:'shieldTrusted',mode:'cancel',id:exit.id})}
      ${now>=exit.readyAt?action('Disable restriction',{type:'shieldTrusted',mode:'disable',id:exit.id}):''}</div>` :
      action('Request exit',{type:'shieldTrusted',mode:'schedule'}) :
    active.length?action('Enable contact-only mode',{type:'shieldTrusted',mode:'enable'}):'';
  const trusted=`<div id="sh-contacts" class="sh-controls">${chip(locked?'Contact-only mode':'Open transfers',!locked)}${contactControls}</div>
    <p>Contacts activate after 24 hours. Enable contact-only mode to restrict direct OTH and token sends, including delegated payments. Swaps and new spending approvals are blocked. Exiting takes two steps and 24 hours.</p>
    <form data-shield-form="shieldAdd">${address('to','New trusted address')}${submit('Review contact')}</form>
    ${contacts.map(([to,ready])=>row(ready<=now?'Active':'Ready '+esc(localTime(ready)),copied(to,9),action('Remove',{type:'shieldRemove',to}))).join('')}
    ${info('Anyone can view saved addresses. Existing reserved payments and funded contracts keep their original settlement terms.')}`;
  function cue(nom: M.Nomination,inc?: M.Incident) {
    if (inc) return now>=inc.endsAt ? 'Expired · Retire to reset' :
      inc.vetoed ? 'Vetoed · Ends '+esc(localTime(inc.endsAt)) :
      'Handover '+esc(localTime(inc.claimAt))+' — '+esc(localTime(inc.endsAt));
    if (nom.readyAt===null) return now>=nom.createdAt+DAY?'Expired · Retire to reset':'Enroll before '+esc(localTime(nom.createdAt+DAY));
    return now>=nom.readyAt?'Ready for one emergency':'Ready '+esc(localTime(nom.readyAt));
  }
  const rescue=`<p id="sh-standby">Choose a separate suite 04 wallet you control. Open this page with the standby wallet to accept within 24 hours. It must wait another 24 hours to act.</p>
    ${nominee?row(cue(nominee,incident),copied(nominee.backup,9),suspended?
      incident.vetoed?'':action('Veto recovery',{type:'shieldVeto',id:incident.id},'primary'):
      action('Retire key',{type:'shieldRetire',id:nominee.id})):
    `<form data-shield-form="shieldNominate">${address('backup','Standby wallet')}${submit('Review nomination')}</form>`}
    ${info('The standby key can suspend this account once for 48 hours. It can take control during the second day unless you veto before handover. A veto keeps payments suspended until expiry.',true)}
    ${assigned.map(([owner,acc])=>{
      const {standby:n,incident:i}=acc.shield!;
      if(!n)return '';
      let cmd;
      if (i && !i.vetoed && now>=i.claimAt && now<i.endsAt) cmd=action('Claim control',{type:'shieldRecover',id:i.id,owner},'primary');
      if (!i && n.readyAt===null && now<n.createdAt+DAY) cmd=action('Accept role',{type:'shieldEnroll',id:n.id,owner});
      if (!i && n.readyAt!==null && now>=n.readyAt) cmd=action('Suspend & request control',{type:'shieldFreeze',id:n.id,owner});
      return `<div class="sh-role"><h3>Your standby role</h3>${row(cue(n,i),copied(owner,8),cmd)}</div>`;
    }).join('')}`;
  return head('Security · Local test OTH','Wallet shield','')+
    `<div id="shieldDesk"><section class="sh-band">
      <div class="sh-owner"><span class="sh-medal">${icon('shield-check',32)}</span><div><small>Protection profile</small>
      ${from?copied(from,8):'<strong>Select a wallet</strong>'}</div></div>
      ${metric('Reserved',money(held)+' OTH')}${metric('Trusted contacts',active.length+' / '+contacts.length)}
      ${metric('Outgoing',suspended?'Suspended':locked?'Trusted only':'Open')}
      <div class="sh-controls">${a('/security','Security','shield','btn compact')}${a('/wallet','Wallet','wallet','btn compact')}</div>
    </section>${suspended?info('Outgoing payments suspended until '+esc(localTime(incident.endsAt))+'. You can still cancel eligible payments and veto the handover below.',true):''}
    <div class="sh-layout">
    ${section('send','Protected send',form)}
    ${section('clock-3','Payment queue',transfers?`<div class="sh-list">${transfers}</div>`:
      `<div class="sh-empty">${icon('layers-3',32)}<h3>No protected payments</h3><p>Incoming and outgoing reservations appear here. Return after the delay to sign a release.</p></div>`)}
    ${section('users','Trusted contacts',trusted)}${section('key-round','Emergency standby',rescue)}
    </div>${health}<div class="sh-footer">${info('Times use your device as a preview. Validators check the actual block time. Refresh when a waiting period ends.')}
      <button type="button" data-shield-refresh class="btn compact">Refresh status ${icon('arrow-right',15)}</button></div></div>`;
}
function mountShield({review,units,notify,validAddress,refreshView}: M.Studio&{refreshView:()=>void}) {
  const root=find(document, '#shieldDesk', HTMLElement);
  if(!root) return;
  root.onchange=e=>{
    const input=e.target;
    if(!isField(input)||!input.form)return;
    if(input.matches('[data-shield-choose]')) find(input.form,'[name=to]',HTMLInputElement)!.value=input.value;
    if(input.name==='delayMs') {
      const custom=input.value==='custom', secs=find(input.form,'[name=seconds]',HTMLInputElement)!;
      secs.disabled=!custom;
      secs.required=custom;
      secs.closest('label')!.hidden=!custom;
    }
  };
  root.onsubmit=e=>{
    if (!(e.target instanceof HTMLFormElement) || !e.target.matches('[data-shield-form]')) return;
    e.preventDefault();
    e.stopPropagation();
    try {
      const form=e.target, d=new FormData(form), type=form.dataset.shieldForm!;
      const field=type==='shieldNominate'?'backup':'to';
      const target=String(d.get(field)).trim();
      if(!validAddress(target)) throw Error('Check the address and its exact capitalization.');
      if (type==='shieldSend') {
        const amount=units(d.get('amount'));
        const delayMs=d.get('delayMs')==='custom'?Number(d.get('seconds'))*1000:Number(d.get('delayMs'));
        if(!Number.isSafeInteger(delayMs)||delayMs<30000||delayMs>30*DAY)
          throw Error('Use a delay from 30 seconds to 30 days.');
        return review({type,to:target,amount,delayMs});
      }
      review({type,[field]:target});
    } catch(err) {notify((err instanceof Error ? err.message : String(err)),true);}
  };
  root.onclick=e=>{
    if (!(e.target instanceof Element)) return;
    const button=e.target.closest('button[data-shield-action]');
    if(button instanceof HTMLButtonElement) {
      try { review(JSON.parse(button.dataset.shieldAction!)); }
      catch(err) { notify((err instanceof Error ? err.message : String(err)),true); }
    }
    if(e.target.closest('[data-shield-refresh]')) {
      if (refreshView) refreshView();
      else window.dispatchEvent(new PopStateEvent('popstate'));
    }
    const anchor=e.target.closest('.sh-check[href^="#"]');
    if(anchor instanceof HTMLAnchorElement) {
      e.preventDefault();
      e.stopPropagation();
      root.querySelector(anchor.hash)?.scrollIntoView({block:'center'});
    }
  };
}
export {shieldDetails,shieldPage,mountShield};
