import {createHash} from 'node:crypto';
import {comprovaCopiaNativa} from '../../scripts/botigues/preparacio-llancament.mjs';
/* Fixtures locals per a les guardes reals IDEA-474: dist-natiu, còpia de Capacitor
   i recursos empaquetats compartixen els mateixos octets. No simulen la guarda. */
import fs from 'node:fs';
import path from 'node:path';

const RECURSOS = Object.freeze({
  'index.html': '<!doctype html><meta charset="utf-8"><title>Fixture local</title><script type="module" src="./assets/fixture.js"></script>\n',
  'assets/fixture.js': 'globalThis.__SDP_FIXTURE_LOCAL__ = true;\n'
});

export function escriuBundleDeProva(dir, segell) {
  for (const [nom, octets] of Object.entries({ ...RECURSOS, ...(typeof segell === 'string' ? { 'segell.json': segell } : {}) })) {
    const cami = path.join(dir, nom);
    fs.mkdirSync(path.dirname(cami), { recursive: true });
    fs.writeFileSync(cami, octets);
  }
}

/* ZIP stored determinista amb CRC32 i directori central reals: l'unzip de la guarda
   llig un AAB de prova, sense SDK, shell, llibreria nova ni servei de publicació. */
function crc32(bytes) {
  let crc = 0xffffffff;
  for (const byte of bytes) {
    crc ^= byte;
    for (let bit = 0; bit < 8; bit++) crc = (crc >>> 1) ^ ((crc & 1) ? 0xedb88320 : 0);
  }
  return (crc ^ 0xffffffff) >>> 0;
}

export function aabDeProva(segell) {
  if (typeof segell !== 'string') throw new TypeError('La fixture AAB necessita el segell');
  const locals = [], centrals = [];
  let offset = 0;
  for (const [rel, value] of Object.entries({ ...RECURSOS, 'segell.json': segell })) {
    const nom = Buffer.from('base/assets/public/' + rel), bytes = Buffer.from(value), crc = crc32(bytes);
    const local = Buffer.alloc(30);
    local.writeUInt32LE(0x04034b50, 0); local.writeUInt16LE(20, 4); local.writeUInt16LE(0x21, 12);
    local.writeUInt32LE(crc, 14); local.writeUInt32LE(bytes.length, 18); local.writeUInt32LE(bytes.length, 22); local.writeUInt16LE(nom.length, 26);
    locals.push(local, nom, bytes);
    const central = Buffer.alloc(46);
    central.writeUInt32LE(0x02014b50, 0); central.writeUInt16LE(20, 4); central.writeUInt16LE(20, 6); central.writeUInt16LE(0x21, 14);
    central.writeUInt32LE(crc, 16); central.writeUInt32LE(bytes.length, 20); central.writeUInt32LE(bytes.length, 24); central.writeUInt16LE(nom.length, 28); central.writeUInt32LE(offset, 42);
    centrals.push(central, nom); offset += local.length + nom.length + bytes.length;
  }
  const directory = Buffer.concat(centrals), end = Buffer.alloc(22), count = Object.keys(RECURSOS).length + 1;
  end.writeUInt32LE(0x06054b50, 0); end.writeUInt16LE(count, 8); end.writeUInt16LE(count, 10); end.writeUInt32LE(directory.length, 12); end.writeUInt32LE(offset, 16);
  return Buffer.concat([...locals, directory, end]);
}

/* Declaracions totalment sintètiques: només per a exercitar el caller build33.
 * Cap camp d'esta fixture és evidència d'un dispositiu o proveïdor real. */
export function escriuPreparacioDeProva({arrel,builds,plataforma,artefacte,commit,build}) {
  if(String(build)!=='33')return;
  const hash=v=>createHash('sha256').update(v).digest('hex');
  const put=(rel,value)=>{const p=path.join(arrel,rel);fs.mkdirSync(path.dirname(p),{recursive:true});fs.writeFileSync(p,JSON.stringify(value));};
  const assoc={esquema:'sdp.associacio-apps.v1',ios:{bundle_id:'org.socdepoble.app',team_ids:['ABCDEFGHIJ']},android:{package_name:'org.socdepoble.app',sha256_cert_fingerprints:['AB:'.repeat(31)+'AB']}};
  put('scripts/botigues/associacio-apps.json',assoc);
  const association=fs.readFileSync(path.join(arrel,'scripts/botigues/associacio-apps.json'));
  const {web,native}=comprovaCopiaNativa(arrel,plataforma),artifactSha=hash(fs.readFileSync(artefacte));
  const push={};
  for(const kind of ['native','web']){
    const report=kind+'-synthetic-smoke.txt',body='SYNTHETIC TEST FIXTURE; NO DEVICE OR PROVIDER OBSERVED';
    fs.writeFileSync(path.join(builds,report),body);
    push[kind]={schema:'sdp.botigues.fum.v1',kind,platform:plataforma,channel:'produccio',version:'1.0.0',build:'33',artifact_sha256:artifactSha,received:true,sounded:true,foreground:true,background:true,physical_device:true,operator:'synthetic fixture only',tested_at:new Date().toISOString(),report_path:report,report_sha256:hash(body),provider:kind==='web'?'webpush':plataforma==='ios'?'apns':'fcm',apns_environment:'production',vapid_configured:true};
  }
  fs.writeFileSync(path.join(builds,'preparacio-'+plataforma+'-1.0.0-33.json'),JSON.stringify({schema:'sdp.botigues.preparacio.v1',profile:'idea474-build33',platform:plataforma,channel:'produccio',version:'1.0.0',build:'33',commit,artifact_sha256:artifactSha,web_tree_sha256:web.sha256,native_tree_sha256:native.sha256,push_sql_reviewed:true,links:{verified_on_device:true,association_sha256:hash(association)},push}));
}
