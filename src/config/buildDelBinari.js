/* Onada IDEA-474 · Build del binari confirmada pel pont natiu. Abans de confirmar-la,
   Android/iOS retornen null (desconeguda), mai la constant d'un paquet JS que pot arribar per OTA.
   Web/PWA/WordPress conserven la reserva VERSIO_CLIENT_NATIU; no s'importa cap SDK natiu.
   Les vistes poden subscriure's a la fixació sense ajornar el primer render. */
import { VERSIO_CLIENT_NATIU } from '../data/contracte.js';
import { plataformaNativa } from './entradaNativa.js';

const MAXIM = 2_147_483_647; // versionCode d'Android: un enter de 31 bits
let fixada = null;
const oients = new Set();
export const subscriuBuildDelBinari = (oient) => { oients.add(oient); return () => oients.delete(oient); };
function avisa() { for (const oient of oients) { try { oient(); } catch { /* un consumidor no talla els altres */ } } }

export const esBuildValida = (n) => Number.isSafeInteger(n) && n > 0 && n <= MAXIM;

/** En natiu, només la build confirmada pel pont; null significa desconeguda. A la web, reserva compatible. */
export function buildDelBinari(plataforma = plataformaNativa(), nativa = false) {
  return fixada ?? (nativa || plataforma === 'android' || plataforma === 'ios' ? null : VERSIO_CLIENT_NATIU);
}

/** Fixa la build del binari una sola vegada. Torna true si l'ha fixada ara. */
export function fixaBuildDelBinari(n) {
  if (fixada !== null || !esBuildValida(n)) return false;
  fixada = n;
  avisa();
  return true;
}

/** Només per a les proves. */
export function _reiniciaBuildDelBinari() {
  fixada = null;
  avisa();
}
