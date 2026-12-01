import {cleanup,fireEvent,render,screen,within} from '@testing-library/react';
import {afterEach,expect,test,vi} from 'vitest';
import {MemoryRouter} from '../../app/contexts/RouterContext.jsx';
import {mapejaFil,filsEquivalents,contactesFrequents} from './missatges.js';
import {identitatsDeLaFila,unaFilaPerPersona} from './unaFilaPerPersona.js';
import FilaConversa,{etiquetaDeTipus} from './components/FilaConversa.jsx';
import CapcaleraConversa from './components/CapcaleraConversa.jsx';
vi.mock('../../app/contexts/CoreContentContext',()=>({useCoreContent:()=>({towns:[]})}));
afterEach(cleanup);
const t=(_,fallback)=>fallback;
const fil=(id,entity=false,nom='El Rentonar')=>mapejaFil({id,tipus:'directe',altres:[{id:'anna',nom:'Anna',tipus:'persona'}],altresNoms:['Anna'],comEntitat:entity,entitatId:entity?'org-rentonar':null,entitatNom:entity?nom:null,ultimText:'Hola',ultimSeq:1,llegitFinsSeq:1,ultimAl:entity?'2026-12-01T10:00:00Z':'2026-12-01T09:00:00Z'});
test('D12 sense nom d’entitat manté dues identitats i el representant Personal',()=>{
 const personal=fil('p'),entitat=fil('e',true,null);
 const [row]=unaFilaPerPersona([entitat,personal].map(f=>({tipus:'fil',clau:f.id,fil:f})));
 expect(row.canals.map(f=>f.id)).toEqual(['e','p']);expect(row.fil.id).toBe('p');
 expect(identitatsDeLaFila(row.canals).map(i=>[i.tipus,i.fil.id])).toEqual([['personal','p'],['entitat','e']]);
 expect(contactesFrequents([entitat,personal])[0].fil_id).toBe('p');
});
test('D12 rename conserva clau per ID i el polling detecta canvi de nom/actor',()=>{
 const e=fil('e',true,'Abans'),p=fil('p'),renamed={...e,entitatNom:'Després'};
 const before=identitatsDeLaFila([e,p]).find(i=>i.tipus==='entitat');
 const after=identitatsDeLaFila([renamed,p]).find(i=>i.tipus==='entitat');
 expect(before.clau).toBe(after.clau);expect(after.nom).toBe('Després');
 expect(filsEquivalents([e,p],[renamed,p])).toBe(false);
 expect(filsEquivalents([e],[{...e,comEntitat:false}])).toBe(false);
 expect(filsEquivalents([e],[{...e,entitatId:'org-altra'}])).toBe(false);
 expect(filsEquivalents([e,p],[{...e},{...p}])).toBe(true);
});
test('D12 noms iguals sense ID no fusionen dos canals d’entitat desconeguts',()=>{
 const p=fil('p'),a={...fil('a',true,'Mateix'),entitatId:null},b={...fil('b',true,'Mateix'),entitatId:null};
 const identities=identitatsDeLaFila([a,b,p]);
 expect(identities).toHaveLength(3);expect(new Set(identities.map(i=>i.clau)).size).toBe(3);
 expect(identities.filter(i=>i.tipus==='entitat').map(i=>i.fil.id).sort()).toEqual(['a','b']);
});
test('D12 fila i selector identifiquen entitat sense nom; prémer Personal no envia al canal corporatiu',()=>{
 const p=fil('p'),e=fil('e',true,null),select=vi.fn();
 const {container}=render(<MemoryRouter><FilaConversa fil={p} canals={[e,p]} onSelect={vi.fn()} t={t}/><CapcaleraConversa fil={e} canals={[e,p]} onTriaCanal={select} onTorna={vi.fn()} onSeleccionar={vi.fn()} t={t}/></MemoryRouter>);
 expect(etiquetaDeTipus(e,t)).toBe('Canal de Entitat');
 const labels=[...container.querySelectorAll('.sdp-xat-fila__entitat')].map(n=>n.textContent);
 expect(labels).toEqual(['Personal','Entitat']);
 expect(container.querySelector('.sdp-xat-fila__entitat:last-child svg.lucide-building-2')).not.toBeNull();
 const group=screen.getByRole('group',{name:'Escrius com a'});
 expect(within(group).getByRole('button',{name:'Entitat'}).getAttribute('aria-pressed')).toBe('true');
 fireEvent.click(within(group).getByRole('button',{name:'Personal'}));expect(select).toHaveBeenLastCalledWith('p');
});
