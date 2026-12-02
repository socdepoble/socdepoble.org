import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import os from 'node:os';
import {fileURLToPath} from 'node:url';
import {spawnSync} from 'node:child_process';
import {verifyCatalogueText, readCatalogueText, catalogueQuery, expectedIdentity, MAX_CATALOG_BYTES,
  MAX_CATALOG_AGE_MS,MAX_FUTURE_SKEW_MS} from '../tooling/gates/lib/m5b-preflight.mjs';
import {creaPlaMigracions} from '../tooling/node0/hidrata-postgres-node0.mjs';

const root=path.resolve(path.dirname(fileURLToPath(import.meta.url)),'..');
const baseline=JSON.parse(fs.readFileSync(new URL('./fixtures/m5b-preflight/canonical-pg18.json',import.meta.url),'utf8'));
const capturedMs=Date.parse(baseline.captured_at);
const clone=value=>JSON.parse(JSON.stringify(value));
const check=(value,phase='after',nowMs=capturedMs)=>verifyCatalogueText(JSON.stringify(value),{phase,nowMs});
const drift=result=>{assert.equal(result.ok,false);assert.equal(result.status,'OBSERVED_DRIFT');};
const invalid=result=>{assert.equal(result.ok,false);assert.equal(result.status,'INPUT_REJECTED');};

test('canonical three indexes match source-derived manifest, scoped observation only',()=>{
  const result=check(baseline);assert.equal(result.ok,true);assert.equal(result.present_indexes,3);
  assert.equal(result.authorizes_remote_sql,false);assert.equal(result.repair_performed,false);
  assert.equal(expectedIdentity().ordinal,146);
  // v1.2.30 · El recompte i l'ordinal del manifest es contrasten amb el catàleg real (151 amb les candidates S5 i S6), no
  // només amb el hash del pla d'ordre: un manifest que fixe un pla d'ordre amb un recompte vell no passa.
  const pla=creaPlaMigracions().migrations,identity=expectedIdentity();
  // T19 · La /legal 2.7 (20261202090000, append-only darrere d'S5 i d'S6) porta el catàleg real a 152.
  assert.equal(identity.catalog_count,pla.length);assert.equal(identity.catalog_count,152);
  assert.equal(pla[identity.ordinal-1].version,'20261130040000');
});
test('before admits explicit absence with exact source tables; after requires all three',()=>{
  const c=clone(baseline);for(const row of c.indexes){row.present=false;row.definition=null;}
  assert.equal(check(c,'before').ok,true);assert.equal(check(c,'before').missing_indexes,3);drift(check(c));
});
test('before admits mixed absent/canonical indexes without repairing anything',()=>{
  const c=clone(baseline);c.indexes[0].present=false;c.indexes[0].definition=null;
  assert.equal(check(c,'before').ok,true);drift(check(c));
});
test('array order does not change object identity coverage',()=>{
  const c=clone(baseline);c.indexes.reverse();c.tables.reverse();assert.equal(check(c).ok,true);
});

for(const [field,value] of Object.entries({access_method:'hash',table_name:'other_table',table_schema:'private',
  relation_kind:'I',partition:true,unique:true,primary:true,exclusion:true,immediate:false,valid:false,ready:false,
  live:false,replica_identity:true,nulls_not_distinct:true,key_count:2,attribute_count:5,
  predicate:'(deleted_at IS NULL)',expressions:'lower(section_id)'})) {
  test(`index descriptor drift ${field} fails closed before and after`,()=>{
    const c=clone(baseline);c.indexes[2].definition[field]=value;
    drift(check(c,'before'));drift(check(c));
  });
}
for(const [field,value] of Object.entries({column:'id',opclass:'pg_catalog.text_pattern_ops',options:3,
  position:4,collation:'pg_catalog.C',key:false,key_definition:'lower(section_id)'})) {
  test(`key descriptor drift ${field} fails closed`,()=>{
    const c=clone(baseline);c.indexes[2].definition.keys[1][field]=value;drift(check(c));
  });
}
test('same-name id-only index from X1 collision is rejected',()=>{
  const c=clone(baseline),d=c.indexes[2].definition;
  d.keys=[clone(d.keys[3])];d.keys[0].position=1;d.keys[0].options=0;
  d.key_count=1;d.attribute_count=1;d.predicate=null;drift(check(c,'before'));
});
test('unknown index metadata fields cannot be ignored',()=>{
  const c=clone(baseline);c.indexes[0].definition.unknown='ignored?';drift(check(c));
});
for(const change of [c=>c.indexes.pop(),c=>c.indexes.push(clone(c.indexes[0])),
  c=>{c.indexes[1]=clone(c.indexes[0]);},c=>{c.indexes[0].schema='public';},
  c=>{c.indexes[0].name='impostor';},c=>{delete c.indexes[0].present;},
  c=>{c.indexes[0].present=false;},c=>{c.indexes[0].definition=null;},
  c=>{c.tables.pop();},c=>{c.tables[1]=clone(c.tables[0]);},
  c=>{c.extra=true;},c=>{delete c.captured_at;},c=>{c.captured_at='2026-02-31T00:00:00.000Z';},
  c=>{c.server_version_num=180006.1;}]) {
  test(`incomplete/ambiguous catalogue rejected ${change}`,()=>{const c=clone(baseline);change(c);invalid(check(c));});
}
for(const [field,value] of Object.entries({kind:'p',present:false,columns:[]})) {
  test(`source table drift ${field} is rejected`,()=>{
    const c=clone(baseline);c.tables[1][field]=value;drift(check(c));
  });
}
for(const [field,value] of Object.entries({name:'other',type:'text',not_null:false,collation:'pg_catalog.C'})) {
  test(`source column drift ${field} is rejected`,()=>{
    const c=clone(baseline);c.tables[1].columns[0][field]=value;drift(check(c));
  });
}
test('supported PG17 projection must still match every structural field',()=>{
  const c=clone(baseline);c.server_version_num=170006;assert.equal(check(c).ok,true);
  c.indexes[0].definition.valid=false;drift(check(c));
});
test('unknown PostgreSQL major is actionable fail-closed result',()=>{
  const c=clone(baseline);c.server_version_num=190000;const r=check(c);invalid(r);assert.equal(r.code,'postgres_profile_unsupported');
});
test('capture older than fixed five minutes is rejected; exact boundary accepted',()=>{
  assert.equal(check(baseline,'before',capturedMs+MAX_CATALOG_AGE_MS).ok,true);
  const result=check(baseline,'before',capturedMs+MAX_CATALOG_AGE_MS+1);invalid(result);assert.equal(result.code,'catalog_stale');
  assert.match(result.action,/refresca/);
});
test('future capture beyond thirty seconds is rejected; exact skew boundary accepted',()=>{
  assert.equal(check(baseline,'before',capturedMs-MAX_FUTURE_SKEW_MS).ok,true);
  const result=check(baseline,'after',capturedMs-MAX_FUTURE_SKEW_MS-1);invalid(result);assert.equal(result.code,'catalog_future');
});
test('invalid local clocks fail closed; JSON cannot override the local time or age budget',()=>{
  for(const nowMs of [-1,NaN,Infinity,1.5,9007199254740991,'2026'])assert.equal(check(baseline,'before',nowMs).code,'clock_invalid');
  const c=clone(baseline);c.nowMs=capturedMs;c.max_age_ms=Number.MAX_SAFE_INTEGER;invalid(check(c,'before',capturedMs+MAX_CATALOG_AGE_MS+1));
  const old=clone(baseline);old.captured_at='2020-01-01T00:00:00.000Z';assert.equal(check(old).code,'catalog_stale');
});
test('phase must be explicit, never inferred from incomplete data',()=>invalid(verifyCatalogueText(JSON.stringify(baseline))));
test('duplicate root, escaped duplicate and dangerous prototype names rejected',()=>{
  for(const text of ['{"format":1,"format":2}','{"f\\u006frmat":1,"format":2}',
    '{"__proto__":{"polluted":true}}','{"constructor":{}}','{"prototype":{}}'])invalid(verifyCatalogueText(text,{phase:'before'}));
  assert.equal({}.polluted,undefined);
});
test('fractional/exponent integer inputs rejected before rounding',()=>{
  for(const value of ['180006.0','180006e0','9007199254740993']) {
    const text=JSON.stringify(baseline).replace('180006',value);invalid(verifyCatalogueText(text,{phase:'after'}));
  }
});
test('SQL/JS text in catalogue is only compared, never executed or echoed',()=>{
  const c=clone(baseline);c.indexes[2].definition.predicate='DROP TABLE public.profiles; process.exit(99); secret-X1';
  const r=check(c);drift(r);assert.doesNotMatch(JSON.stringify(r),/secret-X1|DROP TABLE|process.exit/);
});
test('non-text objects with getters never execute',()=>{
  let called=false;const r=verifyCatalogueText({get format(){called=true;return 'x';}},{phase:'after'});
  invalid(r);assert.equal(called,false);
});
test('byte and nesting budgets reject hostile input',()=>{
  invalid(verifyCatalogueText(' '.repeat(MAX_CATALOG_BYTES+1),{phase:'before'}));
  invalid(verifyCatalogueText('['.repeat(30)+'0'+']'.repeat(30),{phase:'before'}));
});

function tmp(t) {
  const dir=fs.mkdtempSync(path.join(fs.realpathSync(os.tmpdir()),'m5b-check-'));
  t.after(()=>fs.rmSync(dir,{recursive:true,force:true}));return dir;
}
test('file input denies symlink, parent symlink, hardlink, directory and invalid UTF8',t=>{
  const dir=tmp(t),file=path.join(dir,'source.json');fs.writeFileSync(file,JSON.stringify(baseline));
  fs.symlinkSync(file,path.join(dir,'alias.json'));assert.throws(()=>readCatalogueText(path.join(dir,'alias.json')));
  fs.mkdirSync(path.join(dir,'nested'));fs.writeFileSync(path.join(dir,'nested/data.json'),'{}');
  fs.symlinkSync(path.join(dir,'nested'),path.join(dir,'alias-dir'));assert.throws(()=>readCatalogueText(path.join(dir,'alias-dir/data.json')));
  fs.linkSync(file,path.join(dir,'hard.json'));assert.throws(()=>readCatalogueText(file));
  assert.throws(()=>readCatalogueText(dir));assert.throws(()=>readCatalogueText('relative.json'));
  const utf=path.join(dir,'utf.json');fs.writeFileSync(utf,Buffer.from([0xc3,0x28]));assert.throws(()=>readCatalogueText(utf));
});
test('bounded file read refuses oversized catalogue',t=>{
  const file=path.join(tmp(t),'large.json');fs.writeFileSync(file,' '.repeat(MAX_CATALOG_BYTES+1));assert.throws(()=>readCatalogueText(file));
});
test('CLI only emits local fixed SQL/identity and has distinct closed exit codes',t=>{
  const fresh=clone(baseline);fresh.captured_at=new Date().toISOString();
  const file=path.join(tmp(t),'capture.json');fs.writeFileSync(file,JSON.stringify(fresh));
  const cli=path.join(root,'tooling/gates/verifica-m5b-preflight.mjs');
  const run=args=>spawnSync(process.execPath,[cli,...args],{encoding:'utf8'});
  assert.equal(run(['--catalog',file,'--phase','after']).status,0);
  const c=clone(fresh);c.indexes[0].definition.valid=false;fs.writeFileSync(file,JSON.stringify(c));
  assert.equal(run(['--catalog',file,'--phase','before']).status,1);
  fs.writeFileSync(file,'{"x":1,"x":2}');assert.equal(run(['--catalog',file,'--phase','after']).status,2);
  assert.equal(run(['--apply']).status,2);assert.equal(run(['--catalog',file,'--phase','auto']).status,2);
  assert.equal(run(['--sql']).stdout,catalogueQuery());assert.equal(run(['--identity']).status,0);
});
test('local expected manifest, query, migration and deployment order are byte-pinned',t=>{
  const copy=tmp(t),paths=['tooling/gates/lib/m5b-preflight.mjs','tooling/gates/lib/radiografia-snapshot.mjs',
    'tooling/gates/lib/m5b-expected.v1.json','scripts/supabase/m5b-preflight-catalog.sql',
    'tooling/gates/verifica-m5b-preflight.mjs','supabase/migrations/20261130040000_m5b_fk_i_xat_mur_indexos.sql','supabase/ordre_desplegament.json'];
  for(const rel of paths){fs.mkdirSync(path.dirname(path.join(copy,rel)),{recursive:true});fs.copyFileSync(path.join(root,rel),path.join(copy,rel));}
  const cli=path.join(copy,'tooling/gates/verifica-m5b-preflight.mjs');
  for(const rel of paths.filter(p=>/expected.v1.json|catalog.sql|m5b_fk_i_xat|ordre_desplegament/.test(p))){
    const file=path.join(copy,rel),bytes=fs.readFileSync(file);fs.appendFileSync(file,'\n');
    const r=spawnSync(process.execPath,[cli,'--identity'],{encoding:'utf8'});assert.equal(r.status,2,rel);
    assert.match(JSON.parse(r.stdout).code,/expected_manifest_drift|expected_source_drift/);fs.writeFileSync(file,bytes);
  }
});
