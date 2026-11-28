/* v1.2.28 · C3 + CX-2 · Proves del pont de Codex (bridge/useDirectoriGent.cx28bridge.test.js del kit
   kit_cx28_2_model_b_i_colleccions), adoptades amb la diferència deliberada de l'arbitratge de l'integrador: un error
   de persones es propaga des del port però va a `errorPersones` (les entitats continuen, `estat` no és 'error'). */
import { act, cleanup, renderHook, waitFor } from '@testing-library/react';
import {afterEach,beforeEach,expect,test,vi} from 'vitest';
const m=vi.hoisted(()=>({people:vi.fn(),orgs:vi.fn(),caps:new Set(),config:Object.freeze({backendId:'synthetic'})}));
vi.mock('../../data/backendPort.js',()=>({listPublicProfiles:m.people,listPublicOrganizations:m.orgs,teCapacitat:cap=>m.caps.has(cap)}));
vi.mock('../pobles/useEntitatsDelPoble.js',()=>({useConfigDeLApp:()=>m.config,abastDe:()=> 'synthetic-stable'}));
import {useDirectoriGent} from './useDirectoriGent.js';
import {entradaDePersona} from './directoriGentModel.js';
import {paginaPerfilsDeFiles,capturaConsultaPerfilsPublics} from '../../data/perfilsPublics.js';
const A='11111111-1111-4111-8111-111111111111',B='22222222-2222-4222-8222-222222222222';
const row=(id,username)=>({id,username,full_name:'Nom del poble',avatar_url:'/a.webp',town_name:'Agres',lema:'Lema',bio:'Bio',icon:null,created_at:'2026-11-01T00:00:00Z'});
const empty={elements:[],complete:true,nextCursor:null};
const first=()=>paginaPerfilsDeFiles([row(A,'alicia'),row(B,'berta')],capturaConsultaPerfilsPublics({limit:1,cerca:'Agres'}));
beforeEach(()=>{m.caps=new Set(['perfilsPublics','directoriEntitats']);m.people.mockReset();m.orgs.mockReset();m.orgs.mockResolvedValue([]);m.people.mockResolvedValue(empty);});
afterEach(()=>cleanup());
test('C3 consumix elements neutrals i nextCursor; cerca i capacitat són CX2',async()=>{
 m.people.mockResolvedValueOnce(first());
 const h=renderHook(()=>useDirectoriGent({consulta:'Agres'}));await waitFor(()=>expect(h.result.current.estat).toBe('ready'));
 expect(m.people.mock.calls[0][0]).toMatchObject({cerca:'Agres',limit:24});expect(m.people.mock.calls[0][0]).not.toHaveProperty('consulta');
 expect(h.result.current.persones[0]).toMatchObject({nom:'Nom del poble',usuari:'alicia'});expect(h.result.current.hiHaMesPersones).toBe(true);
 const entry=entradaDePersona(h.result.current.persones[0]);expect(entry).toMatchObject({id:A,nom:'Nom del poble',poble:'Agres',avatar:'/a.webp',fila:{created_at:'2026-11-01T00:00:00Z'}});
});
test('pàgina següent conserva cursor opac i talla només amb nextCursor null',async()=>{
 const p=first();m.people.mockResolvedValueOnce(p).mockResolvedValueOnce(paginaPerfilsDeFiles([row(B,'berta')],capturaConsultaPerfilsPublics({cursor:p.nextCursor,cerca:'Agres'})));
 const h=renderHook(()=>useDirectoriGent({consulta:'Agres'}));await waitFor(()=>expect(h.result.current.hiHaMesPersones).toBe(true));
 await act(async()=>h.result.current.carregaMesPersones());
 expect(m.people.mock.calls[1][0]).toMatchObject({cerca:'Agres',cursor:p.nextCursor,limit:24});expect(h.result.current.persones.map(p=>p.id)).toEqual([A,B]);expect(h.result.current.hiHaMesPersones).toBe(false);
});
test('error de persones oferix reintent i conserva causa, sense tombar les entitats',async()=>{
 const cause=Object.assign(new Error('RPC denied'),{status:403});m.people.mockRejectedValue(cause);m.orgs.mockResolvedValue([{id:'forn',name:'Forn'}]);
 const h=renderHook(()=>useDirectoriGent());await waitFor(()=>expect(h.result.current.errorPersones).toBe(cause));
 expect(h.result.current.estat).toBe('ready');expect(h.result.current.error).toBeNull();expect(h.result.current.entitats).toHaveLength(1);
 m.people.mockResolvedValue(empty);act(()=>h.result.current.refresh());await waitFor(()=>expect(h.result.current.errorPersones).toBeNull());
});
test('error en mostrar més no es disfressa de final de llista',async()=>{
 const cause=new Error('offline');m.people.mockResolvedValueOnce(first()).mockRejectedValueOnce(cause);
 const h=renderHook(()=>useDirectoriGent({consulta:'Agres'}));await waitFor(()=>expect(h.result.current.hiHaMesPersones).toBe(true));
 await act(async()=>h.result.current.carregaMesPersones());expect(h.result.current.errorPersones).toBe(cause);expect(h.result.current.estat).toBe('ready');expect(h.result.current.hiHaMesPersones).toBe(true);expect(h.result.current.persones).toHaveLength(1);
});
test('sense capacitat opcional, cap RPC ni humans inventats',async()=>{
 m.caps=new Set(['directoriEntitats']);const h=renderHook(()=>useDirectoriGent());await waitFor(()=>expect(h.result.current.estat).toBe('ready'));
 expect(h.result.current.persones).toEqual([]);expect(h.result.current.tePersones).toBe(false);expect(m.people).not.toHaveBeenCalled();
});
test('cancel·lació de desmuntatge arriba al port',async()=>{
 m.people.mockImplementation(()=>new Promise(()=>{}));const h=renderHook(()=>useDirectoriGent());await waitFor(()=>expect(m.people).toHaveBeenCalledOnce());
 const signal=m.people.mock.calls[0][0].signal;h.unmount();expect(signal.aborted).toBe(true);
});
test('array cru vell rebutjat, sense retornar directori buit fals',async()=>{
 m.people.mockResolvedValue([row(A,'alicia')]);const h=renderHook(()=>useDirectoriGent());await waitFor(()=>expect(h.result.current.errorPersones).toMatchObject({code:'DIRECTORI_INVALID'}));expect(h.result.current.persones).toEqual([]);
});
test('model C3 consumix DTO neutral; ja no accepta full_name cru',()=>{
 expect(entradaDePersona(row(A,'alicia'))).toBeNull();expect(entradaDePersona(first().elements[0])).toMatchObject({nom:'Nom del poble',id:A});
});
test('una fallada de les organitzacions és estat error, i les persones es conserven',async()=>{
 const cause=Object.assign(new Error('500'),{status:500});m.orgs.mockRejectedValue(cause);m.people.mockResolvedValueOnce(first());
 const h=renderHook(()=>useDirectoriGent({consulta:'Agres'}));await waitFor(()=>expect(h.result.current.estat).toBe('error'));
 expect(h.result.current.error).toBe(cause);expect(h.result.current.errorPersones).toBeNull();expect(h.result.current.persones).toHaveLength(1);
});
