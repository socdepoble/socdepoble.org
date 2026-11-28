// v1.2.28 · C1 (MOD-UGC-02) · Migració 143 en PGlite real: la Safata de moderació
// llig les denúncies que no són LSSI (missatges, persones, entitats i peces no
// públiques) només per a la superadmin amb AAL2, també amb el cos de Producció
// d'es_superadmin (sense aal2), amb un DTO sense denunciant ni IP, i és repetible.
// Les dependències són els cossos literals del repositori. Cap certificat de Producció.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { pathToFileURL } from 'node:url';
if (!process.env.SDP_PGLITE_MODULE) throw new Error('Cal SDP_PGLITE_MODULE: cap omissió de SQL.');
const { PGlite } = await import(pathToFileURL(process.env.SDP_PGLITE_MODULE));
const sql = fs.readFileSync(new URL('../supabase/migrations/20261128030000_v1228_llista_denuncies_moderacio.sql', import.meta.url), 'utf8');
const A = '10000000-0000-4000-8000-000000000001', B = '10000000-0000-4000-8000-000000000002', T = '20000000-0000-4000-8000-000000000001';
const PUBLICA = '30000000-0000-4000-8000-000000000001', PRIVADA = '30000000-0000-4000-8000-000000000002', FIL = '40000000-0000-4000-8000-000000000001';
const SENSE_AAL = Symbol('sense aal');
const talla = (text, inici, fi) => { const a = text.indexOf(inici), b = a < 0 ? -1 : text.indexOf(fi, a); assert.ok(a >= 0 && b > a, `${inici} … ${fi}`); return text.slice(a, b + fi.length); };
const root = process.env.SDP_BASELINE_ROOT ? pathToFileURL(process.env.SDP_BASELINE_ROOT + '/') : new URL('../', import.meta.url);
const migracio = (nom) => fs.readFileSync(new URL(`supabase/migrations/${nom}`, root), 'utf8');

async function base({ ambDenuncies = true } = {}) {
  const pg = new PGlite();
  await pg.exec(`create role anon; create role authenticated; create role service_role; create schema auth; create schema private;
  create table auth.users(id uuid primary key); create table public.towns(id uuid primary key);
  create table public.user_platform_roles(user_id uuid, role text);
  create table public.section_submissions(id uuid primary key, tenant_id uuid references public.towns(id), section_id text, payload jsonb);
  create function auth.uid() returns uuid language sql stable as $$ select nullif(current_setting('request.jwt.claim.sub', true), '')::uuid $$;
  create function auth.jwt() returns jsonb language sql stable as $$ select coalesce(nullif(current_setting('request.jwt.claims', true), ''), '{}')::jsonb $$;
  grant usage on schema auth to anon, authenticated, service_role;`);
  await pg.exec(migracio('2610061448_superadmin_aal2.sql'));
  await pg.exec(talla(migracio('2611112149_mur_estat_public_i_padro.sql'), 'create or replace function private.publicacio_mur_es_publica', 'grant execute on function private.publicacio_mur_es_publica(jsonb) to anon, authenticated;'));
  await pg.exec(talla(migracio('2611121430_mur_foraster_projeccio_publica_opcio_a.sql'), 'alter table public.section_submissions add column if not exists visibility', 'revoke all on function private.mur_public_eligible(jsonb) from public, anon, authenticated, service_role;'));
  // La taula literal de 2610201500 (sense disparadors: les files les posa el propietari).
  if (ambDenuncies) await pg.exec(talla(migracio('2610201500_moderacio_denuncies_i_bloquejos.sql'), 'create table if not exists public.denuncies (', '\n);'));
  await pg.query('insert into auth.users values($1),($2)', [A, B]);
  await pg.query('insert into public.towns values($1)', [T]);
  await pg.query("insert into public.user_platform_roles values($1,'superadmin')", [A]);
  return pg;
}

test('MOD-UGC-02 · llista_denuncies_moderacio: autoritat AAL2, frontera LSSI, DTO tancat i reaplicació', async (t) => {
  const pg = await base();
  const as = (actor, query, args = [], role = 'authenticated', aal = 'aal2') => pg.transaction(async (tx) => {
    await tx.query("select set_config('request.jwt.claim.sub',$1,true),set_config('request.jwt.claims',$2,true)", [actor ?? '', JSON.stringify(aal === SENSE_AAL ? { sub: actor } : { sub: actor, aal })]);
    await tx.exec(`set local role ${role}`);
    return tx.query(query, args);
  });
  const llista = (estat = 'pendent', limit = 50, actor = A, aal = 'aal2', role = 'authenticated') => as(actor, 'select public.llista_denuncies_moderacio($1,$2) r', [estat, limit], role, aal).then((x) => x.rows[0].r);
  try {
    await pg.query("insert into public.section_submissions(id,tenant_id,section_id,payload,visibility) values($1,$2,'mur','{}','public'),($3,$2,'mur','{}','membres')", [PUBLICA, T, PRIVADA]);
    const fila = (n, tipus, id, extra = {}) => pg.query(`insert into public.denuncies(tenant_id,denunciant,objecte_tipus,objecte_id,autor_tipus,autor_id,fil_id,motiu,detall,estat,ip_hash,creat_al)
      values($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12)`, [T, B, tipus, id, extra.autorTipus ?? 'persona', extra.autorId ?? 'pep', extra.filId ?? null,
      extra.motiu ?? 'ofensiu', extra.detall ?? `detall ${n}`, extra.estat ?? 'pendent', 'hash-ip-secret', `2026-11-2${n}T10:00:00Z`]);
    await fila(1, 'missatge', '50000000-0000-4000-8000-000000000001', { filId: FIL });
    await fila(2, 'persona', 'pep');
    await fila(3, 'entitat', 'forn-1', { autorTipus: 'entitat', autorId: 'forn-1' });
    await fila(4, 'publicacio', PRIVADA);
    await fila(5, 'publicacio', PUBLICA);
    await fila(6, 'producte', 'prod-local-1', { estat: 'revisada' });
    await pg.exec(sql);

    await t.test('anon, service_role, un veí, AAL1, aal nul i un JWT sense aal es deneguen', async () => {
      await assert.rejects(llista('pendent', 50, null, 'aal2', 'anon'), (e) => e.code === '42501');
      await assert.rejects(llista('pendent', 50, A, 'aal2', 'service_role'), (e) => e.code === '42501');
      await assert.rejects(llista('pendent', 50, B), (e) => e.code === '42501');
      for (const aal of ['aal1', null, SENSE_AAL]) await assert.rejects(llista('pendent', 50, A, aal), (e) => e.code === '42501', String(aal));
    });

    await t.test('la superadmin AAL2 veu les no-LSSI, la més antiga primer; la publicació pública és de la Safata LSSI', async () => {
      const files = await llista();
      assert.deepEqual(files.map((f) => f.objecteTipus), ['missatge', 'persona', 'entitat', 'publicacio']);
      assert.equal(files[3].objecteId, PRIVADA);
      assert.equal(files[0].filId, FIL);
      assert.ok(!files.some((f) => f.objecteId === PUBLICA));
      assert.deepEqual((await llista('revisada')).map((f) => f.objecteId), ['prod-local-1']);
      assert.deepEqual(await llista('retirada'), []);
      assert.equal((await llista('pendent', 2)).length, 2);
    });

    await t.test('el DTO és tancat: mai qui denuncia ni l’empremta d’IP', async () => {
      const [primera] = await llista();
      assert.deepEqual(Object.keys(primera).sort(), ['autorId', 'autorTipus', 'creatAl', 'detall', 'estat', 'filId', 'id', 'motiu', 'objecteId', 'objecteTipus', 'revisadaAl', 'tenantId']);
      assert.doesNotMatch(JSON.stringify(await llista()), new RegExp(`${B}|hash-ip-secret`));
    });

    await t.test('filtres invàlids: 22023 abans de llegir res', async () => {
      for (const [estat, limit] of [['rebuda', 10], ['pendent', 0], ['pendent', 101], [null, 10], ['pendent', null]]) {
        await assert.rejects(llista(estat, limit), (e) => e.code === '22023', `${estat}/${limit}`);
      }
    });

    await t.test('només lectura: funciona dins d’una transacció READ ONLY i no canvia cap fila', async () => {
      const abans = (await pg.query('select count(*)::int n, string_agg(estat, \',\' order by creat_al) e from public.denuncies')).rows[0];
      const r = await pg.transaction(async (tx) => {
        await tx.exec('set transaction read only');
        await tx.query("select set_config('request.jwt.claim.sub',$1,true),set_config('request.jwt.claims',$2,true)", [A, JSON.stringify({ sub: A, aal: 'aal2' })]);
        await tx.exec('set local role authenticated');
        return tx.query("select public.llista_denuncies_moderacio('pendent', 10) r");
      });
      assert.equal(r.rows[0].r.length, 4);
      assert.deepEqual((await pg.query('select count(*)::int n, string_agg(estat, \',\' order by creat_al) e from public.denuncies')).rows[0], abans);
    });

    await t.test('amb el cos de Producció d’es_superadmin (2609080000, sense aal2), AAL1 continua denegada', async () => {
      await pg.exec(talla(migracio('2609080000_initial_schema.sql'), 'create or replace function private.es_superadmin()', '\n$$;'));
      try {
        assert.equal((await as(A, 'select private.es_superadmin() ok', [], 'postgres', 'aal1')).rows[0].ok, true);
        for (const aal of ['aal1', null, SENSE_AAL]) await assert.rejects(llista('pendent', 50, A, aal), (e) => e.code === '42501', String(aal));
        assert.equal((await llista()).length, 4);
      } finally { await pg.exec(migracio('2610061448_superadmin_aal2.sql')); }
    });

    await t.test('reaplicar no canvia res: el mateix OID, SECURITY DEFINER, search_path buit i EXECUTE només per a authenticated', async () => {
      const def = () => pg.query("select p.oid, p.prosecdef, p.provolatile, p.proconfig, p.proacl::text acl from pg_proc p where p.oid = to_regprocedure('public.llista_denuncies_moderacio(text,integer)')").then((x) => x.rows[0]);
      const abans = await def();
      await pg.exec(sql);
      const despres = await def();
      assert.deepEqual(despres, abans);
      assert.equal(despres.prosecdef, true);
      assert.equal(despres.provolatile, 's');
      assert.deepEqual(despres.proconfig, ['search_path=""']);
      assert.match(despres.acl, /authenticated=X\//);
      assert.doesNotMatch(despres.acl, /(?:^|[{,])=X|anon=|service_role=/);
    });
  } finally { await pg.close(); }
});

test('MOD-UGC-02 · sense public.denuncies la migració avorta amb 55000 i no crea res', async () => {
  const pg = await base({ ambDenuncies: false });
  try {
    await assert.rejects(pg.exec(sql), (e) => e.code === '55000' && /SDP-MODQ-DEPENDENCIA/.test(e.message));
    // El text porta el seu begin: la transacció avortada es tanca com ho faria l'editor SQL.
    await pg.exec('rollback');
    assert.equal((await pg.query("select to_regprocedure('public.llista_denuncies_moderacio(text,integer)') f")).rows[0].f, null);
  } finally { await pg.close(); }
});
