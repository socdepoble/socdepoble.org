/** Test-only composition harness. Injected SDK model, not an application host or native execution. */
import assert from 'node:assert/strict';
import {createHash,generateKeyPairSync,sign,verify,constants,webcrypto} from 'node:crypto';
import {canonicalJson} from '../tooling/ota/ota-manifest.mjs';
import {buildNativeZipReference} from '../tooling/ota/build-native-zip-reference.mjs';
import {verifyNativeZipLayout} from '../tooling/ota/verify-native-zip-layout.mjs';
import {verifyNativeReleaseArtifact} from '../tooling/ota/verify-native-release-artifact.mjs';
import {verifyNativeConfig} from '../tooling/ota/verify-native-config.mjs';
import {NATIVE_SCHEMA,NATIVE_PROFILE,nativeSigningBytes,selectNativeManifestProfile,verifySelectedNativeManifest,
 createNativeState,restoreNativeState,planNativeDownload,nativeDownloadCompleted,planNativeSchedule,commitNativeSchedule,
 observeNativeLaunch,completeNativeHealth} from '../tooling/ota/ota-capawesome.mjs';

const now=Date.parse('2026-12-01T00:00:00.000Z'),bootNow=now+60000;
const limits=Object.freeze({maxArchiveBytes:1048576,maxUncompressedBytes:262144,maxFileBytes:131072,maxEntries:256,maxCompressionRatio:1000});
const rsa=generateKeyPairSync('rsa',{modulusLength:2048}),otherRsa=generateKeyPairSync('rsa',{modulusLength:2048});
const pem=rsa.publicKey.export({type:'spki',format:'pem'}),pin=createHash('sha256').update(rsa.publicKey.export({type:'spki',format:'der'})).digest('hex');
const mainKeys=Object.fromEntries(['ed25519','ecdsa-p256-sha256'].map(alg=>{
 const pair=generateKeyPairSync(alg==='ed25519'?'ed25519':'ec',alg==='ed25519'?{}:{namedCurve:'prime256v1'}),jwk=pair.publicKey.export({format:'jwk'});
 const raw=alg==='ed25519'?jwk.x:Buffer.concat([Buffer.from([4]),Buffer.from(jwk.x,'base64url'),Buffer.from(jwk.y,'base64url')]).toString('base64url');
 return [alg,{...pair,raw}];
}));
const sha=bytes=>createHash('sha256').update(bytes).digest('hex');
const copy=value=>JSON.parse(JSON.stringify(value));
function outer(m){const key=mainKeys[m.alg];return {...m,signature:sign(m.alg==='ed25519'?null:'sha256',nativeSigningBytes(m),m.alg==='ed25519'?key.privateKey:{key:key.privateKey,dsaEncoding:'ieee-p1363'}).toString('base64url')};}
function trust(){return {keys:Object.entries(mainKeys).map(([alg,key])=>({key_id:alg+'-pipeline',alg,public_key:key.raw,status:'active',channels:['alpha','prod'],notBeforeMs:now-86400000,notAfterMs:now+86400000})),revokedKeyIds:[]};}
const binaryPolicy=()=>({schema:'sdp.ota-native-binary-policy.v1',app_id:'org.socdepoble.app',native_profile:NATIVE_PROFILE,plugin_version:'8.10.0',key_family_id:'fixture-native-family',native_key_spki_sha256:pin,native_rsa_bits:2048,channel:'alpha',ready_timeout_ms:10000});
const nativeConfig=()=>({autoUpdateStrategy:'none',publicKey:pem,readyTimeout:10000,defaultChannel:'alpha'});
function fixture(alg='ed25519',changes={},content='<!doctype html><p>fixture one</p>'){
 let m={schema:NATIVE_SCHEMA,native_profile:NATIVE_PROFILE,app_id:'org.socdepoble.app',resource_type:'dist-natiu-web',bundle_id:'fixture-pipeline-1',bundle_url:'https://socdepoble.org/ota/fixture-pipeline-1.zip',alg,key_id:alg+'-pipeline',build_seq:1,version:'1.2.29',min_native_build:32,max_native_build:32,min_native_version:'1.2.29',max_native_version:'1.2.29',released_at:new Date(now-1000).toISOString(),not_after:new Date(now+3600000).toISOString(),channel:'alpha',rollback_to:'builtin',native_key_spki_sha256:pin,...changes};
 const archive=buildNativeZipReference({files:[{path:'index.html',bytes:Buffer.from(content),method:8},{path:'assets/main.js',bytes:Buffer.from('/* inert integration fixture */')}],manifest:m,limits});
 m={...m,bundle_sha256:sha(archive),size_bytes:archive.length,native_sig_rsa_sha256:sign('sha256',archive,{key:rsa.privateKey,padding:constants.RSA_PKCS1_PADDING}).toString('base64')};
 return {archive,manifest:outer(m),nativeConfig:nativeConfig(),binaryPolicy:binaryPolicy(),trust:trust(),nativePublicKeyPem:pem,limits:{...limits}};
}
function cryptoFor(alg){
 if(alg==='ed25519')return webcrypto.subtle;
 // Only local Ed import capability is unavailable. Actual P256 import/verify remains WebCrypto.
 return {importKey:async(...args)=>{if(args[2].name==='Ed25519')throw Object.assign(new Error('local capability unavailable'),{name:'NotSupportedError'});return webcrypto.subtle.importKey(...args);},verify:webcrypto.subtle.verify.bind(webcrypto.subtle),digest:webcrypto.subtle.digest.bind(webcrypto.subtle)};
}
const profileConfig=()=>({expectedSchema:NATIVE_SCHEMA,nativeProfile:NATIVE_PROFILE,nativeKeySpkiSha256:pin,channel:'alpha',endpoints:{ed25519:{alpha:'https://socdepoble.org/ota/native-family/alpha/manifest-ed.json',prod:'https://socdepoble.org/ota/native-family/prod/manifest-ed.json'},'ecdsa-p256-sha256':{alpha:'https://socdepoble.org/ota/native-family/alpha/manifest-p256.json',prod:'https://socdepoble.org/ota/native-family/prod/manifest-p256.json'}}});
function policy(configReceipt,highestBuildSeq=0,nowMs=now,extra={}){return {expectedSchema:NATIVE_SCHEMA,nativeProfile:NATIVE_PROFILE,expectedAlg:'ed25519',nativeKeySpkiSha256:configReceipt.native_key_spki_sha256,nativeRsaSignatureBytes:configReceipt.native_rsa_bits/8,nativeBuild:32,nativeVersion:'1.2.29',highestBuildSeq,nowMs,maxBundleBytes:limits.maxArchiveBytes,allowedOrigins:['https://socdepoble.org'],channel:configReceipt.channel,...extra};}

/** Local test composition only; all guards finish before any injected native effect. */
async function admit(f,{highest=0,trace=[],policyChanges={},profileChanges={},localCapability='ed25519'}={}){
 const bytes=Buffer.from(f.archive),m=copy(f.manifest);trace.push('publisher.rsa');
 const binding=verifyNativeReleaseArtifact({archiveBytes:bytes,manifest:m,nativePublicKeyPem:f.nativePublicKeyPem,maxArchiveBytes:limits.maxArchiveBytes});
 trace.push('publisher.layout');const layout=verifyNativeZipLayout({archiveBytes:bytes,manifest:m,limits:f.limits});
 trace.push('publisher.config');const config=verifyNativeConfig({liveUpdateJson:canonicalJson(f.nativeConfig),binaryPolicyJson:canonicalJson(f.binaryPolicy),previousPolicyJson:canonicalJson(binaryPolicy())});
 assert.equal(binding.bundle_sha256,layout.archive_sha256);assert.equal(binding.size_bytes,layout.size_bytes);assert.equal(config.native_key_spki_sha256,m.native_key_spki_sha256);assert.equal(layout.authorizes_publish,false);assert.equal(binding.authorizes_publish,false);assert.equal(config.authorizes_release,false);
 const subtle=cryptoFor(localCapability),selection=await selectNativeManifestProfile({...profileConfig(),...profileChanges},{subtle});trace.push('principal.verify');
 const p=policy(config,highest,now,policyChanges),authorization=await verifySelectedNativeManifest(canonicalJson(m),selection,p,f.trust,{subtle});
 assert.equal(selection.alg,m.alg);assert.ok(selection.endpoint.includes(m.alg==='ed25519'?'manifest-ed':'manifest-p256'));
 return {f:{...f,archive:bytes,manifest:m,archiveIdentity:copy(layout.identity)},trace,binding,layout,config,selection,subtle,authorization,policy:p};
}

/** Deliberately limited SDK8.10 source model. ready returns OLD previous then updates previous and flag.
 * reset only clears NEXT; reload applies NEXT to current. No real network, extraction, bridge or timer.
 */
function sdkModel(f,trace,durable,{current=null,previous=null}={}){
 const downloads=new Map();let next=null,rollback=false;const calls={download:0,setNext:0,ready:0,reset:0,reload:0,getCurrent:0};
 const native={
  async downloadBundle(options){calls.download++;trace.push('native.download');assert.deepEqual(options,{artifactType:'zip',bundleId:f.manifest.bundle_id,url:f.manifest.bundle_url,signature:f.manifest.native_sig_rsa_sha256});
   // Native RSA branch verifies ZIP bytes and ignores checksum; no fabricated JS byte receipt.
   assert.equal(verify('sha256',f.archive,{key:rsa.publicKey,padding:constants.RSA_PKCS1_PADDING},Buffer.from(options.signature,'base64')),true);
   // Preflight fixture identity stands in for protected local asset loading; no SDK layout-validation claim.
   downloads.set(options.bundleId,{bytes:Buffer.from(f.archive),identity:copy(f.archiveIdentity)});
  },
  async setNextBundle({bundleId}){calls.setNext++;trace.push('native.setNext');assert.ok(downloads.has(bundleId));assert.equal(durable.value.phase,'scheduled');assert.equal(durable.value.highWater,f.manifest.build_seq);next=bundleId;},
  async getCurrentBundle(){calls.getCurrent++;trace.push('native.getCurrent');return {bundleId:current};},
  async ready(){calls.ready++;trace.push('native.ready');const result={currentBundleId:current,previousBundleId:previous,rollback};previous=current;rollback=false;return result;},
  async reset(){calls.reset++;trace.push('native.reset');next=null;},
  async reload(){calls.reload++;trace.push('native.reload');current=next;}
 };
 return {native,calls,coldStart(){trace.push('model.coldStart');current=next;},identity(){const value=downloads.get(current)?.identity;return value===undefined?undefined:copy(value);},
  forceRollback(){if(current===null)return;previous=current;next=null;current=null;rollback=true;},
  forceInconsistentRollback(){current=null;rollback=true;},forceCurrent(id){current=id;},pointers:()=>({current,previous,next,rollback})};
}
const persistent=(trace,durable)=>async state=>{trace.push('persist.'+state.phase);durable.value=copy(state);};
async function schedule(a,{initialState=createNativeState(),initialPointers={}}={}){
 const durable={value:null},persist=persistent(a.trace,durable),sdk=sdkModel(a.f,a.trace,durable,initialPointers);
 const download=planNativeDownload(initialState,a.authorization,'launch-original',now);await persist(download.state);await sdk.native.downloadBundle(download.downloadBundle);
 const downloaded=nativeDownloadCompleted(download.state,a.f.manifest.bundle_id);await persist(downloaded);
 const plan=planNativeSchedule(downloaded,'launch-original'),scheduled=await commitNativeSchedule(plan,{persist,native:sdk.native});
 assert.ok(a.trace.indexOf('persist.scheduled')<a.trace.indexOf('native.setNext'));assert.equal(sdk.calls.ready,0);
 return {...a,sdk,durable,persist,scheduled};
}
async function beginBoot(s,{launch='launch-cold',time=bootNow,identity,trustOverride,skipColdStart=false}={}){
 if(!skipColdStart)s.sdk.coldStart();const restored=restoreNativeState(copy(s.durable.value));
 let auth=null;
 try{auth=await verifySelectedNativeManifest(canonicalJson(s.f.manifest),s.selection,{...s.policy,highestBuildSeq:restored.highWater,allowCurrentSequence:true,expectedCurrentBundleId:s.f.manifest.bundle_id,nowMs:time},trustOverride??s.f.trust,{subtle:s.subtle});}
 catch{ s.trace.push('boot.authorization_failed'); }
 const observation=await s.sdk.native.getCurrentBundle(),observed=observeNativeLaunch(restored,observation,identity??s.sdk.identity(),launch,auth,time);
 if(observed.resetAndReloadBuiltin){await s.persist(observed.state);await s.sdk.native.reset();await s.sdk.native.reload();}
 return {...s,restored,observed,launch};
}
async function health(b,checkHealth=async()=>true){return completeNativeHealth({state:b.observed.state,launchId:b.launch,native:b.sdk.native,persist:b.persist,checkHealth:async()=>{b.trace.push('health');return checkHealth();}});}

const cases=[];const add=(name,run)=>cases.push([name,run]);
for(const alg of ['ed25519','ecdsa-p256-sha256']){
 add(`complete ZIP→RSA→layout→config→${alg}→download→schedule→coldstart→health→ready`,async()=>{
  const a=await admit(fixture(alg),{localCapability:alg}),s=await schedule(a),before=s.sdk.pointers();assert.equal(before.current,null);assert.equal(before.next,s.f.manifest.bundle_id);
  assert.deepEqual(a.trace.slice(0,4),['publisher.rsa','publisher.layout','publisher.config','principal.verify']);
  assert.equal(s.scheduled.highWater,1);assert.equal(s.scheduled.phase,'scheduled');assert.equal(s.scheduled.bootLaunch,null);
  const b=await beginBoot(s);assert.equal(b.observed.state.phase,'booting');const result=await health(b);assert.equal(result.state.phase,'active');assert.equal(result.state.active.bundle_id,s.f.manifest.bundle_id);assert.equal(result.state.highWater,1);assert.equal(s.sdk.calls.ready,1);
  const index=s.trace.indexOf('native.ready');assert.ok(index>s.trace.indexOf('health'));assert.equal(s.trace[index-1],'native.getCurrent');assert.equal(s.trace[index+1],'persist.active');assert.equal(s.sdk.pointers().previous,s.f.manifest.bundle_id);assert.equal(s.sdk.calls.reset,0);
 });
 add(`${alg} second release preserves real SDK previous evidence`,async()=>{
  const first=await schedule(await admit(fixture(alg),{localCapability:alg})),boot=await beginBoot(first),active=(await health(boot)).state;
  const second=fixture(alg,{bundle_id:'fixture-pipeline-2',bundle_url:'https://socdepoble.org/ota/fixture-pipeline-2.zip',build_seq:2},'<!doctype html><p>fixture two</p>');
  const s=await schedule(await admit(second,{highest:1,localCapability:alg}),{initialState:restoreNativeState(copy(active)),initialPointers:{current:first.f.manifest.bundle_id,previous:first.f.manifest.bundle_id}});
  const b=await beginBoot(s),result=await health(b);assert.equal(result.state.active.bundle_id,'fixture-pipeline-2');assert.equal(result.state.nativePreviousId,'fixture-pipeline-2');assert.equal(result.state.highWater,2);assert.equal(s.sdk.calls.ready,1);
 });
}
async function noNativeEffects(name,mutate,{policyChanges={},profileChanges={},code,stage='principal.verify'}={}){
 const f=fixture(),trace=[];mutate(f);
 await assert.rejects(async()=>schedule(await admit(f,{trace,policyChanges,profileChanges})),error=>{
  assert.ok(typeof error.code==='string'&&error.code.startsWith('ota_')||error.message.startsWith('ota_native_config_'),error.message);
  if(code)assert.equal(error.code??error.message,code,name);return true;
 });assert.equal(trace.at(-1),stage,name);assert.equal(trace.some(item=>item.startsWith('native.')),false,name);
}
const negative=(name,mutate,options)=>add(name,()=>noNativeEffects(name,mutate,options));
negative('old legitimate archive/RSA cannot satisfy new manifest hash and size',f=>{const fresh=fixture('ed25519',{bundle_id:'fixture-new',build_seq:2},'<p>new bytes</p>');f.manifest=fresh.manifest;},{stage:'publisher.rsa'});
negative('old archive with new RSA signature and old-byte hash still fails',f=>{const fresh=fixture('ed25519',{bundle_id:'fixture-new',build_seq:2},'<p>new bytes</p>');f.manifest=outer({...f.manifest,native_sig_rsa_sha256:fresh.manifest.native_sig_rsa_sha256});},{stage:'publisher.rsa'});
negative('new archive with old RSA signature fails',f=>{const old=fixture('ed25519',{bundle_id:'fixture-old',build_seq:2},'<p>old bytes</p>');f.manifest=outer({...f.manifest,native_sig_rsa_sha256:old.manifest.native_sig_rsa_sha256});},{stage:'publisher.rsa'});
negative('outer signature cannot be substituted for native RSA',f=>{f.manifest=outer({...f.manifest,native_sig_rsa_sha256:Buffer.from(f.manifest.signature,'base64url').toString('base64')});},{stage:'publisher.rsa'});
negative('native RSA signature cannot be substituted for outer signature',f=>{f.manifest.signature=f.manifest.native_sig_rsa_sha256;});
negative('mutated ZIP bytes fail before client admission',f=>{f.archive=Buffer.from(f.archive);f.archive[40]^=1;},{stage:'publisher.rsa'});
negative('correctly RSA-signed arbitrary bytes fail ZIP layout',f=>{f.archive=Buffer.from('not a zip');f.manifest=outer({...f.manifest,size_bytes:f.archive.length,bundle_sha256:sha(f.archive),native_sig_rsa_sha256:sign('sha256',f.archive,rsa.privateKey).toString('base64')});},{stage:'publisher.layout'});
negative('identity swap fails layout despite correct SHA/RSA/principal signatures',f=>{f.manifest=outer({...f.manifest,bundle_id:'different-signed-id',build_seq:2});},{stage:'publisher.layout',code:'ota_zip_identity_mismatch'});
negative('wrong publisher public key fails pinned RSA binding',f=>{f.nativePublicKeyPem=otherRsa.publicKey.export({type:'spki',format:'pem'});},{stage:'publisher.rsa'});
negative('wrong native fingerprint fails even signed outer manifest',f=>{f.manifest=outer({...f.manifest,native_key_spki_sha256:'0'.repeat(64)});},{stage:'publisher.rsa'});
negative('config watchdog0 cannot reach native download',f=>{f.nativeConfig.readyTimeout=0;},{stage:'publisher.config',code:'ota_native_config_watchdog_strategy'});
negative('config automatic strategy cannot reach native download',f=>{f.nativeConfig.autoUpdateStrategy='always';},{stage:'publisher.config'});
negative('config swapped RSA public key cannot reach native download',f=>{f.nativeConfig.publicKey=otherRsa.publicKey.export({type:'spki',format:'pem'});},{stage:'publisher.config'});
negative('config channel contradicts pinned binary policy',f=>{f.nativeConfig.defaultChannel='prod';},{stage:'publisher.config'});
negative('signed release channel contradicts locally fixed alpha feed',f=>{f.manifest=outer({...f.manifest,channel:'prod'});});
negative('expired correctly signed release cannot reach native download',f=>{const expired=fixture('ed25519',{released_at:new Date(now-20000).toISOString(),not_after:new Date(now-1).toISOString()});Object.assign(f,expired);});
negative('future release cannot reach native download',f=>{const future=fixture('ed25519',{released_at:new Date(now+1000).toISOString()});Object.assign(f,future);});
negative('revoked principal key cannot reach native download',f=>{f.trust.revokedKeyIds=[f.manifest.key_id];});
negative('malformed unused trust record poisons entire registry',f=>{f.trust.keys.find(k=>k.alg!==f.manifest.alg).channels='alpha';});
negative('retired principal key cannot reach native download',f=>{f.trust.keys.find(k=>k.key_id===f.manifest.key_id).status='retired';});
negative('genuine signature with wrong trust public key fails',f=>{f.trust.keys.find(k=>k.key_id===f.manifest.key_id).public_key=generateKeyPairSync('ed25519').publicKey.export({format:'jwk'}).x;});
negative('P256 cannot substitute for locally supported Ed endpoint',f=>Object.assign(f,fixture('ecdsa-p256-sha256')),{code:'ota_ca_algorithm_policy'});
negative('unknown algorithm never reaches download',f=>{f.manifest.alg='unknown';});
negative('unsigned bundle URL swap invalidates principal signature',f=>{f.manifest.bundle_url='https://socdepoble.org/ota/other.zip';});
negative('signed foreign origin cannot reach native download',f=>{f.manifest=outer({...f.manifest,bundle_url:'https://example.org/other.zip'});});
negative('wrong native binary compatibility cannot reach download',()=>{}, {policyChanges:{nativeBuild:31}});
negative('local size ceiling cannot be increased by metadata',()=>{}, {policyChanges:{maxBundleBytes:1}});
negative('local ZIP count ceiling cannot be increased by metadata',f=>{f.limits.maxEntries=1;},{stage:'publisher.layout'});
add('durable high-water blocks correctly signed prior release before any native call',async()=>{const trace=[];await assert.rejects(()=>admit(fixture(),{trace,highest:1}),{code:'ota_ca_downgrade'});assert.equal(trace.some(x=>x.startsWith('native.')),false);});

add('schedule persistence failure prevents setNext and preserves no false success',async()=>{
 const a=await admit(fixture()),durable={value:null},sdk=sdkModel(a.f,a.trace,durable),download=planNativeDownload(createNativeState(),a.authorization,'launch-original',now);await sdk.native.downloadBundle(download.downloadBundle);
 const plan=planNativeSchedule(nativeDownloadCompleted(download.state,a.f.manifest.bundle_id),'launch-original');await assert.rejects(()=>commitNativeSchedule(plan,{persist:async()=>{throw Error('durable storage unavailable');},native:sdk.native}));assert.equal(sdk.calls.setNext,0);assert.equal(sdk.calls.ready,0);
});
add('setNext failure retains persisted monotonic scheduled high-water',async()=>{
 const a=await admit(fixture()),download=planNativeDownload(createNativeState(),a.authorization,'launch-original',now),durable={value:null};
 const plan=planNativeSchedule(nativeDownloadCompleted(download.state,a.f.manifest.bundle_id),'launch-original');await assert.rejects(()=>commitNativeSchedule(plan,{persist:persistent(a.trace,durable),native:{setNextBundle:async()=>{throw Error('native rejected');}}}));assert.equal(durable.value.highWater,1);assert.equal(durable.value.phase,'scheduled');
});
add('same-launch scheduling is not mistaken for actual cold candidate execution',async()=>{const s=await schedule(await admit(fixture()));await assert.rejects(()=>beginBoot(s,{launch:'launch-original'}),{code:'ota_ca_not_next_launch'});assert.equal(s.sdk.calls.ready,0);});
for(const [name,checkHealth]of [['false',async()=>false],['exception',async()=>{throw Error('critical health');}]])add(`health ${name} persists recovery then reset/reload, never ready`,async()=>{
 const s=await schedule(await admit(fixture())),b=await beginBoot(s),result=await health(b,checkHealth);assert.equal(result.state.phase,'recovery_required');assert.equal(result.state.highWater,1);assert.equal(s.sdk.calls.ready,0);assert.equal(s.sdk.calls.reset,1);assert.equal(s.sdk.calls.reload,1);assert.ok(s.trace.indexOf('persist.recovery_required')<s.trace.indexOf('native.reset'));assert.equal(s.sdk.pointers().current,null);
});
add('candidate identity wrong at executing boot requests builtin recovery without health/ready',async()=>{const s=await schedule(await admit(fixture())),b=await beginBoot(s,{identity:{schema:'wrong'}});assert.equal(b.observed.state.lastOutcome,'identity_mismatch');assert.equal(s.sdk.calls.ready,0);assert.equal(s.trace.includes('health'),false);assert.equal(s.sdk.calls.reset,1);});
add('revocation after scheduling is checked afresh on actual boot',async()=>{const s=await schedule(await admit(fixture())),t=trust();t.revokedKeyIds=[s.f.manifest.key_id];const b=await beginBoot(s,{trustOverride:t});assert.equal(b.observed.state.lastOutcome,'boot_unauthorized');assert.equal(s.sdk.calls.ready,0);assert.equal(s.sdk.calls.reset,1);});
add('expiry after scheduling is checked afresh on actual boot',async()=>{const s=await schedule(await admit(fixture())),b=await beginBoot(s,{time:now+3600001});assert.equal(b.observed.state.lastOutcome,'boot_unauthorized');assert.equal(s.sdk.calls.ready,0);assert.equal(s.sdk.calls.reset,1);});
add('process restart after persisted boot intent never re-arms candidate',async()=>{
 const s=await schedule(await admit(fixture())),b=await beginBoot(s);await s.persist(b.observed.state);const again=await beginBoot(s,{launch:'launch-restarted',skipColdStart:true});assert.equal(again.observed.state.lastOutcome,'restart_pending');assert.equal(again.observed.state.highWater,1);assert.equal(s.sdk.calls.ready,0);assert.equal(s.sdk.calls.reset,1);
});
add('native rollback racing health cannot be called healthy candidate',async()=>{
 const s=await schedule(await admit(fixture())),b=await beginBoot(s),result=await health(b,async()=>{s.sdk.forceRollback();return true;});assert.equal(result.state.phase,'recovery_required');assert.equal(result.state.lastOutcome,'native_changed_during_health');assert.equal(s.sdk.calls.ready,0);assert.equal(s.sdk.calls.reset,1);
});
add('ready changing current to builtin requires separate builtin health',async()=>{
 const s=await schedule(await admit(fixture())),b=await beginBoot(s),nativeReady=s.sdk.native.ready;
 s.sdk.native.ready=async()=>{s.sdk.forceRollback();return nativeReady();};const result=await health(b);assert.equal(result.state.phase,'recovery_required');assert.equal(result.state.highWater,1);assert.equal(result.state.lastOutcome,'native_rollback');assert.equal(s.sdk.calls.ready,1);assert.equal(s.sdk.calls.reset,1);
});
add('injected inconsistent rollback previous pointer is refused, not presented as SDK timer behavior',async()=>{
 const s=await schedule(await admit(fixture())),b=await beginBoot(s),nativeReady=s.sdk.native.ready;
 s.sdk.native.ready=async()=>{s.sdk.forceInconsistentRollback();return nativeReady();};const result=await health(b);assert.equal(result.state.phase,'recovery_required');assert.equal(result.state.lastOutcome,'rollback_identity_mismatch');assert.equal(s.sdk.calls.reset,1);
});
add('source-model rollback records failed current as previous and clears NEXT/current',async()=>{
 const s=await schedule(await admit(fixture()));s.sdk.coldStart();s.sdk.forceRollback();assert.deepEqual(s.sdk.pointers(),{current:null,previous:s.f.manifest.bundle_id,next:null,rollback:true});
 const result=await s.sdk.native.ready();assert.deepEqual(result,{currentBundleId:null,previousBundleId:s.f.manifest.bundle_id,rollback:true});assert.equal(s.sdk.pointers().previous,null);assert.equal(s.sdk.pointers().rollback,false);
});
add('prior healthy OTA previous pointer survives failed candidate and builtin recovery',async()=>{
 const first=await schedule(await admit(fixture())),active=(await health(await beginBoot(first))).state;
 const f=fixture('ed25519',{bundle_id:'fixture-pipeline-2',bundle_url:'https://socdepoble.org/ota/fixture-pipeline-2.zip',build_seq:2}),s=await schedule(await admit(f,{highest:1}),{initialState:restoreNativeState(copy(active)),initialPointers:{current:'fixture-pipeline-1',previous:'fixture-pipeline-1'}});
 const failed=await health(await beginBoot(s),async()=>false);assert.equal(failed.state.nativePreviousId,'fixture-pipeline-1');assert.equal(s.sdk.pointers().previous,'fixture-pipeline-1');
 const b=await beginBoot(s,{launch:'builtin-recovery',skipColdStart:true}),result=await health(b);assert.equal(result.state.lastOutcome,'builtin_healthy');assert.equal(result.state.active,null);assert.equal(result.state.nativePreviousId,null);assert.equal(result.state.highWater,2);assert.equal(s.sdk.calls.ready,1);
});
add('ready RPC rejection never persists active state',async()=>{const s=await schedule(await admit(fixture())),b=await beginBoot(s);s.sdk.native.ready=async()=>{s.trace.push('native.ready_rejected');throw Error('bridge rejected');};await assert.rejects(()=>health(b));assert.equal(s.durable.value.phase,'booting');assert.equal(s.durable.value.highWater,1);assert.equal(s.trace.includes('persist.active'),false);});
add('readiness cannot be duplicated by parallel health calls',async()=>{const s=await schedule(await admit(fixture())),b=await beginBoot(s),first=health(b);await assert.rejects(()=>health(b),{code:'ota_ca_health_already_started'});await first;assert.equal(s.sdk.calls.ready,1);});
add('reset clears scheduled NEXT and coldStart cannot reapply old candidate',async()=>{
 const s=await schedule(await admit(fixture()));assert.equal(s.sdk.pointers().next,s.f.manifest.bundle_id);await s.sdk.native.reset();assert.equal(s.sdk.pointers().next,null);s.sdk.coldStart();assert.equal(s.sdk.pointers().current,null);assert.equal(s.sdk.calls.ready,0);
});
add('reset alone retains executing current; only following reload selects builtin',async()=>{
 const s=await schedule(await admit(fixture()));s.sdk.coldStart();assert.equal(s.sdk.pointers().current,s.f.manifest.bundle_id);await s.sdk.native.reset();assert.equal(s.sdk.pointers().current,s.f.manifest.bundle_id);assert.equal(s.sdk.pointers().next,null);await s.sdk.native.reload();assert.equal(s.sdk.pointers().current,null);
});
add('applying NEXT route and ready do not consume NEXT; reset is explicit',async()=>{
 const s=await schedule(await admit(fixture())),b=await beginBoot(s);assert.equal(s.sdk.pointers().next,s.f.manifest.bundle_id);await health(b);assert.equal(s.sdk.pointers().next,s.f.manifest.bundle_id);
 const secondBoot=await beginBoot(s,{launch:'second-healthy-cold'});assert.equal(secondBoot.observed.state.phase,'booting');assert.equal(s.sdk.pointers().current,s.f.manifest.bundle_id);assert.equal(s.sdk.pointers().next,s.f.manifest.bundle_id);
 const secondHealthy=await health(secondBoot);assert.equal(secondHealthy.state.active.bundle_id,s.f.manifest.bundle_id);assert.equal(secondHealthy.state.nativePreviousId,s.f.manifest.bundle_id);assert.equal(s.sdk.calls.ready,2);
 await s.sdk.native.reload();assert.equal(s.sdk.pointers().current,s.f.manifest.bundle_id);assert.equal(s.sdk.pointers().next,s.f.manifest.bundle_id);await s.sdk.native.reset();assert.equal(s.sdk.pointers().current,s.f.manifest.bundle_id);await s.sdk.native.reload();assert.equal(s.sdk.pointers().current,null);
});
export async function runEvidenceReplay(){
 const results=[];
 for(const alg of ['ed25519','ecdsa-p256-sha256']){
  const a=await admit(fixture(alg),{localCapability:alg}),s=await schedule(a),scheduled=copy(s.durable.value),b=await beginBoot(s),settled=await health(b);
  results.push({alg,selection:a.selection,archive_sha256:sha(a.f.archive),archive_bytes:a.f.archive.length,identity:a.layout.identity,
   receipts:{rsa:a.binding,layout:a.layout,config:a.config},trace:s.trace,native_model_calls:s.sdk.calls,
   scheduled_state:{phase:scheduled.phase,highWater:scheduled.highWater},final_state:{phase:settled.state.phase,highWater:settled.state.highWater,active:settled.state.active,nativePreviousId:settled.state.nativePreviousId},
   native_execution:false,publish_authorized:false});
 }
 return {schema:'sdp.ota-pipeline-model-replay.v1',ephemeral_private_keys_written:false,network_calls:0,results};
}
export {cases};
