/// <reference types="@webgpu/types" />
// One explicit, bounded dispatch for a local test challenge. Merely importing
// this module or opening an adapter does no work on a challenge. There is no
// network access, wallet access, timer, retry loop or background worker here.
const kernel = `
struct Work {
  challenge: array<u32, 8>,
  start: u32,
  count: u32,
  shift: u32,
}
struct Report {
  offset: atomic<u32>,
  firstDigest: array<u32, 8>,
}
@group(0) @binding(0) var<storage, read> job: Work;
@group(0) @binding(1) var<storage, read_write> report: Report;

// SHA-256, FIPS 180-4. The 36-byte input always fits one 512-bit block.
const K = array<u32, 64>(
  0x428a2f98u, 0x71374491u, 0xb5c0fbcfu, 0xe9b5dba5u,
  0x3956c25bu, 0x59f111f1u, 0x923f82a4u, 0xab1c5ed5u,
  0xd807aa98u, 0x12835b01u, 0x243185beu, 0x550c7dc3u,
  0x72be5d74u, 0x80deb1feu, 0x9bdc06a7u, 0xc19bf174u,
  0xe49b69c1u, 0xefbe4786u, 0x0fc19dc6u, 0x240ca1ccu,
  0x2de92c6fu, 0x4a7484aau, 0x5cb0a9dcu, 0x76f988dau,
  0x983e5152u, 0xa831c66du, 0xb00327c8u, 0xbf597fc7u,
  0xc6e00bf3u, 0xd5a79147u, 0x06ca6351u, 0x14292967u,
  0x27b70a85u, 0x2e1b2138u, 0x4d2c6dfcu, 0x53380d13u,
  0x650a7354u, 0x766a0abbu, 0x81c2c92eu, 0x92722c85u,
  0xa2bfe8a1u, 0xa81a664bu, 0xc24b8b70u, 0xc76c51a3u,
  0xd192e819u, 0xd6990624u, 0xf40e3585u, 0x106aa070u,
  0x19a4c116u, 0x1e376c08u, 0x2748774cu, 0x34b0bcb5u,
  0x391c0cb3u, 0x4ed8aa4au, 0x5b9cca4fu, 0x682e6ff3u,
  0x748f82eeu, 0x78a5636fu, 0x84c87814u, 0x8cc70208u,
  0x90befffau, 0xa4506cebu, 0xbef9a3f7u, 0xc67178f2u
);
const IV = array<u32, 8>(
  0x6a09e667u, 0xbb67ae85u, 0x3c6ef372u, 0xa54ff53au,
  0x510e527fu, 0x9b05688cu, 0x1f83d9abu, 0x5be0cd19u
);
fn rotr(x: u32, bits: u32) -> u32 {
  return (x >> bits) | (x << (32u - bits));
}
fn sha256(nonce: u32) -> array<u32, 8> {
  var w: array<u32, 64>;
  for (var i=0u; i<8u; i++) { w[i]=job.challenge[i]; }
  w[8]=nonce;
  w[9]=0x80000000u;
  // Words 10..14 are zero-initialized. 36 bytes contain 288 bits.
  w[15]=288u;
  for (var i=16u; i<64u; i++) {
    let x=w[i-15u];
    let y=w[i-2u];
    let s0=rotr(x,7u)^rotr(x,18u)^(x>>3u);
    let s1=rotr(y,17u)^rotr(y,19u)^(y>>10u);
    w[i]=w[i-16u]+s0+w[i-7u]+s1;
  }
  var a=IV[0]; var b=IV[1]; var c=IV[2]; var d=IV[3];
  var e=IV[4]; var f=IV[5]; var g=IV[6]; var h=IV[7];
  for (var i=0u; i<64u; i++) {
    let upper=rotr(e,6u)^rotr(e,11u)^rotr(e,25u);
    let choose=(e&f)^((~e)&g);
    let t1=h+upper+choose+K[i]+w[i];
    let lower=rotr(a,2u)^rotr(a,13u)^rotr(a,22u);
    let majority=(a&b)^(a&c)^(b&c);
    let t2=lower+majority;
    h=g; g=f; f=e; e=d+t1;
    d=c; c=b; b=a; a=t1+t2;
  }
  return array<u32, 8>(IV[0]+a,IV[1]+b,IV[2]+c,IV[3]+d,
                       IV[4]+e,IV[5]+f,IV[6]+g,IV[7]+h);
}
@compute @workgroup_size(64)
fn scan(@builtin(global_invocation_id) invocation: vec3<u32>) {
  let offset=invocation.x;
  if (offset>=job.count) { return; }
  let digest=sha256(job.start+offset);
  if (offset==0u) { report.firstDigest=digest; }
  if ((digest[0]>>job.shift)==0u) { atomicMin(&report.offset,offset); }
}
`;

const visible = () => typeof document !== 'undefined' && document.visibilityState === 'visible';
const maxNonce = 0xffffffff;

export async function openGpu() {
  if (!visible()) throw Error('Open the local work page in a visible tab.');
  if (!navigator.gpu || !crypto.subtle) throw Error('WebGPU and Web Crypto are required.');
  const adapter = await navigator.gpu.requestAdapter();
  if (!adapter) throw Error('No WebGPU adapter is available.');
  const info = adapter.info;
  const name = info?.description || [info?.vendor, info?.architecture].filter(Boolean).join(' ') || 'WebGPU';
  const software = Boolean(info?.isFallbackAdapter || ('isFallbackAdapter' in adapter && adapter.isFallbackAdapter) ||
    /swiftshader|llvmpipe|software|microsoft basic render|\bwarp\b/i.test(name));
  const device = await adapter.requestDevice();
  let closed = false, busy = false, lost = false;
  const close = () => {
    if (closed) return;
    closed = true;
    device.destroy();
  };
  device.lost.then(() => { lost = true; });
  try {
    const shader = device.createShaderModule({code:kernel,label:'Local OTH work • SHA-256'});
    const messages = await shader.getCompilationInfo();
    const error = messages.messages.find(m=>m.type==='error');
    if (error) throw Error('GPU shader error on line '+error.lineNum+' • '+error.message);
    const pipeline = await device.createComputePipelineAsync({
      layout:'auto',compute:{module:shader,entryPoint:'scan'}
    });
    const input=device.createBuffer({size:44,usage:GPUBufferUsage.STORAGE | GPUBufferUsage.COPY_DST});
    const result=device.createBuffer({
      size:36,usage:GPUBufferUsage.STORAGE | GPUBufferUsage.COPY_SRC | GPUBufferUsage.COPY_DST
    });
    const output=device.createBuffer({size:36,usage:GPUBufferUsage.COPY_DST | GPUBufferUsage.MAP_READ});
    const group=device.createBindGroup({
      layout:pipeline.getBindGroupLayout(0),
      entries:[{binding:0,resource:{buffer:input}},{binding:1,resource:{buffer:result}}]
    });
    async function scan(hex:string,start:number,count:number,bits=18):Promise<number|null> {
      if(!Number.isInteger(bits)||bits<18||bits>22)throw Error("Invalid target");
      if (closed || lost) throw Error('The GPU session is closed.');
      if (!visible()) throw Error('GPU work requires a visible tab.');
      if (busy) throw Error('One GPU batch is already running.');
      if (typeof hex!=='string' || !/^[0-9a-f]{64}$/.test(hex)) throw Error('Invalid work challenge.');
      if (!Number.isInteger(start) || start<0 || start>maxNonce) throw Error('Expected an unsigned 32-bit start.');
      if (!Number.isInteger(count) || count<0 || count>65536) throw Error('Use 0 to 65,536 candidates.');
      if (!count) return null;
      busy=true;
      try {
        const words=new Uint32Array(11);
        const message=new DataView(new ArrayBuffer(36));
        for (let i=0;i<8;i++) {
          words[i]=Number.parseInt(hex.slice(i*8,i*8+8),16);
          message.setUint32(i*4,words[i],false);
        }
        words[8]=start;
        words[9]=count;words[10]=32-bits;
        async function reference(nonce:number) {
          message.setUint32(32,nonce,false);
          return new DataView(await crypto.subtle.digest('SHA-256',message));
        }
        device.queue.writeBuffer(input,0,words);
        device.queue.writeBuffer(result,0,new Uint32Array([maxNonce]));
        const encoder=device.createCommandEncoder();
        const pass=encoder.beginComputePass();
        pass.setPipeline(pipeline);
        pass.setBindGroup(0,group);
        pass.dispatchWorkgroups(Math.ceil(count/64));
        pass.end();
        encoder.copyBufferToBuffer(result,0,output,0,36);
        device.queue.submit([encoder.finish()]);
        await output.mapAsync(GPUMapMode.READ);
        let report;
        try { report=new Uint32Array(output.getMappedRange().slice(0)); }
        finally { output.unmap(); }
        if (closed || !visible()) return null;
        // Always cross-check a full digest, including on unsuccessful ranges.
        const expected=await reference(start);
        for (let i=0;i<8;i++) {
          if (report[i+1]!==expected.getUint32(i*4,false)) throw Error('GPU SHA-256 self-check failed.');
        }
        const offset=report[0];
        if (offset===maxNonce) return null;
        if (offset>=count) throw Error('GPU returned an out-of-range offset.');
        const nonce=(start+offset)>>>0;
        const proof=offset===0 ? expected : await reference(nonce);
        if ((proof.getUint32(0,false)>>>(32-bits))!==0) throw Error('GPU proof verification failed.');
        return closed || !visible() ? null : nonce;
      } catch (error) {
        if (closed) return null;
        throw error;
      } finally { busy=false; }
    }
    return {name,software,scan,close};
  } catch (error) {
    close();
    throw error;
  }
}
