/** Explicit native-only regression: disposable PostgreSQL cluster; never PGHOST or a remote connection. */
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import os from 'node:os';
import {fileURLToPath,pathToFileURL} from 'node:url';
import {createHash} from 'node:crypto';
import {startLocalPostgres} from './fixtures/postgres-local.mjs';
import {catalogueQuery, expectedIdentity, verifyCatalogueText} from '../tooling/gates/lib/m5b-preflight.mjs';

const root=path.resolve(path.dirname(fileURLToPath(import.meta.url)),'..');
const reference=process.env.SDP_M5B_REFERENCE_ROOT?fs.realpathSync(process.env.SDP_M5B_REFERENCE_ROOT):root;
const sha=value=>createHash('sha256').update(value).digest('hex');
const identity=expectedIdentity();
const migration='supabase/migrations/20261130040000_m5b_fk_i_xat_mur_indexos.sql';
assert.equal(sha(fs.readFileSync(path.join(reference,migration))),identity.source_migration_sha256,'reference source must match pinned55bd');
assert.equal(sha(fs.readFileSync(path.join(reference,'supabase/ordre_desplegament.json'))),identity.order_sha256);
const {creaPlaMigracions,generaSql,preparaHidratacio}=await import(pathToFileURL(path.join(reference,'tooling/node0/hidrata-postgres-node0.mjs')));
const partial="section_id in ('mur', 'mercat', 'events', 'multimedia') and visibility='public' and moderation_state='visible' and deleted_at is null";
const names={fk:'idx_m5b_fk_page_taxonomy_audit_actor',all:'idx_m5b_mur_public_tenant_created_id',section:'idx_m5b_mur_public_tenant_sec_created_id'};

test('native PG18 M5-B: real catalogue source, double apply, SQL-shape and metadata mutants', {timeout:180000}, async t=>{
  const dir=fs.mkdtempSync(path.join(fs.realpathSync(os.tmpdir()),'m5b-native-'));
  const cluster=await startLocalPostgres({dataRoot:dir});
  t.after(async()=>{await cluster.close();fs.rmSync(dir,{recursive:true,force:true});});
  const db=cluster.db;
  assert.equal((await db.query('select inet_server_addr() as addr')).rows[0].addr,null);
  const version=(await db.query('select version() as version')).rows[0].version;
  assert.match(version,/PostgreSQL 18\.6(?:\s|$)/);
  // v1.2.30 · KIT_S5 i KIT_S6 · el catàleg real passa de 149 a 151 (20261201164000 i 20261201213000, NO aplicades), després
  // de les sis de la v1.2.29; la font SQL146 conserva el seu ordinal i els seus bytes.
  // v1.2.30 · T19 · la /legal 2.7 (20261202090000, NO aplicada) porta el catàleg a 152, append-only darrere d'S5 i d'S6; la
  // referència exacta és l'arbre que segella eixe catàleg: el T19 08548c35c (89b4c8442 en té 151).
  const plan=creaPlaMigracions({root:reference});assert.equal(plan.migrations.length,152);assert.equal(plan.migrations.length,identity.catalog_count);
  assert.equal(plan.migrations[145].version,'20261130040000');
  assert.deepEqual(plan.migrations.slice(-9).map(m=>m.version),['20261129165500','20261130030000','20261130040000','20261130050000','20261130060000','20261130070000','20261201164000','20261201213000','20261202090000']);
  await db.query(generaSql(plan,await preparaHidratacio({root:reference}),{advisoryLock:false}));
  const sql=fs.readFileSync(path.join(root,migration),'utf8');
  const capture=async()=> (await db.query(catalogueQuery())).rows[0].m5b_catalog;
  const check=async phase=>verifyCatalogueText(JSON.stringify(await capture()),{phase});
  const cases=[];
  await t.test('canonical152 catalogue and M5-B double reapplication preserve definitions',async()=>{
    const before=await capture();assert.equal((await check('after')).ok,true);
    await db.query(sql);await db.query(sql);
    const after=await capture();assert.deepEqual(after.tables,before.tables);assert.deepEqual(after.indexes,before.indexes);
  });
  await t.test('genuinely absent three indexes are a safe scoped preimage only',async()=>{
    await db.query(`DROP INDEX private.${names.fk},public.${names.all},public.${names.section}`);
    assert.equal((await check('before')).ok,true);assert.equal((await check('after')).ok,false);
    await db.query(sql);assert.equal((await check('after')).ok,true);
  });

  const variants=[
    ['id-only same-name collision',`CREATE INDEX ${names.section} ON public.section_submissions(id)`],
    ['column composition',`CREATE INDEX ${names.section} ON public.section_submissions(tenant_id,id,created_at desc,section_id) WHERE ${partial}`],
    ['predicate missing source clauses',`CREATE INDEX ${names.section} ON public.section_submissions(tenant_id,section_id,created_at desc,id desc) WHERE visibility='public'`],
    ['opclass',`CREATE INDEX ${names.section} ON public.section_submissions(tenant_id,section_id text_pattern_ops,created_at desc,id desc) WHERE ${partial}`],
    ['collation',`CREATE INDEX ${names.section} ON public.section_submissions(tenant_id,section_id COLLATE "C",created_at desc,id desc) WHERE ${partial}`],
    ['ascending key',`CREATE INDEX ${names.section} ON public.section_submissions(tenant_id,section_id,created_at,id desc) WHERE ${partial}`],
    ['NULLS LAST key',`CREATE INDEX ${names.section} ON public.section_submissions(tenant_id,section_id,created_at desc nulls last,id desc) WHERE ${partial}`],
    ['uniqueness',`CREATE UNIQUE INDEX ${names.section} ON public.section_submissions(tenant_id,section_id,created_at desc,id desc) WHERE ${partial}`],
    ['INCLUDE extra column',`CREATE INDEX ${names.section} ON public.section_submissions(tenant_id,section_id,created_at desc,id desc) INCLUDE(visibility) WHERE ${partial}`],
    ['expression key',`CREATE INDEX ${names.section} ON public.section_submissions(tenant_id,lower(section_id),created_at desc,id desc) WHERE ${partial}`]
  ];
  for(const [name,ddl]of variants)await t.test(`native SQL mutant ${name}`,async()=>{
    await db.query(`DROP INDEX public.${names.section}`);await db.query(ddl);
    const mutated=await capture(),before=await check('before');assert.equal(before.ok,false);assert.equal(before.status,'OBSERVED_DRIFT');
    await db.query(sql);assert.equal((await check('after')).ok,false,'IF NOT EXISTS must not hide preflight drift');
    cases.push({name,ddl,catalog_sha256:sha(JSON.stringify(mutated)),rejected:true});
    await db.query(`DROP INDEX public.${names.section}`);await db.query(sql);assert.equal((await check('after')).ok,true);
  });
  await t.test('native access-method mutant on the FK index',async()=>{
    await db.query(`DROP INDEX private.${names.fk}; CREATE INDEX ${names.fk} ON private.page_taxonomy_audit USING hash(actor_id)`);
    assert.equal((await check('before')).ok,false);
    await db.query(`DROP INDEX private.${names.fk}`);await db.query(sql);assert.equal((await check('after')).ok,true);
  });
  await t.test('same name and columns on a different table cannot pass',async()=>{
    await db.query(`CREATE TABLE public.m5b_wrong_table (tenant_id uuid,section_id text,created_at timestamptz,id uuid,visibility text,moderation_state text,deleted_at timestamptz);
      DROP INDEX public.${names.section};CREATE INDEX ${names.section} ON public.m5b_wrong_table(tenant_id,section_id,created_at desc,id desc) WHERE ${partial}`);
    assert.equal((await check('before')).ok,false);
    await db.query('DROP TABLE public.m5b_wrong_table');await db.query(sql);assert.equal((await check('after')).ok,true);
  });
  await t.test('same-name non-index relation is detected by catalogue probe',async()=>{
    await db.query(`DROP INDEX public.${names.section};CREATE TABLE public.${names.section}(id integer)`);
    assert.equal((await check('before')).ok,false);
    await db.query(`DROP TABLE public.${names.section}`);await db.query(sql);
  });
  // Deliberate system-catalogue mutants only in this freshly created Unix-socket cluster.
  // Each flag change is rolled back; the checker itself never issues a mutation or a repair.
  for(const field of ['indisvalid','indisready','indislive','indisunique','indisprimary','indisexclusion','indimmediate','indisreplident','indnullsnotdistinct']) {
    await t.test(`native catalogue metadata mutant ${field}`,async()=>{
      await db.query('BEGIN');
      try {
        await db.query(`UPDATE pg_catalog.pg_index SET ${field}=NOT ${field} WHERE indexrelid='public.${names.section}'::regclass`);
        assert.equal((await check('before')).ok,false);
      } finally { await db.query('ROLLBACK'); }
      assert.equal((await check('after')).ok,true);
    });
  }
  await t.test('native catalogue JSON predicate injection stays data and cannot mutate schema',async()=>{
    const c=await capture();c.indexes[0].definition.predicate='DROP TABLE public.profiles';
    assert.equal(verifyCatalogueText(JSON.stringify(c),{phase:'before'}).ok,false);
    assert.equal((await db.query("SELECT to_regclass('public.profiles') IS NOT NULL AS present")).rows[0].present,true);
  });
  t.diagnostic(JSON.stringify({version,remote:false,source_migration_sha256:identity.source_migration_sha256,
    expected_manifest_sha256:identity.manifest_sha256,canonical_migrations:152,mutation_count:cases.length,
    sql_mutants:cases,all_final_indexes_exact:(await check('after')).ok}));
});
