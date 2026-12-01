// @vitest-environment node
/* S5: actual attachment pipeline and actual loopback HTTP bytes. Only the auth
   boundary and the remote RPC contract are supplied by the fixture server.
   This is not a PostgreSQL/RLS, physical 2G or audio-decoder certification. */
import http from 'node:http';
import {webcrypto, createHash} from 'node:crypto';
import {afterEach, beforeEach, expect, test, vi} from 'vitest';
import {mp4DeMida} from '../../../tests/helpers/contenidorsMedia.js';
import {WEBP_NET} from '../../../tests/helpers/mitjansPublicsNets.js';
import {publicaAdjuntXat} from './xatMultimedia.js';
import {tempsLimitPujada} from '../xatMultimedia.js';
import {gravaVeu} from '../../sections/xat/adjuntLocal.js';

const m=vi.hoisted(()=>({user:'11111111-1111-4111-8111-111111111111',generation:1,jwt:'fixture-token',url:'',rpc:null}));
vi.mock('./runtime.js',()=>({getResolvedConfig:c=>({runtimeDataMode:'remote',supabaseUrl:c.backendUrl,supabaseAnonKey:'public-fixture'}),rpc:(...args)=>m.rpc(...args),request:()=>{throw new Error('unused RPC route');}}));
vi.mock('../identitat.js',()=>({usuariDeSessio:()=>m.user?{id:m.user}:null,jwtPerBackend:()=>m.jwt,entradaSessio:()=>m.generation,capturaSessio:()=>{const generation=m.generation,user=m.user;return()=>{if(generation!==m.generation||user!==m.user)throw new DOMException('Session changed','AbortError');};}}));

const FETCH=globalThis.fetch,SET_TIMEOUT=globalThis.setTimeout,CLEAR_TIMEOUT=globalThis.clearTimeout;
const ID='aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa',FIL='bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb';
const hash=b=>createHash('sha256').update(b).digest('hex');
let server,state,config,releaseHold;
const settle=async promise=>Promise.race([promise,new Promise(resolve=>SET_TIMEOUT(()=>resolve({pending:true}),60))]);
const photo=()=>({id:ID,tipus:'imatge',fitxer:new Blob([WEBP_NET],{type:'image/webp'})});
const voice=()=>({id:ID,tipus:'veu',fitxer:new Blob([mp4DeMida(3_000_000)],{type:'audio/mp4'}),duradaMs:1000});
function reply(res,status,data){res.writeHead(status,{'content-type':'application/json'});res.end(JSON.stringify(data));}
beforeEach(async()=>{
 vi.stubGlobal('crypto',webcrypto);m.user='11111111-1111-4111-8111-111111111111';m.generation=1;m.jwt='fixture-token';releaseHold=null;
 state={reservations:new Map(),objects:new Map(),messages:new Map(),uploads:0,gets:0,rpcs:[],mode:'normal',quota:false};
 server=http.createServer((req,res)=>{
  const chunks=[];let size=0;
  req.on('data',chunk=>{chunks.push(chunk);size+=chunk.length;if(req.url.startsWith('/storage/')&&req.method==='POST'&&state.mode==='partial-drop'&&size>=65536){state.mode='normal';req.destroy();}});
  req.on('error',()=>{});
  req.on('end',()=>{
   const bytes=Buffer.concat(chunks);
   if(req.url.startsWith('/rpc/')){
    const name=req.url.slice(5),p=JSON.parse(bytes.toString()),owner=req.headers['x-fixture-user'],tenant=req.headers['x-fixture-tenant'];state.rpcs.push(name);
    if(name==='xat_reserva_adjunt'){
     if(state.quota)return reply(res,400,{message:'SDP-XAT-020'});
     const old=state.reservations.get(p.p_id);
     if(old&&(old.owner!==owner||old.tenant!==tenant))return reply(res,403,{message:'SDP-XAT-006'});
     if(old&&(old.fil!==p.p_fil_id||old.bytes!==p.p_bytes||old.mime!==p.p_mime))return reply(res,409,{message:'SDP-XAT-008'});
     state.reservations.set(p.p_id,old||{owner,tenant,fil:p.p_fil_id,bytes:p.p_bytes,mime:p.p_mime});
     return reply(res,200,{ruta:p.p_id,pujat:state.objects.has(p.p_id)});
    }
    if(name==='xat_cancella_reserva'){if(!state.objects.has(p.p_id))state.reservations.delete(p.p_id);return reply(res,200,true);}
    if(name==='xat_publica_adjunt'){
     const reserve=state.reservations.get(p.p_id),object=state.objects.get(p.p_id);
     if(!reserve||!object||object.bytes.length!==reserve.bytes)return reply(res,400,{message:'SDP-XAT-021'});
     if(!state.messages.has(p.p_id))state.messages.set(p.p_id,{id:p.p_id,seq:state.messages.size+1,fil_id:reserve.fil,tipus:reserve.mime.startsWith('audio/')?'veu':'imatge',usuari_id:owner,cos:p.p_text,metadades:{}});
     return reply(res,200,state.messages.get(p.p_id));
    }
    return reply(res,400,{message:'Unexpected RPC'});
   }
   const id=req.url.split('/').at(-1);
   if(req.method==='POST'){
    state.uploads++;if(state.objects.has(id))return reply(res,409,{message:'Duplicate'});
    state.objects.set(id,{bytes,mime:req.headers['content-type']});
    if(state.mode==='lost-response'){state.mode='normal';res.destroy();return;}
    if(state.mode==='error-body-stall'){res.writeHead(500,{'content-type':'text/plain'});res.write('partial error');state.releaseError=()=>{if(!res.writableEnded&&!res.destroyed)res.end(' tail');};return;}
    return reply(res,200,{key:id});
   }
   if(req.method==='GET'){
    state.gets++;const object=state.objects.get(id);if(!object)return reply(res,404,{});
    res.writeHead(200,{'content-type':object.mime,'content-length':object.bytes.length});res.end(object.bytes);return;
   }
   reply(res,404,{});
  });
 });
 await new Promise((resolve,reject)=>{server.once('error',reject);server.listen(0,'127.0.0.1',()=>{server.removeListener('error',reject);resolve();});});
 m.url=`http://127.0.0.1:${server.address().port}`;config={dataMode:'remote',backendUrl:m.url,tenantId:'dddddddd-dddd-4ddd-8ddd-dddddddddddd'};
 m.rpc=async(name,p,c)=>{const response=await FETCH(`${m.url}/rpc/${name}`,{method:'POST',headers:{'content-type':'application/json','x-fixture-user':m.user||'none','x-fixture-tenant':c.tenantId||''},body:JSON.stringify(p),signal:c.signal});const value=await response.json();if(!response.ok)throw Object.assign(new Error(value.message),{status:response.status});return value;};
});
afterEach(async()=>{releaseHold?.(new TypeError('Fixture release'));state.releaseError?.();vi.restoreAllMocks();vi.unstubAllGlobals();server.closeAllConnections();if(server.listening)await new Promise(resolve=>server.close(resolve));});

test('3 MB budget covers a bounded 64 kbit/s profile; 20 MB ceiling is unchanged',()=>{
 expect(tempsLimitPujada(3_000_000)).toBeGreaterThanOrEqual(405_000);
 expect(tempsLimitPujada(3_000_000)).toBeLessThanOrEqual(430_000);
 expect(tempsLimitPujada(20_000_000)).toBe(430_000);
});
test('partial 3 MB voice upload drops before commit, retries the SAME UUID, then publishes once',async()=>{
 const input=voice();state.mode='partial-drop';
 await expect(publicaAdjuntXat(FIL,input,config)).rejects.toMatchObject({code:'xarxa'});
 expect(state.messages.size).toBe(0);expect(state.objects.size).toBe(0);expect(state.reservations.size).toBe(0);
 const result=await publicaAdjuntXat(FIL,input,config);
 expect(result).toMatchObject({id:ID,filId:FIL,seq:1,tipus:'veu'});
 expect(state.objects.size).toBe(1);expect(state.messages.size).toBe(1);expect(state.reservations.size).toBe(1);
 expect(hash(state.objects.get(ID).bytes)).toBe(hash(Buffer.from(await input.fitxer.arrayBuffer())));
});
test('lost upload response plus reload reuses server object/path and never creates a second message',async()=>{
 const input=photo();state.mode='lost-response';
 await expect(publicaAdjuntXat(FIL,input,config)).rejects.toMatchObject({code:'xarxa'});
 expect(state.objects.size).toBe(1);expect(state.messages.size).toBe(0);
 vi.resetModules();const reloaded=await import('./xatMultimedia.js');
 const one=await reloaded.publicaAdjuntXat(FIL,input,config),two=await reloaded.publicaAdjuntXat(FIL,input,config);
 expect([one.seq,two.seq]).toEqual([1,1]);expect(state.uploads).toBe(1);expect(state.objects.size).toBe(1);expect(state.messages.size).toBe(1);expect(state.gets).toBe(2);
});
test('existing incompatible bytes or alien tenant never become our ACK',async()=>{
 const input=photo();state.objects.set(ID,{bytes:Buffer.alloc(WEBP_NET.length,7),mime:'image/webp'});
 await expect(publicaAdjuntXat(FIL,input,config)).rejects.toMatchObject({code:'SDP-XAT-008'});
 expect(state.messages.size).toBe(0);
 state.reservations.get(ID).tenant='eeeeeeee-eeee-4eee-8eee-eeeeeeeeeeee';
 await expect(publicaAdjuntXat(FIL,input,config)).rejects.toMatchObject({code:'SDP-XAT-006'});
 expect(state.messages.size).toBe(0);expect(state.uploads).toBe(0);
});
test('quota and >3 MB voice fail before upload, preserving server authority',async()=>{
 state.quota=true;await expect(publicaAdjuntXat(FIL,photo(),config)).rejects.toMatchObject({code:'SDP-XAT-020'});
 state.quota=false;state.rpcs.length=0;const input=voice();input.fitxer=new Blob([input.fitxer,new Uint8Array(1)],{type:'audio/mp4'});
 await expect(publicaAdjuntXat(FIL,input,config)).rejects.toMatchObject({code:'SDP-XAT-020'});
 expect(state.rpcs).toEqual([]);expect(state.uploads).toBe(0);expect(state.messages.size).toBe(0);
});
function ignoreUploadAbort(){
 vi.stubGlobal('fetch',async(url,options)=>{
  if(String(url).includes('/storage/')&&options.method==='POST'){
   const response=await FETCH(url,{...options,signal:undefined});
   return new Promise((resolve,reject)=>{releaseHold=error=>error?reject(error):resolve(response);});
  }
  return FETCH(url,options);
 });
}
function captureDeadline(ms){
 let fire;const marker={fixtureDeadline:true};
 vi.spyOn(globalThis,'setTimeout').mockImplementation((fn,delay,...args)=>{if(delay===ms){fire=()=>fn(...args);return marker;}return SET_TIMEOUT(fn,delay,...args);});
 vi.spyOn(globalThis,'clearTimeout').mockImplementation(timer=>{if(timer!==marker)CLEAR_TIMEOUT(timer);});
 return()=>{expect(fire).toBeTypeOf('function');fire();};
}
test('deadline settles UI even when transport ignores AbortSignal; late rejection is observed',async()=>{
 const input=photo(),fire=captureDeadline(tempsLimitPujada(input.fitxer.size));
 ignoreUploadAbort();const promise=publicaAdjuntXat(FIL,input,config).then(value=>({value}),error=>({error}));
 await vi.waitFor(()=>expect(releaseHold).toBeTypeOf('function'));fire();
 const result=await settle(promise);expect(result).toMatchObject({error:{code:'temps-esgotat',name:'TimeoutError'}});
 releaseHold(new TypeError('Late failed transport'));await new Promise(resolve=>SET_TIMEOUT(resolve,0));
 expect(state.messages.size).toBe(0);expect(state.objects.size).toBe(1);
});
test('cancel settles UI without waiting for a transport that ignores abort, and never ACKs late',async()=>{
 const controller=new AbortController();ignoreUploadAbort();
 const promise=publicaAdjuntXat(FIL,photo(),{...config,signal:controller.signal}).then(value=>({value}),error=>({error}));
 await vi.waitFor(()=>expect(releaseHold).toBeTypeOf('function'));controller.abort();
 expect(await settle(promise)).toMatchObject({error:{name:'AbortError'}});
 releaseHold(null);await new Promise(resolve=>SET_TIMEOUT(resolve,0));expect(state.messages.size).toBe(0);
});
test('account/generation change cancels an unresponsive upload and prevents new-owner cleanup',async()=>{
 const events=new EventTarget();vi.stubGlobal('window',events);ignoreUploadAbort();
 const promise=publicaAdjuntXat(FIL,photo(),config).then(value=>({value}),error=>({error}));
 await vi.waitFor(()=>expect(releaseHold).toBeTypeOf('function'));
 m.user=FIL;m.generation++;events.dispatchEvent(new Event('sdp:auth-change'));
 expect(await settle(promise)).toMatchObject({error:{name:'AbortError'}});
 expect(state.rpcs).not.toContain('xat_cancella_reserva');releaseHold(null);expect(state.messages.size).toBe(0);
});
test('partial recorder recovery preserves bytes but cannot be ACKed as a complete voice note',async()=>{
 const tracks=[{stop:vi.fn()}];class Recorder{static isTypeSupported=mime=>mime==='audio/mp4';constructor(){this.state='inactive';Recorder.last=this;}start(){this.state='recording';this.onstart?.();}stop(){this.state='inactive';this.onstop?.();}}
 const recording=await gravaVeu({mediaDevices:{getUserMedia:async()=>({getTracks:()=>tracks})},Recorder});
 const result=recording.resultat.catch(error=>error);Recorder.last.ondataavailable({data:new Blob(['partial container'])});Recorder.last.onerror({error:new Error('codec interrupted')});
 const failure=await result;expect(failure).toMatchObject({recuperable:true,recuperacio:{incompleta:true,duradaMs:null}});
 expect(await failure.recuperacio.fitxer.text()).toBe('partial container');
 await expect(publicaAdjuntXat(FIL,{id:ID,...failure.recuperacio},config)).rejects.toMatchObject({code:'durada'});
 expect(state.rpcs).toEqual([]);expect(state.messages.size).toBe(0);expect(tracks[0].stop).toHaveBeenCalledOnce();
});
test('a stalled error response body obeys the upload deadline even if fetch ignores abort',async()=>{
 const input=photo(),fire=captureDeadline(tempsLimitPujada(input.fitxer.size));state.mode='error-body-stall';
 vi.stubGlobal('fetch',(url,options)=>FETCH(url,{...options,signal:undefined}));
 const promise=publicaAdjuntXat(FIL,input,config).then(value=>({value}),error=>({error}));
 await vi.waitFor(()=>expect(state.releaseError).toBeTypeOf('function'));fire();
 expect(await settle(promise)).toMatchObject({error:{code:'temps-esgotat',name:'TimeoutError'}});
 state.releaseError();expect(state.messages.size).toBe(0);
});

test('cleanup after cancel settles UI, follows captured generation and observes a late RPC rejection',async()=>{
 const events=new EventTarget();vi.stubGlobal('window',events);ignoreUploadAbort();
 const originalRpc=m.rpc;let cleanupSignal,rejectCleanup;
 m.rpc=(name,p,c)=>name==='xat_cancella_reserva'?(cleanupSignal=c.signal,new Promise((_resolve,reject)=>{rejectCleanup=reject;})):originalRpc(name,p,c);
 const controller=new AbortController();
 const promise=publicaAdjuntXat(FIL,photo(),{...config,signal:controller.signal}).then(value=>({value}),error=>({error}));
 await vi.waitFor(()=>expect(releaseHold).toBeTypeOf('function'));controller.abort();
 expect(await settle(promise)).toMatchObject({error:{name:'AbortError'}});
 expect(cleanupSignal?.aborted).toBe(false);
 m.generation++;events.dispatchEvent(new Event('sdp:auth-change'));
 expect(cleanupSignal.aborted).toBe(true);
 rejectCleanup(new TypeError('Late cleanup failure'));releaseHold(null);await new Promise(resolve=>SET_TIMEOUT(resolve,0));
 expect(state.messages.size).toBe(0);expect(state.rpcs).not.toContain('xat_publica_adjunt');
});

test('background cleanup has its own five-second budget even when its RPC ignores abort',async()=>{
 ignoreUploadAbort();const fire=captureDeadline(5000),originalRpc=m.rpc;let cleanupSignal,rejectCleanup;
 m.rpc=(name,p,c)=>name==='xat_cancella_reserva'?(cleanupSignal=c.signal,new Promise((_resolve,reject)=>{rejectCleanup=reject;})):originalRpc(name,p,c);
 const controller=new AbortController();
 const promise=publicaAdjuntXat(FIL,photo(),{...config,signal:controller.signal}).then(value=>({value}),error=>({error}));
 await vi.waitFor(()=>expect(releaseHold).toBeTypeOf('function'));controller.abort();
 expect(await settle(promise)).toMatchObject({error:{name:'AbortError'}});fire();expect(cleanupSignal.aborted).toBe(true);
 rejectCleanup(new TypeError('Late cleanup failure'));releaseHold(null);await new Promise(resolve=>SET_TIMEOUT(resolve,0));
 expect(state.messages.size).toBe(0);
});
