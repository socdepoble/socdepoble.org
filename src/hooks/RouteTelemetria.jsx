import { useEffect } from 'react';
import { useLocation } from '../app/contexts/RouterContext';
import { useUIState } from '../app/contexts/UIContext';

/*
 * Compta una visita per canvi de ruta (telemetria poca-solta, ../data/telemetria.js).
 * Germà de RouteSEO: es munta una vegada a AppDataLoader i no pinta res.
 *
 * Criteri d'incrustació, el mateix que useSEO: només compta quan l'amfitrió
 * declara que Sóc de Poble és l'ama del document (manageDocumentHead: true,
 * com fa main.jsx a socdepoble.org). On penja l'element no declara res. Sense
 * eixa declaració (WordPress, Sollutia, qualsevol pàgina que l'incruste), dins
 * d'un iframe o amb window.__SDP_EMBEDDED__, la pàgina és d'un altre: mana la
 * seua política de privacitat i, si compta, ho fa amb el seu window.umami, a
 * qui telemetria.js ja passa els esdeveniments. Posar-li un comptador propi
 * que no ha demanat no és de poble. La configuració de l'amfitrió només la veu
 * React; per això ací es declara al contracte (declaraEncastada), que així
 * tampoc envia els esdeveniments.
 *
 * La ruta es passa crua: el contracte decidix si és repetida abans de tapar-la
 * (/notes/n1 i /notes/n2 són dues visites) i envia només /notes/*. Sense ruta
 * (router fora de la seua base) no hi ha visita nostra que comptar.
 *
 * K12-CL-R2.3-06 · Este component no pinta res: el contracte (≈2,8 KB) es
 * carrega amb import() dins de l'efecte i no viatja al tros d'arrencada. Totes
 * les crides s'encadenen a la mateixa promesa, i per això arriben en l'ordre
 * dels efectes. Si la càrrega falla, es torna a provar al pròxim canvi de ruta.
 * Mentre no arriba la declaració, el contracte ja compta com a encastada
 * (telemetria.js, el valor segur): cap Connectar no l'avança.
 */
function esAmaDelDocument(externalConfig) {
  if (typeof window === 'undefined') return false;
  if (externalConfig?.manageDocumentHead !== true || window.__SDP_EMBEDDED__) return false;
  return window.self === window.top;
}

let carrega = null;
const telemetria = () => (carrega ??= import('../data/telemetria.js').catch((error) => { carrega = null; throw error; }));

export function RouteTelemetria() {
  const { pathname } = useLocation();
  const { externalConfig } = useUIState();
  const propia = esAmaDelDocument(externalConfig);

  useEffect(() => {
    // Mai trenca la navegació: telemetria.js ja no llança, però la ruta és sagrada.
    telemetria().then(({ declaraEncastada, registraVisita }) => {
      declaraEncastada(!propia);
      if (propia && pathname) registraVisita(pathname);
    }).catch(() => { /* sense comptar, la ruta continua */ });
  }, [pathname, propia]);

  return null;
}
