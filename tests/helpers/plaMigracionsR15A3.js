/** Only the authentication release fixture: Claude R15-A3 deliberately defers
 * SQL2611080440. Full-source migration suites and the R15 dry verifier still
 * execute its canonical body separately. No shipping planner is changed.
 * T19 (v1.2.30): the /legal 2.7 (20261202090000, the Master date 2026-12-02,
 * NO aplicada) now carries its date and is applicable; like the 2.6, it waits
 * for the coordinated deployment (signups paused, web 2.7, then the SQL), so
 * this client2.5 fixture defers both, by exact file and sealed text hash. */
import assert from 'node:assert/strict';
import {creaPlaMigracions} from '../../tooling/node0/hidrata-postgres-node0.mjs';
import {VERSIO_POLITICA_PRIVACITAT} from '../../src/config/politicaPrivacitat.js';

const DIFERIDES=Object.freeze([
  ['2611080440','2611080440_politica_privacitat_2_6.sql','7db70d0101ef51d095ed94110ed560bbd010f62d7d1b8ccf6b0d3f6cc9901d4e'],
  ['20261202090000','20261202090000_politica_privacitat_2_7.sql','39691e450ec9b90f5d6d3b6323a8c47ad9309137d0b8bdf95799c8ab151e51a3']
]);

export function creaPlaMigracionsR15A3() {
  const source=creaPlaMigracions();
  assert.equal(VERSIO_POLITICA_PRIVACITAT,'2.5','A3 keeps client2.5 until coordinated deployment');
  const deferred=source.migrations.filter(m=>DIFERIDES.some(([version])=>m.version===version));
  assert.equal(deferred.length,DIFERIDES.length,'The exact deferred2.6 and2.7 sources must remain in the catalogue');
  for(const [version,file,textSha256] of DIFERIDES){
    const migration=deferred.find(m=>m.version===version);
    assert.equal(migration?.file,file);
    assert.ok(migration.sql.includes(textSha256),`${file} seals ${textSha256}`);
  }
  const migrations=source.migrations.filter(m=>!deferred.includes(m));
  assert.equal(migrations.length+DIFERIDES.length,source.migrations.length);
  return {...source,migrations,deferred,sourceMigrations:source.migrations};
}

export async function comprovaLedgerR15A3(query) {
  const plan=creaPlaMigracionsR15A3();
  const rows=await query('SELECT file,sha256 FROM node0.schema_migrations ORDER BY file');
  assert.deepEqual(rows,plan.migrations.map(m=>({file:m.file,sha256:m.sha256})).sort((a,b)=>a.file.localeCompare(b.file)));
  assert.equal(rows.length,plan.sourceMigrations.length-DIFERIDES.length,'Only the exact unapplied2.6 and2.7 migrations are deferred');
  assert.equal(rows.some(r=>plan.deferred.some(d=>d.file===r.file)),false);
  assert.equal((await query('SELECT private.versio_vigent() AS version'))[0].version,'2.5');
}
