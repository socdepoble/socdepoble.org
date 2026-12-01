import assert from 'node:assert/strict';
import { createHash,createPrivateKey,createPublicKey,createECDH,generateKeyPairSync,sign,constants,webcrypto } from 'node:crypto';
import { canonicalJson,verifyManifest } from './ota-manifest.mjs';
import { NATIVE_SCHEMA,NATIVE_PROFILE,nativeSigningBytes,nativeSignatureBytes,verifyNativeManifest,verifyNativeIdentity,
 createNativeState,restoreNativeState,planNativeDownload,nativeDownloadCompleted,planNativeSchedule,commitNativeSchedule,observeNativeLaunch,reconcileNativeReady,completeNativeHealth,selectNativeManifestProfile,verifySelectedNativeManifest } from './ota-capawesome.mjs';
const now=Date.parse('2026-12-01T00:00:00.000Z'),archive=Buffer.from('test-only opaque archive octets; ZIP extraction not exercised');
const rsa=generateKeyPairSync('rsa',{modulusLength:2048}),rsaPin=createHash('sha256').update(rsa.publicKey.export({format:'der',type:'spki'})).digest('hex');
function ed(seed){const key=createPrivateKey({key:Buffer.from('302e020100300506032b657004220420'+seed,'hex'),format:'der',type:'pkcs8'});return {privateKey:key,raw:createPublicKey(key).export({format:'jwk'}).x};}
function ec(n){const d=Buffer.alloc(32);d[31]=n;const e=createECDH('prime256v1');e.setPrivateKey(d);const raw=e.getPublicKey(null,'uncompressed');return {privateKey:createPrivateKey({format:'jwk',key:{kty:'EC',crv:'P-256',d:d.toString('base64url'),x:raw.subarray(1,33).toString('base64url'),y:raw.subarray(33).toString('base64url')}}),raw:raw.toString('base64url')};}
const keys={ed25519:[ed('9d61b19deffd5a60ba844af492ec2cc44449c5697b326919703bac031cae7f60'),ed('4ccd089b28ff96da9db6c346ec114e0f5b8a319f35aba624da8cf6ed4fb8a6fb')],'ecdsa-p256-sha256':[ec(1),ec(2)]};
const trust=()=>({keys:Object.entries(keys).flatMap(([alg,list])=>list.map((key,i)=>({key_id:alg+'-'+i,alg,public_key:key.raw,status:'active',channels:['alpha','prod'],notBeforeMs:now-86400000,notAfterMs:now+86400000}))),revokedKeyIds:[]});
const policy=(p={})=>({expectedSchema:NATIVE_SCHEMA,nativeProfile:NATIVE_PROFILE,expectedAlg:'ed25519',nativeKeySpkiSha256:rsaPin,nativeRsaSignatureBytes:256,
 nativeBuild:32,nativeVersion:'1.2.29',highestBuildSeq:0,nowMs:now,maxBundleBytes:1048576,allowedOrigins:['https://socdepoble.org'],channel:'alpha',...p});
function manifest(changes={}){return {schema:NATIVE_SCHEMA,native_profile:NATIVE_PROFILE,app_id:'org.socdepoble.app',resource_type:'dist-natiu-web',bundle_id:'release-1',bundle_url:'https://socdepoble.org/ota/release-1.zip',alg:'ed25519',key_id:'ed25519-0',build_seq:1,version:'1.2.29',min_native_build:32,max_native_build:32,min_native_version:'1.2.29',max_native_version:'1.2.29',bundle_sha256:createHash('sha256').update(archive).digest('hex'),size_bytes:archive.length,released_at:new Date(now-1000).toISOString(),not_after:new Date(now+3600000).toISOString(),channel:'alpha',rollback_to:'builtin',native_sig_rsa_sha256:sign('sha256',archive,{key:rsa.privateKey,padding:constants.RSA_PKCS1_PADDING}).toString('base64'),native_key_spki_sha256:rsaPin,...changes};}
function wire(changes={},i=0){const m=manifest(changes),key=keys[m.alg]?.[i]??keys.ed25519[0];m.signature=sign(m.alg==='ed25519'?null:'sha256',nativeSigningBytes(m),m.alg==='ed25519'?key.privateKey:{key:key.privateKey,dsaEncoding:'ieee-p1363'}).toString('base64url');return canonicalJson(m);}
const accepted=(changes={},p={},t=trust(),i=0)=>verifyNativeManifest(wire(changes,i),policy(p),t,{subtle:webcrypto.subtle});
const identity=m=>({schema:'sdp.ota-bundle-identity.v1',app_id:m.app_id,bundle_id:m.bundle_id,build_seq:m.build_seq,not_after:m.not_after});
const reject=(fn,code)=>assert.rejects(fn,{code:'ota_ca_'+code});
const throws=(fn,code)=>assert.throws(fn,{code:'ota_ca_'+code});
async function scheduled(alg='ed25519'){
 const m=await accepted({alg,key_id:alg+'-0'},{expectedAlg:alg});const download=planNativeDownload(createNativeState(),m,'launch-old',now);const downloaded=nativeDownloadCompleted(download.state,m.bundle_id),plan=planNativeSchedule(downloaded,'launch-old');return {m,download,downloaded,plan,state:plan.state};
}
async function booting(alg='ed25519'){
 const f=await scheduled(alg),auth=await verifyNativeManifest(canonicalJson(f.m),policy({expectedAlg:alg,highestBuildSeq:1,allowCurrentSequence:true,expectedCurrentBundleId:f.m.bundle_id,nowMs:now+60000}),trust(),{subtle:webcrypto.subtle});
 const observed=observeNativeLaunch(f.state,{bundleId:f.m.bundle_id},identity(f.m),'launch-new',auth,now+60000);return {...f,auth,boot:observed.state};
}

export const capawesomeCases=[
 ['v2 Ed25519 signs native RSA signature and key pin',async()=>{const m=await accepted();assert.equal(m.schema,NATIVE_SCHEMA);assert.equal(m.rollback_to,'builtin');assert.equal(nativeSignatureBytes(m.native_sig_rsa_sha256,256).length,256);}],
 ['v2 P256 main signature remains separate from native RSA signature',async()=>{const m=await accepted({alg:'ecdsa-p256-sha256',key_id:'ecdsa-p256-sha256-0'},{expectedAlg:'ecdsa-p256-sha256'});assert.equal(Buffer.from(m.signature,'base64url').length,64);assert.equal(Buffer.from(m.native_sig_rsa_sha256,'base64').length,256);}],
 ['v1 reader rejects new v2 fields without mutating v1 wire',async()=>{await assert.rejects(()=>verifyManifest(wire(),{},{}),{code:'ota_fields'});}],
 ['v2 requires local expectedSchema pin',()=>reject(()=>accepted({}, {expectedSchema:'sdp.ota-manifest.v1'}),'policy')],
 ['v2 unknown algorithm stays fail closed',async()=>{const m=manifest({alg:'future-v9',key_id:'ed25519-0'});m.signature='A'.repeat(86);await reject(()=>verifyNativeManifest(canonicalJson(m),policy({expectedAlg:'future-v9'}),trust()),'algorithm_unknown');}],
 ['native rollback target must be builtin',()=>reject(()=>accepted({rollback_to:'previous-release'}),'profile')],
 ['reserved native public bundle ID rejected',()=>reject(()=>accepted({bundle_id:'public'}),'bundle_reserved')],
 ['RSA pin must match reviewed signed-binary policy',()=>reject(()=>accepted({}, {nativeKeySpkiSha256:'0'.repeat(64)}),'native_key_pin')],
 ['native RSA signature is mandatory not a transport header',async()=>{const m=JSON.parse(wire());delete m.native_sig_rsa_sha256;await reject(()=>verifyNativeManifest(canonicalJson(m),policy(),trust()),'fields');}],
 ['altered RSA signature invalidates the main signed manifest',async()=>{const m=JSON.parse(wire()),b=Buffer.from(m.native_sig_rsa_sha256,'base64');b[0]^=1;m.native_sig_rsa_sha256=b.toString('base64');await reject(()=>verifyNativeManifest(canonicalJson(m),policy(),trust(),{subtle:webcrypto.subtle}),'signature_invalid');}],
 ['RSA signature base64 padding must be canonical',()=>reject(()=>accepted({native_sig_rsa_sha256:manifest().native_sig_rsa_sha256.replace(/=+$/,'')}),'native_signature_encoding')],
 ['manifest domain v1 cannot authorize v2 body',async()=>{const m=manifest();const b=new TextEncoder().encode('sdp.ota-manifest.v1\n'+canonicalJson(m));m.signature=sign(null,b,keys.ed25519[0].privateKey).toString('base64url');await reject(()=>verifyNativeManifest(canonicalJson(m),policy(),trust(),{subtle:webcrypto.subtle}),'signature_invalid');}],
 ['duplicate JSON keys rejected',()=>reject(()=>verifyNativeManifest(wire().replace('{','{"schema":"sdp.ota-manifest.v2",'),policy(),trust()),'wire_canonical')],
 ['expired release rejected before native download',()=>reject(()=>accepted({}, {nowMs:now+3600000}),'release_policy')],
 ['size metadata ceiling enforced without claiming JS byte visibility',()=>reject(()=>accepted({}, {maxBundleBytes:1}),'size')],
 ['invalid digest format rejected',()=>reject(()=>accepted({bundle_sha256:'not-a-digest'}),'metadata')],
 ['wrong native build and channel rejected',async()=>{await reject(()=>accepted({}, {nativeBuild:31}),'native_incompatible');await reject(()=>accepted({}, {channel:'prod'}),'channel');}],
 ...['ed25519','ecdsa-p256-sha256'].map(alg=>[alg+' rotation and revocation remain effective',async()=>{const change={alg,key_id:alg+'-1'},p={expectedAlg:alg},t=trust();assert.equal((await accepted(change,p,t,1)).key_id,change.key_id);t.revokedKeyIds=[change.key_id];await reject(()=>accepted(change,p,t,1),'key_revoked');}]),
 ['replay equal sequence rejected for new download',()=>reject(()=>accepted({}, {highestBuildSeq:1}),'downgrade')],
 ['current-sequence permission requires exact local bundle ID',()=>reject(()=>accepted({}, {highestBuildSeq:1,allowCurrentSequence:true,expectedCurrentBundleId:'another'}),'current_binding')],
 ['identity file requires exact executing bundle ID/seq/expiry/app',async()=>{const m=await accepted();assert.equal(verifyNativeIdentity(identity(m),m,now),true);for(const field of ['app_id','bundle_id','build_seq','not_after']){const i=identity(m);i[field]='wrong';throws(()=>verifyNativeIdentity(i,m,now),'identity');}}],
 ['download options forward exactly the signed native RSA signature',async()=>{const f=await scheduled();assert.equal(f.download.downloadBundle.signature,f.m.native_sig_rsa_sha256);assert.equal(f.download.downloadBundle.artifactType,'zip');assert.equal('checksum'in f.download.downloadBundle,false);assert.equal(f.download.state.phase,'downloading');}],
 ['native download completion does not fabricate a verifyBundle receipt',async()=>{const f=await scheduled();assert.equal(f.downloaded.phase,'downloaded');throws(()=>nativeDownloadCompleted(f.download.state,'other'),'download_result');assert.equal(f.downloaded.highWater,0);}],
 ['scheduled phase reserves high-water without arming a boot deadline',async()=>{const f=await scheduled();assert.equal(f.state.phase,'scheduled');assert.equal(f.state.highWater,1);assert.equal('deadlineMs'in f.state,false);assert.equal(f.state.bootLaunch,null);}],
 ['persist schedule intent before calling setNextBundle',async()=>{const f=await scheduled(),calls=[];await commitNativeSchedule(f.plan,{persist:async s=>calls.push(['persist',s.phase,s.highWater]),native:{setNextBundle:async o=>calls.push(['setNext',o.bundleId])}});assert.deepEqual(calls,[['persist','scheduled',1],['setNext','release-1']]);}],
 ['failed persistence never calls native scheduling',async()=>{const f=await scheduled();let nativeCalls=0;await assert.rejects(()=>commitNativeSchedule(f.plan,{persist:async()=>{throw Error('disk');},native:{setNextBundle:async()=>nativeCalls++}}));assert.equal(nativeCalls,0);}],
 ['ambiguous scheduling failure does not reduce persisted high-water',async()=>{const f=await scheduled();let durable;await assert.rejects(()=>commitNativeSchedule(f.plan,{persist:async s=>{durable=s;},native:{setNextBundle:async()=>{throw Error('bridge');}}}));assert.equal(durable.phase,'scheduled');assert.equal(durable.highWater,1);}],
 ['scheduled first launch can occur long after scheduling',async()=>{const f=await booting();assert.equal(f.boot.phase,'booting');assert.equal(f.boot.bootLaunch,'launch-new');assert.equal(f.boot.highWater,1);}],
 ['same process cannot pretend setNextBundle already booted',async()=>{const f=await booting();throws(()=>observeNativeLaunch(f.state,{bundleId:f.m.bundle_id},identity(f.m),'launch-old',f.auth,now+60000),'not_next_launch');}],
 ['restored scheduled state waits for actual native current ID',async()=>{const f=await booting(),restored=restoreNativeState(f.state);assert.equal(restored.phase,'scheduled');const result=observeNativeLaunch(restored,{bundleId:f.m.bundle_id},identity(f.m),'launch-new',f.auth,now+60000);assert.equal(result.state.phase,'booting');}],
 ['unconfirmed process restart never re-arms candidate as staged',async()=>{const f=await booting();const result=observeNativeLaunch(restoreNativeState(f.boot),{bundleId:f.m.bundle_id},identity(f.m),'launch-crashed',f.auth,now+60000);assert.equal(result.resetAndReloadBuiltin,true);assert.equal(result.state.phase,'recovery_required');assert.equal(result.state.highWater,1);}],
 ['recovery can observe builtin on a subsequent cold launch',async()=>{const f=await booting();const recovery=observeNativeLaunch(restoreNativeState(f.boot),{bundleId:f.m.bundle_id},identity(f.m),'launch-crashed',f.auth,now+60000);const result=observeNativeLaunch(recovery.state,{bundleId:null},null,'launch-builtin',null,now+60001);assert.equal(result.state.phase,'booting');assert.equal(result.state.expectedCurrentId,null);}],
 ['foreign or older native bundle cannot be declared healthy',async()=>{const f=await booting();const result=observeNativeLaunch(f.state,{bundleId:'release-old'},identity(f.m),'launch-new',f.auth,now+60000);assert.equal(result.resetAndReloadBuiltin,true);assert.equal(result.state.lastOutcome,'native_bundle_mismatch');}],
 ['bundle identity mismatch requests builtin recovery before ready',async()=>{const f=await booting();const result=observeNativeLaunch(f.state,{bundleId:f.m.bundle_id},{...identity(f.m),build_seq:0},'launch-new',f.auth,now+60000);assert.equal(result.state.lastOutcome,'identity_mismatch');}],
 ['stale boot authorization cannot bypass current trust recheck',async()=>{const f=await booting();const result=observeNativeLaunch(f.state,{bundleId:f.m.bundle_id},identity(f.m),'launch-new',f.m,now+60000);assert.equal(result.state.lastOutcome,'boot_unauthorized');}],
 ['health pipeline inspects current before/after health and calls ready last',async()=>{const f=await booting(),calls=[];const result=await completeNativeHealth({state:f.boot,launchId:'launch-new',persist:async s=>calls.push('persist:'+s.phase),checkHealth:async()=>{calls.push('health');return true;},native:{getCurrentBundle:async()=>{calls.push('getCurrent');return {bundleId:'release-1'};},ready:async()=>{calls.push('ready');return {currentBundleId:'release-1',previousBundleId:null,rollback:false};}}});assert.deepEqual(calls,['persist:booting','getCurrent','health','getCurrent','ready','persist:active']);assert.equal(result.state.active.bundle_id,'release-1');}],
 ['failed health never calls ready and requests native reset/reload',async()=>{const f=await booting(),calls=[];const result=await completeNativeHealth({state:f.boot,launchId:'launch-new',persist:async()=>{},checkHealth:async()=>false,native:{getCurrentBundle:async()=>({bundleId:'release-1'}),ready:async()=>calls.push('WRONGready'),reset:async()=>calls.push('reset'),reload:async()=>calls.push('reload')}});assert.deepEqual(calls,['reset','reload']);assert.equal(result.state.highWater,1);}],
 ['native timeout during health prevents ready observation side effect',async()=>{const f=await booting(),calls=[];let n=0;const result=await completeNativeHealth({state:f.boot,launchId:'launch-new',persist:async()=>{},checkHealth:async()=>true,native:{getCurrentBundle:async()=>({bundleId:n++===0?'release-1':null}),ready:async()=>calls.push('WRONGready'),reset:async()=>calls.push('reset'),reload:async()=>calls.push('reload')}});assert.deepEqual(calls,['reset','reload']);assert.equal(result.state.lastOutcome,'native_changed_during_health');}],
 ['native rollback racing ready result wins over JS pending candidate',async()=>{const f=await booting();const result=reconcileNativeReady(f.boot,{currentBundleId:null,previousBundleId:'release-1',rollback:true},'launch-new');assert.equal(result.state.active,null);assert.equal(result.state.lastOutcome,'native_rollback');assert.equal(result.state.highWater,1);}],
 ['ready result with a different current/previous ID does not activate',async()=>{const f=await booting();for(const result of [{currentBundleId:'old',previousBundleId:null,rollback:false},{currentBundleId:'release-1',previousBundleId:'unexpected',rollback:false},{currentBundleId:'release-1',previousBundleId:null,rollback:true}]){assert.equal(reconcileNativeReady(f.boot,result,'launch-new').resetAndReloadBuiltin,true);}}],
 ['builtin rollback with foreign previous ID cannot masquerade as our failure',async()=>{const f=await booting();const result=reconcileNativeReady(f.boot,{currentBundleId:null,previousBundleId:'foreign',rollback:true},'launch-new');assert.equal(result.resetAndReloadBuiltin,true);}],
 ['P256 scheduled boot has the same healthy reconciliation semantics',async()=>{const f=await booting('ecdsa-p256-sha256');assert.equal(reconcileNativeReady(f.boot,{currentBundleId:'release-1',previousBundleId:null,rollback:false},'launch-new').state.lastOutcome,'native_confirmed');}],
 ['forged serialized state and malformed pending snapshot rejected',async()=>{const f=await booting();throws(()=>nativeDownloadCompleted({...f.download.state},'release-1'),'state_untrusted');for(const corrupt of [{...f.boot,extra:true},{...f.boot,highWater:0},{...f.boot,bootLaunch:null}])throws(()=>restoreNativeState(corrupt),'state');}],
 ['post-rollback equal native sequence remains rejected globally',async()=>{const f=await booting(),r=reconcileNativeReady(f.boot,{currentBundleId:null,previousBundleId:'release-1',rollback:true},'launch-new');await reject(()=>accepted({}, {highestBuildSeq:r.state.highWater}),'downgrade');}],
 ['native selection pins schema/RSA generation and prefers local Ed',async()=>{
  const endpoints={ed25519:{alpha:'https://socdepoble.org/ota/v2/rsa-a/alpha/ed.json',prod:'https://socdepoble.org/ota/v2/rsa-a/prod/ed.json'},'ecdsa-p256-sha256':{alpha:'https://socdepoble.org/ota/v2/rsa-a/alpha/p256.json',prod:'https://socdepoble.org/ota/v2/rsa-a/prod/p256.json'}};
  const selection=await selectNativeManifestProfile({expectedSchema:NATIVE_SCHEMA,nativeProfile:NATIVE_PROFILE,nativeKeySpkiSha256:rsaPin,channel:'alpha',endpoints},{subtle:webcrypto.subtle});assert.equal(selection.alg,'ed25519');assert.equal(selection.expectedSchema,NATIVE_SCHEMA);
  assert.equal((await verifySelectedNativeManifest(wire(),selection,policy(),trust(),{subtle:webcrypto.subtle})).schema,NATIVE_SCHEMA);
  await reject(()=>verifySelectedNativeManifest(wire(),{...selection},policy(),trust(),{subtle:webcrypto.subtle}),'profile_selection');
 }],
 ['native baseline selection accepts P256 only on local Ed unsupported probe',async()=>{
  const endpoints={ed25519:{alpha:'https://socdepoble.org/ota/v2/alpha/ed.json',prod:'https://socdepoble.org/ota/v2/prod/ed.json'},'ecdsa-p256-sha256':{alpha:'https://socdepoble.org/ota/v2/alpha/p.json',prod:'https://socdepoble.org/ota/v2/prod/p.json'}};
  const subtle={importKey:async(...args)=>{if(args[2].name==='Ed25519')throw Object.assign(new Error('unsupported'),{name:'NotSupportedError'});return webcrypto.subtle.importKey(...args);},verify:webcrypto.subtle.verify.bind(webcrypto.subtle),digest:webcrypto.subtle.digest.bind(webcrypto.subtle)};
  const selection=await selectNativeManifestProfile({expectedSchema:NATIVE_SCHEMA,nativeProfile:NATIVE_PROFILE,nativeKeySpkiSha256:rsaPin,channel:'alpha',endpoints},{subtle});assert.equal(selection.alg,'ecdsa-p256-sha256');
  const m=await verifySelectedNativeManifest(wire({alg:'ecdsa-p256-sha256',key_id:'ecdsa-p256-sha256-0'}),selection,policy(),trust(),{subtle});assert.equal(m.alg,selection.alg);
 }],
 ...['ed25519','ecdsa-p256-sha256'].map(alg=>[alg+' revocation after scheduling prevents boot authorization',async()=>{const f=await scheduled(alg),t=trust();t.revokedKeyIds=[f.m.key_id];await reject(()=>verifyNativeManifest(canonicalJson(f.m),policy({expectedAlg:alg,highestBuildSeq:1,allowCurrentSequence:true,expectedCurrentBundleId:f.m.bundle_id,nowMs:now+60000}),t,{subtle:webcrypto.subtle}),'key_revoked');assert.equal(observeNativeLaunch(f.state,{bundleId:f.m.bundle_id},identity(f.m),'launch-new',f.m,now+60000).resetAndReloadBuiltin,true);}]),
 ['forged/restored schedule plans cannot re-arm a consumed next pointer',async()=>{const f=await scheduled(),deps={persist:async()=>{},native:{setNextBundle:async()=>{}}};await reject(()=>commitNativeSchedule({...f.plan},deps),'schedule_plan');await commitNativeSchedule(f.plan,deps);await reject(()=>commitNativeSchedule(f.plan,deps),'schedule_plan');}],
 ['health pipeline cannot call ready twice from the same boot state',async()=>{const f=await booting(),args={state:f.boot,launchId:'launch-new',persist:async()=>{},checkHealth:async()=>true,native:{getCurrentBundle:async()=>({bundleId:'release-1'}),ready:async()=>({currentBundleId:'release-1',previousBundleId:null,rollback:false})}};await completeNativeHealth(args);await reject(()=>completeNativeHealth(args),'health_already_started');}],
 ['schedule callback cannot replace pinned intent during persistence await',async()=>{const f=await scheduled(),seen=[];await commitNativeSchedule(f.plan,{persist:async()=>{assert.equal(Reflect.set(f.plan,'setNextBundle',{bundleId:'foreign'}),false);assert.equal(Reflect.set(f.plan.setNextBundle,'bundleId','foreign'),false);assert.equal(Reflect.set(f.plan,'state',createNativeState()),false);},native:{setNextBundle:async intent=>{seen.push(intent.bundleId);assert.ok(Object.isFrozen(intent));}}});assert.deepEqual(seen,['release-1']);}],
 ['unexpected builtin after candidate health is recovery, never builtin healthy',async()=>{const f=await booting(),r=reconcileNativeReady(f.boot,{currentBundleId:null,previousBundleId:null,rollback:false},'launch-new');assert.equal(r.resetAndReloadBuiltin,true);assert.equal(r.state.phase,'recovery_required');assert.equal(r.state.lastOutcome,'ready_builtin_mismatch');assert.equal(r.state.highWater,1);}],
 ['builtin health reconciles both native IDs and rollback flag',async()=>{const initial=createNativeState(),observed=observeNativeLaunch(initial,{bundleId:null},null,'launch-builtin',null,now);const good=reconcileNativeReady(observed.state,{currentBundleId:null,previousBundleId:null,rollback:false},'launch-builtin');assert.equal(good.state.lastOutcome,'builtin_healthy');const bad=reconcileNativeReady(observed.state,{currentBundleId:null,previousBundleId:'foreign',rollback:false},'launch-builtin');assert.equal(bad.resetAndReloadBuiltin,true);assert.equal(bad.state.lastOutcome,'builtin_previous_mismatch');}],
 ['native rollback racing ready requires fresh builtin health after reload',async()=>{const f=await booting(),r=reconcileNativeReady(f.boot,{currentBundleId:null,previousBundleId:'release-1',rollback:true},'launch-new');assert.equal(r.resetAndReloadBuiltin,true);assert.equal(r.state.phase,'recovery_required');assert.equal(r.state.lastOutcome,'native_rollback');const b=observeNativeLaunch(r.state,{bundleId:null},null,'launch-builtin',null,now+60001);const settled=reconcileNativeReady(b.state,{currentBundleId:null,previousBundleId:null,rollback:false},'launch-builtin');assert.equal(settled.state.lastOutcome,'builtin_healthy');assert.equal(settled.state.highWater,1);}],
 ['health exceptions persist recovery then reset/reload without ready',async()=>{const f=await booting(),calls=[];const result=await completeNativeHealth({state:f.boot,launchId:'launch-new',persist:async s=>calls.push('persist:'+s.phase),checkHealth:async()=>{throw Error('critical health failed');},native:{getCurrentBundle:async()=>({bundleId:'release-1'}),ready:async()=>calls.push('WRONGready'),reset:async()=>calls.push('reset'),reload:async()=>calls.push('reload')}});assert.deepEqual(calls,['persist:booting','persist:recovery_required','reset','reload']);assert.equal(result.state.lastOutcome,'health_exception');}],
 ['RSA2048/3072/4096 signature encodings allow exactly required standard padding',()=>{for(const bytes of [256,384,512]){const value=Buffer.alloc(bytes,1).toString('base64');assert.equal(nativeSignatureBytes(value,bytes).length,bytes);assert.equal(value.endsWith('=='),bytes===256);assert.equal(value.endsWith('='),bytes!==384);if(bytes===384)throws(()=>nativeSignatureBytes(value+'=',bytes),'native_signature_encoding');}}],
];


// v3.1 registry regressions use genuine outer signatures for BOTH local profiles.
const malformedNativeTrust=[
 ['null registry',()=>null],
 ['array registry',()=>[]],
 ['missing keys',t=>{delete t.keys;return t;}],
 ['keys object',t=>{t.keys={};return t;}],
 ['null key after selected',t=>{t.keys.push(null);return t;}],
 ['null key before selected',t=>{t.keys.unshift(null);return t;}],
 ['invalid unrelated key ID',t=>{t.keys[3].key_id='bad key id';return t;}],
 ['duplicate key ID',t=>{t.keys[3].key_id=t.keys[0].key_id;return t;}],
 ['unknown unrelated algorithm',t=>{t.keys[3].alg='future-alg';return t;}],
 ['unknown unrelated status',t=>{t.keys[3].status='maybe-active';return t;}],
 ['channels substring', (t,k)=>{k.channels='not-prod';return t;}],
 ['channels array-like object',(t,k)=>{k.channels={0:'prod',length:1};return t;}],
 ['empty channels',(t,k)=>{k.channels=[];return t;}],
 ['duplicate channels',(t,k)=>{k.channels=['prod','prod'];return t;}],
 ['unknown channel',(t,k)=>{k.channels=['prod','future-channel'];return t;}],
 ['wrong channel element type',(t,k)=>{k.channels=['prod',null];return t;}],
 ['invalid unrelated channels',t=>{t.keys[3].channels='prod';return t;}],
 ['negative key date',(t,k)=>{k.notBeforeMs=-1;return t;}],
 ['string key date',(t,k)=>{k.notAfterMs=String(now+1);return t;}],
 ['fractional unrelated date',t=>{t.keys[3].notAfterMs=now+0.5;return t;}],
 ['reversed unrelated interval',t=>{t.keys[3].notBeforeMs=now+2;t.keys[3].notAfterMs=now+1;return t;}],
 ['missing revocation list',t=>{delete t.revokedKeyIds;return t;}],
 ['revocation list string',t=>{t.revokedKeyIds='ed25519-0';return t;}],
 ['revocation list object member',(t,k)=>{t.revokedKeyIds=[{key_id:k.key_id}];return t;}],
 ['revocation list invalid ID',t=>{t.revokedKeyIds=['bad key id'];return t;}],
 ['duplicate revocation tombstone',t=>{t.revokedKeyIds=['retired-old','retired-old'];return t;}],
 ['numeric public key',(t,k)=>{k.public_key=42;return t;}],
 ['padded public key',(t,k)=>{k.public_key+='=';return t;}],
 ['truncated public key',(t,k)=>{k.public_key=k.public_key.slice(1);return t;}],
 ['wrong unrelated public key length',t=>{t.keys[3].public_key='AA';return t;}],
 ['wrong unrelated P256 point prefix',t=>{const b=Buffer.from(t.keys[3].public_key,'base64url');b[0]=3;t.keys[3].public_key=b.toString('base64url');return t;}],
 ['noncanonical Ed public key pad bits',t=>{const k=t.keys[0],alphabet='ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789-_',last=alphabet.indexOf(k.public_key.at(-1));k.public_key=k.public_key.slice(0,-1)+alphabet[last|1];return t;}],
];
for(const alg of ['ed25519','ecdsa-p256-sha256']){
 for(const [name,mutate]of malformedNativeTrust)capawesomeCases.push([alg+' rejects malformed whole trust: '+name,async()=>{
  const t=trust(),k=t.keys.find(key=>key.key_id===alg+'-0'),bad=mutate(t,k);
  await reject(()=>accepted({alg,key_id:k.key_id,channel:'prod'},{expectedAlg:alg,channel:'prod'},bad),'trust');
 }]);
 capawesomeCases.push([alg+' registry allows tombstones, inactive unselected keys, and local metadata',async()=>{
  const t=trust();t.revokedKeyIds=['retired-old'];t.keys.forEach(key=>{if(key.key_id!==alg+'-0')key.status=key.key_id.endsWith('0')?'retired':'revoked';});t.note='reviewed native local metadata';
  assert.equal((await accepted({alg,key_id:alg+'-0',channel:'prod'},{expectedAlg:alg,channel:'prod'},t)).alg,alg);
 }]);
 capawesomeCases.push([alg+' inactive selected key fails closed',async()=>{
  for(const status of ['retired','revoked']){const t=trust();t.keys.find(key=>key.key_id===alg+'-0').status=status;await reject(()=>accepted({alg,key_id:alg+'-0'},{expectedAlg:alg},t),'key_untrusted');}
 }]);
 capawesomeCases.push([alg+' exact key validity endpoints include release and verification time',async()=>{
  const t=trust(),k=t.keys.find(key=>key.key_id===alg+'-0');k.notBeforeMs=now;k.notAfterMs=now;
  assert.equal((await accepted({alg,key_id:k.key_id,released_at:new Date(now).toISOString()},{expectedAlg:alg},t)).alg,alg);
  k.notBeforeMs=now-2000;k.notAfterMs=now-1;await reject(()=>accepted({alg,key_id:k.key_id},{expectedAlg:alg},t),'key_untrusted');
  k.notBeforeMs=now+1;k.notAfterMs=now+2000;await reject(()=>accepted({alg,key_id:k.key_id},{expectedAlg:alg},t),'key_untrusted');
  k.notBeforeMs=now-500;k.notAfterMs=now+2000;await reject(()=>accepted({alg,key_id:k.key_id},{expectedAlg:alg},t),'key_untrusted');
 }]);
 capawesomeCases.push([alg+' trust snapshot cannot change during asynchronous crypto',async()=>{
  const t=trust(),expected=alg+'-0';let imports=0;
  const subtle={importKey:async(...args)=>{imports++;t.keys=[];t.revokedKeyIds=[expected];return webcrypto.subtle.importKey(...args);},verify:webcrypto.subtle.verify.bind(webcrypto.subtle)};
  const m=await verifyNativeManifest(wire({alg,key_id:expected}),policy({expectedAlg:alg}),t,{subtle});assert.equal(m.key_id,expected);assert.equal(imports,1);
 }]);
}


async function secondBoot(alg='ed25519'){
 const a=await booting(alg),active=reconcileNativeReady(a.boot,{currentBundleId:a.m.bundle_id,previousBundleId:null,rollback:false},'launch-new').state;
 const m=await accepted({alg,key_id:alg+'-0',bundle_id:'release-2',build_seq:2},{expectedAlg:alg,highestBuildSeq:1}),d=planNativeDownload(active,m,'launch-A',now),scheduledState=planNativeSchedule(nativeDownloadCompleted(d.state,m.bundle_id),'launch-A').state;
 const auth=await verifyNativeManifest(canonicalJson(m),policy({expectedAlg:alg,highestBuildSeq:2,allowCurrentSequence:true,expectedCurrentBundleId:m.bundle_id,nowMs:now+60000}),trust(),{subtle:webcrypto.subtle});
 return {a,active,m,state:observeNativeLaunch(scheduledState,{bundleId:m.bundle_id},identity(m),'launch-B',auth,now+60000).state};
}
for(const alg of ['ed25519','ecdsa-p256-sha256']){
 for(const throwsHealth of [false,true])capawesomeCases.push([alg+' A healthy then B health '+(throwsHealth?'exception':'false')+' recovers builtin in one reset preserving previous A',async()=>{
  const f=await secondBoot(alg);let current=f.m.bundle_id,previous=f.a.m.bundle_id,next=current,resets=0,readies=0;
  const native={getCurrentBundle:async()=>({bundleId:current}),ready:async()=>{readies++;const r={currentBundleId:current,previousBundleId:previous,rollback:false};previous=current;return r;},reset:async()=>{resets++;next=null;},reload:async()=>{current=next;}};
  const recovered=await completeNativeHealth({state:f.state,launchId:'launch-B',native,persist:async()=>{},checkHealth:async()=>{if(throwsHealth)throw Error('health');return false;}});
  assert.equal(recovered.state.active,null);assert.equal(recovered.state.nativePreviousId,f.a.m.bundle_id);assert.equal(resets,1);assert.equal(readies,0);
  const observed=observeNativeLaunch(restoreNativeState(recovered.state),{bundleId:current},null,'launch-builtin',null,now+60001);
  assert.equal(observed.state.expectedPreviousId,f.a.m.bundle_id);
  const good=await completeNativeHealth({state:restoreNativeState(observed.state),launchId:'launch-builtin',native,persist:async()=>{},checkHealth:async()=>true});
  assert.equal(good.state.lastOutcome,'builtin_healthy');assert.equal(good.resetAndReloadBuiltin,false);assert.equal(good.state.nativePreviousId,null);assert.equal(good.state.highWater,2);assert.equal(resets,1);assert.equal(readies,1);
 }]);
 capawesomeCases.push([alg+' rejected ready result still advances native previous evidence before builtin recovery',async()=>{
  const f=await secondBoot(alg),bad=reconcileNativeReady(f.state,{currentBundleId:f.m.bundle_id,previousBundleId:'foreign',rollback:false},'launch-B');
  assert.equal(bad.resetAndReloadBuiltin,true);assert.equal(bad.state.active,null);assert.equal(bad.state.nativePreviousId,f.m.bundle_id);
  const observed=observeNativeLaunch(restoreNativeState(bad.state),{bundleId:null},null,'launch-builtin',null,now+60001);
  const good=reconcileNativeReady(observed.state,{currentBundleId:null,previousBundleId:f.m.bundle_id,rollback:false},'launch-builtin');assert.equal(good.state.lastOutcome,'builtin_healthy');assert.equal(good.state.highWater,2);
 }]);
 capawesomeCases.push([alg+' restart pending before ready preserves native previous A without restoring OTA authority',async()=>{
  const f=await secondBoot(alg),pending=observeNativeLaunch(restoreNativeState(f.state),{bundleId:f.m.bundle_id},identity(f.m),'launch-crashed',null,now+60001);
  assert.equal(pending.state.lastOutcome,'restart_pending');assert.equal(pending.state.active,null);assert.equal(pending.state.nativePreviousId,f.a.m.bundle_id);
  const observed=observeNativeLaunch(restoreNativeState(pending.state),{bundleId:null},null,'launch-builtin',null,now+60002);
  const good=reconcileNativeReady(observed.state,{currentBundleId:null,previousBundleId:f.a.m.bundle_id,rollback:false},'launch-builtin');assert.equal(good.state.lastOutcome,'builtin_healthy');assert.equal(good.state.highWater,2);
 }]);
 capawesomeCases.push([alg+' timeout native rollback identity B is reconciled then previous evidence becomes builtin',async()=>{
  const f=await secondBoot(alg),rollback=reconcileNativeReady(f.state,{currentBundleId:null,previousBundleId:f.m.bundle_id,rollback:true},'launch-B');
  assert.equal(rollback.resetAndReloadBuiltin,true);assert.equal(rollback.state.lastOutcome,'native_rollback');assert.equal(rollback.state.nativePreviousId,null);
  const observed=observeNativeLaunch(restoreNativeState(rollback.state),{bundleId:null},null,'launch-builtin',null,now+60001);
  const good=reconcileNativeReady(observed.state,{currentBundleId:null,previousBundleId:null,rollback:false},'launch-builtin');assert.equal(good.state.lastOutcome,'builtin_healthy');assert.equal(good.state.highWater,2);
 }]);
 for(const settled of [false,true])capawesomeCases.push([alg+' rejected ready RPC with '+(settled?'unknown native settlement':'no observed settlement')+' never persists healthy state',async()=>{
  const f=await secondBoot(alg),persisted=[];let previous=f.a.m.bundle_id;
  await assert.rejects(()=>completeNativeHealth({state:f.state,launchId:'launch-B',persist:async state=>persisted.push(state),checkHealth:async()=>true,native:{getCurrentBundle:async()=>({bundleId:f.m.bundle_id}),ready:async()=>{if(settled)previous=f.m.bundle_id;throw Error('bridge acknowledgement lost');}}}),/bridge acknowledgement lost/);
  assert.equal(previous,settled?f.m.bundle_id:f.a.m.bundle_id);assert.equal(persisted.length,1);assert.equal(persisted[0].phase,'booting');assert.equal(persisted[0].highWater,2);
  const recovery=observeNativeLaunch(restoreNativeState(persisted[0]),{bundleId:f.m.bundle_id},identity(f.m),'launch-restart',null,now+60001);assert.equal(recovery.resetAndReloadBuiltin,true);assert.equal(recovery.state.active,null);
 }]);
}
capawesomeCases.push(['local state v1 is rejected with no implicit migration or high-water reset',()=>{
 const state={...createNativeState({highWater:17}),schema:'sdp.ota-capawesome-state.v1'};delete state.nativePreviousId;throws(()=>restoreNativeState(state),'state');
}]);
capawesomeCases.push(['native previous evidence has strict phase/type invariants and cannot authorize OTA',async()=>{
 const f=await secondBoot();for(const corrupt of [{...f.state,nativePreviousId:42},{...f.state,nativePreviousId:'public'},{...f.state,nativePreviousId:'foreign'},{...f.state,nativePreviousId:'foreign',expectedPreviousId:'foreign'}])throws(()=>restoreNativeState(corrupt),'state');
 const idle={...createNativeState(),nativePreviousId:'foreign'};throws(()=>restoreNativeState(idle),'state');
 assert.equal(observeNativeLaunch(createNativeState({highWater:2}),{bundleId:'release-2'},identity(f.m),'launch-forged',null,now).resetAndReloadBuiltin,true);
}]);
