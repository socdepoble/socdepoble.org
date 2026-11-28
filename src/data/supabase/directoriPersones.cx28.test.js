// @vitest-environment node
import {readFileSync} from 'node:fs';
import { afterEach, beforeEach, expect, test, vi } from 'vitest';
const m=vi.hoisted(()=>({rpc:vi.fn(),mode:'remote',configured:true}));
vi.mock('./runtime.js',()=>({rpc:m.rpc,getResolvedConfig:()=>({runtimeDataMode:m.mode,hasSupabaseConfig:m.configured})}));
import { listPublicProfiles } from './directoriPersones.js';
const A='11111111-1111-4111-8111-111111111111',B='22222222-2222-4222-8222-222222222222';
const row=(id,username)=>({id,username,full_name:'Nom públic',avatar_url:null,town_name:null,lema:null,bio:null,icon:null,created_at:null});
beforeEach(()=>{m.rpc.mockReset();m.mode='remote';m.configured=true;m.rpc.mockResolvedValue([]);});
afterEach(()=>vi.useRealTimers());
test('anon no necessita sessió: RPC literal i cap select sobre profiles',async()=>{
 const config={supabaseUrl:'synthetic',signal:new AbortController().signal};
 expect(await listPublicProfiles({limit:2,cerca:'50%_farina'},config)).toEqual({elements:[],complete:true,nextCursor:null});
 expect(m.rpc).toHaveBeenCalledExactlyOnceWith('directori_persones_publiques',{p_limit:3,p_after_username:null,p_after_id:null,p_cerca:'50%_farina'},config,{signal:expect.any(AbortSignal)});
});
test('pàgina següent usa la mateixa clau username+id',async()=>{
 m.rpc.mockResolvedValueOnce([row(A,'alicia'),row(B,'berta')]);
 const primera=await listPublicProfiles({limit:1});
 await listPublicProfiles({limit:1,cursor:primera.nextCursor});
 expect(m.rpc.mock.calls[1][1]).toEqual({p_limit:2,p_after_username:'alicia',p_after_id:A,p_cerca:null});
});
test.each(['seed','local'])('mode %s no inventa humans ni toca xarxa',async mode=>{
 m.mode=mode;expect(await listPublicProfiles()).toEqual({elements:[],complete:true,nextCursor:null});expect(m.rpc).not.toHaveBeenCalled();
});
test('config absent rebutja honestament',async()=>{
 m.configured=false;await expect(listPublicProfiles()).rejects.toMatchObject({code:'sense-capacitat'});expect(m.rpc).not.toHaveBeenCalled();
});
test.each([Object.assign(new Error('absent'),{status:404}),Object.assign(new Error('denied'),{status:403}),new DOMException('tall','AbortError'),new Error('offline')])('causa remota es propaga intacta',async cause=>{
 m.rpc.mockRejectedValue(cause);await expect(listPublicProfiles()).rejects.toBe(cause);
});
test.each([{limit:0},{cursor:'%'}])('entrada invàlida no arriba al transport',async o=>{
 await expect(listPublicProfiles(o)).rejects.toMatchObject({code:'DIRECTORI_INVALID'});expect(m.rpc).not.toHaveBeenCalled();
});
test('cancel·lació abans i després de resposta tardana',async()=>{
 const c=new AbortController();c.abort();await expect(listPublicProfiles({signal:c.signal})).rejects.toMatchObject({name:'AbortError'});expect(m.rpc).not.toHaveBeenCalled();
 const later=new AbortController();let resolve;m.rpc.mockImplementation(()=>new Promise(r=>{resolve=r;}));
 const pending=listPublicProfiles({signal:later.signal});await vi.waitFor(()=>expect(resolve).toBeTypeOf('function'));
 later.abort();resolve([row(A,'alicia')]);await expect(pending).rejects.toMatchObject({name:'AbortError'});
});
test('resposta malformada no es convertix en buit',async()=>{m.rpc.mockResolvedValue({});await expect(listPublicProfiles()).rejects.toMatchObject({code:'DIRECTORI_INVALID'});});

test('cancel·lació talla una RPC que ignore el senyal; sense esperar la resposta',async()=>{
 const c=new AbortController();m.rpc.mockImplementation(()=>new Promise(()=>{}));
 const pending=listPublicProfiles({signal:c.signal});const checked=expect(pending).rejects.toMatchObject({name:'AbortError'});
 await vi.waitFor(()=>expect(m.rpc).toHaveBeenCalledOnce());c.abort();await checked;
});
test('termini talla el transport penjat i lleva els listeners',async()=>{
 vi.useFakeTimers();m.rpc.mockImplementation(()=>new Promise(()=>{}));
 const c=new AbortController(),remove=vi.spyOn(c.signal,'removeEventListener');
 const pending=listPublicProfiles({signal:c.signal},{terminiMs:10});const checked=expect(pending).rejects.toMatchObject({name:'TimeoutError'});
 await vi.advanceTimersByTimeAsync(10);await checked;expect(remove).toHaveBeenCalled();expect(vi.getTimerCount()).toBe(0);
});
test('dos senyals diferents: el de config també cancel·la',async()=>{
 const one=new AbortController(),two=new AbortController();m.rpc.mockImplementation(()=>new Promise(()=>{}));
 const pending=listPublicProfiles({signal:one.signal},{signal:two.signal});const checked=expect(pending).rejects.toMatchObject({name:'AbortError'});
 await vi.waitFor(()=>expect(m.rpc).toHaveBeenCalledOnce());two.abort();await checked;
});

test.skipIf(!process.env.CX1_RPC_FIXTURE)('CX-1 natiu: adaptador real consumix exactament les columnes de la RPC',async()=>{
 const rows=JSON.parse(readFileSync(process.env.CX1_RPC_FIXTURE,'utf8'));expect(rows.length).toBeGreaterThan(0);
 m.rpc.mockResolvedValue(rows);const p=await listPublicProfiles({limit:50});
 expect(p.elements.map(x=>[x.id,x.usuari,x.nom])).toEqual(rows.map(x=>[x.id,x.username,x.full_name]));
 expect(p.complete).toBe(true);expect(p.nextCursor).toBeNull();expect(p.elements[0]).not.toHaveProperty('email');
});

test.skipIf(!process.env.CX2_RPC_FIXTURE)('contracte sintètic actual: mapatge de les nou columnes SQL sense afegir dades privades',async()=>{
 const rows=JSON.parse(readFileSync(process.env.CX2_RPC_FIXTURE,'utf8'));m.rpc.mockResolvedValue(rows);
 const p=await listPublicProfiles({limit:50});expect(p.elements.map(x=>[x.id,x.usuari,x.nom])).toEqual(rows.map(x=>[x.id,x.username,x.full_name]));
 expect(p.complete).toBe(true);expect(p.elements.every(x=>!Object.hasOwn(x,'email'))).toBe(true);
});
test.skipIf(!process.env.CX1_STALE_RPC_FIXTURE)('captura nativa antiga amb Persona N no suplix el contracte de privadesa actual',async()=>{
 const rows=JSON.parse(readFileSync(process.env.CX1_STALE_RPC_FIXTURE,'utf8'));m.rpc.mockResolvedValue(rows);
 await expect(listPublicProfiles({limit:50})).rejects.toMatchObject({code:'DIRECTORI_INVALID'});
});

test.skipIf(!process.env.CX1_PGLITE_RPC_FIXTURE)('CX-1 SQL actual en PGlite17.5 → adaptador real; no és certificació nativa18.6',async()=>{
 const rows=JSON.parse(readFileSync(process.env.CX1_PGLITE_RPC_FIXTURE,'utf8'));expect(rows.length).toBeGreaterThan(0);m.rpc.mockResolvedValue(rows);
 const p=await listPublicProfiles({limit:50});expect(p.elements.map(x=>[x.id,x.usuari,x.nom])).toEqual(rows.map(x=>[x.id,x.username,x.full_name]));
 expect(p.complete).toBe(true);expect(p.nextCursor).toBeNull();
});
