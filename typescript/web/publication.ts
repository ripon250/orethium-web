import type * as API from '../../sdk/index.mjs';
// Wire rules shared by the browser composer, SDK and validator. Decoding a media
// stream is never part of consensus. These signatures identify containers only.
const encoding = new TextEncoder();
const limits = {text:6400, image:384*1024, video:1536*1024};
function check(ok:unknown,message:string){if(!ok)throw Error(message)}
function hasForbiddenControl(text:string){
  for(let i=0;i<text.length;i++){
    const code=text.charCodeAt(i);
    // Line feeds have a separate rule for multiline fields.
    if((code<0x20&&code!==0x0a)||(code>=0x7f&&code<=0x9f)||
       (code>=0x202a&&code<=0x202e)||(code>=0x2066&&code<=0x2069))return true;
  }
  return false;
}
export function printable(text:unknown,limit:number,required=true,multiline=false){
  return typeof text==='string' && text.length<=limit && (!required || !!text.trim()) &&
    text.isWellFormed() && !hasForbiddenControl(text) &&
    (multiline || !text.includes('\n'));
}
const base64:(bytes:Uint8Array & {toBase64?:()=>string})=>string = bytes=>{
  if(bytes.toBase64)return bytes.toBase64();
  let output='';
  for(let i=0;i<bytes.length;i+=24576)output+=btoa(String.fromCharCode(...bytes.subarray(i,i+24576)));
  return output;
};
export const hex:(bytes:Uint8Array)=>string = bytes=>Array.from(bytes,v=>v.toString(16).padStart(2,'0')).join('');
function matches(kind:API.Kind, mime:string, bytes:Uint8Array){
  const ascii = (s:string,at=0)=> Array.from(s).every((c,i)=>bytes[i+at]===c.charCodeAt(0));
  if(kind==='text')return mime==='text/plain';
  if(kind==='image'){
    if(mime==='image/png')return ascii('\x89PNG\r\n\x1a\n') && ascii('IHDR',12);
    if(mime==='image/jpeg')return ascii('\xff\xd8\xff')&&ascii('\xff\xd9',bytes.length-2);
    if(mime==='image/webp')return ascii('RIFF')&&ascii('WEBPVP8',8);
  }
  if(kind==='video'){
    if(mime==='video/mp4')return bytes.length>=16 && ascii('ftyp',4);
    if(mime==='video/webm')return ascii('\x1a\x45\xdf\xa3') && bytes.subarray(0,4096).some((b,i)=>b===119&&ascii('webm',i));
  }
  return false;
}
export function publicationBytes(a:API.Publication){
  check(a?.type==='publish' && Object.hasOwn(limits,a.kind),'Invalid publication kind');
  check(printable(a.title,80),'Enter a title up to 80 characters.');
  check(printable(a.caption,1600,a.kind==='text',true),'Invalid caption or empty message.');
  check(Number.isSafeInteger(a.size)&&a.size>0&&a.size<=limits[a.kind],'Invalid publication size');
  check(typeof a.digest==='string'&&/^[0-9a-f]{64}$/.test(a.digest),'Invalid publication digest');
  const text=a.kind==='text';
  check(typeof a.data==='string'&&a.data.length===(text?0:4*Math.ceil(a.size/3)),'Invalid publication encoding');
  const bytes=text?encoding.encode(a.caption):Uint8Array.from(atob(a.data),c=>c.charCodeAt(0));
  check(bytes.length===a.size && (text||base64(bytes)===a.data),'Noncanonical publication bytes');
  check(matches(a.kind,a.mime,bytes),'Unsupported or mismatched media type');
  return bytes;
}
export async function sha256(bytes:BufferSource){
  return hex(new Uint8Array(await crypto.subtle.digest('SHA-256',bytes)));
}
export async function matchPublication(action:API.Publication):Promise<true>{
  // Compare the bytes and digest from the same draft, even if the caller reuses it.
  const expected=action?.digest;
  check(await sha256(publicationBytes(action))===expected,'Publication digest mismatch');
  return true;
}
export async function buildPublication({kind,title,caption='',file,recipient}:Omit<Parameters<typeof API.buildPublication>[0],'recipient'> & {recipient?:API.Address|''}):Promise<API.Publication>{
  check(Object.hasOwn(limits,kind),'Unknown media type');
  check(kind==='text'?!file:file&&file.size>0&&file.size<=limits[kind],'Check file and size');
  const bytes=file?new Uint8Array(await file.arrayBuffer()):encoding.encode(caption);
  const action:API.Publication={type:'publish',kind,title,caption,mime:file?file.type:'text/plain',
    digest:await sha256(bytes),size:bytes.length,data:file?base64(bytes):''};
  if(recipient)action.recipient=recipient;
  publicationBytes(action);
  return action;
}
