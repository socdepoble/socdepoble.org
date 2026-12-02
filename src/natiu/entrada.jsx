/**
 * natiu/entrada.jsx — Entrada pròpia de l'app nativa (Fases 1 i 2 de
 * l'empaquetat mòbil, 261003). La munta vite.natiu.config.js en lloc de
 * main.jsx. Disseny: _wiki_de_poble/04_escriptori/02_investigacio_ia/
 * 261003_1330_empaquetat_mobil_claude/ARQUITECTURA.txt, §1.2 i §5.
 *
 * L'app nativa no és cap amfitrió: és Sóc de Poble mateix, com socdepoble.org.
 * Per això entra com main.jsx i fixa la capa del paquet per la via interna.
 *
 * Fa els passos 0, 2, 3 i 4b del §1.2 amb el tenant del build (FASES_1_I_2.txt
 * §2.1c, dia 1). Fase D (261020, tasca 1) · El pas 0 ja hi és: l'adaptador de
 * l'entrada amb Apple i Google (natiu/entradaSocial.js), que és l'únic que
 * nomena un paquet natiu i només el carrega al primer toc. Encara arribaran, i
 * en este ordre: l'1 (tria del poble i sessió duradora) i el 4a (selector de
 * poble). El 5 (escoltes natives) hi és des del 261026: el menú «Compartir»
 * (natiu/compartirNatiu.js) i els avisos del xat (natiu/avisosNatius.js); i,
 * des del B8 (marató 261101_2143), darrere de la bandera, els avisos push
 * (natiu/avisosPushNatius.js, inert sense el connector).
 *
 * Diferències amb main.jsx, totes del §1.2:
 *   · el mode de dades és sempre 'remote';
 *   · no s'exposa window.SocDePoble: dins de l'app no hi ha cap amfitrió;
 *   · no es registra cap worker (la CSP de l'app porta worker-src 'none').
 * I una de pròpia (P0-23, 261025; rebasada el 261101): la porta de versió
 * mínima, que la web no té.
 */

import styles from '../css/index.css?inline';
import { createRoot } from 'react-dom/client';
import PedraSecaEmbed from '../PedraSecaEmbed.jsx';
import { configura, arrenca } from '../host.js';
import { capaDelPaquet, fixaCapaDelPaquet } from '../config/capaDelPaquet.js';
import { origenDeMitjansExterns } from '../config/assetResolver.js';
import { permetOrigenMitjans } from '../utils/sanitize.js';
import { registraEntradaNativa } from '../config/entradaNativa.js';
import { creaEntradaSocial, entradaSenseProveidors, plataformaDelDispositiu } from './entradaSocial.js';
import { createTranslator, llegeixIdiomaTriat, llenguaDelDispositiu, pintaAmbDiccionari, resolIdioma } from '../config/i18n.js';
import { lliuraCompartit, registraAlliberadorCompartit, registraTalladorCompartit, sessioCompartit } from '../config/compartirNatiu.js';
import { registraAvisosNatius } from '../config/avisosNatius.js';
import { AVISOS_PUSH_XAT_ACTIUS, registraAvisosPush } from '../config/avisosPushXat.js';
import { creaReceptorCompartit } from './compartirNatiu.js';
import { avisaEnllacDAccesInservible, ofereixAdrecaDeRecuperacio } from '../data/recuperacioPendent.js';
import { ORIGEN_PUBLIC_PER_DEFECTE, origenPublic } from '../config/origenPublic.js';
import { creaAvisosNatius } from './avisosNatius.js';
import { connectaEnrereNatiu } from './enrereNatiu.js';
import { connectaEnllacEntrant } from './enllacEntrant.js';
import { publicaActualitzacioRecomanada } from '../config/actualitzacioRecomanada.js';
import { estatDeVersio } from './versioMinima.js';
import { iniciaActualitzacioAppNativa } from './actualitzacioAppNativa.js';
import CalActualitzar from './CalActualitzar.jsx';

const styleNode = document.createElement('style');
styleNode.textContent = styles;
document.head.appendChild(styleNode);

/* El que és del lloc, com a main.jsx: l'app és l'ama de la URL i de la capçalera. */
const DEL_LLOC = Object.freeze({
  pluginUrl: '/',
  manageDocumentHead: true,
  routerType: 'browser'
});

const init = () => {
  const arrel = document.getElementById('root');
  if (arrel && (!arrel.hasChildNodes() || arrel.innerHTML.trim() === '')) {

    /* Pas 0 del §1.2 (Fase D, 261020, tasca 1): els adaptadors natius, abans de
       la capa i del primer pintat (/registre llig el registre de manera síncrona).
       Mai tomba l'arrencada: sense ells, el correu continua. Els dos clients de
       Google són públics i només viuen a .env.natiu.local (vite.natiu.config.js).
       D-10 (pla 261101_1246, BOT-A3) · «Continua amb Apple» només ix amb
       VITE_APPLE_OAUTH_ACTIU exactament 'true' (Apple encés a Supabase): sense
       el flag, a iOS no hi ha cap botó social (App Store 4.8) i queda el correu.
       Va fora de `clients`, que són els ID públics de Google. */
    try {
      registraEntradaNativa(creaEntradaSocial({
        plataforma: plataformaDelDispositiu(),
        clients: {
          googleWeb: import.meta.env.VITE_NATIU_GOOGLE_WEB_CLIENT_ID,
          googleIos: import.meta.env.VITE_NATIU_GOOGLE_IOS_CLIENT_ID
        },
        appleActiu: import.meta.env.VITE_APPLE_OAUTH_ACTIU === 'true'
      }));
    } catch (e) {
      console.error('[natiu] Entrada nativa no registrada:', e);
      /* Fase D (261020, revisió) · Ni així /registre torna al Google web, que dins
         de l'app no pot acabar: la plataforma queda registrada sense cap botó, i
         només hi ha el correu. */
      try { registraEntradaNativa(entradaSenseProveidors(plataformaDelDispositiu())); }
      catch (e2) { console.error('[natiu] Ni tan sols la plataforma de l’entrada nativa:', e2); }
    }

    /* Pas 5 del §1.2 (261026, ordre del Mestre, prompt 261026_1615): les
       escoltes natives, abans del primer pintat perquè una compartició o el
       toc d'un avís que han obert l'App no es perden. El menú «Compartir» i
       els avisos del xat; cap dels dos tomba mai l'arrencada. */
    /* Pla 261028_1526 (P1-22, TE-05) · Dins de l'app, la llengua del sistema
       fa d'amfitrió (T1: tria explícita > dispositiu > ca): el WebView porta
       la del telèfon a navigator.languages. Una que l'app no parla, cap. */
    const idioma = llenguaDelDispositiu(typeof navigator === 'undefined'
      ? []
      : (navigator.languages?.length ? navigator.languages : [navigator.language]));
    /* El nom del canal d'Android es llig en crear-lo (el primer avís), amb el
       diccionari de la llengua triada ja carregat. */
    const canalDelXat = () => {
      const t = createTranslator(resolIdioma({ triat: llegeixIdiomaTriat(), amfitrio: idioma }));
      return {
        nom: t('section.xat.avisNatiu.canal', 'Missatges del xat'),
        descripcio: t('section.xat.avisNatiu.canalDescripcio', 'Avisos dels missatges nous de Sóc de Poble')
      };
    };
    try { registraAvisosNatius(creaAvisosNatius({ plataforma: plataformaDelDispositiu(), canal: canalDelXat })); }
    catch (e) { console.error('[natiu] Avisos natius no registrats:', e); }
    /* R54 · PushNotifications oficial8.1.3, només amb la bandera.
       Si falta el connector al binari, motiu() diu 'sense-connector': cap crida
       nativa i res a la consola. L'adaptador arriba per import() i no per un
       import estàtic (D-B8C4-1): @capacitor/core no és lliure d'efectes i, amb
       la bandera apagada, un import estàtic el posaria al tros d'entrada i
       l'arrencaria; així, apagada, Rollup plega el bloc i el tros no existix.
       Mai tomba l'arrencada. Onada R9 (C3): primer el motor del registre
       (config/motorAvisosPushXat.js), que s'endolla a la façana en avaluar-se;
       després l'adaptador, que ja troba on registrar-se. */
    if (AVISOS_PUSH_XAT_ACTIUS) {
      import('../config/motorAvisosPushXat.js')
        .then(() => import('./avisosPushNatius.js'))
        .then(({ adaptadorPushNatiuPerAlRegistre }) => registraAvisosPush(adaptadorPushNatiuPerAlRegistre(null, { canal: canalDelXat })))
        .catch((e) => console.error('[natiu] Avisos push no registrats:', e));
    }
    /* P0-24 (G2120-07, marató 261101_2143) · L'Arrere d'Android tanca primer la
       capa de dalt (un Dialeg, un calaix, la pantalla completa) i només després
       torna arrere. Abans del primer pintat; mai tomba l'arrencada. */
    try { connectaEnrereNatiu({ plataforma: plataformaDelDispositiu() }); }
    catch (e) { console.error('[natiu] Arrere natiu no connectat:', e); }
    /* Carril 1 (r31, 261201) · Universal Links (iOS) i App Links (Android): l'enllaç de socdepoble.org que
       obri l'App, validat, va al registre (config/enllacEntrant.js) i la closca hi navega amb el router.
       Abans del primer pintat, perquè el retingut de l'arrencada en fred no es perda; mai tomba l'arrencada. */
    try { connectaEnllacEntrant(); }
    catch (e) { console.error('[natiu] Enllaços entrants no connectats:', e); }
    /* Un canvi de sessió caduca el lot que encara es llig, i el natiu (el
       tallador) en talla la còpia i les restes (pla 261028_1526, P1-31). */
    /* Onada R17 · AH-R17-11 / P0-88 (Sofía Bornay) · Un enllaç de recuperació
       compartit amb l'App no va mai al Xat: va a «Definix la contrasenya
       nova» (recuperacioPendent.js), i el que no es pot usar ho diu i porta a
       l'entrada. Només d'estos orígens https exactes: el Supabase segellat al
       build, el domini propi de l'emissor (sempre auth.socdepoble.org, i el de
       VITE_APP_ISSUER si n'hi ha) i l'origen públic on torna l'enllaç. */
    const receptor = creaReceptorCompartit({
      sessio: sessioCompartit,
      registraTallador: registraTalladorCompartit,
      recuperacio: ofereixAdrecaDeRecuperacio,
      credencialInservible: avisaEnllacDAccesInservible,
      origensAutenticacio: [
        import.meta.env.VITE_SUPABASE_URL,
        import.meta.env.VITE_APP_ISSUER,
        'https://auth.socdepoble.org',
        origenPublic(),
        ORIGEN_PUBLIC_PER_DEFECTE
      ]
    });
    if (receptor) {
      // La còpia nativa la tanca el registre: en enviar o descartar (Gauntlet 261026_1615).
      registraAlliberadorCompartit(receptor.allibera);
      receptor.escolta(lliuraCompartit)
        .catch((e) => console.error('[natiu] Receptor del menú Compartir no connectat:', e));
    }

    /* Pas 2 del §1.2: la capa, abans de res més. El backend segellat al build
       (errorsEntornNatiu el vol https i públic) i el tenant del build, fins que
       hi haja selector de poble. Sense VITE_TENANT_ID, la capa va sense tenant. */
    fixaCapaDelPaquet({
      supabaseUrl: import.meta.env.VITE_SUPABASE_URL,
      supabaseAnonKey: import.meta.env.VITE_SUPABASE_ANON_KEY,
      dataMode: 'remote',
      tenantId: import.meta.env.VITE_TENANT_ID
    });

    /* Gauntlet v1.2.30 DIETA-01 · Els mitjans sota demanda (C1-PUB-02, vite.natiu.config.js) es demanen a
       l'origen públic que el build va segellar, i eixe origen no és el de l'app (https://localhost,
       capacitor://localhost). L'app no munta <soc-de-poble>, que és qui el registra al directori
       (_aplicaBaseRecursos), i el sanejador, Avatar i fontSegura bloquejaven totes eixes imatges. El
       registrem ací, abans del primer pintat. Sense política de mitjans no hi ha cap origen i no es toca res. */
    const origenDeMitjans = origenDeMitjansExterns();
    if (origenDeMitjans) permetOrigenMitjans(origenDeMitjans);

    // Pas 3: exactament com main.jsx.
    configura({
      config: DEL_LLOC,
      auth: {
        issuer: import.meta.env.VITE_APP_ISSUER || 'https://auth.socdepoble.org',
        audiences: (import.meta.env.VITE_APP_AUDIENCES || 'authenticated').split(','),
        persistencia: 'local'
      }
    });

    /* Onada 12 (261011; ordres 261011_0130, punt 7) · Com main.jsx: el rebuig
       té amo, i quanLlest() torna a arrencar en el reintent de la vista. */
    const arrencada = arrenca();
    arrencada.catch((e) => console.error('[natiu] Arrencada fallida:', e));

    // Pas 4b: la capa del paquet per davall de la del lloc, com main.jsx.
    /* Fase D (261020, tasca 4.1) · L1 · Com main.jsx: amb una tria desada que
       no és el valencià, el primer pintat espera el seu diccionari (un tros
       local, capacitor:// o https://localhost), com a molt
       ESPERA_DEL_PRIMER_PINTAT ms. Cap fotograma en valencià en obrir l'app.
       TE-05 · La del dispositiu, com la `language` d'un amfitrió: també espera
       el seu diccionari. No va a configura(), que només porta el del lloc. */
    const root = createRoot(arrel);
    const delDispositiu = idioma ? { language: idioma } : {};
    /* Onada IDEA-474 (r31) · La porta de versió pinta «Cal actualitzar l'app» DESPRÉS del primer pintat de
       l'App, sempre: si la porta responguera amb el diccionari ja carregat, el seu pintat seria síncron i el
       de l'App (encara pendent) el taparia. Abans, l'ordre depenia d'un encaix de temps. */
    let primerPintatFet;
    const primerPintat = new Promise((resol) => { primerPintatFet = resol; });
    /* Onada IDEA-474 (r31, Gauntlet OTA-09) · Abans de la porta de versió i de l'avís de versió nova, la
       build que diu el binari (LiveUpdate.getVersionCode), no la del paquet, que amb l'OTA pot ser més
       nova (config/buildDelBinari.js). Per import(), com el push: @capacitor/core no entra al tros
       d'entrada. Mai tomba l'arrencada: sense connector o amb error, la build nativa queda desconeguda.
       Onada 261201 (build 33, OTA-A10) · I la versió del binari (getVersionName), en la mateixa lectura. */
    const buildDelBinariFixada = import('./versioBinari.js').then((m) => m.fixaNatiu(), () => false).catch(() => false);
    /* Onada 261201 (build 33) · L'OTA autoallotjada (natiu/actualitzacioOta.js), només a Android i iOS i ABANS
       del primer pintat: el rellotge natiu de tornada enrere ja corre, i ready() arriba després del primer
       pintat sa, també si la porta pinta «Cal actualitzar l'app». Mai espera l'arrencada del backend (la
       xarxa). Un tros que no es carrega no tomba mai l'App ni escriu res a la consola. */
    const plataformaOta = plataformaDelDispositiu();
    const ota = plataformaOta === 'android' || plataformaOta === 'ios'
      ? import('./actualitzacioOta.js')
        .then((m) => m.iniciaOta({ plataforma: plataformaOta, primerPintat, arrel, binari: buildDelBinariFixada }), () => null)
        .catch(() => null)
      : Promise.resolve(null);
    pintaAmbDiccionari(() => {
      try {
        root.render(
          <PedraSecaEmbed config={{ ...capaDelPaquet(), ...DEL_LLOC, ...delDispositiu }} isFirstInstance={true} targetNode={arrel} />
        );
      } finally { primerPintatFet(); }
    }, { amfitrio: idioma });

    /* P0-23 (BOT-A2; Gauntlet Claude 261025_1705; rebasat el 261101) · La
       porta de versió mínima. Amb el backend ja segellat, l'app pregunta al
       node pel port (capacitat 'versioClient') si encara servix esta versió
       (VERSIO_CLIENT_NATIU) i, si no, pinta «Cal actualitzar l'app» en lloc de
       l'App, en la llengua de l'App (la triada o la del dispositiu, TE-05).
       L'App no espera la resposta. Fail-open: una arrencada fallida, la
       capacitat absent o qualsevol error deixen l'App com està (versioMinima.js). */
    const portaDeVersio = arrencada
      .then(() => Promise.all([buildDelBinariFixada, primerPintat])
        .then(() => estatDeVersio({ plataforma: plataformaDelDispositiu(), config: capaDelPaquet() })), () => null)
      .then((estat) => {
        if (estat?.estat === 'bloquejada') {
          publicaActualitzacioRecomanada(null);
          pintaAmbDiccionari(() => root.render(<CalActualitzar enllac={estat.enllac} amfitrio={idioma ?? null} />), { amfitrio: idioma });
        } else if (estat?.estat === 'recomanada') {
          publicaActualitzacioRecomanada(estat);
        }
        return estat;
      });
    portaDeVersio.catch((e) => console.error('[natiu] Porta de versió:', e));
    /* Onada 261201 (build 33) · La comprovació d'un paquet OTA nou, després de l'arrencada OTA (ready() ja
       resolt) i només si la porta de versió no ha bloquejat l'App: un binari que ja no s'entén amb el servidor
       s'actualitza per botiga, no per OTA. Silenciosa: la diagnosi és la de natiu/actualitzacioOta.js. */
    Promise.all([ota, portaDeVersio.catch(() => null)])
      .then(([actualitzacio, estat]) => actualitzacio?.arrencada.then(() => {
        if (estat?.estat !== 'bloquejada') actualitzacio.comprova();
      }))
      .catch(() => {});

    /* Onada R32.3 (ordre del Mestre, 16-11-2026 22:09) · L'avís automàtic de versió nova: en
       arrencar i a cada tornada a primer pla, el manifest de socdepoble.org
       (/.well-known/ard.json) contra el build i la versió del binari instal·lat (OTA-A10: no les del paquet
       JS, que amb l'OTA poden ser més noves). Publica a la mateixa
       barra d'actualització; fail-silent i inert fora d'Android i iOS o sense permís de la CSP
       (actualitzacioAppNativa.js). Mai tomba l'arrencada. */
    buildDelBinariFixada
      .then(() => iniciaActualitzacioAppNativa({ plataforma: plataformaDelDispositiu(), publica: publicaActualitzacioRecomanada }))
      .catch((e) => console.error('[natiu] Avís de versió nova:', e));
  }
};

if (document.readyState === 'loading') {
  document.addEventListener('DOMContentLoaded', init);
} else {
  init();
}
