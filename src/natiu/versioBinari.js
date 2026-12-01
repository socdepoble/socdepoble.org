/* Onada IDEA-474 · Llig el versionCode/CFBundleVersion natiu i el fixa una sola vegada.
   Sense connector, amb error, resposta invàlida o topall, no fixa cap build: el proveïdor continua
   desconegut en natiu. Un resultat tardà després del topall no canvia el proveïdor.
   La reserva web és independent. Mai llança ni escriu a la consola en els camins observats.
   Onada 261201 (build 33, OTA-A10) · I la versió del binari (getVersionName: versionName d'Android,
   CFBundleShortVersionString d'iOS) amb el mateix patró i el mateix topall: semver estricte X.Y.Z o res.
   Amb l'OTA, la versió del paquet JS (VERSIO_SISTEMA) pot ser més nova que la del binari instal·lat. */
import { connectorLiveUpdate } from './connectorLiveUpdate.js';
import { esBuildValida, esVersioValida, fixaBuildDelBinari, fixaVersioDelBinari } from '../config/buildDelBinari.js';

export const TOPALL_MS = 1500;
const FORMA = /^[0-9]{1,10}$/;

/** El text (retallat) del camp que torna el mètode del pont, o null. Mai llança ni deixa cap rellotge. */
async function llegeixDelPont({ nucli, topallMs, metode, camp }) {
  const connector = connectorLiveUpdate(nucli);
  if (!connector || typeof connector[metode] !== 'function') return null;
  let rellotge;
  try {
    const resposta = await Promise.race([
      Promise.resolve().then(() => connector[metode]()),
      new Promise((resol) => { rellotge = setTimeout(() => resol(null), topallMs); })
    ]);
    return resposta && typeof resposta[camp] === 'string' ? resposta[camp].trim() : null;
  } catch {
    return null;
  } finally {
    clearTimeout(rellotge);
  }
}

/** La build que diu el binari (enter), o null. */
export async function llegeixBuildDelBinari({ nucli, topallMs = TOPALL_MS } = {}) {
  const text = await llegeixDelPont({ nucli, topallMs, metode: 'getVersionCode', camp: 'versionCode' });
  if (!text || !FORMA.test(text)) return null;
  const n = Number(text);
  return esBuildValida(n) ? n : null;
}

/** La versió que diu el binari (X.Y.Z estricte), o null. */
export async function llegeixVersioDelBinari({ nucli, topallMs = TOPALL_MS } = {}) {
  const text = await llegeixDelPont({ nucli, topallMs, metode: 'getVersionName', camp: 'versionName' });
  return esVersioValida(text) ? text : null;
}

/** Llig i fixa la build del binari. Torna true si l'ha fixada. */
export async function fixaBuildNatiu(opcions) {
  const n = await llegeixBuildDelBinari(opcions);
  return n !== null && fixaBuildDelBinari(n);
}

/** Llig i fixa la build i la versió del binari, en paral·lel. Torna { build, versio }: quina ha fixat ara. */
export async function fixaNatiu(opcions) {
  const [build, versio] = await Promise.all([llegeixBuildDelBinari(opcions), llegeixVersioDelBinari(opcions)]);
  return Object.freeze({
    build: build !== null && fixaBuildDelBinari(build),
    versio: versio !== null && fixaVersioDelBinari(versio)
  });
}
