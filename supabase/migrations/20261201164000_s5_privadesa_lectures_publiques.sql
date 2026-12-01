-- S5-2 / B7-D09. Públic llegible sense login; metadades internes només per autorització específica.
-- Depén de: 2611122200, 20261113060000 i 20261114000100. Candidat local, cap afirmació d'aplicació remota.
-- Conserva les RPC públiques, els seus filtres i la denúncia LSSI anònima.
begin;
set local lock_timeout='5s';
set local statement_timeout='60s';
do $s5_guard$
declare v record; p record;
begin
 for v in select * from (values
  ('private.mur_fila_membre(public.section_submissions)','cd035b40ba6859b2f76feddcb7c53f03deea07653d521edfeff14d6ffb5fc17e','bfcccd5e147c2ad2ba6708dad2b56ced706db626b91bb150d7f5611902b433ff',false),
  ('public.perfil_public(uuid)','8dbe8e657bc5583bfa7cd0891ad5c35501a70c1481469c9732176645f933eaef','03407ed0459fd6e6a6a5518e592ab2b6ceafdf4b96203721cb925a64cd6adbef',true)
 ) x(signature,old_hash,new_hash,secdef) loop
  select * into p from pg_catalog.pg_proc where oid=pg_catalog.to_regprocedure(v.signature);
  if p.oid is null or p.prosecdef<>v.secdef or p.proowner<>current_user::regrole
   or p.proconfig is distinct from array['search_path=""']::text[]
   or pg_catalog.encode(pg_catalog.sha256(pg_catalog.convert_to(p.prosrc,'UTF8')),'hex') not in (v.old_hash,v.new_hash) then
   raise exception using errcode='55000',message='SDP-S5-DRIFT: revisa la preimatge i els permisos abans d’aplicar.';
  end if;
 end loop;
 if to_regprocedure('private.mur_pot_llegir_interns(uuid,uuid,uuid)') is not null and exists(
  select 1 from pg_proc where oid=to_regprocedure('private.mur_pot_llegir_interns(uuid,uuid,uuid)')
   and (encode(sha256(convert_to(prosrc,'UTF8')),'hex')<>'78b1b30866d3797fee7889f9f1752b5068d8bae13d31f2663a0f05b64a538d8d' or not prosecdef
    or proconfig is distinct from array['search_path=""']::text[] or proowner<>current_user::regrole)) then
  raise exception using errcode='55000',message='SDP-S5-DRIFT: autorització interna divergent.';
 end if;
end;
$s5_guard$;

create or replace function private.mur_pot_llegir_interns(p_owner uuid,p_org uuid,p_tenant uuid)
returns boolean language sql stable security definer set search_path='' as $s5_auth$
 select auth.uid() is not null and private.copub_compte_actiu(auth.uid())
  and (p_owner=auth.uid() or (p_org is not null and public.pot_signar_com_organitzacio(p_org,p_tenant)));
$s5_auth$;
revoke all on function private.mur_pot_llegir_interns(uuid,uuid,uuid) from public,anon,authenticated,service_role;
grant execute on function private.mur_pot_llegir_interns(uuid,uuid,uuid) to authenticated;

-- This restrictive policy composes with existing membership/active/deleted policies; no old guard is removed.
drop policy if exists "s5 lectura interna autoritzada" on public.section_submissions;
create policy "s5 lectura interna autoritzada" on public.section_submissions as restrictive for select to authenticated
 using(private.mur_pot_llegir_interns(owner_user_id,author_org_id,tenant_id));

create or replace function private.mur_fila_membre(p_fila public.section_submissions)
returns jsonb language plpgsql stable set search_path='' as $s5_row$
declare c record;
begin
 if private.mur_pot_llegir_interns(p_fila.owner_user_id,p_fila.author_org_id,p_fila.tenant_id) then
  return to_jsonb(p_fila)||jsonb_build_object('payload',private.mur_payload_membres(p_fila.payload));
 end if;
 select * into c from private.mur_cataleg_public(p_fila.payload);
 -- Closed projection: nested/case variants of EXIF/contact/internal fields never enter this object.
 return jsonb_build_object('_s5_public',true,'id',p_fila.id,'tenant_id',p_fila.tenant_id,'section_id',p_fila.section_id,
  'title',private.mur_titol_anon(p_fila.title,p_fila.payload),
  'description',private.mur_text_public(case when p_fila.payload->>'type'='compartit' then '' else p_fila.description end),
  'public_content',private.mur_text_public(case when p_fila.payload->>'type'='compartit' then ''
   when jsonb_typeof(p_fila.payload->'content')='string' then p_fila.payload->>'content' else '' end),
  'created_at',p_fila.created_at,'updated_at',p_fila.updated_at,
  'catalog_font',c.catalog_font,'catalog_id',c.catalog_id,'catalog_destins',c.catalog_destins,'destinacio_workspace',c.destinacio_workspace);
end;
$s5_row$;
revoke all on function private.mur_fila_membre(public.section_submissions) from public,anon,authenticated,service_role;

-- Existing typed profile RPC: active opt-in public profiles are readable by anon; private profiles remain owner-only.
-- Human public-reading mandate + IDEA-403; q_72179935 is technical contrast, not approval by silence.
create or replace function public.perfil_public(p_id uuid)
returns table (
  id uuid,
  full_name text,
  avatar_url text,
  town_name text,
  hero_url text,
  lema text,
  bio text,
  presentacio_html text,
  copyright text,
  icon text,
  is_public boolean,
  created_at timestamptz,
  updated_at timestamptz,
  usuari text,
  hero_video_url text
)
language plpgsql stable security definer set search_path = ''
as $$
#variable_conflict use_column
declare v_jo uuid := case when (select auth.role())='authenticated' then (select auth.uid()) else null end;
begin
  return query
  select p.id, p.full_name, p.avatar_url, p.town_name,
    case when d.sencera then p.hero_url end,
    case when d.sencera then p.lema end,
    case when d.sencera then p.bio end,
    case when d.sencera then p.presentacio_html end,
    case when d.sencera then p.copyright end,
    case when d.sencera then p.icon end,
    case when d.sencera then coalesce(p.is_public, false) else false end,
    case when d.sencera then p.created_at end,
    case when d.sencera then p.updated_at end,
    case when d.sencera then p.username end,
    case when d.sencera then p.hero_video_url end
  from public.profiles p
  cross join lateral (select (p.id = v_jo or coalesce(p.is_public, false)) as sencera) d
  where p.id = p_id
    and p.baixa_demanada_at is null
    and private.copub_compte_actiu(p.id)
    and d.sencera;
end;
$$;
revoke execute on function public.perfil_public(uuid) from public;
grant execute on function public.perfil_public(uuid) to anon, authenticated;

-- Search is not authorization to discover every private profile in the town.
-- Existing participant context (the original fil_id query) still reveals the peer name.
do $s5_directory_guard$
begin
 if not exists(select 1 from pg_proc where oid=to_regprocedure('public.membres_del_poble(uuid,text,integer)')
  and prosecdef and proowner=current_user::regrole and proconfig=array['search_path=""']::text[]
  and encode(sha256(convert_to(prosrc,'UTF8')),'hex') in ('1d4c74e575385dd72f2c73ffc3d00e8726e9a79668699bf21a0e0d9bc26ce938','ecf702ffb0ca153d7e749413e39a6c24b0f645559328cf3edc2bc94643eae228')) then
  raise exception using errcode='55000',message='SDP-S5-DRIFT: cerca de persones divergent.';
 end if;
end;
$s5_directory_guard$;
create or replace function public.membres_del_poble(p_tenant_id uuid, p_cerca text default null, p_limit integer default 100)
returns table (usuari_id uuid, nom text, fil_id uuid, tipus text, avatar_url text)
language plpgsql stable security definer set search_path = ''
as $$
#variable_conflict use_column
declare v_jo uuid := (select auth.uid());
begin
  if v_jo is null then
    raise exception 'SDP-XAT-001: cal la sessió iniciada.' using errcode = '42501';
  end if;
  if not private.is_town_member(p_tenant_id) then
    raise exception 'SDP-XAT-003: no eres membre d''aquest poble.' using errcode = '42501';
  end if;
  return query
  select d.id, d.nom, d.fil_id, d.tipus, d.avatar_url from (
    select pr.id, coalesce(pr.full_name, 'Veí') as nom, 'persona'::text as tipus, pr.avatar_url,
      (select f.id from public.xat_fils f
       where f.tenant_id = p_tenant_id and f.tipus = 'directe'
         and f.org_id is null and f.interlocutor_id is null
         and (select count(*) from public.xat_participants p where p.fil_id = f.id) = 2
         and private.es_participant(f.id)
         and exists (select 1 from public.xat_participants p where p.fil_id = f.id
           and p.usuari_id = pr.id and p.visible_fins_seq is null)
       order by f.creat_al, f.id limit 1) as fil_id
    from public.town_memberships tm join public.profiles pr on pr.id = tm.user_id
    where tm.town_id = p_tenant_id and pr.id <> v_jo and pr.baixa_demanada_at is null
      and pr.consentiment_rgpd_at is not null
    union all
    select o.id, o.name, 'entitat'::text, o.logo_url,
      (select f.id from public.xat_fils f where f.tenant_id = p_tenant_id
        and f.org_id = o.id and f.interlocutor_id = v_jo and private.es_participant(f.id)
       order by f.creat_al, f.id limit 1)
    from public.organizations o
    where o.tenant_id = p_tenant_id
      and (o.visibility = 'public' or private.is_organization_member(o.id))
      and not private.can_manage_organization(o.id)
  ) d
  where (d.tipus<>'persona' or d.fil_id is not null or exists(
    select 1 from public.profiles visible where visible.id=d.id and visible.is_public is true))
    and (nullif(btrim(p_cerca), '') is null or not exists (select 1 from regexp_split_to_table(private.xat_plega_cerca(btrim(p_cerca)), '\s+') mot
    where strpos(private.xat_plega_cerca(d.nom), mot) = 0))
  order by d.nom, d.id limit greatest(1, least(coalesce(p_limit, 100), 500));
end;
$$;
revoke execute on function public.membres_del_poble(uuid, text, integer) from public, anon;
grant execute on function public.membres_del_poble(uuid, text, integer) to authenticated;

notify pgrst,'reload schema';
commit;
