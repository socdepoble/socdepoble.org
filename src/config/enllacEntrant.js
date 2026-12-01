/* Carril 1 (r31, 261201) · Registre dels enllaços de socdepoble.org que obrin
   l'App: Universal Links a iOS i App Links a Android. L'omple només
   src/natiu/enllacEntrant.js (el pont amb el connector «EnllacEntrant»), amb
   una ruta interna ja validada (camí i consulta d'un dels quatre eixos); el
   llig la closca de l'SPA (app/App.jsx), que hi navega amb el seu router.
   Mai window.location ni una URL absoluta: la ruta és de l'App.
   A la web, a la PWA i al connector queda buit per sempre.
   Pur i sense cap import, com compartirNatiu.js: qualsevol fitxer de src/ el
   pot llegir sense acostar-se mai al natiu (src/natiu/frontera.test.js).
   Estat: un sol enllaç pendent. En fred, l'enllaç arriba abans que la closca
   estiga muntada: es guarda (el darrer guanya, com un segon toc) i es lliura
   en registrar-se l'obridor. Un obridor que llança no tomba el registre. */

let obridor = null;
let pendent = null;

/* Defensa en profunditat: el pont ja l'ha validada sencera. Ací, només que siga
   una ruta de l'App (comença per una sola «/», sense «\» ni caràcters de control). */
const esRutaInterna = (ruta) => typeof ruta === 'string' && ruta.length <= 2048
  && ruta.startsWith('/') && !ruta.startsWith('//') && !ruta.includes('\\')
  && [...ruta].every((c) => c.charCodeAt(0) > 0x1f && c.charCodeAt(0) !== 0x7f);

/* Obri la ruta amb l'obridor; un obridor trencat no tomba ni el pont ni el registre. */
function obri(fn, ruta) {
  try { fn(ruta); } catch { /* L'enllaç s'ha perdut, però l'App continua. */ }
}

/**
 * La closca diu com s'obri una ruta interna: fn(ruta). Si hi havia un enllaç
 * pendent, el rep ara. Torna la funció que el desregistra (només si encara és
 * el seu); una fn que no és funció no registra res.
 * @param {(ruta: string) => void} fn
 * @returns {() => void}
 */
export function registraObridorEnllac(fn) {
  if (typeof fn !== 'function') return () => {};
  obridor = fn;
  if (pendent !== null) {
    const ruta = pendent;
    pendent = null;
    obri(fn, ruta);
  }
  return () => { if (obridor === fn) obridor = null; };
}

/**
 * El pont natiu hi deixa una ruta interna validada. Sense obridor, queda
 * pendent (només la darrera). Mai llança.
 * @param {string} ruta camí i consulta, p. ex. '/mur/123' o '/notes/a?b=1'
 * @returns {boolean} cert si la ruta s'ha pres (oberta o pendent)
 */
export function lliuraEnllacEntrant(ruta) {
  if (!esRutaInterna(ruta)) return false;
  if (obridor) obri(obridor, ruta);
  else pendent = ruta;
  return true;
}

/** Només per a proves: oblida l'obridor i l'enllaç pendent. */
export function _reiniciaEnllacEntrant() {
  obridor = null;
  pendent = null;
}
