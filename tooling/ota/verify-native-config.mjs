/** Offline release guard for reviewed Capawesome8.10.0 scheduled-bundle policy.
 * Inputs are canonical flat JSON observations, not proof of an installed signed binary.
 * No I/O, network, private key, mutation, native RPC or production import.
 */
import {createPublicKey,createHash} from 'node:crypto';
const fail=code=>{throw new Error(`ota_native_config_${code}`);};
const sha=bytes=>createHash('sha256').update(bytes).digest('hex');
const hex=x=>typeof x==='string'&&/^[a-f0-9]{64}$/.test(x);
const id=x=>typeof x==='string'&&/^[A-Za-z0-9][A-Za-z0-9._-]{0,95}$/.test(x);
const configKeys=new Set(['appId','autoBlockRolledBackBundles','autoDeleteBundles','autoUpdateStrategy','defaultChannel','httpTimeout','publicKey','readyTimeout','serverDomain']);
const policyKeys=['schema','app_id','native_profile','plugin_version','key_family_id','native_key_spki_sha256','native_rsa_bits','channel','ready_timeout_ms'].sort();
function parse(wire){
 if(typeof wire!=='string'||Buffer.byteLength(wire,'utf8')>16384)fail('wire_size');
 let value;try{value=JSON.parse(wire);}catch{fail('json');}
 if(!value||Object.getPrototypeOf(value)!==Object.prototype||Array.isArray(value))fail('object');
 const names=Object.keys(value).sort();
 for(const name of names){const v=value[name];if(!/^[a-zA-Z][a-zA-Z0-9_]*$/.test(name)||!(typeof v==='string'||typeof v==='boolean'||Number.isSafeInteger(v)&&v>=0))fail('scalar');}
 if('{'+names.map(name=>JSON.stringify(name)+':'+JSON.stringify(value[name])).join(',')+'}'!==wire)fail('canonical');
 return value;
}
function policy(wire){
 const p=parse(wire);
 if(Object.keys(p).sort().join('|')!==policyKeys.join('|')||p.schema!=='sdp.ota-native-binary-policy.v1'
  ||p.app_id!=='org.socdepoble.app'||p.native_profile!=='capawesome.8.10.0.scheduled.v1'||p.plugin_version!=='8.10.0'
  ||!id(p.key_family_id)||!hex(p.native_key_spki_sha256)||![2048,3072,4096].includes(p.native_rsa_bits)
  ||!['alpha','prod'].includes(p.channel)||p.ready_timeout_ms!==10000)fail('policy');
 return p;
}
/** An explicit first-family declaration is required when no previous reviewed policy exists.
 * Within a compatible deployed family the key pin/bits MUST stay stable. Rotation/migration
 * requires a separate protocol; this guard has no override that silently orphans old binaries.
 */
export function verifyNativeConfig({liveUpdateJson,binaryPolicyJson,previousPolicyJson=null,firstBinaryInFamily=false}={}){
 const p=policy(binaryPolicyJson),c=parse(liveUpdateJson);
 if(typeof firstBinaryInFamily!=='boolean'||Object.keys(c).some(k=>!configKeys.has(k)))fail('config_fields');
 if(previousPolicyJson===null){if(!firstBinaryInFamily)fail('previous_policy_required');}
 else {
  if(firstBinaryInFamily)fail('ambiguous_family');
  const previous=policy(previousPolicyJson);
  if(previous.key_family_id!==p.key_family_id||previous.native_key_spki_sha256!==p.native_key_spki_sha256||previous.native_rsa_bits!==p.native_rsa_bits)fail('key_rotation');
 }
 if(c.autoUpdateStrategy!=='none'||c.readyTimeout!==10000)fail('watchdog_strategy');
 for(const key of ['autoBlockRolledBackBundles','autoDeleteBundles'])if(Object.hasOwn(c,key)&&typeof c[key]!=='boolean')fail('config_type');
 if(Object.hasOwn(c,'httpTimeout')&&(!Number.isSafeInteger(c.httpTimeout)||c.httpTimeout<1||c.httpTimeout>120000))fail('config_type');
 // Plugin appId identifies Capawesome Cloud; it is NOT the application bundle identifier.
 for(const key of ['appId','serverDomain'])if(Object.hasOwn(c,key)&&(typeof c[key]!=='string'||c[key].length>256||/[\x00-\x20\x7f]/.test(c[key])))fail('config_type');
 if(Object.hasOwn(c,'defaultChannel')&&c.defaultChannel!==p.channel)fail('channel');
 if(typeof c.publicKey!=='string'||c.publicKey.length<100||c.publicKey.length>4096||!c.publicKey.startsWith('-----BEGIN PUBLIC KEY-----\n'))fail('public_key_pem');
 let key;try{key=createPublicKey(c.publicKey);}catch{fail('public_key_pem');}
 if(key.asymmetricKeyType!=='rsa'||![2048,3072,4096].includes(key.asymmetricKeyDetails?.modulusLength))fail('public_key_type');
 // Swift8.10.0 only removes LF. CRLF/whitespace PEM can import in Node but fail in native Security.
 if(key.export({type:'spki',format:'pem'})!==c.publicKey)fail('public_key_canonical_lf');
 const pin=sha(key.export({type:'spki',format:'der'}));
 if(pin!==p.native_key_spki_sha256||key.asymmetricKeyDetails.modulusLength!==p.native_rsa_bits)fail('public_key_pin');
 return Object.freeze({schema:'sdp.ota-native-config-receipt.v1',app_id:p.app_id,plugin_version:p.plugin_version,native_profile:p.native_profile,
  key_family_id:p.key_family_id,channel:p.channel,native_key_spki_sha256:pin,native_rsa_bits:p.native_rsa_bits,
  ready_timeout_ms:10000,auto_update_strategy:'none',previous_pin_verified:previousPolicyJson!==null,first_family_declared:firstBinaryInFamily,
  config_sha256:sha(liveUpdateJson),policy_sha256:sha(binaryPolicyJson),authorizes_release:false,installed_binary_observed:false});
}
