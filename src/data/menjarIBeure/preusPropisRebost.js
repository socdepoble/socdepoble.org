/** v1.2.28 · C6 (IDEA-410/411) · El preu propi de la persona per a un producte del Rebost, desat només al dispositiu.
 *
 * Mecanisme de preferències que ja existix (src/config/storage.js: getVal/setVal/delVal, síncrons per contracte;
 * tractor-persistencia L1/L2). Un sol registre acotat: com a molt MAXIM_PREUS_PROPIS productes, cada un amb
 * { importCentims, quantitat, unitat, data } (el que ha pagat per un format comprat, sense convertir-lo a decimals).
 * Res no ix del dispositiu: compartir-lo amb la mitjana del poble serà una capacitat opcional del port neutral. */
import { delVal, getVal, setVal } from '../../config/storage.js';
import { preuPropiValid } from './escandallAutomatic.js';

export const CLAU_PREUS_PROPIS = 'rebost_preus_propis_v1';
export const MAXIM_PREUS_PROPIS = 300;
const ID_PRODUCTE = /^(?:reb|mer)-[a-z0-9-]{1,96}$/;
const UNITATS = ['g', 'kg', 'ml', 'cl', 'l', 'u'];
const DATA = /^\d{4}-\d{2}-\d{2}$/;

function netejaEntrada(entrada) {
  if (!entrada || typeof entrada !== 'object' || !UNITATS.includes(entrada.unitat)) return null;
  const neta = { importCentims: entrada.importCentims, quantitat: entrada.quantitat, unitat: entrada.unitat };
  if (!preuPropiValid(neta, neta.unitat)) return null;
  return typeof entrada.data === 'string' && DATA.test(entrada.data) ? { ...neta, data: entrada.data } : neta;
}

/** Mapa net producteId → preu propi; qualsevol cosa estranya del disc es descarta. */
export function llegeixPreusPropis() {
  const desat = getVal(CLAU_PREUS_PROPIS, null);
  const preus = desat && typeof desat === 'object' && desat.v === 1 && desat.preus && typeof desat.preus === 'object' ? desat.preus : {};
  const net = {};
  for (const [id, entrada] of Object.entries(preus).slice(0, MAXIM_PREUS_PROPIS)) {
    const neta = ID_PRODUCTE.test(id) ? netejaEntrada(entrada) : null;
    if (neta) net[id] = Object.freeze(neta);
  }
  return Object.freeze(net);
}

/** Desa (o substituïx) el preu propi d'un producte. Torna el mapa nou, o null si no s'ha pogut desar. */
export function desaPreuPropi(producteId, { importCentims, quantitat, unitat }, avui = new Date()) {
  if (!ID_PRODUCTE.test(producteId || '')) return null;
  const entrada = netejaEntrada({ importCentims, quantitat, unitat, data: avui.toISOString().slice(0, 10) });
  if (!entrada) return null;
  const actuals = { ...llegeixPreusPropis() };
  delete actuals[producteId];
  if (Object.keys(actuals).length >= MAXIM_PREUS_PROPIS) return null;
  const preus = { ...actuals, [producteId]: entrada };
  return setVal(CLAU_PREUS_PROPIS, { v: 1, preus }) ? llegeixPreusPropis() : null;
}

/** Torna al preu orientatiu: oblida el preu propi d'un producte. */
export function oblidaPreuPropi(producteId) {
  const actuals = { ...llegeixPreusPropis() };
  if (!Object.hasOwn(actuals, producteId)) return llegeixPreusPropis();
  delete actuals[producteId];
  if (Object.keys(actuals).length === 0) delVal(CLAU_PREUS_PROPIS);
  else setVal(CLAU_PREUS_PROPIS, { v: 1, preus: actuals });
  return llegeixPreusPropis();
}
