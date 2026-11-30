import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {pathToFileURL} from 'node:url';
import {createHash} from 'node:crypto';
import test from 'node:test';
import {creaPlaMigracions,generaSql,preparaHidratacio} from '../tooling/node0/hidrata-postgres-node0.mjs';
import {startLocalPostgres} from './fixtures/postgres-local.mjs';
import {estatCrdtRuralBuit,canviaCrdtRural,fusionaCrdtRural,preparaSincronitzacioCrdtRural,registraAckCrdtRural,compactaCrdtRural} from '../src/data/crdtRural.js';
import {canonitzaJsonJcs} from '../src/data/federacio/portabilitatFediversity.js';
import {filaDenunciaDiligent} from '../src/data/moderacio/denunciesDiligents.js';
const SQL=readFileSync(new URL('../supabase/snippets/r32_13_pf03_crdt_ack_i_lssi_denuncies.sql',import.meta.url),'utf8');
const QUOTA=readFileSync(new URL('../supabase/snippets/c27_6_pf03_quotes_sense_ip_acreditada.sql',import.meta.url),'utf8');
const R3215=readFileSync(new URL('../supabase/snippets/r32_15_patch_registra_denuncia_diligent_produccio.sql',import.meta.url),'utf8');
const Q1=readFileSync(new URL('../supabase/migrations/20261130050000_q1_denuncies_anon_dedup_i_cubell_mur.sql',import.meta.url),'utf8');
const id=n=>`32130000-0000-4000-8000-${String(n).padStart(12,'0')}`;
const A=id(1),B=id(2),ADMIN=id(3),C=id(4),TOWN='ac3bec76-255b-5ca2-8886-28fcceab4267',AUTH='https://replica.example';
const ACK='select public.confirma_captura_crdt_rural($1,$2,$3,$4,$5) r';
const REPORT='select public.registra_denuncia_diligent($1,$2,$3,$4) r';
const REVIEW='select public.revisa_denuncia_diligent($1,$2,$3,$4,$5,$6) r';
const code=c=>e=>e.code===c;
const note=(content='hello')=>({title:'Fixture',content,slug:'fixture'});
const first=canviaCrdtRural(estatCrdtRuralBuit(),{id:'n',replica:'A',comptador:1,nota:note()});
const deleted=fusionaCrdtRural(first,canviaCrdtRural(first,{id:'n',replica:'A',comptador:2,elimina:true}));
const params=p=>[TOWN,p.requestId,canonitzaJsonJcs(p.crdt),p.sha256,JSON.stringify(p.frontera)];
const ack=r=>({schema:'sdp.rural.remote-ack.v1',...r,autoritat:AUTH});
async function begin(db,who=A,aal='aal2',ip='192.0.2.11'){
 await db.query('begin isolation level read committed');
 await db.query("select set_config('request.jwt.claim.sub',$1,true),set_config('request.jwt.claims',$2,true),set_config('request.headers',$3,true)",[who??'',JSON.stringify({sub:who,role:who?'authenticated':'anon',aal}),JSON.stringify(typeof ip==='object'?ip:{'x-real-ip':ip})]);
 await db.query(`set local role ${who?'authenticated':'anon'}`);
}
async function as(db,who,sql,values=[],aal='aal2',ip){
 await begin(db,who,aal,ip);
 try{const r=await db.query(sql,values);await db.query('commit');return r.rows;}
 catch(e){await db.query('rollback');throw e;}
}
async function blocked(db,holder,waiter){
 const deadline=Date.now()+4000;
 while(Date.now()<deadline){if((await db.query('select $1=any(pg_blocking_pids($2)) b',[holder,waiter])).rows[0].b)return;await new Promise(r=>setImmediate(r));}
 assert.fail('No observed independent-session blocking barrier');
}
async function suite(t,db,exec,cluster){
 const plan=creaPlaMigracions();await exec(generaSql(plan,await preparaHidratacio(),{advisoryLock:false}));
 for(const who of[A,B,ADMIN,C]){
  await db.query('insert into auth.users(id,email,email_confirmed_at,raw_user_meta_data) values($1,$2,now(),$3)',[who,`${who}@example.invalid`,{full_name:'R3213 LAB',tenant_id:TOWN,accepta_rgpd:true}]);
  await db.query('insert into private.normes_acceptades(usuari_id,versio) values($1,private.versio_normes_vigent()) on conflict do nothing',[who]);
  await db.query('insert into public.town_memberships(town_id,user_id) values($1,$2) on conflict do nothing',[TOWN,who]);
 }
 await db.query("insert into public.user_platform_roles(user_id,role) values($1,'superadmin') on conflict do nothing",[ADMIN]);
 await exec(SQL);await exec(R3215);await exec(QUOTA);await exec(QUOTA);await exec(Q1);await exec(Q1);t.diagnostic(JSON.stringify({sqlSHA256:createHash('sha256').update(SQL).digest('hex'),r3215SHA256:createHash('sha256').update(R3215).digest('hex'),quotaSHA256:createHash('sha256').update(QUOTA).digest('hex'),q1SHA256:createHash('sha256').update(Q1).digest('hex'),native:!!cluster}));
 for(let n=0;n<25;n++)await db.query("insert into public.section_submissions(id,tenant_id,owner_user_id,section_id,title,payload,visibility) values($1,$2,$3,'mur','LAB',$4,'public')",[id(100+n),TOWN,A,{content:'Fixture',status:'published',visibility:'public'}]);
 await t.test('PF03 durable exact capture, replay keeps original clock; stale payload conflicts',async()=>{
  const p=preparaSincronitzacioCrdtRural(deleted,'initial'),r=(await as(db,A,ACK,params(p)))[0].r;
  assert.deepEqual((await as(db,A,ACK,params(p)))[0].r,r);
  assert.equal((await db.query('select count(*)::int n from private.r3213_crdt_captures')).rows[0].n,1);
  await assert.rejects(as(db,A,ACK,params(preparaSincronitzacioCrdtRural(first,'initial'))),code('40001'));
  await assert.rejects(as(db,null,ACK,params(p)),code('42501'));
  const divergent=canviaCrdtRural(estatCrdtRuralBuit(),{id:'n',replica:'A',comptador:1,nota:note('Different bytes, same DOT')});
  await assert.rejects(as(db,A,ACK,params(preparaSincronitzacioCrdtRural(divergent,'equivocation'))),code('40001'));
  const mixed=['a','Z','_','-','A'].map(replica=>canviaCrdtRural(estatCrdtRuralBuit(),{id:'mixed-'+replica,replica,comptador:3,nota:note()})).reduce(fusionaCrdtRural,estatCrdtRuralBuit());
  const mp=preparaSincronitzacioCrdtRural(mixed,'mixed-ascii-frontier');assert.deepEqual((await as(db,A,ACK,params(mp)))[0].r.frontera,mp.frontera);
  const bad=params(p);bad[3]='0'.repeat(64);await assert.rejects(as(db,A,ACK,bad),code('22023'));
  await assert.rejects(as(db,A,'select canonical_capture from private.r3213_crdt_captures'),code('42501'));
 });
 await t.test('PF03 owner and tenant scopes stay separate even with the same request ID and DOT',async()=>{
  const p=preparaSincronitzacioCrdtRural(deleted,'initial');
  const aBefore=(await db.query('select canonical_capture,capture_sha256,confirmed_at from private.r3213_crdt_captures where owner_id=$1 and request_id=$2',[A,'initial'])).rows;
  const bState=canviaCrdtRural(estatCrdtRuralBuit(),{id:'n',replica:'A',comptador:1,nota:note('B private bytes')});
  await as(db,B,ACK,params(preparaSincronitzacioCrdtRural(bState,'initial')));
  assert.deepEqual((await db.query('select canonical_capture,capture_sha256,confirmed_at from private.r3213_crdt_captures where owner_id=$1 and request_id=$2',[A,'initial'])).rows,aBefore);
  const wrongTenant=params(p);wrongTenant[0]=id(900);await assert.rejects(as(db,A,ACK,wrongTenant),code('42501'));
  assert.equal((await db.query('select count(*)::int n from private.r3213_crdt_captures where request_id=$1',['initial'])).rows[0].n,2);
 });
 await t.test('PF03 old persisted remote receipt + fresh receipt compacts only captured tombstone; offline write survives',async()=>{
  // Historical clock fixture as local operator; public RPC accepts no timestamp.
  await db.query("update private.r3213_crdt_captures set confirmed_at=date_trunc('milliseconds',clock_timestamp()-interval '91 days') where request_id='initial'");
  const p=preparaSincronitzacioCrdtRural(deleted,'initial'),old=(await as(db,A,ACK,params(p)))[0].r;
  const confirmed=registraAckCrdtRural(deleted,p,ack(old),AUTH);assert.equal(compactaCrdtRural(confirmed).ops.length,2);
  const next=preparaSincronitzacioCrdtRural(confirmed,'second'),fresh=(await as(db,A,ACK,params(next)))[0].r;
  const offline=canviaCrdtRural(first,{id:'n',replica:'B',comptador:1,nota:note('Offline write kept')});
  const merged=registraAckCrdtRural(fusionaCrdtRural(confirmed,offline),next,ack(fresh),AUTH);
  assert.equal(merged.sincronitzacio.acks.some(a=>a.dot==='B:1'),false);assert.ok(compactaCrdtRural(merged).ops.some(o=>o.replica==='B'));
  const compact=compactaCrdtRural(registraAckCrdtRural(confirmed,next,ack(fresh),AUTH));assert.equal(compact.ops.length,0);assert.equal(compact.sincronitzacio.retirades.length,1);
  assert.throws(()=>registraAckCrdtRural(merged,p,ack(old),AUTH),e=>e.code==='RURAL_CRDT_ACK_CLOCK_REGRESSION');
 });
 let report;
 await t.test('LSSI reuses existing denunciations, exact receipt and no automatic hiding',async()=>{
  report=(await as(db,B,REPORT,[id(100),'altre','Detailed report',id(300)]))[0].r;assert.equal(report.estat,'rebuda');assert.equal(report.versio,1);
  assert.deepEqual((await as(db,B,REPORT,[id(100),'altre','Detailed report',id(300)]))[0].r,{...report,repetida:true});
  await assert.rejects(as(db,B,REPORT,[id(101),'altre','Changed',id(300)]),code('40001'));
  assert.equal((await db.query('select moderation_state from public.section_submissions where id=$1',[id(100)])).rows[0].moderation_state,'visible');
 });
 await t.test('ACL/RLS deny anon, neighbour and aal1 moderator; private columns revoked',async()=>{
  for(const who of[null,A,B]){
   await assert.rejects(as(db,who,"select public.llista_denuncies_diligents('rebuda',50)"),code('42501'));
   await assert.rejects(as(db,who,REVIEW,[report.id,'rebuda',1,'en_revisio','Reason',id(310)]),code('42501'));
   for(const table of['r3213_crdt_dots','r3213_crdt_captures','r3213_lssi_flux','r3213_lssi_audit','r3213_lssi_rebuts'])await assert.rejects(as(db,who,`select * from private.${table}`),code('42501'));
  }
  await assert.rejects(as(db,ADMIN,"select public.llista_denuncies_diligents('rebuda',50)",[],'aal1'),code('42501'));
  for(const column of['ip_hash','denunciant','autor_id'])await assert.rejects(as(db,B,`select ${column} from public.denuncies`),code('42501'));
  assert.equal((await as(db,B,'select id from public.denuncies')).length,1);assert.equal((await as(db,A,'select id from public.denuncies')).length,0);
  const rows=(await as(db,ADMIN,"select public.llista_denuncies_diligents('rebuda',50) r"))[0].r;assert.equal(rows.length,1);assert.equal('ip_hash' in rows[0],false);
 });
 await t.test('LSSI CAS human caution, audit trail and immutable original content',async()=>{
  const before=(await db.query('select payload,created_at from public.section_submissions where id=$1',[id(100)])).rows[0];
  const args=[report.id,'rebuda',1,'en_revisio','Human investigation',id(311)];assert.equal((await as(db,ADMIN,REVIEW,args))[0].r.versio,2);
  assert.equal((await as(db,ADMIN,REVIEW,args))[0].r.repetida,true);
  await assert.rejects(as(db,ADMIN,REVIEW,[report.id,'rebuda',1,'arxivada','Obsolete decision',id(312)]),code('40001'));
  assert.equal((await as(db,ADMIN,REVIEW,[report.id,'en_revisio',2,'ocultacio_cautelar','Documented precaution',id(313)]))[0].r.estat,'ocultacio_cautelar');
  assert.equal((await db.query('select moderation_state from public.section_submissions where id=$1',[id(100)])).rows[0].moderation_state,'retirada_cautelar');
  assert.deepEqual((await db.query('select payload,created_at from public.section_submissions where id=$1',[id(100)])).rows[0],before);
  await as(db,ADMIN,REVIEW,[report.id,'ocultacio_cautelar',3,'resolta','Documented resolution',id(314)]);
  assert.equal((await db.query('select count(*)::int n from private.r3213_lssi_audit where denuncia_id=$1',[report.id])).rows[0].n,4);
  await assert.rejects(as(db,ADMIN,REVIEW,[report.id,'resolta',4,'rebuda','Cannot reopen',id(315)]),code('22023'));
 });
 await t.test('legacy report/review and new workflow share the same versioned state and audit',async()=>{
  await as(db,B,"select public.denuncia_publicacio_mur($1,'altre','Legacy report')",[id(102)],'aal2','192.0.2.55');
  const did=(await db.query('select id from public.denuncies where objecte_id=$1',[id(102)])).rows[0].id;
  assert.equal((await db.query('select estat from private.r3213_lssi_flux where denuncia_id=$1',[did])).rows[0].estat,'rebuda');
  await as(db,ADMIN,"select public.admin_revisa_denuncia_lssi($1,'retirada','Legacy documented human caution','pendent')",[did]);
  const state=(await db.query('select estat,versio from private.r3213_lssi_flux where denuncia_id=$1',[did])).rows[0];assert.deepEqual(state,{estat:'ocultacio_cautelar',versio:2});
  assert.equal((await db.query('select count(*)::int n from private.r3213_lssi_audit where denuncia_id=$1',[did])).rows[0].n,2);
  await assert.rejects(as(db,ADMIN,REVIEW,[did,'rebuda',1,'en_revisio','Stale new API',id(320)]),code('40001'));
  await as(db,ADMIN,REVIEW,[did,'ocultacio_cautelar',2,'resolta','New API closes the old case',id(321)]);
  assert.equal((await db.query('select estat from public.denuncies where id=$1',[did])).rows[0].estat,'revisada');
 });
 await t.test('real ACL/RLS mutants are killed by least-privilege and owner-row oracles',async()=>{
  const surface=async()=>{const rows=(await db.query("select relrowsecurity,has_table_privilege('authenticated',c.oid,'SELECT') readable from pg_class c where c.oid in('private.r3213_crdt_dots'::regclass,'private.r3213_crdt_captures'::regclass,'private.r3213_lssi_audit'::regclass,'private.r3213_lssi_flux'::regclass,'private.r3213_lssi_rebuts'::regclass)")).rows;assert.equal(rows.length,5);assert.ok(rows.every(x=>x.relrowsecurity&&!x.readable));};
  await surface();
  for(const mutation of['grant select on private.r3213_lssi_audit to authenticated','alter table private.r3213_crdt_captures disable row level security']){
   await db.query('begin');try{await db.query(mutation);await assert.rejects(surface());}finally{await db.query('rollback');}
  }
  await db.query('begin');try{
   await db.query('alter table public.denuncies disable row level security');
   await db.query("select set_config('request.jwt.claim.sub',$1,true)",[A]);await db.query('set local role authenticated');
   assert.ok((await db.query('select id from public.denuncies')).rows.length>0,'RLS mutant leaks another actor row');
  }finally{await db.query('rollback');}
  assert.equal((await as(db,A,'select id from public.denuncies')).length,0);
 });
 if(cluster){
  const a=await cluster.connect(),b=await cluster.connect(),pa=(await a.query('select pg_backend_pid() p')).rows[0].p,pb=(await b.query('select pg_backend_pid() p')).rows[0].p;
  assert.notEqual(pa,pb);t.diagnostic(JSON.stringify({independentBackendPids:[pa,pb],isolation:'read committed'}));
  await t.test('native PF03 observed two-session lock: commit replay and rollback keep captures durable',async()=>{
   for(const outcome of['commit','rollback']){
    const p=preparaSincronitzacioCrdtRural(first,'race-'+outcome);await begin(a);await begin(b);assert.equal((await b.query('show transaction_isolation')).rows[0].transaction_isolation,'read committed');
    const r1=(await a.query(ACK,params(p))).rows[0].r,pending=b.query(ACK,params(p));pending.catch(()=>{});
    try{await blocked(db,pa,pb);await a.query(outcome);const r2=(await pending).rows[0].r;await b.query('commit');if(outcome==='commit')assert.deepEqual(r2,r1);}
    finally{await a.query('rollback');await b.query('rollback');}
    assert.equal((await db.query('select count(*)::int n from private.r3213_crdt_captures where request_id=$1',[p.requestId])).rows[0].n,1);
   }
  });
  await t.test('native PF03 disjoint snapshots both survive; concurrent DOT equivocation rolls back the contender',async()=>{
   for(const conflict of[false,true]){
    const replica=conflict?'F':'E';
    const stateA=canviaCrdtRural(estatCrdtRuralBuit(),{id:'concurrent-'+replica,replica,comptador:1,nota:note('First device')});
    const stateB=canviaCrdtRural(estatCrdtRuralBuit(),{id:conflict?'concurrent-F':'disjoint-G',replica:conflict?'F':'G',comptador:1,nota:note('Second device')});
    const one=preparaSincronitzacioCrdtRural(stateA,'parallel-a-'+replica),two=preparaSincronitzacioCrdtRural(stateB,'parallel-b-'+replica);
    await begin(a);await begin(b);const r1=(await a.query(ACK,params(one))).rows[0].r;
    const pending=b.query(ACK,params(two)).then(x=>({x}),e=>({e}));
    try{
     await blocked(db,pa,pb);await a.query('commit');const result=await pending;
     if(conflict){assert.equal(result.e?.code,'40001');await b.query('rollback');}
     else{assert.equal(result.e,undefined);await b.query('commit');assert.ok(result.x.rows[0].r.confirmatEl>r1.confirmatEl);}
    }finally{await a.query('rollback');await b.query('rollback');}
    const count=(await db.query('select count(*)::int n from private.r3213_crdt_captures where request_id=any($1::text[])',[[one.requestId,two.requestId]])).rows[0].n;
    assert.equal(count,conflict?1:2);
   }
  });
  await t.test('native LSSI competing CAS decisions serialize without duplicate audit',async()=>{
   const r=(await as(db,A,REPORT,[id(105),'altre','Concurrent fixture',id(350)],'aal2','192.0.2.40'))[0].r;
   await begin(a,ADMIN);await begin(b,ADMIN);
   const r1=(await a.query(REVIEW,[r.id,'rebuda',1,'en_revisio','First decision',id(351)])).rows[0].r;
   const pending=b.query(REVIEW,[r.id,'rebuda',1,'arxivada','Competing decision',id(352)]).then(x=>({x}),e=>({e}));
   try{await blocked(db,pa,pb);await a.query('commit');assert.equal((await pending).e?.code,'40001');await b.query('rollback');assert.equal(r1.versio,2);}
   finally{await a.query('rollback');await b.query('rollback');}
   assert.equal((await db.query('select count(*)::int n from private.r3213_lssi_audit where denuncia_id=$1',[r.id])).rows[0].n,2);
  });
 }
 await t.test('author quota survives forged headers; unrelated NULL-IP accounts do not share a bucket',async()=>{
  await db.query("update public.denuncies set creat_al=clock_timestamp()-interval '2 minutes' where denunciant=any($1::uuid[])",[[A,B,C]]);
  const forged=n=>({'x-real-ip':'192.0.2.99','cf-connecting-ip':`198.51.100.${n+1}`,'x-forwarded-for':`203.0.113.${n+1}, 192.0.2.99`});
  for(let n=0;n<5;n++)await as(db,A,REPORT,[id(110+n),'altre','Burst fixture',id(400+n)],'aal2',forged(n));
  await assert.rejects(as(db,A,REPORT,[id(115),'altre','Sixth report',id(410)],'aal2',forged(90)),code('42900'));
  await assert.rejects(as(db,A,"select public.denuncia_contingut('publicacio','bypass','altre','Bypass')",[],'aal2',forged(91)),code('42900'));
  for(let n=0;n<5;n++)await as(db,B,REPORT,[id(116+n),'altre','Independent account fixture',id(420+n)],'aal2',forged(n));
  await assert.rejects(as(db,B,REPORT,[id(121),'altre','Sixth B',id(431)],'aal2',forged(92)),code('42900'));
  // Same claimed IP is not a shared authenticated identity. The old NULL-grouping mutant kills this oracle.
  const independent=()=>as(db,C,REPORT,[id(121),'altre','C remains independent',id(430)],'aal2',forged(0));
  const good=(await db.query("select pg_get_functiondef('private.denuncies_abans_insercio()'::regprocedure) ddl")).rows[0].ddl;
  const mutant=good.replace('d.denunciant is null and d.ip_hash is null','d.ip_hash is null');assert.notEqual(mutant,good);
  // Remove the branch's anonymous-only guard as well: this is the actual historical global NULL bug.
  const globalNull=mutant.replace('ELSIF v_jo IS NULL THEN','ELSE').replace('elsif v_jo is null then','else');assert.notEqual(globalNull,mutant);
  try{await db.query(globalNull);await assert.rejects(independent(),code('42900'));}finally{await db.query(good);}
  assert.equal((await independent())[0].r.estat,'rebuda');
  for(let n=1;n<5;n++)await as(db,C,"select public.denuncia_contingut('missatge',$1,'altre','C quota')",['c277-c-'+n],'aal2',forged(n));
  await assert.rejects(as(db,C,"select public.denuncia_contingut('missatge','c277-c-sixth','altre','C quota')",[],'aal2',forged(93)),code('42900'));
  assert.equal((await db.query('select count(*)::int n from public.denuncies where ip_hash is not null')).rows[0].n,0,'unverified headers never create an IP hash');
  await db.query("update public.denuncies set creat_al=clock_timestamp()-interval '2 minutes' where denunciant=any($1::uuid[])",[[A,B,C]]);
 });
 await t.test('account deletion purges authenticated replay receipts, captures and DOTs; anonymous receipt remains',async()=>{
  const user=id(500);
  await db.query('insert into auth.users(id,email,email_confirmed_at,raw_user_meta_data) values($1,$2,now(),$3)',[user,'retention@example.invalid',{full_name:'Retention LAB',tenant_id:TOWN,accepta_rgpd:true}]);
  await db.query('insert into private.normes_acceptades(usuari_id,versio) values($1,private.versio_normes_vigent())',[user]);
  await db.query('insert into public.town_memberships(town_id,user_id) values($1,$2) on conflict do nothing',[TOWN,user]);
  await db.query("insert into public.user_platform_roles(user_id,role) values($1,'superadmin')",[user]);
  const own=(await as(db,user,REPORT,[id(123),'altre','Report text is not duplicated in replay receipt',id(501)],'aal2','192.0.2.201'))[0].r;
  await as(db,user,REVIEW,[own.id,'rebuda',1,'en_revisio','Private review justification',id(502)],'aal2','192.0.2.201');
  await as(db,user,ACK,params(preparaSincronitzacioCrdtRural(first,'retention')));
  const anon=(await as(db,null,REPORT,[id(124),'altre','Anonymous report',id(503)],'aal2','192.0.2.202'))[0].r;
  const anonymousBefore=(await db.query('select subjecte,operacio_id,peticio_sha256,rebut,actor_id from private.r3213_lssi_rebuts where operacio_id=$1',[id(503)])).rows;
  assert.equal(anonymousBefore.length,1);assert.equal(anonymousBefore[0].actor_id,null);
  assert.equal((await db.query('select count(*)::int n from private.r3213_lssi_rebuts where actor_id=$1',[user])).rows[0].n,2);
  const fields=(await db.query("select column_name from information_schema.columns where table_schema='private' and table_name='r3213_lssi_rebuts'")).rows.map(r=>r.column_name);
  assert.equal(fields.includes('peticio'),false);assert.ok(fields.includes('peticio_sha256'));
  const auditBefore=(await db.query('select anterior,estat,justificacio from private.r3213_lssi_audit where denuncia_id=$1 order by creat_al,id',[own.id])).rows;
  await db.query('delete from auth.users where id=$1',[user]);
  for(const [table,column] of[['r3213_lssi_rebuts','actor_id'],['r3213_crdt_captures','owner_id'],['r3213_crdt_dots','owner_id']]){
   assert.equal((await db.query(`select count(*)::int n from private.${table} where ${column}=$1`,[user])).rows[0].n,0);
  }
  assert.equal((await db.query('select count(*)::int n from private.r3213_lssi_rebuts where subjecte=$1 or subjecte=$2',[user,'review:'+user])).rows[0].n,0);
  assert.deepEqual((await db.query('select subjecte,operacio_id,peticio_sha256,rebut,actor_id from private.r3213_lssi_rebuts where operacio_id=$1',[id(503)])).rows,anonymousBefore);
  assert.deepEqual((await db.query('select anterior,estat,justificacio from private.r3213_lssi_audit where denuncia_id=$1 order by creat_al,id',[own.id])).rows,auditBefore);
  assert.ok((await db.query('select actor_id from private.r3213_lssi_audit where denuncia_id=$1',[own.id])).rows.every(r=>r.actor_id===null));
  assert.equal((await db.query('select denunciant from public.denuncies where id=$1',[own.id])).rows[0].denunciant,null);
  assert.equal((await db.query('select estat from private.r3213_lssi_flux where denuncia_id=$1',[anon.id])).rows[0].estat,'rebuda');
 });

 await t.test('legacy nullable detail remains readable and a now-private publication can be archived',async()=>{
  await as(db,C,"select public.denuncia_publicacio_mur($1,'altre',null)",[id(122)],'aal2','192.0.2.220');
  const did=(await db.query('select id from public.denuncies where objecte_id=$1',[id(122)])).rows[0].id;
  const rows=(await as(db,ADMIN,"select public.llista_denuncies_diligents('rebuda',100) r"))[0].r;
  const row=rows.find(r=>r.id===did);assert.equal(row.detall,null);assert.equal(filaDenunciaDiligent(row).detall,'');
  await db.query("update public.section_submissions set visibility='private' where id=$1",[id(122)]);
  const before=(await db.query('select payload,visibility,moderation_state from public.section_submissions where id=$1',[id(122)])).rows[0];
  assert.equal((await as(db,ADMIN,REVIEW,[did,'rebuda',1,'arxivada','Publication is already private; archive the case',id(901)]))[0].r.estat,'arxivada');
  assert.deepEqual((await db.query('select payload,visibility,moderation_state from public.section_submissions where id=$1',[id(122)])).rows[0],before);
  assert.equal((await db.query('select estat from public.denuncies where id=$1',[did])).rows[0].estat,'desestimada');
  assert.equal((await db.query('select count(*)::int n from private.r3213_lssi_audit where denuncia_id=$1',[did])).rows[0].n,2);
 });
 await t.test('deleted publication allows case review and resolution, while caution requires a live public target',async()=>{
  const r=(await as(db,C,REPORT,[id(120),'altre','Publication later deleted',id(902)],'aal2','192.0.2.221'))[0].r;
  await db.query('update public.section_submissions set deleted_at=clock_timestamp() where id=$1',[id(120)]);
  assert.equal((await as(db,ADMIN,REVIEW,[r.id,'rebuda',1,'en_revisio','Review after deletion',id(903)]))[0].r.estat,'en_revisio');
  const before=(await db.query('select estat,versio from private.r3213_lssi_flux where denuncia_id=$1',[r.id])).rows;
  const audit=(await db.query('select count(*)::int n from private.r3213_lssi_audit where denuncia_id=$1',[r.id])).rows[0].n;
  await assert.rejects(as(db,ADMIN,REVIEW,[r.id,'en_revisio',2,'ocultacio_cautelar','Cannot caution a deleted target',id(904)]),code('40001'));
  await db.query('delete from public.section_submissions where id=$1',[id(120)]);
  await assert.rejects(as(db,ADMIN,REVIEW,[r.id,'en_revisio',2,'ocultacio_cautelar','Cannot caution an absent target',id(905)]),code('22023'));
  assert.deepEqual((await db.query('select estat,versio from private.r3213_lssi_flux where denuncia_id=$1',[r.id])).rows,before);
  assert.equal((await db.query('select count(*)::int n from private.r3213_lssi_audit where denuncia_id=$1',[r.id])).rows[0].n,audit);
  assert.equal((await as(db,ADMIN,REVIEW,[r.id,'en_revisio',2,'resolta','Resolve the case after physical deletion',id(906)]))[0].r.estat,'resolta');
  assert.equal((await db.query('select estat from public.denuncies where id=$1',[r.id])).rows[0].estat,'revisada');
  assert.equal((await db.query('select count(*)::int n from private.r3213_lssi_audit where denuncia_id=$1',[r.id])).rows[0].n,3);
 });
 await t.test('legacy profile reports remain outside the publication-only inbox and review RPC',async()=>{
  await as(db,C,"select public.denuncia_contingut('persona',$1,'altre','Legacy profile report')",[ADMIN],'aal2','192.0.2.222');
  const did=(await db.query("select id from public.denuncies where objecte_tipus='persona' and objecte_id=$1",[ADMIN])).rows[0].id;
  assert.equal((await db.query('select count(*)::int n from private.r3213_lssi_flux where denuncia_id=$1',[did])).rows[0].n,0);
  const rows=(await as(db,ADMIN,"select public.llista_denuncies_diligents('rebuda',100) r"))[0].r;assert.equal(rows.some(r=>r.id===did),false);
  await assert.rejects(as(db,ADMIN,REVIEW,[did,'rebuda',1,'en_revisio','Use the original profile workflow',id(907)]),code('22023'));
  assert.equal((await db.query('select estat from public.denuncies where id=$1',[did])).rows[0].estat,'pendent');
 });

 const rawReport="select public.denuncia_contingut('missatge',$1,'altre','C277 quota fixture') r";
 await t.test('known IP branch keeps shared10/min with an explicit operator-only source double, not headers',async()=>{
  await db.query("update public.denuncies set creat_al=clock_timestamp()-interval '2 minutes' where denunciant=any($1::uuid[])",[[A,B,C]]);
  const original=(await db.query("select pg_get_functiondef('private.empremta_ip_moderacio()'::regprocedure) ddl")).rows[0].ddl;
  // Operator fixture supplies a constant trusted source; production capcalera_client stays untouched/NULL.
  try{
   await db.query("create or replace function private.empremta_ip_moderacio() returns text language plpgsql stable security definer set search_path='' as $$ begin return private.hash_subjecte('ip:192.0.2.77'); end; $$");
   for(let n=0;n<10;n++)await as(db,n<5?A:B,rawReport,['c277-ip-'+n]);
   await assert.rejects(as(db,C,rawReport,['c277-ip-eleventh']),code('42900'));
   const hashes=(await db.query("select distinct ip_hash from public.denuncies where objecte_id like 'c277-ip-%'")).rows;
   assert.equal(hashes.length,1);assert.match(hashes[0].ip_hash,/^[a-f0-9]{64}$/);assert.equal(hashes[0].ip_hash.includes('192.0.2'),false);
  }finally{await db.query(original);}
  await db.query("update public.denuncies set creat_al=clock_timestamp()-interval '2 minutes' where denunciant=any($1::uuid[])",[[A,B,C]]);
 });
 await t.test('account hourly20 and anonymous10/min,50/h,300/global remain exact with header rotation',async()=>{
  const user=id(650);
  await db.query('insert into auth.users(id,email,email_confirmed_at,raw_user_meta_data) values($1,$2,now(),$3)',[user,'quota-hour@example.invalid',{full_name:'Quota LAB',tenant_id:TOWN,accepta_rgpd:true}]);
  await db.query('insert into private.normes_acceptades(usuari_id,versio) values($1,private.versio_normes_vigent())',[user]);
  for(let n=0;n<20;n++){
   if(n&&n%5===0)await db.query("update public.denuncies set creat_al=clock_timestamp()-interval '2 minutes' where denunciant=$1",[user]);
   await as(db,user,rawReport,['c277-hour-'+n],'aal2',{'cf-connecting-ip':`198.51.100.${n+1}`});
  }
  await db.query("update public.denuncies set creat_al=clock_timestamp()-interval '2 minutes' where denunciant=$1",[user]);
  await assert.rejects(as(db,user,rawReport,['c277-hour-21']),code('42900'));
  await db.query("update public.denuncies set creat_al=clock_timestamp()-interval '2 hours' where denunciant is null");
  for(let n=0;n<50;n++){
   if(n&&n%10===0)await db.query("update public.denuncies set creat_al=clock_timestamp()-interval '2 minutes' where objecte_id like 'c277-anon-%'");
   await as(db,null,rawReport,['c277-anon-'+n],'aal2',{'x-real-ip':`203.0.113.${n+1}`,'cf-connecting-ip':`198.51.100.${n+1}`});
   if(n===9)await assert.rejects(as(db,null,rawReport,['c277-anon-eleven'],'aal2',{'x-forwarded-for':'1.2.3.4'}),code('42900'));
  }
  await db.query("update public.denuncies set creat_al=clock_timestamp()-interval '2 minutes' where objecte_id like 'c277-anon-%'");
  await assert.rejects(as(db,null,rawReport,['c277-anon-51']),code('42900'));
  // Seed explicit historical operator rows, then restore the exact trigger before checking the300 boundary.
  try{
   await db.query('alter table public.denuncies disable trigger denuncies_abans_insercio');
   await db.query("insert into public.denuncies(id,objecte_tipus,objecte_id,motiu,estat,creat_al,ip_hash) select gen_random_uuid(),'missatge','c277-history-'||n,'altre','pendent',clock_timestamp()-interval '2 minutes','historical-operator-fixture' from generate_series(1,250) n");
  }finally{await db.query('alter table public.denuncies enable trigger denuncies_abans_insercio');}
  assert.equal((await db.query("select tgenabled from pg_trigger where tgname='denuncies_abans_insercio' and tgrelid='public.denuncies'::regclass")).rows[0].tgenabled,'O');
  assert.equal((await db.query("select count(*)::int n from public.denuncies where denunciant is null and creat_al>clock_timestamp()-interval '1 hour'")).rows[0].n,300);
  await assert.rejects(as(db,null,rawReport,['c277-anon-global-301']),e=>e.code==='42900'&&/massa denúncies anònimes/.test(e.message));
 });
 if(cluster)await t.test('native quota contenders serialize at fifth and eleventh without an overshoot',async()=>{
  const a=await cluster.connect(),b=await cluster.connect();
  const pa=(await a.query('select pg_backend_pid() p')).rows[0].p,pb=(await b.query('select pg_backend_pid() p')).rows[0].p;
  const user=id(651);
  await db.query('insert into auth.users(id,email,email_confirmed_at,raw_user_meta_data) values($1,$2,now(),$3)',[user,'quota-race@example.invalid',{full_name:'Race LAB',tenant_id:TOWN,accepta_rgpd:true}]);
  await db.query('insert into private.normes_acceptades(usuari_id,versio) values($1,private.versio_normes_vigent())',[user]);
  for(let n=0;n<4;n++)await as(db,user,rawReport,['c277-race-'+n]);
  await begin(a,user);await begin(b,user);await a.query(rawReport,['c277-race-fifth']);
  const pending=b.query(rawReport,['c277-race-sixth']).then(x=>({x}),e=>({e}));
  try{await blocked(db,pa,pb);await a.query('commit');assert.equal((await pending).e?.code,'42900');}finally{await a.query('rollback');await b.query('rollback');}
  assert.equal((await db.query('select count(*)::int n from public.denuncies where denunciant=$1',[user])).rows[0].n,5);
  await db.query("update public.denuncies set creat_al=clock_timestamp()-interval '2 hours' where denunciant is null");
  for(let n=0;n<9;n++)await as(db,null,rawReport,['c277-race-anon-'+n]);
  await begin(a,null);await begin(b,null);await a.query(rawReport,['c277-race-anon-tenth']);
  const anonPending=b.query(rawReport,['c277-race-anon-eleventh']).then(x=>({x}),e=>({e}));
  try{await blocked(db,pa,pb);await a.query('commit');assert.equal((await anonPending).e?.code,'42900');}finally{await a.query('rollback');await b.query('rollback');}
  assert.equal((await db.query("select count(*)::int n from public.denuncies where objecte_id like 'c277-race-anon-%'")).rows[0].n,10);
  const rollbackUser=id(652);
  await db.query('insert into auth.users(id,email,email_confirmed_at,raw_user_meta_data) values($1,$2,now(),$3)',[rollbackUser,'quota-rollback@example.invalid',{full_name:'Rollback LAB',tenant_id:TOWN,accepta_rgpd:true}]);
  await db.query('insert into private.normes_acceptades(usuari_id,versio) values($1,private.versio_normes_vigent())',[rollbackUser]);
  for(let n=0;n<4;n++)await as(db,rollbackUser,rawReport,['c277-rollback-'+n]);
  await begin(a,rollbackUser);await begin(b,rollbackUser);await a.query(rawReport,['c277-rollback-discarded']);
  const afterRollback=b.query(rawReport,['c277-rollback-fifth']).then(x=>({x}),e=>({e}));
  try{await blocked(db,pa,pb);await a.query('rollback');const result=await afterRollback;assert.equal(result.e,undefined);assert.equal(result.x.rows[0].r.rebuda,true);await b.query('commit');}finally{await a.query('rollback');await b.query('rollback');}
  assert.equal((await db.query('select count(*)::int n from public.denuncies where denunciant=$1',[rollbackUser])).rows[0].n,5);
  await db.query("update public.denuncies set creat_al=clock_timestamp()-interval '2 hours' where denunciant is null");
  for(let n=0;n<9;n++)await as(db,null,rawReport,['c277-rollback-anon-'+n]);
  await begin(a,null);await begin(b,null);await a.query(rawReport,['c277-rollback-anon-discarded']);
  const anonAfterRollback=b.query(rawReport,['c277-rollback-anon-tenth']).then(x=>({x}),e=>({e}));
  try{await blocked(db,pa,pb);await a.query('rollback');const result=await anonAfterRollback;assert.equal(result.e,undefined);assert.equal(result.x.rows[0].r.rebuda,true);await b.query('commit');}finally{await a.query('rollback');await b.query('rollback');}
  assert.equal((await db.query("select count(*)::int n from public.denuncies where objecte_id like 'c277-rollback-anon-%'")).rows[0].n,10);
 });

 await t.test('post-install hostile temp types cannot redirect definer JSONB, timestamp or interval casts; cast mutant is killed',async()=>{
  const names=['jsonb','timestamptz','interval'];
  const start=SQL.indexOf('create function public.confirma_captura_crdt_rural('),ending=SQL.indexOf('end; $$;',start);
  assert.ok(start>=0&&ending>start);const good=SQL.slice(start,ending+'end; $$;'.length).replace('create function','create or replace function');
  const marker='capture:=p_capture::pg_catalog.jsonb',mutant=good.replace(marker,'capture:=p_capture::jsonb');assert.notEqual(mutant,good,'hostile-cast mutant must really change the RPC');
  try{
   for(const name of names)await db.query(`create domain pg_temp.${name} as pg_catalog.${name} check(false)`);
   // Reinstall the exact qualified definition to compile its statements with
   // the hostile types already present, rather than rely on cached plans.
   await db.query(good);
   const one=(await as(db,C,ACK,params(preparaSincronitzacioCrdtRural(first,'hostile-one'))))[0].r;
   const two=(await as(db,C,ACK,params(preparaSincronitzacioCrdtRural(first,'hostile-two'))))[0].r;
   assert.ok(two.confirmatEl>one.confirmatEl);
   await db.query(mutant);
   await assert.rejects(as(db,C,ACK,params(preparaSincronitzacioCrdtRural(first,'hostile-mutant'))),code('23514'));
   await db.query(good);
   assert.equal((await as(db,C,ACK,params(preparaSincronitzacioCrdtRural(first,'hostile-restored'))))[0].r.ack_remot_confirmat,true);
  }finally{
   await db.query(good);
   for(const name of names.reverse())await db.query(`drop domain if exists pg_temp.${name}`);
  }
 });

 await t.test('Q1 v2 with R32.15: 50 fake IDs exhaust Bucket B without starving Mur Bucket A, NULL-IP anon reports get distinct receipts (no 55000/leak), and 6th same-post report hits 42900',async()=>{
  await db.query("update public.denuncies set creat_al=clock_timestamp()-interval '2 hours' where denunciant is null");
  const liveMurA=id(109),liveMurB=id(108);
  try{
   await db.query('alter table public.denuncies disable trigger denuncies_abans_insercio');
   await db.query("insert into public.denuncies(id,objecte_tipus,objecte_id,motiu,estat,creat_al,ip_hash) values(gen_random_uuid(),'publicacio',$1,'altre','pendent',clock_timestamp()-interval '3 hours','historical-ip-fixture')",[liveMurA]);
  }finally{await db.query('alter table public.denuncies enable trigger denuncies_abans_insercio');}

  for(let n=0;n<49;n++){
   if(n&&n%10===0)await db.query("update public.denuncies set creat_al=clock_timestamp()-interval '2 minutes' where objecte_id like 'c999-fals-%'");
   const r=(await as(db,null,rawReport,['c999-fals-'+n],'aal1',{'x-real-ip':`203.0.113.${(n%200)+1}`}))[0].r;
   assert.deepEqual(r,{rebuda:true,repetida:false});
  }
  await db.query("update public.denuncies set creat_al=clock_timestamp()-interval '2 minutes' where objecte_id like 'c999-fals-%'");
  const misTyped=(await as(db,null,"select public.denuncia_contingut('producte',$1,'altre','Tipus fals') r",[liveMurB]))[0].r;
  assert.deepEqual(misTyped,{rebuda:true,repetida:false});
  await db.query("update public.denuncies set creat_al=clock_timestamp()-interval '2 minutes' where objecte_tipus='producte' and objecte_id=$1",[liveMurB]);
  await assert.rejects(as(db,null,rawReport,['c999-fals-50']),e=>e.code==='42900'&&/SDP-MOD-429/.test(e.message));
  await assert.rejects(as(db,null,"select public.denuncia_contingut('producte',$1,'altre','Tipus fals 2') r",[liveMurA]),e=>e.code==='42900'&&/SDP-MOD-429/.test(e.message));

  const murDirect=(await as(db,null,"select public.denuncia_publicacio_mur($1,'altre','Avís directe Mur') r",[liveMurA]))[0].r;
  assert.deepEqual(murDirect,{rebuda:true,repetida:false});
  const dil1=(await as(db,null,REPORT,[liveMurA,'ofensiu','Visitant anònim 1 amb R32.15',id(951)]))[0].r;
  const dil2=(await as(db,null,REPORT,[liveMurA,'spam_frau','Visitant anònim 2 amb R32.15',id(952)]))[0].r;
  assert.equal(dil1.estat,'rebuda');assert.equal(dil1.repetida,false);
  assert.equal(dil2.estat,'rebuda');assert.equal(dil2.repetida,false);
  assert.notEqual(dil1.id,dil2.id,'Two distinct NULL-IP visitors never share or leak the same receipt UUID');

  const dil3=(await as(db,null,REPORT,[liveMurA,'altre','Visitant 3',id(953)]))[0].r;
  const dil4=(await as(db,null,REPORT,[liveMurA,'altre','Visitant 4',id(954)]))[0].r;
  assert.equal(dil3.repetida,false);assert.equal(dil4.repetida,false);
  await assert.rejects(as(db,null,REPORT,[liveMurA,'altre','Sisé sobre mateix post',id(955)]),e=>e.code==='42900'&&/SDP-MOD-429/.test(e.message));
  await assert.rejects(as(db,null,"select public.denuncia_publicacio_mur($1,'altre','Sisé via mur') r",[liveMurA]),e=>e.code==='42900'&&/SDP-MOD-429/.test(e.message));
  const otherPostOk=(await as(db,null,REPORT,[liveMurB,'altre','Un altre post real continua lliure',id(956)]))[0].r;
  assert.equal(otherPostOk.estat,'rebuda');assert.equal(otherPostOk.repetida,false);

  const beforeIdent=(await db.query("select oid,proowner,proacl::text acl,encode(sha256(convert_to(prosrc,'UTF8')),'hex') body from pg_proc where oid='private.denuncies_abans_insercio()'::regprocedure")).rows[0];
  const origDdl=(await db.query("select pg_get_functiondef('private.denuncies_abans_insercio()'::regprocedure) ddl")).rows[0].ddl;
  const drifted=origDdl.replace("new.estat := 'pendent';","new.estat := 'pendent'; perform 1;");
  assert.notEqual(drifted,origDdl);
  try{
   await db.query(drifted);
   try{await assert.rejects(exec(Q1),e=>e.code==='55000'&&/SDP-Q1-FONT-DESCONEGUDA/.test(e.message));}
   finally{await db.query('rollback');}
  }finally{await db.query(origDdl);}
  await exec(Q1);
  assert.deepEqual((await db.query("select oid,proowner,proacl::text acl,encode(sha256(convert_to(prosrc,'UTF8')),'hex') body from pg_proc where oid='private.denuncies_abans_insercio()'::regprocedure")).rows[0],beforeIdent);
 });

 /* Costura final v1.2.29 (esmena P1 del Gauntlet de 261130) · Roja amb el Q1 del kit (el Cubell A comptava files: 10 peces
    públiques reals × 5 denúncies el buidaven per a tot el Mur durant una hora), verda amb l'esmena (compta peces distintes). */
 await t.test('Q1 esmena P1: 10 peces reals × 5 denúncies anònimes no buiden el Cubell A; la sisena sobre una peça continua a 42900',async()=>{
  await db.query("update public.denuncies set creat_al=clock_timestamp()-interval '2 hours' where denunciant is null");
  const peces=[107,110,111,112,113,114,116,117,118,119].map(id),legitima=id(106);
  let crides=0;
  for(const peca of peces)for(let k=0;k<5;k++){
   if(crides&&crides%10===0)await db.query("update public.denuncies set creat_al=clock_timestamp()-interval '2 minutes' where denunciant is null and creat_al>clock_timestamp()-interval '1 minute'");
   const r=(await as(db,null,"select public.denuncia_contingut('publicacio',$1,'altre','Atac Cubell A') r",[peca]))[0].r;
   assert.deepEqual(r,{rebuda:true,repetida:false});crides++;
  }
  assert.equal(crides,50);
  await db.query("update public.denuncies set creat_al=clock_timestamp()-interval '2 minutes' where denunciant is null and creat_al>clock_timestamp()-interval '1 minute'");
  const ok=(await as(db,null,REPORT,[legitima,'ofensiu','Denúncia legítima després de l atac',id(960)]))[0].r;
  assert.equal(ok.estat,'rebuda');assert.equal(ok.repetida,false);
  await assert.rejects(as(db,null,"select public.denuncia_contingut('publicacio',$1,'altre','Sisena sobre la mateixa peça') r",[peces[0]]),e=>e.code==='42900'&&/SDP-MOD-429/.test(e.message));
 });

 /* Costura final v1.2.29 (esmena SQL-Q1-01 de la revisió hostil de 261130) · Roja amb el cos 9698988c: el sostre per
    peça comparava objecte_id com a text i denuncia_contingut accepta majúscules, de manera que cada variant de
    majúscules d'una sola peça real passava com una peça nova (la sonda de la revisora en va colar 50 i la legítima
    rebia 42900). Verda amb la canonització: la sisena variant cau a 42900, les cinc files es desen en minúscules i el
    compte deduplica la mateixa peça escrita en majúscules. Els UUID dels altres fixtures només tenen dígits. */
 await t.test('Q1 esmena SQL-Q1-01: les variants de majúscules d un UUID real són una sola peça (5 per peça), en minúscules, i el compte les deduplica',async()=>{
  await db.query("update public.denuncies set creat_al=clock_timestamp()-interval '2 hours' where denunciant is null");
  const U='abcdef12-abcd-4abc-8abc-abcdefabcdef';
  await db.query("insert into public.section_submissions(id,tenant_id,owner_user_id,section_id,title,payload,visibility) values($1,$2,$3,'mur','LAB',$4,'public')",[U,TOWN,A,{content:'Fixture',status:'published',visibility:'public'}]);
  const variants=[];
  for(let m=1;variants.length<6;m++){let v='',bit=0;for(const ch of U){if(/[a-f]/.test(ch)){v+=((m>>bit)&1)?ch.toUpperCase():ch;bit++;}else v+=ch;}variants.push(v);}
  assert.equal(new Set(variants).size,6);assert.ok(variants.every(v=>v!==U&&v.toLowerCase()===U));
  for(const v of variants.slice(0,5)){
   const r=(await as(db,null,"select public.denuncia_contingut('publicacio',$1,'altre','Variant de majúscules') r",[v]))[0].r;
   assert.deepEqual(r,{rebuda:true,repetida:false});
  }
  await assert.rejects(as(db,null,"select public.denuncia_contingut('publicacio',$1,'altre','Sisena variant') r",[variants[5]]),e=>e.code==='42900'&&/SDP-MOD-429/.test(e.message));
  const ok=(await as(db,null,REPORT,[id(106),'ofensiu','Legítima sobre una altra peça',id(970)]))[0].r;
  assert.equal(ok.estat,'rebuda');assert.equal(ok.repetida,false);
  assert.deepEqual((await db.query("select count(*)::int n,bool_and(objecte_id=$1) canonica from public.denuncies where lower(objecte_id)=$1 and estat='pendent' and denunciant is null",[U])).rows[0],{n:5,canonica:true});
  const user=id(653);
  await db.query('insert into auth.users(id,email,email_confirmed_at,raw_user_meta_data) values($1,$2,now(),$3)',[user,'q1-majuscules@example.invalid',{full_name:'Q1 LAB',tenant_id:TOWN,accepta_rgpd:true}]);
  await db.query('insert into private.normes_acceptades(usuari_id,versio) values($1,private.versio_normes_vigent())',[user]);
  const primera=(await as(db,user,"select public.denuncia_contingut('publicacio',$1,'altre','Compte en majúscules') r",[U.toUpperCase()]))[0].r;
  const segona=(await as(db,user,"select public.denuncia_contingut('publicacio',$1,'altre','Compte en minúscules') r",[U]))[0].r;
  assert.deepEqual(primera,{rebuda:true,repetida:false});assert.deepEqual(segona,{rebuda:true,repetida:true});
  assert.deepEqual((await db.query('select objecte_id from public.denuncies where denunciant=$1',[user])).rows,[{objecte_id:U}]);
 });

 /* Costura final v1.2.29 (REV2-Q1-01 de la segona revisió hostil) · La capçalera de Q1 diu que el lower() del sostre per
    peça i del Cubell A cobrix també les files d'abans de la canonització. Ací ho acredita: amb el disparador desactivat
    s'hi posen, dins de l'hora, 5 files anònimes pendents d'una peça en 5 variants de majúscules, 5 files no pendents
    (desestimades) d'una altra peça i 47 peces vives distintes amb una fila cadascuna. En forma canònica són 49 peces; sense
    el lower() del recompte en serien 53. Cauen els mutants que la revisora va deixar vius: sense lower al sostre per peça
    (la sisena sobre la peça majúscula passaria), sense lower al count(distinct) del Cubell A (la denúncia a la peça
    desestimada cauria, perquè en comptaria 53) i sense estat='pendent' al sostre per peça (les 5 desestimades la
    tancarien). La cinquantena peça omple el Cubell A, i la 51a cau a 42900. */
 await t.test('Q1 REV2-Q1-01: les files anònimes d abans de la canonització, en majúscules, compten com una sola peça al sostre per peça i al Cubell A',async()=>{
  await db.query("update public.denuncies set creat_al=clock_timestamp()-interval '2 hours' where denunciant is null");
  const U2='fedcba98-fedc-4fed-8fed-fedcbafedcba',desestimada=id(1400),vives=Array.from({length:47},(_,n)=>id(1401+n)),nova=id(1448),plena=id(1449);
  for(const peca of[U2,desestimada,...vives,nova,plena])
   await db.query("insert into public.section_submissions(id,tenant_id,owner_user_id,section_id,title,payload,visibility) values($1,$2,$3,'mur','LAB',$4,'public')",[peca,TOWN,A,{content:'Fixture',status:'published',visibility:'public'}]);
  const variants=[];
  for(let m=1;variants.length<5;m++){let v='',bit=0;for(const ch of U2){if(/[a-f]/.test(ch)){v+=((m>>bit)&1)?ch.toUpperCase():ch;bit++;}else v+=ch;}variants.push(v);}
  assert.equal(new Set(variants).size,5);assert.ok(variants.every(v=>v!==U2&&v.toLowerCase()===U2));
  const antiga="insert into public.denuncies(id,objecte_tipus,objecte_id,motiu,estat,creat_al) values(gen_random_uuid(),'publicacio',$1,'altre',$2,clock_timestamp()-interval '30 minutes')";
  try{
   await db.query('alter table public.denuncies disable trigger denuncies_abans_insercio');
   for(const v of variants)await db.query(antiga,[v,'pendent']);
   for(let k=0;k<5;k++)await db.query(antiga,[desestimada,'desestimada']);
   for(const peca of vives)await db.query(antiga,[peca,'pendent']);
  }finally{await db.query('alter table public.denuncies enable trigger denuncies_abans_insercio');}
  const recompte=(await db.query("select count(distinct (objecte_tipus,lower(objecte_id)))::int canoniques,count(distinct (objecte_tipus,objecte_id))::int literals,count(*) filter (where objecte_id<>lower(objecte_id))::int majuscules from public.denuncies where denunciant is null and ip_hash is null and creat_al>clock_timestamp()-interval '1 hour'")).rows[0];
  assert.deepEqual(recompte,{canoniques:49,literals:53,majuscules:5},'Fixture: 49 peces canòniques i 53 de literals');
  const reporta=(peca,nota)=>as(db,null,"select public.denuncia_contingut('publicacio',$1,'altre',$2) r",[peca,nota]);
  await assert.rejects(reporta(U2,'Sisena sobre la peça antiga en majúscules'),e=>e.code==='42900'&&/SDP-MOD-429: has enviat massa/.test(e.message));
  assert.deepEqual((await reporta(desestimada,'Les desestimades no compten al sostre per peça'))[0].r,{rebuda:true,repetida:false});
  assert.deepEqual((await reporta(nova,'La cinquantena peça'))[0].r,{rebuda:true,repetida:false});
  await assert.rejects(reporta(plena,'La 51a peça'),e=>e.code==='42900'&&/SDP-MOD-429: has enviat massa/.test(e.message));
  assert.equal((await db.query("select count(*)::int n from public.denuncies where objecte_id<>lower(objecte_id) and lower(objecte_id)=$1",[U2])).rows[0].n,5,'Les files antigues no es reescriuen');
 });

 /* Costura final v1.2.29 (REV3-Q1-COB de la tercera revisió hostil) · Tres predicats de classificació no tenien cap prova:
    s.visibility = 'public' i el not exists de private.mur_publicacions_revocades a la fila nova, i s.deleted_at is null a
    les files antigues. Una peça només per a membres, una revocada i una esborrada després de denunciar-la no són peces
    públiques i vives: les seues denúncies van al Cubell B (compta files) i no al sostre de 5 per peça ni al recompte de
    peces del Cubell A. Ací la sisena denúncia a la peça de membres i a la revocada és rebuda (sense el predicat de la fila
    nova, cauria a 42900 pel sostre per peça), i les 5 files de la peça esborrada passen al Cubell B: 18 files de les tres
    peces més 32 identificadors inventats omplin el Cubell B, i el 33è cau a 42900 (sense deleted_at a les files antigues,
    les 5 compten al Cubell A i el 33è entraria). Cada mutant cau en natiu i en PGlite. */
 await t.test('Q1 REV3-Q1-COB: una peça de membres, una revocada i una esborrada després de denunciar-la compten al Cubell B, no al sostre de 5 per peça',async()=>{
  await db.query("update public.denuncies set creat_al=clock_timestamp()-interval '2 hours' where denunciant is null");
  const membres=id(1500),revocada=id(1501),esborrada=id(1502),viva=id(1503);
  for(const peca of[membres,revocada,esborrada,viva])
   await db.query("insert into public.section_submissions(id,tenant_id,owner_user_id,section_id,title,payload,visibility) values($1,$2,$3,'mur','LAB',$4,'public')",[peca,TOWN,A,{content:'Fixture',status:'published',visibility:'public'}]);
  await db.query("update public.section_submissions set visibility='members' where id=$1",[membres]);
  await db.query('insert into private.mur_publicacions_revocades(submission_id,tenant_id,owner_user_id) values($1,$2,$3)',[revocada,TOWN,A]);
  // Cada crida va després d'envellir el minut: el sostre de 10/min no hi interferix i tot queda dins de l'hora.
  const reporta=async(peca,nota)=>{
   await db.query("update public.denuncies set creat_al=clock_timestamp()-interval '2 minutes' where denunciant is null and creat_al>clock_timestamp()-interval '1 minute'");
   return as(db,null,"select public.denuncia_contingut('publicacio',$1,'altre',$2) r",[peca,nota]);
  };
  const rebuda={rebuda:true,repetida:false},mod429=e=>e.code==='42900'&&/SDP-MOD-429: has enviat massa/.test(e.message);
  for(let k=0;k<5;k++)assert.deepEqual((await reporta(esborrada,'Peça viva, encara no esborrada '+k))[0].r,rebuda);
  await assert.rejects(reporta(esborrada,'Sisena mentre és viva'),mod429,'Viva, la peça té el sostre de 5');
  await db.query('update public.section_submissions set deleted_at=clock_timestamp() where id=$1',[esborrada]);
  for(let k=0;k<6;k++)assert.deepEqual((await reporta(membres,'Peça només per a membres '+k))[0].r,rebuda,`members ${k+1}`);
  for(let k=0;k<6;k++)assert.deepEqual((await reporta(revocada,'Peça revocada del Mur '+k))[0].r,rebuda,`revocada ${k+1}`);
  assert.deepEqual((await reporta(esborrada,'Sisena després d esborrar-la'))[0].r,rebuda,'Esborrada, ja no té el sostre per peça');
  assert.equal((await db.query("select count(*)::int n from public.denuncies where denunciant is null and ip_hash is null and creat_al>clock_timestamp()-interval '1 hour'")).rows[0].n,18);
  for(let k=0;k<32;k++)assert.deepEqual((await reporta('c997-inventat-'+k,'Cubell B '+k))[0].r,rebuda,`inventat ${k+1}`);
  await assert.rejects(reporta('c997-inventat-32','El Cubell B ja té 50 files'),mod429);
  assert.deepEqual((await reporta(viva,'El Cubell A continua lliure'))[0].r,rebuda);
 });

 /* Costura final v1.2.29 (REV3B-Q1-COB2 de la revisió final de la tercera esmena) · Els altres dos predicats de
    classificació tampoc tenien prova: s.moderation_state = 'visible' i private.mur_public_eligible(s.payload), a la
    fila nova i a les antigues (els mutants K6, K7, K9 i K10 sobrevivien amb 52/52). Una peça amagada per moderació i
    una amb un payload que mur_public_eligible() refusa no són peces públiques i vives, ho siguen des del principi o ho
    deixen de ser després de denunciar-les: les seues denúncies van al Cubell B (compta files) i no al sostre de 5 per
    peça ni al recompte de peces del Cubell A. Cada peça falla un sol predicat (la fixture ho comprova). Ací la sisena
    denúncia a cada peça és rebuda (sense el predicat de la fila nova, K6 i K7, cauria a 42900 pel sostre per peça). Amb
    49 peces vives al Cubell A, la 50a és rebuda i la 51a cau (sense el predicat de les files antigues, K9 i K10, les
    dues peces amagades o no elegibles hi sumarien i la 50a cauria). I les 24 files de les quatre peces més 26
    identificadors inventats omplin el Cubell B: el 27è cau a 42900. Cada mutant cau en natiu i en PGlite. */
 await t.test('Q1 REV3B-Q1-COB2: una peça amagada per moderació i una amb un payload no elegible, abans i després de denunciar-la, compten al Cubell B, no al sostre de 5 per peça ni al Cubell A',async()=>{
  await db.query("update public.denuncies set creat_al=clock_timestamp()-interval '2 hours' where denunciant is null");
  const amagadaAbans=id(1600),noElegibleAbans=id(1601),amagadaDespres=id(1602),noElegibleDespres=id(1603);
  const vives=Array.from({length:49},(_,n)=>id(1610+n)),cinquantena=id(1660),plena=id(1661);
  const publica={content:'Fixture',status:'published',visibility:'public'},noElegible={...publica,deleted:true};
  for(const peca of[amagadaAbans,noElegibleAbans,amagadaDespres,noElegibleDespres,...vives,cinquantena,plena])
   await db.query("insert into public.section_submissions(id,tenant_id,owner_user_id,section_id,title,payload,visibility) values($1,$2,$3,'mur','LAB',$4,'public')",[peca,TOWN,A,peca===noElegibleAbans?noElegible:publica]);
  await db.query("update public.section_submissions set moderation_state='retirada_cautelar' where id=$1",[amagadaAbans]);
  const quatre=[amagadaAbans,noElegibleAbans,amagadaDespres,noElegibleDespres];
  const predicats=async()=>(await db.query("select id,moderation_state,private.mur_public_eligible(payload) elegible,visibility,deleted_at is null viva from public.section_submissions where id=any($1::uuid[])",[quatre])).rows.sort((x,y)=>quatre.indexOf(x.id)-quatre.indexOf(y.id)).map(r=>[r.moderation_state,r.elegible,r.visibility,r.viva]);
  assert.deepEqual(await predicats(),[['retirada_cautelar',true,'public',true],['visible',false,'public',true],['visible',true,'public',true],['visible',true,'public',true]],'Fixture: cada peça «abans» falla un sol predicat');
  // Cada crida va després d'envellir el minut: el sostre de 10/min no hi interferix i tot queda dins de l'hora.
  const reporta=async(peca,nota)=>{
   await db.query("update public.denuncies set creat_al=clock_timestamp()-interval '2 minutes' where denunciant is null and creat_al>clock_timestamp()-interval '1 minute'");
   return as(db,null,"select public.denuncia_contingut('publicacio',$1,'altre',$2) r",[peca,nota]);
  };
  const rebuda={rebuda:true,repetida:false},mod429=e=>e.code==='42900'&&/SDP-MOD-429: has enviat massa/.test(e.message);
  // Abans de denunciar-la: amagada o no elegible des del principi, la sisena és rebuda (K6 i K7 la tancarien).
  for(const peca of[amagadaAbans,noElegibleAbans])for(let k=0;k<6;k++)assert.deepEqual((await reporta(peca,'No pública des del principi '+k))[0].r,rebuda,`${peca===amagadaAbans?'amagada':'no elegible'} ${k+1}`);
  // Després de denunciar-la: viva, té el sostre de 5; amagada o no elegible, la sisena és rebuda.
  for(const peca of[amagadaDespres,noElegibleDespres]){
   for(let k=0;k<5;k++)assert.deepEqual((await reporta(peca,'Peça viva '+k))[0].r,rebuda);
   await assert.rejects(reporta(peca,'Sisena mentre és viva'),mod429,'Viva, la peça té el sostre de 5');
  }
  await db.query("update public.section_submissions set moderation_state='retirada_cautelar' where id=$1",[amagadaDespres]);
  await db.query("update public.section_submissions set payload=payload||'{\"deleted\":true}'::jsonb where id=$1",[noElegibleDespres]);
  assert.deepEqual(await predicats(),[['retirada_cautelar',true,'public',true],['visible',false,'public',true],['retirada_cautelar',true,'public',true],['visible',false,'public',true]],'Fixture: les peces «després» ara fallen un sol predicat');
  for(const peca of[amagadaDespres,noElegibleDespres])assert.deepEqual((await reporta(peca,'Sisena després de deixar de ser pública'))[0].r,rebuda,'Ja no té el sostre per peça');
  assert.equal((await db.query("select count(*)::int n from public.denuncies where denunciant is null and ip_hash is null and creat_al>clock_timestamp()-interval '1 hour'")).rows[0].n,24);
  // Cubell A: 49 peces vives amb una fila antiga cadascuna (disparador desactivat); la 50a és rebuda i la 51a cau.
  try{
   await db.query('alter table public.denuncies disable trigger denuncies_abans_insercio');
   for(const peca of vives)await db.query("insert into public.denuncies(id,objecte_tipus,objecte_id,motiu,estat,creat_al) values(gen_random_uuid(),'publicacio',$1,'altre','pendent',clock_timestamp()-interval '30 minutes')",[peca]);
  }finally{await db.query('alter table public.denuncies enable trigger denuncies_abans_insercio');}
  assert.deepEqual((await reporta(cinquantena,'La 50a peça del Cubell A'))[0].r,rebuda,'Les peces amagades o no elegibles no compten al Cubell A');
  await assert.rejects(reporta(plena,'La 51a peça del Cubell A'),mod429);
  // Cubell B: les 24 files de les quatre peces més 26 identificadors inventats en fan 50; el 27è cau.
  for(let k=0;k<26;k++)assert.deepEqual((await reporta('c996-inventat-'+k,'Cubell B '+k))[0].r,rebuda,`inventat ${k+1}`);
  await assert.rejects(reporta('c996-inventat-26','El Cubell B ja té 50 files'),mod429);
 });

 /* Costura final v1.2.29 (esmena SQL-Q1-02) · El Cubell B (identificadors no verificats) compta files, no peces: si
    el count(distinct …) s'aplicara també ací (sense la condició v_mur_comprovat), repetir un mateix identificador
    inventat no l'ompliria mai i l'atac arribaria al sostre global de 300/h. Roja amb eixe mutant, verda amb el cos. */
 await t.test('Q1 esmena SQL-Q1-02: 50 denúncies anònimes sobre un mateix identificador inventat omplin el Cubell B; la 51a cau a 42900 i el Cubell A continua lliure',async()=>{
  await db.query("update public.denuncies set creat_al=clock_timestamp()-interval '2 hours' where denunciant is null");
  const inventat='c998-mateix-inventat',reporta=nota=>as(db,null,"select public.denuncia_contingut('publicacio',$1,'altre',$2) r",[inventat,nota]);
  for(let n=0;n<50;n++){
   if(n&&n%10===0)await db.query("update public.denuncies set creat_al=clock_timestamp()-interval '2 minutes' where denunciant is null and creat_al>clock_timestamp()-interval '1 minute'");
   assert.deepEqual((await reporta('Mateix id inventat '+n))[0].r,{rebuda:true,repetida:false});
  }
  await db.query("update public.denuncies set creat_al=clock_timestamp()-interval '2 minutes' where denunciant is null and creat_al>clock_timestamp()-interval '1 minute'");
  await assert.rejects(reporta('La 51a'),e=>e.code==='42900'&&/SDP-MOD-429: has enviat massa/.test(e.message));
  const ok=(await as(db,null,REPORT,[id(105),'ofensiu','Peça real amb el Cubell B ple',id(971)]))[0].r;
  assert.equal(ok.estat,'rebuda');assert.equal(ok.repetida,false);
 });

 /* Costura final v1.2.29 (esmena SQL-Q1-03) · El preflight diu el mateix que la postcondició i que el de la c27_6:
    només el propietari. Roja amb el preflight 9698988c (acceptava service_role i el revocava sense declarar-ho). */
 await t.test('Q1 esmena SQL-Q1-03: un EXECUTE de service_role al disparador avorta Q1 amb 55000 sense canviar res',async()=>{
  const abans=(await db.query("select oid,proacl::text acl,encode(sha256(convert_to(prosrc,'UTF8')),'hex') body from pg_proc where oid='private.denuncies_abans_insercio()'::regprocedure")).rows[0];
  await db.query('grant execute on function private.denuncies_abans_insercio() to service_role');
  try{
   try{await assert.rejects(exec(Q1),e=>e.code==='55000'&&/SDP-Q1-IDENTITAT-DESCONEGUDA/.test(e.message));}
   finally{await db.query('rollback');}
   assert.equal((await db.query("select has_function_privilege('service_role','private.denuncies_abans_insercio()','execute') b")).rows[0].b,true,'el preflight avorta abans de cap revoke');
  }finally{await db.query('revoke execute on function private.denuncies_abans_insercio() from service_role');}
  assert.deepEqual((await db.query("select oid,proacl::text acl,encode(sha256(convert_to(prosrc,'UTF8')),'hex') body from pg_proc where oid='private.denuncies_abans_insercio()'::regprocedure")).rows[0],abans);
 });
}
test('R32.13 PF03 LSSI native PostgreSQL 18.6 two sessions',{timeout:180000},async t=>{
 const c=await startLocalPostgres();t.after(()=>c.close());const version=(await c.db.query('select version() v')).rows[0].v;assert.match(version,/PostgreSQL 18\.6(?:\s|$)/);t.diagnostic(version);await suite(t,c.db,sql=>c.db.query(sql),c);
});
test('R32.13 PF03 LSSI PGlite parity without hidden skips',{timeout:180000},async t=>{
 assert.ok(process.env.SDP_PGLITE_MODULE,'Set SDP_PGLITE_MODULE explicitly; SQL verification never silently skips.');
 const url=pathToFileURL(process.env.SDP_PGLITE_MODULE),{PGlite}=await import(url.href),{pgcrypto}=await import(new URL('./contrib/pgcrypto.js',url));
 const initial=new PGlite();await initial.exec('create database socdepoble_node0');const image=await initial.dumpDataDir('none');await initial.close();
 const pg=new PGlite({database:'socdepoble_node0',loadDataDir:image,extensions:{pgcrypto}});t.after(()=>pg.close());await suite(t,pg,sql=>pg.exec(sql),null);
});
