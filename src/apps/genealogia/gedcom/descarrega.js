/**
 * descarrega.js — guardar un fitxer al dispositiu (Blob + <a download>).
 *
 * Només ho fa la persona, amb un clic, després de revisar el text («Prepara,
 * no publica»). L'adreça blob: és local i es revoca en acabar; res ix per la
 * xarxa. És l'únic fitxer de l'Arbre Genealògic que crea adreces de fitxer.
 * El nom del fitxer mai porta cap nom de persona, de casa ni de poble.
 *
 * K6-CL-R1.1-01 · Dins de l'app nativa (Capacitor) un clic sobre una adreça
 * blob: no desa res (iOS cancel·la la navegació i Android no la descarrega):
 * allí el fitxer es lliura pel menú de compartir del sistema, si el pot
 * compartir, i només és fet quan el menú es resol. Si no es pot o la persona
 * el tanca, torna false: la vista diu «copia el text» i no anota cap còpia.
 * A la web, el de sempre.
 */

export const TIPUS_GED = 'text/vnd.familysearch.gedcom;charset=utf-8';
export const TIPUS_JSON = 'application/json;charset=utf-8';

const EXTENSIONS = Object.freeze(['ged', 'json']);
const RE_ISO_DATA = /^(\d{4})-(\d{2})-(\d{2})/;

const dosXifres = (n) => (n < 10 ? `0${n}` : String(n));

/** 'arbre-genealogic-AAAA-MM-DD.ged' (o .json) a partir de la data d'ara. */
export function nomFitxer(extensio, { ara } = {}) {
  if (!EXTENSIONS.includes(extensio)) throw new TypeError('extensio');
  let dia = '';
  if (ara instanceof Date && !Number.isNaN(ara.getTime())) {
    dia = `${ara.getFullYear()}-${dosXifres(ara.getMonth() + 1)}-${dosXifres(ara.getDate())}`;
  } else if (typeof ara === 'string') {
    const m = RE_ISO_DATA.exec(ara);
    if (m) dia = `${m[1]}-${m[2]}-${m[3]}`;
  }
  return dia ? `arbre-genealogic-${dia}.${extensio}` : `arbre-genealogic.${extensio}`;
}

/* El pont que el WebView injecta (window.Capacitor), com esAppNativa() de
   src/config/origenPublic.js, que l'Arbre no importa (privacitat.test.js:
   fora de l'app, només les peces declarades). */
function dinsDeLApp() {
  try {
    return globalThis.window?.Capacitor?.isNativePlatform?.() === true;
  } catch {
    return false;
  }
}

/* El menú de compartir amb este fitxer, com DetallPrivacitat.jsx (BOT-04):
   Web Share amb `files` és fora del baseline i es pregunta abans. */
async function compartixText(contingut, nom, tipus) {
  if (typeof File !== 'function' || typeof navigator === 'undefined') return false;
  if (typeof navigator.share !== 'function' || typeof navigator.canShare !== 'function') return false;
  try {
    const fitxer = new File([contingut], nom, { type: tipus });
    if (navigator.canShare({ files: [fitxer] }) !== true) return false;
    await navigator.share({ files: [fitxer] });
    return true;
  } catch {
    /* La persona ha tancat el menú (AbortError) o el sistema l'ha rebutjat: no s'ha lliurat res. */
    return false;
  }
}

/** Descarrega `contingut` amb el nom i el tipus donats. Promet true si el fitxer ha arribat a la persona. */
export async function descarregaText(contingut, nom, tipus = 'text/plain;charset=utf-8') {
  if (typeof contingut !== 'string' || typeof nom !== 'string' || nom === '') return false;
  if (dinsDeLApp()) return compartixText(contingut, nom, tipus);
  if (typeof URL?.createObjectURL !== 'function' || typeof document === 'undefined') return false;
  const url = URL.createObjectURL(new Blob([contingut], { type: tipus }));
  const enllac = document.createElement('a');
  enllac.href = url;
  enllac.download = nom;
  enllac.rel = 'noopener';
  /* Enllaç despenjat, com a Salut: el clic no necessita penjar-lo del document. */
  enllac.click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
  return true;
}
