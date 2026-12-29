import {signStatement,verifyStatement} from './crypto.js';
self.onmessage=async({data:{wallet,context,input,file,mode}}:MessageEvent<{wallet?:Parameters<typeof signStatement>[0];context:{network:string;origin:string};input:Parameters<typeof verifyStatement>[0]|Parameters<typeof signStatement>[1];file?:Blob;mode:'login'|'verify'|'sign'}>)=>{
  try {
    const value=mode==='verify'?await verifyStatement(input as Parameters<typeof verifyStatement>[0],file??null,context):
      await signStatement(wallet!,input as Parameters<typeof signStatement>[1],context,mode==='login');
    self.postMessage({value});
  }catch(err){self.postMessage({error:(err instanceof Error ? err.message : String(err))})}
  finally{wallet?.secretKey?.fill(0);self.close()}
};
