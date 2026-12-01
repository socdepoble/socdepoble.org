import assert from 'node:assert/strict';
import {generateKeyPairSync,createHash} from 'node:crypto';
import {verifyNativeConfig} from '../tooling/ota/verify-native-config.mjs';
const json=value=>'{'+Object.keys(value).sort().map(k=>JSON.stringify(k)+':'+JSON.stringify(value[k])).join(',')+'}';
const makeKey=(bits=2048,type='rsa')=>generateKeyPairSync(type,type==='ec'?{namedCurve:'prime256v1'}:{modulusLength:bits}).publicKey;
const rsa=makeKey(),other=makeKey();
function fixture(key=rsa){
 const config={autoUpdateStrategy:'none',publicKey:key.export({type:'spki',format:'pem'}),readyTimeout:10000};
 const policy={schema:'sdp.ota-native-binary-policy.v1',app_id:'org.socdepoble.app',native_profile:'capawesome.8.10.0.scheduled.v1',plugin_version:'8.10.0',key_family_id:'native32-family',native_key_spki_sha256:createHash('sha256').update(key.export({type:'spki',format:'der'})).digest('hex'),native_rsa_bits:key.asymmetricKeyDetails.modulusLength,channel:'alpha',ready_timeout_ms:10000};
 const args=()=>({liveUpdateJson:json(config),binaryPolicyJson:json(policy),firstBinaryInFamily:true});
 return {config,policy,args};
}
export function registerCases(test){
 for(const bits of [2048,3072,4096])test(`RSA${bits} SPKI-LF canonical first-family observation passes`,()=>{
  const f=fixture(bits===2048?rsa:makeKey(bits)),out=verifyNativeConfig(f.args());assert.equal(out.native_rsa_bits,bits);assert.equal(out.authorizes_release,false);assert.equal(out.installed_binary_observed,false);assert.equal(Object.isFrozen(out),true);
 });
 test('next native binary retains the reviewed family key',()=>{const f=fixture(),args=f.args();args.firstBinaryInFamily=false;args.previousPolicyJson=args.binaryPolicyJson;assert.equal(verifyNativeConfig(args).previous_pin_verified,true);});
 test('silent same-family RSA rotation is refused',()=>{const old=fixture(),next=fixture(other),args=next.args();args.firstBinaryInFamily=false;args.previousPolicyJson=json(old.policy);assert.throws(()=>verifyNativeConfig(args),/key_rotation/);});
 test('different family is not treated as an automatic rotation override',()=>{const f=fixture(),args=f.args();args.firstBinaryInFamily=false;args.previousPolicyJson=json({...f.policy,key_family_id:'different-family'});assert.throws(()=>verifyNativeConfig(args),/key_rotation/);});
 test('missing previous policy needs explicit first-family review',()=>{const f=fixture(),args=f.args();args.firstBinaryInFamily=false;assert.throws(()=>verifyNativeConfig(args),/previous_policy_required/);});
 test('first and previous family declarations are mutually exclusive',()=>{const f=fixture(),args=f.args();args.previousPolicyJson=args.binaryPolicyJson;assert.throws(()=>verifyNativeConfig(args),/ambiguous_family/);});
 for(const [name,mutate] of [
  ['native default watchdog0',f=>{f.config.readyTimeout=0;}],['watchdog omitted',f=>{delete f.config.readyTimeout;}],
  ['watchdog altered',f=>{f.config.readyTimeout=9999;}],['watchdog string',f=>{f.config.readyTimeout='10000';}],
  ['auto cloud background bypass',f=>{f.config.autoUpdateStrategy='background';}],['strategy omitted',f=>{delete f.config.autoUpdateStrategy;}],
  ['channel mismatch',f=>{f.config.defaultChannel='prod';}],['unknown config option',f=>{f.config.allowUnverified=true;}],
  ['boolean represented as string',f=>{f.config.autoDeleteBundles='false';}],['timeout oversized',f=>{f.config.httpTimeout=999999;}],
  ['timeout zero',f=>{f.config.httpTimeout=0;}],['cloud appId nonstring',f=>{f.config.appId=42;}],
  ['cloud domain whitespace',f=>{f.config.serverDomain='bad host';}],['plugin version mismatch',f=>{f.policy.plugin_version='8.10.1';}],
  ['policy schema mismatch',f=>{f.policy.schema='other';}],['profile mismatch',f=>{f.policy.native_profile='capawesome.cloud';}],
  ['app bundle id mismatch',f=>{f.policy.app_id='other.app';}],['policy timeout cannot weaken native watchdog',f=>{f.policy.ready_timeout_ms=0;}],
  ['policy channel malformed',f=>{f.policy.channel='not-prod';}],['policy pin malformed',f=>{f.policy.native_key_spki_sha256='wrong';}],
  ['policy pin mismatch',f=>{f.policy.native_key_spki_sha256='a'.repeat(64);}],['policy modulus mismatch',f=>{f.policy.native_rsa_bits=3072;}],
  ['unknown policy field',f=>{f.policy.override=true;}],['CRLF PEM (native Swift refusal)',f=>{f.config.publicKey=f.config.publicKey.replaceAll('\n','\r\n');}],
  ['PEM no terminal LF',f=>{f.config.publicKey=f.config.publicKey.trimEnd();}],['PEM extra whitespace',f=>{f.config.publicKey=f.config.publicKey.replace('\n','\n ');}],
  ['private key PEM',f=>{f.config.publicKey='-----BEGIN PRIVATE KEY-----\n'+'A'.repeat(128)+'\n-----END PRIVATE KEY-----\n';}],
  ['invalid DER',f=>{f.config.publicKey='-----BEGIN PUBLIC KEY-----\n'+'A'.repeat(128)+'\n-----END PUBLIC KEY-----\n';}],
 ])test(`refuses ${name}`,()=>{const f=fixture();mutate(f);assert.throws(()=>verifyNativeConfig(f.args()));});
 for(const [name,key] of [['EC',makeKey(0,'ec')],['RSA-PSS',makeKey(2048,'rsa-pss')],['RSA1024',makeKey(1024)]])test(`refuses ${name} public key`,()=>{const f=fixture();f.config.publicKey=key.export({type:'spki',format:'pem'});assert.throws(()=>verifyNativeConfig(f.args()));});
 test('known optional settings preserve the manual scheduled profile',()=>{const f=fixture();Object.assign(f.config,{defaultChannel:'alpha',autoDeleteBundles:false,autoBlockRolledBackBundles:true,httpTimeout:60000,appId:'cloud-id-not-bundle-id',serverDomain:'api.example.invalid'});assert.equal(verifyNativeConfig(f.args()).auto_update_strategy,'none');});
 for(const [name,wire] of [['array','[]'],['null','null'],['nested','{"bad":{}}'],['oversized',' '.repeat(16385)]])test(`refuses ${name} JSON before key parsing`,()=>{const f=fixture(),args=f.args();args.liveUpdateJson=wire;assert.throws(()=>verifyNativeConfig(args));});
 test('duplicate JSON keys cannot override watchdog',()=>{const f=fixture(),args=f.args();args.liveUpdateJson=args.liveUpdateJson.replace('"readyTimeout":10000','"readyTimeout":0,"readyTimeout":10000');assert.throws(()=>verifyNativeConfig(args),/canonical/);});
 test('noncanonical whitespace is refused',()=>{const f=fixture(),args=f.args();args.liveUpdateJson=' '+args.liveUpdateJson;assert.throws(()=>verifyNativeConfig(args),/canonical/);});
 test('JSON -0 cannot masquerade as canonical0',()=>{const f=fixture(),args=f.args();args.liveUpdateJson=args.liveUpdateJson.replace('"readyTimeout":10000','"readyTimeout":-0');assert.throws(()=>verifyNativeConfig(args),/canonical/);});
 test('receipt binds exact config and policy bytes without modifying input',()=>{const f=fixture(),args=f.args(),before={...args},out=verifyNativeConfig(args);assert.deepEqual(args,before);assert.equal(out.config_sha256,createHash('sha256').update(args.liveUpdateJson).digest('hex'));assert.equal(out.policy_sha256,createHash('sha256').update(args.binaryPolicyJson).digest('hex'));});
}
