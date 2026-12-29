// Compatibility for already-running disposable pilots. New pilots redirect
// at the HTTP boundary. Independent gateways reuse the site's wallet component.
async function request(path:string,data:object|null|undefined=undefined,signal=AbortSignal.timeout(30000)):Promise<{token:string;disposable?:boolean}>{
  const token=data?(await request('session')).token:null;
  const r=await fetch('/api/'+path,{redirect:'error',signal,
    ...(data?{method:'POST',headers:{'content-type':'application/json','x-oth-local':token!},body:JSON.stringify(data)}:{})});
  const answer=await r.json();
  if(!r.ok)throw Error(answer.error??'Request failed');
  return answer;
}
const main=document.getElementById('main')!;
try{
  const status=await request('status');
  if(status.disposable&&location.port==='19760'){
    const page=location.pathname==='/explorer'?'explorer':location.pathname==='/network'?'network':'wallet';
    location.replace('http://127.0.0.1:19748/'+page+'?net=testnet');
  }else{
    for(const file of ['style','aurora','design','polish','refine','wallet','continuity']){
      const css=document.createElement('link');
      css.rel='stylesheet';css.href='/'+file+'.css';
      document.head.append(css);
    }
    const {pilotView,mountPilot}=await import('./pilot.js');
    function display(){
      main.innerHTML=pilotView(()=>'<section class="ex-header oth-head"><div><span class="ex-marker">Orethium · Private gateway</span><h1>Wallet</h1></div></section>',true);
      mountPilot({root:main,rpc:request,nav:null,standalone:true});
    }
    display();
    window.addEventListener('pageshow',e=>{if(e.persisted)display()});
  }
}catch{main.textContent='Wallet unavailable. Check the local gateway and reload.'}
