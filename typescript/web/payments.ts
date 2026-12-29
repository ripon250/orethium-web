import type * as M from './models.js';
import { find } from './dom.js';
import {validAddress} from './crypto.js';
const maxFile=256*1024;
const splitRow = (row: string) => row.includes(',')
  ? row.split(',').map(value=>value.trim().replace(/^"([^"]*)"$/,'$1'))
  : row.split(/[ \t]+/);
function payoutRows(text: string){
  if(typeof text!=='string'||text.length>maxFile)throw Error('Use a payout list up to 256 KB.');
  const rows=text.split(/\r\n?|\n/).map(x=>x.trim()).filter(Boolean);
  if(rows.length && /^(address|recipient|to),amount$/i.test(splitRow(rows[0]).join(',')))rows.shift();
  return rows;
}
export function parsePayouts(data: M.Fields,units: (value:string)=>number,from?: string){
  if(!['multi','individual'].includes(data.delivery))throw Error('Choose a delivery method.');
  const multi=data.delivery==='multi',limit=multi?2048:32;
  const rows=payoutRows(data.recipients);
  if(!rows.length||rows.length>limit)throw Error('Enter between 1 and '+limit.toLocaleString('en-US')+' recipients.');
  const memo=data.memo.trim();
  if(memo.length>120||/[\p{Cc}\p{Cf}\p{Zl}\p{Zp}\p{Cs}]/u.test(memo))throw Error('Use up to 120 printable characters for the reference.');
  const seen=new Set();let total=0;
  const payments=rows.map((row,i)=>{
    const fields=splitRow(row),[to,value]=fields;
    if(fields.length!==2||!validAddress(to)||to===from||seen.has(to)||!value)
      throw Error('Check row '+(i+1)+'. Use a different valid address and amount on each line.');
    seen.add(to);
    let amount;
    try{amount=units(value)}catch{throw Error('Check row '+(i+1)+'. Use a positive OTH amount with up to six decimals.')}
    total+=amount;
    if(!Number.isSafeInteger(total)||total>1e15)throw Error('Combined amount is too large.');
    return {to,amount};
  });
  const batch=multi
    ? [{type:'multiTransfer',payments,memo}]
    : payments.map(payment=>({type:'transfer',...payment,memo}));
  return {batch,total,payments,multi,memo};
}
export function payoutCredit(action: M.Action,address?: string){
  if(action.type==='multiTransfer')return action.payments.find(p=>p.to===address)?.amount;
  if(['transfer','relay','sendName','requestPay'].includes(action.type)&&action.to===address)return action.amount;
}
export const payoutTotal = (payments: M.Payment[]) => payments.reduce((sum,p)=>sum+p.amount,0);
export function payoutDetails(payments: M.Payment[],{kv,money,copied}: M.UI<'kv'|'money'|'copied'>){
  const groups=[];
  for(let i=0;i<payments.length;i+=32){
    const group=payments.slice(i,i+32);
    const rows=group.map(({to,amount},n)=>'<div data-payout="'+(i+n+1)+'">'+
      kv('#'+(i+n+1)+' · '+money(amount)+' OTH',copied(to,0))+'</div>').join('');
    groups.push(payments.length<=32?rows:
      '<details class="record"><summary>Rows '+(i+1)+'–'+(i+group.length)+' · '+money(payoutTotal(group))+' OTH</summary>'+rows+'</details>');
  }
  return '<div data-payout-total>'+kv('Total',money(payoutTotal(payments))+' OTH')+'</div>'+
    kv('Recipients',payments.length.toLocaleString('en-US'))+groups.join('');
}
export function mountPayouts({units,from,money}: M.UI<'units'|'money'>&{from:string}){
  const form=find(document, 'form[data-op="batchPay"]', HTMLFormElement);
  if(!form)return;
  const csv=find(form,'[name=csv]',HTMLInputElement)!;
  const recipients=find(form,'[name=recipients]',HTMLTextAreaElement)!;
  const delivery=find(form,'[name=delivery]',HTMLSelectElement)!;
  const memo=find(form,'[name=memo]',HTMLInputElement)!;
  const summary=form.querySelector('[data-payout-preview]')!;
  const update=()=>{
    const multi=delivery.value==='multi';
    summary.textContent=multi?'One transaction · up to 2,048 recipients':'Separate transactions · up to 32 recipients';
    if(!recipients.value.trim())return;
    try{
      const {payments,total,batch}=parsePayouts({delivery:delivery.value,recipients:recipients.value,memo:memo.value},units,from);
      summary.textContent=payments.length.toLocaleString('en-US')+' recipient'+(payments.length===1?'':'s')+' · '+
        money(total)+' OTH · '+batch.length+' transaction'+(batch.length===1?'':'s');
    }catch(e){summary.textContent=(e instanceof Error ? e.message : String(e))}
  };
  let timer: ReturnType<typeof setTimeout>;
  recipients.addEventListener('input',()=>{
    csv.value='';
    clearTimeout(timer);
    timer=setTimeout(update,180);
  });
  delivery.addEventListener('change',update);
  memo.addEventListener('input',update);
  csv.addEventListener('change',async()=>{
    const file=csv.files![0];
    if(!file)return;
    clearTimeout(timer);
    // A failed replacement must not leave the previous file ready to pay.
    recipients.value='';
    summary.textContent='Reading payout list…';
    const submit=form.querySelector('button')!;
    submit.disabled=csv.disabled=recipients.readOnly=true;
    try{
      if(!file.size||file.size>maxFile)throw Error('Choose a non-empty CSV file up to 256 KB.');
      const text=new TextDecoder('utf-8',{fatal:true}).decode(await file.arrayBuffer());
      if(!form.isConnected||csv.files![0]!==file)return;
      recipients.value=text;
      update();
    }catch(e){
      csv.value='';
      summary.textContent='Import failed. '+(e instanceof TypeError?'Choose a UTF-8 CSV file.':(e instanceof Error ? e.message : String(e)));
    }finally{submit.disabled=csv.disabled=recipients.readOnly=false}
  });
  update();
}
export function paymentTools({state,from,hybrid,form,head,tabs,split,kv,panel,money,field,to,amt,copied,btn,a}: M.UI<'form'|'head'|'tabs'|'split'|'kv'|'panel'|'money'|'field'|'to'|'amt'|'copied'|'btn'|'a'>&{state:M.State;from:string;hybrid:boolean}){
  const escrow=location.pathname==='/payments/escrow';
  const nav=tabs([['/payments','Invoices'],['/payments/batch','Batch pay'],['/payments/escrow','Escrow'],['/merchant','Gateway']]);
  if(!escrow)return head('Wallet tools','Batch payments',hybrid?'Pay up to 2,048 wallets with one hybrid transaction. Review every amount before signing.':'Pay up to 32 wallets together. Unlock a hybrid wallet to send one transaction to up to 2,048 recipients.')+nav+
    split(panel('layers-3','Recipients',form('batchPay',
      '<label>Delivery<select name="delivery" required><option value="multi" '+(hybrid?'selected':'disabled')+'>One transaction · up to 2,048</option><option value="individual" '+(hybrid?'':'selected')+'>Separate transactions · up to 32</option></select></label>'+
      '<label>Import CSV · Optional<input type="file" name="csv" accept=".csv,.txt,text/csv,text/plain"></label>'+
      '<label>Address and OTH amount per line<textarea required name="recipients" placeholder="OTH… 12.50&#10;OTH… 5" rows="6" spellcheck="false" autocapitalize="off"></textarea></label>'+
      '<output class="hint" data-payout-preview aria-live="polite"></output>'+
      '<label>Shared reference · Optional<input name="memo" maxlength="120" placeholder="December payouts"></label>',
      'Review batch','Every payment settles in the same block. If any payment fails, the entire batch is rejected.')),
      panel('shield-check','Payment rules',kv('Available',money(state.accounts[from]?.balance)+' OTH')+kv('Network fee','0 OTH')+
        '<p>One transaction uses a single nonce and one pair of signatures for the entire list. Separate transfers each have their own transaction ID.</p>'+
        '<p>Use each address once. The shared reference is public and applies to every recipient.</p>'+a('/explorer','View history','arrow-right','textlink'))+
      panel('layers-3','Data per payout','<p>A local test credited the same 64 wallets from one sender. A single hybrid payout used 268,682 bytes. The 64 individual blocks used 16,850,927 bytes.</p>'+
        kv('Less serialized block data','98.41%')+'<p>This compares block JSON with four votes. Actual savings depend on batching. Each recipient still has a separate credit.</p><a class="btn compact" href="/operations/speed#payout-comparison">View comparison ↗</a>')+
      panel('file-text','CSV format','<p>Import a UTF-8 file up to 256 KB. Importing replaces the list. Paste rows with a comma or space between fields. Use a decimal point without grouping separators.</p>'+
        '<pre>address,amount\nOTH… ,12.50\nOTH… ,5</pre><p>Replace each sample with a complete mixed-case address. The header is optional.</p>'));
  const items=Object.values<M.Escrow>(state.escrows||{}).filter(x=>x.from===from||x.to===from).reverse();
  return head('Wallet tools','Timed escrow','Lock OTH for one recipient. They can claim during the window. You can request a refund after it expires.')+nav+
    split(panel('lock-keyhole','New escrow',form('createEscrow',to()+amt()+field('unlockAt','Opens · Your local time','','datetime-local','step="1"')+field('expiresAt','Expires · Your local time','','datetime-local','step="1"'),
      'Review lock','Set a future start and an end within 365 days. Signing locks the funds immediately. Settlement requires a signed claim or refund.')),
      panel('clock-3','Your escrows',items.map(x=>{
        const mine=x.to===from,settled=x.status!=='locked',phase=settled?x.status:Date.now()>=x.expiresAt?'Refundable':Date.now()>=x.unlockAt?'Claimable':'Locked';
        const can=mine&&phase==='Claimable'||!mine&&phase==='Refundable';
        return `<div class="record"><h3>${money(x.amount)} OTH · ${phase}</h3>${kv(mine?'From':'To',copied(mine?x.from:x.to))}${kv('Opens',new Date(x.unlockAt).toLocaleString())}${kv('Expires',new Date(x.expiresAt).toLocaleString())}
        <div class="actions">${can?btn(mine?'claimEscrow':'refundEscrow',mine?'Claim OTH':'Refund OTH','wallet','btn primary','data-id="'+x.id+'"'):''}${a('/explorer/tx/'+x.id,'View lock','arrow-up-right','textlink')}</div></div>`;
      }).join('')||'<p>No escrows for this wallet yet.</p>')+panel('badge-info','Timing','<p>Times are displayed in your time zone. The finalized block timestamp decides eligibility. Refresh after a boundary to check what you can sign.</p>'+btn('escrowRefresh','Refresh status','refresh-cw','btn compact')));
}
