/**
 * fontUnicaTaxonomia.js — IDEA-454 (v1.2.29 · Font Única Taxonòmica Reactiva).
 *
 * Una sola font de veritat reactiva (`useSyncExternalStore`) per a `/notes` i `/connectar`:
 *   · Categories mare canòniques vives: «🌿 Natura i Patrimoni» i «💻 TIC», amb les
 *     seues subcarpetes/etiquetes desplegables procedents d'ETIQUETES_COMUNES.
 *   · Totes les etiquetes vives del sistema (`ETIQUETES_COMUNES`, 5 llengües).
 *   · Interruptors per àmbit (`scopeKey`) per activar/desactivar la categorització i
 *     les etiquetes predefinides de Sóc de Poble / Sistema.
 *   · Creació i gestió reactiva de les categories i etiquetes pròpies de l'usuari actiu.
 */
import { useMemo, useSyncExternalStore } from 'react';
import { getVal, setVal, delVal } from '../../config/storage.js';
import { ETIQUETES_COMUNES, SISTEMA_CATEGORIES_12, labelsSistema, nomEtiquetaComuna, slugTaxonomia } from './taxonomiaPublicacio.js';
import { localitzaCategoriesMares, nomCategoriaCanonica, nomEstructural } from './taxonomiaCanonica.js';
import { ETIQUETES_RETIRADES } from './vocabulariCanonic.js';
import { CLAU_STORAGE_FONT_TAXONOMIA, subscriuOblitTaxonomia } from './oblitTaxonomiaUsuari.js';
export { CLAU_STORAGE_FONT_TAXONOMIA, oblidaTaxonomiaUsuari } from './oblitTaxonomiaUsuari.js';

export { labelsSistema, nomEtiquetaComuna };


export const CATEGORIA_SISTEMA_CANONICA = 'Sistema';
export const CATEGORIA_MUR_CANONICA = 'Mur';
export const CATEGORIA_MERCAT_CANONICA = 'Mercat';
export const CATEGORIA_CALENDARI_CANONICA = 'Calendari';
export const CATEGORIA_CATALEGS_CANONICA = 'Catàlegs';
export const CATEGORIA_POBLES_CANONICA = 'Pobles';
export const ETIQUETA_ESPECIAL_APLEC = 'Aplec';

export const NOMS_CATEGORIES_SISTEMA_12 = Object.freeze(SISTEMA_CATEGORIES_12.map((c) => c.nom));
export const FORMATS_CATEGORIES_SISTEMA = Object.freeze(['Vídeo', 'PDF']);
export const CATEGORIES_SISTEMA_INICIALS = Object.freeze([CATEGORIA_SISTEMA_CANONICA]);
export const CATEGORIES_MUR_INICIALS = Object.freeze([CATEGORIA_MUR_CANONICA]);

export const CATEGORIA_MARE_NATURA = '🌿 Natura i Patrimoni';
export const CATEGORIA_MARE_TIC = '💻 TIC';

const LABELS_MARE_TIC = Object.freeze({
  ca: CATEGORIA_MARE_TIC,
  es: '💻 TIC',
  en: '💻 ICT',
  eu: '💻 IKT',
  gl: '💻 TIC',
});

export const CATEGORIES_MARE_VIVES = Object.freeze([
  Object.freeze({ id: 'natura-patrimoni', nom: CATEGORIA_MARE_NATURA, nomCanonic: CATEGORIA_MARE_NATURA, icon: '🌿' }),
  Object.freeze({ id: 'tic', nom: CATEGORIA_MARE_TIC, nomCanonic: CATEGORIA_MARE_TIC, icon: '💻' }),
]);

export function categoriesMarePerIdioma(idioma = 'ca') {
  if (!idioma || idioma === 'ca') return CATEGORIES_MARE_VIVES;
  return [
    {
      id: 'natura-patrimoni',
      nom: nomCategoriaCanonica('natura-excursions', idioma) || CATEGORIA_MARE_NATURA,
      nomCanonic: CATEGORIA_MARE_NATURA,
      icon: '🌿',
    },
    {
      id: 'tic',
      nom: LABELS_MARE_TIC[idioma] || CATEGORIA_MARE_TIC,
      nomCanonic: CATEGORIA_MARE_TIC,
      icon: '💻',
    },
  ];
}

export function pindolaCategoriaSistema(nomCanonic, { idioma = 'ca', href } = {}) {
  const text = nomEstructural(nomCanonic, idioma) || nomCanonic;
  return {
    text,
    className: 'sdp-badge-system',
    ...(href ? { href } : {}),
  };
}

export function pindolaCategoriaMare(idONom, { idioma = 'ca', href } = {}) {
  const mares = categoriesMarePerIdioma(idioma);
  const trobada = mares.find((m) => m.id === idONom || m.nom === idONom)
    || CATEGORIES_MARE_VIVES.find((m) => m.id === idONom || m.nom === idONom);
  const text = trobada
    ? (mares.find((m) => m.id === trobada.id)?.nom || trobada.nom)
    : String(idONom || '').trim();
  return {
    text,
    className: 'sdp-badge-category',
    ...(href ? { href } : {}),
  };
}

export function pindolaEtiquetaComuna(nomCanonic, { idioma = 'ca', className = 'sdp-badge-tag', href } = {}) {
  const text = nomEtiquetaComuna(nomCanonic, idioma) || nomCanonic;
  return {
    text,
    className,
    ...(href ? { href } : {}),
  };
}

function localitzaCategoriaPoble(nom, idioma = 'ca') {
  if (!nom || !idioma || idioma === 'ca') return nom;
  if (nom === CATEGORIA_MARE_TIC) return LABELS_MARE_TIC[idioma] || nom;
  const mare = localitzaCategoriesMares([{ text: nom }], idioma)[0]?.text;
  if (mare && mare !== nom) return mare;
  return nomEstructural(nom, idioma) || nom;
}

const ETIQUETES_MARE_TIC = new Set([
  'Autonomia tecnològica',
  'Disseny',
  'Documentació',
  'Eines digitals',
  'Idees',
  'Llibres',
  'Memfotisme',
  'Node 0',
  'Premsa',
  'Projectes',
  'Xarxes lliures',
]);

/* Etiqueta reservada per a l'ús personal/privat del veïnat; «Gastronomia» és l'etiqueta oficial de sistema. */
export const ETIQUETES_USUARI_RESERVADES_SUGGERIDES = Object.freeze(['Menjar i Beure']);

/* Nucli ordenat de les 12 Etiquetes de Sistema compartides entre Bloc de Notes, /connectar i Cada Cosa al Seu Lloc. */
export const ETIQUETES_SISTEMA_NUCLI_12 = Object.freeze([
  'Reivindicant',
  'Muntanya',
  'Món rural',
  'Cultura',
  'Llengua',
  'Gastronomia',
  'Botànica',
  'Eines digitals',
  'Xarxes lliures',
  'Node 0',
  'Disseny',
  'Autonomia tecnològica',
]);
export const ETIQUETES_SISTEMA_NUCLI_11 = ETIQUETES_SISTEMA_NUCLI_12;
const ORDRE_NUCLI_12 = new Map(ETIQUETES_SISTEMA_NUCLI_12.map((nom, idx) => [nom, idx]));

const RETIRADES_NORMALITZADES = new Set(
  ETIQUETES_RETIRADES.map((nom) => slugTaxonomia(nom)).filter(Boolean)
);

const CODIS_IDIOMES_TAXONOMIA = ['ca', 'es', 'en', 'eu', 'gl'];

const INDEX_ETIQUETA_A_CANONICA = (() => {
  const mapa = new Map();
  for (const e of ETIQUETES_COMUNES) {
    mapa.set(e.nom.toLocaleLowerCase('ca'), e.nom);
    const sBase = slugTaxonomia(e.nom);
    if (sBase) mapa.set(sBase, e.nom);
    for (const lang of CODIS_IDIOMES_TAXONOMIA) {
      const trad = nomEtiquetaComuna(e.nom, lang);
      if (trad) {
        mapa.set(trad.toLocaleLowerCase('ca'), e.nom);
        const sTrad = slugTaxonomia(trad);
        if (sTrad) mapa.set(sTrad, e.nom);
      }
    }
  }
  return mapa;
})();

const INDEX_MARE_A_CANONICA = (() => {
  const mapa = new Map();
  for (const lang of CODIS_IDIOMES_TAXONOMIA) {
    for (const m of categoriesMarePerIdioma(lang)) {
      mapa.set(m.nom.toLocaleLowerCase('ca'), m.nomCanonic);
      const s = slugTaxonomia(m.nom);
      if (s) mapa.set(s, m.nomCanonic);
      mapa.set(m.id, m.nomCanonic);
    }
  }
  mapa.set('🌿 nature & heritage', CATEGORIA_MARE_NATURA);
  mapa.set('nature-heritage', CATEGORIA_MARE_NATURA);
  return mapa;
})();

/** Retorna la clau canònica valenciana d'una etiqueta comuna del sistema (acceptant qualsevol de les 5 llengües). */
export function clauCanonicaEtiquetaSistema(nomEtiqueta) {
  const net = typeof nomEtiqueta === 'string' ? nomEtiqueta.trim() : '';
  if (!net) return null;
  return INDEX_ETIQUETA_A_CANONICA.get(net.toLocaleLowerCase('ca'))
    || INDEX_ETIQUETA_A_CANONICA.get(slugTaxonomia(net))
    || null;
}

/** Retorna el nom canònic d'una categoria mare viva si el text correspon a una mare en qualsevol de les 5 llengües. */
export function mareCanonicaDeCategoria(nomCategoria) {
  const net = typeof nomCategoria === 'string' ? nomCategoria.trim() : '';
  if (!net) return null;
  return INDEX_MARE_A_CANONICA.get(net.toLocaleLowerCase('ca'))
    || INDEX_MARE_A_CANONICA.get(slugTaxonomia(net))
    || null;
}

/** Retorna quina categoria mare viva agrupa una etiqueta comuna del sistema (en qualsevol de les 5 llengües). */
export function mareVivaDeLEtiqueta(nomEtiqueta) {
  const canonica = clauCanonicaEtiquetaSistema(nomEtiqueta);
  if (!canonica) return null;
  return ETIQUETES_MARE_TIC.has(canonica) ? CATEGORIA_MARE_TIC : CATEGORIA_MARE_NATURA;
}

function construeixEntradaSistema(e, idioma = 'ca') {
  const esTic = ETIQUETES_MARE_TIC.has(e.nom);
  return {
    clau: e.nom,
    slug: e.slug,
    label: nomEtiquetaComuna(e.nom, idioma) || e.nom,
    labels: e.labels,
    mareId: esTic ? 'tic' : 'natura-patrimoni',
    mare: esTic ? CATEGORIA_MARE_TIC : CATEGORIA_MARE_NATURA,
    troncIdJoc: esTic ? 'tic' : 'natura-i-patrimoni',
  };
}

/** Nucli canònic ordenat de les 12 Etiquetes de Sistema (SSOT compartida amb el joc Cada Cosa al Seu Lloc). */
export function etiquetesSistemaNucli(idioma = 'ca') {
  const perNom = new Map(ETIQUETES_COMUNES.map((e) => [e.nom, e]));
  return ETIQUETES_SISTEMA_NUCLI_12
    .map((nom) => perNom.get(nom))
    .filter(Boolean)
    .map((e) => construeixEntradaSistema(e, idioma));
}

/** Totes les etiquetes comunes vives del sistema en la llengua indicada (primer les 12 del nucli, després la resta). */
export function etiquetesVivesDelSistema(idioma = 'ca') {
  const ordenades = [...ETIQUETES_COMUNES].sort((a, b) => {
    const ia = ORDRE_NUCLI_12.has(a.nom) ? ORDRE_NUCLI_12.get(a.nom) : 999;
    const ib = ORDRE_NUCLI_12.has(b.nom) ? ORDRE_NUCLI_12.get(b.nom) : 999;
    return ia - ib;
  });
  return ordenades.map((e) => construeixEntradaSistema(e, idioma));
}

const MAX_TEXT = 64;
const MAX_ELEMENTS_USUARI = 80;

function netejaNomTaxonomia(valor) {
  if (typeof valor !== 'string') return '';
  const net = valor.replace(/\s+/gu, ' ').trim().slice(0, MAX_TEXT);
  if (!net) return '';
  if (RETIRADES_NORMALITZADES.has(slugTaxonomia(net))) return '';
  return net;
}

function deduplicaLlistaTaxonomia(llista) {
  if (!Array.isArray(llista)) return [];
  const vistes = new Set();
  const resultat = [];
  for (const item of llista) {
    const net = netejaNomTaxonomia(item);
    if (!net) continue;
    const clau = net.toLocaleLowerCase('ca');
    if (vistes.has(clau)) continue;
    vistes.add(clau);
    resultat.push(net);
  }
  return resultat;
}

function normalitzaLlistaUsuari(llista) {
  return deduplicaLlistaTaxonomia(llista).slice(0, MAX_ELEMENTS_USUARI);
}

const MAX_CLAU_AMBIT = 320;
const LLISTA_BUIDA = Object.freeze([]);
const ESTAT_PER_DEFECTE = Object.freeze({
  mostraCategoriesSistema: true,
  mostraEtiquetesSistema: true,
  categoriesUsuari: LLISTA_BUIDA,
  etiquetesUsuari: LLISTA_BUIDA,
});

let oients = new Set();
let memoriaCauJson = null;
let memoriaCauMapa = Object.create(null);

function clauAmbit(scopeKey) {
  const text = typeof scopeKey === 'string' && scopeKey.trim()
    ? scopeKey.trim().slice(0, MAX_CLAU_AMBIT)
    : 'default';
  return text;
}

function lligTot() {
  const brut = getVal(CLAU_STORAGE_FONT_TAXONOMIA, null);
  const serialitzat = JSON.stringify(brut ?? null);
  if (serialitzat === memoriaCauJson) return memoriaCauMapa;
  memoriaCauJson = serialitzat;
  const mapa = Object.create(null);
  if (brut && typeof brut === 'object' && brut.ambits && typeof brut.ambits === 'object') {
    for (const [clau, val] of Object.entries(brut.ambits)) {
      if (!val || typeof val !== 'object') continue;
      mapa[clau] = Object.freeze({
        mostraCategoriesSistema: val.mostraCategoriesSistema !== false,
        mostraEtiquetesSistema: val.mostraEtiquetesSistema !== false,
        categoriesUsuari: Object.freeze(normalitzaLlistaUsuari(val.categoriesUsuari)),
        etiquetesUsuari: Object.freeze(normalitzaLlistaUsuari(val.etiquetesUsuari)),
      });
    }
  }
  memoriaCauMapa = mapa;
  return mapa;
}

function estatDAmbit(scopeKey) {
  const mapa = lligTot();
  const clau = clauAmbit(scopeKey);
  return Object.hasOwn(mapa, clau) ? mapa[clau] : ESTAT_PER_DEFECTE;
}

function escriuAmbit(scopeKey, mutador) {
  const clau = clauAmbit(scopeKey);
  const mapa = lligTot();
  const actual = Object.hasOwn(mapa, clau) ? mapa[clau] : ESTAT_PER_DEFECTE;
  const seguentBrut = mutador(actual);
  const seguent = {
    mostraCategoriesSistema: seguentBrut.mostraCategoriesSistema !== false,
    mostraEtiquetesSistema: seguentBrut.mostraEtiquetesSistema !== false,
    categoriesUsuari: normalitzaLlistaUsuari(seguentBrut.categoriesUsuari),
    etiquetesUsuari: normalitzaLlistaUsuari(seguentBrut.etiquetesUsuari),
  };
  const ambits = Object.create(null);
  for (const [k, v] of Object.entries(mapa)) {
    ambits[k] = {
      mostraCategoriesSistema: v.mostraCategoriesSistema,
      mostraEtiquetesSistema: v.mostraEtiquetesSistema,
      categoriesUsuari: [...v.categoriesUsuari],
      etiquetesUsuari: [...v.etiquetesUsuari],
    };
  }
  ambits[clau] = seguent;
  memoriaCauJson = null;
  setVal(CLAU_STORAGE_FONT_TAXONOMIA, { v: 1, ambits });
  oients.forEach((fn) => fn());
}

export function subscriuFontUnicaTaxonomia(oient) {
  oients.add(oient);
  return () => { oients.delete(oient); };
}

export function alternaCategoriesSistema(scopeKey, actiu) {
  escriuAmbit(scopeKey, (actual) => ({ ...actual, mostraCategoriesSistema: Boolean(actiu) }));
}

export function alternaEtiquetesSistema(scopeKey, actiu) {
  escriuAmbit(scopeKey, (actual) => ({ ...actual, mostraEtiquetesSistema: Boolean(actiu) }));
}

export function afigCategoriaUsuari(scopeKey, nom) {
  const net = netejaNomTaxonomia(nom);
  if (!net) return false;
  escriuAmbit(scopeKey, (actual) => ({
    ...actual,
    categoriesUsuari: [...actual.categoriesUsuari, net],
  }));
  return true;
}

export function eliminaCategoriaUsuari(scopeKey, nom) {
  const net = typeof nom === 'string' ? nom.trim().toLocaleLowerCase('ca') : '';
  if (!net) return;
  escriuAmbit(scopeKey, (actual) => ({
    ...actual,
    categoriesUsuari: actual.categoriesUsuari.filter((c) => c.toLocaleLowerCase('ca') !== net),
  }));
}

export function afigEtiquetaUsuari(scopeKey, nom) {
  const net = netejaNomTaxonomia(nom);
  if (!net) return false;
  escriuAmbit(scopeKey, (actual) => ({
    ...actual,
    etiquetesUsuari: [...actual.etiquetesUsuari, net],
  }));
  return true;
}

export function eliminaEtiquetaUsuari(scopeKey, nom) {
  const net = typeof nom === 'string' ? nom.trim().toLocaleLowerCase('ca') : '';
  if (!net) return;
  escriuAmbit(scopeKey, (actual) => ({
    ...actual,
    etiquetesUsuari: actual.etiquetesUsuari.filter((t) => t.toLocaleLowerCase('ca') !== net),
  }));
}

export function _reiniciaFontUnicaTaxonomia() {
  memoriaCauJson = null;
  memoriaCauMapa = Object.create(null);
  delVal(CLAU_STORAGE_FONT_TAXONOMIA);
  oients.forEach((fn) => fn());
}

// El canal lleuger compartit conserva la purga síncrona encara que este tros
// s’haja carregat abans: invalida el mapa i avisa els hooks ja subscrits.
subscriuOblitTaxonomia(() => {
  memoriaCauJson = null;
  memoriaCauMapa = Object.create(null);
  oients.forEach((fn) => fn());
});

/**
 * Hook reactiu per a `/notes` i `/connectar`.
 */
export function useFontUnicaTaxonomia(
  scopeKey,
  { idioma = 'ca', categoriesPoble = LLISTA_BUIDA, etiquetesPoble = LLISTA_BUIDA, notes = LLISTA_BUIDA } = {}
) {
  const estat = useSyncExternalStore(
    subscriuFontUnicaTaxonomia,
    () => estatDAmbit(scopeKey),
    () => estatDAmbit(scopeKey)
  );

  return useMemo(() => {
    const etiquetesSistema = etiquetesVivesDelSistema(idioma);
    const maresIdioma = categoriesMarePerIdioma(idioma);
    const categoriesMare = estat.mostraCategoriesSistema ? maresIdioma : LLISTA_BUIDA;
    const categoriesSerieFixa = deduplicaLlistaTaxonomia([
      ...maresIdioma.map((c) => c.nom),
      ...categoriesPoble
        .filter((c) => c && !RETIRADES_NORMALITZADES.has(slugTaxonomia(c)))
        .map((c) => localitzaCategoriaPoble(c, idioma)),
    ]);
    const categoriesSistema = estat.mostraCategoriesSistema ? categoriesSerieFixa : LLISTA_BUIDA;

    const categoriesNotes = [];
    const etiquetesNotes = [];
    for (const nota of Array.isArray(notes) ? notes : []) {
      for (const cat of nota?.categories || []) {
        const net = netejaNomTaxonomia(cat);
        if (net) categoriesNotes.push(net);
      }
      for (const tag of nota?.tags || []) {
        const net = netejaNomTaxonomia(tag);
        if (net) etiquetesNotes.push(net);
      }
    }

    const totesCategories = deduplicaLlistaTaxonomia([
      ...categoriesSistema,
      ...estat.categoriesUsuari,
      ...categoriesNotes,
    ]);

    const etiquetesSerieFixa = deduplicaLlistaTaxonomia([
      ...etiquetesSistema.map((e) => e.label),
      ...etiquetesPoble.filter((t) => t && !RETIRADES_NORMALITZADES.has(slugTaxonomia(t))),
    ]);
    const etiquetesSerie = estat.mostraEtiquetesSistema ? etiquetesSerieFixa : LLISTA_BUIDA;

    const totesEtiquetes = deduplicaLlistaTaxonomia([
      ...etiquetesSerie,
      ...estat.etiquetesUsuari,
      ...etiquetesNotes,
    ]);

    return {
      ...estat,
      categoriesMare,
      categoriesSerieFixa,
      categoriesSistema,
      etiquetesSistema,
      etiquetesSerieFixa,
      etiquetesSerie,
      totesCategories,
      totesEtiquetes,
    };
  }, [estat, idioma, categoriesPoble, etiquetesPoble, notes]);
}
