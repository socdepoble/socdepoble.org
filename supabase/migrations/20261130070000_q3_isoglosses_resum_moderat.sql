-- ============================================================================
-- 20261130070000_q3_isoglosses_resum_moderat.sql
-- Q3 del dossier de propostes per al Mestre (marató 261130_0132): el resum
-- públic de les isoglosses publica text lliure sense moderar. NO aplicada:
-- la revisa i l'aplica el Mestre, mai un agent.
--
-- Depén de: 20261115170000 (el cos vigent de public.resum_consens_isoglosses_poble,
--   amb la llista tancada de preguntes i l'etiqueta del mot de la clau) i
--   2609080000 (public.towns).
--
-- Què fa: redefinix public.resum_consens_isoglosses_poble(text) amb la mateixa
-- signatura, el mateix tipus de retorn, SECURITY DEFINER, STABLE, search_path
-- buit i el mateix propietari (create or replace conserva OID, propietari i
-- ACL; revoke de PUBLIC i grant a anon i authenticated es tornen a fixar). Dos
-- canvis, i res més:
--   1 · Llindar per variant (decisió del Mestre, 261130_1335, Q3 del
--       dossier): una variant (pregunta, variant_clau) només ix quan la voten
--       tres comptes distints o més, sumant totes les comarques (finestra
--       count(*) over (partition by pregunta_id, variant_clau) a comarca_neta,
--       filtrada a grups). La UNIQUE (user_id, pregunta_id, variant_clau) fa
--       que cada vot siga un compte distint. Quan ix, ix a totes les seues
--       comarques, també a les que tenen un o dos vots (2 + 2 ix; 1 + 1, no).
--       Una variant inventada per un sol compte (o per dos) ja no publica la
--       seua clau, que el client mostra com a text
--       (src/data/consensIsoglosses.js, filaConsensDelServidor: els «_» fets
--       espais).
--   2 · A ordenats, poble_exemple només és un poble que casa amb
--       public.towns (lower(t.name) = p.poble_clau) i en torna la forma
--       canònica t.name; es manté p.n >= 2 i, entre els que hi casen, el més
--       freqüent (a igualtat, el primer en col·lació "C"). Un text lliure al
--       camp poble ja no ix mai, encara que el repetisquen dos comptes.
--       REV3-Q3-POBLE (tercera revisió hostil de 261130): el CTE pobles agrupa
--       per lower(poble_net) (poble_clau), la mateixa clau del join, i no pel
--       text literal: «Ontinyent» i «ontinyent» sumen els seus vots (n = 2) i
--       ix el t.name canònic.
-- El recompte de cada fila que ix no canvia (els vots de comptes sense fila
-- publicada no es mouen a cap altra fila), ni la llista tancada de preguntes,
-- ni l'etiqueta del mot de la clau, ni l'ordre, ni els límits (20 files per
-- pregunta i 250 en total).
--
-- Canvi visible: les variants amb menys de tres votants desapareixen del resum
-- públic del joc «D'on parles?», i el poble d'exemple ix amb el nom de
-- towns.name o és null. El joc continua amb les variants llavor i les del
-- dispositiu (isoglossesComarcals.js, construeixOpcionsVivesPregunta). Tres
-- comptes coordinats encara poden publicar una clau inventada: el llindar és
-- una mitigació, no una moderació (la llista tancada de variants és una altra
-- decisió del Mestre).
--
-- Preflight: abans de cap DDL exigix el cos conegut (SHA-256 del prosrc de
-- Git: el de la 20261115170000, que és el de Producció des del 15-11, o el
-- que deixa esta mateixa migració), propietari = qui l'aplica, SECURITY
-- DEFINER, STABLE i search_path buit. Si no, avorta amb 55000
-- (SDP-Q3-DRIFT) sense canviar res: si algú ha tornat a aplicar la
-- 20261114023000, cal tornar a aplicar primer la 20261115170000. La
-- postcondició SDP-Q3-PRESERVE comprova el resultat.
--
-- Què NO fa: no toca cap taula, fila, política, índex ni cap altra funció; no
-- dona EXECUTE a cap rol nou ni el trau a cap rol que ja el tinga, fora de
-- PUBLIC. No modera les aportacions (aportacions_veu_poble ja van a moderació)
-- ni els vots desats: només el que el resum publica.
--
-- Abans (lectura): el cos vigent és el de R29 (2502 caràcters, amb la llista tancada i sense el llindar);
-- el preflight en fixa el SHA-256 (0960b567… R29, dd7ed816… esta, de 3232 caràcters; REV3-Q3-POBLE).
--   select p.oid::regprocedure as funcio, pg_catalog.pg_get_userbyid(p.proowner) as propietari, p.prosecdef, p.provolatile, p.proconfig, p.proacl, char_length(p.prosrc) as llargaria, position('q12_comboi' in p.prosrc) > 0 as llista_tancada, position('vots_variant >= 3' in p.prosrc) > 0 as ja_te_q3 from pg_catalog.pg_proc p where p.oid = pg_catalog.to_regprocedure('public.resum_consens_isoglosses_poble(text)');
-- Abans (lectura): quantes files del resum de hui desapareixeran (variant de menys de tres votants) i quants pobles d'exemple no casen amb towns.
--   select count(*) filter (where (select count(*) from public.joc_isoglosses_vots_consens v where v.pregunta_id = r.pregunta_id and v.variant_clau = r.variant_clau) < 3) as files_que_ixen, count(*) filter (where r.poble_exemple is not null and not exists (select 1 from public.towns t where lower(t.name) = lower(r.poble_exemple))) as pobles_que_ixen, count(*) as files from public.resum_consens_isoglosses_poble(null) r;
--
-- Verificació posterior (lectura):
--   select position('vots_variant >= 3' in p.prosrc) > 0 as llindar_tres, position('public.towns' in p.prosrc) > 0 as poble_de_towns from pg_catalog.pg_proc p where p.oid = pg_catalog.to_regprocedure('public.resum_consens_isoglosses_poble(text)');
--   select count(*) filter (where (select count(*) from public.joc_isoglosses_vots_consens v where v.pregunta_id = r.pregunta_id and v.variant_clau = r.variant_clau) < 3) as variants_de_menys_de_tres from public.resum_consens_isoglosses_poble(null) r;
--   (cert, cert i 0).
--
-- Com tornar enrere (en una transacció, només si cal): tornar a aplicar la
-- 20261115170000 sencera (és idempotent i torna el cos de R29). Si es torna a
-- aplicar la 20261115170000 o la 20261114023000 per un altre motiu, cal tornar
-- a aplicar esta darrere (ordre_desplegament.json, reaplicacio).
--
-- Transaccional i idempotent: la segona aplicació no canvia res.
-- Provat a tests/r29-quotes-rls-i-consens.test.mjs (PGlite, catàleg complet
-- fins a R29 i esta damunt; amb SDP_Q3_BASELINE=1 no s'aplica i les proves Q3
-- cauen).
-- ============================================================================

begin;
set local lock_timeout = '5s';
set local statement_timeout = '60s';

-- ---------------------------------------------------------------------------
-- 0 · Preflight: el cos conegut, o cap canvi.
-- ---------------------------------------------------------------------------
do $q3_preflight$
begin
  if pg_catalog.to_regclass('public.towns') is null then
    raise exception 'SDP-Q3-DRIFT: falta public.towns (2609080000); no s''ha canviat res.' using errcode = '55000';
  end if;
  perform 1 from pg_catalog.pg_proc p
   where p.oid = pg_catalog.to_regprocedure('public.resum_consens_isoglosses_poble(text)')
     and p.prosecdef and p.provolatile = 's'
     and p.proconfig = array['search_path=""']::pg_catalog.text[]
     and pg_catalog.pg_get_userbyid(p.proowner) = current_user
     and pg_catalog.encode(pg_catalog.sha256(pg_catalog.convert_to(p.prosrc, 'UTF8')), 'hex') in (
       '0960b567434f433169b106211dc4e34114c345767ac9afcb16cc7d21b48d4be9',
       'dd7ed81689ad44b47e2580fe4b48f4e070cdc3d0cfb02439ccaedaf9632aa1de');
  if not found then
    raise exception 'SDP-Q3-DRIFT: public.resum_consens_isoglosses_poble(text) no té el cos de la 20261115170000 (ni el d''esta), el propietari, SECURITY DEFINER, STABLE o el search_path buit; no s''ha canviat res.'
      using errcode = '55000';
  end if;
end $q3_preflight$;

-- ---------------------------------------------------------------------------
-- 1 · El resum: tres votants per variant i el poble d'exemple de public.towns.
-- ---------------------------------------------------------------------------
create or replace function public.resum_consens_isoglosses_poble(p_pregunta_id text default null)
returns table (
  pregunta_id text,
  variant_clau text,
  paraula_etiqueta text,
  poble_exemple text,
  comarca_id text,
  total_vots bigint
)
language sql
stable
security definer
set search_path = ''
as $$
  with comarca_neta as (
    select
      v.pregunta_id,
      v.variant_clau,
      btrim(v.paraula_etiqueta) as paraula_neta,
      -- Onada R29 · La clau del mot, com clauDeMot (src/data/consensIsoglosses.js).
      btrim(regexp_replace(lower(regexp_replace(normalize(v.paraula_etiqueta, nfd), '[̀-ͯ]', '', 'g')),
        '[^a-z0-9]+', '_', 'g'), '_') as clau_etiqueta,
      nullif(btrim(v.poble), '') as poble_net,
      nullif(nullif(btrim(v.comarca_id), ''), 'no_ho_se') as comarca,
      -- Q3 · Votants distints de la variant (UNIQUE user_id, pregunta_id, variant_clau), en totes les comarques.
      count(*) over (partition by v.pregunta_id, v.variant_clau) as vots_variant
    from public.joc_isoglosses_vots_consens v
    -- Onada R29 · Només les preguntes del joc (PREGUNTES_ISOGLOSSES): 12 × 20 <= 250.
    where v.pregunta_id = any (array['q01_creilla', 'q02_espencat', 'q03_bresquilla', 'q04_granera', 'q05_poal', 'q06_tomaca',
                                     'q07_pimento', 'q08_rabosa', 'q09_bajoques', 'q10_espill', 'q11_hui_eixir', 'q12_comboi'])
      and (p_pregunta_id is null
       or (p_pregunta_id ~ '^[a-z0-9_]{3,80}$' and v.pregunta_id = p_pregunta_id))
  ),
  pobles as (
    -- REV3-Q3-POBLE · El poble es compta per lower(), com el casa amb towns: «Ontinyent» i «ontinyent» sumen.
    select c.pregunta_id, c.variant_clau, c.comarca, lower(c.poble_net) as poble_clau, count(*) as n
    from comarca_neta c
    where c.poble_net is not null
    group by c.pregunta_id, c.variant_clau, c.comarca, lower(c.poble_net)
  ),
  grups as (
    select
      c.pregunta_id,
      c.variant_clau,
      c.comarca,
      -- Onada R29 · Només una etiqueta amb el mot de la clau; si no n'hi ha cap, la clau.
      coalesce(min(c.paraula_neta collate "C") filter (where c.clau_etiqueta = c.variant_clau),
        c.variant_clau collate "C") as paraula_etiqueta,
      count(*)::bigint as total_vots
    from comarca_neta c
    -- Q3 · Una variant només ix quan la voten tres comptes distints o més (sumant totes les comarques).
    where c.vots_variant >= 3
    group by c.pregunta_id, c.variant_clau, c.comarca
  ),
  ordenats as (
    select
      g.*,
      -- Q3 · El poble d'exemple, només si és un poble de public.towns (i compartit per dos vots), amb el
      -- nom canònic de towns, mai el text tal com l'ha escrit qui vota.
      (select t.name
         from pobles p
         join public.towns t on lower(t.name) = p.poble_clau
        where p.pregunta_id = g.pregunta_id and p.variant_clau = g.variant_clau
          and p.comarca is not distinct from g.comarca and p.n >= 2
        order by p.n desc, p.poble_clau collate "C" asc, t.name collate "C" asc
        limit 1) as poble_exemple,
      row_number() over (
        partition by g.pregunta_id
        order by g.total_vots desc, g.variant_clau collate "C" asc, g.comarca collate "C" asc nulls last
      ) as posicio
    from grups g
  )
  select o.pregunta_id, o.variant_clau, o.paraula_etiqueta, o.poble_exemple, o.comarca as comarca_id, o.total_vots
  from ordenats o
  where o.posicio <= 20
  order by o.pregunta_id collate "C" asc, o.total_vots desc, o.variant_clau collate "C" asc, o.comarca collate "C" asc nulls last
  limit 250;
$$;

revoke all on function public.resum_consens_isoglosses_poble(text) from public;
grant execute on function public.resum_consens_isoglosses_poble(text) to anon, authenticated;

-- ---------------------------------------------------------------------------
-- 2 · Postcondició: el cos d'esta migració, definer, search_path buit,
--     anon i authenticated l'executen i PUBLIC no.
-- ---------------------------------------------------------------------------
do $q3_postcondicio$
declare
  v_oid pg_catalog.oid := pg_catalog.to_regprocedure('public.resum_consens_isoglosses_poble(text)');
begin
  perform 1 from pg_catalog.pg_proc p
   where p.oid = v_oid and p.prosecdef and p.provolatile = 's'
     and p.proconfig = array['search_path=""']::pg_catalog.text[]
     and pg_catalog.pg_get_userbyid(p.proowner) = current_user
     and pg_catalog.encode(pg_catalog.sha256(pg_catalog.convert_to(p.prosrc, 'UTF8')), 'hex')
       = 'dd7ed81689ad44b47e2580fe4b48f4e070cdc3d0cfb02439ccaedaf9632aa1de';
  if not found
     or not pg_catalog.has_function_privilege('anon', v_oid, 'EXECUTE')
     or not pg_catalog.has_function_privilege('authenticated', v_oid, 'EXECUTE')
     or exists (select 1 from pg_catalog.pg_proc p, pg_catalog.aclexplode(coalesce(p.proacl, pg_catalog.acldefault('f', p.proowner))) a
                 where p.oid = v_oid and a.grantee = 0) then
    raise exception 'SDP-Q3-PRESERVE: el resum nou no ha quedat com calia; es desfà tot.' using errcode = '55000';
  end if;
end $q3_postcondicio$;

notify pgrst, 'reload schema';
commit;
