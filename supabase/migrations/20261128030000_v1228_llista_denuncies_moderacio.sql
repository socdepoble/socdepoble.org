-- 143 · v1.2.28 · C1 (MOD-UGC-02) · La Safata de moderació de Sóc de Poble.
-- Les denúncies de missatges, perfils (persones i entitats) i peces que NO
-- són públiques (publicacions, productes i actes fora de section_submissions
-- amb visibility='public') no arribaven a cap Safata: la LSSI
-- (llista_denuncies_diligents, R32.13) només veu el contingut públic. Esta
-- migració afig UNA RPC de només lectura que les llista:
--   public.llista_denuncies_moderacio(p_estat text, p_limit integer) → jsonb
-- Autoritat: private.es_superadmin() (2609080000) i, en línia,
-- auth.jwt()->>'aal'='aal2', perquè el cos de Producció d'es_superadmin() no
-- l'exigix (deriva R22; 2610061448 no hi està aplicada). Un JWT sense aal,
-- AAL1, anon, service_role i qualsevol veí es deneguen (42501, SDP-MODQ-403).
-- DTO tancat: mai qui denuncia (denunciant), ni l'empremta d'IP (ip_hash).
-- Cap escriptura, cap taula nova, cap canvi en public.denuncies ni en la
-- Safata LSSI. La decisió continua fora (Runbook §6.4, service_role).
-- Depén de 2610201500 (public.denuncies), 2609080000 (private.es_superadmin)
-- i 2611121430 (section_submissions.visibility); sense elles avorta amb 55000
-- (SDP-MODQ-DEPENDENCIA) sense canviar res. Transaccional i repetible
-- (create or replace conserva OID, propietari i ACL; la ACL es torna a fixar).
-- Prova: tests/v1228-llista-denuncies-moderacio-pglite.test.mjs (PGlite local).
-- NO aplicada: l'aplica el Mestre, mai un agent.
begin;
set local lock_timeout = '5s';
set local statement_timeout = '60s';
do $guard$
begin
 if to_regclass('public.denuncies') is null or to_regprocedure('private.es_superadmin()') is null
  or to_regclass('public.section_submissions') is null
  or not exists (select 1 from pg_catalog.pg_attribute a where a.attrelid = to_regclass('public.section_submissions')
   and a.attname = 'visibility' and a.attnum > 0 and not a.attisdropped) then
  raise exception 'SDP-MODQ-DEPENDENCIA: calen 2610201500, 2609080000 i 2611121430.' using errcode = '55000';
 end if;
end $guard$;

-- Una peça és de la Safata LSSI si és una entrada de section_submissions amb
-- visibility='public' (la mateixa frontera que private.r3213_lssi_sync de
-- R32.13); la resta de denúncies, i totes les de missatges i perfils, venen ací.
-- La més antiga primer: és una cua. El límit és de 1 a 100.
create or replace function public.llista_denuncies_moderacio(p_estat text default 'pendent', p_limit integer default 50)
returns jsonb language plpgsql stable security definer set search_path = '' as $$
begin
 if not coalesce(auth.uid() is not null and private.es_superadmin() and (select auth.jwt()->>'aal') = 'aal2', false) then
  raise exception 'SDP-MODQ-403: cal l''administració de Sóc de Poble amb segon factor.' using errcode = '42501';
 end if;
 if p_estat is null or p_estat not in ('pendent', 'revisada', 'retirada', 'desestimada')
  or p_limit is null or p_limit not between 1 and 100 then
  raise exception 'SDP-MODQ-400: filtre invàlid.' using errcode = '22023';
 end if;
 return (select coalesce(jsonb_agg(x.fila order by x.creat_al, x.id), '[]'::jsonb) from (
  select d.id, d.creat_al, jsonb_build_object(
   'id', d.id, 'tenantId', d.tenant_id, 'objecteTipus', d.objecte_tipus, 'objecteId', d.objecte_id,
   'autorTipus', d.autor_tipus, 'autorId', d.autor_id, 'filId', d.fil_id,
   'motiu', d.motiu, 'detall', d.detall, 'estat', d.estat, 'creatAl', d.creat_al, 'revisadaAl', d.revisada_al) fila
  from public.denuncies d
  where d.estat = p_estat
   and (d.objecte_tipus in ('missatge', 'persona', 'entitat')
    or not exists (select 1 from public.section_submissions s
     where s.id = case when d.objecte_id ~ '^[0-9a-fA-F]{8}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{12}$'
       then d.objecte_id::uuid end
      and s.visibility = 'public'))
  order by d.creat_al, d.id
  limit p_limit) x);
end; $$;
revoke all on function public.llista_denuncies_moderacio(text, integer) from public, anon, authenticated, service_role;
grant execute on function public.llista_denuncies_moderacio(text, integer) to authenticated;
notify pgrst, 'reload schema';
commit;
