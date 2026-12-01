/** Separate v2 wire and scheduled-native state machine. v1 module/ABI stays byte-identical.
 * No npm/native import, network, timers or hidden persistence. Native effects below are injected.
 */
import { canonicalJson, compareVersions, decodeBase64Url, DEFAULT_ALGORITHMS,selectManifestProfile } from './ota-manifest.mjs';
export const NATIVE_SCHEMA='sdp.ota-manifest.v2';
export const NATIVE_PROFILE='capawesome.8.10.0.scheduled.v1';
export const IDENTITY_FILE='sdp-ota-identity.json';
const encoder=new TextEncoder(),authorizations=new WeakMap(),states=new WeakSet(),selections=new WeakSet(),schedulePlans=new WeakSet(),consumedSchedules=new WeakSet(),healthRuns=new WeakSet();
const integer=n=>Number.isSafeInteger(n)&&n>=0;
const id=v=>typeof v==='string'&&/^[A-Za-z0-9][A-Za-z0-9._-]{0,95}$/.test(v);
const hex=v=>typeof v==='string'&&/^[a-f0-9]{64}$/.test(v);
const version=v=>typeof v==='string'&&/^(0|[1-9]\d{0,7})\.(0|[1-9]\d{0,7})\.(0|[1-9]\d{0,7})$/.test(v);
const fail=code=>{throw Object.assign(new Error(`ota_ca_${code}`),{code:`ota_ca_${code}`});};
const clone=v=>JSON.parse(JSON.stringify(v));
const freeze=o=>{if(o&&typeof o==='object'&&!Object.isFrozen(o)){Object.values(o).forEach(freeze);Object.freeze(o);}return o;};
const iso=v=>typeof v==='string'&&/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}\.\d{3}Z$/.test(v)&&Number.isFinite(Date.parse(v))&&new Date(v).toISOString()===v;
const FIELDS=['schema','native_profile','app_id','resource_type','bundle_id','bundle_url','alg','key_id','build_seq','version','min_native_build','max_native_build','min_native_version','max_native_version','bundle_sha256','size_bytes','released_at','not_after','channel','rollback_to','native_sig_rsa_sha256','native_key_spki_sha256','signature'].sort();
export function nativeSigningBytes(m){const body={...m};delete body.signature;return encoder.encode(`${NATIVE_SCHEMA}\n${canonicalJson(body)}`);}

/** Use separately pinned v2 endpoints for this RSA-native binary generation. Reuses local pre-fetch capability probing only. */
export async function selectNativeManifestProfile(config,options={}){
  if(config?.expectedSchema!==NATIVE_SCHEMA||config?.nativeProfile!==NATIVE_PROFILE||!hex(config.nativeKeySpkiSha256))fail('profile_config');
  const {expectedSchema,nativeProfile,nativeKeySpkiSha256,channel,endpoints}=clone(config);
  const chosen=await selectManifestProfile({channel,endpoints},options);
  const selection=freeze({...chosen,expectedSchema,nativeProfile,nativeKeySpkiSha256});selections.add(selection);return selection;
}
export async function verifySelectedNativeManifest(wire,selection,policy,trust,options={}){
  if(!selections.has(selection)||selection.channel!==policy?.channel)fail('profile_selection');
  return verifyNativeManifest(wire,{...policy,expectedSchema:selection.expectedSchema,nativeProfile:selection.nativeProfile,nativeKeySpkiSha256:selection.nativeKeySpkiSha256,expectedAlg:selection.alg},trust,options);
}

export function nativeSignatureBytes(value,bytes){
  if(typeof value!=='string'||!Number.isSafeInteger(bytes)||bytes<256||bytes>512||value.length!==4*Math.ceil(bytes/3)||!/^[A-Za-z0-9+/]+={0,2}$/.test(value))fail('native_signature_encoding');
  const raw=value.replace(/=+$/,'');
  if(value!==raw+'='.repeat((4-raw.length%4)%4))fail('native_signature_encoding');
  try{return decodeBase64Url(raw.replace(/\+/g,'-').replace(/\//g,'_'),bytes);}catch{fail('native_signature_encoding');}
}
export function parseNativeManifest(wire){
  if(typeof wire!=='string'||encoder.encode(wire).length>16384)fail('wire_size');
  let m;try{m=JSON.parse(wire);if(canonicalJson(m)!==wire)fail('wire_canonical');}catch{fail('wire_canonical');}
  if(Object.keys(m).sort().join('|')!==FIELDS.join('|'))fail('fields');
  if(m.schema!==NATIVE_SCHEMA||m.native_profile!==NATIVE_PROFILE||m.app_id!=='org.socdepoble.app'||m.resource_type!=='dist-natiu-web'||m.rollback_to!=='builtin')fail('profile');
  for(const name of ['bundle_id','alg','key_id'])if(!id(m[name]))fail('id');
  if(['public','builtin'].includes(m.bundle_id))fail('bundle_reserved');
  for(const name of ['build_seq','min_native_build','max_native_build','size_bytes'])if(!integer(m[name]))fail('integer');
  if(!m.build_seq||!m.size_bytes||m.min_native_build>m.max_native_build)fail('bounds');
  for(const name of ['version','min_native_version','max_native_version'])if(!version(m[name]))fail('version');
  if(compareVersions(m.min_native_version,m.max_native_version)>0||!['alpha','prod'].includes(m.channel))fail('bounds');
  if(!hex(m.bundle_sha256)||!hex(m.native_key_spki_sha256)||!iso(m.released_at)||!iso(m.not_after)||Date.parse(m.not_after)<=Date.parse(m.released_at))fail('metadata');
  if(typeof m.signature!=='string'||!/^[A-Za-z0-9_-]{86}$/.test(m.signature))fail('signature_encoding');
  try{decodeBase64Url(m.signature,64);}catch{fail('signature_encoding');}
  if(typeof m.native_sig_rsa_sha256!=='string'||m.native_sig_rsa_sha256.length>684)fail('native_signature_encoding');
  let url;try{url=new URL(m.bundle_url);}catch{fail('url');}
  if(url.protocol!=='https:'||url.username||url.password||url.hash||url.href!==m.bundle_url||m.bundle_url.length>2048)fail('url');
  return freeze(m);
}

/** Validate the WHOLE local registry before selecting a key. Revocation tombstones may outlive keys.
 * Extra local metadata does not grant capabilities; fields below have strict types and enum scope.
 * Encoding validation does not probe/import unused algorithms: baseline P256 hosts may lack Ed25519.
 */
function snapshotNativeTrust(value){
  let t;try{t=clone(value);}catch{fail('trust');}
  if(!t||Array.isArray(t)||typeof t!=='object'||!Array.isArray(t.keys)||!Array.isArray(t.revokedKeyIds)
    ||t.revokedKeyIds.some(keyId=>!id(keyId))||new Set(t.revokedKeyIds).size!==t.revokedKeyIds.length)fail('trust');
  const ids=new Set();
  for(const key of t.keys){
    if(!key||Array.isArray(key)||typeof key!=='object'||!id(key.key_id)||ids.has(key.key_id)
      ||typeof key.alg!=='string'||!Object.hasOwn(DEFAULT_ALGORITHMS,key.alg)||!['active','retired','revoked'].includes(key.status)
      ||!Array.isArray(key.channels)||!key.channels.length||key.channels.some(channel=>!['alpha','prod'].includes(channel))
      ||new Set(key.channels).size!==key.channels.length||!integer(key.notBeforeMs)||!integer(key.notAfterMs)||key.notBeforeMs>key.notAfterMs)fail('trust');
    ids.add(key.key_id);
    try{const raw=decodeBase64Url(key.public_key,key.alg==='ed25519'?32:65);if(key.alg==='ecdsa-p256-sha256'&&raw[0]!==4)fail('trust');}catch{fail('trust');}
  }
  return freeze(t);
}

/** Local expectedSchema and RSA key pin come from reviewed signed native binary policy, not getConfig(). */
export async function verifyNativeManifest(wire,policy,trust,{subtle=globalThis.crypto?.subtle}={}){
  const m=parseNativeManifest(wire),p=clone(policy),t=snapshotNativeTrust(trust);
  if(p?.expectedSchema!==NATIVE_SCHEMA||p?.nativeProfile!==NATIVE_PROFILE||!id(p.expectedAlg)||!hex(p.nativeKeySpkiSha256)
    ||![256,384,512].includes(p.nativeRsaSignatureBytes)||!integer(p.nativeBuild)||!version(p.nativeVersion)||!integer(p.highestBuildSeq)
    ||!integer(p.nowMs)||!integer(p.maxBundleBytes)||!p.maxBundleBytes||!Array.isArray(p.allowedOrigins)||!['alpha','prod'].includes(p.channel)
    ||(p.allowCurrentSequence!==undefined&&typeof p.allowCurrentSequence!=='boolean'))fail('policy');
  if(m.alg!==p.expectedAlg)fail('algorithm_policy');
  if(!Object.hasOwn(DEFAULT_ALGORITHMS,m.alg))fail('algorithm_unknown');
  if(m.channel!==p.channel)fail('channel');
  if(m.native_key_spki_sha256!==p.nativeKeySpkiSha256)fail('native_key_pin');
  nativeSignatureBytes(m.native_sig_rsa_sha256,p.nativeRsaSignatureBytes);
  if(m.build_seq<=p.highestBuildSeq&&!p.allowCurrentSequence)fail('downgrade');
  if(p.allowCurrentSequence&&(m.build_seq!==p.highestBuildSeq||m.bundle_id!==p.expectedCurrentBundleId))fail('current_binding');
  if(m.size_bytes>p.maxBundleBytes)fail('size');
  if(m.min_native_build>p.nativeBuild||m.max_native_build<p.nativeBuild||compareVersions(p.nativeVersion,m.min_native_version)<0||compareVersions(p.nativeVersion,m.max_native_version)>0)fail('native_incompatible');
  const released=Date.parse(m.released_at),expires=Date.parse(m.not_after);
  if(released>p.nowMs||expires<=p.nowMs||!p.allowedOrigins.includes(new URL(m.bundle_url).origin))fail('release_policy');
  if(t.revokedKeyIds.includes(m.key_id))fail('key_revoked');
  const key=t.keys.find(k=>k.key_id===m.key_id);
  if(!key||key.alg!==m.alg||key.status!=='active'||!key.channels.includes(m.channel)
    ||key.notBeforeMs>released||key.notAfterMs<released||key.notBeforeMs>p.nowMs||key.notAfterMs<p.nowMs)fail('key_untrusted');
  if(!subtle?.importKey||!subtle?.verify)fail('crypto');
  let valid=false;try{valid=await DEFAULT_ALGORITHMS[m.alg].verify({subtle,publicKey:key.public_key,signature:decodeBase64Url(m.signature,64),data:nativeSigningBytes(m)});}catch{fail('signature_invalid');}
  if(valid!==true)fail('signature_invalid');
  authorizations.set(m,{nowMs:p.nowMs,current:p.allowCurrentSequence===true});return m;
}

/** identity is read from the actually executing native bundle, before ready() cancels the watchdog. */
export function verifyNativeIdentity(identity,m,nowMs){
  if(!identity||Object.keys(identity).sort().join('|')!=='app_id|build_seq|bundle_id|not_after|schema'||identity.schema!=='sdp.ota-bundle-identity.v1'
    ||identity.app_id!==m.app_id||identity.bundle_id!==m.bundle_id||identity.build_seq!==m.build_seq||identity.not_after!==m.not_after||!integer(nowMs)||Date.parse(identity.not_after)<=nowMs)fail('identity');
  return true;
}
const STATE_FIELDS=['schema','phase','highWater','nativePreviousId','active','candidate','scheduledFromLaunch','bootLaunch','expectedCurrentId','expectedPreviousId','lastOutcome'].sort();
const phases=['idle','downloading','downloaded','scheduled','booting','active','recovery_required'];
function seal(s){freeze(s);states.add(s);return s;}
function trusted(s){if(!states.has(s))fail('state_untrusted');}
const nativeId=value=>value===null||id(value)&&!['public','builtin'].includes(value);
export function createNativeState({highWater=0}={}){
  if(!integer(highWater))fail('state');
  return seal({schema:'sdp.ota-capawesome-state.v2',phase:'idle',highWater,nativePreviousId:null,active:null,candidate:null,scheduledFromLaunch:null,bootLaunch:null,expectedCurrentId:null,expectedPreviousId:null,lastOutcome:null});
}
export function restoreNativeState(snapshot){
  const s=clone(snapshot);
  if(!s||Object.keys(s).sort().join('|')!==STATE_FIELDS.join('|')||s.schema!=='sdp.ota-capawesome-state.v2'||!phases.includes(s.phase)||!integer(s.highWater)
    ||!nativeId(s.nativePreviousId)||!nativeId(s.expectedCurrentId)||!nativeId(s.expectedPreviousId)||!(s.scheduledFromLaunch===null||id(s.scheduledFromLaunch))||!(s.bootLaunch===null||id(s.bootLaunch))
    ||!(s.lastOutcome===null||id(s.lastOutcome)))fail('state');
  if(s.active!==null&&(!s.active||Object.keys(s.active).sort().join('|')!=='build_seq|bundle_id'||!nativeId(s.active.bundle_id)||s.active.bundle_id===null||!integer(s.active.build_seq)||!s.active.build_seq||s.active.build_seq>s.highWater))fail('state');
  if(s.candidate!==null){try{parseNativeManifest(canonicalJson(s.candidate));}catch{fail('state');}}
  if(['downloading','downloaded','scheduled'].includes(s.phase)&&(!s.candidate||!id(s.scheduledFromLaunch)||s.bootLaunch!==null))fail('state');
  if(['downloading','downloaded'].includes(s.phase)&&s.candidate.build_seq<=s.highWater)fail('state');
  if(s.phase==='scheduled'&&s.candidate.build_seq!==s.highWater)fail('state');
  if(s.phase==='booting'&&(!id(s.bootLaunch)||(s.expectedCurrentId!==null&&(!s.candidate||s.expectedCurrentId!==s.candidate.bundle_id||s.candidate.build_seq!==s.highWater))))fail('state');
  if(s.phase==='active'&&s.active!==null&&(!s.candidate||s.active.bundle_id!==s.candidate.bundle_id||s.active.build_seq!==s.highWater||s.candidate.build_seq!==s.active.build_seq))fail('state');
  if(['downloading','downloaded','scheduled'].includes(s.phase)&&s.active&&s.active.build_seq>=s.candidate.build_seq)fail('state');
  if(s.phase==='booting'&&s.expectedPreviousId!==s.nativePreviousId)fail('state');
  if(s.phase==='booting'&&s.expectedCurrentId!==null&&s.nativePreviousId!==(s.active?.bundle_id??null))fail('state');
  if(s.phase==='recovery_required'&&s.active!==null)fail('state');
  if(['idle','active'].includes(s.phase)&&(s.scheduledFromLaunch!==null||s.bootLaunch!==null||s.expectedCurrentId!==null||s.expectedPreviousId!==null))fail('state');
  if(s.phase==='idle'&&(s.active!==null||s.candidate!==null||s.nativePreviousId!==null))fail('state');
  if(['active','downloading','downloaded','scheduled'].includes(s.phase)&&s.nativePreviousId!==(s.active?.bundle_id??null))fail('state');
  if(s.phase==='active'&&s.active===null&&s.candidate!==null)fail('state');
  if(['downloading','downloaded','scheduled'].includes(s.phase)&&(s.expectedCurrentId!==null||s.expectedPreviousId!==null))fail('state');
  return seal(s); // Keep pending/scheduled fact; observation of a DIFFERENT boot drives conservative recovery.
}
function recovery(s,outcome){s.phase='recovery_required';s.active=null;s.lastOutcome=outcome;return {state:seal(s),resetAndReloadBuiltin:true};}
export function planNativeDownload(state,manifest,launchId,nowMs){
  trusted(state);const auth=authorizations.get(manifest);
  if(!['idle','active'].includes(state.phase)||!auth||auth.current||auth.nowMs!==nowMs||!id(launchId)||manifest.build_seq<=state.highWater)fail('download_admission');
  const s=clone(state);s.phase='downloading';s.candidate=clone(manifest);s.scheduledFromLaunch=launchId;s.bootLaunch=null;s.lastOutcome=null;
  return freeze({state:seal(s),downloadBundle:freeze({artifactType:'zip',bundleId:manifest.bundle_id,url:manifest.bundle_url,signature:manifest.native_sig_rsa_sha256})});
}
/** Trusted host calls only after downloadBundle resolves; no fabricated verifyBundle byte receipt. */
export function nativeDownloadCompleted(state,bundleId){
  trusted(state);if(state.phase!=='downloading'||bundleId!==state.candidate.bundle_id)fail('download_result');
  const s=clone(state);s.phase='downloaded';return seal(s);
}
export function planNativeSchedule(state,launchId){
  trusted(state);if(state.phase!=='downloaded'||launchId!==state.scheduledFromLaunch)fail('schedule');
  const s=clone(state);s.phase='scheduled';s.highWater=Math.max(s.highWater,s.candidate.build_seq);
  const plan=freeze({state:seal(s),persistBeforeNativeCall:true,setNextBundle:freeze({bundleId:s.candidate.bundle_id})});
  schedulePlans.add(plan);return plan; // NO boot lease or deadline here.
}
/** Execute persistence before switching NEXT pointer. A rejected/unknown native call does not roll back high-water. */
export async function commitNativeSchedule(plan,{persist,native}){
  if(!schedulePlans.has(plan)||consumedSchedules.has(plan)||!states.has(plan?.state)||plan.state.phase!=='scheduled'||plan.setNextBundle?.bundleId!==plan.state.candidate.bundle_id||plan.persistBeforeNativeCall!==true)fail('schedule_plan');
  consumedSchedules.add(plan);
  const pinnedState=plan.state,pinnedIntent=freeze({...plan.setNextBundle}),schedule=native.setNextBundle.bind(native);
  await persist(pinnedState);await schedule(pinnedIntent);return pinnedState;
}
export function observeNativeLaunch(state,{bundleId},identity,launchId,authorization,nowMs){
  trusted(state);if(!nativeId(bundleId)||!id(launchId)||!integer(nowMs))fail('observation');
  const s=clone(state);
  if(s.phase==='booting'){
    if(s.bootLaunch===launchId)fail('boot_already_observed');
    return recovery(s,'restart_pending'); // Never re-arm a candidate after unconfirmed process restart.
  }
  if(s.phase==='recovery_required'&&bundleId!==null)return recovery(s,'recovery_pending');
  if(['downloading','downloaded'].includes(s.phase))return recovery(s,'restart_download_incomplete');
  if(s.phase==='scheduled'&&s.scheduledFromLaunch===launchId)fail('not_next_launch');
  if(bundleId===null){
    s.phase='booting';s.bootLaunch=launchId;s.expectedCurrentId=null;s.expectedPreviousId=s.nativePreviousId;
    s.lastOutcome='builtin_observed';return {state:seal(s),healthBeforeReady:true};
  }
  const expected=s.candidate;
  if(!expected||bundleId!==expected.bundle_id||expected.build_seq!==s.highWater)return recovery(s,'native_bundle_mismatch');
  const auth=authorizations.get(authorization);
  if(!auth||!auth.current||auth.nowMs!==nowMs||canonicalJson(authorization)!==canonicalJson(expected))return recovery(s,'boot_unauthorized');
  try{verifyNativeIdentity(identity,expected,nowMs);}catch{return recovery(s,'identity_mismatch');}
  s.phase='booting';s.bootLaunch=launchId;s.expectedCurrentId=bundleId;s.expectedPreviousId=s.nativePreviousId;
  s.lastOutcome='candidate_observed';return {state:seal(s),healthBeforeReady:true};
}
export function reconcileNativeReady(state,result,launchId){
  trusted(state);if(state.phase!=='booting'||state.bootLaunch!==launchId||!result||Object.keys(result).sort().join('|')!=='currentBundleId|previousBundleId|rollback'
    ||!nativeId(result.currentBundleId)||!nativeId(result.previousBundleId)||typeof result.rollback!=='boolean')fail('ready_result');
  const s=clone(state),candidate=s.candidate;
  // SDK ready() snapshots old previous then advances it to current, even if JS rejects the result.
  // Preserve this evidence through recovery; it never restores active OTA authorization.
  s.nativePreviousId=result.currentBundleId;
  if(result.currentBundleId===null){
    if(result.rollback&&(!candidate||result.previousBundleId!==candidate.bundle_id))return recovery(s,'rollback_identity_mismatch');
    if(s.expectedCurrentId!==null)return recovery(s,result.rollback?'native_rollback':'ready_builtin_mismatch');
    if(!result.rollback&&result.previousBundleId!==s.expectedPreviousId)return recovery(s,'builtin_previous_mismatch');
    s.phase='active';s.active=null;s.candidate=null;s.scheduledFromLaunch=null;s.bootLaunch=null;s.expectedCurrentId=null;s.expectedPreviousId=null;
    s.lastOutcome=result.rollback?'native_rollback':'builtin_healthy';return {state:seal(s),resetAndReloadBuiltin:false};
  }
  if(result.rollback||result.currentBundleId!==s.expectedCurrentId||result.previousBundleId!==s.expectedPreviousId||!candidate||candidate.build_seq!==s.highWater)return recovery(s,'ready_identity_mismatch');
  s.phase='active';s.active={bundle_id:candidate.bundle_id,build_seq:candidate.build_seq};s.scheduledFromLaunch=null;s.bootLaunch=null;s.expectedCurrentId=null;s.expectedPreviousId=null;s.lastOutcome='native_confirmed';
  return {state:seal(s),resetAndReloadBuiltin:false};
}

/** Order enforced: observe with getCurrentBundle separately, persist boot intent, inspect again, health, inspect again, ready LAST.
 * getCurrentBundle is observational; ready is never called merely to query rollback/current ID.
 * Native 10s is foreground/in-memory and starts before JS: this runner does NOT create/re-arm a JS lease.
 */
export async function completeNativeHealth({state,launchId,native,persist,checkHealth}){
  trusted(state);if(state.phase!=='booting'||state.bootLaunch!==launchId)fail('health_phase');
  if(healthRuns.has(state))fail('health_already_started');healthRuns.add(state);
  await persist(state);
  const before=await native.getCurrentBundle();
  let outcome;
  if(!before||before.bundleId!==state.expectedCurrentId)outcome='native_changed_before_health';
  else {
    let healthy=false;
    try{healthy=await checkHealth()===true;}catch{outcome='health_exception';}
    if(!healthy)outcome??='health_failed';
    else {
      const after=await native.getCurrentBundle();
      if(!after||after.bundleId!==state.expectedCurrentId)outcome='native_changed_during_health';
      else {
        const result=await native.ready(),settled=reconcileNativeReady(state,result,launchId);
        await persist(settled.state);
        if(settled.resetAndReloadBuiltin){await native.reset();await native.reload();}
        return settled;
      }
    }
  }
  const settled=recovery(clone(state),outcome);await persist(settled.state);await native.reset();await native.reload();return settled;
}
