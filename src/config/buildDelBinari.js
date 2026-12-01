/* Onada IDEA-474 (r31, Gauntlet OTA-09) · La build del binari natiu instal·lat (versionCode d'Android,
   CFBundleVersion d'iOS). Fins ara era VERSIO_CLIENT_NATIU, una constant del paquet JS: amb l'OTA
   autoallotjada el paquet pot ser més nou que el binari, i la constant diria la build del paquet, no la
   de l'aparell (la porta de versió mínima, l'avís de versió nova, «Instal·lada al dispositiu» i el quadre
   de canals de /versions). L'entrada nativa (src/natiu/entrada.jsx) la fixa UNA sola vegada en arrencar
   amb la que diu el binari (src/natiu/versioBinari.js); a la web, a la PWA, al connector de WordPress i
   abans de fixar-la, la constant. Pur: cap DOM ni cap pont natiu (src/natiu/frontera.test.js). */
import { VERSIO_CLIENT_NATIU } from '../data/contracte.js';

const MAXIM = 2_147_483_647; // versionCode d'Android: un enter de 31 bits
let fixada = null;

export const esBuildValida = (n) => Number.isSafeInteger(n) && n > 0 && n <= MAXIM;

/** La build del binari si l'entrada nativa l'ha fixada; si no, VERSIO_CLIENT_NATIU. */
export function buildDelBinari() {
  return fixada ?? VERSIO_CLIENT_NATIU;
}

/** Fixa la build del binari una sola vegada. Torna true si l'ha fixada ara. */
export function fixaBuildDelBinari(n) {
  if (fixada !== null || !esBuildValida(n)) return false;
  fixada = n;
  return true;
}

/** Només per a les proves. */
export function _reiniciaBuildDelBinari() {
  fixada = null;
}
