/* Onada IDEA-474 · Llig el versionCode/CFBundleVersion natiu i el fixa una sola vegada.
   Sense connector, amb error, resposta invàlida o topall, no fixa cap build: el proveïdor continua
   desconegut en natiu. Un resultat tardà després del topall no canvia el proveïdor.
   La reserva web és independent. Mai llança ni escriu a la consola en els camins observats. */
import { connectorLiveUpdate } from './connectorLiveUpdate.js';
import { esBuildValida, fixaBuildDelBinari } from '../config/buildDelBinari.js';

export const TOPALL_MS = 1500;
const FORMA = /^[0-9]{1,10}$/;

/** La build que diu el binari (enter), o null. */
export async function llegeixBuildDelBinari({ nucli, topallMs = TOPALL_MS } = {}) {
  const connector = connectorLiveUpdate(nucli);
  if (!connector || typeof connector.getVersionCode !== 'function') return null;
  let rellotge;
  try {
    const resposta = await Promise.race([
      Promise.resolve().then(() => connector.getVersionCode()),
      new Promise((resol) => { rellotge = setTimeout(() => resol(null), topallMs); })
    ]);
    const text = resposta && typeof resposta.versionCode === 'string' ? resposta.versionCode.trim() : null;
    if (!text || !FORMA.test(text)) return null;
    const n = Number(text);
    return esBuildValida(n) ? n : null;
  } catch {
    return null;
  } finally {
    clearTimeout(rellotge);
  }
}

/** Llig i fixa la build del binari. Torna true si l'ha fixada. */
export async function fixaBuildNatiu(opcions) {
  const n = await llegeixBuildDelBinari(opcions);
  return n !== null && fixaBuildDelBinari(n);
}
