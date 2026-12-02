import http from 'node:http';
import {afterEach,beforeEach,expect,test,vi} from 'vitest';
import {creaCablejatXatRural} from './cablejatXatRural.js';
import {creaServeiXat} from '../../data/xat/serveiXat.js';
import {backendScope} from '../../config/backendConfig.js';
const session=vi.hoisted(()=>({generation:1}));
vi.mock('../../data/identitat.js',async original=>({...await original(),entradaSessio:()=>session.generation}));
const A='11111111-1111-4111-8111-111111111111',ORG='22222222-2222-4222-8222-222222222222';
const ID='aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa',FIL='bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb',OTHER='cccccccc-cccc-4ccc-8ccc-cccccccccccc';
const FETCH=globalThis.fetch;
let server,config,state,services;
beforeEach(async()=>{
 session.generation=1;services=[];state={messages:new Map(),signants:new Map(),requests:0,hold:false,held:[],drop:false};
 server=http.createServer((req,res)=>{const chunks=[];req.on('data',data=>chunks.push(data));req.on('end',()=>{
  state.requests++;const {fil,payload}=JSON.parse(Buffer.concat(chunks).toString());
  let saved=state.messages.get(payload.id);
  // Gauntlet v1.2.30 XAT-ACK-ACTOR · Com xat_envia: el signant ix de xat_participants del fil, mai del client.
  if(!saved){saved={id:payload.id,filId:fil,seq:state.messages.size+1,text:payload.text,comOrgId:state.signants.get(fil)??null};state.messages.set(payload.id,saved);}
  if(state.drop){state.drop=false;res.destroy();return;}
  const respond=()=>{res.writeHead(200,{'content-type':'application/json'});res.end(JSON.stringify(saved));};
  if(state.hold)state.held.push(respond);else respond();
 });req.on('error',()=>{});});
 await new Promise((resolve,reject)=>{server.once('error',reject);server.listen(0,'127.0.0.1',()=>{server.removeListener('error',reject);resolve();});});
 config={dataMode:'remote',backendUrl:`http://127.0.0.1:${server.address().port}`,tenantId:null};
});
afterEach(async()=>{for(const respond of state.held)respond();for(const service of services)service.tanca();server.closeAllConnections();if(server.listening)await new Promise(resolve=>server.close(resolve));vi.restoreAllMocks();});
const send=(fil,payload,options)=>FETCH(config.backendUrl,{method:'POST',headers:{'content-type':'application/json'},body:JSON.stringify({fil,payload}),signal:options.signal}).then(response=>response.json());
function service(){
 const current={actor:null};
 const api=creaServeiXat({enviaMissatge:send,obteContextSessio:()=>({backend:backendScope(config),tenantId:null,usuariId:A,actorOrgId:current.actor,generacioLogin:session.generation,autenticat:true}),obteActorOrgId:()=>current.actor,refreshSession:async()=>true,escoltaCanvisSessio:()=>()=>{}});
 services.push(api);return{api,current};
}
function wire(transport=send){
 const token={ambit:'persona-a',jo:A,actor:null,config},operation={token,llinatge:{},controller:new AbortController()};
 const api=creaCablejatXatRural({obteToken:()=>token,obteOperacio:()=>operation,enviaMissatge:transport});services.push(api);
 return{api,operation,token,send:(fil=FIL,entry={id:ID,text:'Rural text'})=>api.envia(operation,fil,entry,config)};
}
test('concurrent identical UUID shares one real HTTP transport and one committed message',async()=>{
 const e=service();state.hold=true;
 const one=e.api.enviaMissatge(FIL,{id:ID,text:'Exactly once'},config);
 const two=e.api.enviaMissatge(FIL,{id:ID,text:'Exactly once'},config);
 await vi.waitFor(()=>expect(state.requests).toBeGreaterThan(0));
 const count=state.requests;state.hold=false;for(const respond of state.held.splice(0))respond();
 const result=await Promise.all([one,two]);expect(count).toBe(1);expect(state.requests).toBe(1);expect(state.messages.size).toBe(1);expect(result.map(x=>x.seq)).toEqual([1,1]);
});
test('UUID reused for another thread is rejected before a second HTTP request',async()=>{
 const e=service();await e.api.enviaMissatge(FIL,{id:ID,text:'Same'},config);
 await expect(e.api.enviaMissatge(OTHER,{id:ID,text:'Same'},config)).rejects.toMatchObject({codi:'COLISIO_PAYLOAD_IDEMPOTENT'});
 expect(state.requests).toBe(1);expect(state.messages.size).toBe(1);
});
test('UUID cannot be replayed as a different actor even with equal text and thread',async()=>{
 const e=service();await e.api.enviaMissatge(FIL,{id:ID,text:'Same'},config);e.current.actor=ORG;
 await expect(e.api.enviaMissatge(FIL,{id:ID,text:'Same'},{...config,comOrgId:ORG})).rejects.toMatchObject({codi:'COLISIO_PAYLOAD_IDEMPOTENT'});
 expect(state.requests).toBe(1);
});
test('explicit foreign-thread ACK cannot promote the rural bubble',async()=>{
 const e=wire(async()=>({id:ID,filId:OTHER,seq:9}));
 await expect(e.send()).rejects.toMatchObject({codi:'ACK_SERVIDOR_INVALID'});
 const view=e.api.projecta([{id:ID,threadId:FIL,sender:'me',text:'Rural text',estatEnviament:'pendent'}],{id:FIL});
 expect(view[0].estatSincronitzacio).not.toBe('enviat_servidor');expect(view[0].persistitLocal).toBe(false);
});
test('lost text response, reconnect and explicit same-ID retry reconcile one server record',async()=>{
 const e=wire();state.drop=true;
 await expect(e.send()).rejects.toBeInstanceOf(TypeError);
 const before=e.api.projecta([{id:ID,threadId:FIL,sender:'me',text:'Rural text',estatEnviament:'error'}],{id:FIL});
 expect(before[0].estatSincronitzacio).toBe('error_reintentable');
 const result=await e.send();expect(result.desat).toMatchObject({id:ID,filId:FIL,seq:1});expect(state.messages.size).toBe(1);expect(state.requests).toBe(2);
});
test('cancelling a duplicate observer does not cancel the single original transport',async()=>{
 const e=service(),firstOwner=new AbortController(),secondOwner=new AbortController();state.hold=true;
 const one=e.api.enviaMissatge(FIL,{id:ID,text:'Shared'}, {...config,signal:firstOwner.signal}).then(value=>({value}),error=>({error}));
 const two=e.api.enviaMissatge(FIL,{id:ID,text:'Shared'}, {...config,signal:secondOwner.signal}).then(value=>({value}),error=>({error}));
 await vi.waitFor(()=>expect(state.requests).toBe(1));secondOwner.abort();
 expect(await two).toMatchObject({error:{name:'AbortError'}});expect(firstOwner.signal.aborted).toBe(false);
 state.hold=false;for(const respond of state.held.splice(0))respond();
 expect(await one).toMatchObject({value:{id:ID,seq:1}});expect(state.requests).toBe(1);
});
test('a rejected concurrent collision does not remove another in-flight owner of this UUID',async()=>{
 const e=wire();state.hold=true;const first=e.send().then(value=>({value}),error=>({error}));
 await vi.waitFor(()=>expect(state.requests).toBe(1));
 await expect(e.send(OTHER)).rejects.toMatchObject({codi:'COLISIO_PAYLOAD_IDEMPOTENT'});
 const pending={id:ID,threadId:FIL,sender:'me',text:'Rural text',estatEnviament:'pendent'};
 expect(e.api.interromp({[FIL]:[pending]})[FIL][0].estatEnviament).toBe('pendent');
 state.hold=false;for(const respond of state.held.splice(0))respond();expect(await first).toHaveProperty('value');
});
// Gauntlet v1.2.30 XAT-ACK-ACTOR · Qui signa ho decidix el servidor per fil, no la barra negra.
test('an ACK signed by the thread entity is accepted with the bar in Persona (server decides the signer)',async()=>{
 state.signants.set(FIL,ORG);const e=wire();
 await expect(e.send()).resolves.toMatchObject({desat:{id:ID,filId:FIL,seq:1,comOrgId:ORG}});
 expect(state.messages.size).toBe(1);
});

test('per-call callbacks allow two real HTTP attempts but one canonical message and ACK sequence',async()=>{
 const e=service();state.hold=true;
 const one=e.api.enviaMissatge(FIL,{id:ID,text:'Same logical message'},{...config,obteActorOrgId:()=>null});
 const two=e.api.enviaMissatge(FIL,{id:ID,text:'Same logical message'},{...config,obteActorOrgId:()=>null});
 await vi.waitFor(()=>expect(state.requests).toBe(2));state.hold=false;for(const respond of state.held.splice(0))respond();
 const result=await Promise.all([one,two]);expect(result.map(x=>[x.id,x.seq])).toEqual([[ID,1],[ID,1]]);
 expect(state.messages.size).toBe(1);expect(state.requests).toBe(2);
});
