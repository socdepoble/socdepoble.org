// SPDX-FileCopyrightText: 2026 Sóc de Poble / Associació Cultural El Rentonar
// SPDX-License-Identifier: AGPL-3.0-or-later
// @vitest-environment node
import { test } from 'vitest';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { normalitzaModeMenuControl, normalitzaEstatModesMenuControl, resolModeActiuMenu } from './modesMenuControl.js';
import { MODE_SOC_DE_POBLE, ENTRADES_MENU_CONTROL } from './modesMenuControlLectura.js';
import { creaAdaptadorModesMenuControl, oblidaModesMenuEnEixir } from './modesMenuControlAdaptador.js';
import { eixDeLaSessio } from './autodesament/sessio.js';
const canonical = () => structuredClone(MODE_SOC_DE_POBLE);
const custom = (id='personal-one') => ({...canonical(),id,nom:'My mode'});
const state = (id='personal-one') => ({modes:[custom(id)],actiuId:id});
const remoteDto = () => ({canonic:{versio:1,mode:canonical()},personal:{versio:1,estat:state()}});
const context = () => ({tenantId:'town-A',endpoint:'https://fixture.invalid',mode:'local',userId:'A',config:{}});
const errorCode = code => error => error.code === code;
const deferred = () => {let resolve;const promise=new Promise(r=>{resolve=r;});return{promise,resolve};};
function adapter(t,options={}) {
 const live=context();let generation=0;
 const api=creaAdaptadorModesMenuControl({getContext:()=>({...live}),capturaSessio(){const captured=generation;return()=>{if(captured!==generation)throw new DOMException('Session generation changed','AbortError');};},...options});
 t.onTestFinished(()=>api.destroy());return{api,live,reenter(){generation++;}};
}

test('peer: closed partition, authority fields, getters and prototype pollution are rejected',()=>{
 for(const id of ENTRADES_MENU_CONTROL){const input=custom();input.grups[0].entrades=input.grups[0].entrades.filter(x=>x!==id);input.principals=input.principals.filter(x=>x!==id);assert.throws(()=>normalitzaModeMenuControl(input),errorCode('MODES_MENU_ESQUEMA'));}
 for(const extra of [{user_id:'B'},{isSuperadmin:true},{__proto__:null,tenantId:'other'}])assert.throws(()=>normalitzaModeMenuControl({...custom(),...extra}));
 const poisoned=JSON.parse(JSON.stringify(custom()).replace('"id":','"__proto__":{"admin":true},"id":'));assert.throws(()=>normalitzaModeMenuControl(poisoned));
 let reads=0;const getter=custom();Object.defineProperty(getter,'nom',{enumerable:true,get(){reads++;return'Forged';}});assert.throws(()=>normalitzaModeMenuControl(getter));assert.equal(reads,0);assert.equal({}.admin,undefined);
 const tooMany=Array.from({length:13},(_,i)=>custom(`mode-${i}`));assert.throws(()=>normalitzaEstatModesMenuControl({modes:tooMany,actiuId:null}));
 const duplicate=custom();duplicate.ocultes=['xat'];assert.throws(()=>normalitzaModeMenuControl(duplicate));
});

test('peer: default local adapter denies canonical writes despite caller JSON privilege hints',async t=>{
 const {api}=adapter(t);
 await assert.rejects(api.desaModeMenuControl(canonical(),0,{isSuperadmin:true,role:'superadmin'}),errorCode('MODES_MENU_SENSE_PERMIS'));
 assert.equal((await api.lligModesMenuControl()).canonic.versio,0);
});

test('peer: names reject lone surrogates that PostgreSQL JSON cannot persist and keep valid astral pairs',()=>{
 for(const nom of ['Mode\ud800','Mode\udc00','A\ud800B'])assert.throws(()=>normalitzaModeMenuControl({...custom(),nom}),errorCode('MODES_MENU_ESQUEMA'));
 assert.equal(normalitzaModeMenuControl({...custom(),nom:'Mode 🙂'}).nom,'Mode 🙂');
});

test('peer: competing local personal CAS and canonical CAS each commit one winner',async t=>{
 const gate=deferred();const{api}=adapter(t);
 const personal=await Promise.allSettled([api.desaModesMenuControlUsuari(state('one'),0),api.desaModesMenuControlUsuari(state('two'),0)]);
 assert.equal(personal.filter(r=>r.status==='fulfilled').length,1);assert.equal(personal.find(r=>r.status==='rejected').reason.code,'MODES_MENU_CONFLICTE');
 const authorized=adapter(t,{autoritzaCanonic:()=>gate.promise}).api;
 const a=authorized.desaModeMenuControl(canonical(),0),b=authorized.desaModeMenuControl(canonical(),0);gate.resolve(true);
 const canonic=await Promise.allSettled([a,b]);assert.equal(canonic.filter(r=>r.status==='fulfilled').length,1);assert.equal(canonic.find(r=>r.status==='rejected').reason.code,'MODES_MENU_CONFLICTE');
});

test('peer: one-click reset follows latest canonical order and preserves personal modes',async t=>{
 const{api}=adapter(t,{autoritzaCanonic:async()=>true});await api.desaModesMenuControlUsuari(state(),0);
 const latest=canonical();latest.principals=['mur','xat','mercat','pobles'];await api.desaModeMenuControl(latest,0);
 assert.equal(resolModeActiuMenu(await api.lligModesMenuControl()).id,'personal-one');
 await api.restauraModeMenuControl(1);const dto=await api.lligModesMenuControl();assert.equal(dto.personal.estat.actiuId,null);assert.equal(dto.personal.estat.modes.length,1);assert.deepEqual(resolModeActiuMenu(dto).principals,latest.principals);
});

test('peer: user, backend and tenant caches isolate local personal state',async t=>{
 const{api,live}=adapter(t);await api.desaModesMenuControlUsuari(state(),0);
 for(const[key,value]of[['userId','B'],['tenantId','town-B'],['endpoint','https://other.invalid']]){const before=live[key];live[key]=value;assert.equal((await api.lligModesMenuControl()).personal.versio,0);live[key]=before;}
 assert.equal((await api.lligModesMenuControl()).personal.versio,1);oblidaModesMenuEnEixir('B');assert.equal((await api.lligModesMenuControl()).personal.versio,1);
 oblidaModesMenuEnEixir('A');assert.equal((await api.lligModesMenuControl()).personal.versio,0);
});

test('peer: same-user reentry, abort signal and purge invalidate in-flight remote replies',async t=>{
 for(const action of ['reenter','signal','purge']){
  const gate=deferred();const fixture=adapter(t,{rpc:()=>gate.promise});fixture.live.mode='remote';const control=new AbortController();
  const pending=fixture.api.lligModesMenuControl({signal:control.signal});
  if(action==='reenter')fixture.reenter();else if(action==='signal')control.abort();else oblidaModesMenuEnEixir('A');
  gate.resolve(remoteDto());await assert.rejects(pending,error=>error.name==='AbortError');
 }
});

test('peer: mutable context user switch cannot deliver the previous user DTO',async t=>{
 const live=context();live.mode='remote';const gate=deferred();const{api}=adapter(t,{getContext:()=>live,capturaSessio:()=>()=>{},rpc:()=>gate.promise});
 const pending=api.lligModesMenuControl();live.userId='B';gate.resolve(remoteDto());await assert.rejects(pending,error=>error.name==='AbortError');
});

test('peer: replacing config.signal cannot detach cancellation captured at invocation',async t=>{
 const gate=deferred();let observedSignal;const{api,live}=adapter(t,{rpc(_name,_body,_config,options){observedSignal=options.signal;return gate.promise;}});live.mode='remote';
 const old=new AbortController(),replacement=new AbortController(),config={signal:old.signal};const pending=api.lligModesMenuControl(config);
 config.signal=replacement.signal;old.abort();gate.resolve(remoteDto());
 assert.equal(observedSignal,old.signal);await assert.rejects(pending,error=>error.name==='AbortError');
});

test('peer: logout purge rejects an authorized canonical write still waiting for authority',async t=>{
 const gate=deferred();const{api}=adapter(t,{autoritzaCanonic:()=>gate.promise});
 const pending=api.desaModeMenuControl(canonical(),0);oblidaModesMenuEnEixir('A');gate.resolve(true);
 await assert.rejects(pending,error=>error.name==='AbortError');assert.equal((await api.lligModesMenuControl()).canonic.versio,0);
});

test('peer: remote personal save cannot acknowledge to another user after a mutable-context switch',async t=>{
 const live=context();live.mode='remote';const gate=deferred();let request;
 const{api}=adapter(t,{getContext:()=>live,capturaSessio:()=>()=>{},rpc(name,body){request={name,body};return gate.promise;}});
 const pending=api.desaModesMenuControlUsuari(state(),0);assert.equal(request.name,'menu_control_save_personal');assert.deepEqual(Object.keys(request.body).sort(),['p_expected_version','p_state','p_tenant_id']);
 live.userId='B';gate.resolve({versio:1,estat:state()});await assert.rejects(pending,error=>error.name==='AbortError');
});

test('peer: closing the adapter rejects a late remote reset reply',async t=>{
 const gate=deferred();const{api,live}=adapter(t,{rpc:()=>gate.promise});live.mode='remote';const pending=api.restauraModeMenuControl(0);
 api.destroy();gate.resolve({versio:1,estat:{modes:[custom()],actiuId:null}});await assert.rejects(pending,error=>error.name==='AbortError');
});

test('peer: one remote reset returns the current canonical and preserved personal modes atomically',async t=>{
 const calls=[],latest=canonical();latest.principals=['mur','xat','mercat','pobles'];
 const result={canonic:{versio:9,mode:latest},personal:{versio:4,estat:{modes:[custom()],actiuId:null}}};
 const{api,live}=adapter(t,{rpc(name,body){calls.push({name,body});return result;}});live.mode='remote';
 const reset=await api.restauraModeMenuControl(3);
 assert.deepEqual(reset,result);assert.deepEqual(resolModeActiuMenu(reset).principals,latest.principals);assert.equal(reset.personal.estat.modes.length,1);
 assert.deepEqual(calls,[{name:'menu_control_reset',body:{p_tenant_id:'town-A',p_expected_version:3}}]);
});

test('peer: an older read completing after a newer read cannot move cached versions backwards',async t=>{
 const first=deferred(),second=deferred();let requests=0;const{api,live}=adapter(t,{rpc:()=>++requests===1?first.promise:second.promise});live.mode='remote';
 const old=api.lligModesMenuControl(),fresh=api.lligModesMenuControl();const newer=remoteDto();newer.canonic.versio=3;newer.personal.versio=3;
 second.resolve(newer);assert.equal((await fresh).personal.versio,3);first.resolve(remoteDto());
 await assert.rejects(old,errorCode('MODES_MENU_CONFLICTE'));
});

test('peer: a delayed older write ACK is rejected after a newer write ACK',async t=>{
 const first=deferred(),second=deferred();let requests=0;const{api,live}=adapter(t,{rpc:()=>++requests===1?first.promise:second.promise});live.mode='remote';
 const old=api.desaModesMenuControlUsuari(state('old'),0),fresh=api.desaModesMenuControlUsuari(state('new'),1);
 second.resolve({versio:2,estat:state('new')});assert.equal((await fresh).versio,2);first.resolve({versio:1,estat:state('old')});
 await assert.rejects(old,errorCode('MODES_MENU_CONFLICTE'));
});

test('peer: wrong version, wrong write content and non-reset personal ACKs are rejected',async t=>{
 for(const scenario of ['version','content','reset']){
  const result=scenario==='version'?{versio:0,mode:canonical()}:scenario==='content'?{versio:1,estat:state('other')}:{canonic:{versio:1,mode:canonical()},personal:{versio:1,estat:state()}};
  const{api,live}=adapter(t,{rpc:()=>result});live.mode='remote';
  const pending=scenario==='version'?api.desaModeMenuControl(canonical(),0):scenario==='content'?api.desaModesMenuControlUsuari(state('requested'),0):api.restauraModeMenuControl(0);
  await assert.rejects(pending,errorCode('MODES_MENU_ACK'));
 }
});

test('peer: actual logout axis invokes injected purge only after successful close',async t=>{
 const{api}=adapter(t);await api.desaModesMenuControlUsuari(state(),0);
 await assert.rejects(eixDeLaSessio({config:{},usuariId:'A',tanca:async()=>{throw new Error('Provider refused logout');},despresDeTancar:[oblidaModesMenuEnEixir]}),/Provider refused/);
 assert.equal((await api.lligModesMenuControl()).personal.versio,1);
 assert.equal(await eixDeLaSessio({config:{},usuariId:'A',tanca:async()=>'closed',despresDeTancar:[oblidaModesMenuEnEixir]}),'closed');
 assert.equal((await api.lligModesMenuControl()).personal.versio,0);
});

test('peer: reader stays below 1.5 KiB without importing writer, adapter or provider',()=>{
 const file=new URL('./modesMenuControlLectura.js',import.meta.url);const bytes=fs.readFileSync(file);assert.ok(bytes.length<=1536,`${bytes.length} bytes`);assert.doesNotMatch(bytes.toString(),/^\s*import\s/mu);
});
