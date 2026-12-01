/** Portable independent oracle. Place at src/data/taxonomia/independentR41.test.js.
 * Expectations are literal editorial fixtures, never CLASSIFICACIO or the
 * production localisation functions. No candidate source is edited by this file. */
import {describe,it,expect} from 'vitest';
import {aplicaClassificacioPaginesPubliques,etiquetesDePaginaPublica} from './classificacioPaginesPubliques.js';
import {localitzaPagina} from '../../sections/text/pageContent.r10.js';
import {PAGE_COPY} from '../../sections/text/pageContent.js';
import {targetesDeSistema} from '../../sections/mur/targetesMur.js';

const LANGUAGES=['ca','es','en','eu','gl'];
const SYSTEM=['Sistema','Sistema','System','Sistema','Sistema'];
const CATEGORIES={
 'defensa-territori':['⚖️ Defensa del Territori, Ecologia i Reivindicació','⚖️ Defensa del Territorio, Ecología y Reivindicación','⚖️ Territory, Ecology and Advocacy','⚖️ Lurraldearen Defentsa, Ekologia eta Aldarrikapena','⚖️ Defensa do Territorio, Ecoloxía e Reivindicación'],
 'recursos-locals':['🌾 Recursos Locals, Agricultura i Sobirania','🌾 Recursos Locales, Agricultura y Soberanía','🌾 Local Resources, Agriculture and Sovereignty','🌾 Tokiko Baliabideak, Nekazaritza eta Burujabetza','🌾 Recursos Locais, Agricultura e Soberanía'],
 'natura-excursions':['🌿 Natura i Patrimoni','🌿 Naturaleza y Patrimonio','🌿 Nature and Heritage','🌿 Natura eta Ondarea','🌿 Natureza e Patrimonio'],
 'patrimoni-cultura':['🎭 Cultura, Música i Llengua','🎭 Cultura, Música y Lengua','🎭 Culture, Music and Language','🎭 Kultura, Musika eta Hizkuntza','🎭 Cultura, Música e Lingua'],
 'comunitat-rural':['🤝 Món Rural','🤝 Mundo Rural','🤝 Rural Communities','🤝 Landa Mundua','🤝 Mundo Rural'],
 'tecnologia-lliure':['💻 Tecnologia i Disseny','💻 Tecnología y Diseño','💻 Technology and Design','💻 Teknologia eta Diseinua','💻 Tecnoloxía e Deseño']
};
// Frozen 49-tag specification, independent of both implementation tables.
const TAGS_49=[
 'Associacionisme','Activitats','Ajuntament de La Torre','Aplec pel Territori','Arbres Monumentals','Bioconstrucció','Brull Viu','Camí de Santiago','Cims per la llengua',
 "Coordinadora d'Estudis Eòlics del Comtat",'Desenvolupament Sostenible','Documentació','El Camí','El Carreró Centre Cultural i Tecnològic',"El Planet Centre Rural d'Experimentació",'El Rentonar','Esports','Rutes','Fadrins','Festes dels Pobles','Font Roja','Fotos','Gent que Fa Música','Gent Sostenible','Incendis','Llibres','Memfotisme','Noticies','Opinió','Patrimoni','Pla Eòlic','Plànols','Pou de neu','Projecte Sóc de Poble','Projectes','Propostes','Radar No','Rentonar Informa','Replantacions','Reunions','Sant Gregori','Serra dels Plans','Trobades','Vídeos','Pedra Seca','Herbari','Llavors','NGI Fediversity','Node 0'
];
const TAG_TRANSLATIONS={
 'Disseny':['Diseño','Design','Diseinua','Deseño'],
 'Node 0':['Nodo 0','Node 0','0 nodoa','Nodo 0'],
 'Associacionisme':['Asociacionismo','Community associations','Elkartegintza','Asociacionismo'],
 'Activitats':['Actividades','Activities','Jarduerak','Actividades'],
 'Arbres Monumentals':['Árboles Monumentales','Monumental Trees','Zuhaitz Monumentalak','Árbores Monumentais'],
 'Bioconstrucció':['Bioconstrucción','Natural Building','Bioeraikuntza','Bioconstrución'],
 'Desenvolupament Sostenible':['Desarrollo Sostenible','Sustainable Development','Garapen Jasangarria','Desenvolvemento Sostible'],
 'Documentació':['Documentación','Documentation','Dokumentazioa','Documentación'],
 'Esports':['Deportes','Sports','Kirolak','Deportes'],
 'Rutes':['Rutas','Routes','Ibilbideak','Rutas'],
 'Festes dels Pobles':['Fiestas de los Pueblos','Village Celebrations','Herrietako Jaiak','Festas das Aldeas'],
 'Fotos':['Fotos','Photos','Argazkiak','Fotos'],
 'Gent que Fa Música':['Gente que Hace Música','People Making Music','Musika Egiten Duen Jendea','Xente que Fai Música'],
 'Incendis':['Incendios','Wildfires','Suteak','Incendios'],
 'Llibres':['Libros','Books','Liburuak','Libros'],
 'Noticies':['Noticias','News','Albisteak','Novas'],
 'Opinió':['Opinión','Opinion','Iritzia','Opinión'],
 'Patrimoni':['Patrimonio','Heritage','Ondarea','Patrimonio'],
 'Plànols':['Planos','Plans','Planoak','Planos'],
 'Pou de neu':['Pozo de nieve','Snow Well','Elur-zuloa','Pozo de neve'],
 'Projectes':['Proyectos','Projects','Proiektuak','Proxectos'],
 'Propostes':['Propuestas','Proposals','Proposamenak','Propostas'],
 'Replantacions':['Replantaciones','Replanting','Birlandaketak','Replantacións'],
 'Reunions':['Reuniones','Meetings','Bilerak','Reunións'],
 'Trobades':['Encuentros','Gatherings','Topaketak','Encontros'],
 'Vídeos':['Vídeos','Videos','Bideoak','Vídeos'],
 'Pedra Seca':['Piedra Seca','Dry Stone','Harri Lehorra','Pedra Seca'],
 'Herbari':['Herbario','Herbarium','Herbarioa','Herbario'],
 'Llavors':['Semillas','Seeds','Haziak','Sementes'],
 // IDEA-369 (Llibre Mestre, línies 3913 i 3937) · #5 «Arbres» (abans Arbres Monumentals) i «Receptes», en plural.
 'Arbres':['Árboles','Trees','Zuhaitzak','Árbores'],
 'Receptes':['Recetas','Recipes','Errezetak','Receitas']
};
/* IDEA-369 · El vocabulari que pot eixir després del triatge 1–49 (Llibre Mestre, línies 3913-3939), literal i
   independent de les taules de producció: les etiquetes comunes de la xarxa, les locals de llavor i les tres en pausa
   (#1, #13 i #29). Fora: #30 Patrimoni, #34 Projecte Sóc de Poble, #48 NGI Fediversity i #33 Pou de neu (capa geogràfica). */
const TAGS_TRIATGE=[
 'Activitats','Aplecs','Arbres','Bioconstrucció','Camí de Sant Jaume','Cartografia','Conferències','Desenvolupament Sostenible','Disseny','Documentació',
 'Esports','Festes','Herbari','Idees','Incendis','Llavors','Llibres','Macroplantes','Memfotisme','Música','Node 0','Pedra Seca','Premsa','Projectes',
 'Replantacions','Reunions','Rutes','Receptes',
 'Brull Viu','Cims per la llengua','El Carreró','El Planet','Fadrins','Pla Eòlic','Radar No','Sant Gregori','Zona 14',
 'Associacionisme','El Camí','Opinió'
];
const tagText=(tag,language)=>language==='ca'?tag:TAG_TRANSLATIONS[tag]?.[LANGUAGES.indexOf(language)-1]??tag;
const categoryText=(id,language)=>CATEGORIES[id][LANGUAGES.indexOf(language)];

// Literal editorial matrix: one mandatory tag anchor per page. It detects a
// blanket category or an entry removed from both production tables.
// Arbitratge R46: 29 pàgines temàtiques amb Receptes (R14) i La IAIA Sabuda (P0-64); les 8 pàgines d'acció de
// DESTINS_CONTROL porten Sistema + el seu destí (IDEA-365 deroga P6, Llibre Mestre línia 3821).
// v1.2.26 · IDEA-369 (Llibre Mestre, línies 3913-3939) · L'àncora de cada pàgina ja és la del triatge 1–49.
const PAGES=[
 // #34 «Projecte Sóc de Poble» ix de les etiquetes (és @Sóc de Poble, línia 3924); #35 «Projectes» és global.
 ['projecte','tecnologia-lliure','Projectes'],
 ['constitucio','comunitat-rural','Associacionisme'],
 ['legal','tecnologia-lliure','Documentació'],
 ['disseny','tecnologia-lliure','Disseny'],
 ['anima','tecnologia-lliure','Node 0'],
 ['notes','tecnologia-lliure','Documentació'],
 ['versions','tecnologia-lliure','Documentació'],
 ['roadmap','tecnologia-lliure','Projectes'],
 ['notes_shared','tecnologia-lliure','Documentació'],
 ['wikidepoble','patrimoni-cultura','Documentació'],
 // #48 «NGI Fediversity» és FORA (línia 3938); #49 «Node 0» es queda (línia 3939).
 ['fedivers','tecnologia-lliure','Node 0'],
 ['consola','tecnologia-lliure','Node 0'],
 ['cervell','tecnologia-lliure','Node 0'],
 ['xat','comunitat-rural','Associacionisme'],
 ['drets-autor','patrimoni-cultura','Documentació'],
 // v1.2.24 · costura R32.75 · IDEA-340 · /page/reconeixements, «Reconeixements i fonts d'inspiració»: la Notícia #1 del Mur.
 ['reconeixements','tecnologia-lliure','Documentació'],
 ['descarregues','tecnologia-lliure','Documentació'],
 ['fediversity','tecnologia-lliure','Documentació'],
 ['node-zero','tecnologia-lliure','Node 0'],
 // #45 «Pedra Seca» és del patrimoni rural (línia 3936); #33 «Pou de neu» passa a la capa geogràfica (línia 3923).
 ['anatomia-rural','natura-excursions','Pedra Seca'],
 ['herbari','natura-excursions','Herbari'],
 ['banc-de-llavors','recursos-locals','Llavors'],
 ['rutes-de-poble','natura-excursions','Rutes'],
 ['arbres-monumentals','natura-excursions','Arbres'],
 // P0-64 · curadoria cultural; mateix vocabulari editorial de Documentació.
 ['la-iaia-sabuda','patrimoni-cultura','Documentació'],
 // Onada R14 · /page/receptes, la biblioteca dels receptaris; #30 «Patrimoni» és FORA (línia 3915) i «Receptes» la nomena (línia 3937).
 ['receptes','patrimoni-cultura','Receptes'],
 ['dispositius','tecnologia-lliure','Documentació'],
 // IDEA-287 · /page/tot-el-que-pots-fer, la guia pas a pas de les eines.
 ['tot-el-que-pots-fer','comunitat-rural','Documentació'],
 // R32.86 · IDEA-348 · /cada-cosa-al-seu-lloc, el joc públic de les 600 publicacions.
 ['cada-cosa-al-seu-lloc','tecnologia-lliure','Documentació']
];
// IDEA-365 · les huit pàgines d'acció (publicar i saber-ne més del Panell): Sistema + el seu destí, en cada llengua.
const ACTION_PAGES=['publicar_mur','publicar_mercat','publicar_calendari','publicar_mapa','vehicle_compartit','animalets','treball','habitatge'];
const LIBRARIES=new Set(['herbari','banc-de-llavors','rutes-de-poble','arbres-monumentals','receptes']);
const SYSTEM_NAMES={
 Sistema:['Sistema','Sistema','System','Sistema','Sistema'],Mur:['Mur','Muro','Wall','Horma','Muro'],Catàlegs:['Catàlegs','Catálogos','Catalogues','Katalogoak','Catálogos'],
 Mercat:['Mercat','Mercado','Market','Merkatua','Mercado'],Calendari:['Calendari','Calendario','Calendar','Egutegia','Calendario'],Mapa:['Mapa','Mapa','Map','Mapa','Mapa'],
 Transport:['Transport','Transporte','Transport','Garraioa','Transporte'],Animalets:['Animalets','Animales','Pets','Animaliak','Animaliños'],Treball:['Treball','Trabajo','Work','Lana','Traballo'],Habitatge:['Habitatge','Vivienda','Housing','Etxebizitza','Vivenda'],
 PDF:['PDF','PDF','PDF','PDF','PDF']
};
const ACTION_DESTINATIONS={publicar_mur:'Mur',publicar_mercat:'Mercat',publicar_calendari:'Calendari',publicar_mapa:'Mapa',vehicle_compartit:'Transport',animalets:'Animalets',treball:'Treball',habitatge:'Habitatge'};
const systemText=(name,language)=>SYSTEM_NAMES[name][LANGUAGES.indexOf(language)];
/* IDEA-365 (Llibre Mestre, línia 3804) · Totes les cards que es mostren al /mur porten Mur: les 16 pàgines del sistema
   que el Mur barreja i /page/fediversity, Mur darrere de Sistema. Les biblioteques, Mur + Catàlegs i FORA Sistema
   (línies 3840-3845). La resta de pàgines tècniques, que no són cap card del Mur, només Sistema (línia 3807). */
const MUR_SYSTEM_PAGES=new Set(['projecte','wikidepoble','constitucio','roadmap','anima','notes','disseny','consola','cervell','versions','legal','xat','drets-autor','reconeixements','descarregues','la-iaia-sabuda','cada-cosa-al-seu-lloc','fediversity']);
const systemsExpected=(key,language)=>MUR_SYSTEM_PAGES.has(key)?['Sistema','Mur'].map(n=>systemText(n,language)):LIBRARIES.has(key)?['Mur','Catàlegs'].map(n=>systemText(n,language)):[SYSTEM[LANGUAGES.indexOf(language)]];
// IDEA-367 (23:06, punt 3; línia 3877) · La card del llibre «Què dinem?»: Mur + Catàlegs + PDF, FORA Sistema, sense mare ni etiquetes.
const queDinemLabels=language=>{
 const variants={ca:['🌿 Natura i Patrimoni','Menjar i Beure','Receptes'],es:['🌿 Naturaleza y Patrimonio','Comida y Bebida','Recetas'],en:['🌿 Nature and Heritage','Food and Drink','Recipes'],eu:['🌿 Natura eta Ondarea','Janaria eta Edaria','Errezetak'],gl:['🌿 Natureza e Patrimonio','Comida e Bebida','Receitas']};
 const [natura,menjar,receptes]=variants[language];
 const llengua=language==='ca'?{}:{lang:language};
 return [...['Mur','Catàlegs','PDF'].map(n=>({text:systemText(n,language),className:'sdp-badge-system',...llengua})),
 {text:natura,className:'sdp-badge-category',href:'/categoria/natura-i-patrimoni',...llengua},
 {text:menjar,className:'sdp-badge-tag-system',href:'/etiqueta/menjar-i-beure',...llengua},
 {text:receptes,className:'sdp-badge-tag-system',href:'/etiqueta/receptes',...llengua}];
};
const actionLabels=(key,language)=>['Sistema',ACTION_DESTINATIONS[key]].map(n=>({text:systemText(n,language),className:'sdp-badge-system',...(language==='ca'?{}:{lang:language})}));

// Publicació vigent: 15 documents del sistema amb La IAIA Sabuda (P0-64) + 5 de patrimoni, amb el receptari «Què dinem?» (R16).
// P0-51 / IDEA-182 conserva Anatomia rural fora de les targetes del Mur.
// v1.2.24 · costura R32.75 · IDEA-340 · 16 documents del sistema amb Reconeixements i fonts d'inspiració: 21 en total.
const PUBLISHED_21=['projecte','wikidepoble','constitucio','roadmap','anima','notes','disseny','consola','cervell','versions','legal','xat','drets-autor','reconeixements','descarregues','la-iaia-sabuda','fediversity','herbari','banc-de-llavors','rutes-de-poble','arbres-monumentals','receptes',
 // R32.86 · IDEA-348 · el joc públic «Cada cosa al seu lloc» també és targeta del sistema.
 'cada-cosa-al-seu-lloc'];

function assertClassification(labels,key,category,requiredTag,language){
 expect(Array.isArray(labels)).toBe(true);
 const systemLabels=labels.filter(label=>label.className==='sdp-badge-system'&&!/^v\d/.test(label.text));
 const categories=labels.filter(label=>label.className==='sdp-badge-category');
 const tags=labels.filter(label=>label.className==='sdp-badge-tag');
 expect(systemLabels.map(l=>l.text)).toEqual(systemsExpected(key,language));
 expect(categories.map(label=>label.text)).toEqual([categoryText(category,language)]);
 expect(tags.length).toBeGreaterThanOrEqual(1);
 expect(tags.map(label=>label.text)).toContain(tagText(requiredTag,language));
 const allowedTags=new Set(TAGS_TRIATGE.map(tag=>tagText(tag,language)));
 for(const tag of tags)expect(allowedTags.has(tag.text),`${key}/${language}: invented tag ${tag.text}`).toBe(true);
 expect(new Set(tags.map(label=>label.text)).size).toBe(tags.length);
 for(const label of labels){
  if(label.className!=='sdp-badge-system')expect(label.text).not.toMatch(/^(?:mur|muro|wall|horma|general|productivitat|productivity|manual|xarxa|network)$/i);
  if(label.className==='sdp-badge-system'&&!systemsExpected(key,language).includes(label.text)){
   expect(key).toBe('versions');expect(label.text).toMatch(/^v\d/);
  }else{
   expect(['sdp-badge-system','sdp-badge-category','sdp-badge-tag']).toContain(label.className);
   if(language==='ca')expect(Object.hasOwn(label,'lang')).toBe(false);
   else expect(label.lang).toBe(language);
  }
 }
}

const withoutLabels=value=>{
 if(Array.isArray(value))return value.map(withoutLabels);
 if(value&&typeof value==='object')return Object.fromEntries(Object.entries(value).filter(([key])=>key!=='labels').map(([key,child])=>[key,withoutLabels(child)]));
 return value;
};
const sentinels=()=>({
 title:'Unrelated title, never infer category from this',slug:'custom-slug',html:'<p>El Mur continua viu. <a href="/mur/sentinel">Sistema</a></p>',
 lead:'Original lead',contentLanguage:'ca',section:'mur',area:'municipal',author_id:'owner-A',autoria:{name:'Author sentinel',id:'A'},
 created_at:'2020-01-02T03:04:05Z',published_at:'2020-02-03T04:05:06Z',updated_at:'2020-03-04T05:06:07Z',
 labels:[{text:'MUR',className:'sdp-badge-system'},{text:'General',className:'sdp-badge-tag'},{text:'Improvised label',className:'sdp-badge-category'}],
 translations:{en:{title:'Authored English title',html:'<p>Wall is an authored word.</p>',author_id:'author-EN',labels:[{text:'Manual',className:'sdp-badge-tag'}]}}
});

describe('R41 independent public-page contract',()=>{
 // v1.2.24 · costura R32.75 · IDEA-340 · R32.75 porta /page/reconeixements: 28 classificades, 36 claus.
 // IDEA-367 (23:06, punt 3; línia 3877) · «Què dinem?» és la card del llibre al /mur, no cap pàgina de PAGE_COPY: 37 claus.
 it('R32.9 + IDEA-287 + IDEA-340 + IDEA-348: 37 public keys (29 thematic pages + 8 destinations); the merged chapter has no fossil page entry and Què dinem? is no PAGE_COPY page',()=>{
  expect(PAGES).toHaveLength(29);expect(ACTION_PAGES).toHaveLength(8);
  expect(PAGE_COPY).not.toHaveProperty('sistema-nervios');expect(PAGE_COPY).not.toHaveProperty('que-dinem');
  const keys=[...PAGES.map(([key])=>key),...ACTION_PAGES];expect(new Set(keys).size).toBe(37);
  expect(Object.keys(PAGE_COPY).sort()).toEqual(keys.sort());
  expect(Object.keys(CATEGORIES)).toHaveLength(6);expect(new Set(TAGS_49).size).toBe(49);expect(new Set(TAGS_TRIATGE).size).toBe(TAGS_TRIATGE.length);
  expect(MUR_SYSTEM_PAGES.size).toBe(18);
 });
 it.each(LANGUAGES)('IDEA-367 · %s: la card del llibre Què dinem? al Mur porta Mur, Catàlegs i PDF, fora Sistema, i obri el seu lector',language=>{
  const card=targetesDeSistema(PAGE_COPY,{nativa:false,language}).find(item=>item.id==='que-dinem');
  expect(card).toBeTruthy();
  expect(card.title).toBe('Què dinem?');
  expect(card.labels).toEqual(queDinemLabels(language));
  expect(card.categoriesSistema).toEqual(['Mur','Catàlegs','PDF']);
  expect(card.mainHref).toBe('/page/receptes/que-dinem');
 });
 describe.each(LANGUAGES)('%s literal 25-page matrix',language=>{
  it.each(PAGES)('%s has one System, its editorial mother and canonical tags',(key,category,tag)=>{
   const localized=localitzaPagina(PAGE_COPY[key],language);
   assertClassification(localized.labels,key,category,tag,language);
  });
  it.each(ACTION_PAGES)('IDEA-365 · %s carries Sistema and its exact destination',key=>{
   expect(localitzaPagina(PAGE_COPY[key],language).labels).toEqual(actionLabels(key,language));
   expect(etiquetesDePaginaPublica(key,[],language)).toEqual(actionLabels(key,language));
  });
 });
 it.each(LANGUAGES)('%s: empty/old/duplicate structural labels cannot suppress or duplicate System',language=>{
  const inputs=[[],[{text:'Mur',className:'sdp-badge-system'}],[{text:'MUR'},{text:'Sistema'},{text:'Sistema'},{text:'System'}],[{text:'General',className:'sdp-badge-category'},{text:'Improvised label',className:'sdp-badge-tag'},{text:'Manual'}]];
  for(const input of inputs){
   const before=structuredClone(input);
   const result=etiquetesDePaginaPublica('projecte',input,language);
   assertClassification(result,'projecte','tecnologia-lliure','Projectes',language);
   expect(input).toEqual(before);
   expect(etiquetesDePaginaPublica('projecte',result,language)).toEqual(result);
  }
 });
 it.each(LANGUAGES)('%s: null or malformed backend labels never break public Versions',language=>{
  for(const originals of [null,'legacy text',{},[null,false,'Sistema']]){
   expect(()=>etiquetesDePaginaPublica('versions',originals,language)).not.toThrow();
   assertClassification(etiquetesDePaginaPublica('versions',originals,language),'versions','tecnologia-lliure','Documentació',language);
  }
 });
 it('classification preserves bodies, routes, sections, dates and authors in all 33 pages, and is idempotent',()=>{
  const copy=Object.fromEntries([...PAGES.map(([key])=>key),...ACTION_PAGES].map(key=>[key,sentinels()]));
  const fields=withoutLabels(structuredClone(copy));
  const actionBefore=structuredClone(Object.fromEntries(ACTION_PAGES.map(key=>[key,copy[key]])));
  aplicaClassificacioPaginesPubliques(copy);
  // IDEA-369 #33 (Llibre Mestre, línia 3923) · El Pou de neu ix de les etiquetes i entra com a paratge (capa geogràfica en text).
  expect(withoutLabels(copy)).toEqual({...fields,'anatomia-rural':{...fields['anatomia-rural'],paratges:['Pou de neu']}});
  // IDEA-365 deroga P6; només les labels canvien, sense tocar cos ni autoria.
  for(const key of ACTION_PAGES){expect(withoutLabels(copy[key])).toEqual(withoutLabels(actionBefore[key]));expect(copy[key].labels).toEqual(actionLabels(key,'ca'));}
  for(const [key,category,tag] of PAGES)for(const language of LANGUAGES){
   const localized=localitzaPagina(copy[key],language);
   assertClassification(localized.labels,key,category,tag,language);
   const expectedBody=language==='en'?'<p>Wall is an authored word.</p>':fields[key].html;
   expect(localized.html).toBe(expectedBody);
   expect(localized.section).toBe('mur');expect(localized.area).toBe('municipal');
   expect(localized.author_id).toBe(language==='en'?'author-EN':'owner-A');
   expect(localized.contentLanguage).toBe(language==='en'?'en':'ca');
  }
  const once=structuredClone(copy);aplicaClassificacioPaginesPubliques(copy);expect(copy).toEqual(once);
 });
 it('IDEA-365 · Animalets té el seu destí sense inferir-lo del títol',()=>{
  const copy={animalets:{...sentinels(),labels:[],translations:undefined,title:'A title containing technology words is irrelevant'}};
  aplicaClassificacioPaginesPubliques(copy);
  for(const language of LANGUAGES)expect(localitzaPagina(copy.animalets,language).labels).toEqual(actionLabels('animalets',language));
 });
 it.each(LANGUAGES)('%s: a core API clone requires explicit public context and keeps the same body',language=>{
  const clone={...sentinels(),translations:undefined,labels:[{text:'Comunicació',className:'sdp-badge-system'},{text:'Eina',className:'sdp-badge-category'}]};
  const before=structuredClone(clone);
  expect(localitzaPagina(clone,language)).toBe(clone);
  const localized=localitzaPagina(clone,language,'xat');
  assertClassification(localized.labels,'xat','comunitat-rural','Associacionisme',language);
  expect(localized.html).toBe(before.html);expect(localized.contentLanguage).toBe('ca');expect(clone).toEqual(before);
  const privateClone={...clone,private:true};expect(localitzaPagina(privateClone,language,'xat')).toBe(privateClone);
 });
 it.each([
  {visibility:'private'},{visibility:'unlisted'},{status:'draft'},{status:'unpublished'},{status:'arxivat'},{status:'quarantena'},
  {private:true},{draft:true},{isDraft:true},{published:false},{is_published:false}
 ])('private/draft publication state %j never becomes public through route context',state=>{
  const page={...sentinels(),...state,translations:undefined,id:'xat',slug:'xat',isSystem:true,type:'sistema',labels:[{text:'Documentació',className:'sdp-badge-tag'}]};
  const before=structuredClone(page),copy={xat:page};
  expect(localitzaPagina(page,'en','xat')).toBe(page);
  aplicaClassificacioPaginesPubliques(copy);expect(copy.xat).toBe(page);expect(page).toEqual(before);
  expect(targetesDeSistema(copy,{nativa:false,language:'en'})).toEqual([]);
 });
 it('organic id/slug/title/isSystem markers cannot forge registered public provenance',()=>{
  const post={...sentinels(),translations:undefined,title:'Projecte',id:'xat',slug:'xat',isSystem:true,type:'sistema',visibility:'public',status:'published',labels:[{text:'Documentació',className:'sdp-badge-tag'}]};
  const before=structuredClone(post);
  expect(localitzaPagina(post,'en')).toBe(post);
  const copy={organic_note:post};aplicaClassificacioPaginesPubliques(copy);expect(copy.organic_note).toBe(post);expect(post).toEqual(before);
 });
 it.each(LANGUAGES)('%s: the real Mur/Calendar/actor producer reclassifies API clones and leaves their bodies unchanged',language=>{
  const copy=Object.fromEntries(PAGES.map(([key])=>[key,{...structuredClone(PAGE_COPY[key]),labels:[{text:'MUR',className:'sdp-badge-system'},{text:'Eina',className:'sdp-badge-category'}]}]));
  copy['private-note']={private:true,html:'Secret original',labels:[{text:'Eina',className:'sdp-badge-category'}]};
  const before=structuredClone(copy);
  const cards=targetesDeSistema(copy,{nativa:false,language});
  // PRODUCCIO-02 (R15b) · Sense VITE_SDP_CURADORIA_CULTURAL=1, La IAIA Sabuda no és cap targeta, ni al Mur
  // (targetesMur.js) ni al Panell de Control (ControlSection.jsx): només en té amb la bandera. En queden 19.
  // v1.2.24 · costura R32.75 · IDEA-340 · Amb Reconeixements i fonts d'inspiració, 20. R32.86 · Amb el joc, 21.
  // v1.2.26 · IDEA-367 (línia 3877) · I la card del llibre «Què dinem?», que naix de la seua biblioteca: 22.
  expect(cards.map(card=>card.id).sort()).toEqual([...PUBLISHED_21.filter(key=>key!=='la-iaia-sabuda'),'que-dinem'].sort());
  expect(cards).toHaveLength(23);expect(cards.map(card=>card.id)).not.toContain('anatomia-rural');expect(cards.map(card=>card.id)).not.toContain('la-iaia-sabuda');
  for(const card of cards){
   if(card.id==='que-dinem'){expect(card.labels).toEqual(queDinemLabels(language));continue;}
   const [,category,tag]=PAGES.find(([key])=>key===card.id);
   assertClassification(card.labels,card.id,category,tag,language);
  }
  expect(withoutLabels(cards)).toEqual(withoutLabels(targetesDeSistema(copy,{nativa:false,language:'ca'})));
  expect(copy).toEqual(before);
 });
 it('authored partial headers never claim that the original body has been translated',()=>{
  for(const language of ['es','en','eu','gl']){
   const page={...sentinels(),translations:{[language]:{title:'Authored header '+language,lead:'Authored lead '+language}}};
   const copy={xat:page};aplicaClassificacioPaginesPubliques(copy);
   const localized=localitzaPagina(page,language);
   expect(localized.title).toBe('Authored header '+language);
   expect(localized.html).toBe(page.html);expect(localized.contentLanguage).toBe('ca');
   assertClassification(localized.labels,'xat','comunitat-rural','Associacionisme',language);
   expect(Object.hasOwn(page.translations[language],'html')).toBe(false);
  }
 });
 it.each(['constructor','toString','__proto__','hasOwnProperty','private-unlisted'])('%s is an unknown own key, never an inherited public classification',key=>{
  const originals=[{text:'Documentació',className:'sdp-badge-tag'},{text:'Sistema',className:'sdp-badge-system'}];
  expect(()=>etiquetesDePaginaPublica(key,originals,'en')).not.toThrow();
  expect(etiquetesDePaginaPublica(key,originals,'en')).toEqual(originals);
  const copy=Object.fromEntries([[key,{...sentinels(),private:true,labels:structuredClone(originals)}]]);
  const before=structuredClone(copy);expect(()=>aplicaClassificacioPaginesPubliques(copy)).not.toThrow();expect(copy).toEqual(before);
 });
 it.each(LANGUAGES)('%s: canonical-looking labels do not make a private/custom page public',language=>{
  const privatePage={...sentinels(),title:'Projecte',slug:'projecte',private:true,labels:[{text:'Documentació',className:'sdp-badge-tag'},{text:'Sistema',className:'sdp-badge-system'}]};
  delete privatePage.translations;
  const before=structuredClone(privatePage);
  expect(localitzaPagina(privatePage,language)).toEqual(before);expect(privatePage).toEqual(before);
  const customPage={...before};delete customPage.private;
  expect(localitzaPagina(customPage,language)).toEqual(customPage);
 });
 it('an authored private translation keeps its own labels and old localisation behaviour',()=>{
  const privatePage={...sentinels(),private:true};
  privatePage.translations.en.labels=[{text:'Sistema',className:'personal-label'},{text:'Documentació',className:'my-private-tag'}];
  const before=structuredClone(privatePage);
  expect(localitzaPagina(privatePage,'en')).toEqual({...before,...before.translations.en,contentLanguage:'en'});
  expect(privatePage).toEqual(before);
 });
 it('version metadata remains while exactly one System classifies the Versions page',()=>{
  const page={...sentinels(),labels:[{text:'v1.1.0',className:'sdp-badge-system'},{text:'Mur',className:'sdp-badge-system'}]};
  const copy={versions:page};aplicaClassificacioPaginesPubliques(copy);
  for(const language of LANGUAGES){
   const localized=localitzaPagina(copy.versions,language);
   assertClassification(localized.labels,'versions','tecnologia-lliure','Documentació',language);
   expect(localized.labels.filter(label=>label.text==='v1.1.0')).toHaveLength(1);
  }
 });
});
