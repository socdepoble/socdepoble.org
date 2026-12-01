/* Onada IDEA-474 (r31, Gauntlet OTA-09) · Llig la build del binari instal·lat amb
   LiveUpdate.getVersionCode() (versionCode d'Android, CFBundleVersion d'iOS) i la fixa a
   config/buildDelBinari.js, una sola vegada. Sense connector (la build 32 i anteriors) o fora del natiu
   no fixa res i es queda VERSIO_CLIENT_NATIU, que en eixos binaris és la seua build. Amb el connector,
   una resposta estranya o un pont que no respon dins de TOPALL_MS també deixen la constant, que llavors
   és la del PAQUET (amb l'OTA pot ser més nova que el binari): és el límit declarat (Gauntlet r31, F3).
   Mai llança ni escriu a la consola. */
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
