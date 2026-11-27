/**
 * useTaxonomiaPaginaOverlay.js — IDEA-375 (v1.2.26 · Consum del port C26-3).
 *
 * Llig l'overlay de taxonomia d'una pàgina (`lligTaxonomiaPagina`) si el backend
 * declara la capacitat `taxonomiaPagines`, manté una cau reactiva en memòria per
 * actualitzar la vista a l'instant en desar i projecta l'overlay en `labels` i
 * `geografia` compatibles amb UniversalCard i UniversalPage.
 */
import { useEffect, useState } from 'react';
import { useSessioOpcional } from '../../app/contexts/SessionContext.jsx';
import { useUIActionsOpcional, useUIStateOpcional } from '../../app/contexts/UIContext.jsx';
import { delVal, getVal, setVal } from '../../config/storage.js';
import { lligTaxonomiaPagina, teCapacitat } from '../../data/backendPort.js';
import {
  CATEGORIES_CANONIQUES,
  ETIQUETES_COMUNES,
  IDIOMES_TAXONOMIA,
  NOMS_ETIQUETES_CANONIQUES_49,
  labelsSistema,
  nomEtiquetaCanonica,
  resolCategoriaSistema
} from '../../data/taxonomia/taxonomiaCanonica.js';
import { rutaDePindola } from '../../components/PedraSeca/organismes/rutaDePindola.js';
import { elementsTerritorialsDe } from '../../data/taxonomia/taxonomiaGeografica.js';
import { capturaIdPagina, capturaTaxonomiaPagina } from '../../data/taxonomia/taxonomiaPagina.js';
import { esCategoriaTic, esEtiquetaDeSistemaV27, localitzaUsuariV27, NOM_TIC_5L, nomUsuariCanonicV27 } from '../../data/taxonomia/projeccioTaxonomiaV27.js';

/* IDEA-387 · D4 (Gauntlet cl27_3) · Dues caus: la de la taxonomia PUBLICADA
   (la del servidor, o la que el panell hi acaba de desar), que veu tothom, i la
   desada NOMÉS en este navegador quan el servidor no està disponible
   (`no-disponible`), que només es pinta a qui és superadmin AAL2: cap visitant
   ni sessió tancada no la veu. El storage és de la persona, no de confiança:
   cada fila passa capturaTaxonomiaPagina, la mateixa captura dels ports, en
   hidratar i en desar; una fila malmesa es descarta. */
const CLAU_STORAGE_TAXONOMIA = 'taxonomia.pagines.local.v1';
const cauOverlays = new Map();
const cauLocals = new Map();
const oients = new Set();
let storageHidratat = false;

function filaLocalNeta(idPagina, fila) {
  try {
    if (!fila || typeof fila !== 'object' || Array.isArray(fila)) return null;
    const resta = { ...fila };
    delete resta._desti;
    return Object.freeze({ ...capturaTaxonomiaPagina(idPagina, resta), _desti: 'navegador' });
  } catch {
    return null;
  }
}

function mapaLocalNet() {
  const net = {};
  try {
    const mapa = getVal(CLAU_STORAGE_TAXONOMIA, null);
    if (!mapa || typeof mapa !== 'object' || Array.isArray(mapa)) return net;
    for (const [id, fila] of Object.entries(mapa)) {
      const neta = idPaginaValidTaxonomia(id) === id ? filaLocalNeta(id, fila) : null;
      if (neta) net[id] = neta;
    }
  } catch {
    /* sense storage disponible */
  }
  return net;
}

function hidrataStorageLocal() {
  if (storageHidratat) return;
  storageHidratat = true;
  for (const [id, fila] of Object.entries(mapaLocalNet())) {
    if (!cauLocals.has(id)) cauLocals.set(id, fila);
  }
}

function persisteixMapaLocal(idPagina, overlay) {
  try {
    const seguent = mapaLocalNet();
    if (overlay) seguent[idPagina] = overlay;
    else delete seguent[idPagina];
    if (Object.keys(seguent).length) setVal(CLAU_STORAGE_TAXONOMIA, seguent);
    else delVal(CLAU_STORAGE_TAXONOMIA);
    return true;
  } catch {
    return false;
  }
}

function notificaCanvi(idPagina) {
  for (const fn of oients) fn(idPagina);
}

/* La taxonomia que el servidor ha acceptat: la pinta tothom, i la còpia que
   este navegador guardava de la pàgina ja no fa falta. */
export function registraOverlayTaxonomiaLocal(idPagina, overlay) {
  if (!idPagina) return;
  if (overlay) cauOverlays.set(idPagina, overlay);
  else cauOverlays.delete(idPagina);
  if (overlay && cauLocals.delete(idPagina)) persisteixMapaLocal(idPagina, null);
  notificaCanvi(idPagina);
}

/* Degradació honesta davant `no-disponible`: només este navegador i només per
   a superadmin AAL2 (useTaxonomiaPaginaOverlay). Una fila que no passa la
   captura no es desa. */
export function persisteixOverlayTaxonomiaLocal(idPagina, overlay) {
  const valid = idPaginaValidTaxonomia(idPagina);
  if (!valid) return false;
  const neta = overlay ? filaLocalNeta(valid, overlay) : null;
  if (overlay && !neta) return false;
  hidrataStorageLocal();
  if (neta) cauLocals.set(valid, neta);
  else cauLocals.delete(valid);
  notificaCanvi(valid);
  return persisteixMapaLocal(valid, neta);
}

export function resetOverlaysTaxonomiaPerTests() {
  cauOverlays.clear();
  cauLocals.clear();
  storageHidratat = false;
  try { delVal(CLAU_STORAGE_TAXONOMIA); } catch { /* ignore */ }
  notificaCanvi(null);
}

/* D4/D5 · Qui pot editar (i veure el que s'ha desat en este navegador): la
   mateixa autoritat que ControlEdicioTaxonomia i el panell, `superadmin` amb
   `nivell === 'aal2'`. Dins d'un try, com useEstatUITaxonomia: una prova que
   simula SessionContext sense esta exportació llig «ningú». */
function useSessioTaxonomia() {
  try {
    return useSessioOpcional();
  } catch {
    return null;
  }
}

export function usePotEditarTaxonomia() {
  const sessio = useSessioTaxonomia();
  return sessio?.esSuperadmin === true && sessio?.nivell === 'aal2';
}

/* Per a superadmin AAL2, el que ha desat en este navegador guanya, llevat que la
   taxonomia publicada siga d'una versió igual o posterior. */
function triaOverlay(publicat, local) {
  if (!local) return publicat;
  if (publicat && Number.isSafeInteger(publicat.versio) && publicat.versio >= local.versio) return publicat;
  return local;
}

/* objectesDeContext.test.jsx · Els objectes de context només els importen els
   .jsx del seu context: les peces de taxonomia lligen l'estat (externalConfig,
   language) i les accions (language) d'UIContext pels seus hooks públics. Dins
   d'un try, com useLlenguaDeLaUI.js: fora d'UIProvider, o amb una prova que
   simula UIContext sense eixes exportacions, null. */
export function useEstatUITaxonomia() {
  try {
    return useUIStateOpcional();
  } catch {
    return null;
  }
}

export function useAccionsUITaxonomia() {
  try {
    return useUIActionsOpcional();
  } catch {
    return null;
  }
}

export function idPaginaValidTaxonomia(id) {
  try {
    return capturaIdPagina(id);
  } catch {
    return null;
  }
}

/* Reesmena del revisor (grup «taxonomia-dates») · Una sola lectura de les píndoles per al panell
   (PanellEdicioTaxonomia, taxonomiaDeLabels) i per a la projecció de les pàgines de Sistema.
   La classe és la que pinta PageFrame: sense classe, una píndola es pinta com a etiqueta. Una de
   sistema que no és cap categoria de sistema (la pastilla de llançament de /versions) no és taxonomia. */
const textDePindola = (label) => String((typeof label === 'string' ? label : label?.text) || '').trim();

export function classeTaxonomicaDePindola(label) {
  const text = textDePindola(label);
  if (!text) return null;
  const classe = typeof label === 'string' ? '' : String(label?.className || '');
  if (classe.includes('sdp-badge-system')) return resolCategoriaSistema(text) ? 'sistema' : null;
  if (classe.includes('sdp-badge-category')) return 'tematica';
  return classe.includes('sdp-badge-tag') || !classe ? 'etiqueta' : null;
}

const temaCanonic = (text) => CATEGORIES_CANONIQUES.find((cat) => Object.values(cat.labels).includes(text))
  ?? (esCategoriaTic(text) ? CATEGORIES_CANONIQUES.find((cat) => cat.id === 'tecnologia-lliure') : null)
  ?? null;
const etiquetaCanonica = (text) => ETIQUETES_COMUNES.find((et) => et.nom === text || Object.values(et.labels).includes(text))?.nom
  ?? NOMS_ETIQUETES_CANONIQUES_49.find((nom) => IDIOMES_TAXONOMIA.some((llengua) => nomEtiquetaCanonica(nom, llengua) === text))
  ?? nomUsuariCanonicV27(text)
  ?? null;

/** El valor canònic (el del payload, en valencià) d'una píndola de la classe `classe` que la capçalera mostra
    en qualsevol de les 5 llengües; una temàtica o una etiqueta lliure, tal qual. */
export function nomCanonicDePindola(classe, label) {
  const text = textDePindola(label);
  if (classe === 'sistema') return resolCategoriaSistema(text)?.nom ?? text;
  if (classe === 'tematica') return temaCanonic(text)?.labels.ca ?? text;
  return etiquetaCanonica(text) ?? text;
}

function projecta(overlay, labelsBase, idioma, pagina) {
  if (!overlay || typeof overlay !== 'object') return labelsBase;
  const llengua = IDIOMES_TAXONOMIA.includes(idioma) ? idioma : 'ca';
  /* Pàgina de Sistema: com etiquetesDePaginaPublica, la taxonomia canònica en la llengua de la interfície
     (amb el seu lang fora del valencià) i la lliure tal qual, amb el lang del contingut. */
  const ambLang = (label, lang) => (pagina && lang ? { ...label, lang } : label);
  const langCanonic = llengua === 'ca' ? null : llengua;
  const langLliure = pagina?.llenguaContingut || null;
  const sistema = labelsSistema(overlay.categoriesSistema || [], idioma).map((label) => ambLang(label, langCanonic));
  const tematiques = (overlay.categoriesTematiques || []).map((text) => {
    const label = { text, className: 'sdp-badge-category', href: rutaDePindola({ text, className: 'sdp-badge-category' }) };
    const cat = pagina ? CATEGORIES_CANONIQUES.find((c) => c.labels.ca === text || (c.id === 'tecnologia-lliure' && esCategoriaTic(text))) : null;
    if (cat?.id === 'tecnologia-lliure') {
      return ambLang({ ...label, text: NOM_TIC_5L[llengua] ?? NOM_TIC_5L.ca, href: '/categoria/tic' }, langCanonic);
    }
    return cat ? ambLang({ ...label, text: cat.labels[llengua] ?? text }, langCanonic) : ambLang(label, langLliure);
  });
  const etiquetes = (overlay.etiquetes || []).map((text) => {
    const usuariCanonic = nomUsuariCanonicV27(text);
    const className = !usuariCanonic && esEtiquetaDeSistemaV27(text) ? 'sdp-badge-tag-system' : 'sdp-badge-tag';
    const label = { text, className, href: rutaDePindola({ text, className }) };
    if (pagina && usuariCanonic) {
      return ambLang({ ...label, text: localitzaUsuariV27(usuariCanonic, llengua) ?? usuariCanonic }, langCanonic);
    }
    const canonica = pagina && etiquetaCanonica(text) === text;
    return canonica ? ambLang({ ...label, text: nomEtiquetaCanonica(text, llengua) }, langCanonic) : ambLang(label, langLliure);
  });
  const tots = [...sistema, ...tematiques, ...etiquetes];
  if (tots.length === 0) return labelsBase;
  /* Les píndoles de la base que no són taxonomia (classeTaxonomicaDePindola null) no es projecten: es conserven davant. */
  const fixes = pagina && Array.isArray(labelsBase) ? labelsBase.filter((label) => textDePindola(label) && classeTaxonomicaDePindola(label) === null) : [];
  return [...fixes, ...tots];
}

/* La projecció de sempre (ItemDetailSection, PaginaEditorialEtiqueta): sistema localitzat i la resta tal qual. */
export function projectaOverlayALabels(overlay, labelsBase = [], idioma = 'ca') {
  return projecta(overlay, labelsBase, idioma, null);
}

/** La projecció d'una pàgina de Sistema (TextSection i la portada de /disseny): parla les 5 llengües com el
    copy i conserva davant les píndoles de la base que no són taxonomia. El payload no canvia: canònic, en valencià. */
export function projectaOverlayAPaginaDeSistema(overlay, labelsBase = [], idioma = 'ca', llenguaContingut = 'ca') {
  return projecta(overlay, labelsBase, idioma, { llenguaContingut });
}

export function projectaOverlayATerritori(overlay, itemBase, towns = []) {
  if (overlay?.geografia && Object.values(overlay.geografia).some((l) => Array.isArray(l) && l.length > 0)) {
    return elementsTerritorialsDe(itemBase, towns, overlay.geografia);
  }
  return elementsTerritorialsDe(itemBase, towns, null);
}

export function useTaxonomiaPaginaOverlay(idPaginaCru, externalConfig = null) {
  const potVeureLocal = usePotEditarTaxonomia();
  if (potVeureLocal) hidrataStorageLocal();
  const idPagina = idPaginaValidTaxonomia(idPaginaCru);
  const [overlay, setOverlay] = useState(() => (idPagina ? (cauOverlays.get(idPagina) ?? null) : null));
  const [versioSub, setVersioSub] = useState(0);

  useEffect(() => {
    const escolta = (canviat) => {
      if (!canviat || canviat === idPagina) {
        setOverlay(idPagina ? (cauOverlays.get(idPagina) ?? null) : null);
        setVersioSub((v) => v + 1);
      }
    };
    oients.add(escolta);
    return () => oients.delete(escolta);
  }, [idPagina]);

  useEffect(() => {
    if (!idPagina) {
      setOverlay(null);
      return undefined;
    }
    if (cauOverlays.has(idPagina)) {
      setOverlay(cauOverlays.get(idPagina));
      return undefined;
    }
    if (typeof lligTaxonomiaPagina !== 'function') return undefined;
    try {
      if (typeof teCapacitat === 'function' && !teCapacitat('taxonomiaPagines', externalConfig)) {
        return undefined;
      }
    } catch {
      return undefined;
    }
    let viu = true;
    Promise.resolve(lligTaxonomiaPagina(idPagina, externalConfig))
      .then((res) => {
        if (!viu) return;
        const fila = res?.overlay ?? res ?? null;
        if (fila && typeof fila === 'object' && Array.isArray(fila.categoriesSistema)) {
          cauOverlays.set(idPagina, fila);
          setOverlay(fila);
        }
      })
      .catch(() => {});
    return () => { viu = false; };
  }, [idPagina, externalConfig, versioSub]);

  return triaOverlay(overlay, potVeureLocal && idPagina ? (cauLocals.get(idPagina) ?? null) : null);
}
