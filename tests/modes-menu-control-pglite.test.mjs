// SPDX-FileCopyrightText: 2026 Sóc de Poble / Associació Cultural El Rentonar
// SPDX-License-Identifier: AGPL-3.0-or-later
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { creaPlaMigracions, generaSql, preparaHidratacio } from '../tooling/node0/hidrata-postgres-node0.mjs';
import { creaBaseR3246, asClient } from './fixtures/r3246-catalogue-pglite.mjs';
import { startLocalPostgres } from './fixtures/postgres-local.mjs';
import { normalitzaModeMenuControl, normalitzaEstatModesMenuControl, normalitzaRespostaModesMenu, resolModeActiuMenu } from '../src/data/modesMenuControl.js';
import { creaAdaptadorModesMenuControl } from '../src/data/modesMenuControlAdaptador.js';

const SQL = fs.readFileSync(new URL('../supabase/migrations/20261129165500_cx29_modes_menu_control.sql', import.meta.url), 'utf8');
const id = number => `39600000-0000-4000-8000-${String(number).padStart(12, '0')}`;
const A = id(1), B = id(2), T = id(3), U = id(4), MISSING = id(999);
const canonical = () => ({ id: 'soc-de-poble', nom: 'Mode Sóc de Poble', principals: ['xat', 'mur', 'mercat', 'pobles'],
  grups: [{ id: 'sistema', entrades: ['notes', 'calendari', 'mapa', 'multimedia', 'dispositius', 'disseny', 'wikidepoble'] }], ocultes: [] });
const mode = (identifier = 'personal', nom = 'El meu menú') => ({ ...canonical(), id: identifier, nom });
const state = (identifier = 'personal', nom = 'El meu menú') => ({ modes: [mode(identifier, nom)], actiuId: identifier });
const code = expected => error => error.code === expected;
const scopeError = error => error.code === '22023' && /MENU_SCOPE/.test(String(error.message ?? ''));

/* Costura final v1.2.29 (REV3B-CX2-FUNCACL de la revisió final de la tercera esmena) · L'ACL de funcions que declaren
   les línies 229-232 de la migració: revoke de public, anon, authenticated i service_role sobre els sis ajudants
   privats i les quatre RPC; després, EXECUTE de menu_control_read per a anon i authenticated, i de les tres RPC
   d'escriptura només per a authenticated. Cap altra parella (funció, rol de l'API) no té EXECUTE: anon no en té a cap
   RPC d'escriptura i service_role no en té a cap de les quatre. */
const ROLS_API = ['anon', 'authenticated', 'service_role'];
const RPC_LECTURA = 'public.menu_control_read(uuid)';
const RPC_ESCRIPTURA = ['public.menu_control_save_canonical(uuid,jsonb,bigint)', 'public.menu_control_save_personal(uuid,jsonb,bigint)', 'public.menu_control_reset(uuid,bigint)'];
const AJUDANTS_PRIVATS = ['private.menu_control_keys(jsonb,text[])', 'private.menu_control_name(jsonb)', 'private.menu_control_id(jsonb)',
  'private.menu_control_mode_valid(jsonb,boolean)', 'private.menu_control_state_valid(jsonb)', 'private.menu_control_default()'];
const FUNCIONS_MENU = [RPC_LECTURA, ...RPC_ESCRIPTURA, ...AJUDANTS_PRIVATS];
const ordenaParelles = parelles => parelles.map(p => p.join(' · ')).sort();
const EXECUTE_DECLARAT = ordenaParelles([[RPC_LECTURA, 'anon'], [RPC_LECTURA, 'authenticated'], ...RPC_ESCRIPTURA.map(f => [f, 'authenticated'])]);
// Totes les parelles (funció, rol de l'API) amb EXECUTE efectiu (directe, per PUBLIC o per pertinença), ordenades.
const execucionsMenu = async query => ordenaParelles((await query(
  `select f.funcio, r.rol from unnest($1::text[]) f(funcio), unnest($2::text[]) r(rol)
    where has_function_privilege(r.rol, f.funcio, 'EXECUTE')`, [FUNCIONS_MENU, ROLS_API])).rows.map(x => [x.funcio, x.rol]));
// Supabase dona per defecte EXECUTE a anon, authenticated i service_role sobre cada funció nova del public.
const DEFAULT_PRIVILEGES_FUNCIONS = 'alter default privileges in schema public grant all on functions to anon, authenticated, service_role';
const GRANT_FUNCIONS_SUPABASE = `grant all on function ${FUNCIONS_MENU.join(', ')} to anon, authenticated, service_role`;
const CONTROL_FUNCIO = "create function public.menu_control_prova_funcacl() returns integer language sql as 'select 1'; revoke all on function public.menu_control_prova_funcacl() from public;";

async function asNativeClient(client, { uid = null, role = 'authenticated', aal = 'aal2', claims = {} }, sql, args = []) {
  await client.query('begin');
  try {
    await client.query(
      "select set_config('request.jwt.claim.sub',$1,true),set_config('request.jwt.claim.role',$2,true),set_config('request.jwt.claims',$3,true)",
      [uid ?? '', role, JSON.stringify({ sub: uid, role, aal, ...claims })]
    );
    await client.query(`set local role ${role}`);
    const res = await client.query(sql, args);
    await client.query('commit');
    return res.rows;
  } catch (error) {
    await client.query('rollback');
    throw error;
  }
}

test('IDEA-396 · PGlite real: menú públic, modes privats, superadmin AAL2, CAS, RPC-only F6 i restauració', { timeout: 180000 }, async t => {
  assert.ok(process.env.SDP_PGLITE_MODULE, 'PGlite obligatori: cap parser simulat ni omissió.');
  const pg = await creaBaseR3246({ throughVersion: '20261127010000' });
  t.after(() => pg.close());
  /* Costura final v1.2.29 (REV3-CX2-COB (b) de la tercera revisió hostil) · Supabase dona per defecte GRANT ALL a anon,
     authenticated i service_role sobre cada taula nova del public (ALTER DEFAULT PRIVILEGES del rol que la crea). Sense
     emular-ho, un revoke només de public i anon passava igual. Ara la migració crea les taules amb eixos GRANT. */
  await pg.exec('alter default privileges in schema public grant all on tables to anon, authenticated, service_role');
  // REV3B-CX2-FUNCACL · I també sobre les funcions noves del public. L'ACL de funcions en crear es fotografia ací,
  // abans de cap reaplicació de la migració.
  await pg.exec(DEFAULT_PRIVILEGES_FUNCIONS);
  await pg.exec(SQL);
  const execucionsEnCrear = await execucionsMenu((sql, args) => pg.query(sql, args));
  await pg.query("insert into public.towns(id,slug,name) values($1,'menu-control-test','Poble Menú'),($2,'menu-control-other','Altre Poble Menú')", [T, U]);
  for (const [who, name] of [[A, 'Anna Menú'], [B, 'Bernat Menú']])
    await pg.query('insert into auth.users(id,email,raw_user_meta_data) values($1,$2,$3)', [who, `${who}@example.invalid`, { full_name: name, tenant_id: T, accepta_rgpd: true }]);
  await pg.query("insert into public.user_platform_roles(user_id,role) values($1,'superadmin')", [A]);
  const rpc = (name, args, { uid = A, role = 'authenticated', aal = 'aal2', claims = {} } = {}) =>
    asClient(pg, { uid, role, aal, claims }, `select public.${name}(${args.map((_, i) => `$${i + 1}`).join(',')}) dto`, args).then(rows => rows[0].dto);
  const read = (options, tenant = T) => rpc('menu_control_read', [tenant], options);
  const saveCanonical = (value, version, options, tenant = T) => rpc('menu_control_save_canonical', [tenant, value, version], options);
  const savePersonal = (value, version, options, tenant = T) => rpc('menu_control_save_personal', [tenant, value, version], options);
  const reset = (version, options, tenant = T) => rpc('menu_control_reset', [tenant, version], options);

  await t.test('lectura anònima només canònica i valor inicial exacte de quatre entrades + Sistema', async () => {
    assert.deepEqual(await read({ uid: null, role: 'anon' }), { canonic: { versio: 0, mode: canonical() }, personal: null });
    const own = await read(); assert.deepEqual(own.personal, { versio: 0, estat: { modes: [], actiuId: null } });
    assert.deepEqual(own.canonic.mode.principals, ['xat', 'mur', 'mercat', 'pobles']);
    assert.equal(own.canonic.mode.grups[0].entrades[0], 'notes');
    await assert.rejects(read({}, null), scopeError);
    await assert.rejects(read({}, MISSING), scopeError);
  });

  await t.test('G5 · domini SQL d’onze entrades concorda amb JS i refusa la partició antiga per RPC', async () => {
    const dto = await read({ uid: null, role: 'anon' });
    assert.deepEqual(normalitzaRespostaModesMenu(dto), dto);
    assert.deepEqual(dto.canonic.mode.grups[0].entrades, ['notes', 'calendari', 'mapa', 'multimedia', 'dispositius', 'disseny', 'wikidepoble']);
    const legacy = canonical();
    legacy.grups[0].entrades = ['notes', 'calendari', 'multimedia', 'dispositius', 'disseny', 'wikidepoble', 'projecte', 'constitucio', 'ia', 'roadmap'];
    await assert.rejects(saveCanonical(legacy, 0), code('22023'));
    await assert.rejects(savePersonal({ modes: [{ ...legacy, id: 'legacy', nom: 'Legacy' }], actiuId: 'legacy' }, 0), code('22023'));
    for (const replacement of ['projecte', 'constitucio', 'ia', 'roadmap', 'legal', 'desconeguda', 'calendari']) {
      const invalid = canonical();
      invalid.grups[0].entrades[2] = replacement;
      await assert.rejects(saveCanonical(invalid, 0), code('22023'));
    }
    assert.equal((await read()).canonic.versio, 0);
    assert.equal((await read()).personal.versio, 0);
  });

  await t.test('rol real i segon factor: veí, anon, AAL1, NULL i claims client no governen el mode de sèrie', async () => {
    for (const options of [{ uid: B }, { uid: A, aal: 'aal1' }, { uid: A, aal: null }, { uid: null, role: 'anon' },
      { uid: B, claims: { role: 'superadmin', superadmin: true } }]) await assert.rejects(saveCanonical(canonical(), 0, options), code('42501'));
    assert.equal((await read()).canonic.versio, 0);
    await pg.query('delete from public.user_platform_roles where user_id=$1', [A]);
    await assert.rejects(saveCanonical(canonical(), 0), code('42501'));
    await pg.query("insert into public.user_platform_roles(user_id,role) values($1,'superadmin')", [A]);
  });

  /* Costura final v1.2.29 (REV3-CX2-COB (a) de la tercera revisió hostil) · Este catàleg porta 2610061448, on
     es_superadmin() ja exigix AAL2, i per això la comprovació en línia auth.jwt()->>'aal'='aal2' de
     menu_control_save_canonical no tenia cap prova pròpia. Amb el cos de 2609080000 (sense AAL2; la deriva R22 de la
     vinyeta de 20261128030000), eixa línia és l'única guarda: una superadmin AAL1 o sense aal ha de caure a 42501. */
  await t.test('REV3-CX2-COB (a) · amb es_superadmin() de 2609080000 (sense AAL2), una superadmin AAL1 no desa el mode de sèrie', async () => {
    const inicial = fs.readFileSync(new URL('../supabase/migrations/2609080000_initial_schema.sql', import.meta.url), 'utf8');
    const cos2609 = inicial.match(/create or replace function private\.es_superadmin\(\) returns boolean[\s\S]*?\n\$\$;/)?.[0];
    assert.ok(cos2609 && !/aal/.test(cos2609), 'El cos de 2609080000 no mira el segon factor');
    const original = (await pg.query("select pg_get_functiondef('private.es_superadmin()'::regprocedure) ddl")).rows[0].ddl;
    assert.match(original, /aal2/, 'El catàleg de la prova porta el cos de 2610061448');
    const sonda = aal => pg.transaction(async tx => {
      await tx.query("select set_config('request.jwt.claim.sub',$1,true),set_config('request.jwt.claims',$2,true)", [A, JSON.stringify({ sub: A, role: 'authenticated', aal })]);
      return (await tx.query('select private.es_superadmin() s')).rows[0].s;
    });
    try {
      await pg.exec(cos2609);
      assert.equal(await sonda('aal1'), true, 'Amb el cos de 2609080000, es_superadmin() és cert també en AAL1');
      for (const options of [{ uid: A, aal: 'aal1' }, { uid: A, aal: null }]) await assert.rejects(saveCanonical(canonical(), 0, options), code('42501'));
      assert.equal((await read()).canonic.versio, 0);
    } finally {
      await pg.exec(original);
    }
    assert.equal(await sonda('aal1'), false, 'Es restaura el cos de 2610061448');
  });

  await t.test('REV3-CX2-COB (b) · amb els GRANT per defecte de Supabase, anon i authenticated no tenen cap privilegi directe sobre les taules', async () => {
    const PRIVILEGIS = ['SELECT', 'INSERT', 'UPDATE', 'DELETE', 'TRUNCATE', 'REFERENCES', 'TRIGGER'];
    const TAULES = ['public.menu_control_modes_canonics', 'public.menu_control_modes_usuaris'];
    const privilegisDirectes = async () => (await pg.query(
      `select r.rolname, t.taula, p.privilegi from unnest($1::text[]) t(taula), unnest($2::text[]) p(privilegi), pg_roles r
        where r.rolname in ('anon','authenticated','service_role') and has_table_privilege(r.oid, t.taula::regclass, p.privilegi)
        order by 1, 2, 3`, [TAULES, PRIVILEGIS])).rows;
    // Control: l'emulació és real (una taula nova del public rep els GRANT per defecte).
    await pg.exec('begin; create table public.menu_control_prova_grants(x integer);');
    try {
      for (const role of ['anon', 'authenticated', 'service_role'])
        assert.equal((await pg.query("select has_table_privilege($1,'public.menu_control_prova_grants','SELECT') ok", [role])).rows[0].ok, true, `${role} rep els GRANT per defecte`);
    } finally {
      await pg.exec('rollback');
    }
    assert.deepEqual(await privilegisDirectes(), [], 'Creades amb els GRANT per defecte, la migració no en deixa cap');
    // Reaplicació sobre una base on les taules ja tenien els GRANT de Supabase.
    await pg.exec(`grant all on ${TAULES.join(', ')} to anon, authenticated, service_role`);
    assert.ok((await privilegisDirectes()).length > 0, 'Fixture: les taules tenen els GRANT abans de reaplicar');
    await pg.exec(SQL);
    assert.deepEqual(await privilegisDirectes(), [], 'Reaplicada, la migració els torna a revocar');
  });

  /* Costura final v1.2.29 (REV3B-CX2-FUNCACL) · Sense emular els default privileges de funcions de Supabase, el mutant
     que reduïx el revoke de les quatre RPC a «from public» passava (24/24): a Supabase deixaria EXECUTE d'anon i de
     service_role a les RPC d'escriptura. Ara, en crear i en reaplicar, l'EXECUTE efectiu és exactament el declarat. */
  await t.test('REV3B-CX2-FUNCACL · amb els default privileges de funcions de Supabase, anon no executa cap RPC d’escriptura i service_role cap de les quatre, en crear i en reaplicar', async () => {
    const query = (sql, args) => pg.query(sql, args);
    // Control: l'emulació és real (una funció nova del public rep EXECUTE explícit, no només el de PUBLIC).
    await pg.exec(`begin; ${CONTROL_FUNCIO}`);
    try {
      for (const role of ROLS_API)
        assert.equal((await pg.query("select has_function_privilege($1,'public.menu_control_prova_funcacl()','EXECUTE') ok", [role])).rows[0].ok, true, `${role} rep EXECUTE per defecte`);
    } finally {
      await pg.exec('rollback');
    }
    assert.deepEqual(execucionsEnCrear, EXECUTE_DECLARAT, 'Creades amb els default privileges, només queda l’EXECUTE declarat');
    for (const funcio of RPC_ESCRIPTURA) assert.equal(execucionsEnCrear.includes(`${funcio} · anon`), false, `anon no executa ${funcio}`);
    for (const funcio of [RPC_LECTURA, ...RPC_ESCRIPTURA]) assert.equal(execucionsEnCrear.includes(`${funcio} · service_role`), false, `service_role no executa ${funcio}`);
    // Reaplicació sobre una base on les funcions ja tenien els GRANT de Supabase.
    await pg.exec(GRANT_FUNCIONS_SUPABASE);
    assert.equal((await execucionsMenu(query)).length, FUNCIONS_MENU.length * ROLS_API.length, 'Fixture: totes les funcions tenen els GRANT abans de reaplicar');
    await pg.exec(SQL);
    assert.deepEqual(await execucionsMenu(query), EXECUTE_DECLARAT, 'Reaplicada, la migració torna a l’EXECUTE declarat');
  });

  await t.test('superadmin ordena/compon exactament quatre entrades; el DTO públic no filtra updated_by i el SELECT directe de taula es denega', async () => {
    const changed = canonical(); changed.principals = ['mercat', 'xat', 'pobles', 'mur'];
    assert.deepEqual(await saveCanonical(changed, 0), { versio: 1, mode: changed });
    const publicDto = await read({ uid: null, role: 'anon' });
    assert.deepEqual(publicDto.canonic, { versio: 1, mode: changed });
    assert.equal(Object.hasOwn(publicDto.canonic, 'updated_by'), false);
    for (const options of [{ uid: null, role: 'anon' }, { uid: B, role: 'authenticated' }, { uid: A, role: 'authenticated', aal: 'aal2' }]) {
      await assert.rejects(asClient(pg, options, 'select tenant_id,id,mode,versio,updated_at from public.menu_control_modes_canonics'), code('42501'));
      await assert.rejects(asClient(pg, options, 'select updated_by from public.menu_control_modes_canonics'), code('42501'));
    }
  });

  await t.test('dues persones i dos pobles aïllen modes; el servidor deriva user_id d’auth.uid i denega SELECT directe', async () => {
    await savePersonal(state('personal', 'Anna'), 0);
    await savePersonal(state('personal', 'Bernat'), 0, { uid: B });
    assert.equal((await read()).personal.estat.modes[0].nom, 'Anna');
    assert.equal((await read({ uid: B })).personal.estat.modes[0].nom, 'Bernat');
    assert.equal((await read({}, U)).personal.versio, 0);
    for (const options of [{ uid: null, role: 'anon' }, { uid: B, role: 'authenticated' }, { uid: A, role: 'authenticated', aal: 'aal2' }]) {
      await assert.rejects(asClient(pg, options, 'select user_id,estat from public.menu_control_modes_usuaris'), code('42501'));
    }
    await assert.rejects(savePersonal({ ...state(), user_id: B }, 1), code('22023'));
    await assert.rejects(savePersonal(state(), 0, { uid: null }), code('42501'));
  });

  await t.test('F6 · MENU_SCOPE (22023) en save_canonical, save_personal i reset quan p_tenant_id no existix a public.towns', async () => {
    await assert.rejects(saveCanonical(canonical(), 0, {}, MISSING), scopeError);
    await assert.rejects(savePersonal(state(), 0, {}, MISSING), scopeError);
    await assert.rejects(reset(0, {}, MISSING), scopeError);
    await assert.rejects(saveCanonical(canonical(), 0, {}, null), scopeError);
    await assert.rejects(savePersonal(state(), 0, {}, null), scopeError);
    await assert.rejects(reset(0, {}, null), scopeError);
  });

  await t.test('F6 + B2 + B4 · quarantena de baixa (profiles.baixa_demanada_at), compte SDP-REG-900 sense fila a public.profiles i reset(0) en fred', async () => {
    const verB = (await read({ uid: B })).personal.versio;
    await pg.query('update public.profiles set baixa_demanada_at=now() where id=$1', [B]);
    try {
      await assert.rejects(savePersonal(state('baixa-b', 'Bloquejat'), verB, { uid: B }), code('42501'));
      await assert.rejects(reset(verB, { uid: B }), code('42501'));
    } finally {
      await pg.query('update public.profiles set baixa_demanada_at=null where id=$1', [B]);
    }
    assert.equal((await read({ uid: B })).personal.versio, verB);

    const verCanon = (await read()).canonic.versio;
    await pg.query('update public.profiles set baixa_demanada_at=now() where id=$1', [A]);
    try {
      await assert.rejects(saveCanonical(canonical(), verCanon), code('42501'));
    } finally {
      await pg.query('update public.profiles set baixa_demanada_at=null where id=$1', [A]);
    }

    // B2 + B4: compte autenticat d'auth.users sense fila materialitzada a public.profiles (SDP-REG-900) + reset(0) en fred
    const SENSE_PERFIL = id(55);
    await pg.query('insert into auth.users(id,email,raw_user_meta_data) values($1,$2,$3)', [
      SENSE_PERFIL,
      `${SENSE_PERFIL}@example.invalid`,
      { full_name: 'Compte Sense Perfil', tenant_id: T, accepta_rgpd: true }
    ]);
    await pg.query('delete from public.profiles where id=$1', [SENSE_PERFIL]);
    const profCount = (await pg.query('select count(*)::integer n from public.profiles where id=$1', [SENSE_PERFIL])).rows[0].n;
    assert.equal(profCount, 0, 'El compte SDP-REG-900 no té fila a public.profiles');

    const fredReset = await reset(0, { uid: SENSE_PERFIL });
    assert.equal(fredReset.personal.versio, 1);
    assert.deepEqual(fredReset.personal.estat, { modes: [], actiuId: null });

    const desatSensePerfil = await savePersonal(state('sense-perfil', 'Menú Sense Perfil'), 1, { uid: SENSE_PERFIL });
    assert.equal(desatSensePerfil.versio, 2);
    assert.equal(desatSensePerfil.estat.modes[0].nom, 'Menú Sense Perfil');
  });

  await t.test('RLS activa sense polítiques FOR ALL/SELECT obertes i mínim privilegi en taules i funcions', async () => {
    for (const table of ['menu_control_modes_canonics', 'menu_control_modes_usuaris']) {
      const row = (await pg.query('select relrowsecurity from pg_class where oid=$1::regclass', [`public.${table}`])).rows[0];
      assert.equal(row.relrowsecurity, true);
      const pols = (await pg.query('select count(*)::integer n from pg_policies where schemaname=$1 and tablename=$2', ['public', table])).rows[0];
      assert.equal(pols.n, 0, `Cap política directa sobre ${table}: accés 100 % via RPC SECURITY DEFINER`);
      for (const role of ['anon', 'authenticated', 'service_role']) {
        for (const priv of ['SELECT', 'INSERT', 'UPDATE', 'DELETE']) {
          const allowed = (await pg.query('select has_table_privilege($1,$2,$3) ok', [role, `public.${table}`, priv])).rows[0];
          assert.equal(allowed.ok, false, `${role} no pot tindre ${priv} directe sobre ${table}`);
        }
      }
      await assert.rejects(asClient(pg, { uid: B }, `delete from public.${table}`), code('42501'));
    }
    for (const name of ['menu_control_save_canonical(uuid,jsonb,bigint)', 'menu_control_save_personal(uuid,jsonb,bigint)', 'menu_control_reset(uuid,bigint)']) {
      const privileges = (await pg.query("select has_function_privilege('anon',$1,'execute') anon,has_function_privilege('service_role',$1,'execute') service", [`public.${name}`])).rows[0];
      assert.equal(privileges.anon, false); assert.equal(privileges.service, false);
    }
    await assert.rejects(asClient(pg, { uid: B }, "insert into public.menu_control_modes_usuaris(user_id,tenant_id,estat,versio) values($1,$2,$3,1)", [A, U, state()]), code('42501'));
    const funcs = (await pg.query("select proconfig from pg_proc where pronamespace='public'::regnamespace and proname like 'menu_control_%'")).rows;
    assert.equal(funcs.length, 4); assert.ok(funcs.every(fn => fn.proconfig?.includes('search_path=""')));
  });

  await t.test('JSONB tancat: tipus primitius, IDs/grups permesos, partició única i notes dins Sistema', async () => {
    const invalid = [null, [], { ...canonical(), role: 'superadmin' }, { ...canonical(), nom: {} }, { ...canonical(), principals: [null, 'mur', 'mercat', 'pobles'] },
      { ...canonical(), principals: ['xat', 'xat', 'mercat', 'pobles'] }, { ...canonical(), principals: ['xat', 'mur', 'mercat', 'legal'] },
      { ...canonical(), grups: [{ id: '__proto__', entrades: canonical().grups[0].entrades }] }, { ...canonical(), grups: [{ ...canonical().grups[0], role: 'admin' }] },
      { ...canonical(), grups: [{ id: 'sistema', entrades: canonical().grups[0].entrades.slice(1) }], ocultes: ['notes'] },
      { ...canonical(), grups: [{ id: null, entrades: canonical().grups[0].entrades }] }, { ...canonical(), nom: 'Un altre mode de sèrie' }];
    for (const value of invalid) await assert.rejects(saveCanonical(value, 1), code('22023'));
    for (const value of [{ ...state(), actiuId: 'missing' }, { ...state(), actiuId: {} }, { ...state(), actiuId: 'soc-de-poble' },
      { modes: [canonical()], actiuId: null }, { modes: [mode(), mode()], actiuId: null }, { modes: {}, actiuId: null }]) await assert.rejects(savePersonal(value, 1), code('22023'));
    const polluted = JSON.parse('{"modes":[],"actiuId":null,"__proto__":{"admin":true}}'); await assert.rejects(savePersonal(polluted, 1), code('22023'));
  });

  await t.test('noms NFC, UTF-16 i controls concorden amb el contracte JS sense coaccionar objectes', async () => {
    for (const nom of ['<b>', ' Café', 'Café ', 'Cafe\u0301', 'a\u0001b', 'a\u0080b', 'a\u2028b', 'a\u2029b', 'a\u200db', 'a\u00adb', '🙂'.repeat(33)])
      await assert.rejects(savePersonal(state('invalid-name', nom), 0, {}, U), code('22023'));
    for (const nom of ['Café', 'İ i · ΟΣ οσ', '🙂'.repeat(32)]) {
      const version = (await read({}, U)).personal.versio;
      assert.equal((await savePersonal(state('unicode-name', nom), version, {}, U)).estat.modes[0].nom, nom);
    }
    for (const nom of ['\ud800', '\udfff']) {
      assert.throws(() => normalitzaModeMenuControl(mode('surrogate', nom)), 'El client refusa Unicode que JSONB no pot representar');
      await assert.rejects(savePersonal(state('surrogate', nom), 0, {}, U), code('22P02'));
    }
  });

  await t.test('CAS local al servidor: dos escriptures amb la mateixa versió no es trepitgen', async () => {
    const old = (await read()).personal.versio;
    const results = await Promise.allSettled([savePersonal(state('race-a'), old), savePersonal(state('race-b'), old)]);
    assert.equal(results.filter(x => x.status === 'fulfilled').length, 1);
    assert.equal(results.find(x => x.status === 'rejected').reason.code, 'PT409');
    await assert.rejects(savePersonal(state(), old), code('PT409'));
  });

  await t.test('paritat JS→SQL→DTO: NFC, 12 modes, grups buits, ocultes i canònic actual després de restaurar', async () => {
    const cafe = normalitzaModeMenuControl(mode('parity-cafe', '  Cafe\u0301  '));
    assert.equal(cafe.nom, 'Café');
    const unicode = normalitzaModeMenuControl(mode('parity-unicode', '🙂'.repeat(32)));
    const hidden = normalitzaModeMenuControl({ id: 'parity-hidden', nom: 'Tot dins o amagat', principals: [],
      grups: [{ id: 'personal', entrades: [] }, { id: 'sistema', entrades: ['notes'] }],
      ocultes: ['xat', 'mur', 'mercat', 'pobles', 'calendari', 'mapa', 'multimedia', 'dispositius', 'disseny', 'wikidepoble'] });
    const twelve = normalitzaEstatModesMenuControl({ modes: [cafe, unicode, hidden, ...Array.from({ length: 9 }, (_, i) => mode(`parity-${i}`))], actiuId: cafe.id });
    const version = (await read({}, U)).personal.versio;
    const saved = await savePersonal(twelve, version, {}, U);
    assert.deepEqual(saved.estat, twelve);
    const loaded = normalitzaRespostaModesMenu(await read({}, U));
    assert.equal(resolModeActiuMenu(loaded).id, cafe.id);
    await assert.rejects(savePersonal({ ...twelve, modes: [...twelve.modes, mode('thirteen')] }, version + 1, {}, U), code('22023'));
    await reset(saved.versio, {}, U);
    const nextCanonical = canonical(); nextCanonical.principals = ['disseny', 'mur', 'mercat', 'pobles'];
    nextCanonical.grups[0].entrades = nextCanonical.grups[0].entrades.filter(x => x !== 'disseny'); nextCanonical.grups[0].entrades.push('xat');
    await saveCanonical(normalitzaModeMenuControl(nextCanonical, { canonic: true }), 0, {}, U);
    const restored = normalitzaRespostaModesMenu(await read({}, U));
    assert.equal(restored.personal.estat.actiuId, null); assert.equal(restored.personal.estat.modes.length, 12);
    assert.deepEqual(resolModeActiuMenu(restored), nextCanonical);
    assert.equal(resolModeActiuMenu(restored).grups[0].entrades.includes('notes'), true);
  });

  await t.test('límit de dotze modes és real i restaurar en un clic preserva modes però seguix el canònic vigent', async () => {
    let current = (await read()).personal;
    const maximum = { modes: Array.from({ length: 12 }, (_, i) => mode(`mode-${i}`, `Mode ${i}`)), actiuId: 'mode-11' };
    current = await savePersonal(maximum, current.versio); assert.equal(current.estat.modes.length, 12);
    const thirteen = { modes: [...maximum.modes, mode('mode-12')], actiuId: null };
    await assert.rejects(savePersonal(thirteen, current.versio), code('22023'));
    const latestCanonical = canonical(); latestCanonical.principals = ['pobles', 'mercat', 'mur', 'xat'];
    await saveCanonical(latestCanonical, 1);
    const restored = await reset(current.versio); assert.equal(restored.personal.estat.actiuId, null); assert.deepEqual(restored.personal.estat.modes, maximum.modes);
    assert.deepEqual(restored.canonic.mode, latestCanonical, 'L’ACK de restaurar conté el mode canònic actual, sense una segona lectura');
    assert.deepEqual((await read()).canonic.mode, latestCanonical);
    await assert.rejects(reset(current.versio), code('PT409'));
  });

  await t.test('reaplicar DDL no canvia dades, versions ni autoria del mode de sèrie', async () => {
    const before = await read(); await pg.exec(SQL); assert.deepEqual(await read(), before);
    const internal = (await pg.query('select updated_by from public.menu_control_modes_canonics where tenant_id=$1', [T])).rows[0]; assert.equal(internal.updated_by, A);
  });

  await t.test('E2E adaptador neutral → RPC → PostgreSQL: ACK tipat, CAS i restauració amb canònic remot actual', async () => {
    const signatures = new Map([
      ['menu_control_read', ['p_tenant_id']], ['menu_control_save_canonical', ['p_tenant_id', 'p_mode', 'p_expected_version']],
      ['menu_control_save_personal', ['p_tenant_id', 'p_state', 'p_expected_version']], ['menu_control_reset', ['p_tenant_id', 'p_expected_version']]
    ]);
    const create = who => creaAdaptadorModesMenuControl({
      getContext: () => ({ userId: who, tenantId: U, endpoint: 'https://model-b.example', mode: 'remote', config: {} }),
      capturaSessio: () => () => {},
      rpc: (name, payload) => {
        assert.ok(signatures.has(name), 'Nom RPC de la llista tancada');
        const fields = signatures.get(name); assert.deepEqual(Object.keys(payload).sort(), [...fields].sort());
        return rpc(name, fields.map(key => payload[key]), { uid: who });
      }
    });
    const person = create(B), admin = create(A);
    try {
      const initial = await person.lligModesMenuControl(); assert.equal(initial.personal.versio, 0);
      const saved = await person.desaModesMenuControlUsuari(state('e2e', 'Lector E2E'), 0);
      assert.equal(saved.versio, 1); assert.equal(saved.estat.actiuId, 'e2e');
      const adminInitial = await admin.lligModesMenuControl();
      const latest = canonical(); latest.principals = ['pobles', 'mur', 'mercat', 'xat'];
      const publicAck = await admin.desaModeMenuControl(latest, adminInitial.canonic.versio);
      assert.deepEqual(publicAck.mode, latest);
      const resetAck = await person.restauraModeMenuControl(saved.versio);
      assert.equal(resetAck.personal.estat.actiuId, null); assert.equal(resetAck.personal.estat.modes.length, 1);
      assert.deepEqual(resolModeActiuMenu(resetAck), latest, 'Restauració completa en una sola RPC, sense mostrar el canònic antic');
      const after = await person.lligModesMenuControl();
      assert.deepEqual(resolModeActiuMenu(after), latest); assert.equal(after.canonic.versio, publicAck.versio);
      await assert.rejects(person.desaModesMenuControlUsuari(state('stale-e2e'), saved.versio), code('MODES_MENU_CONFLICTE'));
      assert.deepEqual((await person.lligModesMenuControl()).personal, resetAck.personal, 'Cap ACK fals després del conflicte real PostgreSQL');
      await assert.rejects(person.desaModeMenuControl(canonical(), publicAck.versio), code('42501'));
    } finally { person.destroy(); admin.destroy(); }
  });
  await t.test('B1 · forma exacta d’ErrorSupabase (sqlstate="PT409", code=undefined, postgrestCode=undefined) es traduïx a MODES_MENU_CONFLICTE', async () => {
    const remot = creaAdaptadorModesMenuControl({
      getContext: () => ({ userId: B, tenantId: T, endpoint: 'https://supabase.socdepoble.invalid', mode: 'remote', config: {} }),
      capturaSessio: () => () => {},
      rpc: async () => {
        const failure = new Error('Supabase 409: {"code":"PT409","message":"MENU_VERSION"}');
        failure.name = 'ErrorSupabase';
        failure.status = 409;
        failure.sqlstate = 'PT409';
        throw failure;
      }
    });
    try {
      await assert.rejects(
        remot.desaModesMenuControlUsuari(state('pt409-sqlstate', 'Conflicte PostgREST'), 0),
        code('MODES_MENU_CONFLICTE')
      );
    } finally {
      remot.destroy();
    }
  });

  await t.test('RGPD · exporta_les_meues_dades() aïlla menu_control_modes per persona, omet canònics i és 100 % idempotent en reaplicar SQL', async () => {
    await pg.exec('alter table auth.users add column if not exists created_at timestamptz default now(), add column if not exists last_sign_in_at timestamptz');
    const expectedFor = async who => (await pg.query(
      `select coalesce(jsonb_agg(jsonb_build_object(
        'tenant_id',m.tenant_id,'estat',m.estat,'versio',m.versio,'updated_at',m.updated_at
      ) order by m.updated_at,m.tenant_id),'[]'::jsonb) as rows
      from public.menu_control_modes_usuaris m where m.user_id=$1`,
      [who]
    )).rows[0].rows;

    const expA = await expectedFor(A);
    const expB = await expectedFor(B);
    assert.ok(expA.length >= 1 && expB.length >= 1, 'Anna i Bernat tenen files personals vives');

    const dtoA = await rpc('exporta_les_meues_dades', [], { uid: A });
    const dtoB = await rpc('exporta_les_meues_dades', [], { uid: B });
    assert.equal(dtoA.format, 'socdepoble.exportacio.v1');
    assert.equal(dtoB.format, 'socdepoble.exportacio.v1');
    assert.deepEqual(dtoA.menu_control_modes, expA);
    assert.deepEqual(dtoB.menu_control_modes, expB);
    assert.notDeepEqual(dtoA.menu_control_modes, dtoB.menu_control_modes);
    assert.equal(Object.hasOwn(dtoA, 'menu_control_modes_canonics'), false);
    assert.equal(Object.hasOwn(dtoB, 'menu_control_modes_canonics'), false);

    for (const entry of [...dtoA.menu_control_modes, ...dtoB.menu_control_modes]) {
      assert.deepEqual(Object.keys(entry).sort(), ['estat', 'tenant_id', 'updated_at', 'versio']);
      assert.equal(entry.estat.modes.some(m => m.id === 'soc-de-poble'), false);
    }
    for (const fn of ['private.exporta_les_meues_dades_base_r33()', 'private.exporta_les_meues_dades_base_abans_cx29()']) {
      for (const role of ['anon', 'authenticated', 'service_role']) {
        const priv = (await pg.query('select has_function_privilege($1,$2,$3) ok', [role, fn, 'execute'])).rows[0];
        assert.equal(priv.ok, false, `${role} no pot executar directament ${fn}`);
      }
    }
    await assert.rejects(rpc('exporta_les_meues_dades', [], { uid: null, role: 'anon', aal: null }), code('42501'));

    await pg.exec(SQL);
    const dtoAReplay = await rpc('exporta_les_meues_dades', [], { uid: A });
    const dtoBReplay = await rpc('exporta_les_meues_dades', [], { uid: B });
    assert.deepEqual(dtoAReplay.menu_control_modes, expA);
    assert.deepEqual(dtoBReplay.menu_control_modes, expB);

    /* Costura final v1.2.29 · La «Verificació posterior» de la capçalera, tal com la llegirà el Mestre, també
       comprova que el cim de l'exportació RGPD porta menu_control_modes; i cau si un altre embolcall hi passa al damunt. */
    const linies = SQL.split('\n');
    const posterior = linies[linies.findIndex(l => /^-- Verificació posterior \(lectura\):/.test(l)) + 1].replace(/^--\s*/, '');
    // REV3-CX2-POST · La lectura busca la clau literal del DTO, com la postcondició; abans era position('menu_control_modes' in …),
    // que també casa amb el nom de la taula public.menu_control_modes_usuaris.
    assert.match(posterior, /~ '''menu_control_modes''\\s\*,'/);
    assert.doesNotMatch(posterior, /position\('menu_control_modes' in/);
    assert.equal((await pg.query(posterior)).rows[0].v1229_modes_menu_rpc_only, true);
    await pg.exec(`begin;
      alter function private.exporta_les_meues_dades_base_r33() rename to exporta_les_meues_dades_prova_cim;
      create function private.exporta_les_meues_dades_base_r33() returns jsonb language sql stable as $f$ select private.exporta_les_meues_dades_base_abans_cx29() $f$;`);
    try {
      assert.equal((await pg.query(posterior)).rows[0].v1229_modes_menu_rpc_only, false);
    } finally {
      await pg.exec('rollback');
    }
    assert.equal((await pg.query(posterior)).rows[0].v1229_modes_menu_rpc_only, true);

    /* Costura final v1.2.29 (REV2-CX2-01 de la segona revisió hostil) · La postcondició SDP-CX29-EXPORT-003 no es pot
       disparar amb cap estat de dades: l'embolcall sempre es recrea amb la clau. És una guarda defensiva contra una
       edició futura de la migració, i ací es dispara amb eixa edició: la mateixa migració amb un embolcall que ja no
       afig menu_control_modes avorta amb 55000 i no deixa cap rastre (el cim, el cos i l'exportació no canvien). */
    const senseClau = SQL.replace(/ {2}return base\|\|jsonb_build_object\('menu_control_modes'[\s\S]*?where m\.user_id=actor\)\);\n/, '  return base;\n');
    assert.notEqual(senseClau, SQL, 'La prova ha de poder llevar la clau de l\'embolcall');
    const cim = async () => (await pg.query(
      "select p.oid::int as oid, md5(p.prosrc) as cos from pg_catalog.pg_proc p where p.oid = to_regprocedure('private.exporta_les_meues_dades_base_r33()')",
    )).rows[0];
    const cimAbans = await cim();
    try {
      await assert.rejects(pg.exec(senseClau), e => e.code === '55000' && /SDP-CX29-EXPORT-003/.test(e.message));
    } finally {
      await pg.exec('rollback');
    }
    assert.deepEqual(await cim(), cimAbans, 'La postcondició desfà el renom i el cos de l\'embolcall');
    assert.equal(await pg.query("select to_regprocedure('private.exporta_les_meues_dades_embolcall_cx29()') is null as net").then(r => r.rows[0].net), true);
    assert.deepEqual((await rpc('exporta_les_meues_dades', [], { uid: A })).menu_control_modes, expA);

    /* Costura final v1.2.29 (REV3-CX2-POST de la tercera revisió hostil) · La subcadena menu_control_modes també és dins
       del nom de la taula public.menu_control_modes_usuaris: un embolcall que llig la taula però publica el DTO amb una
       altra clau passava la postcondició. Roja amb position('menu_control_modes' in prosrc); verda amb la clau literal
       ('menu_control_modes' seguida de la coma del jsonb_build_object). */
    const taulaSenseClau = SQL.replace("return base||jsonb_build_object('menu_control_modes',", "return base||jsonb_build_object('modes_del_menu',");
    assert.notEqual(taulaSenseClau, SQL, 'La prova ha de poder canviar la clau del DTO');
    assert.match(taulaSenseClau, /from public\.menu_control_modes_usuaris m where m\.user_id=actor/, 'L\'embolcall continua llegint la taula');
    const cimAbansClau = await cim();
    try {
      await assert.rejects(pg.exec(taulaSenseClau), e => e.code === '55000' && /SDP-CX29-EXPORT-003/.test(e.message));
    } finally {
      await pg.exec('rollback');
    }
    assert.deepEqual(await cim(), cimAbansClau, 'La postcondició desfà l\'embolcall amb una altra clau');
    const dtoClau = await rpc('exporta_les_meues_dades', [], { uid: A });
    assert.deepEqual(dtoClau.menu_control_modes, expA);
    assert.equal(Object.hasOwn(dtoClau, 'modes_del_menu'), false);
  });
});

test('IDEA-396 · F6 embedded-postgres natiu: denegació SELECT directe, MENU_SCOPE (22023), quarantena de baixa i 4 RPC vives', { timeout: 180000 }, async t => {
  const cluster = await startLocalPostgres();
  t.after(() => cluster.close());
  const db = cluster.db;
  const plan = creaPlaMigracions();
  const end = plan.migrations.findIndex(m => m.version === '20261127010000');
  assert.ok(end >= 0, 'Versió base 20261127010000 present al catàleg');
  plan.migrations = plan.migrations.slice(0, end + 1);
  await db.query(generaSql(plan, await preparaHidratacio(), { advisoryLock: false }));
  // REV3-CX2-COB (b) · Els GRANT per defecte de Supabase sobre les taules noves del public, com a la prova PGlite.
  await db.query('alter default privileges in schema public grant all on tables to anon, authenticated, service_role');
  // REV3B-CX2-FUNCACL · I sobre les funcions noves del public; l'ACL de funcions en crear es fotografia ací.
  await db.query(DEFAULT_PRIVILEGES_FUNCIONS);
  await db.query(SQL);
  const execucionsEnCrear = await execucionsMenu((sql, args) => db.query(sql, args));

  await db.query("insert into public.towns(id,slug,name) values($1,'menu-native-test','Poble Natiu'),($2,'menu-native-other','Altre Natiu')", [T, U]);
  for (const [who, name] of [[A, 'Anna Natiu'], [B, 'Bernat Natiu']]) {
    await db.query('insert into auth.users(id,email,email_confirmed_at,raw_user_meta_data) values($1,$2,now(),$3)',
      [who, `${who}@example.invalid`, { full_name: name, tenant_id: T, accepta_rgpd: true }]);
  }
  await db.query("insert into public.user_platform_roles(user_id,role) values($1,'superadmin')", [A]);

  const s1 = await cluster.connect(), s2 = await cluster.connect();
  const rpcOn = (client, name, args, opts = {}) =>
    asNativeClient(client, { uid: A, role: 'authenticated', aal: 'aal2', ...opts },
      `select public.${name}(${args.map((_, i) => `$${i + 1}`).join(',')}) dto`, args).then(rows => rows[0].dto);

  await t.test('(a) denegació de SELECT directe sobre taules a anon i authenticated', async () => {
    for (const table of ['menu_control_modes_canonics', 'menu_control_modes_usuaris']) {
      for (const opts of [{ uid: null, role: 'anon', aal: null }, { uid: B, role: 'authenticated', aal: 'aal1' }, { uid: A, role: 'authenticated', aal: 'aal2' }]) {
        await assert.rejects(asNativeClient(s1, opts, `select * from public.${table}`), code('42501'));
      }
    }
    // REV3-CX2-COB (b) · Creades amb els GRANT per defecte de Supabase, cap rol de l'API no hi té cap privilegi directe.
    const directes = (await db.query(
      `select r.rolname, t.taula, p.privilegi
         from unnest(array['public.menu_control_modes_canonics','public.menu_control_modes_usuaris']) t(taula),
              unnest(array['SELECT','INSERT','UPDATE','DELETE','TRUNCATE','REFERENCES','TRIGGER']) p(privilegi), pg_roles r
        where r.rolname in ('anon','authenticated','service_role') and has_table_privilege(r.oid, t.taula::regclass, p.privilegi)`)).rows;
    assert.deepEqual(directes, []);
  });

  await t.test('(b) MENU_SCOPE (22023) quan p_tenant_id no existix a public.towns en read, save_canonical, save_personal i reset', async () => {
    await assert.rejects(rpcOn(s1, 'menu_control_read', [MISSING], { uid: null, role: 'anon' }), scopeError);
    await assert.rejects(rpcOn(s1, 'menu_control_save_canonical', [MISSING, canonical(), 0]), scopeError);
    await assert.rejects(rpcOn(s1, 'menu_control_save_personal', [MISSING, state(), 0], { uid: B }), scopeError);
    await assert.rejects(rpcOn(s1, 'menu_control_reset', [MISSING, 0], { uid: B }), scopeError);
  });

  await t.test('(c) quarantena de baixa i funcionament intacte + CAS concurrent de les 4 RPC en PostgreSQL natiu', async () => {
    const changed = canonical(); changed.principals = ['pobles', 'mercat', 'mur', 'xat'];
    const canAck = await rpcOn(s1, 'menu_control_save_canonical', [T, changed, 0]);
    assert.deepEqual(canAck, { versio: 1, mode: changed });
    assert.deepEqual((await rpcOn(s1, 'menu_control_read', [T], { uid: null, role: 'anon' })).canonic, { versio: 1, mode: changed });

    // Cursa concurrent real en 2 connexions PostgreSQL natives amb pg_advisory_xact_lock
    const races = await Promise.allSettled([
      rpcOn(s1, 'menu_control_save_personal', [T, state('natiu-1', 'Primer'), 0], { uid: B }),
      rpcOn(s2, 'menu_control_save_personal', [T, state('natiu-2', 'Segon'), 0], { uid: B }),
    ]);
    assert.equal(races.filter(r => r.status === 'fulfilled').length, 1);
    assert.equal(races.find(r => r.status === 'rejected').reason.code, 'PT409');

    // Quarantena de baixa de Bernat bloqueja save_personal i reset (42501)
    await db.query('update public.profiles set baixa_demanada_at=now() where id=$1', [B]);
    try {
      await assert.rejects(rpcOn(s1, 'menu_control_save_personal', [T, state('baixa'), 1], { uid: B }), code('42501'));
      await assert.rejects(rpcOn(s1, 'menu_control_reset', [T, 1], { uid: B }), code('42501'));
    } finally {
      await db.query('update public.profiles set baixa_demanada_at=null where id=$1', [B]);
    }

    // Restaurar en un clic després d'alçar la quarantena
    const resetDto = await rpcOn(s1, 'menu_control_reset', [T, 1], { uid: B });
    assert.equal(resetDto.personal.versio, 2);
    assert.equal(resetDto.personal.estat.actiuId, null);
    assert.deepEqual(resetDto.canonic.mode, changed);
  });

  await t.test('(d) exportació RGPD en PostgreSQL natiu: aïllament Anna vs Bernat, sense canònics i idempotència 100 % sense recursió', async () => {
    await db.query('alter table auth.users add column if not exists created_at timestamptz default now(), add column if not exists last_sign_in_at timestamptz');
    await rpcOn(s1, 'menu_control_save_personal', [T, state('anna-natiu-t', 'Anna Natiu T'), 0], { uid: A });
    await rpcOn(s1, 'menu_control_save_personal', [U, state('anna-natiu-u', 'Anna Natiu U'), 0], { uid: A });

    const expectedNative = async who => (await db.query(
      `select coalesce(jsonb_agg(jsonb_build_object(
        'tenant_id',m.tenant_id,'estat',m.estat,'versio',m.versio,'updated_at',m.updated_at
      ) order by m.updated_at,m.tenant_id),'[]'::jsonb) as rows
      from public.menu_control_modes_usuaris m where m.user_id=$1`,
      [who]
    )).rows[0].rows;

    const expA = await expectedNative(A);
    const expB = await expectedNative(B);
    assert.equal(expA.length, 2);
    assert.equal(expB.length, 1);

    const dtoA = await rpcOn(s1, 'exporta_les_meues_dades', [], { uid: A });
    const dtoB = await rpcOn(s1, 'exporta_les_meues_dades', [], { uid: B });
    assert.equal(dtoA.format, 'socdepoble.exportacio.v1');
    assert.equal(dtoB.format, 'socdepoble.exportacio.v1');
    assert.deepEqual(dtoA.menu_control_modes, expA);
    assert.deepEqual(dtoB.menu_control_modes, expB);
    assert.notDeepEqual(dtoA.menu_control_modes, dtoB.menu_control_modes);
    assert.equal(Object.hasOwn(dtoA, 'menu_control_modes_canonics'), false);
    assert.equal(Object.hasOwn(dtoB, 'menu_control_modes_canonics'), false);

    for (const entry of [...dtoA.menu_control_modes, ...dtoB.menu_control_modes]) {
      assert.deepEqual(Object.keys(entry).sort(), ['estat', 'tenant_id', 'updated_at', 'versio']);
      assert.equal(entry.estat.modes.some(m => m.id === 'soc-de-poble'), false);
    }
    await assert.rejects(rpcOn(s1, 'exporta_les_meues_dades', [], { uid: null, role: 'anon', aal: null }), code('42501'));

    // Reaplicar tota la migració SQL per segona vegada en PostgreSQL natiu i verificar absència de recursió infinita
    await db.query(SQL);
    const dtoAReplay = await rpcOn(s1, 'exporta_les_meues_dades', [], { uid: A });
    const dtoBReplay = await rpcOn(s2, 'exporta_les_meues_dades', [], { uid: B });
    assert.deepEqual(dtoAReplay.menu_control_modes, expA);
    assert.deepEqual(dtoBReplay.menu_control_modes, expB);
  });

  await t.test('(e) REV3B-CX2-FUNCACL · amb els default privileges de funcions de Supabase, l’EXECUTE de les RPC i dels ajudants és exactament el declarat, en crear i en reaplicar', async () => {
    const query = (sql, args) => db.query(sql, args);
    await db.query(`begin; ${CONTROL_FUNCIO}`);
    try {
      for (const role of ROLS_API)
        assert.equal((await db.query("select has_function_privilege($1,'public.menu_control_prova_funcacl()','EXECUTE') ok", [role])).rows[0].ok, true, `${role} rep EXECUTE per defecte`);
    } finally {
      await db.query('rollback');
    }
    assert.deepEqual(execucionsEnCrear, EXECUTE_DECLARAT, 'Creades amb els default privileges, només queda l’EXECUTE declarat');
    await db.query(GRANT_FUNCIONS_SUPABASE);
    assert.equal((await execucionsMenu(query)).length, FUNCIONS_MENU.length * ROLS_API.length, 'Fixture: totes les funcions tenen els GRANT abans de reaplicar');
    await db.query(SQL);
    assert.deepEqual(await execucionsMenu(query), EXECUTE_DECLARAT, 'Reaplicada, la migració torna a l’EXECUTE declarat');
  });
});
