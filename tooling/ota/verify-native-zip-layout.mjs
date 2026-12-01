/** Strict offline ZIP-layout guard. It never extracts or writes files. */
import {inflateRawSync} from 'node:zlib';
import {createHash} from 'node:crypto';
import {parseStrictJson} from '../gates/lib/radiografia-snapshot.mjs';
import {ZIP_PROFILE,IDENTITY_FILE,MAX_IDENTITY_BYTES,fail,record,data,localLimits,snapshot,manifestIdentity,admitPath,crc32} from './native-zip-profile.mjs';

export function verifyNativeZipLayout(options={}) {
  record(options,['archiveBytes','manifest','limits']);
  const limits=localLimits(data(options,'limits'));
  const zip=snapshot(data(options,'archiveBytes'),limits.maxArchiveBytes);
  const identity=manifestIdentity(data(options,'manifest'));
  const bound=(off,n,end=zip.length)=>{if(!Number.isSafeInteger(off)||off<0||n<0||off+n>end)fail('bounds');};
  const u16=off=>{bound(off,2);return zip.readUInt16LE(off);};
  const u32=off=>{bound(off,4);return zip.readUInt32LE(off);};
  if(zip.length<22)fail('eocd');
  const eocd=zip.length-22;
  if(u32(eocd)!==0x06054b50||u16(eocd+20)!==0)fail('eocd');
  const count=u16(eocd+10),directorySize=u32(eocd+12),directoryOffset=u32(eocd+16);
  if(count===65535||directorySize===0xffffffff||directoryOffset===0xffffffff)fail('zip64');
  if(u16(eocd+4)!==0||u16(eocd+6)!==0||u16(eocd+8)!==count)fail('split');
  if(!count||count>limits.maxEntries)fail('entry_limit');
  if(directoryOffset+directorySize!==eocd)fail('directory_bounds');
  bound(directoryOffset,directorySize,eocd);
  let cursor=directoryOffset,nextLocal=0,total=0,foundIdentity=false,foundIndex=false;
  const leaves=new Set(),parents=new Map(),inventory=[];
  for(let n=0;n<count;n+=1){
    bound(cursor,46,eocd);if(u32(cursor)!==0x02014b50)fail('central_header');
    const madeBy=u16(cursor+4),needed=u16(cursor+6),flags=u16(cursor+8),method=u16(cursor+10),time=u16(cursor+12),date=u16(cursor+14);
    const crc=u32(cursor+16),compressed=u32(cursor+20),uncompressed=u32(cursor+24),nameLength=u16(cursor+28),extraLength=u16(cursor+30),commentLength=u16(cursor+32),disk=u16(cursor+34),internal=u16(cursor+36),external=u32(cursor+38),localOffset=u32(cursor+42);
    if(compressed===0xffffffff||uncompressed===0xffffffff||localOffset===0xffffffff||disk===65535)fail('zip64');
    if(disk!==0)fail('split');
    if(needed!==20||(madeBy&255)!==20||![0,3].includes(madeBy>>>8))fail('version');
    if(![0,2048].includes(flags)||![0,8].includes(method))fail('method_flags');
    if(extraLength||commentLength||internal)fail('extra_comment');
    if(!nameLength||nameLength>1024)fail('path');bound(cursor+46,nameLength,eocd);
    const nameBytes=zip.subarray(cursor+46,cursor+46+nameLength),name=nameBytes.toString('utf8');
    if(!Buffer.from(name,'utf8').equals(nameBytes))fail('path');admitPath(name,leaves,parents);
    const host=madeBy>>>8,mode=external>>>16,dos=external&0xffff;
    if(![0,32].includes(dos)||(host===0&&mode!==0)||(host===3&&mode!==0o100644))fail('entry_type');
    if(uncompressed>limits.maxFileBytes||total+uncompressed>limits.maxUncompressedBytes)fail('output_limit');
    if(BigInt(uncompressed)>BigInt(limits.maxCompressionRatio)*BigInt(Math.max(1,compressed)))fail('ratio');
    if(name===IDENTITY_FILE&&uncompressed>MAX_IDENTITY_BYTES)fail('identity_limit');
    if(method===0&&compressed!==uncompressed)fail('stored_size');
    if(localOffset!==nextLocal)fail('local_offset');bound(localOffset,30,directoryOffset);
    if(u32(localOffset)!==0x04034b50)fail('local_header');
    const localName=u16(localOffset+26),localExtra=u16(localOffset+28);
    if(u16(localOffset+4)!==needed||u16(localOffset+6)!==flags||u16(localOffset+8)!==method||u16(localOffset+10)!==time
      ||u16(localOffset+12)!==date||u32(localOffset+14)!==crc||u32(localOffset+18)!==compressed||u32(localOffset+22)!==uncompressed
      ||localName!==nameLength||localExtra!==0)fail('local_mismatch');
    const payloadOffset=localOffset+30+localName;bound(localOffset+30,localName,directoryOffset);
    if(!zip.subarray(localOffset+30,payloadOffset).equals(nameBytes))fail('local_name');
    bound(payloadOffset,compressed,directoryOffset);const compressedBytes=zip.subarray(payloadOffset,payloadOffset+compressed);
    let bytes;
    if(method===0)bytes=compressedBytes;
    else {
      try {
        // Bound before invoking zlib, including a lying small claimed size in an inflate bomb.
        const result=inflateRawSync(compressedBytes,{maxOutputLength:Math.max(1,uncompressed),info:true});
        bytes=result.buffer;if(result.engine.bytesWritten!==compressed)fail('deflate_trailing');
      }catch(error){if(error?.code?.startsWith('ota_zip_'))throw error;fail(error?.code==='ERR_BUFFER_TOO_LARGE'?'inflate_limit':'deflate');}
    }
    if(bytes.length!==uncompressed)fail('inflated_size');if(crc32(bytes)!==crc)fail('crc');
    if(name==='index.html'){if(!bytes.length)fail('root_index');foundIndex=true;}
    if(name===IDENTITY_FILE){
      let actual;
      try {actual=parseStrictJson(new TextDecoder('utf-8',{fatal:true,ignoreBOM:true}).decode(bytes));}
      catch {fail('identity_json');}
      if(!actual||Object.keys(actual).sort().join('|')!=='app_id|build_seq|bundle_id|not_after|schema'
        ||Object.keys(identity).some(k=>actual[k]!==identity[k]))fail('identity_mismatch');
      foundIdentity=true;
    }
    inventory.push(Object.freeze({path:name,method,compressed_bytes:compressed,size_bytes:uncompressed,crc32:crc}));
    total+=uncompressed;nextLocal=payloadOffset+compressed;cursor+=46+nameLength;
  }
  if(cursor!==eocd||nextLocal!==directoryOffset)fail('layout_gap');
  if(!foundIndex||!foundIdentity)fail(!foundIndex?'root_index':'identity_missing');
  return Object.freeze({schema:'sdp.ota-zip-layout-receipt.v1',format_profile:ZIP_PROFILE,
    archive_sha256:createHash('sha256').update(zip).digest('hex'),size_bytes:zip.length,file_count:count,uncompressed_bytes:total,
    identity,files:Object.freeze(inventory),principal_signature_verified:false,native_rsa_verified:false,
    expiry_checked:false,native_extractor_certified:false,authorizes_publish:false});
}
