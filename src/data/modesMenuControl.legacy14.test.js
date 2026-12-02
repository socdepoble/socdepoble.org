// SPDX-FileCopyrightText: 2026 Sóc de Poble / Associació Cultural El Rentonar
// SPDX-License-Identifier: AGPL-3.0-or-later
// @vitest-environment node
import { expect, test } from 'vitest';
import { MODE_SOC_DE_POBLE } from './modesMenuControlLectura.js';
import { normalitzaModeMenuControl, normalitzaEstatModesMenuControl, normalitzaCanonicModesMenu,
  normalitzaPersonalModesMenu, normalitzaRespostaModesMenu, resolModeActiuMenu } from './modesMenuControl.js';
import { creaAdaptadorModesMenuControl } from './modesMenuControlAdaptador.js';
const legacy = () => ({ id: 'soc-de-poble', nom: 'Mode Sóc de Poble',
  principals: ['xat','mur','mercat','pobles'], grups: [{ id:'sistema', entrades:
    ['notes','calendari','multimedia','dispositius','disseny','wikidepoble','projecte','constitucio','ia','roadmap'] }], ocultes:[] });
const personal = () => ({...legacy(), id:'fixture-personal', nom:'Mode personal'});
const invalid = fn => expect(fn).toThrow(expect.objectContaining({code:'MODES_MENU_ESQUEMA'}));
const current = () => structuredClone(MODE_SOC_DE_POBLE);
// Compatibilitat només a l'entrada real de lectura; els rows d'ACK continuen estrictes.
const lligCanonic = row => normalitzaRespostaModesMenu({canonic:row,personal:null}).canonic;
const lligPersonal = row => normalitzaRespostaModesMenu({canonic:{versio:0,mode:current()},personal:row}).personal;


test('legacy exact14 default v0 is read as exact11 without changing CAS revision', () => {
  expect(lligCanonic({versio:0,mode:legacy()})).toEqual({versio:0,mode:current()});
});
test('existing canonical v7 and personal v3 survive one real adapter read with no network', async () => {
  const dto={canonic:{versio:7,mode:legacy()},personal:{versio:3,estat:{modes:[personal()],actiuId:'fixture-personal'}}};
  const before=JSON.stringify(dto), calls=[];
  const adapter=creaAdaptadorModesMenuControl({capturaSessio:()=>()=>{},getContext:()=>({userId:'fixture-u',tenantId:'fixture-town',endpoint:'https://fixture.invalid',mode:'remote',config:{}}),rpc:async(name,body)=>{calls.push({name,body});return dto;}});
  try {
    const result=await adapter.lligModesMenuControl();
    expect(result.canonic).toEqual({versio:7,mode:current()});
    expect(result.personal.versio).toBe(3);expect(result.personal.estat.actiuId).toBe('fixture-personal');
    expect(resolModeActiuMenu(result).id).toBe('fixture-personal');
    expect(result.personal.estat.modes[0].grups[0].entrades).toEqual(current().grups[0].entrades);
    expect(calls).toEqual([{name:'menu_control_read',body:{p_tenant_id:'fixture-town'}}]);
    expect(JSON.stringify(dto)).toBe(before);
  } finally {adapter.destroy();}
});
test('legacy personal migration preserves group, retained entry and hidden order', () => {
  const mode=personal();mode.principals=['mur','xat'];mode.grups=[
    {id:'eines',entrades:['roadmap','disseny','mercat','ia']},
    {id:'sistema',entrades:['dispositius','calendari','notes','projecte','multimedia']},
    {id:'personal',entrades:['constitucio','wikidepoble']}];mode.ocultes=['pobles'];
  const before=JSON.stringify(mode);
  const result=lligPersonal({versio:3,estat:{modes:[mode],actiuId:mode.id}});
  expect(result.estat.modes[0]).toEqual({id:mode.id,nom:mode.nom,principals:['mur','xat'],grups:[
    {id:'eines',entrades:['disseny','mercat']},
    {id:'sistema',entrades:['dispositius','calendari','mapa','notes','multimedia']},
    {id:'personal',entrades:['wikidepoble']}],ocultes:['pobles']});
  expect(Object.isFrozen(result.estat.modes[0].grups[1].entrades)).toBe(true);
  expect(JSON.stringify(mode)).toBe(before);
});
test('new11 read remains identical and stable on a repeated read', () => {
  const dto={canonic:{versio:9,mode:current()},personal:{versio:4,estat:{modes:[{...current(),id:'new',nom:'Nou'}],actiuId:'new'}}};
  const once=normalitzaRespostaModesMenu(dto);expect(once).toEqual(dto);expect(normalitzaRespostaModesMenu(once)).toEqual(once);
});
test('write validators retain exact11 and reject legacy14', async () => {
  invalid(()=>normalitzaModeMenuControl(legacy(),{canonic:true}));
  invalid(()=>normalitzaModeMenuControl(personal()));
  invalid(()=>normalitzaEstatModesMenuControl({modes:[personal()],actiuId:'fixture-personal'}));
  let calls=0;
  const adapter=creaAdaptadorModesMenuControl({capturaSessio:()=>()=>{},getContext:()=>({userId:'fixture-u',tenantId:'fixture-town',endpoint:'https://fixture.invalid',mode:'remote',config:{}}),rpc:async()=>{calls++;throw Error('must not call transport');}});
  try {
    await expect(adapter.desaModeMenuControl(legacy(),7)).rejects.toMatchObject({code:'MODES_MENU_ESQUEMA'});
    await expect(adapter.desaModesMenuControlUsuari({modes:[personal()],actiuId:'fixture-personal'},3)).rejects.toMatchObject({code:'MODES_MENU_ESQUEMA'});
    expect(calls).toBe(0);
  } finally {adapter.destroy();}
});
for(const [label,mutate] of [
 ['unknown',m=>{m.grups[0].entrades[0]='admin';}],
 ['duplicate',m=>{m.grups[0].entrades[0]='xat';}],
 ['missing',m=>{m.grups[0].entrades.pop();}],
 ['mixed old and mapa',m=>{m.grups[0].entrades[0]='mapa';}],
 ['extra mapa',m=>{m.ocultes.push('mapa');}],
 ['group duplicate',m=>{m.grups.push({id:'sistema',entrades:[]});}],
 ['group unknown',m=>{m.grups[0].id='admin';}],
 ['array hole',m=>{delete m.grups[0].entrades[0];}],
 ['symbol',m=>{m[Symbol('extra')]=true;}],
 ['prototype',m=>{Object.setPrototypeOf(m,{admin:true});}],
 ['authority field',m=>{m.isSuperadmin=true;}]
]) test(`legacy read refuses ${label}`,()=>{const mode=personal();mutate(mode);invalid(()=>lligPersonal({versio:3,estat:{modes:[mode],actiuId:null}}));});
test('legacy migration rejects getters without executing them', () => {
  for(const field of ['nom','principals','grups','ocultes']) {
    let calls=0;const mode=personal();Object.defineProperty(mode,field,{enumerable:true,get(){calls++;throw Error('getter executed');}});
    invalid(()=>lligPersonal({versio:3,estat:{modes:[mode],actiuId:null}}));expect(calls).toBe(0);
  }
  let calls=0;const mode=personal();Object.defineProperty(mode.grups[0].entrades,'0',{enumerable:true,get(){calls++;throw Error('entry getter executed');}});
  invalid(()=>lligPersonal({versio:3,estat:{modes:[mode],actiuId:null}}));expect(calls).toBe(0);
});
test('legacy rows preserve version, active-id, mode limit and canonical guards', () => {
  invalid(()=>lligPersonal({versio:-1,estat:{modes:[personal()],actiuId:'fixture-personal'}}));
  invalid(()=>lligPersonal({versio:3,estat:{modes:[personal()],actiuId:'missing'}}));
  invalid(()=>lligPersonal({versio:3,estat:{modes:[personal(),personal()],actiuId:null}}));
  invalid(()=>lligPersonal({versio:3,estat:{modes:Array.from({length:13},(_,i)=>({...personal(),id:`m-${i}`})),actiuId:null}}));
  const wrong=legacy();wrong.nom='Forged';invalid(()=>lligCanonic({versio:0,mode:wrong}));
});

test('legacy personal: calendari principal conserva posició i mapa va al final de sistema',()=>{
  const mode=personal();mode.principals.push('calendari');mode.grups[0].entrades=mode.grups[0].entrades.filter(v=>v!=='calendari');
  const result=lligPersonal({versio:3,estat:{modes:[mode],actiuId:mode.id}}).estat.modes[0];
  expect(result.principals).toEqual(['xat','mur','mercat','pobles','calendari']);
  expect(result.grups[0].entrades).toEqual(['notes','multimedia','dispositius','disseny','wikidepoble','mapa']);
});
test('legacy personal: calendari ocult continua ocult i mapa acaba sistema',()=>{
  const mode=personal();mode.ocultes=['calendari','roadmap'];mode.grups[0].entrades=mode.grups[0].entrades.filter(v=>!mode.ocultes.includes(v));
  const result=lligPersonal({versio:3,estat:{modes:[mode],actiuId:null}}).estat.modes[0];
  expect(result.ocultes).toEqual(['calendari']);
  expect(result.grups[0].entrades).toEqual(['notes','multimedia','dispositius','disseny','wikidepoble','mapa']);
});
test('legacy personal sense sistema: crea sistema al final, preservant grups i sense exigir quatre principals',()=>{
  const mode=personal();mode.principals=['calendari','xat'];mode.grups=[
    {id:'eines',entrades:['ia','mur','disseny','constitucio']},
    {id:'personal',entrades:['notes','mercat','projecte','multimedia']}];
  mode.ocultes=['pobles','dispositius','wikidepoble','roadmap'];
  const result=lligPersonal({versio:3,estat:{modes:[mode],actiuId:mode.id}}).estat.modes[0];
  expect(result).toEqual({id:mode.id,nom:mode.nom,principals:['calendari','xat'],grups:[
    {id:'eines',entrades:['mur','disseny']},{id:'personal',entrades:['notes','mercat','multimedia']},{id:'sistema',entrades:['mapa']}],
    ocultes:['pobles','dispositius','wikidepoble']});
});
test('legacy canonical: retained principal order then explicit priority, promotions removed from groups and hidden',()=>{
  const mode=legacy();mode.principals=['calendari','projecte','mur','ia'];mode.grups=[
    {id:'eines',entrades:['pobles','roadmap','xat']},
    {id:'sistema',entrades:['dispositius','notes','constitucio','multimedia']},
    {id:'personal',entrades:['disseny','wikidepoble']}];mode.ocultes=['mercat'];
  const before=JSON.stringify(mode), result=lligCanonic({versio:7,mode});
  expect(result).toEqual({versio:7,mode:{id:mode.id,nom:mode.nom,principals:['calendari','mur','xat','mercat'],grups:[
    {id:'eines',entrades:['pobles']},{id:'sistema',entrades:['dispositius','notes','multimedia','mapa']},
    {id:'personal',entrades:['disseny','wikidepoble']}],ocultes:[]}});
  expect(JSON.stringify(mode)).toBe(before);
});
test('legacy canonical: four retired principals become the approved four, notes remains in sistema',()=>{
  const mode=legacy();mode.principals=['roadmap','ia','projecte','constitucio'];mode.grups=[{id:'sistema',entrades:
    ['notes','calendari','xat','mur','mercat','pobles','dispositius','disseny','wikidepoble','multimedia']}];
  const result=lligCanonic({versio:7,mode}).mode;
  expect(result.principals).toEqual(['xat','mur','mercat','pobles']);
  expect(result.grups[0].entrades).toEqual(['notes','calendari','mapa','dispositius','disseny','wikidepoble','multimedia']);
});
test('legacy/current mixed personal modes preserve mode order and active id',()=>{
  const modern={...current(),id:'modern',nom:'Modern'};
  const result=lligPersonal({versio:3,estat:{modes:[personal(),modern],actiuId:'modern'}});
  expect(result.estat.modes.map(v=>v.id)).toEqual(['fixture-personal','modern']);
  expect(result.estat.actiuId).toBe('modern');expect(result.estat.modes[1]).toEqual(modern);
});
test('migration does not repair malformed canonical inputs or relax write ACK rows',()=>{
  const three=legacy();three.grups[0].entrades.push(three.principals.pop());invalid(()=>lligCanonic({versio:0,mode:three}));
  const notesOutside=legacy();notesOutside.principals[0]='notes';notesOutside.grups[0].entrades[0]='xat';
  invalid(()=>lligCanonic({versio:7,mode:notesOutside}));
  invalid(()=>normalitzaCanonicModesMenu({versio:8,mode:legacy()}));
  invalid(()=>normalitzaPersonalModesMenu({versio:4,estat:{modes:[personal()],actiuId:'fixture-personal'}}));
});
test('legacy read then current11 write keeps CAS versions and sends only the strict new partition',async()=>{
  const dto={canonic:{versio:7,mode:legacy()},personal:{versio:3,estat:{modes:[personal()],actiuId:'fixture-personal'}}};
  const calls=[];
  const adapter=creaAdaptadorModesMenuControl({capturaSessio:()=>()=>{},getContext:()=>({userId:'fixture-u',tenantId:'fixture-town',endpoint:'https://fixture.invalid',mode:'remote',config:{}}),rpc:async(name,body)=>{
    calls.push({name,body});if(name==='menu_control_read')return structuredClone(dto);
    if(name==='menu_control_save_canonical')return {versio:8,mode:body.p_mode};
    if(name==='menu_control_save_personal')return {versio:4,estat:body.p_state};
    throw Error('unexpected RPC');
  }});
  try {
    const read=await adapter.lligModesMenuControl();
    expect((await adapter.desaModeMenuControl(read.canonic.mode,7)).versio).toBe(8);
    expect((await adapter.desaModesMenuControlUsuari(read.personal.estat,3)).versio).toBe(4);
    expect(calls.map(c=>c.name)).toEqual(['menu_control_read','menu_control_save_canonical','menu_control_save_personal']);
    expect(calls[1].body.p_expected_version).toBe(7);expect(calls[2].body.p_expected_version).toBe(3);
    expect(calls[1].body.p_mode).toEqual(current());
    expect(calls[2].body.p_state.modes[0].grups[0].entrades).toContain('mapa');
    expect(JSON.stringify(calls.slice(1))).not.toMatch(/projecte|constitucio|roadmap|"ia"/);
  } finally {adapter.destroy();}
});
