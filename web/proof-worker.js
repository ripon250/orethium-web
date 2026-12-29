import {signStatement,verifyStatement} from './crypto.js';
self.onmessage=async({data:{wallet,context,input,file,mode}})=>{
  try {
    const value=mode==='verify'?await verifyStatement(input,file,context):
      await signStatement(wallet,input,context,mode==='login');
    self.postMessage({value});
  }catch(err){self.postMessage({error:err.message})}
  finally{wallet?.secretKey?.fill(0);self.close()}
};
