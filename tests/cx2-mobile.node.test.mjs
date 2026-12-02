/** Actual controller/config/DTO-selection source in Node VM; host/React leaf/data-mode policy are explicit stubs. */
import {test} from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import vm from 'node:vm';
import {spawnSync} from 'node:child_process';
import {fileURLToPath} from 'node:url';

/* Integració r31 (Claude) · vm.SourceTextModule només existix amb --experimental-vm-modules, i
   run-node-tests no passa banderes per fitxer: sense la bandera, la prova es torna a executar sencera en
   un procés fill que la porta, i el pare només en comprova el resultat. */
const AMB_VM = typeof vm.SourceTextModule === 'function';
if (!AMB_VM) {
  test('CX-2 mòbil · les proves VM corren en un procés amb --experimental-vm-modules', () => {
    const env = { ...process.env };
    delete env.NODE_TEST_CONTEXT;
    const fill = spawnSync(process.execPath, ['--experimental-vm-modules', '--no-warnings', '--test', '--test-reporter=tap', fileURLToPath(import.meta.url)],
      { cwd: process.cwd(), encoding: 'utf8', timeout: 120000, env });
    assert.equal(fill.signal, null, fill.stderr);
    assert.equal(fill.status, 0, `${fill.stdout}\n${fill.stderr}`.slice(-4000));
    assert.match(fill.stdout, /# pass [1-9]/);
  });
}
const A='aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa',B='bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb';
const cfg=id=>({backendUrl:'https://fixture.invalid/api/'+id,tenantId:id,dataMode:'remote'});
/* v1.2.30 · T5 · KIT_G5 (ordre del Mestre) · «ia» ix de les entrades del menú de CONTROL (ENTRADES_MENU_CONTROL, 14 → 11) i
   el controlador real la filtra amb raó: el mode del segon actor encapçala ara amb «mapa», l'entrada nova del kit, i la prova
   continua exigint una primera entrada diferent de la del primer actor. */
function dto(id){return {canonic:{versio:1,mode:{id:'soc-de-poble',nom:'Mode Sóc de Poble',principals:id===A?['notes','xat','mercat','mur']:['mapa','mur','pobles','xat'],grups:[],ocultes:[]}},personal:null};}
async function controller(){
 const root=process.cwd(),state={cap:true,calls:[],read:async c=>dto(c.tenantId),published:null};
 const context=vm.createContext({AbortController,DOMException,URL,TextEncoder,console});
 const modules=new Map();
 const values={
  'src/data/backendPort.js':{teCapacitat:()=>state.cap,lligModesMenuControl:c=>{state.calls.push(c);return state.read(c);}},
  'src/hostEstatIntern.js':{FASE:{SEGELLAT:'sealed'},estatArrencada:{fase:'sealed'}},
  'src/app/menuControlActiu.js':{publicaMenuControlActiu:v=>{state.published=v;}},
  'src/config/runtimePolicy.js':{getRuntimePolicy:()=>({backendConfig:{}})},
  // Node has no Vite/storage policy; only explicit remote fixtures are tested here.
  'src/config/dataMode.js':{resolveDataMode:c=>c.dataMode??'remote'}
 };
 function load(id){
  if(modules.has(id))return modules.get(id);
  let module;
  if(Object.hasOwn(values,id)){const record=values[id];module=new vm.SyntheticModule(Object.keys(record),function(){for(const [k,v]of Object.entries(record))this.setExport(k,v);},{context,identifier:id});}
  else module=new vm.SourceTextModule(fs.readFileSync(path.join(root,id),'utf8'),{context,identifier:id});
  modules.set(id,module);return module;
 }
 const entry=load('src/app/menuDelMode.js');
 await entry.link((specifier,referencing)=>{assert.ok(specifier.startsWith('.'),'No external I/O/module allowed');return load(path.posix.normalize(path.posix.join(path.posix.dirname(referencing.identifier),specifier)));});await entry.evaluate();
 return {state,sync:entry.namespace.sincronitza};
}
(AMB_VM ? test : test.skip)('Node VM: actual deferred controller snapshots tenant/endpoint before microtask transport',async()=>{
 const {state,sync}=await controller(),mutable=cfg(A),pending=sync('actor',mutable);Object.assign(mutable,cfg(B));await pending;
 assert.equal(state.calls[0].tenantId,A);assert.equal(state.calls[0].backendUrl,cfg(A).backendUrl);assert.equal(state.published.principals[0],'notes');await sync('actor',cfg(A));assert.equal(state.calls.length,1);
});
(AMB_VM ? test : test.skip)('Node VM: cached menu cannot bypass withdrawal of optional capability',async()=>{
 const {state,sync}=await controller();await sync('actor',cfg(A));assert.equal(state.published.principals[0],'notes');state.cap=false;await sync('actor',cfg(A));assert.equal(state.published,null);assert.equal(state.calls.length,1);
});
(AMB_VM ? test : test.skip)('Node VM: capability withdrawn during transport discards late response',async()=>{
 const {state,sync}=await controller();let resolve;state.read=()=>new Promise(r=>{resolve=r;});const pending=sync('actor',cfg(A));await Promise.resolve();state.cap=false;resolve(dto(A));await pending;assert.equal(state.published,null);
});
(AMB_VM ? test : test.skip)('Node VM: reenable after withdrawn in-flight read requires fresh transport, never shared old response',async()=>{
 const {state,sync}=await controller();let resolve;state.read=()=>new Promise(r=>{resolve=r;});const old=sync('actor',cfg(A));await Promise.resolve();state.cap=false;await sync('actor',cfg(A));state.cap=true;state.read=async()=>dto(A);const fresh=sync('actor',cfg(A));await Promise.resolve();try{assert.equal(state.calls.length,2);}finally{resolve(dto(B));await Promise.all([old,fresh]);}assert.equal(state.published.principals[0],'notes');
});
(AMB_VM ? test : test.skip)('Node VM: invalid successor config cancels prior valid publication rather than leaving it live',async()=>{
 const {state,sync}=await controller();let resolve;state.read=()=>state.calls.length===1?new Promise(r=>{resolve=r;}):Promise.resolve(dto(B));const old=sync('actor',cfg(A));await Promise.resolve();await sync('actor',{tenantId:'invalid-uuid'});resolve(dto(A));await old;assert.equal(state.published,null);
});
(AMB_VM ? test : test.skip)('Node VM: invalid endpoint never reaches port or shares an invalid-scope cache key',async()=>{
 for(const backendUrl of ['https://user:pass@fixture.invalid','https://fixture.invalid/?private=1','https://fixture.invalid/#hash','javascript:alert(1)']){
  const {state,sync}=await controller();await sync('actor',{...cfg(A),backendUrl});assert.equal(state.calls.length,0);assert.equal(state.published,null);
 }
});
(AMB_VM ? test : test.skip)('Node VM: same backend actor A→B→A uses distinct private cache entries',async()=>{
 const {state,sync}=await controller();let actor=A;state.read=async()=>dto(actor);await sync('actor-A',cfg(A));assert.equal(state.published.principals[0],'notes');actor=B;await sync('actor-B',cfg(A));assert.equal(state.published.principals[0],'mapa');actor=A;await sync('actor-A',cfg(A));assert.equal(state.published.principals[0],'notes');assert.equal(state.calls.length,2);
});
