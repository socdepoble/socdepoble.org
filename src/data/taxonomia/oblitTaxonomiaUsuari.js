/** Purga síncrona de preferències privades, independent del catàleg editorial.
 * El store reactiu, si ja està carregat, invalida el seu cau amb este canal.
 * No carrega cap chunk ni transport durant l’eixida de sessió.
 */
import { getVal, setVal, delVal } from '../../config/storage.js';

export const CLAU_STORAGE_FONT_TAXONOMIA = 'sdp.taxonomiaUsuari.v1';
export const CLAU_STORAGE_PAGINES_TAXONOMIA = 'taxonomia.pagines.local.v1';
const oients = new Set();

export function subscriuOblitTaxonomia(oient) {
  oients.add(oient);
  return () => oients.delete(oient);
}
function esAmbitDUsuari(clau, idNet) {
  if (!clau || !idNet) return false;
  if (clau === idNet) return true;
  if (clau.includes(`]_persona::${idNet}_`) || clau.endsWith(`]_persona::${idNet}`)) return true;
  if (clau.includes(`_${idNet}_entitat::`) || clau.includes(`]_${idNet}_`)) return true;
  if (clau.startsWith(`persona::${idNet}_`) || clau === `persona::${idNet}`) return true;
  if (clau.includes(`_persona::${idNet}_`) || clau.endsWith(`_persona::${idNet}`)) return true;
  return clau.split(/[:/|]/).includes(idNet);
}
export function oblidaTaxonomiaUsuari(usuariId) {
  const idNet = usuariId == null ? '' : String(usuariId).trim();
  const brut = getVal(CLAU_STORAGE_FONT_TAXONOMIA, null);
  const mapa = brut && typeof brut === 'object' && brut.ambits && typeof brut.ambits === 'object'
    && !Array.isArray(brut.ambits) ? brut.ambits : Object.create(null);
  const ambits = Object.create(null);
  let canviat = false;
  for (const [clau, valor] of Object.entries(mapa)) {
    if (!idNet || esAmbitDUsuari(clau, idNet)) { canviat = true; continue; }
    ambits[clau] = valor;
  }
  if (!idNet || canviat) {
    if (idNet && Object.keys(ambits).length) setVal(CLAU_STORAGE_FONT_TAXONOMIA, { v: 1, ambits });
    else delVal(CLAU_STORAGE_FONT_TAXONOMIA);
  }
  // Invalida també el cau en memòria: una altra pestanya pot haver buidat ja el disc.
  for (const oient of oients) {
    try { oient(); } catch { /* un consumidor no impedix la purga dels altres */ }
  }
}
