import { RouteSEO } from '../hooks/RouteSEO';
import { RouteTelemetria } from '../hooks/RouteTelemetria';
import { usePullToRefresh } from '../hooks/usePullToRefresh.js';
import { ATRIBUT_CURTA, esPantallaCurta, useArrelTactil, useBarresAmbScroll } from '../hooks/useBarresAmbScroll.js';
import { useTeclatVirtual } from '../hooks/useTeclatVirtual.js';
import { useEntitatDelProjecte } from '../hooks/useEntitatDelProjecte.js';
import { useScrollDeNavegacio } from '../hooks/useScrollDeNavegacio.js';
import React, { Suspense, useCallback, useEffect, useRef, memo, StrictMode, useMemo, useState, useSyncExternalStore } from 'react';
import { Navigate, NavLink, Route, Routes, useNavigate, useLocation, useParams, useRouter } from './contexts/RouterContext';
import { esActivacioTeclatMenu, gestionaTeclaMenuLateral } from '../components/universal/workspace/navegacioMenuLateral.js';
import { MoonStar, Search, Settings, Sun } from '../icons.jsx';
import { ChevronDown, LayoutGrid, PanelLeftClose, Tag } from 'lucide-react';
import { IaiaIcon } from '../components/PedraSeca/atoms/IaiaIcon.jsx';
import { tradueix, useTraductorOpcional } from '../components/PedraSeca/hooks/useTraductorOpcional.js';
import BrandMark from '../components/BrandMark';
import { NotificationProvider } from '../components/universal/NotificationContext.jsx';
import { Dialeg } from '../components/PedraSeca/organismes/Dialeg.jsx';
import { BotoTornarADalt } from '../components/PedraSeca/atoms/BotoTornarADalt.jsx';
import { DEFAULT_SECTION_PATH, SECTIONS, SECTION_ORDER, rotolDeLaSeccio } from '../config/sections';
/* v1.2.23 · IDEA-333 (ordre del Mestre 261123) · La versió viva del rètol de /versions al menú lateral. */
import { VERSIO_SISTEMA } from '../config/versio.js';
import { RUTA_FITXA_IAIA, RUTES_CANONIQUES } from '../config/navigation.js';
import { IAIA_ID } from '../data/identitatsSeed.js';
import { carregaDiccionari, createTranslator, getSectionLabels } from '../config/i18n';
import { normalizeBackendConfig } from '../config/backendConfig.js';
import { aterratgeDespresDEntrar, esRutaDEntrada, rutaDEntrada } from '../config/rutaEntrada.js';
import { getBackendConfigurat, recullTornadaOAuth } from '../data/backendPort.js';
import { CODI_ENTRADA } from '../data/errorsBackend.js';
import {
  EVENT_ADRECA_DE_RECUPERACIO, EVENT_ENLLAC_DACCES_INSERVIBLE, anunciaEnllacDeRecuperacio, hiHaAdrecaDeRecuperacio,
  marcaRecuperacioPendent
} from '../data/recuperacioPendent.js';
/* Carril 1 (r31, 261201) · Els enllaços de socdepoble.org que obrin l'App (registre pur, cap import natiu). */
import { registraObridorEnllac } from '../config/enllacEntrant.js';
import { useSessioOpcional } from './contexts/SessionContext.jsx';
import { useToast } from '@/components/universal/NotificationContext.jsx';
import { delVal } from '../config/storage';
import { columnaPlegadaDe, desaColumnaPlegada } from '../components/universal/workspace/persistenciaColumnesUI.js';
import { ATRIBUT_CONTRAST, ATRIBUT_SENIOR, CONTRAST_BANCAL, arrelDePresentacio, reclamaAtribut } from '../config/theme';
import { esAmaDelDocument } from '../apps/plataforma/interruptors.js';
import { BarreraDelTrosAccessori, lazyRoute } from '../apps/plataforma/lazyRoute.js';
import { RouteErrorBoundary } from './RouteErrorBoundary.jsx';
export { RouteErrorBoundary } from './RouteErrorBoundary.jsx';
import { esIaiaActiva, esModeHumaPur } from '../sections/realitat/nivellIaia.js';
import useNivellIaia from '../sections/realitat/useNivellIaia.js';
import { destiDeMultimedia } from '../sections/multimedia/rutesMultimedia.js';
import { idDeDocumentWiki, RUTA_WIKI } from '../config/rutaSocial.js';
import { accioDeLaPaginaDeText, accioDeTextAlFinal, objecteDeLaPaginaDeText } from '../sections/text/accionsDeText.js';
import { AccioDeLaPaginaDeText } from '../sections/text/AccioDeLaPaginaDeText.jsx';
import { ProveidorXatSocDePoble } from '../sections/control/xatCorporatiu.js';
/* Onada 11 (261010; prompt 261010_1730, tasca 2) · L'estil desat del poble, aplicat a l'arrel de la instància. */
import { EstilDelPoble } from './EstilDelPoble.jsx';
/* T47 · Escriptors de l'autodesament des de l'arrencada (reprenen esborranys pendents). */
import './autodesamentEscriptors.js';
import { particioBarraMobil } from './barraMobil.js';
import { sincronitzaMenuControl, useSeccionsDelMenuActiu } from './menuControlActiu.js';
const XatSection = lazyRoute(() => import('../sections/xat/XatSection'));
const MurSection = lazyRoute(() => import('../sections/mur/MurSection'));
const MercatSection = lazyRoute(() => import('../sections/mercat/MercatSection'));
/* IDEA-61 (T0, prompt 261102_1532) · Les tres verticals del Mur (Compartir
   cotxe, Treball, Habitatge): un sol component amb l'àmbit com a prop. */
const SeccioVertical = lazyRoute(() => import('../sections/verticals/SeccioVertical.jsx'));
const PoblesSection = lazyRoute(() => import('../sections/pobles/PoblesSection'));
const PoblacioSection = lazyRoute(() => import('../sections/poblacio/PoblacioSection'));
const CalendariSection = lazyRoute(() => import('../sections/calendari/CalendariSection'));
const MultimediaSection = lazyRoute(() => import('../sections/multimedia/MultimediaSection'));
const NotesSection = lazyRoute(() => import('../sections/notes/NotesSection'));

const DevicesSection = lazyRoute(() => import('../sections/dispositius/DevicesSection'));
const ConnectarSection = lazyRoute(() => import('../sections/connectar/ConnectarSection'));
const ControlSection = lazyRoute(() => import('../sections/control/ControlSection'));
const OnboardingSection = lazyRoute(() => import('../sections/onboarding/OnboardingSection'));
const AdminSection = lazyRoute(() => import('../sections/admin/AdminSection'));
const ConsolaSection = lazyRoute(() => import('../sections/consola/ConsolaSection'));

const TranslationsSection = lazyRoute(() => import('../sections/translations/TranslationsSection'));
const TextSection = lazyRoute(() => import('../sections/text/TextSection'));
const TaulerTelemetria = lazyRoute(() => import('../sections/text/TaulerTelemetria'));
const CroniquesFites261104 = lazyRoute(() => import('../sections/text/CroniquesFites261104.jsx'));
import RutaWikiDePoble from '../sections/wiki-de-poble/RutaWikiDePoble.jsx';
const DesignSection = lazyRoute(() => import('../sections/disseny/DesignSection'));
const SearchSection = lazyRoute(() => import('../sections/search/SearchSection'));
const ProfileSection = lazyRoute(() => import('../sections/profile/ProfileSection'));
const PerfilPublicSection = lazyRoute(() => import('../sections/profile/PerfilPublicSection'));
const PerfilShell = lazyRoute(() => import('../sections/profile/PerfilShell'));
const ItemDetailSection = lazyRoute(() => import('../sections/detail/ItemDetailSection'));
const PageDetailSection = lazyRoute(() => import('../sections/detail/PageDetailSection'));
/* Plataforma d'Apps Enxufables (261002) · el portal /app i cada app a /app/<id>/*. */
const RutaApps = lazyRoute(() => import('../apps/plataforma/RutaApps.jsx'));
/* P7-A (261004) · la pàgina de cada utilitat del Panell: /plugin/<id> (sections/plugins/). */
const PluginPage = lazyRoute(() => import('../sections/plugins/PluginPage.jsx'));
const JocCadaCosaAlSeuLlocPage = lazyRoute(() => import('../sections/taxonomia/JocCadaCosaAlSeuLlocPage.jsx'));
const PaginaComarca = lazyRoute(() => import('../sections/pobles/PaginaComarca.jsx'));
const PaginaEditorialEtiqueta = lazyRoute(() => import('../sections/taxonomia/PaginaEditorialEtiqueta.jsx'));
const NotFoundPage = lazyRoute(() => import('../pages/NotFoundPage'));
const EstilsModeSeniorActiu = lazyRoute(() => import('../components/universal/EstilsModeSeniorActiu.jsx'));
import { CoreContentProvider, useCoreContent } from './contexts/CoreContentContext';
import { MurProvider } from '../sections/mur/MurContext';
import { NotesDataProvider } from '../sections/notes/NotesDataContext';
import { NotesProvider } from '../sections/notes/NotesContext';
import { XatProvider, useXat } from '../sections/xat/XatContext';
import { escoltaAvisador, llegixAvisador } from '../services/avisadorPreferencies.js';
/* P0-114 (ordre del Mestre, 261111) · L'interruptor declaratiu de build de
   L'Avisador: el mateix literal plegable de registrePlugins.js
   (AVISADOR_COMPILAT) governa la pàgina, la ruta /page/avisador i el
   muntatge del vigilant. Per defecte hi és sempre; amb
   VITE_SDP_APP_AVISADOR=0, Vite plega el literal a fals i cap dels dos trossos
   diferits entra al paquet. */
const AvisadorPage = import.meta.env.VITE_SDP_APP_AVISADOR !== '0' ? lazyRoute(() => import('../pages/AvisadorPage.jsx')) : null;
const AvisadorEnSessio = import.meta.env.VITE_SDP_APP_AVISADOR !== '0' ? lazyRoute(() => import('../components/salut/AvisadorEnSessio.jsx')) : null;
import ReceptorCompartit from '../sections/xat/ReceptorCompartit.jsx';
/* R24 · xat_entrega (P1-4) · El comptador global de no llegits: l'entrada «Xat», el títol i la insígnia. */
import { AmbNoLlegitsDelXat, ComptadorGlobalXat } from '../sections/xat/ComptadorGlobalXat.jsx';
import { ProveidorNoLlegitsGlobalsXat } from '../sections/xat/noLlegitsGlobalsXat.js';
import { ProveidorModeracio } from './contexts/ModeracioContext.jsx';
/* Fase D (261020, tasca 2) · Els tres diàlegs de la moderació (denúncia,
   bloqueig i normes), que el proveïdor pinta en este ordre. */
import DialegsModeracio from './DialegsModeracioAjornats.jsx';
const XatControlSection = lazyRoute(() => import('../sections/xat/XatControlSection'));
import { MultimediaProvider } from '../sections/multimedia/MultimediaContext';
import { useUIActions, useUIState } from './contexts/UIContext';
/* T43 (ordre del Mestre, 260928) · la identitat activa de la barra negra. */
import { BotoIdentitatActiva } from '../components/universal/identitat/BotoIdentitatActiva.jsx';
import CalaixIdentitats from './CalaixIdentitatsAjornat.jsx';
import { useIdentitatDeLaBarra } from '../components/universal/identitat/useIdentitatDeLaBarra.js';
/* Enxufe universal (260929) · marca de l'amfitrió i enllaços interns.
   T7 (261001) · l'estat de connexió amb el node, per a la franja. */
import {
  FranjaAmfitrio, TitolAmfitrio, desaFranjaTancada, etiquetesDeLaFranja, franjaTancadaPer, textDelNode
} from '../components/universal/MarcaAmfitrio.jsx';
import { plataformaNativa } from '../config/entradaNativa.js';
import { estatDeConnexio } from '../components/universal/connexio/estatConnexio.js';
import { useEnLinia } from '../components/universal/connexio/useEnLinia.js';
import { sanejaEtiqueta } from '../config/configAmfitrio.js';
import { ancoraDelClic, hrefInternDeClic, preparaRecolocacio } from './enllacosInterns.js';
import { RequireAuth } from './guards/RequireAuth';
/* Plataforma d'Apps Enxufables (261002) · relleu de la barra lateral: dins
   d'una app, la seua barra; a la resta de rutes, SidebarContent tal qual. */
import { BarraLateral, useTitolBarraLateral } from '../apps/plataforma/BarraLateral.jsx';
import { ProveidorModeImmersiu } from './contexts/ModeImmersiuContext.jsx';

/* T5 (ordre del Mestre, 261007) · Barra lateral neta: CONTROL fix a dalt; a la
   vista només Xat, Mur, Mercat, Pobles i Notes; la resta, dins del desplegable
   «Sistema», en l'ordre de SECTION_ORDER (Versions i Legal darrere de Full de
   ruta, amb el mateix estil). Sense peu fix: tota la llista fa scroll. */
/* v1.2.28 · C4 · IDEA-397 (ordre del Mestre, 261127_2113: «Bloc Superior (les 4 principals, sincronitzades 1:1 amb
   la Barra Inferior de Mòbil/Tauleta)»; «Desplegable únic Sistema (sense separadors interns)»; «Peu: Legal i
   privacitat just damunt de v1.2.X») · Deroga T5 en tres punts: Notes (Bloc de notes) entra al desplegable «Sistema»,
   cap filet hi separa res i «Legal i privacitat» ix de «Sistema» cap al peu, just damunt del número de versió.
   v1.2.28 · IDEA-443 (ordre del Mestre) · Deroga l'ordre del peu: ara la versió va damunt i «Legal i privacitat»
   és l'última entrada de la barra; la barra ja no porta l'entrada «Idioma» (la ruta /traduccions continua viva). */
const SECCIONS_VISIBLES = ['xat', 'mur', 'mercat', 'pobles'];
/* v1.2.28 · C4 · IDEA-397 · L'ordre de la barra és el de SECTION_ORDER, com diu T5 (abans coincidia per atzar amb el
   de SECTIONS; Bloc de notes, ara primera de «Sistema», el desfeia). */
const ALL_NAV_SECTIONS = SECTIONS.filter((section) => SECTION_ORDER.includes(section.id))
  .sort((a, b) => SECTION_ORDER.indexOf(a.id) - SECTION_ORDER.indexOf(b.id));
const NAV_SECTIONS = ALL_NAV_SECTIONS.filter((section) => SECCIONS_VISIBLES.includes(section.id));
/* IDEA-354 (Onada v1.2.25 · Lot G3) · «Versions» es retira del desplegable «Sistema» i el seu lloc
   passa a ser el número de versió clicable al peu discret de La Roca, enllaçat al Registre de canvis
   en 3 columnes de /disseny (/versions continua com a ruta compatible). */
const SECCIONS_DEL_PEU = ['versions', 'legal'];
const SYSTEM_SECTIONS = ALL_NAV_SECTIONS.filter((section) => !SECCIONS_VISIBLES.includes(section.id) && !SECCIONS_DEL_PEU.includes(section.id));
/* v1.2.29 · IDEA-396 (Codex CX-2 + cablejat de Claude) · Les quatre principals (de sèrie, Xat · Mur · Mercat · Pobles) i
   el contingut de «Sistema» ixen del mode actiu del menú. Costura final (REV3-CI-01) · Frontera diferida sencera: la
   lectura del mode (app/menuDelMode.js) és un tros que AppShell carrega amb import() després del primer
   pintat, i al nucli només queden la fulla app/menuControlActiu.js (el magatzem d'identificadors que el tros publica)
   i la reserva de sèrie, que són les mateixes constants de la v1.2.28 (NAV_SECTIONS i SYSTEM_SECTIONS, intactes):
   amb el magatzem buit, CONTROL i la barra mòbil pinten el DOM de la v1.2.28. La reserva és el parell
   [principals, sistema]; les dues llistes juntes són les seccions que el mode pot ordenar (totes les de la barra
   llevat de les del peu fix), sobre les quals la fulla mapeja els identificadors publicats. */
const RESERVA_DEL_MENU = [NAV_SECTIONS, SYSTEM_SECTIONS];
const SECCIO_LEGAL_DEL_PEU = ALL_NAV_SECTIONS.find((section) => section.id === 'legal');
const RUTA_REGISTRE_CANVIS_PEU = '/disseny?categoria=registre-de-canvis&item=registre-de-canvis-conjunt';
/* Com NavLink (matchPaths): la ruta, les subrutes i tot el que hi penja amb '/'. */
const casaSeccio = (pathname, section) => [section.path, ...(section.subrutes || [])]
  .some((ruta) => pathname === ruta || pathname.startsWith(`${ruta}/`));

/* T27, R16-W1 i R16b · Les filles del Panell de Control: /control, /utilitats,
   cada plugin (/plugin/<id>) i la pàgina d'acció (/page/<clau>) de cada
   targeta de publicació. Les claus són el camp `pagina` de DESTINS_CONTROL
   (sections/control/destinsControl.js), en el seu ordre; no s'importen
   d'allí perquè destinsControl.js porta PAGE_COPY (pageContent.js), que ja
   no viatja al tros d'entrada (TextRouteAmbCopiaLocal, més avall).
   App.controlActiu.test.jsx munta l'App a cada pàgina de DESTINS_CONTROL:
   si la taula en guanya una, la prova cau. /page/iaia-sabuda no hi és: és
   un àlies que PageDetailSection porta a /page/la-iaia-sabuda (navigation.js,
   resolvePageSlugPath). */
const RUTES_DEL_PANELL = /^\/(control|utilitats|plugin)(\/|$)/;
const PAGINES_DACCIO_DEL_PANELL = Object.freeze([
  'publicar_mur', 'publicar_mercat', 'publicar_calendari', 'publicar_mapa',
  'vehicle_compartit', 'animalets', 'treball', 'habitatge'
]);
/* La IAIA Sabuda només és filla del Panell quan hi té targeta: amb la
   curadoria cultural encesa (VITE_SDP_CURADORIA_CULTURAL=1, la guarda
   d'ambCuradoriaCultural a ControlSection.jsx). Es llig en cada crida perquè
   vi.stubEnv la governe. */
const PAGINA_IAIA_SABUDA = 'la-iaia-sabuda';
const esFillaDelPanell = (pathname) => {
  if (RUTES_DEL_PANELL.test(pathname)) return true;
  const pagina = /^\/page\/([^/]+)(?:\/|$)/.exec(pathname)?.[1];
  if (pagina === PAGINA_IAIA_SABUDA) return import.meta.env.VITE_SDP_CURADORIA_CULTURAL === '1';
  return PAGINES_DACCIO_DEL_PANELL.includes(pagina);
};

/* Punt de tall de la barra lateral (ordre del Mestre, 260926; abans 1100):
   fins a 1023px és calaix (Dialeg) i des de 1024px és columna fixa.
   layout.css talla al mateix número (@media (max-width: 1023px)): si canvia
   ací, canvia allà. */
const AMPLE_MAXIM_COMPACTE = 1023;

/* T3 (ordre del Mestre, 260930; esmena del 261006) · La barra inferior mòbil
   porta cinc caselles en un ordre explícit. Ja no ix de tallar SECTIONS, que
   continua manant l'ordre de la barra lateral. Telefonades n'ha eixit per
   decisió del Mestre (261006, «Sí, fora de la barra»): l'avís de D17 viu a la
   vista Telefonades del rail del Xat (/xat?vista=telefonades).
   Onada 5 (ordre del Mestre, 261008) · Xat, Mur, [Panell de Control], Mercat
   i Pobles: el mateix ordre que les quatre primeres de la barra lateral (ho
   lliga la prova T3). Pobles va l'última perquè no s'hi publica: les dues
   seccions on es publica (Mur i Mercat) flanquegen el botó central. */
/* v1.2.29 · IDEA-397 (ordre del Mestre, 261127_2113) · Deroga la llista explícita de T3: la barra mòbil són les
   quatre primeres seccions visibles de la barra lateral, dues davant del botó central i dues darrere
   (particioBarraMobil, app/barraMobil.js). El resultat de sèrie és el de l'Onada 5: Xat, Mur, [Panell], Mercat i
   Pobles. v1.2.29 · IDEA-396 · Les quatre primeres són les del mode actiu del menú (MobileNav, més avall). */

/* v1.2.25 · Poliment P2 de l'auditoria de Codex (Guàrdia #7) · K-CAB-ENT0108 (COMMIT-5) a la tornada de Google per
   redirecció: data/oauthRelay.js (errorDelProveidor) ja porta el codi de les altes tancades, del compte suspés i del
   correu de Google sense confirmar, i la closca el pintava sempre en valencià (e.message). Ara, la clau
   section.login.error.* en la llengua de la interfície, com missatgeDEntradaAmbGoogle a l'entrada. */
const CLAUS_TORNADA_OAUTH = Object.freeze({
  [CODI_ENTRADA.ALTES_TANCADES]: 'section.login.error.altesTancades',
  [CODI_ENTRADA.COMPTE_SUSPES]: 'section.login.error.compteSuspes',
  [CODI_ENTRADA.CORREU_GOOGLE_PENDENT]: 'section.login.error.confirmaCorreuGoogle'
});

/* Gauntlet 261029 (cicle 1, i18n-a11y; IDEA-57 L4a) · Els noms accessibles
   de la closca, en parells [clau, reserva]: la reserva és el literal de
   sempre (en valencià no canvia res) i un lector en es, en, eu o gl ja no els
   llig en valencià. */
const NOMS_CLOSCA = Object.freeze({
  carregaRuta: Object.freeze(['nav.carregaRuta', "S'està carregant el contingut..."]),
  obrirTancarMenu: Object.freeze(['nav.obrirTancarMenu', 'Obrir o tancar menú Sóc de Poble']),
  panell: Object.freeze(['nav.panellAria', 'Panell de control']),
  desplegaBarra: Object.freeze(['nav.desplegaBarra', 'Desplegar barra lateral']),
  plegaBarra: Object.freeze(['nav.plegaBarra', 'Plegar barra lateral']),
  seccions: Object.freeze(['nav.seccions', 'Seccions']),
  sistema: Object.freeze(['nav.sistema', 'Sistema']),
  /* IDEA-354 (v1.2.25 · Lot G3) · El rètol del peu de versió. CR-03 (Gauntlet de la integració v1.2.25) · Abans era un
     diccionari en línia (ETIQUETA_REGISTRE_CANVIS_PEU); ara passa pels cinc diccionaris, amb els mateixos textos. */
  registreCanvis: Object.freeze(['nav.registreCanvis', 'Registre de canvis']),
  saltaContingut: Object.freeze(['nav.saltaContingut', 'Salta al contingut principal']),
  navegacioPrincipal: Object.freeze(['nav.navegacioPrincipal', 'Navegació principal']),
  obrirMenu: Object.freeze(['nav.obrirMenu', 'Obrir menú']),
  navegacioMobil: Object.freeze(['nav.navegacioMobil', 'Navegació mòbil'])
});

function RouteFallback() {
  /* La Suspense pot pintar-lo abans que hi haja traductor: la reserva.
     R28 (Llei del Píxel) · Cap full ha declarat mai .sdp-app-loading ni
     .sdp-spinner(--large): el gir no havia pintat cap píxel des que va entrar
     (271d4a64e, 260918).
     P0-ANDROID-PUSH (v1.2.16) · B11a (ordre del Mestre 261121; prompt 0216, T2.5; D-13) · El text
     es veu: el Foraster que obri un enllaç ja no mira un buit color crema mentre arriba el tros
     de la ruta. Les classes de l'estat buit (.sdp-buit, components.css) i la clau nav.carregaRuta,
     en 5 llengües, ja hi eren: 0 B de CSS i 0 claus noves. És a l'arrencada de WordPress (App.jsx):
     el cost es mesura a l'informe del carril. */
  const t = useTraductorOpcional();
  return (
    <div role="status" aria-live="polite" className="sdp-buit">
      <p className="sdp-buit__titol">{tradueix(t, NOMS_CLOSCA.carregaRuta)}</p>
    </div>
  );
}

const SidebarContent = memo(({ isCompact, isDesktopSidebarClosed, toggleSidebar, language, navigate }) => {
  /* T27 i R16-W1 · el Panell de control també és una ubicació: a /control,
     /utilitats i en qualsevol pàgina d'aterratge o plugin fill del Panell
     (esFillaDelPanell), el botó CONTROL és l'element actiu de la barra. Les
     verticals del Mur (/mapa, /vehicle, /animalets, /treball i /habitatge) són
     seccions pròpies, no filles del Panell (R16b, C6-12). */
  const { pathname } = useLocation();
  const t = useTraductorOpcional();
  const nom = (parell) => tradueix(t, parell);
  const controlActiu = esFillaDelPanell(pathname);
  /* v1.2.29 · IDEA-396 · Les principals i «Sistema», del mode actiu del menú (de sèrie, el Mode Sóc de Poble). El
     mateix magatzem que MobileNav (useSyncExternalStore, app/menuControlActiu.js): cap tearing entre les dues barres. */
  const [seccionsPrincipals, seccionsDeSistema] = useSeccionsDelMenuActiu(RESERVA_DEL_MENU);
  /* «Sistema» s'obri sol quan la ruta activa és dins: l'entrada encesa sempre es veu. */
  const sistemaActiu = seccionsDeSistema.some((section) => casaSeccio(pathname, section));
  const [sistemaObert, setSistemaObert] = useState(sistemaActiu);
  useEffect(() => { if (sistemaActiu) setSistemaObert(true); }, [sistemaActiu]);
  const enllac = (section, classeExtra = '') => {
    const Icon = section.icon;
    const traduides = section.kind === 'gestoria'
      ? { label: section.label, shortLabel: section.shortLabel }
      : getSectionLabels(section.id, language);
    /* v1.2.23 · IDEA-333 (ordre del Mestre 261123) · El rètol de /versions porta la versió viva («Versions · v1.2.23»,
       VERSIO_SISTEMA de config/versio.js, mai un literal): la resta d'entrades, l'etiqueta traduïda tal qual. Amb el
       rail plegat de pantalla gran (56 px, sense rètol visible) el mateix text és el seu title; cap altra entrada en
       porta, com fins ara. */
    const rotol = rotolDeLaSeccio(section, traduides.label, VERSIO_SISTEMA);
    const titolDelRail = section.versioViva === true && isDesktopSidebarClosed && !isCompact ? rotol : undefined;
    const pinta = (nomAccessible, insignia) => (
      <NavLink key={section.id} to={section.path} matchPaths={section.subrutes} transicio className={['nav-item', classeExtra.trim()].filter(Boolean).join(' ')} aria-label={nomAccessible} title={titolDelRail} onClick={(event) => { if (isCompact && !esActivacioTeclatMenu(event.currentTarget)) toggleSidebar(); }}>
        <Icon className="icona-linia" strokeWidth={2.1} size={24} aria-hidden="true" focusable="false" />
        <span className="nav-item__text">
          {rotol}
        </span>
        {insignia}
      </NavLink>
    );
    return section.id === 'xat'
      ? <AmbNoLlegitsDelXat key={section.id} etiqueta={rotol} t={t}>{pinta}</AmbNoLlegitsDelXat>
      : pinta(rotol, null);
  };

  return (
    <>
        {/* IDEA-329 (ordre del Mestre, 22-11-2026, 22:40) · En compacte el calaix naix davall de
            header.bar-black, que ja porta el logotip (.mobile-logo-wrapper): una segona marca ací
            en pintava dos d'apilats. Un sol logotip visible a la closca, sempre; la fila de CONTROL
            passa al cim del calaix. Ho vigilen unLogotipALaClosca.idea329.test.jsx i la sonda CDP. */}
        {isCompact ? null : (
          <button type="button" className="brand sdp-unstyled-btn" aria-label={nom(NOMS_CLOSCA.obrirTancarMenu)} aria-expanded={!isDesktopSidebarClosed} aria-controls="app-sidebar" onClick={toggleSidebar}>
            <BrandMark />
          </button>
        )}

        {/* Rètol curt (Mestre, 260926): «PANELL DE CONTROL» era la fila més ampla
            i fixava la barra al topall de 260px. El nom accessible conserva el sencer. */}
        <div className="sidebar-control-row">
        <button
          type="button"
          className="sidebar-control-btn"
          aria-label={nom(NOMS_CLOSCA.panell)}
          aria-current={controlActiu ? 'page' : undefined}
          onClick={() => { if (isCompact) toggleSidebar(); navigate('/control'); }}
        >
          <Settings className="icona-linia" size={24} strokeWidth={2.1} aria-hidden="true" focusable="false" />
          <span className="nav-item__text">CONTROL</span>
        </button>
        {/* T24 (Mestre, 260927 nit): plegada, la cel·la de dalt del rail no
            ensenya una fletxa sinó la roda de CONTROL, la mateixa del botó
            que amaga (layout.css: .sidebar-closed .sidebar-control-btn):
            així es llig que eixe botó obri la barra de control.
            IDEA-330 (Llei d'Icona Operativa, ordre del Mestre, 22-11-2026, 22:48): només en
            pantalla gran, on plega el rail de 56 px. En compacte no hi ha rail: el calaix es tanca
            triant una entrada (també CONTROL, que tanca abans de navegar), amb Escape o tocant
            fora, com a BarraApp.jsx. */}
        {isCompact ? null : (
          <button type="button" className="sidebar-rail-toggle"
            aria-label={nom(isDesktopSidebarClosed ? NOMS_CLOSCA.desplegaBarra : NOMS_CLOSCA.plegaBarra)}
            aria-expanded={!isDesktopSidebarClosed} aria-controls="app-sidebar" onClick={toggleSidebar}>
            {isDesktopSidebarClosed
              ? <Settings className="icona-linia" strokeWidth={2.1} aria-hidden="true" focusable="false" />
              : <PanelLeftClose size={24} />}
          </button>
        )}
        </div>

        {/* La llista fa scroll (layout.css § SIDEBAR · SCROLL) i el peu no: v1.2.29 · IDEA-397 (resposta del Mestre,
            29-11-2026, via MarIA e_14e3e91f: «Legal i privacitat + v1.2.X van SEMPRE VISIBLES I FIXOS a baix del tot
            sense moure's amb l'scroll»). «Seccions» i «Sistema» són grups (role), no divs genèrics amb nom. */}
        <div className="app-sidebar-nav">
          <div className="app-sidebar-nav__llista" role="group" aria-label={nom(NOMS_CLOSCA.seccions)}>
            {seccionsPrincipals.map((section) => enllac(section))}
            <button type="button" className="nav-item nav-item--desplegable" aria-expanded={sistemaObert}
              aria-controls="app-sidebar-sistema" onClick={() => setSistemaObert((obert) => !obert)}>
              <LayoutGrid className="icona-linia" strokeWidth={2.1} size={24} aria-hidden="true" focusable="false" />
              <span className="nav-item__text">{nom(NOMS_CLOSCA.sistema)}</span>
              <ChevronDown className="nav-item__xebro" strokeWidth={2.1} size={20} aria-hidden="true" focusable="false" />
            </button>
            <div id="app-sidebar-sistema" role="group" aria-label={nom(NOMS_CLOSCA.sistema)} hidden={!sistemaObert}>
              {seccionsDeSistema.map((section) => enllac(section))}
            </div>
          </div>
          {/* IDEA-443 (Mestre, v1.2.28) · La barra CONTROL ja no porta l'entrada «Idioma»: la ruta /traduccions
              continua viva per al Xat, l'entrada i el registre, la icona d'usuari i el peu editorial
              (PeuEditorialIdioma). El peu s'invertix respecte d'IDEA-397: el número de versió va damunt i «Legal i
              privacitat» tanca la barra. v1.2.29 · IDEA-397 · El peu ix de la llista que fa scroll i queda fix a
              baix (layout.css, § IDEA-397/IDEA-443): amb «Sistema» obert en una pantalla baixa, la llista llisca
              per damunt i el peu no es mou. */}
          <div className="app-sidebar-nav__peu" data-testid="barra-peu-fix">
            <NavLink
              to={RUTA_REGISTRE_CANVIS_PEU}
              transicio
              className="nav-item nav-item--versio-peu"
              data-testid="barra-versio-peu"
              aria-label={`${nom(NOMS_CLOSCA.registreCanvis)} · v${VERSIO_SISTEMA}`}
              title={isDesktopSidebarClosed && !isCompact ? `${nom(NOMS_CLOSCA.registreCanvis)} · v${VERSIO_SISTEMA}` : undefined}
              onClick={(event) => { if (isCompact && !esActivacioTeclatMenu(event.currentTarget)) toggleSidebar(); }}
            >
              <Tag className="icona-linia" strokeWidth={2.1} size={20} aria-hidden="true" focusable="false" />
              <span className="nav-item__text">{`v${VERSIO_SISTEMA}`}</span>
            </NavLink>
            {SECCIO_LEGAL_DEL_PEU ? enllac(SECCIO_LEGAL_DEL_PEU, 'nav-item--legal-peu') : null}
          </div>
        </div>
    </>
  );
});

/* v1.2.28 · C8 Gauntlet · Si el port diu que hi ha un backend configurat. En el dubte (cap adaptador encara,
   o una configuració que no valida), no: mai un verd per error (estatConnexio.js). */
function teBackendConfigurat(config) {
  try { return getBackendConfigurat(config || {}) === true; } catch { return false; }
}

/* v1.2.29 · Costura final (R5, Mestre 261130_1257) · El focus és en un element de l'amfitrió,
   fora de l'app: no és a <body> (ni a <html>), no és dins de l'arrel ombra de l'app (el seu
   amfitrió <soc-de-poble> o qualsevol node de dins) i l'arrel del mòdul no el conté. */
function focusALAmfitrio(arrel) {
  const doc = arrel?.ownerDocument;
  if (!doc) return false;
  const ombra = arrel.getRootNode?.();
  const dinsDOmbra = Boolean(ombra) && ombra !== doc;
  if (dinsDOmbra && ombra.activeElement) return false;
  const actiu = doc.activeElement;
  if (!actiu || actiu === doc.body || actiu === doc.documentElement) return false;
  if (dinsDOmbra && actiu === ombra.host) return false;
  return !arrel.contains(actiu);
}

function AppShell({ children, mobileNav }) {
  const [containerWidth, setContainerWidth] = useState(typeof window !== 'undefined' ? window.innerWidth : 1200);
  const [isMobileSidebarOpen, setIsMobileSidebarOpen] = useState(false);
  const [isDesktopSidebarClosed, setIsDesktopSidebarClosed] = useState(() => columnaPlegadaDe('app-sidebar', 'left') === true);
  /* Bloc 3.10 (pla 261016_1530) · Una caixa baixa (data-sdp-curta) també
     deixa que les barres acompanyen el scroll fora del compacte. */
  const [curta, setCurta] = useState(false);
  const rootRef = useRef(null);

  React.useLayoutEffect(() => {
    const root = rootRef.current;
    if (!root) return;
    // La caixa de l'app, també abans del primer pintat en un amfitrió ample.
    const mesura = () => {
      const caixa = root.getBoundingClientRect();
      const ample = caixa.width;
      if (ample > 0) {
        // Tall local del full inferior, independent del mestre de navegació.
        root.toggleAttribute('data-sdp-estret', ample <= 720);
        // L'alçada de la caixa, no la del visor: també dins de WordPress.
        const esCurta = esPantallaCurta(caixa.height);
        root.toggleAttribute(ATRIBUT_CURTA, esCurta);
        setCurta(esCurta);
        setContainerWidth(ample);
      }
    };
    mesura();
    if (typeof ResizeObserver === 'undefined') {
      window.addEventListener('resize', mesura);
      return () => window.removeEventListener('resize', mesura);
    }
    const ob = new ResizeObserver(mesura);
    ob.observe(root);
    return () => ob.disconnect();
  }, []);

  const isCompact = containerWidth <= AMPLE_MAXIM_COMPACTE;
  /* v1.2.29 · Gauntlet r30 (R8) · El calaix mòbil no sobrevix al canvi de punt
     de tall: fora del compacte es tanca, i en tornar-hi no reapareix obert.
     Fora del compacte el Dialeg no es pinta: el reinici no es veu. */
  useEffect(() => { if (!isCompact) setIsMobileSidebarOpen(false); }, [isCompact]);
  /* Mode immersiu (ordre del Mestre, 261007): una vista demana la pantalla
     sencera (la conversa del Xat en mòbil) i, en compacte, l'arrel porta
     data-sdp-immersiu (layout.css § MODE IMMERSIU). Les peticions es compten. */
  const [peticionsImmersiu, setPeticionsImmersiu] = useState(0);
  const demanaImmersiu = useCallback(() => {
    setPeticionsImmersiu((n) => n + 1);
    return () => setPeticionsImmersiu((n) => n - 1);
  }, []);
  const immersiu = isCompact && peticionsImmersiu > 0;
  /* Auditoria 261007 (B) · Estable entre pintats: una fletxa nova a cada pintat
     d'AppShell desfeia el memo() de SidebarContent, que es tornava a pintar
     sencer quan AppShell es repintava per l'status global, un avís, la sessió
     o l'amplària. En navegar no s'estalvia res (SidebarContent llig el
     router), i TopBar es continua pintant per UIContext i pel router, que
     consumix directament. */
  const toggleSidebar = useCallback(() => {
    if (isCompact) {
      setIsMobileSidebarOpen(v => !v);
    } else {
      setIsDesktopSidebarClosed((v) => {
        const next = !v;
        desaColumnaPlegada('app-sidebar', 'left', next);
        return next;
      });
    }
  }, [isCompact]);
  /* Prompt 261014_0400 (ordre del Mestre), front B · 'sidebar-closed' la posa
     només el className de l'arrel (més avall), en el mateix commit i abans del
     pintat. Un efecte la tornava a posar o llevar amb classList després del
     pintat: era redundant, i és on algú restauraria un plegat desat, que
     arribaria tard (CLS). Si mai es persistix, es llig a l'inicialitzador del
     useState, mai en un efecte. */

  const { showToast } = useToast();
  /* Fase D (261020, tasca 4.1) · L1 · El lang i la barra lateral seguixen la
     llengua del text (la que té el diccionari carregat), no la demanada. El
     valor per defecte manté les proves que simulen UIContext. */
  const { language, llenguaDelText = language, status, themeMode, contrastMode, seniorMode, externalConfig } = useUIState();
  const { t } = useUIActions();
  const navigate = useNavigate();
  const { basename, memoria, navegacio, subscriuAbansDeNavegar } = useRouter();
  const location = useLocation();
  /* R · correcció de la revisió · La closca es pot muntar sense proveïdor de
     sessió (catàleg, proves): llavors no hi ha cap recuperació en curs.
     R2 · En curs vol dir un enllaç del correu que espera «Desa» (o que s'ha
     perdut en recarregar) o, per compatibilitat, una sessió marcada. */
  const sessioDeLaClosca = useSessioOpcional();
  const recuperacioEnCurs = sessioDeLaClosca?.recuperacioPendent === true
    || sessioDeLaClosca?.enllacDeRecuperacio != null;
  /* v1.2.29 · IDEA-396 · Costura final (REV3-CI-01) · El mode actiu del menú arriba per un tros diferit
     (app/menuControlActiu.js → app/menuDelMode.js): des d'un efecte, després del primer pintat, i cada
     vegada que canvien la persona o la configuració de l'amfitrió. Fins que publica, i si falla, CONTROL i la barra
     mòbil pinten la reserva de sèrie. */
  const usuariDelMenu = sessioDeLaClosca?.currentUser?.id;
  useEffect(() => { sincronitzaMenuControl(usuariDelMenu, externalConfig); }, [usuariDelMenu, externalConfig]);
  const titolMenu = useTitolBarraLateral();
  const mainRef = useRef(null);
  const focusMenuTeclat = useRef(null);
  const alTeclatMenu = (event) => {
    focusMenuTeclat.current = null;
    gestionaTeclaMenuLateral(event, (element) => {
      const cami = new URL(element.href, element.ownerDocument.baseURI).pathname;
      const ruta = basename && cami.startsWith(`${basename}/`) ? cami.slice(basename.length) : cami;
      if (ruta !== location.pathname) focusMenuTeclat.current = { element, ruta };
    });
  };
  const contentRef = useRef(null);
  useScrollDeNavegacio({ contentRef, ...location, navegacio, subscriuAbansDeNavegar });

  /* Enxufe universal, T2 (260929) · Quan l'amfitrió declara el nom del poble,
     la closca el diu: a la barra negra en escriptori, en una franja davall
     d'ella en compacte (MarcaAmfitrio.jsx). Es torna a sanejar ací perquè un
     amfitrió React pot muntar l'app sense passar per l'element. Sense
     nomPoble (socdepoble.org, el standalone a #root) no hi ha cap node. */
  const nomPoble = sanejaEtiqueta(externalConfig?.nomPoble);

  /* T4 (ordre del Mestre, 260930) · Este document parla amb el servidor real
     ('remote', mòdul neutral backendConfig.js). Ho fan servir la tornada
     d'OAuth (més avall) i, des de T7, l'estat de connexió amb el node.
     T7 (ordre del Mestre, 261001) · La franja diu l'estat de veres, amb
     dades que l'app ja té (estatConnexio.js): el mode, l'última càrrega
     del contingut core (status) i el que diu el dispositiu. Cap petició
     nova ni cap sondeig. Només el verd diu «Connectat». */
  const modeRemot = useMemo(
    () => normalizeBackendConfig(externalConfig || {}).dataMode === 'remote',
    [externalConfig]
  );
  const enLinia = useEnLinia();
  /* v1.2.28 · C8 Gauntlet · Sense backend configurat (una arrencada sense .env), loadCoreContent recau en el
     catàleg seed i el contingut arriba 'ready' sense cap servidor darrere: el verd demana també el backend
     configurat, preguntat al port (getBackendConfigurat, contracte nucli). Només quan l'estat és 'ready':
     el «Connectant…» i el «Sense connexió» no canvien, i l'adaptador ja hi és (main.jsx no espera arrenca).
     I només amb nomPoble: sense amfitrió no hi ha franja, i cap pregunta de més al port (App.appsLocals
     fixa el conjunt exacte de crides). */
  const ambServidor = modeRemot && (status !== 'ready' || !nomPoble || teBackendConfigurat(externalConfig));
  const estatNode = estatDeConnexio({ modeRemot: ambServidor, status, enLinia });
  const textNode = nomPoble ? textDelNode(t, nomPoble, estatNode) : '';
  const etiquetesFranja = useMemo(() => etiquetesDeLaFranja(t), [t]);

  /* T7 · La X amaga la franja d'eixe node fins a la pròxima pestanya
     (sessionStorage, només via storage.js). Si l'escriptura falla (mode
     privat, iframe sense emmagatzematge), s'amaga igual en esta càrrega. El
     focus passa a main per ref perquè no caiga al body quan la X desaparega. */
  const [tancadaPer, setTancadaPer] = useState(franjaTancadaPer);
  const tancaFranja = useCallback(() => {
    desaFranjaTancada(nomPoble);
    setTancadaPer(nomPoble);
    mainRef.current?.focus({ preventScroll: true });
  }, [nomPoble]);
  const franjaVisible = isCompact && Boolean(nomPoble) && tancadaPer !== nomPoble;

  /* Enxufe universal (260929) · Interceptor d'enllaços interns. Els <a> que
     no són <Link> (HTML de la Wiki, articles, connexions) navegarien la pàgina
     de l'amfitrió; ací passen al router, que resol '?…' sobre la ruta de l'app
     (enllacosInterns.js diu quins). És un onClick de React i no un
     addEventListener sobre rootRef: React escolta a l'arrel del muntatge, per
     damunt d'este div, i un escoltador natiu ací correria ABANS que el <Link>
     cridara preventDefault (navegació doble). Com a onClick, el Link ja ha
     decidit quan el clic arriba ací.
     Amb base declarada, l'href del contingut és una URL del document: el
     destí ja arriba sense la base (navigate l'hi posa una vegada) i un camí de
     fora de la base el segueix el navegador, perquè és de l'amfitrió.
     Llei del Píxel (C1): només es munta quan l'app NO és ama d'una URL
     d'arrel neta, és a dir, router en memòria (`memoria` del RouterContext:
     cert al MemoryRouter, fals al de navegador; la mateixa tria que
     triaRouter fa a PedraSecaEmbed) o de navegador amb base declarada. A
     socdepoble.org (navegador sense base) l'arrel no porta onClick: el clic
     fa la recàrrega de sempre i el document nou apareix des de dalt.
     Una navegació de router no carrega cap document: preparaRecolocacio
     llig EN EL CLIC el desplaçador de l'enllaç i el #fragment, i en el
     fotograma següent (la ruta ja pintada) porta a la vista l'element del
     fragment o torna el desplaçador a dalt. */
  const interceptaEnllacos = memoria === true || Boolean(basename);
  const alClicarEnllac = useCallback((e) => {
    const nadiu = e.nativeEvent;
    const arrel = e.currentTarget;
    const ancora = ancoraDelClic(nadiu, arrel);
    const desti = hrefInternDeClic(nadiu, ancora, basename);
    if (desti === null) return;
    e.preventDefault();
    const recoloca = preparaRecolocacio(nadiu, ancora, arrel, desti);
    navigate(desti);
    requestAnimationFrame(recoloca);
  }, [navigate, basename]);

  // Lliscar per recarregar (mòbil): les regles del gest viuen al hook.
  const indicatorRef = useRef(null);
  const textosRecarrega = useMemo(() => ({
    estirant: t('pull.pull'),
    llest: t('pull.release'),
    recarregant: t('pull.refreshing'),
    /* CL27-1 · La recàrrega amb estat pendent pregunta (P0123-05), en lloc de perdre'l o de no fer res. */
    pendent: t('pull.pendent')
  }), [t]);
  usePullToRefresh({
    superficieRef: mainRef,
    contingutRef: contentRef,
    indicadorRef: indicatorRef,
    textos: textosRecarrega
  });

  /* Ordre del Mestre (261012, vespre) · En compacte i fora del mode immersiu,
     les barres acompanyen el scroll (data-sdp-barres a l'arrel, sense
     repintar res; layout.css) i, quan tornen amb el visor avall, el botó
     «Tornar a dalt» apareix damunt de «Pobles» (TornarADalt, més avall).
     Bloc 3.10 (pla 261016_1530) · També fora del compacte en una tauleta
     tàctil (data-sdp-tactil: l'iPad horitzontal passa de 1023px) o en una
     caixa baixa (data-sdp-curta), però allà només la blava i la taronja: cap
     barra inferior ni botó. En un escriptori amb ratolí i alçada de sobra no
     hi ha escolta, ni atribut, ni botó. */
  const tactil = useArrelTactil(rootRef);
  useTeclatVirtual(rootRef, esAmaDelDocument(externalConfig));
  const barres = useBarresAmbScroll({
    arrelRef: rootRef,
    visorRef: mainRef,
    actiu: (isCompact || tactil || curta) && !immersiu,
    compacte: isCompact,
    clauRuta: location.pathname
  });

  // Restaurar el focus a main en canviar de ruta (A11y)
  /* v1.2.29 · Costura final (R5, Mestre 261130_1257) · Doctrina ADV-MEDIA-5/T67 del Xat (el
     cercador de l'amfitrió se'l deixava): quan l'app NO és ama del document i el focus és en un
     element de l'amfitrió, fora de l'app, no es mou. A socdepoble.org i a l'App nativa (ama del
     document), com sempre. Les dependències continuen sent [location.pathname]. */
  const amaDelDocumentAra = useRef(false);
  amaDelDocumentAra.current = esAmaDelDocument(externalConfig);
  useEffect(() => {
    if (mainRef.current) {
      const menu = focusMenuTeclat.current;
      focusMenuTeclat.current = null;
      if (menu?.ruta === location.pathname && menu.element.isConnected) {
        // El recorregut de fletxes continua al menú; no captura un focus que ja ha triat la persona.
        const actiu = menu.element.getRootNode().activeElement;
        if (actiu === menu.element || actiu === mainRef.current || actiu === menu.element.ownerDocument.body) menu.element.focus({ preventScroll: true });
        return;
      }
      if (!amaDelDocumentAra.current && focusALAmfitrio(rootRef.current)) return;
      mainRef.current.focus({ preventScroll: true });
    }
  }, [location.pathname]);

  useEffect(() => {
    delVal('socdepoble-app-snapshot-v1');
    delVal('socdepoble-section-submissions-v1');
  }, []);

  /* T4 (ordre del Mestre, 260930) · La tornada d'OAuth només es recull quan
     este document parla amb el servidor real (modeRemot, més amunt). En
     llavor o local l'adaptador la rebutja sempre i, amb React de producció
     (sense StrictMode que avorte el primer efecte), cada càrrega pintava el
     toast «L’entrada real…».
     Ordre del Mestre (261002) · Una tornada de Google per redirecció que porta
     sessió aterra a la pròpia identitat (RUTA_DESPRES_D_ENTRAR), també quan no
     torna a /registre: des de P1 (261003) torna a la pàgina de l'amfitrió on es
     va prémer el botó (data/oauthRelay.js, urlDeTornada), amb el router en
     memòria o amb qualsevol camí. La resposta es
     vigila amb una ref de muntatge i no amb un AbortController de l'efecte: en
     StrictMode l'efecte es desmunta i es torna a muntar abans que responga, la
     tornada no es repetix (tornadaFeta) i l'avortament deixava la resposta
     sense atendre fora de producció. Com `montat` a OnboardingSection.
     Petició del Mestre (261012_2148) · La mateixa decisió que l'entrada
     (aterratgeDespresDEntrar): urlDeTornada conserva la consulta de la pàgina,
     i la porta de la Gestoria hi porta ?tornar al Tauler. Es llig la consulta
     amb què s'ha muntat la closca, la de la tornada; sense ?tornar (un router
     en memòria que la pàgina amfitriona ha tornat a carregar), al perfil.
     Abans la closca anava sempre al perfil i l'entrada al Tauler: guanyava qui
     navegava l'últim (GES-07, auditoria de Codex 261012_2022). */
  const tornadaFeta = useRef(false);
  const shellMuntat = useRef(false);
  const consultaDeLaTornada = useRef(location.search);
  /* v1.2.29 · Costura final (R3, Mestre 261130_1257) · La persona guanya: si, mentre es
     resol la tornada, ha anat a una altra pàgina (un pas seu, PUSH o POP, que canvia la ruta
     viva), la closca diu «Sessió iniciada» i no l'arrabassa al perfil ni li substituïx
     l'entrada. Les redireccions de la closca (REPLACE: / → /xat, RequireAuth) no són passos de
     la persona: la tornada que arriba a l'arrel continua aterrant com mana l'Ordre 261002.
     Les dues branques de recuperació no hi passen: van sempre a /registre. */
  const rutaViva = useRef('');
  rutaViva.current = `${location.pathname}?${location.search}`;
  const passosDeLaPersona = useRef(0);
  React.useLayoutEffect(() => {
    if (navegacio?.accio === 'PUSH' || navegacio?.accio === 'POP') passosDeLaPersona.current += 1;
  }, [navegacio]);
  useEffect(() => {
    shellMuntat.current = true;
    return () => { shellMuntat.current = false; };
  }, []);
  const atenTornada = useCallback(() => {
    const rutaEnDemanar = rutaViva.current;
    const passosEnDemanar = passosDeLaPersona.current;
    recullTornadaOAuth(externalConfig)
      .then((sessio) => {
        if (!sessio) return;
        /* R (Onada 3, 261003) · La tornada d'un enllaç de recuperació de
           contrasenya (`recuperacio`, contracte.js): primer la contrasenya nova
           a l'entrada; el perfil, després. R2 (decisió del Mestre, 261003) ·
           Arriba SENSE sessió: l'enllaç espera «Desa» en la memòria del
           document (data/recuperacioPendent.js); es torna a anunciar per a un
           backend que no ho faça ell. Compatibilitat: un backend que ja torna
           sessió (el contracte d'abans) es marca, encara que la closca ja no hi
           siga: és la sessió, no la vista. La guarda de més avall no deixa anar
           enlloc més. */
        if (sessio.recuperacio === true) {
          if (sessio.user?.id != null) marcaRecuperacioPendent(sessio.user.id);
          else anunciaEnllacDeRecuperacio();
          if (shellMuntat.current) navigate(rutaDEntrada({ mode: 'entrar' }), { replace: true });
          return;
        }
        if (!shellMuntat.current) return;
        showToast(t('section.login.success.login'), 'success');
        /* P0-ANDROID-PUSH (v1.2.16) · B8b · Si la redirecció ha tornat a /registre (el cas de
           sempre: urlDeTornada és la pàgina del botó), l'entrada ja hi és muntada i decidix ella
           (OnboardingSection, aterratgeAmbLectura): un sol navegador, i la tornada a la fitxa de
           lectura sense cap import nou a l'arrencada de WordPress. Fora de /registre, la closca. */
        if (passosDeLaPersona.current !== passosEnDemanar && rutaViva.current !== rutaEnDemanar) return;
        if (esRutaDEntrada(rutaEnDemanar.split('?')[0])) return;
        const tornar = new URLSearchParams(consultaDeLaTornada.current).get('tornar');
        navigate(aterratgeDespresDEntrar(tornar), { replace: true });
      })
      .catch((e) => {
        if (!shellMuntat.current) return;
        /* Poliment P2 (Guàrdia #7) · Amb una de les tres claus, l'avís espera el diccionari de la llengua triada (en
           arrencar per la tornada encara pot no haver arribat; carregaDiccionari no rebutja mai). La reserva és
           el text valencià de l'error. */
        const clau = Object.hasOwn(CLAUS_TORNADA_OAUTH, String(e?.code)) ? CLAUS_TORNADA_OAUTH[e.code] : null;
        if (clau) {
          carregaDiccionari(language).then(() => {
            if (shellMuntat.current) showToast(createTranslator(language)(clau, e.message), 'error');
          });
        } else showToast(e.message, 'error');
        /* R · Un enllaç de recuperació que ja no val: a l'entrada, on se'n pot demanar un altre. */
        if (e?.recuperacio === true) navigate(rutaDEntrada({ mode: 'entrar' }), { replace: true });
      });
  }, [externalConfig, t, showToast, navigate, language]);
  useEffect(() => {
    if (tornadaFeta.current || !modeRemot) return;
    tornadaFeta.current = true;
    atenTornada();
  }, [modeRemot, atenTornada]);
  /* Onada R17 · AH-R17-11 / P0-88 (Sofía Bornay, Android) · L'enllaç del
     correu que arriba a l'App sense passar per la barra d'adreces (compartit
     amb l'App): el pont natiu l'oferix (ofereixAdrecaDeRecuperacio) i ací es
     recull com la tornada de sempre. Si ha arribat abans del primer pintat, ja
     l'ha recollit l'efecte de dalt. Si la recollida ha fallat sense prendre'l
     (arrencada sense xarxa), es torna a provar quan torna la connexió: el natiu
     ja l'ha donat per consumit. */
  useEffect(() => {
    if (!modeRemot) return undefined;
    const enAdreca = () => { if (hiHaAdrecaDeRecuperacio()) atenTornada(); };
    window.addEventListener(EVENT_ADRECA_DE_RECUPERACIO, enAdreca);
    window.addEventListener('online', enAdreca);
    return () => {
      window.removeEventListener(EVENT_ADRECA_DE_RECUPERACIO, enAdreca);
      window.removeEventListener('online', enAdreca);
    };
  }, [modeRemot, atenTornada]);
  /* AH-R17-11 · Una credencial d'accés que el pont no ha pogut usar (d'un
     origen que no és nostre, o sense token): no va al Xat. Es diu clar i es
     porta a l'entrada, on hi ha «Has oblidat la contrasenya?». */
  useEffect(() => {
    const enInservible = () => {
      if (!shellMuntat.current) return;
      showToast(t('section.login.enllacDAccesAlXat', 'Això és un enllaç d’accés: no es pot enviar al xat. Obri’l des del correu o demana’n un altre a «Has oblidat la contrasenya?».'), 'error');
      navigate(rutaDEntrada({ mode: 'entrar' }));
    };
    window.addEventListener(EVENT_ENLLAC_DACCES_INSERVIBLE, enInservible);
    return () => window.removeEventListener(EVENT_ENLLAC_DACCES_INSERVIBLE, enInservible);
  }, [t, showToast, navigate]);
  /* Carril 1 (r31, 261201) · Un enllaç de socdepoble.org que obri l'App (Universal Links a iOS, App
     Links a Android): el pont natiu (natiu/enllacEntrant.js) el valida i en deixa la ruta interna (un
     dels quatre eixos, camí i consulta) al registre (config/enllacEntrant.js); ací s'hi navega amb el
     router, mai amb window.location. En fred, el registre la guarda fins que la closca es munta. Amb
     una recuperació en curs, l'efecte de davall la torna a /registre, com qualsevol altra ruta. */
  useEffect(() => registraObridorEnllac((ruta) => navigate(ruta)), [navigate]);

  /* R · correcció de la revisió · Mentre hi ha una recuperació en curs,
     qualsevol ruta torna a /registre, on hi ha la pantalla per a acabar-la (o
     per a deixar-la): R2, l'enllaç que espera «Desa» o el que s'ha perdut en
     recarregar, i, per compatibilitat, una sessió que encara no ha triat la
     contrasenya nova (no és una entrada). Ho diu data/recuperacioPendent.js,
     que sobreviu a la navegació (i la marca de la pestanya, a recarregar);
     l'estat del router no. Fora de base (camí '') la pàgina és de l'amfitrió
     i no s'hi toca res. */
  useEffect(() => {
    if (recuperacioEnCurs && location.pathname && !esRutaDEntrada(location.pathname)) {
      navigate(rutaDEntrada({ mode: 'entrar' }), { replace: true });
    }
  }, [recuperacioEnCurs, location.pathname, navigate]);

  /* v1.2.29 · Gauntlet r30 (R6) · Fora els escoltadors morts de sdp:auth-change
     (el taló reclamaContingutDelConvidat tornava sempre { migrat: 0 }),
     sdp:submission-rejected i sdp:chat-rejected (ningú no els emet). */

  /* El tema, al seu lloc de sempre: l'amfitrió del Shadow DOM o <html>. Els
     selectors foscos dels fulls (:root[data-theme="dark"] …) encara no casen
     amb l'arrel del mòdul, així que el lloc no canvia. W4-12 · s'alinea el
     defecte que comparteix amb el contrast: reclamaAtribut (theme.js) torna
     a l'element el data-theme que tenia quan l'app es desmunta, i dues
     instàncies sobre el mateix element no es barallen.
     Onada R30 · A2-LLEI06 · El lloc el diu la política d'arrel de theme.js
     (arrelDePresentacio), el propietari autoritzat del document: dins d'un
     ShadowRoot, l'amfitrió; fora, l'<html> del document de l'app. El tema hi
     passa amaDelDocument: true perquè, a diferència del contrast i de la
     llengua, va sempre a l'<html> fora d'un ShadowRoot (el lloc de sempre).
     El mateix element que abans; App.jsx ja no toca el document (LLEI_06).
     v1.2.29 · Gauntlet r30 (R4) · useLayoutEffect (abans de pintar), com el
     contrast i el sènior: el primer fotograma ja porta el tema. */
  React.useLayoutEffect(() => {
    if (!mainRef.current) return undefined;
    return reclamaAtribut(arrelDePresentacio(mainRef.current, { amaDelDocument: true }), 'data-theme', themeMode || 'light');
  }, [themeMode]);

  /* D6 · Mode Bancal (Q1 del Mestre, 261004) · W4-12 (auditoria de Codex,
     261004) · data-contrast="bancal" va a l'arrel que diu la política d'arrel
     i domini (theme.js: arrelDePresentacio): l'amfitrió <soc-de-poble> dins
     del Shadow DOM; <html> NOMÉS quan l'app és ama del document
     (esAmaDelDocument, el criteri de la Plataforma d'Apps: manageDocumentHead
     === true, sense __SDP_EMBEDDED__ i fora d'iframe); en un document alié
     (l'embed React en DOM ordinari), l'arrel del mòdul, .sdp-root. Així el
     mode normal ja no esborra el data-contrast de la pàgina amfitriona, i en
     desmuntar l'element recupera el que tenia (reclamaAtribut). En mode normal
     l'atribut no hi és. useLayoutEffect (abans de pintar), no useEffect: el
     primer fotograma ja porta el contrast triat. */
  const amaDelDocument = esAmaDelDocument(externalConfig);
  React.useLayoutEffect(() => {
    const arrel = arrelDePresentacio(rootRef.current, { amaDelDocument });
    return reclamaAtribut(arrel, ATRIBUT_CONTRAST, contrastMode === CONTRAST_BANCAL ? CONTRAST_BANCAL : null);
  }, [contrastMode, amaDelDocument]);

  React.useLayoutEffect(() => {
    const arrel = arrelDePresentacio(rootRef.current, { amaDelDocument });
    const valor = seniorMode === true ? 'true' : null;
    const allibera = reclamaAtribut(arrel, ATRIBUT_SENIOR, valor);
    /* Gauntlet v1.2.13 · Dins del shadow root del connector l'atribut viu al host, i no tots els navegadors casen
       :host() dins de :is(). Els fulls del Mode Sènior ja admeten .sdp-root[data-sdp-senior]: també s'hi posa. */
    const sdpRoot = rootRef.current;
    const alliberaRoot = sdpRoot && sdpRoot !== arrel ? reclamaAtribut(sdpRoot, ATRIBUT_SENIOR, valor) : null;
    return () => { alliberaRoot?.(); allibera?.(); };
  }, [seniorMode, amaDelDocument]);

  /* Revisió adversarial de C1 (W4-12) · La llengua seguix la mateixa política
     d'arrel i domini que el contrast: l'amfitrió del Shadow DOM, <html> NOMÉS
     quan l'app és ama del document (socdepoble.org, com sempre) i, en un
     document alié, l'arrel del mòdul, que és on viu el text que la parla.
     Abans, l'embed React en DOM ordinari canviava el lang de tota la pàgina
     amfitriona (un WordPress en-US passava a «ca») i no el tornava mai;
     reclamaAtribut el torna en desmuntar. Cap full casa amb [lang] ni :lang(). */
  useEffect(() => {
    const arrel = arrelDePresentacio(rootRef.current, { amaDelDocument });
    return reclamaAtribut(arrel, 'lang', llenguaDelText || 'ca');
  }, [llenguaDelText, amaDelDocument]);

  return (
    <ProveidorModeImmersiu value={demanaImmersiu}>
    <div className={`sdp-root ${isCompact ? 'is-compact' : ''} ${isDesktopSidebarClosed ? 'sidebar-closed' : ''} `} ref={rootRef}
      data-sdp-immersiu={immersiu ? '' : undefined} onClick={interceptaEnllacos ? alClicarEnllac : undefined}>
      <a href="#main-content" className="sr-only sdp-skip-link">{tradueix(t, NOMS_CLOSCA.saltaContingut)}</a>
      
      {isCompact ? (
        <Dialeg 
          obert={isMobileSidebarOpen} 
          onTanca={() => setIsMobileSidebarOpen(false)} 
          titol={titolMenu}
          costat="esquerra"
          className="sdp-dialeg-sidebar"
          variant="sense-marc"
        >
          <nav id="app-sidebar" className="app-sidebar" aria-label={tradueix(t, NOMS_CLOSCA.navegacioPrincipal)} onKeyDown={alTeclatMenu} onPointerDownCapture={() => { focusMenuTeclat.current = null; }}>
            <BarraLateral isCompact={isCompact} isDesktopSidebarClosed={isDesktopSidebarClosed} toggleSidebar={toggleSidebar}>
             <SidebarContent
                isCompact={isCompact}
                isDesktopSidebarClosed={isDesktopSidebarClosed}
                toggleSidebar={toggleSidebar}
                language={llenguaDelText}
                navigate={navigate}
             />
            </BarraLateral>
          </nav>
        </Dialeg>
      ) : (
        <nav id="app-sidebar" className={`app-sidebar ${isDesktopSidebarClosed ? 'app-sidebar--tancada' : 'app-sidebar--oberta'}`} aria-label={tradueix(t, NOMS_CLOSCA.navegacioPrincipal)} onKeyDown={alTeclatMenu} onPointerDownCapture={() => { focusMenuTeclat.current = null; }}>
          <BarraLateral isCompact={isCompact} isDesktopSidebarClosed={isDesktopSidebarClosed} toggleSidebar={toggleSidebar}>
           <SidebarContent
              isCompact={isCompact}
              isDesktopSidebarClosed={isDesktopSidebarClosed}
              toggleSidebar={toggleSidebar}
              language={llenguaDelText}
              navigate={navigate}
           />
          </BarraLateral>
        </nav>
      )}

      {seniorMode === true ? (
        <BarreraDelTrosAccessori>
          <Suspense fallback={null}>
            <EstilsModeSeniorActiu arrelRef={rootRef} />
          </Suspense>
        </BarreraDelTrosAccessori>
      ) : null}

      <main 
        id="main-content"
        ref={mainRef}
        tabIndex="-1"
        className="app-main" 
        aria-busy={status === 'loading' ? 'true' : 'false'}
      >
        <TopBar externalConfig={externalConfig} onToggleSidebar={toggleSidebar} menuObert={isCompact ? isMobileSidebarOpen : !isDesktopSidebarClosed} nomPoble={isCompact ? undefined : nomPoble} />
        {franjaVisible ? (
          <FranjaAmfitrio
            nomPoble={nomPoble}
            text={textNode}
            estat={estatNode}
            etiquetaRuta={etiquetesFranja.mesInfo}
            etiquetaTanca={etiquetesFranja.tanca}
            onTanca={tancaFranja}
          />
        ) : null}
        <BarraActualitzacioDiferida />

        {/* Estat del gest de recarregar: el text l'escriu usePullToRefresh
            (buit i transparent en repòs; modules.css, «Lliscar per
            recarregar»). També encastat a <soc-de-poble> (261004). */}
        <div
          ref={indicatorRef}
          className="sdp-ptr-indicator"
          role="status"
          aria-live="polite"
        />

        <div ref={contentRef} className="app-main__content">
          {children}
        </div>
      </main>

      {mobileNav}
      {/* Després de la barra mòbil, i només quan es pot pujar: en repòs no
          hi ha cap node i la barra continua sent l'últim fill (T3). Només en
          compacte: el seu lloc fix (layout.css) és damunt de «Pobles». */}
      {isCompact ? <TornarADalt barres={barres} /> : null}
    </div>
    </ProveidorModeImmersiu>
  );
}

/* Ordre del Mestre (261012, vespre) · «Tornar a dalt» damunt de «Pobles».
   Llig l'store de useBarresAmbScroll, que només avisa quan canvia: la closca
   no es repinta per cap scroll, només este component, i només quan el botó
   apareix o se'n va. */
const potPujarAlServidor = () => false;
/* Onada R22 · integració (SEO-R22-08) · La barra d'actualització d'app només
   existix dins de l'app nativa (a la web, la PWA i el connector el registre
   és sempre buit i la barra no pintava res). Fora de l'arrencada estàtica: el
   seu codi i el del registre no viatgen al primer pintat de la web ni del
   connector (trinquet de tests/standalone-build.test.mjs). A l'app, el tros és
   local i arriba abans que la resposta de la porta de versió, que és la que
   publica l'avís; si no carrega, no hi ha barra (és un avís suau).
   v1.2.7 · P0-123 · A la web, el tros només es demana quan la PWA avisa d'una
   versió nova (src/pwa/actualitzacioWeb.js, l'esdeveniment d'este nom). */
export function BarraActualitzacioDiferida({ importa = importaBarraActualitzacio, plataforma = plataformaNativa }) {
  const [Barra, setBarra] = useState(null);
  useEffect(() => {
    let viu = true;
    const carrega = () => Promise.resolve().then(importa).then(
      (modul) => { if (viu && typeof modul?.default === 'function') setBarra(() => modul.default); },
      () => {}
    );
    if (plataforma() !== 'web') carrega();
    else window.addEventListener('sdp:actualitzacio-web', carrega, { once: true });
    return () => { viu = false; window.removeEventListener('sdp:actualitzacio-web', carrega); };
  }, [importa, plataforma]);
  return Barra ? <Barra /> : null;
}
function importaBarraActualitzacio() {
  return import('../components/universal/barres/BarraActualitzacioRecomanada.jsx');
}

function TornarADalt({ barres }) {
  const potPujar = useSyncExternalStore(barres.subscriu, barres.potPujar, potPujarAlServidor);
  return potPujar ? <BotoTornarADalt onPuja={barres.pujaADalt} /> : null;
}

const TopBar = memo(function TopBar({ onToggleSidebar, menuObert = false, nomPoble, externalConfig }) {
  const navigate = useNavigate();
  const { t, toggleTheme } = useUIActions();
  const { themeMode } = useUIState();

  /* T30.2 + IDEA-334 · la IAIA respira quan la IA està activa i s'oculta en
     Experiència 100 % humana (nivell 0). */
  const nivellIaia = useNivellIaia();
  const modeHumaPur = esModeHumaPur(nivellIaia);
  /* Encàrrec 261018_1220 (Tasca 1) · `options` (l'estat de l'historial que
     porta la barra en anar a un workspace d'identitat) passa tal qual.
     PS-01 (B7) · La fosa la fa el router (RouterContext, transicioDeVista.js),
     que pinta la vista nova dins de la transició i escriu l'historial abans. */
  const navigateWithTransition = (path, options) => navigate(path, { ...(options || {}), transicio: true });
  /* T43 (ordre del Mestre, 260928) · la identitat activa ha de ser evident:
     el botó diu amb qui actues (una entitat, el SEU logo o les SEUES
     inicials, mai la foto de la persona) i obri el calaix per a canviar-la. */
  const { boto, calaix } = useIdentitatDeLaBarra({
    onNavega: navigateWithTransition,
    etiquetaEntrar: t('section.login.loginButton', 'Entrar')
  });

  /* T43 · El calaix és GERMÀ del header, no fill: dins heretava el
     color-scheme fosc i el focus del crom de la barra negra.
     Enxufe universal, T2 (260929) · En escriptori, el nom del poble de
     l'amfitrió és el PRIMER fill del header; sense nomPoble, cap node. */
  return (
    <>
    <header className="bar-black">
      {nomPoble ? <TitolAmfitrio nomPoble={nomPoble} /> : null}
      <button type="button" className="mobile-logo-wrapper sdp-unstyled-btn" aria-label={tradueix(t, NOMS_CLOSCA.obrirMenu)} aria-expanded={menuObert ? 'true' : 'false'} aria-controls="app-sidebar" onClick={() => onToggleSidebar?.()}>
        <BrandMark variant="light" />
      </button>

      <div className="right-icons">
        {/* AH-29 (IDEA-89) · La roda dentada del Crom del sistema ix de la barra
            negra superior i s'integra dins de «🛡️ Administració del sistema»
            a /el-meu-perfil («🎨 Colors i disseny (Crom del sistema)»). */}
        {/* Instal·lació PWA pausada durant la beta (pla 261021_2345 §1): ací anava
            <BotoInstalaApp /> (components/universal/BotoInstalaApp.jsx, ordre del
            Mestre 261021, prompt 261021_0015, tasca 3). Per a reactivar-la,
            torna l'import i l'element: main.jsx continua capturant
            beforeinstallprompt i el component es conserva amb les seues proves. */}
        {/* Onada R32.4 (ordre del Mestre, 261116) · El selector d'idioma ix de
            header.bar-black per alliberar espai al logotip en mòbil i viu al
            calaix d'identitats, a /el-meu-perfil i a /registre. */}
        {/* T30 (ordre del Mestre, 260927 nit): la IAIA es queda a la barra negra,
            en mòbil i en escriptori. La «icona de la IA» que T23.1 mana llevar no és esta.
            Ordre del Mestre (261021, prompt 261021_0015, tasca 7) · Porta a
            /iaia, la porta única de la IAIA MarIA, amb el Selector de
            Realitat al peu; abans anava a la pantalla solta /realitat. El nom
            és el de la IAIA: «L'ànima de la iaia» (nav.ia) és l'article de
            /anima. */}
        {!modeHumaPur ? (
          <button
            type="button"
            className={['sdp-top-bar-btn', 'sdp-top-bar-btn--iaia', esIaiaActiva(nivellIaia) && 'sdp-top-bar-btn--iaia-activa'].filter(Boolean).join(' ')}
            data-iaia-activa={esIaiaActiva(nivellIaia) ? 'true' : 'false'}
            onClick={() => navigateWithTransition(RUTA_FITXA_IAIA)}
            aria-label={t('nav.iaiaFitxa', 'IAIA MarIA')}
            title={t('nav.iaiaFitxaTitol', 'IAIA MarIA · Assistent digital de Sóc de Poble')}
          >
            {/* v1.2.22 · IDEA-326 (ajust en calent del Mestre, 22-11-2026 20:51) · Fora el rètol «IAIA»: no competix amb la
                marca Sóc de Poble. El botó és un cercle blau amb la icona gran (utilities.css); el nom accessible
                (aria-label «IAIA MarIA») i el title traduït en cinc llengües es queden. */}
            <IaiaIcon aria-hidden="true" focusable="false" />
          </button>
        ) : null}
        <button type="button" className="icon sdp-top-bar-btn" onClick={() => navigateWithTransition('/cerca')} aria-label={t('nav.cerca', 'Cerca')} title={t('nav.cerca', 'Cerca')}>
          <Search aria-hidden="true" focusable="false" />
        </button>
        <button type="button" className="icon sdp-top-bar-btn" onClick={toggleTheme} aria-label={t('nav.tema', 'Tema')} title={t('nav.tema', 'Tema')}>
          {themeMode === 'dark' ? <Sun aria-hidden="true" focusable="false" /> : <MoonStar aria-hidden="true" focusable="false" />}
        </button>
        <BotoIdentitatActiva {...boto} />
      </div>
    </header>
    {calaix ? <CalaixIdentitats {...calaix} externalConfig={externalConfig} /> : null}
    </>
  );
});

/* Gauntlet 261017 (WP7b, P2) · La còpia local de les pàgines de text
   (PAGE_COPY: pageContent.js i legalContent.js, uns 141 KB minificats i 49 KB
   gzip) ja no viatja al tros d'entrada: arriba amb import() quan es pinta una
   ruta de text, a la vegada que el tros de TextSection, que ja la duia (la
   importa per paginaDeText.js): cap byte ni cap viatge de més. Mentre
   arriben es veu el RouteFallback de sempre, el de la Suspense de TextRoute,
   l'única que espera ara les dos coses: el mateix element de càrrega de
   principi a fi. Hi passa també quan el nucli ja porta la pàgina, perquè
   TextSection seguisca al mateix lloc de l'arbre i, quan arriba el contingut
   del nucli, s'actualitze sense remuntar-se, com abans. Una baixada fallida
   és un LazyRouteError, com la de qualsevol ruta. */
const TextRouteAmbCopiaLocal = lazyRoute(() => Promise.all([
  import('../sections/text/pageContent.js'),
  import('../sections/text/TextSection'),
  import('../components/universal/PeuEditorialIdioma.jsx')
]).then(([{ PAGE_COPY }, , { default: PeuEditorialIdioma, etiquetaPeuEditorialIdioma }]) => ({
  default: function AmbCopiaLocal(props) {
    return (
      <TextRouteContingut
        {...props}
        copiaLocal={PAGE_COPY}
        PeuEditorial={PeuEditorialIdioma}
        etiquetaPeu={etiquetaPeuEditorialIdioma}
      />
    );
  }
})));

function TextRoute({ pageKey }) {
  const { pageCopy, status } = useCoreContent();
  return (
    <Suspense fallback={<RouteFallback />}>
      <TextRouteAmbCopiaLocal pageKey={pageKey} pageCopy={pageCopy} status={status} />
    </Suspense>
  );
}

function TextRouteContingut({ pageKey, pageCopy, status, copiaLocal, PeuEditorial = null, etiquetaPeu = null }) {
  const t = useTraductorOpcional();
  // Fallback a les dades locals (PAGE_COPY) perquè la legalitat carregui de forma segura i ràpida
  // encara que Supabase estiga en fase de càrrega o sense xarxa.
  const page = pageCopy?.[pageKey] || copiaLocal?.[pageKey];

  if (!page) {
    if (status === 'loading') {
      return <RouteFallback />;
    }
    return <Navigate to={DEFAULT_SECTION_PATH} replace />;
  }
  /* Onada 10 (261010; decisió del Mestre del 261010) · El manifest de la IAIA
     (/anima des del Gauntlet 261016_1530, Bloc 3.6.3; abans /iaia) porta, dins del
     bloc blanc de l'H1, el botó «Anar al xat» cap al xat amb la IAIA MarIA
     (accioPrincipal de PageFrame, per TextSection). Es decidix amb la funció
     pura, mai amb l'element, com a PageDetailSection. La resta de pàgines de
     text passen null, que TextSection no fa arribar a la UniversalPage: les
     props de sempre, exactes.
     Onada 11 (261010; prompt 261010_1730, tasca 6, D4) · «Dalt i al final»,
     com «Obrir…» de /page/consola (PageDetailSection · accioAlFinal): el
     mateix botó es repetix després del cos, dins de div.sdp-pagina-accio,
     l'últim fill de l'article. Es decidix amb accioDeTextAlFinal, pura.
     Gauntlet 261016_1530 (Bloc 3.6.3) · «Comentar → En públic» del manifest,
     a /anima, continua al xat públic de '/iaia', el de la IAIA MarIA
     (objecteDeLaPaginaDeText, pura): /anima no té xat comú al contracte. La
     resta de pàgines passen null i TextSection no el fa arribar enlloc. */
  const accioPrincipal = accioDeLaPaginaDeText(pageKey) ? <AccioDeLaPaginaDeText pageKey={pageKey} /> : null;
  const objecte = objecteDeLaPaginaDeText(pageKey, page.title);
  /* Gauntlet 261017 (WP7b, P2) · Sense Suspense pròpia: la de TextRoute ja
     espera TextSection, i una de nova ací pintaria un altre element de càrrega
     en acabar d'arribar la còpia local. */
  return (
    <TextSection
      page={page}
      pageKey={pageKey}
      accioPrincipal={accioPrincipal}
      objecte={objecte}
      peuDePagina={PeuEditorial ? <PeuEditorial /> : null}
      etiquetaPeuDePagina={etiquetaPeu ? etiquetaPeu(t) : null}
    >
      {/* Transparència Radical: el comptador es mostra on s'explica la privacitat.
          Suspense propi perquè el tauler no torne a tapar el text mentre arriba.
          Onada R29 · R29-RUT-04 · I barrera pròpia: si el tros no arriba, el text es queda sense el tauler
          (o sense les cròniques) en lloc de desaparéixer darrere de l'avís de la ruta. */}
      {pageKey === 'legal' ? <BarreraDelTrosAccessori><Suspense fallback={null}><TaulerTelemetria /></Suspense></BarreraDelTrosAccessori> : null}
      {pageKey === 'versions' ? <BarreraDelTrosAccessori><Suspense fallback={null}><CroniquesFites261104 /></Suspense></BarreraDelTrosAccessori> : null}
      {accioDeTextAlFinal(pageKey) ? <AccioDeLaPaginaDeText pageKey={pageKey} lloc="baix" /> : null}
    </TextSection>
  );
}





export default function App({ config, targetNode }) {
  // Stabilize config to avoid re-rendering entire app when host sends new obj reference
  // eslint-disable-next-line react-hooks/exhaustive-deps
  const stableConfig = useMemo(() => config, [JSON.stringify(config)]);

  return (
    <StrictMode>
      <NotificationProvider targetNode={targetNode}>
        {/* Ordre del Mestre (261007) · «Comentaris = xat» · El xat privat amb
            Sóc de Poble (la via «En privat» de Comentar) es resol ací, UNA
            vegada per a tota l'app, no una per targeta (xatCorporatiu.js). */}
        <ProveidorXatSocDePoble>
          {/* R24 · xat_entrega (P1-4) · El total de no llegits, de XatProvider a la closca. */}
          <ProveidorNoLlegitsGlobalsXat>
            <AppShell mobileNav={<MobileNav />}>
              <AppContent config={stableConfig} targetNode={targetNode} />
            </AppShell>
          </ProveidorNoLlegitsGlobalsXat>
        </ProveidorXatSocDePoble>
      </NotificationProvider>
    </StrictMode>
  );
}

function AvisadorAjornat({ config, targetNode }) {
  const { avisadorClau } = useXat();
  const escolta = useCallback((avisa) => escoltaAvisador(avisadorClau, avisa), [avisadorClau]);
  const llig = useCallback(() => llegixAvisador(avisadorClau)?.actiu === true, [avisadorClau]);
  const actiu = useSyncExternalStore(escolta, llig);
  const enLinia = useEnLinia();
  /* Onada R29 · R29-RUT-02 · La barrera rep la config de l'amfitrió i la connexió, com la de la ruta: a
     socdepoble.org (ama del document) un tros que no arriba oferix «Recarrega l’aplicació» en lloc de
     «Torna a obrir el mòdul des de la pàgina que l’allotja». La clau la reinicia en canviar de compte, i
     resetKey és una etiqueta fixa: l'incident s'anota com a «avisador», mai amb la clau del compte. */
  return actiu ? (
    <RouteErrorBoundary key={avisadorClau} resetKey="avisador" externalConfig={config} enLinia={enLinia}>
      <Suspense fallback={null}>
        <AvisadorEnSessio key={avisadorClau} clau={avisadorClau} config={config} targetNode={targetNode} />
      </Suspense>
    </RouteErrorBoundary>
  ) : null;
}

function AppContent({ config, targetNode }) {
  // Els Providers ja gestionen l'actorKey internament. No els destruïm forçosament (F01).
  return (
    <CoreContentProvider config={config}>
      {/* Onada 11 (261010; tasca 2) · L'estil del poble (personalitzacio.estil)
          sobre la .sdp-root de la instància: dins del shadow root (targetNode)
          o al document. Sense estil desat no pinta ni toca res. */}
      <EstilDelPoble targetNode={targetNode} />
      {/* Fase D (261020, tasca 2) · La moderació (denunciar, bloquejar i les
          normes de convivència), una sola vegada i per damunt del Mur i del
          Xat: tots dos amaguen el que has bloquejat (ModeracioContext.jsx). */}
      <ProveidorModeracio config={config} Dialegs={DialegsModeracio}>
        <MurProvider config={config}>
          <NotesDataProvider config={config}>
            <NotesProvider>
              <XatProvider config={config}>
                {/* 261026 (prompt 261026_1615) · El menú «Compartir» del dispositiu
                    i el toc dels avisos del xat porten al Xat (només a l'App). */}
                <ReceptorCompartit />
                {/* R24 · G-client-5 · La insígnia de l'app, només si el Mas és l'amo del document. */}
                <ComptadorGlobalXat amaDelDocument={esAmaDelDocument(config)} />
                {/* P0-114 · El vigilant, només si el build porta L'Avisador. */}
                {import.meta.env.VITE_SDP_APP_AVISADOR !== '0' ? <AvisadorAjornat config={config} targetNode={targetNode} /> : null}
                <MultimediaProvider config={config}>
                  <AppDataLoader />
                </MultimediaProvider>
              </XatProvider>
            </NotesProvider>
          </NotesDataProvider>
        </MurProvider>
      </ProveidorModeracio>
    </CoreContentProvider>
  );
}

function AppDataLoader() {
  const core = useCoreContent();
  const location = useLocation();
  const { externalConfig } = useUIState();
  const enLinia = useEnLinia();
  /* T6 en remot (verificació del front «autoria», 261004) · L'id de servidor
     de l'entitat pilot es resol ací, una sola vegada per a tota l'app i per
     abast de backend (resolEntitatDelProjecte; en llavor, cap crida). Abans
     només el demanaven la targeta del Mur i el detall d'una publicació del
     MAS: qui entrava directament a /mercat, /mur/:id o /mercat/:id veia la
     boina del pilot portar a /empresa/<uuid> tota la sessió. Quan l'id
     arriba, este component torna a pintar les rutes i les boines que usen
     rutaDAutoria porten al perfil del pilot (Onada 8, 261009:
     /empresa/socdepoble; abans, /projecte). Al Mercat, rutaDePerfilPublicDAutor
     conserva el perfil públic de qui ven, també per a l'entitat pilot
     (Marató 2230, pla 2045). */
  useEntitatDelProjecte();

  // Eliminar el bloqueig global per a error o loading del Core permet a Sóc de Poble
  // mantindre l'accessibilitat a les seccions independents (Xat, Mur, Notes)
  // i delegar la degradació del contingut base a cada component afectat.
  /* Decisió 2 del Mestre (261007) · Una revalidació en segon pla que falla
     conserva el contingut en 'ready' i deixa l'error a banda
     (errorRevalidacio, useScopedResource.js): també és un contingut base
     degradat (pot ser ranci) i també ho diu la consola. */
  useEffect(() => {
    if (core.status === 'error') {
      console.warn("CoreContent degradat: l'aplicació arranca amb dades parcials o sense catàleg.", core.error);
    } else if (core.errorRevalidacio) {
      console.warn("CoreContent degradat: la revalidació en segon pla ha fallat; es conserva l'últim contingut bo.", core.errorRevalidacio);
    }
  }, [core.status, core.error, core.errorRevalidacio]);

  return (
    <>
      <RouteSEO />
      <RouteTelemetria />
      {/* FRO-04 · La barrera es reinicia sola en canviar de ruta: una secció
          que ha petat no segresta la navegació cap a les altres.
          Onada R29 · R29-RUT-03 · També en canviar només la consulta: de /control?fitxa=… a /control.
          (useLocation dona `search` sense «?»; la barrera anota la secció amb el tram d'abans del «?».) */}
      <RouteErrorBoundary resetKey={`${location.pathname}?${location.search}`} externalConfig={externalConfig} enLinia={enLinia}>
        <AppRoutes />
      </RouteErrorBoundary>
    </>
  );
}



/* Àlies històric del manifest (/ia): conserva la consulta dins del router de
   l’amfitrió. Gauntlet 261016_1530 (Bloc 3.6.3) · El manifest ja no és a
   /iaia, que ara és la fitxa de la IAIA MarIA: l'àlies porta a /anima. */
function RedireccioIaia() {
  const { search } = useLocation();
  const consulta = new URLSearchParams(search).toString();
  return <Navigate to={consulta ? `/anima?${consulta}` : '/anima'} replace />;
}

/* Ordre del Mestre (261021, prompt 261021_0015, tasca 7) · /realitat ja no és
   una pantalla solta: el Selector de Realitat viu al peu de /iaia, la pàgina
   única de la IAIA MarIA. Un enllaç vell hi porta, amb la seua consulta. */
function RedireccioRealitat() {
  const { search } = useLocation();
  const consulta = new URLSearchParams(search).toString();
  return <Navigate to={consulta ? `${RUTA_FITXA_IAIA}?${consulta}` : RUTA_FITXA_IAIA} replace />;
}

/* Onada 5 (ordre del Mestre, 261008) · Àlies «chat» → «xat»: un enllaç
   copiat amb la paraula anglesa (/chat, /chat/<fil>) aterra al Xat i
   conserva la consulta. useParams descodifica: el fil es torna a codificar. */
function RedireccioXat() {
  const { threadId } = useParams();
  const { search } = useLocation();
  const consulta = new URLSearchParams(search).toString();
  const desti = threadId ? `/xat/${encodeURIComponent(threadId)}` : '/xat';
  return <Navigate to={consulta ? `${desti}?${consulta}` : desti} replace />;
}

/* Gauntlet 261017 (M07, C07) · /multimedia/<id>, també amb barra final o amb
   un camí darrere (/multimedia/town-x/, /multimedia/town-x/y), que no casaven
   amb ':sectionId/:itemId' i acabaven a NotFoundPage. Porta on porta el detall
   (rutesMultimedia.js · destiDeMultimedia): town-<slug> a /pobles/<slug> i la
   resta a l'Arxiu amb el visor obert, amb replace i conservant la consulta i
   el fragment. Sense esperar el tros del detall. */
function RedireccioMultimedia() {
  const { itemId } = useParams();
  const { search, hash } = useLocation();
  return <Navigate to={destiDeMultimedia(itemId, search, hash ?? '') || '/multimedia'} replace />;
}

/* Decisió 2 del Mestre (261028; pla 261028_1526, P1-61 Fase 2) ·
   /wikidepoble/<id>, la forma de camí que envia Compartir d'un document de la
   Wiki i que el build prerenderitza amb el seu head (títol i imatge): porta a
   /wikidepoble?item=<id>, on viu el document, amb replace i conservant la
   resta de la consulta. El canonical continua sent ?item=. Un id que no
   valida (ID_DOCUMENT_WIKI, config/rutaSocial.js), a la Wiki sense document.
   Abans del comodí ':sectionId/:itemId', que en faria «Element no trobat». */
function RedireccioWikiDePoble() {
  const { itemId } = useParams();
  const { search } = useLocation();
  const consulta = new URLSearchParams(search);
  const id = idDeDocumentWiki(itemId);
  if (id) consulta.set('item', id);
  else consulta.delete('item');
  const resta = consulta.toString();
  return <Navigate to={resta ? `${RUTA_WIKI}?${resta}` : RUTA_WIKI} replace />;
}

/* T4 (ordre del Mestre, 260930) · Els àlies d'entrada (/login, /accedir,
   /entrar, /crear-compte) porten a /registre amb el mode que obrin i
   conserven la consulta rebuda. El ?tornar només passa si és intern i no
   torna a l'entrada (tornadaSegura, dins de rutaDEntrada); un ?mode rebut no
   mana sobre el de l'àlies. La ubicació és la del router propi, també en
   memòria (incrustació).
   Encàrrec 261018_1220 (Tasca 2) · /registra, el nom amb què el pla i el prompt
   de la IAIA MarIA citen l'entrada, ja no cau a la pàgina 404: és un àlies
   sense mode propi, i per això hi passa el ?mode rebut (sense, Crear compte,
   com /registre). */
function RedireccioDEntrada({ mode }) {
  const { search } = useLocation();
  const rebuda = new URLSearchParams(search);
  const desti = rutaDEntrada({ mode: mode === undefined ? rebuda.get('mode') : mode, tornar: rebuda.get('tornar') });
  rebuda.delete('mode');
  rebuda.delete('tornar');
  const resta = rebuda.toString();
  const to = resta ? `${desti}${desti.includes('?') ? '&' : '?'}${resta}` : desti;
  return <Navigate to={to} replace />;
}

/* Public section names share one implementation and preserve reload state. */
function RedireccioCanonica({ to }) {
  const { search, hash } = useLocation();
  return <Navigate to={`${to}${search ? `?${search}` : ''}${hash || ''}`} replace />;
}

function AppRoutes() {
  const { agents = [] } = useCoreContent();
  return (
    <Suspense fallback={<RouteFallback />}>
      <Routes>
        <Route path="/" element={<Navigate to={`${DEFAULT_SECTION_PATH}`} replace />} />
        <Route path="/esdeveniments" element={<RedireccioCanonica to="/calendari" />} />
        {/* v1.2.28 · C4 · IDEA-412 · Una sola pàgina mestra dels actes: les adreces antigues de l'Agenda i dels
            Events porten a /calendari amb replace (mai la 404). El detall /events/:id continua pel comodí. */}
        <Route path="/agenda" element={<RedireccioCanonica to="/calendari" />} />
        <Route path="/events" element={<RedireccioCanonica to="/calendari" />} />
        <Route path="/panell" element={<RedireccioCanonica to="/control" />} />
        
        {/* Rutes globals i administratives */}
        <Route path="/admin/*" element={<RequireAuth rol="superadmin"><AdminSection /></RequireAuth>} />
        {/* Tauler a /consola i una pàgina per ruta (/consola/calendari…). El
            comodí manté muntat el mateix element: les dades es lligen una vegada.
            Ordre del Mestre (30-10-2026, prompt 2208, T2.2) · Lectura pública en
            qualsevol entorn, sense compte ni rol: cap RequireAuth ni guarda. La
            Consola no parla amb Supabase. Fora de DEV llig només la instantània
            sanejada que publica el build web a /__iaia/*.json, i en un paquet sense
            ella no demana res (fontsConsola.js; decisió del Mestre, 31-10-2026).
            Derogats la barrera de superadmin i guardaConsola.js. */}
        <Route path="/consola/*" element={<ConsolaSection />} />
        <Route path="/cerca" element={<SearchSection />} />
        <Route path="/login" element={<RedireccioDEntrada mode="entrar" />} />
        <Route path="/accedir" element={<RedireccioDEntrada mode="entrar" />} />
        <Route path="/entrar" element={<RedireccioDEntrada mode="entrar" />} />
        <Route path="/registre" element={<OnboardingSection />} />
        <Route path="/crear-compte" element={<RedireccioDEntrada mode="crear" />} />
        <Route path="/registra" element={<RedireccioDEntrada />} />
        
        <Route path="/control" element={<ControlSection />} />
        <Route path="/utilitats" element={<ControlSection />} />
        <Route path="/connectar" element={<ConnectarSection agents={agents} />} />
        {/* P0-114 · Amb VITE_SDP_APP_AVISADOR=0, /page/avisador cau a /page/:slug (la 404 de sempre). */}
        {import.meta.env.VITE_SDP_APP_AVISADOR !== '0' ? <Route path="/page/avisador" element={<AvisadorPage />} /> : null}
        {import.meta.env.VITE_SDP_APP_AVISADOR !== '0' ? <Route path="/app/avisador" element={<RedireccioCanonica to="/page/avisador" />} /> : null}
        <Route path="/gestoria" element={<RedireccioCanonica to="/app/gestoria/facturacio" />} />
        <Route path="/page/:slug/:itemSlug" element={<PageDetailSection />} />
        <Route path="/page/:slug" element={<PageDetailSection />} />
        <Route path="/cada-cosa-al-seu-lloc" element={<JocCadaCosaAlSeuLlocPage />} />
        <Route path="/joc-taxonomia" element={<RedireccioCanonica to="/cada-cosa-al-seu-lloc" />} />
        <Route path="/plugin/:id" element={<PluginPage />} />
        <Route path="/legal" element={<TextRoute pageKey="legal" />} />
        <Route path="/versions" element={<TextRoute pageKey="versions" />} />
        <Route path="/traduccions" element={<TranslationsSection />} />
        <Route path="/realitat" element={<RedireccioRealitat />} />
        {/* Plataforma d'Apps Enxufables (261002) · /app (portal) i /app/<id>/* (cada app). */}
        <Route path="/app/*" element={<RutaApps />} />

        {/* Rutes principals (ActorRoutes) gestiona totes les demés rutes /xat, /mur, /perfil, etc. */}
        <Route path="/*" element={<ActorRoutes agents={agents} />} />
      </Routes>
    </Suspense>
  );
}

function ActorRoutes({ agents }) {
  /* La resta de rutes de l'app, sota el comodí final d'AppRoutes. Auditoria
     261007 (B) · «/» i «/control» els resol AppRoutes abans del comodí (el
     Routes propi es queda amb el primer fill que casa): les seues còpies d'ací
     no s'assolien mai i s'han llevat. */
  return (
    <Routes>
      <Route path="xat" element={<XatSection />} />
      <Route path="control-xat" element={<XatControlSection />} />
      <Route path="xat/:threadId" element={<XatSection />} />
      {/* Àlies chat → xat (Onada 5): abans del comodí ':sectionId/:itemId',
          que faria de /chat/<fil> un «Element no trobat». */}
      <Route path="chat" element={<RedireccioXat />} />
      <Route path="chat/:threadId" element={<RedireccioXat />} />
      <Route path="mur" element={<MurSection />} />
      <Route path="mercat" element={<MercatSection />} />
      {/* IDEA-61 i AH-04 · Les cinc seccions verticals, cadascuna
          amb identitat pròpia per al tractor de rutes (W7). */}
      <Route path="mapa" element={<SeccioVertical ambit="mapa" />} />
      <Route path="vehicle" element={<SeccioVertical ambit="vehicle" />} />
      <Route path="animalets" element={<SeccioVertical ambit="animalets" />} />
      <Route path="treball" element={<SeccioVertical ambit="treball" />} />
      <Route path="habitatge" element={<SeccioVertical ambit="habitatge" />} />
      <Route path="calendari" element={<CalendariSection />} />
      <Route path="multimedia" element={<MultimediaSection />} />
      {/* Gauntlet 261017 (M07) · Abans del comodí ':sectionId/:itemId'. */}
      <Route path="multimedia/:itemId/*" element={<RedireccioMultimedia />} />
      <Route path="pobles" element={<PoblesSection />} />
      <Route path="comarca/:slug" element={<PaginaComarca />} />
      <Route path="categoria/:slug" element={<PaginaEditorialEtiqueta tipusRuta="categoria" />} />
      <Route path="etiqueta/:slug" element={<PaginaEditorialEtiqueta tipusRuta="etiqueta" />} />
      <Route path="poblacio" element={<PoblacioSection />} />
      <Route path="notes" element={<NotesSection />} />
      <Route path="dispositius" element={<DevicesSection />} />
      {/* Sense sessió, els formularis del perfil fallarien en desar: a /registre i tornar. */}
      <Route path="el-meu-perfil" element={<RequireAuth><PerfilShell /></RequireAuth>} />
      <Route path="perfil" element={<ProfileSection agents={agents} />} />
      {/* Lògica d'Usuari (T4): el perfil públic de persones, entitats, grups i
          agents IA. El prefix orienta; l'identificador (id o slug) mana. */}
      <Route path="perfil/:agentId" element={<PerfilPublicSection agents={agents} />} />
      <Route path="gent/:agentId" element={<PerfilPublicSection agents={agents} />} />
      <Route path="empresa/:agentId" element={<PerfilPublicSection agents={agents} />} />
      {/* consola-p016-02 (T7a, 261104; UI23-01, pla 261103_1412) · Les connexions
          públiques d'una entitat emeten /entitats/<id> (rutaDeConnexio,
          Seguidors, filaConnexions, localPerfils i la migració 2611032100):
          àlies de /empresa/:agentId, abans del comodí ':sectionId/:itemId',
          que en feia un «Element no trobat». Els emissors no canvien; la
          canònica continua eixint de rutaCanonicaDePerfil. */}
      <Route path="entitats/:agentId" element={<PerfilPublicSection agents={agents} />} />
      <Route path="ajuntament/:agentId" element={<PerfilPublicSection agents={agents} />} />
      <Route path="grup/:agentId" element={<PerfilPublicSection agents={agents} />} />
      {/* Gauntlet 261016 (Bloc 3.5.1; ordre del Mestre) · Les tres rutes
          canòniques netes de les identitats del Mestre (/javillinares,
          /socdepoble i /rentonar, RUTES_CANONIQUES de config/navigation.js):
          la mateixa fitxa pública de sempre, pel slug declarat de cadascuna,
          abans del comodí. Abans acabaven a NotFoundPage. */}
      {Object.entries(RUTES_CANONIQUES).map(([clau, ruta]) => (
        <Route key={clau} path={ruta.slice(1)} element={<PerfilPublicSection agents={agents} id={clau} />} />
      ))}

      <Route path="projecte" element={<TextRoute pageKey="projecte" />} />
      <Route path="wikidepoble" element={<RutaWikiDePoble />} />
      {/* Decisió 2 del Mestre (261028) · La forma de camí d'un document: a ?item=. */}
      <Route path="wikidepoble/:itemId" element={<RedireccioWikiDePoble />} />
      <Route path="skills" element={<Navigate to="../wikidepoble" replace />} />
      {/* P0-09 (ordre del Mestre, 261020) · /wiki, l'adreça curta que enllaça la pàgina «anima»: porta a la Wiki de Poble com /skills. */}
      <Route path="wiki" element={<Navigate to="../wikidepoble" replace />} />
      <Route path="constitucio" element={<TextRoute pageKey="constitucio" />} />
      <Route path="disseny" element={<DesignSection />} />
      <Route path="roadmap" element={<TextRoute pageKey="roadmap" />} />
      {/* Gauntlet 261016_1530 (Bloc 3.6.3; relleu F64 i F65) · El manifest
          «L'Ànima de la IAIA» és a /anima, una pàgina de text com /projecte.
          /iaia és la fitxa pública de la IAIA MarIA (RUTA_FITXA_IAIA,
          config/navigation.js), la mateixa que /perfil/<id>, pel seu id del
          paquet: cap component nou. /ia, l'àlies històric del manifest, porta
          a /anima. */}
      <Route path="anima" element={<TextRoute pageKey="anima" />} />
      <Route path={RUTA_FITXA_IAIA.slice(1)} element={<PerfilPublicSection agents={agents} id={IAIA_ID} />} />
      <Route path="ia" element={<RedireccioIaia />} />
      {/* T8 (ordre del Mestre, 261001) · On porta la franja de l'amfitrió: què
          és un node. Pàgina de text fora de la barra lateral i del Mur. */}
      <Route path="fedivers" element={<TextRoute pageKey="fedivers" />} />
      {/* Ordre del Mestre (261026_2126; prompt 261026_2130, tasca 1) ·
          /descarregues, l'adreça curta de «Descàrregues i Aplicacions» (la
          porta el botó «Descarrega l'App» de l'accés al Xat): una redirecció
          a la ruta de la seua entrada de SYSTEM_PAGES, /page/descarregues
          (PageDetailSection), com /wiki porta a la Wiki. Cap component nou. */}
      <Route path="descarregues" element={<Navigate to="/page/descarregues" replace />} />
      {/* Ordre del Mestre (30-10-2026; candidatura NLnet NGI Fediversity,
          expedient 2026-08-1a6) · /fediversity, l'adreça curta de la
          candidatura: una redirecció a la ruta de la seua entrada de
          SYSTEM_PAGES, /page/fediversity (PageDetailSection), com
          /descarregues. Cap component nou. */}
      <Route path="fediversity" element={<Navigate to="/page/fediversity" replace />} />
      {/* Onada R14 · /receptes, l'adreça curta del receptari «Què dinem?»: una redirecció a /page/receptes
          (PageDetailSection), com /descarregues. Cada recepta, /receptes/:slug, va pel comodí de davall
          (ItemDetailSection, tros diferit). Cap component nou. */}
      <Route path="receptes" element={<Navigate to="/page/receptes" replace />} />
      {/* v1.2.30 · P0 de la captura del Mestre (02-12-2026, 00:09): Google indexa /media, l'adreça del lloc
          anterior, i donava «Ací no hi ha res». Firebase hi respon amb un 301 a /multimedia (firebase.json); esta
          ruta fa el mateix dins de l'app (natiu, connector WordPress, navegació interna). Cap component nou. */}
      <Route path="media" element={<Navigate to="/multimedia" replace />} />

      <Route path=":sectionId/:itemId" element={<ItemDetailSection />} />
      <Route path="*" element={<NotFoundPage />} />
    </Routes>
  );
}

const MobileNav = memo(function MobileNav() {
  const { language, llenguaDelText = language } = useUIState();
  const { t } = useUIActions();
  const navigate = useNavigate();
  /* v1.2.29 · IDEA-396 + IDEA-397 · Les quatre caselles són les quatre primeres principals del mode actiu del menú,
     les mateixes de CONTROL (el mateix magatzem, app/menuControlActiu.js). */
  const { davant, darrere } = particioBarraMobil(useSeccionsDelMenuActiu(RESERVA_DEL_MENU)[0]);

  const enllacMobil = (section) => {
    const Icon = section.icon;
    const labels = section.kind === 'gestoria'
      ? { label: section.label, shortLabel: section.shortLabel }
      : getSectionLabels(section.id, llenguaDelText);
    const pinta = (nomAccessible, insignia) => (
      <NavLink key={section.id} to={section.path} matchPaths={section.subrutes} transicio className="nav-item" aria-label={nomAccessible}>
        <Icon className="nav-item__icon" strokeWidth={2.1} aria-hidden="true" focusable="false" />
        <span className="nav-item__text">
          <strong>{labels.shortLabel}</strong>
        </span>
        {insignia}
      </NavLink>
    );
    return section.id === 'xat'
      ? <AmbNoLlegitsDelXat key={section.id} etiqueta={labels.label} t={t}>{pinta}</AmbNoLlegitsDelXat>
      : pinta(labels.label, null);
  };

  // PS-01 (B7) · La fosa la fa el router (transicioDeVista.js).
  const vesAlPanell = () => navigate('/control', { transicio: true });

  return (
    <nav className="mobile-nav" aria-label={tradueix(t, NOMS_CLOSCA.navegacioMobil)}>
      {davant.map((section) => enllacMobil(section))}
      <button type="button" className="mobile-nav__cta" onClick={vesAlPanell} aria-label={t('nav.panel', 'Panell de Control')}>
        <Settings strokeWidth={2.1} />
      </button>
      {darrere.map((section) => enllacMobil(section))}
    </nav>
  );
});
