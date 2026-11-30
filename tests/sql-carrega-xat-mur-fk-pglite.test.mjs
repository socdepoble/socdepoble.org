import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { createHash } from 'node:crypto';
import { fileURLToPath, pathToFileURL } from 'node:url';

const ENTRADA_PGLITE = process.env.SDP_PGLITE_MODULE?.trim() || '';
const DIR_ACTUAL = path.dirname(fileURLToPath(import.meta.url));
const ARREL_REPO = process.env.SDP_REPO_ROOT
  ? path.resolve(process.env.SDP_REPO_ROOT)
  : fs.existsSync(path.resolve(DIR_ACTUAL, '../supabase/migrations'))
    ? path.resolve(DIR_ACTUAL, '..')
    : path.resolve(process.cwd());

const NOM_MIGRACIO_CANDIDATA = '20261130040000_m5b_fk_i_xat_mur_indexos.sql';
const RUTA_MIGRACIO_CANDIDATA = fs.existsSync(path.join(DIR_ACTUAL, NOM_MIGRACIO_CANDIDATA))
  ? path.join(DIR_ACTUAL, NOM_MIGRACIO_CANDIDATA)
  : path.join(ARREL_REPO, 'supabase/migrations', NOM_MIGRACIO_CANDIDATA);

const SQL_CANDIDATA = fs.readFileSync(RUTA_MIGRACIO_CANDIDATA, 'utf8');
const SHA256_CANDIDATA = createHash('sha256').update(SQL_CANDIDATA, 'utf8').digest('hex');

const { creaBaseR3246 } = await import(pathToFileURL(path.join(ARREL_REPO, 'tests/fixtures/r3246-catalogue-pglite.mjs')).href);
const { FK_SQL } = await import(pathToFileURL(path.join(ARREL_REPO, 'tooling/gates/lib/radiografia-local.mjs')).href);
const { startLocalPostgres } = await import(pathToFileURL(path.join(ARREL_REPO, 'tests/fixtures/postgres-local.mjs')).href);
const { creaPlaMigracions, generaSql, preparaHidratacio } = await import(pathToFileURL(path.join(ARREL_REPO, 'tooling/node0/hidrata-postgres-node0.mjs')).href);

const POBLE_1 = '11111111-1111-4111-8111-000000000001';
const USUARI_1 = '22222222-2222-4222-8222-000000000001';
const USUARI_80 = '22222222-2222-4222-8222-000000000080';
const CURSOR_MUR_TS = '2026-11-02T12:00:00Z';
const CURSOR_MUR_ID = '66666666-6666-4666-8666-000000002160';

/* Costura final v1.2.29 (esmena P2 del Gauntlet de 261130) · Els dos quasi duplicats del xat (últim missatge viu i
   participants vius) s'han retirat: vegeu la capçalera de la migració. Les assercions que exigien el seu guany ara
   exigixen no-regressió, i que no s'hi creen. Esmenes SQL-M5B-01 i CAT-01 (revisió hostil de 261130) · El de poble i
   secció torna: sense ell, una secció minoritària recorre l'índex de totes les seccions (última prova d'este fitxer). */
const INDEXOS_M5B = [
  'idx_m5b_fk_page_taxonomy_audit_actor',
  'idx_m5b_mur_public_tenant_created_id',
  'idx_m5b_mur_public_tenant_sec_created_id',
];
const INDEXOS_RETIRATS_M5B = [
  'idx_m5b_xat_missatges_vius_fil_seq_id',
  'idx_m5b_xat_participants_actius_fil_usuari',
];

const SQL_FK_ESTRICTO_INDPRED_NULL = `
  SELECT n.nspname AS schema_name, c.relname AS table_name, con.conname AS constraint_name,
    ARRAY(SELECT a.attname FROM unnest(con.conkey) WITH ORDINALITY k(attnum, ord)
          JOIN pg_attribute a ON a.attrelid = con.conrelid AND a.attnum = k.attnum ORDER BY k.ord) AS fk_columns,
    con.confrelid::regclass::text AS referenced_table
  FROM pg_constraint con
  JOIN pg_class c ON c.oid = con.conrelid
  JOIN pg_namespace n ON n.oid = c.relnamespace
  WHERE con.contype = 'f' AND n.nspname IN ('public', 'private')
    AND NOT EXISTS (
      SELECT 1 FROM pg_index i
      JOIN pg_class ic ON ic.oid = i.indexrelid
      JOIN pg_am am ON am.oid = ic.relam
      WHERE i.indrelid = con.conrelid
        AND i.indisvalid AND i.indisready AND i.indislive
        AND am.amname = 'btree'
        AND i.indnkeyatts >= cardinality(con.conkey)
        AND i.indpred IS NULL
        AND ARRAY(SELECT k.attnum FROM unnest(i.indkey::smallint[]) WITH ORDINALITY k(attnum, ord)
                  WHERE k.ord <= cardinality(con.conkey) ORDER BY k.attnum)
            = ARRAY(SELECT k.attnum FROM unnest(con.conkey) k(attnum) ORDER BY k.attnum)
    )
  ORDER BY n.nspname, c.relname, con.conname
`;

const SQL_SEED_GRADUAT = `
  DO $$
  DECLARE
    i int;
    t_ids uuid[] := ARRAY[
      '11111111-1111-4111-8111-000000000001'::uuid,
      '11111111-1111-4111-8111-000000000002'::uuid,
      '11111111-1111-4111-8111-000000000003'::uuid,
      '11111111-1111-4111-8111-000000000004'::uuid,
      '11111111-1111-4111-8111-000000000005'::uuid
    ];
    secs text[] := ARRAY['mur', 'mercat', 'events', 'multimedia'];
    u_id uuid;
    u2_id uuid;
    f_id uuid;
    org_id uuid := '33333333-3333-4333-8333-000000000001'::uuid;
  BEGIN
    FOR i IN 1..5 LOOP
      INSERT INTO public.towns(id, slug, name)
      VALUES (t_ids[i], 'poble-m5-' || i, 'Poble M5 ' || i)
      ON CONFLICT (id) DO NOTHING;
    END LOOP;

    FOR i IN 1..80 LOOP
      u_id := ('22222222-2222-4222-8222-' || lpad(i::text, 12, '0'))::uuid;
      INSERT INTO auth.users(id, email) VALUES (u_id, 'vei' || i || '@poble.test') ON CONFLICT (id) DO NOTHING;
      INSERT INTO public.profiles(id, full_name, username, town_uuid)
      VALUES (u_id, 'Veí ' || i, 'vei_m5_' || i, t_ids[((i - 1) % 5) + 1])
      ON CONFLICT (id) DO UPDATE SET full_name = EXCLUDED.full_name, town_uuid = EXCLUDED.town_uuid;
    END LOOP;

    FOR i IN 1..80 LOOP
      u_id := ('22222222-2222-4222-8222-' || lpad(i::text, 12, '0'))::uuid;
      INSERT INTO public.town_memberships(town_id, user_id) VALUES
        (t_ids[1], u_id),
        (t_ids[(i % 5) + 1], u_id),
        (t_ids[((i + 1) % 5) + 1], u_id)
      ON CONFLICT DO NOTHING;
    END LOOP;

    PERFORM set_config('request.jwt.claim.sub', '22222222-2222-4222-8222-000000000001', true);
    PERFORM set_config('request.jwt.claim.role', 'authenticated', true);
    PERFORM set_config('request.jwt.claims', '{"sub":"22222222-2222-4222-8222-000000000001","role":"authenticated","aal":"aal1"}', true);
    INSERT INTO public.organizations(id, tenant_id, slug, name, kind, visibility, created_by)
    VALUES (org_id, t_ids[1], 'cooperativa-m5', 'Cooperativa M5', 'entity', 'public', '22222222-2222-4222-8222-000000000001'::uuid)
    ON CONFLICT (id) DO NOTHING;
    PERFORM set_config('request.jwt.claim.sub', '', true);
    PERFORM set_config('request.jwt.claim.role', '', true);
    PERFORM set_config('request.jwt.claims', '', true);

    FOR i IN 2..80 LOOP
      INSERT INTO public.organization_memberships(organization_id, tenant_id, user_id, role)
      VALUES (org_id, t_ids[1], ('22222222-2222-4222-8222-' || lpad(i::text, 12, '0'))::uuid, 'member')
      ON CONFLICT DO NOTHING;
    END LOOP;

    -- 250 fils + 750 membresies de xat_participants
    FOR i IN 1..250 LOOP
      f_id := ('44444444-4444-4444-8444-' || lpad(i::text, 12, '0'))::uuid;
      u_id := ('22222222-2222-4222-8222-' || lpad(((i - 1) % 80 + 1)::text, 12, '0'))::uuid;
      u2_id := ('22222222-2222-4222-8222-' || lpad(((i + 7) % 80 + 1)::text, 12, '0'))::uuid;
      INSERT INTO public.xat_fils(id, tenant_id, titol, creat_per, tipus, ultim_seq, actualitzat_al)
      VALUES (
        f_id,
        t_ids[CASE WHEN i <= 180 THEN 1 ELSE ((i - 1) % 5) + 1 END],
        'Conversa rural ' || i,
        u_id,
        'grup',
        20,
        timestamptz '2026-11-20 00:00:00+00' + (i || ' minutes')::interval
      );
      IF i <= 30 THEN
        INSERT INTO public.xat_participants(fil_id, usuari_id, rol, llegit_fins_seq, rebut_fins_seq)
        VALUES (f_id, '22222222-2222-4222-8222-000000000001'::uuid, 'admin', 15, 18) ON CONFLICT DO NOTHING;
      ELSE
        INSERT INTO public.xat_participants(fil_id, usuari_id, rol, llegit_fins_seq, rebut_fins_seq)
        VALUES (f_id, u_id, 'admin', 15, 18) ON CONFLICT DO NOTHING;
      END IF;
      INSERT INTO public.xat_participants(fil_id, usuari_id, rol, llegit_fins_seq, rebut_fins_seq)
      VALUES
        (f_id, u2_id, 'membre', 12, 19),
        (f_id, ('22222222-2222-4222-8222-' || lpad(((i + 23) % 80 + 1)::text, 12, '0'))::uuid, 'membre', 10, 20)
      ON CONFLICT DO NOTHING;
    END LOOP;

    -- 5.000 missatges amb marques temporals històriques realistes
    PERFORM set_config('session_replication_role', 'replica', true);
    INSERT INTO public.xat_missatges(id, fil_id, usuari_id, text, seq, creat_al, tipus)
    SELECT
      ('55555555-5555-4555-8555-' || lpad(((f_idx - 1) * 20 + m_seq)::text, 12, '0'))::uuid,
      ('44444444-4444-4444-8444-' || lpad(f_idx::text, 12, '0'))::uuid,
      ('22222222-2222-4222-8222-' || lpad((((f_idx + m_seq) % 80) + 1)::text, 12, '0'))::uuid,
      'Missatge de poble ' || m_seq || ' al fil ' || f_idx,
      m_seq,
      timestamptz '2026-11-20 00:00:00+00' + ((f_idx * 20 + m_seq) || ' seconds')::interval,
      'text'
    FROM generate_series(1, 250) AS f_idx
    CROSS JOIN generate_series(1, 20) AS m_seq;
    PERFORM set_config('session_replication_role', 'origin', true);

    INSERT INTO public.xat_missatges_amagats(usuari_id, missatge_id)
    SELECT
      ('22222222-2222-4222-8222-' || lpad(((g % 79) + 2)::text, 12, '0'))::uuid,
      ('55555555-5555-4555-8555-' || lpad(g::text, 12, '0'))::uuid
    FROM generate_series(1, 150) AS g
    ON CONFLICT DO NOTHING;

    -- 2.500 publicacions públiques distribuïdes en 5 pobles i 4 seccions
    INSERT INTO public.section_submissions(id, tenant_id, owner_user_id, section_id, title, description, payload, created_at, updated_at, visibility, moderation_state)
    SELECT
      ('66666666-6666-4666-8666-' || lpad(g::text, 12, '0'))::uuid,
      t_ids[((g - 1) % 5) + 1],
      ('22222222-2222-4222-8222-' || lpad(((g - 1) % 80 + 1)::text, 12, '0'))::uuid,
      secs[((g - 1) % 4) + 1],
      'Bàndol d''oli novell i pedra seca #' || g,
      'Crònica del poble el 2026-11-15 sobre collita d''olivera i mercat rural #' || g,
      jsonb_build_object(
        'title', 'Bàndol #' || g,
        'content', '<p>Collita d''oli verge extra el 2026-11-15 a l''almàssera cooperativa. Contacte: info@exemple.org, +34 600 123 456 i 38.5920, -0.4180.</p>',
        'visibility', 'public',
        'isPublished', true
      ),
      timestamptz '2026-11-01 00:00:00+00' + (g || ' minutes')::interval,
      timestamptz '2026-11-01 00:00:00+00' + (g || ' minutes')::interval,
      'public',
      'visible'
    FROM generate_series(1, 2500) AS g;

    -- 500 entrades d'auditoria a private.page_taxonomy_audit per verificar la FK actor_id
    INSERT INTO private.page_taxonomy_audit(tenant_id, pagina_id, versio, actor_id, abans, despres)
    SELECT
      t_ids[((g - 1) % 5) + 1],
      'pagina-' || g,
      1,
      ('22222222-2222-4222-8222-' || lpad(((g - 1) % 80 + 1)::text, 12, '0'))::uuid,
      null,
      '{"categoriesSistema":["Mur"]}'::jsonb
    FROM generate_series(1, 500) AS g;
  END $$;
  ANALYZE;
`;

function aplanarNodes(plan, acc = []) {
  if (!plan || typeof plan !== 'object') return acc;
  acc.push({
    nodeType: plan['Node Type'],
    relation: plan['Relation Name'] || plan['Function Name'] || null,
    indexName: plan['Index Name'] || null,
    actualRows: plan['Actual Rows'],
    actualLoops: plan['Actual Loops'],
    rowsRemovedByFilter: plan['Rows Removed by Filter'] ?? 0,
    sharedHitBlocks: plan['Shared Hit Blocks'] ?? 0,
    filter: plan['Filter'] || null,
    indexCond: plan['Index Cond'] || null,
  });
  for (const sub of plan.Plans ?? []) aplanarNodes(sub, acc);
  return acc;
}

const evidenciaGlobal = {
  format: 'sdp.m5b.sql_carrega_evidencia/v2',
  candidateMigration: {
    file: NOM_MIGRACIO_CANDIDATA,
    sha256: SHA256_CANDIDATA,
    indexes: INDEXOS_M5B,
  },
  pglite: null,
  nativePostgres: null,
};

test('M5-B · PGlite WASM: Auditoria FKs (177/177), xat_fils_meus (5.000 msg) i Mur per poble/secció (2.500 posts) ANTES -> DESPRÉS', {
  timeout: 180000,
  skip: !ENTRADA_PGLITE && 'Cal SDP_PGLITE_MODULE per a la prova PGlite WASM',
}, async (t) => {
  const pg = await creaBaseR3246({ throughVersion: '20261128030000' });
  try {
    assert.equal(pg.r3246.engine, '0.3.16');
    assert.equal(pg.r3246.migrations.length, 143);

    const totalFks = (await pg.query(`
      SELECT count(*)::int AS total
      FROM pg_constraint con
      JOIN pg_class c ON c.oid = con.conrelid
      JOIN pg_namespace n ON n.oid = c.relnamespace
      WHERE con.contype = 'f' AND n.nspname IN ('public', 'private')
    `)).rows[0].total;
    assert.equal(totalFks, 177);

    const fkBeforeValidated = (await pg.query(FK_SQL)).rows;
    const fkBeforeStrictNullPred = (await pg.query(SQL_FK_ESTRICTO_INDPRED_NULL)).rows;

    // 1 FK real sense cap índex (private.page_taxonomy_audit.actor_id, afegida a 20261126030500)
    assert.equal(fkBeforeValidated.length, 1);
    assert.equal(fkBeforeValidated[0].schema_name, 'private');
    assert.equal(fkBeforeValidated[0].table_name, 'page_taxonomy_audit');
    assert.equal(fkBeforeValidated[0].constraint_name, 'page_taxonomy_audit_actor_id_fkey');
    assert.equal(fkBeforeStrictNullPred.length, 6);

    await pg.exec(SQL_SEED_GRADUAT);

    const recomptes = (await pg.query(`
      SELECT
        (SELECT count(*)::int FROM public.profiles) AS profiles,
        (SELECT count(*)::int FROM public.xat_fils) AS fils,
        (SELECT count(*)::int FROM public.xat_participants) AS participants,
        (SELECT count(*)::int FROM public.xat_missatges) AS missatges,
        (SELECT count(*)::int FROM public.section_submissions WHERE visibility = 'public') AS posts_publics,
        (SELECT count(*)::int FROM private.page_taxonomy_audit) AS taxonomy_audit
    `)).rows[0];
    assert.equal(recomptes.profiles, 80);
    assert.equal(recomptes.fils, 250);
    assert.equal(recomptes.participants, 750);
    assert.equal(recomptes.missatges, 5000);
    assert.ok(recomptes.posts_publics >= 2500);
    assert.equal(recomptes.taxonomy_audit, 500);

    // Sanejament real de private.mur_text_public (oculta email, telèfon i coordenades i preserva data ISO)
    const mostraMurText = (await pg.query(
      "SELECT private.mur_text_public('<p>Collita 2026-11-15. Contacte: info@exemple.org, +34 600 123 456 i 38.5920, -0.4180.</p>') AS t"
    )).rows[0].t;
    assert.match(mostraMurText, /2026-11-15/);
    assert.doesNotMatch(mostraMurText, /info@exemple\.org|600 123 456|38\.5920/);

    await pg.exec("SET plan_cache_mode = 'force_generic_plan'");

    // Verificació de plans genèrics FK ABANS
    await pg.exec('PREPARE p_fk_tax_before(uuid) AS SELECT 1 FROM private.page_taxonomy_audit WHERE actor_id = $1');
    const fkTaxBeforePlan = aplanarNodes(
      (await pg.query(`EXPLAIN (ANALYZE, BUFFERS, FORMAT JSON) EXECUTE p_fk_tax_before('${USUARI_1}'::uuid)`)).rows[0]['QUERY PLAN'][0].Plan
    );
    assert.equal(fkTaxBeforePlan.some((n) => n.nodeType === 'Seq Scan' && n.relation === 'page_taxonomy_audit'), true);

    // Les 5 FKs amb WHERE fk_col IS NOT NULL ja fan Index Scan / Index Only Scan en pla genèric perquè '=' és STRICT
    const parcials = [
      ['p_fk_pub', 'SELECT 1 FROM private.publicacio_publicadors WHERE ugc_id = $1'],
      ['p_fk_den', 'SELECT 1 FROM public.denuncies WHERE denunciant = $1'],
      ['p_fk_rev', 'SELECT 1 FROM public.page_revisions WHERE item_id = $1'],
      ['p_fk_seg', 'SELECT 1 FROM public.seguiments WHERE seguidor_entitat = $1'],
      ['p_fk_com', 'SELECT 1 FROM public.xat_fils WHERE comunitat_id = $1'],
    ];
    for (const [nomPrep, cosSql] of parcials) {
      await pg.exec(`PREPARE ${nomPrep}(uuid) AS ${cosSql}`);
      const nodes = aplanarNodes(
        (await pg.query(`EXPLAIN (ANALYZE, BUFFERS, FORMAT JSON) EXECUTE ${nomPrep}('${USUARI_1}'::uuid)`)).rows[0]['QUERY PLAN'][0].Plan
      );
      assert.equal(nodes.some((n) => n.nodeType === 'Seq Scan'), false, `Cap Seq Scan esperat per a ${nomPrep}`);
      assert.equal(nodes.some((n) => n.nodeType.includes('Index')), true, `Index Scan esperat per a ${nomPrep}`);
    }

    // Pla genèric intern de xat_fils_meus ABANS
    await pg.exec(`
      PREPARE p_xat_lateral_before(uuid, bigint, uuid) AS
      SELECT m.text, m.creat_al, m.usuari_id, m.tipus
      FROM public.xat_missatges m
      WHERE m.fil_id = $1
        AND m.seq > $2
        AND (m.caduca_al IS NULL OR m.caduca_al > now())
        AND m.esborrat_al IS NULL
        AND NOT EXISTS (SELECT 1 FROM public.xat_missatges_amagats a WHERE a.usuari_id = $3 AND a.missatge_id = m.id)
      ORDER BY m.seq DESC, m.id DESC
      LIMIT 1
    `);
    const xatLateralBeforeNodes = aplanarNodes(
      (await pg.query(
        `EXPLAIN (ANALYZE, BUFFERS, FORMAT JSON) EXECUTE p_xat_lateral_before('44444444-4444-4444-8444-000000000001'::uuid, 0, '${USUARI_1}'::uuid)`
      )).rows[0]['QUERY PLAN'][0].Plan
    );
    assert.equal(xatLateralBeforeNodes.some((n) => n.nodeType === 'Seq Scan' && n.relation === 'xat_missatges'), false);
    assert.equal(xatLateralBeforeNodes.some((n) => n.nodeType === 'Incremental Sort'), true);

    // Plans del Mur per poble i poble+secció ABANS
    const murTownAllBefore = aplanarNodes((await pg.query(`
      EXPLAIN (ANALYZE, BUFFERS, FORMAT JSON)
      SELECT s.id, s.tenant_id, s.section_id, s.created_at
      FROM public.section_submissions s
      WHERE s.tenant_id = $1
        AND s.section_id IN ('mur','mercat','events','multimedia')
        AND s.visibility = 'public' AND s.moderation_state = 'visible' AND s.deleted_at IS NULL
      ORDER BY s.created_at DESC, s.id DESC
      LIMIT 50
    `, [POBLE_1])).rows[0]['QUERY PLAN'][0].Plan);

    const murTownSecKeysetBefore = aplanarNodes((await pg.query(`
      EXPLAIN (ANALYZE, BUFFERS, FORMAT JSON)
      SELECT s.id, s.tenant_id, s.section_id, s.created_at
      FROM public.section_submissions s
      WHERE s.tenant_id = $1 AND s.section_id = $2
        AND s.section_id IN ('mur','mercat','events','multimedia')
        AND s.visibility = 'public' AND s.moderation_state = 'visible' AND s.deleted_at IS NULL
        AND (s.created_at, s.id) < ($3::timestamptz, $4::uuid)
      ORDER BY s.created_at DESC, s.id DESC
      LIMIT 50
    `, [POBLE_1, 'mur', CURSOR_MUR_TS, CURSOR_MUR_ID])).rows[0]['QUERY PLAN'][0].Plan);

    assert.equal(murTownAllBefore.some((n) => n.nodeType === 'Sort'), true);
    assert.equal(murTownSecKeysetBefore.some((n) => n.nodeType === 'Incremental Sort'), true);

    // Aplicació de la migració candidata + reaplicació (idempotència) + preflight 55000 + contractes segellats
    await t.test('aplicació candidata M5-B, idempotència, guarda 55000 i integritat dels snapshots r3244 i c26', async () => {
      const r3244Before = (await pg.query('SELECT private.r3244_edicio_snapshot() AS s')).rows[0].s;
      await pg.exec(SQL_CANDIDATA);
      await pg.exec('ANALYZE');

      const indexosM5b = (await pg.query(`
        SELECT c.relname AS index_name
        FROM pg_index i
        JOIN pg_class c ON c.oid = i.indexrelid
        JOIN pg_namespace n ON n.oid = c.relnamespace
        WHERE n.nspname IN ('public', 'private')
          AND c.relname LIKE 'idx_m5b_%'
        ORDER BY 1
      `)).rows.map((r) => r.index_name);
      assert.deepEqual(indexosM5b, INDEXOS_M5B, 'Només els 3 índexs verificats sense cap pes mort');
      for (const retirat of INDEXOS_RETIRATS_M5B) {
        assert.equal(SQL_CANDIDATA.includes(`create index if not exists ${retirat}`), false, `${retirat} està retirat`);
      }

      const llistaIndexos = async () => (await pg.query(`
        SELECT n.nspname, c.relname, pg_get_indexdef(i.indexrelid) AS def
        FROM pg_index i
        JOIN pg_class c ON c.oid = i.indexrelid
        JOIN pg_namespace n ON n.oid = c.relnamespace
        WHERE n.nspname IN ('public', 'private')
        ORDER BY 1, 2
      `)).rows;

      const idx1 = await llistaIndexos();
      await pg.exec(SQL_CANDIDATA);
      const idx2 = await llistaIndexos();
      assert.deepEqual(idx2, idx1);

      const r3244After = (await pg.query('SELECT private.r3244_edicio_snapshot() AS s')).rows[0].s;
      assert.deepEqual(r3244After, r3244Before);

      // Reaplicar 20261126030500 (c26_taxonomia_contract) continua passant el seu guard sense cap deriva
      const c26Sql = fs.readFileSync(path.join(ARREL_REPO, 'supabase/migrations/20261126030500_v1226_taxonomia_pagines.sql'), 'utf8');
      await pg.exec(c26Sql);

      // Guarda preflight 55000 si falta private.page_taxonomy_audit
      const preflightGuard = SQL_CANDIDATA.match(/do \$m5b_guard\$[\s\S]*?end \$m5b_guard\$;/i)?.[0];
      assert.ok(preflightGuard, 'Cal bloc do $m5b_guard$ al SQL candidat');
      await pg.exec('BEGIN');
      try {
        await pg.exec('DROP TABLE private.page_taxonomy_audit');
        await assert.rejects(
          pg.exec(preflightGuard),
          (err) => err.code === '55000' && /SDP-M5B-DEPENDENCIA/.test(err.message)
        );
      } finally {
        await pg.exec('ROLLBACK');
      }
    });

    // Verificació DESPRÉS en PGlite
    const fkAfterValidated = (await pg.query(FK_SQL)).rows;
    assert.equal(fkAfterValidated.length, 0, 'Totes les 177 FKs han de tindre suport B-tree vàlid');

    await pg.exec('PREPARE p_fk_tax_after(uuid) AS SELECT 1 FROM private.page_taxonomy_audit WHERE actor_id = $1');
    const fkTaxAfterPlan = aplanarNodes(
      (await pg.query(`EXPLAIN (ANALYZE, BUFFERS, FORMAT JSON) EXECUTE p_fk_tax_after('${USUARI_1}'::uuid)`)).rows[0]['QUERY PLAN'][0].Plan
    );
    assert.equal(fkTaxAfterPlan.some((n) => n.nodeType === 'Seq Scan'), false);
    assert.equal(fkTaxAfterPlan.some((n) => n.indexName === 'idx_m5b_fk_page_taxonomy_audit_actor'), true);

    await pg.exec(`
      PREPARE p_xat_lateral_after(uuid, bigint, uuid) AS
      SELECT m.text, m.creat_al, m.usuari_id, m.tipus
      FROM public.xat_missatges m
      WHERE m.fil_id = $1
        AND m.seq > $2
        AND (m.caduca_al IS NULL OR m.caduca_al > now())
        AND m.esborrat_al IS NULL
        AND NOT EXISTS (SELECT 1 FROM public.xat_missatges_amagats a WHERE a.usuari_id = $3 AND a.missatge_id = m.id)
      ORDER BY m.seq DESC, m.id DESC
      LIMIT 1
    `);
    const xatLateralAfterNodes = aplanarNodes(
      (await pg.query(
        `EXPLAIN (ANALYZE, BUFFERS, FORMAT JSON) EXECUTE p_xat_lateral_after('44444444-4444-4444-8444-000000000001'::uuid, 0, '${USUARI_1}'::uuid)`
      )).rows[0]['QUERY PLAN'][0].Plan
    );
    assert.equal(xatLateralAfterNodes.some((n) => n.nodeType === 'Seq Scan'), false);
    assert.equal(xatLateralAfterNodes.some((n) => /^idx_m5b_/.test(n.indexName ?? '')), false, 'Cap índex de M5-B al xat');

    const murTownAllAfter = aplanarNodes((await pg.query(`
      EXPLAIN (ANALYZE, BUFFERS, FORMAT JSON)
      SELECT s.id, s.tenant_id, s.section_id, s.created_at
      FROM public.section_submissions s
      WHERE s.tenant_id = $1
        AND s.section_id IN ('mur','mercat','events','multimedia')
        AND s.visibility = 'public' AND s.moderation_state = 'visible' AND s.deleted_at IS NULL
      ORDER BY s.created_at DESC, s.id DESC
      LIMIT 50
    `, [POBLE_1])).rows[0]['QUERY PLAN'][0].Plan);
    assert.equal(murTownAllAfter.some((n) => n.nodeType === 'Seq Scan'), false);
    assert.equal(murTownAllAfter.some((n) => n.nodeType.includes('Sort')), false);
    assert.equal(murTownAllAfter.some((n) => n.indexName === 'idx_m5b_mur_public_tenant_created_id'), true);

    const murTownSecKeysetAfter = aplanarNodes((await pg.query(`
      EXPLAIN (ANALYZE, BUFFERS, FORMAT JSON)
      SELECT s.id, s.tenant_id, s.section_id, s.created_at
      FROM public.section_submissions s
      WHERE s.tenant_id = $1 AND s.section_id = $2
        AND s.section_id IN ('mur','mercat','events','multimedia')
        AND s.visibility = 'public' AND s.moderation_state = 'visible' AND s.deleted_at IS NULL
        AND (s.created_at, s.id) < ($3::timestamptz, $4::uuid)
      ORDER BY s.created_at DESC, s.id DESC
      LIMIT 50
    `, [POBLE_1, 'mur', CURSOR_MUR_TS, CURSOR_MUR_ID])).rows[0]['QUERY PLAN'][0].Plan);
    assert.equal(murTownSecKeysetAfter.some((n) => n.nodeType === 'Seq Scan'), false);
    assert.equal(murTownSecKeysetAfter.some((n) => n.indexName === 'idx_m5b_mur_public_tenant_created_id'), false,
      'una consulta per secció no recorre l’índex de totes les seccions');

    evidenciaGlobal.pglite = {
      engine: pg.r3246.engine,
      postgres: pg.r3246.postgres,
      migrationsCount: pg.r3246.migrations.length,
      datasetCounts: recomptes,
      fkAudit: {
        totalFks,
        missingBeforeValidated: fkBeforeValidated,
        missingBeforeStrictNullPred: fkBeforeStrictNullPred,
        missingAfterValidated: fkAfterValidated,
        taxAuditGenericPlanBefore: fkTaxBeforePlan,
        taxAuditGenericPlanAfter: fkTaxAfterPlan,
      },
      xatAudit: {
        lateralBefore: xatLateralBeforeNodes,
        lateralAfter: xatLateralAfterNodes,
      },
      murAudit: {
        townAllBefore: murTownAllBefore,
        townAllAfter: murTownAllAfter,
        townSectionKeysetBefore: murTownSecKeysetBefore,
        townSectionKeysetAfter: murTownSecKeysetAfter,
      },
    };
  } finally {
    await pg.close();
  }
});

test('M5-B · PostgreSQL Natiu: no-regressió estricta en totes les variants de llig_mur_public, llig_mur_membres, xat_fils_meus i FK delete', { timeout: 180000 }, async () => {
  const dataRoot = fs.mkdtempSync(path.join(os.tmpdir(), 'sdp-m5b-pgnative-'));
  const cluster = await startLocalPostgres({ dataRoot });
  try {
    const pgVersion = (await cluster.db.query('SELECT version() AS v')).rows[0].v;
    const plan = creaPlaMigracions({ root: ARREL_REPO });
    const tall143 = plan.migrations.findIndex((m) => m.version === '20261128030000');
    assert.ok(tall143 >= 0);
    plan.migrations = plan.migrations.slice(0, tall143 + 1);
    const hydration = await preparaHidratacio({ root: ARREL_REPO });

    await cluster.db.query(generaSql(plan, hydration, { advisoryLock: false }));
    await cluster.db.query(SQL_SEED_GRADUAT);
    await cluster.db.query('VACUUM ANALYZE');

    const llegirStats = async () => {
      await cluster.db.query('SELECT pg_stat_force_next_flush()');
      const rows = (await cluster.db.query(`
        SELECT schemaname || '.' || relname AS rel,
               coalesce(seq_scan, 0)::int AS seq_scan,
               coalesce(seq_tup_read, 0)::int AS seq_tup_read,
               coalesce(idx_scan, 0)::int AS idx_scan,
               coalesce(idx_tup_fetch, 0)::int AS idx_tup_fetch
        FROM pg_stat_user_tables
        WHERE schemaname IN ('public', 'private')
        ORDER BY 1
      `)).rows;
      return new Map(rows.map((r) => [r.rel, r]));
    };

    const llegirIdxStats = async () => {
      await cluster.db.query('SELECT pg_stat_force_next_flush()');
      return new Map(
        (await cluster.db.query(`
          SELECT indexrelname, coalesce(idx_scan, 0)::int AS idx_scan, coalesce(idx_tup_read, 0)::int AS idx_tup_read, coalesce(idx_tup_fetch, 0)::int AS idx_tup_fetch
          FROM pg_stat_user_indexes
          WHERE indexrelname LIKE 'idx_m5b_%'
          ORDER BY 1
        `)).rows.map((r) => [r.indexrelname, r])
      );
    };

    const deltaTaula = (abans, despres, rel) => {
      const b = abans.get(rel) || { seq_scan: 0, seq_tup_read: 0, idx_scan: 0, idx_tup_fetch: 0 };
      const a = despres.get(rel) || { seq_scan: 0, seq_tup_read: 0, idx_scan: 0, idx_tup_fetch: 0 };
      return {
        rel,
        seq_scan: a.seq_scan - b.seq_scan,
        seq_tup_read: a.seq_tup_read - b.seq_tup_read,
        idx_scan: a.idx_scan - b.idx_scan,
        idx_tup_fetch: a.idx_tup_fetch - b.idx_tup_fetch,
      };
    };

    const escalfaBuffers = async () => {
      await cluster.db.query('SELECT count(*) FROM public.section_submissions');
      await cluster.db.query('SELECT count(*) FROM public.towns');
      await cluster.db.query('SELECT count(*) FROM public.profiles');
      await cluster.db.query('SELECT count(*) FROM public.organizations');
      await cluster.db.query('SELECT count(*) FROM private.mur_publicacions_revocades');
      await cluster.db.query('SELECT count(*) FROM public.xat_fils');
      await cluster.db.query('SELECT count(*) FROM public.xat_participants');
      await cluster.db.query('SELECT count(*) FROM public.xat_missatges');
      await cluster.db.query('SELECT count(*) FROM private.page_taxonomy_audit');
    };

    const mesuraXat = async (mode = 'generic') => {
      await cluster.db.query('DISCARD PLANS');
      // Escalfament amb el mateix plan_cache_mode perquè els subplans PL/pgSQL i catàlegs estiguen calents
      await cluster.db.query('BEGIN');
      await cluster.db.query(`SET LOCAL plan_cache_mode = '${mode === 'generic' ? 'force_generic_plan' : 'force_custom_plan'}'`);
      await cluster.db.query(
        "SELECT set_config('request.jwt.claim.sub', $1, true), set_config('request.jwt.claim.role', 'authenticated', true), set_config('request.jwt.claims', $2, true)",
        [USUARI_1, JSON.stringify({ sub: USUARI_1, role: 'authenticated', aal: 'aal1' })]
      );
      await cluster.db.query('SET LOCAL ROLE authenticated');
      await cluster.db.query('SELECT * FROM public.xat_fils_meus($1::uuid)', [POBLE_1]);
      await cluster.db.query('COMMIT');

      const s0 = await llegirStats();
      await cluster.db.query('BEGIN');
      await cluster.db.query(`SET LOCAL plan_cache_mode = '${mode === 'generic' ? 'force_generic_plan' : 'force_custom_plan'}'`);
      await cluster.db.query(
        "SELECT set_config('request.jwt.claim.sub', $1, true), set_config('request.jwt.claim.role', 'authenticated', true), set_config('request.jwt.claims', $2, true)",
        [USUARI_1, JSON.stringify({ sub: USUARI_1, role: 'authenticated', aal: 'aal1' })]
      );
      await cluster.db.query('SET LOCAL ROLE authenticated');
      const explain = (await cluster.db.query(
        'EXPLAIN (ANALYZE, BUFFERS, FORMAT JSON) SELECT * FROM public.xat_fils_meus($1::uuid)',
        [POBLE_1]
      )).rows[0]['QUERY PLAN'][0];
      await cluster.db.query('COMMIT');
      const s1 = await llegirStats();
      return {
        sharedHitBlocks: explain.Plan['Shared Hit Blocks'],
        xat_missatges: deltaTaula(s0, s1, 'public.xat_missatges'),
        xat_participants: deltaTaula(s0, s1, 'public.xat_participants'),
      };
    };

    const mesuraFkDelete = async () => {
      await cluster.db.query('DISCARD PLANS');
      const s0 = await llegirStats();
      await cluster.db.query('BEGIN');
      await cluster.db.query("SET LOCAL plan_cache_mode = 'force_generic_plan'");
      await cluster.db.query('DELETE FROM auth.users WHERE id = $1::uuid', [USUARI_80]);
      await cluster.db.query('ROLLBACK');
      const s1 = await llegirStats();
      return deltaTaula(s0, s1, 'private.page_taxonomy_audit');
    };

    const mesuraMurPublic = async (args) => {
      await cluster.db.query('DISCARD PLANS');
      const s0 = await llegirStats();
      await cluster.db.query('BEGIN');
      await cluster.db.query("SET LOCAL plan_cache_mode = 'force_custom_plan'");
      await cluster.db.query('SET LOCAL ROLE anon');
      const explain = (await cluster.db.query(
        'EXPLAIN (ANALYZE, BUFFERS, FORMAT JSON) SELECT * FROM public.llig_mur_public($1::uuid, $2::text, $3::int, $4::timestamptz, $5::uuid, $6::boolean)',
        args
      )).rows[0]['QUERY PLAN'][0];
      await cluster.db.query('COMMIT');
      const s1 = await llegirStats();
      return {
        sharedHitBlocks: explain.Plan['Shared Hit Blocks'],
        section_submissions: deltaTaula(s0, s1, 'public.section_submissions'),
      };
    };

    const mesuraMurMembres = async (args) => {
      await cluster.db.query('DISCARD PLANS');
      const s0 = await llegirStats();
      await cluster.db.query('BEGIN');
      await cluster.db.query("SET LOCAL plan_cache_mode = 'force_custom_plan'");
      await cluster.db.query(
        "SELECT set_config('request.jwt.claim.sub', $1, true), set_config('request.jwt.claim.role', 'authenticated', true), set_config('request.jwt.claims', $2, true)",
        [USUARI_1, JSON.stringify({ sub: USUARI_1, role: 'authenticated', aal: 'aal1' })]
      );
      await cluster.db.query('SET LOCAL ROLE authenticated');
      const explain = (await cluster.db.query(
        'EXPLAIN (ANALYZE, BUFFERS, FORMAT JSON) SELECT public.llig_mur_membres($1::uuid, $2::text, $3::int, $4::timestamptz, $5::uuid, NULL, false)',
        args
      )).rows[0]['QUERY PLAN'][0];
      await cluster.db.query('COMMIT');
      const s1 = await llegirStats();
      return {
        sharedHitBlocks: explain.Plan['Shared Hit Blocks'],
        section_submissions: deltaTaula(s0, s1, 'public.section_submissions'),
      };
    };

    const executaBateria = async () => {
      await escalfaBuffers();
      return {
        fkPageTaxonomyAuditOnUserDelete: await mesuraFkDelete(),
        xatFilsMeusGeneric: await mesuraXat('generic'),
        xatFilsMeusCustom: await mesuraXat('custom'),
        murTownSectionPage1: await mesuraMurPublic([POBLE_1, 'mur', 50, null, null, false]),
        murTownSectionPage2Keyset: await mesuraMurPublic([POBLE_1, 'mur', 50, CURSOR_MUR_TS, CURSOR_MUR_ID, false]),
        murTownAllSectionsPage1: await mesuraMurPublic([POBLE_1, null, 50, null, null, false]),
        murTownAllSectionsPage2Keyset: await mesuraMurPublic([POBLE_1, null, 50, CURSOR_MUR_TS, CURSOR_MUR_ID, false]),
        murGlobalSection: await mesuraMurPublic([null, 'mur', 50, null, null, false]),
        murGlobalAll: await mesuraMurPublic([null, null, 50, null, null, false]),
        murMembresTownSectionPage1: await mesuraMurMembres([POBLE_1, 'mur', 50, null, null]),
        murMembresTownAllSectionsPage1: await mesuraMurMembres([POBLE_1, null, 50, null, null]),
      };
    };

    const before = await executaBateria();

    // Assercions estrictes ABANS
    assert.equal(before.fkPageTaxonomyAuditOnUserDelete.seq_scan, 1);
    assert.equal(before.fkPageTaxonomyAuditOnUserDelete.seq_tup_read, 500);
    assert.equal(before.fkPageTaxonomyAuditOnUserDelete.idx_scan, 0);

    assert.equal(before.xatFilsMeusGeneric.xat_missatges.seq_scan, 0);
    assert.equal(before.xatFilsMeusGeneric.xat_participants.seq_scan, 0);
    assert.equal(before.murTownAllSectionsPage1.section_submissions.idx_tup_fetch, 500);

    // Aplicació de la migració candidata M5-B en PostgreSQL 18.6 natiu
    await cluster.db.query(SQL_CANDIDATA);
    await cluster.db.query('VACUUM ANALYZE');

    const idxStatsBefore = await llegirIdxStats();
    const after = await executaBateria();
    const idxStatsAfter = await llegirIdxStats();

    const m5bIndexUsage = INDEXOS_M5B.map((nom) => {
      const b = idxStatsBefore.get(nom) || { idx_scan: 0, idx_tup_read: 0, idx_tup_fetch: 0 };
      const a = idxStatsAfter.get(nom) || { idx_scan: 0, idx_tup_read: 0, idx_tup_fetch: 0 };
      return {
        index: nom,
        idx_scan: a.idx_scan - b.idx_scan,
        idx_tup_read: a.idx_tup_read - b.idx_tup_read,
        idx_tup_fetch: a.idx_tup_fetch - b.idx_tup_fetch,
      };
    });

    // 1. Cap índex creat per M5-B és pes mort: els 2 registren idx_scan > 0 en la bateria real
    for (const u of m5bIndexUsage) {
      assert.ok(u.idx_scan > 0, `L'índex ${u.index} ha de tindre consumidor real i idx_scan > 0 (rebut ${JSON.stringify(u)})`);
    }

    // 2. FK private.page_taxonomy_audit: elimina Seq Scan al 100 %
    assert.equal(after.fkPageTaxonomyAuditOnUserDelete.seq_scan, 0);
    assert.equal(after.fkPageTaxonomyAuditOnUserDelete.idx_scan, 1);

    // 3. xat_fils_meus (generic i custom): sense índexs de M5-B (retirats), no-regressió estricta
    for (const clauXat of ['xatFilsMeusGeneric', 'xatFilsMeusCustom']) {
      assert.equal(after[clauXat].xat_missatges.seq_scan, 0, clauXat);
      assert.equal(after[clauXat].xat_participants.seq_scan, 0, clauXat);
      assert.ok(
        after[clauXat].xat_missatges.idx_tup_fetch <= before[clauXat].xat_missatges.idx_tup_fetch,
        `${clauXat} xat_missatges idx_tup_fetch no pot pujar: ${before[clauXat].xat_missatges.idx_tup_fetch} -> ${after[clauXat].xat_missatges.idx_tup_fetch}`
      );
      assert.ok(
        after[clauXat].xat_participants.idx_tup_fetch <= before[clauXat].xat_participants.idx_tup_fetch,
        `${clauXat} xat_participants idx_tup_fetch no pot pujar: ${before[clauXat].xat_participants.idx_tup_fetch} -> ${after[clauXat].xat_participants.idx_tup_fetch}`
      );
      assert.ok(
        after[clauXat].sharedHitBlocks <= before[clauXat].sharedHitBlocks,
        `${clauXat} sharedHitBlocks no pot pujar: ${before[clauXat].sharedHitBlocks} -> ${after[clauXat].sharedHitBlocks}`
      );
    }

    // 4. NO-REGRESSIÓ ESTRICTA en TOTES les consultes de llig_mur_public i llig_mur_membres
    const clausMur = [
      'murTownSectionPage1',
      'murTownSectionPage2Keyset',
      'murTownAllSectionsPage1',
      'murTownAllSectionsPage2Keyset',
      'murGlobalSection',
      'murGlobalAll',
      'murMembresTownSectionPage1',
      'murMembresTownAllSectionsPage1',
    ];
    /* Costura final v1.2.29 (esmenes SQL-M5B-01 i CAT-01) · Amb l'índex de poble i secció restituït, la no-regressió de
       tuples torna a ser estricta per a totes les consultes, també les per secció (la fita provisional de 4 × 50 només
       valia per a este fixture de 4 seccions a parts iguals). */
    for (const clau of clausMur) {
      assert.ok(
        after[clau].section_submissions.idx_tup_fetch <= before[clau].section_submissions.idx_tup_fetch,
        `No-regressió idx_tup_fetch violada en ${clau}: ${before[clau].section_submissions.idx_tup_fetch} -> ${after[clau].section_submissions.idx_tup_fetch}`
      );
      assert.ok(
        after[clau].section_submissions.seq_tup_read <= before[clau].section_submissions.seq_tup_read,
        `No-regressió seq_tup_read violada en ${clau}: ${before[clau].section_submissions.seq_tup_read} -> ${after[clau].section_submissions.seq_tup_read}`
      );
      assert.ok(
        after[clau].sharedHitBlocks <= before[clau].sharedHitBlocks,
        `No-regressió sharedHitBlocks violada en ${clau}: ${before[clau].sharedHitBlocks} -> ${after[clau].sharedHitBlocks}`
      );
    }

    // 5. Millores concretes exigides en les consultes de totes les seccions del poble (l'índex que es conserva).
    //    Per poble i secció, l'índex existent de 2609080000 ja hi era (51 -> 50 era el guany del retirat): sense Seq Scan.
    for (const clauPoble of ['murTownAllSectionsPage1', 'murTownAllSectionsPage2Keyset', 'murMembresTownAllSectionsPage1']) {
      assert.equal(after[clauPoble].section_submissions.seq_scan, 0, clauPoble);
      assert.equal(after[clauPoble].section_submissions.idx_tup_fetch, 50, clauPoble);
    }
    for (const clauPoble of ['murTownSectionPage1', 'murTownSectionPage2Keyset', 'murMembresTownSectionPage1']) {
      assert.equal(after[clauPoble].section_submissions.seq_scan, 0, clauPoble);
    }
    assert.ok(after.murTownAllSectionsPage1.sharedHitBlocks * 5 < before.murTownAllSectionsPage1.sharedHitBlocks);
    assert.ok(after.murTownAllSectionsPage2Keyset.sharedHitBlocks * 5 < before.murTownAllSectionsPage2Keyset.sharedHitBlocks);
    assert.ok(after.murMembresTownAllSectionsPage1.sharedHitBlocks * 5 < before.murMembresTownAllSectionsPage1.sharedHitBlocks);

    evidenciaGlobal.nativePostgres = {
      postgres: pgVersion,
      migrationsCount: plan.migrations.length,
      before,
      after,
      m5bIndexUsage,
    };

    if (process.env.SDP_M5B_EVIDENCE_PATH) {
      fs.writeFileSync(process.env.SDP_M5B_EVIDENCE_PATH, `${JSON.stringify(evidenciaGlobal, null, 2)}\n`);
    }
  } finally {
    await cluster.close();
    fs.rmSync(dataRoot, { recursive: true, force: true });
  }
});

/* Costura final v1.2.29 (esmenes SQL-M5B-01 i CAT-01 de la revisió hostil de 261130) · La fita de 4 × 50 de la prova
   anterior val per a un fixture amb 4 seccions a parts iguals. Ací una secció és minoritària (1 de cada 20, com
   `events` en un poble on quasi tot és Mur): amb estadístiques reals, el planificador no pot triar l'índex de poble
   de M5-B per a la secció minoritària si això fa visitar moltes més tuples que el pla anterior. L'oracle fita les
   tuples (com a molt un 10 % per damunt) i els buffers (estrictes) respecte del pla d'abans, no respecte d'un fixture.
   Sense l'índex de poble i secció (2a) esta prova cau: és la prova roja de l'esmena. */
const POBLE_ESBIAIXAT = '11111111-1111-4111-8111-000000000020';
const VEI_ESBIAIXAT = '22222222-2222-4222-8222-000000000200';
const SQL_SEED_ESBIAIXAT = `
  INSERT INTO public.towns(id, slug, name) VALUES ('${POBLE_ESBIAIXAT}', 'poble-m5-esbiaixat', 'Poble M5 esbiaixat') ON CONFLICT (id) DO NOTHING;
  INSERT INTO auth.users(id, email) VALUES ('${VEI_ESBIAIXAT}', 'vei-esbiaixat@poble.test') ON CONFLICT (id) DO NOTHING;
  INSERT INTO public.profiles(id, full_name, username, town_uuid) VALUES ('${VEI_ESBIAIXAT}', 'Veí esbiaixat', 'vei_m5_esbiaixat', '${POBLE_ESBIAIXAT}')
    ON CONFLICT (id) DO UPDATE SET town_uuid = EXCLUDED.town_uuid;
  INSERT INTO public.town_memberships(town_id, user_id) VALUES ('${POBLE_ESBIAIXAT}', '${VEI_ESBIAIXAT}') ON CONFLICT DO NOTHING;
  INSERT INTO public.section_submissions(id, tenant_id, owner_user_id, section_id, title, description, payload, created_at, updated_at, visibility, moderation_state)
  SELECT
    ('77777777-7777-4777-8777-' || lpad(g::text, 12, '0'))::uuid,
    '${POBLE_ESBIAIXAT}'::uuid,
    '${VEI_ESBIAIXAT}'::uuid,
    CASE WHEN g % 20 = 0 THEN 'events' ELSE 'mur' END,
    'Peça esbiaixada #' || g,
    'Crònica esbiaixada #' || g,
    jsonb_build_object('title', 'Peça #' || g, 'content', '<p>Text de poble.</p>', 'visibility', 'public', 'isPublished', true),
    timestamptz '2026-11-01 00:00:00+00' + (g || ' minutes')::interval,
    timestamptz '2026-11-01 00:00:00+00' + (g || ' minutes')::interval,
    'public',
    'visible'
  FROM generate_series(1, 4000) AS g
  ORDER BY md5(g::text);
`;

test('M5-B · PostgreSQL natiu: secció minoritària (1 de cada 20) amb estadístiques reals, tuples fitades respecte del pla d’abans', { timeout: 180000 }, async (t) => {
  const dataRoot = fs.mkdtempSync(path.join(os.tmpdir(), 'sdp-m5b-esbiaix-'));
  const cluster = await startLocalPostgres({ dataRoot });
  try {
    const plan = creaPlaMigracions({ root: ARREL_REPO });
    const tall143 = plan.migrations.findIndex((m) => m.version === '20261128030000');
    assert.ok(tall143 >= 0);
    plan.migrations = plan.migrations.slice(0, tall143 + 1);
    await cluster.db.query(generaSql(plan, await preparaHidratacio({ root: ARREL_REPO }), { advisoryLock: false }));
    await cluster.db.query(SQL_SEED_ESBIAIXAT);
    await cluster.db.query('VACUUM ANALYZE');
    const recompte = (await cluster.db.query(`SELECT section_id, count(*)::int AS n FROM public.section_submissions WHERE tenant_id = $1 GROUP BY 1 ORDER BY 1`, [POBLE_ESBIAIXAT])).rows;
    assert.deepEqual(recompte, [{ section_id: 'events', n: 200 }, { section_id: 'mur', n: 3800 }]);

    const fetch = async () => {
      await cluster.db.query('SELECT pg_stat_force_next_flush()');
      return (await cluster.db.query(`SELECT coalesce(idx_tup_fetch, 0)::int AS f, coalesce(seq_tup_read, 0)::int AS s FROM pg_stat_user_tables WHERE schemaname = 'public' AND relname = 'section_submissions'`)).rows[0];
    };
    const mesura = async (rol, sql, args) => {
      await cluster.db.query('DISCARD PLANS');
      const f0 = await fetch();
      await cluster.db.query('BEGIN');
      await cluster.db.query("SET LOCAL plan_cache_mode = 'force_custom_plan'");
      if (rol === 'authenticated') {
        await cluster.db.query(
          "SELECT set_config('request.jwt.claim.sub', $1, true), set_config('request.jwt.claim.role', 'authenticated', true), set_config('request.jwt.claims', $2, true)",
          [VEI_ESBIAIXAT, JSON.stringify({ sub: VEI_ESBIAIXAT, role: 'authenticated', aal: 'aal1' })]
        );
      }
      await cluster.db.query(`SET LOCAL ROLE ${rol}`);
      const explain = (await cluster.db.query(`EXPLAIN (ANALYZE, BUFFERS, FORMAT JSON) ${sql}`, args)).rows[0]['QUERY PLAN'][0];
      await cluster.db.query('COMMIT');
      const f1 = await fetch();
      return { tuples: f1.f - f0.f, seqTupRead: f1.s - f0.s, buffers: explain.Plan['Shared Hit Blocks'] + (explain.Plan['Shared Read Blocks'] ?? 0) };
    };
    const PUBLIC = 'SELECT * FROM public.llig_mur_public($1::uuid, $2::text, $3::int, $4::timestamptz, $5::uuid, $6::boolean)';
    const MEMBRES = 'SELECT public.llig_mur_membres($1::uuid, $2::text, $3::int, $4::timestamptz, $5::uuid, NULL, false)';
    const bateria = async () => ({
      publicEvents: await mesura('anon', PUBLIC, [POBLE_ESBIAIXAT, 'events', 50, null, null, false]),
      publicEventsPagina2: await mesura('anon', PUBLIC, [POBLE_ESBIAIXAT, 'events', 50, '2026-11-02T12:00:00Z', '77777777-7777-4777-8777-000000002160', false]),
      membresEvents: await mesura('authenticated', MEMBRES, [POBLE_ESBIAIXAT, 'events', 50, null, null]),
      publicMur: await mesura('anon', PUBLIC, [POBLE_ESBIAIXAT, 'mur', 50, null, null, false]),
      publicTotes: await mesura('anon', PUBLIC, [POBLE_ESBIAIXAT, null, 50, null, null, false]),
    });
    const abans = await bateria();
    await cluster.db.query(SQL_CANDIDATA);
    await cluster.db.query('VACUUM ANALYZE');
    const despres = await bateria();
    t.diagnostic(JSON.stringify({ abans, despres }));
    /* Sense l'índex de poble i secció (mesurat el 261130): «events» passava de 51 a 981 tuples i de 617 a 1534 buffers. */
    for (const clau of Object.keys(abans)) {
      assert.equal(despres[clau].seqTupRead, 0, `${clau}: sense Seq Scan`);
      /* Fita de tuples: com a molt un 10 % per damunt del pla d'abans (la secció majoritària, el 95 % del poble, pot
         passar a recórrer l'índex de totes les seccions: 51 -> 53 tuples amb menys buffers). Els buffers, estrictes. */
      const visitades = (m) => m.tuples + m.seqTupRead;
      assert.ok(visitades(despres[clau]) <= Math.ceil(visitades(abans[clau]) * 1.1),
        `${clau}: tuples visitades ${visitades(abans[clau])} -> ${visitades(despres[clau])} (fita: abans + 10 %)`);
      assert.ok(despres[clau].buffers <= abans[clau].buffers, `${clau}: buffers ${abans[clau].buffers} -> ${despres[clau].buffers}`);
    }
    assert.ok(despres.publicTotes.buffers * 5 < abans.publicTotes.buffers, 'totes les seccions del poble: el guany del 2b es manté');
  } finally {
    await cluster.close();
    fs.rmSync(dataRoot, { recursive: true, force: true });
  }
});
