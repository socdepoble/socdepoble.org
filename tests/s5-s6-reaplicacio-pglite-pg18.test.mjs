/* Gauntlet v1.2.30 S6-REAPLICACIO i S5-VERIFICACIO-FALS-POSITIU · Catàleg real (cadena sencera) en PGlite 0.3.16 i en
   PostgreSQL 18.6 local. Les lectures de verificació es lligen literalment de supabase/README.md i les receptes de
   reaplicació, de supabase/ordre_desplegament.json: si una reaplicació declarada desfà S5 o S6, la lectura ho ha de dir
   (false) i la recepta l'ha de tornar a deixar en true. Zero SQL remot.
   Esmenes v2: les receptes són transitivament tancades cap a S5 i S6 (2611011500 i 2609291210 passen per 20261114000100
   i acaben en S5), i l'estat del menú és la partició del client (MODE_SOC_DE_POBLE, KIT_G5). Des de CONTROL11 (T13,
   arbitratge de MarIA) la porta la mateixa cx29: reaplicar-la no canvia la partició, només lleva el sostre d'S6. */
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import {fileURLToPath} from 'node:url';
import {tmpdir} from 'node:os';
import {creaBaseR3246} from './fixtures/r3246-catalogue-pglite.mjs';
import {startLocalPostgres} from './fixtures/postgres-local.mjs';
import {creaPlaMigracions,generaSql,preparaHidratacio} from '../tooling/node0/hidrata-postgres-node0.mjs';
import {sembraIdentitatsR3246,PERSONES,uuidIdentitat as id} from './fixtures/r3246-identitat-casos.mjs';
import {MODE_SOC_DE_POBLE} from '../src/data/modesMenuControlLectura.js';
const root=path.resolve(path.dirname(fileURLToPath(import.meta.url)),'..');
const README=fs.readFileSync(path.join(root,'supabase/README.md'),'utf8');
const ORDRE=JSON.parse(fs.readFileSync(path.join(root,'supabase/ordre_desplegament.json'),'utf8'));
const FITXERS=fs.readdirSync(path.join(root,'supabase/migrations')).filter(f=>/^\d+_.+\.sql$/.test(f));
const SQL=versio=>{const f=FITXERS.filter(x=>x.startsWith(versio+'_'));assert.equal(f.length,1,versio);return fs.readFileSync(path.join(root,'supabase/migrations',f[0]),'utf8');};
const lectura=etiqueta=>{const m=new RegExp('`(select [^`]*\\bas '+etiqueta+';)`').exec(README);assert.ok(m,`lectura ${etiqueta} absent del README`);return m[1];};
const S5='20261201164000',S6='20261201213000',CX29='20261129165500';
const recepta=si=>{const r=ORDRE.reaplicacio.filter(x=>x.si===si);assert.equal(r.length,1,`una sola regla per a ${si}`);return r[0].llavors;};
const {propietaria:A,administradora:B}=PERSONES;
// La partició del menú és la del client (KIT_G5, CONTROL11 a cx29): un mode personal amb les entrades de MODE_SOC_DE_POBLE.
const estat=JSON.parse(JSON.stringify({modes:[{...MODE_SOC_DE_POBLE,id:'personal',nom:'El meu menú'}],actiuId:'personal'}));
// Tancament transitiu: si una regla porta (directament o per una altra regla) a S5 o a S6, la seua recepta hi acaba.
const clausura=si=>{const vist=new Set(),cua=[si];while(cua.length){const ara=cua.shift();for(const r of ORDRE.reaplicacio.filter(x=>x.si===ara))for(const v of r.llavors)if(!vist.has(v)){vist.add(v);cua.push(v);}}return vist;};
test('reaplicació declarada: tota recepta que passa per una reversora d’S5 o d’S6 acaba en S5 o S6',()=>{
 let n=0;
 for(const r of ORDRE.reaplicacio){
  const cua=['20261201164000','20261201213000'].filter(v=>v!==r.si&&clausura(r.si).has(v));if(!cua.length)continue;n++;
  assert.deepEqual(r.llavors.slice(-cua.length),cua,`${r.si} → ${r.llavors.join(', ')}: ha d'acabar en ${cua.join(', ')}`);
 }
 assert.ok(n>=9,'no és buida: cx29, 20261115170000, 20261114023000, 20261122230000, les tres reversores d’S5, 2611011500 i 2609291210');
});
for(const engine of (process.env.SDP_S5S6_ENGINE?[process.env.SDP_S5S6_ENGINE]:['pglite','native']))test('S5/S6 · reaplicació declarada i lectura de verificació · '+engine,{timeout:240000},async t=>{
 let pg,cluster;
 if(engine==='pglite'){pg=await creaBaseR3246();t.after(()=>pg.close());}
 else {cluster=await startLocalPostgres({dataRoot:path.join(tmpdir(),'sdp-s5s6-reaplicacio-pg')});t.after(()=>cluster.close());pg=cluster.db;pg.exec=sql=>pg.query(sql);await pg.query(generaSql(creaPlaMigracions(),await preparaHidratacio(),{advisoryLock:false}));}
 // Una migració refusada deixa la transacció avortada: es tanca perquè la subprova següent parta d'un estat net.
 const exec=async sql=>{try{return await pg.exec(sql);}catch(error){await pg.exec('rollback');throw error;}};
 const llig=async etiqueta=>(await pg.query(lectura(etiqueta))).rows[0][etiqueta];
 const as=async(role,uid,sql,args=[])=>{
  await exec('begin');
  try{await pg.query("select set_config('request.jwt.claim.sub',$1,true),set_config('request.jwt.claim.role',$2,true),set_config('request.jwt.claims',$3,true)",[uid??'',role,JSON.stringify({sub:uid,role,aal:'aal1'})]);await exec(`set local role ${role}`);
   const rows=(await pg.query(sql,args)).rows;await exec('commit');return rows;}
  catch(error){await exec('rollback');throw error;}
 };
 assert.match((await pg.query('select version() v')).rows[0].v,engine==='native'?/PostgreSQL 18\.6/:/PostgreSQL 17\.5/);
 await sembraIdentitatsR3246(pg);
 for(let n=0;n<20;n++)await pg.query('insert into public.towns(id,slug,name) values($1,$2,$3)',[id(5000+n),'s6-reaplicacio-'+n,'Poble quota '+n]);
 const save=(uid,n,versio=0)=>as('authenticated',uid,'select public.menu_control_save_personal($1,$2,$3)',[id(5000+n),estat,versio]);
 const reset=(uid,n)=>as('authenticated',uid,'select public.menu_control_reset($1,0)',[id(5000+n)]);
 const files=async uid=>(await pg.query('select count(*)::int n from public.menu_control_modes_usuaris where user_id=$1',[uid])).rows[0].n;
 const quota=e=>e.code==='54000'&&/MENU_QUOTA/.test(e.message);
 const reaplica=async(si)=>{for(const v of [si,...recepta(si)])await exec(SQL(v));};

 await t.test('S6: save i reset compartixen el sostre de 16 pobles per compte; actualitzar el propi continua',async()=>{
  assert.equal(await llig('s6_menu_quota_present'),true);
  for(let n=0;n<15;n++)await save(A,n);await reset(A,15);
  await assert.rejects(save(A,16),quota);await assert.rejects(reset(A,17),quota);
  await save(A,0,1);assert.equal(await files(A),16);
 });
 if(engine==='native')await t.test('S6: cursa save/reset en pobles diferents serialitzada a 16 files',async()=>{
  const left=await cluster.connect(),right=await cluster.connect();t.after(()=>Promise.all([left.end(),right.end()]));
  const run=async(client,sql,args)=>{
   await client.query('begin');
   try{await client.query("select set_config('request.jwt.claim.sub',$1,true),set_config('request.jwt.claim.role','authenticated',true),set_config('request.jwt.claims',$2,true)",[B,JSON.stringify({sub:B,role:'authenticated',aal:'aal1'})]);await client.query('set local role authenticated');
    const r=await client.query(sql,args);await client.query('commit');return r;}
   catch(error){await client.query('rollback');throw error;}
  };
  for(let n=0;n<15;n++)await run(left,'select public.menu_control_save_personal($1,$2,0)',[id(5000+n),estat]);
  const result=await Promise.allSettled([run(left,'select public.menu_control_save_personal($1,$2,0)',[id(5015),estat]),run(right,'select public.menu_control_reset($1,0)',[id(5016)])]);
  assert.equal(result.filter(x=>x.status==='fulfilled').length,1);assert.ok(quota(result.find(x=>x.status==='rejected').reason));
  assert.equal(await files(B),16);
 });
 await t.test('S6: reaplicar cx29 esborra el sostre i la lectura ho diu; la recepta declarada el restaura',async()=>{
  await exec(SQL(CX29));
  assert.equal(await llig('s6_menu_quota_present'),false,'cx29 torna els cossos sense pany ni sostre');
  assert.equal((await pg.query('select private.menu_control_mode_valid($1::jsonb) as ok',[JSON.stringify(estat.modes[0])])).rows[0].ok,true,'CONTROL11: cx29 ja accepta la partició del client');
  assert.ok(recepta(CX29).includes(S6),'ordre_desplegament.json: reaplicar cx29 exigix reaplicar S6');
  for(const v of recepta(CX29))await exec(SQL(v));
  assert.equal(await llig('s6_menu_quota_present'),true);await assert.rejects(save(A,18),quota);
 });
 await t.test('S6: la recepta de 20261122230000 reaplica cx29 i després S6',()=>{
  // 20261122230000 ja no es pot reaplicar sobre el catàleg sencer (SDP-R3244-000, deriva acreditada): la recepta es comprova declarada.
  assert.deepEqual(recepta('20261122230000'),[CX29,S6]);
 });
 for(const si of ['20261115170000','20261114023000'])await t.test(`S6: la recepta de ${si} acaba amb S6 i el deixa present`,async()=>{
  assert.equal(recepta(si).at(-1),S6,`${si} → … → S6`);
  await reaplica(si);
  assert.equal(await llig('s6_menu_quota_present'),true);await assert.rejects(save(A,18),quota);
  const cos=(await pg.query("select prosrc from pg_proc where oid='public.resum_consens_isoglosses_poble(text)'::regprocedure")).rows[0].prosrc;
  assert.ok(cos.includes('pobles_triats as materialized'),'Q3 indexat d’S6');
 });

 await t.test('S5: la lectura de verificació és true després d’S5',async()=>{assert.equal(await llig('s5_privadesa_present'),true);});
 for(const si of ['2611122200','20261114000100'])await t.test(`S5: reaplicar ${si} fa caure la lectura; la recepta la restaura`,async()=>{
  await exec(SQL(si));
  assert.equal(await llig('s5_privadesa_present'),false,`${si} desfà la projecció o la cerca d’S5`);
  assert.deepEqual(recepta(si),[S5]);for(const v of recepta(si))await exec(SQL(v));
  assert.equal(await llig('s5_privadesa_present'),true);
 });
 await t.test('S5: el perfil_public de 20261113060000 també fa caure la lectura',async()=>{
  // La migració sencera ja no es pot reaplicar sobre el catàleg (42P16 en una vista): es restaura només la RPC, com la prova d'S5.
  const legacy=SQL('20261113060000'),start=legacy.indexOf('create function public.perfil_public(p_id uuid)'),end=legacy.indexOf('notify pgrst',start);
  assert.ok(start>0&&end>start);await exec(legacy.slice(start,end).replace('create function public.perfil_public','create or replace function public.perfil_public'));
  assert.equal(await llig('s5_privadesa_present'),false);
  assert.deepEqual(recepta('20261113060000'),[S5]);await exec(SQL(S5));
  assert.equal(await llig('s5_privadesa_present'),true);
 });
 // Esmena v2 (tancament transitiu): les dues regles que porten a 20261114000100 també han d'acabar en S5.
 for(const si of ['2611011500','2609291210'])await t.test(`S5: la recepta transitiva de ${si} passa per 20261114000100 i acaba en S5`,async()=>{
  assert.deepEqual(recepta(si),['20261114000100',S5]);
  await exec(SQL(si));for(const v of recepta(si).slice(0,-1))await exec(SQL(v));
  assert.equal(await llig('s5_privadesa_present'),false,`sense S5 al final, ${si} deixa la cerca sense el filtre d’S5`);
  await exec(SQL(S5));assert.equal(await llig('s5_privadesa_present'),true);
 });
});
