// @vitest-environment node
import { readFileSync } from 'node:fs';
import { afterEach, expect, test } from 'vitest';
import { IAIA_ID } from './identitatsSeed.js';
import { capturaConsultaPerfilsPublics as consulta, paginaPerfilsDeFiles as pagina, fallesPaginaPerfilsPublics as falles, CAMPS_PERFIL_DIRECTORI } from './perfilsPublics.js';
import { CASOS, contextDeConformitat, executaCas } from './conformitat/kit.js';
import * as port from './backendPort.js';
import { CONTRACTE_NUCLI, CONTRACTE_BACKEND, CAPACITATS } from './contracte.js';
import { estatPort } from './backendPortEstat.js';
const A = '11111111-1111-4111-8111-111111111111';
const B = '22222222-2222-4222-8222-222222222222';
const C = '33333333-3333-4333-8333-333333333333';
const row = (id=A, username='alicia') => ({ id, username, full_name: 'Alícia del poble', avatar_url: '/assets/a.webp', town_name: 'Agres', lema: 'Bon dia', bio: 'Persona real', icon: '🌿', created_at: '2026-11-01T10:00:00.123456+00:00' });
afterEach(() => { port.destroy(); estatPort.currentImpl=null; estatPort.isLocked=false; });

test('perfil públic estricte; camps desconeguts i getters privats mai es lligen', () => {
  const r=row();
  Object.defineProperty(r,'email',{ enumerable:true,get(){throw new Error('PRIVATE_GETTER');} });
  r.telefon='privat';r.roles=['admin'];r.raw_user_meta_data={privat:true};
  const p=pagina([r],consulta());
  expect(Object.keys(p.elements[0])).toEqual(CAMPS_PERFIL_DIRECTORI);
  expect(p.elements[0]).toMatchObject({tipus:'persona',id:A,usuari:'alicia',nom:'Alícia del poble',publicat:true,esIA:false});
  expect(falles(p)).toEqual([]);
  expect(p.elements[0].creat).toBe(r.created_at);
});
test.each([0,-1,51,NaN,Infinity,1.1,'24',null])('límit hostil %s rebutja', limit => expect(()=>consulta({limit})).toThrowError(TypeError));
test.each([null,[],42,Object.create({limit:4}),{admin:true},{cerca:'x'.repeat(121)},{cursor:'%'},{cursor:'../secret'}, {cerca:2}])('consulta hostil rebutja %j', input=>expect(()=>consulta(input)).toThrowError(TypeError));
test('getter de consulta rebutjat sense executar-lo',()=>{
  let read=false; const input={};Object.defineProperty(input,'limit',{get(){read=true;return 5;}});
  expect(()=>consulta(input)).toThrow();expect(read).toBe(false);
});
test('keyset per username/id; lookahead i filtre lligat al cursor',()=>{
  const p=pagina([row(A,'alicia'),row(B,'alicia'),row(C,'berta')],consulta({limit:2,cerca:'a_%'}));
  expect(p.complete).toBe(false);expect(p.elements).toHaveLength(2);
  const q=consulta({cursor:p.nextCursor,cerca:'a_%'});
  expect(q.despres).toEqual({username:'alicia',id:B});
  expect(()=>consulta({cursor:p.nextCursor,cerca:'b'})).toThrow();
  expect(pagina([row(C,'berta')],q)).toMatchObject({complete:true,nextCursor:null});
  expect(()=>pagina([row(A,'alicia')],q)).toThrow();
});
test.each([
  [row(A,'berta'),row(B,'alicia')], [row(A),row(A)], [row(B,'alicia'),row(A,'alicia')],
  null,{},[null],[row(),row(B,'berta'),row(C,'carme')]
])('resposta malformada/duplicada/desordenada/oversize rebutja', rows=>expect(()=>pagina(rows,consulta({limit:1}))).toThrow());
test.each([
 {id:IAIA_ID},{username:'veina'},{username:'veina-0abc'},{username:'baixa-123'}, {username:'user'}, {username:'usuari'},
 {full_name:'Veí/na'},{full_name:'Veí'},{full_name:'Forastera 33'},{full_name:'Usuario'},{full_name:'Anònima'},{full_name:'Usuari 99'},{full_name:''},{id:'inventat'},{created_at:'ahir'},
 {is_public:false},{baixa_demanada_at:'2026-01-01'},{consentiment_rgpd_at:null},{bio:'x'.repeat(20001)}
])('identitat anonimitzada o privada no es publica %j', changes=>expect(()=>pagina([{...row(),...changes}],consulta())).toThrow());
test('getter públic rebutjat; fila original no es muta',()=>{
 const r=Object.freeze(row());expect(()=>pagina([r],consulta())).not.toThrow();
 const m=row();Object.defineProperty(m,'full_name',{get(){throw new Error('getter');}});
 expect(()=>pagina([m],consulta())).toThrow();
});
test.each([
 {elements:[{...pagina([row()],consulta()).elements[0],email:'privat'}],complete:true,nextCursor:null},
 {elements:[],complete:false,nextCursor:'no'},
 {elements:[],complete:true,nextCursor:'no'},
 {elements:[],complete:false,nextCursor:null},
 {elements:[],complete:true,nextCursor:null,metadata:{privat:true}}
])('oracle de conformitat rebutja fugues/cursors incoherents',p=>expect(falles(p)).not.toEqual([]));
test('oracle comprova el cursor respecte de l’última fila',()=>{
 const p=pagina([row(A),row(B,'berta')],consulta({limit:1}));
 const incoherent={...p,nextCursor:encodeURIComponent(JSON.stringify({v:1,username:'carme',id:C,cerca:null}))};
 expect(falles(p)).toEqual([]);expect(falles(incoherent)).not.toEqual([]);
});
test('capacitat opcional al final, identitat del retorn i backend substituïble',async()=>{
 /* Integració v1.2.28 · C1 hi afig denunciesModeracio després de perfilsPublics: listPublicProfiles conserva l'índex 192
    i cap ordinal anterior es mou; el que ve darrere és només la capacitat de C1.
    v1.2.29 · IDEA-396 (Codex CX-2) · I, després, els quatre mètodes de modesMenuControl (194–197). */
 expect(CONTRACTE_BACKEND).toHaveLength(198);expect(CONTRACTE_BACKEND.indexOf('listPublicProfiles')).toBe(192);
 expect(CONTRACTE_BACKEND.slice(192)).toEqual(['listPublicProfiles','llistaDenunciesModeracio','lligModesMenuControl','desaModeMenuControl','desaModesMenuControlUsuari','restauraModeMenuControl']);
 expect(CAPACITATS.perfilsPublics).toEqual(['listPublicProfiles']);
 const nucli=Object.fromEntries(CONTRACTE_NUCLI.map(k=>[k,()=>null]));
 port.setBackendImplementation(nucli);expect(port.teCapacitat('perfilsPublics')).toBe(false);
 expect(()=>port.listPublicProfiles()).toThrow('no està implementat');
 const p=pagina([row()],consulta());let crida;
 const impl={...nucli,async listPublicProfiles(...args){crida={args,thisValue:this};return p;}};
 port.setBackendImplementation(impl);const q={},config={backendId:'altre-node'};
 expect(await port.listPublicProfiles(q,config)).toBe(p);expect(crida.args).toEqual([q,config]);expect(crida.thisValue).toBe(impl);
 const cause=new Error('REMOTE_DENIED');port.setBackendImplementation({...nucli,listPublicProfiles(){throw cause;}});
 expect(()=>port.listPublicProfiles()).toThrow(cause);
});
test('tots els casos de conformitat detecten absència, errors i fugues',async()=>{
 const casos=CASOS.filter(c=>c.metode==='listPublicProfiles');expect(casos).toHaveLength(3);
 const ctx=contextDeConformitat();
 const bo={async listPublicProfiles(o){return pagina([],consulta(o));}};
 for(const c of casos){expect(await executaCas(c,bo,ctx)).toMatchObject({estat:'ok'});expect(await executaCas(c,{},ctx)).toMatchObject({estat:'omés'});}
 const fuga={async listPublicProfiles(){return {elements:[{...pagina([row()],consulta()).elements[0],email:'privat'}],complete:true,nextCursor:null};}};
 expect(await executaCas(casos[0],fuga,ctx)).toMatchObject({estat:'falla'});
});
test.skipIf(!process.env.CX1_RPC_FIXTURE)('CX-1 real: files retornades per PostgreSQL natiu concorden amb el mapa neutral',()=>{
 const rows=JSON.parse(readFileSync(process.env.CX1_RPC_FIXTURE,'utf8'));
 expect(rows.length).toBeGreaterThan(0);expect(falles(pagina(rows,consulta({limit:50})))).toEqual([]);
});
