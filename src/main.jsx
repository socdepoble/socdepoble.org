import styles from './css/index.css?inline';

const styleNode = document.createElement('style');
styleNode.textContent = styles;
document.head.appendChild(styleNode);
import { createRoot } from 'react-dom/client';
import PedraSecaEmbed from './PedraSecaEmbed.jsx';
import { configura, arrenca, exposaGlobal } from './host.js';
import { capaDelPaquet, fixaCapaDelPaquet } from './config/capaDelPaquet.js';
import { registraServiceWorker, registreActiu, registreDelSw, portMissatgesAvisos, ESDEVENIMENT_AVIS_XAT } from './pwa/registre.js';
import { AVISOS_PUSH_XAT_ACTIUS, registraAvisosPush } from './config/avisosPushXat.js';
import { capturaInstalacio } from './pwa/instalacio.js';
import { pintaAmbDiccionari } from './config/i18n.js';
import { instalaFallbackDeBessones } from './config/fallbackBessones.js';
import { llegeixConfigAmfitrio } from './config/configAmfitrio.js';
import { fixaCarregadorLliure, fixaTraductorLliure } from './data/traductorDelLloc.js';
import { NODE_ZERO_HTTP_ACTIU } from './data/node0/arrencadaNodeZero.js';

/* v1.2.28 · IDEA-446 (P0 de producció caçat pel Mestre, 261128_2039) · El prerender
   (tooling/seo/cos-editorial.mjs) posa a #root un sol <main data-sdp-ssr-body> amb el text de
   lectura de la ruta. Eixe cos és per a qui llig sense JS i per als cercadors, no contingut
   d'un amfitrió: l'arrel compta com a buida i l'SPA hi munta. Qualsevol altre contingut de
   #root continua sent de l'amfitrió i no s'hi pinta damunt. */
const nomesCosDeLectura = (arrel) => arrel.children.length === 1
  && arrel.firstElementChild.tagName === 'MAIN'
  && arrel.firstElementChild.hasAttribute('data-sdp-ssr-body');

const init = async () => {
  const arrel = document.getElementById('root');
  if (arrel && (!arrel.hasChildNodes() || arrel.innerHTML.trim() === '' || nomesCosDeLectura(arrel))) {

    /* Pla 261022_1645 (tasca 3) · El salvavides de les bessones, abans del
       primer pintat: una .webp que no arriba es torna a demanar en l'extensió
       del seu original (fallbackBessones.js). L'SPA pròpia es pinta dins de
       #root, al DOM de la pàgina (cap shadow root), i un escoltador en
       captura sobre l'arrel veu l'error de qualsevol <img> de l'app, sense
       tocar el cos de la pàgina (LLEI_06, encapsulament). */
    instalaFallbackDeBessones(arrel);

    /* Model B (decisions A1 i A3 del Mestre, 261003): el backend i l'abast de
       dades del lloc propi entren per la capa del paquet, una via interna que
       cap amfitrió no abasta, amb les mateixes VITE_* de sempre. configura()
       només porta el que és del lloc (router i capçalera) i la sessió. */
    if (NODE_ZERO_HTTP_ACTIU) {
      /* Opt-in immutable del build propi: l'adaptador queda instal·lat abans
         de configurar la sessió o pintar. Una fallada atura esta arrencada. */
      const { preparaArrencadaNodeZero } = await import('./data/node0/arrencadaNodeZero.js');
      await preparaArrencadaNodeZero();
    } else {
      fixaCapaDelPaquet({
        supabaseUrl: import.meta.env.VITE_SUPABASE_URL,
        supabaseAnonKey: import.meta.env.VITE_SUPABASE_ANON_KEY,
        dataMode: import.meta.env.VITE_DATA_MODE,
        tenantId: import.meta.env.VITE_TENANT_ID
      });
    }
    /* IDEA-31 (QA-R2-13) · El Traductor de Poble del lloc propi. VITE_TRADUCTOR_URL
       declara un servei en qualsevol build; el servidor de desenvolupament
       (http://localhost:3340) servix /__iaia/traduir i ho diu amb
       SDP_TRADUCTOR_DEV (tooling/vite/traductor-iaia.mjs). Sense cap dels dos,
       la clau no hi va (UIProvider continua amb ''). Ampliació del Mestre
       (261030): socdepoble.org és estàtic i no té servidor de traducció, i
       Traduir hi va des del navegador al servei públic d'Apertium
       (data/traductorLliure.js). Via interna, com la capa del paquet: cap
       amfitrió no la pot posar, i un servei del mateix origen sempre mana
       (useTraduccioPagina.js). L'app nativa (natiu/entrada.jsx) no la fixa.
       Gauntlet 261030 (cicle 2) · L'adaptador (Apertium i MyMemory) va en un
       tros a part que només es baixa en triar una llengua: no és al tros
       d'entrada ni als paquets de WordPress i natiu (traductorDelLloc.js). */
    fixaCarregadorLliure(() => import('./data/traductorLliure.js'));
    fixaTraductorLliure('apertium');
    const traductorUrl = import.meta.env.VITE_TRADUCTOR_URL || import.meta.env.SDP_TRADUCTOR_DEV || '';
    /* Gauntlet 261030 (Fase 3, TC3.1) · Els destins que servix el servidor de
       desenvolupament (SDP_TRADUCTOR_DEV_LLENGUES, tooling/vite/traductor-iaia.mjs),
       només quan el servei és ell: el client no hi demana cap altre destí
       (cap 503 a la consola). Un VITE_TRADUCTOR_URL no en declara cap. */
    const traductorLlengues = !import.meta.env.VITE_TRADUCTOR_URL && import.meta.env.SDP_TRADUCTOR_DEV
      ? (import.meta.env.SDP_TRADUCTOR_DEV_LLENGUES || '') : '';
    const delLloc = {
      ...llegeixConfigAmfitrio(),
      pluginUrl: '/',
      manageDocumentHead: true,
      routerType: 'browser',
      ...(traductorUrl ? { traductorUrl } : {}),
      ...(traductorUrl && traductorLlengues ? { traductorLlengues } : {})
    };

    // Configuració de l'amfitrió síncrona abans d'arrencar React
    configura({
      config: delLloc,
      auth: {
        issuer: import.meta.env.VITE_APP_ISSUER || 'https://auth.socdepoble.org',
        audiences: (import.meta.env.VITE_APP_AUDIENCES || 'authenticated').split(','),
        // D1 (260926): el refresh token sobreviu a la pestanya; el JWT i l'usuari, no.
        persistencia: 'local'
      }
    });
    
    // C15: Exposar l'API de contractes al window (SocDePoble)
    exposaGlobal();

    // Segellar l'adaptador abans de pintar
    /* Onada 12 (261011; ordres 261011_0130, punt 7) · Una arrencada fallida
       (el tros de l'adaptador que no baixa) no queda com un rebuig sense amo:
       les vistes ja el reben per quanLlest(), que hi torna en el reintent. */
    if (NODE_ZERO_HTTP_ACTIU) await arrenca();
    else arrenca().catch((e) => console.error('[main] Arrencada fallida:', e));

    const root = createRoot(arrel);

    // La capa del paquet per davall, com fa l'element amb composaCapes().
    /* Fase D (261020, tasca 4.1) · L1 · Amb una llengua d'arrencada que no és
       el valencià (la tria desada), el primer pintat espera el seu diccionari,
       com a molt ESPERA_DEL_PRIMER_PINTAT ms: cap fotograma en valencià. */
    /* IDEA-446 · El text de lectura es queda a la vista fins al primer pintat i ix just abans. */
    pintaAmbDiccionari(() => {
      if (nomesCosDeLectura(arrel)) arrel.replaceChildren();
      root.render(<PedraSecaEmbed config={{ ...capaDelPaquet(), ...delLloc }} isFirstInstance={true} targetNode={arrel} />);
    });
  }
};

const inicia = () => { init().catch((e) => console.error('[main] Arrencada fallida:', e)); };
if (document.readyState === 'loading') {
  document.addEventListener('DOMContentLoaded', inicia);
} else {
  inicia();
}

/* Fase 0 de l'empaquetat mòbil (261003): la PWA és de l'entrada pròpia i de
   ningú més. Només en producció, en context segur, fora d'iframe i fora de
   l'app nativa; el paquet autònom (embed.jsx) no la registra mai. */
registraServiceWorker();

/* B8 (marató 261101_2143) · Els avisos push del Xat, només amb la bandera
   encesa: apagada, Rollup lleva este bloc i el tros de l'adaptador no existix.
   L'adaptador es carrega en arrencar, no en tocar l'interruptor (el gest no
   pot esperar cap import()). De l'entorn, només la clau pública VAPID: sense
   una clau vàlida, motiu() diu 'sense-clau' i no s'oferix res.
   Onada R9 (C3, G8-09) · Primer el motor del registre
   (config/motorAvisosPushXat.js), que s'endolla a la façana en avaluar-se, i
   després l'adaptador: cap dels dos viatja a l'entrada. */
if (AVISOS_PUSH_XAT_ACTIUS) {
  import('./config/motorAvisosPushXat.js')
    .then(() => import('./pwa/adaptadorAvisosPush.js'))
    .then(({ creaAvisosPushWeb }) => registraAvisosPush(creaAvisosPushWeb({
      registreActiu, registreDelSw, esdevenimentToc: ESDEVENIMENT_AVIS_XAT,
      missatges: portMissatgesAvisos(),
      clau: import.meta.env.VITE_PUSH_VAPID_PUBLICA, produccio: import.meta.env.PROD
    })))
    .catch(() => { /* sense avisos push, l'app continua igual */ });
}

/* Ordre del Mestre (261021, prompt 261021_0015, tasca 3) · L'oferta
   d'instal·lar a l'ordinador (beforeinstallprompt) es captura ací, en avaluar
   el mòdul: el navegador la dispara una sola volta per càrrega i un component
   muntat tard la perdria. Només l'entrada pròpia; ni embed.jsx ni
   natiu/entrada.jsx (src/pwa/instalacio.js). */
capturaInstalacio();
