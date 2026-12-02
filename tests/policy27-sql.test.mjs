// Onada 261201_1533 · Carril 1 · La migració 20261202090000 (/legal 2.7, NO aplicada) executada de debò en
// PGlite i en PostgreSQL 18.6 local sobre el catàleg real anterior, sense la 2.6 de 2611080440 (substituïda: a
// Producció no s'aplica mai). Prova les guardes de data (SDP-RGPD-027 amb el marcador de la plantilla,
// SDP-RGPD-028 retroactiva), la inserció amb la data del Mestre, la repetició, el consentiment d'una alta
// posterior i el conflicte amb una 2.7 preexistent. Cap xarxa ni SQL remot.
// T19 (v1.2.30) · El Mestre fixa la data el 2-12-2026: la migració, la 152 del catàleg (append-only darrere d'S5 i
// d'S6), ja la porta. S'executen els bytes exactes del fitxer; la plantilla amb el marcador es reconstruïx amb
// plantillaPolitica27. Cap regla depén del rellotge: una data fixa no caduca.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { createHash } from 'node:crypto';
import path from 'node:path';
import { tmpdir } from 'node:os';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { verifica } from '../scripts/supabase/verifica-migracions.mjs';
import { DELIM_27, MARCADOR_DATA, MIGRACIO_27, fixaDataPolitica27, plantillaPolitica27 } from './helpers/legalR27Forense.js';
import { startLocalPostgres } from './fixtures/postgres-local.mjs';
import { creaPlaMigracions, generaSql } from '../tooling/node0/hidrata-postgres-node0.mjs';
const root = fileURLToPath(new URL('..', import.meta.url));
const modulePath = process.env.SDP_PGLITE_MODULE;
if (!modulePath || !path.isAbsolute(modulePath)) throw new Error('Explicit local SDP_PGLITE_MODULE required; no installation or remote SQL');
const moduleURL = pathToFileURL(modulePath), { PGlite } = await import(moduleURL.href);
const { pgcrypto } = await import(new URL('./contrib/pgcrypto.js', moduleURL));
const sha = value => createHash('sha256').update(value).digest('hex');
const SUBSTITUIDA_26 = '2611080440_politica_privacitat_2_6.sql';
const dir = path.join(root, 'supabase/migrations');
const load = name => fs.readFileSync(path.join(dir, name), 'utf8');
const scalar = async (db, sql, params = []) => Object.values((await db.query(sql, params)).rows[0])[0];
/* La migració tal com és al fitxer (la data del Mestre) i la seua plantilla (el marcador). */
const sql = load(MIGRACIO_27);
const plantilla = plantillaPolitica27(sql);
const DATA_DEL_MESTRE = '2026-12-02';
const HASH_FIXAT = '39691e450ec9b90f5d6d3b6323a8c47ad9309137d0b8bdf95799c8ab151e51a3';
const fixat = { sql, html: sql.split(DELIM_27)[1], sha256: HASH_FIXAT, vigentDesDe: '2026-12-02 00:00:00+01' };
/** Executa una migració que ha d'avortar: el codi SQLSTATE i el missatge, i desfà la transacció avortada. */
async function avorta(db, text) {
  try { await db.exec(text); } catch (error) { await db.exec('ROLLBACK'); return { code: error.code, message: error.message }; }
  return null;
}

test('policy2.7: the file is the template fixed with the Master date, and it is the last (152nd, append-only) migration', () => {
  assert.equal(MIGRACIO_27, '20261202090000_politica_privacitat_2_7.sql');
  assert.ok(!sql.includes(MARCADOR_DATA));
  assert.ok(plantilla.includes(MARCADOR_DATA));
  assert.equal(fixaDataPolitica27(plantilla, DATA_DEL_MESTRE).sql, sql);
  // Gauntlet T22 L27-01 · La plantilla que s'executa no diu la data del Mestre enlloc, ni tan sols a la capçalera.
  assert.ok(!plantilla.includes(DATA_DEL_MESTRE));
  assert.ok(plantilla.includes('\n--   node tests/helpers/legalR27Forense.js --data AAAA-MM-DD --escriu\n'));
  assert.equal(sha(fixat.html), HASH_FIXAT);
  const report = verifica({ arrel: root }); assert.deepEqual(report.errors, []);
  const files = fs.readdirSync(dir).filter(f => f.endsWith('.sql'));
  const ordered = report.ordre.filter(n => n.tipus === 'migracio').map(n => files.find(f => f.startsWith(n.id + '_')));
  assert.equal(ordered.length, 152);
  assert.deepEqual(ordered.slice(-3), ['20261201164000_s5_privadesa_lectures_publiques.sql', '20261201213000_s6_menu_quota_i_q3_indexat.sql', MIGRACIO_27]);
  assert.deepEqual(creaPlaMigracions().migrations.slice(-3).map(m => m.file), ordered.slice(-3));
});

for (const engine of (process.env.SDP_POLICY27_ENGINE ? [process.env.SDP_POLICY27_ENGINE] : ['pglite', 'native'])) test(`policy2.7 · ${engine}: fails closed with the Master date marker, never retroactive, sealed once with the fixed date`, { timeout: 300000 }, async t => {
  const report = verifica({ arrel: root }); assert.deepEqual(report.errors, []);
  const files = fs.readdirSync(dir).filter(f => f.endsWith('.sql'));
  const ordered = report.ordre.filter(n => n.tipus === 'migracio').map(n => files.find(f => f.startsWith(n.id + '_')));
  assert.deepEqual([...ordered].sort(), files.sort());
  const index27 = ordered.indexOf(MIGRACIO_27);
  assert.equal(index27, ordered.length - 1, 'la 2.7 és l’última del catàleg (append-only)');
  // S5 i S6 (150 i 151) van davant i s'apliquen; la 2.6 (substituïda) i la 2.7 no.
  const abans = ordered.filter(f => f !== MIGRACIO_27 && f !== SUBSTITUIDA_26);
  assert.equal(abans.length, ordered.length - 2);
  let db, cluster;
  const oldFetch = globalThis.fetch; globalThis.fetch = () => { throw new Error('NETWORK_DISABLED'); };
  try {
    if (engine === 'pglite') {
      db = new PGlite({ extensions: { pgcrypto } });
      await db.exec(fs.readFileSync(path.join(root, 'tooling/node0/bootstrap-node0.sql'), 'utf8'));
      for (const file of abans) await db.exec(load(file));
      assert.match(await scalar(db, 'select version()'), /PostgreSQL 17\.5/);
    } else {
      cluster = await startLocalPostgres({ dataRoot: path.join(tmpdir(), 'sdp-policy27-pg') });
      db = cluster.db; db.exec = text => db.query(text);
      const plan = creaPlaMigracions(), sense = plan.migrations.filter(m => m.file !== MIGRACIO_27 && m.file !== SUBSTITUIDA_26);
      assert.deepEqual(sense.map(m => m.file), abans);
      await db.query(generaSql({ ...plan, migrations: sense }, null, { advisoryLock: false }));
      assert.match(await scalar(db, 'select version()'), /PostgreSQL 18\.6(?:\s|$)/);
      assert.equal(await scalar(db, 'select inet_server_addr()'), null);
    }
    const anteriors = (await db.query('select versio,vigent_des_de,url,text_sha256,text_complet from public.politiques_privacitat order by versio')).rows;
    assert.equal(await scalar(db, 'select private.versio_vigent()'), '2.5');

    await t.test('with the date marker (the template) the migration aborts before inserting anything (SDP-RGPD-027)', async () => {
      assert.ok(plantilla.includes(MARCADOR_DATA));
      const error = await avorta(db, plantilla);
      assert.equal(error?.code, '22023');
      assert.match(error.message, /^SDP-RGPD-027: la política 2\.7 encara no té la data de vigència fixada pel Mestre\./);
      assert.equal(Number(await scalar(db, "select count(*) from public.politiques_privacitat where versio='2.7'")), 0);
      assert.equal(await scalar(db, 'select private.versio_vigent()'), '2.5');
    });

    await t.test('a retroactive date is refused (SDP-RGPD-028): before 2026-12-01 or not after another version', async () => {
      for (const dia of ['2026-11-30', '2026-11-06']) {
        const retro = plantilla.split(`'${MARCADOR_DATA}'`).join(`'${dia} 00:00:00+01'`);
        const error = await avorta(db, retro);
        assert.equal(error?.code, '22023', dia);
        assert.match(error.message, /^SDP-RGPD-028: la vigència .* de la política 2\.7 seria retroactiva/, dia);
      }
      // Una versió (sintètica) vigent el mateix dia o l'endemà: la 2.7 del 2-12 ja no seria posterior. Només la guarda
      // de la migració real, en una transacció desfeta; dates fixes, cap now().
      const guarda = sql.match(/do \$guarda_data_2_7\$[\s\S]*?\$guarda_data_2_7\$;/)[0];
      for (const dia of ['2026-12-02', '2026-12-03']) {
        await db.exec('BEGIN');
        try {
          await db.query("insert into public.politiques_privacitat(versio,vigent_des_de,text_sha256,text_complet) values('sintetica-posterior',$1::timestamptz,$2,'x')", [`${dia} 00:00:00+01`, sha('x')]);
          await assert.rejects(db.exec(guarda), e => e.code === '22023' && /^SDP-RGPD-028: /.test(e.message), dia);
        } finally { await db.exec('ROLLBACK'); }
      }
      assert.equal(Number(await scalar(db, "select count(*) from public.politiques_privacitat where versio in ('2.7','sintetica-posterior')")), 0);
    });

    await t.test('with the Master date (2026-12-02, the file bytes) it stores exactly the fixed 2.7, is repeatable and preserves every older row', async () => {
      await db.exec(sql);
      const row = (await db.query("select versio,url,text_sha256,text_complet,vigent_des_de from public.politiques_privacitat where versio='2.7'")).rows[0];
      assert.deepEqual({ ...row, vigent_des_de: row.vigent_des_de.toISOString() }, { versio: '2.7', url: '/legal', text_sha256: sha(fixat.html), text_complet: fixat.html, vigent_des_de: '2026-12-01T23:00:00.000Z' });
      assert.equal(row.text_sha256, HASH_FIXAT);
      assert.equal(await scalar(db, 'select private.versio_vigent()'), '2.7');
      const despres = (await db.query("select versio,vigent_des_de,url,text_sha256,text_complet from public.politiques_privacitat where versio <> '2.7' order by versio")).rows;
      assert.deepEqual(despres, anteriors);
      await db.exec(sql);
      assert.equal(Number(await scalar(db, "select count(*) from public.politiques_privacitat where versio='2.7'")), 1);
      // La plantilla, ara amb la 2.7 ja inserida, continua avortant abans de res (cap fila nova ni canviada).
      const error = await avorta(db, plantilla);
      assert.equal(error?.code, '22023');
      assert.equal(Number(await scalar(db, "select count(*) from public.politiques_privacitat")), anteriors.length + 1);
    });

    await t.test('a signup after the publication stores 2.7 and its HTML hash', async () => {
      await db.query("insert into public.towns(id,slug,name) values('27000000-0000-4000-8000-000000000001','policy27-test','Policy27 synthetic fixture')");
      await db.query('insert into auth.users(id,email,raw_user_meta_data) values($1,$2,$3)', ['27000000-0000-4000-8000-000000000002', 'after27@example.invalid', { accepta_rgpd: true, versio_politica: '2.7', tenant_id: '27000000-0000-4000-8000-000000000001', full_name: 'Synthetic After27' }]);
      assert.deepEqual((await db.query("select versio_politica,text_sha256 from public.consentiments where user_id='27000000-0000-4000-8000-000000000002' and tipus='rgpd_acepta'")).rows, [{ versio_politica: '2.7', text_sha256: HASH_FIXAT }]);
    });

    await t.test('the database CHECK and the immutable trigger reject altered text and deletion', async () => {
      await assert.rejects(db.query("update public.politiques_privacitat set text_complet=text_complet||' ',text_sha256=$1 where versio='2.7'", [sha(fixat.html + ' ')]), e => e.code === '42501');
      await assert.rejects(db.query("delete from public.politiques_privacitat where versio='2.7'"), e => e.code === '42501');
    });

    await t.test('a pre-existing conflicting 2.7 is rejected (SDP-RGPD-021) and left untouched', async () => {
      await db.exec('BEGIN');
      try {
        await db.exec('alter table public.politiques_privacitat disable trigger trg_politiques_immutables');
        await db.query("update public.politiques_privacitat set url='/conflicting' where versio='2.7'");
        await db.exec('alter table public.politiques_privacitat enable trigger trg_politiques_immutables');
        const body = sql.slice(sql.indexOf('insert into'), sql.lastIndexOf('commit;'));
        await assert.rejects(db.exec(body), e => e.code === '42501' && /SDP-RGPD-021/.test(e.message));
      } finally { await db.exec('ROLLBACK'); }
      assert.equal(await scalar(db, "select url from public.politiques_privacitat where versio='2.7'"), '/legal');
    });
  } finally {
    globalThis.fetch = oldFetch;
    if (cluster) await cluster.close(); else await db?.close();
  }
});
