// @vitest-environment node
import {webcrypto} from 'node:crypto';
import {afterEach,expect,test,vi} from 'vitest';
import {creaServeiXat} from '../xat/serveiXat.js';
import {creaCablejatXatRural} from '../../sections/xat/cablejatXatRural.js';
import {backendScope} from '../../config/backendConfig.js';
import {publicaAdjuntXat} from './xatMultimedia.js';
import {mp4DeMida} from '../../../tests/helpers/contenidorsMedia.js';
import {tempsLimitPujada} from '../xatMultimedia.js';
const A='11111111-1111-4111-8111-111111111111',ORG='22222222-2222-4222-8222-222222222222',ID='aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa',FIL='bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb',OTHER='cccccccc-cccc-4ccc-8ccc-cccccccccccc';
const config={dataMode:'remote',backendUrl:'http://127.0.0.1:7777',tenantId:null};
const fixture=vi.hoisted(()=>({generation:1,rpc:null}));
vi.mock('../identitat.js',()=>({entradaSessio:()=>fixture.generation,usuariDeSessio:()=>({id:'11111111-1111-4111-8111-111111111111'}),jwtPerBackend:()=>'fixture-token',capturaSessio:()=>()=>{}}));
vi.mock('./runtime.js',()=>({getResolvedConfig:c=>({runtimeDataMode:'remote',supabaseUrl:c.backendUrl,supabaseAnonKey:'public-fixture'}),rpc:(...args)=>fixture.rpc(...args),request:()=>{throw Error('unused');}}));
const active=[];
afterEach(()=>{for(const a of active.splice(0))a.tanca();vi.restoreAllMocks();vi.unstubAllGlobals();});
const delay=(ms)=>new Promise(resolve=>setTimeout(resolve,ms));
function service(send){const api=creaServeiXat({enviaMissatge:send,obteContextSessio:()=>({backend:backendScope(config),tenantId:null,usuariId:A,actorOrgId:null,generacioLogin:fixture.generation,autenticat:true}),obteActorOrgId:()=>null,refreshSession:async()=>true,escoltaCanvisSessio:()=>()=>{}});active.push(api);return api;}
function wire(send){const token={ambit:'a',jo:A,actor:null,config},operation={token,llinatge:{},controller:new AbortController()};const api=creaCablejatXatRural({obteToken:()=>token,obteOperacio:()=>operation,enviaMissatge:send});active.push(api);return {api,send:()=>api.envia(operation,FIL,{id:ID,text:'Rural'},config)};}
// Remote contract fixture: two transports may return the same canonical row.
// This models idempotent ACKs; PostgreSQL evidence is supplied separately.
function transportDiferit(){
 const rows=new Map(),pending=[];
 const transport=vi.fn((fil,input)=>new Promise(resolve=>{if(!rows.has(input.id))rows.set(input.id,{id:input.id,filId:fil,seq:rows.size+1,comOrgId:null});pending.push(()=>resolve(rows.get(input.id)));}));
 return{transport,rows,finish:()=>{for(const resolve of pending.splice(0))resolve();}};
}
test('independent R1 original observer cancellation must not cancel the second live observer',async()=>{
 let finish;const transport=vi.fn(()=>new Promise(resolve=>{finish=resolve;})),api=service(transport);
 const first=new AbortController(),second=new AbortController();
 const one=api.enviaMissatge(FIL,{id:ID,text:'Shared'}, {...config,signal:first.signal}).then(value=>({value}),error=>({error}));
 const two=api.enviaMissatge(FIL,{id:ID,text:'Shared'}, {...config,signal:second.signal}).then(value=>({value}),error=>({error}));
 await vi.waitFor(()=>expect(transport).toHaveBeenCalledOnce());first.abort();
 expect(await one).toHaveProperty('error');finish({id:ID,filId:FIL,seq:1,comOrgId:null});
 expect(await two).toHaveProperty('value');expect(second.signal.aborted).toBe(false);
});
test('independent R2 queued flag cannot bypass foreign-thread ACK rejection',async()=>{
 const e=wire(async()=>({id:ID,filId:OTHER,seq:7,encuat:true,comOrgId:null}));
 await expect(e.send()).rejects.toMatchObject({codi:'ACK_SERVIDOR_INVALID'});
});
test('independent R3 timed-out upload must settle even if reservation cleanup stalls',async()=>{
 vi.stubGlobal('crypto',webcrypto);let fire,releaseUpload,releaseCleanup;const nativeTimeout=globalThis.setTimeout,nativeClear=globalThis.clearTimeout;
 const marker={};const bytes=new Blob([mp4DeMida(3_000_000)],{type:'audio/mp4'});
 vi.spyOn(globalThis,'setTimeout').mockImplementation((fn,ms,...args)=>ms===tempsLimitPujada(bytes.size)?(fire=()=>fn(...args),marker):nativeTimeout(fn,ms,...args));
 vi.spyOn(globalThis,'clearTimeout').mockImplementation(id=>{if(id!==marker)nativeClear(id);});
 const rpc=vi.fn((name)=>name==='xat_reserva_adjunt'?Promise.resolve({ruta:ID,pujat:false}):name==='xat_cancella_reserva'?new Promise(resolve=>{releaseCleanup=resolve;}):Promise.reject(Error('Unexpected publish')));fixture.rpc=rpc;
 const fetch=vi.fn(()=>new Promise(resolve=>{releaseUpload=resolve;}));vi.stubGlobal('fetch',fetch);
 const promise=publicaAdjuntXat(FIL,{id:ID,tipus:'veu',fitxer:bytes,duradaMs:1000},config).then(value=>({value}),error=>({error}));
 await vi.waitFor(()=>expect(fetch).toHaveBeenCalledOnce());fire();
 await vi.waitFor(()=>expect(releaseCleanup).toBeTypeOf('function'));
 const observation=await Promise.race([promise,new Promise(resolve=>nativeTimeout(()=>resolve({pending:true}),30))]);
 releaseCleanup(true);releaseUpload({ok:true,status:200});await promise;
 expect(observation).toMatchObject({error:{code:'temps-esgotat'}});
 expect(rpc.mock.calls.map(x=>x[0])).not.toContain('xat_publica_adjunt');
});
// Gauntlet v1.2.30 XAT-ACK-ACTOR · xat_envia signa per fil (xat_participants.com_org_id), no amb l'actor de la barra.
test('independent R4 server-decided signer is accepted; UUID/thread collisions remain denied',async()=>{
 const transport=vi.fn(async()=>({id:ID,filId:FIL,seq:1,comOrgId:ORG})),api=service(transport);
 await expect(api.enviaMissatge(FIL,{id:ID,text:'Rural'},config)).resolves.toMatchObject({id:ID,seq:1,comOrgId:ORG});
 await expect(api.enviaMissatge(OTHER,{id:ID,text:'Rural'},config)).rejects.toMatchObject({codi:'COLISIO_PAYLOAD_IDEMPOTENT'});
 expect(transport).toHaveBeenCalledOnce();
});
test('independent R5 incomplete voice with unknown duration and voice over 3 MB never reserves',async()=>{
 vi.stubGlobal('crypto',webcrypto);const rpc=vi.fn();fixture.rpc=rpc;
 const bytes=new Blob([mp4DeMida(3_000_000)],{type:'audio/mp4'});
 await expect(publicaAdjuntXat(FIL,{id:ID,tipus:'veu',fitxer:bytes,duradaMs:null,incompleta:true},config)).rejects.toMatchObject({code:'durada'});
 await expect(publicaAdjuntXat(FIL,{id:ID,tipus:'veu',fitxer:new Blob([bytes,'x'],{type:'audio/mp4'}),duradaMs:1000},config)).rejects.toMatchObject({code:'SDP-XAT-020'});
 expect(rpc).not.toHaveBeenCalled();
});

test('revision R1 last cancelled observer aborts the shared transport; a new retry can start',async()=>{
 let signal,finish;const transport=vi.fn((_fil,_input,c)=>{signal=c.signal;return new Promise(resolve=>{finish=resolve;});}),api=service(transport);
 const first=new AbortController(),second=new AbortController();
 const one=api.enviaMissatge(FIL,{id:ID,text:'Shared'}, {...config,signal:first.signal}).catch(error=>error);
 const two=api.enviaMissatge(FIL,{id:ID,text:'Shared'}, {...config,signal:second.signal}).catch(error=>error);
 first.abort();await one;expect(signal.aborted).toBe(false);second.abort();await two;
 await vi.waitFor(()=>expect(signal.aborted).toBe(true));finish({id:ID,filId:FIL,seq:1});
 await delay(0);transport.mockResolvedValueOnce({id:ID,filId:FIL,seq:1,comOrgId:null});
 await expect(api.enviaMissatge(FIL,{id:ID,text:'Shared'},config)).resolves.toMatchObject({seq:1});
 expect(transport).toHaveBeenCalledTimes(2);
});

test('revision R2 queued flag with a sequence is rejected even for the requested thread',async()=>{
 const e=wire(async()=>({id:ID,filId:FIL,seq:7,encuat:true,comOrgId:null}));
 await expect(e.send()).rejects.toMatchObject({codi:'ACK_SERVIDOR_INVALID'});
});

test('independent R6 cancelled first observer cannot impose its dead relay callback on second observer',async()=>{
 const {transport,rows,finish}=transportDiferit(),api=service(transport);
 const first=new AbortController(),second=new AbortController(),firstRelay=new AbortController(),secondRelay=new AbortController();let firstLive=true;
 const firstSource=()=>firstLive?firstRelay.signal:null,secondSource=()=>secondRelay.signal;
 const one=api.enviaMissatge(FIL,{id:ID,text:'Shared'}, {...config,signal:first.signal,obteSenyalIntent:firstSource}).then(value=>({value}),error=>({error}));
 const two=api.enviaMissatge(FIL,{id:ID,text:'Shared'}, {...config,signal:second.signal,obteSenyalIntent:secondSource}).then(value=>({value}),error=>({error}));
 await vi.waitFor(()=>expect(transport).toHaveBeenCalledTimes(2));firstLive=false;first.abort();expect(await one).toHaveProperty('error');
 firstRelay.abort();await delay(0);finish();
 expect(await two).toHaveProperty('value');expect(second.signal.aborted).toBe(false);expect(secondRelay.signal.aborted).toBe(false);expect(rows.size).toBe(1);
});

test('revision R6 per-call actor source also follows the remaining observer',async()=>{
 const {transport,rows,finish}=transportDiferit();
 const api=creaServeiXat({enviaMissatge:transport,obteContextSessio:()=>({backend:backendScope(config),tenantId:null,usuariId:A,actorOrgId:null,generacioLogin:fixture.generation,autenticat:true}),refreshSession:async()=>true,escoltaCanvisSessio:()=>()=>{}});active.push(api);
 const first=new AbortController(),second=new AbortController(),firstRelay=new AbortController(),secondRelay=new AbortController();let firstLive=true;
 const firstActor=()=>{if(!firstLive)throw Error('Retired actor source');return null;};
 const one=api.enviaMissatge(FIL,{id:ID,text:'Shared'}, {...config,signal:first.signal,obteSenyalIntent:()=>firstLive?firstRelay.signal:null,obteActorOrgId:firstActor}).then(value=>({value}),error=>({error}));
 const two=api.enviaMissatge(FIL,{id:ID,text:'Shared'}, {...config,signal:second.signal,obteSenyalIntent:()=>secondRelay.signal,obteActorOrgId:()=>null}).then(value=>({value}),error=>({error}));
 await vi.waitFor(()=>expect(transport).toHaveBeenCalledTimes(2));firstLive=false;first.abort();expect(await one).toHaveProperty('error');
 firstRelay.abort();await delay(0);finish();
 expect(await two).toHaveProperty('value');expect(transport).toHaveBeenCalledTimes(2);expect(rows.size).toBe(1);
});

test.each([true,false])('revision R7 independent watcher rejects late ACK (first relay=%s)',async(firstHasRelay)=>{
 const {transport,finish}=transportDiferit(),api=service(transport);
 const first=new AbortController(),second=new AbortController(),firstRelay=new AbortController(),secondRelay=new AbortController();let secondLive=true;
 const one=api.enviaMissatge(FIL,{id:ID,text:'Shared'}, {...config,signal:first.signal,...(firstHasRelay?{obteSenyalIntent:()=>firstRelay.signal}:{})}).then(value=>({value}),error=>({error}));
 const two=api.enviaMissatge(FIL,{id:ID,text:'Shared'}, {...config,signal:second.signal,obteSenyalIntent:()=>secondLive?secondRelay.signal:null}).then(value=>({value}),error=>({error}));
 await vi.waitFor(()=>expect(transport).toHaveBeenCalledTimes(2));first.abort();expect(await one).toHaveProperty('error');await delay(0);
 secondLive=false;secondRelay.abort();
 const beforeAck=await Promise.race([two,delay(30).then(()=>({pending:true}))]);
 finish();
 expect(beforeAck).toHaveProperty('error');expect(await two).toHaveProperty('error');expect(firstRelay.signal.aborted).toBe(false);expect(transport).toHaveBeenCalledTimes(2);
});

test('independent R8 cancelled first pending initial relay cannot block second live observer setup',async()=>{
 let finish,releaseInitial;const transport=vi.fn(()=>new Promise(resolve=>{finish=resolve;})),api=service(transport);
 const first=new AbortController(),second=new AbortController(),firstRelay=new AbortController(),secondRelay=new AbortController();
 const one=api.enviaMissatge(FIL,{id:ID,text:'Shared'}, {...config,signal:first.signal,obteSenyalIntent:()=>new Promise(resolve=>{releaseInitial=resolve;})}).then(value=>({value}),error=>({error}));
 const two=api.enviaMissatge(FIL,{id:ID,text:'Shared'}, {...config,signal:second.signal,obteSenyalIntent:()=>secondRelay.signal}).then(value=>({value}),error=>({error}));
 first.abort();expect(await one).toHaveProperty('error');await delay(30);
 const requestsBeforeOldSourceResolves=transport.mock.calls.length;
 releaseInitial(firstRelay.signal);await vi.waitFor(()=>expect(transport).toHaveBeenCalledOnce());finish({id:ID,filId:FIL,seq:1,comOrgId:null});
 expect(await two).toHaveProperty('value');expect(requestsBeforeOldSourceResolves).toBe(1);
});

test('per-call actor without a relay also uses independent operations and one logical UUID',async()=>{
 const {transport,rows,finish}=transportDiferit(),api=service(transport),first=new AbortController();
 const one=api.enviaMissatge(FIL,{id:ID,text:'Shared'}, {...config,signal:first.signal,obteActorOrgId:()=>null}).then(value=>({value}),error=>({error}));
 const two=api.enviaMissatge(FIL,{id:ID,text:'Shared'}, {...config,obteActorOrgId:()=>null}).then(value=>({value}),error=>({error}));
 await vi.waitFor(()=>expect(transport).toHaveBeenCalledTimes(2));first.abort();expect(await one).toHaveProperty('error');finish();
 expect(await two).toHaveProperty('value');expect(rows.size).toBe(1);
});
