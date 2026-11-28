/** v1.2.28 · C6 (IDEA-410/411) · Escandall automàtic d'una recepta de «Què dinem?» sense cap camp obligatori.
 *
 * Cadena de resolució de cada línia (especificació VER-10, §2.1), determinista:
 *   1. La línia del llibre ja ve resolta en components [producte, quantitat, unitat, origen] per a 4 racions
 *      (rebostReferencia.generated.js): quantitat del llibre, mesura casolana o estimació marcada com a tal.
 *   2. Preu de cada producte, per precedència: el preu propi de la persona (al dispositiu) → la mitjana del poble
 *      (només amb 5 mostres o més) → la referència del Node 0 → el preu de referència del catàleg.
 *   3. Tot el càlcul passa per calculaEscandall (escandall.js): cèntims enters i fraccions exactes; s'arrodonix
 *      només en pintar. Minva domèstica 0 %.
 * L'aigua d'aixeta i els estris del llibre no sumen; l'aigua es pot comptar embotellada amb un commutador.
 * Res d'ací escriu, llig la xarxa ni toca el text del llibre. */
import { calculaEscandall, unitatsCompatibles } from './escandall.js';

export const RACIONS_BASE_QUE_DINEM = 4;
export const AIGUA_AIXETA = 'reb-aigua-aixeta';
export const ORIGENS_PREU = Object.freeze(['usuari', 'comunitat', 'ia_node0', 'cataleg_base']);
export const MOSTRES_MINIMES_COMUNITAT = 5;
/** L'import màxim d'un preu (5.000,00 €): el mateix límit per al càlcul, el disc i el camp del preu propi. */
export const PREU_MAXIM_CENTIMS = 500000;
const racionsValides = (v) => Number.isSafeInteger(v) && v >= 1 && v <= 10000;
const preuValid = (v) => Number.isSafeInteger(v) && v >= 0 && v <= PREU_MAXIM_CENTIMS;

/** Un preu propi desat: import pagat per un format comprat (500 g, 1 l, 6 u…), sense passar per decimals. */
export function preuPropiValid(preu, unitatProducte) {
  return Boolean(preu && typeof preu === 'object' && preuValid(preu.importCentims)
    && typeof preu.quantitat === 'number' && Number.isFinite(preu.quantitat) && preu.quantitat > 0 && preu.quantitat <= 1000000
    && /^\d+(?:\.\d{1,6})?$/.test(String(preu.quantitat))
    && unitatsCompatibles(preu.unitat, unitatProducte));
}

/** El preu que s'aplica a un producte i d'on ve. `preusComunitat` i `preusNode0`: Map(producteId → { preuUnitariCentims, unitat, mostres? }). */
export function preuDeProducte(producte, { preusPropis = null, preusComunitat = null, preusNode0 = null } = {}) {
  const propi = preusPropis && Object.hasOwn(preusPropis, producte.id) ? preusPropis[producte.id] : null;
  if (preuPropiValid(propi, producte.unitatPreuUnitari)) {
    return { preuCents: propi.importCentims, quantitatCompra: propi.quantitat, unitatCompra: propi.unitat, origen: 'usuari' };
  }
  const comunitat = preusComunitat?.get?.(producte.id);
  if (comunitat && preuValid(comunitat.preuUnitariCentims) && comunitat.unitat === producte.unitatPreuUnitari
    && Number.isSafeInteger(comunitat.mostres) && comunitat.mostres >= MOSTRES_MINIMES_COMUNITAT) {
    return { preuCents: comunitat.preuUnitariCentims, quantitatCompra: 1, unitatCompra: producte.unitatPreuUnitari, origen: 'comunitat' };
  }
  const node0 = preusNode0?.get?.(producte.id);
  if (node0 && preuValid(node0.preuUnitariCentims) && node0.unitat === producte.unitatPreuUnitari) {
    return { preuCents: node0.preuUnitariCentims, quantitatCompra: 1, unitatCompra: producte.unitatPreuUnitari, origen: 'ia_node0' };
  }
  return { preuCents: producte.preuUnitariCentims, quantitatCompra: 1, unitatCompra: producte.unitatPreuUnitari, origen: 'cataleg_base' };
}

/** Gauntlet v1.2.28 · La base de racions d'un component: les quantitats del llibre i les mesures casolanes es
 * reescalen amb la base que diu la persona; les estimades («estimacio_4_racions») ja són per a 4 racions. */
export function racionsBaseDeComponent(origenQuantitat, racionsBase = RACIONS_BASE_QUE_DINEM) {
  return origenQuantitat === 'estimada' ? RACIONS_BASE_QUE_DINEM : racionsBase;
}

/** La quantitat d'un component escalada a les racions triades (només per a pintar: el càlcul usa la fracció exacta). */
export function quantitatEscalada(quantitat, racions, racionsBase = RACIONS_BASE_QUE_DINEM) {
  return Math.round((quantitat * racions / racionsBase) * 100) / 100;
}

/**
 * @param {{ resolucio: Array<Array<[string, number, string, string]>>, productes: Map<string, object>, racions?: number,
 *   racionsBase?: number, preusPropis?: object|null, preusComunitat?: Map|null, preusNode0?: Map|null, aiguaEmbotellada?: boolean }} dades
 */
export function escandallAutomatic({ resolucio, productes, racions = RACIONS_BASE_QUE_DINEM, racionsBase = RACIONS_BASE_QUE_DINEM,
  preusPropis = null, preusComunitat = null, preusNode0 = null, aiguaEmbotellada = false }) {
  if (!Array.isArray(resolucio) || !(productes instanceof Map)) throw new TypeError('Cal la resolució de la recepta i els productes.');
  if (!racionsValides(racions) || !racionsValides(racionsBase)) throw new RangeError('Racions: enter d’1 a 10.000.');
  const preus = { preusPropis, preusComunitat, preusNode0 };
  const totes = [];
  const linies = resolucio.map((components, index) => {
    const parts = components.map(([id, quantitat, unitat, origenQuantitat], k) => {
      const base = racionsBaseDeComponent(origenQuantitat, racionsBase);
      let producte = productes.get(id);
      if (!producte) return { producteId: id, quantitat, unitat, origenQuantitat, racionsBase: base, estat: 'pendent' };
      const aigua = id === AIGUA_AIXETA;
      if (aigua && aiguaEmbotellada && producte.alternativaEmbotelladaId && productes.has(producte.alternativaEmbotelladaId)) {
        producte = productes.get(producte.alternativaEmbotelladaId);
      }
      const estri = producte.tipus === 'estri';
      const preu = estri ? { preuCents: 0, quantitatCompra: 1, unitatCompra: producte.unitatPreuUnitari, origen: 'cataleg_base' } : preuDeProducte(producte, preus);
      const linia = { id: `${index}-${k}`, preuCents: preu.preuCents, quantitatCompra: preu.quantitatCompra, unitatCompra: preu.unitatCompra,
        quantitat, unitat, minvaPercent: 0, factorNumerador: racions, factorDenominador: base };
      totes.push(linia);
      return { producteId: producte.id, producte, quantitat, unitat, origenQuantitat, racionsBase: base, preu, aigua: aigua && !aiguaEmbotellada, estri, linia };
    });
    const calcul = calculaEscandall({ racions, linies: parts.filter((p) => p.linia).map((p) => p.linia) });
    let k = 0;
    const detall = parts.map(({ linia, ...p }) => (linia ? { ...p, costCents: calcul.linies[k++].costCents } : { ...p, costCents: null }));
    return {
      index, components: detall, costCents: detall.every((p) => p.costCents != null) ? calcul.costTotalCents : null,
      estimada: detall.some((p) => p.origenQuantitat === 'estimada'),
      gratuita: detall.length > 0 && detall.every((p) => p.aigua || p.estri)
    };
  });
  const total = calculaEscandall({ racions, linies: totes });
  const complet = total.estat === 'complet' && linies.every((l) => l.costCents != null);
  return {
    racions, racionsBase, estat: complet ? 'complet' : 'parcial',
    costTotalCents: complet ? total.costTotalCents : null, costRacioCents: complet ? total.costRacioCents : null,
    costParcialCents: total.costParcialCents, linies,
    recomptes: {
      linies: linies.length,
      calculades: linies.filter((l) => l.costCents != null).length,
      estimades: linies.filter((l) => l.estimada).length,
      gratuites: linies.filter((l) => l.gratuita).length,
      ambPreuPropi: linies.filter((l) => l.components.some((p) => p.preu?.origen === 'usuari')).length,
      ambAigua: resolucio.some((c) => c.some(([id]) => id === AIGUA_AIXETA))
    }
  };
}
