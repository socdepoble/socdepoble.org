/**
 * descarrega.js — guardar un fitxer al dispositiu (Blob + <a download>).
 *
 * Només ho fa la persona, amb un clic: el full per al metge i la còpia de
 * seguretat. L'adreça blob: és local i es revoca en acabar; res ix per la
 * xarxa. És l'únic lloc de Salut que crea adreces de fitxer.
 *
 * K6-CL-R1.1-01 · Dins de l'app nativa (Capacitor) un clic sobre una adreça
 * blob: no desa res (iOS cancel·la la navegació i Android no la descarrega):
 * allí el fitxer es lliura pel menú de compartir del sistema, si el pot
 * compartir, i només és fet quan el menú es resol. Si no es pot o la persona
 * el tanca, torna false: la vista no diu «descarregat» ni anota cap còpia.
 * A la web, el de sempre.
 */

/* El pont que el WebView injecta (window.Capacitor), com esAppNativa() de
   src/config/origenPublic.js, que Salut no importa (privacitat.test.js:
   fora de Salut, només les peces declarades). */
function dinsDeLApp() {
  try {
    return globalThis.window?.Capacitor?.isNativePlatform?.() === true;
  } catch {
    return false;
  }
}

/* El menú de compartir amb este fitxer, com DetallPrivacitat.jsx (BOT-04):
   Web Share amb `files` és fora del baseline i es pregunta abans. */
async function compartixFitxer({ nom, tipus, dades }) {
  if (typeof File !== 'function' || typeof navigator === 'undefined') return false;
  if (typeof navigator.share !== 'function' || typeof navigator.canShare !== 'function') return false;
  try {
    const fitxer = new File([dades], nom, { type: tipus });
    if (navigator.canShare({ files: [fitxer] }) !== true) return false;
    await navigator.share({ files: [fitxer] });
    return true;
  } catch {
    /* La persona ha tancat el menú (AbortError) o el sistema l'ha rebutjat: no s'ha lliurat res. */
    return false;
  }
}

/** Descarrega `dades` (Uint8Array o text) amb el nom i el tipus donats. Promet true si el fitxer ha arribat a la persona. */
export async function descarregaFitxer({ nom, tipus, dades }) {
  if (dinsDeLApp()) return compartixFitxer({ nom, tipus, dades });
  if (typeof URL?.createObjectURL !== 'function' || typeof document === 'undefined') return false;
  const url = URL.createObjectURL(new Blob([dades], { type: tipus }));
  const enllac = document.createElement('a');
  enllac.href = url;
  enllac.download = nom;
  enllac.rel = 'noopener';
  /* Enllaç despenjat, com UniversalListCard.jsx (ofereixFitxer) i DetallPrivacitat.jsx:
     el clic no necessita penjar-lo del document de fora (Llei 06). */
  enllac.click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
  return true;
}
