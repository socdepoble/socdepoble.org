-- SPDX-License-Identifier: AGPL-3.0-or-later
-- KIT_S6: proposta local, NO aplicada. Despres de SQL144..150.
-- Depén de: 20261129165500, 20261130070000 i 20261201164000.
-- Limita l'amplificacio de modes a 16 pobles/compte (save i reset, pany global per usuari).
-- Q3: materialitza una unica seleccio canonica de poble per grup; mateixa projeccio i llindar.
-- No altera cap ACL, signatura, propietari, dada existent ni RLS. Reaplicacio idempotent.
-- Un compte amb mes de 16 files historiques encara les pot actualitzar; no pot crear-ne cap altra.
begin;
set local lock_timeout='5s';
set local statement_timeout='60s';
do $s6$ begin
 if (select count(*) from pg_proc p where ((p.oid='public.menu_control_save_personal(uuid,jsonb,bigint)'::regprocedure and encode(sha256(convert_to(p.prosrc,'UTF8')),'hex') in ('8473aa6038b17e4d6583788cb72b0e279a0451cb940c406a35f3e89896c52355','4cfe53b0169a2029a65370abded5099f863bf45015b25cdcb58a44438fa3093b')) or (p.oid='public.menu_control_reset(uuid,bigint)'::regprocedure and encode(sha256(convert_to(p.prosrc,'UTF8')),'hex') in ('2a60aa50dd20fbc4162e182e94e60b8e10899537e574d772ba6693c8ee3d6531','bc8a265aed3ce0f202c7edbe3726fe14566004d3299bc5b1e787d861bc0e90a6')) or (p.oid='public.resum_consens_isoglosses_poble(text)'::regprocedure and encode(sha256(convert_to(p.prosrc,'UTF8')),'hex') in ('dd7ed81689ad44b47e2580fe4b48f4e070cdc3d0cfb02439ccaedaf9632aa1de','e07a5d9ac2f63c94224fcad0324b8d0e90c249614f45d121cbeb61f4e5907eaa'))) and p.prosecdef and p.proconfig=array['search_path=""']::text[] and pg_get_userbyid(p.proowner)=current_user)<>3 then
 raise exception 'SDP-S6-DRIFT: cos, propietari o search_path divergent; cap canvi.' using errcode='55000'; end if;
end $s6$;
create or replace function public.menu_control_save_personal(p_tenant_id uuid,p_state jsonb,p_expected_version bigint) returns jsonb
language plpgsql volatile security definer set search_path='' as $$
declare actual bigint; who uuid:=(select auth.uid());
begin
 if who is null or not exists(select 1 from auth.users u where u.id=who)
  or exists(select 1 from public.profiles pr where pr.id=who and pr.baixa_demanada_at is not null) then
  raise exception 'MENU_AUTH' using errcode='42501';
 end if;
 if p_tenant_id is null or not exists(select 1 from public.towns where id=p_tenant_id) then raise exception 'MENU_SCOPE' using errcode='22023'; end if;
 if not private.menu_control_state_valid(p_state) or p_expected_version is null or p_expected_version<0 or p_expected_version>=9007199254740990 then raise exception 'MENU_SCHEMA' using errcode='22023'; end if;
 -- S6: serialize every town write of this user before counting rows (save AND reset).
 perform pg_advisory_xact_lock(hashtextextended('menu-control:personal-quota:'||who::text,0));
 if not exists(select 1 from public.menu_control_modes_usuaris where user_id=who and tenant_id=p_tenant_id)
  and (select count(*) from public.menu_control_modes_usuaris where user_id=who)>=16 then
  raise exception 'MENU_QUOTA: maxim 16 pobles amb modes personals per compte.' using errcode='54000';
 end if;
 perform pg_advisory_xact_lock(hashtextextended('menu-control:personal:'||who::text||':'||p_tenant_id::text,0));
 select versio into actual from public.menu_control_modes_usuaris where tenant_id=p_tenant_id and user_id=who for update;
 if coalesce(actual,0)<>p_expected_version then raise exception 'MENU_VERSION' using errcode='PT409'; end if;
 insert into public.menu_control_modes_usuaris(user_id,tenant_id,estat,versio) values(who,p_tenant_id,p_state,p_expected_version+1)
 on conflict(user_id,tenant_id) do update set estat=excluded.estat,versio=excluded.versio,updated_at=now();
 return (public.menu_control_read(p_tenant_id))->'personal';
end $$;

create or replace function public.menu_control_reset(p_tenant_id uuid,p_expected_version bigint) returns jsonb
language plpgsql volatile security definer set search_path='' as $$
declare actual bigint; current_state jsonb; next_state jsonb; who uuid:=(select auth.uid());
begin
 if who is null or not exists(select 1 from auth.users u where u.id=who)
  or exists(select 1 from public.profiles pr where pr.id=who and pr.baixa_demanada_at is not null) then
  raise exception 'MENU_AUTH' using errcode='42501';
 end if;
 if p_tenant_id is null or not exists(select 1 from public.towns where id=p_tenant_id) then raise exception 'MENU_SCOPE' using errcode='22023'; end if;
 if p_expected_version is null or p_expected_version<0 or p_expected_version>=9007199254740990 then raise exception 'MENU_SCHEMA' using errcode='22023'; end if;
 -- S6: serialize every town write of this user before counting rows (save AND reset).
 perform pg_advisory_xact_lock(hashtextextended('menu-control:personal-quota:'||who::text,0));
 if not exists(select 1 from public.menu_control_modes_usuaris where user_id=who and tenant_id=p_tenant_id)
  and (select count(*) from public.menu_control_modes_usuaris where user_id=who)>=16 then
  raise exception 'MENU_QUOTA: maxim 16 pobles amb modes personals per compte.' using errcode='54000';
 end if;
 perform pg_advisory_xact_lock(hashtextextended('menu-control:personal:'||who::text||':'||p_tenant_id::text,0));
 select versio,estat into actual,current_state from public.menu_control_modes_usuaris where tenant_id=p_tenant_id and user_id=who for update;
 if coalesce(actual,0)<>p_expected_version then raise exception 'MENU_VERSION' using errcode='PT409'; end if;
 next_state:=jsonb_set(coalesce(current_state,'{"modes":[],"actiuId":null}'::jsonb),'{actiuId}','null'::jsonb);
 insert into public.menu_control_modes_usuaris(user_id,tenant_id,estat,versio) values(who,p_tenant_id,next_state,p_expected_version+1)
 on conflict(user_id,tenant_id) do update set estat=excluded.estat,versio=excluded.versio,updated_at=now();
 -- One-click restore returns the current canonical mode as well as the saved private state.
 -- The caller never has to render a cached default or issue a second read.
 return public.menu_control_read(p_tenant_id);
end $$;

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
  pobles_triats as materialized (
    select distinct on (p.pregunta_id, p.variant_clau, p.comarca)
      p.pregunta_id, p.variant_clau, p.comarca, t.name as poble_exemple
    from pobles p join public.towns t on lower(t.name) = p.poble_clau
    where p.n >= 2
    order by p.pregunta_id, p.variant_clau, p.comarca,
      p.n desc, p.poble_clau collate "C" asc, t.name collate "C" asc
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
      pt.poble_exemple,
      row_number() over (
        partition by g.pregunta_id
        order by g.total_vots desc, g.variant_clau collate "C" asc, g.comarca collate "C" asc nulls last
      ) as posicio
    from grups g
    left join pobles_triats pt on pt.pregunta_id=g.pregunta_id and pt.variant_clau=g.variant_clau
      and pt.comarca is not distinct from g.comarca
  )
  select o.pregunta_id, o.variant_clau, o.paraula_etiqueta, o.poble_exemple, o.comarca as comarca_id, o.total_vots
  from ordenats o
  where o.posicio <= 20
  order by o.pregunta_id collate "C" asc, o.total_vots desc, o.variant_clau collate "C" asc, o.comarca collate "C" asc nulls last
  limit 250;
$$;
do $s6$ begin
 if (select count(*) from pg_proc p where ((p.oid='public.menu_control_save_personal(uuid,jsonb,bigint)'::regprocedure and encode(sha256(convert_to(p.prosrc,'UTF8')),'hex')='4cfe53b0169a2029a65370abded5099f863bf45015b25cdcb58a44438fa3093b') or (p.oid='public.menu_control_reset(uuid,bigint)'::regprocedure and encode(sha256(convert_to(p.prosrc,'UTF8')),'hex')='bc8a265aed3ce0f202c7edbe3726fe14566004d3299bc5b1e787d861bc0e90a6') or (p.oid='public.resum_consens_isoglosses_poble(text)'::regprocedure and encode(sha256(convert_to(p.prosrc,'UTF8')),'hex')='e07a5d9ac2f63c94224fcad0324b8d0e90c249614f45d121cbeb61f4e5907eaa')) and p.prosecdef and p.proconfig=array['search_path=""']::text[] and pg_get_userbyid(p.proowner)=current_user)<>3 then
 raise exception 'SDP-S6-POST: cos, propietari o search_path divergent; cap canvi.' using errcode='55000'; end if;
end $s6$;
notify pgrst,'reload schema';
commit;
