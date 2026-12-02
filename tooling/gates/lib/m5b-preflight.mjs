/** SQL146/M5-B: offline, bounded catalogue comparison. No SQL input is executed. */
import fs from 'node:fs';
import path from 'node:path';
import {fileURLToPath} from 'node:url';
import {createHash} from 'node:crypto';
import {canonical, parseStrictJson} from './radiografia-snapshot.mjs';

export const MAX_CATALOG_BYTES = 1024 * 1024;
export const MAX_CATALOG_AGE_MS = 5 * 60 * 1000;
export const MAX_FUTURE_SKEW_MS = 30 * 1000;
// v1.2.30 · KIT_S5 i KIT_S6 afigen a supabase/ordre_desplegament.json les regles de reaplicació de 20261201164000 i de
// 20261201213000 (cap regla de 20261130040000 no canvia; la font SQL146 i la consulta conserven els bytes): el manifest torna
// a fixar el pla de l'arbre de T16 89b4c8442 (ee7857b8…, abans 88e06375… de 55bd) i el catàleg de 151 (abans 149). Era 562ccb69….
// v1.2.30 · Gauntlet final M5B-BASE-COMMIT: base_commit apunta al commit real 89b4c8442 (mateix arbre que la còpia de prova 0fa7a4b88).
// v1.2.30 · T19 · La /legal 2.7 (20261202090000, append-only, posterior a totes) porta el catàleg a 152; la font SQL146, la
// consulta, l'ordre i l'ordinal 146 conserven els bytes i base_commit (89b4c8442, que les conté) no es mou. Era 706f8598….
// v1.2.30 · T20 · costura M5-B: base_commit passa a 08548c35c (T19), que segella el catàleg de 152 i conté les tres fonts
// fixades amb els mateixos bytes. Era 3b2c72a1….
export const EXPECTED_SHA256 = 'ae7b31586c3b70ac395f5a258507b4d17c561f1bbcb4c2d93ad5238ece3eeb6d';
const EXPECTED_FILE = fileURLToPath(new URL('./m5b-expected.v1.json', import.meta.url));
const QUERY_FILE = fileURLToPath(new URL('../../../scripts/supabase/m5b-preflight-catalog.sql', import.meta.url));
const SOURCE_FILE = fileURLToPath(new URL('../../../supabase/migrations/20261130040000_m5b_fk_i_xat_mur_indexos.sql', import.meta.url));
const ORDER_FILE = fileURLToPath(new URL('../../../supabase/ordre_desplegament.json', import.meta.url));
const RESULT = 'sdp.m5b.preflight.result.v1';
const hash = value => createHash('sha256').update(value).digest('hex');
const reject = code => { throw Object.assign(new Error(code), {safeCode: code}); };
const isObject = value => value !== null && typeof value === 'object' && !Array.isArray(value);
const sameKeys = (value, keys) => isObject(value) && Object.keys(value).sort().join('|') === [...keys].sort().join('|');
const exact = (a,b) => canonical(a) === canonical(b);

/** Reject symlinks, special files, hardlinks, oversized reads and observed replacement. */
export function readCatalogueText(file) {
  let fd;
  try {
    if (typeof file !== 'string' || !path.isAbsolute(file) || file.length > 4096) reject('catalog_file_invalid');
    const components = file.split(path.sep).filter(Boolean);
    const parents = [];
    let cursor = path.parse(file).root;
    for (let n=0; n<components.length; n+=1) {
      cursor = path.join(cursor,components[n]);
      const stat = fs.lstatSync(cursor);
      if (stat.isSymbolicLink()) reject('catalog_symlink_rejected');
      if (n<components.length-1) {
        if (!stat.isDirectory()) reject('catalog_file_invalid');
        parents.push([cursor,stat.dev,stat.ino]);
      }
    }
    const before = fs.lstatSync(file);
    if (!before.isFile() || before.nlink!==1) reject('catalog_regular_file_required');
    if (before.size>MAX_CATALOG_BYTES) reject('catalog_size_limit');
    fd = fs.openSync(file,fs.constants.O_RDONLY|fs.constants.O_NOFOLLOW|fs.constants.O_NONBLOCK);
    const opened = fs.fstatSync(fd);
    if (!opened.isFile() || opened.nlink!==1 || opened.dev!==before.dev || opened.ino!==before.ino) reject('catalog_file_changed');
    const buffer=Buffer.alloc(MAX_CATALOG_BYTES+1);
    let used=0, read;
    do { read=fs.readSync(fd,buffer,used,buffer.length-used,null); used+=read; } while (read && used<buffer.length);
    if (used>MAX_CATALOG_BYTES) reject('catalog_size_limit');
    const after=fs.fstatSync(fd), named=fs.lstatSync(file);
    for (const [parent,dev,ino] of parents) {
      const current=fs.lstatSync(parent);
      if (current.isSymbolicLink() || !current.isDirectory() || current.dev!==dev || current.ino!==ino) reject('catalog_file_changed');
    }
    for (const stat of [after,named]) {
      if (!stat.isFile() || stat.nlink!==1 || stat.dev!==before.dev || stat.ino!==before.ino
          || stat.size!==before.size || stat.mtimeMs!==before.mtimeMs || stat.ctimeMs!==before.ctimeMs) reject('catalog_file_changed');
    }
    if (used!==before.size) reject('catalog_file_changed');
    try { return new TextDecoder('utf-8',{fatal:true}).decode(buffer.subarray(0,used)); }
    catch { reject('catalog_utf8_invalid'); }
  } catch (error) {
    if (error.safeCode) throw error;
    reject('catalog_read_failed');
  } finally { if (fd!==undefined) fs.closeSync(fd); }
}

/** Local reviewed manifest, source migration, deployment order and probe are all byte-pinned. */
function trustedArtifacts() {
  let expectedText, query, source, order;
  try {
    expectedText=readCatalogueText(EXPECTED_FILE);
    query=readCatalogueText(QUERY_FILE);
    source=readCatalogueText(SOURCE_FILE);
    order=readCatalogueText(ORDER_FILE);
  } catch { reject('expected_artifact_unavailable'); }
  if (hash(expectedText)!==EXPECTED_SHA256) reject('expected_manifest_drift');
  const expected=parseStrictJson(expectedText);
  if (hash(query)!==expected.query_sha256 || hash(source)!==expected.source_migration_sha256
      || hash(order)!==expected.source_order_sha256) reject('expected_source_drift');
  return {expected,query};
}

export function catalogueQuery() { return trustedArtifacts().query; }
export function expectedIdentity() {
  const {expected}=trustedArtifacts();
  return {manifest_sha256:EXPECTED_SHA256,base_commit:expected.base_commit,
    source_migration_sha256:expected.source_migration_sha256,order_sha256:expected.source_order_sha256,
    ordinal:expected.source_ordinal,catalog_count:expected.source_catalog_count,
    query_sha256:expected.query_sha256,locally_tested_postgres_major:expected.locally_tested_postgres_major};
}

function schema(catalog, expected) {
  if (!sameKeys(catalog,['format','server_version_num','captured_at','tables','indexes'])
      || catalog.format!=='sdp.m5b.catalog.v1' || !Number.isSafeInteger(catalog.server_version_num)
      || !/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}\.\d{3}Z$/.test(catalog.captured_at)
      || !Number.isFinite(Date.parse(catalog.captured_at))
      || new Date(catalog.captured_at).toISOString()!==catalog.captured_at
      || !Array.isArray(catalog.tables) || catalog.tables.length!==2
      || !Array.isArray(catalog.indexes) || catalog.indexes.length!==3) reject('catalog_schema_invalid');
  const major=Math.floor(catalog.server_version_num/10000);
  if (!expected.accepted_postgres_majors.includes(major)) reject('postgres_profile_unsupported');
  for (const [rows, wanted, fields] of [[catalog.tables,expected.tables,['schema','name','present','kind','columns']],
    [catalog.indexes,expected.indexes,['schema','name','present','definition']]]) {
    const seen=new Set();
    for (const row of rows) {
      if (!sameKeys(row,fields) || typeof row.schema!=='string' || typeof row.name!=='string'
          || typeof row.present!=='boolean') reject('catalog_schema_invalid');
      const key=`${row.schema}.${row.name}`;
      if (seen.has(key) || !wanted.some(w=>w.schema===row.schema && w.name===row.name)) reject('catalog_identity_invalid');
      seen.add(key);
      if (fields.includes('definition')) {
        if (row.present && !isObject(row.definition) || !row.present && row.definition!==null) reject('catalog_schema_invalid');
      } else if (!Array.isArray(row.columns) || row.columns.length>7 || ![null,'r','p','v','m','f'].includes(row.kind)) reject('catalog_schema_invalid');
    }
  }
}

const safeCodes=new Set(['catalog_file_invalid','catalog_symlink_rejected','catalog_regular_file_required',
  'catalog_size_limit','catalog_file_changed','catalog_utf8_invalid','catalog_read_failed',
  'expected_artifact_unavailable','expected_manifest_drift','expected_source_drift',
  'catalog_schema_invalid','catalog_identity_invalid','postgres_profile_unsupported','phase_invalid',
  'catalog_stale','catalog_future','clock_invalid']);
const parserCodes=new Set(['snapshot_size_limit','snapshot_json_invalid','snapshot_string_limit','snapshot_depth_limit',
  'snapshot_node_limit','snapshot_duplicate_key','snapshot_forbidden_key','snapshot_array_limit','snapshot_number_invalid']);

export function rejectedResult(error) {
  const code=error?.safeCode;
  const action=code==='postgres_profile_unsupported'
    ? 'No apliques SQL: conserva server_version_num i demana un perfil revisat per a eixa versió.'
    : ['catalog_stale','catalog_future','clock_invalid'].includes(code)
      ? 'No apliques SQL: refresca la captura amb --sql i comprova els rellotges UTC locals i del servidor (5 minuts màxim, 30 segons de marge futur).'
    : code?.startsWith('expected_')
      ? 'No apliques SQL: restaura o revisa els bytes locals pinats de la font, ordre, consulta i manifest.'
      : 'Torna a generar el JSON íntegre amb --sql i guarda’l en un fitxer regular absolut; no retalles files ni canvies camps.';
  return {format:RESULT,ok:false,status:'INPUT_REJECTED',code:safeCodes.has(code)?code:
    parserCodes.has(code)?code.replace(/^snapshot_/,'catalog_'):'catalog_invalid',
  action,observed_only:true,authorizes_remote_sql:false,repair_performed:false};
}

/** Only text is accepted: no getter-bearing objects, executable imports or supplied expected policy. */
export function verifyCatalogueText(text,{phase,nowMs=Date.now()}={}) {
  try {
    if (!['before','after'].includes(phase)) reject('phase_invalid');
    if (!Number.isSafeInteger(nowMs) || nowMs<0 || !Number.isFinite(new Date(nowMs).getTime())) reject('clock_invalid');
    if (typeof text!=='string' || Buffer.byteLength(text)>MAX_CATALOG_BYTES) reject('catalog_size_limit');
    const {expected}=trustedArtifacts();
    const catalog=parseStrictJson(text);
    schema(catalog,expected);
    const ageMs=nowMs-Date.parse(catalog.captured_at);
    if (ageMs>MAX_CATALOG_AGE_MS) reject('catalog_stale');
    if (ageMs < -MAX_FUTURE_SKEW_MS) reject('catalog_future');
    const issues=[];
    for (const wanted of expected.tables) {
      const actual=catalog.tables.find(row=>row.schema===wanted.schema && row.name===wanted.name);
      if (!exact(actual,wanted)) issues.push({code:'TABLE_DRIFT',object:`${wanted.schema}.${wanted.name}`});
    }
    let absent=0;
    for (const wanted of expected.indexes) {
      const actual=catalog.indexes.find(row=>row.schema===wanted.schema && row.name===wanted.name);
      if (!actual.present) {
        absent+=1;
        if (phase==='after') issues.push({code:'INDEX_MISSING',object:`${wanted.schema}.${wanted.name}`});
      } else if (!exact(actual,wanted)) issues.push({code:'INDEX_DRIFT',object:`${wanted.schema}.${wanted.name}`});
    }
    return {format:RESULT,ok:issues.length===0,status:issues.length?'OBSERVED_DRIFT':phase==='before'?'OBSERVED_SAFE_PREIMAGE':'OBSERVED_EXACT_INDEXES',
      phase,issues,missing_indexes:absent,present_indexes:3-absent,catalog_sha256:hash(text),expected_manifest_sha256:EXPECTED_SHA256,
      base_commit:expected.base_commit,migration_ordinal:146,server_version_num:catalog.server_version_num,captured_at:catalog.captured_at,
      captured_age_ms:ageMs,max_age_ms:MAX_CATALOG_AGE_MS,allowed_future_skew_ms:MAX_FUTURE_SKEW_MS,
      action:issues.length?'No apliques SQL146: contrasta els objectes indicats amb la font pinada; esta guarda no repara cap objecte.':
        'Conserva este resultat com a observació local. Una aplicació remota requerix captura recent i ordre humana vigent.',
      observed_only:true,authorizes_remote_sql:false,repair_performed:false,
      limits:['Capture is not authenticated and may become stale; the human operator must capture it immediately before SQL.',
        'Exact scoped definitions are checked; no data cardinality, performance, RLS or complete database safety claim.',
        'PG17 catalogue layout accepted by exact comparison; native execution reproduced on PG18.6 only.']};
  } catch (error) { return rejectedResult(error); }
}
