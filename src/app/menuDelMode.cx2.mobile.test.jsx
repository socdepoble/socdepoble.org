import React from 'react';
import {act,cleanup,render,screen} from '@testing-library/react';
import {afterEach,beforeEach,expect,test,vi} from 'vitest';
const m=vi.hoisted(()=>({cap:true,read:null,calls:[]}));
vi.mock('../data/backendPort.js',()=>({teCapacitat:()=>m.cap,lligModesMenuControl:config=>{m.calls.push({...config});return m.read(config);}}));
import {FASE,estatArrencada} from '../hostEstatIntern.js';
import {ENTRADES_MENU_CONTROL,MODE_SOC_DE_POBLE} from '../data/modesMenuControlLectura.js';
import {normalitzaRespostaModesMenu} from '../data/modesMenuControl.js';
import {sincronitza,reiniciaMenuControlPerAProves} from './menuDelMode.js';
import {menuControlActiu,useSeccionsDelMenuActiu} from './menuControlActiu.js';
import {particioBarraMobil} from './barraMobil.js';

const A='aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa',B='bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb';
const config=id=>({backendUrl:'https://fixture.invalid/api/'+id,tenantId:id,dataMode:'remote'});
function dto(tenant){const principals=tenant===A?['notes','xat','mercat','mur','calendari','pobles']:['mapa','mur','pobles','xat','notes','mercat'];
 const mode={id:tenant===A?'town-a':'town-b',nom:'Tenant fixture',principals,grups:[{id:'sistema',entrades:ENTRADES_MENU_CONTROL.filter(id=>!principals.includes(id))}],ocultes:[]};
 return normalitzaRespostaModesMenu({canonic:{versio:1,mode:MODE_SOC_DE_POBLE},personal:{versio:1,estat:{modes:[mode],actiuId:mode.id}}});}
const reserve=[ENTRADES_MENU_CONTROL.slice(0,4).map(id=>({id})),ENTRADES_MENU_CONTROL.slice(4).map(id=>({id}))];
function Consumers(){const [principals,system]=useSeccionsDelMenuActiu(reserve),{davant,darrere}=particioBarraMobil(principals);
 return <><nav aria-label="lateral">{[...principals,...system].map(s=><span key={s.id}>{s.id+' '}</span>)}</nav><nav aria-label="mobile">{[...davant,...darrere].map(s=><span key={s.id}>{s.id+' '}</span>)}</nav></>;}
beforeEach(()=>{estatArrencada.fase=FASE.SEGELLAT;m.cap=true;m.calls=[];m.read=async cfg=>dto(cfg.tenantId);reiniciaMenuControlPerAProves();});
afterEach(()=>{cleanup();reiniciaMenuControlPerAProves();});

test('CX2-SCOPE: deferred port read and cache retain invocation tenant despite caller mutation',async()=>{
 render(<Consumers/>);const mutable=config(A);let pending;act(()=>{pending=sincronitza('actor-one',mutable);});Object.assign(mutable,config(B));await act(async()=>pending);
 expect(m.calls[0].tenantId).toBe(A);expect(m.calls[0].backendUrl).toBe(config(A).backendUrl);
 expect(screen.getByRole('navigation',{name:'mobile'}).textContent.trim()).toBe('notes xat mercat mur');
 await act(async()=>sincronitza('actor-one',config(A)));expect(m.calls).toHaveLength(1);expect(menuControlActiu().principals[0]).toBe('notes');
});
test('CX2-CAP: withdrawing capability hides cached personal menu in same actor/backend scope',async()=>{
 render(<Consumers/>);await act(async()=>sincronitza('actor-one',config(A)));expect(menuControlActiu().principals[0]).toBe('notes');m.cap=false;
 await act(async()=>sincronitza('actor-one',config(A)));expect(menuControlActiu()).toBeNull();expect(screen.getByRole('navigation',{name:'mobile'}).textContent.trim()).toBe('xat mur mercat pobles');expect(m.calls).toHaveLength(1);
});
test('CX2-CAP: late valid DTO cannot publish after capability was withdrawn in flight',async()=>{
 let resolve;m.read=()=>new Promise(r=>{resolve=r;});let pending;act(()=>{pending=sincronitza('actor-one',config(A));});await act(async()=>Promise.resolve());m.cap=false;await act(async()=>{resolve(dto(A));await pending;});expect(menuControlActiu()).toBeNull();
});
test('CX2-ORDER: six principal entries preserve complete lateral order and exact first four mobile entries',async()=>{
 render(<Consumers/>);await act(async()=>sincronitza('actor-one',config(A)));expect(screen.getByRole('navigation',{name:'lateral'}).textContent.trim().split(/\s+/).slice(0,6)).toEqual(['notes','xat','mercat','mur','calendari','pobles']);expect(screen.getByRole('navigation',{name:'mobile'}).textContent.trim()).toBe('notes xat mercat mur');
 await act(async()=>sincronitza('actor-two',config(B)));expect(screen.getByRole('navigation',{name:'mobile'}).textContent.trim()).toBe('mapa mur pobles xat');
});
test('CX2-CAP: reenable after withdrawn shared read fetches fresh data and never revives old DTO',async()=>{
 let resolve;m.read=()=>new Promise(r=>{resolve=r;});let old;act(()=>{old=sincronitza('actor-one',config(A));});await act(async()=>Promise.resolve());m.cap=false;await act(async()=>sincronitza('actor-one',config(A)));m.cap=true;m.read=async()=>dto(A);await act(async()=>sincronitza('actor-one',config(A)));expect(m.calls).toHaveLength(2);await act(async()=>{resolve(dto(B));await old;});expect(menuControlActiu().principals[0]).toBe('notes');
});
test('CX2-SCOPE: invalid config supersedes a pending valid read and cannot reach transport',async()=>{
 let resolve;m.read=()=>new Promise(r=>{resolve=r;});let old;act(()=>{old=sincronitza('actor-one',config(A));});await act(async()=>Promise.resolve());await act(async()=>sincronitza('actor-one',{...config(A),backendUrl:'https://fixture.invalid/?private=1'}));await act(async()=>{resolve(dto(A));await old;});expect(m.calls).toHaveLength(1);expect(menuControlActiu()).toBeNull();
});
test('CX2-SCOPE: same backend actor A→B→A cannot inherit the other actor cached menu',async()=>{
 render(<Consumers/>);let actor=A;m.read=async()=>dto(actor);await act(async()=>sincronitza('actor-one',config(A)));actor=B;await act(async()=>sincronitza('actor-two',config(A)));expect(screen.getByRole('navigation',{name:'mobile'}).textContent.trim()).toBe('mapa mur pobles xat');actor=A;await act(async()=>sincronitza('actor-one',config(A)));expect(screen.getByRole('navigation',{name:'mobile'}).textContent.trim()).toBe('notes xat mercat mur');expect(m.calls).toHaveLength(2);
});
