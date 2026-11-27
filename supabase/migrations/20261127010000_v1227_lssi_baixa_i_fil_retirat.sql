-- v1.2.27 · Gauntlet del nucli cl27_1, troballes 10 i 11 (carril sql-lssi de Claude).
-- NO aplicada: l'aplica el Mestre, mai un agent. Idempotent i en una sola transacció.
-- Depén de: 2611110100 (private.encua_storage_ugc), 20261125010000 (private.xat_adjunt_protegit_lssi)
-- i 20261125020000 (la reclamació que ja descarta els adjunts protegits).
-- Successora: no reescriu cap migració anterior. Abans de cap DDL exigix el cos conegut de les dues
-- funcions (SHA-256 del prosrc de Git, que és el de Producció, o el que deixa esta mateixa migració),
-- propietari, SECURITY DEFINER, search_path buit i EXECUTE només del propietari; si no, avorta amb
-- 55000 (SDP-CL27-DRIFT) sense canviar res. La postcondició SDP-CL27-PRESERVE comprova el resultat.
-- 10 · Baixa. Un adjunt del xat protegit per LSSI ja no entra a la cua de fitxers de la baixa de la
-- seua autora, i una fila encara no reclamada d'un adjunt que ha passat a protegit n'ix. La 139 el
-- descartava de la reclamació (intents=0 per sempre) i la porta de private.purga_una_baixa tornava
-- false a cada passada, amb notes i publicacions ja esborrades i la cancel·lació tancada
-- (SDP-BAIXA-041), sense cap SDP-BAIXA-043. La purga d'un compte no es bloqueja per una decisió
-- administrativa, com diu la vinyeta de R32.5. Mentre viu el compte el blob continua protegit; la
-- baixa esborra el missatge en cascada, com el text, el disparador xat_adjunt_a_purga passa el blob
-- a la cua privada del xat i la reclamació de la 139 el purga quan ja no és protegit. No toca
-- private.purga_una_baixa: val igual amb el cos de Producció (2611110100) i amb el de R22.4.
-- Límit declarat: l'evidència no sobreviu al compte de la seua autora. Conservar-la més enllà
-- demana una retenció pròpia amb termini, decisió pendent del Mestre (vinyeta de la 137).
-- 11 · LSSI. La branca «missatge del fil d'una publicació retirada» exigix el poble de la publicació
-- i el tipus de subjecte de la seua secció (mur → publicacio, mercat → producte, events →
-- esdeveniment, multimedia → multimedia), com la baixa (2611110100) i el Mur (2611122200). Una
-- publicació amb l'UUID d'una entitat o d'un poble, triat pel client, ja no fixa en ser retirada els
-- adjunts del fil General d'eixa entitat o d'eixe poble. La branca de la cita al payload (SV-01) no canvia.
-- Límit declarat: la 137 i la 139 ja no es poden reaplicar damunt d'esta. Les seues guardes fixen
-- per SHA-256 el cos anterior de private.xat_adjunt_protegit_lssi (650f42f7…) i refusen el nou (55000).
-- Prova: tests/v1227-lssi-baixa-i-fil-retirat-postgres.cl27.test.mjs (PGlite, només local).
-- Abans (lectura):
-- select p.proname, char_length(p.prosrc) as llargaria, position('xat_adjunt_protegit_lssi' in p.prosrc) > 0 as crida_lssi, position('f.tenant_id=s.tenant_id' in p.prosrc) > 0 as ja_te_cl27 from pg_catalog.pg_proc p where p.oid in (to_regprocedure('private.xat_adjunt_protegit_lssi(uuid)'), to_regprocedure('private.encua_storage_ugc(uuid)'));
-- Verificació posterior (lectura):
-- select position('f.tenant_id=s.tenant_id' in p.prosrc) > 0 as cl27_fil_retirat from pg_catalog.pg_proc p where p.oid = to_regprocedure('private.xat_adjunt_protegit_lssi(uuid)');
-- select position('xat_adjunt_protegit_lssi' in p.prosrc) > 0 as cl27_baixa_lssi from pg_catalog.pg_proc p where p.oid = to_regprocedure('private.encua_storage_ugc(uuid)');
begin;
set local lock_timeout = '5s';
set local statement_timeout = '60s';

do $guarda_cl27$
declare
  v_acl pg_catalog.aclitem[] := array[pg_catalog.format('%I=X/%I', current_user, current_user)::pg_catalog.aclitem];
begin
  perform 1 from pg_catalog.pg_proc p
   where p.oid = pg_catalog.to_regprocedure('private.xat_adjunt_protegit_lssi(uuid)')
     and p.prosecdef and p.provolatile = 's' and p.proacl = v_acl
     and p.proconfig = array['search_path=""']::pg_catalog.text[]
     and pg_catalog.pg_get_userbyid(p.proowner) = current_user
     and pg_catalog.encode(pg_catalog.sha256(pg_catalog.convert_to(p.prosrc, 'UTF8')), 'hex') in (
       '650f42f72f4c39a68836b41ed498b42dc3b7eb8754bc77814f385d6e4e064c85',
       'bae47bf6fcf2f9b9233d3f889e7bbe071a8c54e2ea96c523117eb1863ffce4e4');
  if not found then
    raise exception 'SDP-CL27-DRIFT: private.xat_adjunt_protegit_lssi(uuid)' using errcode = '55000';
  end if;
  perform 1 from pg_catalog.pg_proc p
   where p.oid = pg_catalog.to_regprocedure('private.encua_storage_ugc(uuid)')
     and p.prosecdef and p.provolatile = 'v' and p.proacl = v_acl
     and p.proconfig = array['search_path=""']::pg_catalog.text[]
     and pg_catalog.pg_get_userbyid(p.proowner) = current_user
     and pg_catalog.encode(pg_catalog.sha256(pg_catalog.convert_to(p.prosrc, 'UTF8')), 'hex') in (
       '22226d79ce84d9ba8343c761efc4fe814d8878c4b6543ef679e4facf6c6604a3',
       '96217b1ea63548393b1a7174ee1108cf96a0e90bb05ee38a10755729c52523c7');
  if not found then
    raise exception 'SDP-CL27-DRIFT: private.encua_storage_ugc(uuid)' using errcode = '55000';
  end if;
end $guarda_cl27$;

-- 11 · El fil ha de ser el de la publicació: mateix poble i tipus de subjecte de la secció.
create or replace function private.xat_adjunt_protegit_lssi(p_id uuid) returns boolean
language sql stable security definer set search_path='' as $hold$
 select p_id is not null and exists(select 1 from public.section_submissions s
   where (s.moderation_state is distinct from 'visible' or s.deleted_at is not null)
   and ((pg_catalog.strpos(s.payload::text,p_id::text)>0 and s.owner_user_id=coalesce(
     (select a.usuari_id from public.xat_adjunts a where a.id=p_id),
     (select m.usuari_id from public.xat_missatges m where m.id=p_id))) or exists(
     select 1 from public.xat_missatges m join public.xat_fils f on f.id=m.fil_id
     where m.id=p_id and f.subjecte_id=s.id::text and f.tenant_id=s.tenant_id
     and f.subjecte_tipus=case s.section_id when 'mur' then 'publicacio' when 'mercat' then 'producte'
       when 'events' then 'esdeveniment' when 'multimedia' then 'multimedia' end)));
$hold$;
revoke all on function private.xat_adjunt_protegit_lssi(uuid) from public,anon,authenticated,service_role;

-- 10 · Un adjunt protegit per LSSI no espera a la cua de la baixa: la porta l'esperaria per sempre.
-- Una fila reclamada fa menys de deu minuts no es toca (la mateixa regla que l'actualització).
create or replace function private.encua_storage_ugc(p_uid uuid)
returns void
language sql volatile security definer set search_path = ''
as $$
  delete from public.cua_purga_storage_ugc c
   where c.user_id = p_uid and c.bucket_id = 'xat_adjunts' and not c.referenciat
     and (c.ultim_intent_al is null or c.ultim_intent_al < now() - interval '10 minutes')
     and private.xat_adjunt_protegit_lssi(private.xat_id_de_ruta(c.nom));
  insert into public.cua_purga_storage_ugc as existent (user_id, object_id, object_version, bucket_id, nom, referenciat)
  select p_uid, o.id, o.version, o.bucket_id, o.name, private.referencia_storage_ugc(o.bucket_id, o.name, p_uid)
    from storage.objects o
   where o.bucket_id in ('mitjans', 'mitjans_privats', 'xat_adjunts')
     and coalesce(o.owner_id, o.owner::text) = p_uid::text
     and (o.bucket_id <> 'xat_adjunts' or not private.xat_adjunt_protegit_lssi(private.xat_id_de_ruta(o.name)))
   order by o.bucket_id, o.name
   for update of o
  on conflict (bucket_id, nom) do update set referenciat = excluded.referenciat
   where existent.object_id = excluded.object_id
     and existent.object_version is not distinct from excluded.object_version
     and existent.user_id = excluded.user_id
     -- Una reclamació vigent conserva la reserva fins al final del seu torn.
     and (existent.ultim_intent_al is null or existent.ultim_intent_al < now() - interval '10 minutes')
     and existent.referenciat is distinct from excluded.referenciat;
$$;
revoke all on function private.encua_storage_ugc(uuid) from public, anon, authenticated, service_role;

do $postcondicio_cl27$
declare
  v_acl pg_catalog.aclitem[] := array[pg_catalog.format('%I=X/%I', current_user, current_user)::pg_catalog.aclitem];
begin
  if (select pg_catalog.count(*) from pg_catalog.pg_proc p
       where p.prosecdef and p.proacl = v_acl and p.proconfig = array['search_path=""']::pg_catalog.text[]
         and pg_catalog.pg_get_userbyid(p.proowner) = current_user
         and ((p.oid = pg_catalog.to_regprocedure('private.xat_adjunt_protegit_lssi(uuid)') and p.provolatile = 's'
               and pg_catalog.encode(pg_catalog.sha256(pg_catalog.convert_to(p.prosrc, 'UTF8')), 'hex') = 'bae47bf6fcf2f9b9233d3f889e7bbe071a8c54e2ea96c523117eb1863ffce4e4')
           or (p.oid = pg_catalog.to_regprocedure('private.encua_storage_ugc(uuid)') and p.provolatile = 'v'
               and pg_catalog.encode(pg_catalog.sha256(pg_catalog.convert_to(p.prosrc, 'UTF8')), 'hex') = '96217b1ea63548393b1a7174ee1108cf96a0e90bb05ee38a10755729c52523c7'))) <> 2 then
    raise exception 'SDP-CL27-PRESERVE: cos, propietari, ACL o configuració alterats' using errcode = '55000';
  end if;
end $postcondicio_cl27$;

commit;
