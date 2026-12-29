import type * as M from './models.js';
import { find } from './dom.js';
export function agilityPage({ head, state, panel, icon, a, kv, copied }: M.UI<'head'|'panel'|'icon'|'a'|'kv'|'copied'>&{state:M.State}) {
  const local = state.blocks.at(-1)!;
  return head('Local security · Operator rehearsal', 'Crypto agility',
    'Rotate two independent signing keys and verify a checkpoint. Your wallet and validator keys stay untouched.') +
    `<div class="agility">
      <section class="ag-hero">
        <div class="ag-seal" aria-hidden="true">
          <div><span>${icon('shield-check',48)}<b>2 / 2</b></span></div>
        </div>
        <div class="ag-intro">
          <div class="eyebrow">${icon('fingerprint',16)} Two required signatures</div>
          <h2>One tip. Two key families.</h2>
          <p>The retiring pair approves its replacement. The incoming pair signs the same checkpoint. All four signatures must pass.</p>
          <div class="ag-family">
            <div>${icon('layers-3',20)}<span><b>ML-DSA-65</b><small>Lattice · FIPS 204</small></span></div>
            <div>${icon('network',20)}<span><b>SLH-DSA-SHA2-128s</b><small>Hash based · FIPS 205</small></span></div>
          </div>
          <div class="actions"><button class="btn primary" id="ag-issue">${icon('repeat',16)}Run rotation drill</button>
          ${a('/security','Wallet security','arrow-up-right','textlink')}</div>
        </div>
      </section>
      <div class="ag-result" data-state="idle" role="status" aria-live="polite">
        ${icon('shield',22)}<div><strong id="ag-status">Ready to rehearse</strong><p id="ag-desc">This browser creates four disposable keys. Only public records can be downloaded.</p></div>
      </div>
      <div class="split">
      ${panel('blocks','Local checkpoint',
        kv('Height','#'+local.height) + kv('Network',copied(state.network,10)) +
        kv('Genesis',copied(state.blocks[0].hash,10)) + kv('Tip',copied(local.hash,10)) +
        `<p class="hint">Save the initial pin and its ID in a trusted location separate from the receipt. Every run creates a fresh signer set.</p>
        <div id="ag-public" hidden>
          <label>Trusted pin ID<input id="ag-fingerprint" class="ag-digest" readonly></label>
          <div class="actions">
            <button class="btn compact" id="ag-pin-save">${icon('download',15)}Save pin</button>
            <button class="btn compact" id="ag-proof-save">${icon('download',15)}Save receipt</button>
          </div>
        </div>`)}
      ${panel('scan','Verify saved receipt',
        `<p class="hint">Select the original pin and receipt. Enter the pin ID you recorded separately. The local tip must still match.</p>
        <label>Trusted pin file<input id="ag-pin" type="file" accept="application/json,.json"></label>
        <label>Rotation receipt<input id="ag-proof" type="file" accept="application/json,.json"></label>
        <label>Trusted pin ID<input class="ag-digest" id="ag-expected" maxlength="64" spellcheck="false" autocomplete="off" autocapitalize="off" placeholder="64 lowercase hexadecimal characters"></label>
        <div class="actions"><button class="btn" id="ag-verify">${icon('shield-check',16)}Verify checkpoint</button></div>`)}
      </div>
      <div id="ag-checked" hidden><span>Verified successor pin ID</span><code id="ag-current"></code></div>
      <div class="notice">${icon('badge-info',18)}<span>This drill checks a reported tip on one computer. It cannot establish operator independence or change consensus. To replay blocks and check validator signatures offline, use the snapshot tool and a trusted genesis hash.</span>
      ${a('/developers/snapshots','Replay guide','arrow-up-right','textlink')}</div>
    </div>`;
}

function run(data: object):Promise<{pin:object;receipt:object;result:{previous:string;current:string;[key:string]:unknown}}> {
  return new Promise((resolve,reject)=>{
    const worker = new Worker('/agility-worker.js',{type:'module'});
    const stop = () => { clearTimeout(timer); worker.terminate(); };
    const timer = setTimeout(()=>{stop(); reject(Error('Timed out. Try again.'));},60000);
    worker.onmessage = ({data:response})=>{
      stop();
      if (response.ok) resolve(response);
      else reject(Error(response.error));
    };
    worker.onerror = ()=>{stop(); reject(Error('Unable to run the cryptography worker'));};
    worker.postMessage(data);
  });
}
export function mountAgility({state,downloadJson,rpc}: M.UI<"downloadJson"|"rpc">&{state:M.State}) {
  const view=document.querySelector('.agility')!;
  if (!view) return;
  const el=(id: string)=>find(view,'#ag-'+id,HTMLElement)!;
  const inputFor=(id: string)=>find(view,'#ag-'+id,HTMLInputElement)!;
  const issue=find(view,'#ag-issue',HTMLButtonElement)!, verify=find(view,'#ag-verify',HTMLButtonElement)!;
  const controls=[issue,verify,...['pin','proof','expected'].map(inputFor)];
  const anchor={network:state.network,genesis:state.blocks[0].hash,height:state.height,tip:state.blocks.at(-1)!.hash};
  const announce=(label: string,detail: string,mode: string)=>{
    find(view, '.ag-result', HTMLElement)!.dataset.state=mode;
    el('status').textContent=label;
    el('desc').textContent=detail;
  };
  const file=async (id: string)=>{
    const input=inputFor(id).files![0];
    if (!input || !input.size || input.size>65536) throw Error('Select both JSON files, each up to 64 KiB.');
    return input.text();
  };
  async function execute(action: string) {
    if (issue.disabled) return;
    for(const control of controls) control!.disabled=true;
    el('checked').hidden=true;
    if (action==='issue') el('public').hidden=true;
    announce(action==='issue'?'Rotating both signer pairs':'Checking both signature families',
      'Checking the network pin, signer policy and four signatures.','busy');
    try {
      let data;
      if (action==='issue') data={action,anchor};
      else {
        const expected=inputFor('expected').value.trim();
        if(!/^[a-f0-9]{64}$/.test(expected)) throw Error('Supply the independently recorded 64-character pin ID.');
        data={action,expected,pin:await file('pin'),receipt:await file('proof')};
      }
      const {pin,receipt,result}=await run(data);
      const status=await rpc('status');
      if (!view.isConnected) return;
      if (Object.entries(anchor).some(([k,v])=>result[k]!==v) ||
          status.network!==anchor.network || status.tip!==anchor.tip || status.height!==anchor.height)
        throw Error('Wrong network or stale checkpoint. Run a fresh drill at the current tip.');
      if (action==='issue') {
        inputFor('fingerprint').value=result.previous;
        inputFor('fingerprint').onclick=()=>inputFor('fingerprint').select();
        el('pin-save').onclick=()=>downloadJson('trusted-pin.json',pin);
        el('proof-save').onclick=()=>downloadJson('rotation.json',receipt);
        el('public').hidden=false;
      }
      el('current').textContent=result.current;
      el('checked').hidden=false;
      announce(action==='issue'?'Rotation verified':'Saved checkpoint verified',
        '4 of 4 signatures passed · 2 retiring approvals · 2 new attestations · Block #'+anchor.height,'pass');
    } catch (error) {
      announce('Verification stopped',(error instanceof Error ? error.message : String(error)),'error');
    } finally {
      for(const control of controls) control!.disabled=false;
    }
  }
  issue.onclick=()=>execute('issue');
  verify.onclick=()=>execute('verify');
  for(const id of ['pin','proof','expected']) el(id).oninput=()=>{
    el('checked').hidden=true;
    announce('Ready to verify','Select both files and supply your trusted pin ID.','idle');
  };
}
