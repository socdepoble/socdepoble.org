/** Browser consumers observe the native-build evidence without delaying the first render. No native SDK import. */
import { useSyncExternalStore } from 'react';
import { buildDelBinari, subscriuBuildDelBinari } from './buildDelBinari.js';
export function useBuildDelBinari(plataforma, nativa = false) {
  const captura = () => buildDelBinari(plataforma, nativa);
  return useSyncExternalStore(subscriuBuildDelBinari, captura, captura);
}
