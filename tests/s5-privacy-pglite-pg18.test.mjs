import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import {fileURLToPath} from 'node:url';
import {tmpdir} from 'node:os';
import {creaBaseR3246} from './fixtures/r3246-catalogue-pglite.mjs';
import {startLocalPostgres} from './fixtures/postgres-local.mjs';
import {creaPlaMigracions,generaSql,preparaHidratacio} from '../tooling/node0/hidrata-postgres-node0.mjs';
import {sembraIdentitatsR3246,PERSONES,POBLE,ALTRE_POBLE,ENTITAT,uuidIdentitat as id} from './fixtures/r3246-identitat-casos.mjs';
const root=path.resolve(path.dirname(fileURLToPath(import.meta.url)),'..');
const evidence=process.env.SDP_S5_PRIVACY_EVIDENCE;
const CANARY='S5_PRIVATE_EXIF_SERIAL',EMAIL='s5-hidden@example.invalid',PHONE='+34600123456';
const {propietaria:A,administradora:B,membre:C,revisora:D}=PERSONES;
const PUBLIC_QUERY='select * from public.llig_mur_public($1,null,200,null,null,false)';
const EDIT='select public.publica_section_submission_beta_cas($1,$2,$3,$4,$5,$6,$7,$8,$9,$10) ack';
const BASELINE=process.env.SDP_S5_PRIVACY_BASELINE==='1';
const FIX='supabase/migrations/20261201164000_s5_privadesa_lectures_publiques.sql';
for(const engine of (process.env.SDP_S5_ENGINE?[process.env.SDP_S5_ENGINE]:['pglite','native']))test('S5-2 · privadesa pública real · '+engine,{timeout:180000},async t=>{
 const plan=creaPlaMigracions();if(BASELINE)plan.migrations=plan.migrations.filter(m=>m.version!=='20261201164000');
 let pg,cluster;
 if(engine==='pglite')pg=await creaBaseR3246({throughVersion:BASELINE?'20261130070000':null});
 else {cluster=await startLocalPostgres({dataRoot:path.join(tmpdir(),'sdp-s5-privacy-pg')});t.after(()=>cluster.close());pg=cluster.db;pg.exec=sql=>pg.query(sql);await pg.query(generaSql(plan,await preparaHidratacio(),{advisoryLock:false}));}
 if(engine==='pglite')t.after(()=>pg.close());
 const exec=sql=>pg.exec(sql);
 const as=async(role,uid,sql,args=[],claims={})=>{
  assert(['anon','authenticated','service_role'].includes(role));await exec('begin');
  try {await pg.query("select set_config('request.jwt.claim.sub',$1,true),set_config('request.jwt.claim.role',$2,true),set_config('request.jwt.claims',$3,true)",[uid??'',role,JSON.stringify({...claims,sub:uid,role,aal:'aal1'})]);await exec(`set local role ${role}`);
   const who=(await pg.query('select current_user actor,rolsuper,rolbypassrls from pg_roles where rolname=current_user')).rows[0];assert.equal(who.actor,role);if(role!=='service_role'){assert.equal(who.rolsuper,false);assert.equal(who.rolbypassrls,false);}
   const result=await pg.query(sql,args);await exec('commit');return result.rows;
  }catch(error){await exec('rollback');throw error;}
 };
 const version=(await pg.query('select version() v')).rows[0].v;
 assert.match(version,engine==='native'?/PostgreSQL 18\.6/:/PostgreSQL 17\.5/);
 await sembraIdentitatsR3246(pg);
 await pg.query('delete from public.town_memberships where user_id=$1 and town_id=$2',[C,POBLE]);
 await pg.query('update public.profiles set is_public=(id=$1),full_name=case when id=$2 then $3 else full_name end where id=any($4::uuid[])',[B,A,'S5_PROFILE_PRIVATE_NAME',[A,B,C,D]]);
 const publish=async(n,section='mur',org=null,tenant=POBLE)=>as('authenticated',A,EDIT,[id(n),tenant,section,{content:`Text públic ${EMAIL} ${PHONE} 38.123456 data 2026-12-01 ISBN 9780306406157`,exif:{SerialNumber:CANARY,GPSLatitude:'38.999999'},attributes:{ExIf:{GPS:'S5_CASE_NESTED_EXIF'}},contact_email:EMAIL,telefon:PHONE,intern:'S5_INTERNAL'},'Publicació pública S5','Resum públic',org,false,null,id(n+1000)]);
 for(const [i,section]of ['mur','mercat','events'].entries())await publish(700+i,section);
 // Beta CAS only admits Mur/Mercat/Agenda. Multimedia is seeded through its real table/triggers.
 await pg.query("select set_config('request.jwt.claim.sub',$1,false)",[A]);
 await pg.query("insert into public.section_submissions(id,tenant_id,owner_user_id,section_id,title,description,payload) values($1,$2,$3,'multimedia','Publicació pública S5','Resum públic',$4)",[id(703),POBLE,A,{content:'Multimèdia pública',exif:{SerialNumber:CANARY},contact_email:EMAIL}]);
 for(const n of [704,705,706,708,709])await publish(n);
 await pg.query("update public.section_submissions set visibility='private' where id=$1",[id(704)]);
 await pg.query("update public.section_submissions set payload=payload||'{\"status\":\"draft\"}'::jsonb where id=$1",[id(705)]);
 await pg.query("update public.section_submissions set payload=payload||'{\"attributes\":{\"status\":\"draft\"}}'::jsonb where id=$1",[id(706)]);
 await pg.query('update public.section_submissions set deleted_at=now() where id=$1',[id(708)]);
 await pg.query("update public.section_submissions set moderation_state='hidden' where id=$1",[id(709)]);
 await pg.query("select set_config('request.jwt.claim.sub',$1,false)",[A]);
 await pg.query("insert into public.notes(id,tenant_id,owner_user_id,title,content) values($1,$2,$3,'Nota privada S5',$4)",[id(707),POBLE,A,'S5_NOTE_PRIVATE']);
 const observations={engine,version,source_migrations:plan.migrations.map(m=>({version:m.version,sha256:m.sha256})),auth_scope:'Local role + GUC fixture only; not JWT signature/gateway/live ACL verification.'};
 observations.profile_rpcs=(await pg.query("select p.oid::regprocedure::text signature,has_function_privilege('anon',p.oid,'EXECUTE') anon_execute,has_function_privilege('authenticated',p.oid,'EXECUTE') auth_execute,pg_get_functiondef(p.oid) definition from pg_proc p join pg_namespace n on n.oid=p.pronamespace where n.nspname='public' and p.prosecdef and (p.prosrc ilike '%profiles%' or p.proname like '%connexions_publiques%' or p.proname like '%membres_i_entitats%') order by p.proname")).rows;
 observations.contract=(await pg.query("select oid::regprocedure::text signature,encode(sha256(convert_to(prosrc,'UTF8')),'hex') body_sha256,proconfig,prosecdef from pg_proc where oid in ('private.mur_fila_membre(public.section_submissions)'::regprocedure,'public.perfil_public(uuid)'::regprocedure)")).rows;
 const pub=await as('anon',null,PUBLIC_QUERY,[POBLE]);observations.anon_projection=pub;
 const rich=(await as('authenticated',B,'select public.llig_mur_membres($1,null,51,null,null,$2,false) data',[POBLE,[id(700)]]))[0].data;
 const raw=await as('authenticated',B,'select id,payload from public.section_submissions where id=$1',[id(700)]);
 observations.same_town_member={raw,rich};
 const foreign=(await as('authenticated',C,'select public.llig_mur_membres($1,null,51,null,null,$2,false) data',[POBLE,[id(700)]]))[0].data;observations.foreign=foreign;
 observations.private_profile_same_town=await as('authenticated',B,'select * from public.perfil_public($1)',[A]);
 observations.private_profile_owner=await as('authenticated',A,'select * from public.perfil_public($1)',[A]);
 if(evidence){fs.mkdirSync(evidence,{recursive:true});fs.writeFileSync(path.join(evidence,engine+'-observations.json'),JSON.stringify(observations,null,2)+'\n');}
 t.diagnostic(JSON.stringify({version,engine,migrations:observations.source_migrations.length,auth_scope:observations.auth_scope}));
 await t.test('anon veu publicat de veïna privada sense autenticació, només camps DTO',async()=>{
  assert.deepEqual(pub.map(r=>r.id).sort(),[700,701,702,703].map(id).sort());
  const allowed=['catalog_destins','catalog_font','catalog_id','created_at','description','destinacio_workspace','id','public_content','section_id','tenant_id','title','updated_at'];
  for(const row of pub)assert.deepEqual(Object.keys(row).sort(),allowed);
  for(const secret of [CANARY,EMAIL,PHONE,'38.123456','38.999999','S5_INTERNAL','S5_PROFILE_PRIVATE_NAME',A])assert.equal(JSON.stringify(pub).includes(secret),false,secret);
  assert.ok(pub.find(row=>row.id===id(700)).public_content.includes('2026-12-01'));
  assert.ok(pub.find(row=>row.id===id(700)).public_content.includes('ISBN 9780306406157'));
 });
 await t.test('anon sense cru, notes, perfils ni escriptures; interacció LSSI no alterada',async()=>{
  for(const sql of ['select payload from public.section_submissions','select * from public.notes','select * from public.profiles',"update public.section_submissions set title='x'",'delete from public.section_submissions'])await assert.rejects(as('anon',null,sql),e=>e.code==='42501',sql);
  await assert.rejects(as('anon',null,EDIT,[id(720),POBLE,'mur',{},'Intent anon','',null,false,null,id(1720)]),e=>e.code==='42501');
  const lssi=(await as('anon',null,"select public.denuncia_publicacio_mur($1,'spam_frau','Prova local S5 de denúncia legal anònima') ack",[id(700)]))[0].ack;
  assert.ok(lssi&&typeof lssi==='object');assert.equal((await pg.query('select count(*)::int n from public.denuncies where objecte_id=$1 and denunciant is null',[id(700)])).rows[0].n,1);
 });
 await t.test('foraster autenticat rep la projecció pública i cap nota aliena',async()=>{
  assert.equal(foreign.lectura,'public');assert.equal(JSON.stringify(foreign).includes(CANARY),false);
  assert.deepEqual(await as('authenticated',C,'select id from public.notes where id=$1',[id(707)]),[]);
 });
 await t.test('propietària conserva nota i dades pròpies; resta no rep la nota',async()=>{
  assert.equal((await as('authenticated',A,'select content from public.notes where id=$1',[id(707)]))[0].content,'S5_NOTE_PRIVATE');
  assert.deepEqual(await as('authenticated',B,'select id from public.notes where id=$1',[id(707)]),[]);
  assert.equal((await as('authenticated',A,'select payload from public.section_submissions where id=$1',[id(700)]))[0].payload.exif.SerialNumber,CANARY);
 });
 await t.test('membre no propietari: cap payload EXIF/contacte ni camps interns per pertinença',async()=>{
  assert.equal(raw.length,0,'El SELECT cru no s’autoritza només per padró.');
  assert.equal(rich.lectura,'membre');assert.equal(rich.files[0]._s5_public,true);
  for(const secret of [CANARY,EMAIL,PHONE,'S5_INTERNAL','S5_CASE_NESTED_EXIF',A])assert.equal(JSON.stringify(rich).includes(secret),false,secret);
 });
 await t.test('un perfil privat no apareix per RPC a una altra membre del poble',async()=>{
  assert.deepEqual(observations.private_profile_same_town,[]);
  assert.equal(observations.private_profile_owner[0].full_name,'S5_PROFILE_PRIVATE_NAME');
 });
 await t.test('administradora específica d’entitat conserva metadades; el membre simple no',async()=>{
  await publish(721,'mur',ENTITAT);
  assert.equal((await as('authenticated',B,'select payload from public.section_submissions where id=$1',[id(721)]))[0].payload.exif.SerialNumber,CANARY);
  const editor=(await as('authenticated',B,'select public.llig_mur_membres($1,null,51,null,null,$2,false) data',[POBLE,[id(721)]]))[0].data;
  assert.equal(editor.files[0].payload.exif.SerialNumber,CANARY);
  assert.deepEqual(await as('authenticated',C,'select id from public.section_submissions where id=$1',[id(721)]),[]);
  // Ordinary entities may publish across towns; only city_hall has the canonical municipality restriction.
  await publish(722,'mur',ENTITAT,ALTRE_POBLE);await publish(723,'mur',null,ALTRE_POBLE);
  assert.equal((await as('authenticated',B,'select payload from public.section_submissions where id=$1',[id(722)]))[0].payload.exif.SerialNumber,CANARY);
  if(!BASELINE){
   assert.deepEqual(await as('authenticated',C,'select id from public.section_submissions where id=$1',[id(722)]),[]);
   assert.deepEqual(await as('authenticated',B,'select id from public.section_submissions where id=$1',[id(723)]),[]);
   const otherTown=(await as('authenticated',C,'select public.llig_mur_membres($1,null,51,null,null,$2,false) data',[ALTRE_POBLE,[id(722)]]))[0].data;
   assert.equal(otherTown.files[0]._s5_public,true);assert.equal(JSON.stringify(otherTown).includes(CANARY),false);
  }
 });
 await t.test('cerca/directori i connexions no descobrixen perfil privat; conversa autoritzada conserva el nom',async()=>{
  const search=()=>as('authenticated',B,'select * from public.membres_del_poble($1,$2,100)',[POBLE,'S5_PROFILE_PRIVATE_NAME']);
  assert.deepEqual(await search(),[],'Padró + cerca no autoritza la descoberta del perfil privat.');
  assert.equal((await pg.query("select count(*)::int n from pg_proc p join pg_namespace n on n.oid=p.pronamespace where n.nspname='public' and p.proname='directori_persones_publiques'")).rows[0].n,0,'RPC CX1 encara absent: no s’inventa un contracte.');
  await as('authenticated',A,"select public.desa_visibilitat_connexions('persona',$1,'publica',null,null)",[A]);
  await as('authenticated',B,"select public.desa_visibilitat_connexions('persona',$1,'publica',null,null)",[B]);
  await as('authenticated',A,"select public.desa_visibilitat_connexions('entitat',$1,'publica',null,null)",[ENTITAT]);
  for(const role of ['anon','authenticated']){
   const who=role==='anon'?null:B;
   const graph=(await as(role,who,"select public.connexions_publiques_de('persona',$1) data",[A]))[0].data;assert.deepEqual(graph,[]);
   const members=(await as(role,who,"select public.membres_i_entitats_connectades_de('entitat',$1) data",[ENTITAT]))[0].data;
   assert.ok(members.some(row=>row.id===B),'Control positiu: admin pública amb opt-in.');assert.ok(!members.some(row=>row.id===A));assert.equal(JSON.stringify(members).includes('S5_PROFILE_PRIVATE_NAME'),false);
  }
  const thread=(await as('authenticated',B,'select public.crea_fil_directe($1,$2,null) id',[POBLE,A]))[0].id;
  const participants=await as('authenticated',B,'select * from public.xat_fils_meus($1)',[POBLE]);
  assert.ok(JSON.stringify(participants).includes('S5_PROFILE_PRIVATE_NAME'),'El nom del peer privat autoritzat continua en el fil.');
  const permitted=await search();assert.equal(permitted[0].nom,'S5_PROFILE_PRIVATE_NAME');assert.equal(permitted[0].fil_id,thread);
  const forged={fil_id:thread,actor_org_id:ENTITAT,comEntitat:ENTITAT};
  assert.deepEqual(await as('authenticated',D,'select * from public.membres_del_poble($1,$2,100)',[POBLE,'S5_PROFILE_PRIVATE_NAME'],forged),[]);
  await assert.rejects(as('authenticated',D,'select * from public.xat_historial($1,null,50)',[thread],forged),e=>e.code==='42501');
  await assert.rejects(as('authenticated',D,"select * from public.xat_envia($1,$2,'text','Intent alié',$3,'{}')",[id(1901),thread,ENTITAT],forged),e=>e.code==='42501');
  const send=()=>as('authenticated',B,"select * from public.xat_envia($1,$2,'text','Text retry S5',null,'{}')",[id(1900),thread]);
  const first=(await send())[0],retry=(await send())[0];assert.equal(first.id,id(1900));assert.equal(retry.id,first.id);assert.equal(String(retry.seq),String(first.seq));
  assert.equal((await pg.query('select count(*)::int n from public.xat_missatges where id=$1',[id(1900)])).rows[0].n,1);
  await assert.rejects(as('anon',null,'select * from public.xat_fils_meus($1)',[POBLE]),e=>e.code==='42501');
 });
 if(!BASELINE){
  const profile=(role,uid,target)=>as(role,uid,'select * from public.perfil_public($1)',[target]);
  const profileFields=['avatar_url','bio','copyright','created_at','full_name','hero_url','hero_video_url','icon','id','is_public','lema','presentacio_html','town_name','updated_at','usuari'].sort();
  await t.test('perfil: preimatge real refusa anon públic; corrector restaura lectura sense sessió',async()=>{
   // Restore ONLY the pinned legacy 15-column RPC, not its unrelated schema/view changes.
   const legacy=fs.readFileSync(path.join(root,'supabase/migrations/20261113060000_r22_1_hero_video_url.sql'),'utf8');
   const start=legacy.indexOf('create function public.perfil_public(p_id uuid)'),end=legacy.indexOf('notify pgrst',start);
   assert(start>0&&end>start);await exec(legacy.slice(start,end).replace('create function public.perfil_public','create or replace function public.perfil_public'));
   await assert.rejects(profile('anon',null,B),e=>e.code==='42501');
   await exec(fs.readFileSync(path.join(root,FIX),'utf8'));assert.equal((await profile('anon',null,B))[0].id,B);
  });
  await t.test('perfil: anon rep exactament DTO públic tipat, sense contacte ni SELECT cru',async()=>{
   const rows=await profile('anon',null,B);assert.equal(rows.length,1);assert.deepEqual(Object.keys(rows[0]).sort(),profileFields);assert.equal(rows[0].is_public,true);
   assert.equal(JSON.stringify(rows).includes('@'),false);assert.equal(JSON.stringify(rows).includes(CANARY),false);
   await assert.rejects(as('anon',null,'select * from public.profiles where id=$1',[B]),e=>e.code==='42501');
   const fn=(await pg.query("select prosecdef,proconfig,has_function_privilege('anon',oid,'EXECUTE') anon_execute,has_function_privilege('authenticated',oid,'EXECUTE') auth_execute from pg_proc where oid='public.perfil_public(uuid)'::regprocedure")).rows[0];
   assert.equal(fn.prosecdef,true);assert.deepEqual(fn.proconfig,['search_path=""']);assert.equal(fn.anon_execute,true);assert.equal(fn.auth_execute,true);
  });
  await t.test('perfil: privat no ix a anon, sub anon falsificat ni membre; owner conserva fitxa',async()=>{
   assert.deepEqual(await profile('anon',null,A),[]);assert.deepEqual(await profile('anon',A,A),[]);assert.deepEqual(await profile('authenticated',B,A),[]);assert.deepEqual(await profile('authenticated',C,A),[]);
   const own=await profile('authenticated',A,A);assert.equal(own[0].full_name,'S5_PROFILE_PRIVATE_NAME');assert.deepEqual(Object.keys(own[0]).sort(),profileFields);
  });
  await t.test('perfil: baixa o compte bloquejat revoca també la fitxa publicada',async()=>{
   await pg.query('update public.profiles set baixa_demanada_at=now() where id=$1',[B]);
   assert.deepEqual(await profile('anon',null,B),[]);assert.deepEqual(await profile('authenticated',B,B),[]);
   await pg.query('update public.profiles set baixa_demanada_at=null where id=$1',[B]);assert.equal((await profile('anon',null,B))[0].id,B);
   const old=(await pg.query('select banned_until from auth.users where id=$1',[B])).rows[0].banned_until;
   await pg.query("update auth.users set banned_until=now()+interval '1 day' where id=$1",[B]);assert.deepEqual(await profile('anon',null,B),[]);assert.deepEqual(await profile('authenticated',B,B),[]);
   await pg.query('update auth.users set banned_until=$2 where id=$1',[B,old]);assert.equal((await profile('anon',null,B))[0].id,B);
  });
 }
 if(!BASELINE)await t.test('reapply idempotent i deriva de search_path rebutjada sense canviar dades',async()=>{
  const snapshot=async()=>(await pg.query("select oid,prosrc,proconfig,proacl::text acl from pg_proc where oid in ('private.mur_fila_membre(public.section_submissions)'::regprocedure,'private.mur_pot_llegir_interns(uuid,uuid,uuid)'::regprocedure,'public.perfil_public(uuid)'::regprocedure) order by oid")).rows;
  const before=await snapshot(),sql=fs.readFileSync(path.join(root,FIX),'utf8');await exec(sql);assert.deepEqual(await snapshot(),before);
  await exec("alter function private.mur_pot_llegir_interns(uuid,uuid,uuid) set search_path='public'");
  await assert.rejects(exec(sql),e=>e.code==='55000'&&e.message.includes('SDP-S5-DRIFT'));await exec('rollback');
  await exec("alter function private.mur_pot_llegir_interns(uuid,uuid,uuid) set search_path=''");await exec(sql);assert.deepEqual(await snapshot(),before);
 });
});
