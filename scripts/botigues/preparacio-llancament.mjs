/** IDEA-474 v3: paritat local obligatòria en tots els canals.
 * Preparació estricta en producció de versió1.2.29 build32 i de build33; no és un requisit general de les botigues.
 * Només lectura, sense xarxa ni secrets. Un rebut és una declaració de l'operador,
 * no una certificació independent del servei o del dispositiu remot.
 */
import fs from 'node:fs';
import path from 'node:path';
import { createHash } from 'node:crypto';
import { execFileSync } from 'node:child_process';

const sha = bytes => createHash('sha256').update(bytes).digest('hex');
const HEX = /^[a-f0-9]{64}$/;
const bad = code => { throw new Error(`IDEA474_${code}`); };
const object = value => value !== null && typeof value === 'object' && !Array.isArray(value);
const MAX_FILE = 64 * 1024 * 1024;
const MAX_TREE = 512 * 1024 * 1024;
const MAX_COUNT = 20000;
// Úniques addicions web de Capacitor admeses; un connector Cordova nou requerix revisió explícita.
const GENERATED = new Set(['capacitor.js', 'capacitor_plugins.js', 'cordova.js', 'cordova_plugins.js']);
const COPY = { android: 'android/app/src/main/assets/public', ios: 'ios/App/App/public' };

// Totes les components han de ser reals: ni el fitxer ni un directori pare són symlinks.
function realPath(file) {
  const absolute = path.resolve(file);
  if (fs.realpathSync(absolute) !== absolute) bad('symlink');
  return absolute;
}
function read(file, max = 256 * 1024) {
  realPath(file);
  const fd = fs.openSync(file, fs.constants.O_RDONLY | fs.constants.O_NOFOLLOW | fs.constants.O_NONBLOCK);
  try {
    const stat = fs.fstatSync(fd);
    if (!stat.isFile() || stat.nlink !== 1 || stat.size > max) bad('regular_file');
    const bytes = fs.readFileSync(fd);
    if (bytes.length > max) bad('file_size');
    return bytes;
  } finally { fs.closeSync(fd); }
}
function json(file) {
  // Rebut local de confiança; camps exactes llegits després de JSON.parse.
  try { return JSON.parse(read(file).toString('utf8')); } catch { bad('receipt_json'); }
}

/** Digest de rutes POSIX i digests de TOTS els fitxers, independent del mtime/ordre del SO. */
export function instantaniaArbre(dir) {
  dir = realPath(dir);
  if (!fs.statSync(dir).isDirectory()) bad('tree_required');
  const entries = [];
  let bytes = 0;
  function walk(current, prefix = '', depth = 0) {
    if (depth > 32) bad('tree_depth');
    for (const name of fs.readdirSync(current).sort()) {
      if (/[\x00-\x1f\x7f\\*?[\]]/.test(name)) bad('tree_name');
      const file = path.join(current, name), rel = prefix + name;
      const stat = fs.lstatSync(file);
      if (stat.isSymbolicLink()) bad('symlink');
      if (stat.isDirectory()) walk(file, rel + '/', depth + 1);
      else {
        if (!stat.isFile() || entries.length >= MAX_COUNT) bad('tree_bounds');
        const data = read(file, MAX_FILE);
        bytes += data.length;
        if (bytes > MAX_TREE) bad('tree_bounds');
        entries.push([rel, sha(data)]);
      }
    }
  }
  walk(dir);
  if (!entries.some(([name]) => name === 'index.html')) bad('index_required');
  return { sha256: sha(JSON.stringify(entries)), files: Object.fromEntries(entries), count: entries.length };
}

/** Compara tot dist-natiu (no sols index+segell); les addicions generades per Capacitor
 * també queden lligades al digest native_tree_sha256 del rebut. */
export function comprovaCopiaNativa(arrel, plataforma) {
  if (!Object.hasOwn(COPY, plataforma)) bad('platform');
  const web = instantaniaArbre(path.join(arrel, 'dist-natiu'));
  const native = instantaniaArbre(path.join(arrel, COPY[plataforma]));
  for (const [name, hash] of Object.entries(web.files)) if (native.files[name] !== hash) bad('native_copy');
  for (const name of Object.keys(native.files)) if (!Object.hasOwn(web.files, name) && !GENERATED.has(name)) bad('native_extra');
  return { web, native };
}

/** TOTS els recursos del binari final han de coincidir amb la còpia nativa prevalidada, inclosos els bridges generats.
 * unzip no extreu cap ruta: -p retorna només els membres exactes indicats.
 * Cap shell; temps i memòria fitats; noms wildcard rebutjats a instantaniaArbre.
 */
export function comprovaRecursosEmpaquetats(arrel, plataforma, artefacte, { executa = execFileSync, expectedNativeSha = null } = {}) {
  const { native } = comprovaCopiaNativa(arrel, plataforma);
  if (expectedNativeSha !== null && native.sha256 !== expectedNativeSha) bad('native_changed');
  const nativeDir = path.join(arrel, COPY[plataforma]);
  if (plataforma === 'ios') {
    const packed = instantaniaArbre(path.join(artefacte, 'public'));
    if (packed.sha256 !== native.sha256) bad('packed_asset');
  } else if (plataforma === 'android') {
    realPath(artefacte);
    const wanted = new Set(Object.keys(native.files).map(name => 'base/assets/public/' + name));
    // unzip concatena en ordre de directori central, no en ordre d'arguments.
    const listed = executa('unzip', ['-Z', '-1', artefacte],
      { timeout: 60000, maxBuffer: 2 * 1024 * 1024, encoding: 'utf8', stdio: ['ignore', 'pipe', 'pipe'] }).trimEnd().split('\n');
    const prefix = 'base/assets/public/';
    const publicFiles = listed.filter(name => name.startsWith(prefix) && !name.endsWith('/'));
    if (new Set(publicFiles).size !== publicFiles.length || publicFiles.some(name => !wanted.has(name))) bad('packed_extra');
    const members = listed.filter(name => wanted.has(name));
    if (members.length !== wanted.size || new Set(members).size !== members.length) bad('packed_asset');
    const output = executa('unzip', ['-p', artefacte, ...members],
      { timeout: 60000, maxBuffer: MAX_TREE, encoding: 'buffer', stdio: ['ignore', 'pipe', 'pipe'] });
    let offset = 0;
    for (const member of members) {
      const name = member.slice('base/assets/public/'.length);
      const original = read(path.join(nativeDir, name), MAX_FILE);
      if (sha(output.subarray(offset, offset + original.length)) !== native.files[name]) bad('packed_asset');
      offset += original.length;
    }
    if (offset !== output.length) bad('packed_asset');
  } else bad('platform');
  return true;
}

function proof(base, value, expected, now, kind) {
  if (!object(value) || value.schema !== 'sdp.botigues.fum.v1' || value.kind !== kind
    || value.platform !== expected.plataforma || value.channel !== expected.canal
    || value.version !== expected.versio || value.build !== String(expected.build)
    || value.artifact_sha256 !== expected.sha256 || value.received !== true || value.sounded !== true
    || value.foreground !== true || value.background !== true || value.physical_device !== true
    || typeof value.operator !== 'string' || value.operator.trim().length < 2 || value.operator.length > 120) bad('smoke_fields');
  const time = Date.parse(value.tested_at);
  if (!Number.isFinite(time) || new Date(time).toISOString() !== value.tested_at || time > now || now - time > 7 * 86400000) bad('smoke_time');
  const rel = value.report_path;
  if (typeof rel !== 'string' || !/^[a-zA-Z0-9_./-]{1,200}$/.test(rel) || rel.startsWith('/')
    || rel.split('/').some(s => !s || s === '.' || s === '..') || !HEX.test(value.report_sha256 ?? '')) bad('smoke_path');
  if (sha(read(path.join(base, rel), 2 * 1024 * 1024)) !== value.report_sha256) bad('smoke_report');
  if (kind === 'native' && (value.provider !== (expected.plataforma === 'ios' ? 'apns' : 'fcm')
    || (expected.plataforma === 'ios' && value.apns_environment !== 'production'))) bad('smoke_provider');
  if (kind === 'web' && (value.provider !== 'webpush' || value.vapid_configured !== true)) bad('smoke_provider');
}

/** Paritat de còpia per a tots els canals/releases. Preparació estricta local
 * únicament producció de versió1.2.29 build32 i de build33. No executa cap pujada.
 * El caller la invoca després de fixar el SHA de l'IPA/AAB i abans de qualsevol transport.
 * El rebut viu fora de Git dins SDP_BUILDS_DIR i ha de lligar el mateix artefacte i arbre.
 */
export function comprovaPreparacioLlancament({ arrel, carpetaBuilds, plataforma, versio, build, canal, sha256, commit, now = Date.now() }) {
  const readinessRequired = canal === 'produccio' && ((versio === '1.2.29' && String(build) === '32') || String(build) === '33');
  try {
    if (typeof versio !== 'string' || !/^(0|[1-9]\d*)\.(0|[1-9]\d*)\.(0|[1-9]\d*)$/.test(versio)
      || !['string','number'].includes(typeof build) || !/^[1-9]\d*$/.test(String(build)) || !Number.isSafeInteger(Number(build)) || !Object.hasOwn(COPY, plataforma) || !['intern', 'alpha', 'produccio'].includes(canal)
      || (plataforma === 'ios' && canal === 'alpha') || !HEX.test(sha256 ?? '') || !/^[a-f0-9]{40}$/.test(commit ?? '')
      || !Number.isSafeInteger(now)) bad('context');
    const copy = comprovaCopiaNativa(arrel, plataforma);
    if (!readinessRequired) return { required: true, readiness_required: false, ok: true, trust: 'local_tree_comparison',
      web_tree_sha256: copy.web.sha256, native_tree_sha256: copy.native.sha256 };
    if (!carpetaBuilds || !path.isAbsolute(carpetaBuilds)) bad('builds_dir');
    const base = realPath(carpetaBuilds);
    if (base === path.resolve(arrel) || base.startsWith(path.resolve(arrel) + path.sep)) bad('builds_outside_repo');
    const receipt = json(path.join(base, `preparacio-${plataforma}-${versio}-${build}.json`));
    if (!object(receipt) || receipt.schema !== 'sdp.botigues.preparacio.v1'
      || receipt.profile !== `idea474-build${build}` || receipt.platform !== plataforma || receipt.channel !== canal
      || receipt.version !== versio || receipt.build !== String(build) || receipt.commit !== commit
      || receipt.artifact_sha256 !== sha256 || receipt.web_tree_sha256 !== copy.web.sha256
      || receipt.native_tree_sha256 !== copy.native.sha256 || receipt.push_sql_reviewed !== true) bad('receipt_binding');
    const assoc = json(path.join(arrel, 'scripts/botigues/associacio-apps.json'));
    if (assoc.esquema !== 'sdp.associacio-apps.v1') bad('links_schema');
    if (plataforma === 'android' && (assoc.android?.package_name !== 'org.socdepoble.app'
      || !Array.isArray(assoc.android.sha256_cert_fingerprints) || !assoc.android.sha256_cert_fingerprints.length
      || !assoc.android.sha256_cert_fingerprints.every(x => /^(?:[0-9A-F]{2}:){31}[0-9A-F]{2}$/.test(x)))) bad('app_links');
    if (plataforma === 'ios' && (assoc.ios?.bundle_id !== 'org.socdepoble.app'
      || !Array.isArray(assoc.ios.team_ids) || !assoc.ios.team_ids.length
      || !assoc.ios.team_ids.every(x => /^[A-Z0-9]{10}$/.test(x)))) bad('universal_links');
    if (!object(receipt.links) || receipt.links.verified_on_device !== true || receipt.links.association_sha256 !== sha(read(path.join(arrel, 'scripts/botigues/associacio-apps.json')))) bad('links_binding');
    const expected = { plataforma, canal, versio, build, sha256 };
    proof(base, receipt.push?.native, expected, now, 'native');
    proof(base, receipt.push?.web, expected, now, 'web');
    return { required: true, readiness_required: true, ok: true, trust: 'local_operator_attestation', web_tree_sha256: copy.web.sha256, native_tree_sha256: copy.native.sha256 };
  } catch (error) {
    // Cap missatge de JSON o del sistema de fitxers (podria exposar una ruta privada o contingut).
    return { required: true, readiness_required: readinessRequired, ok: false, trust: readinessRequired ? 'local_operator_attestation' : 'local_tree_comparison', error: /^IDEA474_[a-z_]+$/.test(error?.message ?? '') ? error.message : 'IDEA474_evidence_unavailable' };
  }
}
