import { ESPECIES_HERBARI_LA_TORRE_117 } from './herbariLaTorre117.js';

/**
 * IDEA-407/408 (v1.2.28 · carril C5) · El binomi botànic (gènere i epítet) que fa de clau de la Base Universal
 * d'espècies, en una fulla lleugera: només depén de l'Herbari, de manera que Arbres Monumentals hi pot enllaçar sense
 * portar el Banc de Llavors al seu tros. Cap dada botànica nova: només normalització de noms.
 *
 * Les dues úniques equivalències de nom són explícites i revisables: un sinònim que fa servir el Catàleg valencià
 * (Lycopersicon esculentum Mill., hui Solanum lycopersicum L.) i una grafia de la transcripció de l'Herbari
 * («Olea europea» per Olea europaea).
 */
export const EQUIVALENCIES_DE_BINOMI = Object.freeze({
  'lycopersicon esculentum': 'solanum lycopersicum',
  'olea europea': 'olea europaea'
});

const PARAULES_DE_RANG = new Set(['var', 'subsp', 'ssp', 'f', 'cv']);

/** Les paraules del nom científic en minúscules, sense diacrítics, autories entre parèntesis ni puntuació. */
export function paraulesDelNomCientific(nomCientific) {
  return String(nomCientific ?? '')
    .normalize('NFD').replace(/\p{M}/gu, '')
    .toLowerCase()
    .replace(/\([^)]*\)/g, ' ')
    .replace(/[^a-z\s]/g, ' ')
    .split(/\s+/)
    .filter(Boolean);
}

/** El binomi acceptat d'un nom científic («Capsicum annuum L.» → «capsicum annuum»), o '' si no en té. */
export function binomiDeLEspecie(nomCientific) {
  const [genere, epitet] = paraulesDelNomCientific(nomCientific);
  if (!genere || !epitet || PARAULES_DE_RANG.has(epitet)) return '';
  const binomi = `${genere} ${epitet}`;
  return EQUIVALENCIES_DE_BINOMI[binomi] ?? binomi;
}

/** El binomi d'una fitxa de l'Herbari quan el seu nom és exactament un binomi (sense rang infraespecífic), o ''. */
export function binomiExacteDeLHerbari(nomCientific) {
  return paraulesDelNomCientific(nomCientific).length === 2 ? binomiDeLEspecie(nomCientific) : '';
}

let perBinomi = null;
/** La fitxa de l'Herbari (la primera en l'ordre de la font) que és exactament l'espècie d'un nom científic, o null. */
export function fitxaHerbariDelNomCientific(nomCientific) {
  if (!perBinomi) {
    perBinomi = new Map();
    for (const fitxa of ESPECIES_HERBARI_LA_TORRE_117) {
      const binomi = binomiExacteDeLHerbari(fitxa.nomCientific);
      if (binomi && !perBinomi.has(binomi)) perBinomi.set(binomi, fitxa);
    }
  }
  const binomi = binomiDeLEspecie(nomCientific);
  return binomi ? perBinomi.get(binomi) ?? null : null;
}
