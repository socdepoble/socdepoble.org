-- C27-6 v2 · Corrector additiu de quotes PF03 quan la IP no està acreditada.
-- SQL literal d'operador, sense entrada de client ni execució remota automàtica.
-- Requerix PF03 complet: preimatge o postimatge exactes i els7objectes sondejats.
-- Sense PF03 REFUSA55000; la141 sola continua compatible amb el trigger base.
-- Amb PF03: aplicar el corrector abans de141. Després d'instal·lar/reinstal·lar
-- PF03 o el bundle històric, aplicar-lo abans de permetre trànsit.
-- No altera IP/UA, dades, trigger, OID, propietari, ACL, RLS ni rebuts.
-- Compte:5/min+20/h. IP noNULL acreditada:10/min conjunta.
-- AnònimNULL:10/min+50/h; sostre anònim global300/h. Els comptes no hi compten.
BEGIN;
SET LOCAL lock_timeout='5s';
SET LOCAL statement_timeout='30s';
DO $c277_preflight$
DECLARE
  f pg_catalog.pg_proc%ROWTYPE;
  body_hash pg_catalog.text;
  pf03_objects pg_catalog.int4;
BEGIN
  SELECT p.* INTO f FROM pg_catalog.pg_proc p
   WHERE p.oid=pg_catalog.to_regprocedure('private.denuncies_abans_insercio()');
  IF NOT FOUND OR NOT f.prosecdef OR f.provolatile <> 'v'
     OR f.prorettype <> 'pg_catalog.trigger'::pg_catalog.regtype
     OR f.prolang <> (SELECT oid FROM pg_catalog.pg_language WHERE lanname='plpgsql')
     OR f.proconfig IS DISTINCT FROM ARRAY['search_path=""']::pg_catalog.text[]
     OR f.proowner IS DISTINCT FROM (SELECT relowner FROM pg_catalog.pg_class WHERE oid=pg_catalog.to_regclass('public.denuncies'))
     OR EXISTS(SELECT 1 FROM pg_catalog.aclexplode(coalesce(f.proacl,pg_catalog.acldefault('f',f.proowner))) a
               WHERE a.grantee<>f.proowner OR a.grantor<>f.proowner OR a.privilege_type<>'EXECUTE')
     OR NOT EXISTS(SELECT 1 FROM pg_catalog.pg_trigger t
                    WHERE t.tgrelid=pg_catalog.to_regclass('public.denuncies') AND t.tgname='denuncies_abans_insercio'
                      AND t.tgfoid=f.oid AND t.tgtype=7 AND t.tgenabled='O' AND NOT t.tgisinternal) THEN
    RAISE EXCEPTION 'C277-PF03-QUOTA-IDENTITAT-DESCONEGUDA' USING ERRCODE='55000';
  END IF;
  body_hash:=pg_catalog.encode(pg_catalog.sha256(pg_catalog.convert_to(f.prosrc,'UTF8')),'hex');
  SELECT count(*) INTO pf03_objects FROM (VALUES
    (pg_catalog.to_regclass('private.r3213_crdt_dots')::pg_catalog.oid),
    (pg_catalog.to_regclass('private.r3213_crdt_captures')::pg_catalog.oid),
    (pg_catalog.to_regclass('private.r3213_lssi_flux')::pg_catalog.oid),
    (pg_catalog.to_regclass('private.r3213_lssi_audit')::pg_catalog.oid),
    (pg_catalog.to_regclass('private.r3213_lssi_rebuts')::pg_catalog.oid),
    (pg_catalog.to_regprocedure('public.registra_denuncia_diligent(pg_catalog.uuid,pg_catalog.text,pg_catalog.text,pg_catalog.uuid)')::pg_catalog.oid),
    (pg_catalog.to_regprocedure('public.revisa_denuncia_diligent(pg_catalog.uuid,pg_catalog.text,pg_catalog.int4,pg_catalog.text,pg_catalog.text,pg_catalog.uuid)')::pg_catalog.oid)
  ) AS required(oid) WHERE oid IS NOT NULL;
  IF pf03_objects<>7 OR body_hash NOT IN (
    'c92d45f52316897522d3f1b3547a461b0cf127e02544c313b68280bf34c3e6b3',
    'f80db270007deae30707b074f9c98306d7198982894ef287faffc0161881c825') THEN
    RAISE EXCEPTION 'C277-PF03-QUOTA-FONT-DESCONEGUDA' USING ERRCODE='55000';
  END IF;
  -- Estat local sobreescrit sempre: mai no és una autoritat aportada pel client.
  PERFORM pg_catalog.set_config('sdp.c277.pf03_identity',
    pg_catalog.jsonb_build_object('oid',f.oid,'owner',f.proowner,'acl',f.proacl::pg_catalog.text,
      'definer',f.prosecdef,'volatility',f.provolatile,'config',f.proconfig,
      'language',f.prolang,'result',f.prorettype)::pg_catalog.text,true);
END;
$c277_preflight$;

create or replace function private.denuncies_abans_insercio()
returns pg_catalog.trigger
language plpgsql
volatile
security definer
set search_path = ''
as $$
declare
  v_jo    pg_catalog.uuid := (select auth.uid());
  v_ip    pg_catalog.text := private.empremta_ip_moderacio();
  v_n     pg_catalog.int4;
  v_maxim pg_catalog.int4;
  v_total pg_catalog.int4;
begin
  new.id := pg_catalog.gen_random_uuid();
  new.denunciant := v_jo;
  new.estat := 'pendent';
  new.creat_al := now();
  new.revisada_al := null;
  new.ip_hash := v_ip;
  new.detall := nullif(btrim(new.detall), '');

  perform pg_advisory_xact_lock(hashtextextended('denuncies:' || coalesce(v_jo::pg_catalog.text, v_ip, 'anon'), 0));
  if v_jo is not null and exists(select 1 from public.denuncies d where d.denunciant=v_jo and d.estat='pendent' and d.objecte_tipus=new.objecte_tipus and d.objecte_id=new.objecte_id) then return null; end if;
  -- Tots els camins d'inserció compartixen els mateixos sostres. Una IP
  -- desconeguda no identifica comptes distints: la galleda NULL és anònima.
  if v_jo is not null and (select count(*) from public.denuncies d where d.denunciant=v_jo and d.creat_al>pg_catalog.clock_timestamp()-'1 minute'::pg_catalog.interval)>=5 then
    raise exception using errcode='42900',message='SDP-LSSI-429';
  end if;
  if v_ip is not null then
    perform pg_advisory_xact_lock(hashtextextended('sdp:lssi:ip:' || v_ip,0));
    if (select count(*) from public.denuncies d where d.ip_hash=v_ip and d.creat_al>pg_catalog.clock_timestamp()-'1 minute'::pg_catalog.interval)>=10 then
      raise exception using errcode='42900',message='SDP-LSSI-429';
    end if;
  elsif v_jo is null then
    perform pg_advisory_xact_lock(hashtextextended('sdp:lssi:ip:shared',0));
    if (select count(*) from public.denuncies d where d.denunciant is null and d.ip_hash is null and d.creat_al>pg_catalog.clock_timestamp()-'1 minute'::pg_catalog.interval)>=10 then
      raise exception using errcode='42900',message='SDP-LSSI-429';
    end if;
  end if;
  if v_jo is not null then
    if exists (select 1 from public.denuncies d
                where d.denunciant = v_jo and d.estat = 'pendent'
                  and d.objecte_tipus = new.objecte_tipus and d.objecte_id = new.objecte_id) then
      return null;   -- Ja l'havia denunciada i està pendent: no es repetix (row_count 0).
    end if;
    select count(*) into v_n from public.denuncies d
     where d.denunciant = v_jo and d.creat_al > now() - '1 hour'::pg_catalog.interval;
    v_maxim := 20;
  else
    -- Fase D (261020, revisió) · El sostre comú de les anònimes, sota un sol
    -- pany: cap IP nova (ni cap capçalera inventada) no el passa.
    perform pg_advisory_xact_lock(hashtextextended('denuncies:anon-global', 0));
    select count(*) into v_total from public.denuncies d
     where d.denunciant is null and d.creat_al > now() - '1 hour'::pg_catalog.interval;
    if v_total >= 300 then
      raise exception 'SDP-MOD-429: ara mateix hi ha massa denúncies anònimes. Entra per a denunciar.' using errcode = '42900';
    end if;
    select count(*) into v_n from public.denuncies d
     where d.denunciant is null and d.ip_hash is not distinct from v_ip
       and d.creat_al > now() - '1 hour'::pg_catalog.interval;
    v_maxim := case when v_ip is null then 50 else 10 end;
  end if;
  if v_n >= v_maxim then
    raise exception 'SDP-MOD-429: has enviat massa denúncies en poc de temps.' using errcode = '42900';
  end if;
  return new;
end;
$$;

DO $c277_postflight$
DECLARE
  g pg_catalog.pg_proc%ROWTYPE;
  expected_identity pg_catalog.jsonb;
  observed_identity pg_catalog.jsonb;
BEGIN
  BEGIN
    expected_identity:=nullif(pg_catalog.current_setting('sdp.c277.pf03_identity',true),'')::pg_catalog.jsonb;
  EXCEPTION WHEN invalid_text_representation THEN
    RAISE EXCEPTION 'C277-PF03-QUOTA-IDENTITAT-LOCAL-INVALIDA' USING ERRCODE='55000';
  END;
  SELECT p.* INTO g FROM pg_catalog.pg_proc p
   WHERE p.oid=pg_catalog.to_regprocedure('private.denuncies_abans_insercio()');
  IF NOT FOUND OR expected_identity IS NULL OR pg_catalog.jsonb_typeof(expected_identity)<>'object' THEN
    RAISE EXCEPTION 'C277-PF03-QUOTA-IDENTITAT-LOCAL-ABSENT' USING ERRCODE='55000';
  END IF;
  observed_identity:=pg_catalog.jsonb_build_object('oid',g.oid,'owner',g.proowner,'acl',g.proacl::pg_catalog.text,
    'definer',g.prosecdef,'volatility',g.provolatile,'config',g.proconfig,
    'language',g.prolang,'result',g.prorettype);
  IF observed_identity IS DISTINCT FROM expected_identity
     OR pg_catalog.encode(pg_catalog.sha256(pg_catalog.convert_to(g.prosrc,'UTF8')),'hex')<>'f80db270007deae30707b074f9c98306d7198982894ef287faffc0161881c825' THEN
    RAISE EXCEPTION 'C277-PF03-QUOTA-POSTCONDICIO' USING ERRCODE='55000';
  END IF;
END;
$c277_postflight$;
COMMIT;
