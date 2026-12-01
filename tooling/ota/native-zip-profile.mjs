/** Shared strict publishing profile. Node-only pure helpers; no filesystem or network. */
import {types} from 'node:util';
export const ZIP_PROFILE='sdp.zip.web.v1';
export const IDENTITY_FILE='sdp-ota-identity.json';
export const MAX_IDENTITY_BYTES=4096;
export const fail=code=>{throw Object.assign(new Error(`ota_zip_${code}`),{code:`ota_zip_${code}`});};
export const plain=value=>value!==null && typeof value==='object' && !types.isProxy(value)
  && [Object.prototype,null].includes(Object.getPrototypeOf(value));
export function data(object,name,code='options') {
  const d=Object.getOwnPropertyDescriptor(object,name);
  if (!d || !Object.hasOwn(d,'value')) fail(code);
  return d.value;
}
export function record(value,names,code='options') {
  if (!plain(value) || Object.getOwnPropertySymbols(value).length
      || Object.getOwnPropertyNames(value).sort().join('|')!==[...names].sort().join('|')) fail(code);
}
export function localLimits(value) {
  const names=['maxArchiveBytes','maxUncompressedBytes','maxFileBytes','maxEntries','maxCompressionRatio'];
  record(value,names,'limits');const limits={};
  for(const name of names){const n=data(value,name,'limits');if(!Number.isSafeInteger(n)||n<1)fail('limits');limits[name]=n;}
  if(limits.maxArchiveBytes>0x7fffffff || limits.maxFileBytes>0x7fffffff || limits.maxEntries>65534)fail('limits');
  return Object.freeze(limits);
}
const proto=Object.getPrototypeOf(Uint8Array.prototype);
const bytesGetter=Object.getOwnPropertyDescriptor(proto,'byteLength').get;
const bufferGetter=Object.getOwnPropertyDescriptor(proto,'buffer').get;
export function snapshot(bytes,max,allowEmpty=false) {
  if(types.isProxy(bytes)||!(bytes instanceof Uint8Array))fail('bytes');
  try{
    const n=bytesGetter.call(bytes);
    if(types.isSharedArrayBuffer(bufferGetter.call(bytes)))fail('shared_memory');
    if((!allowEmpty&&!n)||n>max)fail('byte_limit');
    return Buffer.from(new Uint8Array(bytes));
  }catch(e){if(e?.code?.startsWith('ota_zip_'))throw e;fail('bytes');}
}
export function manifestIdentity(manifest) {
  if(!plain(manifest)||Object.getOwnPropertySymbols(manifest).length)fail('manifest');
  const names=['schema','native_profile','app_id','bundle_id','build_seq','not_after'],m={};
  for(const n of names)m[n]=data(manifest,n,'manifest');
  if(m.schema!=='sdp.ota-manifest.v2'||m.native_profile!=='capawesome.8.10.0.scheduled.v1'
    ||m.app_id!=='org.socdepoble.app'||typeof m.bundle_id!=='string'||!/^[A-Za-z0-9][A-Za-z0-9._-]{0,95}$/.test(m.bundle_id)
    ||['public','builtin'].includes(m.bundle_id)||!Number.isSafeInteger(m.build_seq)||m.build_seq<1
    ||typeof m.not_after!=='string'||!/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}\.\d{3}Z$/.test(m.not_after)
    ||!Number.isFinite(Date.parse(m.not_after))||new Date(m.not_after).toISOString()!==m.not_after)fail('manifest');
  return Object.freeze({app_id:m.app_id,build_seq:m.build_seq,bundle_id:m.bundle_id,not_after:m.not_after,schema:'sdp.ota-bundle-identity.v1'});
}
/** ASCII is a deliberate NFC/POSIX subset. No automatic rewriting/normalization of asset paths. */
export function safePath(name) {
  if(typeof name!=='string'||!name.length||name.length>1024||name!==name.normalize('NFC')||/[^\x20-\x7e]/.test(name)
      ||name.startsWith('/')||name.includes('\\')||/[<>:"|?*%]/.test(name))fail('path');
  const parts=name.split('/');
  if(parts.length>32||parts.some(p=>!p||p==='.'||p==='..'||p.length>255||/[ .]$/.test(p)
      ||/^(con|prn|aux|nul|com[1-9]|lpt[1-9])(?:\.|$)/i.test(p)))fail('path');
  return name;
}
export function admitPath(name,leaves,parents) {
  safePath(name);const folded=name.toLowerCase(),parts=folded.split('/');
  if(leaves.has(folded)||parents.has(folded))fail('path_collision');
  const original=name.split('/');
  for(let n=1;n<parts.length;n+=1){const parent=parts.slice(0,n).join('/');
    if(leaves.has(parent)||(parents.has(parent)&&parents.get(parent)!==original.slice(0,n).join('/')))fail('path_collision');}
  leaves.add(folded);for(let n=1;n<parts.length;n+=1)parents.set(parts.slice(0,n).join('/'),original.slice(0,n).join('/'));
}
export function crc32(bytes) {
  let c=0xffffffff;
  for(const b of bytes){c^=b;for(let n=0;n<8;n+=1)c=(c>>>1)^((c&1)?0xedb88320:0);}
  return (c^0xffffffff)>>>0;
}
