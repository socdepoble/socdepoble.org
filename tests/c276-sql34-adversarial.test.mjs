import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { createHash } from 'node:crypto';
import { pathToFileURL } from 'node:url';
import { sentenciesSql, cosMigracio } from '../tooling/node0/hidrata-postgres-node0.mjs';
import { creaBaseR3246, catalogueR3246, asClient } from './fixtures/r3246-catalogue-pglite.mjs';

const read = file => fs.readFileSync(new URL('../' + file, import.meta.url), 'utf8');
const entries = JSON.parse(read('tests/fixtures/c276-sql34.json')).sources;
const sha = bytes => createHash('sha256').update(bytes).digest('hex');
const statement = (file, needle) => {
  const found = sentenciesSql(read(file)).filter(sql => sql.includes(needle));
  assert.equal(found.length, 1, `${file}: bloc literal únic ${needle}`);
  return found[0];
};
const execFailure = async (pg, sql, pattern) => {
  try { await assert.rejects(pg.exec(sql), pattern); } finally { await pg.exec('rollback'); }
};

test('C27-6 · 34 fonts fixades i classificades, sense silenciar detection-unknown', () => {
  assert.equal(entries.length, 34); assert.equal(new Set(entries.map(x => x.path)).size, 34);
  for (const entry of entries) {
    assert.equal(sha(read(entry.path)), entry.sha256, entry.path);
    assert.ok(entry.classes.length && entry.parameterFlow && entry.authority && entry.runtimeTests.length, entry.path);
    assert.ok(entry.executeSites.length, entry.path + ': falta context de cada EXECUTE');
    for (const site of entry.executeSites) {
      assert.ok(['DO', 'function'].includes(site.kind));
      if (site.kind === 'function') assert.ok(site.signature && typeof site.securityDefiner === 'boolean' && site.searchPath && site.sourceAuthPredicates);
    }
    for (const file of entry.runtimeTests) assert.ok(fs.existsSync(new URL('../' + file, import.meta.url)), file);
  }
  assert.equal(entries.filter(x => x.path.startsWith('supabase/migrations/')).length, 26);
  assert.match(read('tooling/gates/tractor-rls.mjs'), /no és una prova de seguretat del SQL dinàmic/);
});

test('C27-6 · SQL34: cadena real, identificadors hostils, ACL/RLS i deriva tancada', async t => {
  const pg = await creaBaseR3246(); t.after(() => pg.close());
  assert.equal(pg.r3246.engine, '0.3.16'); assert.match(pg.r3246.postgres, /PostgreSQL 17\./);
  for (const entry of entries.filter(x => x.path.startsWith('supabase/migrations/'))) {
    assert.ok(pg.r3246.migrations.some(x => 'supabase/migrations/' + x.file === entry.path && x.sha256 === entry.sha256), entry.path);
  }
  t.diagnostic(JSON.stringify({ engine: pg.r3246.engine, postgres: pg.r3246.postgres, migrations: pg.r3246.migrations.length, dynamicSourcesApplied: 26, note: 'aplicació no implica que totes les branques de cada RPC s’hagen cridat' }));
  await t.test('helpers dinàmics del xat: cap bot ni fil alié inventat i cap EXECUTE directe del rol API', async () => {
    const absent = 'c2760000-0000-4000-8000-000000000099';
    assert.equal((await pg.query('select private.xat_ritme_es_bot($1,$1) yes', [absent])).rows[0].yes, false);
    assert.deepEqual((await pg.query('select private.xat_bots_del_fil($1) bots', [absent])).rows[0].bots, []);
    for (const role of ['anon', 'authenticated']) {
      await assert.rejects(asClient(pg, { role }, 'select private.xat_ritme_es_bot($1,$1)', [absent]), e => e.code === '42501');
      await assert.rejects(asClient(pg, { role }, 'select private.xat_bots_del_fil($1)', [absent]), e => e.code === '42501');
    }
  });
  await t.test('66 intents amb rols API: refús o no-op sobre postimatge, mai mutació del catàleg', async () => {
    const before = await catalogueR3246(pg);
    const outcomes = [];
    for (const role of ['anon', 'authenticated']) {
      const permissions = (await pg.query("select has_schema_privilege($1,'public','CREATE') pub,has_schema_privilege($1,'private','CREATE') priv,pg_has_role($1,'postgres','SET') owner", [role])).rows[0];
      assert.deepEqual(permissions, { pub: false, priv: false, owner: false });
      for (const entry of entries.filter(x => !x.classes.includes('sonda-literal-readonly'))) {
        // Només es lleva BEGIN/COMMIT externs: la transacció de asClient conserva
        // tot el cos, SET LOCAL i rollback real davant d'un error.
        try {
          await pg.transaction(async tx => {
            await tx.query("select set_config('request.jwt.claim.sub','',true),set_config('request.jwt.claims','{}',true)");
            await tx.exec(`SET LOCAL ROLE ${role}`);
            await tx.exec(cosMigracio(read(entry.path)));
          });
          assert.deepEqual(await catalogueR3246(pg), before, `${role}: ${entry.path}: només no-op admés`);
          outcomes.push({ role, path: entry.path, result: 'no-op sobre postimatge existent' });
        } catch (error) {
          assert.ok(['42501', '55000'].includes(error.code) || error.code === 'P0001' && /^SDP-/.test(error.message), `${role}: ${entry.path}: ${error.code || error.message}`);
          outcomes.push({ role, path: entry.path, result: 'refusat', sqlstate: error.code });
        }
      }
    }
    assert.deepEqual(await catalogueR3246(pg), before, 'cap DDL/ACL/RLS parcial dels 66 intents');
    assert.equal(outcomes.length, 66);
    t.diagnostic(JSON.stringify({ apiMaintenanceAttempts: outcomes }));
  });
  await t.test('%I literal de la migració del lema conté noms de catàleg hostils', async () => {
    await pg.exec('create table public.c276_canary(id integer); insert into public.c276_canary values(1)');
    const name = 'c276"; drop table public.c276_canary; --';
    await pg.query("select format('alter table public.profiles add constraint %I check (char_length(lema)<=255)', $1::text) ddl", [name]).then(x => pg.exec(x.rows[0].ddl));
    const block = statement('supabase/migrations/2609281500_lema_entradilla_256.sql', "v_restriccio.conname = v_taula || '_lema_llargaria'");
    await pg.exec(block); await pg.exec(block);
    assert.equal((await pg.query('select count(*)::int n from public.c276_canary')).rows[0].n, 1);
    assert.equal((await pg.query("select count(*)::int n from pg_constraint where conrelid='public.profiles'::regclass and conname=$1", [name])).rows[0].n, 0);
    // Una substitució no escapada no pot passar la mateixa operació hostil.
    await pg.query("select format('alter table public.profiles add constraint %I check (char_length(lema)<=255)', $1::text) ddl", [name]).then(x => pg.exec(x.rows[0].ddl));
    const mutant = block.replace('drop constraint %I', 'drop constraint %s');
    assert.notEqual(mutant, block); await assert.rejects(pg.exec(mutant));
    assert.equal((await pg.query('select count(*)::int n from public.c276_canary')).rows[0].n, 1);
    await pg.exec(block);
  });
  await t.test('%s només conté arguments canònics de pg_get_function_identity_arguments, inclosos tipus citats', async () => {
    await pg.exec('create type public."c276); DROP TABLE c276_canary; --" as enum (\'x\'); create function public.create_organization(public."c276); DROP TABLE c276_canary; --") returns integer language sql as $$select 1$$');
    await pg.exec(statement('supabase/migrations/2610042350_convergencia_perfil_i_create_organization.sql', "execute format('drop function public.%I(%s)'"));
    assert.equal((await pg.query("select count(*)::int n from pg_proc where pronamespace='public'::regnamespace and proname='create_organization'")).rows[0].n, 1);
    assert.equal((await pg.query('select count(*)::int n from public.c276_canary')).rows[0].n, 1);
  });
  await t.test('revocació dinàmica de columna: nom citat, permisos efectius i RLS', async () => {
    await pg.exec('alter table private.xat_fils_fusionats add column "c276); drop table c276_canary; --" text; grant select ("c276); drop table c276_canary; --") on private.xat_fils_fusionats to authenticated');
    const sql = read('supabase/snippets/r32_10_xat_privades_rls_repara.sql');
    await pg.exec(sql); await pg.exec(sql);
    assert.equal((await pg.query("select has_any_column_privilege('authenticated','private.xat_fils_fusionats','SELECT') yes")).rows[0].yes, false);
    assert.equal((await pg.query("select relrowsecurity from pg_class where oid='private.xat_fils_fusionats'::regclass")).rows[0].relrowsecurity, true);
    assert.equal((await pg.query('select count(*)::int n from public.c276_canary')).rows[0].n, 1);
  });
  await t.test('sonda dinàmica en READ ONLY no canvia catàleg ni files', async () => {
    const before = await catalogueR3246(pg);
    await pg.exec(read('supabase/snippets/r32_19_sonda_readonly_files_120_121.sql'));
    assert.deepEqual(await catalogueR3246(pg), before);
    await pg.exec('begin read only');
    try { await assert.rejects(pg.exec('delete from public.c276_canary'), e => e.code === '25006'); } finally { await pg.exec('rollback'); }
  });
  await t.test('restauradors de DDL refusen deriva real abans de sobreescriure una funció', async () => {
    const ddl = (await pg.query("select pg_get_functiondef('public.cancela_baixa()'::regprocedure) ddl")).rows[0].ddl;
    await pg.exec("alter function public.cancela_baixa() set statement_timeout='7s'");
    const before = (await pg.query("select oid,proowner,proacl::text acl,pg_get_functiondef(oid) ddl from pg_proc where oid='public.cancela_baixa()'::regprocedure")).rows;
    await execFailure(pg, read('supabase/snippets/r32_baixa_sessions_rollback.sql'), /SDP-R32-BAIXA-008/);
    assert.deepEqual((await pg.query("select oid,proowner,proacl::text acl,pg_get_functiondef(oid) ddl from pg_proc where oid='public.cancela_baixa()'::regprocedure")).rows, before);
    await pg.exec(ddl);
  });
});

test('C27-6 · EXECUTE USING real: exportació amb propietat, FK i projecció tancades', async t => {
  assert.ok(process.env.SDP_PGLITE_MODULE, 'SQL real obligatori');
  const { PGlite } = await import(pathToFileURL(process.env.SDP_PGLITE_MODULE));
  const pg = new PGlite(); t.after(() => pg.close());
  await pg.exec(read('tooling/node0/bootstrap-node0.sql'));
  const A = 'c2760000-0000-4000-8000-000000000001', B = 'c2760000-0000-4000-8000-000000000002';
  await pg.query('insert into auth.users(id) values($1),($2)', [A, B]);
  await pg.exec('create schema private; create table public.realms(id uuid primary key,owner_user_id uuid references auth.users(id),name text,secret_token text);');
  const payload = "'); DROP TABLE public.realms; --";
  await pg.query('insert into public.realms values($1,$1,$2,$3),($4,$4,$5,$6)', [A, payload, 'SECRET-A', B, 'ALIÉ', 'SECRET-B']);
  const fn = statement('supabase/migrations/2611011800_contracte_exportacio_federacio_v1.sql', 'create or replace function private.exporta_federacio_v1');
  await pg.exec(fn);
  await pg.query("select set_config('request.jwt.claim.sub',$1,false)", [A]);
  let result = (await pg.query('select private.exporta_federacio_v1($1) dto', [A])).rows[0].dto;
  assert.equal(result.realms.length, 1); assert.equal(result.realms[0].name, payload);
  assert.equal(result.realms[0].secret_token, undefined); assert.equal(JSON.stringify(result).includes('SECRET'), false);
  await assert.rejects(pg.query('select private.exporta_federacio_v1($1)', [B]), e => e.code === '42501');
  // La propietat aparent sense FK a un compte no acredita l'exportació.
  await pg.exec('alter table public.realms drop constraint realms_owner_user_id_fkey');
  result = (await pg.query('select private.exporta_federacio_v1($1) dto', [A])).rows[0].dto;
  assert.equal(result.realms.error, 'SDP-FED-ESQUEMA-NO-ADMES');
  assert.equal((await pg.query('select count(*)::int n from public.realms')).rows[0].n, 2);
});
