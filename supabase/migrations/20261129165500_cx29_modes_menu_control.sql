-- SPDX-FileCopyrightText: 2026 Sóc de Poble / Associació Cultural El Rentonar
-- SPDX-License-Identifier: AGPL-3.0-or-later
-- IDEA-396/397 · Candidata 144, NO APLICADA remotament.
-- Depén de: 2609080000 (public.towns, public.profiles i private.es_superadmin),
-- 2609261500 (public.profiles.baixa_demanada_at) i 2611070600
-- (private.exporta_les_meues_dades_base_r33, base privada de l'exportació RGPD).
-- El segon factor AAL2 s'exigix en línia (auth.jwt()->>'aal'='aal2'), sense
-- requerir 2610061448 (deriva R22).
-- Idempotent: taules i índexs IF NOT EXISTS; funcions reemplaçades; embolcall RGPD
-- reanomenat sense recursió; RLS activada sense privilegis ni polítiques directes
-- sobre les taules (accés 100 % per RPC).
-- Abans (lectura):
-- select to_regclass('public.towns') is not null and to_regclass('public.profiles') is not null and to_regprocedure('private.es_superadmin()') is not null and exists (select 1 from pg_catalog.pg_attribute a where a.attrelid = to_regclass('public.profiles') and a.attname = 'baixa_demanada_at' and a.attnum > 0 and not a.attisdropped) and (to_regprocedure('private.exporta_les_meues_dades_base_r33()') is not null or to_regprocedure('private.exporta_les_meues_dades_base_abans_cx29()') is not null) as prerequisits_modes_menu;
-- Verificació posterior (lectura):
-- select to_regclass('public.menu_control_modes_canonics') is not null and to_regclass('public.menu_control_modes_usuaris') is not null and to_regprocedure('private.exporta_les_meues_dades_base_abans_cx29()') is not null and to_regprocedure('private.exporta_les_meues_dades_base_r33()') is not null and not has_table_privilege('anon','public.menu_control_modes_canonics','select') and not has_table_privilege('authenticated','public.menu_control_modes_usuaris','select') and coalesce((select p.prosrc from pg_catalog.pg_proc p where p.oid = to_regprocedure('private.exporta_les_meues_dades_base_r33()')),'') ~ '''menu_control_modes''\s*,' as v1229_modes_menu_rpc_only;
-- L'última condició és la de l'exportació RGPD: el cim de la cadena (base_r33) ha de ser l'embolcall de cx29,
-- amb la clau literal del DTO (REV3-CX2-POST: la subcadena també casa amb public.menu_control_modes_usuaris).
-- Si algú reaplica 20261122230000 (r3244) després d'esta, el seu embolcall passa al cim i menu_control_modes
-- ix de l'exportació: cal reaplicar esta migració (supabase/ordre_desplegament.json, reaplicacio).
begin;
set local lock_timeout = '5s';
set local statement_timeout = '60s';

do $guard$
begin
 if to_regclass('public.towns') is null or to_regclass('public.profiles') is null
  or to_regprocedure('private.es_superadmin()') is null
  or not exists (select 1 from pg_catalog.pg_attribute a where a.attrelid = to_regclass('public.profiles')
   and a.attname = 'baixa_demanada_at' and a.attnum > 0 and not a.attisdropped)
  or (to_regprocedure('private.exporta_les_meues_dades_base_r33()') is null
   and to_regprocedure('private.exporta_les_meues_dades_base_abans_cx29()') is null) then
  raise exception 'SDP-MENU-DEPENDENCIA: calen 2609080000, 2609261500 i 2611070600.' using errcode = '55000';
 end if;
end $guard$;

create or replace function private.menu_control_keys(v jsonb, expected text[]) returns boolean
language plpgsql immutable set search_path='' as $$
declare k text; n integer:=0;
begin
 if jsonb_typeof(v) is distinct from 'object' then return false; end if;
 for k in select jsonb_object_keys(v) loop
  if not k=any(expected) then return false; end if; n:=n+1;
 end loop;
 return n=cardinality(expected);
end $$;

create or replace function private.menu_control_name(v jsonb) returns boolean
language plpgsql immutable set search_path='' as $$
declare s text; n integer; units integer:=0; c integer;
begin
 if jsonb_typeof(v) is distinct from 'string' then return false; end if;
 s:=v#>>'{}'; n:=char_length(s);
 if n=0 or n>64 or s<>normalize(s,NFC)
  or s<>btrim(s,U&'\0009\000a\000b\000c\000d\0020\00a0\1680\2000\2001\2002\2003\2004\2005\2006\2007\2008\2009\200a\2028\2029\202f\205f\3000\feff') then return false; end if;
 for i in 1..n loop
  c:=ascii(substr(s,i,1)); units:=units+case when c>65535 then 2 else 1 end;
  -- Unicode Cf ranges generated from the same JavaScript category used by the pure contract (Unicode 16.0).
  if c<32 or c between 127 and 159 or c in(60,62,8232,8233) or c=173 or c between 1536 and 1541 or c=1564 or c=1757 or c=1807 or c between 2192 and 2193 or c=2274 or c=6158 or c between 8203 and 8207 or c between 8234 and 8238 or c between 8288 and 8292 or c between 8294 and 8303 or c=65279 or c between 65529 and 65531 or c=69821 or c=69837 or c between 78896 and 78911 or c between 113824 and 113827 or c between 119155 and 119162 or c=917505 or c between 917536 and 917631 then return false; end if;
 end loop;
 return units<=64;
end $$;

create or replace function private.menu_control_id(v jsonb) returns boolean
language plpgsql immutable set search_path='' as $$
declare s text;
begin
 if jsonb_typeof(v) is distinct from 'string' then return false; end if;
 s:=v#>>'{}';
 return char_length(s) between 1 and 48 and s~'^[a-z0-9][a-z0-9-]{0,47}$';
end $$;

create or replace function private.menu_control_mode_valid(v jsonb, canonical boolean default false) returns boolean
language plpgsql immutable set search_path='' as $$
declare allowed constant text[]:=array['xat','mur','mercat','pobles','notes','calendari','multimedia','dispositius','disseny','wikidepoble','projecte','constitucio','ia','roadmap'];
 seen text[]:='{}'; groups text[]:='{}'; e jsonb; g jsonb; label text; section text; notes_in_system boolean:=false;
begin
 if canonical is null or not private.menu_control_keys(v,array['id','nom','principals','grups','ocultes'])
  or not private.menu_control_id(v->'id') or not private.menu_control_name(v->'nom') then return false; end if;
 if canonical then
  if v->>'id'<>'soc-de-poble' or v->>'nom'<>'Mode Sóc de Poble' then return false; end if;
 elsif v->>'id'='soc-de-poble' then return false;
 end if;
 if jsonb_typeof(v->'principals') is distinct from 'array' or jsonb_typeof(v->'grups') is distinct from 'array'
  or jsonb_typeof(v->'ocultes') is distinct from 'array' then return false; end if;
 if jsonb_array_length(v->'principals')>14 or jsonb_array_length(v->'grups')>3 or jsonb_array_length(v->'ocultes')>14
  or (canonical and jsonb_array_length(v->'principals')<>4) then return false; end if;
 for e in select value from jsonb_array_elements(v->'principals') loop
  if jsonb_typeof(e) is distinct from 'string' then return false; end if;
  section:=e#>>'{}'; if not section=any(allowed) or section=any(seen) then return false; end if; seen:=array_append(seen,section);
 end loop;
 for g in select value from jsonb_array_elements(v->'grups') loop
  if not private.menu_control_keys(g,array['id','entrades']) or jsonb_typeof(g->'id') is distinct from 'string'
   or jsonb_typeof(g->'entrades') is distinct from 'array' then return false; end if;
  label:=g->>'id';
  if label not in('sistema','personal','eines') or label=any(groups) or jsonb_array_length(g->'entrades')>14 then return false; end if;
  groups:=array_append(groups,label);
  for e in select value from jsonb_array_elements(g->'entrades') loop
   if jsonb_typeof(e) is distinct from 'string' then return false; end if;
   section:=e#>>'{}'; if not section=any(allowed) or section=any(seen) then return false; end if;
   seen:=array_append(seen,section); if label='sistema' and section='notes' then notes_in_system:=true; end if;
  end loop;
 end loop;
 for e in select value from jsonb_array_elements(v->'ocultes') loop
  if jsonb_typeof(e) is distinct from 'string' then return false; end if;
  section:=e#>>'{}'; if not section=any(allowed) or section=any(seen) then return false; end if; seen:=array_append(seen,section);
 end loop;
 return cardinality(seen)=14 and (not canonical or notes_in_system) and octet_length(v::text)<=8192;
end $$;

create or replace function private.menu_control_state_valid(v jsonb) returns boolean
language plpgsql immutable set search_path='' as $$
declare m jsonb; ids text[]:='{}'; active text;
begin
 if not private.menu_control_keys(v,array['modes','actiuId']) or jsonb_typeof(v->'modes') is distinct from 'array' then return false; end if;
 if jsonb_array_length(v->'modes')>12 or octet_length(v::text)>65536 then return false; end if;
 for m in select value from jsonb_array_elements(v->'modes') loop
  if not private.menu_control_mode_valid(m,false) or m->>'id'=any(ids) then return false; end if;
  ids:=array_append(ids,m->>'id');
 end loop;
 if v->'actiuId'='null'::jsonb then return true; end if;
 if jsonb_typeof(v->'actiuId') is distinct from 'string' then return false; end if;
 active:=v->>'actiuId'; return active=any(ids);
end $$;

create or replace function private.menu_control_default() returns jsonb
language sql immutable set search_path='' as $$
 select '{"id":"soc-de-poble","nom":"Mode Sóc de Poble","principals":["xat","mur","mercat","pobles"],"grups":[{"id":"sistema","entrades":["notes","calendari","multimedia","dispositius","disseny","wikidepoble","projecte","constitucio","ia","roadmap"]}],"ocultes":[]}'::jsonb
$$;

create table if not exists public.menu_control_modes_canonics(
 tenant_id uuid primary key references public.towns(id) on delete cascade,
 id text not null default 'soc-de-poble' check(id='soc-de-poble'),
 mode jsonb not null check(private.menu_control_mode_valid(mode,true)),
 versio bigint not null check(versio between 1 and 9007199254740990),
 updated_by uuid references auth.users(id) on delete set null,
 updated_at timestamptz not null default now()
);
create table if not exists public.menu_control_modes_usuaris(
 user_id uuid not null references auth.users(id) on delete cascade,
 tenant_id uuid not null references public.towns(id) on delete cascade,
 estat jsonb not null check(private.menu_control_state_valid(estat)),
 versio bigint not null check(versio between 1 and 9007199254740990),
 updated_at timestamptz not null default now(),
 primary key(user_id,tenant_id)
);
create index if not exists idx_menu_control_modes_canonics_updated_by
 on public.menu_control_modes_canonics(updated_by) where updated_by is not null;
create index if not exists idx_menu_control_modes_usuaris_tenant_id
 on public.menu_control_modes_usuaris(tenant_id);
alter table public.menu_control_modes_canonics enable row level security;
alter table public.menu_control_modes_usuaris enable row level security;
drop policy if exists menu_control_canonical_read on public.menu_control_modes_canonics;
drop policy if exists menu_control_canonical_write on public.menu_control_modes_canonics;
drop policy if exists menu_control_personal_own on public.menu_control_modes_usuaris;
revoke all on public.menu_control_modes_canonics,public.menu_control_modes_usuaris from public,anon,authenticated,service_role;

create or replace function public.menu_control_read(p_tenant_id uuid) returns jsonb
language plpgsql stable security definer set search_path='' as $$
declare canonic jsonb; personal jsonb; who uuid:=(select auth.uid());
begin
 if p_tenant_id is null or not exists(select 1 from public.towns where id=p_tenant_id) then raise exception 'MENU_SCOPE' using errcode='22023'; end if;
 select jsonb_build_object('versio',c.versio,'mode',c.mode) into canonic from public.menu_control_modes_canonics c where c.tenant_id=p_tenant_id;
 canonic:=coalesce(canonic,jsonb_build_object('versio',0,'mode',private.menu_control_default()));
 if who is not null then
  select jsonb_build_object('versio',p.versio,'estat',p.estat) into personal from public.menu_control_modes_usuaris p where p.user_id=who and p.tenant_id=p_tenant_id;
  personal:=coalesce(personal,'{"versio":0,"estat":{"modes":[],"actiuId":null}}'::jsonb);
 end if;
 return jsonb_build_object('canonic',canonic,'personal',personal);
end $$;

create or replace function public.menu_control_save_canonical(p_tenant_id uuid,p_mode jsonb,p_expected_version bigint) returns jsonb
language plpgsql volatile security definer set search_path='' as $$
declare actual bigint; who uuid:=(select auth.uid());
begin
 if who is null or not exists(select 1 from auth.users u where u.id=who)
  or exists(select 1 from public.profiles pr where pr.id=who and pr.baixa_demanada_at is not null)
  or not coalesce((select private.es_superadmin()),false) or not coalesce((select auth.jwt()->>'aal')='aal2',false) then
  raise exception 'MENU_SUPERADMIN' using errcode='42501';
 end if;
 if p_tenant_id is null or not exists(select 1 from public.towns where id=p_tenant_id) then raise exception 'MENU_SCOPE' using errcode='22023'; end if;
 if not private.menu_control_mode_valid(p_mode,true) or p_expected_version is null or p_expected_version<0 or p_expected_version>=9007199254740990 then raise exception 'MENU_SCHEMA' using errcode='22023'; end if;
 perform pg_advisory_xact_lock(hashtextextended('menu-control:canonical:'||p_tenant_id::text,0));
 select versio into actual from public.menu_control_modes_canonics where tenant_id=p_tenant_id for update;
 if coalesce(actual,0)<>p_expected_version then raise exception 'MENU_VERSION' using errcode='PT409'; end if;
 insert into public.menu_control_modes_canonics(tenant_id,id,mode,versio,updated_by) values(p_tenant_id,'soc-de-poble',p_mode,p_expected_version+1,who)
 on conflict(tenant_id) do update set mode=excluded.mode,versio=excluded.versio,updated_by=excluded.updated_by,updated_at=now();
 return (public.menu_control_read(p_tenant_id))->'canonic';
end $$;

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

revoke all on function private.menu_control_keys(jsonb,text[]),private.menu_control_name(jsonb),private.menu_control_id(jsonb),private.menu_control_mode_valid(jsonb,boolean),private.menu_control_state_valid(jsonb),private.menu_control_default() from public,anon,authenticated,service_role;
revoke all on function public.menu_control_read(uuid),public.menu_control_save_canonical(uuid,jsonb,bigint),public.menu_control_save_personal(uuid,jsonb,bigint),public.menu_control_reset(uuid,bigint) from public,anon,authenticated,service_role;
grant execute on function public.menu_control_read(uuid) to anon,authenticated;
grant execute on function public.menu_control_save_canonical(uuid,jsonb,bigint),public.menu_control_save_personal(uuid,jsonb,bigint),public.menu_control_reset(uuid,bigint) to authenticated;

-- Exportació RGPD (art. 15 / 20) · Embolcall idempotent sobre private.exporta_les_meues_dades_base_r33()
-- calcant el patró canònic de 2611070600 i 20261122230000 sense modificar public.exporta_les_meues_dades().
do $base$
begin
  if to_regprocedure('private.exporta_les_meues_dades_base_abans_cx29()') is null then
    if to_regprocedure('private.exporta_les_meues_dades_base_r33()') is null then
      raise exception 'SDP-CX29-000: falta la base privada de l''exportació (2611070600); no s''ha canviat res.' using errcode='55000';
    end if;
    alter function private.exporta_les_meues_dades_base_r33() rename to exporta_les_meues_dades_base_abans_cx29;
  elsif to_regprocedure('private.exporta_les_meues_dades_base_r33()') is not null then
    alter function private.exporta_les_meues_dades_base_r33() rename to exporta_les_meues_dades_embolcall_cx29;
  end if;
end $base$;
create or replace function private.exporta_les_meues_dades_embolcall_cx29()
returns jsonb language plpgsql stable security definer set search_path='' as $f$
declare actor uuid:=auth.uid(); base jsonb;
begin
  if actor is null then raise exception 'SDP-EXPORT-000: cal la sessió iniciada.' using errcode='42501'; end if;
  base:=private.exporta_les_meues_dades_base_abans_cx29();
  if jsonb_typeof(base) is distinct from 'object' or base->>'format' is distinct from 'socdepoble.exportacio.v1' then
    raise exception 'SDP-CX29-EXPORT-002: format d''exportació inesperat.';
  end if;
  return base||jsonb_build_object('menu_control_modes',(select coalesce(jsonb_agg(jsonb_build_object(
    'tenant_id',m.tenant_id,'estat',m.estat,'versio',m.versio,'updated_at',m.updated_at
  ) order by m.updated_at,m.tenant_id),'[]'::jsonb)
    from public.menu_control_modes_usuaris m where m.user_id=actor));
end $f$;
revoke all on function private.exporta_les_meues_dades_embolcall_cx29() from public,anon,authenticated,service_role;
do $nom$
begin
  alter function private.exporta_les_meues_dades_embolcall_cx29() rename to exporta_les_meues_dades_base_r33;
end $nom$;
revoke all on function private.exporta_les_meues_dades_base_abans_cx29() from public,anon,authenticated,service_role;
revoke all on function private.exporta_les_meues_dades_base_r33() from public,anon,authenticated,service_role;
-- Postcondició (Costura final v1.2.29): l'exportació RGPD porta menu_control_modes, o res no es comet.
-- REV3-CX2-POST: es busca la clau literal del DTO ('menu_control_modes' i la coma del jsonb_build_object), no la
-- subcadena, que també és dins del nom de la taula public.menu_control_modes_usuaris.
do $post$
begin
  if coalesce((select p.prosrc from pg_catalog.pg_proc p
      where p.oid = to_regprocedure('private.exporta_les_meues_dades_base_r33()')),'') !~ '''menu_control_modes''\s*,' then
    raise exception 'SDP-CX29-EXPORT-003: l''exportació RGPD no porta menu_control_modes; no s''ha canviat res.' using errcode='55000';
  end if;
end $post$;

notify pgrst,'reload schema';
commit;
