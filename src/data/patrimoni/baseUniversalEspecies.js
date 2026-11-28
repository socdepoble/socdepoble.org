import { ESPECIES_HERBARI_LA_TORRE_117 } from './herbariLaTorre117.js';
import { FONTS_BANC_LLAVORS, entradesDelCataleg } from './bancLlavors.js';
import { binomiDeLEspecie, binomiExacteDeLHerbari } from './binomiBotanic.js';

export { EQUIVALENCIES_DE_BINOMI, binomiDeLEspecie } from './binomiBotanic.js';

/**
 * IDEA-407/408 (v1.2.28 · carril C5) · La Base Universal d'espècies de l'Espai de Treball de l'Herbari: el Llibre
 * «Herbari de La Torre» (117 fitxes) i el Llibre «Banc de Llavors» (128 varietats de 34 espècies) sobre un sol índex de
 * 147 fitxes d'espècie (117 + 34 − 4 compartides; no són 147 espècies úniques: l'Herbari repetix Ficus carica en la
 * bacorera i la figuera, Gauntlet v1.2.28). Només és estructura: no afig cap dada botànica, ni cap nom, ni cap
 * fitxa. Cada espècie del Banc s'identifica pel seu binomi (binomiBotanic.js) tal com el donen les fonts; cada fitxa de
 * l'Herbari és una espècie de la base (les seues 117 entrades ja hi compten els tàxons infraespecífics), i una espècie
 * del Banc és compartida quan el seu binomi és exactament el nom científic d'una fitxa de l'Herbari. Sense les dues
 * equivalències declarades a binomiBotanic.js, les fonts donarien 35 espècies al Banc i 3 compartides.
 */
let base = null;

/**
 * La base, calculada una sola vegada: `especies` (147), en l'ordre de l'Herbari i després el del Banc, amb
 * `{ clau, binomi, herbari: id de la fitxa | null, varietats: [ids del Banc] }`, i els índexs per fitxa i per varietat.
 */
export function baseUniversalEspecies() {
  if (base) return base;
  const especies = [];
  const perHerbari = new Map();
  const perBinomiHerbari = new Map();
  for (const fitxa of ESPECIES_HERBARI_LA_TORRE_117) {
    const binomi = binomiExacteDeLHerbari(fitxa.nomCientific);
    const especie = { clau: `herbari:${fitxa.id}`, binomi: binomi || null, herbari: fitxa.id, varietats: [] };
    especies.push(especie);
    perHerbari.set(fitxa.id, especie);
    if (binomi && !perBinomiHerbari.has(binomi)) perBinomiHerbari.set(binomi, especie);
  }
  const perVarietat = new Map();
  const nomesDelBanc = new Map();
  const delBanc = new Set();
  for (const font of FONTS_BANC_LLAVORS) {
    for (const entrada of entradesDelCataleg(font.id)) {
      const binomi = binomiDeLEspecie(entrada.nomCientific);
      if (!binomi) continue;
      delBanc.add(binomi);
      let especie = perBinomiHerbari.get(binomi);
      if (!especie) {
        especie = nomesDelBanc.get(binomi);
        if (!especie) {
          especie = { clau: `llavors:${binomi.replace(' ', '-')}`, binomi, herbari: null, varietats: [] };
          nomesDelBanc.set(binomi, especie);
          especies.push(especie);
        }
      }
      especie.varietats.push(entrada.id);
      perVarietat.set(entrada.id, especie);
    }
  }
  for (const especie of especies) { Object.freeze(especie.varietats); Object.freeze(especie); }
  const compartides = especies.filter(especie => especie.herbari && especie.varietats.length > 0);
  base = Object.freeze({
    especies: Object.freeze(especies),
    total: especies.length,
    totalHerbari: ESPECIES_HERBARI_LA_TORRE_117.length,
    totalBanc: delBanc.size,
    totalVarietats: perVarietat.size,
    compartides: Object.freeze(compartides.map(especie => especie.clau)),
    especieDeLaFitxaHerbari: id => perHerbari.get(id) ?? null,
    especieDeLaVarietat: id => perVarietat.get(id) ?? null
  });
  return base;
}

/** Les varietats del Banc de la mateixa espècie que una fitxa de l'Herbari (buit si no és compartida). */
export function varietatsDeLaFitxaHerbari(idFitxa) {
  return baseUniversalEspecies().especieDeLaFitxaHerbari(idFitxa)?.varietats ?? [];
}

/** La fitxa de l'Herbari de la mateixa espècie que una varietat del Banc (null si no n'hi ha). */
export function fitxaHerbariDeLaVarietat(idVarietat) {
  return baseUniversalEspecies().especieDeLaVarietat(idVarietat)?.herbari ?? null;
}
