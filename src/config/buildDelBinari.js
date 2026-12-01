/* Onada IDEA-474 · Build del binari confirmada pel pont natiu. Abans de confirmar-la,
   Android/iOS retornen null (desconeguda), mai la constant d'un paquet JS que pot arribar per OTA.
   Web/PWA/WordPress conserven la reserva VERSIO_CLIENT_NATIU; no s'importa cap SDK natiu.
   Les vistes poden subscriure's a la fixació sense ajornar el primer render.
   Onada 261201 (build 33, OTA-A10) · I la versió del binari (versionName d'Android, CFBundleShortVersionString
   d'iOS), amb el mateix patró: en natiu, null fins que el pont la confirma (src/natiu/versioBinari.js).
   Fora del natiu no hi ha reserva: config/versio.js importa package.json, que Node no carrega sense atributs
   d'importació, i este registre l'importen proves de Node (tests/natiu-build.test.mjs, per
   src/natiu/actualitzacioAppNativa.js). Qui vulga la versió del paquet a la web llig VERSIO_SISTEMA. */
import { VERSIO_CLIENT_NATIU } from '../data/contracte.js';
import { plataformaNativa } from './entradaNativa.js';

const MAXIM = 2_147_483_647; // versionCode d'Android: un enter de 31 bits
const VERSIO = /^(0|[1-9]\d{0,7})\.(0|[1-9]\d{0,7})\.(0|[1-9]\d{0,7})$/;
let fixada = null;
let versioFixada = null;
const oients = new Set();
export const subscriuBuildDelBinari = (oient) => { oients.add(oient); return () => oients.delete(oient); };
function avisa() { for (const oient of oients) { try { oient(); } catch { /* un consumidor no talla els altres */ } } }

export const esBuildValida = (n) => Number.isSafeInteger(n) && n > 0 && n <= MAXIM;
/** Semver estricte X.Y.Z (com el de la màquina d'estats de l'OTA, tooling/ota/ota-capawesome.mjs). */
export const esVersioValida = (v) => typeof v === 'string' && VERSIO.test(v);

const esNatiu = (plataforma, nativa) => nativa || plataforma === 'android' || plataforma === 'ios';

/** En natiu, només la build confirmada pel pont; null significa desconeguda. A la web, reserva compatible. */
export function buildDelBinari(plataforma = plataformaNativa(), nativa = false) {
  return fixada ?? (esNatiu(plataforma, nativa) ? null : VERSIO_CLIENT_NATIU);
}

/** La versió confirmada pel pont (X.Y.Z), o null: desconeguda en natiu i sense reserva fora d'ell. */
export function versioDelBinari() {
  return versioFixada;
}

/** Fixa la build del binari una sola vegada. Torna true si l'ha fixada ara. */
export function fixaBuildDelBinari(n) {
  if (fixada !== null || !esBuildValida(n)) return false;
  fixada = n;
  avisa();
  return true;
}

/** Fixa la versió del binari una sola vegada. Torna true si l'ha fixada ara. */
export function fixaVersioDelBinari(v) {
  if (versioFixada !== null || !esVersioValida(v)) return false;
  versioFixada = v;
  avisa();
  return true;
}

/** Només per a les proves. */
export function _reiniciaBuildDelBinari() {
  fixada = null;
  versioFixada = null;
  avisa();
}
