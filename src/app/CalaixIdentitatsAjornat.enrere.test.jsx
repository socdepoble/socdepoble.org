import React from 'react';
import {writeFileSync} from 'node:fs';
import {act,cleanup,fireEvent,render,screen,waitFor} from '@testing-library/react';
import {afterEach,expect,test,vi} from 'vitest';
const m=vi.hoisted(()=>{let resolve;const promise=new Promise(r=>{resolve=r;});return {promise,resolve,started:false,loaded:false};});
vi.mock('../components/universal/identitat/CalaixIdentitats.jsx',async original=>{m.started=true;await m.promise;const real=await original();m.loaded=true;return real;});
vi.mock('./contexts/SessionContext',()=>({useSessioOpcional:()=>({currentUser:{id:'u-1'},estat:'dins',preparaEixida:async()=>[],logout:async()=>{}})}));
vi.mock('./contexts/IdentitatContext.jsx',()=>({useIdentitatOpcional:()=>({actor:{tipus:'persona',id:'u-1',nom:'Pepa'},identitats:[{tipus:'persona',id:'u-1',nom:'Pepa',activa:true},{tipus:'entitat',id:'o-1',nom:'Forn',rol:'owner'}],setActor:()=>true})}));
vi.mock('../hooks/useResolvedAsset.js',()=>({useResolvedAsset:()=>''}));
import {useIdentitatDeLaBarra} from '../components/universal/identitat/useIdentitatDeLaBarra.js';
import {BotoIdentitatActiva} from '../components/universal/identitat/BotoIdentitatActiva.jsx';
import {MemoryRouter,useRouter} from './contexts/RouterContext.jsx';
import Calaix from './CalaixIdentitatsAjornat.jsx';
import {capesEnrereObertes,_reiniciaPilaEnrere,escoltaCapesEnrere} from '../config/pilaEnrere.js';
import {connectaEnrereNatiu} from '../natiu/enrereNatiu.js';
let router,connection;
function BarraPersistent(){const r=useRouter();router=r;const {boto,calaix}=useIdentitatDeLaBarra({onNavega:r.navigate});return <><header data-testid="persistent-bar"><BotoIdentitatActiva {...boto}/></header>{calaix?<Calaix {...calaix}/>:null}<main data-testid="route">{r.currentPath}</main><button onClick={()=>r.navigate('/notes')}>Fixture notes</button></>;}
function mount(){const calls=[],bridge={Capacitor:{nativePromise:async(_p,_m,value)=>{calls.push(value.capes);}}};connection=connectaEnrereNatiu({plataforma:'android',finestra:bridge});const view=render(<MemoryRouter rutaInicial="/mur"><BarraPersistent/></MemoryRouter>);return {...view,bridge,calls};}
const trigger=()=>screen.getByRole('button',{name:/Identitat activa:/});
afterEach(()=>{cleanup();connection?.tanca();connection=null;_reiniciaPilaEnrere();});
test('AndroidBack cancels pending identity intent before route fallback and late chunk delivery',async()=>{
 const {container,bridge,calls}=mount();fireEvent.click(screen.getByRole('button',{name:'Fixture notes'}));expect(screen.getByTestId('route').textContent).toBe('/notes');const bar=screen.getByTestId('persistent-bar'),button=trigger();button.focus();fireEvent.click(button);await waitFor(()=>expect(m.started).toBe(true));const before=capesEnrereObertes();let consumed;
 act(()=>{consumed=bridge.__sdpEnrere();if(!consumed)router.navigate(-1);});
 await act(async()=>{m.resolve();});await waitFor(()=>expect(m.loaded).toBe(true),{timeout:10000});await waitFor(()=>expect(container.querySelector('.sdp-calaix-identitats')).not.toBeNull(),{timeout:10000});
 const observed={before,consumed,route:screen.getByTestId('route').textContent,barStayedMounted:screen.getByTestId('persistent-bar')===bar,lateDialogOpen:screen.queryByRole('dialog')!==null,layersAfter:capesEnrereObertes(),triggerFocused:document.activeElement===button,nativeReported: calls};
 if(process.env.SDP_BACK_PROBE_OUTPUT)writeFileSync(process.env.SDP_BACK_PROBE_OUTPUT,JSON.stringify(observed,null,2)+'\n');
 if(observed.lateDialogOpen)fireEvent.click(screen.getByRole('button',{name:'Tancar'}));
 expect(observed.before).toBe(1);expect(observed.consumed).toBe(true);expect(observed.route).toBe('/notes');expect(observed.barStayedMounted).toBe(true);expect(observed.lateDialogOpen).toBe(false);expect(observed.layersAfter).toBe(0);expect(observed.triggerFocused).toBe(true);
});
test('already loaded path has exactly one Back layer, closes without routing and returns focus',async()=>{
 const {bridge}=mount(),counts=[],off=escoltaCapesEnrere(n=>counts.push(n));const button=trigger();button.focus();fireEvent.click(button);await screen.findByRole('dialog',{}, {timeout:10000});expect(capesEnrereObertes()).toBe(1);let consumed;act(()=>{consumed=bridge.__sdpEnrere();if(!consumed)router.navigate(-1);});expect(consumed).toBe(true);expect(screen.queryByRole('dialog')).toBeNull();expect(capesEnrereObertes()).toBe(0);expect(document.activeElement).toBe(button);expect(Math.max(...counts)).toBe(1);off();
});
