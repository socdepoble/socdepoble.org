-- Read-only scoped catalogue projection for SQL146 / M5-B. No DDL, SET or executable input.
-- Run immediately before the human-controlled migration, and again afterwards.
-- A JSON capture is an observation, not authentication or a lock against later DDL.
WITH wanted_tables(schema_name, table_name, columns_needed) AS (
  VALUES
    ('private'::text, 'page_taxonomy_audit'::text, ARRAY['actor_id']::text[]),
    ('public'::text, 'section_submissions'::text,
      ARRAY['tenant_id','section_id','created_at','id','visibility','moderation_state','deleted_at']::text[])
), wanted_indexes(schema_name, index_name) AS (
  VALUES
    ('private'::text, 'idx_m5b_fk_page_taxonomy_audit_actor'::text),
    ('public'::text, 'idx_m5b_mur_public_tenant_created_id'::text),
    ('public'::text, 'idx_m5b_mur_public_tenant_sec_created_id'::text)
), table_rows AS (
  SELECT w.schema_name, w.table_name,
    pg_catalog.jsonb_build_object(
      'schema', w.schema_name, 'name', w.table_name, 'present', c.oid IS NOT NULL,
      'kind', c.relkind::text,
      'columns', COALESCE((
        SELECT pg_catalog.jsonb_agg(pg_catalog.jsonb_build_object(
          'name', a.attname, 'type', pg_catalog.format_type(a.atttypid,a.atttypmod),
          'not_null', a.attnotnull, 'collation', CASE WHEN a.attcollation=0 THEN NULL
            ELSE cn.nspname || '.' || co.collname END
        ) ORDER BY a.attname COLLATE "C")
        FROM pg_catalog.pg_attribute a
        LEFT JOIN pg_catalog.pg_collation co ON co.oid=a.attcollation
        LEFT JOIN pg_catalog.pg_namespace cn ON cn.oid=co.collnamespace
        WHERE a.attrelid=c.oid AND a.attnum>0 AND NOT a.attisdropped
          AND a.attname=ANY(w.columns_needed)
      ), '[]'::jsonb)
    ) AS value
  FROM wanted_tables w
  LEFT JOIN pg_catalog.pg_namespace ns ON ns.nspname=w.schema_name
  LEFT JOIN pg_catalog.pg_class c ON c.relnamespace=ns.oid AND c.relname=w.table_name
), index_rows AS (
  SELECT w.schema_name, w.index_name,
    pg_catalog.jsonb_build_object(
      'schema', w.schema_name, 'name', w.index_name, 'present', c.oid IS NOT NULL,
      'definition', CASE WHEN c.oid IS NULL THEN NULL ELSE pg_catalog.jsonb_build_object(
        'relation_kind', c.relkind::text, 'partition', c.relispartition,
        'table_schema', tn.nspname, 'table_name', tc.relname, 'access_method', am.amname,
        'unique', i.indisunique, 'primary', i.indisprimary, 'exclusion', i.indisexclusion,
        'immediate', i.indimmediate, 'valid', i.indisvalid, 'ready', i.indisready,
        'live', i.indislive, 'replica_identity', i.indisreplident,
        'nulls_not_distinct', i.indnullsnotdistinct,
        'key_count', i.indnkeyatts::integer, 'attribute_count', i.indnatts::integer,
        'predicate', pg_catalog.pg_get_expr(i.indpred,i.indrelid,false),
        'expressions', pg_catalog.pg_get_expr(i.indexprs,i.indrelid,false),
        'keys', COALESCE((
          SELECT pg_catalog.jsonb_agg(pg_catalog.jsonb_build_object(
            'position', g.pos+1, 'column', a.attname,
            'key_definition', pg_catalog.pg_get_indexdef(c.oid,g.pos+1,false),
            'key', g.pos<i.indnkeyatts,
            'options', i.indoption[g.pos]::integer,
            'opclass', CASE WHEN oc.oid IS NULL THEN NULL ELSE onsp.nspname || '.' || oc.opcname END,
            'collation', CASE WHEN i.indcollation[g.pos]=0 THEN NULL ELSE cn.nspname || '.' || co.collname END
          ) ORDER BY g.pos)
          FROM pg_catalog.generate_series(0,i.indnatts-1) AS g(pos)
          LEFT JOIN pg_catalog.pg_attribute a ON a.attrelid=i.indrelid AND a.attnum=i.indkey[g.pos]
          LEFT JOIN pg_catalog.pg_opclass oc ON oc.oid=i.indclass[g.pos]
          LEFT JOIN pg_catalog.pg_namespace onsp ON onsp.oid=oc.opcnamespace
          LEFT JOIN pg_catalog.pg_collation co ON co.oid=i.indcollation[g.pos]
          LEFT JOIN pg_catalog.pg_namespace cn ON cn.oid=co.collnamespace
        ),'[]'::jsonb)
      ) END
    ) AS value
  FROM wanted_indexes w
  LEFT JOIN pg_catalog.pg_namespace ns ON ns.nspname=w.schema_name
  LEFT JOIN pg_catalog.pg_class c ON c.relnamespace=ns.oid AND c.relname=w.index_name
  LEFT JOIN pg_catalog.pg_index i ON i.indexrelid=c.oid
  LEFT JOIN pg_catalog.pg_class tc ON tc.oid=i.indrelid
  LEFT JOIN pg_catalog.pg_namespace tn ON tn.oid=tc.relnamespace
  LEFT JOIN pg_catalog.pg_am am ON am.oid=c.relam
)
SELECT pg_catalog.jsonb_build_object(
  'format','sdp.m5b.catalog.v1',
  'server_version_num',pg_catalog.current_setting('server_version_num')::integer,
  'captured_at',pg_catalog.to_char(pg_catalog.statement_timestamp() AT TIME ZONE 'UTC','YYYY-MM-DD"T"HH24:MI:SS.MS"Z"'),
  'tables',(SELECT pg_catalog.jsonb_agg(value ORDER BY schema_name COLLATE "C",table_name COLLATE "C") FROM table_rows),
  'indexes',(SELECT pg_catalog.jsonb_agg(value ORDER BY schema_name COLLATE "C",index_name COLLATE "C") FROM index_rows)
) AS m5b_catalog;
