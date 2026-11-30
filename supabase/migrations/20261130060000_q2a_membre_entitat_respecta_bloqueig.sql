-- v1.2.29 · Kit M8 Subkit 2 v2 (Q2 Graó A · Respecte de bloquejos en l'alta nova de persona membre d'entitat).
-- NO aplicada: l'aplica el Mestre, mai un agent. Transaccional i idempotent.
-- Depén de: 2610201500 (public.bloquejos), 2610311500 (public.desa_membre_organitzacio) i
-- 2611032100 (private.connexions_bloqueig i public.inclou_persona_en_entitat).
-- Conserva signatura, OID, propietari, SECURITY DEFINER, search_path buit i la branca d'organitzacions intacta.
-- Permisos: les mateixes sentències que 2610311500 (revoke all from public, anon; grant execute to
-- authenticated). service_role no es toca, com la convenció R32.14 (Llei 0): conserva l'EXECUTE que li haja
-- donat Supabase per defecte, i ni el preflight ni la postcondició no el comparen. L'únic canvi d'esta
-- migració és el cos de la funció (la comprovació SDP-ORGMEM-009 en l'alta nova de persona).
-- Límit declarat (TOCTOU): un INSERT a public.bloquejos concurrent amb l'alta no pren el pany sdp-orgmem;
-- un bloqueig confirmat just durant l'alta pot arribar tard. Les altes posteriors ja el respecten.
-- Límit declarat del graó A (costura final v1.2.29, esmena SQL-Q2A-01 de la revisió hostil de 261130):
-- private.connexions_bloqueig('persona', P, 'entitat', O) cobrix P -> O i qualsevol admin o owner d'O -> P, i
-- l'exists cobrix P <-> qui fa l'alta; NO cobrix P -> una altra coadministradora X d'O. Si P ha bloquejat X (i no
-- qui fa l'alta), una altra admin pot afegir P i X, com a admin, la veu i en gestiona el rol. Cobrir P -> qualsevol
-- admin o owner d'O és el graó següent, decisió del Mestre. I SDP-ORGMEM-009 revela a qui fa l'alta que hi ha algun
-- bloqueig en joc (no de qui ni en quin sentit): el missatge és neutral, però el codi diferent ja és un senyal.
-- Correcció Q2 Graó A v2 (Q2a-B1 + Q2a-B2 + Q2a-N1): quan v_tipus = 'persona' i és una alta nova
-- (v_actual is null, després del FOR UPDATE sota pany sdp-orgmem), rebutja amb SQLSTATE 42501 i codi dedicat
-- SDP-ORGMEM-009 (missatge neutral, que no diu de qui és el bloqueig, i sense reutilitzar SDP-ORGMEM-007 d'entitats)
-- si private.connexions_bloqueig('persona', p_membre_id, 'entitat', p_organization_id) és cert o si hi ha un
-- bloqueig unilateral o mutu a public.bloquejos entre p_membre_id i v_jo. Com que public.inclou_persona_en_entitat
-- delega a public.desa_membre_organitzacio, totes dues RPC queden protegides d'un sol colp sense trencar l'alta
-- directa FEDI-22 quan no hi ha bloqueig, ni els membres ja existents, ni els canvis de rol ni la baixa pròpia.
-- Prova: tests/connexions-publiques-postgres.test.mjs i tests/migracio-membres-organitzacio.test.mjs.
-- Abans (lectura):
-- select p.proname, char_length(p.prosrc) as llargaria, position('connexions_bloqueig' in p.prosrc) > 0 as ja_te_q2a from pg_catalog.pg_proc p where p.oid = to_regprocedure('public.desa_membre_organitzacio(uuid,uuid,text,text)');
-- Verificació posterior (lectura):
-- select p.prosecdef and p.provolatile = 'v' and position('SDP-ORGMEM-009' in p.prosrc) > 0 as q2a_bloqueig_aplicat from pg_catalog.pg_proc p where p.oid = to_regprocedure('public.desa_membre_organitzacio(uuid,uuid,text,text)');

begin;
set local lock_timeout = '5s';
set local statement_timeout = '60s';

do $q2a_preflight$
declare
  f pg_catalog.pg_proc%rowtype;
  body_hash pg_catalog.text;
begin
  if (
    select x.schema_name
    from pg_catalog.unnest(pg_catalog.current_schemas(true)) with ordinality as x(schema_name, ordinal)
    where x.schema_name is distinct from (
      select n.nspname from pg_catalog.pg_namespace n where n.oid = pg_catalog.pg_my_temp_schema()
    )
    order by x.ordinal
    limit 1
  ) is distinct from 'pg_catalog' then
    raise exception 'SDP-Q2A-CALLER-SCHEMA: pg_catalog ha d''anar primer al search_path.' using errcode = '55000';
  end if;

  if pg_catalog.to_regclass('public.organizations') is null
    or pg_catalog.to_regclass('public.organization_memberships') is null
    or pg_catalog.to_regclass('public.profiles') is null
    or pg_catalog.to_regclass('public.town_memberships') is null
    or pg_catalog.to_regclass('public.bloquejos') is null
    or pg_catalog.to_regprocedure('private.can_manage_organization(uuid)') is null
    or pg_catalog.to_regprocedure('private.connexions_bloqueig(text,uuid,text,uuid)') is null
    or pg_catalog.to_regprocedure('public.membres_organitzacio(uuid)') is null then
    raise exception 'SDP-Q2A-DEPENDENCIA: falten taules d''organitzacions, public.bloquejos o private.connexions_bloqueig.'
      using errcode = '55000';
  end if;

  select p.* into f from pg_catalog.pg_proc p
   where p.oid = to_regprocedure('public.desa_membre_organitzacio(uuid,uuid,text,text)');
  if not found
    or not f.prosecdef
    or f.provolatile <> 'v'
    or f.prolang <> (select oid from pg_catalog.pg_language where lanname = 'plpgsql')
    or f.proconfig is distinct from array['search_path=""']::pg_catalog.text[]
    or f.proowner is distinct from (select relowner from pg_catalog.pg_class where oid = pg_catalog.to_regclass('public.organization_memberships'))
    or pg_catalog.has_function_privilege('anon', f.oid, 'EXECUTE')
    or not pg_catalog.has_function_privilege('authenticated', f.oid, 'EXECUTE')
    or exists (
      select 1
      from pg_catalog.aclexplode(coalesce(f.proacl, pg_catalog.acldefault('f', f.proowner))) a
      where (a.grantee not in (f.proowner, pg_catalog.to_regrole('authenticated'))
             and a.grantee is distinct from pg_catalog.to_regrole('service_role'))
         or a.privilege_type <> 'EXECUTE'
    ) then
    raise exception 'SDP-Q2A-IDENTITAT-DESCONEGUDA: identitat o ACL inesperades a public.desa_membre_organitzacio.'
      using errcode = '55000';
  end if;

  body_hash := pg_catalog.encode(pg_catalog.sha256(pg_catalog.convert_to(f.prosrc, 'UTF8')), 'hex');
  if body_hash not in (
    'bdea2ed55fa22f44e07598f153eb1f20b8a6f630dfd044b2e2ff538abecbc6bc',
    'a8752a943267da4558e542896de4ead1a245dfb33a37ebe66bc9730140c955cb'
  ) then
    raise exception 'SDP-Q2A-FONT-DESCONEGUDA: prosrc desconegut a public.desa_membre_organitzacio (%).', body_hash
      using errcode = '55000';
  end if;
end;
$q2a_preflight$;

create or replace function public.desa_membre_organitzacio(
  p_organization_id uuid,
  p_membre_id uuid,
  p_tipus text,
  p_role text default 'member'
)
returns table (tipus text, membre_id uuid, nom text, avatar_url text, role text, created_at timestamptz)
language plpgsql
volatile
security definer
set search_path = ''
as $$
#variable_conflict use_column
declare
  v_jo      uuid := (select auth.uid());
  v_tipus   text := pg_catalog.lower(pg_catalog.btrim(coalesce(p_tipus, '')));
  v_role    text := pg_catalog.lower(pg_catalog.btrim(coalesce(nullif(pg_catalog.btrim(p_role), ''), 'member')));
  v_tenant  uuid;
  v_meu     text;
  v_actual  text;
  v_n       integer := 0;
begin
  if v_jo is null then
    raise exception 'SDP-ORGMEM-000: cal la sessió iniciada.' using errcode = '42501';
  end if;
  if p_organization_id is not null then
    perform pg_catalog.pg_advisory_xact_lock(pg_catalog.hashtextextended('sdp-orgowner:' || p_organization_id::pg_catalog.text, 0));
  end if;
  if p_membre_id is null
    or v_tipus not in ('persona', 'organitzacio')
    or v_role not in ('member', 'admin')
    or (v_tipus = 'organitzacio' and v_role <> 'member') then
    raise exception 'SDP-ORGMEM-001: el tipus de membre o el rol no és vàlid.' using errcode = '22023';
  end if;
  if p_organization_id is null or not private.can_manage_organization(p_organization_id) then
    raise exception 'SDP-ORGMEM-002: només qui administra l''organització en gestiona els membres.' using errcode = '42501';
  end if;
  select o.tenant_id into v_tenant from public.organizations o where o.id = p_organization_id;
  select m.role into v_meu from public.organization_memberships m
   where m.organization_id = p_organization_id and m.user_id = v_jo;

  if v_tipus = 'persona' then
    if p_membre_id = v_jo then
      raise exception 'SDP-ORGMEM-004: no pots canviar el teu propi rol.' using errcode = '42501';
    end if;
    if not exists (
      select 1
      from public.profiles pr
      join public.town_memberships tm on tm.user_id = pr.id and tm.town_id = v_tenant
      where pr.id = p_membre_id and pr.baixa_demanada_at is null
    ) then
      raise exception 'SDP-ORGMEM-003: la persona no és del poble de l''organització o ha demanat la baixa.' using errcode = '22023';
    end if;
    -- C11-03 · Una crida darrere l'altra per a cada parell: la fila absent no es pot bloquejar.
    perform pg_catalog.pg_advisory_xact_lock(pg_catalog.hashtextextended('sdp-orgmem:' || p_organization_id::pg_catalog.text || ':' || p_membre_id::pg_catalog.text, 0));
    select m.role into v_actual from public.organization_memberships m
     where m.organization_id = p_organization_id and m.user_id = p_membre_id
     for update;
    -- Q2 Graó A v2 (Q2a-B2 + Q2a-N1) · En l'alta nova (v_actual is null), un bloqueig d'entitat o personal
    -- refusa amb SQLSTATE 42501 i codi dedicat SDP-ORGMEM-009 amb missatge neutral (sense filtrar l'existència
    -- de bloquejos privats amb co-administradors ni trepitjar SDP-ORGMEM-007 d'organitzacions).
    if v_actual is null and (
      private.connexions_bloqueig('persona', p_membre_id, 'entitat', p_organization_id)
      or exists (
        select 1 from public.bloquejos b
        where (b.bloquejador = p_membre_id and b.bloquejat_persona = v_jo)
           or (b.bloquejador = v_jo and b.bloquejat_persona = p_membre_id)
      )
    ) then
      raise exception 'SDP-ORGMEM-009: no es pot afegir esta persona a l''organització.' using errcode = '42501';
    end if;
    if v_actual = 'owner' then
      raise exception 'SDP-ORGMEM-005: la propietària no es canvia ni es lleva.' using errcode = '42501';
    end if;
    if v_actual is distinct from v_role then
      if (v_role = 'admin' or v_actual = 'admin') and v_meu is distinct from 'owner' then
        raise exception 'SDP-ORGMEM-006: només la propietària nomena, degrada o lleva administradores.' using errcode = '42501';
      end if;
      -- C11-03 · Defensa en profunditat: mai sobre una owner, ni sobre o cap a admin si no ho fa la propietària.
      insert into public.organization_memberships as actual (organization_id, tenant_id, user_id, role)
      values (p_organization_id, v_tenant, p_membre_id, v_role)
      on conflict (organization_id, user_id) do update set role = excluded.role
      where actual.role <> 'owner'
        and (v_meu = 'owner' or (actual.role <> 'admin' and excluded.role <> 'admin'));
      get diagnostics v_n = row_count;
      if v_n = 0 then
        raise exception 'SDP-ORGMEM-006: només la propietària nomena, degrada o lleva administradores.' using errcode = '42501';
      end if;
    end if;
  else
    if p_membre_id = p_organization_id or not exists (
      select 1 from public.organizations o where o.id = p_membre_id and o.tenant_id = v_tenant
    ) then
      raise exception 'SDP-ORGMEM-007: una organització no pot ser membre d''ella mateixa ni d''una d''un altre poble.' using errcode = '22023';
    end if;
    if not private.can_manage_organization(p_membre_id) then
      raise exception 'SDP-ORGMEM-008: per a afegir una organització com a membre, cal que també l''administres.' using errcode = '42501';
    end if;
    insert into public.organization_member_organizations (organization_id, member_organization_id, tenant_id, created_by)
    values (p_organization_id, p_membre_id, v_tenant, v_jo)
    on conflict (organization_id, member_organization_id) do nothing;
  end if;

  return query
  select d.tipus, d.membre_id, d.nom, d.avatar_url, d.role, d.created_at
  from public.membres_organitzacio(p_organization_id) d
  where d.tipus = v_tipus and d.membre_id = p_membre_id;
end;
$$;
revoke all on function public.desa_membre_organitzacio(uuid, uuid, text, text) from public, anon;
grant execute on function public.desa_membre_organitzacio(uuid, uuid, text, text) to authenticated;

do $q2a_postflight$
declare
  g pg_catalog.pg_proc%rowtype;
begin
  select p.* into g from pg_catalog.pg_proc p
   where p.oid = to_regprocedure('public.desa_membre_organitzacio(uuid,uuid,text,text)');
  if not found
    or not g.prosecdef
    or g.provolatile <> 'v'
    or g.proconfig is distinct from array['search_path=""']::pg_catalog.text[]
    or g.proowner is distinct from (select relowner from pg_catalog.pg_class where oid = pg_catalog.to_regclass('public.organization_memberships'))
    or pg_catalog.has_function_privilege('anon', g.oid, 'EXECUTE')
    or not pg_catalog.has_function_privilege('authenticated', g.oid, 'EXECUTE')
    or exists (
      select 1
      from pg_catalog.aclexplode(coalesce(g.proacl, pg_catalog.acldefault('f', g.proowner))) a
      where (a.grantee not in (g.proowner, pg_catalog.to_regrole('authenticated'))
             and a.grantee is distinct from pg_catalog.to_regrole('service_role'))
         or a.privilege_type <> 'EXECUTE'
    )
    or pg_catalog.encode(pg_catalog.sha256(pg_catalog.convert_to(g.prosrc, 'UTF8')), 'hex') <> 'a8752a943267da4558e542896de4ead1a245dfb33a37ebe66bc9730140c955cb' then
    raise exception 'SDP-Q2A-POSTCONDICIO: postimatge o ACL inesperades a public.desa_membre_organitzacio.'
      using errcode = '55000';
  end if;
end;
$q2a_postflight$;

notify pgrst, 'reload schema';
commit;
