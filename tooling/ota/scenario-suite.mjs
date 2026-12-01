import assert from 'node:assert/strict';
import { createHash, createPrivateKey, createPublicKey, createECDH, sign, verify, webcrypto } from 'node:crypto';
import { canonicalJson, signingBytes, parseManifest, verifyManifest, verifyBundle, createState, restoreState,
  transition, DEFAULT_ALGORITHMS, BOOT_WINDOW_MS, decodeBase64Url,selectManifestProfile,verifySelectedManifest } from './ota-manifest.mjs';

const now = Date.parse('2026-11-30T22:00:00.000Z');
const bundle = new TextEncoder().encode('<html>dist-natiu web only fixture</html>');
function pair(seed) {
  const privateKey = createPrivateKey({key:Buffer.from(`302e020100300506032b657004220420${seed}`,'hex'),format:'der',type:'pkcs8'});
  const publicKey = createPublicKey(privateKey);
  return { privateKey, publicKey, raw:publicKey.export({format:'jwk'}).x };
}
const oldKey=pair('9d61b19deffd5a60ba844af492ec2cc44449c5697b326919703bac031cae7f60');
const newKey=pair('4ccd089b28ff96da9db6c346ec114e0f5b8a319f35aba624da8cf6ed4fb8a6fb');
function ecPair(scalar) {
  const d=Buffer.alloc(32);d[31]=scalar;const ecdh=createECDH('prime256v1');ecdh.setPrivateKey(d);
  const raw=ecdh.getPublicKey(null,'uncompressed');
  const privateKey=createPrivateKey({format:'jwk',key:{kty:'EC',crv:'P-256',d:d.toString('base64url'),x:raw.subarray(1,33).toString('base64url'),y:raw.subarray(33).toString('base64url')}});
  return {privateKey,publicKey:createPublicKey(privateKey),raw:raw.toString('base64url')};
}
// Test-only, trivially known small private scalars; never use as release keys.
const ecOld=ecPair(1),ecNew=ecPair(2);
const ecTrust=()=>({keys:[{...trusted(ecOld,'p256-a'),alg:'ecdsa-p256-sha256'},{...trusted(ecNew,'p256-b'),alg:'ecdsa-p256-sha256'}],revokedKeyIds:[]});
const endpoints=()=>({ed25519:{alpha:'https://socdepoble.org/ota/alpha/manifest.ed25519.json',prod:'https://socdepoble.org/ota/prod/manifest.ed25519.json'},
  'ecdsa-p256-sha256':{alpha:'https://socdepoble.org/ota/alpha/manifest.p256.json',prod:'https://socdepoble.org/ota/prod/manifest.p256.json'}});
function noEdSubtle() {
  return {importKey:async (format,key,algorithm,...rest)=>{
    if (algorithm.name==='Ed25519') throw Object.assign(new Error('unsupported fixed capability probe'),{name:'NotSupportedError'});
    return webcrypto.subtle.importKey(format,key,algorithm,...rest);
  },verify:webcrypto.subtle.verify.bind(webcrypto.subtle),digest:webcrypto.subtle.digest.bind(webcrypto.subtle)};
}
const trusted = (key,key_id) => ({key_id,alg:'ed25519',public_key:key.raw,status:'active',channels:['alpha','prod'],notBeforeMs:now-86400000,notAfterMs:now+86400000});
const trust = () => ({keys:[trusted(oldKey,'release-2026-a'),trusted(newKey,'release-2026-b')],revokedKeyIds:[]});
const policy = changes => ({nativeBuild:32,nativeVersion:'1.2.29',highestBuildSeq:0,nowMs:now,maxBundleBytes:1048576,
  allowedOrigins:['https://socdepoble.org'],channel:'alpha',activeBundleId:'builtin',...changes});
const manifest = changes => ({schema:'sdp.ota-manifest.v1',app_id:'org.socdepoble.app',resource_type:'dist-natiu-web',
  bundle_id:'web-20261130-1',bundle_url:'https://socdepoble.org/ota/web-1.zip',alg:'ed25519',key_id:'release-2026-a',
  build_seq:1,version:'1.2.29',min_native_build:32,max_native_build:32,min_native_version:'1.2.29',max_native_version:'1.2.29',
  bundle_sha256:createHash('sha256').update(bundle).digest('hex'),size_bytes:bundle.length,released_at:'2026-11-30T21:59:00.000Z',
  channel:'alpha',rollback_to:'builtin',...changes});
function wire(changes={},key=oldKey) {
  const m=manifest(changes); m.signature=sign(null,signingBytes(m),key.privateKey).toString('base64url');
  return canonicalJson(m);
}
const accepted = (changes={},p={},t=trust(),opts={}) => verifyManifest(wire(changes),policy(p),t,{subtle:webcrypto.subtle,...opts});
function ecWire(changes={},key=ecOld) {
  const m=manifest({alg:'ecdsa-p256-sha256',key_id:'p256-a',...changes});
  m.signature=sign('sha256',signingBytes(m),{key:key.privateKey,dsaEncoding:'ieee-p1363'}).toString('base64url');
  return canonicalJson(m);
}
const ecAccepted=(changes={},p={},t=ecTrust(),opts={})=>verifyManifest(ecWire(changes),policy({...p,expectedAlg:'ecdsa-p256-sha256'}),t,{subtle:webcrypto.subtle,...opts});
async function staged() {
  const m=await accepted(), receipt=await verifyBundle(m,bundle,{subtle:webcrypto.subtle});
  const initial=createState();
  const downloading=transition(initial,{type:'download',manifest:m},now);
  const stage=transition(downloading,{type:'stage',receipt},now+1);
  return {m,receipt,initial,downloading,stage};
}
async function boot(state,time=now+2) {
  const authorization=await verifyManifest(canonicalJson(state.candidate),policy({nowMs:time,highestBuildSeq:state.highestBuildSeq,activeBundleId:state.active.bundle_id}),trust(),{subtle:webcrypto.subtle});
  return transition(state,{type:'boot',authorization},time);
}
const rejects = (fn,code) => assert.rejects(fn,{code:`ota_${code}`});
const throws = (fn,code) => assert.throws(fn,{code:`ota_${code}`});

export const cases = [
  ['Node signs and WebCrypto verifies deterministic canonical bytes',async()=>{
    const m=await accepted(); assert.equal(m.build_seq,1); assert.ok(Object.isFrozen(m));
    assert.ok(verify(null,signingBytes(m),oldKey.publicKey,Buffer.from(m.signature,'base64url')));
  }],
  ['WebCrypto signs and verifier accepts without Node sign dependency',async()=>{
    const m=manifest(); const key=await webcrypto.subtle.importKey('pkcs8',oldKey.privateKey.export({format:'der',type:'pkcs8'}),'Ed25519',false,['sign']);
    m.signature=Buffer.from(await webcrypto.subtle.sign('Ed25519',key,signingBytes(m))).toString('base64url');
    assert.equal((await verifyManifest(canonicalJson(m),policy(),trust(),{subtle:webcrypto.subtle})).key_id,m.key_id);
  }],
  ['RFC8032 vector verifies independently of fixture manifest signing',async()=>{
    const signature=Buffer.from('e5564300c360ac729086e2cc806e828a84877f1eb8e5d974d873e065224901555fb8821590a33bacc61e39701cf9b46bd25bf5f0595bbe24655141438e7a100b','hex');
    assert.equal(await DEFAULT_ALGORITHMS.ed25519.verify({subtle:webcrypto.subtle,publicKey:oldKey.raw,signature,data:new Uint8Array()}),true);
  }],
  ['rotated overlapping key accepted without removing old key',async()=>{
    const m=await verifyManifest(wire({key_id:'release-2026-b'},newKey),policy(),trust(),{subtle:webcrypto.subtle});
    assert.equal(m.key_id,'release-2026-b'); assert.equal((await accepted()).key_id,'release-2026-a');
  }],
  ['revocation wins for old but permits new key',async()=>{
    const t=trust(); t.revokedKeyIds=['release-2026-a'];
    await rejects(()=>accepted({}, {},t),'key_revoked');
    assert.equal((await verifyManifest(wire({key_id:'release-2026-b'},newKey),policy(),t,{subtle:webcrypto.subtle})).key_id,'release-2026-b');
  }],
  ['unknown key rejected',()=>rejects(()=>accepted({key_id:'attacker'}),'key_untrusted')],
  ['duplicate trusted key IDs rejected',()=>{const t=trust();t.keys.push(t.keys[0]);return rejects(()=>accepted({}, {},t),'trust');}],
  ['retired key rejected',()=>{const t=trust();t.keys[0].status='retired';return rejects(()=>accepted({}, {},t),'key_untrusted');}],
  ['expired key rejected at verification time',()=>rejects(()=>accepted({}, {nowMs:now+86400001}),'key_untrusted')],
  ['key scoped to a different channel rejected',()=>{const t=trust();t.keys[0].channels=['prod'];return rejects(()=>accepted({}, {},t),'key_untrusted');}],
  ['unknown algorithm fails closed even when listed on trusted key',()=>{const t=trust();t.keys[0].alg='future-v2';return rejects(()=>accepted({alg:'future-v2'}, {},t),'algorithm_unknown');}],
  ['locally installed registry profile can extend algorithm identifier',async()=>{
    const t=trust();t.keys[0].alg='ed25519-v2';
    const m=await accepted({alg:'ed25519-v2'}, {},t,{algorithms:{'ed25519-v2':DEFAULT_ALGORITHMS.ed25519}});
    assert.equal(m.alg,'ed25519-v2');
  }],
  ['tampered signed manifest rejected',async()=>{
    const m=JSON.parse(wire());m.bundle_id='tampered';await rejects(()=>verifyManifest(canonicalJson(m),policy(),trust(),{subtle:webcrypto.subtle}),'signature_invalid');
  }],
  ['tampered key selector rejected by signature',async()=>{
    const m=JSON.parse(wire());m.key_id='release-2026-b';await rejects(()=>verifyManifest(canonicalJson(m),policy(),trust(),{subtle:webcrypto.subtle}),'signature_invalid');
  }],
  ['manifest duplicate key rejected before cryptography',()=>throws(()=>parseManifest(wire().replace('{','{"alg":"ed25519",')),'wire_not_canonical')],
  ['alternate JSON escape rejected before cryptography',()=>throws(()=>parseManifest(wire().replace('alpha','\\u0061lpha')),'wire_not_canonical')],
  ['wire whitespace rejected',()=>throws(()=>parseManifest(` ${wire()}`),'wire_not_canonical')],
  ['oversized wire rejected',()=>throws(()=>parseManifest(' '.repeat(16385)),'wire_size')],
  ['unknown fields cannot smuggle keys',()=>rejects(()=>accepted({public_key:newKey.raw}),'fields')],
  ['nested value rejected',()=>{const m=JSON.parse(wire());m.signature={value:m.signature};return rejects(()=>verifyManifest(JSON.stringify(m),policy(),trust()),'canonical_scalar');}],
  ['noncanonical base64 padding bits rejected',()=>{const m=JSON.parse(wire());m.signature=m.signature.slice(0,-1)+'B';return rejects(()=>verifyManifest(canonicalJson(m),policy(),trust()),'base64url');}],
  ['replay equal sequence rejected',()=>rejects(()=>accepted({}, {highestBuildSeq:1}),'downgrade')],
  ['lower sequence rejected',()=>rejects(()=>accepted({}, {highestBuildSeq:2}),'downgrade')],
  ['unsafe integer sequence rejected',()=>rejects(()=>verifyManifest(wire().replace('"build_seq":1','"build_seq":9007199254740992'),policy(),trust()),'canonical_scalar')],
  ['native build too old rejected',()=>rejects(()=>accepted({}, {nativeBuild:31}),'native_incompatible')],
  ['native build too new rejected',()=>rejects(()=>accepted({}, {nativeBuild:33}),'native_incompatible')],
  ['native semantic version uses numeric comparison',()=>rejects(()=>accepted({max_native_version:'1.2.9'}),'version_bounds')],
  ['native version outside range rejected',()=>rejects(()=>accepted({}, {nativeVersion:'1.3.0'}),'native_incompatible')],
  ['prerelease native version unsupported, fail closed',()=>rejects(()=>accepted({}, {nativeVersion:'1.2.29-beta'}),'policy')],
  ['wrong channel rejected',()=>rejects(()=>accepted({}, {channel:'prod'}),'channel_mismatch')],
  ['bundle above local ceiling rejected',()=>rejects(()=>accepted({}, {maxBundleBytes:1}),'bundle_too_large')],
  ['origin allowlist required',()=>rejects(()=>accepted({bundle_url:'https://attacker.example/x.zip'}),'origin')],
  ['plaintext transport rejected',()=>rejects(()=>accepted({bundle_url:'http://socdepoble.org/x.zip'}),'bundle_url')],
  ['credential URL rejected',()=>rejects(()=>accepted({bundle_url:'https://user:pass@socdepoble.org/x.zip'}),'bundle_url')],
  ['unretained remote rollback target rejected',()=>rejects(()=>accepted({rollback_to:'not-stored'}),'rollback_target')],
  ['future release rejected',()=>rejects(()=>accepted({released_at:'2026-12-01T00:00:00.000Z'}),'release_time')],
  ['release freshness ceiling enforceable',()=>rejects(()=>accepted({}, {maxReleaseAgeMs:1000}),'release_time')],
  ['missing crypto capability fails closed',()=>rejects(()=>accepted({}, {},trust(),{subtle:{}}),'crypto_unavailable')],
  ['raw archive digest and size produce nonforgeable receipt',async()=>{
    const m=await accepted(); const r=await verifyBundle(m,bundle,{subtle:webcrypto.subtle});assert.equal(r.bundle_sha256,m.bundle_sha256);
  }],
  ['archive with wrong bytes rejected',async()=>{const m=await accepted();const b=bundle.slice();b[0]^=1;await rejects(()=>verifyBundle(m,b,{subtle:webcrypto.subtle}),'bundle_digest');}],
  ['truncated archive rejected',async()=>{const m=await accepted();await rejects(()=>verifyBundle(m,bundle.slice(1),{subtle:webcrypto.subtle}),'bundle_size');}],
  ['unverified manifest cannot authorize bytes',()=>rejects(()=>verifyBundle(JSON.parse(wire()),bundle,{subtle:webcrypto.subtle}),'manifest_unverified')],
  ['unverified manifest cannot begin download',()=>throws(()=>transition(createState(),{type:'download',manifest:JSON.parse(wire())},now),'manifest_unverified')],
  ['full verified flow confirms within 10 seconds',async()=>{
    const {stage,initial}=await staged();const pending=await boot(stage,now+2);
    const active=transition(pending,{type:'confirmBoot',bundleId:'web-20261130-1',buildSeq:1},now+9999);
    assert.equal(active.phase,'active');assert.equal(active.active.bundle_id,'web-20261130-1');assert.equal(active.highestBuildSeq,1);assert.equal(initial.phase,'idle');assert.ok(Object.isFrozen(active.active));
  }],
  ['forged receipt cannot stage',async()=>{const {downloading,receipt}=await staged();throws(()=>transition(downloading,{type:'stage',receipt:{...receipt}},now+1),'bundle_unverified');}],
  ['receipt from another manifest cannot stage',async()=>{const {downloading}=await staged();const m=await accepted({bundle_id:'web-other'});const receipt=await verifyBundle(m,bundle,{subtle:webcrypto.subtle});throws(()=>transition(downloading,{type:'stage',receipt},now+1),'bundle_unverified');}],
  ['exact deadline rolls back and retains high-water',async()=>{
    const {stage,m}=await staged();const pending=await boot(stage,now+2);
    const rolled=transition(pending,{type:'tick'},now+2+BOOT_WINDOW_MS);assert.equal(rolled.active.bundle_id,'builtin');assert.equal(rolled.lastOutcome,'boot_timeout');assert.equal(rolled.highestBuildSeq,1);
    throws(()=>transition(rolled,{type:'download',manifest:m},now+2+BOOT_WINDOW_MS),'manifest_unverified');
    await rejects(()=>accepted({}, {highestBuildSeq:rolled.highestBuildSeq,nowMs:now+2+BOOT_WINDOW_MS}),'downgrade');
  }],
  ['late confirm rolls back instead of activating',async()=>{const {stage}=await staged();const pending=await boot(stage,now+2);const s=transition(pending,{type:'confirmBoot',bundleId:'web-20261130-1',buildSeq:1},now+10002);assert.equal(s.lastOutcome,'boot_timeout');}],
  ['stale boot confirmation cannot activate another bundle',async()=>{const {stage}=await staged();const p=await boot(stage,now+2);throws(()=>transition(p,{type:'confirmBoot',bundleId:'old',buildSeq:1},now+3),'confirmation_mismatch');}],
  ['explicit boot error rolls back immediately',async()=>{const {stage}=await staged();const p=await boot(stage,now+2);const r=transition(p,{type:'bootFailed'},now+3);assert.equal(r.lastOutcome,'boot_failed');assert.equal(r.highestBuildSeq,1);}],
  ['restart cannot extend pending confirmation window',async()=>{const {stage}=await staged();const p=await boot(stage,now+2);const r=restoreState(p);assert.equal(r.lastOutcome,'restart_rollback');assert.equal(r.highestBuildSeq,1);assert.equal(r.candidate,null);}],
  ['restore initial idle state permitted',()=>assert.equal(restoreState(createState()).phase,'idle')],
  ['clock rollback rejected while unconfirmed',async()=>{const {stage}=await staged();const p=await boot(stage,now+2);throws(()=>transition(p,{type:'tick'},now-1),'clock_regression');}],
  ['illegal skip directly to boot rejected',()=>throws(()=>transition(createState(),{type:'boot'},now),'transition')],
  ['copied untrusted state rejected before transition',()=>throws(()=>transition({...createState()},{type:'tick'},now),'state_untrusted')],
  ['aborted download leaves active bundle untouched',async()=>{const {downloading}=await staged();const r=transition(downloading,{type:'cancel'},now+1);assert.equal(r.active.bundle_id,'builtin');assert.equal(r.highestBuildSeq,0);}],
  ['second failed release returns to previously healthy bundle',async()=>{
    const {stage}=await staged();const p=await boot(stage,now+2);
    let s=transition(p,{type:'confirmBoot',bundleId:'web-20261130-1',buildSeq:1},now+3);
    const m=await accepted({bundle_id:'web-2',build_seq:2,rollback_to:'web-20261130-1'}, {highestBuildSeq:1,activeBundleId:'web-20261130-1',nowMs:now+4});
    const r=await verifyBundle(m,bundle,{subtle:webcrypto.subtle});
    s=transition(s,{type:'download',manifest:m},now+4);s=transition(s,{type:'stage',receipt:r},now+5);s=await boot(s,now+6);
    s=transition(s,{type:'bootFailed'},now+7);assert.equal(s.active.bundle_id,'web-20261130-1');assert.equal(s.highestBuildSeq,2);
  }],
  ['base64 decoder rejects wrong length',()=>throws(()=>decodeBase64Url('AA',32),'base64url')],
  ['Buffer mutation during async digest cannot alter verifier snapshot',async()=>{
    const m=await accepted(),mutable=Buffer.from(bundle);
    const subtle={digest:async (alg,bytes)=>{mutable[0]^=1;return webcrypto.subtle.digest(alg,bytes);}};
    assert.equal((await verifyBundle(m,mutable,{subtle})).bundle_sha256,m.bundle_sha256);
    assert.notEqual(mutable[0],bundle[0]);
  }],
  ['boot requires fresh key authorization after staging',async()=>{
    const {stage,m}=await staged();throws(()=>transition(stage,{type:'boot',authorization:m},now+2),'boot_unauthorized');
    const t=trust();t.revokedKeyIds=['release-2026-a'];
    await rejects(()=>verifyManifest(canonicalJson(m),policy({nowMs:now+2}),t,{subtle:webcrypto.subtle}),'key_revoked');
  }],
  ['restore rejects forged previous bundle and corrupted candidate',async()=>{
    const {stage}=await staged();const p=await boot(stage);const s=JSON.parse(JSON.stringify(p));
    s.previous={bundle_id:'arbitrary',build_seq:0};throws(()=>restoreState(s),'state');
    const corrupt=JSON.parse(JSON.stringify(p));corrupt.candidate.signature='broken';throws(()=>restoreState(corrupt),'state');
  }],
  ['restore rejects omitted deadline and active sequence beyond high-water',async()=>{
    const {stage}=await staged();const p=await boot(stage);const s=JSON.parse(JSON.stringify(p));delete s.deadlineMs;throws(()=>restoreState(s),'state');
    const invalid=JSON.parse(JSON.stringify(p));invalid.active.build_seq=2;throws(()=>restoreState(invalid),'state');
  }],
  ['builtin sequence survives timeout and persisted recovery',async()=>{
    const m=await accepted({build_seq:8},{highestBuildSeq:7});const receipt=await verifyBundle(m,bundle,{subtle:webcrypto.subtle});
    let s=createState({builtinBuildSeq:7});s=transition(s,{type:'download',manifest:m},now);s=transition(s,{type:'stage',receipt},now+1);
    s=await boot(s);const restored=restoreState(s);assert.deepEqual(restored.active,{bundle_id:'builtin',build_seq:7});
    const rolled=transition(s,{type:'tick'},now+10002);assert.deepEqual(rolled.active,{bundle_id:'builtin',build_seq:7});assert.equal(rolled.highestBuildSeq,8);
  }],
  ['P256 Node P1363 signature verifies in WebCrypto',async()=>{
    const m=await ecAccepted();assert.equal(m.alg,'ecdsa-p256-sha256');assert.equal(Buffer.from(m.signature,'base64url').length,64);
    assert.equal(verify('sha256',signingBytes(m),{key:ecOld.publicKey,dsaEncoding:'ieee-p1363'},Buffer.from(m.signature,'base64url')),true);
  }],
  ['P256 WebCrypto signature verifies in Node P1363',async()=>{
    const m=manifest({alg:'ecdsa-p256-sha256',key_id:'p256-a'});
    const key=await webcrypto.subtle.importKey('pkcs8',ecOld.privateKey.export({format:'der',type:'pkcs8'}),{name:'ECDSA',namedCurve:'P-256'},false,['sign']);
    m.signature=Buffer.from(await webcrypto.subtle.sign({name:'ECDSA',hash:'SHA-256'},key,signingBytes(m))).toString('base64url');
    assert.equal(verify('sha256',signingBytes(m),{key:ecOld.publicKey,dsaEncoding:'ieee-p1363'},Buffer.from(m.signature,'base64url')),true);
    assert.equal((await verifyManifest(canonicalJson(m),policy({expectedAlg:'ecdsa-p256-sha256'}),ecTrust(),{subtle:webcrypto.subtle})).key_id,'p256-a');
  }],
  ['P256 DER signatures are rejected rather than silently converted',async()=>{
    const m=manifest({alg:'ecdsa-p256-sha256',key_id:'p256-a'});m.signature=sign('sha256',signingBytes(m),ecOld.privateKey).toString('base64url');
    await rejects(()=>verifyManifest(canonicalJson(m),policy(),ecTrust(),{subtle:webcrypto.subtle}),'signature_invalid');
  }],
  ['P256 public point with wrong length rejected',()=>{const t=ecTrust();t.keys[0].public_key=oldKey.raw;return rejects(()=>ecAccepted({}, {},t),'signature_invalid');}],
  ['P256 compressed public point encoding rejected',()=>{const t=ecTrust();const raw=Buffer.from(ecOld.raw,'base64url');raw[0]=3;t.keys[0].public_key=raw.toString('base64url');return rejects(()=>ecAccepted({}, {},t),'signature_invalid');}],
  ['P256 signature tampering rejected',async()=>{
    const m=JSON.parse(ecWire());const signature=Buffer.from(m.signature,'base64url');signature[1]^=1;m.signature=signature.toString('base64url');
    await rejects(()=>verifyManifest(canonicalJson(m),policy(),ecTrust(),{subtle:webcrypto.subtle}),'signature_invalid');
  }],
  ['P256 key rotation retains overlap',async()=>{
    const m=await verifyManifest(ecWire({key_id:'p256-b'},ecNew),policy({expectedAlg:'ecdsa-p256-sha256'}),ecTrust(),{subtle:webcrypto.subtle});assert.equal(m.key_id,'p256-b');assert.equal((await ecAccepted()).key_id,'p256-a');
  }],
  ['P256 revocation denies old and permits new key',async()=>{
    const t=ecTrust();t.revokedKeyIds=['p256-a'];await rejects(()=>ecAccepted({}, {},t),'key_revoked');
    assert.equal((await verifyManifest(ecWire({key_id:'p256-b'},ecNew),policy(),t,{subtle:webcrypto.subtle})).key_id,'p256-b');
  }],
  ['P256 key cannot be relabelled as Ed25519',()=>{const t=ecTrust();t.keys[0].alg='ed25519';return rejects(()=>ecAccepted({}, {},t),'key_untrusted');}],
  ['P256 channel mismatch rejected',()=>rejects(()=>ecAccepted({}, {channel:'prod'}),'channel_mismatch')],
  ['P256 key restricted to prod cannot authorize alpha',()=>{const t=ecTrust();t.keys[0].channels=['prod'];return rejects(()=>ecAccepted({}, {},t),'key_untrusted');}],
  ['P256 anti-downgrade identical to Ed profile',()=>rejects(()=>ecAccepted({}, {highestBuildSeq:1}),'downgrade')],
  ['P256 expiry and native compatibility enforced',async()=>{
    await rejects(()=>ecAccepted({}, {nowMs:now+86400001}),'key_untrusted');await rejects(()=>ecAccepted({}, {nativeBuild:31}),'native_incompatible');
  }],
  ['P256 healthy boot requires fresh authorization and confirms',async()=>{
    const m=await ecAccepted(),receipt=await verifyBundle(m,bundle,{subtle:webcrypto.subtle});let s=createState();
    s=transition(s,{type:'download',manifest:m},now);s=transition(s,{type:'stage',receipt},now+1);
    throws(()=>transition(s,{type:'boot',authorization:m},now+2),'boot_unauthorized');
    const authorization=await verifyManifest(canonicalJson(m),policy({nowMs:now+2,expectedAlg:'ecdsa-p256-sha256'}),ecTrust(),{subtle:webcrypto.subtle});s=transition(s,{type:'boot',authorization},now+2);
    s=transition(s,{type:'confirmBoot',bundleId:m.bundle_id,buildSeq:m.build_seq},now+3);assert.equal(s.lastOutcome,'confirmed');
  }],
  ['P256 revocation after staging prevents fresh boot authorization',async()=>{
    const m=await ecAccepted(),receipt=await verifyBundle(m,bundle,{subtle:webcrypto.subtle});let s=createState();s=transition(s,{type:'download',manifest:m},now);s=transition(s,{type:'stage',receipt},now+1);
    const t=ecTrust();t.revokedKeyIds=['p256-a'];await rejects(()=>ecAccepted({}, {nowMs:now+2},t),'key_revoked');throws(()=>transition(s,{type:'boot',authorization:m},now+2),'boot_unauthorized');
  }],
  ['P256 failed boot rolls back and retains global high-water',async()=>{
    const m=await ecAccepted(),receipt=await verifyBundle(m,bundle,{subtle:webcrypto.subtle});let s=createState();s=transition(s,{type:'download',manifest:m},now);s=transition(s,{type:'stage',receipt},now+1);
    const authorization=await verifyManifest(canonicalJson(m),policy({nowMs:now+2,expectedAlg:'ecdsa-p256-sha256'}),ecTrust(),{subtle:webcrypto.subtle});s=transition(s,{type:'boot',authorization},now+2);s=transition(s,{type:'tick'},now+10002);
    assert.equal(s.active.bundle_id,'builtin');assert.equal(s.highestBuildSeq,1);await rejects(()=>accepted({}, {highestBuildSeq:s.highestBuildSeq}),'downgrade');
  }],
  ['local capability selector prefers Ed25519 before reading a manifest',async()=>{
    const p=await selectManifestProfile({channel:'alpha',endpoints:endpoints()},{subtle:webcrypto.subtle});assert.equal(p.alg,'ed25519');assert.equal(p.endpoint,endpoints().ed25519.alpha);assert.ok(Object.isFrozen(p));
  }],
  ['Ed25519 unavailable selects P256 and validates baseline manifest',async()=>{
    const subtle=noEdSubtle(),p=await selectManifestProfile({channel:'alpha',endpoints:endpoints()},{subtle});assert.equal(p.alg,'ecdsa-p256-sha256');
    assert.equal((await verifySelectedManifest(ecWire(),p,policy(),ecTrust(),{subtle})).alg,'ecdsa-p256-sha256');
  }],
  ['local selector pins prod endpoint and channel',async()=>{
    const p=await selectManifestProfile({channel:'prod',endpoints:endpoints()},{subtle:noEdSubtle()});assert.equal(p.endpoint,endpoints()['ecdsa-p256-sha256'].prod);
    await rejects(()=>verifySelectedManifest(ecWire(),p,policy(),ecTrust(),{subtle:webcrypto.subtle}),'profile_selection');
  }],
  ['unexpected probe error cannot silently downgrade',async()=>{
    let p256Calls=0;const subtle={...noEdSubtle(),importKey:async(_f,_k,alg)=>{if(alg.name==='ECDSA')p256Calls+=1;throw new Error('device failure');}};
    await rejects(()=>selectManifestProfile({channel:'alpha',endpoints:endpoints()},{subtle}),'profile_probe_failed');assert.equal(p256Calls,0);
  }],
  ['no supported crypto profile fails closed',async()=>{
    const subtle={...noEdSubtle(),importKey:async()=>{throw Object.assign(new Error('unsupported'),{name:'NotSupportedError'});}};
    await rejects(()=>selectManifestProfile({channel:'alpha',endpoints:endpoints()},{subtle}),'crypto_profile_unavailable');
  }],
  ['selected profile rejects remotely substituted alternate algorithm',async()=>{
    const p=await selectManifestProfile({channel:'alpha',endpoints:endpoints()},{subtle:webcrypto.subtle});
    await rejects(()=>verifySelectedManifest(ecWire(),p,policy(),ecTrust(),{subtle:webcrypto.subtle}),'profile_mismatch');
  }],
  ['invalid Ed signature never triggers P256 fallback',async()=>{
    let p256Calls=0;const subtle={...noEdSubtle(),importKey:async(...args)=>{if(args[2].name==='ECDSA')p256Calls+=1;return webcrypto.subtle.importKey(...args);}};
    const p=await selectManifestProfile({channel:'alpha',endpoints:endpoints()},{subtle}),m=JSON.parse(wire());m.bundle_id='tampered';
    await rejects(()=>verifySelectedManifest(canonicalJson(m),p,policy(),trust(),{subtle}),'signature_invalid');assert.equal(p256Calls,0);
  }],
  ['revoked selected Ed key never triggers P256 fallback',async()=>{
    let p256Calls=0;const subtle={...noEdSubtle(),importKey:async(...args)=>{if(args[2].name==='ECDSA')p256Calls+=1;return webcrypto.subtle.importKey(...args);}};
    const p=await selectManifestProfile({channel:'alpha',endpoints:endpoints()},{subtle}),t=trust();t.revokedKeyIds=['release-2026-a'];
    await rejects(()=>verifySelectedManifest(wire(),p,policy(),t,{subtle}),'key_revoked');assert.equal(p256Calls,0);
  }],
  ['selected baseline profile still rejects unknown algorithm',async()=>{
    const p=await selectManifestProfile({channel:'alpha',endpoints:endpoints()},{subtle:noEdSubtle()});
    await rejects(()=>verifySelectedManifest(ecWire({alg:'future-v9'}),p,policy(),ecTrust(),{subtle:webcrypto.subtle}),'profile_mismatch');
    const t=ecTrust();t.keys[0].alg='future-v9';await rejects(()=>verifyManifest(ecWire({alg:'future-v9'}),policy(),t,{subtle:webcrypto.subtle}),'algorithm_unknown');
  }],
  ['forged profile selection is rejected',()=>rejects(()=>verifySelectedManifest(ecWire(),{alg:'ecdsa-p256-sha256',channel:'alpha',endpoint:endpoints()['ecdsa-p256-sha256'].alpha},policy(),ecTrust(),{subtle:webcrypto.subtle}),'profile_selection')],
  ['untrusted endpoints must be HTTPS unique fixed URLs',async()=>{
    const config=endpoints();config.ed25519.alpha='http://socdepoble.org/ota';await rejects(()=>selectManifestProfile({channel:'alpha',endpoints:config},{subtle:webcrypto.subtle}),'profile_config');
    const same=endpoints();same.ed25519.prod=same.ed25519.alpha;await rejects(()=>selectManifestProfile({channel:'alpha',endpoints:same},{subtle:webcrypto.subtle}),'profile_config');
  }],
  ['profile endpoint snapshot cannot change during asynchronous probe',async()=>{
    const config=endpoints(),expected=config.ed25519.alpha;const subtle={...noEdSubtle(),importKey:async(...args)=>{config.ed25519.alpha='https://attacker.example/';return webcrypto.subtle.importKey(...args);}};
    const p=await selectManifestProfile({channel:'alpha',endpoints:config},{subtle});assert.equal(p.endpoint,expected);
  }],
  ['profile variants sign the same release identity without multisig wire change',()=>{
    const a=JSON.parse(wire()),b=JSON.parse(ecWire());for(const m of [a,b]){delete m.alg;delete m.key_id;delete m.signature;}
    assert.equal(canonicalJson(a),canonicalJson(b));assert.equal(typeof JSON.parse(ecWire()).signature,'string');assert.equal(typeof JSON.parse(ecWire()).key_id,'string');
  }],
];
