/** v1.2.28 · C6 (IDEA-410/411) · Porta asíncrona dels productes canònics del Rebost i de la resolució de les línies
 * de «Què dinem?» (rebostReferencia.generated.js, ~95 kB): cap fila entra al paquet inicial.
 *
 * La mateixa porta de compilació que mercadona.js i src/apps/nevera/manifest.js, com a literal exacte: amb
 * VITE_SDP_APP_NEVERA=0, Vite trau el tros. Només l'importa el motor de la recepta (un tros diferit). */
import { empremtaLinies } from '../patrimoni/empremtaQueDinem.js';

const importaReferencia = import.meta.env.VITE_SDP_APP_NEVERA !== '0'
  ? () => import('./rebostReferencia.generated.js')
  : null;

let pendent;

export function carregaReferenciaRebost() {
  if (!importaReferencia) return Promise.reject(new Error('El catàleg de referència del Rebost no està inclòs en este build.'));
  if (!pendent) pendent = importaReferencia().then((modul) => Object.freeze({
    metadades: modul.METADADES_REBOST_REFERENCIA,
    productes: modul.PRODUCTES_REBOST_REFERENCIA,
    perId: new Map(modul.PRODUCTES_REBOST_REFERENCIA.map((p) => [p.id, p])),
    resolucio: modul.RESOLUCIO_QUE_DINEM,
    empremtes: modul.EMPREMTES_INGREDIENTS_QUE_DINEM
  })).catch((error) => { pendent = null; throw error; });
  return pendent;
}

/** La resolució d'una recepta del llibre, o null si no n'hi ha o si les línies no casen (el llibre ha canviat).
 * Gauntlet v1.2.28 · No n'hi ha prou amb el recompte: l'empremta de les línies ha de ser la de la generació. */
export function resolucioDeRecepta(referencia, recepta) {
  const slug = recepta?.slug;
  if (!referencia || typeof slug !== 'string' || !Object.hasOwn(referencia.resolucio, slug)) return null;
  if (!referencia.empremtes || !Object.hasOwn(referencia.empremtes, slug)) return null;
  const resolucio = referencia.resolucio[slug];
  if (!Array.isArray(recepta.ingredients) || resolucio.length !== recepta.ingredients.length) return null;
  return empremtaLinies(recepta.ingredients) === referencia.empremtes[slug] ? resolucio : null;
}
