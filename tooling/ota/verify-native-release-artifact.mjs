/** Pure synchronous publisher guard: native archive binding only. No I/O, network, signing or private-key use. */
import {createHash,createPublicKey,verify,constants,timingSafeEqual} from 'node:crypto';
import {types} from 'node:util';

export const NATIVE_ARTIFACT_RECEIPT_SCHEMA='sdp.ota-native-artifact-binding.v1';
export const NATIVE_ARTIFACT_PROFILE='capawesome.8.10.0.scheduled.v1';
const fields=['schema','native_profile','bundle_sha256','size_bytes','native_sig_rsa_sha256','native_key_spki_sha256'];
const typedArrayPrototype=Object.getPrototypeOf(Uint8Array.prototype);
const byteLengthOf=Object.getOwnPropertyDescriptor(typedArrayPrototype,'byteLength').get;
const bufferOf=Object.getOwnPropertyDescriptor(typedArrayPrototype,'buffer').get;
const fail=code=>{throw Object.assign(new Error(`ota_native_artifact_${code}`),{code:`ota_native_artifact_${code}`});};
const hex=value=>typeof value==='string' && /^[a-f0-9]{64}$/.test(value);
const sha256=bytes=>createHash('sha256').update(bytes).digest();
const integer=value=>Number.isSafeInteger(value) && value>0;
const plain=value=>value!==null && typeof value==='object' && !types.isProxy(value)
  && [Object.prototype,null].includes(Object.getPrototypeOf(value));

function ownData(object,name,code) {
  const descriptor=Object.getOwnPropertyDescriptor(object,name);
  if (!descriptor || !Object.hasOwn(descriptor,'value')) fail(code);
  return descriptor.value;
}

function archiveSnapshot(bytes,maxBytes) {
  if (types.isProxy(bytes) || !(bytes instanceof Uint8Array)) fail('archive_type');
  try {
    const length=byteLengthOf.call(bytes),buffer=bufferOf.call(bytes);
    if (types.isSharedArrayBuffer(buffer)) fail('archive_shared_memory');
    if (!length || length>maxBytes) fail('archive_size');
    // The typed-array copy constructor uses internal slots, not Buffer.slice(), .buffer or an overridable iterator.
    return new Uint8Array(bytes);
  } catch(error) {
    if (error?.code?.startsWith('ota_native_artifact_')) throw error;
    fail('archive_type');
  }
}

function scalarProjection(manifest) {
  if (!plain(manifest) || Object.getOwnPropertySymbols(manifest).length) fail('manifest_data');
  const result={};
  for (const name of fields) {
    result[name]=ownData(manifest,name,'manifest_data');
  }
  return result;
}

function canonicalBase64(value,code,maxChars=32768) {
  if (typeof value!=='string' || !value.length || value.length>maxChars
      || !/^(?:[A-Za-z0-9+/]{4})*(?:[A-Za-z0-9+/]{2}==|[A-Za-z0-9+/]{3}=)?$/.test(value)) fail(code);
  const bytes=Buffer.from(value,'base64');
  if (bytes.toString('base64')!==value) fail(code);
  return bytes;
}

/** Only a single public SPKI PEM is accepted; private PEMs are rejected before any key parser. */
function publicRsaKey(pem) {
  if (typeof pem!=='string' || Buffer.byteLength(pem)>16384) fail('public_key_format');
  const normalized=pem.replace(/\r\n/g,'\n');
  if (normalized.includes('\r')) fail('public_key_format');
  const match=/^-----BEGIN PUBLIC KEY-----\n([A-Za-z0-9+/=\n]+)\n-----END PUBLIC KEY-----(?:\n)?$/.exec(normalized);
  if (!match) fail('public_key_format');
  const der=canonicalBase64(match[1].replace(/\n/g,''),'public_key_format',16384);
  let key;
  try { key=createPublicKey({key:der,format:'der',type:'spki'}); }
  catch { fail('public_key_invalid'); }
  if (key.type!=='public' || key.asymmetricKeyType!=='rsa') fail('public_key_kind');
  const modulusBits=key.asymmetricKeyDetails?.modulusLength;
  if (!Number.isSafeInteger(modulusBits) || modulusBits<2048) fail('public_key_strength');
  const canonicalDer=key.export({type:'spki',format:'der'});
  if (der.length!==canonicalDer.length || !timingSafeEqual(der,canonicalDer)) fail('public_key_format');
  return {key,modulusBits,spkiSha256:sha256(canonicalDer)};
}

/**
 * manifest may be a pre-sign draft. Only the six native-binding fields are checked.
 * nativePublicKeyPem is trusted local publisher policy, never a key learned from manifest data.
 * The receipt describes the copied bytes; the caller must publish those same immutable bytes.
 */
export function verifyNativeReleaseArtifact(options={}) {
  const optionFields=['manifest','archiveBytes','nativePublicKeyPem','maxArchiveBytes'];
  if (!plain(options) || Object.getOwnPropertySymbols(options).length
      || Object.getOwnPropertyNames(options).sort().join('|')!==optionFields.sort().join('|')) fail('options');
  const maxArchiveBytes=ownData(options,'maxArchiveBytes','options');
  if (!integer(maxArchiveBytes)) fail('local_size_policy');
  const archive=archiveSnapshot(ownData(options,'archiveBytes','options'),maxArchiveBytes);
  const m=scalarProjection(ownData(options,'manifest','options')); // Snapshot metadata before any key parsing/comparator.
  const nativePublicKeyPem=ownData(options,'nativePublicKeyPem','options');
  if (m.schema!=='sdp.ota-manifest.v2' || m.native_profile!==NATIVE_ARTIFACT_PROFILE) fail('profile');
  if (!integer(m.size_bytes) || m.size_bytes>maxArchiveBytes || archive.byteLength!==m.size_bytes) fail('bundle_size');
  if (!hex(m.bundle_sha256)) fail('bundle_sha256');
  if (!hex(m.native_key_spki_sha256)) fail('native_key_pin');
  const signature=canonicalBase64(m.native_sig_rsa_sha256,'signature_base64');
  const archiveDigest=sha256(archive);
  if (!timingSafeEqual(archiveDigest,Buffer.from(m.bundle_sha256,'hex'))) fail('bundle_digest');
  const {key,modulusBits,spkiSha256}=publicRsaKey(nativePublicKeyPem);
  if (!timingSafeEqual(spkiSha256,Buffer.from(m.native_key_spki_sha256,'hex'))) fail('native_key_pin');
  if (signature.byteLength!==Math.ceil(modulusBits/8)) fail('signature_size');
  let valid=false;
  try { valid=verify('sha256',archive,{key,padding:constants.RSA_PKCS1_PADDING},signature); }
  catch { fail('signature_invalid'); }
  if (valid!==true) fail('signature_invalid');
  return Object.freeze({schema:NATIVE_ARTIFACT_RECEIPT_SCHEMA,scope:'native-archive-bytes-only',
    manifest_schema:'sdp.ota-manifest.v2',native_profile:NATIVE_ARTIFACT_PROFILE,
    bundle_sha256:archiveDigest.toString('hex'),size_bytes:archive.byteLength,
    native_key_spki_sha256:spkiSha256.toString('hex'),native_signature_sha256:sha256(signature).toString('hex'),
    rsa_modulus_bits:modulusBits,signature_scheme:'RSASSA-PKCS1-v1_5/SHA-256',
    main_manifest_signature_verified:false,archive_contents_validated:false,authorizes_publish:false});
}
