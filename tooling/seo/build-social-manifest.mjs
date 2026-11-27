#!/usr/bin/env node
/** P1-61 (Fase 2, pla 261028_1526). Sense xarxa ni credencials; no exporta cossos ni attributes.
 * API: buildSocialManifest({root,origin,policyRoot=root,publicSnapshot=[],imageOrigins=[],estricte=false,strictSnapshot=false}).
 * Fonts, totes del repositori (cap dada remota):
 *   · pàgines: SYSTEM_PAGES ∪ les pàgines de text de sections.js (pageKey), amb
 *     PAGE_COPY i la MATEIXA regla que el client (src/config/metadadesSocials.js
 *     · metadadesDePagina): entradeta primer, primeraImatgeSocial('pagina');
 *     filtrades per publicMetadata, publicSeoRoute i esPaginaVisible (web);
 *   · llistes: el títol i la descripció que registra cada secció (LLISTES);
 *   · detalls de llavor (/mercat, /events i /pobles): metadadesDeDetall;
 *   · documents de la Wiki: src/data/wikiManifest.js, el mateix que pinta el
 *     client, amb la regla de src/sections/wiki-de-poble/seoWiki.js;
 *   · /wikidepoble, la llista: el head de la portada de seoWiki, amb la imatge
 *     de la portada (ordre del Mestre, 30-10-2026, prompt 2208; QA-VES-02);
 *   · Ordre del Mestre (30-10-2026, prompt 2208; QA-VES-01 de Codex), amb un
 *     INVENTARI EXPLÍCIT, no totes les claus de PAGE_COPY:
 *       - les presentacions /page/<clau> de PAGINES_INFORMATIVES, amb la regla
 *         de PageDetailSection (cap clau amb ruta pròpia a navigation.js);
 *       - les huit /plugin/<id> de registrePlugins.js (PLUGINS), llegides de
 *         l'AST, amb metadadesDePlugin (la de PluginPage.jsx);
 *       - /consola, les seues nou pàgines i les quatre del Govern del Mestre,
 *         amb src/sections/consola/seoConsola.js (la de ConsolaSection.jsx);
 *       - /disseny, ja pública: entra per SYSTEM_PAGES com /projecte.
 * Una primera imatge 'bloquejada' (SVG, bucket privat, URL signada…) és porta
 * roja sempre. Amb `estricte` (el prerender), també una imatge pròpia que no
 * passa el filtre del lloc (mateix origen, asset a public/, sense signatura);
 * sense, la targeta genèrica, com abans.
 * Snapshot és una projecció explícita de publicacions públiques, MAI notes:
 * [{sectionId:'events'|'mur'|'mercat',id,visibility:'public',status:'published',
 *   title,description,image,imageAlt}]. No és l'esquema SQL del backend; la
 * produïx projeccio-publica.mjs (QA-H04). Una publicació remota mana sobre la
 * llavor del mateix camí, també si només en canvien les majúscules (un disc del
 * Mac no les distingix: seria el mateix fitxer): en producció (remot) el
 * detall pinta la remota.
 * imageOrigins: orígens https d'imatges que no són de l'origen (el Supabase del
 * build): només el bucket públic «mitjans» de Storage
 * (/storage/v1/object/public/mitjans/…, segments nets; la regla d'urlSocialDe),
 * mai un altre bucket, /object/sign/ ni cap altre camí.
 * P0-SEO-UNIVERSAL (ordre del Mestre, 13-11-2026) · Tota ruta pública del Router té head propi:
 *   · les fitxes públiques (PerfilPublicSection): la canònica única de cada fitxa
 *     (rutaPublicaDePerfil: /javillinares, /socdepoble, /rentonar, /iaia, /empresa/<slug>,
 *     /grup/<slug>) i, com a àlies, la resta de famílies del Router (/perfil, /gent, /empresa,
 *     /entitats, /ajuntament i /grup, llegides del Router per rutes-del-router.mjs) per slug i
 *     per id. Les identitats del paquet ixen sempre (sense xarxa); les entitats del directori,
 *     del snapshot (elements amb sectionId 'perfil', de fonts-veinals.mjs). Mai una persona
 *     remota: un visitant sense sessió no en pot llegir cap. Les regles són
 *     perfils-socials.mjs, amb les MATEIXES funcions que el client (metadadesDePerfil.js i
 *     perfilsDelPaquet.js). Un arbre sense src/app/App.jsx no genera cap ruta de perfil;
 *   · /perfil (el directori) amb OpenGraph específic SENSE indexar (index:false i
 *     compartible:true): 'perfil' continua a les dos llistes de rutes sense indexar;
 *   · les cinc verticals (/mapa, /vehicle, /animalets, /treball i /habitatge), amb el títol i
 *     la descripció que registra SeccioVertical (TEXTOS_VERTICALS, per AST);
 *   · els àlies que el Router redirigix a una ruta del manifest (/esdeveniments, /wiki,
 *     /skills, /ia, /realitat) i els de PAGE_ROUTE_MAP que faltaven (/page/<clau>);
 *   · una publicació del Mur d'origen veïnal (snapshot amb origen:'veinal') entra SENSE
 *     indexar i amb la targeta genèrica.
 * v1.2.26 · Les rutes de G26-2 (PAGINES_DE_TAXONOMIA): /categoria/<slug> i /etiqueta/<slug> del catàleg editorial
 *   finit i /comarca/<slug> dels pobles públics de la llavor, amb el head del client. Cada font que el build executa
 *   porta a l'evidència els seus imports relatius, recursius i confinats a l'arrel (fontExecutada).
 * Cada entrada pot portar `schema` (el @type del seu JSON-LD). evidence.origens diu de cada
 * ruta si és del 'paquet', 'editorial' o 'veinal': el prerender en fa la política de fallada.
 * Retorna {manifest,evidence}; evidence és un rebut LOCAL separat, no publicable.
 */
import fs from 'node:fs';
import path from 'node:path';
import {createHash} from 'node:crypto';
import {createRequire} from 'node:module';
import {fileURLToPath,pathToFileURL} from 'node:url';
import {textPla} from '../../src/config/metadadesSocials.js';
import {esElementDePerfil, rutesDePerfils} from './perfils-socials.mjs';
import {extrauRutes} from './rutes-del-router.mjs';
import {parseFrontmatter} from '../wiki/lib/frontmatter.mjs';
import {publicWikiFiles,readPublicWikiFile,publicWikiFlags,publicSkillFiles} from '../wiki/lib/publication-policy.mjs';
import {projectaSkills} from '../wiki/lib/public-skills.mjs';
import {textPublic} from './cos-editorial.mjs';

const sha = text => createHash('sha256').update(text).digest('hex');
export const BASE_IMAGE = '/assets/system/ui/og-socdepoble-1200x630.png';
const MAX_FILE = 2 * 1024 * 1024;
export const MAX_SNAPSHOT = 8 * 1024 * 1024;
const SOCIAL_SECTIONS = new Set(['events','mur','mercat']);
export const ID_DETALL = /^[A-Za-z0-9][A-Za-z0-9_-]{0,159}$/;
/* QA-H04 · L'únic camí admés d'una imatge d'un altre origen: un objecte del
   bucket públic «mitjans» de Storage, amb cada segment net (sense '%', punts
   al principi ni barres buides). És el PREFIX_PUBLIC_DE_MITJANS d'urlSocialDe
   (src/config/imatgeSocial.js), sensible a les majúscules com ell: cap altre
   bucket (avatars, xat_adjunts, mitjans_privats), ni la signatura
   (/object/sign/), l'autenticat o les transformacions (/render/image/). */
export const CAMI_PUBLIC_DE_STORAGE = /^\/storage\/v1\/object\/public\/mitjans\/(?:[a-zA-Z0-9_-][a-zA-Z0-9._-]*\/)*[a-zA-Z0-9_-][a-zA-Z0-9._-]*$/;
/* El MITJA_PRIVAT del client: on siga del camí, un mitjà privat o temporal. */
const MITJA_PRIVAT = /mitjans_privats|\/object\/(?:sign|authenticated)\/|\/render\/image\//i;
const noSecret = text => !/(?:\beyJ[A-Za-z0-9_-]{20,}\.[A-Za-z0-9_-]{20,}|\bsb_(?:secret|publishable)_[A-Za-z0-9_-]{10,}|\bsk-(?:proj-|ant-)?[A-Za-z0-9_-]{20,}|-----BEGIN [A-Z ]*PRIVATE KEY-----)/.test(text);

/* Les llistes públiques: [ruta, secció que la registra, [clau, reserva] del
   títol i de la descripció de useSEO]. Es resolen amb el diccionari valencià
   (src/config/idiomes/ca.js), com t() al client. prerender-social.test.mjs
   comprova que cada secció continua registrant eixes claus. */
export const LLISTES = Object.freeze([
  ['/mur', 'src/sections/mur/MurSection.jsx', ['section.mur.kicker', 'Mur'], ['section.mur.subtitle', 'Llig el mur públic amb les darreres publicacions del poble.']],
  ['/mercat', 'src/sections/mercat/MercatSection.jsx', ['section.mercat.kicker', 'Mercat'], ['section.mercat.subtitle', 'Explora els productes i les ofertes disponibles.']],
  ['/pobles', 'src/sections/pobles/PoblesSection.jsx', ['section.pobles.kicker', 'Pobles'], ['section.pobles.subtitle', 'Explora els pobles i el seu context territorial.']],
  ['/calendari', 'src/sections/calendari/CalendariSection.jsx', ['section.events.calendarMeta', 'Calendari'], ['section.calendari.subtitle', 'Cada publicació, acte i producte, el dia de la seua data.']],
  ['/multimedia', 'src/sections/multimedia/MultimediaSection.jsx', ['section.multimedia.title', 'Arxiu visual'], ['section.multimedia.subtitle', 'Galeria d’imatges i cronologia visual del projecte.']],
  ['/poblacio', 'src/sections/poblacio/PoblacioSection.jsx', ['section.poblacio.title', 'Cens de Població'], ['section.poblacio.subtitle', 'Demografia i nombre d\'habitants dels pobles connectats.']]
].map(entrada => Object.freeze(entrada)));

/* Ordre del Mestre (30-10-2026, prompt 2208, T1.2; QA-VES-01 de Codex) · Les
   presentacions públiques de /page/<clau> que no tenen cap altra porta al
   manifest (ni SYSTEM_PAGES amb un href /page/, ni ruta pròpia a
   navigation.js): PageDetailSection les servix a tothom amb el copy de
   PAGE_COPY. Llista tancada i comprovada (la cobertura és a les proves), no
   totes les claus: notes_shared, amb el logotip SVG, no és cap presentació, i
   /page/notes és la fitxa pública, no l'eina privada /notes. */
export const PAGINES_INFORMATIVES = Object.freeze(['publicar_mur', 'publicar_mercat', 'publicar_calendari', 'publicar_mapa',
  'vehicle_compartit', 'animalets', 'treball', 'habitatge', 'notes', 'wikidepoble',
  /* P0-60 / IDEA-191 (ordre del Mestre, 08-11-2026 17:09) · Les pàgines públiques de patrimoni
     (PageDetailSection, sense ruta pròpia a navigation.js), amb la seua il·lustració Ibáñez. */
  'herbari', 'banc-de-llavors', 'rutes-de-poble', 'arbres-monumentals',
  /* Onada R14 · El receptari «Què dinem?» (Muro, El Comtat, 2019), amb la variant social de la làmina de
     l'olleta murera com a og_image (pageContent.patrimoniR14.js). */
  'receptes',
]);
/* Històric P0-SEO-UNIVERSAL (13-11-2026): /page/node-zero no entrava ací: pageContent.r10.js i
   pageContent.fediversityR20.js en recomponen l'entradeta en execució, i este productor llig el literal
   de pageContent.js (AST, sense executar res): el head servit diria una cosa i el del client una altra
   (ho caça src/config/coberturaSocial.test.js). IDEA-384 resol la composició amb dades pures
   explícites i afig la ruta darrere de l'inventari, amb la capçalera final. */

/* P0-60 / IDEA-191 · Les adreces /page/<clau> que navigation.js (resolvePageSlugPath) porta a
   una publicació del Mur: l'àlies servix el mateix <head> que la publicació. Llista tancada. */
export const PAGINES_A_PUBLICACIONS = Object.freeze(['anatomia-rural', 'la-veu-de-soc-de-poble', 'copies-de-seguretat-soc-de-poble']);

/* P0-60 / IDEA-191 · Les pàgines que pageContent.js afig a PAGE_COPY fora del literal
   (Object.assign): [font, exportació]. */
export const FONTS_DE_PAGINES = Object.freeze([
  Object.freeze(['src/sections/text/pageContent.patrimoniR9.js', 'PAGINES_PATRIMONI_R9']),
  Object.freeze(['src/sections/text/pageContent.patrimoniR14.js', 'PAGINES_PATRIMONI_R14']),
]);

/* v1.2.26 · IDEA-366 · Les transformacions que pageContent.js aplica a PAGE_COPY en execució i que el
   literal no porta: [font, funció]. La mateixa funció i el mateix ordre que el client (darrere de les
   pàgines afegides), perquè el head servit diga el mateix que el client (src/config/coberturaSocial.test.js).
   Llista tancada: només mòduls de dades purs del repositori. */
export const TRANSFORMACIONS_DE_PAGINES = Object.freeze([
  Object.freeze(['src/sections/text/pageContent.catalegsV1226.js', 'aplicaBibliotequesV1226']),
]);
/* v1.2.26 · Els bytes de cada dependència d'una font executada que este procés ja ha importat (fontExecutada). */
const DEPENDENCIES_CARREGADES = new Map();

/* Ordre del Mestre (30-10-2026, prompt 2208, T1.1 i T2.1) · Les fonts JS de les
   rutes de la Consola: la regla (seoConsola.js) i les dades que llig. Totes
   entren a l'evidència; una font canviada a mig build és porta roja. */
export const FONTS_CONSOLA = Object.freeze(['src/sections/consola/seoConsola.js', 'src/sections/consola/consolaPagines.js',
  'src/sections/consola/govern/governConsola.js', 'src/sections/consola/imatgesConsola.js',
  'src/sections/botigues/botiguesSistemaMeta.js']);

/* Les llavors del repositori amb detall públic (decisió per defecte del
   261028, D3): [secció, font, exportació]. Una font absent no hi entra.
   P0-60 / IDEA-191 (ordre del Mestre, 08-11-2026 17:09) · També les publicacions de llavor del
   Mur, les mateixes que servix el client (data/sectionContent.js: l'article del Pou de Neu i
   MOCK_FEED): sense elles, /mur/<id> compartit a WhatsApp duia la targeta genèrica. L'article és
   un sol objecte, no una llista. */
export const LLAVORS = Object.freeze([
  ['mercat', 'src/sections/mercat/marketSeed.js', 'MOCK_MARKET_ITEMS'],
  ['events', 'src/sections/mur/eventsSeed.js', 'CALENDAR_EVENTS'],
  ['events', 'src/sections/mur/eventsSeed.js', 'FEATURED_EVENTS'],
  ['pobles', 'src/sections/pobles/townsSeed.js', 'MOCK_TOWNS'],
  ['mur', 'src/sections/mur/articles/copiesSeguretatSocDePobleContent.js', 'COPIES_SEGURETAT_SOC_DE_POBLE_POST'],
  ['mur', 'src/sections/mur/articles/laVeuDeSocDePobleContent.js', 'LA_VEU_DE_SOC_DE_POBLE_POST'],
  ['mur', 'src/sections/mur/articles/novesTecnologiesCulturaRuralContent.js', 'NOVES_TECNOLOGIES_CULTURA_RURAL_POST'],
  ['mur', 'src/sections/mur/feedSeed.js', 'MOCK_FEED']
].map(entrada => Object.freeze(entrada)));
/* P0-SEO-UNIVERSAL · El directori /perfil: [ruta, secció que la pinta, títol, descripció], amb les
   claus del diccionari que ProfileSection passa a encapcalamentDirectoriGent. Sense indexar. */
export const LLISTA_DEL_DIRECTORI = Object.freeze(['/perfil', 'src/sections/profile/ProfileSection.jsx',
  Object.freeze(['section.profile.title', 'Gent i Entitats']),
  Object.freeze(['section.profile.subtitle', 'Directori de persones, entitats i col·lectius d’este poble.'])]);
/* Les verticals: la secció que les registra i el component que les pinta al Router. */
export const FONT_DE_VERTICALS = 'src/sections/verticals/SeccioVertical.jsx';
const COMPONENT_VERTICAL = 'SeccioVertical';
/* Les fonts del Router (rutes-del-router.mjs) i de les fitxes, a l'evidència. */
export const FONTS_DEL_ROUTER = Object.freeze(['src/app/App.jsx', 'src/apps/plataforma/RutaApps.jsx']);
/* v1.2.26 (IDEA-370 i IDEA-360; rutes de G26-2) · Les pàgines de taxonomia i de comarca: [patró del Router, el
   component que el pinta (a l'evidència: hi viu el useSEO), les dades executades que donen el head]. */
export const PAGINES_DE_TAXONOMIA = Object.freeze({
  editorials: Object.freeze({patrons: Object.freeze(['/categoria/:slug', '/etiqueta/:slug']), component: 'src/sections/taxonomia/PaginaEditorialEtiqueta.jsx',
    dades: 'src/data/taxonomia/taxonomiaPublicacio.js'}),
  comarques: Object.freeze({patrons: Object.freeze(['/comarca/:slug']), component: 'src/sections/pobles/PaginaComarca.jsx',
    dades: 'src/data/taxonomia/taxonomiaGeografica.js', territori: 'src/sections/pobles/territoriDelPoble.js', textos: 'src/data/taxonomia/i18nTaxonomiaV26.js'})
});
/* Les publicacions del Mur són articles (og:type), com les remotes del snapshot. */
const TIPUS_DE_LLAVOR = Object.freeze({ mur: 'article' });

/* El text pla del client (metadadesSocials.js · textPla) amb les guardes del
   build: una entrada massa gran o amb un possible secret no es publica. */
export function plainText(value,limit=300) {
  if (typeof value !== 'string') return '';
  if(value.length>64000)throw new Error('Metadada d’entrada massa gran.');
  const text=textPla(value,Number.POSITIVE_INFINITY);
  if (!noSecret(text)) throw new Error('Metadada amb possible secret: no es publica.');
  return textPla(text,limit);
}

export function normalizedKey(raw,origin) {
  let decoded=String(raw);
  for(let i=0;i<4;i++) {
    if(textPublic(decoded)!==decoded)throw new Error('Ruta social amb infraestructura privada.');
    let next;try{next=decodeURIComponent(decoded);}catch{break;}
    if(next===decoded)break;
    if(i===3)throw new Error('Ruta social amb massa capes de codificació.');
    decoded=next;
  }
  const u = new URL(raw,origin);
  if(u.origin !== origin || u.username || u.password || u.hash) throw new Error('Ruta social fora de l’origen o amb fragment.');
  if (u.pathname === '/wikidepoble') {
    if (!u.search) return '/wikidepoble';
    const items = u.searchParams.getAll('item');
    if (items.length !== 1 || !/^[a-zA-Z0-9_-]{1,180}$/.test(items[0])) throw new Error('Identificador Wiki invàlid.');
    return `/wikidepoble?${new URLSearchParams({item:items[0]})}`;
  }
  if (u.search) throw new Error('La ruta social no admet paràmetres.');
  if (!/^\/[A-Za-z0-9/_%.-]*$/.test(u.pathname) || /\/(?:\.|\.\.)\//.test(u.pathname)) throw new Error('Ruta social invàlida.');
  return u.pathname;
}

export async function buildSocialManifest({root,origin,policyRoot=root,publicSnapshot=[],imageOrigins=[],estricte=false,strictSnapshot=false,includeBodies=false}={}) {
  if (!root || !origin) throw new Error('root i origin són obligatoris.');
  root=fs.realpathSync(root);policyRoot=fs.realpathSync(policyRoot);
  const originUrl=new URL(origin);
  if(originUrl.protocol!=='https:'||originUrl.pathname!=='/'||originUrl.search||originUrl.hash||originUrl.username||originUrl.password) throw new Error('origin ha de ser un origen HTTPS net.');
  origin=originUrl.origin;
  if(textPublic(origin)!==origin)throw new Error('Origen social amb infraestructura privada.');
  const allowedImages = new Set([origin,...imageOrigins.map(o=>{
    const u=new URL(o);if(u.protocol!=='https:'||u.origin!==o) throw new Error('Origen d’imatge invàlid.');return o;
  })]);
  const POLITIQUES=['tooling/wiki/lib/publication-policy.mjs','src/config/imatgeSocial.js','src/config/metadadesSocials.js',
    'src/config/rutaSocial.js','src/config/navigation.js','src/sections/wiki-de-poble/seoWiki.js','src/sections/wiki-de-poble/parseMarkdown.js',
    'src/components/universal/editorial.js','src/sections/pobles/nomsDelPoble.js','src/utils/iniciEditorial.js',
    // P0-SEO-UNIVERSAL · Les regles i les dades de les fitxes públiques (les mateixes del client).
    'src/config/metadadesDePerfil.js','src/sections/profile/perfilsDelPaquet.js','src/data/identitatsSeed.js','src/data/agentsSeed.js',
    'tooling/seo/cos-editorial.mjs','tooling/wiki/lib/frontmatter.mjs','tooling/wiki/lib/public-skills.mjs'];
  const moduleAt = async rel => import(pathToFileURL(path.join(policyRoot,rel)).href);
  const [{publicMetadata,publicSeoRoute,confinedFile},{CAP_SOCIAL_BASE},{metadadesDePagina,metadadesDeDetall,metadadesDePlugin},{idDeDocumentWiki},{resolvePageSlugPath},
    {atributsPublics,metadadesDeDocumentPublic,metadadesDeDocumentWiki,portadaSocialDeLaWiki}]=await Promise.all(POLITIQUES.slice(0,6).map(moduleAt));
  const sources=new Map();
  const sourcePaths=new Map();
  function record(file,bytes,base=root) {
    const rel=path.relative(base,file).split(path.sep).join('/');
    const label=base===root?rel:`policy:${rel}`;
    sources.set(label,sha(bytes));
    sourcePaths.set(file,sha(bytes));
  }
  const sourceFile=rel=>{
    const file=confinedFile(root,path.join(root,rel));
    if(!file) throw new Error(`Font absent o fora de frontera: ${rel}`);
    const stat=fs.statSync(file);if(stat.size>MAX_FILE) throw new Error(`Font massa gran: ${rel}`);
    record(file,fs.readFileSync(file));return file;
  };
  // Una font opcional absent no hi entra; si hi és (també un enllaç simbòlic), passa per la frontera.
  const hiEs=rel=>{try{fs.lstatSync(path.join(root,rel));return true;}catch{return false;}};
  const {parse}=createRequire(path.join(policyRoot,'package.json'))('@babel/parser');
  const staticModules=new Map(),loading=new Set();
  function staticModule(rel,{literalOnly=false}={}) {
    if(staticModules.has(rel))return staticModules.get(rel);
    if(loading.has(rel))throw new Error('Dependència circular de dades estàtiques.');loading.add(rel);
    const file=sourceFile(rel),text=fs.readFileSync(file,'utf8');
    const program=parse(text,{sourceType:'module'}).program;
    const bindings=new Map(),imports=new Map();
    for(const n of program.body) {
      const decl=n.type==='ExportNamedDeclaration'?n.declaration:n;
      if(decl?.type==='VariableDeclaration')for(const d of decl.declarations)if(d.id.type==='Identifier')bindings.set(d.id.name,d.init);
      if(n.type==='ExportDefaultDeclaration'&&n.declaration?.type==='ObjectExpression')bindings.set('default',n.declaration);
      if(n.type==='ImportDeclaration'&&!literalOnly) {
        if(!n.source.value.startsWith('./')||!n.source.value.endsWith('.js'))throw new Error('Import no estàtic en la font de dades.');
        const dep=path.posix.normalize(path.posix.join(path.posix.dirname(rel),n.source.value));
        if(!dep.startsWith('src/sections/text/'))throw new Error('Dependència fora de les dades de text.');
        for(const spec of n.specifiers) {
          if(spec.type!=='ImportSpecifier')throw new Error('Import no anomenat en dades estàtiques.');
          imports.set(spec.local.name,{dep,name:spec.imported.name});
        }
      }
    }
    function literal(n) {
      if(!n)throw new Error('Literal estàtic absent.');
      if(['StringLiteral','NumericLiteral','BooleanLiteral'].includes(n.type))return n.value;
      if(n.type==='NullLiteral')return null;
      if(n.type==='TemplateLiteral'&&!n.expressions.length)return n.quasis.map(q=>q.value.cooked).join('');
      if(n.type==='ArrayExpression')return n.elements.map(literal);
      // Object.freeze(literal) és el mateix literal: no s'executa res.
      if(n.type==='CallExpression'&&n.callee.type==='MemberExpression'&&n.callee.object.type==='Identifier'
        &&n.callee.object.name==='Object'&&n.callee.property.name==='freeze'&&n.arguments.length===1)return literal(n.arguments[0]);
      if(n.type==='ObjectExpression')return Object.fromEntries(n.properties.map(p=>{
        if(p.type!=='ObjectProperty'||p.computed)throw new Error('Objecte no estàtic.');
        return [p.key.type==='Identifier'?p.key.name:p.key.value,literal(p.value)];
      }));
      if(n.type==='Identifier') {
        if(bindings.has(n.name))return literal(bindings.get(n.name));
        const imp=imports.get(n.name);if(imp)return staticModule(imp.dep).get(imp.name);
      }
      throw new Error(`Expressió no estàtica: ${n.type}.`);
    }
    const api={get:name=>literal(bindings.get(name)),node:name=>bindings.get(name),literal};
    staticModules.set(rel,api);loading.delete(rel);return api;
  }
  /* v1.2.26 · Una font de pàgines que el build EXECUTA (FONTS_DE_PAGINES i TRANSFORMACIONS_DE_PAGINES) porta a
     l'evidència, ABANS d'executar-la, cada import relatiu que fa, de manera recursiva i confinada a l'arrel (cap
     enllaç simbòlic: sourceFile): així la guarda «Una font ha canviat durant el build» també els cobrix. Són mòduls
     de dades purs del repositori: un import no relatiu o sense extensió, un import dinàmic o un camí que ix de
     l'arrel és porta roja, mai una font que no s'anota. */
  const executades=new Map(),dependenciesComprovades=new Set();
  function fontExecutada(rel,dependencia=false) {
    const ja=executades.get(rel);
    const file=ja??sourceFile(rel);executades.set(rel,file);
    /* La font de dalt s'importa amb ?sha= (sempre fresca); les seues dependències, pel camí net, i la cache d'ESM
       d'este procés no es buida: si ja n'ha carregat uns altres bytes, l'evidència diria uns bytes que no s'executen. */
    if(dependencia&&!dependenciesComprovades.has(file)) {
      dependenciesComprovades.add(file);
      const previ=DEPENDENCIES_CARREGADES.get(file),actual=sourcePaths.get(file);
      if(previ!==undefined&&previ!==actual)throw new Error(`Una dependència executada ha canviat des que este procés la va carregar (cache d’ESM): ${rel}; regenereu el manifest en un procés nou.`);
      DEPENDENCIES_CARREGADES.set(file,actual);
    }
    if(ja)return file;
    const program=parse(fs.readFileSync(file,'utf8'),{sourceType:'module'}).program;
    const dinamics=[];
    const recorre=n=>{
      if(!n||typeof n!=='object')return;
      if(Array.isArray(n)){for(const fill of n)recorre(fill);return;}
      if(n.type==='ImportExpression'||(n.type==='CallExpression'&&n.callee?.type==='Import'))dinamics.push(n);
      for(const [clau,fill] of Object.entries(n))if(!['loc','start','end','extra','leadingComments','trailingComments','innerComments'].includes(clau))recorre(fill);
    };
    recorre(program.body);
    if(dinamics.length)throw new Error(`Import dinàmic en una font executada: ${rel}.`);
    const especificadors=program.body.filter(n=>['ImportDeclaration','ExportNamedDeclaration','ExportAllDeclaration'].includes(n.type)&&n.source).map(n=>n.source.value);
    for(const espec of especificadors) {
      // Dependència existent del sanejador compartit que ja importaven les llavors.
      // Excepció exacta, no resolució de paquets triats pel contingut d'usuari.
      if(rel==='src/utils/sanitize.js'&&espec==='dompurify')continue;
      if(typeof espec!=='string'||!/^\.\.?\//.test(espec)||!/\.m?js$/.test(espec))throw new Error(`Import no relatiu o sense extensió en una font executada: ${rel} → ${espec}`);
      const dep=path.posix.normalize(path.posix.join(path.posix.dirname(rel),espec));
      if(dep==='..'||dep.startsWith('../')||path.posix.isAbsolute(dep))throw new Error(`Import fora de l’arrel en una font executada: ${rel} → ${espec}`);
      fontExecutada(dep,true);
    }
    return file;
  }
  for(const rel of POLITIQUES) {
    const file=confinedFile(policyRoot,path.join(policyRoot,rel));if(!file)throw new Error(`Mòdul de política absent: ${rel}`);record(file,fs.readFileSync(file),policyRoot);
  }
  /* P0-SEO-UNIVERSAL · El Router, llegit del codi (rutes-del-router.mjs), i les regles de les fitxes
     públiques, les mateixes que crida el client. Un arbre sense App.jsx no té Router: cap ruta de
     perfil, cap vertical i cap àlies de redirecció. Un Router que no es pot llegir amb seguretat (una
     forma de ruta desconeguda) és porta roja: no es desplega un lloc amb rutes que el build no veu. */
  const [navegacio,metadadesPerfil,paquetPerfils]=await Promise.all(['src/config/navigation.js','src/config/metadadesDePerfil.js','src/sections/profile/perfilsDelPaquet.js'].map(moduleAt));
  let router=null;
  if(hiEs(FONTS_DEL_ROUTER[0])) {
    for(const rel of FONTS_DEL_ROUTER)if(hiEs(rel))sourceFile(rel);
    router=await extrauRutes({root,policyRoot,moduls:{navegacio}});
    if(router.infraccions.length)throw new Error(`El Router no es pot llegir amb seguretat: ${router.infraccions.map(i=>i.detall).join('; ')}`);
  }
  const PAGE_COPY=staticModule('src/sections/text/pageContent.js').get('PAGE_COPY');
  /* P0-60 / IDEA-191 · pageContent.js hi afig al final, amb Object.assign(PAGE_COPY, …), les pàgines
     de patrimoni d'Onada R9 (banc de llavors, rutes de poble i arbres monumentals), fetes amb una
     funció: el literal no les porta. Es carreguen com les llavors (dades JS del repositori, sense
     imports) i s'hi afigen amb la mateixa regla que el client. */
  for(const [rel,name] of FONTS_DE_PAGINES) {
    if(!hiEs(rel))continue;
    const file=fontExecutada(rel);
    const pagines=(await import(`${pathToFileURL(file).href}?sha=${sha(fs.readFileSync(file))}`))[name];
    if(!pagines||typeof pagines!=='object'||Array.isArray(pagines))throw new Error(`Font de pàgines sense objecte: ${rel}#${name}`);
    Object.assign(PAGE_COPY,pagines);
  }
  // IDEA-384 · Mateixa composició que pageContent.js, amb una llista tancada de dades pures.
  // Mai s'importa pageContent.js ni s'executen mòduls triats per un document o un snapshot.
  {
    const dades=async(rel,name)=>{if(!hiEs(rel))return null;const file=fontExecutada(rel);return (await import(`${pathToFileURL(file).href}?sha=${sha(fs.readFileSync(file))}`))[name];};
    const bloc=await dades('src/sections/text/pageContent.coherenciaR32_10.js','BLOC_PROJECTE_R32_10');
    if(bloc&&PAGE_COPY.projecte?.html)PAGE_COPY.projecte.html=PAGE_COPY.projecte.html.replace('\n      <h3>Les quatre infografies històriques</h3>',`${bloc.ca}\n      <h3>Les quatre infografies històriques</h3>`);
    for(const [rel,name] of [['pageContent.coherenciaR32_10.js','BLOC_DISSENY_R32_10'],['pageContent.coherenciaR32_15.js','BLOC_DISSENY_R32_15'],['pageContent.propiAdaptatR16P.js','BLOC_DISSENY_R16P']]) {
      const value=await dades(`src/sections/text/${rel}`,name);if(value&&PAGE_COPY.disseny?.html)PAGE_COPY.disseny.html+=value.ca;
    }
    for(const [rel,name] of [['pageContent.r10.js','aplicaDossierR10'],['pageContent.coherenciaR32_53.js','aplicaCoherenciaR32_53'],['pageContent.targetaMur.js','afigPrimeraTargetaFediversity']]) {
      const fn=await dades(`src/sections/text/${rel}`,name);if(fn)fn(PAGE_COPY);
    }
  }
  for(const [rel,name] of TRANSFORMACIONS_DE_PAGINES) {
    if(!hiEs(rel))continue;
    const file=fontExecutada(rel);
    const transforma=(await import(`${pathToFileURL(file).href}?sha=${sha(fs.readFileSync(file))}`))[name];
    if(typeof transforma!=='function')throw new Error(`Transformació de pàgines absent: ${rel}#${name}`);
    transforma(PAGE_COPY);
  }
  const SOCIAL_IMAGES=hiEs('src/config/socialImages.js')
    ? staticModule('src/config/socialImages.js').get('SOCIAL_IMAGES') : {};
  const system=staticModule('src/config/systemPages.js');
  let systemArray=system.node('SYSTEM_PAGES');
  // La font viva és Object.freeze([...].map(page=>Object.freeze(page))). Només
  // es lligen descriptors literals; cap map/callback ni Object.freeze s’executa.
  while(systemArray?.type==='CallExpression') {
    const callee=systemArray.callee;
    if(callee.type==='MemberExpression'&&callee.object.type==='Identifier'&&callee.object.name==='Object'&&callee.property.name==='freeze')systemArray=systemArray.arguments[0];
    else if(callee.type==='MemberExpression'&&callee.property.name==='map')systemArray=callee.object;
    else throw new Error('Forma de SYSTEM_PAGES no reconeguda.');
  }
  if(systemArray?.type!=='ArrayExpression')throw new Error('SYSTEM_PAGES no és una llista estàtica.');
  const SYSTEM_PAGES=systemArray.elements.map(n=>{
    if(n?.type!=='ObjectExpression')throw new Error('Descriptor de sistema no estàtic.');
    return Object.fromEntries(n.properties.filter(p=>p.type==='ObjectProperty'&&['key','href','visibility','status','nomesWeb'].includes(p.key.name||p.key.value)).map(p=>[p.key.name||p.key.value,system.literal(p.value)]));
  });
  if(!PAGE_COPY||!Array.isArray(SYSTEM_PAGES))throw new Error('Fonts de pàgines de sistema invàlides.');
  // esPaginaVisible(clau,{nativa:false}) és sempre cert: la web porta totes les pàgines (nomesWeb inclòs).
  /* Les pàgines de text de sections.js (kind 'text' amb pageKey): /anima i
     /fedivers no són a SYSTEM_PAGES. sections.js importa lucide-react: es
     llig l'AST i només els literals de cada entrada. */
  const textSections=[];
  if(hiEs('src/config/sections.js')) {
    const program=parse(fs.readFileSync(sourceFile('src/config/sections.js'),'utf8'),{sourceType:'module'}).program;
    for(const n of program.body) {
      if(n.type!=='ExportNamedDeclaration'||n.declaration?.type!=='VariableDeclaration')continue;
      for(const d of n.declaration.declarations) {
        if(d.id.name!=='SECTIONS'||d.init?.type!=='ArrayExpression')continue;
        for(const element of d.init.elements) {
          if(element?.type!=='ObjectExpression')continue;
          const s=Object.fromEntries(element.properties.filter(p=>p.type==='ObjectProperty'&&!p.computed&&['StringLiteral'].includes(p.value.type))
            .map(p=>[p.key.name||p.key.value,p.value.value]));
          if(s.kind==='text'&&s.pageKey&&s.path)textSections.push(s);
        }
      }
    }
  }
  /* Ordre del Mestre (30-10-2026, prompt 2208, T1.1) · Els plugins de
     registrePlugins.js, sense executar-lo: RUTA_PLUGINS, IMATGES_PLUGINS i, de
     cada plugin({…}) de PLUGINS (dins d'Object.freeze), els camps de text
     literals que llig metadadesDePagina; la resta (obrir, data, etiquetes) no
     compta. Sense el fitxer, cap. */
  function pluginsDelRegistre() {
    const rel='src/sections/plugins/registrePlugins.js';
    if(!hiEs(rel))return [];
    const program=parse(fs.readFileSync(sourceFile(rel),'utf8'),{sourceType:'module'}).program;
    const text=n=>(n?.type==='StringLiteral'?n.value:n?.type==='TemplateLiteral'&&!n.expressions.length?n.quasis.map(q=>q.value.cooked).join(''):undefined);
    const declarades=new Map();
    for(const n of program.body)if(n.type==='ExportNamedDeclaration'&&n.declaration?.type==='VariableDeclaration')
      for(const d of n.declaration.declarations)if(d.id.type==='Identifier')declarades.set(d.id.name,d.init);
    const [ruta,carpeta]=['RUTA_PLUGINS','IMATGES_PLUGINS'].map(nom=>text(declarades.get(nom)));
    let llista=declarades.get('PLUGINS');
    while(llista?.type==='CallExpression'&&llista.callee.type==='MemberExpression'&&llista.callee.object.name==='Object'
      &&llista.callee.property.name==='freeze'&&llista.arguments.length===1)llista=llista.arguments[0];
    if(!/^\/[a-z]+$/.test(ruta||'')||!/^\/assets\/[a-z0-9/_-]+$/.test(carpeta||'')||llista?.type!=='ArrayExpression')throw new Error('PLUGINS no és una llista estàtica.');
    const CAMPS=['id','titol','subtitol','entradilla','imatgeAlt','extensioImatge'];
    return llista.elements.map(n=>{
      if(n?.type!=='CallExpression'||n.callee.type!=='Identifier'||n.callee.name!=='plugin'||n.arguments.length!==1||n.arguments[0].type!=='ObjectExpression')throw new Error('Descriptor de plugin no estàtic.');
      /* Ordre del Mestre (30-10-2026, prompt 2208; SEO-CRIT-03) · Fail-closed com
         literal(): un camp de CAMPS que no és text literal (concatenació, constant,
         template amb expressions, mètode) i una propietat estesa o calculada (pot
         portar-ne qualsevol) són porta roja. Abans, el camp es perdia en silenci i
         el build publicava un head diferent del de PluginPage. */
      const camps={};
      for(const p of n.arguments[0].properties) {
        if(p.type==='SpreadElement'||p.computed)throw new Error('Descriptor de plugin no estàtic: propietat estesa o calculada.');
        const nom=p.key.type==='Identifier'?p.key.name:p.key.value;
        if(!CAMPS.includes(nom))continue;
        const valor=p.type==='ObjectProperty'?text(p.value):undefined;
        if(valor===undefined)throw new Error(`Descriptor de plugin no estàtic: ${nom}.`);
        camps[nom]=valor;
      }
      if(!/^[a-z0-9][a-z0-9-]{0,63}$/.test(camps.id||'')||!/^(?:jpe?g|png|webp)$/.test(camps.extensioImatge||'jpg'))throw new Error('Plugin amb id o extensió invàlids.');
      return {...camps,ruta,imatge:`${carpeta}/${camps.id}_vinyeta.${camps.extensioImatge||'jpg'}`};
    });
  }
  const dictionary=Object.create(null);
  if(hiEs('src/config/idiomes/ca.js')) {
    // Només les entrades de text literal; la resta del diccionari no compta.
    const node=staticModule('src/config/idiomes/ca.js').node('default');
    for(const p of node?.properties||[]) {
      if(p.type!=='ObjectProperty'||p.computed)continue;
      const key=p.key.type==='Identifier'?p.key.name:p.key.value;
      if(p.value.type==='StringLiteral')dictionary[key]=p.value.value;
    }
  }
  const tradueix=([key,fallback])=>(typeof dictionary[key]==='string'&&dictionary[key].trim()?dictionary[key]:fallback);
  const imageOptions={origen:origin,permesos:[]};
  const routes=Object.create(null),aliases=Object.create(null),origens=Object.create(null),bodies=Object.create(null);
  const bodyFor=(route,format,content)=>{if(includeBodies)bodies[normalizedKey(route,origin)]={format,content:textPublic(content||'')};};
  const baseImage=()=>{
    const {alt,type,width,height}=CAP_SOCIAL_BASE.image;
    return {url:new URL(BASE_IMAGE,origin).href,alt,width:Number(width),height:Number(height),type};
  };
  function socialImage(value,alt,{own=false,route=''}={}) {
    const input=typeof value==='string'?{url:value}:value||{};
    if(typeof input.url==='string'&&textPublic(input.url)!==input.url)throw new Error('Imatge social amb infraestructura privada.');
    if(!confinedFile(root,path.join(root,'public',BASE_IMAGE)))throw new Error('Falta la imatge social de reserva.');
    let u=null;
    try {u=input.url?new URL(input.url,origin):null;} catch {u=null;}
    const invalid = !u || u.protocol!=='https:'||u.username||u.password||u.search||u.hash||!allowedImages.has(u.origin)
      || !/\.(?:png|jpe?g|webp)$/i.test(u.pathname)|| MITJA_PRIVAT.test(u.pathname)
      || (input.type && !/^image\/(?:png|jpeg|webp)$/.test(input.type))
      || (u.origin!==origin && !CAMI_PUBLIC_DE_STORAGE.test(u.pathname))
      || (u.origin===origin && (!u.pathname.startsWith('/assets/')||!confinedFile(root,path.join(root,'public',decodeURIComponent(u.pathname)))));
    if(invalid&&input.url&&own&&estricte)throw new Error(`Imatge social no servible a ${route}.`);
    if(invalid||(u.pathname===BASE_IMAGE&&u.origin===origin))u=new URL(BASE_IMAGE,origin);
    if(u.origin===origin) {
      const asset=confinedFile(root,path.join(root,'public',decodeURIComponent(u.pathname)));
      if(!asset||fs.statSync(asset).size>32*1024*1024)throw new Error('Imatge social absent o massa gran.');
      record(asset,fs.readFileSync(asset));
    }
    if(u.pathname===BASE_IMAGE&&u.origin===origin)return baseImage();
    const image={url:u.href,alt:plainText(input.alt||alt||'Sóc de Poble',160)||plainText(alt,160)||'Sóc de Poble'};
    if(Number.isInteger(input.width)&&input.width>0&&Number.isInteger(input.height)&&input.height>0)Object.assign(image,{width:input.width,height:input.height});
    if(/^image\/(?:png|jpeg|webp)$/.test(input.type||''))image.type=input.type;
    return image;
  }
  /* P0-SEO-UNIVERSAL · `index:false` és OpenGraph específic SENSE indexar: l'entrada porta les dos
     marques explícites (index:false i compartible:true; social-edge.mjs · esServible). `schema` és el
     @type del JSON-LD; `origen`, la classe de la ruta per a la política de fallada del prerender. */
  function add(route,{title,description,image,imageAlt,type='website',own=false,index=true,schema,origen='editorial'}) {
    const key=normalizedKey(route,origin);if(Object.hasOwn(routes,key))throw new Error(`Ruta social duplicada: ${key}`);
    const titol=plainText(title,160),descripcio=plainText(description,300);
    if(!titol||!descripcio)throw new Error(`Metadada social incompleta: ${key}`);
    routes[key]={title:titol,description:descripcio,image:socialImage(image,imageAlt||titol,{own,route:key}),type,canonical:new URL(key,origin).href,
      ...(index===false?{index:false,compartible:true}:{index:true}),...(schema?{schema}:null)};
    origens[key]=origen;
    bodyFor(key,'text','');
  }
  function alias(from,to) {
    from=normalizedKey(from,origin);to=normalizedKey(to,origin);
    if(!Object.hasOwn(routes,to)||Object.hasOwn(routes,from)||Object.hasOwn(aliases,from))throw new Error(`Àlies social invàlid: ${from}`);
    aliases[from]=to;
  }
  const blocked=(route,imatge)=>{
    if(imatge?.estat==='bloquejada')throw new Error(`Imatge social bloquejada a ${route} (${imatge.motiu}): ${imatge.ref}`);
  };
  /* Pàgines: SYSTEM_PAGES i, darrere, les de text de sections.js que no hi
     són. /wikidepoble no és cap pàgina de text: és la llista de la Wiki. */
  const seen=new Set();
  const candidates=[...SYSTEM_PAGES.map(d=>({key:d.key,href:d.href,attrs:d})),
    ...textSections.map(s=>({key:s.pageKey,href:s.path,attrs:Object.fromEntries(['visibility','status'].filter(k=>Object.hasOwn(s,k)).map(k=>[k,s[k]]))}))];
  for(const {key,href,attrs} of candidates) {
    // La safata de curadoria continua darrere de la guarda privada del Router.
    if(key==='wikidepoble'||key==='la-iaia-sabuda'||seen.has(href))continue;seen.add(href);
    const page=Object.hasOwn(PAGE_COPY,key)?PAGE_COPY[key]:null;
    if(!page||!publicMetadata(page)||!publicSeoRoute(href,attrs))continue;
    /* /page/* són fitxes públiques del sistema; les eines /notes i /xat no entren.
       /consola entra més avall per seoConsola.js (ordre del Mestre, 30-10-2026, prompt 2208, T2.1; SEO-CRIT-06). */
    const meta=metadadesDePagina(page,imageOptions);blocked(href,meta.imatge);
    add(href,{title:meta.title,description:meta.description,image:meta.image,own:true});
    bodyFor(href,'html',page.html);
    // /page/<clau> porta a la ruta pròpia (navigation.js · resolvePageSlugPath): el mateix head.
    const pageRoute=`/page/${key}`;
    if(pageRoute!==href&&resolvePageSlugPath(key)===href)alias(pageRoute,href);
  }
  if(routes['/page/descarregues'])alias('/descarregues','/page/descarregues');
  // Ordre del Mestre (30-10-2026) · /fediversity, l'adreça curta de la candidatura NLnet (App.jsx, una redirecció).
  if(routes['/page/fediversity'])alias('/fediversity','/page/fediversity');
  /* Ordre del Mestre (30-10-2026, prompt 2208, T1.2) · L'inventari de /page/<clau>
     (PAGINES_INFORMATIVES), amb la regla de PageDetailSection: una clau amb ruta
     pròpia (resolvePageSlugPath) hi redirigix i no és cap /page/ (inventari
     trencat: porta roja); esPaginaVisible és cert sempre a la web. */
  for(const key of [...PAGINES_INFORMATIVES,'node-zero']) {
    const route=`/page/${key}`,canonica=resolvePageSlugPath(key);
    if(canonica)throw new Error(`Inventari social: ${route} redirigix a ${canonica}.`);
    const page=Object.hasOwn(PAGE_COPY,key)?PAGE_COPY[key]:null;
    if(!page||Object.hasOwn(routes,route)||!publicMetadata(page)||!publicSeoRoute(route))continue;
    const meta=metadadesDePagina(page,imageOptions);blocked(route,meta.imatge);
    add(route,{title:meta.title,description:meta.description,image:meta.image,own:true});
    bodyFor(route,'html',page.html);
  }
  // Onada R14 · /receptes, l'adreça curta del receptari «Què dinem?» (App.jsx, una redirecció a /page/receptes,
  // que acaba d'entrar amb l'inventari de dalt).
  if(routes['/page/receptes'])alias('/receptes','/page/receptes');
  /* Ordre del Mestre (30-10-2026, prompt 2208, T1.1) · Les huit /plugin/<id>.
     registrePlugins.js importa el router (registreApps.js): es llig l'AST i
     només els literals de cada plugin({…}); la imatge és la regla de la fàbrica
     plugin(): `${IMATGES_PLUGINS}/${id}_vinyeta.${extensioImatge}`, 'jpg' per
     defecte. La paritat amb el registre de veres la fixa una prova del client
     (src/config/coberturaSocial.test.js). */
  for(const plugin of pluginsDelRegistre()) {
    const route=`${plugin.ruta}/${plugin.id}`;
    if(!publicSeoRoute(route))continue;
    const meta=metadadesDePlugin(plugin,imageOptions);blocked(route,meta.imatge);
    add(route,{title:meta.title,description:meta.description,image:meta.image,own:true});
  }
  /* Ordre del Mestre (30-10-2026, prompt 2208, T2.1) · /consola, les nou pàgines
     de la sala de màquines i les quatre del Govern del Mestre: el head del
     client (seoConsola.js · rutesPubliquesDeLaConsola, el que crida
     ConsolaSection). Dades JS del repositori, com les llavors. */
  if(hiEs(FONTS_CONSOLA[0])) {
    const [file]=FONTS_CONSOLA.filter(hiEs).map(sourceFile);
    const {rutesPubliquesDeLaConsola}=await import(`${pathToFileURL(file).href}?sha=${sha(fs.readFileSync(file))}`);
    if(typeof rutesPubliquesDeLaConsola!=='function')throw new Error('seoConsola.js no exporta rutesPubliquesDeLaConsola.');
    for(const {ruta,title,description,imatge,image} of rutesPubliquesDeLaConsola(imageOptions)) {
      if(!publicSeoRoute(ruta))continue;
      blocked(ruta,imatge);
      add(ruta,{title,description,image,own:true});
    }
  }
  const wiki=hiEs('src/data/wikiManifest.js')?staticModule('src/data/wikiManifest.js').get('wikiManifest'):null;
  const wikiItems=Array.isArray(wiki?.items)?wiki.items:[];
  if(wiki&&!Array.isArray(wiki.items))throw new Error('Manifest de la Wiki sense items.');
  if(publicSeoRoute('/wikidepoble')) {
    /* Ordre del Mestre (30-10-2026, prompt 2208, T1.3; QA-VES-02) · La portada que
       pinta la Wiki (PAGE_COPY[COVER_PAGE_KEYS.wiki]) pel selector compartit. */
    const clau=system.node('COVER_PAGE_KEYS')?system.get('COVER_PAGE_KEYS').wiki:'wikidepoble';
    const copyPortada=Object.hasOwn(PAGE_COPY,clau)?PAGE_COPY[clau]:null;
    blocked('/wikidepoble',portadaSocialDeLaWiki(copyPortada,imageOptions).imatge);
    const portada=metadadesDeDocumentWiki(null,'',wikiItems,{portada:copyPortada,...imageOptions});
    add('/wikidepoble',{title:portada.title,description:portada.description,image:portada.image??null,own:true});
    bodyFor('/wikidepoble','html',copyPortada?.html);
  }
  for(const [route,,titleKey,descriptionKey] of LLISTES) {
    if(publicSeoRoute(route))add(route,{title:tradueix(titleKey),description:tradueix(descriptionKey),image:null,schema:'CollectionPage'});
  }
  /* P0-SEO-UNIVERSAL · El directori /perfil: el títol i el subtítol que pinta ProfileSection, amb
     OpenGraph específic i SENSE indexar ('perfil' continua a les dos llistes de rutes sense indexar:
     el client també hi posa noindex). Només si l'arbre porta la secció. */
  {
    const [ruta,font,titol,descripcio]=LLISTA_DEL_DIRECTORI;
    if(hiEs(font)) {
      sourceFile(font);
      add(ruta,{title:tradueix(titol),description:tradueix(descripcio),image:null,index:false,schema:'CollectionPage'});
    }
  }
  /* P0-SEO-UNIVERSAL · Les verticals (/mapa, /vehicle, /animalets, /treball i /habitatge): cada ruta
     del Router que pinta SeccioVertical, amb el títol (kicker) i la descripció (subtitle) que la
     secció registra a useSEO: TEXTOS_VERTICALS, llegit de l'AST (el fitxer porta JSX i no s'executa).
     Una forma no estàtica és porta roja, com als plugins. */
  if(router&&hiEs(FONT_DE_VERTICALS)) {
    const programa=parse(fs.readFileSync(sourceFile(FONT_DE_VERTICALS),'utf8'),{sourceType:'module',plugins:['jsx']}).program;
    const sensePell=n=>{while(n?.type==='CallExpression'&&n.callee.type==='MemberExpression'&&n.callee.object.name==='Object'&&n.callee.property.name==='freeze'&&n.arguments.length===1)n=n.arguments[0];return n;};
    const text=n=>(n?.type==='StringLiteral'?n.value:n?.type==='TemplateLiteral'&&!n.expressions.length?n.quasis.map(q=>q.value.cooked).join(''):undefined);
    let taula=null;
    for(const n of programa.body)if(n.type==='ExportNamedDeclaration'&&n.declaration?.type==='VariableDeclaration')
      for(const d of n.declaration.declarations)if(d.id.name==='TEXTOS_VERTICALS')taula=sensePell(d.init);
    if(taula?.type!=='ObjectExpression')throw new Error('TEXTOS_VERTICALS no és un objecte estàtic.');
    const textos=Object.create(null);
    for(const p of taula.properties) {
      const camps=sensePell(p.value);
      if(p.type!=='ObjectProperty'||p.computed||camps?.type!=='ObjectExpression')throw new Error('Vertical no estàtica.');
      const parell=nom=>{
        const valor=sensePell(camps.properties.find(c=>c.type==='ObjectProperty'&&!c.computed&&(c.key.name||c.key.value)===nom)?.value);
        const [clau,reserva]=valor?.type==='ArrayExpression'&&valor.elements.length===2?valor.elements.map(text):[];
        if(clau===undefined||reserva===undefined)throw new Error(`Vertical no estàtica: ${nom}.`);
        return [clau,reserva];
      };
      textos[p.key.name||p.key.value]={kicker:parell('kicker'),subtitle:parell('subtitle')};
    }
    for(const ruta of router.rutes) {
      const ambit=ruta.component===COMPONENT_VERTICAL?ruta.props.ambit:null;
      if(!ambit||/[:*]/.test(ruta.patro)||Object.hasOwn(routes,ruta.patro)||!publicSeoRoute(ruta.patro))continue;
      if(!Object.hasOwn(textos,ambit))throw new Error(`Vertical sense textos: ${ambit}.`);
      add(ruta.patro,{title:tradueix(textos[ambit].kicker),description:tradueix(textos[ambit].subtitle),image:null,schema:'CollectionPage'});
    }
  }
  const deLlavor=new Map();
  const poblesDeLlavor=[];
  for(const [section,rel,name] of LLAVORS) {
    if(!hiEs(rel))continue;
    const file=fontExecutada(rel);
    // Les llavors són dades JS del repositori (com les executa el build de Vite).
    const valor=(await import(`${pathToFileURL(file).href}?sha=${sha(fs.readFileSync(file))}`))[name];
    // P0-60 · Una publicació sola (l'article del Mur) compta com una llista d'un element.
    const items=Array.isArray(valor)?valor:(valor&&typeof valor==='object'?[valor]:null);
    if(!items)throw new Error(`Llavor sense llista: ${rel}#${name}`);
    if(section==='pobles')poblesDeLlavor.push(...items.filter(item=>item&&typeof item==='object'&&publicMetadata(item)));
    for(const item of items) {
      if(!item||typeof item!=='object'||!publicMetadata(item))continue;
      if(typeof item.id!=='string'||!ID_DETALL.test(item.id))throw new Error(`ID de llavor invàlid a ${rel}.`);
      const route=`/${section}/${item.id}`;
      const meta=metadadesDeDetall(section,item,imageOptions);
      if(!meta)throw new Error(`Llavor sense regla de detall: ${section}.`);
      blocked(route,meta.imatge);
      // Un OpenGraph compartible no autoritza indexar una fitxa de poble
      // de plantilla: la mateixa política del manifest SEO i del navegador.
      add(route,{title:meta.title,description:meta.description,image:meta.image,type:TIPUS_DE_LLAVOR[section]||'website',own:true,index:publicSeoRoute(route,item)});
      if(section==='mur')bodyFor(route,'html',typeof item.content==='string'?item.content:'');
      const key=normalizedKey(route,origin);deLlavor.set(key.toLowerCase(),key);
    }
  }
  /* v1.2.26 (IDEA-370 i IDEA-360; les rutes de G26-2) · /categoria/:slug, /etiqueta/:slug i /comarca/:slug. Com les
     verticals, només amb un Router que munta el patró exacte, i amb el head que registra el client (useSEO):
       · el catàleg editorial FINIT (PAGINES_EDITORIALS_TAXONOMIA: les 12 Categories de Sistema i les etiquetes
         comunes), resolt amb resolPaginaEditorialTaxonomia com PaginaEditorialEtiqueta: «H1 · H2», l'entradeta i la
         targeta genèrica, indexable. Les edicions del CMS (personalitzacio, remota) no hi arriben, com cap dada
         remota. Una pàgina automàtica (D3: una etiqueta fora del catàleg amb cards) depén del Mur i no es prerenderitza;
       · les comarques dels pobles públics de la llavor, resoltes amb resolComarcaPerSlug com PaginaComarca:
         «<comarca> · Xarxa de Pobles» i l'entradeta, en valencià; indexable si té pobles (si es resol, en té).
     Les dades s'executen per fontExecutada: elles i els seus imports, a l'evidència. */
  const muntada=patrons=>Boolean(router)&&patrons.every(patro=>router.rutes.some(r=>r.patro===patro));
  const executa=async rel=>{const file=fontExecutada(rel);return import(`${pathToFileURL(file).href}?sha=${sha(fs.readFileSync(file))}`);};
  {
    const {patrons,component,dades}=PAGINES_DE_TAXONOMIA.editorials;
    if(muntada(patrons)&&hiEs(component)&&hiEs(dades)) {
      sourceFile(component);
      const {PAGINES_EDITORIALS_TAXONOMIA:pagines,resolPaginaEditorialTaxonomia:resol}=await executa(dades);
      if(!Array.isArray(pagines)||typeof resol!=='function')throw new Error(`Catàleg editorial de taxonomia invàlid: ${dades}.`);
      for(const pagina of pagines) {
        const route=`/${pagina?.tipus}/${pagina?.slug}`;
        const editorial=resol(route);
        if(!editorial||`/${editorial.tipus}/${editorial.slug}`!==route||!patrons.includes(`/${editorial.tipus}/:slug`))throw new Error(`Inventari de taxonomia trencat: ${route}.`);
        if(!publicSeoRoute(route))continue;
        add(route,{title:`${editorial.h1} · ${editorial.h2}`,description:editorial.entradeta,image:null,index:true,schema:'CollectionPage'});
      }
    }
  }
  {
    const {patrons,component,dades,territori,textos}=PAGINES_DE_TAXONOMIA.comarques;
    if(muntada(patrons)&&poblesDeLlavor.length&&[component,dades,territori,textos].every(hiEs)) {
      sourceFile(component);
      const [{resolComarcaPerSlug},{comarcaDelPoble},{textosTaxonomiaV26,entradetaDeComarca}]=await Promise.all([dades,territori,textos].map(executa));
      const tx=typeof textosTaxonomiaV26==='function'?textosTaxonomiaV26('ca'):null;
      if(typeof resolComarcaPerSlug!=='function'||typeof comarcaDelPoble!=='function'||typeof tx?.taxonomiaV26XarxaPobles!=='string'
        ||typeof tx?.taxonomiaV26ComarcaEntradeta!=='string')throw new Error('Fonts de les pàgines de comarca invàlides.');
      for(const slug of [...new Set(poblesDeLlavor.map(comarcaDelPoble).filter(Boolean))].sort()) {
        const comarca=resolComarcaPerSlug(slug,poblesDeLlavor);
        if(!comarca?.pobles?.length)continue;
        const route=`/comarca/${encodeURIComponent(comarca.slug)}`;
        if(!publicSeoRoute(route))continue;
        // Integrador C1-3 · La mateixa entradeta que el client (entradetaDeComarca: «del Comtat», «de l'Alacantí»).
        const description=typeof entradetaDeComarca==='function'?entradetaDeComarca(comarca.nom,'ca'):tx.taxonomiaV26ComarcaEntradeta.replace('{comarca}',()=>comarca.nom);
        add(route,{title:`${comarca.nom} · ${tx.taxonomiaV26XarxaPobles}`,description,
          image:null,index:true,schema:'CollectionPage'});
      }
    }
  }
  const wikiBodies=new Map();
  if(includeBodies) {
    const guarda=(file,raw,skill=false)=>{
      if(raw===null)return;
      record(file,fs.readFileSync(file));
      if(Buffer.byteLength(raw)>MAX_FILE)throw new Error('Font Wiki massa gran.');
      const parsed=parseFrontmatter(raw);
      if(parsed.malformed||parsed.errors.length||!publicMetadata(parsed.data))return;
      const base=skill?`${path.basename(path.dirname(file))}_SKILL`:path.basename(file,'.md');
      const id=idDeDocumentWiki(base);if(!id)throw new Error('Identitat física Wiki invàlida.');
      if(wikiBodies.has(id))throw new Error(`Identitat física Wiki duplicada: ${id}`);
      wikiBodies.set(id,{body:textPublic(parsed.body||''),noindex:publicWikiFlags(parsed.data).noindex===true});
    };
    for(const file of publicWikiFiles(root,{extensions:['.md']}))guarda(file,readPublicWikiFile(root,file));
    const skills=projectaSkills(root);
    for(const file of publicSkillFiles(root)) {
      const name=path.basename(path.dirname(file));
      if(skills.fitxers.has(name))guarda(file,skills.fitxers.get(name),true);
    }
  }
  const ids=new Set();
  for(const item of wikiItems) {
    const id=idDeDocumentWiki(item?.id);
    if(!id)throw new Error('Identitat Wiki invàlida al manifest.');
    if(ids.has(id))throw new Error(`Identitat Wiki duplicada: ${id}`);ids.add(id);
    if(!atributsPublics(item.attributes)||(includeBodies&&!wikiBodies.has(id)))continue;
    // El mateix head que WikiDetail (seoWiki.js): H1, H2 o descripció, i la imatge de SOCIAL_IMAGES.
    const meta=metadadesDeDocumentPublic(item,{...imageOptions,imatges:SOCIAL_IMAGES});
    const route=`/wikidepoble?${new URLSearchParams({item:id})}`;
    if(meta.imatge)blocked(route,meta.imatge);
    /* v1.2.26 · D4 Opció B · L'esborrany es comparteix (OpenGraph) però no s'indexa: index:false porta
       compartible:true i social-edge.mjs hi emet el meta robots noindex. La mateixa regla que seo-routes.json. */
    add(route,{title:meta.title,description:meta.description,image:meta.image,type:'article',own:true,
      index:publicSeoRoute(route,item.attributes)&&item.noindex!==true&&(!includeBodies||!wikiBodies.get(id).noindex)});
    if(includeBodies)bodyFor(route,'markdown',wikiBodies.get(id).body);
  }
  // Les fitxes existents: /page/:slug/:itemSlug usa l'id, no el camp slug del cartell.
  const herbariFont='src/data/patrimoni/herbariLaTorre117.js';
  if(router?.rutes.some(r=>r.patro==='/page/:slug/:itemSlug')&&hiEs(herbariFont)) {
    const herbari=staticModule(herbariFont,{literalOnly:true});
    let node=herbari.node('ESPECIES_HERBARI_LA_TORRE_117');
    while(node?.type==='CallExpression') {
      if(node.callee?.object?.name==='Object'&&node.callee.property?.name==='freeze')node=node.arguments[0];
      else if(node.callee?.property?.name==='map'&&node.callee.object?.type==='ArrayExpression')node=node.callee.object;
      else throw new Error('Herbari fora del contracte literal.');
    }
    const plantes=herbari.literal(node);
    if(!Array.isArray(plantes))throw new Error('Herbari sense inventari literal.');
    for(const item of plantes) {
      if(!ID_DETALL.test(item.id||''))throw new Error('Identificador d’herbari invàlid.');
      const route=`/page/herbari/${item.id}`;if(!publicSeoRoute(route,item))continue;
      const title=`${item.nomValencia} · Herbari de La Torre`;
      const description=`${item.nomCientific}. Transcripció documental; taxonomia pendent de revisió. Els usos tradicionals no són recomanacions de consum.`;
      add(route,{title,description,image:routes['/page/herbari']?.image,type:'article',own:true});
      const camps=[['Número',item.ordre],['Nom valencià',item.nomValencia],['Nom castellà',item.nomCastella],['Nom anglés',item.nomAngles],['Nom científic literal',item.nomCientific],['Usos transcrits',Array.isArray(item.usosTranscrits)?item.usosTranscrits.join(', '):Array.isArray(item.usos)?item.usos.join(', '):''],['Zona',item.zonaHerbari],['Font documental',item.font?.document],['Pàgina',item.font?.pagina]];
      bodyFor(route,'text',camps.filter(([,v])=>v!==undefined&&v!==null&&v!=='').map(([k,v])=>`${k}: ${v}`).join('\n\n')+'\n\nNo mengeu cap planta sense consell expert. Esta fitxa conserva la transcripció documental i no incorpora encara els estudis acadèmics pendents de revisió.');
    }
  }
  if(!Array.isArray(publicSnapshot)||publicSnapshot.length>100000)throw new Error('Snapshot públic invàlid.');
  if(Buffer.byteLength(JSON.stringify(publicSnapshot))>MAX_SNAPSHOT)throw new Error('Snapshot públic massa gran.');
  for(const item of publicSnapshot) {
    if(!item||item.visibility!=='public'||item.status!=='published'||!SOCIAL_SECTIONS.has(item.sectionId))continue;
    if(typeof item.id!=='string'||!item.id||item.id.length>160||/[\u0000- /?#\\]/.test(item.id))throw new Error('ID de publicació invàlid.');
    if(item.origen!==undefined&&item.origen!=='veinal')throw new Error('Origen de publicació invàlid.');
    const route=`/${item.sectionId}/${encodeURIComponent(item.id)}`;
    // QA-H04 · La remota substituïx la llavor del mateix camí, també amb altres majúscules (mai una pàgina, una llista ni la Wiki).
    const plegada=normalizedKey(route,origin).toLowerCase();
    if(deLlavor.has(plegada)){delete routes[deLlavor.get(plegada)];delete origens[deLlavor.get(plegada)];delete bodies[deLlavor.get(plegada)];deLlavor.delete(plegada);}
    /* P0-SEO-UNIVERSAL (P1) · Una publicació del Mur d'origen veïnal (llig_mur_public) es cou en estàtic i
       una revocació no hi arriba fins a la release següent: entra SENSE indexar i amb la targeta genèrica
       (la projecció pública no porta cap imatge). */
    if(item.origen==='veinal')add(route,{title:item.title,description:item.description,image:null,type:'article',index:false,origen:'veinal'});
    else add(route,{title:item.title,description:item.description,image:item.image,imageAlt:item.imageAlt,type:'article',own:strictSnapshot});
  }
  if(publicSnapshot.length)sources.set('projection:public-section-submissions',sha(JSON.stringify(publicSnapshot)));
  /* P0-60 / IDEA-191 · /page/<clau> que navigation.js porta a una publicació del Mur: el mateix head
     que la publicació (de llavor o remota, que ja ha substituït la llavor del mateix camí). Una clau
     que navigation.js ja no porta al Mur és un inventari trencat (porta roja); una destinació que no
     és al manifest (un arbre sense la llavor) no hi entra, com una font absent. La prova de l'arbre de
     veres (build-social-manifest.test.mjs) fixa que l'àlies hi és. */
  for(const key of PAGINES_A_PUBLICACIONS) {
    const desti=resolvePageSlugPath(key);
    if(!desti||!/^\/mur\//.test(desti))throw new Error(`Àlies de publicació sense ruta del Mur: /page/${key}.`);
    const clau=Object.keys(routes).find(ruta=>ruta.toLowerCase()===normalizedKey(desti,origin).toLowerCase());
    if(clau)alias(`/page/${key}`,clau);
  }
  /* P0-SEO-UNIVERSAL · Les fitxes públiques: les identitats del paquet (sempre) i les entitats del
     directori (els elements 'perfil' del snapshot), amb la canònica única de cada una i els seus àlies
     en cada família del Router, per slug i per id. Mai llança per una dada d'un veí: un camí que es
     perd ix al rebut (evidence.perfils). Una imatge 'bloquejada' d'una identitat del paquet sí que és
     porta roja (és editorial); la d'una entitat del directori cau a la targeta genèrica (own:false). */
  let perfils=null;
  if(router) {
    const elements=publicSnapshot.filter(item=>item&&item.sectionId==='perfil'&&item.visibility==='public'&&item.status==='published');
    for(const element of elements)if(!esElementDePerfil(element,metadadesPerfil.FORMA_UUID))throw new Error('Element de perfil invàlid al snapshot.');
    const privades=new Set(router.privades);
    const indexable=ruta=>publicSeoRoute(ruta)&&!privades.has(String(ruta).replace(/^\/+/,'').split(/[/?#]/)[0]);
    const pla=rutesDePerfils({elements,families:router.families,moduls:{metadades:metadadesPerfil,paquet:paquetPerfils},opcions:imageOptions,indexable});
    const conflictes=[...pla.conflictes];
    for(const fitxa of pla.canoniques) {
      if(Object.hasOwn(routes,fitxa.ruta)||Object.hasOwn(aliases,fitxa.ruta)){conflictes.push({cami:fitxa.ruta,de:fitxa.id,motiu:'el camí ja és d’una altra ruta del manifest'});continue;}
      const delPaquet=fitxa.origen==='paquet';
      if(delPaquet)blocked(fitxa.ruta,fitxa.imatge);
      add(fitxa.ruta,{title:fitxa.title,description:fitxa.description,image:fitxa.image,imageAlt:fitxa.imageAlt,type:'website',own:delPaquet,
        index:fitxa.index,schema:fitxa.schema,origen:fitxa.origen});
    }
    let nAlies=0;
    for(const [cami,canonica] of pla.alies) {
      if(!Object.hasOwn(routes,canonica)||Object.hasOwn(routes,cami)||Object.hasOwn(aliases,cami)){conflictes.push({cami,de:canonica,motiu:'àlies sense destí o ja ocupat'});continue;}
      alias(cami,canonica);nAlies+=1;
    }
    perfils={canoniques:pla.canoniques.filter(f=>Object.hasOwn(routes,f.ruta)).map(f=>({ruta:f.ruta,origen:f.origen,id:f.id})),alies:nAlies,conflictes,avisos:pla.avisos};
    /* Els àlies que el Router redirigix, de manera estàtica, a una ruta del manifest (/esdeveniments a
       /calendari, /wiki i /skills a /wikidepoble, /ia a /anima, /realitat a /iaia): el mateix head que
       el destí, amb el seu canonical. Els de sempre (/descarregues, /fediversity, /receptes) ja hi són. */
    const destiAlManifest=desti=>(Object.hasOwn(routes,desti)?desti:Object.hasOwn(aliases,desti)?aliases[desti]:null);
    for(const ruta of router.rutes) {
      const desti=ruta.redireccio?.desti;
      if(!desti||ruta.condicional||ruta.guarda||/[:*]/.test(ruta.patro)||ruta.patro==='/')continue;
      const final=destiAlManifest(desti);
      if(final&&!Object.hasOwn(routes,ruta.patro)&&!Object.hasOwn(aliases,ruta.patro))alias(ruta.patro,final);
    }
    /* Les adreces /page/<clau> que navigation.js (PAGE_ROUTE_MAP) porta a una ruta del manifest i que
       encara no hi eren (/page/el-projecte, /page/ia, /page/privadesa, /page/projecte-fediversity…). */
    for(const clau of Object.keys(navegacio.PAGE_ROUTE_MAP||{})) {
      const cami=`/page/${clau}`,final=destiAlManifest(resolvePageSlugPath(clau));
      if(final&&final!==cami&&!Object.hasOwn(routes,cami)&&!Object.hasOwn(aliases,cami))alias(cami,final);
    }
  }
  for(const [file,digest] of sourcePaths)if(sha(fs.readFileSync(file))!==digest)throw new Error('Una font ha canviat durant el build; regenereu el manifest.');
  const manifest={schema:'sdp.social-manifest.v1',origin,routes:Object.fromEntries(Object.entries(routes).sort(([a],[b])=>a.localeCompare(b))),aliases:Object.fromEntries(Object.entries(aliases).sort(([a],[b])=>a.localeCompare(b)))};
  const inputSources=Object.fromEntries([...sources].sort(([a],[b])=>a.localeCompare(b)));
  const evidence={hashSrc:sha(JSON.stringify(inputSources)),hashManifest:sha(JSON.stringify(manifest)),sources:inputSources,
    // P0-SEO-UNIVERSAL · La classe de cada ruta ('paquet', 'editorial' o 'veinal') i el rebut de les fitxes.
    origens:Object.fromEntries(Object.keys(manifest.routes).map(clau=>[clau,origens[clau]||'editorial'])),...(perfils?{perfils}:null)};
  if(includeBodies) {
    const hashes=Object.fromEntries(Object.keys(manifest.routes).map(key=>[key,sha(JSON.stringify(bodies[key]))]));
    evidence.hashBodies=sha(JSON.stringify(hashes));evidence.bodies=hashes;
    return {manifest,evidence,bodies};
  }
  return {manifest,evidence};
}

/** El --snapshot de les CLI (aquesta i prerender-social.mjs): un .json regular de 8 MiB com a màxim. */
export function llegixSnapshot(fitxer) {
  const st=fs.lstatSync(fitxer);
  if(!st.isFile()||st.size>MAX_SNAPSHOT||!fitxer.endsWith('.json'))throw new Error('El snapshot ha de ser un JSON regular de 8MiB com a màxim.');
  return JSON.parse(fs.readFileSync(fitxer,'utf8'));
}

async function main(argv) {
  const args={};
  for(let i=0;i<argv.length;i+=2) {
    const k=argv[i];if(!['--root','--origin','--out','--evidence','--snapshot','--policy-root'].includes(k)||!argv[i+1]||args[k])throw new Error('Ús: --root RUTA --origin HTTPS [--out JSON] [--evidence JSON] [--snapshot JSON]');args[k]=argv[i+1];
  }
  const publicSnapshot=args['--snapshot']?llegixSnapshot(args['--snapshot']):[];
  const result=await buildSocialManifest({root:args['--root'],origin:args['--origin'],policyRoot:args['--policy-root']||args['--root'],publicSnapshot});
  const json=JSON.stringify(result.manifest,null,2)+'\n';
  if(args['--out'])fs.writeFileSync(args['--out'],json);else process.stdout.write(json);
  if(args['--evidence'])fs.writeFileSync(args['--evidence'],JSON.stringify(result.evidence,null,2)+'\n');
}
if(process.argv[1]&&path.resolve(process.argv[1])===fileURLToPath(import.meta.url))main(process.argv.slice(2)).catch(e=>{console.error(e.message);process.exitCode=1;});
