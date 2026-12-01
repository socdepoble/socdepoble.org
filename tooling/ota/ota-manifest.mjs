/** Pure, opt-in OTA primitives. No fetch, filesystem, timers, native plugin or imports. */
export const SCHEMA = 'sdp.ota-manifest.v1';
export const MAX_MANIFEST_BYTES = 16384;
export const BOOT_WINDOW_MS = 10000;
const encoder = new TextEncoder();
const verified = new WeakMap();
const receipts = new WeakMap();
const states = new WeakSet();
const selections = new WeakSet();
const fields = ['schema','app_id','resource_type','bundle_id','bundle_url','alg','key_id','build_seq','version',
  'min_native_build','max_native_build','min_native_version','max_native_version','bundle_sha256','size_bytes',
  'released_at','channel','rollback_to','signature'].sort();
const fail = code => { throw Object.assign(new Error(`ota_${code}`), { code: `ota_${code}` }); };
const integer = n => Number.isSafeInteger(n) && n >= 0;
const id = value => typeof value === 'string' && /^[a-zA-Z0-9][a-zA-Z0-9._-]{0,95}$/.test(value);
const version = value => typeof value === 'string' && /^(0|[1-9]\d{0,7})\.(0|[1-9]\d{0,7})\.(0|[1-9]\d{0,7})$/.test(value);
const freeze = object => {
  if (object && typeof object === 'object' && !Object.isFrozen(object)) {
    Object.values(object).forEach(freeze); Object.freeze(object);
  }
  return object;
};
const clone = object => JSON.parse(JSON.stringify(object));

/** v1 wire profile: flat scalar values, ASCII field names, lexically sorted keys, UTF-8. */
export function canonicalJson(object) {
  if (!object || Object.getPrototypeOf(object) !== Object.prototype || Array.isArray(object)) fail('canonical_object');
  const keys = Object.keys(object).sort();
  for (const key of keys) {
    const v = object[key];
    if (typeof v !== 'string' && !(typeof v === 'number' && integer(v))) fail('canonical_scalar');
  }
  return `{${keys.map(k => `${JSON.stringify(k)}:${JSON.stringify(object[k])}`).join(',')}}`;
}

/** Sign every field except signature, including alg/key_id/channel and app/native bounds. */
export function signingBytes(manifest) {
  const unsigned = { ...manifest }; delete unsigned.signature;
  return encoder.encode(`${SCHEMA}\n${canonicalJson(unsigned)}`);
}

export function parseManifest(wire) {
  if (typeof wire !== 'string' || encoder.encode(wire).byteLength > MAX_MANIFEST_BYTES) fail('wire_size');
  let m; try { m = JSON.parse(wire); } catch { fail('json'); }
  // Exact canonical wire comparison rejects duplicate keys, whitespace variants, -0 and alternate escapes.
  if (canonicalJson(m) !== wire) fail('wire_not_canonical');
  if (Object.keys(m).sort().join('|') !== fields.join('|')) fail('fields');
  if (m.schema !== SCHEMA || m.app_id !== 'org.socdepoble.app' || m.resource_type !== 'dist-natiu-web') fail('schema');
  for (const k of ['bundle_id','key_id','rollback_to','alg']) if (!id(m[k])) fail(k);
  for (const k of ['build_seq','min_native_build','max_native_build','size_bytes']) if (!integer(m[k])) fail(k);
  if (!m.build_seq || !m.size_bytes || m.min_native_build > m.max_native_build) fail('bounds');
  for (const k of ['version','min_native_version','max_native_version']) if (!version(m[k])) fail(k);
  if (compareVersions(m.min_native_version, m.max_native_version) > 0) fail('version_bounds');
  if (!['alpha','prod'].includes(m.channel)) fail('channel');
  if (!/^[a-f0-9]{64}$/.test(m.bundle_sha256)) fail('bundle_sha256');
  if (!/^[A-Za-z0-9_-]{43,2048}$/.test(m.signature)) fail('signature_encoding');
  decodeBase64Url(m.signature, Math.floor(m.signature.length*6/8));
  if (!/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}\.\d{3}Z$/.test(m.released_at)
      || !Number.isFinite(Date.parse(m.released_at)) || new Date(m.released_at).toISOString() !== m.released_at) fail('released_at');
  let u; try { u = new URL(m.bundle_url); } catch { fail('bundle_url'); }
  if (u.protocol !== 'https:' || u.username || u.password || u.hash || u.href !== m.bundle_url || m.bundle_url.length > 2048) fail('bundle_url');
  return freeze(m);
}

export function compareVersions(a, b) {
  if (!version(a) || !version(b)) fail('version');
  const x = a.split('.').map(Number), y = b.split('.').map(Number);
  for (let i=0; i<3; i+=1) if (x[i] !== y[i]) return x[i] < y[i] ? -1 : 1;
  return 0;
}

const alphabet = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789-_';
export function decodeBase64Url(value, expectedBytes) {
  if (typeof value !== 'string' || !/^[A-Za-z0-9_-]+$/.test(value)) fail('base64url');
  let accumulator=0, bits=0; const result=[];
  for (const char of value) {
    accumulator = (accumulator << 6) | alphabet.indexOf(char); bits += 6;
    if (bits >= 8) { bits -= 8; result.push((accumulator >>> bits) & 255); }
  }
  if ((accumulator & ((1 << bits)-1)) !== 0 || result.length !== expectedBytes
      || value.length !== Math.ceil(expectedBytes * 8 / 6)) fail('base64url');
  return Uint8Array.from(result);
}

/** Registry is local trusted executable policy. Remote manifests cannot install algorithms. */
export const DEFAULT_ALGORITHMS = Object.freeze({
  ed25519: Object.freeze({signatureBytes:64, verify:async ({ subtle, publicKey, signature, data }) => {
    const key = await subtle.importKey('raw', decodeBase64Url(publicKey,32), { name:'Ed25519' }, false, ['verify']);
    return subtle.verify({ name:'Ed25519' }, key, signature, data);
  }}),
  'ecdsa-p256-sha256': Object.freeze({signatureBytes:64, verify:async ({ subtle, publicKey, signature, data }) => {
    // SEC1 uncompressed point 04||X||Y, each coordinate 32 bytes. WebCrypto uses IEEE-P1363 r||s.
    const raw=decodeBase64Url(publicKey,65);
    if (raw[0]!==4) fail('public_key_encoding');
    const key=await subtle.importKey('raw',raw,{name:'ECDSA',namedCurve:'P-256'},false,['verify']);
    return subtle.verify({name:'ECDSA',hash:'SHA-256'},key,signature,data);
  }})
});

// Fixed public probe keys: RFC8032 vector and the standard P-256 generator point, no secret material.
const ED_PROBE_HEX='d75a980182b10ab7d54bfed3c964073a0ee172f3daa62325af021a68f707511a';
const P256_PROBE_HEX='046b17d1f2e12c4247f8bce6e563a440f277037d812deb33a0f4a13945d898c2964fe342e2fe1a7f9b8ee7eb4a7c0f9e162bce33576b315ececbb6406837bf51f5';
const hexBytes=hex=>Uint8Array.from(hex.match(/../g),part=>Number.parseInt(part,16));

/** Probe LOCAL capability before reading/fetching any manifest. Only NotSupportedError permits another profile.
 * endpoints is trusted signed-native configuration: {ed25519:{alpha,prod},'ecdsa-p256-sha256':{alpha,prod}}.
 * Selection is never driven by a remote alg claim, signature failure, revoked key, HTTP error or response redirect.
 */
export async function selectManifestProfile({channel,endpoints}, {subtle=globalThis.crypto?.subtle}={}) {
  if (!['alpha','prod'].includes(channel) || !endpoints || !subtle?.importKey || !subtle?.verify || !subtle?.digest) fail('profile_config');
  const config=clone(endpoints);
  const profiles=['ed25519','ecdsa-p256-sha256'];
  if (Object.keys(config).sort().join('|')!==profiles.sort().join('|')) fail('profile_config');
  for (const alg of profiles) {
    if (!config[alg] || Object.keys(config[alg]).sort().join('|')!=='alpha|prod') fail('profile_config');
    for (const name of ['alpha','prod']) {
      let u;try{u=new URL(config[alg][name]);}catch{fail('profile_config');}
      if (u.protocol!=='https:' || u.username || u.password || u.hash || u.search || u.href!==config[alg][name]) fail('profile_config');
    }
  }
  if (new Set(profiles.flatMap(alg=>['alpha','prod'].map(name=>config[alg][name]))).size!==4) fail('profile_config');
  for (const alg of ['ed25519','ecdsa-p256-sha256']) {
    try {
      await subtle.importKey('raw',hexBytes(alg==='ed25519'?ED_PROBE_HEX:P256_PROBE_HEX),
        alg==='ed25519'?{name:'Ed25519'}:{name:'ECDSA',namedCurve:'P-256'},false,['verify']);
    } catch (error) {
      if (error?.name==='NotSupportedError') continue;
      fail('profile_probe_failed');
    }
    const selected=freeze({alg,channel,endpoint:config[alg][channel]});selections.add(selected);return selected;
  }
  fail('crypto_profile_unavailable');
}

/** One verification attempt bound to the previously selected local profile. No fallback loop exists. */
export async function verifySelectedManifest(wire, selection, policy, trust, options={}) {
  if (!selections.has(selection) || policy?.channel!==selection.channel) fail('profile_selection');
  return verifyManifest(wire,{...policy,expectedAlg:selection.alg},trust,options);
}

/** Local trust contains multiple overlapping keys; revocation wins, including for previously signed releases. */
export async function verifyManifest(wire, policy, trust, { subtle = globalThis.crypto?.subtle, algorithms = DEFAULT_ALGORITHMS } = {}) {
  const m = parseManifest(wire);
  const p = clone(policy), t = clone(trust); // Snapshot caller-owned policy before crossing async boundaries.
  if (!p || !integer(p.nativeBuild) || !version(p.nativeVersion) || !integer(p.highestBuildSeq)
      || !integer(p.nowMs) || !integer(p.maxBundleBytes) || !p.maxBundleBytes || !Array.isArray(p.allowedOrigins)
      || !['alpha','prod'].includes(p.channel) || !id(p.activeBundleId)) fail('policy');
  if (m.channel !== p.channel) fail('channel_mismatch');
  if (p.expectedAlg!==undefined && (!id(p.expectedAlg) || m.alg!==p.expectedAlg)) fail('profile_mismatch');
  if (m.build_seq <= p.highestBuildSeq) fail('downgrade');
  if (m.min_native_build > p.nativeBuild || m.max_native_build < p.nativeBuild
      || compareVersions(p.nativeVersion,m.min_native_version)<0 || compareVersions(p.nativeVersion,m.max_native_version)>0) fail('native_incompatible');
  if (m.size_bytes > p.maxBundleBytes) fail('bundle_too_large');
  if (!p.allowedOrigins.includes(new URL(m.bundle_url).origin)) fail('origin');
  if (m.rollback_to !== p.activeBundleId && m.rollback_to !== 'builtin') fail('rollback_target');
  const releaseMs = Date.parse(m.released_at);
  if (releaseMs > p.nowMs || (p.maxReleaseAgeMs !== undefined && (!integer(p.maxReleaseAgeMs) || p.nowMs-releaseMs > p.maxReleaseAgeMs))) fail('release_time');
  if (!t || !Array.isArray(t.keys) || !Array.isArray(t.revokedKeyIds) || t.keys.some(k=>!k || !id(k.key_id))
      || new Set(t.keys.map(k=>k.key_id)).size !== t.keys.length) fail('trust');
  if (t.revokedKeyIds.includes(m.key_id)) fail('key_revoked');
  const key = t.keys.find(k=>k.key_id === m.key_id);
  if (!key || key.alg !== m.alg || key.status !== 'active' || !Array.isArray(key.channels) || !key.channels.includes(m.channel)
      || !integer(key.notBeforeMs) || !integer(key.notAfterMs) || key.notBeforeMs > key.notAfterMs
      || p.nowMs < key.notBeforeMs || p.nowMs > key.notAfterMs || releaseMs < key.notBeforeMs || releaseMs > key.notAfterMs) fail('key_untrusted');
  const algorithm = Object.hasOwn(algorithms,m.alg) ? algorithms[m.alg] : null;
  if (!algorithm || typeof algorithm.verify !== 'function' || !integer(algorithm.signatureBytes) || !algorithm.signatureBytes) fail('algorithm_unknown');
  if (!subtle?.digest || !subtle?.verify || !subtle?.importKey) fail('crypto_unavailable');
  let valid = false;
  try { valid = await algorithm.verify({ subtle, publicKey:key.public_key, signature:decodeBase64Url(m.signature,algorithm.signatureBytes), data:signingBytes(m) }); }
  catch { fail('signature_invalid'); }
  if (valid !== true) fail('signature_invalid');
  verified.set(m,{verifiedAt:p.nowMs}); return m;
}

/** Verifies raw downloaded archive bytes; unpacking/safe filesystem commit belongs to native adapter. */
export async function verifyBundle(manifest, bytes, { subtle = globalThis.crypto?.subtle } = {}) {
  if (!verified.has(manifest)) fail('manifest_unverified');
  if (!(bytes instanceof Uint8Array) || bytes.byteLength !== manifest.size_bytes) fail('bundle_size');
  const snapshot = Uint8Array.from(bytes);
  if (typeof subtle?.digest !== 'function') fail('crypto_unavailable');
  const hex = [...new Uint8Array(await subtle.digest('SHA-256',snapshot))].map(x=>x.toString(16).padStart(2,'0')).join('');
  if (hex !== manifest.bundle_sha256) fail('bundle_digest');
  const receipt = freeze({bundle_id:manifest.bundle_id,build_seq:manifest.build_seq,bundle_sha256:hex,size_bytes:snapshot.length});
  receipts.set(receipt,manifest); return receipt;
}

function sealState(s) { freeze(s); states.add(s); return s; }
function trustedState(s) { if (!states.has(s)) fail('state_untrusted'); }
export function createState({ builtinBuildSeq = 0 } = {}) {
  if (!integer(builtinBuildSeq)) fail('state');
  return sealState({schema:'sdp.ota-state.v1',phase:'idle',builtinBuildSeq,active:{bundle_id:'builtin',build_seq:builtinBuildSeq},
    previous:null,candidate:null,highestBuildSeq:builtinBuildSeq,deadlineMs:null,lastNowMs:null,lastOutcome:null});
}

/** Only rehydrate state from adapter-protected durable storage; remote/plain JSON is never a trust root. */
export function restoreState(snapshot) {
  const s=clone(snapshot);
  const stateFields=['schema','phase','builtinBuildSeq','active','previous','candidate','highestBuildSeq','deadlineMs','lastNowMs','lastOutcome'].sort();
  const descriptor = value => value && typeof value==='object' && !Array.isArray(value)
    && Object.keys(value).sort().join('|')==='build_seq|bundle_id' && id(value.bundle_id)
    && integer(value.build_seq) && value.build_seq<=s.highestBuildSeq
    && (value.bundle_id!=='builtin' || value.build_seq===s.builtinBuildSeq);
  if (!s || s.schema!=='sdp.ota-state.v1' || !['idle','active','downloading','staged','pending_confirm'].includes(s.phase)
      || Object.keys(s).sort().join('|')!==stateFields.join('|')
      || !integer(s.highestBuildSeq) || !integer(s.builtinBuildSeq) || s.builtinBuildSeq>s.highestBuildSeq
      || !(s.lastNowMs===null || integer(s.lastNowMs)) || !descriptor(s.active)
      || ![null,'restart_rollback','restart_cancel','boot_timeout','boot_failed','confirmed','cancelled'].includes(s.lastOutcome)) fail('state');
  if (['idle','active'].includes(s.phase)) {
    if (s.candidate!==null || s.previous!==null || s.deadlineMs!==null) fail('state');
  } else {
    try { parseManifest(canonicalJson(s.candidate)); } catch { fail('state'); }
    if (s.candidate.rollback_to!==s.active.bundle_id && s.candidate.rollback_to!=='builtin') fail('state');
    if (s.phase==='pending_confirm') {
      if (!descriptor(s.previous) || JSON.stringify(s.previous)!==JSON.stringify(s.active) || !integer(s.deadlineMs)
          || !integer(s.lastNowMs) || s.deadlineMs-s.lastNowMs>BOOT_WINDOW_MS || s.deadlineMs<=s.lastNowMs
          || s.candidate.build_seq>s.highestBuildSeq || s.candidate.build_seq<=s.active.build_seq) fail('state');
    } else if (s.previous!==null || s.deadlineMs!==null || s.candidate.build_seq<=s.highestBuildSeq) fail('state');
  }
  if (s.phase==='pending_confirm') {
    // A restart while a boot is unconfirmed fails closed. Never restart its 10-second lease.
    rollback(s,'restart_rollback');
  } else if (['downloading','staged'].includes(s.phase)) {
    s.phase='active'; s.candidate=null; s.previous=null; s.deadlineMs=null; s.lastOutcome='restart_cancel';
  }
  return sealState(s);
}

function rollback(s, outcome) {
  if (s.candidate?.rollback_to==='builtin') s.active={bundle_id:'builtin',build_seq:s.builtinBuildSeq};
  else s.active=s.previous ?? s.active;
  s.phase='active'; s.previous=null; s.candidate=null; s.deadlineMs=null; s.lastOutcome=outcome;
}

/** Explicit deterministic time: adapter must persist boot intent BEFORE switching bundle and arm native watchdog. */
export function transition(state, event, nowMs) {
  trustedState(state);
  if (!integer(nowMs)) fail('clock');
  if (state.lastNowMs!==null && nowMs<state.lastNowMs) fail('clock_regression');
  if (!event || typeof event.type!=='string') fail('event');
  const s=clone(state); s.lastNowMs=nowMs;
  if (s.phase==='pending_confirm' && nowMs>=s.deadlineMs) {
    rollback(s,'boot_timeout'); return sealState(s);
  }
  if (event.type==='tick') return sealState(s);
  if (event.type==='download' && ['idle','active'].includes(s.phase)) {
    const m=event.manifest;
    if (!verified.has(m) || verified.get(m).verifiedAt!==nowMs) fail('manifest_unverified');
    if (m.build_seq<=s.highestBuildSeq) fail('downgrade');
    if (m.bundle_id===s.active.bundle_id || (m.rollback_to!==s.active.bundle_id && m.rollback_to!=='builtin')) fail('rollback_target');
    s.candidate=clone(m); s.phase='downloading'; s.lastOutcome=null;
  } else if (event.type==='stage' && s.phase==='downloading') {
    const m=receipts.get(event.receipt);
    if (!m || canonicalJson(m)!==canonicalJson(s.candidate)) fail('bundle_unverified');
    s.phase='staged';
  } else if (event.type==='boot' && s.phase==='staged') {
    const authorization=event.authorization;
    if (!verified.has(authorization) || verified.get(authorization).verifiedAt!==nowMs
        || canonicalJson(authorization)!==canonicalJson(s.candidate)) fail('boot_unauthorized');
    if (!Number.isSafeInteger(nowMs+BOOT_WINDOW_MS)) fail('clock');
    s.previous=s.active; s.phase='pending_confirm'; s.deadlineMs=nowMs+BOOT_WINDOW_MS;
    s.highestBuildSeq=Math.max(s.highestBuildSeq,s.candidate.build_seq);
  } else if (event.type==='confirmBoot' && s.phase==='pending_confirm') {
    if (event.bundleId!==s.candidate.bundle_id || event.buildSeq!==s.candidate.build_seq) fail('confirmation_mismatch');
    s.active={bundle_id:s.candidate.bundle_id,build_seq:s.candidate.build_seq}; s.phase='active';
    s.candidate=null; s.previous=null; s.deadlineMs=null; s.lastOutcome='confirmed';
  } else if (event.type==='bootFailed' && s.phase==='pending_confirm') rollback(s,'boot_failed');
  else if (event.type==='cancel' && ['downloading','staged'].includes(s.phase)) {
    s.phase='active'; s.candidate=null; s.lastOutcome='cancelled';
  } else fail('transition');
  return sealState(s);
}
