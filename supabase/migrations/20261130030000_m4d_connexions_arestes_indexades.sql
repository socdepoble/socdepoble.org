-- KIT_M4-D (KIT_N3 #12 · SQL-CARREGA) · Lectura indexada O(deg(v)) d'arestes de connexions.
-- Depén de: 2610241430, 2610250100, 2611032100.
-- Idempotent: create or replace conserva OID, propietari i ACL; la revocació es torna a fixar.
-- NO aplicada.
-- L'aplica el Mestre, mai un agent.
--
-- MOTIVACIÓ:
--   `private.connexions_graf(text, uuid, boolean)` (2611032100) llegia
--   `private.connexions_arestes()`, una funció SECURITY DEFINER sense arguments
--   que materialitzava TOTA `public.seguiments` en un Seq Scan O(|E|) i avaluava
--   quatre subfuncions de visibilitat/bloqueig per cada fila abans de filtrar
--   per `(p_tipus, p_id)` sobre `coalesce(...)`.
--
-- QUÈ FA:
--   1. Verifica en preflight (`SDP-M4D-DEPENDENCIA`, `55000`) la presència prèvia de
--      `private.connexions_arestes()`, `private.connexions_graf(text, uuid, boolean)`
--      i dels quatre índexs de `public.seguiments`.
--   2. Crea `private.connexions_arestes_de(p_tipus text, p_id text)` amb
--      `SECURITY DEFINER`, `SET search_path = ''` i dues branques `UNION ALL`
--      acotades per extrem (sortint + entrant), aprofitant els quatre índexs
--      existents de `public.seguiments`:
--        · `idx_seguiments_seguidor_creat`           (persona sortint)
--        · `idx_seguiments_persona_creat`            (persona entrant)
--        · `idx_seguiments_seguidor_entitat_creat`   (entitat sortint)
--        · `idx_seguiments_entitat_creat`            (entitat entrant)
--      La branca entrant exclou explícitament qualsevol auto-llaç hipotètic
--      (`origen_tipus = p_tipus AND origen_id = v_id`) per impedir duplicats
--      sense trencar l'Index Scan pur ni descartar seguiments d'organitzacions
--      administrades per la mateixa persona (`seguidor_entitat IS NOT NULL`).
--   3. Actualitza `private.connexions_graf(text, uuid, boolean)` perquè invoque
--      `private.connexions_arestes_de(p_tipus, p_id::text)` conservant paritat
--      100 % idèntica de files, columnes, ordre, visibilitat i bloquejos, i
--      manté `private.connexions_arestes()` per compatibilitat interna.
--   4. Revoca `EXECUTE` sobre `private.connexions_arestes_de(text, text)` i
--      `private.connexions_graf(text, uuid, boolean)` a `public`, `anon`,
--      `authenticated` i `service_role`.
--
-- Abans (lectura):
--   select to_regprocedure('private.connexions_arestes()') is not null as te_arestes,
--          to_regprocedure('private.connexions_graf(text,uuid,boolean)') is not null as te_graf,
--          to_regprocedure('private.connexions_arestes_de(text,text)') is not null as ja_aplicada;
--
-- Verificació posterior (lectura):
--   select p.prosecdef and p.provolatile = 's' as arestes_de_definer_stable,
--          position('connexions_arestes_de' in g.prosrc) > 0 as graf_usa_arestes_de
--   from pg_catalog.pg_proc p, pg_catalog.pg_proc g
--   where p.oid = to_regprocedure('private.connexions_arestes_de(text,text)')
--     and g.oid = to_regprocedure('private.connexions_graf(text,uuid,boolean)');

begin;
set local lock_timeout = '5s';
set local statement_timeout = '60s';

do $guard$
begin
  if to_regprocedure('private.connexions_arestes()') is null
     or to_regprocedure('private.connexions_graf(text, uuid, boolean)') is null
     or to_regclass('public.idx_seguiments_seguidor_creat') is null
     or to_regclass('public.idx_seguiments_persona_creat') is null
     or to_regclass('public.idx_seguiments_seguidor_entitat_creat') is null
     or to_regclass('public.idx_seguiments_entitat_creat') is null then
    raise exception 'SDP-M4D-DEPENDENCIA: calen 2610241430, 2610250100 i 2611032100 amb private.connexions_arestes(), private.connexions_graf(text,uuid,boolean) i els quatre índexs de public.seguiments.' using errcode = '55000';
  end if;
end $guard$;

create or replace function private.connexions_arestes_de(p_tipus text, p_id text)
returns table(
  origen_tipus text,
  origen_id uuid,
  desti_tipus text,
  desti_id uuid,
  creat_al timestamptz,
  actor_persona uuid
)
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  v_id uuid;
begin
  if p_tipus is null or p_tipus not in ('persona', 'entitat') or p_id is null or pg_catalog.length(p_id) > 200 then
    return;
  end if;
  begin
    v_id := p_id::uuid;
  exception when invalid_text_representation then
    return;
  end;

  if p_tipus = 'persona' then
    return query
      select 'persona'::text,
             s.seguidor,
             s.seguit_tipus,
             coalesce(s.seguit_persona, s.seguit_entitat),
             coalesce(s.reactivat_al, s.creat_al),
             s.seguidor
        from public.seguiments s
       where s.seguidor = v_id
         and s.seguidor_entitat is null
         and s.deixat_al is null
         and private.bloqueig_de_seguiment(s.seguidor, s.seguit_tipus, coalesce(s.seguit_persona, s.seguit_entitat)) is null
         and private.seguiment_viu(s.seguidor, s.seguit_tipus, coalesce(s.seguit_persona, s.seguit_entitat))
         and not private.connexions_bloqueig('persona', s.seguidor, s.seguit_tipus, coalesce(s.seguit_persona, s.seguit_entitat))
      union all
      select case when s.seguidor_entitat is null then 'persona' else 'entitat' end,
             coalesce(s.seguidor_entitat, s.seguidor),
             'persona'::text,
             s.seguit_persona,
             coalesce(s.reactivat_al, s.creat_al),
             s.seguidor
        from public.seguiments s
       where s.seguit_tipus = 'persona'
         and s.seguit_persona = v_id
         and s.deixat_al is null
         and not (s.seguidor_entitat is null and s.seguidor = v_id)
         and private.bloqueig_de_seguiment(s.seguidor, 'persona', s.seguit_persona) is null
         and ((s.seguidor_entitat is null and private.seguiment_viu(s.seguidor, 'persona', s.seguit_persona))
           or (s.seguidor_entitat is not null and private.seguiment_d_entitat_viu(s.seguidor_entitat, 'persona', s.seguit_persona)))
         and not private.connexions_bloqueig(case when s.seguidor_entitat is null then 'persona' else 'entitat' end, coalesce(s.seguidor_entitat, s.seguidor), 'persona', s.seguit_persona);
  else
    return query
      select 'entitat'::text,
             s.seguidor_entitat,
             s.seguit_tipus,
             coalesce(s.seguit_persona, s.seguit_entitat),
             coalesce(s.reactivat_al, s.creat_al),
             s.seguidor
        from public.seguiments s
       where s.seguidor_entitat = v_id
         and s.seguidor_entitat is not null
         and s.deixat_al is null
         and private.bloqueig_de_seguiment(s.seguidor, s.seguit_tipus, coalesce(s.seguit_persona, s.seguit_entitat)) is null
         and private.seguiment_d_entitat_viu(s.seguidor_entitat, s.seguit_tipus, coalesce(s.seguit_persona, s.seguit_entitat))
         and not private.connexions_bloqueig('entitat', s.seguidor_entitat, s.seguit_tipus, coalesce(s.seguit_persona, s.seguit_entitat))
      union all
      select case when s.seguidor_entitat is null then 'persona' else 'entitat' end,
             coalesce(s.seguidor_entitat, s.seguidor),
             'entitat'::text,
             s.seguit_entitat,
             coalesce(s.reactivat_al, s.creat_al),
             s.seguidor
        from public.seguiments s
       where s.seguit_tipus = 'entitat'
         and s.seguit_entitat = v_id
         and s.deixat_al is null
         and s.seguidor_entitat is distinct from v_id
         and private.bloqueig_de_seguiment(s.seguidor, 'entitat', s.seguit_entitat) is null
         and ((s.seguidor_entitat is null and private.seguiment_viu(s.seguidor, 'entitat', s.seguit_entitat))
           or (s.seguidor_entitat is not null and private.seguiment_d_entitat_viu(s.seguidor_entitat, 'entitat', s.seguit_entitat)))
         and not private.connexions_bloqueig(case when s.seguidor_entitat is null then 'persona' else 'entitat' end, coalesce(s.seguidor_entitat, s.seguidor), 'entitat', s.seguit_entitat);
  end if;
end;
$$;

create or replace function private.connexions_graf(p_tipus text, p_id uuid, p_public boolean)
returns jsonb
language sql
stable
security definer
set search_path = ''
as $$
  with relacions as (
    select a.*,
           a.origen_tipus = p_tipus and a.origen_id = p_id as sortint,
           case when a.origen_tipus = p_tipus and a.origen_id = p_id then a.desti_tipus else a.origen_tipus end as altre_tipus,
           case when a.origen_tipus = p_tipus and a.origen_id = p_id then a.desti_id else a.origen_id end as altre_id
      from private.connexions_arestes_de(p_tipus, p_id::text) a
      -- Guarda defensiva d'invariància de vèrtex en memòria sobre el subconjunt O(deg(v)) ja filtrat per connexions_arestes_de.
     where ((a.origen_tipus = p_tipus and a.origen_id = p_id) or (a.desti_tipus = p_tipus and a.desti_id = p_id))
       and ((select auth.uid()) is null or not private.connexions_bloqueig('persona', (select auth.uid()), 'persona', a.actor_persona))
       and (not p_public or (private.connexions_global(a.origen_tipus, a.origen_id)
         and private.connexions_vincle(a.origen_tipus, a.origen_id, a.desti_tipus, a.desti_id)
         and private.connexions_vincle(a.desti_tipus, a.desti_id, a.origen_tipus, a.origen_id)
         and private.connexions_fitxa(a.origen_tipus, a.origen_id) is not null
         and private.connexions_fitxa(a.desti_tipus, a.desti_id) is not null))
  ), agrupades as (
    select altre_tipus,
           altre_id,
           max(creat_al) as creat_al,
           case when bool_or(sortint) and bool_or(not sortint) then 'mutua' when bool_or(sortint) then 'sortint' else 'entrant' end as direccio
      from relacions
     group by altre_tipus, altre_id
  ), files as (
    select private.connexions_fitxa(a.altre_tipus, a.altre_id) || jsonb_build_object(
             'creatAl', a.creat_al,
             'direccio', a.direccio,
             'visibilitatConnexions', case when private.connexions_vincle(p_tipus, p_id, a.altre_tipus, a.altre_id) then 'publica' else 'privada' end
           ) as fila,
           a.creat_al,
           a.altre_id
      from agrupades a
     where private.connexions_fitxa(a.altre_tipus, a.altre_id) is not null
       and ((select auth.uid()) is null or not private.connexions_bloqueig('persona', (select auth.uid()), a.altre_tipus, a.altre_id))
  )
  select coalesce(jsonb_agg(fila order by creat_al desc, altre_id), '[]'::jsonb) from files;
$$;

revoke all on function private.connexions_arestes_de(text, text), private.connexions_graf(text, uuid, boolean) from public, anon, authenticated, service_role;

commit;
