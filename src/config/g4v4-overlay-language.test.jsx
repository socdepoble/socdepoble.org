import React from 'react';
import { cleanup, render } from '@testing-library/react';
import {afterEach,beforeEach,test,expect,vi} from 'vitest';
const mocks=vi.hoisted(()=>({language:'ca',overlay:null,card:null,page:null}));
vi.mock('../app/contexts/UIContext',async orig=>({ ...await orig(),useUIActions:()=>({language:mocks.language,t:(_,f)=>f}),useUIActionsOpcional:()=>({language:mocks.language,t:(_,f)=>f}),useUIStateOpcional:()=>null }));
vi.mock('../app/contexts/CoreContentContext',async orig=>({...await orig(),useCoreContent:()=>({towns:[],sortedTowns:[],agents:[],status:'ready'})}));
vi.mock('../app/contexts/RouterContext',async orig=>({...await orig(),useNavigate:()=>vi.fn()}));
vi.mock('../hooks/useSEO',()=>({useSEO:()=>{}}));
vi.mock('../sections/taxonomia/useTaxonomiaPaginaOverlay.js',async orig=>({...await orig(),useTaxonomiaPaginaOverlay:()=>mocks.overlay}));
vi.mock('../components/PedraSeca',async orig=>({...await orig(),UniversalCard:props=>{mocks.card=props;return <article data-prova-card/>}}));
vi.mock('../components/universal/UniversalPage',()=>({UniversalPage:({children,...props})=>{mocks.page=props;return <main>{children}</main>}}));
import {TargetaDelMur} from '../sections/mur/TargetaDelMur.jsx';
import TextSection from '../sections/text/TextSection.jsx';
import {PAGE_COPY} from '../sections/text/pageContent.js';
import {targetesDeSistema} from '../sections/mur/targetesMur.js';
import {rutaDePindola} from '../components/PedraSeca/organismes/rutaDePindola.js';
// Both UniversalCard::Etiqueta and PageFrame consume rutaDePindola; an omitted href is a canonical fallback, not a divergent link.
const clean=labels=>labels.map(l=>({text:l.text,className:l.className,href:rutaDePindola(l)||null,lang:l.lang||'ca'}));
beforeEach(()=>{mocks.language='ca';mocks.overlay=null;mocks.card=null;mocks.page=null});afterEach(cleanup);
for(const key of ['projecte','constitucio','roadmap'])for(const language of ['ca','es','en','eu','gl'])for(const overlay of [true])test(`paritat render ${key}/${language}/overlay=${overlay}`,()=>{
 mocks.language=language;
 if(overlay)mocks.overlay={categoriesSistema:['Sistema','Mur'],categoriesTematiques:['💻 TIC'],etiquetes:['Documentació','Etiqueta independent'],versio:1};
 const item=targetesDeSistema(PAGE_COPY,{nativa:false,language}).find(c=>c.id===key);
 expect(item).toBeTruthy();
 render(<><TargetaDelMur item={item}/><TextSection page={PAGE_COPY[key]} pageKey={key} amagaCos/></>);
 expect(clean(mocks.card.labels)).toEqual(clean(mocks.page.labels));
});
test('canviar l’overlay controlat actualitza les dos projeccions muntades',()=>{
 const item=targetesDeSistema(PAGE_COPY,{nativa:false,language:'ca'}).find(c=>c.id==='projecte');
 const view=render(<><TargetaDelMur item={item}/><TextSection page={PAGE_COPY.projecte} pageKey='projecte' amagaCos/></>);
 mocks.overlay={categoriesSistema:['Sistema','Mur'],categoriesTematiques:['💻 TIC'],etiquetes:['Documentació','Etiqueta independent'],versio:2};
 view.rerender(<><TargetaDelMur item={item}/><TextSection page={PAGE_COPY.projecte} pageKey='projecte' amagaCos/></>);
 expect(mocks.card.labels.some(l=>l.text==='Etiqueta independent')).toBe(true);
 expect(clean(mocks.card.labels)).toEqual(clean(mocks.page.labels));
});
