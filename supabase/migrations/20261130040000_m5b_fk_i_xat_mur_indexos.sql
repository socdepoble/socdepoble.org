-- KIT_M5-B (KIT_N3 #12 · SQL-CARREGA Part 2) · Cobertura 100 % d'índexs de claus foranes post-R32.52
-- i dos índexs B-tree parcials per poble per al Mur públic (llig_mur_public / llig_mur_membres): el de totes les
-- seccions del poble i el de poble i secció.
-- Depén de: 2611121430, 2611122200, 20261126030500.
-- Idempotent: create index if not exists conserva els índexs si es torna a executar i passa la guarda preflight 55000.
-- NO aplicada: l'aplica el Mestre, mai un agent.
--
-- EVIDÈNCIA EMPÍRICA (EVIDENCIA_SQL_CARREGA_M5B.json · PGlite 0.3.16 PostgreSQL 17.5 WASM + PostgreSQL 18.6 natiu):
--   1. Clau forana sense índex, introduïda per 20261126030500:
--      `private.page_taxonomy_audit(actor_id) -> auth.users(id) ON DELETE SET NULL`.
--      Amb `idx_m5b_fk_page_taxonomy_audit_actor`, `DELETE FROM auth.users` passa de
--      `seq_scan = 1` (`seq_tup_read = 500`) a `seq_scan = 0`, `idx_scan = 1` (`idx_tup_fetch = 6`),
--      i `radiografia-fk-validada.sql` passa a `0/177` FKs descobertes (`177/177 = 100 %` cobertes).
--      Els 5 índexs parcials existents `WHERE fk_col IS NOT NULL` (inclòs `public.page_revisions`
--      sota `private.r3244_edicio_snapshot()`) es conserven intactes perquè `=` és `STRICT` i ja
--      fan `Index Scan` / `Index Only Scan` en plans genèrics.
--   2. `public.section_submissions` (2.500 publicacions públiques en 5 pobles i 4 seccions): l'índex compost de
--      totes les seccions, acotat per `tenant_id`, sense cap índex global sense `tenant_id` (cap regressió al
--      planificador sobre `(p_tenant_id IS NULL OR s.tenant_id = p_tenant_id)`):
--      · `llig_mur_public(poble, NULL, 50)` pàgina 1 (totes les seccions del poble): `idx_tup_fetch` `500 -> 50` (`10x` menys tuples) i `sharedHitBlocks` `5664 -> 569` (`9,95x` menys buffers).
--      · `llig_mur_public(poble, NULL, 50, cursor_ts, cursor_id)` pàgina 2 keyset: `idx_tup_fetch` `432 -> 50` (`8,64x` menys tuples) i `sharedHitBlocks` `4895 -> 571` (`8,57x` menys buffers).
--      · `llig_mur_membres(poble, NULL, 50)`: `idx_tup_fetch` `500 -> 50`, `sharedHitBlocks` `5664 -> 571` (`9,92x` menys buffers).
--      · Consultes globals: zero regressions.
--   3. Per poble i secció (`llig_mur_public(poble, secció, 50)`, la pàgina 2 i `llig_mur_membres(poble, secció, 50)`):
--      cal `idx_m5b_mur_public_tenant_sec_created_id` AL COSTAT del de totes les seccions. Costura final v1.2.29
--      (esmenes SQL-M5B-01 i CAT-01 de la revisió hostil de 261130), mesurat en PostgreSQL 18.6 natiu amb estadístiques
--      reals (VACUUM ANALYZE) i una secció minoritària: només amb l'índex de totes les seccions, el planificador el
--      recorre en ordre i filtra la secció, i l'índex de poble i secció de 2609080000 (no parcial) no el tria.
--      · 1 de cada 20 (4.000 peces, ordre aleatori al heap): tuples `51 -> 981`, buffers `617 -> 1534`.
--      · 1 de cada 100 (20.000 peces, ordre aleatori al heap): tuples `51 -> 4901`, buffers `617 -> 5482` (8,9x).
--      · Amb este índex (1 de cada 100): tuples `51 -> 50`, buffers `617 -> 606`; totes les seccions, `50` tuples.
--      Amb 4 seccions a parts iguals (el fixture del kit) la diferència era `51 -> 200` tuples i no es veia.
--      L'esmena P2 del Gauntlet de 261130 l'havia retirat com a quasi duplicat de
--      `idx_section_submissions_tenant_section_created` (guany `51 -> 50` mesurat sense l'índex de totes les
--      seccions); la P2 demanava retirar-lo o justificar-lo amb mesura, i esta és la mesura.
--      DECISIÓ DE L'ÀRBITRE (Claude, 261130; REV3-M5B-01 i REV3-M5B-RATIF de la tercera revisió hostil, que tanquen
--      REV2-M5B-01 i M5B-2A): el Mestre va aprovar el KIT_M5-B sencer (ordre 261130_1257, Guió e_33f9d7b8), i el filtre
--      hostil només en retira el que no té mesura. Este índex té mesura i, sense ell, l'índex de totes les seccions sol
--      és una regressió per a una secció minoritària (de 51 a 4.901 tuples): per tant, es queda. La lectura
--      «Abans/Després» d'ací baix el contrasta en Producció abans d'aplicar i després.
--
-- Lectura «Abans/Després» per a Producció (SQL-M5B-01), abans d'aplicar i després, sobre la secció més minoritària
-- d'un poble amb Mur (es compara `Buffers: shared hit/read` i `Execution Time`; cap no ha de pujar):
--   select s.tenant_id, s.section_id, count(*) as peces from public.section_submissions s
--    where s.section_id in ('mur', 'mercat', 'events', 'multimedia') and s.visibility = 'public'
--      and s.moderation_state = 'visible' and s.deleted_at is null
--    group by 1, 2 order by 3 limit 5;
--   begin; set local role anon;
--   explain (analyze, buffers) select * from public.llig_mur_public('<poble>'::uuid, '<secció>', 50, null, null, false);
--   rollback;
--   begin; select set_config('request.jwt.claims', '{"sub":"<veí del poble>","role":"authenticated","aal":"aal1"}', true);
--   set local role authenticated;
--   explain (analyze, buffers) select public.llig_mur_membres('<poble>'::uuid, '<secció>', 50, null, null, null, false);
--   rollback;
--
-- RETIRATS (Costura final v1.2.29, esmena P2 del Gauntlet de 261130): el candidat de MarIA en portava cinc, i
-- dos eren quasi duplicats d'índexs que ja hi ha. Amb ells se'n va també la dependència de 20261119143000 (R32.14,
-- el xat): cap índex que queda no la necessita (REV2-M5B-01), i l'ordre d'aplicació no canvia. Eren cost
-- d'escriptura segur a la taula més calenta per a guanys marginals, i sense mesura de producció que els justifique:
--   · `idx_m5b_xat_missatges_vius_fil_seq_id` (fil_id, seq desc, id desc): solapa l'únic `xat_missatges_seq_uq`
--     (fil_id, seq) de 2609270200. L'Incremental Sort només ve del desempat redundant `m.id desc` (seq ja és únic
--     per fil); si cal, es lleva eixe desempat en una migració de funció, sense índex nou.
--   · `idx_m5b_xat_participants_actius_fil_usuari` (fil_id, usuari_id): duplica la clau primària (fil_id, usuari_id)
--     de 2609080100; el guany era `idx_tup_fetch` `594 -> 504`.
--
-- Cap taula nova, cap funció nova, cap canvi d'ACL o RLS. Preservació estricta de
-- `private.r3244_edicio_snapshot()` i `private.c26_taxonomia_contract`.
-- Prova: tests/sql-carrega-xat-mur-fk-pglite.test.mjs
--
-- Abans (lectura):
--   select to_regclass('private.page_taxonomy_audit') is not null as te_taxonomia_audit,
--          to_regclass('public.section_submissions') is not null as te_mur,
--          to_regclass('private.idx_m5b_fk_page_taxonomy_audit_actor') is not null as ja_aplicada;
--
-- Verificació posterior (lectura):
--   select to_regclass('private.idx_m5b_fk_page_taxonomy_audit_actor') is not null
--          and to_regclass('public.idx_m5b_mur_public_tenant_created_id') is not null
--          and to_regclass('public.idx_m5b_mur_public_tenant_sec_created_id') is not null as m5b_tres_indexos_presents;

begin;
set local lock_timeout = '5s';
set local statement_timeout = '60s';

do $m5b_guard$
begin
  if pg_catalog.to_regclass('private.page_taxonomy_audit') is null
    or pg_catalog.to_regclass('public.section_submissions') is null
    or not exists (
      select 1 from pg_catalog.pg_attribute a
      where a.attrelid = pg_catalog.to_regclass('public.section_submissions')
        and a.attname = 'visibility' and a.attnum > 0 and not a.attisdropped
    )
    or not exists (
      select 1 from pg_catalog.pg_attribute a
      where a.attrelid = pg_catalog.to_regclass('private.page_taxonomy_audit')
        and a.attname = 'actor_id' and a.attnum > 0 and not a.attisdropped
    ) then
    raise exception 'SDP-M5B-DEPENDENCIA: calen 2611121430, 2611122200 i 20261126030500 amb section_submissions.visibility i private.page_taxonomy_audit.actor_id.'
      using errcode = '55000';
  end if;
end $m5b_guard$;

-- 1. Suport B-tree complet per a la clau forana private.page_taxonomy_audit(actor_id) -> auth.users(id)
create index if not exists idx_m5b_fk_page_taxonomy_audit_actor
  on private.page_taxonomy_audit using btree (actor_id);

-- 2. Índexs B-tree parcials acotats per tenant_id per a la lectura paginada del Mur públic i de membres:
--    2a, per poble i secció (sense ell, una secció minoritària recorre el 2b: vegeu l'evidència 3).
create index if not exists idx_m5b_mur_public_tenant_sec_created_id
  on public.section_submissions using btree (tenant_id, section_id, created_at desc, id desc)
  where section_id in ('mur', 'mercat', 'events', 'multimedia')
    and visibility = 'public'
    and moderation_state = 'visible'
    and deleted_at is null;

--    2b, totes les seccions del poble.
create index if not exists idx_m5b_mur_public_tenant_created_id
  on public.section_submissions using btree (tenant_id, created_at desc, id desc)
  where section_id in ('mur', 'mercat', 'events', 'multimedia')
    and visibility = 'public'
    and moderation_state = 'visible'
    and deleted_at is null;

commit;
