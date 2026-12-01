/* F04 (auditoria T5 de seguretat, 261201) · Regressió de 2611080432_xat_lliurament_i_presencia.sql, que
   fins ara no tenia cap prova del sostre ni de la tombstone. Les mateixes assercions corren sobre dos
   motors, com tests/r3213-pf03-lssi-postgres.test.mjs:
     · PostgreSQL 18.6 natiu (embedded-postgres) amb el catàleg sencer en l'ordre del verificador:
       l'estat final del catàleg, també les migracions encara no aplicades a Producció;
     · PGlite (SDP_PGLITE_MODULE) amb el catàleg fins a 2611080432: la migració aïllada.
   Cap migració posterior redefinix les tres RPC ni els dos ajudants privats (la prova estàtica ho fixa),
   de manera que el resultat del catàleg sencer continua sent atribuïble a 2611080432.
   Casos (spec de seguretat §1.1):
     (a) sostre de 32 instàncies per (fil, persona): la 33a cau amb 54000 SDP-XAT-429, una instància
         existent continua renovant i la purga d'un dia torna a fer lloc;
     (b) tombstone: una revisió vella (o igual) no reescriu escrivint, vigent_fins ni actualitzat_al;
     (c) fils de canal i de comunitat → 42501 SDP-XAT-006, sense cap fila;
     (d) no participant, participant eixit i sessió sense subjecte → 42501;
     (e) anon sense EXECUTE (permission denied for function); authenticated sí; PUBLIC i service_role no;
     (f) bloqueig persona↔persona, en qualsevol dels dos sentits: xat_ritme no mostra la presència de l'altre;
     (g) xat_marca_rebut amb 2^53-1 → rebut_fins_seq = ultim_seq, mai més; un valor menor no recula; fora
         de rang → 22023 SDP-XAT-009.
   Les escriptures de l'API van amb el rol i el JWT de la petició, com PostgREST; les del servidor, sense
   cap petició. Cap servei remot. */
import assert from 'node:assert/strict';
import { pathToFileURL } from 'node:url';
import test from 'node:test';
import { creaPlaMigracions, generaSql, preparaHidratacio } from '../tooling/node0/hidrata-postgres-node0.mjs';
import { startLocalPostgres } from './fixtures/postgres-local.mjs';

const VERSIO = '2611080432';
const MIGRACIO = '2611080432_xat_lliurament_i_presencia.sql';
const RPC = ['public.xat_presencia(uuid,uuid,bigint,boolean)', 'public.xat_ritme(uuid)', 'public.xat_marca_rebut(uuid,bigint)'];
const AJUDANTS = ['private.xat_ritme_autoritza(uuid)', 'private.xat_ritme_es_bot(uuid,uuid)'];
const id = n => `04320000-0000-4000-8000-${String(n).padStart(12, '0')}`;
const instancia = n => `04329000-0000-4000-8000-${String(n).padStart(12, '0')}`;
const TOWN = id(1);
const ANNA = id(11), BERNAT = id(12), CARME = id(13), DAVID = id(14), ELENA = id(15);
const DIRECTE = id(101), GRUP = id(102), CANAL = id(103), COMUNITAT = id(104);
const MAX_SEGUR = '9007199254740991'; // 2^53-1, el sostre del contracte JS
const codi = (esperat, prefix) => e => {
  assert.equal(e.code, esperat, e.message);
  if (prefix) assert.ok(String(e.message).startsWith(prefix), e.message);
  return true;
};

/* Les definicions que han de viure només a 2611080432, i cap ALTER FUNCTION posterior sobre elles. */
const DEFINICIONS = [
  /create\s+(?:or\s+replace\s+)?function\s+public\.xat_presencia\s*\(/i,
  /create\s+(?:or\s+replace\s+)?function\s+public\.xat_ritme\s*\(/i,
  /create\s+(?:or\s+replace\s+)?function\s+public\.xat_marca_rebut\s*\(/i,
  /create\s+(?:or\s+replace\s+)?function\s+private\.xat_ritme_autoritza\s*\(/i,
  /create\s+(?:or\s+replace\s+)?function\s+private\.xat_ritme_es_bot\s*\(/i,
  /create\s+table\s+(?:if\s+not\s+exists\s+)?private\.xat_presencia\b/i
];
const ALTERACIONS = /alter\s+function\s+(?:public\.(?:xat_presencia|xat_ritme|xat_marca_rebut)|private\.xat_ritme_(?:autoritza|es_bot))\b/i;

test('F04 · 2611080432 és l’única migració que definix la presència, el ritme i el rebut', () => {
  const plan = creaPlaMigracions();
  const propia = plan.migrations.filter(m => m.file === MIGRACIO);
  assert.equal(propia.length, 1, 'la migració és al catàleg');
  for (const patro of DEFINICIONS) {
    assert.match(propia[0].sql, patro, `2611080432 conté ${patro}`);
    const altres = plan.migrations.filter(m => m.file !== MIGRACIO && patro.test(m.sql)).map(m => m.file);
    assert.deepEqual(altres, [], `cap altra migració redefinix ${patro}`);
  }
  assert.deepEqual(plan.migrations.filter(m => ALTERACIONS.test(m.sql)).map(m => m.file), [], 'cap ALTER FUNCTION sobre elles');
});

async function actor(db, who, sql, params = [], role = who ? 'authenticated' : 'anon') {
  await db.query('begin');
  try {
    await db.query(`set local role ${role}`);
    await db.query("select set_config('request.jwt.claim.sub',$1,true),set_config('request.jwt.claim.role',$2,true),set_config('request.jwt.claims',$3,true)",
      [who ?? '', role, JSON.stringify(who ? { sub: who, role, aal: 'aal1' } : { role })]);
    const result = await db.query(sql, params);
    await db.query('commit');
    return result;
  } catch (e) {
    await db.query('rollback');
    throw e;
  }
}

async function suite(t, db, exec, { fins }) {
  const plan = creaPlaMigracions();
  if (fins) {
    const fi = plan.migrations.findIndex(m => m.version === fins);
    assert.ok(fi >= 0, `${fins} és al catàleg`);
    plan.migrations = plan.migrations.slice(0, fi + 1);
  }
  assert.ok(plan.migrations.some(m => m.file === MIGRACIO), 'el fixture inclou 2611080432');
  t.diagnostic(`catàleg aplicat: ${plan.migrations.length} migracions, l’última ${plan.migrations.at(-1).file}`);
  await exec(generaSql(plan, await preparaHidratacio(), { advisoryLock: false }));

  await db.query("insert into public.towns(id,slug,name) values($1,'f04-presencia','Poble sintètic F04') on conflict do nothing", [TOWN]);
  for (const [who, nom] of [[ANNA, 'Anna'], [BERNAT, 'Bernat'], [CARME, 'Carme'], [DAVID, 'David'], [ELENA, 'Elena']]) {
    await db.query('insert into auth.users(id,email,email_confirmed_at,raw_user_meta_data) values($1,$2,now(),$3)',
      [who, `f04-${nom.toLowerCase()}@example.invalid`, { full_name: `${nom} sintètica`, tenant_id: TOWN, accepta_rgpd: true, rgpd: true }]);
    await db.query('insert into public.town_memberships(town_id,user_id) values($1,$2) on conflict do nothing', [TOWN, who]);
  }
  /* Servidor: els fils i els participants naixen en una transacció (el directe exigix participants al COMMIT). */
  await exec(`begin;
    insert into public.xat_fils(id,tenant_id,tipus,titol,creat_per) values
      ('${DIRECTE}','${TOWN}','directe',null,'${ANNA}'),
      ('${GRUP}','${TOWN}','grup','Grup sintètic F04','${ANNA}'),
      ('${CANAL}','${TOWN}','canal','Canal sintètic F04','${ANNA}'),
      ('${COMUNITAT}','${TOWN}','comunitat','Comunitat sintètica F04','${ANNA}');
    insert into public.xat_participants(fil_id,usuari_id) values
      ('${DIRECTE}','${ANNA}'),('${DIRECTE}','${BERNAT}'),
      ('${GRUP}','${ANNA}'),('${GRUP}','${BERNAT}'),('${GRUP}','${CARME}'),('${GRUP}','${ELENA}'),
      ('${CANAL}','${ANNA}'),('${CANAL}','${BERNAT}'),
      ('${COMUNITAT}','${ANNA}'),('${COMUNITAT}','${BERNAT}');
    update public.xat_participants set eixit_al = now() where fil_id = '${GRUP}' and usuari_id = '${ELENA}';
    commit;`);

  const presencia = (who, fil, inst, revisio, escrivint) =>
    actor(db, who, 'select public.xat_presencia($1,$2,$3,$4) as r', [fil, inst, revisio, escrivint]).then(r => r.rows[0].r);
  const ritme = (who, fil) => actor(db, who, 'select public.xat_ritme($1) as r', [fil]).then(r => r.rows[0].r);
  const escrivint = async (who, fil) => (await ritme(who, fil)).escrivint.map(e => e.usuariId).sort();
  const rebut = (who, fil, finsSeq) => actor(db, who,
    'select rebut_fins_seq::text as rebut, llegit_fins_seq::text as llegit from public.xat_marca_rebut($1,$2)', [fil, finsSeq]).then(r => r.rows);
  const fila = async (fil, who, inst) => (await db.query(`select revisio::text as revisio, escrivint, vigent_fins::text as vigent_fins,
    actualitzat_al::text as actualitzat_al from private.xat_presencia where fil_id=$1 and usuari_id=$2 and instancia=$3`, [fil, who, inst])).rows[0];
  const instancies = async (fil, who) => (await db.query('select count(*)::int as n from private.xat_presencia where fil_id=$1 and usuari_id=$2', [fil, who])).rows[0].n;
  const filesDe = async fil => (await db.query('select count(*)::int as n from private.xat_presencia where fil_id=$1', [fil])).rows[0].n;

  await t.test('(a) sostre de 32 instàncies per fil i persona: la 33a cau amb 54000 SDP-XAT-429, una existent renova i la purga d’un dia fa lloc', async () => {
    for (let n = 1; n <= 32; n++) assert.deepEqual(await presencia(ANNA, DIRECTE, instancia(n), '1', true), { acceptat: true }, `instància ${n}`);
    assert.equal(await instancies(DIRECTE, ANNA), 32);
    await assert.rejects(presencia(ANNA, DIRECTE, instancia(33), '1', true), codi('54000', 'SDP-XAT-429'));
    await assert.rejects(presencia(ANNA, DIRECTE, instancia(34), '1', false), codi('54000', 'SDP-XAT-429'), 'també sense escriure');
    assert.equal(await instancies(DIRECTE, ANNA), 32, 'cap fila de més');
    assert.deepEqual(await presencia(ANNA, DIRECTE, instancia(7), '2', false), { acceptat: true }, 'una instància existent continua renovant al sostre');
    assert.deepEqual([(await fila(DIRECTE, ANNA, instancia(7))).revisio, (await fila(DIRECTE, ANNA, instancia(7))).escrivint], ['2', false]);
    /* El sostre és per (fil, persona): ni l'altra persona del fil ni un altre fil de la mateixa persona hi compten. */
    assert.deepEqual(await presencia(BERNAT, DIRECTE, instancia(33), '1', false), { acceptat: true });
    assert.deepEqual(await presencia(ANNA, GRUP, instancia(33), '1', false), { acceptat: true });
    /* La purga d'un dia corre dins de la mateixa crida: el sostre no és un bloqueig permanent. */
    await db.query("update private.xat_presencia set actualitzat_al = now() - interval '25 hours' where fil_id=$1 and usuari_id=$2", [DIRECTE, ANNA]);
    assert.deepEqual(await presencia(ANNA, DIRECTE, instancia(33), '1', false), { acceptat: true });
    assert.equal(await instancies(DIRECTE, ANNA), 1, 'les 32 velles han caigut i la nova ha entrat');
  });

  await t.test('(b) tombstone: una revisió vella o igual no reescriu escrivint, vigent_fins ni actualitzat_al', async () => {
    const inst = instancia(50);
    assert.deepEqual(await presencia(BERNAT, GRUP, inst, '5', false), { acceptat: true }, 'blur o enviament a la revisió 5');
    const abans = await fila(GRUP, BERNAT, inst);
    assert.deepEqual([abans.revisio, abans.escrivint], ['5', false]);
    assert.deepEqual(await presencia(BERNAT, GRUP, inst, '3', true), { acceptat: true }, 'la renovació tardana no dona error…');
    assert.deepEqual(await fila(GRUP, BERNAT, inst), abans, '…però no reescriu res');
    assert.deepEqual(await presencia(BERNAT, GRUP, inst, '5', true), { acceptat: true });
    assert.deepEqual(await fila(GRUP, BERNAT, inst), abans, 'la mateixa revisió tampoc');
    assert.deepEqual(await escrivint(ANNA, GRUP), [], 'Anna no veu Bernat escrivint');
    assert.deepEqual(await presencia(BERNAT, GRUP, inst, '6', true), { acceptat: true });
    const despres = await fila(GRUP, BERNAT, inst);
    assert.deepEqual([despres.revisio, despres.escrivint], ['6', true], 'una revisió nova sí');
    assert.deepEqual(await escrivint(ANNA, GRUP), [BERNAT]);
    const r = await ritme(ANNA, GRUP);
    assert.ok(r.escrivint.every(e => Number.isInteger(e.vigentMs) && e.vigentMs > 0 && e.vigentMs <= 8000), 'vigentMs acotat a 8 s');
  });

  await t.test('(c) un fil de canal o de comunitat no publica presència (42501 SDP-XAT-006) i no deixa cap fila', async () => {
    for (const fil of [CANAL, COMUNITAT]) {
      await assert.rejects(presencia(ANNA, fil, instancia(60), '1', true), codi('42501', 'SDP-XAT-006'));
      assert.equal(await filesDe(fil), 0);
    }
  });

  await t.test('(d) no participant, participant eixit i sessió sense subjecte: cap RPC del ritme', async () => {
    for (const who of [DAVID, ELENA]) {
      await assert.rejects(presencia(who, GRUP, instancia(70), '1', true), codi('42501', 'SDP-XAT-006'));
      await assert.rejects(ritme(who, GRUP), codi('42501', 'SDP-XAT-006'));
      await assert.rejects(rebut(who, GRUP, '1'), codi('42501', 'SDP-XAT-006'));
      assert.equal(await instancies(GRUP, who), 0);
    }
    await assert.rejects(presencia(ANNA, null, instancia(70), '1', true), codi('42501', 'SDP-XAT-006'), 'fil nul');
    await assert.rejects(actor(db, null, 'select public.xat_presencia($1,$2,1,true) as r', [GRUP, instancia(70)], 'authenticated'),
      codi('42501', 'SDP-XAT-001'), 'authenticated sense sub');
    await assert.rejects(presencia(ANNA, GRUP, null, '1', true), codi('22023', 'SDP-XAT-009'), 'instància nul·la');
    await assert.rejects(presencia(ANNA, GRUP, instancia(70), '-1', true), codi('22023', 'SDP-XAT-009'), 'revisió negativa');
    await assert.rejects(presencia(ANNA, GRUP, instancia(70), '9007199254740992', true), codi('22023', 'SDP-XAT-009'), 'revisió per damunt de 2^53-1');
  });

  await t.test('(e) anon no executa cap RPC; authenticated sí; PUBLIC, anon i service_role no tenen cap EXECUTE ni accés a la taula privada', async () => {
    for (const [sql, params] of [
      ['select public.xat_presencia($1,$2,1,true) as r', [GRUP, instancia(80)]],
      ['select public.xat_ritme($1) as r', [GRUP]],
      ['select * from public.xat_marca_rebut($1,1)', [GRUP]]
    ]) {
      await assert.rejects(actor(db, null, sql, params), e => e.code === '42501' && /permission denied for function/.test(e.message), sql);
    }
    for (const sig of RPC) {
      const p = (await db.query(`select has_function_privilege('anon',$1,'execute') as anon, has_function_privilege('authenticated',$1,'execute') as auth,
        has_function_privilege('service_role',$1,'execute') as servei,
        exists(select 1 from pg_proc p, aclexplode(coalesce(p.proacl, acldefault('f', p.proowner))) a where p.oid=$1::regprocedure and a.grantee=0) as public_executa,
        (select prosecdef from pg_proc where oid=$1::regprocedure) as definer,
        (select proconfig from pg_proc where oid=$1::regprocedure) as cfg`, [sig])).rows[0];
      assert.deepEqual(p, { anon: false, auth: true, servei: false, public_executa: false, definer: true, cfg: ['search_path=""'] }, sig);
    }
    for (const sig of AJUDANTS) {
      for (const rol of ['anon', 'authenticated', 'service_role']) {
        assert.equal((await db.query("select has_function_privilege($1,$2,'execute') as p", [rol, sig])).rows[0].p, false, `${rol} no executa ${sig}`);
      }
    }
    const taula = (await db.query(`select c.relrowsecurity as rls,
      (select count(*)::int from pg_policies where schemaname='private' and tablename='xat_presencia') as politiques,
      has_table_privilege('anon','private.xat_presencia','select') or has_table_privilege('authenticated','private.xat_presencia','select')
        or has_table_privilege('service_role','private.xat_presencia','select') or has_table_privilege('authenticated','private.xat_presencia','insert') as algun
      from pg_class c where c.oid='private.xat_presencia'::regclass`)).rows[0];
    assert.deepEqual(taula, { rls: true, politiques: 0, algun: false });
    await assert.rejects(actor(db, ANNA, 'select count(*) from private.xat_presencia'), codi('42501'), 'cap lectura directa de la taula privada');
  });

  await t.test('(f) bloqueig persona↔persona, en qualsevol sentit: xat_ritme no mostra la presència de l’altre', async () => {
    const bloqueja = (qui, aqui) => actor(db, qui, "insert into public.bloquejos(bloquejat_tipus,bloquejat_persona) values('persona',$1)", [aqui]);
    const desbloqueja = (qui, aqui) => actor(db, qui, 'delete from public.bloquejos where bloquejat_persona=$1', [aqui]);
    let rev = 100;
    const escriuen = async () => {
      rev += 1;
      await presencia(CARME, GRUP, instancia(90), String(rev), true);
      await presencia(BERNAT, GRUP, instancia(91), String(rev), true);
    };
    await escriuen();
    assert.deepEqual(await escrivint(BERNAT, GRUP), [CARME], 'control: sense bloqueig, Bernat veu Carme');
    assert.deepEqual(await escrivint(CARME, GRUP), [BERNAT], 'control: sense bloqueig, Carme veu Bernat');
    await bloqueja(BERNAT, CARME);
    await escriuen();
    assert.deepEqual(await escrivint(BERNAT, GRUP), [], 'qui bloqueja no veu la bloquejada');
    assert.deepEqual(await escrivint(CARME, GRUP), [], 'la bloquejada tampoc veu qui l’ha bloquejada');
    assert.deepEqual(await escrivint(ANNA, GRUP), [BERNAT, CARME].sort(), 'una tercera persona els veu tots dos');
    await desbloqueja(BERNAT, CARME);
    await bloqueja(CARME, BERNAT);
    await escriuen();
    assert.deepEqual(await escrivint(BERNAT, GRUP), [], 'en l’altre sentit, igual');
    assert.deepEqual(await escrivint(CARME, GRUP), []);
    await desbloqueja(CARME, BERNAT);
    await escriuen();
    assert.deepEqual(await escrivint(BERNAT, GRUP), [CARME], 'sense bloqueig torna a vore-la');
  });

  await t.test('(g) xat_marca_rebut: 2^53-1 es queda en ultim_seq, mai més; un valor menor no recula; fora de rang, 22023', async () => {
    await db.query('update public.xat_fils set ultim_seq = 7 where id = $1', [DIRECTE]);
    assert.deepEqual(await rebut(BERNAT, DIRECTE, MAX_SEGUR), [{ rebut: '7', llegit: '0' }]);
    assert.deepEqual(await rebut(BERNAT, DIRECTE, '3'), [{ rebut: '7', llegit: '0' }], 'no recula');
    assert.deepEqual(await rebut(BERNAT, DIRECTE, '0'), [{ rebut: '7', llegit: '0' }]);
    for (const fora of ['9007199254740992', '-1', null]) {
      await assert.rejects(rebut(BERNAT, DIRECTE, fora), codi('22023', 'SDP-XAT-009'), String(fora));
    }
    await db.query('update public.xat_fils set ultim_seq = 9 where id = $1', [DIRECTE]);
    assert.deepEqual(await rebut(BERNAT, DIRECTE, MAX_SEGUR), [{ rebut: '9', llegit: '0' }], 'creix fins a l’últim seq, i prou');
    assert.equal((await ritme(ANNA, DIRECTE)).rebutPelsAltresFinsSeq, 9, 'la bombolla d’Anna veu el rebut de Bernat');
    assert.equal((await db.query('select rebut_fins_seq::text as r from public.xat_participants where fil_id=$1 and usuari_id=$2', [DIRECTE, ANNA])).rows[0].r, '0',
      'el rebut de Bernat no toca la fila d’Anna');
  });
}

test('F04 · 2611080432 sobre PostgreSQL 18.6 natiu, catàleg sencer en l’ordre del verificador', { timeout: 300000 }, async t => {
  const cluster = await startLocalPostgres();
  t.after(() => cluster.close());
  const versio = (await cluster.db.query("select current_setting('server_version_num') as n, version() as v")).rows[0];
  assert.equal(versio.n, '180006');
  t.diagnostic(versio.v);
  await suite(t, cluster.db, sql => cluster.db.query(sql), { fins: null });
});

test('F04 · 2611080432 sobre PGlite, catàleg fins a la migració (aïllada), sense omissions amagades', { timeout: 300000 }, async t => {
  assert.ok(process.env.SDP_PGLITE_MODULE, 'Cal SDP_PGLITE_MODULE explícit: la verificació SQL no s’omet en silenci.');
  const url = pathToFileURL(process.env.SDP_PGLITE_MODULE);
  const { PGlite } = await import(url.href);
  const { pgcrypto } = await import(new URL('./contrib/pgcrypto.js', url));
  const inicial = new PGlite();
  await inicial.exec('create database socdepoble_node0');
  const imatge = await inicial.dumpDataDir('none');
  await inicial.close();
  const pg = new PGlite({ database: 'socdepoble_node0', loadDataDir: imatge, extensions: { pgcrypto } });
  t.after(() => pg.close());
  await suite(t, pg, sql => pg.exec(sql), { fins: VERSIO });
});
