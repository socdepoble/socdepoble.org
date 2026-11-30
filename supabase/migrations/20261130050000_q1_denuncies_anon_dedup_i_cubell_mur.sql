-- v1.2.29 · Kit M8 Subkit 1 v2 (Q1 · Protecció DoS del canal de denúncies anònimes LSSI, compatible amb R32.15).
-- NO aplicada: l'aplica el Mestre, mai un agent. Transaccional i idempotent.
-- Depén de: 2610201500 (public.denuncies, private.denuncies_abans_insercio), 2611121430 i 2611122200
-- (section_submissions.visibility, private.mur_public_eligible i private.mur_publicacions_revocades),
-- i 20261126234500 (IP no acreditada NULL).
-- Compatible tant amb el cos inicial de 2610201500 (71c11c9a..., catàleg des de zero) com amb el
-- cos de Producció del corrector PF03 c27_6_pf03_quotes_sense_ip_acreditada.sql (f80db270...), i
-- amb el seu propi cos (760c3277...) en reaplicació idempotent.
-- Conserva OID, propietari, ACL, SECURITY DEFINER, search_path buit, el disparador denuncies_abans_insercio
-- i els permisos d'execució de public.denuncia_contingut (anon, authenticated).
-- ACL (costura final v1.2.29, esmena SQL-Q1-03): el preflight exigix la mateixa ACL que el de la c27_6 i que la
-- postcondició, només el propietari (també com a atorgant); un EXECUTE de service_role o de qualsevol altre rol
-- avorta amb 55000 (SDP-Q1-IDENTITAT-DESCONEGUDA). El revoke posterior és, per tant, un no-op defensiu: Q1 no
-- canvia cap ACL.
-- Correcció Q1 v2 (Q1-B1 + Q1-N1):
--   1) Quan v_jo is null, MAI es fa RETURN NULL, com a la c27_6 (evitant SDP-LSSI-NO-RECEIPT 55000 i fugues
--      d'UUID d'expedient alié a public.registra_denuncia_diligent de R32.15): cada denúncia legítima
--      inserix la seua fila i obté el seu propi rebut did. Costura final v1.2.29 (esmena P2): no hi ha cap
--      deduplicació anònima per IP; dos veïns darrere de la mateixa IP o CGNAT no compartixen expedient.
--   2) Tots els límits quan v_jo is null i v_ip is null responen amb 42900: es conserva 10/min i 300/h global,
--      i se separen dos cubells horaris de 50/h: Cubell A (peces públiques vives de section_submissions amb
--      correspondència exacta section_id <-> objecte_tipus, amb un màxim de 5 denúncies/h pendents per peça
--      perquè repetir un mateix post no buide el Cubell A) i Cubell B (50/h per a la resta d'identificadors).
--      Costura final v1.2.29 (esmena P1): el Cubell A compta peces distintes (50 peces/h), no files.
--   3) Costura final v1.2.29 (esmena SQL-Q1-01): un objecte_id amb forma d'UUID es desa en minúscules (la forma
--      canònica de uuid::text) abans de la deduplicació de compte i de tots els sostres. public.denuncia_contingut
--      accepta majúscules i el cast a uuid no les distingix: sense la canonització, les variants de majúscules d'una
--      sola peça passaven com a peces distintes pel sostre de 5 per peça i pel recompte del Cubell A. El sostre per
--      peça i el recompte comparen pg_catalog.lower(d.objecte_id), que cobrix també les files d'abans d'esta versió.
-- Límit declarat: una peça retirada després de la denúncia es classifica en llegir l'estat actual de
-- section_submissions; el sostre anònim global de 300/h continua sent compartit.
-- Límits acceptats (REV3-Q1-SOROLL de la tercera revisió hostil de 261130; és la conseqüència prevista de P1):
--   · Sostre efectiu de les anònimes sense IP acreditada (totes, en Producció): 296 files/h, 49 peces × 5 + 1 = 246
--     al Cubell A més 50 al Cubell B, al límit del global de 300/h. Amb la c27_6 eren 50 files/h: la cua LSSI de
--     moderació pot rebre unes 6 vegades més soroll anònim.
--   · El Cubell A es pot exhaurir tocant 50 peces vives distintes, de qualsevol poble, en poc temps (amb el sostre
--     de 10/min, uns 5 minuts): durant l'hora, una denúncia anònima a una altra peça viva rep 42900.
-- Prova: tests/r3213-pf03-lssi-postgres.test.mjs i tests/r3215-lssi-repetida-postgres.test.mjs.
-- Abans (lectura):
-- select p.proname, char_length(p.prosrc) as llargaria, position('v_mur_comprovat' in p.prosrc) > 0 as ja_te_q1 from pg_catalog.pg_proc p where p.oid = to_regprocedure('private.denuncies_abans_insercio()');
-- Verificació posterior (lectura):
-- select p.prosecdef and p.provolatile = 'v' and position('v_mur_comprovat' in p.prosrc) > 0 and position('count(distinct (d.objecte_tipus, pg_catalog.lower(d.objecte_id)))' in p.prosrc) > 0 and position('new.objecte_id := pg_catalog.lower(new.objecte_id)' in p.prosrc) > 0 as q1_cubell_mur_aplicat from pg_catalog.pg_proc p where p.oid = to_regprocedure('private.denuncies_abans_insercio()');

begin;
set local lock_timeout = '5s';
set local statement_timeout = '60s';

do $q1_preflight$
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
    raise exception 'SDP-Q1-CALLER-SCHEMA: pg_catalog ha d''anar primer al search_path.' using errcode = '55000';
  end if;

  if pg_catalog.to_regclass('public.denuncies') is null
    or pg_catalog.to_regclass('public.section_submissions') is null
    or pg_catalog.to_regclass('private.mur_publicacions_revocades') is null
    or pg_catalog.to_regprocedure('private.mur_public_eligible(jsonb)') is null
    or pg_catalog.to_regprocedure('private.empremta_ip_moderacio()') is null
    or not exists (
      select 1 from pg_catalog.pg_attribute a
      where a.attrelid = pg_catalog.to_regclass('public.section_submissions')
        and a.attname = 'visibility' and a.attnum > 0 and not a.attisdropped
    ) then
    raise exception 'SDP-Q1-DEPENDENCIA: falten public.denuncies, section_submissions.visibility o les peces del Mur de 2611122200.'
      using errcode = '55000';
  end if;

  select p.* into f from pg_catalog.pg_proc p
   where p.oid = pg_catalog.to_regprocedure('private.denuncies_abans_insercio()');
  if not found
    or not f.prosecdef
    or f.provolatile <> 'v'
    or f.prorettype <> 'pg_catalog.trigger'::pg_catalog.regtype
    or f.prolang <> (select oid from pg_catalog.pg_language where lanname = 'plpgsql')
    or f.proconfig is distinct from array['search_path=""']::pg_catalog.text[]
    or f.proowner is distinct from (select relowner from pg_catalog.pg_class where oid = pg_catalog.to_regclass('public.denuncies'))
    or exists (
      select 1
      from pg_catalog.aclexplode(coalesce(f.proacl, pg_catalog.acldefault('f', f.proowner))) a
      where a.grantee <> f.proowner or a.grantor <> f.proowner or a.privilege_type <> 'EXECUTE'
    )
    or not exists (
      select 1 from pg_catalog.pg_trigger t
      where t.tgrelid = pg_catalog.to_regclass('public.denuncies')
        and t.tgname = 'denuncies_abans_insercio'
        and t.tgfoid = f.oid
        and t.tgtype = 7
        and t.tgenabled = 'O'
        and not t.tgisinternal
    ) then
    raise exception 'SDP-Q1-IDENTITAT-DESCONEGUDA: identitat, ACL o disparador inesperats a private.denuncies_abans_insercio().'
      using errcode = '55000';
  end if;

  body_hash := pg_catalog.encode(pg_catalog.sha256(pg_catalog.convert_to(f.prosrc, 'UTF8')), 'hex');
  if body_hash not in (
    '71c11c9a704161e5e1406518cd8ed856cd19c95db4d19a0a54b0db7a68b4a47c',
    'f80db270007deae30707b074f9c98306d7198982894ef287faffc0161881c825',
    '760c3277fba211b45e0e807e3717ab14a814719bf12377d8224c2c12cb9dcf1d'
  ) then
    raise exception 'SDP-Q1-FONT-DESCONEGUDA: prosrc desconegut a private.denuncies_abans_insercio() (%).', body_hash
      using errcode = '55000';
  end if;
end;
$q1_preflight$;

create or replace function private.denuncies_abans_insercio()
returns pg_catalog.trigger
language plpgsql
volatile
security definer
set search_path = ''
as $$
declare
  v_jo            pg_catalog.uuid := (select auth.uid());
  v_ip            pg_catalog.text := private.empremta_ip_moderacio();
  v_n             pg_catalog.int4;
  v_maxim         pg_catalog.int4;
  v_total         pg_catalog.int4;
  v_mur_comprovat pg_catalog.bool;
begin
  new.id := pg_catalog.gen_random_uuid();
  new.denunciant := v_jo;
  new.estat := 'pendent';
  new.creat_al := pg_catalog.now();
  new.revisada_al := null;
  new.ip_hash := v_ip;
  new.detall := nullif(pg_catalog.btrim(new.detall), '');
  -- Costura final v1.2.29 (esmena SQL-Q1-01) · Forma canònica d'un UUID (la de uuid::text), abans de la deduplicació
  -- de compte i de tots els sostres: les variants de majúscules d'una peça són la mateixa peça.
  if new.objecte_id operator(pg_catalog.~*) '^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$' then
    new.objecte_id := pg_catalog.lower(new.objecte_id);
  end if;

  perform pg_catalog.pg_advisory_xact_lock(pg_catalog.hashtextextended('denuncies:' || coalesce(v_jo::pg_catalog.text, v_ip, 'anon'), 0));
  if v_jo is not null and exists (
    select 1 from public.denuncies d
    where d.denunciant = v_jo and d.estat = 'pendent'
      and d.objecte_tipus = new.objecte_tipus and d.objecte_id = new.objecte_id
  ) then
    return null;
  end if;
  -- Q1-B1 · Una denúncia anònima MAI fa RETURN NULL (com la c27_6): dos visitants anònims no són la mateixa
  -- persona, encara que compartisquen IP (CGNAT, mòbil rural), i cadascun ha d'obtindre el seu propi rebut did
  -- a registra_denuncia_diligent sense afegir res a un expedient alié.

  -- Tots els camins d'inserció compartixen els mateixos sostres per minut. Una IP
  -- desconeguda no identifica comptes distints: la galleda NULL és anònima.
  if v_jo is not null and (
    select pg_catalog.count(*) from public.denuncies d
    where d.denunciant = v_jo and d.creat_al > pg_catalog.clock_timestamp() - '1 minute'::pg_catalog.interval
  ) >= 5 then
    raise exception using errcode = '42900', message = 'SDP-LSSI-429';
  end if;
  if v_ip is not null then
    perform pg_catalog.pg_advisory_xact_lock(pg_catalog.hashtextextended('sdp:lssi:ip:' || v_ip, 0));
    if (
      select pg_catalog.count(*) from public.denuncies d
      where d.ip_hash = v_ip and d.creat_al > pg_catalog.clock_timestamp() - '1 minute'::pg_catalog.interval
    ) >= 10 then
      raise exception using errcode = '42900', message = 'SDP-LSSI-429';
    end if;
  elsif v_jo is null then
    perform pg_catalog.pg_advisory_xact_lock(pg_catalog.hashtextextended('sdp:lssi:ip:shared', 0));
    if (
      select pg_catalog.count(*) from public.denuncies d
      where d.denunciant is null and d.ip_hash is null and d.creat_al > pg_catalog.clock_timestamp() - '1 minute'::pg_catalog.interval
    ) >= 10 then
      raise exception using errcode = '42900', message = 'SDP-LSSI-429';
    end if;
  end if;

  if v_jo is not null then
    select pg_catalog.count(*) into v_n from public.denuncies d
     where d.denunciant = v_jo and d.creat_al > pg_catalog.now() - '1 hour'::pg_catalog.interval;
    v_maxim := 20;
  else
    -- Fase D (261020, revisió) · El sostre comú de les anònimes, sota un sol
    -- pany: cap IP nova (ni cap capçalera inventada) no el passa.
    perform pg_catalog.pg_advisory_xact_lock(pg_catalog.hashtextextended('denuncies:anon-global', 0));
    select pg_catalog.count(*) into v_total from public.denuncies d
     where d.denunciant is null and d.creat_al > pg_catalog.now() - '1 hour'::pg_catalog.interval;
    if v_total >= 300 then
      raise exception 'SDP-MOD-429: ara mateix hi ha massa denúncies anònimes. Entra per a denunciar.' using errcode = '42900';
    end if;
    if v_ip is null then
      -- Q1 v2 (Q1-B1 + Q1-N1) · Cubell A (50/h) per a peces públiques i vives de section_submissions
      -- amb correspondència exacta section_id <-> objecte_tipus i sostre de 5 denúncies/h pendents per peça
      -- (evitant que repetir la mateixa peça buide el Cubell A), separat del Cubell B (50/h) d'IDs no verificats.
      v_mur_comprovat := case
        when new.objecte_tipus in ('publicacio', 'producte', 'esdeveniment')
         and new.objecte_id operator(pg_catalog.~*) '^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$'
        then exists (
          select 1 from public.section_submissions s
          where s.id = new.objecte_id::pg_catalog.uuid
            and s.section_id in ('mur', 'mercat', 'events', 'multimedia')
            and (case s.section_id when 'mercat' then 'producte' when 'events' then 'esdeveniment' else 'publicacio' end) = new.objecte_tipus
            and s.visibility = 'public'
            and s.moderation_state = 'visible'
            and s.deleted_at is null
            and private.mur_public_eligible(s.payload)
            and not exists (
              select 1 from private.mur_publicacions_revocades r
              where r.submission_id = s.id
            )
        )
        else false
      end;
      if v_mur_comprovat and (
        select pg_catalog.count(*) from public.denuncies d
        where d.denunciant is null and d.ip_hash is null
          and d.estat = 'pendent'
          and d.objecte_tipus = new.objecte_tipus
          and pg_catalog.lower(d.objecte_id) = new.objecte_id
          and d.creat_al > pg_catalog.now() - '1 hour'::pg_catalog.interval
      ) >= 5 then
        raise exception 'SDP-MOD-429: has enviat massa denúncies en poc de temps.' using errcode = '42900';
      end if;
      -- Costura final v1.2.29 (esmena P1 del Gauntlet) · El Cubell A compta peces distintes, no files: amb el
      -- sostre de 5 per peça, 10 peces × 5 ja no el buiden; cal tocar 50 peces vives distintes (disseny del dossier).
      -- Esmena SQL-Q1-01 · Peces distintes en forma canònica: les variants de majúscules (també les de files d'abans
      -- de la canonització) compten com una sola peça. El Cubell B continua comptant files.
      select case when v_mur_comprovat then pg_catalog.count(distinct (d.objecte_tipus, pg_catalog.lower(d.objecte_id))) else pg_catalog.count(*) end
        into v_n from public.denuncies d
       where d.denunciant is null and d.ip_hash is null
         and d.creat_al > pg_catalog.now() - '1 hour'::pg_catalog.interval
         and (
           case
             when d.objecte_tipus in ('publicacio', 'producte', 'esdeveniment')
              and d.objecte_id operator(pg_catalog.~*) '^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$'
             then exists (
               select 1 from public.section_submissions s
               where s.id = d.objecte_id::pg_catalog.uuid
                 and s.section_id in ('mur', 'mercat', 'events', 'multimedia')
                 and (case s.section_id when 'mercat' then 'producte' when 'events' then 'esdeveniment' else 'publicacio' end) = d.objecte_tipus
                 and s.visibility = 'public'
                 and s.moderation_state = 'visible'
                 and s.deleted_at is null
                 and private.mur_public_eligible(s.payload)
                 and not exists (
                   select 1 from private.mur_publicacions_revocades r
                   where r.submission_id = s.id
                 )
             )
             else false
           end
         ) = v_mur_comprovat;
      v_maxim := 50;
    else
      select pg_catalog.count(*) into v_n from public.denuncies d
       where d.denunciant is null and d.ip_hash = v_ip
         and d.creat_al > pg_catalog.now() - '1 hour'::pg_catalog.interval;
      v_maxim := 10;
    end if;
  end if;
  if v_n >= v_maxim then
    raise exception 'SDP-MOD-429: has enviat massa denúncies en poc de temps.' using errcode = '42900';
  end if;
  return new;
end;
$$;
revoke all on function private.denuncies_abans_insercio() from public, anon, authenticated, service_role;

do $q1_postflight$
declare
  g pg_catalog.pg_proc%rowtype;
begin
  select p.* into g from pg_catalog.pg_proc p
   where p.oid = pg_catalog.to_regprocedure('private.denuncies_abans_insercio()');
  if not found
    or not g.prosecdef
    or g.provolatile <> 'v'
    or g.prorettype <> 'pg_catalog.trigger'::pg_catalog.regtype
    or g.proconfig is distinct from array['search_path=""']::pg_catalog.text[]
    or g.proowner is distinct from (select relowner from pg_catalog.pg_class where oid = pg_catalog.to_regclass('public.denuncies'))
    or exists (
      select 1
      from pg_catalog.aclexplode(coalesce(g.proacl, pg_catalog.acldefault('f', g.proowner))) a
      where a.grantee <> g.proowner or a.grantor <> g.proowner or a.privilege_type <> 'EXECUTE'
    )
    or not exists (
      select 1 from pg_catalog.pg_trigger t
      where t.tgrelid = pg_catalog.to_regclass('public.denuncies')
        and t.tgname = 'denuncies_abans_insercio'
        and t.tgfoid = g.oid
        and t.tgtype = 7
        and t.tgenabled = 'O'
        and not t.tgisinternal
    )
    or pg_catalog.encode(pg_catalog.sha256(pg_catalog.convert_to(g.prosrc, 'UTF8')), 'hex') <> '760c3277fba211b45e0e807e3717ab14a814719bf12377d8224c2c12cb9dcf1d' then
    raise exception 'SDP-Q1-POSTCONDICIO: postimatge, ACL o disparador inesperats a private.denuncies_abans_insercio().'
      using errcode = '55000';
  end if;
end;
$q1_postflight$;

commit;
