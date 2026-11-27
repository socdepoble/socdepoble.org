import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { creaBaseR3246, asClient } from './fixtures/r3246-catalogue-pglite.mjs';

const read = file => fs.readFileSync(new URL('../' + file, import.meta.url), 'utf8');
const historical = read('supabase/migrations/2610061450_capcalera_client_ip.sql');
const repairPath = new URL('../supabase/migrations/20261126234500_c276_capcalera_client_no_verificada.sql', import.meta.url);
const repair = fs.existsSync(repairPath) ? fs.readFileSync(repairPath, 'utf8') : historical;
const A = 'c2760000-0000-4000-8000-000000000001', B = 'c2760000-0000-4000-8000-000000000002';
const identity = pg => pg.query("select oid,proowner,proacl::text acl,prosecdef,provolatile,proconfig from pg_proc where oid='private.capcalera_client(text)'::regprocedure").then(x => x.rows[0]);
const headers = (pg, value, kind = 'ip') => pg.transaction(async tx => {
  await tx.query("select set_config('request.headers',$1,true)", [typeof value === 'string' ? value : JSON.stringify(value)]);
  return (await tx.query('select private.capcalera_client($1) value', [kind])).rows[0].value;
});

test('C27-6 · PostgreSQL real: AAL2, permisos, IP no acreditada i cridant real de consentiment', async t => {
  const pg = await creaBaseR3246();
  t.after(() => pg.close());
  assert.equal(pg.r3246.engine, '0.3.16');
  assert.match(pg.r3246.postgres, /PostgreSQL 17\./);
  t.diagnostic(JSON.stringify({ engine: pg.r3246.engine, postgres: pg.r3246.postgres, migrations: pg.r3246.migrations.length, scope: 'SQL local; auth.uid/jwt lliguen GUC de fixture, no valida signatures JWT ni gateway remot' }));
  await t.test('migració AAL2 íntegra: identitat/ACL conservades i autoritat DB, no claims de rol', async () => {
    const before = (await pg.query("select oid,proowner,proacl::text acl from pg_proc where oid='private.es_superadmin()'::regprocedure")).rows;
    const sql = read('supabase/migrations/2610061448_superadmin_aal2.sql');
    await pg.exec(sql); await pg.exec(sql);
    assert.deepEqual((await pg.query("select oid,proowner,proacl::text acl from pg_proc where oid='private.es_superadmin()'::regprocedure")).rows, before);
    // No s'altera cap cos d'autoritat: els comptes i el rol són dades sintètiques.
    for (const uid of [A, B]) await pg.query('insert into auth.users(id,email,raw_user_meta_data) values($1,$2,$3)', [uid, `${uid}@example.invalid`, { full_name: 'C27-6 sintètic' }]);
    await pg.query("insert into public.user_platform_roles(user_id,role) values($1,'superadmin')", [A]);
    for (const [uid, aal, expected] of [[A, 'aal2', true], [A, 'aal1', false], [A, null, false], [B, 'aal2', false], [null, 'aal2', false]]) {
      const result = await asClient(pg, { uid, aal, claims: { role: 'superadmin', user_role: 'superadmin' } }, 'select private.es_superadmin() yes');
      assert.equal(result[0].yes, expected, `${uid}/${aal}`);
    }
    assert.equal((await asClient(pg, { uid: A, claims: { aal: undefined } }, 'select private.es_superadmin() yes'))[0].yes, false, 'claim aal absent');
    await pg.exec('create temp table user_platform_roles(user_id uuid,role text);');
    await pg.query("insert into pg_temp.user_platform_roles values($1,'superadmin')", [B]);
    assert.equal((await asClient(pg, { uid: B, aal: 'aal2' }, 'select private.es_superadmin() yes'))[0].yes, false, 'taula temporal homònima no acredita el rol');
    const fn = (await pg.query("select prosecdef,proconfig from pg_proc where oid='private.es_superadmin()'::regprocedure")).rows[0];
    assert.equal(fn.prosecdef, true); assert.deepEqual(fn.proconfig, ['search_path=""']);
  });
  await t.test('contraprova històrica: cf-connecting-ip triat pel client entra a l’empremta', async () => {
    await pg.exec(historical);
    assert.equal(await headers(pg, { 'cf-connecting-ip': '198.51.100.12', 'x-real-ip': '203.0.113.9' }), '198.51.100.12');
  });
  await t.test('correcció additiva: cap capçalera declarada pel client acredita una IP', async () => {
    const before = await identity(pg);
    await pg.exec(repair); await pg.exec(repair);
    assert.deepEqual(await identity(pg), before, 'OID, propietari, ACL, invoker, stable i search_path intactes');
    for (const value of [{ 'cf-connecting-ip': '198.51.100.12' }, { 'x-real-ip': '203.0.113.9' }, { 'x-forwarded-for': '127.0.0.1, 198.51.100.12' }, { 'cf-connecting-ip': '::1', 'x-real-ip': '8.8.8.8' }, { 'cf-connecting-ip': "1.2.3.4');drop schema public cascade;--" }, {}, [], null, '{', '']) assert.equal(await headers(pg, value), null, JSON.stringify(value));
    assert.equal(await headers(pg, { 'user-agent': '  C27-6 prova  ' }, 'ua'), 'C27-6 prova');
    assert.equal((await headers(pg, { 'user-agent': 'a'.repeat(400) }, 'ua')).length, 300);
    for (const value of [{ 'user-agent': {} }, { 'user-agent': ['UA'] }, { 'user-agent': 9 }, { 'user-agent': 'forjada\r\nHeader: valor' }]) assert.equal(await headers(pg, value, 'ua'), null);
    for (const role of ['anon', 'authenticated']) await assert.rejects(asClient(pg, { uid: A, role, aal: 'aal2' }, "select private.capcalera_client('ip')"), e => e.code === '42501');
    // El caller real conserva el registre, la versió i el subjecte; només la IP
    // no demostrable és NULL. No es canvia anota_consentiment ni hash_subjecte.
    const version = (await pg.query('select private.versio_vigent() version')).rows[0].version;
    const row = await pg.transaction(async tx => {
      await tx.query("select set_config('request.headers',$1,true)", [JSON.stringify({ 'cf-connecting-ip': '198.51.100.99', 'user-agent': 'C276-UA' })]);
      const id = (await tx.query("select private.anota_consentiment($1,$2,'rgpd_acepta',$3,'atorga','rpc') id", [A, 'c276@example.invalid', version])).rows[0].id;
      return (await tx.query('select user_id,versio_politica,subjecte_hash,ip_hash,user_agent from public.consentiments where id=$1', [id])).rows[0];
    });
    assert.equal(row.user_id, A); assert.equal(row.versio_politica, version);
    assert.match(row.subjecte_hash, /^[0-9a-f]{64}$/); assert.equal(row.ip_hash, null); assert.equal(row.user_agent, 'C276-UA');
  });
  await t.test('preflight de correctora: cos desconegut refusa sense substituir OID/owner/ACL ni font', async () => {
    const original = (await pg.query("select pg_get_functiondef('private.capcalera_client(text)'::regprocedure) ddl")).rows[0].ddl;
    const mutant = original.replace('BEGIN\n', 'BEGIN\n  PERFORM 1;\n');
    assert.notEqual(mutant, original); await pg.exec(mutant);
    const before = await identity(pg);
    try { await assert.rejects(pg.exec(repair), e => e.code === '55000' && /font-desconeguda/.test(e.message)); } finally { await pg.exec('rollback'); }
    assert.deepEqual(await identity(pg), before);
    assert.equal((await pg.query("select pg_get_functiondef('private.capcalera_client(text)'::regprocedure) ddl")).rows[0].ddl, mutant);
    await pg.exec(original); await pg.exec(repair);
  });
});


const quotaCorrection = read('supabase/snippets/c27_6_pf03_quotes_sense_ip_acreditada.sql');
const historicalPF03 = read('supabase/snippets/r32_13_pf03_crdt_ack_i_lssi_denuncies.sql');
const quotaSignature = 'private.denuncies_abans_insercio()';
const quotaBody = 'f80db270007deae30707b074f9c98306d7198982894ef287faffc0161881c825';
const quotaState = pg => pg.query("select oid,proowner,proacl::pg_catalog.text acl,prosecdef,provolatile,proconfig,prolang,prorettype,encode(sha256(convert_to(prosrc,'UTF8')),'hex') body from pg_proc where oid=$1::pg_catalog.regprocedure", [quotaSignature]).then(x => x.rows[0]);
const quotaIdentity = row => { const copy = { ...row }; delete copy.body; return copy; };
const rejectedQuota = async pg => {
  try { await assert.rejects(pg.exec(quotaCorrection), e => e.code === '55000'); }
  finally { await pg.exec('rollback'); }
};

test('C27-6 v2 · corrector PF03 literal: preimatges, base refusa, identitat i deriva refusa', async t => {
  const pg = await creaBaseR3246({ throughVersion: '20261126030500' }); t.after(() => pg.close());
  assert.equal(pg.r3246.migrations.length, 140, 'preimatge real anterior a141');
  await t.test('base exacta sense PF03 refusa55000 repetidament sense crear objectes', async () => {
    const before = await quotaState(pg);
    assert.equal(before.body, '71c11c9a704161e5e1406518cd8ed856cd19c95db4d19a0a54b0db7a68b4a47c');
    await rejectedQuota(pg); await rejectedQuota(pg);
    assert.deepEqual(await quotaState(pg), before);
    assert.equal((await pg.query("select to_regclass('private.r3213_lssi_flux') absent")).rows[0].absent, null);
  });
  await t.test('base parcial amb una taula PF03 continua refusant55000', async () => {
    const before = await quotaState(pg); await pg.exec('create table private.r3213_lssi_flux(marker integer)');
    try { await rejectedQuota(pg); assert.deepEqual(await quotaState(pg), before); }
    finally { await pg.exec('drop table private.r3213_lssi_flux'); }
  });
  await pg.exec(historicalPF03);
  await t.test('PF03 conegut passa a postimatge sense canviar OID, owner, ACL ni trigger', async () => {
    const before = await quotaState(pg);
    assert.equal(before.body, 'c92d45f52316897522d3f1b3547a461b0cf127e02544c313b68280bf34c3e6b3');
    const trigger = (await pg.query("select oid,tgfoid,tgtype,tgenabled from pg_trigger where tgrelid='public.denuncies'::regclass and tgname='denuncies_abans_insercio'")).rows;
    await pg.exec(quotaCorrection); const after = await quotaState(pg);
    assert.equal(after.body, quotaBody); assert.deepEqual(quotaIdentity(after), quotaIdentity(before));
    await pg.exec(quotaCorrection); assert.deepEqual(await quotaState(pg), after);
    assert.deepEqual((await pg.query("select oid,tgfoid,tgtype,tgenabled from pg_trigger where tgrelid='public.denuncies'::regclass and tgname='denuncies_abans_insercio'")).rows, trigger);
    for (const role of ['anon', 'authenticated', 'service_role']) assert.equal((await pg.query("select has_function_privilege($1,$2,'EXECUTE') allowed", [role, quotaSignature])).rows[0].allowed, false);
    // Recepta de producció: corrector sobre PF03 abans de141; després IP queda desconeguda.
    const helperBefore = await identity(pg); await pg.exec(repair);
    assert.deepEqual(await identity(pg), helperBefore);
    assert.equal(await headers(pg, { 'x-real-ip': '192.0.2.90' }), null);
    assert.equal((await quotaState(pg)).body, quotaBody);
  });
  await t.test('font desconeguda avorta i no es neteja ni se substituïx silenciosament', async () => {
    const good = (await pg.query('select pg_get_functiondef($1::regprocedure) ddl', [quotaSignature])).rows[0].ddl;
    const mutant = good.replace('begin\n', 'begin\n  perform 1;\n'); assert.notEqual(mutant, good);
    await pg.exec(mutant); const before = await quotaState(pg);
    try { await rejectedQuota(pg); assert.deepEqual(await quotaState(pg), before); }
    finally { await pg.exec(good); }
  });
  await t.test('ACL ampliada es rebutja i no es repara automàticament amb un revoke', async () => {
    await pg.exec('grant execute on function private.denuncies_abans_insercio() to authenticated');
    const before = await quotaState(pg);
    try { await rejectedQuota(pg); assert.deepEqual(await quotaState(pg), before); }
    finally { await pg.exec('revoke execute on function private.denuncies_abans_insercio() from authenticated'); }
    await pg.exec(quotaCorrection); assert.equal((await quotaState(pg)).body, quotaBody);
  });
  await t.test('trigger desactivat refusa encara que el cos siga la postimatge bona', async () => {
    await pg.exec('alter table public.denuncies disable trigger denuncies_abans_insercio');
    try { await rejectedQuota(pg); assert.equal((await pg.query("select tgenabled from pg_trigger where tgrelid='public.denuncies'::regclass and tgname='denuncies_abans_insercio'")).rows[0].tgenabled, 'D'); }
    finally { await pg.exec('alter table public.denuncies enable trigger denuncies_abans_insercio'); }
    await pg.exec(quotaCorrection);
  });
  await t.test('configuració desviada refusa i tipus temporal hostil no redirigix el preflight', async () => {
    const good = (await pg.query('select pg_get_functiondef($1::regprocedure) ddl', [quotaSignature])).rows[0].ddl;
    await pg.exec("alter function private.denuncies_abans_insercio() set search_path='public'");
    const before = await quotaState(pg);
    try { await rejectedQuota(pg); assert.deepEqual(await quotaState(pg), before); }
    finally { await pg.exec(good); }
    await pg.exec('create domain pg_temp.text as pg_catalog.text check(false)');
    try { await pg.exec(quotaCorrection); assert.equal((await quotaState(pg)).body, quotaBody); }
    finally { await pg.exec('rollback'); await pg.exec('drop domain pg_temp.text'); }
  });
});
