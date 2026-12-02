/**
 * useTaxonomiaPaginaOverlay.js — IDEA-375 (v1.2.26 · Consum del port C26-3).
 *
 * Llig l'overlay de taxonomia d'una pàgina (`lligTaxonomiaPagina`) si el backend
 * declara la capacitat `taxonomiaPagines`, manté una cau reactiva en memòria per
 * actualitzar la vista a l'instant en desar i projecta l'overlay en `labels` i
 * `geografia` compatibles amb UniversalCard i UniversalPage.
 */
import { useEffect, useLayoutEffect, useRef, useState } from 'react';
import { useSessioOpcional } from '../../app/contexts/SessionContext.jsx';
import { useUIActionsOpcional, useUIStateOpcional } from '../../app/contexts/UIContext.jsx';
import { backendScope } from '../../config/backendConfig.js';
import { delVal, getVal, setVal } from '../../config/storage.js';
import { lligTaxonomiaPagina, teCapacitat } from '../../data/backendPort.js';
import {
  CLAU_STORAGE_PAGINES_TAXONOMIA,
  subscriuOblitTaxonomia
} from '../../data/taxonomia/oblitTaxonomiaUsuari.js';
import { FASE, estatArrencada } from '../../hostEstatIntern.js';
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
const CLAU_STORAGE_TAXONOMIA = CLAU_STORAGE_PAGINES_TAXONOMIA;
const cauOverlays = new Map();
const cauLocals = new Map();
const oients = new Set();
let storageHidratat = false;
let generacioGlobal = 0;
const generacioCauOverlay = new Map();
let hostPromise = null;

function versioMutacioClau(clau) {
  return `${generacioGlobal}:${clau ? (generacioCauOverlay.get(clau) ?? 0) : 0}`;
}

function esperaHostLlest(signal) {
  hostPromise ||= import('../../host.js').catch((err) => {
    hostPromise = null;
    throw err;
  });
  return hostPromise.then((host) => (typeof host.quanLlest === 'function' ? host.quanLlest({ signal }) : undefined));
}

export function ambitDeConfig(externalConfig = null) {
  try {
    return backendScope(externalConfig || {});
  } catch {
    return 'backend:invalid';
  }
}

function ambitPerDefecte() {
  try {
    return backendScope({});
  } catch {
    return 'backend:default';
  }
}

function clauCauOverlay(idPagina, externalConfig = null) {
  if (!idPagina) return null;
  return JSON.stringify([ambitDeConfig(externalConfig), idPagina]);
}

function clauCauPublicada(clauBase, autoritat = 'public') {
  if (!clauBase) return null;
  return `${autoritat}:${clauBase}`;
}

function clauStorageLocal(idPagina, externalConfig = null) {
  const ambit = ambitDeConfig(externalConfig);
  return ambit === ambitPerDefecte() ? idPagina : JSON.stringify([ambit, idPagina]);
}

/* Les reserves D4 d'abans de qualificar-les per àmbit es van desar amb la clau plana (idPagina),
   que hidrataStorageLocal porta a l'àmbit per defecte. Un àmbit sense reserva pròpia (un embed
   amb externalConfig propi) llig la plana com a seua: cap D4 antiga no queda òrfena. */
function clauLocalVigent(idPagina, externalConfig = null) {
  const clau = clauCauOverlay(idPagina, externalConfig);
  if (!clau || cauLocals.has(clau)) return clau;
  const plana = JSON.stringify([ambitPerDefecte(), idPagina]);
  return cauLocals.has(plana) ? plana : clau;
}

/* Gauntlet v1.2.30 UTMR-05 · «El servidor ha respost que esta pàgina no té overlay»: una marca, no una fila.
   La Pàgina no se'n refia (Kit M1 F1: una absència es torna a llegir en cada muntatge); només les targetes del
   Mur (`recordaAbsencia`), que en munten una per pàgina de Sistema i les remunten en cada pestanya o filtre.
   La invaliden els mateixos camins que la cau positiva: registraOverlayTaxonomiaLocal i l'oblit de sessió. */
const SENSE_OVERLAY = Symbol('sense-overlay');

function lligOverlayDeCau(clauPub, recordaAbsencia = false) {
  if (!clauPub || !cauOverlays.has(clauPub)) return { trobat: false, fila: null };
  const valor = cauOverlays.get(clauPub);
  if (valor === SENSE_OVERLAY) return { trobat: recordaAbsencia, fila: null };
  if (!valor) return { trobat: false, fila: null };
  return { trobat: true, fila: valor };
}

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

function parsejaClauStorageLocal(clauCrua) {
  if (typeof clauCrua !== 'string' || !clauCrua) return null;
  if (clauCrua.startsWith('[')) {
    try {
      const parsed = JSON.parse(clauCrua);
      if (!Array.isArray(parsed) || parsed.length !== 2) return null;
      const [ambit, idCru] = parsed;
      if (typeof ambit !== 'string' || !ambit.startsWith('backend:')) return null;
      const valid = idPaginaValidTaxonomia(idCru);
      if (valid !== idCru) return null;
      const canonica = JSON.stringify([ambit, valid]);
      return { clauStorage: canonica, clauMemoria: canonica, idPagina: valid };
    } catch {
      return null;
    }
  }
  const valid = idPaginaValidTaxonomia(clauCrua);
  if (valid !== clauCrua) return null;
  return {
    clauStorage: valid,
    clauMemoria: JSON.stringify([ambitPerDefecte(), valid]),
    idPagina: valid
  };
}

function mapaLocalNet() {
  const net = {};
  try {
    const mapa = getVal(CLAU_STORAGE_TAXONOMIA, null);
    if (!mapa || typeof mapa !== 'object' || Array.isArray(mapa)) return net;
    for (const [clauCrua, fila] of Object.entries(mapa)) {
      const info = parsejaClauStorageLocal(clauCrua);
      const neta = info ? filaLocalNeta(info.idPagina, fila) : null;
      if (info && neta) net[info.clauStorage] = neta;
    }
  } catch {
    /* sense storage disponible */
  }
  return net;
}

function hidrataStorageLocal() {
  if (storageHidratat) return;
  storageHidratat = true;
  for (const [clauStorage, fila] of Object.entries(mapaLocalNet())) {
    const info = parsejaClauStorageLocal(clauStorage);
    if (info && !cauLocals.has(info.clauMemoria)) {
      cauLocals.set(info.clauMemoria, fila);
    }
  }
}

function persisteixMapaLocal(clauStorage, overlay) {
  try {
    const seguent = mapaLocalNet();
    if (overlay) seguent[clauStorage] = overlay;
    else delete seguent[clauStorage];
    if (Object.keys(seguent).length) setVal(CLAU_STORAGE_TAXONOMIA, seguent);
    else delVal(CLAU_STORAGE_TAXONOMIA);
    return true;
  } catch {
    return false;
  }
}

function notificaCanvi(idPagina, origen = 'servidor') {
  for (const fn of oients) fn(idPagina, origen);
}

/* Llei T47 (F4) · En tancar sessió, buidar caus d'esborranys locals i d'overlays i notificar les vistes. */
subscriuOblitTaxonomia(() => {
  generacioGlobal += 1;
  generacioCauOverlay.clear();
  cauOverlays.clear();
  cauLocals.clear();
  storageHidratat = false;
  notificaCanvi(null, 'servidor');
});

/* La taxonomia que el servidor ha acceptat: la pinta tothom, i la còpia que
   este navegador guardava de la pàgina en este àmbit ja no fa falta. Si l'àmbit
   llegia la clau plana com a reserva (clauLocalVigent), la consumix com feia la
   base: si es quedara, una D4 de versió local més alta taparia el que s'acaba de desar. */
export function registraOverlayTaxonomiaLocal(idPagina, overlay, externalConfig = null) {
  const valid = idPaginaValidTaxonomia(idPagina);
  if (!valid) return;
  const clau = clauCauOverlay(valid, externalConfig);
  generacioCauOverlay.set(clau, (generacioCauOverlay.get(clau) ?? 0) + 1);
  const clauAal2 = clauCauPublicada(clau, 'aal2');
  const clauPublic = clauCauPublicada(clau, 'public');
  cauOverlays.delete(clauPublic);
  if (overlay) cauOverlays.set(clauAal2, overlay);
  else cauOverlays.delete(clauAal2);
  if (overlay) {
    hidrataStorageLocal();
    const clauLocal = clauLocalVigent(valid, externalConfig);
    if (cauLocals.delete(clauLocal)) {
      persisteixMapaLocal(clauLocal === clau ? clauStorageLocal(valid, externalConfig) : valid, null);
    }
  }
  notificaCanvi(valid, 'servidor');
}

/* Degradació honesta davant `no-disponible`: només este navegador, aïllat per àmbit de backend,
   i només per a superadmin AAL2 (useTaxonomiaPaginaOverlay). Una fila que no passa la captura no es desa. */
export function persisteixOverlayTaxonomiaLocal(idPagina, overlay, externalConfig = null) {
  const valid = idPaginaValidTaxonomia(idPagina);
  if (!valid) return false;
  const neta = overlay ? filaLocalNeta(valid, overlay) : null;
  if (overlay && !neta) return false;
  hidrataStorageLocal();
  const clauMem = clauCauOverlay(valid, externalConfig);
  const clauDisk = clauStorageLocal(valid, externalConfig);
  if (neta) cauLocals.set(clauMem, neta);
  else cauLocals.delete(clauMem);
  notificaCanvi(valid, 'local');
  return persisteixMapaLocal(clauDisk, neta);
}

export function lligOverlayTaxonomiaLocal(idPagina, externalConfig = null) {
  const valid = idPaginaValidTaxonomia(idPagina);
  if (!valid) return null;
  hidrataStorageLocal();
  return cauLocals.get(clauLocalVigent(valid, externalConfig)) ?? null;
}

export function resetOverlaysTaxonomiaPerTests() {
  generacioGlobal += 1;
  generacioCauOverlay.clear();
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
export function triaOverlay(publicat, local) {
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

export function useTaxonomiaPaginaOverlay(idPaginaCru, explicitConfig, { recordaAbsencia = false } = {}) {
  const sessio = useSessioTaxonomia();
  const uiState = useEstatUITaxonomia();
  const externalConfig = explicitConfig !== undefined ? explicitConfig : (uiState?.externalConfig ?? null);
  const configRef = useRef(externalConfig);
  useLayoutEffect(() => {
    configRef.current = externalConfig;
  });
  const potVeureLocal = sessio?.esSuperadmin === true && sessio?.nivell === 'aal2';
  const autoritat = potVeureLocal ? 'aal2' : 'public';
  const usuariKey = sessio?.currentUser?.id ? String(sessio.currentUser.id) : 'anon';
  if (potVeureLocal) hidrataStorageLocal();
  const idPagina = idPaginaValidTaxonomia(idPaginaCru);
  const clau = clauCauOverlay(idPagina, externalConfig);
  const clauPub = clauCauPublicada(clau, autoritat);
  const [estat, setEstat] = useState(() => ({
    clau: clauPub,
    usuariKey,
    fila: lligOverlayDeCau(clauPub).fila
  }));
  const [versioSub, setVersioSub] = useState(0);
  const [, setTickLocal] = useState(0);
  const fixaEstat = (seguentClau, seguentUsuari, seguentFila) => {
    setEstat((prev) => (
      prev.clau === seguentClau
      && prev.usuariKey === seguentUsuari
      && Object.is(prev.fila, seguentFila)
        ? prev
        : { clau: seguentClau, usuariKey: seguentUsuari, fila: seguentFila }
    ));
  };
  const overlay = estat.clau === clauPub && estat.usuariKey === usuariKey
    ? estat.fila
    : lligOverlayDeCau(clauPub).fila;

  useEffect(() => {
    const escolta = (canviat, origen) => {
      if (!canviat || canviat === idPagina) {
        fixaEstat(clauPub, usuariKey, lligOverlayDeCau(clauPub).fila);
        if (origen === 'local') setTickLocal((v) => v + 1);
        else setVersioSub((v) => v + 1);
      }
    };
    oients.add(escolta);
    return () => { oients.delete(escolta); };
  }, [clauPub, idPagina, usuariKey]);

  useEffect(() => {
    if (!idPagina || !clau || !clauPub) {
      fixaEstat(null, usuariKey, null);
      return undefined;
    }
    const enCau = lligOverlayDeCau(clauPub, recordaAbsencia);
    if (enCau.trobat) {
      fixaEstat(clauPub, usuariKey, enCau.fila);
      return undefined;
    }
    if (typeof lligTaxonomiaPagina !== 'function') {
      fixaEstat(clauPub, usuariKey, null);
      return undefined;
    }
    const ctrl = new AbortController();
    const genInicial = versioMutacioClau(clau);
    const configActual = configRef.current;
    let viu = true;
    const teCap = () => {
      try {
        return typeof teCapacitat === 'function' ? Boolean(teCapacitat('taxonomiaPagines', configActual)) : true;
      } catch {
        return false;
      }
    };
    (async () => {
      let disponible = teCap();
      if (!disponible && estatArrencada.fase !== FASE.SEGELLAT) {
        try {
          await esperaHostLlest(ctrl.signal);
        } catch {
          if (viu && !ctrl.signal.aborted) fixaEstat(clauPub, usuariKey, null);
          return;
        }
        if (!viu || ctrl.signal.aborted || versioMutacioClau(clau) !== genInicial) return;
        disponible = teCap();
      }
      if (!disponible) {
        if (viu && !ctrl.signal.aborted) fixaEstat(clauPub, usuariKey, null);
        return;
      }
      try {
        const opcionsLectura = configActual ? { ...configActual, signal: ctrl.signal } : { signal: ctrl.signal };
        const res = await Promise.resolve(lligTaxonomiaPagina(idPagina, opcionsLectura));
        if (!viu || ctrl.signal.aborted || versioMutacioClau(clau) !== genInicial) return;
        const fila = res?.overlay ?? res ?? null;
        if (fila && typeof fila === 'object' && Array.isArray(fila.categoriesSistema)) {
          cauOverlays.set(clauPub, fila);
          fixaEstat(clauPub, usuariKey, fila);
        } else {
          // UTMR-05 · Una resposta buida del servidor queda anotada per a les targetes; una de malmesa, no.
          if (fila == null) cauOverlays.set(clauPub, SENSE_OVERLAY);
          else cauOverlays.delete(clauPub);
          fixaEstat(clauPub, usuariKey, null);
        }
      } catch {
        if (viu && !ctrl.signal.aborted && versioMutacioClau(clau) === genInicial) {
          fixaEstat(clauPub, usuariKey, null);
        }
      }
    })();
    return () => {
      viu = false;
      ctrl.abort();
    };
  }, [clau, clauPub, idPagina, usuariKey, versioSub, recordaAbsencia]);

  return triaOverlay(overlay, potVeureLocal && clau ? (cauLocals.get(clauLocalVigent(idPagina, externalConfig)) ?? null) : null);
}
