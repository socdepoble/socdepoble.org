import { creaEmissorRebutsEntrega } from '../../data/rebutsEntregaXat.js';
/**
 * XatContext.jsx — L'estat del xat (F0: Fonament).
 *
 * QUÈ FA I QUÈ NO
 * ───────────────
 *   · La identitat del xat és `getCurrentUser().id` (via SessionContext), no
 *     l'`actorId` d'IdentitatContext: a les rutes /e/:slug/* eixe valor és un
 *     SLUG i marcaria tots els missatges com a 'other'.
 *   · No formata cap hora: `ultimAl` i `creatAl` ixen en ISO i la interfície
 *     els formata amb el `locale` de `useUIState()` (XAT-P11).
 *   · No coneix el mode seed: si no hi ha Supabase, l'adaptador de dades ja
 *     delega a un magatzem local. Ací no queda cap identificador fictici.
 *
 * PER QUÈ AÇÒ MAI TORNA status:'error'
 * ────────────────────────────────────
 * Un mòdul no pot tombar la casa: l'error del xat es queda dins del xat, a
 * `avis`. Amb l'esquema del xat sense aplicar, `loadFils` llança i el Mur, el
 * Mercat i les Notes han de continuar en peu.
 *
 * ENVIAMENT FIABLE (ARQ-A02, ARQ-H02, ARQ-H03)
 * ────────────────────────────────────────────
 * Cada missatge naix amb un UUID generat ací i es pinta `pendent` ABANS de la
 * xarxa (llei L4 de tractor-persistencia). El servidor l'accepta una sola
 * vegada per `id`: un reintent no duplica res. Si l'error és retriable es
 * reintenta sol tres vegades (1 s, 2 s, 4 s més component aleatori); si no, o
 * si s'esgoten, la bombolla passa a `error` i es queda fins que la persona la
 * reintenta o la descarta (XAT-B25). `sendChatMessage` només llança un
 * AbortError, i només quan la persona no accepta les normes de convivència
 * (Fase D, 261020, tasca 2: la porta d'abans del primer missatge, vegeu
 * «Moderació» més avall); qui l'envia torna a posar el text al camp.
 * Gauntlet 261025_0545 · Els enviaments d'un mateix fil ixen d'un en un i en
 * l'ordre en què s'escriuen (encuaEnviament), i sense xarxa (navigator.onLine
 * fals) una fallada de xarxa no gasta reintents: la bombolla es queda
 * `pendent` fins que torna la xarxa o la pàgina, amb el mateix id (XC-03).
 * Gauntlet 261025_0545 (D2) · Eixa espera és per a la conversa que la persona
 * té davant. Qui envia per programa i espera cada enviament (Connectar)
 * passa `{ esperaLaXarxa: false }`: els reintents de sempre i una resposta
 * acotada, i si el fil ja té una bombolla que espera la xarxa, la seua queda
 * en error sense eixir (ni passa davant ni s'hi queda).
 *
 * MODERACIÓ (Fase D, 261020, tasca 2; pla 261020_1300)
 * ────────────────────────────────────────────────────
 * Amb ProveidorModeracio (App.jsx) per damunt, el que has bloquejat s'amaga
 * a la font: els missatges d'una persona bloquejada arriben anotats
 * (`bloquejat: true`, sense text ni metadades) a getThreadMessages i a
 * chatMessages, la vista prèvia del fil s'amaga (`ultimAmagat`), cap avís no
 * en salta, i els directes amb ella no compten als no llegits ni als
 * contactes freqüents. Les dades crues (missatgesPerFil, fils, cursors) no
 * es toquen: la lectura, les marques i el seq continuen. Els missatges
 * signats per una entitat no s'anoten mai (config/moderacio.js). L'únic
 * `sendChatMessage` que s'exposa passa per la porta de les normes
 * (asseguraNormes); el relleu intern (accionsRef) continua cru.
 * Integració 261024 (Codex C-02) · Si el servidor rebutja igualment un
 * missatge o un adjunt per les normes (SDP-MOD-428), la porta es torna a obrir
 * (asseguraNormes({ rebutjades: true })) i, si les accepta, s'envia de nou
 * UNA sola vegada amb el mateix id; mai en bucle. El xat públic de /iaia ja
 * passa per la porta; el privat amb la IAIA, no.
 *
 * TEMPS REAL I SONDEIG (ARQ-A06, ARQ-F03)
 * ───────────────────────────────────────
 * El canal només avisa («hi ha nous a partir del seq X»); els missatges es
 * demanen sempre a l'adaptador amb `despresDeSeq`. El sondeig és la xarxa de
 * seguretat: la llista cada MS_LLISTA; el fil obert cada MS_FIL sense canal i
 * cada MS_FIL_AMB_CANAL amb canal viu. S'atura amb la pestanya amagada i es
 * desperta en tornar (`visibilitychange`) o en tornar la xarxa (`online`).
 *
 * XARXA RURAL INTERMITENT (auditoria 261008, B04 i B09)
 * ─────────────────────────────────────────────────────
 *   · Un sondeig fallit no buida una llista que ja s'havia carregat bé:
 *     `llistaFresca` passa a false i `avisLlista` porta l'avís no bloquejant.
 *     Només la primera càrrega fallida, o l'esquema sense aplicar, la buiden i
 *     posen `avis`. El tic següent arriba als 2, 5, 10 o 30 s (60 s de sostre),
 *     també després d'una càrrega inicial fallida o d'una altra crida que
 *     falla (revisió 261008), i també si obrir una conversa torna a armar el
 *     sondeig enmig de l'espera.
 *   · L'historial cap arrere compta les fallades seguides per fil i les
 *     exposa amb `esperaAntics(filId)`: Conversa no el torna a demanar sol
 *     dins de l'espera, ni després de la tercera fallada o d'un error no
 *     reintentable (només el botó o la xarxa que torna, `online`).
 *   · Gauntlet 261025_0545 (XC-13) · Una lectura o una marca fallida d'un fil
 *     no posa `avis` (no tapa la llista): és `avisFil(filId)`, i se'n va amb
 *     la lectura bona següent del fil. Una sola lectura en vol per fil
 *     (XC-01), i posar-se al dia buida el forat en una crida (XC-02).
 *
 * LECTURA (XAT-C08)
 * ─────────────────
 * Obrir una conversa NO la marca llegida. La interfície crida `marcaVist(filId,
 * seq)` quan una bombolla entra en pantalla amb la pestanya visible; ací
 * s'agrupa (una escriptura cada MS_MARQUES per conversa, mai cap arrere) i els
 * no llegits baixen en local abans que el servidor confirme. `marcaLlegides`
 * fa el mateix per a diverses converses alhora («Seleccionar xats»).
 *
 * XAT DE PÀGINA I COMUNITATS (T63.2 i T67, contracte del Xat §3)
 * ──────────────────────────────────────────────────────────────
 * `obriFilDePagina(objecte)` torna l'id del fil comú d'una Pàgina Universal
 * (el grup, o el General de la comunitat), null si el subjecte no en té, o
 * rebutja amb `codi: 'sense-capacitat'` si el backend no té 'xatDePagina'. En
 * remot el servidor no et fa participant fins que hi escrius: eixos fils es
 * queden com a VISITANTS (`participant: false`) dins de `chatThreads`, es
 * lligen amb `visitant` i el primer enviament hi entra; mai no s'hi envia cap
 * marca de lectura. `comunitats` i `contactesFrequents` són derivats purs
 * (missatges.js).
 *
 * QUI SOC (onada 3)
 * ─────────────────
 * `joId` (qui és «jo» al xat: la cerca no el troba, «Nova conversa» el pinta
 * amb «(Tu)»), `joNom` (el nom de la PERSONA, no el de l'entitat amb què
 * actua) i `senseSessio` (remot sense sessió, ja comprovada: mai mentre la
 * sessió es comprova). Cap valor d'un altre scope: van amb `visible`.
 *   R21 (carril f2) · `xatPropi` ('disponible' | 'per-confirmar' | 'no' |
 *   null) diu si el backend obri el xat propi «<Nom> (Tu)»: «Nova conversa»
 *   i la fila de Javi només el prometen amb 'disponible' (vegeu el bloc del
 *   xat propi, després de `fils`).
 *   Pla 261014_1450 (front C) · `joId`, `joNom` i `joAvatar` CONTINUEN sent
 *   la persona, també quan la barra negra actua com una entitat: el servidor
 *   desa usuari_id = auth.uid() (xat_envia, migració 2610081543) i
 *   missatges.js decidix el costat de cada bombolla amb `joId`. Posar-hi
 *   l'entitat passaria tots els missatges propis a 'other'. `entitatActiva`
 *   ({ id, nom, avatar } o null) és l'entitat amb què actua a la barra negra,
 *   el MATEIX `actor` d'IdentitatContext que pinta BotoIdentitatActiva, i
 *   només es presenta: el peu del rail en pinta el logo i el compositor diu
 *   qui signa. No canvia `joId` ni qui signa: ho decidix el servidor per fil
 *   (xat_participants.com_org_id → fil.comEntitat).
 *
 * DOS ÀMBITS (revisió adversarial 260930, troballes de l'entrada del poble i
 * dels esborranys)
 * ─────────────────────────────────────────────────────────────────────────
 * `scopeKey` porta `generacio`, que puja a CADA renovació del JWT (cada hora,
 * aprox.). El que la persona ha fet o ha escrit no caduca amb el testimoni:
 *   · `ambitEstable` (backend + persona + actor, sense generació) és la clau
 *     dels esborranys: canviar de persona o d'actor la canvia; renovar, no;
 *   · l'entrada automàtica (`consumixEntrada`) penja de backend + persona;
 * i, quan canvia la persona (eixir o entrar), s'obliden tots dos.
 *
 * LA CONVERSA SOBREVIU A LA RENOVACIÓ (Decisió 1 del Mestre, 261007)
 * ──────────────────────────────────────────────────────────────────
 * «Bombolles del xat: S'HAN DE CONSERVAR. La desaparició de l'historial del
 * xat cada hora en renovar-se la sessió destrossa l'experiència. L'estat local
 * ha de mantenir la continuïtat de la conversa malgrat la renovació del token
 * (JWT).» Abans, `scopeKey` era també la clau de les DADES i cada renovació ho
 * purgava tot: la bombolla en error amb el text que ja no era enlloc, l'historial
 * carregat, el fil obert i, amb XatWorkspace tornat a muntar, la cita a mitges i
 * la posició de lectura. Ara hi ha dos claus separades:
 *   · la de les DADES i l'aïllament (ARQ-H01) és `ambitEstable`: fils,
 *     missatges carregats, cursors, paginació, bombolles pròpies, visitants,
 *     marques i `filActiu`. Quan canvia (persona, actor o backend) es purga tot,
 *     com sempre, i res de l'àmbit anterior no es veu ni un sol render.
 *     v1.2.29 · Gauntlet r30 (X1) · Les bombolles pròpies sense confirmar de la
 *     MATEIXA persona es guarden en memòria (bombollesEnReposRef) i només tornen,
 *     en error i amb el mateix id, quan torna el MATEIX àmbit (com els
 *     esborranys); cap altre actor no les veu ni les reintenta.
 *     v1.2.29 · Costura final (X1, Mestre 261130_1257) · Aprovat amb els seus
 *     efectes: tornen amb «No s'ha enviat» i, mentre n'hi ha en repòs,
 *     'xat.enviaments.repos' veta l'actualització web;
 *   · la de l'OPERACIÓ és `token` (scopeKey, amb `generacio`, i la config): cada
 *     petició captura el testimoni vigent. Una renovació avorta les operacions
 *     en vol i en llança de noves amb el testimoni nou (la llista, el fil obert
 *     per seq, l'historial cap arrere i el canal de temps real) sense buidar res.
 *     Els enviaments en vol passen a `error` (interromEnviaments) i es reintenten
 *     amb el MATEIX id; les obertures d'un sol tret (creaFil, obriFilDePagina) i
 *     les marques de lectura es tornen a fer soles amb l'operació nova, perquè
 *     qui les espera (XatSection ja no es torna a muntar) no reba un null fals.
 *   · Una config nova del MATEIX backend (backendScope igual) és, per a les
 *     dades, el mateix que una renovació: el mateix origen, la mateixa persona.
 *   · Relleu 261007 · sendChatMessage, creaFil i obriFilDePagina guardades
 *     d'abans d'una renovació i cridades després (un bucle en sèrie) passen
 *     per la versió vigent (accioVigent); d'un altre àmbit continuen tornant
 *     el [] o el null.
 *   · Relleu 261007 (revisió de seguretat de la Decisió 1, problema 2) · Una
 *     sessió anterior de la MATEIXA persona (eixir i tornar a entrar), o
 *     l'anada i tornada d'actor, només talla el llinatge si React ha arribat a
 *     PINTAR l'estat intermedi (sense sessió, o amb l'altre actor): la
 *     renovació es decidix comparant l'àmbit amb el de l'operació anterior, i
 *     la protecció és sobre el que React ha confirmat, no estructural. Hui es
 *     complix perquè sessionService notifica primer `usuari: null` (en eixir
 *     a la mateixa pestanya, esborraSessio → sincronitza; entre pestanyes,
 *     reconciliaAmbRegistre → sincronitza o recuperaSessio) i la sessió nova
 *     arriba després d'una volta de xarxa. Si mai arribaren A i A amb
 *     `generacio`+1 en una sola notificació, es tractaria com una renovació
 *     (la mateixa persona: cap fuita entre identitats).
 *   · Relleu 261007 (revisió de la correcció de seguretat, problema 1) · L'època
 *     de sessió ja existix: entradaSessio() i capturaSessio() (identitat.js),
 *     que una renovació no mou i eixir o tornar a entrar sí; la usen
 *     PerfilContext i NotesDataContext. No s'usa ací perquè, en mode
 *     incrustat, identitat.js compta cada reinjecció de l'amfitrió com una
 *     entrada nova, també la del mateix `sub` (vegeu el pendent de
 *     NotesDataContext): el xat purgaria la conversa a cada reinjecció, contra
 *     la Decisió 1. Per a la garantia estructural cal, primer, arreglar eixa
 *     reinjecció a identitat.js; després n'hi ha prou que `renovacio` exigisca
 *     també la mateixa entrada. Fora de l'abast d'este fitxer: pendent.
 */
import { Suspense, lazy, useCallback, useContext, useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
/* P1-71 (Gauntlet 261029) · L'objecte de context viu a objectesDeContext.js,
   que no importa res del projecte; ací es reexporta amb el mateix nom. */
import { XatContext } from './objectesDeContext.js';
import {
  loadFils,
  loadMissatges,
  enviaMissatge,
  marcaLlegit,
  creaFilDirecte,
  loadPerfilPublic,
  carregaMembres,
  subscribeToXat,
  unsubscribeFromXat,
  obriFilDePagina as obriFilDePaginaAlBackend,
  silenciaFil as silenciaFilAlPort,
  teCapacitat
} from '../../data/backendPort.js';
import { DURADES_SILENCI, finsAlDelSilenci, subjecteDeXat } from '../../data/contracte.js';
/* B8C-5 (marató 261101_2143) · El silenci de la conversa: les regles pures i el silenci en memòria. */
import { aplicaSilencisLocals, estatSilenciLocal, potSilenciar, properaCaducitat } from './silenciXat.js';
/* R22 · T1 · L'arxiu de la conversa: regles pures i arxiu en memòria per sessió (D-B8C-4). */
import { aplicaArxivatsLocals, estatArxivatLocal, potArxivar } from './arxivaXat.js';
import {
  ID_FIL_DE_MOSTRA_DE_JAVI, ambXatsPerDefecte, esIdPerDefecte, esLaPersonaDeContacte, esXatDeLaIAIA, esXatPublicDePaginaIAIA,
  filDeMostraDeJavi, missatgesDeMostraDeJavi, senseLaIAIA
} from '../../data/xatsPerDefecte.js';
/* R21 (carril f2) · El codi de l'avís honest del xat propi que el backend no obri. */
import { CODI_XAT_PROPI_NO } from './errorsXat.js';
/* P1-70 (261029) · Qui mira és Javi (el compte acreditat, mai pel nom) i on porta la seua fila en cada mode. */
import { esComptePersonaPilot } from '../../data/identitatsSeed.js';
import { idRemotDeJavi, rutaDelXatDeJavi } from './useObriXatPerDefecte.js';
import useNivellIaia from '../realitat/useNivellIaia.js';
import { useSession } from '../../app/contexts/SessionContext';
import { useIdentitatOReserva } from '../../app/contexts/useIdentitatOReserva.js';
import { esIdentitatDeLectura } from '../../app/contexts/identitatDeReserva.js';
import { useCoreContent } from '../../app/contexts/CoreContentContext';
import { filsAmbLaGentDelPoble } from '../pobles/xatDelPoble.js';
import { normalizeBackendConfig, backendScope } from '../../config/backendConfig.js';
import { E2EE_ACTIU_PER_DEFECTE } from '../../config/xifratXat.js';
import useXifratXat, { useOblitXat } from './useXifratXat.js';
const AvisOblitXat = E2EE_ACTIU_PER_DEFECTE ? lazy(() => import('./components/AvisOblitXat.jsx')) : null;
/* Gauntlet 261017 (WP7b, P2) · De la font, identitat.js: appSeed.js només el
   reexporta, i importar-lo d'allà arrossegava la llavor sencera (PAGE_COPY
   inclosa) al tros d'entrada. La mateixa funció, el mateix valor. */
import { capturaSessio, getDefaultUserId, sessioRecuperable } from '../../data/identitat.js';
/* v1.2.8 · Només la projecció pura és estàtica; el motor d'accions i serveiXat.js es carreguen en diferit
   (pes de l'arrencada estàtica del connector de WordPress). */
import { projectaAccionsMissatges } from '../../data/xat/projeccioAccionsMissatges.js';
import {
  aplicaEsborratsLocals,
  llegixEsborratsSessioLocal,
  netejaEsborratsSessioLocalExcepte,
  previesSenseEsborratsNiAmagats
} from './eliminaPerATothomPrevia.js';
import { useLocation } from '../../app/contexts/RouterContext';
import { useUIActions } from '../../app/contexts/UIContext';
import { useToast } from '../../components/universal/NotificationContext.jsx';
import {
  LIMIT_PAGINA,
  MAX_REINTENTS,
  actualitzaFilAmbMissatge,
  actualitzaPendent,
  afigPendent,
  agrupaComunitats,
  aplicaMarcaLocal,
  cursorsAltresMonotons,
  combinaMissatges,
  contactesFrequents as calculaContactesFrequents,
  creaAgrupadorMarques,
  esSilenciat,
  esTextBuitOSolsMarques,
  filsEquivalents,
  filsPerEntregar,
  fusionaPerSeq,
  generaId,
  interromEnviaments,
  mapejaFil,
  mapejaMissatge,
  retiraConfirmats,
  retiraPendent,
  seqMaxim,
  seqMinim,
  sumaNoLlegits,
  trobaPendent
} from './missatges.js';
import { buidaEsborranys } from './esborranys.js';
import { marcaEstatPendent, netejaEstatPendent } from '../../pwa/estatsPendents.js';
import { canviaSessioCompartit, reiniciaDestiCompartit } from '../../config/compartirNatiu.js';
import { buidaRecents } from './recentsEmoticones.js';
import { recordaRutaForaDelXat } from './rutaForaDelXat.js';
import { recordaOrigenDelXat } from './origenDelXat.js';
import { clauDia } from './temps.js';
import {
  avisaNatiu, avisosNatiusActius, avisosNatiusDisponibles, idDAvis, netejaAvisosNatius, refrescaPermisAvisos
} from '../../config/avisosNatius.js';
import { instantaniaAvisosPush, capturaLecturaAvisosPush, confirmaZeroAvisosPush } from '../../config/avisosPushXat.js';
const pushNatiuPortaElsAvisos = () => {
  const estat = instantaniaAvisosPush();
  return estat.tipus === 'natiu' && estat.motiu === null;
};
import { useModeracio } from '../../components/PedraSeca/hooks/moderacioDePoble.js';
import { anotaFilsBloquejats, anotaMissatgesBloquejats, senseDirectesBloquejats } from '../../config/moderacio.js';
import { CODI_NORMES_SERVIDOR, esBackendInabastable, esRebuigDeNormes } from '../../data/errorsBackend.js';
/* Dieta d'arrencada (v1.2.27) · El parell [clau, reserva] de
   section.moderacio.normes.calAcceptar, el mateix de TEXTOS_MODERACIO.calAcceptar
   (visibilitatNota.test.js els iguala): importar textosModeracio.js per un sol
   text arrossegava tots els textos de la moderació al tros d'entrada, i els
   seus altres consumidors ja són diferits. */
import { PARELL_MOTIU_NORMES } from '../notes/visibilitatNotaCore.js';
import { tradueix } from '../../components/PedraSeca/hooks/useTraductorOpcional.js';

/* Integració 261024 (Codex C-02) · El xat PRIVAT amb la IAIA no passa per la
   porta de les normes (no és cap publicació per al poble), com al servidor
   (2610241400_normes_exigides_ugc.sql). El xat públic de la pàgina /iaia sí:
   el llig el poble i el servidor ja l'exigix. */
const esXatPrivatDeLaIAIA = (fil) => esXatDeLaIAIA(fil) && fil?.subjecte?.tipus !== 'pagina';

export { XatContext };
let hostPromise;
function hostReady(signal) {
  // Compartir la importació en el doble muntatge de StrictMode i el sondeig.
  hostPromise ||= import('../../host.js').catch(error => { hostPromise = null; throw error; });
  return hostPromise.then(host => host.quanLlest({ signal }));
}
/* R32 (xat_tros_paralel) · Una lectura bona espera el tros rural com a molt
   este sostre: un tros lent o penjat no la deixa sense pintar. */
const SOSTRE_TROS_RURAL_MS = 400;

/* Onada v1.2.25 (XAT-B02) · La clau del xat al registre de l'estat pendent
   (src/pwa/estatsPendents.js): l'identificador del proveïdor, mai el text.
   Gauntlet v1.2.25 (VS-F2, VS-F3) · Dues claus més del mateix proveïdor:
   les eliminacions per a tothom que encara s'han de fer (eliminació tardana)
   i les bombolles en repòs d'una sessió perduda sense eixir (R22). */
const CLAU_PENDENT_ENVIAMENTS = 'xat.enviaments';
const CLAU_PENDENT_ELIMINACIONS = 'xat.eliminacions';
const CLAU_PENDENT_REPOS = 'xat.enviaments.repos';
/* Gauntlet v1.2.25 (VS-F1) · L'eliminació tardana que falla per xarxa, per
   temps o perquè la sessió ha canviat es torna a provar (amb xarxa, després
   d'esta espera, que es doblega; sense, quan torna), fins a este sostre. */
const MAX_INTENTS_ELIMINACIO_TARDANA = 3;
const ESPERA_ELIMINACIO_TARDANA_MS = 5000;

/* R24 · Gauntlet (G-client-1) · Retard del segon pla per a un fil que falla. */
const ESPERA_ENTREGA_BASE_MS = 30000;
const ESPERA_ENTREGA_MAXIMA_MS = 30 * 60000;

/* R24 · Gauntlet (G-client-2) · El rebut d'entrega (un prefix) només si el
   tram descarregat toca el rebut que el servidor ja té: cap ✓✓ de missatges
   que l'aparell no ha baixat. `base` = el seq més baix del tram contigu
   (baseContiguaRef); sense, cap forat. */
function rebutSenseForat(base, fil) {
  if (base == null) return true;
  return base <= (Number(fil?.rebutFinsSeq) || 0) + 1;
}

/* Sondeig. La llista, lenta; el fil obert, ràpid sense canal i espaiat amb canal. */
const MS_LLISTA = 25000;
const MS_FIL = 5000;
const MS_FIL_AMB_CANAL = 30000;
/* 261026 (prompt 261026_1615, tasca 3) · Amb l'App fora de la vista i els avisos
   natius concedits, la llista es mira cada minut perquè arribe l'avís del
   sistema mentre l'App continua viva (a Android el WebView no s'atura). Sense
   avisos natius, amagada no es mira res, com sempre. */
const MS_LLISTA_SEGON_PLA = 60000;
/* Auditoria 261008 (B04) · Després d'una fallada REINTENTABLE de la llista
   (xarxa, temps d'espera, 5xx), el sondeig torna a provar aviat i cada vegada
   més espaiat: 2, 5, 10 i 30 s, i després cada 60 s fins al primer èxit. Una
   fallada que no es pot reintentar continua espaiant el tic a MS_LLISTA × 10. */
const ESPERES_LLISTA = Object.freeze([2000, 5000, 10000, 30000]);
const MS_LLISTA_SOSTRE = 60000;
/* Auditoria 261008 (B09) · L'historial cap arrere: després de cada fallada
   seguida d'un fil, l'observador de Conversa espera ESPERES_ANTICS abans de
   tornar a demanar-lo sol; a la fallada MAX_FALLADES_ANTICS, o amb un error
   que no es pot reintentar, ja no ho fa: només el botó «Carrega'n més» o la
   xarxa que torna ('online'). El primer èxit reinicia el comptador. */
const ESPERES_ANTICS = Object.freeze([2000, 5000]);
const MAX_FALLADES_ANTICS = ESPERES_ANTICS.length + 1;
/* Agrupació de les marques de lectura per conversa. */
const MS_MARQUES = 2000;
/* B8C-5 · L'espera més llarga del temporitzador del silenci en memòria (24 h). */
const MS_MAXIM_RELLOTGE_SILENCI = 24 * 3600000;
/* Gauntlet 261025_0545 (XC-02) · Posar-se al dia d'un fil: les pàgines
   incrementals seguides que una sola lectura demana mentre tornen plenes.
   xat_nous en torna com a molt 100, i el fil de pàgina LIMIT_PAGINA (50):
   una pàgina amb LIMIT_PAGINA o més pot ser plena. La resta, al tic següent. */
const MAX_PAGINES_NOUS = 5;
/* La ruta del xat, també dins d'un espai /e/:slug/xat. */
const RUTA_XAT = /(^|\/)xat(\/|$)/;
const paginaAmagada = () => typeof document !== 'undefined' && document.hidden === true;
/* Una sola llista buida: els derivats buits no canvien de referència. */
const CAP = Object.freeze([]);
/* Fase D (261020, tasca 2) · Sense ProveidorModeracio, ningú no és bloquejat:
   una sola funció, perquè cap derivat no canvie de referència. */
const SENSE_BLOQUEIG = () => false;

/* R21 (carril f2) · El backend no obri el xat propi: la interfície ho diu amb
   l'avís honest (el text ja traduït; errorsXat.js el torna a traduir pel
   codi), mai amb el text de SDP-XAT-002. */
const errorXatPropiNo = (text, causa) => Object.assign(
  new Error(text),
  { code: CODI_XAT_PROPI_NO, retriable: false },
  causa ? { cause: causa } : null
);

/* Sense la capacitat 'xatDePagina', «Comentar» ho ha de dir amb un avís honest. */
const errorSenseCapacitat = () => Object.assign(
  new Error('Este node no té xat de pàgina.'),
  { codi: 'sense-capacitat', code: 'SENSE_CAPACITAT', retriable: false }
);

/* Un fil de pàgina que encara llegixes sense ser-ne participant (remot). */
const esVisitant = (mapa, filId) => mapa[filId]?.participant === false;

/* Gauntlet 261025_0545 (XC-14) · Un fil que no es llig mai al port: el xat
   de només lectura de Javi i les files d'ajuda per defecte (que XatSection
   obri per la seua via). No hi ha cap lectura que esperar. */
const senseLecturaAlPort = (filId) => filId === ID_FIL_DE_MOSTRA_DE_JAVI || esIdPerDefecte(filId);

/* Onada R24.2 (revisió adversarial) · Els rebuigs de crea_fil_directe que
   diuen que el DESTINATARI no és abastable des d'esta sessió (migració
   20261114060000, §7): SDP-XAT-004 (no és membre d'este poble o n'ha demanat
   la baixa) i SDP-XAT-016 (un directe nou sense el seu consentiment RGPD); i
   DESTINATARI_INVALID, el rebuig d'un id que no és UUID a l'adaptador remot
   (supabase/xat.js). SDP-XAT-003 no hi és: parla de qui escriu (no consta en
   este poble) i el seu avís («Mode Foraster») és el que li toca. */
const REBUIGS_DEL_DESTINATARI = new Set(['DESTINATARI_INVALID', 'SDP-XAT-004', 'SDP-XAT-016']);

/* B04 · L'espera fins al tic següent de la llista després de `fallades`
   fallades seguides. Pura. XatSection la reutilitza per a tornar a obrir un
   fil de pàgina quan falla la xarxa (B05): una sola escala d'esperes. */
export function esperaDeLaLlista(fallades, reintentable) {
  if (!reintentable) return MS_LLISTA * 10;
  return ESPERES_LLISTA[Math.max(0, fallades - 1)] ?? MS_LLISTA_SOSTRE;
}

/* v1.2.24 (IDEA-339, radiografia de Producció) · Amb la llista visible i
   quieta, el sondeig s'espaia: 25 s les tres primeres voltes iguals, 40 s fins
   a la sisena i 60 s (MS_LLISTA_SOSTRE) després. Qualsevol canvi de la llista,
   la tornada de la pestanya o de la xarxa i obrir una conversa el tornen als
   25 s. L'avís del canal del fil obert i els avisos natius no depenen d'esta
   espera. Pura. */
export function esperaDeLaLlistaQuieta(quietes) {
  const n = Number.isSafeInteger(quietes) && quietes > 0 ? quietes : 0;
  if (n < 3) return MS_LLISTA;
  if (n < 6) return 40000;
  return MS_LLISTA_SOSTRE;
}

/* B09 · L'espera de l'historial cap arrere després de la fallada número
   `fallades` d'un fil: { fallades, manual, fins }. `manual` vol dir que
   l'observador ja no torna a provar sol; `fins`, l'instant (ms) abans del
   qual no ho fa. Pura, llevat de `ara`. */
function esperaDeLHistorial(fallades, reintentable, ara = Date.now()) {
  const manual = !reintentable || fallades >= MAX_FALLADES_ANTICS;
  return Object.freeze({ fallades, manual, fins: manual ? null : ara + ESPERES_ANTICS[fallades - 1] });
}

/* Decisió 1 del Mestre (261007) · Una operació per testimoni. `relleu` es
   resol una sola vegada, quan l'operació plega: amb la que la substituïx si és
   del MATEIX àmbit de dades (una renovació del JWT, o una config nova del mateix
   backend), o amb null si l'àmbit canvia o el proveïdor es desmunta.
   Relleu 261007 · `llinatge` és el mateix objecte per a totes les operacions
   que s'han rellevat per renovacions seguides, i un de nou a cada canvi
   d'àmbit: eixir i tornar a entrar com la mateixa persona dona la mateixa
   clau d'àmbit, però no el mateix llinatge (vegeu accioVigent), sempre que
   React haja pintat l'estat sense sessió entre mig (vegeu la capçalera). */
function novaOperacio(token, llinatge) {
  let passa = null;
  const relleu = new Promise((resol) => { passa = resol; });
  return { token, llinatge, controller: new AbortController(), relleu, passa };
}

/* Decisió 1 · L'operació VIVA que ha rellevat `op` per renovacions seguides
   del mateix àmbit, o null si en algun punt de la cadena l'àmbit ha canviat o
   el proveïdor s'ha desmuntat. No n'hi ha prou amb el primer relleu: una
   renovació i, abans que la petició tallada acabe, un canvi de persona deixen
   el primer relleu viu en la promesa però mort en l'arbre, i l'acció vigent ja
   seria de la persona nova. */
async function relleuViu(op) {
  let seguent = await op.relleu;
  while (seguent?.controller.signal.aborted) seguent = await seguent.relleu;
  return seguent;
}

/* Relleu 261007 (revisió de seguretat de la Decisió 1, problema 1) · L'acció
   `nom` de la versió VIGENT per a l'operació viva `viu`, o null. Qui la crida
   ho ha de fer en el MATEIX tic síncron, sense cap await entre mig. relleuViu
   comprova la cadena abans de tornar, però la continuació de qui l'espera
   arriba microtasques després: si React confirma entre mig un altre àmbit
   (un flushSync, una sessió nova), l'operació ja està avortada i accionsRef
   ja és d'una altra persona. Una operació no avortada és sempre la vigent:
   cada una s'avorta just quan se substituïx o quan el proveïdor es desmunta.
   I `accions` ha de ser la del render del seu testimoni. */
function accioDelRelleu(viu, accions, nom) {
  if (!viu || viu.controller.signal.aborted || accions?.token !== viu.token) return null;
  return accions[nom] || null;
}

/* Decisió 1 del Mestre (261007) · Una acció d'un sol tret que una renovació ha
   tallat (obrir o crear un fil) es torna a fer amb l'operació nova del mateix
   àmbit: es crida la versió VIGENT de l'acció `nom`, la del render del
   testimoni nou (accionsRef), amb `args`. Les dos són idempotents al servidor:
   creaFilDirecte «obri (o troba)» la conversa i obri_fil_de_pagina «troba o
   crea» el xat comú. Amb un altre àmbit, o desmuntat, el null de sempre: cap
   resposta vella no entra a l'àmbit nou. Relleu 261007 (revisió de seguretat)
   · La comprovació i la crida van en el mateix tic (accioDelRelleu).
   Relleu 261007 (revisió de la correcció de seguretat, problema 2) · Si
   l'operació que relleuViu ha trobat viva ja està avortada quan arriba la
   continuació (React ha confirmat entre mig una altra renovació), es torna a
   esperar el seu relleu en lloc de tornar null: el relleu es resol amb null
   si l'àmbit canvia o el proveïdor es desmunta, i per tant entre identitats
   no hi passa res. L'última comprovació del bucle i la crida continuen en el
   mateix tic. `senseRelleu` diu què es fa sense acció vigent: null, o el
   llançament de l'error original (enviaMarca). */
async function despresDelRelleu(op, accionsRef, nom, args, senseRelleu = () => null) {
  let viu = await relleuViu(op);
  while (viu?.controller.signal.aborted) viu = await relleuViu(viu);
  const accio = accioDelRelleu(viu, accionsRef.current, nom);
  return accio ? accio(...args) : senseRelleu();
}

const BUIT = {
  status: 'loading',
  error: null,
  avis: null,
  scopeKey: '',
  ambitEstable: '',
  joId: null,
  joNom: null,
  joAvatar: null,
  joEsJavi: false,
  /* R21 (carril f2) · Si el backend obri el xat propi «<Nom> (Tu)»: fora del
     proveïdor, cap (null, i «Nova conversa» no el pinta). */
  xatPropi: null,
  entitatActiva: null,
  orgIdsPermeses: CAP,
  senseSessio: false,
  chatThreads: [],
  chatMessages: [],
  totalNoLlegits: 0,
  filActiu: null,
  getThreadMessages: () => [],
  hiHaMesAntics: () => false,
  carregantAntics: () => false,
  esperaAntics: () => null,
  carregaMesAntics: async () => false,
  /* Gauntlet 261025_0545 (XC-14) · Fora del proveïdor no hi ha cap lectura
     que esperar: el fil es dona per carregat i sense avís. */
  filCarregat: () => true,
  avisFil: () => null,
  recarregaFil: () => {},
  /* Gauntlet 261025_0545 (D5) · Ni avís ni lectura en vol. */
  tipusAvisFil: () => null,
  llegintFil: () => false,
  llistaFresca: true,
  avisLlista: null,
  sendChatMessage: async () => [],
  sendChatMedia: null,
  alternaReaccio: null, alternaDestacat: null, alternaFixat: null, eliminaPerAMi: null, eliminaPerATothom: null,
  cancelaEnviament: () => null, eliminacionsDesfetes: CAP,
  responEnPrivat: null, reenviaAConverses: null, carregaAccionsMissatges: null, carregaDestacats: null,
  missatgesDestacats: CAP, esborranyPrivat: null, errorAccions: null,
  reintenta: async () => [],
  descartaFallit: () => {},
  marcaVist: () => {},
  obriFil: () => {},
  creaFil: async () => { throw new Error('El xat encara no ha carregat.'); },
  cercaMembres: async () => [],
  recarrega: async () => false,
  obriFilDePagina: async () => null,
  comunitats: CAP,
  contactesFrequents: CAP,
  marcaLlegides: () => 0,
  modeDades: 'remote',
  consumixEntrada: () => false,
  iaiaApagada: false,
  esFilAmagat: () => false,
  filServeiTecnic: null,
  /* P1-12 pas 17 (D-09) · Fora del proveïdor no hi ha cap oblit que dir ni reintentar. */
  oblitXat: null,
  oblitXatFallit: false,
  reintentaOblitXat: async () => null,
  /* B8C-5 (ARB-08) · Fora del proveïdor no hi ha cap silenci: ni entrada de menú ni canvi. */
  potSilenciarFil: () => false,
  silenciaFil: async () => ({ estat: 'error', finsAl: null }),
  potArxivarFil: () => false,
  arxivaFil: async () => ({ estat: 'error', arxivat: false })
};

/* R32 · El tros diferit del cablejat rural (cablejatXatRural.js) no ha
   arribat: una pestanya d'abans d'un desplegament el demana a un hash
   retirat, o no hi ha xarxa. */
const CODI_TROS_NO_CARREGAT = 'XAT_TROS_NO_CARREGAT';
/* R32 · El vocabulari del servei i de la màquina rural (EVIDENCIA_SERVIDOR_*,
   ID_SERVIDOR_DIVERGENT, SESSIO_CANVIADA, SERVEI_TANCAT i el del tros) és
   un `codi` en majúscules sense `code` del port, amb un text per a qui
   programa i sense traduir. La bombolla en diu el «No s'ha enviat» de sempre
   (error null, com interromEnviaments); el codi es queda a codiError. Els
   codis SDP del port (`code`) i els del xifrat (en minúscules) porten text
   per a la persona i no hi entren. */
const esErrorTecnicDelXat = (error) => !error?.code && /^[A-Z]+(?:_[A-Z]+)+$/.test(String(error?.codi ?? ''));

/**
 * Avís dins de l'app (XAT-J01). Viu en un component propi perquè els seus
 * ganxos necessiten el router, el proveïdor de notificacions i el d'interfície,
 * que a App.jsx estan per damunt de XatProvider. Només diu qui ha escrit, mai
 * el text, i només quan la persona no és al xat.
 */
function AvisadorXat({ registra, ambSessio }) {
  const { pathname, search } = useLocation();
  const { showToast } = useToast();
  const { t } = useUIActions();
  /* Onada 6 · On era la persona abans d'entrar al Xat: la ruta (sense dades)
     de l'informe de «Informa d'un error» (informeDError.js). */
  useEffect(() => { recordaRutaForaDelXat(pathname); }, [pathname]);
  /* Ordre del Mestre (261021, pla 261021_0015 §8.5) · I la mateixa ruta amb
     la consulta, on torna la fletxa de la conversa (origenDelXat.js). */
  useEffect(() => { recordaOrigenDelXat(pathname, search); }, [pathname, search]);
  useEffect(() => {
    registra((nom, filId, { silenciat = false, vigent: deLaPersona = null } = {}) => {
      /* 261026 (prompt 261026_1615, tasca 3) · Amb l'App fora de la vista, l'avís
         és del sistema (so i vibració), també si es va quedar al xat. Com el
         toast, només diu de quin xat és, mai el text del missatge.
         Gauntlet 261030 (cicle 2, Codex C3) · `vigent` es torna a mirar just
         abans del schedule: la pàgina encara amagada I la mateixa persona que
         quan va nàixer l'avís (deLaPersona, la generació d'avisaSiCal). Sense
         eixa guarda, l'avís no ix. */
      if (ambSessio && paginaAmagada() && !silenciat && !pushNatiuPortaElsAvisos() && avisaNatiu({
        id: idDAvis(filId),
        titol: nom || t('section.xat.avisNatiu.titol', 'Sóc de Poble'),
        cos: t('section.xat.avisNatiu.cos', 'Missatge nou'),
        filId,
        vigent: () => paginaAmagada() && !pushNatiuPortaElsAvisos() && typeof deLaPersona === 'function' && deLaPersona() === true
      })) return;
      if (RUTA_XAT.test(String(pathname || ''))) return;
      const plantilla = t('section.xat.avisNouMissatge', 'Missatge nou de {nom}');
      showToast(String(plantilla).replace('{nom}', nom || ''));
    });
    return () => registra(null);
  }, [registra, pathname, showToast, t, ambSessio]);
  /* El toc d'un avís obri el seu xat: ho fa ReceptorCompartit (App.jsx), que té el router sencer. */
  /* R54 · Entrar al xat mai demana permís. El gest explícit viu en
     Ajustos → Notificacions; el permís local no és consentiment push. */
  /* El permís es pot canviar als ajustos del sistema: es torna a llegir en tornar. */
  useEffect(() => {
    if (!avisosNatiusDisponibles() || typeof document === 'undefined') return undefined;
    /* I els avisos que ja són a la barra sobren: la persona ja és dins. */
    const alTornar = () => { if (!paginaAmagada()) { refrescaPermisAvisos(); if (!pushNatiuPortaElsAvisos()) netejaAvisosNatius(); } };
    document.addEventListener('visibilitychange', alTornar);
    return () => document.removeEventListener('visibilitychange', alTornar);
  }, []);
  return null;
}

/* ─────────────────────────────── Provider ─────────────────────────────── */

export function XatProvider({ children, config }) {
  const { currentUser: usuari, generacio, estat: estatSessio } = useSession();
  /* D-7 (pla 261101_1246; P1-71) · Fora d'IdentitatProvider (una recàrrega en
     calent), la reserva anònima de només lectura en lloc del pet que tombava
     el Mas: sense joId (davall), com un visitant. Dins, res no canvia. */
  const identitatDelXat = useIdentitatOReserva();
  const { actorKey, identitats, actor } = identitatDelXat;
  const nomesLectura = esIdentitatDeLectura(identitatDelXat);
  /* Onada 3 · El nom de la persona (no el de l'entitat amb què actua): el xat
     és sempre de `joId`, i «Nova conversa» el pinta amb «(Tu)». */
  const persona = Array.isArray(identitats) ? identitats.find((i) => i?.tipus === 'persona' && i.id === usuari?.id) : null;
  const joNom = persona?.nom || null;
  const joAvatar = persona?.avatar || null;
  /* Pla 261014_1450 (front C) · L'entitat amb què actua a la barra negra: el
     MATEIX `actor` d'IdentitatContext que pinta BotoIdentitatActiva
     (useIdentitatDeLaBarra.js:94-98). Només es presenta (rail, compositor);
     `joId` continua sent la persona (vegeu la capçalera, «Qui soc»). El memo
     penja dels camps i no de l'objecte: el valor no canvia si l'actor es
     torna a construir igual. */
  const actuaComEntitat = actor?.tipus === 'entitat';
  const entitatId = actuaComEntitat ? actor.id ?? null : null;
  const entitatNom = actuaComEntitat ? actor.nom || null : null;
  const entitatAvatar = actuaComEntitat ? actor.avatar || null : null;
  const entitatActiva = useMemo(
    () => (actuaComEntitat ? { id: entitatId, nom: entitatNom, avatar: entitatAvatar } : null),
    [actuaComEntitat, entitatId, entitatNom, entitatAvatar]
  );
  const orgIdsPermeses = useMemo(() => {
    const ids = Array.isArray(identitats)
      ? identitats.filter((i) => i?.tipus === 'entitat' && i.id != null).map((i) => String(i.id))
      : [];
    if (entitatId != null && !ids.includes(String(entitatId))) ids.push(String(entitatId));
    return ids.length ? Object.freeze(ids) : CAP;
  }, [identitats, entitatId]);
  /* Onada 6 (tasca 12) · Amb el nivell d'IA a 0 (Apagada) la IAIA no apareix
     al xat: ni a la llista (i, per tant, a les cerques i a les comunitats),
     ni als no llegits, ni als contactes freqüents, ni als avisos. Les dades
     no es toquen: només el que es veu. En tornar a 1 o més, reapareix. */
  const iaiaApagada = useNivellIaia() === 0;
  const iaiaApagadaRef = useRef(iaiaApagada);
  iaiaApagadaRef.current = iaiaApagada;
  /* Fase D (261020, tasca 2) · La moderació (null sense proveïdor): qui has
     bloquejat (vegeu la capçalera, «Moderació») i la porta de les normes. Les
     dues refs les lligen avisaSiCal i l'enviament, que són estables. */
  const moderacioDePoble = useModeracio();
  const esPersonaBloquejada = moderacioDePoble?.esPersonaBloquejada ?? SENSE_BLOQUEIG;
  const bloquejatRef = useRef(esPersonaBloquejada);
  const moderacioRef = useRef(moderacioDePoble);
  useLayoutEffect(() => {
    bloquejatRef.current = esPersonaBloquejada;
    moderacioRef.current = moderacioDePoble;
  }, [esPersonaBloquejada, moderacioDePoble]);
  /* Sense sessió, el xat només existix en mode seed/local (l'adaptador ja escriu
     com a convidat amb el mateix identificador); en remot cal la sessió. Es llig
     de la configuració i no del port, que encara no està segellat al primer render. */
  const modeDades = normalizeBackendConfig(config || {}).dataMode;
  // D-7 · Amb la reserva de només lectura, cap «jo»: totes les càrregues i escriptures ja es guarden amb !joId.
  const joId = nomesLectura ? null : (usuari?.id || (modeDades !== 'remote' ? getDefaultUserId() : null));
  /* Auditoria adversarial 261016 (P3) · Ordre del Mestre (prompt 261016_0015,
     Bloc 3.6): «Si un usuari no registrat fa clic per parlar-hi, es mostra el
     missatge automàtic». En llavor i en local ningú no té sessió (l'entrada
     torna MODE_LOCAL) i el convidat hi té un xat de veres: `convidat` és qui
     hi té joId sense cap sessió. La fila de Javi és per a ell el xat de només
     lectura (filDeMostraDeJavi, la mateixa peça que el xat de mostra del
     remot, FakeChatOnboarding), i res d'eixe xat no arriba al port: ni
     historial, ni marques, ni cap directe nou. En remot sense sessió no hi ha
     joId i el xat de mostra en té cura. */
  const convidat = !usuari?.id && Boolean(joId);
  const { t, language } = useUIActions();
  /* Integració 261024 · El text d'una bombolla rebutjada per les normes, sense refer l'enviament. */
  const traductorRef = useRef(t);
  useLayoutEffect(() => { traductorRef.current = t; }, [t]);
  /* Gauntlet v1.2.25 (VS-F1) · L'avís d'una eliminació tardana que no s'ha
     pogut fer: el toast de l'App i la llengua de la interfície (el text, de
     i18nAccionsMissatgeXat.js, en les 5 llengües). */
  const { showToast } = useToast();
  const avisRef = useRef({ showToast, language });
  useLayoutEffect(() => { avisRef.current = { showToast, language }; }, [showToast, language]);
  const avisDeLaMostra = t('section.xat.fake.iaia2', "Si t'agrada el que veus, registra't per a entrar al xat de veritat!");
  const [araDeLaMostra] = useState(() => new Date().toISOString());
  const filDeMostra = useMemo(() => (convidat ? filDeMostraDeJavi({ avis: avisDeLaMostra }) : null), [convidat, avisDeLaMostra]);
  /* P1-70 (ordre del Mestre, 261029 18:20: «Quiero que la gente […] pueda
     hablar conmigo como servicio técnico») · La conversa d'atenció personal i
     servei tècnic amb Javi quan no se'n pot obrir cap directe: la mateixa
     peça de només lectura (fake-javi), sense cap bombolla en nom seu i amb
     l'avís de per què al lloc del compositor:
       · «tu mateix» · qui mira és Javi (per id o àlies del padró pilot, o el
         seu compte remot acreditat: esComptePersonaPilot, mai pel nom). Ningú
         no es parla a si mateix (SDP-XAT-002);
       · «sense compte» · en remot, mentre el Mestre no declare l'UUID del seu
         compte (IDS_REMOTS_FUNDACIONALS · rutaDelXatDeJavi).
     El convidat continua amb el xat de mostra (filDeMostra). Sense sessió
     comprovada (joId null), cap: la ruta de pas de XatSection espera. */
  const quiMiraEsJavi = esLaPersonaDeContacte({ id: joId }) || esComptePersonaPilot(usuari);
  /* R21 (carril f2) · joEsJavi, filServeiTecnic i el xat propi viuen més
     avall, després de `fils`: depenen de si el backend obri el xat propi. */
  const missatgesDeMostra = useMemo(() => missatgesDeMostraDeJavi(araDeLaMostra), [araDeLaMostra]);
  const scopeKey = JSON.stringify([backendScope(config), joId, actorKey, generacio]);
  /* Revisió adversarial 260930 · Les claus que NO porten `generacio`: una
     renovació del JWT no és una sessió nova (vegeu la capçalera, «Dos àmbits»). */
  const clauPersona = JSON.stringify([backendScope(config), joId]);
  const ambitEstable = JSON.stringify([backendScope(config), joId, actorKey]);
  const sincronitzaXifrat = useXifratXat({ config, joId, ambitEstable });
  /* P1-12 pas 17 (D-09) · Si l'eixida no ha pogut oblidar el xat d'este aparell
     (OBLIT_FALLIT, també després d'una recàrrega) i el reintent. No depén de
     l'àmbit ni de `visible`: qui ho ha de saber ja ha eixit. Bandera apagada:
     null, sense subscripció ni lectura. */
  const { oblit: oblitXat, fallit: oblitXatFallit, reintenta: reintentaOblitXat } = useOblitXat();
  /* Decisió 1 del Mestre (261007) · `token` és la clau de l'OPERACIÓ (porta
     `generacio` i la config: cada petició nova captura el testimoni nou) i
     `ambit` hi viatja perquè l'efecte de més avall sàpia si el testimoni nou és
     del mateix àmbit de DADES (una renovació) o d'un altre (cal purgar). */
  /* R22 (A-xat-fluxos-r1-2) · `persona` (clauPersona) i `jo` viatgen amb el
     testimoni perquè la purga sàpia si la sessió s'ha perdut o si torna la
     mateixa persona (bombollesEnReposRef). */
  const token = useMemo(() => ({ scopeKey, ambit: ambitEstable, persona: clauPersona, jo: joId, actor: entitatId, config }),
    [scopeKey, ambitEstable, clauPersona, joId, entitatId, config]);
  const tokenActual = useRef(token);
  tokenActual.current = token;
  /* Decisió 1 · L'àmbit de dades del render vigent i si el proveïdor és
     desmuntat: els getters guardats d'un altre àmbit (o d'un proveïdor ja
     desmuntat) tornen buit, encara que el testimoni d'operació siga un altre. */
  const ambitActual = useRef(ambitEstable);
  ambitActual.current = ambitEstable;
  const desmuntat = useRef(false);
  const operacio = useRef(null);
  /* R30.2 · El transport i les transicions rurals es carreguen quan hi ha
     enviament; el primer pintat no importa el servei JWT ni la màquina.
     R32 · Si el tros no arriba, l'error porta CODI_TROS_NO_CARREGAT i no és
     reintentable: la lectura continua sense projecció (com abans de R30.2)
     i la bombolla diu «No s'ha enviat»; «Torna-ho a provar» el torna a demanar. */
  const cablejatRural = useRef(null);
  /* R32 (xat_tros_paralel) · Una lectura s'ha pintat sense el cablejat (el tros
     no havia arribat dins del sostre, o havia fallat). Quan arribe, versioRural
     força una derivació nova: missatgesDerivats no veu la ref. */
  const pintatSenseRural = useRef(false);
  const [versioRural, setVersioRural] = useState(0);
  const carregaRural = useCallback(async () => {
    let creaCablejatXatRural;
    try {
      /* Dins del try també la desestructuració: si un oient de
         vite:preloadError fa preventDefault, l'import resol a undefined. */
      ({ creaCablejatXatRural } = await import('./cablejatXatRural.js'));
    } catch (cause) {
      /* El missatge és el codi: mai no es pinta (esErrorTecnicDelXat). */
      throw Object.assign(new Error(CODI_TROS_NO_CARREGAT, { cause }), { codi: CODI_TROS_NO_CARREGAT, retriable: false });
    }
    if (desmuntat.current) return null;
    if (!cablejatRural.current) {
      cablejatRural.current = creaCablejatXatRural({
        obteToken: () => tokenActual.current,
        obteOperacio: () => desmuntat.current ? null : operacio.current,
        enviaMissatge,
      });
      if (pintatSenseRural.current) {
        pintatSenseRural.current = false;
        setVersioRural((v) => v + 1);
      }
    }
    return cablejatRural.current;
  }, []);
  const [tokenEstat, setTokenEstat] = useState(null);
  const captura = useCallback(() => {
    const op = operacio.current;
    return op?.token === token && !op.controller.signal.aborted ? op : null;
  }, [token]);
  const vigent = useCallback(op => Boolean(op && tokenActual.current === op.token
    && !op.controller.signal.aborted), []);
  /* Decisió 1 · La versió vigent de les accions, la del render del testimoni
     nou, amb el testimoni que captura (despresDelRelleu, el relleu
     d'enviaMarca i accioVigent; els dos primers, per accioDelRelleu). */
  const accionsRef = useRef(null);
  /* Relleu 261007 · L'operació que s'ha obert per a cada testimoni: diu de
     quin llinatge és el testimoni que porta una acció guardada. */
  const opDelToken = useRef(new WeakMap());
  /* Relleu 261007 (revisió adversarial de la Decisió 1) · Qui guarda una
     acció d'abans d'una renovació i la crida després no ha de rebre un null
     o un [] mut. Cas real: el bucle en sèrie de «Connectar»
     (useAplicaAbast.js) usa el creaFil i el sendChatMessage del render en
     què va començar; a mig bucle, la renovació deixava els destinataris
     següents sense bombolla i el seu avís («El trobaràs al xat per a
     tornar-ho a provar») era fals. Si l'operació viva és del MATEIX
     llinatge que el testimoni de qui crida (només renovacions entre mig) i
     ja té el seu render (accionsRef porta el seu testimoni), es torna la
     versió vigent de l'acció. Amb un altre àmbit (persona, actor o
     backend), amb eixir i tornar a entrar, amb el proveïdor desmuntat o
     abans que l'operació nova existisca, null: el [] o el null de sempre
     (ARQ-H01). La versió vigent passa captura() per construcció: no hi ha
     cap bucle. Relleu 261007 (revisió de seguretat, problema 2) · «Eixir i
     tornar a entrar» vol dir que React n'ha pintat l'estat sense sessió:
     la protecció és sobre el que React ha confirmat, no estructural (vegeu
     la capçalera: l'entrada de sessió d'identitat.js, encara sense usar ací). */
  const accioVigent = useCallback((nom) => {
    const op = operacio.current;
    const meua = opDelToken.current.get(token);
    const accions = accionsRef.current;
    if (desmuntat.current || !op || !meua || op.controller.signal.aborted) return null;
    if (meua.llinatge !== op.llinatge || accions?.token !== op.token) return null;
    return accions[nom] || null;
  }, [token]);

  const [fils, setFils] = useState([]);
  const [estatAccions, setEstatAccions] = useState({ perMissatge: {}, destacats: [], esborranyPrivat: null });
  const [errorAccions, setErrorAccions] = useState(null);
  const [esborratsPerATothom, setEsborratsPerATothom] = useState(() => (modeDades !== 'remote' ? llegixEsborratsSessioLocal(clauPersona) : {}));
  const esborratsPerATothomRef = useRef(esborratsPerATothom);
  const mutaEsborratsPerATothom = useCallback((fn) => {
    const nou = fn(esborratsPerATothomRef.current);
    if (nou === esborratsPerATothomRef.current) return;
    esborratsPerATothomRef.current = nou;
    setEsborratsPerATothom(nou);
  }, []);
  const filsRef = useRef([]);
  /* ── R21 (carril f2) · El xat propi «<Nom> (Tu)» ──
     Gauntlet R21 (regressio_ui_xat-02/-05, honestedat_textos-04) · La fila
     «<Nom> (Tu)» i la fila de Javi com a «Javi Llinares (Tu)» només
     s'oferixen quan el backend obri el xat propi DE VERES. En remot el
     servidor l'obri amb la migració 2611121630_xat_propi, que encara no està
     acreditada a producció: sense ella crea_fil_directe(jo) torna SDP-XAT-002.
     Cap RPC de lectura no ho diu abans, i el port no en té capacitat; per
     això `xatPropi` ho deduïx del que el backend ha respost:
       · 'disponible' · la llavor i el mode local (localXat.js l'obri amb
         sessió); en remot, el servidor ja ha tornat un fil propi a la llista
         (esPropi, que l'adaptador només marca amb la forma de 2611121630) o
         n'ha creat un en esta sessió;
       · 'no' · el backend ha respost SDP-XAT-002 a crea_fil_directe(jo) en
         esta sessió (persona i backend: clauPersona). Ja no s'hi torna a
         preguntar i l'avís honest ho diu (section.xat.nou.personalNo);
       · 'per-confirmar' · en remot, encara sense cap resposta. La fila no
         s'oferix dalt: només amb una cerca, i prémer-la pregunta al servidor
         (creaFil(joId)), que l'obri o fa eixir l'avís honest;
       · null · sense sessió (o el convidat de la llavor): ni fila ni avís. */
  const [sondaPropi, setSondaPropi] = useState(null);
  const estatSondaPropi = sondaPropi?.clau === clauPersona ? sondaPropi.estat : null;
  /* Onada R24.2 (revisió adversarial) · L'UUID declarat de Javi no garantix
     que el backend d'esta sessió l'accepte: un poble on el seu compte no és
     membre (SDP-XAT-004) o un directe nou sense el seu consentiment
     (SDP-XAT-016). Quan crea_fil_directe el rebutja així, es recorda per a la
     persona i el backend (clauPersona, com la sonda del xat propi) i torna la
     conversa de servei tècnic «sense compte» (P1-70), en lloc d'un error. */
  const [javiInabastable, setJaviInabastable] = useState(null);
  const javiRebutjat = javiInabastable === clauPersona;
  const filPropiAlBackend = useMemo(() => fils.some((f) => f?.esPropi), [fils]);
  const xatPropi = !joId || convidat ? null
    : filPropiAlBackend ? 'disponible'
      : estatSondaPropi === 'no' ? 'no'
        : modeDades !== 'remote' || estatSondaPropi === 'si' ? 'disponible' : 'per-confirmar';
  /* R21.4-UI · Quan qui mira és Javi amb sessió activa i el backend obri el
     xat propi, la seua fila obri el seu fil personal escrivible («Javi
     Llinares (Tu)»), mai el blocatge mort d'atenció personal.
     R21 (carril f2) · Si el backend encara no l'obri, torna la conversa de
     servei tècnic de només lectura amb l'avís «tu mateix» (P1-70), en lloc
     d'una fila que promet un xat que el servidor nega. Per a la resta de
     veïns, filServeiTecnic només s'activa en remot mentre no hi haja UUID
     declarat a IDS_REMOTS_FUNDACIONALS, o quan el backend d'esta sessió ha
     rebutjat el directe amb eixe UUID (javiRebutjat, dalt). */
  const joEsJavi = Boolean(joId && !convidat && quiMiraEsJavi && xatPropi === 'disponible');
  const motiuServeiTecnic = !joId || convidat ? null
    : quiMiraEsJavi ? (joEsJavi ? null : 'tuMateix')
      : rutaDelXatDeJavi(modeDades) && !javiRebutjat ? null : 'senseCompte';
  const avisTuMateix = t('section.xat.javi.tuMateix', 'Esta és la teua fila d’atenció personal i servei tècnic, tal com la veu la gent de poble. Les converses que t’escriguen arribaran a la llista com a directes.');
  const avisSenseCompte = t('section.xat.javi.senseCompte', 'El compte de Javi Llinares encara no està connectat al xat d’este poble. Mentrestant, per a atenció personal i servei tècnic, escriu al grup General de la comunitat Sóc de Poble.');
  const filServeiTecnic = useMemo(() => {
    if (filDeMostra) return filDeMostra;
    if (!motiuServeiTecnic) return null;
    return filDeMostraDeJavi({ avis: motiuServeiTecnic === 'tuMateix' ? avisTuMateix : avisSenseCompte, ambMissatge: false });
  }, [filDeMostra, motiuServeiTecnic, avisTuMateix, avisSenseCompte]);
  /* B8C-5 (marató 261101_2143; D-B8C-4) · Els silencis en memòria d'esta càrrega
     (filId → data de fi ISO, o null si s'ha desfet), quan el servidor encara no
     sap silenciar. Mai a l'emmagatzematge del navegador: en un ordinador
     compartit, la llista dels fils silenciats seria una metadada al disc. La ref
     s'escriu alhora que l'estat (la llig avisaSiCal); `araSilenci` és l'instant
     amb què s'apliquen, i el puja un temporitzador quan en caduca un. */
  const [silencisLocals, setSilencisLocals] = useState(() => new Map());
  const silencisLocalsRef = useRef(silencisLocals);
  const [araSilenci, setAraSilenci] = useState(() => Date.now());
  const mutaSilencisLocals = useCallback((fn) => {
    const nou = fn(silencisLocalsRef.current);
    if (nou === silencisLocalsRef.current) return;
    silencisLocalsRef.current = nou;
    setSilencisLocals(nou);
  }, []);
  /* R22 · T1 · Els arxivats en memòria d'esta sessió (filId → boolean), amb la
     mateixa garantia de privacitat que silencisLocals (mai en localStorage). */
  const [arxivatsLocals, setArxivatsLocals] = useState(() => new Map());
  const arxivatsLocalsRef = useRef(arxivatsLocals);
  const mutaArxivatsLocals = useCallback((fn) => {
    const nou = fn(arxivatsLocalsRef.current);
    if (nou === arxivatsLocalsRef.current) return;
    arxivatsLocalsRef.current = nou;
    setArxivatsLocals(nou);
  }, []);
  /* Auditoria 261007 (B) · El dia local («2026-10-07», clauDia) de l'última
     llista que el sondeig ha aplicat. Vegeu carregaFils: un canvi de dia
     aplica la llista encara que siga equivalent. */
  const diaFilsRef = useRef(null);
  const [estat, setEstat] = useState('loading');
  const [avis, setAvis] = useState(null);
  /* Auditoria 261008 (B04) · Un sondeig fallit ja no buida una llista que
     s'havia carregat bé: `llistaFresca` diu si l'última càrrega ha anat bé
     (XatSection no decidix cap 404 amb una llista rància) i `avisLlista`
     porta l'avís NO bloquejant d'eixa fallada (la llista es queda a la
     vista). `avis` continua sent l'error que tapa la llista: la primera
     càrrega fallida o l'esquema sense aplicar. `llistaCarregadaRef` diu si
     la llista de l'àmbit s'ha carregat bé alguna vegada; `falladesLlistaRef`
     i `reintentableLlistaRef`, l'espera del tic següent (esperaDeLaLlista). */
  const [llistaFresca, setLlistaFresca] = useState(true);
  const [avisLlista, setAvisLlista] = useState(null);
  const llistaCarregadaRef = useRef(false);
  const falladesLlistaRef = useRef(0);
  const reintentableLlistaRef = useRef(true);
  /* v1.2.24 · Càrregues bones seguides amb la llista igual (esperaDeLaLlistaQuieta). */
  const quietesLlistaRef = useRef(0);
  /* Revisió 261008 (B04) · El sondeig viu hi deixa com tornar a armar el
     seu tic: una fallada que no ve del tic (la càrrega inicial,
     «Connectar», la cerca global) també passa a l'espera curta. */
  const reprogramaLlistaRef = useRef(null);
  const [filActiu, setFilActiu] = useState(null);
  /* R24 · xat_entrega (P0-2) · L'entrega en segon pla: el fil obert (ja es
     descarrega), carregaMissatges (declarada després de carregaFils) i si ja
     n'hi ha una tanda en marxa (una sola alhora, seqüencial). */
  const filActiuRef = useRef(null);
  filActiuRef.current = filActiu;
  const carregaMissatgesRef = useRef(null);
  const entregaEnCursRef = useRef(false);
  /* R24 · Gauntlet (G-client-1) · El que el segon pla ja ha provat en esta
     operació: id → { ultimSeq, fallades, finsA } (filsPerEntregar). Una
     operació nova (renovació, àmbit) el buida. */
  const intentsEntregaRef = useRef({ op: null, perFil: new Map() });
  /* Missatges confirmats pel servidor, per fil, ordenats per seq. */
  const [missatgesPerFil, setMissatgesPerFil] = useState({});
  const missatgesRef = useRef({});
  /* Auditoria 261007 (B) · El cursor de SERVIDOR de cada fil: el seq més alt
     que ha tornat una lectura acceptada de `loadMissatges` (completa o
     incremental). És el `despresDeSeq` de la lectura següent. Abans era el
     seq màxim del magatzem, on també entra el missatge propi confirmat: si
     Pepa escrivia el 11 i jo enviava el 12 abans del sondeig, el cursor
     saltava al 12 i el 11 no arribava mai. Ni l'enviament ni l'historial cap
     arrere el mouen; una lectura superada tampoc. Sense entrada = càrrega
     completa; 0 = fil carregat i buit. */
  const cursorRef = useRef({});
  /* R24 · Gauntlet (G-client-2) · El seq més baix del tram CONTIGU descarregat
     des del cursor cap arrere, quan la càrrega completa ha tornat una pàgina
     plena (pot quedar un forat entre el rebut i la pàgina). Sense entrada =
     cap forat: la càrrega completa ha arribat al començament visible. El
     rebut d'entrega és un prefix («tot fins a N»): no s'envia mentre el tram
     no toque `rebutFinsSeq + 1` (Codex XAT-03: rebut després dels bytes). */
  const baseContiguaRef = useRef({});
  /* Bombolles pròpies encara sense seq: pendents i fallides. */
  const [pendentsPerFil, setPendentsPerFil] = useState({});
  const pendentsRef = useRef({});
  /* Onada v1.2.25 (XAT-B01) · Els ids de les bombolles pròpies que la persona
     ha cancel·lat abans de l'ACK (cancelaPendent): executaEnviament els
     consulta abans de rural.envia i després de cada espera, i ja no les
     envia. Només en memòria i de l'àmbit.
     Gauntlet v1.2.25 (T3, VS-F2) · `intentatsRef`: els ids d'un enviament
     viu que ja ha cridat rural.envia (en vol, o esperant després d'una
     fallada sense resposta): el servidor potser ja el té.
     `eliminacionsTardanesRef`: els cancel·lats que potser ja són al servidor,
     id → { filId, intents, enCurs, rellotge, sonda, sondejant }. Des que es
     cancel·len ja no es pinten amb el text (esborratsPerATothom) i s'eliminen
     per a tothom quan el magatzem els té; si el transport acaba sense ACK,
     una lectura del fil (sondejaEliminacio) diu si el servidor el té. Cada
     canvi del Map passa per tocaTardanes (versioTardanes): l'efecte de
     l'eliminació i la marca 'xat.eliminacions' en pengen. */
  const cancellatsRef = useRef(new Set());
  const intentatsRef = useRef(new Set());
  const eliminacionsTardanesRef = useRef(new Map());
  const [versioTardanes, setVersioTardanes] = useState(0);
  const tocaTardanes = useCallback(() => setVersioTardanes((versio) => versio + 1), []);
  /* Gauntlet v1.2.25 (VS-F1) · Els ids d'eliminacions tardanes que han
     fallat del tot (el missatge torna amb el text): la costura amb Conversa,
     que els ha de traure dels seus eliminatsLocals. */
  const [eliminacionsDesfetes, setEliminacionsDesfetes] = useState(CAP);
  /* R22 (A-xat-fluxos-r1-2) · Les bombolles pròpies sense confirmar d'un àmbit
     que la sessió ha perdut SENSE eixir (la renovació ha fallat i la pestanya
     s'ha buidat, però el registre la pot tornar).
     v1.2.29 · Gauntlet r30 (X1) · I les d'un canvi d'actor de la MATEIXA persona
     (persona → entitat → persona). Forma: { persona, perAmbit: Map<ambit, pendents> }.
     Només en memòria. Tornen, en error i amb el mateix id, només quan torna el
     MATEIX àmbit (backend, persona i actor), com els esborranys (ambitEstable);
     cap altre àmbit no les veu ni les reintenta (ARQ-H01). Una altra persona o
     eixir de veres les descarten totes.
     Gauntlet v1.2.25 (VS-F3) · Només s'escriu amb posaEnRepos: mentre en
     guarda cap, una recàrrega les perdria i el registre de l'estat pendent
     ho sap ('xat.enviaments.repos'). */
  const bombollesEnReposRef = useRef(null);
  const posaEnRepos = useCallback((repos) => {
    bombollesEnReposRef.current = repos;
    if (repos) marcaEstatPendent(CLAU_PENDENT_REPOS);
    else netejaEstatPendent(CLAU_PENDENT_REPOS);
  }, []);
  /* T63.2 · Fils de pàgina que llegixes sense ser-ne participant (remot), per id. */
  const [visitants, setVisitants] = useState({});
  const visitantsRef = useRef({});
  /* Paginació cap arrere per fil: { hiHaMes, carregant } i, després d'una
     fallada, `espera` (B09, esperaDeLHistorial). */
  const [paginacio, setPaginacio] = useState({});
  /* Auditoria 261008 (B09) · Les fallades SEGUIDES de l'historial cap arrere
     per fil. Només un èxit (o un altre àmbit) les torna a zero. */
  const falladesAnticsRef = useRef({});
  /* Decisió 1 · Les càrregues d'historial cap arrere en vol, per fil, amb
     l'operació que les porta: una renovació les avorta, i l'efecte del relleu
     les torna a demanar amb l'operació nova sense eixir de «carregant». */
  const carregantAnticsRef = useRef(new Map());
  /* Gauntlet 261025_0545 (XC-01) · La lectura del fil que vola, una per fil:
     { op, deNou, promesa }. Qui en demana una altra mentre vola només la
     marca `deNou` i n'espera la mateixa promesa (vegeu carregaMissatges). */
  const lecturesFilRef = useRef(new Map());
  /* K16-XS27-A · La resincronització G-8 pendent de cada fil: filId → marca
     (un objecte nou a cada petició). Només l'esborra la lectura que la porta
     quan torna bé i s'aplica, i només si ningú no l'ha tornada a demanar
     mentre volava; si falla, la porta la lectura següent del fil, la demane
     qui la demane (sondeig, canal, reintent). Vegeu carregaMissatges. */
  const resincPendentRef = useRef(new Map());
  /* Gauntlet 261025_0545 (XC-13, XC-14) · Per fil i dins de l'àmbit: si la
     primera lectura ja ha anat bé (`carregats`) i l'avís NO bloquejant de
     l'última lectura o marca fallida (`avisosFil`), que pinta la conversa i
     no tapa la llista. `avis` continua sent només el de la llista. */
  const [carregats, setCarregats] = useState({});
  const carregatsRef = useRef({});
  const [avisosFil, setAvisosFil] = useState({});
  const avisosFilRef = useRef({});
  /* Gauntlet 261025_0545 (D5) · Per fil, si vola una lectura que la vista ha
     de saber (publicaLectura): la del fil encara sense carregar o amb avís. */
  const [llegint, setLlegint] = useState({});
  const llegintRef = useRef({});
  /* Gauntlet 261025_0545 (ordre d'enviament) · La cua d'enviaments de cada
     fil: la promesa, que mai rebutja, de l'últim enviament encuat. */
  const cuesEnviamentRef = useRef(new Map());
  /* Gauntlet 261025_0545 (D2) · Per fil, quants enviaments esperen ara la
     xarxa (XC-03) i qui de la cua vol saber quan n'hi entra un:
     { esperen, oients }. */
  const esperesXarxaRef = useRef(new Map());
  /* Últim seq del qual ja s'ha avisat (o vist) per fil, per a no repetir avisos. */
  const ultimSeqAvisat = useRef({});
  /* Revisió 261026 · La primera llista de l'àmbit és la línia base dels avisos;
     un fil que apareix DESPRÉS és una conversa nova i el seu primer missatge avisa. */
  const baseAvisosRef = useRef(false);
  const avisadorRef = useRef(null);
  const enviaMarcaRef = useRef(null);
  const agrupador = useRef(null);
  if (!agrupador.current) {
    agrupador.current = creaAgrupadorMarques((filId, seq) => enviaMarcaRef.current?.(filId, seq), MS_MARQUES);
  }

  const genFils = useRef(0);

  /* Els refs són la font de veritat per als camins asíncrons; l'estat, per al render.
     Auditoria 261007 (B) · Els fils també: `filsRef` s'escriu alhora que
     l'estat, i no en un efecte posterior. El sondeig de la llista compara la
     resposta amb `filsRef` per a no cridar setFils si res no ha canviat; amb
     una còpia que arribava un render tard, una marca local o un enviament
     recent podien semblar «iguals» al servidor i quedar-se sense corregir. */
  const mutaFils = useCallback((fn) => {
    const nou = fn(filsRef.current);
    if (nou === filsRef.current) return;
    filsRef.current = nou;
    setFils(nou);
  }, []);
  const mutaMissatges = useCallback((fn) => {
    const nou = fn(missatgesRef.current);
    missatgesRef.current = nou;
    setMissatgesPerFil(nou);
  }, []);
  const mutaPendents = useCallback((fn) => {
    const nou = fn(pendentsRef.current);
    pendentsRef.current = nou;
    setPendentsPerFil(nou);
  }, []);
  /* Onada v1.2.25 (XAT-B02) · Les bombolles pròpies sense ACK (pendents i
     fallides) només viuen en memòria: una recàrrega les perd. Mentre n'hi ha
     cap, el registre de l'estat pendent ho sap i la recuperació de
     desplegament no recarrega sola (com els esborranys, esborranys.js). Sense
     cap (confirmades, descartades o eliminades), en desmuntar i en canviar de
     persona (l'àmbit nou buida pendentsPerFil), la marca se'n va. Desar la
     cua al dispositiu és decisió del Mestre. */
  useEffect(() => {
    if (!Object.values(pendentsPerFil).some((llista) => llista?.length)) return undefined;
    marcaEstatPendent(CLAU_PENDENT_ENVIAMENTS);
    return () => netejaEstatPendent(CLAU_PENDENT_ENVIAMENTS);
  }, [pendentsPerFil]);
  /* Gauntlet v1.2.25 (VS-F2) · Una bombolla cancel·lada que potser ja és al
     servidor ja no és pendent, però la seua eliminació per a tothom només viu
     en memòria: una recàrrega la perdria i el missatge es quedaria amb el
     text per a tothom. Mentre n'hi ha cap d'armada, també es marca. */
  useEffect(() => {
    if (!eliminacionsTardanesRef.current.size) return undefined;
    marcaEstatPendent(CLAU_PENDENT_ELIMINACIONS);
    return () => netejaEstatPendent(CLAU_PENDENT_ELIMINACIONS);
  }, [versioTardanes]);
  /* En desmuntar, ni les bombolles en repòs (VS-F3) ni els rellotges de les
     eliminacions tardanes (VS-F1) no es queden. */
  useEffect(() => {
    const tardanes = eliminacionsTardanesRef.current;
    return () => {
      netejaEstatPendent(CLAU_PENDENT_REPOS);
      for (const entrada of tardanes.values()) clearTimeout(entrada.rellotge);
    };
  }, []);
  const mutaVisitants = useCallback((fn) => {
    const nou = fn(visitantsRef.current);
    if (nou === visitantsRef.current) return;
    visitantsRef.current = nou;
    setVisitants(nou);
  }, []);
  /* Gauntlet 261025_0545 (XC-13, XC-14) · Els dos mapes per fil, amb la
     mateixa regla: si res no canvia, cap render. */
  const marcaCarregat = useCallback((filId) => {
    if (carregatsRef.current[filId]) return;
    carregatsRef.current = { ...carregatsRef.current, [filId]: true };
    setCarregats(carregatsRef.current);
  }, []);
  /* Gauntlet 261025_0545 (D5) · Publica si vola una lectura del fil, només
     quan la vista en pot pintar alguna cosa: el fil encara sense carregar
     («Carregant la conversa…») o amb avís (el botó de tornar-ho a provar,
     ocupat). Un fil ja carregat i sense avís no es publica: el sondeig no
     repinta la conversa cada 5 o 30 s per a res (Auditoria 261007, B).
     Publicada una vegada, es queda fins que la lectura acaba. */
  const publicaLectura = useCallback((filId) => {
    const ara = llegintRef.current[filId] === true;
    const importa = Object.hasOwn(avisosFilRef.current, filId) || carregatsRef.current[filId] !== true;
    const nou = lecturesFilRef.current.has(filId) && (ara || importa);
    if (nou === ara) return;
    const seguent = { ...llegintRef.current };
    if (nou) seguent[filId] = true;
    else delete seguent[filId];
    llegintRef.current = seguent;
    setLlegint(seguent);
  }, []);
  /* Gauntlet 261025_0545 (D5) · L'avís porta de quina operació ve: 'lectura'
     (els missatges o l'historial) o 'marca' (la de lectura), perquè la vista
     no diga d'una marca fallida que no s'ha pogut carregar la conversa. Si
     arriba mentre vola una lectura, ara la vista l'ha de saber. */
  const posaAvisFil = useCallback((filId, text, tipus) => {
    const previ = avisosFilRef.current[filId];
    if (previ?.text !== text || previ?.tipus !== tipus) {
      avisosFilRef.current = { ...avisosFilRef.current, [filId]: { text, tipus } };
      setAvisosFil(avisosFilRef.current);
    }
    publicaLectura(filId);
  }, [publicaLectura]);
  const llevaAvisFil = useCallback((filId) => {
    if (!Object.hasOwn(avisosFilRef.current, filId)) return;
    const nou = { ...avisosFilRef.current };
    delete nou[filId];
    avisosFilRef.current = nou;
    setAvisosFil(nou);
  }, []);
  useEffect(() => () => agrupador.current?.cancela(), []);
  /* Gauntlet 261025_0545 (MISSED P3) · La marca que esperava l'agrupació
     (MS_MARQUES) es perdia si la pàgina s'amagava o es tancava abans. Ara ix
     quan la pestanya s'amaga (l'últim moment fiable, sobretot al mòbil) i en
     'pagehide'. Un canvi d'àmbit continua cancel·lant-les (la purga: mai les
     d'A com a B), i desmuntar també, perquè l'operació ja és avortada. */
  useEffect(() => {
    if (typeof window === 'undefined' || typeof document === 'undefined') return undefined;
    const buida = () => agrupador.current?.buidaTot();
    const alAmagar = () => { if (document.hidden) buida(); };
    window.addEventListener('pagehide', buida);
    document.addEventListener('visibilitychange', alAmagar);
    return () => {
      window.removeEventListener('pagehide', buida);
      document.removeEventListener('visibilitychange', alAmagar);
    };
  }, []);

  const registraAvisador = useCallback((fn) => { avisadorRef.current = fn; }, []);

  /* Gauntlet 261030 (cicle 2, Codex C3) · La generació de persona dels avisos
     natius. Puja cada vegada que canvia la persona o el backend (clauPersona),
     també en eixir (joId null) i en tornar a entrar: A → null → A en són dos.
     Una renovació del JWT no la mou. Cada avís natiu la captura quan naix
     (avisaSiCal) i l'adaptador la torna a mirar just abans del schedule: el
     d'A ja no ix si mentrestant A ha eixit o ha entrat B. I en eixir o canviar
     de persona, els avisos que ja són a la barra se'n van (eren d'A). */
  const avisosPersonaRef = useRef({ clau: clauPersona, joId, generacio: 0 });
  useLayoutEffect(() => {
    const previ = avisosPersonaRef.current;
    if (previ.clau === clauPersona) return;
    avisosPersonaRef.current = { clau: clauPersona, joId, generacio: previ.generacio + 1 };
    if (previ.joId) netejaAvisosNatius();
  }, [clauPersona, joId]);

  /* Avisa una sola vegada per seq nou d'una altra persona (XAT-J01). El primer
     valor d'un fil és la línia base: en arrencar no s'avisa de res.
     Onada 6 (tasca 12) · Amb la IAIA apagada, el seu xat no avisa: la línia
     base avança igual, i en tornar-la a encendre no arriba cap avís vell. */
  const avisaSiCal = useCallback((filId, seq, autorId, nom) => {
    const s = Number(seq) || 0;
    let previ = ultimSeqAvisat.current[filId];
    if (previ === undefined) {
      ultimSeqAvisat.current[filId] = s;
      if (!baseAvisosRef.current) return;
      previ = 0;
    }
    if (s <= previ) return;
    ultimSeqAvisat.current[filId] = s;
    if (!autorId || autorId === joId) return;
    /* Fase D (261020, tasca 2) · De qui has bloquejat, cap avís: la línia
       base avança igual, i desbloquejar no en porta cap de vell. */
    if (bloquejatRef.current(autorId)) return;
    if (iaiaApagadaRef.current) {
      const fil = filsRef.current.find((f) => f.id === filId) || visitantsRef.current[filId];
      if (esXatDeLaIAIA(fil)) return;
    }
    /* 261026 (prompt 261026_1615, tasca 3) · Un xat silenciat o arxivat no fa
       sonar el telèfon (com el comptador, que tampoc no els suma): l'avís
       natiu, no; el toast de dins de l'App, com sempre. */
    const fil = filsRef.current.find((f) => f.id === filId) || visitantsRef.current[filId];
    /* Gauntlet 261030 (cicle 2, Codex C3) · L'avís és d'esta generació de persona. */
    const generacio = avisosPersonaRef.current.generacio;
    const deLaPersona = () => !desmuntat.current && avisosPersonaRef.current.generacio === generacio;
    /* B8C-5 · El silenci en memòria (sense servidor) mana sobre el de la fila. */
    const silenciat = estatSilenciLocal(silencisLocalsRef.current, filId, Date.now()) ?? Boolean(fil?.silenciat);
    const arxivat = estatArxivatLocal(arxivatsLocalsRef.current, filId) ?? Boolean(fil?.arxivat);
    avisadorRef.current?.(nom, filId, { silenciat: silenciat || arxivat, vigent: deLaPersona });
  }, [joId]);

  /* Decisió 1 · Desmuntar tanca l'àmbit: els getters guardats tornen buit i
     les accions que esperaven el relleu reben null. Declarat abans de l'efecte
     de l'operació: en el doble muntatge de StrictMode es torna a obrir primer. */
  useLayoutEffect(() => {
    desmuntat.current = false;
    return () => {
      desmuntat.current = true;
      operacio.current?.passa(null);
      cablejatRural.current?.tanca();
      cablejatRural.current = null;
    };
  }, []);

  // Purga física després del render. El value oculta l'estat anterior des del
  // primer render, abans que React execute este efecte o les seues neteges.
  // Decisió 1 del Mestre (261007) · Només quan canvia l'àmbit de DADES
  // (backend, persona o actor). Una renovació del JWT (o una config nova del
  // mateix backend) només canvia l'operació: avorta les peticions en vol (la
  // neteja de l'efecte anterior), n'obri una de nova i els efectes que en
  // pengen tornen a demanar la llista, el fil obert per seq, l'historial en
  // vol i el canal de temps real. Fils, missatges, cursors, paginació,
  // bombolles, visitants, avisos ja fets, marques i `filActiu` es queden.
  useLayoutEffect(() => {
    const previa = operacio.current;
    const renovacio = previa?.token.ambit === token.ambit;
    const op = novaOperacio(token, renovacio ? previa.llinatge : {});
    operacio.current = op;
    cablejatRural.current?.revalida();
    opDelToken.current.set(token, op);
    if (renovacio) {
      /* R30.2 · El servei seguix els transports en vol del mateix llinatge:
         la bombolla continua pendent i l'ACK arriba a l'operació vigent.
         Les esperes de reintent sense transport s'interrompen com abans;
         el reintent manual conserva id i retiraConfirmats evita duplicats. */
      mutaPendents((previs) => cablejatRural.current?.interromp(previs) ?? interromEnviaments(previs));
    } else {
      /* R22 (A-xat-fluxos-r1-2) · Una renovació fallida amb el JWT ja caducat
         (sense cobertura) buida la pestanya: el xat veu la persona a null i
         purgava la bombolla que esperava la xarxa, sense cap avís. Si la sessió
         s'ha perdut sense eixir (sessioRecuperable: el registre la pot tornar),
         les bombolles pròpies es guarden en memòria, en error com en una
         renovació (interromEnviaments), i tornen quan torna el mateix àmbit.
         Eixir de veres (el registre s'esborra) o una altra persona les obliden.
         v1.2.29 · Gauntlet r30 (X1) · Un canvi d'actor de la mateixa persona
         també les guarda, per àmbit: cadascuna torna només al seu actor. */
      const perduda = Boolean(previa?.token.jo) && !token.jo;
      const canviActor = Boolean(previa?.token.jo && token.jo) && previa.token.persona === token.persona;
      const propies = perduda || canviActor ? interromEnviaments(pendentsRef.current) : null;
      if ((token.jo && bombollesEnReposRef.current && bombollesEnReposRef.current.persona !== token.persona)
        || (perduda && !sessioRecuperable())) posaEnRepos(null);
      if (propies && Object.values(propies).some((llista) => llista?.length) && (canviActor || sessioRecuperable())) {
        const perAmbit = new Map(bombollesEnReposRef.current?.persona === previa.token.persona ? bombollesEnReposRef.current.perAmbit : []);
        perAmbit.set(previa.token.ambit, propies);
        posaEnRepos({ persona: previa.token.persona, perAmbit });
      }
      const recuperades = token.jo ? bombollesEnReposRef.current?.perAmbit.get(token.ambit) ?? null : null;
      if (recuperades) {
        const perAmbit = new Map(bombollesEnReposRef.current.perAmbit);
        perAmbit.delete(token.ambit);
        posaEnRepos(perAmbit.size ? { persona: bombollesEnReposRef.current.persona, perAmbit } : null);
      }
      setFils([]);
      filsRef.current = [];
      diaFilsRef.current = null;
      setMissatgesPerFil({});
      missatgesRef.current = {};
      cursorRef.current = {};
      baseContiguaRef.current = {};
      setPendentsPerFil(recuperades || {});
      pendentsRef.current = recuperades || {};
      /* Onada v1.2.25 (XAT-B01) · Ni les cancel·lacions ni les eliminacions tardanes passen a l'àmbit nou. */
      cancellatsRef.current.clear();
      if (eliminacionsTardanesRef.current.size) {
        for (const entrada of eliminacionsTardanesRef.current.values()) clearTimeout(entrada.rellotge);
        eliminacionsTardanesRef.current.clear();
        tocaTardanes();
      }
      setEliminacionsDesfetes(CAP);
      setVisitants({});
      visitantsRef.current = {};
      setPaginacio({});
      carregantAnticsRef.current.clear();
      falladesAnticsRef.current = {};
      ultimSeqAvisat.current = {};
      baseAvisosRef.current = false;
      agrupador.current?.cancela();
      /* Gauntlet 261025_0545 · Ni les lectures i els enviaments encuats, ni
         els fils ja carregats o els seus avisos passen a l'àmbit nou. */
      lecturesFilRef.current.clear();
      resincPendentRef.current.clear();
      cuesEnviamentRef.current.clear();
      carregatsRef.current = {};
      setCarregats({});
      avisosFilRef.current = {};
      setAvisosFil({});
      /* Gauntlet 261025_0545 (D2, D5) · Ni les esperes de xarxa ni les lectures publicades. */
      esperesXarxaRef.current.clear();
      llegintRef.current = {};
      setLlegint({});
      setFilActiu(null);
      setAvis(null);
      /* B04 · L'àmbit nou encara no ha carregat cap llista. */
      llistaCarregadaRef.current = false;
      falladesLlistaRef.current = 0;
      reintentableLlistaRef.current = true;
      setLlistaFresca(true);
      setAvisLlista(null);
      /* B8C-5 · Els silencis en memòria eren de l'àmbit d'abans (la persona, l'actor o el backend). */
      mutaSilencisLocals((mapa) => (mapa.size ? new Map() : mapa));
      mutaArxivatsLocals((mapa) => (mapa.size ? new Map() : mapa));
      const esborratsInicials = modeDades !== 'remote' && joId ? llegixEsborratsSessioLocal(clauPersona) : {};
      esborratsPerATothomRef.current = esborratsInicials;
      setEsborratsPerATothom(esborratsInicials);
      setEstat(joId ? 'loading' : 'ready');
    }
    setTokenEstat(token);
    /* Qui esperava el relleu (despresDelRelleu, enviaMarca) continua amb
       l'operació nova si és el mateix àmbit; si no, rep null. */
    previa?.passa(renovacio ? op : null);
    return () => { op.controller.abort(); };
  }, [token, joId, modeDades, clauPersona, mutaPendents, mutaSilencisLocals, mutaArxivatsLocals, posaEnRepos, tocaTardanes]);

  /* ── Llista de fils ──
     Torna true si s'ha aplicat, false si ha fallat (o l'àmbit ja no és el
     mateix) i null si una càrrega posterior l'ha superada.
     Auditoria 261007 (B) · Una càrrega superada no és una fallada: el sondeig
     només espaia el tic següent amb `false`. Abans, una recàrrega de la
     llista mentre el tic era en vol el portava de 25 s a 250 s. Obrir una
     conversa o un «Comentar» no hi arribava: naveguen a /xat/<filId>, el fil
     obert canvia i el sondeig es torna a armar a 25 s. Els camins comprovats
     que recarreguen sense navegar són tres: «Connectar» amb diversos
     destinataris (useAplicaAbast.js, creaFil en sèrie), el primer missatge
     com a visitant d'un fil de pàgina (executaEnviament) i el «Reintentar»
     de la cerca global (useCercaGlobal.js), que no llig el valor de tornada. */
  /* R24 · xat_entrega (P0-2) · Entrega en segon pla: després d'aplicar la
     llista, i només en remot, es descarreguen (seqüencialment, com a molt
     cinc) les converses amb novetats que l'aplicació encara no té. El rebut
     l'escriu carregaMissatges DESPRÉS de rebre els bytes (XC-05): ✓✓ gris =
     «ha arribat a l'aplicació». Mai es marca cap lectura: la lectura
     continua sent de la bombolla visible (Conversa). No bloqueja la llista. */
  const entregaEnSegonPla = useCallback((llista, op) => {
    if (entregaEnCursRef.current) return;
    if (intentsEntregaRef.current.op !== op) intentsEntregaRef.current = { op, perFil: new Map() };
    const intents = intentsEntregaRef.current.perFil;
    const candidats = filsPerEntregar(llista, {
      actiuId: filActiuRef.current, cursors: cursorRef.current, bloquejat: (id) => bloquejatRef.current(id),
      intentats: intents, ara: Date.now()
    });
    if (!candidats.length) return;
    entregaEnCursRef.current = true;
    void (async () => {
      try {
        for (const fil of candidats) {
          if (!vigent(op)) return;
          if (fil.id === filActiuRef.current || esVisitant(visitantsRef.current, fil.id)) continue;
          const ok = await carregaMissatgesRef.current?.(fil.id);
          if (!vigent(op)) return;
          /* G-client-1 · Arribat a ultimSeq: res a recordar (el cursor ja el
             trau). Acceptada però curta (caducats): fora fins que ultimSeq
             canvie. Fallada: fora 30 s, 60 s, 120 s… (sostre 30 min). */
          const ultimSeq = Number(fil.ultimSeq) || 0;
          if (ok === true) {
            if ((cursorRef.current[fil.id] ?? 0) >= ultimSeq) intents.delete(fil.id);
            else intents.set(fil.id, { ultimSeq });
          } else if (ok === false) {
            const fallades = (intents.get(fil.id)?.fallades ?? 0) + 1;
            const espera = Math.min(ESPERA_ENTREGA_MAXIMA_MS, ESPERA_ENTREGA_BASE_MS * 2 ** (fallades - 1));
            intents.set(fil.id, { ultimSeq, fallades, finsA: Date.now() + espera });
          }
        }
      } finally {
        entregaEnCursRef.current = false;
      }
    })();
  }, [vigent]);

  const carregaFils = useCallback(async () => {
    const op = captura();
    if (!vigent(op)) return false;
    const lecturaAvisos = capturaLecturaAvisosPush(joId);
    const meua = ++genFils.current;
    if (!joId) {
      mutaFils((previs) => (previs.length ? [] : previs));
      setEstat('ready');
      return false;
    }

    try {
      await hostReady(op.controller.signal);
      if (!vigent(op)) return false;
      sincronitzaXifrat();
      const bruts = await loadFils({ ...config, signal: op.controller.signal });
      if (!vigent(op)) return false;
      if (meua !== genFils.current) return null;
      /* Auditoria 261007 (B) · La marca de lectura que la interfície ja ha
         fet (pendent, en vol o confirmada a l'agrupador) es torna a aplicar
         sobre la resposta del servidor: un sondeig que ha eixit abans de la
         marca no torna a encendre la pastilla. Sense marca, el mateix fil. */
      /* v1.2.28 · C1 · Els cursors dels altres no retrocedixen (missatges.js · cursorsAltresMonotons). */
      const anteriors = new Map((filsRef.current || []).map((f) => [f.id, f]));
      const nous = (Array.isArray(bruts) ? bruts : [])
        .map((f) => cursorsAltresMonotons(aplicaMarcaLocal(mapejaFil(f), agrupador.current.marcatFins(f.id)), anteriors.get(f.id)));
      /* Auditoria 261007 (B) · Si la llista és la mateixa, ni setFils ni cap
         derivat nou: el sondeig de cada 25 s no repinta el xat per a res. Els
         avisos i la neteja de visitants es fan igualment. El «no llegit»
         manual apagat a l'instant (marcaLlegides) no passa per l'agrupador:
         la llista es dona per diferent i mana el servidor, com fins ara.
         Llevat d'un canvi de dia: les etiquetes de temps es calculen amb
         l'hora del render («14:32», «Ahir» o el dia de la setmana a
         FilaConversa; «Hui» i «Ahir» a SeparadorDia) i el xat no té cap
         rellotge propi; qui les refrescava era el sondeig, que repintava
         sempre. El primer sondeig del dia nou (passada la mitjanit, o en
         tornar a la pestanya l'endemà) aplica la llista encara que siga
         equivalent; amb els fils es tornen a calcular missatgesDerivats i
         es repinten la llista i la conversa oberta. */
      const dia = clauDia(new Date());
      if (dia !== diaFilsRef.current || !filsEquivalents(filsRef.current, nous)) {
        diaFilsRef.current = dia;
        mutaFils(() => nous);
        quietesLlistaRef.current = 0;
      } else {
        quietesLlistaRef.current += 1;
      }
      /* Un visitant que ja torna a la llista ja hi participa. */
      const ids = new Set(nous.map((f) => f.id));
      mutaVisitants((previs) => (Object.keys(previs).some((id) => ids.has(id))
        ? Object.fromEntries(Object.entries(previs).filter(([id]) => !ids.has(id)))
        : previs));
      setAvis(null);
      llistaCarregadaRef.current = true;
      falladesLlistaRef.current = 0;
      reintentableLlistaRef.current = true;
      setLlistaFresca(true);
      setAvisLlista(null);
      if (modeDades === 'remote' && sumaNoLlegits(nous) === 0) confirmaZeroAvisosPush(lecturaAvisos);
      for (const f of nous) avisaSiCal(f.id, f.ultimSeq, f.ultimAutorId, f.name);
      baseAvisosRef.current = true;
      if (modeDades === 'remote') entregaEnSegonPla(nous, op);
      return true;
    } catch (error) {
      if (!vigent(op)) return false;
      if (meua !== genFils.current) return null;
      /* No es propaga a `status`. Vegeu la capçalera del fitxer. */
      const text = error?.message || 'No s\'han pogut carregar les converses.';
      falladesLlistaRef.current += 1;
      reintentableLlistaRef.current = error?.retriable === true;
      setLlistaFresca(false);
      reprogramaLlistaRef.current?.();
      /* Auditoria 261008 (B04) · Amb cobertura rural intermitent, un sol
         sondeig fallit buidava la llista i convertia la conversa oberta en un
         404. Si la llista ja s'havia carregat bé, es conserva (fils i
         filsRef) i l'avís no la tapa. Només es buida si encara no s'ha
         carregat mai, o amb l'esquema del xat sense aplicar ('ESQUEMA'). */
      if (llistaCarregadaRef.current && error?.code !== 'ESQUEMA') {
        setAvisLlista(text);
        return false;
      }
      setAvisLlista(null);
      setAvis(text);
      filsRef.current = [];
      setFils([]);
      return false;
    } finally {
      if (vigent(op) && meua === genFils.current) setEstat('ready');
    }
  }, [joId, modeDades, config, captura, vigent, sincronitzaXifrat, avisaSiCal, mutaFils, mutaVisitants, entregaEnSegonPla]);

  /* ── Missatges d'un fil: complet la primera vegada, incremental (despresDeSeq) després ──
     Torna true o false com carregaFils.
     Gauntlet 261025_0545 (XC-01) · Una sola lectura en vol per fil. Abans,
     cada crida (cada avís del canal) superava la que volava i en llençava la
     resposta: amb avisos més seguits que una volta de xarxa, la conversa
     oberta no rebia res fins que la ràfega parava, i cada avís era una
     petició. Ara, si n'hi ha una en vol, la crida només la marca `deNou` i
     n'espera la mateixa promesa; la lectura que torna S'APLICA sempre
     (avança el cursor) i, si estava marcada, se'n fa UNA més. L'única guarda
     de generació que queda és la de l'operació (vigent): una renovació o un
     altre àmbit. Els avisos no es filtren pel seq: el cursor no sap si el
     forat ja és ple (el missatge propi confirmat no el mou, vegeu cursorRef).
     Gauntlet 261025_0545 (XC-02) · Mentre una lectura incremental torna plena,
     se'n demana la pàgina següent, cada una aplicada, fins a MAX_PAGINES_NOUS;
     abans, cada tic en portava 100 i un fil ja visitat amb 350 de nous tardava
     més d'un minut a arribar al final. L'adaptador no canvia. */
  const rebutsEntregaRef = useRef(creaEmissorRebutsEntrega(marcaLlegit));

  /* cl27 (G-8) · `resinc` (obrir el fil, renovació, despertar): la primera
     pàgina torna a llegir els 49 seq de davall del cursor, perquè un esborrat
     remot (UPDATE sense seq nou ni avís) buide el text. La marca va al fil
     (resincPendentRef): també la porta qui s'apega a una que ja vola.
     K16-XS27-A · Abans anava a la lectura i es gastava en enviar-la: si la
     lectura d'obrir o de renovar fallava, ja no la reprenia ningú. */
  const carregaMissatges = useCallback((filId, resinc) => {
    const op = captura();
    if (!filId || !joId || !vigent(op)) return Promise.resolve(false);
    if (resinc) resincPendentRef.current.set(filId, {});
    const enVol = lecturesFilRef.current.get(filId);
    if (enVol && enVol.op === op) {
      enVol.deNou = true;
      return enVol.promesa;
    }
    const lectura = { op, deNou: false, promesa: null };
    lecturesFilRef.current.set(filId, lectura);
    /* Gauntlet 261025_0545 (D5) · llegintFil, si la vista l'ha de saber. */
    publicaLectura(filId);

    /* Una lectura, aplicada: { ok, plena }. */
    const llegix = async () => {
      /* Auditoria 261007 (B) · El cursor de servidor (cursorRef), mai el seq
         màxim del magatzem: el missatge propi confirmat no el mou. */
      const desDe = cursorRef.current[filId] ?? null;
      const incremental = desDe != null;
      /* R32 (xat_tros_paralel) · El tros rural vola en paral·lel amb la lectura.
         Si el navegador sap que no hi ha xarxa (navigator.onLine fals), no es
         demana fins que hi ha una lectura bona, com abans: el navegador pot
         recordar un import() fallit fins que es recarrega la pàgina. */
      const rural = globalThis.navigator?.onLine === false ? null : carregaRural().catch(() => null);
      try {
        await hostReady(op.controller.signal);
        if (!vigent(op)) return { ok: false, plena: false };
        sincronitzaXifrat();
        const opcions = { ...config, signal: op.controller.signal };
        /* K16-XS27-B · La finestra de resincronització no es menja la pàgina
           dels nous: el límit la cobreix (com a molt 49) més LIMIT_PAGINA,
           dins del sostre de l'adaptador (100). Sense resincronització, el
           límit per defecte de sempre. */
        const marcaResinc = resincPendentRef.current.get(filId);
        let limitPagina = LIMIT_PAGINA;
        if (incremental) {
          opcions.despresDeSeq = marcaResinc ? (desDe > 49 ? desDe - 49 : 0) : desDe;
          if (marcaResinc) opcions.limit = limitPagina = LIMIT_PAGINA + desDe - opcions.despresDeSeq;
        }
        if (esVisitant(visitantsRef.current, filId)) opcions.visitant = true;
        const bruts = await loadMissatges(filId, opcions);
        if (!vigent(op)) return { ok: false, plena: false };
        /* R32 · La projecció rural arriba, si pot, abans del primer pintat;
           una lectura bona es pinta igualment encara que el tros no arribe
           (XC-03/B04): sense cablejat, els combinats tal qual.
           R32 (xat_tros_paralel) · Ni lent ni penjat: com a molt el sostre. Si
           venç, es pinta sense projecció i el tros, quan arriba, la porta.
           Cap de les dues promeses rebutja: el rellotge es para en acabar. */
        let rellotge;
        await Promise.race([rural ?? carregaRural().catch(() => null),
          new Promise((resolve) => { rellotge = setTimeout(resolve, SOSTRE_TROS_RURAL_MS); })]);
        clearTimeout(rellotge);
        if (!vigent(op)) return { ok: false, plena: false };
        if (!cablejatRural.current) pintatSenseRural.current = true;
        const nous = (Array.isArray(bruts) ? bruts : []).map((m) => mapejaMissatge(m, joId));
        /* Auditoria 261007 (B) · Només una lectura acceptada avança el cursor, i
           mai cap arrere. Una càrrega completa sense cap missatge el deixa a 0
           (cursor vàlid per a xat_nous): un fil buit no torna a fer una càrrega
           completa a cada sondeig. */
        const maxim = seqMaxim(nous);
        cursorRef.current[filId] = incremental ? Math.max(desDe, maxim ?? desDe) : (maxim ?? 0);
        /* G-client-2 · Una càrrega completa amb la pàgina plena pot deixar un
           forat per davall (120 nous, en torna 71..120): el tram contigu
           comença al seu seq mínim. Una de no plena ja ha arribat al
           començament visible. La incremental no hi canvia res. */
        if (!incremental) {
          if (nous.length >= LIMIT_PAGINA) baseContiguaRef.current[filId] = seqMinim(nous);
          else delete baseContiguaRef.current[filId];
        }
        // XC-05: els bytes ja han arribat; açò no marca cap bombolla com a llegida.
        if (filId !== ID_FIL_DE_MOSTRA_DE_JAVI && !esVisitant(visitantsRef.current, filId)
          && rebutSenseForat(baseContiguaRef.current[filId], filsRef.current.find((f) => f.id === filId))) {
          void rebutsEntregaRef.current.rebut(filId, cursorRef.current[filId], {
            config, signal: op.controller.signal, vigent: () => vigent(op)
          });
        }
        /* Gauntlet 261025_0545 (XC-13, XC-14) · El fil ja s'ha llegit bé una
           vegada en este àmbit, i l'avís d'una lectura fallida se'n va. */
        /* K16-XS27-A · La resincronització que portava ja és feta (una
           completa també la fa), si no l'han tornada a demanar mentre volava. */
        if (resincPendentRef.current.get(filId) === marcaResinc) resincPendentRef.current.delete(filId);
        marcaCarregat(filId);
        llevaAvisFil(filId);
        /* Auditoria 261007 (B) · Un sondeig incremental sense res nou no muta
           res: ni el magatzem ni els derivats, ni la conversa oberta es repinta
           cada 5 o 30 s per a res. El separador «Hui»/«Ahir» del dia nou el
           porta el sondeig de la llista (vegeu carregaFils). */
        if (incremental && !nous.length) return { ok: true, plena: false };
        /* Gauntlet 261025_0545 (Codex C0545-X3) · La càrrega completa ja no
           buida el magatzem: hi conserva els confirmats PROPIS que han arribat
           mentre volava (seq més alt que el màxim de la pàgina), que abans
           desapareixien fins al sondeig següent. El cursor el continua
           governant la lectura (maxim): el forat d'abans del meu ja arribarà.
           Si la pàgina porta el mateix id, mana la pàgina (un esborrat, també). */
        mutaMissatges((previs) => ({
          ...previs,
          [filId]: fusionaPerSeq(
            incremental ? previs[filId] || []
              : (previs[filId] || []).filter((m) => m.seq != null && m.seq > (maxim ?? 0)),
            nous
          )
        }));
        /* Un pendent que el servidor ja torna amb el seu id és un missatge confirmat. */
        mutaPendents((previs) => retiraConfirmats(previs, filId, nous));
        if (incremental) {
          for (const m of nous) avisaSiCal(filId, m.seq, m.usuariId, m.author);
        } else {
          setPaginacio((previs) => ({ ...previs, [filId]: { hiHaMes: nous.length >= LIMIT_PAGINA, carregant: false } }));
          if (maxim != null) ultimSeqAvisat.current[filId] = Math.max(ultimSeqAvisat.current[filId] || 0, maxim);
        }
        return { ok: true, plena: incremental && nous.length >= limitPagina };
      } catch (error) {
        if (!vigent(op)) return { ok: false, plena: false };
        /* Gauntlet 261025_0545 (XC-13) · Abans, `avis`: l'error que TAPA la
           llista de converses fins al sondeig bo següent. Ara és un avís del
           fil, que no bloqueja res i se'n va amb la lectura bona següent. */
        posaAvisFil(filId, error?.message || 'No s\'han pogut carregar els missatges.', 'lectura');
        return { ok: false, plena: false };
      }
    };

    lectura.promesa = (async () => {
      try {
        for (let pagines = 1; ; pagines += 1) {
          lectura.deNou = false;
          const { ok, plena } = await llegix();
          if (!vigent(op)) return false;
          /* XC-01 · L'han tornada a demanar mentre volava: una lectura més. */
          if (lectura.deNou) { pagines = 0; continue; }
          /* XC-02 · Una pàgina plena, la següent, fins a MAX_PAGINES_NOUS. */
          if (!ok || !plena || pagines >= MAX_PAGINES_NOUS) return ok;
        }
      } finally {
        /* Una lectura d'una operació avortada no esborra la que ja vola amb la nova. */
        if (lecturesFilRef.current.get(filId) === lectura) lecturesFilRef.current.delete(filId);
        publicaLectura(filId);
      }
    })();
    return lectura.promesa;
  }, [joId, config, captura, vigent, sincronitzaXifrat, avisaSiCal, mutaMissatges, mutaPendents, marcaCarregat, posaAvisFil, llevaAvisFil, publicaLectura, carregaRural]);
  carregaMissatgesRef.current = carregaMissatges;

  /* ── Historial cap arrere (XAT-A23): abansDeSeq = el seq mínim carregat ── */
  const carregaMesAntics = useCallback(async (filId) => {
    const op = captura();
    if (!filId || filId === ID_FIL_DE_MOSTRA_DE_JAVI || !joId || !vigent(op)) return false;
    /* Decisió 1 · Només bloqueja una càrrega de l'operació vigent: la que una
       renovació ha avortat ja no compta, i el relleu la torna a demanar. */
    const enCurs = carregantAnticsRef.current.get(filId);
    if (enCurs && vigent(enCurs)) return false;
    const minim = seqMinim(missatgesRef.current[filId] || []);
    if (minim == null) return carregaMissatges(filId);

    carregantAnticsRef.current.set(filId, op);
    setPaginacio((previs) => ({ ...previs, [filId]: { hiHaMes: previs[filId]?.hiHaMes ?? true, carregant: true } }));
    try {
      await hostReady(op.controller.signal);
      if (!vigent(op)) return false;
      sincronitzaXifrat();
      const opcions = { ...config, signal: op.controller.signal, abansDeSeq: minim, limit: LIMIT_PAGINA };
      if (esVisitant(visitantsRef.current, filId)) opcions.visitant = true;
      const bruts = await loadMissatges(filId, opcions);
      if (!vigent(op)) return false;
      const antics = (Array.isArray(bruts) ? bruts : []).map((m) => mapejaMissatge(m, joId));
      mutaMissatges((previs) => ({ ...previs, [filId]: fusionaPerSeq(previs[filId] || [], antics) }));
      /* G-client-2 · L'historial cap arrere allarga el tram contigu; una pàgina
         no plena arriba al començament i tanca el forat. Si el tanca, el rebut
         que faltava ix ara (el cursor no s'ha mogut). */
      if (baseContiguaRef.current[filId] != null) {
        if (antics.length < LIMIT_PAGINA) delete baseContiguaRef.current[filId];
        else baseContiguaRef.current[filId] = Math.min(baseContiguaRef.current[filId], seqMinim(antics) ?? Infinity);
        const cursor = cursorRef.current[filId];
        if (Number.isSafeInteger(cursor) && cursor > 0 && !esVisitant(visitantsRef.current, filId)
          && rebutSenseForat(baseContiguaRef.current[filId], filsRef.current.find((f) => f.id === filId))) {
          void rebutsEntregaRef.current.rebut(filId, cursor, { config, signal: op.controller.signal, vigent: () => vigent(op) });
        }
      }
      /* B09 · El primer èxit reinicia el comptador i lleva l'espera. */
      delete falladesAnticsRef.current[filId];
      setPaginacio((previs) => ({ ...previs, [filId]: { hiHaMes: antics.length >= LIMIT_PAGINA, carregant: false } }));
      /* Gauntlet 261025_0545 (XC-13) · Una lectura bona del fil lleva el seu avís. */
      llevaAvisFil(filId);
      return true;
    } catch (error) {
      if (!vigent(op)) return false;
      /* Gauntlet 261025_0545 (XC-13) · Avís del fil, no `avis`: no tapa la llista. */
      posaAvisFil(filId, error?.message || 'No s\'ha pogut carregar l\'historial.', 'lectura');
      /* Auditoria 261008 (B09) · Sense xarxa, la crida falla en mil·lisegons
         i l'observador de Conversa, que es tornava a crear amb `carregant`,
         la tornava a demanar a l'instant: un bucle de peticions. Cada fallada
         seguida porta ara una espera (esperaDeLHistorial) que l'observador
         respecta; a la tercera, o amb un error no reintentable, només el
         botó o la xarxa que torna. */
      const fallades = (falladesAnticsRef.current[filId] || 0) + 1;
      falladesAnticsRef.current[filId] = fallades;
      const espera = esperaDeLHistorial(fallades, error?.retriable === true);
      setPaginacio((previs) => ({ ...previs, [filId]: { hiHaMes: previs[filId]?.hiHaMes ?? true, carregant: false, espera } }));
      return false;
    } finally {
      /* La d'una operació avortada no esborra la que el relleu ja ha llançat. */
      if (carregantAnticsRef.current.get(filId) === op) carregantAnticsRef.current.delete(filId);
    }
  }, [joId, config, captura, vigent, sincronitzaXifrat, carregaMissatges, mutaMissatges, posaAvisFil, llevaAvisFil]);

  /* ── Càrrega inicial. `joId` a la clau: canviar de sessió recarrega. ──
     Decisió 1 · Una renovació també hi torna (carregaFils penja de l'operació),
     però sense passar per 'loading': la llista que ja es veu es queda fins que
     arriba la nova. L'estat de càrrega el posa la purga, només quan canvia
     l'àmbit (i el muntatge arrenca ja en 'loading'). */
  useEffect(() => {
    carregaFils();
  }, [joId, carregaFils]);

  /* Decisió 1 · L'historial cap arrere que la renovació ha tallat es torna a
     demanar amb l'operació nova. La paginació no ha eixit de «carregant»: ni
     el botó «Carrega'n més» ni l'espera d'obrir de Conversa no veuen cap salt. */
  useEffect(() => {
    if (tokenEstat !== token) return;
    for (const [filId, op] of [...carregantAnticsRef.current]) {
      if (!vigent(op)) carregaMesAntics(filId);
    }
  }, [tokenEstat, token, vigent, carregaMesAntics]);

  /* Auditoria 261008 (B09) · Quan torna la xarxa, l'historial cap arrere
     torna a provar: es lleva l'espera de tots els fils i l'observador de
     Conversa, si el sentinella encara és a la vista, el demana una vegada.
     El comptador de fallades es queda: si torna a fallar, només el botó. */
  const despertaAntics = useCallback(() => {
    setPaginacio((previs) => {
      const ids = Object.keys(previs).filter((id) => previs[id]?.espera);
      if (!ids.length) return previs;
      const nou = { ...previs };
      for (const id of ids) nou[id] = { hiHaMes: previs[id].hiHaMes, carregant: previs[id].carregant };
      return nou;
    });
  }, []);
  useEffect(() => {
    if (typeof window === 'undefined') return undefined;
    window.addEventListener('online', despertaAntics);
    return () => window.removeEventListener('online', despertaAntics);
  }, [despertaAntics]);

  /* ── Obrir un fil: carregar-lo. La lectura la marca la interfície amb marcaVist. ── */
  /* Auditoria adversarial 261016 · El xat de només lectura de Javi no és cap
     fil del port: obrir-lo no en demana res (ni historial, ni canal). */
  const obriFil = useCallback((filId) => {
    if (vigent(captura())) setFilActiu(joId && filId !== ID_FIL_DE_MOSTRA_DE_JAVI ? filId || null : null);
  }, [joId, captura, vigent]);

  useEffect(() => {
    const op = captura();
    if (!filActiu || tokenEstat !== token || !joId || !vigent(op)) return;
    carregaMissatges(filActiu, 1);
  }, [filActiu, carregaMissatges, tokenEstat, token, joId, captura, vigent]);

  /* ── Sondeig de fils i del fil obert, amb el canal de temps real com a avís ── */
  const filActiuVisitant = esVisitant(visitants, filActiu);
  useEffect(() => {
    const op = captura();
    if (!joId || tokenEstat !== token || !vigent(op)) return undefined;
    let viu = true;
    let temporitzador = null;
    let temporitzadorFil = null;
    let debounceVisibilitat = null;
    let subscripcio = null;
    let canalViu = false;
    let versioSub = 0;

    const amagat = () => typeof document !== 'undefined' && document.hidden;

    /* Una baixa fallida no tomba el xat: el sondeig continua i queda a la consola. */
    const donaDeBaixa = (sub) => {
      const avisa = (error) => console.warn('[Xat] No s’ha pogut tancar el canal de temps real.', error);
      try { Promise.resolve(unsubscribeFromXat(sub)).catch(avisa); } catch (error) { avisa(error); }
    };

    const desconnecta = () => {
      versioSub += 1;
      canalViu = false;
      if (subscripcio) {
        const antiga = subscripcio;
        subscripcio = null;
        donaDeBaixa(antiga);
      }
    };

    const connectaRealtime = () => {
      desconnecta();
      /* v1.2.29 · Gauntlet r30 (X2) · Un visitant no demana el canal privat: la
         RLS (xat_avisos_lectura, private.es_participant) el rebutja i el SDK
         reintentaria el join sense fi. Quan hi escriu i passa a participant,
         `filActiuVisitant` torna a córrer este efecte i el canal s'obri. */
      if (!viu || !vigent(op) || !filActiu || amagat() || esVisitant(visitantsRef.current, filActiu)) return;
      const versio = versioSub;
      /* CUR-03 · El callback pot arribar abans de resoldre l'obertura:
         l'últim estat del canal mana sobre el resultat inicial. */
      let estatCanal = null;
      const alRebre = (error, dades) => {
        if (!viu || !vigent(op) || versio !== versioSub) return;
        if (error) { estatCanal = false; canalViu = false; return; }
        /* Un avís vàlid prova que el canal viu, també després d'una
           reconnexió. Les dades es demanen sempre pel cursor de seq. */
        if (dades?.tipus === 'nous' && dades.filId === filActiu) {
          estatCanal = true;
          canalViu = true;
          carregaMissatges(filActiu);
        }
      };
      let promesa;
      try {
        promesa = Promise.resolve(subscribeToXat(filActiu, alRebre, { ...config, signal: op.controller.signal }));
      } catch (error) {
        promesa = Promise.reject(error);
      }
      promesa.then((res) => {
        const sub = res?.subscription || null;
        if (!sub) return;
        if (viu && vigent(op) && versio === versioSub) {
          subscripcio = sub;
          canalViu = estatCanal ?? !res.error;
        } else {
          donaDeBaixa(sub);
        }
      }).catch(() => {
        if (viu && vigent(op) && versio === versioSub) canalViu = false;
      });
    };

    connectaRealtime();

    /* Auditoria 261007 (B) · Només una fallada espaia el tic; una càrrega
       superada (null) manté la cadència, com ja fa ticFil.
       Auditoria 261008 (B04) · Una fallada reintentable torna a provar aviat
       (2, 5, 10, 30 s i sostre de 60 s), no als 250 s.
       Revisió 261008 · L'espera es llig dels refs de l'última càrrega
       APLICADA, no del resultat del tic: així mana també quan la fallada ha
       vingut d'una altra crida o quan el tic ha quedat superat per una que
       ha fallat. Amb la pestanya amagada no es demana res: 25 s. */
    const esperaSeguent = () => (falladesLlistaRef.current > 0
      ? esperaDeLaLlista(falladesLlistaRef.current, reintentableLlistaRef.current)
      : esperaDeLaLlistaQuieta(quietesLlistaRef.current));
    /* Obrir una conversa (este efecte torna a córrer) és activitat: 25 s. */
    quietesLlistaRef.current = 0;
    let tic = null;
    const arma = (ms) => {
      if (temporitzador) clearTimeout(temporitzador);
      temporitzador = setTimeout(tic, ms);
    };
    tic = async () => {
      if (!viu || !vigent(op)) return;
      if (temporitzador) clearTimeout(temporitzador);
      temporitzador = null;
      const visible = !amagat();
      const vigila = !visible && avisosNatiusActius();
      if (visible || vigila) await carregaFils();
      if (viu && vigent(op)) arma(visible ? esperaSeguent() : vigila ? MS_LLISTA_SEGON_PLA : MS_LLISTA);
    };

    /* Revisió 261008 (B04) · La càrrega inicial ja pot haver fallat quan
       s'arma el sondeig, i obrir una conversa el torna a armar enmig de
       l'espera curta: el primer tic no torna als 25 s. */
    arma(esperaSeguent());
    const reprograma = () => { if (viu && vigent(op)) arma(esperaSeguent()); };
    reprogramaLlistaRef.current = reprograma;

    /* cl27 (G-8) · Una resincronització fallida passa al reintent. */
    const ticFil = async (resinc) => {
      if (!viu || !vigent(op) || !filActiu) return;
      if (temporitzadorFil) clearTimeout(temporitzadorFil);
      let ok = true;
      if (!amagat()) ok = await carregaMissatges(filActiu, resinc);
      if (viu && vigent(op)) {
        const base = canalViu ? MS_FIL_AMB_CANAL : MS_FIL;
        temporitzadorFil = setTimeout(ticFil, ok === false ? base * 6 : base, !ok && resinc);
      }
    };

    if (filActiu) temporitzadorFil = setTimeout(ticFil, MS_FIL);

    const desperta = () => {
      if (!viu || !vigent(op)) return;
      quietesLlistaRef.current = 0;
      if (temporitzador) clearTimeout(temporitzador);
      tic();
      if (filActiu) {
        ticFil(1);
        connectaRealtime();
      }
    };

    const alCanviarVisibilitat = () => {
      if (debounceVisibilitat) clearTimeout(debounceVisibilitat);
      debounceVisibilitat = setTimeout(() => {
        if (!viu || !vigent(op)) return;
        if (amagat()) desconnecta();
        else desperta();
      }, 300);
    };
    const alTornarXarxa = () => { if (!amagat()) desperta(); };

    if (typeof document !== 'undefined') document.addEventListener('visibilitychange', alCanviarVisibilitat);
    if (typeof window !== 'undefined') window.addEventListener('online', alTornarXarxa);

    return () => {
      viu = false;
      if (reprogramaLlistaRef.current === reprograma) reprogramaLlistaRef.current = null;
      if (temporitzador) clearTimeout(temporitzador);
      if (temporitzadorFil) clearTimeout(temporitzadorFil);
      if (debounceVisibilitat) clearTimeout(debounceVisibilitat);
      desconnecta();
      if (typeof document !== 'undefined') document.removeEventListener('visibilitychange', alCanviarVisibilitat);
      if (typeof window !== 'undefined') window.removeEventListener('online', alTornarXarxa);
    };
  }, [joId, filActiu, filActiuVisitant, carregaFils, carregaMissatges, tokenEstat, token, config, captura, vigent]);

  /* Onada v1.2.25 (XAT-B01) · Un missatge cancel·lat que potser ja és al
     servidor: des d'ara no es pinta amb el text (esborratsPerATothom) i,
     quan el magatzem el té (l'ACK tardà o la lectura que el porta), l'efecte
     de l'eliminació tardana l'elimina per a tothom. */
  const armaEliminacioTardana = useCallback((filId, id) => {
    if (!eliminacionsTardanesRef.current.has(id)) {
      eliminacionsTardanesRef.current.set(id, { filId, intents: 0, enCurs: false, rellotge: null, sonda: false, sondejant: false });
      tocaTardanes();
    }
    mutaEsborratsPerATothom((previs) => (Object.hasOwn(previs, id) ? previs : { ...previs, [id]: new Date().toISOString() }));
  }, [mutaEsborratsPerATothom, tocaTardanes]);
  /* L'eliminació tardana d'`id` ja no s'ha de fer (feta, o el servidor no el
     té) o no s'ha pogut fer (`desmarca`: el text torna a la vista). */
  const tancaEliminacioTardana = useCallback((id, entrada, desmarca) => {
    if (eliminacionsTardanesRef.current.get(id) !== entrada) return false;
    eliminacionsTardanesRef.current.delete(id);
    tocaTardanes();
    if (desmarca) {
      mutaEsborratsPerATothom((previs) => {
        if (!Object.hasOwn(previs, id)) return previs;
        const nous = { ...previs };
        delete nous[id];
        return nous;
      });
    }
    return true;
  }, [mutaEsborratsPerATothom, tocaTardanes]);
  /* Gauntlet v1.2.25 (VS-F2) · El transport ha acabat sense ACK: una lectura
     del fil (la mateixa de sempre, carregaMissatges) diu si el servidor el té.
     Si el porta, l'efecte l'elimina; si torna bé sense ell, el servidor no
     l'ha desat i no hi ha res a eliminar (ni marca que vete les recàrregues).
     Si la lectura falla, es torna a provar amb la xarxa o la lectura següent. */
  const sondejaEliminacio = useCallback((id) => {
    const entrada = eliminacionsTardanesRef.current.get(id);
    if (!entrada || entrada.sondejant) return;
    entrada.sondejant = true;
    entrada.sonda = false;
    Promise.resolve(carregaMissatgesRef.current?.(entrada.filId)).then((ok) => {
      entrada.sondejant = false;
      if (eliminacionsTardanesRef.current.get(id) !== entrada) return;
      if (ok !== true) { entrada.sonda = true; return; }
      if (entrada.enCurs || (missatgesRef.current[entrada.filId] || []).some((m) => String(m.id) === id)) return;
      tancaEliminacioTardana(id, entrada, true);
    });
  }, [tancaEliminacioTardana]);
  /* Onada v1.2.25 (XAT-B01) · Gauntlet v1.2.25 (T2, VS-F4) · Cancel·la una
     bombolla pròpia encara sense ACK (pendent o en error): ja no s'envia
     (cancellatsRef) i es retira de la vista. Si el seu enviament ja ha cridat
     rural.envia, potser ja és al servidor: l'eliminació tardana s'arma ara
     mateix (sense text si una lectura el porta abans de l'ACK). La fan servir
     «Elimina per a tothom» (eliminaPerATothomModel.js), «Elimina per a mi»
     (accionsMissatge) i el context (cancelaEnviament), que no depén de la
     capacitat d'eliminar per a tothom. Null si no és cap bombolla pendent. */
  const cancelaPendent = useCallback((referencia) => {
    const id = typeof referencia === 'string' ? referencia : referencia?.id ?? referencia?.missatgeId;
    if (id == null || desmuntat.current) return null;
    const missatgeId = String(id);
    const trobat = trobaPendent(pendentsRef.current, missatgeId);
    if (!trobat) return null;
    cancellatsRef.current.add(missatgeId);
    if (intentatsRef.current.has(missatgeId)) armaEliminacioTardana(trobat.filId, missatgeId);
    mutaPendents((previs) => retiraPendent(previs, missatgeId));
    return { estat: 'local', filId: trobat.filId, missatgeId };
  }, [mutaPendents, armaEliminacioTardana]);

  /* ── Enviament amb reintents: sempre el mateix id (XAT-A25) ──
     Gauntlet 261025_0545 (D2) · `esperaLaXarxa` fals (Connectar): sense
     xarxa, els reintents de sempre en lloc de l'espera de XC-03. */
  const executaEnviamentCos = useCallback(async (filId, id, cos, respostaA = null, esperaLaXarxa = true) => {
    let op = captura();
    if (!vigent(op)) return [];
    /* Onada v1.2.25 (XAT-B01) · Cert, i la cancel·lació es consumix, si la
       persona l'ha eliminat abans de l'ACK. Cada comprovació certa torna.
       Gauntlet v1.2.25 (VS-F2) · `intentat`: este enviament ja ha cridat
       rural.envia (intentatsRef, fins que acaba: vegeu executaEnviament). */
    const cancellat = () => cancellatsRef.current.delete(id);
    let intentat = false;
    /* Una resposta porta l'id del missatge citat; el port ja l'accepta
       (enviaMissatge(filId, { id, text, respostaA })). Sense resposta, el cos
       és el de sempre. */
    const entrada = respostaA ? { id, text: cos, respostaA } : { id, text: cos };
    /* Integració 261024 (Codex C-02) · Un rebuig per les normes (SDP-MOD-428)
       torna a obrir la porta UNA sola vegada per enviament. */
    let normesReobertes = false;
    let rural = null;
    /* Gauntlet 261025_0545 (XC-03) · `intent` només puja amb un reintent que
       gasta (els de sempre i el de les normes), no amb l'espera de la xarxa. */
    let intent = 0;
    for (;;) {
      try {
        /* T63.2 · En un fil de pàgina que llegixes com a visitant, el primer missatge hi entra. */
        const visitant = esVisitant(visitantsRef.current, filId);
        const opcions = { ...config, signal: op.controller.signal };
        if (visitant) opcions.visitant = true;
        rural = await carregaRural();
        /* XAT-B01 · Just abans de rural.envia, que ve després de cada espera
           (la cua del fil, el tros rural, la xarxa, el reintent i les normes:
           totes tornen ací amb `continue`). */
        if (cancellat()) {
          /* Gauntlet v1.2.25 (VS-F2) · Cancel·lada mentre esperava després
             d'un intent sense resposta: l'eliminació tardana ja és armada
             (cancelaPendent) i la lectura del fil diu si el servidor el té. */
          if (intentat && vigent(op)) sondejaEliminacio(id);
          return [];
        }
        if (!vigent(op)) return [];
        intentat = true;
        intentatsRef.current.add(id);
        const resultat = await rural.envia(op, filId, entrada, opcions);
        op = resultat.op;
        const desat = resultat.desat;
        if (!vigent(op)) return [];
        /* R32 · F7 · El motor E2EE l'ha desat a la safata del dispositiu (claus
           bloquejades): no hi ha seq ni ✓, i tampoc cap error. La bombolla es
           queda 'pendent' (cua_local) i no es reintenta: la safata és del motor.
           Gauntlet v1.2.25 (T4, VS-F5) · Costura pendent amb el carril de l'E2EE
           (E2EE_ACTIU_PER_DEFECTE és apagada i zona intacta): una cancel·lació
           no arriba a la safata del motor. Abans d'encendre-la, el motor ha de
           poder retirar-ne un id i este camí ha de consultar `cancellat()`. */
        if (resultat.encuat) return [];
        if (visitant) {
          mutaVisitants((previs) => (previs[filId] ? { ...previs, [filId]: { ...previs[filId], participant: true } } : previs));
          carregaFils();
        }
        const definitiu = { ...mapejaMissatge(desat, joId), author: 'Jo' };
        mutaPendents((previs) => retiraPendent(previs, id));
        /* Onada v1.2.25 (XAT-B01) · L'ACK ha arribat després que la persona
           l'eliminara: ja és al servidor. L'eliminació tardana ja és armada
           (cancelaPendent): entra al magatzem (el motor d'accions l'hi busca)
           ja sense text, i s'elimina per a tothom (si una lectura ja l'hi ha
           portat i eliminat, l'efecte no el torna a eliminar). */
        if (cancellat()) {
          mutaMissatges((previs) => ({ ...previs, [filId]: fusionaPerSeq(previs[filId] || [], [definitiu]) }));
          return [];
        }
        /* Auditoria 261007 (B) · Es pinta al magatzem, però el cursor de
           servidor (cursorRef) no es toca: el missatge d'un altre amb un seq
           anterior encara ha d'arribar per la lectura incremental. */
        mutaMissatges((previs) => ({ ...previs, [filId]: fusionaPerSeq(previs[filId] || [], [definitiu]) }));
        if (definitiu.seq != null) {
          ultimSeqAvisat.current[filId] = Math.max(ultimSeqAvisat.current[filId] || 0, definitiu.seq);
        }
        mutaFils((previs) => previs.map((f) => (f.id === filId ? actualitzaFilAmbMissatge(f, definitiu) : f)));
        return [definitiu];
      } catch (error) {
        const actual = operacio.current;
        if (actual?.llinatge === op.llinatge && actual.token === tokenActual.current) op = actual;
        if (!vigent(op)) return [];
        /* Onada v1.2.25 (XAT-B01) · Eliminat amb el transport en vol i sense
           ACK: cap reintent. El servidor potser l'ha desat igualment: la
           lectura del fil (sondejaEliminacio) el porta i s'elimina per a tothom
           sense pintar-lo, o diu que no hi és. */
        if (cancellat()) {
          sondejaEliminacio(id);
          return [];
        }
        /* Gauntlet 261025_0545 (XC-03) · Sense xarxa (el navegador ho diu),
           una fallada de xarxa no gasta cap reintent: abans, els tres
           s'esgotaven en uns 10 s i la bombolla quedava en error, i res no la
           reenviava en tornar la cobertura. Ara es queda 'pendent' i espera
           que torne la xarxa o que la pàgina torne a la vista, i ho torna a
           provar amb el MATEIX id (el servidor és idempotent per id). Mentre
           espera, la cua del fil (encuaEnviament) reté els següents: ixen en
           ordre i d'un en un (el límit de 15 per 5 s, trg_rate_limit_xat). Un
           error no reintentable, o els reintents esgotats amb xarxa, fan el
           camí de sempre. Una renovació talla l'espera com talla els
           reintents (interromEnviaments: la bombolla passa a error). El text
           només viu en memòria: desar-lo al dispositiu és decisió del Mestre. */
        if (error?.retriable && esperaLaXarxa && rural?.senseXarxa()) {
          /* Gauntlet 261025_0545 (D2) · Els de programa encuats darrere ho
             saben ara (encuaEnviament): no esperaran la xarxa amb esta. */
          const esperes = esperesXarxaRef.current.get(filId) || { esperen: 0, oients: new Set() };
          esperesXarxaRef.current.set(filId, esperes);
          esperes.esperen += 1;
          for (const oient of [...esperes.oients]) oient();
          let seguir;
          try {
            seguir = await rural.esperaXarxa(op.controller.signal);
          } finally {
            esperes.esperen -= 1;
            if (!esperes.esperen && !esperes.oients.size && esperesXarxaRef.current.get(filId) === esperes) {
              esperesXarxaRef.current.delete(filId);
            }
          }
          if (!seguir || !vigent(op)) return [];
          continue;
        }
        if (error?.retriable && intent < MAX_REINTENTS) {
          const seguir = await rural.esperaReintent(intent, op.controller.signal);
          intent += 1;
          if (!seguir || !vigent(op)) return [];
          continue;
        }
        /* Integració 261024 (Codex C-02) · El servidor no troba acceptada la
           versió vigent de les normes, encara que este dispositiu ho
           recordara: s'oblida el record i es torna a preguntar
           (asseguraNormes({ rebutjades: true })). Si les accepta, el mateix
           missatge (el mateix id: el disparador l'ha rebutjat abans
           d'inserir-lo) es reenvia una sola vegada; si les declina, o el
           servidor el torna a rebutjar, la bombolla queda en error amb el
           motiu. Mai en bucle. Sense proveïdor, la bombolla de sempre. */
        const perNormes = esRebuigDeNormes(error);
        const moderacio = moderacioRef.current;
        if (perNormes && !normesReobertes && typeof moderacio?.asseguraNormes === 'function') {
          normesReobertes = true;
          const acceptades = await moderacio.asseguraNormes({ rebutjades: true });
          if (!vigent(op)) return [];
          if (acceptades === true) { intent += 1; continue; }
        }
        /* Onada 6 · `codiError` deixa que la bombolla diga en la llengua de
           la interfície els codis SDP que té traduïts (errorsXat.js). */
        mutaPendents((previs) => actualitzaPendent(previs, id, {
          estatEnviament: 'error',
          error: perNormes ? tradueix(traductorRef.current, PARELL_MOTIU_NORMES)
            : esErrorTecnicDelXat(error) ? null : error?.message || 'No s\'ha enviat.',
          codiError: perNormes ? CODI_NORMES_SERVIDOR : error?.code || error?.codi || null
        }));
        return [];
      }
    }
  }, [joId, config, captura, vigent, mutaFils, mutaMissatges, mutaPendents, mutaVisitants, carregaFils, carregaRural, sondejaEliminacio]);
  /* Gauntlet v1.2.25 (T3, VS-F2) · intentatsRef només guarda els enviaments
     vius: quan l'enviament acaba (enviat, en error, encuat, cancel·lat o
     tallat), l'id se'n va. */
  const executaEnviament = useCallback(async (filId, id, ...resta) => {
    try {
      return await executaEnviamentCos(filId, id, ...resta);
    } finally {
      intentatsRef.current.delete(id);
    }
  }, [executaEnviamentCos]);

  /* Gauntlet 261025_0545 (MISSED P2, ordre d'enviament) · Els enviaments d'un
     mateix fil, en l'ordre en què s'escriuen: cada un espera que l'anterior
     acabe (enviat, en error o tallat). Abans anaven en paral·lel i, si el
     primer esperava un reintent, el segon el passava davant i el servidor el
     numerava abans: tothom els veia al revés. Amb la cua buida, la bombolla
     ix en el mateix tic i la crida, en arribar el tros diferit del cablejat
     rural (R30.2; R32: si no arriba, la bombolla queda en error); un altre fil
     no espera. */
  /* Gauntlet 261025_0545 (D2) · `abandona` (els de programa, que no esperen
     la xarxa): si el fil té, o arriba a tindre mentre este espera el torn, un
     enviament que espera la xarxa (XC-03), este no s'hi queda ni el passa
     davant: `abandona()` el deixa en error i en torna la resposta. El
     següent de la cua continua darrere de l'anterior. */
  const encuaEnviament = useCallback((filId, tasca, abandona = null) => {
    const anterior = cuesEnviamentRef.current.get(filId);
    let actual;
    if (!anterior) actual = tasca();
    else if (!abandona) actual = anterior.then(tasca);
    else {
      const mapa = esperesXarxaRef.current;
      const esperes = mapa.get(filId) || { esperen: 0, oients: new Set() };
      if (esperes.esperen > 0) actual = Promise.resolve(abandona());
      else {
        mapa.set(filId, esperes);
        actual = new Promise((resol) => {
          let fet = false;
          const oient = () => acaba(abandona);
          function acaba(fn) {
            if (fet) return;
            fet = true;
            esperes.oients.delete(oient);
            if (!esperes.esperen && !esperes.oients.size && mapa.get(filId) === esperes) mapa.delete(filId);
            resol(fn());
          }
          esperes.oients.add(oient);
          anterior.then(() => acaba(tasca));
        });
      }
    }
    const cua = (abandona && anterior ? Promise.all([anterior, actual]) : actual).then(() => undefined, () => undefined);
    cuesEnviamentRef.current.set(filId, cua);
    cua.then(() => { if (cuesEnviamentRef.current.get(filId) === cua) cuesEnviamentRef.current.delete(filId); });
    return actual;
  }, []);

  /* ── Enviar: la bombolla es pinta abans de la xarxa (L4). No llança. ──
     D7 · Defensa en profunditat: a un fil on no es pot escriure (els Avisos
     per a qui no n'és administrador) no s'envia res ni es pinta cap bombolla.
     El Compositor ja no hi mostra el formulari i el servidor ho rebutja
     (SDP-XAT-011).
     `opcions.respostaA`: l'id del missatge al qual es respon (la cita del
     patró de missatgeria).
     Gauntlet 261025_0545 (D2) · `opcions.esperaLaXarxa` (cert si no es diu):
     fals per a qui envia per programa i espera cada enviament (Connectar,
     missatgeAlXat). Sense xarxa, la resposta arriba acotada, com abans de
     XC-03: els reintents de sempre i [] amb la bombolla en error, que es
     queda al xat per a tornar-la a provar. La conversa que la persona té
     davant no el passa: hi continua l'espera de la xarxa. */
  const sendChatMessage = useCallback(async (fil, text, opcions = {}) => {
    const op = captura();
    /* Relleu 261007 · Guardada d'abans d'una renovació: la versió vigent. */
    const delegada = op ? null : accioVigent('sendChatMessage');
    if (delegada) return delegada(fil, text, opcions);
    if (!joId || !vigent(op)) return [];
    if (fil?.potEscriure === false) return [];
    const filId = fil?.id;
    const cos = String(text ?? '').trim();
    if (!filId || !cos || esTextBuitOSolsMarques(cos)) return [];
    const respostaA = opcions?.respostaA ? String(opcions.respostaA) : null;
    const esperaLaXarxa = opcions?.esperaLaXarxa !== false;

    const id = opcions?.clientMsgId ?? generaId();
    if (typeof id !== 'string' || !/^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(id)) {
      throw new Error('L’identificador del reenviament no és vàlid.');
    }
    const pendent = {
      id,
      threadId: filId,
      seq: null,
      usuariId: joId,
      text: cos,
      tipus: 'text',
      sender: 'me',
      author: 'Jo',
      is_ai: false,
      creatAl: new Date().toISOString(),
      respostaA,
      esborrat: false,
      metadades: {},
      estatEnviament: 'pendent',
      error: null
    };
    mutaPendents((previs) => afigPendent(previs, filId, pendent));
    /* Onada v1.2.25 (XAT-B01) · Un enviament nou amb un id ja cancel·lat (el
       reintent d'un reenviament) és una intenció nova. */
    cancellatsRef.current.delete(id);
    const tasca = () => executaEnviament(filId, id, cos, respostaA, esperaLaXarxa);
    if (esperaLaXarxa) return encuaEnviament(filId, tasca);
    /* Gauntlet 261025_0545 (D2) · El fil espera la xarxa per una bombolla
       d'abans: esta no ix (no la passa davant) i queda en error, a mà. */
    const abandona = () => {
      if (vigent(op)) {
        mutaPendents((previs) => actualitzaPendent(previs, id, {
          estatEnviament: 'error', error: 'No s\'ha enviat: no hi ha xarxa.', codiError: 'XARXA'
        }));
      }
      return [];
    };
    return encuaEnviament(filId, tasca, abandona);
  }, [joId, captura, vigent, accioVigent, mutaPendents, executaEnviament, encuaEnviament]);

  /* ── Fase D (261020, tasca 2; crítica 261020, troballa 1) · La porta de les
     normes de convivència, UNA sola i ací: és l'únic sendChatMessage que
     s'exposa, també el que fa servir Connectar (useAplicaAbast). Abans de
     res, i abans de pintar cap bombolla: si la persona no les accepta, llança
     un AbortError i no s'envia ni es pinta res (Conversa torna a posar el
     text al camp). El xat privat de la IAIA no hi passa: no és cap
     publicació per al poble. Integració 261024 (Codex C-02) · El xat públic
     de la pàgina /iaia, sí: el llig el poble i el servidor també l'exigix
     (esXatPrivatDeLaIAIA). Sense proveïdor, o amb la porta que no s'aplica
     (llavor, local, sense sessió), és l'enviament de sempre. El relleu intern
     (accionsRef) continua cru: una crida guardada d'abans d'una renovació ja
     ha passat la porta. */
  const enviaAmbNormes = useCallback(async (fil, text, opcions) => {
    const moderacio = moderacioRef.current;
    const complet = filsRef.current.find((f) => f.id === fil?.id) || visitantsRef.current[fil?.id] || fil;
    if (typeof moderacio?.asseguraNormes === 'function' && !esTextBuitOSolsMarques(text) && !esXatPrivatDeLaIAIA(complet)
      && !(await moderacio.asseguraNormes())) {
      throw new DOMException('Cal acceptar les normes de convivència.', 'AbortError');
    }
    return opcions === undefined ? sendChatMessage(fil, text) : sendChatMessage(fil, text, opcions);
  }, [sendChatMessage]);

  /* L'adjunt conserva la previsualització local fins a la confirmació.
     El cos pesant viu en diferit a eliminaPerATothomModel.js per no inflar l'arrencada estàtica. */
  const ctxDiferitRef = useRef(null);
  const sendChatMedia = useCallback(async (fil, adjunt, opcions = {}) => {
    const op = captura();
    const { executaSendChatMediaEnContext } = await import('./eliminaPerATothomModel.js');
    return executaSendChatMediaEnContext(ctxDiferitRef.current, op, fil, adjunt, opcions);
  }, [captura]);

  /* ── Reintent manual d'una bombolla en error, amb el mateix id ── */
  const reintenta = useCallback(async (missatgeId) => {
    if (!joId || !vigent(captura())) return [];
    const trobat = trobaPendent(pendentsRef.current, missatgeId);
    if (!trobat || trobat.missatge.estatEnviament !== 'error') return [];
    mutaPendents((previs) => actualitzaPendent(previs, missatgeId, { estatEnviament: 'pendent', error: null, codiError: null }));
    /* Gauntlet 261025_0545 (ordre d'enviament) · També a la cua del seu fil. */
    return encuaEnviament(trobat.filId, () => executaEnviament(trobat.filId, missatgeId, trobat.missatge.text, trobat.missatge.respostaA || null));
  }, [joId, captura, vigent, mutaPendents, executaEnviament, encuaEnviament]);

  const descartaFallit = useCallback((missatgeId) => {
    if (!vigent(captura())) return;
    const trobat = trobaPendent(pendentsRef.current, missatgeId);
    if (!trobat || trobat.missatge.estatEnviament !== 'error') return;
    mutaPendents((previs) => retiraPendent(previs, missatgeId));
  }, [captura, vigent, mutaPendents]);

  /* ── Marques de lectura (XAT-C08): local a l'instant, servidor agrupat ──
     Auditoria 261007 (B) · Una marca fallida torna a llançar després de
     l'avís: l'agrupador (missatges.js) l'ha de saber per a no donar-la per
     enviada i acceptar-la de nou en la lectura següent. Qui la crida fora de
     l'agrupador (marcaLlegides) s'ho empassa: l'avís ja s'ha pintat.
     Amb una fallada PERSISTENT (RLS, servidor caigut) i la conversa a la
     vista, cada sondeig de la llista torna els no llegits del servidor, la
     lectura torna a marcar i torna a fallar.
     Gauntlet 261025_0545 (XC-13) · L'avís ja no és `avis`, que tapava la
     llista a cada fallada, sinó el del fil (avisFil), que no bloqueja res i
     se'n va amb la lectura bona següent del fil. */
  const enviaMarca = useCallback(async (filId, seq) => {
    const op = captura();
    if (!vigent(op)) return;
    try {
      const res = await marcaLlegit(filId, { ...config, signal: op.controller.signal, llegitFinsSeq: seq });
      if (!vigent(op)) return;
      const confirmat = Number(res?.llegitFinsSeq);
      if (Number.isFinite(confirmat) && confirmat > 0) {
        mutaFils((previs) => previs.map((f) => (f.id === filId ? aplicaMarcaLocal(f, confirmat) : f)));
      }
    } catch (error) {
      if (vigent(op)) {
        posaAvisFil(filId, error?.message || 'No s\'ha pogut marcar com a llegit.', 'marca');
        throw error;
      }
      /* Decisió 1 · Una marca en vol que la renovació ha tallat es torna a
         enviar amb l'operació nova: la conversa no es torna a muntar i la
         interfície no la tornaria a demanar fins que entrara una bombolla nova.
         Amb un altre àmbit, la fallada de sempre (l'agrupador ja s'ha cancel·lat).
         Relleu 261007 (revisió de seguretat de la Decisió 1, problema 1) · La
         versió vigent ix d'accionsRef amb la guarda de testimoni, comprovada
         en el mateix tic que la crida (accioDelRelleu), i no d'enviaMarcaRef,
         que després de l'await ja podria ser la d'una altra persona.
         Relleu 261007 (revisió de la correcció de seguretat, problema 2) · Pel
         mateix camí que creaFil (despresDelRelleu): una segona renovació entre
         mig torna a esperar el relleu. Sense acció vigent, l'error original. */
      return despresDelRelleu(op, accionsRef, 'enviaMarca', [filId, seq], () => { throw error; });
    }
  }, [config, captura, vigent, mutaFils, posaAvisFil]);
  /* L'agrupador crida sempre l'última enviaMarca, que passa captura(). */
  enviaMarcaRef.current = enviaMarca;

  const marcaVist = useCallback((filId, seq) => {
    if (!filId || filId === ID_FIL_DE_MOSTRA_DE_JAVI || !joId || !vigent(captura())) return;
    /* Un visitant no té marques al servidor: llegir no deixa rastre. */
    if (esVisitant(visitantsRef.current, filId)) return;
    const s = Number(seq) || 0;
    if (s <= 0) return;
    const fil = filsRef.current.find((f) => f.id === filId);
    if (fil && s <= (Number(fil.llegitFinsSeq) || 0)) return;
    if (!agrupador.current.marca(filId, s)) return;
    mutaFils((previs) => previs.map((f) => (f.id === filId ? aplicaMarcaLocal(f, s) : f)));
  }, [joId, captura, vigent, mutaFils]);

  /* ── «Seleccionar xats» → marcar com a llegides: la mateixa marca, per a
     diverses converses alhora. El «no llegit» manual s'apaga en local a
     l'instant i al servidor amb la marca fins a l'últim. Torna quantes. ── */
  const marcaLlegides = useCallback((filIds) => {
    if (!joId || !vigent(captura())) return 0;
    const ids = new Set((Array.isArray(filIds) ? filIds : [filIds]).filter((id) => id != null && id !== '').map(String));
    if (!ids.size) return 0;
    const tractades = [];
    for (const fil of filsRef.current) {
      if (!ids.has(String(fil.id)) || esVisitant(visitantsRef.current, fil.id)) continue;
      const ultim = Number(fil.ultimSeq) || 0;
      if (ultim > (Number(fil.llegitFinsSeq) || 0)) marcaVist(fil.id, ultim);
      /* La fallada ja s'ha avisat dins d'enviaMarca: ací no queda cap promesa rebutjada sense atendre. */
      else if (fil.noLlegitManual) enviaMarca(fil.id, ultim).catch(() => {});
      else continue;
      tractades.push(fil.id);
    }
    if (tractades.length) {
      mutaFils((previs) => previs.map((f) => (tractades.includes(f.id) && f.noLlegitManual ? { ...f, noLlegitManual: false } : f)));
    }
    return tractades.length;
  }, [joId, captura, vigent, marcaVist, enviaMarca, mutaFils]);

  /* ── El padró del poble ──
     NO es guarda a l'estat del context a propòsit: la llista només fa falta
     mentre el selector està obert. L'error puja perquè la interfície el pinte. */
  const cercaMembres = useCallback(
    async (text = null) => {
      const op = captura();
      if (!joId || !vigent(op)) return [];
      try {
        const reals = await carregaMembres(text, { ...config, signal: op.controller.signal });
        return vigent(op) ? reals || [] : [];
      } catch (error) {
        if (!vigent(op)) return [];
        throw error;
      }
    },
    [joId, config, captura, vigent]
  );

  /* ── Obrir conversa amb algú. Idempotent al servidor. ──
     Decisió 1 · Si una renovació la talla (abans o després de la llista), es
     torna a fer amb l'operació nova: el ?amb= i «Nova conversa» de XatSection
     ja no es tornen a muntar i, amb un null, la persona es quedaria sense
     conversa i sense avís. Guardada d'abans d'una renovació i cridada
     després, passa per la versió vigent (accioVigent, Relleu 261007). */
  const creaFil = useCallback(async (altreUsuariId, titol = null) => {
    const op = captura();
    const delegada = op ? null : accioVigent('creaFil');
    if (delegada) return delegada(altreUsuariId, titol);
    if (!joId || !vigent(op)) return null;
    /* Auditoria adversarial 261016 (P3) · El ?amb= de Javi («Escriu-li al
       xat», «En privat») i «Nova conversa» porten el convidat al xat de només
       lectura, per id o àlies del padró pilot: cap directe escrivible.
       P1-70 (261029) · I tothom que té la conversa de servei tècnic
       (filServeiTecnic: Javi mateix, o el remot sense el seu compte declarat)
       hi va també, per id o àlies del padró pilot o per l'UUID declarat: cap
       directe amb un mateix (SDP-XAT-002) ni cap DESTINATARI_INVALID. */
    /* R21 (carril f2) · Escriure's a un mateix (la fila «(Tu)» o un ?amb= amb
       el propi id) és el xat propi: si el backend ja ha dit que no l'obri, ho
       diu l'avís honest sense tornar-li a preguntar; si encara no ho ha dit,
       la petició és la pregunta (vegeu `xatPropi`, dalt). */
    const propi = String(altreUsuariId ?? '') === String(joId);
    const avisPropiNo = () => traductorRef.current('section.xat.nou.personalNo', "Encara no pots escriure't a tu mateix: este poble no obri el xat personal.");
    if (propi && xatPropi === 'no') throw errorXatPropiNo(avisPropiNo());
    if (!propi && filServeiTecnic && esComptePersonaPilot({ id: altreUsuariId })) return ID_FIL_DE_MOSTRA_DE_JAVI;
    /* Onada R24.2 (R21.2-F01) · Amb l'UUID de Javi declarat, un ?amb= d'un
       veí amb un àlies del padró pilot («0001», «javillinares») obri en remot
       el directe amb el seu compte real: el servidor només rep UUID, mai un
       àlies. El xat propi (escriure's a un mateix) no es toca. */
    const pilot = esComptePersonaPilot({ id: altreUsuariId });
    const uuidDeJavi = pilot && !propi ? idRemotDeJavi(modeDades) : null;
    const destinatari = joEsJavi && pilot ? joId : (uuidDeJavi || altreUsuariId);
    const alPropi = String(destinatari ?? '') === String(joId);
    const marcaSonda = (estat) => { if (alPropi && vigent(op)) setSondaPropi({ clau: clauPersona, estat }); };
    try {
      const opcions = { ...config, signal: op.controller.signal };
      let filId;
      try {
        filId = await creaFilDirecte(destinatari, titol, opcions);
        if (filId) marcaSonda('si');
      } catch (error) {
        /* R21 (carril f2) · SDP-XAT-002 a crea_fil_directe(jo): el backend no
           obri el xat propi (en remot, sense 2611121630). Mai el text de
           SDP-XAT-002, que diria «amb tu mateix» davall d'una fila que ho
           acabava d'oferir: l'avís honest, i ja no es torna a preguntar. */
        if (alPropi && vigent(op) && error?.code === 'SDP-XAT-002') {
          marcaSonda('no');
          throw errorXatPropiNo(avisPropiNo(), error);
        }
        /* Onada R24.2 (revisió adversarial) · El backend d'esta sessió no
           obri el directe amb l'UUID declarat de Javi: es recorda per a la
           persona i el backend (javiRebutjat) i va a la conversa de servei
           tècnic «sense compte», com abans de declarar-lo. Cap altre error. */
        if (uuidDeJavi && !alPropi && vigent(op) && REBUIGS_DEL_DESTINATARI.has(error?.code)) {
          setJaviInabastable(clauPersona);
          return ID_FIL_DE_MOSTRA_DE_JAVI;
        }
        /* El proveïdor decidix el format dels ids. Si rebutja el de la URL,
           un slug d'organització es resol al directori del mateix port i
           poble; mai es canvia el destinatari per la comunitat del projecte.
           La resolució conserva el senyal i les guardes de sessió/relleu. */
        const rebutjaLaClau = error?.code === 'DESTINATARI_INVALID'
          || (modeDades !== 'remote' && error?.code === 'SDP-XAT-004');
        if (!vigent(op) || !rebutjaLaClau || !teCapacitat('directori')) throw error;
        const perfil = await loadPerfilPublic(destinatari, opcions);
        if (vigent(op)) {
          if (!['entitat', 'grup'].includes(perfil?.tipus) || !perfil.id || perfil.id === destinatari) throw error;
          filId = await creaFilDirecte(perfil.id, titol, opcions);
        }
      }
      if (vigent(op)) {
        /* xat-flux-02 (T7a, 261104) · Una càrrega superada (null: el tic de
           25 s, el desperta, una altra recàrrega o el silenci) no ha aplicat
           la llista i XatSection pintaria el 404 de /xat/<filId>. Un sol
           reintent, que supera la que vola; esperar-la no cobriria el
           silenci, que només avança la generació. */
        if ((await carregaFils()) === null && vigent(op)) await carregaFils();
        if (vigent(op)) return filId;
      }
    } catch (error) {
      if (vigent(op)) throw error;
    }
    return despresDelRelleu(op, accionsRef, 'creaFil', [altreUsuariId, titol]);
  }, [joId, joEsJavi, xatPropi, clauPersona, filServeiTecnic, modeDades, config, captura, vigent, accioVigent, carregaFils]);

  /* ── T63.2 i T67 · El xat comú d'una Pàgina Universal ──
     Null si el subjecte no en té; 'sense-capacitat' si el backend no el sap
     obrir. Els fils que encara no has escrit queden com a visitants.
     Decisió 1 · Una renovació que la talla la torna a fer amb l'operació nova:
     el ?sobre= de XatSection ja no es torna a muntar, i un null deia «Ací no
     hi ha cap xat comú on comentar» i tornava a la llista. Guardada d'abans
     d'una renovació, passa per la versió vigent (accioVigent, Relleu 261007). */
  const obriFilDePagina = useCallback(async (objecte) => {
    const op = captura();
    const delegada = op ? null : accioVigent('obriFilDePagina');
    if (delegada) return delegada(objecte);
    if (!joId || !vigent(op) || !subjecteDeXat(objecte)) return null;
    if (!teCapacitat('xatDePagina')) throw errorSenseCapacitat();
    try {
      const obert = await obriFilDePaginaAlBackend(objecte, { ...config, signal: op.controller.signal });
      if (vigent(op)) {
        if (!obert?.filId) return null;
        /* Un visitant no té marques: res no hi compta com a no llegit. */
        const visitats = (Array.isArray(obert.fils) ? obert.fils : []).map((f) => mapejaFil(f))
          .filter((f) => !f.participant).map((f) => ({ ...f, noLlegits: 0 }));
        if (visitats.length) mutaVisitants((previs) => ({ ...previs, ...Object.fromEntries(visitats.map((f) => [f.id, f])) }));
        await carregaFils();
        if (vigent(op)) return String(obert.filId);
      }
    } catch (error) {
      if (vigent(op)) throw error;
    }
    return despresDelRelleu(op, accionsRef, 'obriFilDePagina', [objecte]);
  }, [joId, config, captura, vigent, accioVigent, carregaFils, mutaVisitants]);
  /* Relleu 261007 (revisió de seguretat) · enviaMarca també: el seu relleu
     passa per la mateixa guarda de testimoni (accioDelRelleu). */
  accionsRef.current = { token, creaFil, obriFilDePagina, sendChatMessage, enviaMarca };

  /* ── Lectures derivades ── */
  /* Les converses i, al final, els fils de pàgina que llegixes com a visitant.
     Ordre del Mestre (261007) · Les files d'ajuda per defecte (perDefecte,
     xatsPerDefecte.js) que el port ha posat a la cua:
       · se'n va la que ja té el seu xat real entre els visitants (qui llig el
         xat públic de /iaia ja no veu la fila sintètica de la IAIA), sense
         afegir-ne cap: les afig, si cal, el port;
       · qui gestiona l'entitat pilot no veu la de Sóc de Poble: no pot obrir
         un xat amb ella mateixa (SDP-XAT-002). Ací i no a la llista, perquè
         la cerca global i la del xat lligen esta mateixa llista.
     En llavor no n'hi ha cap: la mateixa referència i la mateixa pantalla.
     Gauntlet 261016 (Bloc 3.6) · Ordre del Mestre: «permanentment 4
     converses visibles». Des d'ara l'adaptador les porta també en llavor i
     en local, i les dues regles de dalt es conserven perquè són d'identitat:
     ningú no es parla a si mateix (SDP-XAT-002). Per la mateixa raó Javi
     Llinares no veu la seua pròpia fila (esLaPersonaDeContacte). La IAIA
     apagada també es conserva: és la tria explícita de la persona (nivell
     d'IA 0), no una regla de la plataforma.
     Auditoria adversarial 261016 · Tres correccions:
       · (P2) Javi es reconeix per id o àlies del padró pilot, mai pel nom de
         la sessió, que tria cada usuari (esLaPersonaDeContacte);
       · (P2) en llavor i en local el xat públic de /iaia que llegixes com a
         visitant no retira la fila de la IAIA (paginaDeLaIAIA), com a
         l'adaptador: allí és un grup on la IAIA no contesta;
       · (P3) per al convidat, la fila sintètica de Javi és el seu xat de
         només lectura (filDeMostra), al mateix lloc de la cua.
     Gauntlet 261016_1530 (Bloc 3.6.1) · Derogada la regla «qui gestiona
     l'entitat pilot no veu la fila de Sóc de Poble»: ja no hi ha cap fila
     sintètica de Sóc de Poble (data/xatsPerDefecte.js · ACTORS_PERMANENTS), i
     ambXatsPerDefecte ja lleva la que arribe d'abans. El seu actor és la
     comunitat, i qui la gestiona també la veu. L'ordre dels quatre actors el
     posa la llista (actorsDelXat.js).
     P1-70 (ordre del Mestre, 261029 18:20: «No me veo a mí como Javi
     Llinares […] esto es una regresión») · Derogat «Javi Llinares no veu la
     seua pròpia fila»: la veu, com la gent del poble. La regla d'identitat es
     conserva d'una altra manera: la fila li obri la conversa d'atenció
     personal i servei tècnic de només lectura (filServeiTecnic, dalt), mai
     cap directe amb ell mateix (SDP-XAT-002). */
  const paginaDeLaIAIA = modeDades === 'remote';
  /* B8C-5 (ARB-12) · Els silencis en memòria, aplicats als fils ABANS de les dues
     derivacions: arriben a la llista (la pastilla «Silenciada») i també al
     comptador (totalNoLlegits). La mateixa referència si no n'hi ha cap. */
  const filsAmbSilencis = useMemo(
    () => aplicaArxivatsLocals(aplicaSilencisLocals(fils, silencisLocals, araSilenci), arxivatsLocals),
    [fils, silencisLocals, araSilenci, arxivatsLocals]
  );
  /* El temporitzador del silenci en memòria més pròxim: en caducar, `araSilenci`
     puja i el fil torna a sumar sense recarregar («8 hores» s'acaba sol). Com a
     molt 24 h d'espera: després es torna a armar. */
  useEffect(() => {
    const proper = properaCaducitat(silencisLocals, Date.now());
    if (proper === null) return undefined;
    const espera = Math.min(Math.max(proper - Date.now() + 1, 0), MS_MAXIM_RELLOTGE_SILENCI);
    const temporitzador = setTimeout(() => setAraSilenci(Date.now()), espera);
    return () => clearTimeout(temporitzador);
  }, [silencisLocals, araSilenci]);
  /* Onada 6 (tasca 12) · Amb la IAIA apagada, cap xat seu (senseLaIAIA): la
     llista, les dues cerques i les comunitats lligen d'ací. */
  const nomPropi = joNom || t('section.xat.nou.jo', 'Jo');
  const filsDeLaLlista = useMemo(() => {
    const ids = new Set(filsAmbSilencis.map((f) => f.id));
    const extra = Object.values(visitants).filter((f) => !ids.has(f.id));
    const units = extra.length ? [...filsAmbSilencis, ...extra] : filsAmbSilencis;
    const enriquits = units.some((f) => f?.esPropi)
      ? units.map((f) => {
        if (!f?.esPropi) return f;
        const nom = f.titol || (Array.isArray(f.altresNoms) && f.altresNoms[0]) || nomPropi;
        const avatar = f.avatar_url || joAvatar || null;
        if (f.name === nom && f.title === nom && f.avatar_url === avatar) return f;
        return { ...f, name: nom, title: nom, avatar_url: avatar };
      })
      : units;
    const ambAjuda = ambXatsPerDefecte(enriquits, { afig: false, paginaDeLaIAIA });
    const llista = filDeMostra && ambAjuda.some((f) => f.perDefecte === 'javi')
      ? ambAjuda.map((f) => (f.perDefecte === 'javi' ? filDeMostra : f))
      : ambAjuda;
    return iaiaApagada ? senseLaIAIA(llista) : llista;
  }, [filsAmbSilencis, visitants, paginaDeLaIAIA, filDeMostra, iaiaApagada, nomPropi, joAvatar]);
  /* Integració Xat i Pobles (Onada 6, pla 261009_0245, ítem 4: «El fil de
     xat específic també es dirà 'Gent de la Torre'») · El xat d'un poble que
     és a les fitxes (useCoreContent) es diu com la seua gent a la llista, a
     les comunitats, a les cerques i a la capçalera de la conversa («Sobre:
     …»), també els fils que el servidor ja ha creat amb el nom del poble
     (pobles/xatDelPoble.js, filsAmbLaGentDelPoble). Presentació: les dades i
     el que va al servidor no es toquen. Sense fitxes, la mateixa llista. */
  const { towns } = useCoreContent();
  const filsVisibles = useMemo(() => filsAmbLaGentDelPoble(filsDeLaLlista, towns), [filsDeLaLlista, towns]);
  /* Els fils de la persona sense els de la IAIA, si està apagada: els no
     llegits i els contactes freqüents. La mateixa referència si no n'hi ha. */
  /* Fase D (261020, tasca 2) · Ni els directes amb una persona bloquejada,
     com la IAIA apagada: el seu recompte del servidor no s'hi suma. */
  /* Gauntlet R21 (regressio_ui_xat-08) · Ni el xat públic de la pàgina /iaia,
     que la llista no pinta (esXatPublicDePaginaIAIA): els seus no llegits
     feien un comptador que la persona no podia trobar enlloc de la llista. */
  const filsComptats = useMemo(() => {
    const ambIAIA = iaiaApagada ? senseLaIAIA(filsAmbSilencis) : filsAmbSilencis;
    const llistables = ambIAIA.some(esXatPublicDePaginaIAIA) ? ambIAIA.filter((f) => !esXatPublicDePaginaIAIA(f)) : ambIAIA;
    return senseDirectesBloquejats(llistables, esPersonaBloquejada);
  }, [filsAmbSilencis, iaiaApagada, esPersonaBloquejada]);
  /* Onada 6 (tasca 12) · Cert si `filId` és un xat de la IAIA que s'amaga
     perquè està apagada: XatSection en trau qui hi era dins, en lloc d'un 404. */
  const esFilAmagat = useCallback((filId) => {
    if (!iaiaApagada || filId == null || filId === '') return false;
    const id = String(filId);
    const fil = fils.find((f) => String(f.id) === id) || visitants[id];
    return esXatDeLaIAIA(fil);
  }, [iaiaApagada, fils, visitants]);

  const { missatgesDerivats, missatgesAnotats } = useMemo(() => {
    const ids = new Set([...Object.keys(missatgesPerFil), ...Object.keys(pendentsPerFil)]);
    const resultat = {};
    /* D-v128-2-PREVIA · Els mateixos missatges ABANS de la projecció de les accions (encara amb els
       amagats): previesSenseAmagats hi busca l'últim que encara veus. */
    const anotatsPerFil = {};
    for (const id of ids) {
      const fil = filsVisibles.find((f) => f.id === id);
      /* Fase D (261020, tasca 2) · Els d'una persona bloquejada, anotats i
         sense text: la cerca, la cita, la multimèdia i les Notes ja no el
         veuen. La MATEIXA llista si no n'hi ha cap. */
      const llegitAltres = fil?.esPropi
        ? Math.max(fil.llegitFinsSeq ?? 0, fil.ultimSeq ?? 0, fil.llegitPelsAltresFinsSeq ?? 0)
        : (fil?.llegitPelsAltresFinsSeq ?? 0);
      const rebutAltres = fil?.esPropi ? 0 : (fil?.rebutPelsAltresFinsSeq ?? 0);
      /* R24 · xat_entrega (P2-9) · Si el servidor no informa de l'entrega, la marca ho diu. */
      const rebutsConeguts = !fil || fil.esPropi || fil.rebutsConeguts !== false;
      const combinats = aplicaEsborratsLocals(
        combinaMissatges(missatgesPerFil[id] || [], pendentsPerFil[id] || [], llegitAltres, rebutAltres, rebutsConeguts),
        esborratsPerATothom
      );
      anotatsPerFil[id] = anotaMissatgesBloquejats(
        cablejatRural.current?.projecta(combinats, fil) ?? combinats,
        esPersonaBloquejada
      );
      resultat[id] = projectaAccionsMissatges(anotatsPerFil[id], estatAccions.perMissatge);
    }
    return { missatgesDerivats: resultat, missatgesAnotats: anotatsPerFil };
    /* R32 (xat_tros_paralel) · versioRural: el cablejat de la ref ha arribat. */
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [missatgesPerFil, pendentsPerFil, filsVisibles, esPersonaBloquejada, versioRural, estatAccions.perMissatge, esborratsPerATothom]);

  /* D-v128-2-PREVIA + IDEA-342 · Les vistes prèvies de chatThreads i comunitats no ensenyen cap missatge
     amagat («Elimina per a mi») ni esborrat («Elimina per a tothom»): mostren l'últim viu anterior o buit. */
  const filsAmbPrevia = useMemo(
    () => previesSenseEsborratsNiAmagats(filsVisibles, missatgesAnotats, estatAccions.perMissatge, joId),
    [filsVisibles, missatgesAnotats, estatAccions.perMissatge, joId]
  );
  /* Fase D (261020, tasca 2) · La llista que es VEU, amb la vista prèvia
     d'una persona bloquejada amagada. Internament (missatgesDerivats, la
     cerca de fils per id) es continua llegint filsVisibles; comunitats
     també llig filsAmbBloquejos (MOD-UGC-03). */
  const filsAmbBloquejos = useMemo(() => anotaFilsBloquejats(filsAmbPrevia, esPersonaBloquejada), [filsAmbPrevia, esPersonaBloquejada]);

  /* Decisió 1 del Mestre (261007) · El que es VEU penja de l'àmbit de dades,
     no del testimoni d'operació. Amb un àmbit nou, res no es veu fins que la
     purga s'ha fet (`tokenEstat` encara és de l'àmbit anterior). Amb una
     renovació, ni el render del testimoni nou (abans de l'efecte) ni els
     següents buiden la llista, la conversa o el fil obert: res no es desmunta
     i Conversa no torna al fons. Els getters guardats d'un altre àmbit, o
     d'un proveïdor desmuntat, tornen buit (ARQ-H01). */
  const visible = tokenEstat?.ambit === ambitEstable && Boolean(joId);
  const dins = useCallback(
    () => visible && !desmuntat.current && ambitActual.current === ambitEstable,
    [visible, ambitEstable]
  );

  /* Torn 260930 (T1, «Gent de la Torre») · Una entrada automàtica (obrir el
     poble en arribar a /xat; des del 14-10, XAT-01, la fitxa de la seua
     comunitat i mai el General) es fa UNA sola vegada per sessió (pla
     2135, :116). El component que la dispara es torna a muntar cada vegada
     que es torna a /xat; este proveïdor viu per damunt de les rutes i
     sobreviu. Torna true només la primera vegada per a cada clau.
     Revisió adversarial 260930 (P1) · La clau era `scopeKey`: cada renovació
     del JWT (generacio+1) i cada canvi d'actor la feien nova, i el General es
     tornava a obrir sense que ningú l'haguera demanat. Ara penja de
     backend + persona. L'actor en queda fora a propòsit: l'entrada és
     l'ARRIBADA de la persona a l'amfitrió, no de cada màscara amb què actua
     dins de la sessió; passar de persona a entitat és un gest deliberat a
     mitja faena i segrestar-li /xat després és justament el defecte. La
     guarda només diu «ja s'ha fet», no guarda cap dada: compartir-la entre
     actors no revela res. */
  const entradesFetes = useRef(new Set());
  const consumixEntrada = useCallback((clau) => {
    const k = `${clauPersona}\n${String(clau)}`;
    if (entradesFetes.current.has(k)) return false;
    entradesFetes.current.add(k);
    return true;
  }, [clauPersona]);

  /* Eixir o entrar (canvia la persona, o el backend) és una sessió nova:
     l'entrada del poble es torna a fer i els esborranys de qui se n'ha anat
     s'obliden (esborranys.js promet buidar-los «en tancar la sessió», i fins
     ara no ho cridava ningú). Una renovació no hi arriba: `clauPersona` no
     porta `generacio`. La ref arrenca amb el valor del muntatge perquè el
     doble efecte de StrictMode no buide res. */
  const personaPrevia = useRef(clauPersona);
  useLayoutEffect(() => {
    if (personaPrevia.current === clauPersona) return;
    const previa = personaPrevia.current;
    personaPrevia.current = clauPersona;
    entradesFetes.current = new Set();
    buidaEsborranys();
    netejaEsborratsSessioLocalExcepte(clauPersona);
    /* Pla 261022_1425 · Les emoticones recents tampoc passen d'una persona a l'altra. */
    buidaRecents();
    /* Gauntlet 261026_1615 (Codex C1615-01, Gemini G1615-00) · El que s'havia
       compartit des del menú del dispositiu tampoc: eixir d'una sessió (o canviar
       de persona o de backend) el descarta, també el que el compositor tenia en
       vol. Compartir abans d'entrar (convidat → persona) el conserva.
       Pla 261028_1526 (P1-31) · I el que el pont encara llegia: la sessió té
       època pròpia (no `generacio`, que puja amb el «Descarta» del diàleg).
       Sense ningú dins, un canvi de backend només torna el lot a «Envia a…». */
    const [backendAbans, personaAbans] = JSON.parse(previa);
    if (personaAbans != null) canviaSessioCompartit();
    else if (backendAbans !== JSON.parse(clauPersona)[0]) reiniciaDestiCompartit();
  }, [clauPersona]);

  /* Auditoria adversarial 261016 (P3) · El xat de només lectura de Javi porta
     només el literal de l'ordre, i només per al convidat. */
  const getThreadMessages = useCallback(
    (filId) => {
      if (!dins()) return [];
      if (filDeMostra && filId === ID_FIL_DE_MOSTRA_DE_JAVI) return missatgesDeMostra;
      return missatgesDerivats[filId] || [];
    },
    [missatgesDerivats, dins, filDeMostra, missatgesDeMostra]
  );
  const hiHaMesAntics = useCallback(
    (filId) => (dins() ? Boolean(paginacio[filId]?.hiHaMes) : false),
    [paginacio, dins]
  );
  const carregantAntics = useCallback(
    (filId) => (dins() ? Boolean(paginacio[filId]?.carregant) : false),
    [paginacio, dins]
  );
  /* B09 · L'espera de l'historial cap arrere del fil (esperaDeLHistorial), o
     null si l'observador hi pot tornar a provar. */
  const esperaAntics = useCallback(
    (filId) => (dins() ? paginacio[filId]?.espera || null : null),
    [paginacio, dins]
  );
  const totalNoLlegits = useMemo(() => (visible ? sumaNoLlegits(filsComptats) : 0), [visible, filsComptats]);
  /* D-v128-2-PREVIA · Les files de la comunitat amb la vista prèvia corregida (filsAmbPrevia conserva
     ultimAl, ultimSeq i els no llegits: l'ordre i les insígnies no canvien). */
  /* MOD-UGC-03 · I amb la prèvia de qui has bloquejat amagada (anotaFilsBloquejats només
     toca noLlegits i ultimAl als directes, que no són fills de cap comunitat). */
  const comunitats = useMemo(() => (visible ? agrupaComunitats(filsAmbBloquejos) : CAP), [visible, filsAmbBloquejos]);
  const contactesFrequents = useMemo(() => (visible ? calculaContactesFrequents(filsComptats, null, joId) : CAP), [visible, filsComptats, joId]);
  const filAmagat = useCallback((filId) => (dins() ? esFilAmagat(filId) : false), [dins, esFilAmagat]);
  /* Gauntlet 261025_0545 (XC-14) · Contracte amb la vista. Abans, mentre la
     primera lectura d'un fil volava (o després que fallara), Conversa deia
     «Cap missatge encara. Inicia la conversa!» d'un fil que en tenia.
       · filCarregat(filId): cert quan la primera lectura del fil ha anat bé
         en este àmbit; en llavor i en local, i amb un fil que no té res per
         llegir al port (el de mostra de Javi, una fila d'ajuda per defecte),
         cert des del primer moment; fals mentre la primera lectura remota
         vola o si ha fallat;
       · avisFil(filId): l'avís no bloquejant de l'última lectura o marca
         fallida del fil (el text cru: l'etiqueta la traduïx la vista), o null;
       · recarregaFil(filId): torna a llegir el fil ara (si ja en vola una,
         en farà una més quan torne). No torna res.
     Gauntlet 261025_0545 (D5) · Dos més, per a la vista:
       · tipusAvisFil(filId): de quina operació ve l'avís del fil, 'lectura'
         (els missatges o l'historial) o 'marca' (la de lectura), o null;
       · llegintFil(filId): cert mentre vola una lectura del fil que encara
         no s'ha carregat o que té avís (el «Carregant…» i el botó de tornar-ho
         a provar, ocupat). D'un fil carregat i sense avís, el sondeig no es
         publica (no repinta res) i torna fals (vegeu publicaLectura). */
  const filCarregat = useCallback((filId) => {
    if (filId == null || filId === '') return false;
    if (modeDades !== 'remote' || senseLecturaAlPort(filId)) return true;
    return dins() && carregats[filId] === true;
  }, [modeDades, dins, carregats]);
  const avisFil = useCallback(
    (filId) => (dins() && Object.hasOwn(avisosFil, filId) ? avisosFil[filId].text : null),
    [dins, avisosFil]
  );
  const tipusAvisFil = useCallback(
    (filId) => (dins() && Object.hasOwn(avisosFil, filId) ? avisosFil[filId].tipus ?? null : null),
    [dins, avisosFil]
  );
  const llegintFil = useCallback(
    (filId) => dins() && llegint[filId] === true,
    [dins, llegint]
  );
  const recarregaFil = useCallback((filId) => {
    if (!filId || !dins() || senseLecturaAlPort(filId)) return;
    carregaMissatges(filId);
  }, [dins, carregaMissatges]);

  /* ── B8C-5 (marató 261101_2143; B8-CLIENT §2.3) · Silenciar una conversa ──
     potSilenciarFil(filId): cert dins de l'àmbit (amb persona, en qualsevol
     mode de dades) per a un fil de la llista que és teu i es llig al port: mai
     les files d'ajuda, el xat de només lectura de Javi ni un fil de visitant.
     silenciaFil(filId, durada) → { estat: 'fet' | 'local' | 'error', finsAl }.
     Mai llança. Amb la capacitat 'silenciXat', ho desa el port; sense, o amb un
     servidor sense la RPC (NO-DISPONIBLE), es queda en memòria fins a
     recarregar ('local', D-B8C-4). Un altre error (SILENCI_INVALID,
     XAT_NO_PARTICIPANT, la xarxa) o un canvi d'àmbit pel camí → 'error', sense
     cap silenci fals. */
  const potSilenciarFil = useCallback((filId) => {
    if (!dins() || typeof filId !== 'string' || senseLecturaAlPort(filId)) return false;
    return potSilenciar(fils.find((f) => f.id === filId));
  }, [dins, fils]);
  const silenciaFil = useCallback(async (filId, durada) => {
    const fallat = { estat: 'error', finsAl: null };
    if (!potSilenciarFil(filId) || !DURADES_SILENCI.includes(durada)) return fallat;
    const ambit = ambitActual.current;
    const encaraAqui = () => !desmuntat.current && ambitActual.current === ambit;
    let ambServidor = false;
    try { ambServidor = teCapacitat('silenciXat') === true; } catch { ambServidor = false; }
    if (ambServidor) {
      try {
        const resposta = await silenciaFilAlPort({ filId, durada }, config);
        if (!encaraAqui()) return fallat;
        const finsAl = typeof resposta?.silenciatFinsAl === 'string' ? resposta.silenciatFinsAl : null;
        const silenciat = esSilenciat(finsAl);
        /* AUTO-05 · Un sondeig de la llista que volava abans del silenci torna
           null en arribar (una càrrega posterior) i no el desfà; el següent el
           confirma des de la fila (mapejaFil). */
        genFils.current += 1;
        mutaSilencisLocals((mapa) => {
          if (!mapa.has(filId)) return mapa;
          const nou = new Map(mapa);
          nou.delete(filId);
          return nou;
        });
        mutaFils((previs) => {
          let canviat = false;
          const nous = previs.map((f) => {
            if (f.id !== filId || Boolean(f.silenciat) === silenciat) return f;
            canviat = true;
            return { ...f, silenciat };
          });
          return canviat ? nous : previs;
        });
        return { estat: 'fet', finsAl };
      } catch (error) {
        if (!encaraAqui()) return fallat;
        if (error?.code !== 'NO-DISPONIBLE' && error?.codi !== 'NO-DISPONIBLE') return fallat;
      }
    }
    /* En memòria, amb la mateixa data de fi que els adaptadors (contracte). */
    let finsAl = null;
    try { finsAl = finsAlDelSilenci(durada, Date.now()); } catch { return fallat; }
    mutaSilencisLocals((mapa) => new Map(mapa).set(filId, finsAl));
    setAraSilenci(Date.now());
    return { estat: 'local', finsAl };
  }, [potSilenciarFil, config, mutaFils, mutaSilencisLocals]);

  /* ── R22 · T1 · Arxivar o desarxivar una conversa ──
     potArxivarFil(filId): cert per a un fil propi de la llista (mai actors
     permanents, comunitats contenidores ni visitants).
     arxivaFil(filId, arxivar = true) → { estat: 'fet' | 'local' | 'error', arxivat }.
     Mentre el backend no declare 'arxivaXat', es guarda en memòria per àmbit de
     sessió ('local', D-B8C-4: res a localStorage) i avisa amb honestedat. */
  const potArxivarFil = useCallback((filId) => {
    if (!dins() || typeof filId !== 'string' || senseLecturaAlPort(filId)) return false;
    return potArxivar(fils.find((f) => f.id === filId));
  }, [dins, fils]);
  const arxivaFil = useCallback(async (filId, arxivar = true) => {
    const fallat = { estat: 'error', arxivat: false };
    if (!potArxivarFil(filId)) return fallat;
    const objectiu = Boolean(arxivar);
    mutaArxivatsLocals((mapa) => new Map(mapa).set(filId, objectiu));
    return { estat: 'local', arxivat: objectiu };
  }, [potArxivarFil, mutaArxivatsLocals]);

  /* R32.7 · Els flags són una projecció per sessió, mai una modificació de
     seq/cursors ni del missatge autoritari. El servei només reté IDs/flags. */
  const entornAccions = useRef(null);
  entornAccions.current = { ambit: ambitEstable, actiu: dins(), usuariId: joId, modeDades, config,
    missatgesPerFil, esPersonaBloquejada, creaFil, obriFil, enviaAmbNormes, sendChatMedia };
  const opcionsMotorRef = useRef(null);
  opcionsMotorRef.current = { entornAccions, filsRef, desmuntat, moderacioRef,
    setEstatAccions, mutaMissatges, mutaFils, esXatPrivatDeLaIAIA };
  /* v1.2.8 · Motor diferit: el mòdul es carrega la primera vegada que algú el necessita (una acció o la
     càrrega de flags del fil visible). Fins aleshores sincronitza/activa/tanca només anoten l'estat. */
  const motorAccionsRef = useRef(null);
  if (!motorAccionsRef.current) {
    let promesa = null, instancia = null, actiu = false;
    motorAccionsRef.current = {
      carrega: () => (promesa ??= Promise.all([
        import('../../data/xat/accionsMissatge.js'),
        import('../../data/xat/creaOpcionsMotorAccions.js')
      ]).then(([{ creaAccionsMissatge }, { creaOpcionsMotorAccions }]) => {
        instancia = creaAccionsMissatge(creaOpcionsMotorAccions(opcionsMotorRef.current));
        instancia.sincronitza();
        if (actiu) instancia.activa();
        return instancia;
      }).catch((error) => { promesa = null; throw error; })),
      sincronitza: () => { instancia?.sincronitza(); },
      activa: () => { actiu = true; instancia?.activa(); },
      tanca: () => { actiu = false; instancia?.tanca(); }
    };
  }
  const motorAccions = motorAccionsRef.current;
  useLayoutEffect(() => { motorAccions.sincronitza(); }, [motorAccions, ambitEstable, joId]);
  useEffect(() => { motorAccions.activa(); return () => motorAccions.tanca(); }, [motorAccions]);
  const accionsMissatge = useMemo(() => Object.fromEntries([
    'alternaReaccio', 'alternaDestacat', 'alternaFixat', 'eliminaPerAMi', 'responEnPrivat', 'reenviaAConverses', 'carregaAccionsMissatges'
  ].map(nom => [nom, (...args) => {
    setErrorAccions(null);
    /* Gauntlet v1.2.25 (T2) · «Elimina per a mi» sobre una bombolla pròpia
       encara sense ACK la cancel·la com «Elimina per a tothom» (si l'ACK
       arriba tard, s'elimina per a tothom): el motor no la troba (no té seq) i,
       abans, la persona rebia un error i el missatge s'enviava igualment. */
    if (nom === 'eliminaPerAMi') {
      const cancellada = cancelaPendent(args[0]);
      if (cancellada) return Promise.resolve(cancellada);
    }
    const ambit = entornAccions.current.ambit;
    const valida = capturaSessio();
    return motorAccions.carrega().then(motor => {
      valida();
      if (desmuntat.current || entornAccions.current.ambit !== ambit) throw new DOMException('Operació cancel·lada.', 'AbortError');
      return motor[nom](...args);
    }).catch(error => {
      if (!desmuntat.current && entornAccions.current.ambit === ambit && error?.name !== 'AbortError') setErrorAccions(error);
      throw error;
    });
  }])), [motorAccions, cancelaPendent]);
  const idsAccions = (filActiu ? missatgesPerFil[filActiu] || [] : []).map(m => m.id).sort().join(',');
  useEffect(() => {
    if (!visible || !filActiu || !idsAccions || !teCapacitat('xatAccionsMissatge')) return undefined;
    const control = new AbortController(), ids = idsAccions.split(',');
    (async () => {
      for (let i = 0; i < ids.length; i += 100) await accionsMissatge.carregaAccionsMissatges({ filId: filActiu, missatgeIds: ids.slice(i, i + 100) }, { signal: control.signal });
    })().catch(() => { /* errorAccions est accessible; una lectura no tomba el xat. */ });
    return () => control.abort();
  }, [visible, filActiu, idsAccions, accionsMissatge]);
  const carregaDestacats = useCallback(opcions => accionsMissatge.carregaAccionsMissatges({ ...opcions, nomesDestacats: true }), [accionsMissatge]);

  const [remotsElimina, setRemotsElimina] = useState(false);
  useEffect(() => {
    if (modeDades !== 'remote' || !visible || (!teCapacitat('xatAccionsMissatge') && !teCapacitat('xatEliminaPerATothom'))) {
      setRemotsElimina(false);
      return undefined;
    }
    let actiu = true;
    motorAccions.carrega().then((motor) => {
      if (actiu) setRemotsElimina(typeof motor?.eliminaPerATothom === 'function');
    }).catch(() => { if (actiu) setRemotsElimina(false); });
    return () => { actiu = false; };
  }, [modeDades, visible, scopeKey, motorAccions]);

  const potEliminaPerATothom = visible && (
    modeDades !== 'remote' || remotsElimina || teCapacitat('xatEliminaPerATothom') === true
  );

  ctxDiferitRef.current = {
    joId, modeDades, clauPersona, vigent, desmuntat, entornAccions, cancelaPendent, missatgesRef, filActiuRef,
    esborratsPerATothomRef, filsRef, visitantsRef, moderacioRef, operacio, config, motorAccions,
    mutaMissatges, mutaFils, mutaEsborratsPerATothom, setErrorAccions, relleuViu
  };

  const executaEliminaPerATothomCtx = useCallback(async (referencia, opcions = {}) => {
    setErrorAccions(null);
    const ambit = entornAccions.current.ambit;
    const valida = capturaSessio();
    const { correEliminaPerATothomEnContext } = await import('./eliminaPerATothomModel.js');
    return correEliminaPerATothomEnContext(ctxDiferitRef.current, ambit, valida, referencia, opcions);
  }, []);

  /* Gauntlet v1.2.25 (VS-F1) · Una eliminació tardana que ha fallat. Per
     xarxa, per temps, per un servidor caigut o perquè la sessió ha canviat
     (AbortError en el mateix àmbit: un àmbit nou ja ha buidat el Map), es
     torna a provar: amb xarxa, després d'una espera que es doblega; sense,
     quan torna (o amb la lectura següent que canvie el magatzem). Si la
     fallada és definitiva, o s'arriba al sostre, el missatge torna a la vista
     amb el text, la persona ho sap (toast en la seua llengua, mai el text de
     l'error: per a XARXA seria «Failed to fetch») i Conversa ho pot saber
     (eliminacionsDesfetes). Abans, el silenci: el text es quedava al servidor
     per a tothom i ningú no ho tornava a provar. */
  const fallaEliminacioTardana = useCallback((id, entrada, error) => {
    entrada.enCurs = false;
    if (desmuntat.current || eliminacionsTardanesRef.current.get(id) !== entrada) return;
    entrada.intents += 1;
    const reintentable = error?.name === 'AbortError' || error?.name === 'TimeoutError' || error?.retriable === true
      || esBackendInabastable(error) || Number(error?.status) >= 500;
    if (reintentable && entrada.intents < MAX_INTENTS_ELIMINACIO_TARDANA) {
      if (globalThis.navigator?.onLine !== false) {
        entrada.rellotge = setTimeout(() => { entrada.rellotge = null; tocaTardanes(); },
          ESPERA_ELIMINACIO_TARDANA_MS * 2 ** (entrada.intents - 1));
      }
      return;
    }
    tancaEliminacioTardana(id, entrada, true);
    setEliminacionsDesfetes((previs) => (previs.includes(id) ? previs : Object.freeze([...previs, id])));
    /* v1.2.25 · Poliment P2 de l'auditoria de Codex (Guàrdia #7) · L'àmbit i la generació de la sessió es
       capturen ABANS de l'import diferit del diccionari, que en una xarxa lenta pot tardar: si mentrestant la
       persona canvia (A → B) o ix, l'avís de l'eliminació d'A ja no es pinta. */
    const ambit = ambitActual.current;
    const valida = capturaSessio();
    const encaraAqui = () => {
      if (desmuntat.current || ambitActual.current !== ambit) return false;
      try { valida(); } catch { return false; }
      return true;
    };
    import('./i18nAccionsMissatgeXat.js')
      .then(({ textAccioMissatgeXat }) => textAccioMissatgeXat(avisRef.current.language, 'eliminaPerATothomError'),
        () => traductorRef.current('section.xat.accioError', "No s'ha pogut completar l'acció."))
      .then((text) => { if (encaraAqui()) avisRef.current.showToast(text, 'error'); });
  }, [tancaEliminacioTardana, tocaTardanes]);
  useEffect(() => {
    if (typeof window === 'undefined') return undefined;
    const alTornarXarxa = () => { if (eliminacionsTardanesRef.current.size) tocaTardanes(); };
    window.addEventListener('online', alTornarXarxa);
    return () => window.removeEventListener('online', alTornarXarxa);
  }, [tocaTardanes]);

  /* Onada v1.2.25 (XAT-B01) · L'eliminació tardana (armaEliminacioTardana):
     després del render que posa el missatge cancel·lat al magatzem, perquè
     el motor d'accions el busca a l'entorn d'este render.
     Gauntlet v1.2.25 (T1) · Torna a mirar amb cada canvi del magatzem I del
     Map (versioTardanes): una lectura que l'ha portat abans que el transport
     fallara ja no el deixa sense eliminar en un fil quiet. Un missatge que el
     magatzem ja té esborrat no es torna a eliminar; un que encara no hi és i
     espera la lectura del fil (sonda), la torna a demanar; un que espera el
     rellotge del reintent (VS-F1), l'espera. */
  useEffect(() => {
    for (const [id, entrada] of eliminacionsTardanesRef.current) {
      if (entrada.enCurs || entrada.rellotge) continue;
      const missatge = (missatgesPerFil[entrada.filId] || []).find((m) => String(m.id) === id);
      if (!missatge) {
        if (entrada.sonda) sondejaEliminacio(id);
        continue;
      }
      if (missatge.esborrat || missatge.esborratAl != null) {
        tancaEliminacioTardana(id, entrada, false);
        continue;
      }
      entrada.enCurs = true;
      executaEliminaPerATothomCtx({ id, missatgeId: id, filId: entrada.filId, threadId: entrada.filId }).then(() => {
        entrada.enCurs = false;
        tancaEliminacioTardana(id, entrada, false);
      }, (error) => fallaEliminacioTardana(id, entrada, error));
    }
  }, [missatgesPerFil, versioTardanes, executaEliminaPerATothomCtx, sondejaEliminacio, tancaEliminacioTardana, fallaEliminacioTardana]);

  const value = useMemo(() => ({
    status: visible ? estat : joId ? 'loading' : 'ready',
    error: null,
    avis: visible ? avis : null,
    /* Auditoria 261008 (B04) · Si l'última càrrega de la llista ha anat bé, i
       l'avís no bloquejant d'una que ha fallat amb la llista conservada. */
    llistaFresca: visible ? llistaFresca : true,
    avisLlista: visible ? avisLlista : null,
    scopeKey,
    /* Revisió adversarial 260930 (P2) · La clau dels esborranys: backend +
       persona + actor, sense `generacio`. L'actor hi és: un text a mig
       escriure amb la veu d'una entitat no ha d'aparéixer, llest per a
       enviar, quan la mateixa persona torna a parlar com a ella mateixa. */
    ambitEstable,
    avisadorClau: visible && usuari?.id === joId && !actuaComEntitat && estatSessio === 'dins'
      ? `avisador:${clauPersona}` : null,
    /* Qui és «jo» al xat (la cerca no el troba a ell mateix; el diàleg «Nova
       conversa» el pinta amb «(Tu)»). Null sense sessió en remot. */
    joId: visible ? joId : null,
    joNom: visible ? joNom : null,
    joAvatar: visible ? joAvatar : null,
    joEsJavi: visible ? joEsJavi : false,
    xatPropi: visible ? xatPropi : null,
    /* Pla 261014_1450 (front C) · L'entitat de la barra negra, només per a
       pintar-la (rail i compositor); null si actua com a persona. */
    entitatActiva: visible ? entitatActiva : null,
    orgIdsPermeses: visible ? orgIdsPermeses : CAP,
    /* Remot sense sessió, ja comprovat (mai mentre la sessió es comprova):
       ?sobre= porta a /registre en lloc de fer com si. */
    senseSessio: !joId && estatSessio !== 'comprovant',
    chatThreads: visible ? filsAmbBloquejos : [],
    /* P1-70 (261029) · La conversa d'atenció personal i servei tècnic amb Javi (o null): XatSection l'obri a /xat/fake-javi. */
    filServeiTecnic: visible ? filServeiTecnic : null,
    chatMessages: visible && filActiu ? missatgesDerivats[filActiu] || [] : [],
    totalNoLlegits,
    filActiu: visible ? filActiu : null,
    getThreadMessages,
    hiHaMesAntics,
    carregantAntics,
    esperaAntics,
    carregaMesAntics,
    /* Gauntlet 261025_0545 (XC-14) · Si el fil ja s'ha llegit, el seu avís
       no bloquejant i tornar-lo a llegir ara. */
    filCarregat,
    avisFil,
    recarregaFil,
    /* Gauntlet 261025_0545 (D5) · De quina operació ve l'avís i si en vola la lectura. */
    tipusAvisFil,
    llegintFil,
    /* Fase D (261020, tasca 2) · Amb la porta de les normes (enviaAmbNormes). */
    sendChatMessage: enviaAmbNormes,
    sendChatMedia,
    ...accionsMissatge,
    eliminaPerATothom: potEliminaPerATothom ? executaEliminaPerATothomCtx : null,
    /* Gauntlet v1.2.25 (VS-F4) · Cancel·la una bombolla pròpia encara sense
       ACK (cancelaPendent), també on el node no oferix «Elimina per a tothom»:
       el «Cancel·la l'enviament» de Bombolla i Conversa (lot G1 de Gemini).
       I els ids de les eliminacions tardanes que no s'han pogut fer (VS-F1). */
    cancelaEnviament: cancelaPendent,
    eliminacionsDesfetes: visible ? eliminacionsDesfetes : CAP,
    carregaDestacats,
    missatgesDestacats: visible ? estatAccions.destacats : CAP,
    esborranyPrivat: visible ? estatAccions.esborranyPrivat : null,
    errorAccions: visible ? errorAccions : null,
    reintenta,
    descartaFallit,
    marcaVist,
    obriFil,
    creaFil,
    cercaMembres,
    recarrega: carregaFils,
    obriFilDePagina,
    comunitats,
    contactesFrequents,
    marcaLlegides,
    /* 'seed' | 'local' | 'remote': qui decidix si crear el grup del poble
       en entrar (en remot, només quan la persona hi prem). */
    modeDades,
    consumixEntrada,
    /* Onada 6 (tasca 12) · El nivell d'IA és 0 i la IAIA no apareix; i si un
       fil és un xat seu amagat per això. */
    iaiaApagada,
    esFilAmagat: filAmagat,
    /* P1-12 pas 17 (D-09) · L'oblit en eixir: l'estat ({ estat, pendents,
       quanMs } o null), si ha fallat i el reintent. Sense `visible`: la
       persona ja ha eixit. Bandera apagada: null, false i un reintent buit. */
    oblitXat,
    oblitXatFallit,
    reintentaOblitXat,
    /* B8C-5 · Si el fil es pot silenciar i el silenci (8h, 1setmana, sempre o cap). */
    potSilenciarFil,
    silenciaFil,
    /* R22 · T1 · Si el fil es pot arxivar i el canvi d'arxiu. */
    potArxivarFil,
    arxivaFil
  }), [visible, joId, joNom, joAvatar, joEsJavi, xatPropi, entitatActiva, orgIdsPermeses, estatSessio, usuari?.id, actuaComEntitat, clauPersona, estat, avis, llistaFresca, avisLlista, scopeKey, ambitEstable, filsAmbBloquejos, filServeiTecnic, missatgesDerivats,
    totalNoLlegits, filActiu, getThreadMessages, hiHaMesAntics, carregantAntics, esperaAntics, carregaMesAntics, filCarregat, avisFil, recarregaFil, tipusAvisFil, llegintFil,
    enviaAmbNormes, sendChatMedia, accionsMissatge, potEliminaPerATothom, executaEliminaPerATothomCtx, cancelaPendent, eliminacionsDesfetes, carregaDestacats, estatAccions, errorAccions, reintenta, descartaFallit, marcaVist,
    obriFil, creaFil, cercaMembres, carregaFils, obriFilDePagina, comunitats, contactesFrequents, marcaLlegides,
    modeDades, consumixEntrada, iaiaApagada, filAmagat, oblitXat, oblitXatFallit, reintentaOblitXat, potSilenciarFil, silenciaFil, potArxivarFil, arxivaFil]);

  return (
    <XatContext.Provider value={value}>
      <AvisadorXat registra={registraAvisador} ambSessio={Boolean(joId)} />
      {children}
      {E2EE_ACTIU_PER_DEFECTE && AvisOblitXat ? (
        <Suspense fallback={null}>
          <AvisOblitXat oblit={oblitXat} reintenta={reintentaOblitXat} ambSessio={Boolean(joId)} />
        </Suspense>
      ) : null}
    </XatContext.Provider>
  );
}

export function useXat() {
  return useContext(XatContext) || BUIT;
}
