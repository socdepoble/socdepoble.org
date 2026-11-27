-- C27-6 · No atribuir una IP al consentiment a partir de capçaleres del client.
-- Depén de: 2610061450.
-- PostgREST exposa les capçaleres rebudes a request.headers; el seu nom no
-- acredita un proxy de confiança. No hi ha un contracte verificable en SQL
-- que distingisca CF-Connecting-IP/X-Real-IP/X-Forwarded-For d'una falsificació.
-- IP desconeguda = NULL (ip_hash ja és nullable), mai la IP del pool PostgreSQL.
-- No altera la identitat, permisos, estabilitat ni invoker de la funció.
-- Conserva 2610061448/2610061450 byte a byte i no declara cap aplicació remota.
-- Abans (lectura): select oid,proowner,proacl,proconfig from pg_proc where oid=to_regprocedure('private.capcalera_client(text)');
-- Després (lectura): select private.capcalera_client('ip') is null as ip_no_acreditada;
BEGIN;
SET LOCAL lock_timeout='5s';
SET LOCAL statement_timeout='30s';

-- Refusa una identitat, configuració o font desconeguda abans de substituir-la.
DO $c276_preflight$
DECLARE f pg_catalog.pg_proc%ROWTYPE;
BEGIN
  SELECT p.* INTO f FROM pg_catalog.pg_proc p
    WHERE p.oid=pg_catalog.to_regprocedure('private.capcalera_client(text)');
  IF NOT FOUND OR f.prosecdef OR f.provolatile <> 's'
     OR f.proconfig IS DISTINCT FROM ARRAY['search_path=""']::text[]
     OR pg_catalog.encode(pg_catalog.sha256(pg_catalog.convert_to(f.prosrc,'UTF8')),'hex')
       NOT IN ('b2be0021ab3c894a52b7867cfd57db52af53b0458f32a59efd227537059dc9ec', '3aab811c55714b3fbf3f42277bda3fec6790331f15286b5697bb1105f7d0c454') THEN
    RAISE EXCEPTION 'C276-capcalera-client-font-desconeguda' USING ERRCODE='55000';
  END IF;
END;
$c276_preflight$;

CREATE OR REPLACE FUNCTION private.capcalera_client(p_que text)
RETURNS text LANGUAGE plpgsql STABLE SET search_path = ''
AS $$
DECLARE v_h jsonb; v_ua text;
BEGIN
  -- No s'admet cap IP autodeclarada, encara que siga sintàcticament vàlida.
  IF p_que IS DISTINCT FROM 'ua' THEN RETURN NULL; END IF;
  BEGIN
    v_h := nullif(current_setting('request.headers', true), '')::jsonb;
  EXCEPTION WHEN invalid_text_representation THEN RETURN NULL;
  END;
  IF jsonb_typeof(v_h) IS DISTINCT FROM 'object'
     OR jsonb_typeof(v_h -> 'user-agent') IS DISTINCT FROM 'string' THEN
    RETURN NULL;
  END IF;
  v_ua := v_h ->> 'user-agent';
  -- Metadada declarada pel client, no identitat ni prova d'autoritat.
  -- No conservar CR/LF ni altres controls en el registre d'auditoria.
  IF v_ua ~ '[[:cntrl:]]' THEN RETURN NULL; END IF;
  RETURN nullif(left(btrim(v_ua), 300), '');
END;
$$;

COMMIT;
