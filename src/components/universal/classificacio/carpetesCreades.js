/**
 * carpetesCreades.js · Onada R6 · Bloc 2 (P1-d) · Les carpetes que la persona
 * crea en línia (la «Nova carpeta» de BotoneraClassificacio i el desaCarpeta
 * de l'editor de Notes) sobreviuen a la recàrrega i no deixen cap nota
 * apuntant a una carpeta fantasma.
 *
 * Les carpetes de sèrie venen de la llavor (NOTE_FOLDERS_SEED). Des de R12 hi
 * ha contracte per a crear-ne al servidor (`carpetesNotes`, vegeu
 * creaCarpetaCreada més avall); sense eixa capacitat, en mode seed/local o amb
 * les crides síncrones de sempre (desaCarpetaCreada), la carpeta nova es guarda al magatzem de
 * preferències local (config/storage.js), amb el patró de
 * workspace/carpetesVisibles.js, per àmbit (el scopeKey de Notes: backend,
 * actor i tenant; un altre compte del mateix dispositiu no les hereta):
 *   { v: 1, ambits: { '<ambit>': [{ id: 'f-festes', nom: 'Festes' }] } }
 *
 * Ids sense col·lisió (resolCarpeta): el MATEIX nom (trim, espais plegats i
 * minúscules; els accents compten, «Fèstes» no és «Festes») reutilitza la
 * carpeta que ja hi ha; un altre nom que dona un slug ja pres en pren un amb
 * sufix: f-festes, f-festes-2, f-festes-3…
 *
 * Res que puga créixer: AMBITS_MAXIMS àmbits i CARPETES_MAXIMES carpetes per
 * àmbit; els mapes no tenen prototip. Si l'escriptura falla (mode privat,
 * quota), la carpeta val igual en esta càrrega.
 *
 * Onada R32 · Invariant R31 (Codex R31 lot_03 · P2-T3) · Un id nou del
 * navegador no ocupa mai l'espai reservat: ni el dels ids de servidor
 * (f-<uuid>) ni el de les carpetes de sèrie (f-mur, f-notes…). Un nom que hi
 * cauria pren f-carpeta-<slug> (esIdReservat, slugBaseDeCarpeta). Els noms no
 * canvien, i les carpetes que ja hi ha no es reescriuen mai.
 *
 * v1.2.29 · Costura final (S3, Mestre 261130_1257) · L'àmbit de Notes d'una
 * entitat amb tenant passa de LLARGADA_MAXIMA_AMBIT i abans queia a 'comu': dues
 * entitats compartien el calaix. Un àmbit llarg té ara una clau curta i
 * determinista ('h:' + FNV-1a de 64 bits + '|' + la coa de 150, que conserva
 * l'uid, l'org i el tenant). Les seues lectures són la unió de la clau pròpia i
 * de 'comu', que queda com a llegat de només lectura (la pantalla d'ara no
 * canvia); les escriptures van només a la clau pròpia. Sense àmbit, 'comu' com
 * sempre. La purga de 'comu' és una decisió del Mestre que no es fa ací.
 */
import { useSyncExternalStore } from 'react';
import { STORAGE_PREFIX, getVal, setVal } from '../../../config/storage.js';
import { NOTE_FOLDERS_SEED } from '../../../data/carpetesSeed.js';

export const CLAU_CARPETES_CREADES = 'classificacio-carpetes-creades';
export const AMBIT_COMU = 'comu';
export const AMBITS_MAXIMS = 16;
export const CARPETES_MAXIMES = 200;
const VERSIO = 1;
const LLARGADA_MAXIMA_NOM = 80;
const LLARGADA_MAXIMA_SLUG = 80;
const LLARGADA_MAXIMA_ID = 100;
const LLARGADA_MAXIMA_AMBIT = 200;
const PATRO_ID = /^f-[a-z0-9]+(?:-[a-z0-9]+)*$/;
/* L'id que posa el servidor (note_folders: 'f-' || gen_random_uuid()), el mateix patró que
   carpetaDeFila (src/data/carpetesNotes.js) i migracioCarpetesLocals.js; i els de sèrie. */
const ID_DE_SERVIDOR = /^f-[0-9a-f]{8}-(?:[0-9a-f]{4}-){3}[0-9a-f]{12}$/;
const IDS_DE_SERIE = new Set(NOTE_FOLDERS_SEED.map((carpeta) => carpeta.id));
const CAP = Object.freeze([]);

const mapaBuit = () => Object.create(null);
const BUIT = Object.freeze({ v: VERSIO, ambits: Object.freeze(mapaBuit()) });
const esObjecte = (valor) => valor !== null && typeof valor === 'object' && !Array.isArray(valor);
const esAmbitValid = (ambit) => typeof ambit === 'string' && ambit.length > 0 && ambit.length <= LLARGADA_MAXIMA_AMBIT;

/** El nom tal com es mostra: sense espais als extrems ni espais repetits. */
const netejaNom = (nom) => String(nom ?? '').trim().replace(/\s+/g, ' ');

/** La clau de comparació d'un nom de carpeta: el nom net en minúscules. Els accents compten. */
export function clauDeNom(nom) {
  return netejaNom(nom).toLocaleLowerCase('ca');
}

/** Un id de l'espai reservat: el d'una carpeta de servidor (f-<uuid>) o el d'una de sèrie. */
export const esIdReservat = (id) => typeof id === 'string' && (ID_DE_SERVIDOR.test(id) || IDS_DE_SERIE.has(id));

/** L'slug d'un nom tal qual (sense accents ni signes): «Fèstes» i «Festes» donen el mateix, f-festes. */
export function slugDelNom(nom) {
  const base = netejaNom(nom)
    .toLowerCase()
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, LLARGADA_MAXIMA_SLUG)
    .replace(/-+$/g, '');
  return `f-${base || 'carpeta'}`;
}

/**
 * L'slug base d'una carpeta nova: el del nom, fora de l'espai reservat. «Mur» dona
 * f-carpeta-mur i un nom que és un UUID dona f-carpeta-<uuid>; la resta, com sempre.
 */
export function slugBaseDeCarpeta(nom) {
  const slug = slugDelNom(nom);
  return esIdReservat(slug) ? `f-carpeta-${slug.slice(2)}` : slug;
}

/**
 * La carpeta per a un nom escrit, dins de les que ja hi ha.
 * @returns {{ id: string, nom: string, nova: boolean } | null} null si el nom és buit.
 */
export function resolCarpeta(nom, existents = CAP) {
  const net = netejaNom(nom);
  if (!net) return null;
  const llista = Array.isArray(existents) ? existents : CAP;
  const clau = clauDeNom(net);
  const mateixa = llista.find((c) => c && (clauDeNom(c.nom) === clau || String(c.id) === net));
  if (mateixa) return { id: String(mateixa.id), nom: String(mateixa.nom ?? net), nova: false };
  const base = slugBaseDeCarpeta(net);
  const presos = new Set(llista.filter(Boolean).map((c) => String(c.id)));
  let id = base;
  /* Onada R32 · R31 · Cap sufix no torna a entrar a l'espai reservat. */
  for (let n = 2; presos.has(id) || esIdReservat(id); n += 1) id = `${base}-${n}`;
  return { id, nom: net.slice(0, LLARGADA_MAXIMA_NOM), nova: true };
}

const esCarpetaValida = (carpeta) => esObjecte(carpeta)
  && typeof carpeta.id === 'string' && carpeta.id.length <= LLARGADA_MAXIMA_ID && PATRO_ID.test(carpeta.id)
  && typeof carpeta.nom === 'string' && netejaNom(carpeta.nom).length > 0 && carpeta.nom.length <= LLARGADA_MAXIMA_NOM;

/** Només àmbits i carpetes vàlids, sense ids repetits, dins dels límits; la resta es descarta. */
export function normalitzaCarpetesCreades(cru) {
  if (!esObjecte(cru) || cru.v !== VERSIO || !esObjecte(cru.ambits)) return BUIT;
  const ambits = mapaBuit();
  let quants = 0;
  for (const [ambit, llista] of Object.entries(cru.ambits)) {
    if (quants >= AMBITS_MAXIMS) break;
    if (!esAmbitValid(ambit) || !Array.isArray(llista)) continue;
    const vistos = new Set();
    const bones = [];
    for (const carpeta of llista) {
      if (bones.length >= CARPETES_MAXIMES) break;
      if (!esCarpetaValida(carpeta) || vistos.has(carpeta.id)) continue;
      vistos.add(carpeta.id);
      bones.push(Object.freeze({ id: carpeta.id, nom: netejaNom(carpeta.nom) }));
    }
    if (bones.length) {
      ambits[ambit] = Object.freeze(bones);
      quants += 1;
    }
  }
  return Object.freeze({ v: VERSIO, ambits: Object.freeze(ambits) });
}

let cache = null;
const oients = new Set();
const estat = () => {
  if (!cache) cache = normalitzaCarpetesCreades(getVal(CLAU_CARPETES_CREADES, null));
  return cache;
};

/* v1.2.29 · Costura final (S3, Mestre 261130_1257) · La clau d'un àmbit llarg. FNV-1a de 64
   bits sobre les unitats UTF-16 (determinista, no criptogràfica) i la coa de l'àmbit; la
   clau no passa mai de LLARGADA_MAXIMA_AMBIT. Es memoritza: es llig a cada pintat. */
const PREFIX_AMBIT_LLARG = 'h:';
const COA_AMBIT_LLARG = 150;
const FNV64_BASE = 0xcbf29ce484222325n;
const FNV64_PRIMER = 0x100000001b3n;
const MASCARA_64 = 0xffffffffffffffffn;
const CLAUS_LLARGUES_MAXIMES = 64;
const esAmbitLlarg = (ambit) => typeof ambit === 'string' && ambit.length > LLARGADA_MAXIMA_AMBIT;
function fnv1a64hex(text) {
  let hash = FNV64_BASE;
  for (let i = 0; i < text.length; i += 1) {
    hash = ((hash ^ BigInt(text.charCodeAt(i))) * FNV64_PRIMER) & MASCARA_64;
  }
  return hash.toString(16).padStart(16, '0');
}
const clausLlargues = new Map();
function clauDAmbitLlarg(ambit) {
  let clau = clausLlargues.get(ambit);
  if (clau === undefined) {
    if (clausLlargues.size >= CLAUS_LLARGUES_MAXIMES) clausLlargues.clear();
    clau = `${PREFIX_AMBIT_LLARG}${fnv1a64hex(ambit)}|${ambit.slice(-COA_AMBIT_LLARG)}`;
    clausLlargues.set(ambit, clau);
  }
  return clau;
}

/** L'àmbit vàlid, la clau curta d'un àmbit llarg (S3) o la reserva comuna. */
export const ambitDeCarpetes = (ambit) => {
  if (esAmbitValid(ambit)) return ambit;
  return esAmbitLlarg(ambit) ? clauDAmbitLlarg(ambit) : AMBIT_COMU;
};

/* S3 · La unió d'un àmbit llarg: primer el llegat de 'comu' (el que ja es veia, en el mateix
   ordre), després les pròpies que no hi són. Una per estat i clau: estable entre lectures. */
const unions = new WeakMap();
function ambLlegatComu(actual, clau) {
  const propies = actual.ambits[clau] ?? CAP;
  const llegat = actual.ambits[AMBIT_COMU] ?? CAP;
  if (!llegat.length) return propies;
  if (!propies.length) return llegat;
  let perClau = unions.get(actual);
  if (!perClau) {
    perClau = new Map();
    unions.set(actual, perClau);
  }
  let unio = perClau.get(clau);
  if (!unio) {
    const delLlegat = new Set(llegat.map((carpeta) => carpeta.id));
    unio = Object.freeze([...llegat, ...propies.filter((carpeta) => !delLlegat.has(carpeta.id))]);
    perClau.set(clau, unio);
  }
  return unio;
}

/** Les carpetes creades d'un àmbit (llista congelada i estable entre lectures). */
export function carpetesCreades(ambit) {
  const clau = ambitDeCarpetes(ambit);
  return esAmbitLlarg(ambit) ? ambLlegatComu(estat(), clau) : estat().ambits[clau] ?? CAP;
}

/**
 * Desa una carpeta creada en línia. Idempotent: un id que ja hi és no es
 * duplica ni canvia de nom. Torna true si l'ha afegida.
 */
export function desaCarpetaCreada(ambit, carpeta) {
  const clau = ambitDeCarpetes(ambit);
  const nova = esObjecte(carpeta) ? { id: String(carpeta.id ?? ''), nom: netejaNom(carpeta.nom) } : null;
  if (!esCarpetaValida(nova)) return false;
  /* Àrbitre B2-S3 · Torna a llegir el storage abans de fusionar: una altra
     pestanya pot haver-hi desat carpetes des que esta va omplir la memòria,
     i escriure des de la memòria vella les esborraria (notes amb carpeta fantasma). */
  cache = null;
  /* S3 · Un id que ja es veu (també el del llegat de 'comu') no es duplica; només es fusiona
     la llista pròpia de la clau, mai la unió: 'comu' no s'escriu des d'un àmbit llarg. */
  const actuals = estat().ambits[clau] ?? CAP;
  if (carpetesCreades(ambit).some((c) => c.id === nova.id) || actuals.length >= CARPETES_MAXIMES) return false;
  const ambits = Object.assign(mapaBuit(), estat().ambits);
  /* Un àmbit nou quan ja n'hi ha el màxim: se'n va el més antic.
     v1.2.29 · Costura final (G2-R1-01, Mestre 261130_1257) · Mai 'comu': és el llegat de només
     lectura de les entitats i dels visitants (S3, identitat de píxel); se'n va el més antic dels altres. */
  if (!(clau in ambits) && Object.keys(ambits).length >= AMBITS_MAXIMS) {
    delete ambits[Object.keys(ambits).find((ambit) => ambit !== AMBIT_COMU)];
  }
  ambits[clau] = [...actuals, nova];
  cache = normalitzaCarpetesCreades({ v: VERSIO, ambits });
  setVal(CLAU_CARPETES_CREADES, cache);
  oients.forEach((oient) => oient());
  return true;
}

/* R12 (Onada R6, Bloc 4, B4-S1) · Quan el backend té carpetes (capacitat
   `carpetesNotes`, taula `note_folders` de la migració 76) i treballem en
   remot, la carpeta es crea al servidor ABANS de donar-la per bona: l'id
   (`f-<uuid>`) el posa el servidor, i només eixe id es pot assignar a una nota.
   També es guarda ací, al seu àmbit, perquè es veja en esta pestanya i en les
   altres ('storage') abans que loadNotes la torne a portar. Sense la capacitat,
   en mode seed/local o amb un servidor sense la migració (404), el camí és el
   de sempre: slug local i magatzem del navegador. Un altre error del servidor
   es propaga i no deixa cap carpeta a mitges. */
const MODES_DEL_NAVEGADOR = Object.freeze(new Set(['seed', 'local']));
const esServidorSenseCarpetes = (error) => error?.status === 404 || /PGRST20[25]|42P01|42883/.test(String(error?.message || ''));

/**
 * Crea (o reutilitza pel nom) una carpeta i la deixa persistida.
 * @param {string} ambit el scopeKey de Notes
 * @param {string} nom el nom escrit
 * @param {{ existents?: Array<{id: string, nom: string}>, config?: object|null }} [opcions]
 * @returns {Promise<{ id: string, nom: string, nova: boolean, desti: 'existent'|'servidor'|'navegador' } | null>} null si el nom és buit.
 */
export async function creaCarpetaCreada(ambit, nom, { existents = CAP, config = null } = {}) {
  const totes = [...(Array.isArray(existents) ? existents : CAP), ...carpetesCreades(ambit)];
  const resolta = resolCarpeta(nom, totes);
  if (!resolta) return null;
  if (!resolta.nova) return { ...resolta, desti: 'existent' };
  const remot = config && typeof config === 'object' && !MODES_DEL_NAVEGADOR.has(config.dataMode);
  if (remot) {
    const port = await import('../../../data/backendPort.js');
    if (port.teCapacitat('carpetesNotes')) {
      try {
        const carpeta = await port.creaCarpetaNotes({ nom: resolta.nom }, config);
        desaCarpetaCreada(ambit, { id: carpeta.id, nom: carpeta.nom });
        return { id: carpeta.id, nom: carpeta.nom, nova: true, desti: 'servidor' };
      } catch (error) {
        if (!esServidorSenseCarpetes(error)) throw error;
      }
    }
  }
  desaCarpetaCreada(ambit, resolta);
  return { ...resolta, desti: 'navegador' };
}

/* D-R6-2 (Onada R6, Bloc 3; decisió de MarIA) · Una altra pestanya ha desat
   carpetes (o ha buidat el storage, key null): es torna a llegir i s'avisa,
   i les dues pestanyes veuen la carpeta nova sense recarregar. Una sola
   escolta, amb el primer oient; se'n va amb l'últim. Sense window, res. */
let escoltaStorage = null;
function enCanviDeStorage(event) {
  if (event?.key != null && event.key !== STORAGE_PREFIX + CLAU_CARPETES_CREADES) return;
  cache = null;
  oients.forEach((oient) => oient());
}

export function subscriuCarpetesCreades(oient) {
  oients.add(oient);
  if (!escoltaStorage && typeof window !== 'undefined' && typeof window.addEventListener === 'function') {
    escoltaStorage = enCanviDeStorage;
    window.addEventListener('storage', escoltaStorage);
  }
  return () => {
    oients.delete(oient);
    if (!oients.size && escoltaStorage && typeof window !== 'undefined') {
      window.removeEventListener('storage', escoltaStorage);
      escoltaStorage = null;
    }
  };
}

/** Les carpetes creades d'un àmbit, vives (useSyncExternalStore). */
export function useCarpetesCreades(ambit) {
  const llig = () => carpetesCreades(ambit);
  return useSyncExternalStore(subscriuCarpetesCreades, llig, llig);
}

/** Només per a proves: oblida la memòria (com una recàrrega de la pàgina). */
export function _reiniciaCarpetesCreades() {
  cache = null;
}
