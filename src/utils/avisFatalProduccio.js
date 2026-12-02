/** KIT_S15 · Avís fatal local, opac i apagat per defecte.
 * Cada arrel té una capacitat pròpia. Només un consentiment booleà cert i
 * un receptor local explícit l'armen; cap configuració global l'activa.
 * Cap error, ruta, identificador, hora o dada de navegador entra ací.
 * El receptor és síncron, de confiança, i es crida sense arguments.
 */
const capacitats = new WeakMap();

export function creaAvisFatalProduccio() {
  const estat = { receptor: null, avisat: false };
  const capacitat = Object.freeze({
    activa(consentiment, receptor) {
      estat.receptor = !estat.avisat && consentiment === true && typeof receptor === 'function' ? receptor : null;
      return estat.receptor !== null;
    },
    revoca() { estat.receptor = null; },
  });
  capacitats.set(capacitat, estat);
  return capacitat;
}

/** Només el límit d'arrel ho crida, i només quan import.meta.env.PROD === true.
 * Els arguments sobrants s'ignoren: mai s'inspecciona un objecte Error.
 * Una fallada del receptor no pot tombar el fallback ni provocar un bucle.
 */
export function notificaFatalProduccio(capacitat) {
  const estat = capacitats.get(capacitat);
  if (!estat?.receptor || estat.avisat) return false;
  // Abans de cridar-lo: ni reentrada ni una nova autorització repetixen l'avís.
  estat.avisat = true;
  const receptor = estat.receptor;
  estat.receptor = null;
  try { receptor(); } catch { /* el fallback continua; cap log ni reintent */ }
  return true;
}
