import assert from 'node:assert/strict';
import {deflateRawSync} from 'node:zlib';
import {spawnSync} from 'node:child_process';
import {createHash} from 'node:crypto';
import {verifyNativeZipLayout as verify} from './verify-native-zip-layout.mjs';
import {buildNativeZipReference as build} from './build-native-zip-reference.mjs';
import {crc32,manifestIdentity} from './native-zip-profile.mjs';

const manifest={schema:'sdp.ota-manifest.v2',native_profile:'capawesome.8.10.0.scheduled.v1',app_id:'org.socdepoble.app',bundle_id:'fixture-zip-1',build_seq:19,not_after:'2027-01-01T00:00:00.000Z'};
const identity=manifestIdentity(manifest),identityBytes=Buffer.from(JSON.stringify(identity));
const limits={maxArchiveBytes:1048576,maxUncompressedBytes:262144,maxFileBytes:131072,maxEntries:256,maxCompressionRatio:1000};
const baseEntries=()=>[{name:'index.html',bytes:Buffer.from('<!doctype html><p>fixture</p>')},{name:'sdp-ota-identity.json',bytes:identityBytes}];
/** Independent fixture encoder deliberately exposes header corruption; never used by the producer. */
function raw(entries=baseEntries()) {
  const locals=[],centrals=[],offsets=[];let offset=0,centralSize=0;
  for(const entry of entries){
    const name=Buffer.isBuffer(entry.name)?entry.name:Buffer.from(entry.name),bytes=entry.bytes??Buffer.from('x'),method=entry.method??0;
    const payload=entry.payload??(method===8?deflateRawSync(bytes):bytes),checksum=crc32(bytes);
    const local=Buffer.alloc(30),central=Buffer.alloc(46),lExtra=entry.localExtra??Buffer.alloc(0),cExtra=entry.centralExtra??Buffer.alloc(0),comment=entry.comment??Buffer.alloc(0);
    local.writeUInt32LE(0x04034b50,0);local.writeUInt16LE(20,4);local.writeUInt16LE(method,8);local.writeUInt16LE(33,12);
    local.writeUInt32LE(checksum,14);local.writeUInt32LE(payload.length,18);local.writeUInt32LE(bytes.length,22);local.writeUInt16LE(name.length,26);local.writeUInt16LE(lExtra.length,28);
    central.writeUInt32LE(0x02014b50,0);central.writeUInt16LE(0x0314,4);central.writeUInt16LE(20,6);central.writeUInt16LE(method,10);central.writeUInt16LE(33,14);
    central.writeUInt32LE(checksum,16);central.writeUInt32LE(payload.length,20);central.writeUInt32LE(bytes.length,24);central.writeUInt16LE(name.length,28);central.writeUInt16LE(cExtra.length,30);central.writeUInt16LE(comment.length,32);central.writeUInt32LE((0o100644*65536)>>>0,38);central.writeUInt32LE(offset,42);
    for(const [at,value,size=2]of entry.local??[])(size===2?local.writeUInt16LE.bind(local):local.writeUInt32LE.bind(local))(value,at);
    for(const [at,value,size=2]of entry.central??[])(size===2?central.writeUInt16LE.bind(central):central.writeUInt32LE.bind(central))(value,at);
    offsets.push({local:offset,payload:offset+30+name.length+lExtra.length,central:centralSize});
    locals.push(local,name,lExtra,payload);centrals.push(central,name,cExtra,comment);
    offset+=local.length+name.length+lExtra.length+payload.length;centralSize+=central.length+name.length+cExtra.length+comment.length;
  }
  const end=Buffer.alloc(22);end.writeUInt32LE(0x06054b50,0);end.writeUInt16LE(entries.length,8);end.writeUInt16LE(entries.length,10);end.writeUInt32LE(centralSize,12);end.writeUInt32LE(offset,16);
  for(const entry of offsets)entry.central+=offset;
  return {zip:Buffer.concat([...locals,...centrals,end]),offsets,directory:offset,end:offset+centralSize};
}
const check=(zip,overrides={})=>verify({archiveBytes:zip,manifest,limits,...overrides});
const reject=(zip,code,overrides={})=>assert.throws(()=>check(zip,overrides),e=>typeof e.code==='string'&&e.code.startsWith('ota_zip_')&&(!code||e.code===`ota_zip_${code}`));
const cases=[];const add=(name,run)=>cases.push([name,run]);
const bad=(name,make,code)=>add(name,()=>reject(make(),code));

add('real stored ZIP validates root, identity, inventory and limited receipt',()=>{
  const zip=build({files:[{path:'index.html',bytes:Buffer.from('ok')},{path:'assets/main.js',bytes:Buffer.from('console.log(1)')}],manifest,limits});
  const r=check(zip);assert.equal(r.file_count,3);assert.equal(r.format_profile,'sdp.zip.web.v1');assert.equal(r.archive_sha256,createHash('sha256').update(zip).digest('hex'));assert.deepEqual(r.identity,identity);
  for(const key of ['principal_signature_verified','native_rsa_verified','expiry_checked','native_extractor_certified','authorizes_publish'])assert.equal(r[key],false);
  assert.ok(Object.isFrozen(r)&&Object.isFrozen(r.files)&&Object.isFrozen(r.files[0])&&Object.isFrozen(r.identity));
});
add('real deflated ZIP and nested index coexist with required root index',()=>{
  const entries=baseEntries();entries[0].method=8;entries.push({name:'nested/index.html',bytes:Buffer.from('nested'),method:8},{name:'empty',bytes:Buffer.alloc(0),method:8});
  const r=check(raw(entries).zip);assert.equal(r.file_count,4);assert.equal(r.files[0].method,8);
});
add('reference stored writer is deterministic across input ordering',()=>{
  const files=[{path:'index.html',bytes:Buffer.from('root')},{path:'assets/z.js',bytes:Buffer.from('z')},{path:'assets/a.js',bytes:Buffer.from('a')}];
  assert.deepEqual(build({files,manifest,limits}),build({files:[...files].reverse(),manifest:{...manifest},limits:{...limits}}));
});
add('reference deflated writer roundtrips and checks policy',()=>{
  const zip=build({files:[{path:'index.html',bytes:Buffer.from('root'.repeat(100)),method:8}],manifest,limits});assert.equal(check(zip).files[0].method,8);
});
add('CRC known vector 123456789',()=>assert.equal(crc32(Buffer.from('123456789')),0xcbf43926));
add('Python zipfile reads Node stored/deflate and Node reads Python stored/deflate without extraction',()=>{
  const nodeZips=[0,8].map(method=>build({files:[{path:'index.html',bytes:Buffer.from('<p>interop</p>'),method}],manifest,limits}).toString('base64'));
  const py=`import sys,json,io,zipfile,base64\nx=json.load(sys.stdin)\nfor a in x['archives']:\n z=zipfile.ZipFile(io.BytesIO(base64.b64decode(a))); assert z.testzip() is None; assert z.read('index.html')==b'<p>interop</p>'\nout=[]\nfor method in [zipfile.ZIP_STORED,zipfile.ZIP_DEFLATED]:\n b=io.BytesIO()\n with zipfile.ZipFile(b,'w') as z:\n  for name,data in [('index.html',b'<p>interop</p>'),('sdp-ota-identity.json',json.dumps(x['identity'],separators=(',',':')).encode())]:\n   i=zipfile.ZipInfo(name,(1980,1,1,0,0,0));i.create_system=3;i.create_version=20;i.extract_version=20;i.external_attr=0o100644<<16;i.compress_type=method;z.writestr(i,data)\n out.append(base64.b64encode(b.getvalue()).decode())\nprint(json.dumps({'read_node':len(x['archives']),'archives':out}))`;
  const result=spawnSync('python3',['-c',py],{input:JSON.stringify({archives:nodeZips,identity}),encoding:'utf8',timeout:10000,maxBuffer:1048576});
  assert.equal(result.status,0,result.stderr);const output=JSON.parse(result.stdout);assert.equal(output.read_node,2);for(const b64 of output.archives)assert.equal(check(Buffer.from(b64,'base64')).file_count,2);
});

bad('root index required even when nested index exists',()=>raw([{name:'nested/index.html',bytes:Buffer.from('x')},baseEntries()[1]]).zip,'root_index');
bad('root index must be nonempty',()=>raw([{name:'index.html',bytes:Buffer.alloc(0)},baseEntries()[1]]).zip,'root_index');
bad('root index matching is exact case',()=>raw([{name:'INDEX.HTML',bytes:Buffer.from('x')},baseEntries()[1]]).zip,'root_index');
bad('identity file required',()=>raw([baseEntries()[0]]).zip,'identity_missing');
bad('identity matching is exact case',()=>raw([baseEntries()[0],{name:'SDP-OTA-IDENTITY.JSON',bytes:identityBytes}]).zip,'identity_missing');
for(const [field,value]of Object.entries({schema:'other',app_id:'org.other.app',bundle_id:'other',build_seq:18,not_after:'2026-01-01T00:00:00.000Z'}))bad(`identity binds ${field}`,()=>raw([baseEntries()[0],{name:'sdp-ota-identity.json',bytes:Buffer.from(JSON.stringify({...identity,[field]:value}))}]).zip,'identity_mismatch');
for(const [label,text]of [
  ['extra key',JSON.stringify({...identity,extra:1})],['missing key',JSON.stringify({...identity,schema:undefined})],
  ['duplicate key',JSON.stringify(identity).replace('"build_seq":19','"build_seq":19,"build_seq":19')],
  ['escaped duplicate',JSON.stringify(identity).replace('"build_seq":19','"build_seq":19,"build_\\u0073eq":19')],
  ['prototype key',JSON.stringify(identity).replace('{','{"__proto__":{},')],['array','[]'],['null','null'],['BOM','\ufeff'+JSON.stringify(identity)],
  ['float build',JSON.stringify(identity).replace('"build_seq":19','"build_seq":19.0')],['trailing bytes',JSON.stringify(identity)+'x']
])bad(`identity rejects ${label}`,()=>raw([baseEntries()[0],{name:'sdp-ota-identity.json',bytes:Buffer.from(text)}]).zip);
bad('identity rejects invalid UTF8',()=>raw([baseEntries()[0],{name:'sdp-ota-identity.json',bytes:Buffer.from([255,254])}]).zip,'identity_json');
bad('identity fixed 4096-byte ceiling before parse',()=>raw([baseEntries()[0],{name:'sdp-ota-identity.json',bytes:Buffer.alloc(4097,32)}]).zip,'identity_limit');

for(const name of ['../x','x/../y','/x','C:/x','x\\y','x\0y','x\ny','x//y','x/./y','x/','./x','x/..','a/'.repeat(33)+'x','x'.repeat(256),'x'.repeat(1025),'x.','x ','con','NUL.js','aux/x','COM1.txt','x/Lpt9','x%2fy','x:y','x?y','caf\u00e9.js','cafe\u0301.js'])bad(`unsafe path ${JSON.stringify(name)}`,()=>raw([...baseEntries(),{name,bytes:Buffer.from('x')}]).zip,'path');
bad('invalid UTF8 filename bytes',()=>raw([...baseEntries(),{name:Buffer.from([255]),bytes:Buffer.from('x')}]).zip,'path');
for(const names of [['asset','asset'],['assets/A.js','assets/a.js'],['assets','assets/a.js'],['assets/a.js','assets'],['Assets/a.js','assets/b.js'],['A/B/c.js','A/b/d.js']])bad(`path collision ${names.join(' / ')}`,()=>raw([...baseEntries(),...names.map(name=>({name,bytes:Buffer.from('x')}))]).zip,'path_collision');

for(const mode of [0o120777,0o040755,0o010644,0o020644,0o060644,0o140644,0o100755,0])bad(`non-profile UNIX mode ${mode.toString(8)}`,()=>raw([{...baseEntries()[0],central:[[38,(mode*65536)>>>0,4]]},baseEntries()[1]]).zip,'entry_type');
bad('DOS directory attribute',()=>raw([{...baseEntries()[0],central:[[38,((0o100644*65536)|16)>>>0,4]]},baseEntries()[1]]).zip,'entry_type');
add('DOS regular profile accepted without UNIX mode',()=>check(raw([{...baseEntries()[0],central:[[4,20],[38,32,4]]},baseEntries()[1]]).zip));
bad('DOS host cannot smuggle symlink mode',()=>raw([{...baseEntries()[0],central:[[4,20],[38,(0o120777*65536)>>>0,4]]},baseEntries()[1]]).zip,'entry_type');

for(const [label,overrides]of [
  ['archive',{maxArchiveBytes:32}],['per file',{maxFileBytes:2}],['total',{maxUncompressedBytes:2}],['entries',{maxEntries:1}],
])add(`local ${label} ceiling`,()=>reject(raw().zip,null,{limits:{...limits,...overrides}}));
add('local compression ratio rejects genuinely high ratio',()=>reject(raw([{...baseEntries()[0],bytes:Buffer.alloc(10000),method:8},baseEntries()[1]]).zip,'ratio',{limits:{...limits,maxCompressionRatio:2}}));
for(const value of [undefined,null,{}, {...limits,maxEntries:65535},{...limits,maxArchiveBytes:2147483648},{...limits,maxFileBytes:2147483648},{...limits,maxCompressionRatio:0},{...limits,maxEntries:NaN},{...limits,maxFileBytes:1.5},{...limits,maxUncompressedBytes:Number.MAX_SAFE_INTEGER+1},{...limits,learnedFromManifest:1}])add('invalid/missing local limits '+String(value?.maxEntries),()=>reject(raw().zip,'limits',{limits:value}));
add('manifest limits cannot override local limits',()=>reject(raw().zip,'output_limit',{manifest:{...manifest,maxFileBytes:9999999},limits:{...limits,maxFileBytes:2}}));
bad('lying one-byte declaration bounds 100k deflate bomb before output allocation',()=>raw([{...baseEntries()[0],bytes:Buffer.alloc(100000),method:8,central:[[24,1,4]],local:[[22,1,4]]},baseEntries()[1]]).zip,'inflate_limit');
add('declared 100k file rejected by local ceiling before inflate',()=>reject(raw([{...baseEntries()[0],bytes:Buffer.alloc(100000),method:8},baseEntries()[1]]).zip,'output_limit',{limits:{...limits,maxFileBytes:999}}));
bad('deflate output shorter than claimed',()=>raw([{...baseEntries()[0],method:8,central:[[24,100,4]],local:[[22,100,4]]},baseEntries()[1]]).zip,'inflated_size');
bad('deflate stream invalid',()=>raw([{...baseEntries()[0],method:8,payload:Buffer.from([255,255,255])},baseEntries()[1]]).zip,'deflate');
bad('deflate trailing bytes rejected',()=>raw([{...baseEntries()[0],method:8,payload:Buffer.concat([deflateRawSync(baseEntries()[0].bytes),Buffer.from('x')])},baseEntries()[1]]).zip,'deflate_trailing');
bad('concatenated deflate streams rejected',()=>raw([{...baseEntries()[0],method:8,payload:Buffer.concat([deflateRawSync(baseEntries()[0].bytes),deflateRawSync(Buffer.from('more'))])},baseEntries()[1]]).zip,'deflate_trailing');
bad('deflate truncation rejected',()=>raw([{...baseEntries()[0],method:8,payload:deflateRawSync(baseEntries()[0].bytes).subarray(0,-1)},baseEntries()[1]]).zip,'deflate');
bad('CRC mismatch despite both matching headers',()=>raw([{...baseEntries()[0],central:[[16,0,4]],local:[[14,0,4]]},baseEntries()[1]]).zip,'crc');
bad('stored compressed/uncompressed mismatch',()=>raw([{...baseEntries()[0],central:[[24,1,4]],local:[[22,1,4]]},baseEntries()[1]]).zip,'stored_size');

for(const [label,at,value,size]of [['version',4,21,2],['flags',6,2048,2],['method',8,8,2],['time',10,1,2],['date',12,34,2],['crc',14,0,4],['compressed',18,1,4],['uncompressed',22,1,4],['name length',26,1,2],['extra length',28,1,2]])bad(`local header mismatch ${label}`,()=>raw([{...baseEntries()[0],local:[[at,value,size]]},baseEntries()[1]]).zip,'local_mismatch');
bad('local name mismatch',()=>{const f=raw();f.zip[f.offsets[0].local+30]^=1;return f.zip;},'local_name');
bad('local signature invalid',()=>{const f=raw();f.zip.writeUInt32LE(0,0);return f.zip;},'local_header');
bad('central signature invalid',()=>{const f=raw();f.zip.writeUInt32LE(0,f.directory);return f.zip;},'central_header');
for(const flags of [1,8,16,64,2049,2056,32768])bad(`encrypted/reserved/descriptor flags ${flags}`,()=>raw([{...baseEntries()[0],central:[[8,flags]],local:[[6,flags]]},baseEntries()[1]]).zip,'method_flags');
for(const method of [1,9,12,93,99])bad(`unsupported compression method ${method}`,()=>raw([{...baseEntries()[0],method},baseEntries()[1]]).zip,'method_flags');
for(const [label,central]of [['unknown host',[[4,0x0b14]]],['unknown extraction version',[[6,45]]],['unknown producer version',[[4,0x0315]]]])bad(label,()=>raw([{...baseEntries()[0],central},baseEntries()[1]]).zip,'version');
for(const [label,fields]of [['central extra',{centralExtra:Buffer.from([0,0,0,0])}],['central comment',{comment:Buffer.from('x')}],['local extra',{localExtra:Buffer.from([0,0,0,0])}],['internal attributes',{central:[[36,1]]}]])bad(label,()=>raw([{...baseEntries()[0],...fields},baseEntries()[1]]).zip);
for(const [label,at,size]of [['compressed',20,4],['uncompressed',24,4],['local offset',42,4],['disk',34,2]])bad(`ZIP64 sentinel ${label}`,()=>raw([{...baseEntries()[0],central:[[at,size===4?0xffffffff:65535,size]]},baseEntries()[1]]).zip,'zip64');
bad('per-entry split disk rejected',()=>raw([{...baseEntries()[0],central:[[34,1]]},baseEntries()[1]]).zip,'split');
for(const [label,at,value,size,code]of [['disk',4,1,2,'split'],['directory disk',6,1,2,'split'],['disk count',8,1,2,'split'],['ZIP64 count',10,65535,2,'zip64'],['ZIP64 size',12,0xffffffff,4,'zip64'],['ZIP64 offset',16,0xffffffff,4,'zip64'],['zero count',8,0,2,'split'],['comment',20,1,2,'eocd']])bad(`EOCD ${label}`,()=>{const f=raw();(size===2?f.zip.writeUInt16LE.bind(f.zip):f.zip.writeUInt32LE.bind(f.zip))(value,f.end+at);return f.zip;},code);
bad('EOCD count cannot omit records',()=>{const f=raw();f.zip.writeUInt16LE(1,f.end+8);f.zip.writeUInt16LE(1,f.end+10);return f.zip;},'layout_gap');
bad('EOCD count cannot exceed records',()=>{const f=raw();f.zip.writeUInt16LE(3,f.end+8);f.zip.writeUInt16LE(3,f.end+10);return f.zip;},'bounds');
bad('EOCD directory size mismatch',()=>{const f=raw();f.zip.writeUInt32LE(1,f.end+12);return f.zip;},'directory_bounds');
bad('EOCD directory offset mismatch',()=>{const f=raw();f.zip.writeUInt32LE(1,f.end+16);return f.zip;},'directory_bounds');
bad('overlapping second local record',()=>raw([baseEntries()[0],{...baseEntries()[1],central:[[42,0,4]]}]).zip,'local_offset');
bad('local gap offset rejected',()=>raw([{...baseEntries()[0],central:[[42,1,4]]},baseEntries()[1]]).zip,'local_offset');
bad('prefix bytes rejected',()=>Buffer.concat([Buffer.from('prefix'),raw().zip]),'directory_bounds');
bad('trailing bytes rejected',()=>Buffer.concat([raw().zip,Buffer.from('trailing')]),'eocd');
bad('central directory cannot overlap file payload',()=>{const f=raw();f.zip.writeUInt32LE(1,f.end+16);f.zip.writeUInt32LE(f.end-1,f.end+12);return f.zip;},'central_header');
add('UTF8 flag with ASCII filenames is supported',()=>check(raw([{...baseEntries()[0],central:[[8,2048]],local:[[6,2048]]},baseEntries()[1]]).zip));
bad('prefix rejected even after all offsets are retargeted',()=>{
  const f=raw(),zip=Buffer.concat([Buffer.from('x'),f.zip]);for(const o of f.offsets)zip.writeUInt32LE(o.local+1,o.central+1+42);zip.writeUInt32LE(f.directory+1,f.end+1+16);return zip;
},'local_offset');
bad('gap before central directory rejected with coherent EOCD',()=>{
  const f=raw(),zip=Buffer.concat([f.zip.subarray(0,f.directory),Buffer.from('x'),f.zip.subarray(f.directory)]);zip.writeUInt32LE(f.directory+1,f.end+1+16);return zip;
},'layout_gap');
bad('payload may not cross into central directory',()=>{
  const e=baseEntries();e[0]={...e[0],method:8,central:[[20,100000,4]],local:[[18,100000,4]]};return raw(e).zip;
},'bounds');
for(const length of [0,1,21,22,29,30,45,46])bad(`truncated ZIP ${length}`,()=>raw().zip.subarray(0,length));

add('archive view is copied and subarray bounds respected',()=>{
  const zip=raw().zip,backing=Buffer.concat([Buffer.from('before'),zip,Buffer.from('after')]),view=backing.subarray(6,6+zip.length);assert.equal(check(view).size_bytes,zip.length);
  Object.defineProperty(view,'slice',{value:()=>{throw Error('slice called');}});Object.defineProperty(view,Symbol.iterator,{value:()=>{throw Error('iterator called');}});assert.equal(check(view).file_count,2);
});
add('receipt does not retain mutable byte or metadata references',()=>{
  const zip=raw().zip,m={...manifest},r=check(zip,{manifest:m});zip.fill(0);m.bundle_id='changed';assert.equal(r.identity.bundle_id,'fixture-zip-1');assert.equal(r.file_count,2);
});
add('shared memory rejected',()=>reject(new Uint8Array(new SharedArrayBuffer(100)),'shared_memory'));
add('proxy byte input rejected without traps',()=>{let traps=0;const p=new Proxy(raw().zip,{get(){traps++;throw Error('trap');}});reject(p,'bytes');assert.equal(traps,0);});
for(const bytes of [[],new DataView(new ArrayBuffer(8)),new Uint16Array(8),'zip',{}])add('non-byte array input rejected '+String(bytes?.constructor?.name),()=>reject(bytes,'bytes'));
add('options accessor rejected without invocation',()=>{let calls=0;assert.throws(()=>verify({manifest,limits,get archiveBytes(){calls++;return raw().zip;}}),{code:'ota_zip_options'});assert.equal(calls,0);});
add('manifest data field accessors rejected without invocation',()=>{let calls=0;const m={...manifest};Object.defineProperty(m,'bundle_id',{get(){calls++;return 'fixture-zip-1';}});reject(raw().zip,'manifest',{manifest:m});assert.equal(calls,0);});
add('limits accessors rejected without invocation',()=>{let calls=0;const l={...limits};Object.defineProperty(l,'maxEntries',{get(){calls++;return 256;}});reject(raw().zip,'limits',{limits:l});assert.equal(calls,0);});
add('options proxy rejected without traps',()=>{let calls=0;assert.throws(()=>verify(new Proxy({}, {getPrototypeOf(){calls++;throw Error('trap');}})),{code:'ota_zip_options'});assert.equal(calls,0);});
for(const [key,value]of [['schema','sdp.ota-manifest.v1'],['native_profile','other'],['app_id','org.other.app'],['bundle_id','../x'],['bundle_id','public'],['bundle_id','builtin'],['build_seq',0],['build_seq',1.5],['not_after','2027-01-01T00:00:00Z'],['not_after','2027-02-31T00:00:00.000Z']])add(`manifest snapshot validates ${key}:${value}`,()=>reject(raw().zip,'manifest',{manifest:{...manifest,[key]:value}}));
add('expired identity is only structurally bound and receipt explicitly declines expiry',()=>{const expired={...manifest,not_after:'2020-01-01T00:00:00.000Z'},zip=build({files:[{path:'index.html',bytes:Buffer.from('x')}],manifest:expired,limits});assert.equal(check(zip,{manifest:expired}).expiry_checked,false);});

add('producer refuses user identity instead of overwriting it',()=>assert.throws(()=>build({files:[{path:'index.html',bytes:Buffer.from('x')},{path:'SDP-OTA-IDENTITY.JSON',bytes:Buffer.from('x')}],manifest,limits}),{code:'ota_zip_identity_supplied'}));
add('producer refuses unicode path instead of renaming imports',()=>assert.throws(()=>build({files:[{path:'caf\u00e9.js',bytes:Buffer.from('x')}],manifest,limits}),{code:'ota_zip_path'}));
add('producer refuses array accessor without executing it',()=>{let calls=0;const files=[];Object.defineProperty(files,'0',{get(){calls++;return {};}});assert.throws(()=>build({files,manifest,limits}),{code:'ota_zip_file_record'});assert.equal(calls,0);});
add('producer refuses sparse or custom iterator arrays',()=>{const files=Array(1);assert.throws(()=>build({files,manifest,limits}),{code:'ota_zip_file_record'});const dense=[{path:'index.html',bytes:Buffer.from('x')}];dense[Symbol.iterator]=()=>{throw Error('iterator');};assert.throws(()=>build({files:dense,manifest,limits}),{code:'ota_zip_file_record'});});
add('producer enforces compression ratio ceiling',()=>assert.throws(()=>build({files:[{path:'index.html',bytes:Buffer.alloc(10000),method:8}],manifest,limits:{...limits,maxCompressionRatio:2}}),{code:'ota_zip_ratio'}));
add('bounded deterministic byte mutation probe never leaks unclassified exceptions',()=>{
  const original=raw().zip;let state=474,accepted=0,rejected=0;
  for(let n=0;n<128;n++){state=(Math.imul(state,1664525)+1013904223)>>>0;const offset=state%original.length,zip=Buffer.from(original);zip[offset]^=1<<(n%8);try{const r=check(zip);assert.equal(r.authorizes_publish,false);accepted++;}catch(e){assert.match(e.code??'',/^ota_zip_/);rejected++;}}
  assert.equal(accepted+rejected,128);assert.ok(rejected>100);
});
export {cases};
