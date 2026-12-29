import {signStatement,verifyStatement} from './crypto.js';
self.onmessage=async({data:{wallet,context,input,file,mode}})=>{
  try {
    const value=mode==='verify'?await verifyStatement(input,file??null,context):
      await signStatement(wallet,input,context,mode==='login');
    self.postMessage({value});
  }catch(err){self.postMessage({error:(err instanceof Error ? err.message : String(err))})}
  finally{wallet?.secretKey?.fill(0);self.close()}
};
