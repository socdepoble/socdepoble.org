/** Pure reference producer for sdp.zip.web.v1. It never reads a directory, rewrites paths or publishes. */
import {deflateRawSync} from 'node:zlib';
import {types} from 'node:util';
import {ZIP_PROFILE,IDENTITY_FILE,fail,record,data,plain,localLimits,snapshot,manifestIdentity,admitPath,crc32} from './native-zip-profile.mjs';
import {verifyNativeZipLayout} from './verify-native-zip-layout.mjs';
export {ZIP_PROFILE};

export function buildNativeZipReference(options={}) {
  record(options,['files','manifest','limits']);
  const limits=localLimits(data(options,'limits')),manifest=data(options,'manifest'),identity=manifestIdentity(manifest),files=data(options,'files');
  if(types.isProxy(files)||!Array.isArray(files)||Object.getOwnPropertySymbols(files).length)fail('file_record');
  const count=data(files,'length','file_record');
  if(count+1>limits.maxEntries)fail('entry_limit');
  if(Object.getOwnPropertyNames(files).length!==count+1)fail('file_record');
  const leaves=new Set(),parents=new Map(),entries=[];let total=0;
  for(let index=0;index<count;index+=1){const file=data(files,String(index),'file_record');
    if(!plain(file))fail('file_record');
    const names=Object.getOwnPropertyNames(file).sort().join('|');
    if(!['bytes|path','bytes|method|path'].includes(names)||Object.getOwnPropertySymbols(file).length)fail('file_record');
    const name=data(file,'path','file_record');admitPath(name,leaves,parents);if(name.toLowerCase()===IDENTITY_FILE)fail('identity_supplied');
    const bytes=snapshot(data(file,'bytes','file_record'),limits.maxFileBytes,true),method=names==='bytes|path'?0:data(file,'method','file_record');
    if(![0,8].includes(method))fail('method_flags');total+=bytes.length;if(total>limits.maxUncompressedBytes)fail('output_limit');
    entries.push({name,bytes,method});
  }
  const identityBytes=Buffer.from(JSON.stringify(identity));total+=identityBytes.length;
  if(identityBytes.length>limits.maxFileBytes||total>limits.maxUncompressedBytes)fail('output_limit');
  entries.push({name:IDENTITY_FILE,bytes:identityBytes,method:0});entries.sort((a,b)=>a.name<b.name?-1:a.name>b.name?1:0);
  const local=[],central=[];let offset=0,centralSize=0;
  for(const {name,bytes,method}of entries){
    const nameBytes=Buffer.from(name),payload=method===0?bytes:deflateRawSync(bytes,{level:9}),crc=crc32(bytes);
    if(BigInt(bytes.length)>BigInt(limits.maxCompressionRatio)*BigInt(Math.max(1,payload.length)))fail('ratio');
    const header=Buffer.alloc(30),directory=Buffer.alloc(46);
    header.writeUInt32LE(0x04034b50,0);header.writeUInt16LE(20,4);header.writeUInt16LE(method,8);header.writeUInt16LE(33,12);
    header.writeUInt32LE(crc,14);header.writeUInt32LE(payload.length,18);header.writeUInt32LE(bytes.length,22);header.writeUInt16LE(nameBytes.length,26);
    directory.writeUInt32LE(0x02014b50,0);directory.writeUInt16LE(0x0314,4);directory.writeUInt16LE(20,6);directory.writeUInt16LE(method,10);directory.writeUInt16LE(33,14);
    directory.writeUInt32LE(crc,16);directory.writeUInt32LE(payload.length,20);directory.writeUInt32LE(bytes.length,24);directory.writeUInt16LE(nameBytes.length,28);
    directory.writeUInt32LE((0o100644*65536)>>>0,38);directory.writeUInt32LE(offset,42);
    local.push(header,nameBytes,payload);central.push(directory,nameBytes);offset+=header.length+nameBytes.length+payload.length;centralSize+=directory.length+nameBytes.length;
    if(offset+centralSize+22>limits.maxArchiveBytes)fail('byte_limit');
  }
  const end=Buffer.alloc(22);end.writeUInt32LE(0x06054b50,0);end.writeUInt16LE(entries.length,8);end.writeUInt16LE(entries.length,10);end.writeUInt32LE(centralSize,12);end.writeUInt32LE(offset,16);
  const archive=Buffer.concat([...local,...central,end]);verifyNativeZipLayout({archiveBytes:archive,manifest,limits});return archive;
}
