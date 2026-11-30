/**
 * KIT_M4-D (KIT_N3 #12 · SQL-CARREGA) · Verificació dual (PGlite WASM + PostgreSQL natiu)
 * de `private.connexions_arestes_de(text, text)` O(deg(v)):
 *   1. Paritat 100 % exacta de files, columnes, ordre, RLS i visibilitat respecte de
 *      l'oracle original `private.connexions_arestes()` en PGlite WASM i PostgreSQL natiu
 *      (incloent bloquejos, seguiments d'entitat, reactivacions i cas frontera d'auto-llaç).
 *   2. ACL mínimes (`anon`, `authenticated`, `service_role`, `public` sense EXECUTE sobre
 *      `private.connexions_arestes_de`), `SECURITY DEFINER`, `search_path=""` i idempotència.
 *   3. Escala de 5.000 arestes sintètiques + `ANALYZE public.seguiments` + `EXPLAIN (FORMAT JSON)`
 *      + estadístiques transaccionals (`pg_stat_xact_user_tables` / `pg_stat_xact_user_indexes`),
 *      demostrant empíricament `Index Scan` / `Bitmap Index Scan` en totes les branques
 *      i ZERO `Seq Scan`.
 */
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import test, { describe } from 'node:test';
import assert from 'node:assert/strict';

const FITXER_ACTUAL = fileURLToPath(import.meta.url);
const DIR_ACTUAL = path.dirname(FITXER_ACTUAL);
const NOM_SQL_CANDIDAT = '20261130030000_m4d_connexions_arestes_indexades.sql';

const ARREL = process.env.SDP_PROJECT_ROOT
  ? path.resolve(process.env.SDP_PROJECT_ROOT)
  : fs.existsSync(path.join(process.cwd(), 'supabase/ordre_desplegament.json'))
    ? process.cwd()
    : path.resolve(DIR_ACTUAL, '..');

const RUTA_SQL_CANDIDAT = fs.existsSync(path.join(DIR_ACTUAL, NOM_SQL_CANDIDAT))
  ? path.join(DIR_ACTUAL, NOM_SQL_CANDIDAT)
  : path.join(ARREL, 'supabase/migrations', NOM_SQL_CANDIDAT);

const SQL_CANDIDAT = fs.readFileSync(RUTA_SQL_CANDIDAT, 'utf8');

const BOOTSTRAP_INFRA = `
CREATE ROLE anon NOLOGIN;
CREATE ROLE authenticated NOLOGIN;
CREATE ROLE service_role NOLOGIN BYPASSRLS;
CREATE SCHEMA auth;
CREATE TABLE auth.users(id uuid PRIMARY KEY,email text,raw_user_meta_data jsonb NOT NULL DEFAULT '{}');
CREATE FUNCTION auth.uid() RETURNS uuid LANGUAGE sql STABLE AS $$SELECT nullif(current_setting('request.jwt.claim.sub',true),'')::uuid$$;
GRANT USAGE ON SCHEMA auth TO anon,authenticated,service_role;
GRANT EXECUTE ON FUNCTION auth.uid() TO anon,authenticated,service_role;
CREATE FUNCTION auth.jwt() RETURNS jsonb LANGUAGE sql STABLE AS $$SELECT coalesce(nullif(current_setting('request.jwt.claims',true),'')::jsonb,'{}'::jsonb)$$;
CREATE FUNCTION auth.role() RETURNS text LANGUAGE sql STABLE AS $$SELECT coalesce(nullif(current_setting('request.jwt.claim.role',true),''),'authenticated')$$;
CREATE TABLE auth.sessions(id uuid PRIMARY KEY DEFAULT gen_random_uuid(),user_id uuid REFERENCES auth.users(id) ON DELETE CASCADE);
ALTER TABLE auth.users ADD COLUMN banned_until timestamptz;
ALTER TABLE auth.users ADD COLUMN email_confirmed_at timestamptz;
CREATE SCHEMA storage;
CREATE TABLE storage.buckets(id text PRIMARY KEY,name text,public boolean,file_size_limit bigint,allowed_mime_types text[]);
CREATE TABLE storage.objects(id uuid PRIMARY KEY DEFAULT gen_random_uuid(),bucket_id text REFERENCES storage.buckets(id),name text,owner uuid,owner_id text,metadata jsonb,version text,created_at timestamptz DEFAULT now(),UNIQUE(bucket_id,name));
ALTER TABLE storage.objects ENABLE ROW LEVEL SECURITY;
CREATE FUNCTION storage.foldername(name text) RETURNS text[] LANGUAGE sql IMMUTABLE AS $$SELECT (string_to_array(name,'/'))[1:array_length(string_to_array(name,'/'),1)-1]$$;
CREATE FUNCTION storage.operation() RETURNS text LANGUAGE sql STABLE AS $$SELECT current_setting('storage.operation',true)$$;
GRANT USAGE ON SCHEMA storage TO anon,authenticated,service_role;
GRANT SELECT,INSERT,UPDATE,DELETE ON storage.objects TO authenticated;
CREATE SCHEMA realtime;
CREATE TABLE realtime.messages(id bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,extension text,topic text,payload jsonb);
ALTER TABLE realtime.messages ENABLE ROW LEVEL SECURITY;
CREATE FUNCTION realtime.topic() RETURNS text LANGUAGE sql STABLE AS $$SELECT current_setting('realtime.topic',true)$$;
`;

async function carregaCatalegBase() {
  const { capcalera, comparaVersions, dependenciesDeclarades, llegixOrdre, ordena, versioDeFitxer } = await import(
    pathToFileURL(path.join(ARREL, 'scripts/supabase/verifica-migracions.mjs')).href
  );
  const migDir = path.join(ARREL, 'supabase/migrations');
  const ordreText = fs.readFileSync(path.join(ARREL, 'supabase/ordre_desplegament.json'), 'utf8');
  const inventari = fs.readdirSync(migDir)
    .filter((f) => /^(?:\d{10}|\d{14})_.+\.sql$/.test(f) && f !== NOM_SQL_CANDIDAT)
    .sort();
  const versions = inventari.map(versioDeFitxer);
  /* Costura final v1.2.29 (ORD-01 de la revisió hostil de 261130) · ordre_desplegament.json descriu el catàleg sencer i
     ara porta la regla «si 2611032100 → [20261130030000]»: la candidata no s'aplica a la base d'esta prova, però
     existix al catàleg, i el lector de l'ordre l'ha de conéixer per a validar la regla. El pla aplicat no canvia. */
  const ordreDeclarat = llegixOrdre(ordreText, new Set([...versions, versioDeFitxer(NOM_SQL_CANDIDAT)]));
  const dependencies = new Map(
    inventari.map((file) => {
      const versio = versioDeFitxer(file);
      return [
        versio,
        dependenciesDeclarades(capcalera(fs.readFileSync(path.join(migDir, file), 'utf8')), versio)
          .filter((d) => comparaVersions(d.versio, versio) < 0)
          .map((d) => d.versio),
      ];
    }),
  );
  const pla = ordena({
    versions,
    dependencies,
    restriccions: ordreDeclarat.restriccions,
    portes: ordreDeclarat.portes,
  });
  assert.deepEqual(pla.errors, []);
  return pla.ordre
    .filter((p) => p.tipus === 'migracio')
    .map((p) => {
      const file = inventari.find((f) => f.startsWith(p.id + '_'));
      return { file, sql: fs.readFileSync(path.join(migDir, file), 'utf8') };
    });
}

function recullNodesPla(node, llista = []) {
  if (!node || typeof node !== 'object') return llista;
  if (typeof node['Node Type'] === 'string') {
    llista.push({
      nodeType: node['Node Type'],
      relation: node['Relation Name'] ?? null,
      indexName: node['Index Name'] ?? null,
      indexCond: node['Index Cond'] ?? null,
      recheckCond: node['Recheck Cond'] ?? null,
      filter: node.Filter ?? null,
      actualRows: node['Actual Rows'] ?? null,
    });
  }
  if (Array.isArray(node.Plans)) {
    for (const fill of node.Plans) recullNodesPla(fill, llista);
  }
  return llista;
}

const T = '00000000-0000-4000-8000-000000000101';
const A = '00000000-0000-4000-8000-000000000001';
const B = '00000000-0000-4000-8000-000000000002';
const C = '00000000-0000-4000-8000-000000000003';
const D = '00000000-0000-4000-8000-000000000004';
const E = '00000000-0000-4000-8000-000000000005';
// Costura final v1.2.29 (esmena P2 del Gauntlet) · F és admin d'O1 sense ser qui en signa els seguiments (A).
const F = '00000000-0000-4000-8000-000000000006';
/* Costura final v1.2.29 (REV2-M4D-01 de la segona revisió hostil) · G signa els seguiments de l'entitat O3 i H n'és
   una altra admin. O4 és una entitat només per a membres: un seguiment cap a ella no és viu. */
const G = '00000000-0000-4000-8000-000000000007';
const H = '00000000-0000-4000-8000-000000000008';
// I ha demanat la baixa: el seu seguiment cap a A ja no és viu (private.poble_compartit).
const I = '00000000-0000-4000-8000-000000000009';
const O1 = '00000000-0000-4000-9000-000000000001';
const O2 = '00000000-0000-4000-9000-000000000002';
const O3 = '00000000-0000-4000-9000-000000000003';
const O4 = '00000000-0000-4000-9000-000000000004';

async function populaEscenariParitat(exec, query) {
  await query("INSERT INTO public.towns(id,slug,name) VALUES($1,'sella','Sella') ON CONFLICT DO NOTHING", [T]);
  for (const id of [A, B, C, D, E, F, G, H, I]) {
    await query(
      'INSERT INTO auth.users(id,email,raw_user_meta_data) VALUES($1,$2,$3)',
      [id, `m4d-${id.slice(-1)}@example.invalid`, { tenant_id: T, name: `Persona ${id.slice(-1)}`, rgpd: true }],
    );
  }
  // C és perfil privat; la resta públics
  await query('UPDATE public.profiles SET is_public = (id <> $1)', [C]);
  for (const [id, creator, slug] of [[O1, A, 'cooperativa-sella'], [O2, B, 'forn-sella']]) {
    await query(
      "INSERT INTO public.organizations(id,tenant_id,kind,name,slug,created_by,visibility) VALUES($1,$2,'group',$3,$3,$4,'public')",
      [id, T, slug, creator],
    );
  }
  await query(
    "INSERT INTO public.organization_memberships(organization_id,tenant_id,user_id,role) VALUES($1,$2,$3,'member') ON CONFLICT DO NOTHING",
    [O1, T, D],
  );

  // Seguiments variats: mutus, unidireccionals, des d'entitat, cap a entitat, deixat, reactivat i amb bloqueig
  await query("INSERT INTO public.seguiments(tenant_id,seguidor,seguit_tipus,seguit_persona,creat_al) VALUES($1,$2,'persona',$3,'2026-11-01T10:00:00Z')", [T, A, B]);
  await query("INSERT INTO public.seguiments(tenant_id,seguidor,seguit_tipus,seguit_persona,creat_al,reactivat_al) VALUES($1,$2,'persona',$3,'2026-11-01T09:00:00Z','2026-11-02T12:00:00Z')", [T, B, A]);
  await query("INSERT INTO public.seguiments(tenant_id,seguidor,seguit_tipus,seguit_persona,creat_al) VALUES($1,$2,'persona',$3,'2026-11-01T11:00:00Z')", [T, A, C]);
  await query("INSERT INTO public.seguiments(tenant_id,seguidor,seguit_tipus,seguit_persona,creat_al,deixat_al) VALUES($1,$2,'persona',$3,'2026-11-01T08:00:00Z','2026-11-03T08:00:00Z')", [T, D, A]);
  await query("INSERT INTO public.seguiments(tenant_id,seguidor,seguit_tipus,seguit_entitat,creat_al) VALUES($1,$2,'entitat',$3,'2026-11-04T10:00:00Z')", [T, A, O2]);
  await query("INSERT INTO public.seguiments(tenant_id,seguidor,seguidor_entitat,seguit_tipus,seguit_persona,creat_al) VALUES($1,$2,$3,'persona',$4,'2026-11-05T10:00:00Z')", [T, B, O2, A]);
  // Entitat O1 (administrada per A) seguix persona A: cas subtil on s.seguidor = A però seguidor_entitat = O1!
  await query("INSERT INTO public.seguiments(tenant_id,seguidor,seguidor_entitat,seguit_tipus,seguit_persona,creat_al) VALUES($1,$2,$3,'persona',$4,'2026-11-06T10:00:00Z')", [T, A, O1, A]);
  await query("INSERT INTO public.seguiments(tenant_id,seguidor,seguidor_entitat,seguit_tipus,seguit_entitat,creat_al) VALUES($1,$2,$3,'entitat',$4,'2026-11-06T11:00:00Z')", [T, A, O1, O2]);
  await query("INSERT INTO public.seguiments(tenant_id,seguidor,seguit_tipus,seguit_persona,creat_al) VALUES($1,$2,'persona',$3,'2026-11-06T12:00:00Z')", [T, E, A]);
  /* Costura final v1.2.29 (esmena P2 del Gauntlet) · Les dues branques d'entitat també tenen un seguiment desfet:
     O1→D (entitat sortint) i C→O1 (entitat entrant). Sense el filtre deixat_al, les dues files tornarien a eixir:
     tota la resta dels predicats les deixa passar (cap bloqueig, mateix poble, O1 pública). */
  await query("INSERT INTO public.seguiments(tenant_id,seguidor,seguidor_entitat,seguit_tipus,seguit_persona,creat_al,deixat_al) VALUES($1,$2,$3,'persona',$4,'2026-11-07T10:00:00Z','2026-11-08T10:00:00Z')", [T, A, O1, D]);
  await query("INSERT INTO public.seguiments(tenant_id,seguidor,seguit_tipus,seguit_entitat,creat_al,deixat_al) VALUES($1,$2,'entitat',$3,'2026-11-07T11:00:00Z','2026-11-08T11:00:00Z')", [T, C, O1]);
  /* I un bloqueig per admin d'entitat on els dos predicats no coincidixen: F (admin d'O1) bloqueja B, i O1 (signat
     per A) seguix B. bloqueig_de_seguiment(A,'persona',B) només mira A i torna null; connexions_bloqueig('entitat',O1,…)
     mira tots els admins d'O1 i és cert. Sense connexions_bloqueig a l'entitat sortint o a la persona entrant, O1→B ix. */
  await query(
    "INSERT INTO public.organization_memberships(organization_id,tenant_id,user_id,role) VALUES($1,$2,$3,'admin') ON CONFLICT DO NOTHING",
    [O1, T, F],
  );
  await query("INSERT INTO public.seguiments(tenant_id,seguidor,seguidor_entitat,seguit_tipus,seguit_persona,creat_al) VALUES($1,$2,$3,'persona',$4,'2026-11-07T12:00:00Z')", [T, A, O1, B]);
  /* Costura final v1.2.29 (REV2-M4D-01 de la segona revisió hostil) · Tres seguiments entitat→entitat, tots signats
     per G des d'O3, perquè cada predicat de les branques d'entitat siga l'únic que exclou una fila:
       · O3→O2: H, una altra admin d'O3, ha bloquejat l'entitat O2. connexions_bloqueig('entitat',O3,'entitat',O2) és
         cert i bloqueig_de_seguiment(G,'entitat',O2) és null: només connexions_bloqueig la lleva de l'entrant d'O2.
       · O3→O1: F, admin d'O1, ha bloquejat la persona G. bloqueig_de_seguiment(G,'entitat',O1) és 'seguit' i
         connexions_bloqueig('entitat',O3,'entitat',O1) és fals: només bloqueig_de_seguiment la lleva de l'entrant d'O1.
       · O3→O4: O4 és només per a membres, i seguiment_d_entitat_viu(O3,'entitat',O4) és fals: és l'únic predicat
         que la lleva del sortint d'O3.
     I dos més per a les branques de persona, que la revisió no demanava però que costen dues files:
       · O3→D (entitat→persona): D ha bloquejat G, qui signa. bloqueig_de_seguiment(G,'persona',D) és 'seguit' i
         connexions_bloqueig('entitat',O3,'persona',D) és fals: només bloqueig_de_seguiment la lleva de l'entrant de D.
       · I→A: I ha demanat la baixa i seguiment_viu(I,'persona',A) és fals: és l'únic predicat que la lleva del
         sortint d'I i de l'entrant d'A.
     Queden fora, perquè són mutants equivalents: a la branca de persona sortint, bloqueig_de_seguiment i
     connexions_bloqueig('persona',…) diuen el mateix; i les guardes d'auto-llaç i «seguidor_entitat is not null»
     només canvien un estat que els CHECK de public.seguiments ja impedixen. */
  for (const [id, slug, visibilitat] of [[O3, 'teatre-sella', 'public'], [O4, 'colla-sella', 'members']]) {
    await query(
      "INSERT INTO public.organizations(id,tenant_id,kind,name,slug,created_by,visibility) VALUES($1,$2,'group',$3,$3,$4,$5)",
      [id, T, slug, G, visibilitat],
    );
  }
  await query(
    "INSERT INTO public.organization_memberships(organization_id,tenant_id,user_id,role) VALUES($1,$2,$3,'admin') ON CONFLICT DO NOTHING",
    [O3, T, H],
  );
  for (const [desti, hora] of [[O2, '10'], [O1, '11'], [O4, '12']]) {
    await query(
      `INSERT INTO public.seguiments(tenant_id,seguidor,seguidor_entitat,seguit_tipus,seguit_entitat,creat_al) VALUES($1,$2,$3,'entitat',$4,'2026-11-09T${hora}:00:00Z')`,
      [T, G, O3, desti],
    );
  }
  await query("INSERT INTO public.seguiments(tenant_id,seguidor,seguidor_entitat,seguit_tipus,seguit_persona,creat_al) VALUES($1,$2,$3,'persona',$4,'2026-11-09T13:00:00Z')", [T, G, O3, D]);
  await query("INSERT INTO public.seguiments(tenant_id,seguidor,seguit_tipus,seguit_persona,creat_al) VALUES($1,$2,'persona',$3,'2026-11-09T14:00:00Z')", [T, I, A]);
  await query('UPDATE public.profiles SET baixa_demanada_at = $2 WHERE id = $1', [I, '2026-11-10T09:00:00Z']);
  for (const [bloquejador, tipus, bloquejat] of [[A, 'persona', E], [F, 'persona', B], [F, 'persona', G], [H, 'entitat', O2], [D, 'persona', G]]) {
    await exec('BEGIN');
    await query(
      "SELECT set_config('request.jwt.claim.sub',$1,true),set_config('request.jwt.claim.role','authenticated',true),set_config('request.jwt.claims',$2,true)",
      [bloquejador, JSON.stringify({ sub: bloquejador, role: 'authenticated', aal: 'aal2' })],
    );
    await exec('SET LOCAL ROLE authenticated');
    await query(
      `INSERT INTO public.bloquejos(bloquejador,bloquejat_tipus,${tipus === 'persona' ? 'bloquejat_persona' : 'bloquejat_entitat'}) VALUES($1,$2,$3)`,
      [bloquejador, tipus, bloquejat],
    );
    await exec('COMMIT');
  }

  // Consentiments globals públics per poder mesurar paritat de les RPC públiques i privades
  for (const [tipus, id] of [['persona', A], ['persona', B], ['persona', D], ['entitat', O1], ['entitat', O2]]) {
    await exec('BEGIN');
    const actor = id === O1 ? A : id === O2 ? B : id;
    await query(
      "SELECT set_config('request.jwt.claim.sub',$1,true),set_config('request.jwt.claim.role','authenticated',true),set_config('request.jwt.claims',$2,true)",
      [actor, JSON.stringify({ sub: actor, role: 'authenticated', aal: 'aal2' })],
    );
    await exec('SET LOCAL ROLE authenticated');
    await query("SELECT public.desa_visibilitat_connexions($1,$2,'publica',null,null)", [tipus, id]);
    await exec('COMMIT');
  }
}

async function capturaSnapshotRpcs(exec, query) {
  const com = async (uid, role, fn) => {
    await exec('BEGIN');
    try {
      await query(
        "SELECT set_config('request.jwt.claim.sub',$1,true),set_config('request.jwt.claim.role',$2,true),set_config('request.jwt.claims',$3,true)",
        [uid ?? '', role, JSON.stringify({ sub: uid, role, aal: 'aal2' })],
      );
      await exec(`SET LOCAL ROLE ${role}`);
      const r = await fn();
      await exec('COMMIT');
      return r;
    } catch (e) {
      await exec('ROLLBACK');
      throw e;
    }
  };

  const out = {};
  for (const [tipus, id] of [['persona', A], ['persona', B], ['persona', D], ['entitat', O1], ['entitat', O2], ['poble', 'sella']]) {
    out[`pub_anon_${tipus}_${id}`] = (await com(null, 'anon', () => query('SELECT public.connexions_publiques_de($1,$2) AS r', [tipus, id]))).rows[0].r;
    out[`pub_authB_${tipus}_${id}`] = (await com(B, 'authenticated', () => query('SELECT public.connexions_publiques_de($1,$2) AS r', [tipus, id]))).rows[0].r;
    out[`pub_authE_${tipus}_${id}`] = (await com(E, 'authenticated', () => query('SELECT public.connexions_publiques_de($1,$2) AS r', [tipus, id]))).rows[0].r;
  }
  for (const [tipus, id] of [['entitat', O1], ['entitat', O2], ['poble', 'sella']]) {
    out[`mem_anon_${tipus}_${id}`] = (await com(null, 'anon', () => query('SELECT public.membres_i_entitats_connectades_de($1,$2) AS r', [tipus, id]))).rows[0].r;
  }
  for (const [tipus, id, actor] of [['persona', A, A], ['persona', B, B], ['entitat', O1, A], ['entitat', O2, B]]) {
    out[`pref_${tipus}_${id}`] = (await com(actor, 'authenticated', () => query('SELECT public.preferencies_connexions($1,$2) AS r', [tipus, id]))).rows[0].r;
  }
  return out;
}

const entradaPglite = process.env.SDP_PGLITE_MODULE?.trim() || '';
if (!entradaPglite || !fs.existsSync(entradaPglite.startsWith('file:') ? fileURLToPath(new URL(entradaPglite)) : path.resolve(entradaPglite))) {
  test('M4-D · PGlite WASM requerix SDP_PGLITE_MODULE explícit', {
    skip: 'Falta SDP_PGLITE_MODULE existent; la bateria PGlite es declara omesa.',
  }, () => {});
} else {
  describe('M4-D · PGlite WASM · paritat exacta, ACL, idempotència i auto-llaç', { concurrency: false }, () => {
    test('paritat 100 % entre oracle connexions_arestes() i connexions_arestes_de(), ACL tancades i zero duplicat en auto-llaç', async (t) => {
      const moduleURL = entradaPglite.startsWith('file:') ? new URL(entradaPglite) : pathToFileURL(path.resolve(entradaPglite));
      const { PGlite } = await import(moduleURL.href);
      const { pgcrypto } = await import(new URL('./contrib/pgcrypto.js', moduleURL));
      const db = new PGlite({ extensions: { pgcrypto } });
      t.after(() => db.close());

      await db.exec(BOOTSTRAP_INFRA);
      const migracions = await carregaCatalegBase();
      for (const m of migracions) await db.exec(m.sql);

      await populaEscenariParitat((s) => db.exec(s), (s, p) => db.query(s, p));
      const abansRpcs = await capturaSnapshotRpcs((s) => db.exec(s), (s, p) => db.query(s, p));

      // Aplicació i reaplicació idempotent del candidat M4-D
      await db.exec(SQL_CANDIDAT);
      await db.exec(SQL_CANDIDAT);

      const despresRpcs = await capturaSnapshotRpcs((s) => db.exec(s), (s, p) => db.query(s, p));
      assert.deepEqual(despresRpcs, abansRpcs, 'Paritat 100 % idèntica en totes les RPC lectores i de preferències');

      // Paritat fila per fila de private.connexions_arestes_de vs oracle filtrat sobre connexions_arestes()
      for (const [tipus, id] of [
        ['persona', A], ['persona', B], ['persona', C], ['persona', D], ['persona', E], ['persona', F], ['persona', G], ['persona', H], ['persona', I],
        ['entitat', O1], ['entitat', O2], ['entitat', O3], ['entitat', O4],
      ]) {
        const oracle = (await db.query(
          `SELECT origen_tipus, origen_id, desti_tipus, desti_id, creat_al::text, actor_persona
             FROM private.connexions_arestes() a
            WHERE (a.origen_tipus = $1 AND a.origen_id = $2::uuid)
               OR (a.desti_tipus = $1 AND a.desti_id = $2::uuid)
            ORDER BY origen_tipus, origen_id, desti_tipus, desti_id, creat_al`,
          [tipus, id],
        )).rows;
        const indexada = (await db.query(
          `SELECT origen_tipus, origen_id, desti_tipus, desti_id, creat_al::text, actor_persona
             FROM private.connexions_arestes_de($1, $2)
            ORDER BY origen_tipus, origen_id, desti_tipus, desti_id, creat_al`,
          [tipus, id],
        )).rows;
        assert.deepEqual(indexada, oracle, `Paritat exacta d'arestes per a ${tipus}:${id}`);
      }

      /* Costura final v1.2.29 (esmena P2 del Gauntlet) · El fixture exercix de veres els filtres de les branques
         d'entitat: si un mutant els esborra, la paritat d'ací dalt cau per a entitat:O1 i persona:B. */
      const desfets = (await db.query(
        `SELECT count(*)::int AS n FROM public.seguiments
          WHERE deixat_al IS NOT NULL AND ((seguidor_entitat = $1 AND seguit_persona = $2) OR (seguidor = $3 AND seguit_entitat = $1))`,
        [O1, D, C],
      )).rows[0].n;
      assert.equal(desfets, 2, 'Fixture: O1→D i C→O1 desfets (deixat_al)');
      const bloqueigs = (await db.query(
        "SELECT private.bloqueig_de_seguiment($1,'persona',$2) AS de_seguiment, private.connexions_bloqueig('entitat',$3,'persona',$2) AS de_connexions",
        [A, B, O1],
      )).rows[0];
      assert.equal(bloqueigs.de_seguiment, null, "bloqueig_de_seguiment només mira qui signa (A)");
      assert.equal(bloqueigs.de_connexions, true, "connexions_bloqueig mira tots els admins d'O1 (F bloqueja B)");
      const arestesO1 = (await db.query(
        "SELECT origen_tipus || ':' || origen_id || '>' || desti_tipus || ':' || desti_id AS k FROM private.connexions_arestes_de('entitat', $1)",
        [O1],
      )).rows.map((r) => r.k);
      for (const k of [`entitat:${O1}>persona:${D}`, `persona:${C}>entitat:${O1}`, `entitat:${O1}>persona:${B}`]) {
        assert.equal(arestesO1.includes(k), false, `${k} no pot eixir (desfet o bloquejat per un admin d'O1)`);
      }

      /* Costura final v1.2.29 (REV2-M4D-01) · Cada seguiment O3→… depén d'un sol predicat de la seua branca: si es
         retira connexions_bloqueig o bloqueig_de_seguiment de l'entrant d'entitat, o seguiment_d_entitat_viu del
         sortint d'entitat, la paritat d'ací dalt cau per a entitat:O2, entitat:O1 o entitat:O3. */
      const predicats = (await db.query(
        `SELECT private.connexions_bloqueig('entitat',$1,'entitat',$2) AS bloq_o2,
                private.bloqueig_de_seguiment($3,'entitat',$2) AS seg_o2,
                private.connexions_bloqueig('entitat',$1,'entitat',$4) AS bloq_o1,
                private.bloqueig_de_seguiment($3,'entitat',$4) AS seg_o1,
                private.seguiment_d_entitat_viu($1,'entitat',$5) AS viu_o4,
                private.seguiment_d_entitat_viu($1,'entitat',$2) AS viu_o2,
                private.seguiment_d_entitat_viu($1,'entitat',$4) AS viu_o1,
                private.connexions_bloqueig('entitat',$1,'persona',$6) AS bloq_d,
                private.bloqueig_de_seguiment($3,'persona',$6) AS seg_d,
                private.seguiment_d_entitat_viu($1,'persona',$6) AS viu_d,
                private.seguiment_viu($7,'persona',$8) AS viu_i_a,
                private.connexions_bloqueig('persona',$7,'persona',$8) AS bloq_i_a`,
        [O3, O2, G, O1, O4, D, I, A],
      )).rows[0];
      assert.deepEqual(predicats, {
        bloq_o2: true, seg_o2: null,
        bloq_o1: false, seg_o1: 'seguit',
        viu_o4: false, viu_o2: true, viu_o1: true,
        bloq_d: false, seg_d: 'seguit', viu_d: true,
        viu_i_a: false, bloq_i_a: false,
      }, 'Fixture: cada seguiment O3→… i I→A el lleva un sol predicat');
      const arestesDe = async (tipus, id) => (await db.query(
        "SELECT origen_tipus || ':' || origen_id || '>' || desti_tipus || ':' || desti_id AS k FROM private.connexions_arestes_de($1, $2)",
        [tipus, id],
      )).rows.map((r) => r.k);
      for (const [vertex, k] of [
        [O2, `entitat:${O3}>entitat:${O2}`],
        [O1, `entitat:${O3}>entitat:${O1}`],
        [O3, `entitat:${O3}>entitat:${O4}`],
      ]) {
        assert.equal((await arestesDe('entitat', vertex)).includes(k), false, `${k} no pot eixir al graf d'entitat:${vertex}`);
      }
      for (const [vertex, k] of [[D, `entitat:${O3}>persona:${D}`], [A, `persona:${I}>persona:${A}`], [I, `persona:${I}>persona:${A}`]]) {
        assert.equal((await arestesDe('persona', vertex)).includes(k), false, `${k} no pot eixir al graf de persona:${vertex}`);
      }

      // Entrades fora d'àmbit o no-UUID retornen 0 files sense explotar
      for (const [tipus, id] of [['poble', T], ['poble', 'sella'], ['persona', 'no-es-uuid'], [null, A], ['persona', null]]) {
        const r = await db.query('SELECT count(*)::int AS n FROM private.connexions_arestes_de($1, $2)', [tipus, id]);
        assert.equal(r.rows[0].n, 0);
      }

      // ACL estrictes i search_path buit
      const meta = (await db.query(
        `SELECT p.proname, p.prosecdef, p.proconfig,
                has_function_privilege('anon', p.oid, 'EXECUTE') AS anon,
                has_function_privilege('authenticated', p.oid, 'EXECUTE') AS auth,
                has_function_privilege('service_role', p.oid, 'EXECUTE') AS service,
                has_function_privilege('public', p.oid, 'EXECUTE') AS pub
           FROM pg_proc p
           JOIN pg_namespace n ON n.oid = p.pronamespace
          WHERE n.nspname = 'private'
            AND p.proname IN ('connexions_arestes_de', 'connexions_graf')`,
      )).rows;
      assert.equal(meta.length, 2);
      for (const f of meta) {
        assert.equal(f.prosecdef, true, f.proname);
        assert.deepEqual(f.proconfig, ['search_path=""'], f.proname);
        assert.equal(f.anon, false, f.proname);
        assert.equal(f.auth, false, f.proname);
        assert.equal(f.service, false, f.proname);
        assert.equal(f.pub, false, f.proname);
      }

      // Cas frontera d'auto-llaç: bloquejat pels CHECK vigents en ús normal, i sense duplicats si el CHECK es relaxara
      await assert.rejects(
        db.query("INSERT INTO public.seguiments(tenant_id,seguidor,seguit_tipus,seguit_persona) VALUES($1,$2,'persona',$2)", [T, A]),
        (err) => err.code === '23514',
      );
      await db.exec('BEGIN');
      try {
        await db.exec('ALTER TABLE public.seguiments DROP CONSTRAINT seguiments_no_autoseguiment');
        await db.query("INSERT INTO public.seguiments(tenant_id,seguidor,seguit_tipus,seguit_persona) VALUES($1,$2,'persona',$2)", [T, B]);
        const filesAuto = (await db.query(
          "SELECT count(*)::int AS n FROM private.connexions_arestes_de('persona', $1) WHERE origen_tipus = 'persona' AND origen_id = $1::uuid AND desti_tipus = 'persona' AND desti_id = $1::uuid",
          [B],
        )).rows[0].n;
        assert.ok(filesAuto <= 1, `Un auto-llaç mai es pot duplicar entre les dues branques UNION ALL (rebut ${filesAuto})`);
      } finally {
        await db.exec('ROLLBACK');
      }

      // Preflight DO $guard$: avorta amb 55000 (SDP-M4D-DEPENDENCIA) si falta un dels 4 índexs o una funció prèvia
      const preflightGuard = SQL_CANDIDAT.match(/do \$guard\$[\s\S]*?end \$guard\$;/i)?.[0];
      assert.ok(preflightGuard, 'Cal bloc preflight do $guard$ al SQL candidat');
      for (const ddlMutant of [
        'DROP INDEX public.idx_seguiments_entitat_creat',
        'DROP FUNCTION private.connexions_arestes()',
      ]) {
        await db.exec('BEGIN');
        try {
          await db.exec(ddlMutant);
          await assert.rejects(
            db.exec(preflightGuard),
            (err) => err.code === '55000' && /SDP-M4D-DEPENDENCIA/.test(err.message),
            `Preflight havia d'avortar per: ${ddlMutant}`,
          );
        } finally {
          await db.exec('ROLLBACK');
        }
      }
    });
  });
}

describe('M4-D · PostgreSQL natiu · 5.000 arestes + ANALYZE + EXPLAIN (FORMAT JSON) zero Seq Scan', { concurrency: false }, () => {
  test('5.000 arestes sintètiques: paritat exacta, EXPLAIN JSON amb Index Scan / Bitmap Index Scan i seq_scan = 0 en execució real', { timeout: 120000 }, async (t) => {
    const { startLocalPostgres } = await import(pathToFileURL(path.join(ARREL, 'tests/fixtures/postgres-local.mjs')).href);
    const dataRoot = fs.mkdtempSync(path.join(os.tmpdir(), 'sdp-m4d-pgnative-'));
    const cluster = await startLocalPostgres({ dataRoot });
    t.after(async () => {
      await cluster.close();
      fs.rmSync(dataRoot, { recursive: true, force: true });
    });

    const { db } = cluster;
    await db.query('CREATE EXTENSION IF NOT EXISTS pgcrypto');
    await db.query(BOOTSTRAP_INFRA);
    const migracions = await carregaCatalegBase();
    for (const m of migracions) await db.query(m.sql);

    await populaEscenariParitat((s) => db.query(s), (s, p) => db.query(s, p));

    // Inserció de 5.000 arestes sintètiques addicionals (persones i entitats públiques del mateix poble)
    await db.query(`
      INSERT INTO auth.users(id, email, raw_user_meta_data)
      SELECT
        ('00000000-0000-4000-8200-' || lpad(to_hex(i), 12, '0'))::uuid,
        'sintetica-' || i || '@example.invalid',
        jsonb_build_object('tenant_id', $1::text, 'name', 'Veïna ' || i, 'rgpd', true)
      FROM generate_series(1, 300) AS g(i);
    `, [T]);
    await db.query(`
      INSERT INTO public.organizations(id, tenant_id, kind, name, slug, created_by, visibility)
      SELECT
        ('00000000-0000-4000-9200-' || lpad(to_hex(i), 12, '0'))::uuid,
        $1::uuid,
        'group',
        'Associació ' || i,
        'associacio-sintetica-' || i,
        $2::uuid,
        'public'
      FROM generate_series(1, 80) AS g(i);
    `, [T, A]);

    await db.query(`
      INSERT INTO public.seguiments(tenant_id, seguidor, seguidor_entitat, seguit_tipus, seguit_persona, seguit_entitat, creat_al)
      SELECT
        $1::uuid,
        ('00000000-0000-4000-8200-' || lpad(to_hex(((i - 1) % 300) + 1), 12, '0'))::uuid,
        CASE WHEN i % 5 = 0 THEN ('00000000-0000-4000-9200-' || lpad(to_hex(((i - 1) % 80) + 1), 12, '0'))::uuid ELSE NULL END,
        CASE WHEN i % 4 = 0 THEN 'entitat' ELSE 'persona' END,
        CASE WHEN i % 4 <> 0 THEN ('00000000-0000-4000-8200-' || lpad(to_hex((((i - 1) / 300) + ((i * 7) % 280) + 1) % 300 + 1), 12, '0'))::uuid ELSE NULL END,
        CASE WHEN i % 4 = 0 THEN ('00000000-0000-4000-9200-' || lpad(to_hex((((i - 1) / 80) + ((i * 11) % 70) + 1) % 80 + 1), 12, '0'))::uuid ELSE NULL END,
        now() - (i || ' seconds')::interval
      FROM generate_series(1, 6500) AS g(i)
      WHERE (i % 5 <> 0 OR i % 4 <> 0 OR (((i - 1) % 80) + 1) <> ((((i - 1) / 80) + ((i * 11) % 70) + 1) % 80 + 1))
        AND (i % 5 = 0 OR i % 4 = 0 OR (((i - 1) % 300) + 1) <> ((((i - 1) / 300) + ((i * 7) % 280) + 1) % 300 + 1))
      ON CONFLICT DO NOTHING;
    `, [T]);

    const totalFiles = (await db.query('SELECT count(*)::int AS n FROM public.seguiments')).rows[0].n;
    assert.ok(totalFiles >= 5000, `Calen >= 5.000 arestes a public.seguiments (trobades: ${totalFiles})`);
    await db.query('ANALYZE public.seguiments');

    // Mesura ABANS del candidat M4-D: la RPC feia Seq Scan sobre tota la taula
    await db.query('BEGIN');
    await db.query("SELECT public.connexions_publiques_de('persona', $1)", [A]);
    const statsAbans = (await db.query("SELECT seq_scan::int, coalesce(idx_scan, 0)::int AS idx_scan FROM pg_stat_xact_user_tables WHERE relname = 'seguiments'")).rows[0];
    await db.query('COMMIT');
    assert.ok(statsAbans.seq_scan >= 1, `Abans del pegat s'esperava Seq Scan (rebut ${JSON.stringify(statsAbans)})`);

    const snapshotAbans = await capturaSnapshotRpcs((s) => db.query(s), (s, p) => db.query(s, p));

    // Apliquem la migració candidata M4-D
    await db.query(SQL_CANDIDAT);
    await db.query('ANALYZE public.seguiments');

    const snapshotDespres = await capturaSnapshotRpcs((s) => db.query(s), (s, p) => db.query(s, p));
    assert.deepEqual(snapshotDespres, snapshotAbans, 'Paritat 100 % idèntica en PostgreSQL natiu amb > 5.000 arestes');

    // Execució real (10 iteracions per activar també el generic plan de PL/pgSQL) amb auditoria transaccional zero Seq Scan
    await db.query('SELECT pg_stat_force_next_flush()');
    const idxAbansMap = new Map(
      (await db.query("SELECT indexrelname, idx_scan::int FROM pg_stat_user_indexes WHERE relname = 'seguiments'")).rows.map((r) => [r.indexrelname, r.idx_scan]),
    );
    await db.query('BEGIN');
    for (let i = 0; i < 10; i++) {
      await db.query("SELECT public.connexions_publiques_de('persona', $1)", [A]);
      await db.query("SELECT public.connexions_publiques_de('entitat', $1)", [O1]);
      await db.query("SELECT * FROM private.connexions_arestes_de('persona', $1)", [A]);
      await db.query("SELECT * FROM private.connexions_arestes_de('entitat', $1)", [O1]);
    }
    const statsDespres = (await db.query("SELECT seq_scan::int, coalesce(idx_scan, 0)::int AS idx_scan FROM pg_stat_xact_user_tables WHERE relname = 'seguiments'")).rows[0];
    await db.query('COMMIT');
    await db.query('SELECT pg_stat_force_next_flush()');
    const indexosUsats = (await db.query("SELECT indexrelname, idx_scan::int FROM pg_stat_user_indexes WHERE relname = 'seguiments' ORDER BY indexrelname")).rows
      .map((r) => ({ indexrelname: r.indexrelname, idx_scan: r.idx_scan - (idxAbansMap.get(r.indexrelname) ?? 0) }))
      .filter((r) => r.idx_scan > 0);

    assert.equal(statsDespres.seq_scan, 0, `Després del pegat ha d'haver-hi ZERO Seq Scan (rebut ${JSON.stringify(statsDespres)})`);
    assert.ok(statsDespres.idx_scan >= 80, `Totes les consultes han d'usar índex (idx_scan=${statsDespres.idx_scan})`);

    // EXPLAIN (ANALYZE, BUFFERS, FORMAT JSON) de les dues consultes UNION ALL (persona i entitat) en mode force_generic_plan
    await db.query('SET plan_cache_mode = force_generic_plan');
    const explainPersona = (await db.query(`
      EXPLAIN (ANALYZE, BUFFERS, FORMAT JSON)
      SELECT 'persona'::text, s.seguidor, s.seguit_tipus, coalesce(s.seguit_persona, s.seguit_entitat), coalesce(s.reactivat_al, s.creat_al), s.seguidor
        FROM public.seguiments s
       WHERE s.seguidor = $1::uuid AND s.seguidor_entitat IS NULL AND s.deixat_al IS NULL
         AND private.bloqueig_de_seguiment(s.seguidor, s.seguit_tipus, coalesce(s.seguit_persona, s.seguit_entitat)) IS NULL
         AND private.seguiment_viu(s.seguidor, s.seguit_tipus, coalesce(s.seguit_persona, s.seguit_entitat))
         AND NOT private.connexions_bloqueig('persona', s.seguidor, s.seguit_tipus, coalesce(s.seguit_persona, s.seguit_entitat))
      UNION ALL
      SELECT CASE WHEN s.seguidor_entitat IS NULL THEN 'persona' ELSE 'entitat' END, coalesce(s.seguidor_entitat, s.seguidor), 'persona'::text, s.seguit_persona, coalesce(s.reactivat_al, s.creat_al), s.seguidor
        FROM public.seguiments s
       WHERE s.seguit_tipus = 'persona' AND s.seguit_persona = $1::uuid AND s.deixat_al IS NULL
         AND NOT (s.seguidor_entitat IS NULL AND s.seguidor = $1::uuid)
         AND private.bloqueig_de_seguiment(s.seguidor, 'persona', s.seguit_persona) IS NULL
         AND ((s.seguidor_entitat IS NULL AND private.seguiment_viu(s.seguidor, 'persona', s.seguit_persona))
           OR (s.seguidor_entitat IS NOT NULL AND private.seguiment_d_entitat_viu(s.seguidor_entitat, 'persona', s.seguit_persona)))
         AND NOT private.connexions_bloqueig(CASE WHEN s.seguidor_entitat IS NULL THEN 'persona' ELSE 'entitat' END, coalesce(s.seguidor_entitat, s.seguidor), 'persona', s.seguit_persona)
    `, [A])).rows[0]['QUERY PLAN'][0];

    const explainEntitat = (await db.query(`
      EXPLAIN (ANALYZE, BUFFERS, FORMAT JSON)
      SELECT 'entitat'::text, s.seguidor_entitat, s.seguit_tipus, coalesce(s.seguit_persona, s.seguit_entitat), coalesce(s.reactivat_al, s.creat_al), s.seguidor
        FROM public.seguiments s
       WHERE s.seguidor_entitat = $1::uuid AND s.seguidor_entitat IS NOT NULL AND s.deixat_al IS NULL
         AND private.bloqueig_de_seguiment(s.seguidor, s.seguit_tipus, coalesce(s.seguit_persona, s.seguit_entitat)) IS NULL
         AND private.seguiment_d_entitat_viu(s.seguidor_entitat, s.seguit_tipus, coalesce(s.seguit_persona, s.seguit_entitat))
         AND NOT private.connexions_bloqueig('entitat', s.seguidor_entitat, s.seguit_tipus, coalesce(s.seguit_persona, s.seguit_entitat))
      UNION ALL
      SELECT CASE WHEN s.seguidor_entitat IS NULL THEN 'persona' ELSE 'entitat' END, coalesce(s.seguidor_entitat, s.seguidor), 'entitat'::text, s.seguit_entitat, coalesce(s.reactivat_al, s.creat_al), s.seguidor
        FROM public.seguiments s
       WHERE s.seguit_tipus = 'entitat' AND s.seguit_entitat = $1::uuid AND s.deixat_al IS NULL
         AND s.seguidor_entitat IS DISTINCT FROM $1::uuid
         AND private.bloqueig_de_seguiment(s.seguidor, 'entitat', s.seguit_entitat) IS NULL
         AND ((s.seguidor_entitat IS NULL AND private.seguiment_viu(s.seguidor, 'entitat', s.seguit_entitat))
           OR (s.seguidor_entitat IS NOT NULL AND private.seguiment_d_entitat_viu(s.seguidor_entitat, 'entitat', s.seguit_entitat)))
         AND NOT private.connexions_bloqueig(CASE WHEN s.seguidor_entitat IS NULL THEN 'persona' ELSE 'entitat' END, coalesce(s.seguidor_entitat, s.seguidor), 'entitat', s.seguit_entitat)
    `, [O1])).rows[0]['QUERY PLAN'][0];

    const nodesPersona = recullNodesPla(explainPersona.Plan);
    const nodesEntitat = recullNodesPla(explainEntitat.Plan);

    assert.equal(nodesPersona.filter((n) => n.nodeType === 'Seq Scan' && n.relation === 'seguiments').length, 0);
    assert.equal(nodesEntitat.filter((n) => n.nodeType === 'Seq Scan' && n.relation === 'seguiments').length, 0);

    const indexPersona = nodesPersona.filter((n) => n.nodeType === 'Index Scan' || n.nodeType === 'Bitmap Index Scan').map((n) => n.indexName);
    const indexEntitat = nodesEntitat.filter((n) => n.nodeType === 'Index Scan' || n.nodeType === 'Bitmap Index Scan').map((n) => n.indexName);
    assert.ok(indexPersona.length >= 2, `Les dues branques de persona han d'usar índex: ${JSON.stringify(indexPersona)}`);
    assert.ok(indexEntitat.length >= 2, `Les dues branques d'entitat han d'usar índex: ${JSON.stringify(indexEntitat)}`);

    if (process.env.SDP_M4D_EXPLAIN_OUT) {
      fs.writeFileSync(
        process.env.SDP_M4D_EXPLAIN_OUT,
        JSON.stringify({
          postgres: (await db.query('SELECT version() AS v')).rows[0].v,
          totalSeguiments: totalFiles,
          statsAbans,
          statsDespres,
          indexosUsats,
          explainPersona: {
            executionTimeMs: explainPersona['Execution Time'],
            planningTimeMs: explainPersona['Planning Time'],
            nodes: nodesPersona,
          },
          explainEntitat: {
            executionTimeMs: explainEntitat['Execution Time'],
            planningTimeMs: explainEntitat['Planning Time'],
            nodes: nodesEntitat,
          },
        }, null, 2),
        'utf8',
      );
    }
  });
});
