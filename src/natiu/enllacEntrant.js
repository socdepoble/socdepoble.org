/* Carril 1 (r31, 261201) · L'adaptador dels enllaços de socdepoble.org que obrin
   l'App: Universal Links a iOS (applinks:socdepoble.org, preparat però adormit fins que
   el Mestre done la conformitat per a encendre com.apple.developer.associated-domains a
   App.entitlements) i App Links a Android (l'àlies .EnllacWeb, adormit fins que hi ha
   l'empremta de Play).
   T19 (261202) · DEROGA els dos «adormit»: amb la conformitat del Mestre (Guió e_6a577b84
   i e_d1e50bc8), App.entitlements porta applinks:socdepoble.org i associacio-apps.json
   l'empremta vigent de Play App Signing; tots dos camins són encesos.
   Un sol contracte per a les dues plataformes: el connector propi «EnllacEntrant»
   (EnllacEntrantPlugin a ControladorSdp.swift i EnllacEntrantPlugin.java) avisa
   amb l'esdeveniment «enllac» i { url }, una URL https absoluta que el natiu ja
   ha validat i que es reté fins que algú l'escolta (l'arrencada en fred).
   Ací es torna a validar sencera (rutaDeLEnllac) i només en passa el camí i la
   consulta, que van al registre pur (config/enllacEntrant.js); la closca de
   l'SPA hi navega amb el seu router. Mai window.location, mai una URL
   absoluta, mai llança. Com compartirNatiu.js, el pont es llig del global que
   l'App injecta abans de la pàgina: cap import del nucli de Capacitor.
   Els eixos són els camins que reclamen les dues apps (scripts/botigues/associacio-apps.json,
   ios.camins, i l'àlies d'AndroidManifest.xml): /mur, /notes, /pobles i /mercat.
   Mai /auth ni /registre: les tornades d'OAuth i de recuperació són del navegador.
   Una credencial d'accés a la consulta (pareixCredencialDAutenticacio) tampoc no passa. */
import { pareixCredencialDAutenticacio } from '../config/compartirNatiu.js';
import { lliuraEnllacEntrant } from '../config/enllacEntrant.js';

export const CONNECTOR_ENLLAC = 'EnllacEntrant';
export const ESDEVENIMENT_ENLLAC = 'enllac';
export const ORIGEN_ENLLACOS = 'https://socdepoble.org';
export const ARRELS_ENLLACOS = Object.freeze(['/mur', '/notes', '/pobles', '/mercat']);
/** El sostre de l'URL sencera, el mateix maxCaracters / MAX_CARACTERS dels dos connectors natius. */
export const MAX_CARACTERS_ENLLAC = 2048;

/* Cap caràcter de control ni espai: el parser d'URL els llevaria en silenci. */
const teControlsOEspais = (text) => [...text].some((c) => c.charCodeAt(0) <= 0x20 || c.charCodeAt(0) === 0x7f);
/* Cap pujada de carpeta, doble barra, contrabarra ni separador o punt codificat. */
const SEPARADORS_PERILLOSOS = /\.\.|\/\/|\\|%2e|%2f|%5c/i;

/**
 * La ruta interna (camí + consulta) d'un enllaç nostre, o null. Pura.
 * Només https://socdepoble.org exacte (sense usuari, contrasenya, port ni
 * fragment), 2048 caràcters com a molt, el camí d'un dels quatre eixos (sol o
 * amb «/» darrere) tal com ve, sense res que el parser normalitze, i sense
 * cap credencial d'accés.
 * @param {unknown} valor
 * @returns {string|null}
 */
export function rutaDeLEnllac(valor) {
  if (typeof valor !== 'string' || valor.length > MAX_CARACTERS_ENLLAC || teControlsOEspais(valor)) return null;
  if (!valor.startsWith(`${ORIGEN_ENLLACOS}/`) || valor.includes('#')) return null;
  const consulta = valor.indexOf('?');
  const cami = valor.slice(ORIGEN_ENLLACOS.length, consulta < 0 ? undefined : consulta);
  if (SEPARADORS_PERILLOSOS.test(cami)) return null;
  if (!ARRELS_ENLLACOS.some((arrel) => cami === arrel || cami.startsWith(`${arrel}/`))) return null;
  let url;
  try { url = new URL(valor); } catch { return null; }
  if (url.origin !== ORIGEN_ENLLACOS || url.username || url.password || url.port || url.hash || url.pathname !== cami) return null;
  if (pareixCredencialDAutenticacio(valor)) return null;
  /* Gauntlet c1 (C1-ENLL-02) · També amb les claus i els valors descodificats: token%5Fhash, %74ype=recovery o
     access%5Ftoken passen la URL crua, però URLSearchParams i la tornada de recuperació els lligen descodificats. */
  for (const [clau, contingut] of url.searchParams) {
    if (pareixCredencialDAutenticacio(`?${clau}=${contingut}`) || pareixCredencialDAutenticacio(`#${clau}=${contingut}`)) return null;
  }
  return `${url.pathname}${url.search}`;
}

/**
 * Escolta el connector i lliura cada ruta bona. Mai llança.
 * @param {{ finestra?: object, lliura?: (ruta: string) => unknown }} [opcions]
 *   `lliura`: qui rep la ruta (per defecte, el registre lliuraEnllacEntrant).
 * @returns {{ tanca(): void }|null} null fora de l'App o sense el connector al binari
 */
export function connectaEnllacEntrant({ finestra = globalThis, lliura = lliuraEnllacEntrant } = {}) {
  const pont = finestra?.Capacitor;
  if (typeof pont?.addListener !== 'function' || typeof lliura !== 'function') return null;
  /* Un binari d'abans del connector (amb un paquet web nou per OTA) no el té: cap crida. */
  try {
    if (typeof pont.isPluginAvailable === 'function' && !pont.isPluginAvailable(CONNECTOR_ENLLAC)) return null;
  } catch {
    return null;
  }
  let tancat = false;
  let asa = null;
  try {
    asa = pont.addListener(CONNECTOR_ENLLAC, ESDEVENIMENT_ENLLAC, (dades, error) => {
      if (tancat || error) return;
      const ruta = rutaDeLEnllac(dades?.url);
      if (ruta === null) return;
      try { lliura(ruta); } catch { /* El registre no llança; un lliurador injectat tampoc no tomba el pont. */ }
    });
  } catch {
    return null;
  }
  return {
    /** Deixa d'escoltar: cap enllaç més no arriba. Mai llança. */
    tanca() {
      if (tancat) return;
      tancat = true;
      Promise.resolve(asa).then((a) => a?.remove?.()).catch(() => {});
    }
  };
}
