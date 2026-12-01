import assert from 'node:assert/strict';
import {generateKeyPairSync,createHash,sign,constants} from 'node:crypto';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import {spawnSync} from 'node:child_process';
import {createRequire,syncBuiltinESMExports} from 'node:module';
import {verifyNativeReleaseArtifact,NATIVE_ARTIFACT_PROFILE} from './verify-native-release-artifact.mjs';

const rsa=generateKeyPairSync('rsa',{modulusLength:2048});
const other=generateKeyPairSync('rsa',{modulusLength:2048});
const weak=generateKeyPairSync('rsa',{modulusLength:1024});
const pss=generateKeyPairSync('rsa-pss',{modulusLength:2048,hashAlgorithm:'sha256',mgf1HashAlgorithm:'sha256',saltLength:32});
const ec=generateKeyPairSync('ec',{namedCurve:'prime256v1'});
const sha=bytes=>createHash('sha256').update(bytes).digest('hex');
const pem=key=>key.publicKey.export({format:'pem',type:'spki'});
const pin=key=>sha(key.publicKey.export({format:'der',type:'spki'}));
const rsaSign=(bytes,key=rsa)=>sign('sha256',bytes,{key:key.privateKey,padding:constants.RSA_PKCS1_PADDING}).toString('base64');

function crc32(bytes) {
  let c=0xffffffff;
  for(const byte of bytes){c^=byte;for(let n=0;n<8;n+=1)c=(c>>>1)^((c&1)?0xedb88320:0);}
  return (c^0xffffffff)>>>0;
}
/** Small valid stored ZIPs, assembled in memory; no zip/npm tool or filesystem content needed. */
function zip(entries) {
  const parts=[],central=[];let offset=0;
  for(const [name,text]of entries){
    const n=Buffer.from(name),b=Buffer.from(text),h=Buffer.alloc(30),d=Buffer.alloc(46),crc=crc32(b);
    h.writeUInt32LE(0x04034b50,0);h.writeUInt16LE(20,4);h.writeUInt32LE(crc,14);h.writeUInt32LE(b.length,18);h.writeUInt32LE(b.length,22);h.writeUInt16LE(n.length,26);
    d.writeUInt32LE(0x02014b50,0);d.writeUInt16LE(20,4);d.writeUInt16LE(20,6);d.writeUInt32LE(crc,16);d.writeUInt32LE(b.length,20);d.writeUInt32LE(b.length,24);d.writeUInt16LE(n.length,28);d.writeUInt32LE(offset,42);
    parts.push(h,n,b);central.push(d,n);offset+=h.length+n.length+b.length;
  }
  const directory=Buffer.concat(central),end=Buffer.alloc(22);
  end.writeUInt32LE(0x06054b50,0);end.writeUInt16LE(entries.length,8);end.writeUInt16LE(entries.length,10);end.writeUInt32LE(directory.length,12);end.writeUInt32LE(offset,16);
  return Buffer.concat([...parts,directory,end]);
}
const archive=sequence=>zip([['index.html',`<html>${sequence===1?'old':'new'}</html>`],['sdp-ota-identity.json',JSON.stringify({schema:'sdp.ota-bundle-identity.v1',app_id:'org.socdepoble.app',bundle_id:`web-${sequence}`,build_seq:sequence,not_after:'2026-12-02T00:00:00.000Z'})]]);
const oldZip=archive(1),newZip=archive(2);
assert.equal(oldZip.length,newZip.length,'equal-sized old/new ZIPs force SHA mismatch coverage');
function options(bytes=oldZip,key=rsa) {
  return {archiveBytes:Buffer.from(bytes),nativePublicKeyPem:pem(key),maxArchiveBytes:1048576,
    manifest:{schema:'sdp.ota-manifest.v2',native_profile:NATIVE_ARTIFACT_PROFILE,bundle_sha256:sha(bytes),
      size_bytes:bytes.length,native_sig_rsa_sha256:rsaSign(bytes,key),native_key_spki_sha256:pin(key)}};
}
const deny=(fn,code)=>assert.throws(fn,{code:`ota_native_artifact_${code}`});

export const cases=[
  ['native RSA, SHA and size bind a real ZIP; receipt is frozen and narrowly scoped',()=>{
    const r=verifyNativeReleaseArtifact(options());assert.equal(r.bundle_sha256,sha(oldZip));assert.equal(r.size_bytes,oldZip.length);
    assert.ok(Object.isFrozen(r));assert.equal(r.main_manifest_signature_verified,false);assert.equal(r.archive_contents_validated,false);assert.equal(r.authorizes_publish,false);
  }],
  ['draft need not carry the principal Ed/P256 signature',()=>{
    const o=options();Object.defineProperty(o.manifest,'signature',{get(){throw Error('principal signature must not be read');}});
    assert.equal(verifyNativeReleaseArtifact(o).manifest_schema,'sdp.ota-manifest.v2');
  }],
  ['legitimately signed old ZIP with old native signature cannot claim new SHA/size',()=>{
    const o=options();o.manifest.bundle_sha256=sha(newZip);o.manifest.size_bytes=newZip.length;deny(()=>verifyNativeReleaseArtifact(o),'bundle_digest');
  }],
  ['old ZIP cannot use the new ZIP native RSA signature even with its own correct SHA/size',()=>{
    const o=options();o.manifest.native_sig_rsa_sha256=rsaSign(newZip);deny(()=>verifyNativeReleaseArtifact(o),'signature_invalid');
  }],
  ['new ZIP cannot use the old ZIP native RSA signature',()=>{
    const o=options(newZip);o.manifest.native_sig_rsa_sha256=rsaSign(oldZip);deny(()=>verifyNativeReleaseArtifact(o),'signature_invalid');
  }],
  ['fresh new ZIP signed over its own bytes passes',()=>assert.equal(verifyNativeReleaseArtifact(options(newZip)).bundle_sha256,sha(newZip))],
  ['RSA3072 is accepted with canonical base64 requiring no padding characters',()=>{
    const strong=generateKeyPairSync('rsa',{modulusLength:3072}),o=options(newZip,strong);
    assert.equal(o.manifest.native_sig_rsa_sha256.includes('='),false);assert.equal(verifyNativeReleaseArtifact(o).rsa_modulus_bits,3072);
  }],
  ['altered native signature fails',()=>{
    const o=options(),s=Buffer.from(o.manifest.native_sig_rsa_sha256,'base64');s[0]^=1;o.manifest.native_sig_rsa_sha256=s.toString('base64');deny(()=>verifyNativeReleaseArtifact(o),'signature_invalid');
  }],
  ['RSA over digest hex text is not RSA over archive bytes',()=>{
    const o=options();o.manifest.native_sig_rsa_sha256=rsaSign(Buffer.from(sha(oldZip)));deny(()=>verifyNativeReleaseArtifact(o),'signature_invalid');
  }],
  ['RSA over raw digest bytes is not RSA over archive bytes',()=>{
    const o=options();o.manifest.native_sig_rsa_sha256=rsaSign(Buffer.from(sha(oldZip),'hex'));deny(()=>verifyNativeReleaseArtifact(o),'signature_invalid');
  }],
  ['wrong digest algorithm SHA384 is rejected',()=>{
    const o=options();o.manifest.native_sig_rsa_sha256=sign('sha384',oldZip,{key:rsa.privateKey,padding:constants.RSA_PKCS1_PADDING}).toString('base64');deny(()=>verifyNativeReleaseArtifact(o),'signature_invalid');
  }],
  ['PSS signature with an ordinary RSA key cannot enter PKCS1 v1.5 profile',()=>{
    const o=options();o.manifest.native_sig_rsa_sha256=sign('sha256',oldZip,{key:rsa.privateKey,padding:constants.RSA_PKCS1_PSS_PADDING,saltLength:32}).toString('base64');deny(()=>verifyNativeReleaseArtifact(o),'signature_invalid');
  }],
  ['wrong public key fails the SPKI pin',()=>{
    const o=options();o.nativePublicKeyPem=pem(other);deny(()=>verifyNativeReleaseArtifact(o),'native_key_pin');
  }],
  ['changing both public key and pin does not validate the old key signature',()=>{
    const o=options();o.nativePublicKeyPem=pem(other);o.manifest.native_key_spki_sha256=pin(other);deny(()=>verifyNativeReleaseArtifact(o),'signature_invalid');
  }],
  ['wrong pin with correct public key fails',()=>{
    const o=options();o.manifest.native_key_spki_sha256='0'.repeat(64);deny(()=>verifyNativeReleaseArtifact(o),'native_key_pin');
  }],
  ['RSA1024 is rejected before use',()=>deny(()=>verifyNativeReleaseArtifact(options(oldZip,weak)),'public_key_strength')],
  ['RSA-PSS key kind is rejected',()=>{
    const o=options();o.nativePublicKeyPem=pem(pss);o.manifest.native_key_spki_sha256=pin(pss);deny(()=>verifyNativeReleaseArtifact(o),'public_key_kind');
  }],
  ['EC key kind is rejected',()=>{
    const o=options();o.nativePublicKeyPem=pem(ec);o.manifest.native_key_spki_sha256=pin(ec);deny(()=>verifyNativeReleaseArtifact(o),'public_key_kind');
  }],
  ['private PEM, mixed PEM, file paths and public KeyObject are not accepted as SPKI PEM',()=>{
    const privatePem=rsa.privateKey.export({format:'pem',type:'pkcs8'});
    for(const value of [privatePem,pem(rsa)+privatePem,rsa.publicKey.export({format:'pem',type:'pkcs1'}),'file:///tmp/private.pem','/tmp/private.pem',rsa.publicKey]){
      const o=options();o.nativePublicKeyPem=value;deny(()=>verifyNativeReleaseArtifact(o),'public_key_format');
    }
  }],
  ['canonical SPKI PEM with CRLF line endings is accepted',()=>{
    const o=options();o.nativePublicKeyPem=o.nativePublicKeyPem.replace(/\n/g,'\r\n');assert.equal(verifyNativeReleaseArtifact(o).native_key_spki_sha256,pin(rsa));
  }],
  ['noncanonical SPKI DER with trailing bytes is rejected',()=>{
    const o=options(),der=Buffer.concat([rsa.publicKey.export({format:'der',type:'spki'}),Buffer.from([0])]);
    o.nativePublicKeyPem=`-----BEGIN PUBLIC KEY-----\n${der.toString('base64')}\n-----END PUBLIC KEY-----\n`;
    assert.throws(()=>verifyNativeReleaseArtifact(o),e=>['ota_native_artifact_public_key_format','ota_native_artifact_public_key_invalid'].includes(e.code));
  }],
  ['base64 signature ambiguity, whitespace, URL alphabet and omitted padding fail',()=>{
    const o=options(),s=o.manifest.native_sig_rsa_sha256,a='ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789+/',i=s.length-3;
    const badBits=s.slice(0,i)+a[a.indexOf(s[i])+1]+s.slice(i+1);
    for(const v of [s+'=',s+'\n',' '+s,s.slice(0,-2),badBits,s.replace(/[+/]/,x=>x==='+'?'-':'_')+'_']){
      const c=options();c.manifest.native_sig_rsa_sha256=v;deny(()=>verifyNativeReleaseArtifact(c),'signature_base64');
    }
  }],
  ['signature byte length must equal RSA modulus byte length',()=>{
    for(const bytes of [Buffer.alloc(255),Buffer.alloc(257)]){const o=options();o.manifest.native_sig_rsa_sha256=bytes.toString('base64');deny(()=>verifyNativeReleaseArtifact(o),'signature_size');}
  }],
  ['zero signature of correct size cannot pass',()=>{
    const o=options();o.manifest.native_sig_rsa_sha256=Buffer.alloc(256).toString('base64');deny(()=>verifyNativeReleaseArtifact(o),'signature_invalid');
  }],
  ['missing native or hash field fails closed',()=>{
    for(const field of ['schema','native_profile','bundle_sha256','size_bytes','native_sig_rsa_sha256','native_key_spki_sha256']){
      const o=options();delete o.manifest[field];deny(()=>verifyNativeReleaseArtifact(o),'manifest_data');
    }
  }],
  ['schema1 and unknown native profile are rejected',()=>{
    for(const change of [{schema:'sdp.ota-manifest.v1'},{native_profile:'automatic-native-unknown'}]){
      const o=options();Object.assign(o.manifest,change);deny(()=>verifyNativeReleaseArtifact(o),'profile');
    }
  }],
  ['hashes and pins are exact lower-case hex64 scalars',()=>{
    for(const field of ['bundle_sha256','native_key_spki_sha256'])for(const v of ['',sha(oldZip).toUpperCase(),'0'.repeat(63),{},null]){
      const o=options();o.manifest[field]=v;deny(()=>verifyNativeReleaseArtifact(o),field==='bundle_sha256'?'bundle_sha256':'native_key_pin');
    }
  }],
  ['local max size is required and cannot be supplied by manifest',()=>{
    for(const value of [undefined,0,-1,1.5,NaN,Infinity,Number.MAX_SAFE_INTEGER+1,'1000000']){
      const o=options();o.maxArchiveBytes=value;o.manifest.maxArchiveBytes=Number.MAX_SAFE_INTEGER;deny(()=>verifyNativeReleaseArtifact(o),'local_size_policy');
    }
    const o=options();o.maxArchiveBytes=oldZip.length-1;deny(()=>verifyNativeReleaseArtifact(o),'archive_size');
  }],
  ['wrong manifest size, fractional size, zero and truncated archive fail',()=>{
    for(const value of [0,oldZip.length+1,oldZip.length-1,1.5,'100']){
      const o=options();o.manifest.size_bytes=value;deny(()=>verifyNativeReleaseArtifact(o),'bundle_size');
    }
    const o=options();o.archiveBytes=o.archiveBytes.subarray(1);deny(()=>verifyNativeReleaseArtifact(o),'bundle_size');
  }],
  ['empty, ArrayBuffer, DataView, Uint16Array and string archives fail',()=>{
    for(const value of [new Uint8Array(),new ArrayBuffer(16),new DataView(new ArrayBuffer(16)),new Uint16Array(16),'archive']){
      const o=options();o.archiveBytes=value;assert.throws(()=>verifyNativeReleaseArtifact(o));
    }
  }],
  ['typed-array subview binds only its visible exact bytes',()=>{
    const b=Buffer.alloc(oldZip.length+32,77);b.set(oldZip,16);const o=options();o.archiveBytes=b.subarray(16,16+oldZip.length);o.maxArchiveBytes=oldZip.length;assert.equal(verifyNativeReleaseArtifact(o).size_bytes,oldZip.length);
  }],
  ['Buffer.slice and overridable iterator cannot turn the snapshot into a view',()=>{
    const o=options();o.archiveBytes.slice=()=>{throw Error('slice must not be called');};
    o.archiveBytes[Symbol.iterator]=()=>{throw Error('iterator must not be called');};
    Object.defineProperty(o.archiveBytes,'byteLength',{value:0});assert.equal(verifyNativeReleaseArtifact(o).bundle_sha256,sha(oldZip));
  }],
  ['SharedArrayBuffer archives are rejected rather than promising an atomic copy',()=>{
    const o=options();o.archiveBytes=new Uint8Array(new SharedArrayBuffer(oldZip.length));o.archiveBytes.set(oldZip);deny(()=>verifyNativeReleaseArtifact(o),'archive_shared_memory');
  }],
  ['manifest accessors and options accessors never execute',()=>{
    let calls=0;const o=options();Object.defineProperty(o.manifest,'bundle_sha256',{get(){calls+=1;return sha(oldZip);}});
    deny(()=>verifyNativeReleaseArtifact(o),'manifest_data');const b=options();Object.defineProperty(b,'nativePublicKeyPem',{get(){calls+=1;return pem(rsa);}});
    deny(()=>verifyNativeReleaseArtifact(b),'options');assert.equal(calls,0);
  }],
  ['proxy options/manifest/archive and inherited fields are rejected',()=>{
    let calls=0;const trap={get(){calls+=1;throw Error('proxy read');},getPrototypeOf(){calls+=1;throw Error('proxy prototype');}};
    deny(()=>verifyNativeReleaseArtifact(new Proxy(options(),trap)),'options');
    const a=options();a.manifest=new Proxy(a.manifest,trap);deny(()=>verifyNativeReleaseArtifact(a),'manifest_data');
    const b=options();b.archiveBytes=new Proxy(b.archiveBytes,trap);deny(()=>verifyNativeReleaseArtifact(b),'archive_type');
    const c=options();c.manifest=Object.create(c.manifest);deny(()=>verifyNativeReleaseArtifact(c),'manifest_data');assert.equal(calls,0);
  }],
  ['null-prototype data records are accepted and receipt is independent of later mutations',()=>{
    const o=options(),m=Object.assign(Object.create(null),o.manifest);o.manifest=m;const r=verifyNativeReleaseArtifact(Object.assign(Object.create(null),o));
    m.bundle_sha256='0'.repeat(64);o.archiveBytes.fill(0);assert.equal(r.bundle_sha256,sha(oldZip));assert.equal(r.authorizes_publish,false);
  }],
  ['archive snapshot precedes a cryptographic comparator; original mutations do not alter checked bytes',()=>{
    const o=options(),require=createRequire(import.meta.url),crypto=require('node:crypto'),original=crypto.timingSafeEqual;
    let changed=false;
    crypto.timingSafeEqual=(a,b)=>{if(!changed){o.archiveBytes[0]^=1;changed=true;}return original(a,b);};syncBuiltinESMExports();
    try {const r=verifyNativeReleaseArtifact(o);assert.equal(r.bundle_sha256,sha(oldZip));assert.equal(changed,true);assert.notEqual(sha(o.archiveBytes),r.bundle_sha256);}
    finally {crypto.timingSafeEqual=original;syncBuiltinESMExports();}
  }],
  ['OpenSSL verifies Node PKCS1 signature and Node verifies OpenSSL signature over exact ZIP bytes',()=>{
    const dir=fs.mkdtempSync(path.join(fs.realpathSync(os.tmpdir()),'ota-rsa-test-'));
    try {
      const archiveFile=path.join(dir,'archive.zip'),publicFile=path.join(dir,'public.pem'),sigFile=path.join(dir,'signature.bin');
      fs.writeFileSync(archiveFile,oldZip);fs.writeFileSync(publicFile,pem(rsa));fs.writeFileSync(sigFile,Buffer.from(rsaSign(oldZip),'base64'));
      const v=spawnSync('openssl',['dgst','-sha256','-verify',publicFile,'-signature',sigFile,archiveFile],{encoding:'utf8'});
      assert.equal(v.status,0,'local OpenSSL verifier failed');assert.match(v.stdout,/Verified OK/);
      // Private test key enters OpenSSL via stdin only; it is never written to disk or printed.
      const s=spawnSync('openssl',['dgst','-sha256','-sign','/dev/stdin',archiveFile],{input:rsa.privateKey.export({format:'pem',type:'pkcs8'}),maxBuffer:16384});
      assert.equal(s.status,0,'local OpenSSL signer failed');const o=options();o.manifest.native_sig_rsa_sha256=s.stdout.toString('base64');assert.equal(verifyNativeReleaseArtifact(o).bundle_sha256,sha(oldZip));
    } finally {fs.rmSync(dir,{recursive:true,force:true});}
  }]
];
