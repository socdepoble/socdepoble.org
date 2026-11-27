// v1.2.27 · Gauntlet del nucli cl27_1, troballes 10 i 11 (carril sql-lssi). PGlite local: cap xarxa ni Storage HTTP.
// Estat modelat: el catàleg de Git fins a 20261124174000 més 137 i 139 (aplicades a Producció el 26-11-2026) i,
// per a la baixa, el cos de Producció de private.purga_una_baixa (2611110100; R22.4 hi és NO aplicada) i el de Git.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { creaBaseR3246, asClient } from './fixtures/r3246-catalogue-pglite.mjs';
import { sembraR3264, SA, SB, STOWN, ORG, sid } from './fixtures/r3264-xat-elimina-per-a-tothom-casos.mjs';
import { cosMigracio } from '../tooling/node0/hidrata-postgres-node0.mjs';

const llig = nom => fs.readFileSync(new URL(`../supabase/migrations/${nom}`, import.meta.url), 'utf8');
const M137 = llig('20261125010000_v1225_xat_cerca_fil_documents_i_purga_blobs.sql');
const M139 = llig('20261125020000_v1225_purga_lssi_abans_claim.sql');
const CL27 = llig('20261127010000_v1227_lssi_baixa_i_fil_retirat.sql');
const M2611 = llig('2611110100_cua_purga_storage_ugc.sql');
const COS_PROD_BAIXA = (() => {
  const i = M2611.indexOf('create or replace function private.purga_una_baixa(p_uid uuid)');
  return M2611.slice(i, M2611.indexOf('$$;', M2611.indexOf('as $$', i) + 5) + 3);
})();
const T2 = sid(7090);

test('cl27 · LSSI: la baixa no queda encallada i el fil retirat ha de ser el de la publicació', { timeout: 300000 }, async t => {
  const pg = await creaBaseR3246({ throughVersion: '20261124174000' });
  let serial = 7100;
  const nou = () => sid(serial++);
  const com = (uid, sql, args = []) => asClient(pg, { uid }, sql, args);
  const servei = (sql, args = []) => asClient(pg, { role: 'service_role' }, sql, args);
  const un = async (sql, args = []) => (await pg.query(sql, args)).rows[0];
  const protegit = async id => (await un('select private.xat_adjunt_protegit_lssi($1) as p', [id])).p;
  const veina = async () => {
    const uid = nou();
    await pg.query('insert into auth.users(id,email,email_confirmed_at,raw_user_meta_data) values($1,$2,now(),$3)',
      [uid, `${uid}@example.invalid`, { full_name: 'Veïna cl27', tenant_id: STOWN, accepta_rgpd: true }]);
    await pg.query('insert into public.town_memberships(town_id,user_id) values($1,$2) on conflict do nothing', [STOWN, uid]);
    await pg.query('insert into private.normes_acceptades(usuari_id,versio) values($1,private.versio_normes_vigent()) on conflict do nothing', [uid]);
    return uid;
  };
  const publica = async (uid, id, { tenant = STOWN, seccio = 'mur' } = {}) => {
    await com(uid, 'select public.publica_section_submission_beta_cas($1,$2,$3,$4,$5,$6,$7,$8,$9,$10)',
      [id, tenant, seccio, { content: 'Contingut sintètic cl27' }, 'Prova cl27', '', null, false, null, nou()]);
    return id;
  };
  const filDePagina = async (tipus, id, ...gent) => {
    const fil = (await com(gent[0], 'select id from public.obri_fil_de_pagina($1,$2,$3,null) where desti', [STOWN, tipus, id]))[0].id;
    for (const uid of gent) await com(uid, 'select public.xat_entra_al_fil_de_pagina($1)', [fil]);
    return fil;
  };
  const adjunta = async (uid, fil) => {
    const id = nou();
    await com(uid, 'select public.xat_reserva_adjunt($1,$2,16,$3,null)', [id, fil, 'text/plain']);
    await pg.query(`insert into storage.objects(bucket_id,name,owner,owner_id,version,metadata)
      values('xat_adjunts',$1,$2::uuid,$2::text,'cl27',$3)`, [id, uid, { size: 16, mimetype: 'text/plain' }]);
    await com(uid, 'select public.xat_publica_adjunt($1,$2,null)', [id, 'Document sintètic cl27']);
    return id;
  };
  // El mateix UPDATE que fa admin_revisa_denuncia_lssi (R32.5) com a superadministració.
  const retira = id => pg.query("update public.section_submissions set moderation_state='retirada_cautelar' where id=$1", [id]);
  const demanaBaixa = uid => pg.query("insert into private.baixes(user_id,purga_prevista_al) values($1,now()-interval '2 days')", [uid]);
  const passada = uid => pg.transaction(async tx => (await tx.query('select private.purga_una_baixa($1) as fet', [uid])).rows[0].fet);
  const viu = async uid => (await un('select count(*)::int as n from auth.users where id=$1', [uid])).n;
  const cuaDe = async uid => (await pg.query('select nom from public.cua_purga_storage_ugc where user_id=$1 and not referenciat order by nom', [uid])).rows.map(r => r.nom);
  const blob = async nom => (await un("select count(*)::int as n from storage.objects where bucket_id='xat_adjunts' and name=$1", [nom])).n;
  // El worker purga-fitxers simulat: esborra l'objecte (el disparador LSSI hi continua actiu) i en dona el rebut.
  // Torna només els noms del cas (ordenats): una fila d'un cas anterior que haja fallat no contamina el següent.
  const treballa = async (...noms) => {
    const files = await servei('select * from public.purga_fitxers_reclama(200)');
    for (const f of files) await pg.query('delete from storage.objects where bucket_id=$1 and name=$2', [f.bucket_id, f.nom]);
    if (files.length) await servei('select public.purga_fitxers_fets($1::bigint[]) as n', [files.map(f => f.id)]);
    return [...new Set(files.map(f => f.nom).filter(n => noms.includes(n)))].sort();
  };
  const proc = async firma => (await un('select to_jsonb(p) as v from pg_catalog.pg_proc p where p.oid=pg_catalog.to_regprocedure($1)', [firma])).v;
  try {
    await sembraR3264(pg);
    await pg.query('insert into public.towns(id,slug,name) values($1,$2,$3)', [T2, 'cl27-altre-poble', 'Poble sintètic cl27']);
    await pg.query('insert into public.town_memberships(town_id,user_id) values($1,$2) on conflict do nothing', [T2, SB]);
    const cosGit = (await un("select pg_get_functiondef('private.purga_una_baixa(uuid)'::regprocedure) as d")).d;
    assert.match(cosGit, /SDP-BAIXA-044/, 'el catàleg de Git porta el cos de R22.4');
    await pg.exec(M137); await pg.exec(M139);
    await pg.exec(COS_PROD_BAIXA);
    assert.equal((await un("select md5(prosrc) as m from pg_proc where oid='private.purga_una_baixa(uuid)'::regprocedure")).m,
      '8270ef8f64ef15c4ea6e80e75a6a0037', 'cos de Producció de purga_una_baixa (2611110100)');
    await pg.exec(CL27);

    // Publicacions de SB amb fil de comentaris: P es retirarà, Q continua visible.
    const P = await publica(SB, nou()), Q = await publica(SB, nou());

    await t.test('[DEFECTE 10] baixa amb un adjunt protegit per LSSI: acaba, conserva la prova mentre viu el compte i no deixa òrfens (cos de Producció)', async () => {
      const SE = await veina();
      const filP = await filDePagina('publicacio', P, SB, SE), filQ = await filDePagina('publicacio', Q, SB, SE);
      const X = await adjunta(SE, filP), Z = await adjunta(SE, filQ);
      await retira(P);
      assert.equal(await protegit(X), true, 'el fil de la publicació retirada protegix l’adjunt (branca 2 legítima)');
      assert.equal(await protegit(Z), false);
      await assert.rejects(pg.query("delete from storage.objects where bucket_id='xat_adjunts' and name=$1", [X]),
        e => e.code === '42501' && e.message === 'SDP-C1-LSSI: evidència protegida.');
      await demanaBaixa(SE);
      assert.equal(await passada(SE), false, 'espera el fitxer ordinari Z');
      assert.deepEqual(await cuaDe(SE), [Z], 'l’adjunt protegit no espera a la cua de la baixa');
      assert.deepEqual(await treballa(X, Z), [Z]);
      assert.equal(await passada(SE), true, 'la segona passada esborra el compte');
      assert.equal(await viu(SE), 0);
      assert.equal(await protegit(X), false, 'el missatge ha caigut amb el compte i la retenció amb ell');
      assert.equal(await blob(X), 1, 'cap DELETE de Storage fora del worker');
      assert.deepEqual(await treballa(X), [X], 'el blob passa a la cua privada del xat i es purga: cap òrfena');
      assert.equal(await blob(X), 0);
    });

    await t.test('[DEFECTE 10] el mateix cas amb el cos de Git (R22.4): cap SDP-BAIXA-044 fals, la primera passada acaba', async () => {
      await pg.exec(cosGit);
      try {
        const SE = await veina(), R = await publica(SB, nou());
        const X = await adjunta(SE, await filDePagina('publicacio', R, SB, SE));
        await retira(R);
        assert.equal(await protegit(X), true);
        await demanaBaixa(SE);
        assert.equal(await passada(SE), true);
        assert.equal(await viu(SE), 0);
        assert.deepEqual(await treballa(X), [X]);
      } finally { await pg.exec(COS_PROD_BAIXA); }
    });

    await t.test('[DEFECTE 10] una fila ja encuada que passa a protegida (o les que Producció ja té) ix de la cua i desbloqueja la baixa', async () => {
      const SE = await veina();
      const R = await publica(SB, nou());
      const X = await adjunta(SE, await filDePagina('publicacio', R, SB, SE));
      await demanaBaixa(SE);
      assert.equal(await passada(SE), false);
      assert.deepEqual(await cuaDe(SE), [X]);
      await retira(R);
      assert.deepEqual(await treballa(X), [], 'la 139 ja no la reclama');
      assert.equal((await un("select intents from public.cua_purga_storage_ugc where nom=$1", [X])).intents, 0);
      assert.equal(await passada(SE), true, 'abans tornava false per sempre');
      assert.equal(await viu(SE), 0);
      assert.deepEqual(await treballa(X), [X]);
    });

    await t.test('[REGRESSIÓ] un esborrat directe d’Auth continua purgant l’adjunt protegit després del compte', async () => {
      const SE = await veina(), R = await publica(SB, nou());
      const X = await adjunta(SE, await filDePagina('publicacio', R, SB, SE));
      await retira(R);
      assert.equal(await protegit(X), true);
      await pg.query('delete from auth.users where id=$1', [SE]);
      assert.equal(await protegit(X), false);
      assert.deepEqual(await treballa(X), [X]);
      assert.equal(await blob(X), 0);
    });

    await t.test('[DEFECTE 11] una publicació amb l’UUID d’una entitat no fixa els adjunts del fil General de l’entitat', async () => {
      const fil = await filDePagina('entitat', ORG, SA);
      const fila = await un('select tipus,subjecte_tipus,subjecte_id from public.xat_fils where id=$1', [fil]);
      assert.deepEqual(fila, { tipus: 'grup', subjecte_tipus: 'entitat', subjecte_id: ORG });
      const Y = await adjunta(SA, fil);
      await publica(SB, ORG);
      await retira(ORG);
      assert.equal(await protegit(Y), false, 'la retirada d’una publicació aliena amb UUID triat no fixa el fil de l’entitat');
      await com(SA, 'select public.xat_elimina_per_a_tothom($1,$2)', [fil, Y]);
      assert.equal((await un('select private.xat_purga_blobs_esborrats(50) as n')).n, 1);
      assert.deepEqual(await treballa(Y), [Y]);
      assert.equal(await blob(Y), 0);
    });

    await t.test('[DEFECTE 11] una publicació amb l’UUID del poble no fixa els adjunts del fil General del poble', async () => {
      const fil = await filDePagina('poble', STOWN, SA);
      assert.equal((await un('select subjecte_tipus from public.xat_fils where id=$1', [fil])).subjecte_tipus, 'poble');
      const W = await adjunta(SA, fil);
      await publica(SB, STOWN);
      await retira(STOWN);
      assert.equal(await protegit(W), false);
    });

    await t.test('[DEFECTE 11] la branca del fil exigix el poble de la publicació', async () => {
      const U = nou(), fil = nou();
      // Fil 'publicacio' d'un element del catàleg del poble STOWN (UUID sense fila a section_submissions).
      await pg.query("insert into public.xat_fils(id,tenant_id,tipus,titol,creat_per,subjecte_tipus,subjecte_id) values($1,$2,'grup','Catàleg cl27',$3,'publicacio',$4)", [fil, STOWN, SA, U]);
      await pg.query('insert into public.xat_participants(fil_id,usuari_id) values($1,$2)', [fil, SA]);
      const V = await adjunta(SA, fil);
      await publica(SB, U, { tenant: T2 });
      await retira(U);
      assert.equal(await protegit(V), false, 'una publicació d’un altre poble amb el mateix UUID no el fixa');
    });

    await t.test('[REGRESSIÓ] el fil d’un producte retirat del Mercat continua protegint els seus adjunts', async () => {
      const M = await publica(SB, nou(), { seccio: 'mercat' });
      const fil = await filDePagina('producte', M, SB, SA);
      const Y = await adjunta(SA, fil);
      assert.equal(await protegit(Y), false);
      await retira(M);
      assert.equal(await protegit(Y), true);
    });

    await t.test('contracte: reaplicació idèntica, deriva refusada sense canvis i límit declarat de 137 i 139', async () => {
      const firmes = ['private.xat_adjunt_protegit_lssi(uuid)', 'private.encua_storage_ugc(uuid)'];
      const abans = await Promise.all(firmes.map(proc));
      await pg.exec(CL27);
      assert.deepEqual(await Promise.all(firmes.map(proc)), abans, 'reaplicar no canvia res');
      const refusa = async (alter, codi) => {
        await assert.rejects(pg.transaction(async tx => { await tx.exec(alter); await tx.exec(cosMigracio(CL27)); }),
          e => e.code === '55000' && e.message.startsWith(codi));
        assert.deepEqual(await Promise.all(firmes.map(proc)), abans);
      };
      await refusa("update pg_catalog.pg_proc set prosrc=prosrc||E'\\n-- deriva' where oid='private.xat_adjunt_protegit_lssi(uuid)'::regprocedure", 'SDP-CL27-DRIFT: private.xat_adjunt_protegit_lssi');
      await refusa("update pg_catalog.pg_proc set prosrc=prosrc||E'\\n-- deriva' where oid='private.encua_storage_ugc(uuid)'::regprocedure", 'SDP-CL27-DRIFT: private.encua_storage_ugc');
      await refusa('grant execute on function private.xat_adjunt_protegit_lssi(uuid) to service_role', 'SDP-CL27-DRIFT');
      await refusa('alter function private.encua_storage_ugc(uuid) set search_path=public', 'SDP-CL27-DRIFT');
      await refusa('alter function private.encua_storage_ugc(uuid) security invoker', 'SDP-CL27-DRIFT');
      for (const role of ['anon', 'authenticated', 'service_role']) {
        await assert.rejects(asClient(pg, { role, uid: SA }, 'select private.xat_adjunt_protegit_lssi($1)', [SA]), e => e.code === '42501');
        await assert.rejects(asClient(pg, { role, uid: SA }, 'select private.encua_storage_ugc($1)', [SA]), e => e.code === '42501');
      }
      // Límit declarat: les guardes de 137 i 139 fixen el cos anterior per SHA-256 i refusen reaplicar-se damunt.
      for (const [sql, codi] of [[M137, 'SDP-C1-NEW-DRIFT'], [M139, 'SDP-PURGA-LSSI-DEPENDENCY']]) {
        await assert.rejects(pg.transaction(async tx => { await tx.exec(cosMigracio(sql)); }), e => e.code === '55000' && e.message.startsWith(codi));
      }
      assert.deepEqual(await Promise.all(firmes.map(proc)), abans);
    });
  } finally { await pg.close(); }
});
