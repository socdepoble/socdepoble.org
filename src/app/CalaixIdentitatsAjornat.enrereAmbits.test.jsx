import React,{useState} from 'react';
import {act,cleanup,fireEvent,render,within,waitFor} from '@testing-library/react';
import {afterEach,beforeEach,expect,test,vi} from 'vitest';
const m=vi.hoisted(()=>{let resolve;const promise=new Promise(r=>{resolve=r;});return {promise,resolve,loaded:false};});
vi.mock('../components/universal/identitat/CalaixIdentitats.jsx',async original=>{await m.promise;const real=await original();m.loaded=true;return real;});
vi.mock('../hooks/useResolvedAsset.js',()=>({useResolvedAsset:()=>''}));
import Calaix from './CalaixIdentitatsAjornat.jsx';
import {AmbitCapesEnrere} from '../components/PedraSeca/hooks/useCapaEnrere.js';
import {capesEnrereObertes,_reiniciaPilaEnrere,escoltaCapesEnrere,obriCapaEnrere,teCapaEnrereDamunt} from '../config/pilaEnrere.js';
import {connectaEnrereNatiu} from '../natiu/enrereNatiu.js';
let bridge,connection;
beforeEach(()=>{bridge={Capacitor:{nativePromise:async()=>{}}};connection=connectaEnrereNatiu({plataforma:'android',finestra:bridge});});
afterEach(()=>{cleanup();connection.tanca();_reiniciaPilaEnrere();document.querySelectorAll('[data-pending-scope]').forEach(node=>node.remove());});
function Intent({id}){const[obert,setObert]=useState(false);return <><button onClick={()=>setObert(true)}>Obri {id}</button><button onClick={()=>setObert(false)}>Tanca {id}</button><output data-testid="intent">{String(obert)}</output><Calaix obert={obert} identitats={[]} onTria={()=>{}} onTanca={()=>setObert(false)}/></>;}
function mount(id){const host=document.createElement('soc-de-poble');host.dataset.pendingScope=id;document.body.appendChild(host);const shadow=host.attachShadow({mode:'closed'}),container=document.createElement('div');container.className='sdp-root';shadow.appendChild(container);const view=render(<AmbitCapesEnrere.Provider value={shadow}><Intent id={id}/></AmbitCapesEnrere.Provider>,{container});const query=within(container);return {...view,host,shadow,container,query,open:()=>{const button=query.getByRole('button',{name:'Obri '+id});button.focus();fireEvent.click(button);return button;},close:()=>fireEvent.click(query.getByRole('button',{name:'Tanca '+id}))};}
test('closed intent has0layers; pending open adds1 and external close removes it with empty fallback DOM',()=>{
 const a=mount('A');expect(capesEnrereObertes()).toBe(0);a.open();expect(capesEnrereObertes()).toBe(1);expect(a.container.querySelector('dialog')).toBeNull();a.close();expect(capesEnrereObertes()).toBe(0);expect(a.container.querySelector('dialog')).toBeNull();
});
test('unmounting pending owner removes its layer and native Back is no longer consumed',()=>{
 const a=mount('unmount');a.open();expect(capesEnrereObertes()).toBe(1);a.unmount();expect(capesEnrereObertes()).toBe(0);expect(bridge.__sdpEnrere()).toBe(false);
});
test('pending layers retain actual ShadowRoot scope and native LIFO; no cross-root global Escape handler',()=>{
 const a=mount('A'),b=mount('B'),under=()=>{},remove=obriCapaEnrere(under,a.shadow);
 try{b.open();expect(capesEnrereObertes()).toBe(2);expect(teCapaEnrereDamunt(under)).toBe(false);const opener=a.open();expect(capesEnrereObertes()).toBe(3);expect(teCapaEnrereDamunt(under)).toBe(true);fireEvent.keyDown(opener,{key:'Escape',bubbles:true,composed:true});expect(a.query.getByTestId('intent').textContent).toBe('true');expect(b.query.getByTestId('intent').textContent).toBe('true');act(()=>{expect(bridge.__sdpEnrere()).toBe(true);});expect(a.query.getByTestId('intent').textContent).toBe('false');expect(b.query.getByTestId('intent').textContent).toBe('true');expect(teCapaEnrereDamunt(under)).toBe(false);act(()=>{expect(bridge.__sdpEnrere()).toBe(true);});expect(b.query.getByTestId('intent').textContent).toBe('false');expect(capesEnrereObertes()).toBe(1);}finally{remove();}
});
test('late chunk respects closed/unmounted intents and handoff to loaded Dialog never has2layers',async()=>{
 const a=mount('live'),b=mount('closed'),c=mount('removed');const opener=a.open();b.open();c.open();expect(capesEnrereObertes()).toBe(3);b.close();c.unmount();expect(capesEnrereObertes()).toBe(1);opener.focus();expect(a.shadow.activeElement).toBe(opener);const counts=[],off=escoltaCapesEnrere(n=>counts.push(n));await act(async()=>{m.resolve();});await waitFor(()=>expect(m.loaded).toBe(true),{timeout:10000});await a.query.findByRole('dialog',{}, {timeout:10000});expect(b.query.queryByRole('dialog')).toBeNull();expect(capesEnrereObertes()).toBe(1);expect(Math.max(1,...counts)).toBe(1);act(()=>{expect(bridge.__sdpEnrere()).toBe(true);});expect(a.query.queryByRole('dialog')).toBeNull();expect(capesEnrereObertes()).toBe(0);expect(a.shadow.activeElement).toBe(opener);off();
});
