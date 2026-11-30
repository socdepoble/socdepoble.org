import { Suspense, useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { LayoutGrid, List, Rows3 } from 'lucide-react';
import { UniversalCard, Boto } from '../PedraSeca/index.js';
import { Link, useLocation, useNavigate, useSearchParams } from '../../app/contexts/RouterContext';
import NotFoundPage from '../../pages/NotFoundPage.jsx';
import { DefaultItemCard, UniversalWorkspace } from './workspace/UniversalWorkspace.jsx';
import { useAppGrid } from '../layout/AppGridShell.jsx';
import { useUIActionsOpcional } from '../../app/contexts/UIContext';
import { textosCatalegWorkspace } from './workspace/textosCatalegWorkspace.js';
import { useProjeccionsCatalegContext } from './workspace/ProjeccionsCatalegContext.js';
import { capturaFontCataleg, itemWorkspaceDeProjeccio, perDestiCataleg, projeccioCatalegDe, rutaDeFitxaCataleg } from '../../data/projeccionsCataleg.js';
import SelectorDestinsPublicacio from './workspace/SelectorDestinsPublicacio.jsx';

import { fusionaModelProjeccionsCataleg } from '../../data/modelProjeccionsCataleg.js';
import DetallCataleg from './workspace/DetallCataleg.jsx';
import { desaVista, vistaDesada } from './workspace/vistaCataleg.js';
import { useModeracio } from '../PedraSeca/hooks/moderacioDePoble.js';
import { BarreraDelTrosAccessori, lazyRoute } from '../../apps/plataforma/lazyRoute.js';

/* Gauntlet v1.2.13 · lazyRoute i la barrera del tros accessori: si el tros no carrega, el catàleg continua. */
const PanellIncidenciesPublicacioCas = lazyRoute(() => import('./workspace/PanellIncidenciesPublicacioCas.jsx'));
/* IDEA-367 (v1.2.26) · Modal dual «Afig Catàleg / Fitxa» en diferit (+0 B nucli WP). */
const ModalAfigCataleg = lazyRoute(() => import('./workspace/ModalAfigCataleg.jsx'));
import { textosCatalegAfigV26 } from './workspace/i18nCatalegAfigV26.js';
import { BotoModeracio } from '../PedraSeca/organismes/Moderacio.jsx';
import { filtraElementsBloquejats } from '../../config/moderacio.js';
import { useTextCanonicCataleg } from '../../hooks/useTextCanonicCataleg.js';
import { objecteDeProjeccioCataleg } from '../../data/fitxesCanoniquesCataleg.js';

/* Fitxa Gestor F4 (R15b) · CatalegWorkspace és un consumidor del primitiu
   UniversalWorkspace (com NotesSection o PerfilShell) i, per tant, viu fora
   del mòdul src/components/universal/workspace: dins del mòdul només el
   primitiu exposa el slot renderItem (contracte T50). La façana del mòdul
   (workspace/index.js) el continua exportant per a les apps. */

/* PRIVADESA-01 (R15b) · El ⋮ de denúncia i bloqueig d'una referència d'altri a la barra del detall, com el de la
   barra d'una publicació del Mur (PageFrame · ambModeracio), o undefined. Hi és en les dues vistes: la rajola és massa
   petita per al menú (la targeta retalla el que en sobreix) i només la targeta de la Llista el porta. */
function botoModeracioDe(moderacio, objecte, titol) {
  const objectiu = objecte && moderacio?.disponible === true ? moderacio.objectiuDeTargeta?.(objecte) ?? null : null;
  if (!objectiu) return undefined;
  return <BotoModeracio titol={typeof titol === 'string' ? titol : ''} nomAutor={objectiu.autor?.nom} tipusObjectiu={objectiu.tipus}
    potBloquejar={moderacio.potBloquejar === true && objectiu.bloquejable === true}
    onTria={(via, obridor) => (via === 'bloqueja' ? moderacio.demanaBloqueig(objectiu, obridor) : moderacio.demanaDenuncia(objectiu, obridor))} />;
}

/* USA-01 · Les tecles d'un recorregut de la columna 2 (IDEA-58): la fitxa es
   desplaça a la vista, però el focus continua a la llista. */
const TECLES_DE_RECORREGUT = new Set(['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Home', 'End', 'PageUp', 'PageDown']);
const movimentReduit = () => {
  try { return globalThis.matchMedia?.('(prefers-reduced-motion: reduce)')?.matches === true; } catch { return false; }
};
const enfocable = node => Boolean(node?.isConnected) && !node.closest('[inert], [hidden], [aria-hidden="true"]');
/* Les barres enganxades de la pàgina (la blava i la taronja de PageFrame en
   «ample») tapen el principi del detall: la fitxa s'hi col·loca davall. Només
   es miren els germans anteriors dels ascendents de la fitxa, no tot el DOM. */
function capcalEnganxat(arrel, objectiu) {
  let alcada = 0;
  for (let node = objectiu; node && node !== arrel; node = node.parentElement) {
    for (let germa = node.previousElementSibling; germa; germa = germa.previousElementSibling) {
      const estil = globalThis.getComputedStyle?.(germa);
      if (estil?.position !== 'sticky') continue;
      const dalt = Number.parseFloat(estil.top);
      if (Number.isFinite(dalt) && dalt >= 0) alcada = Math.max(alcada, dalt + germa.getBoundingClientRect().height);
    }
  }
  return alcada;
}
/* Una correcció més gran que les dues barres vol dir que la persona ja s'ha mogut. */
const LIMIT_DE_CORRECCIO = 240;
function desplaca(arrel, top, behavior) {
  if (typeof arrel.scrollTo === 'function') arrel.scrollTo({ top: Math.max(0, top), behavior });
  else arrel.scrollTop = Math.max(0, top);
}
/* El node principal d'un element de la columna 2, sense escapar cap id. */
function elementDeLaLlista(arrel, id) {
  if (!arrel || id == null) return null;
  return [...arrel.querySelectorAll('[data-element]')].find(node => node.getAttribute('data-element') === String(id)
    && node.matches('button, a[href]')) ?? null;
}
/* K18-CL-R6.2-03 · La regla de focusLliure del Xat i del Lector: el focus és lliure per a la fila si és al body o
   al main#main-content que la conté, el destí d'App en canviar de ruta. Dins d'una ombra, null pot ser un camp de
   l'amfitrió: no es toca. */
function focusLliureDeLaFila(fila) {
  const actiu = fila.getRootNode().activeElement;
  if (!actiu) return false;
  return actiu === fila.ownerDocument.body || (actiu.id === 'main-content' && actiu.contains(fila));
}

function resolSeleccioDeSlug(itemSlug, categories, items) {
  if (!itemSlug) return null;
  const cat = categories.find(c => (c.expandOnSelect || c.slugRuta) && (c.slugRuta || c.id) === itemSlug);
  if (cat) return { trobat: true, categoryId: cat.id, itemId: null };
  const exemplars = items.filter(it => !it.portadaLlibre);
  const directe = exemplars.find(it => (it.slugRuta || String(it.id)) === itemSlug || String(it.id) === itemSlug);
  const perArbre = !directe ? exemplars.filter(it => it.arbre?.id === itemSlug) : [];
  const item = directe || (perArbre.length === 1 ? perArbre[0] : null);
  if (!item) return { trobat: false, categoryId: '__all__', itemId: null };
  const catFulla = categories.find(c => c.parentId != null && item.categoryIds?.includes(c.id))?.id;
  const catUnica = !catFulla && Array.isArray(item.categoryIds) && item.categoryIds.length === 1
    ? categories.find(c => c.id === item.categoryIds[0])?.id
    : null;
  const catLlibre = catFulla
    ?? item.llibre?.id
    ?? categories.find(c => c.expandOnSelect && item.categoryIds?.includes(c.id))?.id
    ?? catUnica
    ?? '__all__';
  return { trobat: true, categoryId: catLlibre, itemId: item.id };
}

/* IDEA-409 (v1.2.28) · Una subcarpeta és un capítol d'un llibre: una categoria amb pare (els apartats de «Què dinem?»,
   els filtres d'un llibre d'Arbres) o una categoria plana que el model declara capítol (`capitol: true`: els usos de
   l'Herbari, que es queden a la Columna 1 com sempre). La carpeta principal del llibre, «Tots» i les altres categories
   planes no ho són. */
const esCapitol = cat => Boolean(cat && (cat.parentId != null || cat.capitol === true));
export function esSubcarpetaDelCataleg(categories, categoryId) {
  if (categoryId == null || categoryId === '__all__' || !Array.isArray(categories)) return false;
  return esCapitol(categories.find(c => c?.id === categoryId));
}

/* VER-9 §4.1.3 · Les entrades de compatibilitat d'una fitxa: ?fitxa= (rutaDeFitxaCataleg) i ?item= (els emissors
   antics d'Arbres Monumentals). La primera que hi és mana. */
const PARAMETRES_DE_FITXA = Object.freeze(['fitxa', 'item']);
function fitxaDeLaConsulta(searchParams) {
  for (const clau of PARAMETRES_DE_FITXA) {
    const valor = searchParams.get(clau);
    if (valor) return valor;
  }
  return null;
}

function categoriaConteElement(categoryId, item, categories, inclouDescendents) {
  if (!categoryId || !item) return false;
  if (categoryId === '__all__') return true;
  const ids = Array.isArray(item.categoryIds) ? item.categoryIds : [];
  if (ids.includes(categoryId)) return true;
  if (!inclouDescendents) return false;
  const fills = new Set([categoryId]);
  let canvi = true;
  while (canvi) {
    canvi = false;
    for (const cat of categories) {
      if (cat?.parentId != null && fills.has(cat.parentId) && !fills.has(cat.id)) {
        fills.add(cat.id);
        canvi = true;
      }
    }
  }
  return ids.some(id => fills.has(id));
}

/** One catalogue shell; the domain retains its data, actions and inline page. */
export default function CatalegWorkspace({ id, model, labels, renderDetail, ruta, privateItems = false, font = null, destiPublicacio = null, permetreEdicioDestins = false, navegacioLlibres = null, inclouDescendents = false, afegirCataleg = false, permetreAfigCataleg = false, itemSlug = null, sincronitzaRuta = false, avisLlista = null, ajustosAddicionals = null }) {
  const ui = useUIActionsOpcional();
  const textos = textosCatalegWorkspace(ui?.language);
  const textosAfig = textosCatalegAfigV26(ui?.language);
  const [modalAfigObert, setModalAfigObert] = useState(false);
  const [modalAfigMuntat, setModalAfigMuntat] = useState(false);
  /* USA-05 · La vista persistix per superfície (vistaCataleg.js). */
  const [vista, setVistaViva] = useState(() => vistaDesada(id));
  const setVista = useCallback(nova => { setVistaViva(nova); desaVista(id, nova); }, [id]);
  const location = useLocation();
  const navega = useNavigate();
  const [searchParams, setSearchParams] = useSearchParams();
  const publicacio = useProjeccionsCatalegContext();
  /* PRIVADESA-01 (R15b) · Com el Mur moderat: sense el que has bloquejat (filtraElementsBloquejats, abans de
     passar a element del workspace, que ja no porta qui signa), amb el text canònic de l'Herbari, el Banc de
     llavors i Què dinem? (mai el de la fila) i amb la via de denúncia i bloqueig a cada referència d'altri. */
  const moderacio = useModeracio();
  const esBloquejat = moderacio?.esElementBloquejat ?? null;
  const files = useMemo(() => filtraElementsBloquejats(perDestiCataleg(publicacio.projeccions, destiPublicacio,
    { ownerId: publicacio.ownerId, privat: privateItems }), esBloquejat),
    [publicacio.projeccions, publicacio.ownerId, destiPublicacio, privateItems, esBloquejat]);
  const canoniques = useTextCanonicCataleg(files, ui?.language);
  const visibles = useMemo(() => canoniques.map(fila => {
    const item = itemWorkspaceDeProjeccio(fila);
    return item && { ...item, objecte: objecteDeProjeccioCataleg(fila, publicacio.ownerId, textos.autoriaReferencia) };
  }).filter(item => item && !model.items.some(original => (
    item.projeccio.font.font === font && String(original.id) === item.projeccio.font.id
  ) || (original.fontImportada?.font === item.projeccio.font.font
    && original.fontImportada.id === item.projeccio.font.id))),
    [canoniques, publicacio.ownerId, textos.autoriaReferencia, font, model.items]);
  const modelAmbProjeccions = useMemo(() => fusionaModelProjeccionsCataleg(model, visibles, textos.publishedLabel), [model, visibles, textos.publishedLabel]);

  const resolucioSlug = useMemo(
    () => resolSeleccioDeSlug(itemSlug, modelAmbProjeccions.categories, modelAmbProjeccions.items),
    [itemSlug, modelAmbProjeccions.categories, modelAmbProjeccions.items]
  );
  const catalegQuery = searchParams.get('cataleg');
  const fitxaQuery = navegacioLlibres && Object.hasOwn(navegacioLlibres, 'fitxaInicial')
    ? navegacioLlibres.fitxaInicial : fitxaDeLaConsulta(searchParams);
  const fitxaEnllacada = resolucioSlug ? resolucioSlug.itemId : fitxaQuery;
  const categoriaCatalegQuery = catalegQuery && modelAmbProjeccions.categories.some(c => c.id === catalegQuery || c.slugRuta === catalegQuery)
    ? modelAmbProjeccions.categories.find(c => c.id === catalegQuery || c.slugRuta === catalegQuery).id
    : null;
  const categoriaInicial = resolucioSlug ? resolucioSlug.categoryId : (navegacioLlibres?.categoriaInicial ?? categoriaCatalegQuery ?? '__all__');
  const [selection, setSelection] = useState({ categoryId: categoriaInicial, itemId: fitxaEnllacada });
  /* USA-01, USA-03 · Què ha de fer el detall després del pintat següent:
     obrir una fitxa (desplaçar-la a la vista i, si l'origen és un gest o un
     enllaç profund, enfocar-ne el títol) o tancar-la (tornar el focus a
     l'element de la llista). `n` fa única cada petició; `atesa` evita que un
     remuntatge del detall la repetisca. */
  const [peticio, setPeticio] = useState(null);
  const serial = useRef(0);
  const atesa = useRef(0);
  const demana = useCallback((tipus, itemId, focus, desDeLaPortada = false) => {
    serial.current += 1;
    setPeticio({ tipus, id: String(itemId), focus, desDeLaPortada, n: serial.current });
  }, []);
  /* IDEA-378 (K9, integració CL27-3) · La fila «Portada del llibre» de la Columna 2 obri la portada del llibre
     com un gest: sempre demana 'portada' (en «estret» tanca el panell, torna a dalt i porta el focus al títol del
     detall). La marca `portadaOberta` diu al domini que la selecció ve d'eixa fila i dura fins al canvi següent. */
  const [portadaOberta, setPortadaOberta] = useState(false);
  const categoriesRef = useRef(modelAmbProjeccions.categories);
  categoriesRef.current = modelAmbProjeccions.categories;
  const itemsRef = useRef(modelAmbProjeccions.items);
  itemsRef.current = modelAmbProjeccions.items;
  const resolucioSlugRef = useRef(resolucioSlug);
  resolucioSlugRef.current = resolucioSlug;
  const ultimItemLocalRef = useRef(null);
  useEffect(() => {
    setSelection(current => {
      const catActual = categoriesRef.current.find(c => c.id === current.categoryId);
      const mantindreSub = fitxaEnllacada == null
        && catActual?.parentId != null
        && catActual.parentId === categoriaInicial;
      const itemEnllacat = fitxaEnllacada != null
        ? itemsRef.current.find(x => String(x.id) === String(fitxaEnllacada))
        : null;
      const mantindreCatItem = itemEnllacat != null
        && categoriaConteElement(current.categoryId, itemEnllacat, categoriesRef.current, inclouDescendents);
      const nextCategoryId = (mantindreSub || mantindreCatItem) ? current.categoryId : categoriaInicial;
      if (current.categoryId === nextCategoryId && current.itemId === fitxaEnllacada) return current;
      return { categoryId: nextCategoryId, itemId: fitxaEnllacada };
    });
    const res = resolucioSlugRef.current;
    if (fitxaEnllacada) {
      if (ultimItemLocalRef.current === String(fitxaEnllacada)) {
        ultimItemLocalRef.current = null;
      } else {
        demana('obri', fitxaEnllacada, true);
      }
    } else {
      ultimItemLocalRef.current = null;
      if (res?.trobat && res.categoryId !== '__all__') demana('portada', res.categoryId, false);
    }
  }, [fitxaEnllacada, categoriaInicial, itemSlug, inclouDescendents, demana]);

  const sincronitzaUrl = useCallback((nextCategoryId, nextItemId) => {
    if (!sincronitzaRuta || !ruta) return;
    let cami = ruta;
    if (nextItemId != null) {
      const trobat = modelAmbProjeccions.items.find(x => String(x.id) === String(nextItemId));
      const segment = trobat?.slugRuta || String(nextItemId);
      cami = `${ruta}/${encodeURIComponent(segment)}`;
    } else if (nextCategoryId && nextCategoryId !== '__all__') {
      const cat = modelAmbProjeccions.categories.find(c => c.id === nextCategoryId);
      const llibreCat = cat?.expandOnSelect ? cat
        : cat?.parentId ? modelAmbProjeccions.categories.find(c => c.id === cat.parentId && c.expandOnSelect) : null;
      if (llibreCat) cami = `${ruta}/${encodeURIComponent(llibreCat.slugRuta || llibreCat.id)}`;
    }
    const neta = new URLSearchParams(searchParams);
    for (const clau of PARAMETRES_DE_FITXA) neta.delete(clau);
    neta.delete('llibre');
    /* C26-2 #6 · Cap ?cataleg= orfe darrere del camí: una sola URL per llibre i per fitxa. */
    neta.delete('cataleg');
    const qs = neta.toString();
    const destiComplet = qs ? `${cami}?${qs}` : cami;
    const actualComplet = `${location?.pathname || ''}${location?.search || ''}`;
    if (destiComplet !== actualComplet) navega(destiComplet);
  }, [sincronitzaRuta, ruta, modelAmbProjeccions.items, modelAmbProjeccions.categories, searchParams, location?.pathname, location?.search, navega]);

  /* C26-2 #6 (IDEA-366, «uniformitat total») · ?cataleg=<llibre>[&fitxa=<id>] només és una entrada de compatibilitat:
     amb la ruta sincronitzada, redirigix (replace) al camí únic que servix este workspace, /<biblioteca>/<llibre> o
     /<biblioteca>/<slug de la fitxa>. Un ?cataleg= que no és cap llibre del model no es toca. */
  /* VER-9 §4.1.3 (v1.2.28) · Ni ?fitxa= ni ?item= no exigixen ?cataleg=: una fitxa del model (pel seu id, pel seu
     slug o, si és única, per l'id del seu exemplar) també es normalitza amb replace al seu camí. Una fitxa que no és
     al model no es toca: el workspace hi mostra l'estat de «no accessible» (R29-02-1b). */
  const fitxaDeCompatibilitat = sincronitzaRuta && ruta && !itemSlug ? fitxaDeLaConsulta(searchParams) : null;
  useEffect(() => {
    if (!sincronitzaRuta || !ruta || itemSlug || (!catalegQuery && !fitxaDeCompatibilitat)) return;
    const llibre = catalegQuery ? modelAmbProjeccions.categories.find(c => c.id === categoriaCatalegQuery) : null;
    if (catalegQuery && !llibre) return;
    const exemplars = modelAmbProjeccions.items.filter(x => !x.portadaLlibre);
    const delLlibre = x => !llibre || x.categoryIds?.includes(llibre.id);
    const perId = fitxaDeCompatibilitat ? exemplars.find(x => delLlibre(x) && String(x.id) === fitxaDeCompatibilitat) : null;
    const perSlug = !perId && fitxaDeCompatibilitat ? exemplars.find(x => delLlibre(x) && x.slugRuta === fitxaDeCompatibilitat) : null;
    const perArbre = !perId && !perSlug && fitxaDeCompatibilitat ? exemplars.filter(x => delLlibre(x) && x.arbre?.id === fitxaDeCompatibilitat) : [];
    const fitxa = perId || perSlug || (perArbre.length === 1 ? perArbre[0] : null);
    if (!fitxa && !llibre) return;
    const segment = fitxa ? (fitxa.slugRuta || String(fitxa.id)) : (llibre.slugRuta || llibre.id);
    const neta = new URLSearchParams(searchParams);
    for (const clau of ['cataleg', 'llibre', ...PARAMETRES_DE_FITXA]) neta.delete(clau);
    const qs = neta.toString();
    navega(`${ruta}/${encodeURIComponent(segment)}${qs ? `?${qs}` : ''}${location?.hash || ''}`, { replace: true });
  }, [sincronitzaRuta, ruta, catalegQuery, categoriaCatalegQuery, fitxaDeCompatibilitat, itemSlug, modelAmbProjeccions.categories, modelAmbProjeccions.items, searchParams, location?.hash, navega]);

  const teclaDeRecorregut = useRef(false);
  useEffect(() => {
    const doc = globalThis.document;
    if (!doc) return undefined;
    let temporitzador = null;
    const marca = event => {
      if (!TECLES_DE_RECORREGUT.has(event.key)) return;
      teclaDeRecorregut.current = true;
      clearTimeout(temporitzador);
      temporitzador = setTimeout(() => { teclaDeRecorregut.current = false; }, 0);
    };
    doc.addEventListener('keydown', marca, true);
    return () => { doc.removeEventListener('keydown', marca, true); clearTimeout(temporitzador); };
  }, []);
  const seleccioRef = useRef(selection);
  seleccioRef.current = selection;
  const canviaSeleccio = useCallback((next, detall) => {
    const desDeLaPortada = detall?.reason === 'portada';
    /* IDEA-409 · La fitxa que el workspace obri tot sol en entrar en una subcarpeta es mostra sense endur-se el focus
       al títol de la Columna 3 (com un recorregut de fletxes): si el canvi de camí el deixa lliure, torna a la fila. */
    const obertaPelCapitol = next?.itemId != null && next?.categoryId !== seleccioRef.current?.categoryId
      && esSubcarpetaDelCataleg(modelAmbProjeccions.categories, next?.categoryId);
    setPortadaOberta(desDeLaPortada && next?.itemId == null);
    ultimItemLocalRef.current = next?.itemId != null ? String(next.itemId) : null;
    setSelection(next);
    if (sincronitzaRuta && ruta) {
      sincronitzaUrl(next?.categoryId ?? '__all__', next?.itemId ?? null);
    } else if (navegacioLlibres && next?.categoryId === '__all__' && (searchParams.has('llibre') || searchParams.has('fitxa'))) {
      setSearchParams({ llibre: null, fitxa: null });
    }
    if (next?.itemId == null) {
      if (desDeLaPortada || ((navegacioLlibres || modelAmbProjeccions.categories.some(c => c.expandOnSelect)) && (next?.categoryId === '__all__'
        || modelAmbProjeccions.categories.some(category => category.id === next?.categoryId && category.expandOnSelect)))) {
        demana('portada', next?.categoryId ?? '__all__', true, desDeLaPortada);
      }
      return;
    }
    const deRecorregut = detall?.reason === 'teclat' || teclaDeRecorregut.current || obertaPelCapitol;
    demana('obri', next.itemId, !deRecorregut);
  }, [demana, navegacioLlibres, searchParams, setSearchParams, modelAmbProjeccions.categories, sincronitzaRuta, ruta, sincronitzaUrl]);
  // En una llibreria es retiren les files artificials de portada: la portada s'obri des de la carpeta del llibre a la Columna 1.
  const esLlibreria = Boolean(navegacioLlibres);
  /* IDEA-409 (v1.2.28) · En una subcarpeta (un capítol) la tria automàtica del workspace obri la primera fitxa de la
     llista (P1-73, en l'ordre de la Columna 2): «Plats calents» obri «Ronyons de masero». A la carpeta principal del
     llibre, a «Tots» i a les categories planes mana la política del domini (canAutoSelect), que hi deixa la portada. */
  const modelVisible = useMemo(() => {
    const base = esLlibreria
      ? { ...modelAmbProjeccions, items: modelAmbProjeccions.items.filter(item => !item.portadaLlibre) } : modelAmbProjeccions;
    const politica = base.canAutoSelect;
    if (!base.categories?.some(esCapitol)) return base;
    return { ...base, canAutoSelect: arg => (esSubcarpetaDelCataleg(base.categories, arg?.categoryId)
      ? arg?.item?.portadaLlibre !== true
      : typeof politica !== 'function' || politica(arg)) };
  }, [esLlibreria, modelAmbProjeccions]);
  const tornaAInici = () => {
    setPortadaOberta(false);
    setSelection({ categoryId: '__all__', itemId: null });
    if (sincronitzaRuta && ruta) {
      sincronitzaUrl('__all__', null);
    } else if (searchParams.has('llibre') || searchParams.has('fitxa')) {
      setSearchParams({ llibre: null, fitxa: null });
    }
  };
  const incidenciesDelCataleg = useMemo(() => {
    if (!publicacio.autoritzat || !Array.isArray(publicacio.incidencies) || !publicacio.incidencies.length) return [];
    return font ? publicacio.incidencies.filter(inc => inc.font?.font === font) : publicacio.incidencies;
  }, [publicacio.autoritzat, publicacio.incidencies, font]);
  if (resolucioSlug && !resolucioSlug.trobat) return <NotFoundPage />;
  const mostraPrincipal = selection.itemId != null;
  /* R21.7 · «+ Afegir catàleg» només per a superadministració. El nucli dels mòduls no veu mai la sessió
     (Model B, fronteres.test.js): és la secció amfitriona qui passa afegirCataleg={true} només si ho és. */
  const esSuperadminCataleg = afegirCataleg === true;
  const mostraAfigDual = permetreAfigCataleg === true;
  /* IDEA-409 · Amb el botó uniforme «Afig Catàleg / Fitxa» (IDEA-367), el «+ Afegir catàleg» era un duplicat: el
     modal ja porta la superadministració al panell d'importació (Camí B). Només hi queda on no hi ha el modal. */
  const mostraAdminImportacio = esSuperadminCataleg && !mostraAfigDual;
  const obriModalAfig = () => {
    setModalAfigMuntat(true);
    setModalAfigObert(true);
  };
  const panellIncidencies = incidenciesDelCataleg.length > 0 ? (
    <BarreraDelTrosAccessori><Suspense fallback={null}>
      <PanellIncidenciesPublicacioCas
        incidencies={incidenciesDelCataleg}
        onResol={publicacio.resolIncidencia}
        onRefresca={publicacio.refresca}
        idioma={ui?.language}
      />
    </Suspense></BarreraDelTrosAccessori>
  ) : null;
  const gestor = <GestorDeLaFitxa peticio={peticio} atesa={atesa} />;
  return <UniversalWorkspace idEspai={id} model={modelVisible} labels={{ count: textos.count, ...labels, all: textos.all }} tagFilter={false}
    selection={selection} onSelectionChange={canviaSeleccio} inclouDescendents={inclouDescendents}
    collapsibleNavigation={false} mestreDetall={{ clau: id, element: navegacioLlibres?.portadaInicial || fitxaEnllacada }}
    ajustosEnDetall={true}
    titolTornadaAjustos={labels?.items || null}
    ajustosAddicionals={ajustosAddicionals}
    className="sdp-cataleg-workspace"
    listClassName={
      vista === 'gran'
        ? 'sdp-cataleg-workspace__gran sdp-cataleg-workspace__llista'
        : vista === 'rajola'
          ? 'sdp-cataleg-workspace__rajola'
          : 'sdp-cataleg-workspace__canonica'
    }
    accionsSubcapcalera={[
      { id: 'canonica', etiqueta: textos.canonica, pressed: vista === 'canonica', icona: List, onAcciona: () => setVista('canonica'), className: 'sdp-cataleg-workspace__commutador' },
      { id: 'gran', etiqueta: textos.gran, pressed: vista === 'gran', icona: Rows3, onAcciona: () => setVista('gran'), className: 'sdp-cataleg-workspace__commutador' },
      { id: 'rajola', etiqueta: textos.rajola, pressed: vista === 'rajola', icona: LayoutGrid, onAcciona: () => setVista('rajola'), className: 'sdp-cataleg-workspace__commutador' }
    ]}
    peuNavegacio={(mostraPrincipal || mostraAdminImportacio || mostraAfigDual) ? <PeuCataleg textos={textos} textosAfig={textosAfig} mostraPrincipal={mostraPrincipal}
      mostraAdminImportacio={mostraAdminImportacio} mostraAfigDual={mostraAfigDual} onObriModalAfig={obriModalAfig} onHome={tornaAInici} navega={navega} /> : null}
    /* IDEA-409 · La Card de Portada (la funció avisLlista, IDEA-378) només encapçala la Columna 2 a la carpeta
       principal del llibre i a «Tots»: mai dins d'una subcarpeta, on la llista és només la de les seues fitxes. */
    avisLlista={typeof avisLlista === 'function' ? (esSubcarpetaDelCataleg(modelAmbProjeccions.categories, selection.categoryId) ? null : avisLlista({
      selection,
      portadaOberta,
      onObrePortada: (categoryId) => canviaSeleccio({ categoryId: categoryId ?? selection.categoryId, itemId: null }, { reason: 'portada' }),
      onTriaCategoria: (categoryId) => canviaSeleccio({ categoryId: categoryId ?? '__all__', itemId: null })
    })) : avisLlista}
    renderItem={({ item, active, onSelect }) => {
      if (vista === 'canonica') return <DefaultItemCard item={{ ...item, image: item.imageUrl || item.image, icon: item.glyph || item.icon }}
        active={active} onSelect={onSelect} idElement={item.id} nomAccessible={item.title} imageAlt={item.imageAlt} />;
      const moderable = vista === 'gran' && Boolean(item.objecte);
      return <UniversalCard
      variant={vista === 'gran' ? 'pla' : 'default'} headingLevel="h3"
      title={item.title} subtitle={item.subtitle} body={vista === 'gran' ? item.lead : undefined}
      imageUrl={item.imageUrl} imageAlt={item.imageAlt || ''}
      llenguaContingut={item.lang || 'ca'} imatgePrivada={privateItems}
      squareBadge={!item.imageUrl ? { type: 'custom', label: `${textos.fitxa}: ${item.title}`, content: <span aria-hidden="true">{item.glyph || '📖'}</span>, onClick: onSelect } : null}
      labels={item.labels || []} actual={active} idElement={item.id}
      className={[moderable && 'sdp-referencia-cataleg', active && 'sdp-cataleg-workspace__actual'].filter(Boolean).join(' ')}
      onMainClick={onSelect} showShare={!privateItems} hasFooter={false}
      {...(moderable ? { objecte: item.objecte, ambModeracio: true } : null)}
    />; }}
    renderDetail={props => {
      if (props.item?.projeccio) {
        const referencia = props.item.projeccio;
        const rutaOriginal = rutaDeFitxaCataleg(referencia.font);
        return <>{panellIncidencies}<DetallCataleg title={props.item.title} subtitle={props.item.subtitle} lead={props.item.lead}
          showConnect={false} showComment={false} showShare={!privateItems} barActions={botoModeracioDe(moderacio, props.item.objecte, props.item.title)}>
          <p>{referencia.pendent ? textos.pendingReference : textos.publishedReference}</p>
          {rutaOriginal ? <p><Link to={rutaOriginal}>{textos.openOriginal}</Link></p> : null}
        </DetallCataleg>{gestor}</>;
      }
      const item = props.item;
      const referencia = font && item ? capturaFontCataleg({ font, id: String(item.id), title: item.title,
        subtitle: item.subtitle || '', lead: item.lead || '' }) : null;
      const files = referencia ? publicacio.projeccions.map(projeccioCatalegDe).filter(row => row
        && row.ownerId === publicacio.ownerId && row.font.font === font && row.font.id === referencia.id) : [];
      /* SEG-R15b-05 · Una fitxa privada (Rebost, Bar) no naix amb cap destí públic triat. */
      const inicials = files.length ? [...new Set(files.flatMap(row => row.destins))] : privateItems ? [] : ['mur'];
      return <>{panellIncidencies}{renderDetail({ ...props,
        portadaOberta,
        onTriaCategoria: categoryId => canviaSeleccio({ categoryId: categoryId ?? '__all__', itemId: null }),
        /* v1.2.29 · Gauntlet r30 (W4) · L'updater queda pur i la navegació va fora: amb la portada oberta, React
           l'avaluava durant el render (setState en render i, en StrictMode, una entrada d'historial doble). */
        onTriaItem: itemId => {
          setPortadaOberta(false);
          setSelection(current => ({ ...current, itemId }));
          if (sincronitzaRuta && ruta) sincronitzaUrl(seleccioRef.current?.categoryId, itemId);
          if (itemId != null) demana('obri', itemId, true);
        },
        onClose: () => {
          const obert = selection.itemId;
          setPortadaOberta(false);
          setSelection(current => ({ ...current, itemId: null }));
          if (sincronitzaRuta && ruta) sincronitzaUrl(seleccioRef.current?.categoryId, null);
          if (obert != null) demana('tanca', obert, true);
        } })}
        {/* PRODNM-06, USA-13 · La lectura pública és la mateixa per a qui administra i per a qualsevol visitant:
            no es mostra «On es publica?». Només amb permetreEdicioDestins, que cap cridador de producció no passa
            (C6-10). La funció desapareix de la interfície; no s'ha traslladat a l'Edició avançada del Bloc. */}
        {permetreEdicioDestins && referencia && publicacio.autoritzat ? <SelectorDestinsPublicacio key={JSON.stringify([font, referencia.id, publicacio.ownerId])}
          font={referencia} inicials={inicials} desa={publicacio.desa} autoritzat={publicacio.autoritzat}
          error={files.some(row => row.pendent) && publicacio.error?.desatLocal === true ? publicacio.error : null} persistent={publicacio.persistent} language={ui?.language}
          estat={files.length ? files.some(row => row.pendent) ? 'pendent' : 'confirmat' : null} /> : null}
        {gestor}
        {mostraAfigDual && modalAfigMuntat ? (
          <BarreraDelTrosAccessori>
            <Suspense fallback={null}>
              <ModalAfigCataleg
                obert={modalAfigObert}
                onTanca={() => setModalAfigObert(false)}
                font={font || id}
                idioma={ui?.language || 'ca'}
                onNavega={navega}
                esSuperadmin={esSuperadminCataleg}
              />
            </Suspense>
          </BarreraDelTrosAccessori>
        ) : null}
      </>;
    }} />;

}

/* USA-01, USA-03 · Viu dins del detall (dins d'AppGridShell): hi troba la
   columna pel seu ancoratge, que és ocult i no pinta res. Actua en un doble
   requestAnimationFrame, el rellotge de useFocusAfterLayout, perquè el panell
   d'«estret» ja haja deixat de ser inert. */
function GestorDeLaFitxa({ peticio, atesa }) {
  const ancora = useRef(null);
  const { mida, obriPanell, tancaPanells } = useAppGrid();
  useEffect(() => {
    if (!peticio || atesa.current === peticio.n) return undefined;
    const marcs = [], neteges = [];
    const enDosMarcs = accio => {
      if (typeof requestAnimationFrame !== 'function') { accio(); return; }
      marcs.push(requestAnimationFrame(() => { marcs.push(requestAnimationFrame(accio)); }));
    };
    const detall = () => ancora.current?.closest('.sdp-workspace-detail') ?? ancora.current?.parentElement ?? null;
    const obri = () => {
      const arrel = detall();
      if (!arrel?.isConnected) return;
      atesa.current = peticio.n;
      arrel.closest('[data-sdp-barres]')?.removeAttribute('data-sdp-barres');
      arrel.querySelectorAll('[data-sdp-barres]').forEach(n => n.removeAttribute('data-sdp-barres'));
      /* La fitxa de l'element és l'última del detall quan compartix vista amb el
         cos de la pàgina pare (ex. Fediversity). Quan la fitxa o la portada del
         llibre és la seua pròpia UniversalPage (sense cos .cms-preview pare), es
         torna a dalt de tot (top: 0) perquè la BarraBlava i la capçalera es vegen senceres. */
      const fitxes = arrel.querySelectorAll('.sdp-cataleg-workspace__fitxa');
      const fitxa = fitxes.length ? fitxes[fitxes.length - 1] : null;
      const teCosPare = Boolean(arrel.querySelector('article.cms-preview'));
      /* IDEA-378 (K9) · La portada demanada des de la fila de la Columna 2 és la pàgina sencera: dalt de tot i el
         focus al seu primer títol, no a l'última fitxa del cos. */
      const fitxaDinsDeCos = Boolean(fitxa && teCosPare) && !peticio.desDeLaPortada;
      const titol = (peticio.desDeLaPortada ? arrel : (fitxa ?? arrel)).querySelector('h1, h2, h3, h4, h5, h6');
      const behavior = movimentReduit() ? 'auto' : 'smooth';
      const distancia = () => fitxa.getBoundingClientRect().top - arrel.getBoundingClientRect().top - capcalEnganxat(arrel, fitxa);
      desplaca(arrel, fitxaDinsDeCos ? arrel.scrollTop + distancia() : 0, behavior);
      /* En compacte les barres s'amaguen en baixar (useBarresAmbScroll) i
         deixen un forat damunt de la fitxa: una sola correcció en acabar el
         desplaçament, si la persona no s'ha mogut d'allí. */
      if (fitxaDinsDeCos) {
        const corregix = () => {
          arrel.removeEventListener('scrollend', corregix);
          clearTimeout(rellotge);
          if (!fitxa.isConnected || atesa.current !== peticio.n) return;
          const resta = distancia();
          if (Math.abs(resta) > 2 && Math.abs(resta) <= LIMIT_DE_CORRECCIO) desplaca(arrel, arrel.scrollTop + resta, 'auto');
        };
        arrel.addEventListener('scrollend', corregix);
        const rellotge = setTimeout(corregix, behavior === 'smooth' ? 900 : 150);
        neteges.push(() => { arrel.removeEventListener('scrollend', corregix); clearTimeout(rellotge); });
      }
      if (peticio.focus && titol && enfocable(titol)) {
        if (!titol.hasAttribute('tabindex')) titol.setAttribute('tabindex', '-1');
        titol.focus({ preventScroll: true });
      } else if (!peticio.focus && peticio.tipus === 'obri') {
        /* K18-CL-R6.2-03 · Un recorregut de fletxes amb la ruta sincronitzada canvia el camí i App s'endú el focus a
           <main> després dels efectes del fill: este doble fotograma el torna a la fila activa, si ningú l'ha mogut. */
        const fila = elementDeLaLlista(arrel.closest('.sdp-workspace--universal') ?? arrel.ownerDocument, peticio.id);
        if (enfocable(fila) && focusLliureDeLaFila(fila)) fila.focus({ preventScroll: true });
      }
    };
    const tanca = () => {
      const arrel = detall();
      if (!arrel?.isConnected) return;
      atesa.current = peticio.n;
      const workspace = arrel.closest('.sdp-workspace--universal') ?? arrel.ownerDocument;
      const torna = () => {
        const boto = elementDeLaLlista(workspace, peticio.id);
        if (enfocable(boto)) { boto.focus(); return true; }
        return false;
      };
      if (torna()) return;
      /* En «estret» la llista és un panell: s'obri i el focus hi torna. */
      if (mida === 'estret' && typeof obriPanell === 'function') {
        obriPanell('middle');
        enDosMarcs(() => { if (!torna()) arrel.focus?.({ preventScroll: true }); });
        return;
      }
      /* L'element ja no és a la llista (una cerca el filtra): el detall,
         mai el body. */
      arrel.focus?.({ preventScroll: true });
    };
    if (peticio.tipus === 'portada' && mida === 'estret') tancaPanells();
    enDosMarcs(peticio.tipus === 'tanca' ? tanca : obri);
    return () => {
      for (const marc of marcs) if (typeof cancelAnimationFrame === 'function') cancelAnimationFrame(marc);
      for (const neteja of neteges) neteja();
    };
  }, [peticio, atesa, mida, obriPanell, tancaPanells]);
  return <span ref={ancora} hidden data-ancora-cataleg="" />;
}

function PeuCataleg({ textos, textosAfig, mostraPrincipal, mostraAdminImportacio, mostraAfigDual, onObriModalAfig, navega, onHome }) {
  const { tancaPanells } = useAppGrid();
  return <div className="sdp-cataleg-workspace__destins">
    {mostraPrincipal ? <Boto varietat="secundari" onClick={() => { onHome(); tancaPanells(); }}>{textos.principal}</Boto> : null}
    {mostraAfigDual ? (
      <Boto varietat="primari" onClick={() => { onObriModalAfig(); tancaPanells(); }}>{textosAfig.catalegAfigV26Boto}</Boto>
    ) : null}
    {mostraAdminImportacio ? (
      <Boto varietat="secundari" onClick={() => { navega('/el-meu-perfil?vista=admin-importacio'); tancaPanells(); }}>{textos.afegirCataleg}</Boto>
    ) : null}
  </div>;
}
