/**
 * Conversa.jsx — la conversa oberta a la columna dreta del Xat: capçalera,
 * llista de missatges amb separadors de dia, «Carrega'n més», bombolles i
 * compositor. Extreta de XatSection.jsx (torn 260930) sense canvi de
 * comportament, perquè el detall de la conversa (el patró estàndard de
 * missatgeria) visca en un sol fitxer.
 *
 * Torn 260930 (T1 · la conversa amb el patró estàndard de missatgeria, ordre
 * del Mestre). La lògica pura viu a ../conversa.js i ../esborranys.js:
 *   · Grups: les bombolles seguides del mateix autor el mateix dia van
 *     juntes; només la primera porta la cua i el nom.
 *   · «N missatges no llegits»: es calcula UNA vegada, amb la marca de
 *     lectura que tenia el fil en obrir-lo (XatSection munta Conversa amb
 *     key=fil.id: muntar és obrir), i queda fixa mentre està oberta. En
 *     obrir, si n'hi ha, la vista comença pel separador i no pel fons.
 *   · Scroll: un missatge nou només baixa al fons si ja eres a baix o si és
 *     teu. Si no, ix «Baixa al final» amb el recompte dels que han arribat.
 *     Els antics carregats per dalt conserven la posició de lectura.
 *   · Respostes: «Respon» al menú de la bombolla obri la barra damunt del
 *     camp; la cita de la bombolla porta a l'original i el ressalta.
 *   · Esborranys: amb `clauEsborrany`, el text a mig escriure sobreviu a
 *     canviar de conversa (initialText, si n'hi ha, guanya en pantalla però
 *     no sobreescriu l'esborrany fins que la persona l'edita).
 *
 * Els salts només mouen la llista (scrollTop/scrollTo): scrollIntoView
 * també desplaçaria els contenidors de fora, i incrustada dins d'una pàgina
 * de l'amfitrió en mouria el document.
 *
 * Revisió adversarial 260930 (carril F-Conversa):
 *   · Obrir no és tindre la llista al dia. Si la memòria cau és d'abans
 *     d'obrir (#1) o hi ha no llegits per damunt de la pàgina (#4), el
 *     separador i el salt inicial esperen la càrrega (estatObertura), i
 *     mentrestant no es marca res com a llegit. MS_ESPERA_OBERTURA ho limita.
 *   · Un visitant d'un fil de pàgina no té marca pròpia: cap separador (#2).
 *   · L'esborrany es desa quan la persona escriu, no en muntar (#3).
 *   · «Baixa al final»: el salt suau no es desfà a mitjan animació (#5), i
 *     el focus va al camp només en ample; en estret o sense camp, a la
 *     llista (#6, #9). Onada R29 · NAT-02 · En un dispositiu tàctil ample
 *     (un iPad), també a la llista.
 *   · La llista no és una regió en viu: una regió germana anuncia només els
 *     nous d'altres que entren pel final (#11). La cita porta el focus a
 *     l'original (#12).
 */
import { BENVINGUDA_IAIA, IAIA_ID, RESPOSTA_IAIA, agentIASeed } from '../../../data/identitatsSeed.js';
import {
  SUGGERIMENTS_RAPIDS_IAIA,
  esborranyDeRespostaIAIA,
  extreuAccionsDeRespostaIAIA,
  respostaDeLaIAIA
} from '../../../data/iaiaLocal.js';
import { Fragment, Suspense, forwardRef, lazy, useCallback, useContext, useEffect, useId, useImperativeHandle, useLayoutEffect, useMemo, useRef, useState } from 'react';
import { AlertTriangle, Copy, CornerUpRight, FileText, ImagePlus, Pin, Star, Trash2, X } from 'lucide-react';
import { Link, useNavigate } from '../../../app/contexts/RouterContext.jsx';
import { AppGridContext } from '../../../components/layout/AppGridShell.jsx';
import { useCapaEnrere } from '../../../components/PedraSeca/hooks/useCapaEnrere.js';
import { CONSULTA_TACTIL } from '../../../hooks/useBarresAmbScroll.js';
import CapcaleraConversa from './CapcaleraConversa.jsx';
import BarraCercaConversa from './BarraCercaConversa.jsx';
import BanerReferenciaPagina from './BanerReferenciaPagina.jsx';
import { normalitzaLlenguaXat, textXatV1225 } from '../i18nVistesXatV1225.js';
import Bombolla, { normalitzaReaccions } from './Bombolla.jsx';
import DialegCompartir from './DialegCompartir.jsx';
import SeparadorDia from './SeparadorDia.jsx';
import SeparadorNoLlegits from './SeparadorNoLlegits.jsx';
import BotoBaixar from './BotoBaixar.jsx';
import BarraResposta from './BarraResposta.jsx';
import Compositor, { esNomesLectura } from './Compositor.jsx';
import ControlsAdjunt from './ControlsAdjunt.jsx';
import VisorGaleriaXat from './VisorGaleriaXat.jsx';
import {
  MAX_PAGINES_NO_LLEGITS, MS_ESPERA_OBERTURA, MS_RESSALT, anotaGrups, anunciDeNous, caraDAutor, caresDelFil, clauDe,
  classificaCanvi, comportamentDesplacament, construeixFiles, estaAlFons, estatObertura, extremsSeq,
  imatgesDeLaGaleria, noLlegitsEnObrir, nousAnunciables, scrollPerCentrar, scrollPerDeixarDalt
} from '../conversa.js';
import { desaEsborrany, llegixEsborrany } from '../esborranys.js';
import { E2EE_ACTIU_PER_DEFECTE } from '../../../config/xifratXat.js';
import { useEstatXifratgeDelFil } from '../useSeguretatDelFil.js';
import { TEXTOS_XIFRATGE } from '../estatXifratgeFil.js';
import { avisDelBloqueig, nomDelMembre, useCanvisDeClau } from '../useCanvisDeClau.js';
/* B8C-5 (marató 261101_2143) · Silenciar la conversa: sense bandera (D-B8C-10). */
import { useSilenciDelFil } from '../useSilenciDelFil.js';
import { useArxivaDelFil } from '../useArxivaDelFil.js';
import DialegSilenci from './DialegSilenci.jsx';
import PanellAdjuntsConversa from './PanellAdjuntsConversa.jsx';
import { Dialeg, DialegConfirmacio } from '../../../components/PedraSeca/organismes/Dialeg.jsx';
import { potEliminarMissatgePerATothom } from '../eliminaPerATothomModel.js';

/* P1-12 pas 17 (pla 261101_1246, T7 · S5) · L'estat del xifratge d'esta conversa i el
   diàleg del número de seguretat, darrere de la bandera compilada. Apagada, Rollup
   plega les tres constants: ni el diàleg, ni el hook, ni cap text del xifratge entren
   al paquet (Conversa.e2eeApagat.produccio.test.js), i el menú «⋯» és el de sempre. */
const PanellSeguretatXat = E2EE_ACTIU_PER_DEFECTE ? lazy(() => import('./PanellSeguretatXat.jsx')) : null;
const SENSE_XIFRATGE = Object.freeze({ visible: false });
const useXifratgeDelFil = E2EE_ACTIU_PER_DEFECTE ? useEstatXifratgeDelFil : () => SENSE_XIFRATGE;
/* M02 (marató 261101_2143; disseny E2EE §4.4) · Els canvis de clau dels contactes:
   l'alerta al fil, el compositor bloquejat i «He parlat amb {nom}: continua», amb el
   mateix plegat. Apagada, ni l'alerta ni el hook entren al paquet. */
const AvisClauCanviada = E2EE_ACTIU_PER_DEFECTE ? lazy(() => import('./AvisClauCanviada.jsx')) : null;
const SENSE_CANVIS = Object.freeze({ bloquejat: false, avis: false });
const useCanvisDelFil = E2EE_ACTIU_PER_DEFECTE ? useCanvisDeClau : () => SENSE_CANVIS;
/* O4-CLAUDE-3 (D3-xat-iaia-e2ee-03; disseny E2EE D-18 a) · El retall d'una conversa
   xifrada es guarda a Notes sense xifratge d'extrem a extrem: abans, l'avís i la
   confirmació. Amb el mateix plegat: apagada, l'avís no entra al paquet. */
const AvisRetallXifrat = E2EE_ACTIU_PER_DEFECTE ? lazy(() => import('./AvisRetallXifrat.jsx')) : null;

/* Gauntlet 261025_0545 (IA-07) · El nom de la IAIA a la seua benvinguda, el
   del padró (identitatsSeed.js), com a la capçalera i a les bombolles. */
const NOM_IAIA = agentIASeed(IAIA_ID)?.name || 'IAIA MarIA';

/* xat-ux-a11y-02 (T7a, 261104) · Un Escape amb un diàleg obert és del diàleg
   (la guarda escapeDUnModal de XatSection): el Dialeg obri amb showModal() i
   només escolta `cancel`, que arriba DESPRÉS del keydown, i els diàlegs de la
   conversa (el retall xifrat, el silenci) hi arriben pel portal de React. El
   camí de l'esdeveniment el dona composedPath(), també dins d'un shadow root. */
const SELECTOR_MODAL_OBERT = 'dialog[open], .sdp-capa-modal:not([hidden])';
function escapeDUnDialeg(e) {
  const nadiu = e.nativeEvent ?? e;
  const cami = typeof nadiu.composedPath === 'function' ? nadiu.composedPath() : [];
  return (cami.length ? cami : [e.target]).some((node) => node?.nodeType === 1 && node.matches(SELECTOR_MODAL_OBERT));
}

/* IDEA-56 (pla 261029_1605, Bloc F.2) · Les respostes locals de la IAIA que
   es queden a la vista (les últimes). */
const MAXIM_RESPOSTES_LOCALS = 20;

/* Gauntlet 261029 (cicle 1, iaia-local-respostes-desordenades) · Cada
   resposta local va just darrere de la SEUA pregunta, no darrere de tota la
   llista: amb dues preguntes l'ordre era Q1, Q2, A1, A2, i al grup públic de
   /iaia la resposta semblava la de l'últim que algú havia escrit (la raó
   d'IA-07 per a la benvinguda). `respostes`: { missatge, pregunta: { id,
   text, previs } }. L'àncora és l'id del missatge propi que torna
   onSendMessage (el pendent i l'eco del servidor el comparteixen: el servidor
   és idempotent per id). Si no en torna cap, el primer missatge propi amb el
   mateix text que no hi era en preguntar (`previs`) ni ancora una altra
   resposta. Mai per creatAl: el rellotge del servidor i el del dispositiu no
   casen. Sense àncora a la llista (l'eco encara no ha arribat, o ja no hi
   és), al final, com abans. Una fila 'iaia-local' talla el grup
   (anotaGrups): la pregunta següent torna a portar la cua. Funció pura. */
function intercalaRespostesLocals(files, respostes) {
  if (!respostes.length) return files;
  const propies = files.filter((fila) => fila.tipus === 'missatge' && fila.msg?.sender === 'me');
  const perClau = new Set(propies.map((fila) => fila.clau));
  const preses = new Set();
  const darrere = new Map();
  const soltes = [];
  for (const { missatge, pregunta } of respostes) {
    const ancora = pregunta.id != null
      ? (perClau.has(pregunta.id) ? pregunta.id : null)
      : propies.find((fila) => !preses.has(fila.clau) && !pregunta.previs.has(fila.clau)
        && String(fila.msg.text ?? '').trim() === pregunta.text)?.clau ?? null;
    const fila = { tipus: 'iaia-local', clau: missatge.id, msg: missatge, preguntaText: pregunta?.text ?? '' };
    if (ancora == null) {
      soltes.push(fila);
      continue;
    }
    preses.add(ancora);
    darrere.set(ancora, [...(darrere.get(ancora) || []), fila]);
  }
  const intercalades = [];
  for (const fila of files) {
    intercalades.push(fila);
    if (fila.tipus === 'missatge' && darrere.has(fila.clau)) intercalades.push(...darrere.get(fila.clau));
  }
  return anotaGrups([...intercalades, ...soltes]);
}

/* Gauntlet 261025_0545 (XU-05) · Els missatges que creixen després de muntar
   (la foto o el vídeo que carreguen, la llista viva d'«El Comú»): només
   estes bombolles s'observen per a quedar-se al fons. */
const CREIXEN_DESPRES = new Set(['imatge', 'video', 'veu', 'llista_comu']);

/* Gauntlet 261025_0545 (XU-05, verificació en Chrome) · Marge d'arredoniment
   de scrollTop (els navegadors amb zoom en donen fraccions): menys d'un píxel
   no és que la persona haja pujat. */
const MARGE_SCROLL_PX = 1;

/* Gauntlet 261025_0545 (XU-05, revisió creuada) · El que la conversa ha vist
   o ha posat ella a la llista: on era (top) i fins on podia baixar (maxim,
   scrollHeight − clientHeight). */
function apuntaVist(vist, ol) {
  vist.top = ol.scrollTop;
  vist.maxim = ol.scrollHeight - ol.clientHeight;
}

/* La persona no ha pujat des de l'últim que s'ha vist: scrollTop no ha
   baixat més del marge. */
function noHaPujat(vist, ol) {
  return ol.scrollTop >= vist.top - MARGE_SCROLL_PX;
}

/* El contingut ha crescut davall de la persona: no ha pujat I la llista pot
   baixar més que abans (la foto, el compositor que creix, el teclat que
   encongix la vista). Sense creixement, un scroll que no baixa és la persona
   que puja a poc a poc (1 px o menys per scroll), no contingut. */
function haCrescut(vist, ol) {
  return noHaPujat(vist, ol) && ol.scrollHeight - ol.clientHeight > vist.maxim + MARGE_SCROLL_PX;
}

/* Gauntlet 261025_0545 (MISSED de verify-xat-ux) · Els llindars de
   l'observador de lectura. Amb 0,5 sol, una bombolla més alta que el doble
   de la llista no hi arribava mai (Chromium: isIntersecting false) i no es
   marcava mai. Les potències de dos avisen quan se'n veu prou tros: per a
   tota bombolla fins a 32 vegades la llista, n'hi ha una entre mitja llista
   i la llista sencera. */
const LLINDARS_VIST = [0, 1 / 32, 1 / 16, 1 / 8, 1 / 4, 1 / 2, 1];

/* Vista: la meitat de la bombolla o, si és més alta, mitja llista. Un
   navegador sempre en dona la ràtio; sense (un observador fals), mana
   isIntersecting. */
function esVista(entrada, alcadaLlista) {
  if (typeof entrada.intersectionRatio !== 'number') return Boolean(entrada.isIntersecting);
  if (!(entrada.intersectionRatio > 0)) return false;
  return entrada.intersectionRatio >= 0.5
    || (alcadaLlista > 0 && Number(entrada.intersectionRect?.height) >= alcadaLlista / 2);
}

/* Desplaça la llista i només la llista. Sense scrollTo (jsdom), el salt és sec. */
function desplacaLlista(ol, top, behavior) {
  if (typeof ol.scrollTo === 'function') ol.scrollTo({ top, behavior });
  else ol.scrollTop = top;
}

/* On és un missatge dins del contingut de la llista (px des de dalt del
   contingut, sense dependre del scroll). Null si no hi és o si no hi ha
   maquetació per a mesurar-lo (una caixa sense alçada). */
function posicioAlContingut(ol, clau) {
  if (clau == null) return null;
  const node = [...ol.querySelectorAll('[data-missatge]')].find((n) => n.getAttribute('data-missatge') === String(clau));
  if (!node) return null;
  const caixa = node.getBoundingClientRect();
  if (!caixa.height) return null;
  return caixa.top - ol.getBoundingClientRect().top + ol.scrollTop;
}

/* El coixí de dalt de la llista: el separador de no llegits hi queda com
   quedaria el primer missatge amb el scroll a zero. */
function coixiDalt(ol) {
  if (typeof getComputedStyle !== 'function') return 0;
  const valor = parseFloat(getComputedStyle(ol).paddingTop);
  return Number.isFinite(valor) ? valor : 0;
}

/* Gauntlet 261022_0225 (crítica Claude, F5) · La regió en viu (#11) té
   l'estat propi: anunciar els nous d'altres només repinta este <p>. Abans
   l'estat vivia a Conversa, i cada missatge d'altri feia un segon render de
   tota la conversa (20.002 bombolles amb 10.000 missatges). Conversa li
   passa els anunciables per la ref. */
/* Gauntlet 261025_0545 (XU-13) · Dos anuncis iguals seguits («Pep: ok» i
   «Pep: ok», o «2 missatges nous» dos vegades) deixaven el text igual i el
   lector callava el segon. Un espai dur alterna, com l'avís de les
   emoticones del compositor; un sol anunci per lot, com sempre. */
const AnunciDeNous = forwardRef(function AnunciDeNous({ t }, ref) {
  const [anunci, setAnunci] = useState('');
  useImperativeHandle(ref, () => (nous) => {
    const text = anunciDeNous(nous, t);
    setAnunci((abans) => (text && abans === text ? `${text}\u00A0` : text));
  }, [t]);
  return <p className="sdp-nomes-lector" role="status">{anunci}</p>;
});

/* Gauntlet 261022_0225 (crítica Claude, REV-ESTRES-2) · Cada missatge conserva
   l'objecte d'abans mentre els seus camps són els mateixos. XatContext torna a
   derivar la llista a cada missatge nou i a cada canvi dels fils, i
   combinaMissatges (els propis ja llegits) i anotaMissatgesBloquejats hi fan
   objectes nous amb els mateixos camps. Amb Bombolla memo, cada objecte nou
   repintava la seua bombolla: en un directe, un missatge entrant en repintava
   la meitat. Els objectes plans (metadades) es comparen un nivell més; la
   resta, per identitat. Si no canvia res, la llista d'abans. */
const esPla = (valor) => valor !== null && typeof valor === 'object'
  && [Object.prototype, null].includes(Object.getPrototypeOf(valor));
function mateixosCamps(a, b, nivell = 1) {
  const claus = Object.keys(a);
  if (claus.length !== Object.keys(b).length) return false;
  return claus.every((clau) => Object.hasOwn(b, clau) && (Object.is(a[clau], b[clau])
    || (nivell > 0 && esPla(a[clau]) && esPla(b[clau]) && mateixosCamps(a[clau], b[clau], nivell - 1))));
}
function estabilitza(rebuts, previ) {
  if (!previ) return { llista: rebuts, perClau: new Map(rebuts.map((m, i) => [clauDe(m, i), m])) };
  const perClau = new Map();
  let igual = rebuts.length === previ.llista.length;
  const llista = rebuts.map((m, i) => {
    const clau = clauDe(m, i);
    const abans = previ.perClau.get(clau);
    const estable = abans && esPla(m) && abans !== m && mateixosCamps(abans, m) ? abans : m;
    perClau.set(clau, estable);
    if (estable !== previ.llista[i]) igual = false;
    return estable;
  });
  return { llista: igual ? previ.llista : llista, perClau };
}

/* Pla 261014_1450 (front C) · Qui signa ja no ho diu el Compositor (R21.8
   en va retirar la línia «Escrius com a…»): ho diu la capçalera
   (CapcaleraConversa, quiSigna) quan el fil el signa una entitat. Gauntlet
   R22 (xat-06) · `entitatActiva`, que ja no llegia ningú, ja no baixa per
   ací. La UI de la conversa continua sense llegir cap context d'identitat
   (Conversa.antics.test.jsx el simula sense actor). */
/* Fase D (261020, tasca 2; pla 261020_1300) · `moderacio`: el valor de
   useModeracio, només amb la capacitat i una sessió (XatSection; mai el xat
   de mostra). Amb ell, cada bombolla d'una altra persona porta «Denuncia el
   missatge» i, si es pot, «Bloqueja {nom}» (objectiuDeMissatge), i la
   capçalera d'un directe 1:1, «Denuncia {nom}» i «Bloqueja {nom}» o
   «Desbloqueja {nom}» (objectiuDeContrapart). Sense, el DOM de sempre. */
/* Fase E (261020, tasca 3; pla 261020_2045) · `actorLlista` ({ id, nom } de
   la sessió, memoritzat a XatSection) i `onMutaLlista` (el port de la tasca 4)
   baixen a cada Bombolla per a la llista viva d'«El Comú». Per props, com
   moderacio: la conversa no llig cap context d'identitat.
   Sense, les llistes es lligen però no es toquen. */
/* Ordre del Mestre (261021, pla 261021_0015 §8.5) · `onTornaAOrigen` baixa
   tal qual a la capçalera: la fletxa torna a la pàgina d'on s'ha entrat
   (origenDelXat.js). Sense, la fletxa de sempre (onBack). */
/* Gauntlet 261025_0545 (XC-14 / XU-07) · `carregat` (filCarregat del
   context, per XatSection) diu si el fil ja s'ha llegit alguna vegada:
   mentre no, una conversa sense missatges diu «Carregant la conversa…» i no
   «Cap missatge encara». `avisFil` (l'avís del fil, avisFil del context) es
   veu damunt del compositor sense tapar res, amb «Torna-ho a provar»
   (`onReintentaFil`, recarregaFil). Sense, el de sempre. */
/* Gauntlet 261025_0545 (D5, revisió creuada) · `tipusAvisFil` diu què ha
   fallat ('lectura' o 'marca') i tria el text de l'avís; `llegintFil`, si
   una lectura del fil vola: «Torna-ho a provar» ho diu i no torna a demanar.
   Un context d'abans no els porta: 'lectura' i false, el de sempre. */
/* IDEA-56 (pla 261029_1605, Bloc F.2) · `respostaLocalIAIA` (per defecte,
   respostaDeLaIAIA, el cervell local de data/iaiaLocal.js), només amb
   `cortesiaIAIA` (remot amb sessió, al grup públic de /iaia, on ningú no
   contesta): després d'enviar la pregunta, la IAIA respon ací mateix, amb una
   bombolla seua i l'avís «Resposta local de la IAIA: només la veus tu…».
   La resposta viu a l'estat d'esta conversa: mai no va al port, al servidor
   ni a IndexedDB, no porta `seq` (no marca res com a llegit) i es perd en
   canviar de fil o recarregar (Política 2.5, §14: «no es guarda»).
   «Oblida les respostes de la IAIA» les lleva abans; les preguntes
   publicades continuen al servidor. Si l'enviament falla o la persona no
   accepta les normes, no hi ha resposta. */
/* T7a (261104) · xat-ux-a11y-05: `senseSessio` (XatSection, el Xat de mostra)
   amaga «Envia l’esborrany al Bloc de Notes» de la IAIA: sense sessió, crear
   la nota falla sempre. Per defecte fals: el de sempre. */
/* v1.2.28 · C1 · Quant de temps després d'un enviament d'ací un missatge teu ja confirmat encara és «el que acabes d'enviar». */
const MS_ENVIAMENT_RECENT = 60_000;

export default function Conversa({
  initialText = '', clauEsborrany = null, fil, messages: missatgesRebuts, onSendMessage, onSendMedia = null, configAdjunts, usuariAdjunts, onBack, onEnviaAlBloc, onCopia,
  hiHaMes, carregantMes, onCarregaMes, esperaAntics = null, onReintenta, onDescarta, onMarcaVist, locale, t,
  moderacio = null, actorLlista = null, onMutaLlista = null, onTornaAOrigen = null, peu = null, cortesiaIAIA = false, consultaIAIA = false,
  carregat = true, avisFil = null, onReintentaFil = null, tipusAvisFil = 'lectura', llegintFil = false, respostaLocalIAIA = respostaDeLaIAIA,
  senseSessio = false, escrivint = 0, onEscrivint = null, onOblidaSessioIAIA = null,
  ambContingutCompartit = false, ambArxivar = false, canals = null, onTriaCanal = null,
  caraPropia = null, nomPropi = '', rutaPropia = null,
  filsPerReenviar = null, onReenviaMissatge = null, onNouGrupReenvia = null,
  onAlternaReaccio = null, onAlternaDestacat = null, onAlternaFixat = null,
  onEliminaMissatge = null, onObriDirecteAmb = null,
  /* v1.2.8 + IDEA-342 · «Elimina per a tothom» sense caducitat i amb autoria multi-barret. */
  onEliminaPerATothom = null,
  orgIdsPermeses = null,
  referenciaPagina = null,
  missatgeInicialId = '',
  cercadorConversa = null,
  onCanviaConsultaCerca = null,
  resultatsCercaExterns = null,
  carregantCercaExterns = false,
  errorCercaExterns = null,
  onCarregaMissatgePerId = null,
  /* XAT-B01 (v1.2.25 · Lot G6, K-G6-PENDENT) · Cancel·la una bombolla pròpia pendent sense el diàleg
     d'eliminar (XatContext.cancelaEnviament, via XatSection). Sense ella, la bombolla ofereix «Elimina». */
  onCancelaEnviament = null
}) {
  const navigate = useNavigate();
  /* REV-ESTRES-2 · La llista amb els objectes d'abans (estabilitza); la ref
     guarda la de l'últim render confirmat. */
  const establesRef = useRef(null);
  const estables = useMemo(() => estabilitza(missatgesRebuts, establesRef.current), [missatgesRebuts]);
  useLayoutEffect(() => { establesRef.current = estables; }, [estables]);
  const [amagatsLocals, setAmagatsLocals] = useState(() => new Set());
  const [eliminatsLocals, setEliminatsLocals] = useState(() => new Set());
  const [reaccionsLocals, setReaccionsLocals] = useState(() => new Map());
  const [destacatsLocals, setDestacatsLocals] = useState(() => new Map());
  const [fixatIdLocal, setFixatIdLocal] = useState(undefined);
  const [dialegElimina, setDialegElimina] = useState(null);
  const [lotReenvia, setLotReenvia] = useState(null);
  const obridorEliminaRef = useRef(null);
  const obridorReenviaRef = useRef(null);
  const esMissatgeEsborrat = useCallback(
    (m) => Boolean(m?.esborrat) || m?.esborratAl != null || (m?.id != null && eliminatsLocals.has(String(m.id))),
    [eliminatsLocals]
  );
  const messages = useMemo(() => {
    const teOcults = amagatsLocals.size > 0
      || eliminatsLocals.size > 0
      || estables.llista.some((m) => Boolean(m?.esborrat) || m?.esborratAl != null);
    if (!teOcults) return estables.llista;
    return estables.llista.filter((m) => {
      if (esMissatgeEsborrat(m)) return false;
      return m?.id == null || !amagatsLocals.has(String(m.id));
    });
  }, [estables.llista, amagatsLocals, eliminatsLocals, esMissatgeEsborrat]);
  const [text, setText] = useState(() => initialText || llegixEsborrany(clauEsborrany));
  const [modeSeleccio, setModeSeleccio] = useState(false);
  const [triats, setTriats] = useState(() => new Set());
  const [creantNota, setCreantNota] = useState(false);
  const [resposta, setResposta] = useState(null);
  const [aBaix, setABaix] = useState(true);
  const [nousAvall, setNousAvall] = useState(0);
  const [ressalt, setRessalt] = useState(null);
  const [avisFilTancat, setAvisFilTancat] = useState(null);
  const clauAvisFil = avisFil ? `${fil?.id ?? ''}::${tipusAvisFil}::${String(avisFil)}` : null;
  /* P1-12 pas 17 (T7 · S5) · L'estat del xifratge (invisible amb la bandera apagada) i el
     diàleg del número: null mentre no s'ha obert mai (no es carrega), true obert, false tancat. */
  const xifratge = useXifratgeDelFil(fil);
  const [panellXifratge, setPanellXifratge] = useState(null);
  /* B8C-5 · L'entrada del silenci al menú «⋯» i el seu diàleg (null fora del proveïdor). */
  const silenci = useSilenciDelFil(fil, t, locale);
  /* Onada R22 · T1 · Arxiu de la conversa i gestor d'adjunts compartits. */
  const arxiva = useArxivaDelFil(fil, t);
  const [contingutCompartitObert, setContingutCompartitObert] = useState(false);
  const obridorContingutRef = useRef(null);
  const [cercaConversaOberta, setCercaConversaOberta] = useState(false);
  const idBarraCerca = useId();
  const refBotoCerca = useRef(null);
  const idiomaConversa = normalitzaLlenguaXat(locale);
  const tancaCercaConversa = useCallback(() => {
    setCercaConversaOberta(false);
    refBotoCerca.current?.focus();
  }, []);
  useCapaEnrere(cercaConversaOberta && !modeSeleccio, tancaCercaConversa);
  const [oblitObert, setOblitObert] = useState(null);
  /* La via que el diàleg confirma, fixada en obrir-lo: el títol i el text no
     canvien mentre es tanca, quan ja no queda res per oblidar. */
  const [viaDelDialeg, setViaDelDialeg] = useState(null);
  const [oblidant, setOblidant] = useState(false);
  const [errorOblit, setErrorOblit] = useState(false);
  /* Els nous d'altres que ha d'anunciar la regió en viu (#11): AnunciDeNous. */
  const anunciRef = useRef(null);
  /* En estret (mòbil), enfocar el camp obriria el teclat (#6). */
  const estret = useContext(AppGridContext)?.mida === 'estret';

  /* El fil tal com era en obrir-lo (XatSection munta Conversa amb key=fil.id:
     muntar és obrir). La marca de `fil` puja mentre llegixes (marcaVist) i el
     separador no s'ha de moure per això. Un visitant d'un fil de pàgina no
     té marca pròpia: res no hi compta com a no llegit, com a la llista (#2). */
  const [enObrir] = useState(() => ({
    marca: fil?.participant === false ? null : fil?.llegitFinsSeq,
    ultimSeq: fil?.ultimSeq ?? null,
    total: fil?.noLlegits ?? null
  }));
  /* Límits de l'espera: el temps (MS_ESPERA_OBERTURA) i l'historial cap
     arrere que ja no arriba o que passa de MAX_PAGINES_NO_LLEGITS (#4). */
  const [esperaEsgotada, setEsperaEsgotada] = useState(false);
  const [anticsEsgotats, setAnticsEsgotats] = useState(false);
  const fase = estatObertura(messages, { ultimSeq: enObrir.ultimSeq, llegitFinsSeq: enObrir.marca, hiHaMes });
  const potFixar = fase === 'llesta' || (fase === 'antics' && anticsEsgotats) || (fase !== 'buida' && esperaEsgotada);
  const separadorAra = () => noLlegitsEnObrir(messages, enObrir.marca, { hiHaMes, total: enObrir.total });
  /* undefined: la conversa encara no és llesta (sense missatges, o esperant
     que la llista estiga al dia); null: no hi ha no llegits; { clau, quants }:
     el separador. Es fixa una sola vegada i ja no es recalcula. */
  const [noLlegits, setNoLlegits] = useState(() => (potFixar ? separadorAra() : undefined));
  if (noLlegits === undefined && potFixar) setNoLlegits(separadorAra());
  const llesta = noLlegits !== undefined;
  /* Gauntlet 261025_0545 (XC-14) · El fil encara no s'ha llegit mai i no hi
     ha res a mostrar: la llista està ocupada, no buida. */
  const carregantFil = carregat === false && messages.length === 0;
  /* D5 · Si la primera lectura ha fallat, mana l'avís: mai «Carregant la
     conversa…» i l'avís alhora. La llista està ocupada mentre no hi ha avís
     o mentre «Torna-ho a provar» torna a llegir. */
  const textCarregant = carregantFil && !avisFil;
  const llistaOcupada = carregantFil && (!avisFil || Boolean(llegintFil));

  const llistaRef = useRef(null);
  const sentinellaRef = useRef(null);
  const campRef = useRef(null);
  const aBaixRef = useRef(true);
  /* Gauntlet 261025_0545 (XU-05, verificació en Chrome) · L'últim scrollTop
     de la llista que la conversa ha vist o ha posat ella: amb ell se sap si
     un scroll és la persona que puja (baixa) o el contingut que creix.
     Revisió creuada · I fins on podia baixar llavors (apuntaVist): sense
     creixement, el scroll és de la persona encara que no haja baixat. */
  const vistRef = useRef({ top: 0, maxim: 0 });
  /* Cert mentre dura el salt suau de «Baixa al final» (#5). */
  const baixantRef = useRef(false);
  /* El salt inicial ja s'ha fet (una sola vegada, amb la llista llesta). Si
     has enviat mentre la conversa esperava, el salt no t'allunya del que has
     escrit: es queda al fons, i el separador, al seu lloc (#1). */
  const posicionadaRef = useRef(false);
  const teuEnEsperaRef = useRef(false);
  /* v1.2.28 · C1 · L'últim enviament fet des d'esta conversa (text, adjunt o reenviament): només el que acabes
     d'enviar d'ací et porta al fons; un missatge teu ja confirmat d'un altre aparell no t'arrossega. */
  const darrerEnviamentRef = useRef(0);
  const marcaEnviament = useCallback(() => { darrerEnviamentRef.current = Date.now(); }, []);
  /* Les pàgines d'historial demanades per a arribar al primer no llegit, i
     el seq més baix que hi havia en demanar l'última (#4). */
  const enrereRef = useRef({ pagines: 0, minim: undefined });
  /* Si el camp mostra l'esborrany de la persona (o el que ella hi ha escrit)
     i no el text de ?context= (#3). */
  const esborranyPropiRef = useRef(!initialText);
  /* Una resposta tardana d'enviar no pot desfer una edició, una cita o un
     enviament posterior, ni recrear l'esborrany després de desmuntar. */
  const revisioCompositorRef = useRef(0);
  useEffect(() => () => { revisioCompositorRef.current += 1; }, []);
  /* IDEA-56 (Bloc F.2) · Les respostes locals de la IAIA (vegeu
     `respostaLocalIAIA`), en una cua perquè arriben en l'ordre de les
     preguntes, i si la conversa encara és muntada (en l'efecte: resistent a
     StrictMode). Cap setState després de desmuntar.
     Gauntlet 261029 (cicle 1) · Cada una porta la seua pregunta, per a anar
     darrere d'ella (intercalaRespostesLocals): { missatge, pregunta }. */
  const [respostesLocals, setRespostesLocals] = useState([]);
  const muntadaRef = useRef(false);
  const comptadorLocalRef = useRef(0);
  const cuaLocalRef = useRef(Promise.resolve());
  /* R21 (carril f1) · Puja amb cada oblit de les respostes locals: una
     resposta que encara volava no torna a aparéixer després. */
  const generacioLocalRef = useRef(0);
  useEffect(() => {
    muntadaRef.current = true;
    return () => { muntadaRef.current = false; };
  }, []);

  /* R21.4-UI + R21 (carril f1) · «Oblida» té tres vies, i cada una diu el
     que fa de veritat (Política 2.5, §14): la sessió local (títol al
     navegador i missatges en memòria), el fil principal iaia-local (només en
     memòria) i, al xat de la IAIA amb cortesia, les respostes locals (en
     memòria; les preguntes enviades continuen al servidor). */
  const potOblidarSessio = Boolean(fil?.sessioLocalIAIA && typeof onOblidaSessioIAIA === 'function');
  const potOblidarFilLocal = Boolean(fil?.filLocalIAIA && !fil?.sessioLocalIAIA && typeof onOblidaSessioIAIA === 'function' && messages.length > 1);
  const potOblidarCortesia = Boolean(cortesiaIAIA && !fil?.filLocalIAIA && respostesLocals.length > 0);
  const viaOblit = (potOblidarSessio && 'sessio') || (potOblidarFilLocal && 'local') || (potOblidarCortesia && 'cortesia') || null;
  const textosOblit = (via) => (via === 'cortesia'
    ? {
      accio: t('section.xat.iaia.oblit.accioCortesia', 'Oblida les respostes de la IAIA'),
      text: t('section.xat.iaia.oblit.textCortesia', 'S’esborraran de la pantalla les respostes locals de la IAIA, que només veus tu. Les preguntes que has enviat no s’esborren: continuen al servidor, i en un xat públic les poden llegir les altres persones.'),
      confirma: t('section.xat.iaia.oblit.confirmaCortesia', 'Oblida les respostes')
    }
    : {
      accio: t('section.xat.iaia.oblit.accio', 'Oblida esta conversa'),
      text: via === 'local'
        ? t('section.xat.iaia.oblit.textLocal', 'S’esborraran de la pantalla les preguntes i les respostes d’esta conversa amb la IAIA. Este dispositiu no en guarda cap còpia.')
        : t('section.xat.iaia.oblit.text', 'S’esborraran el títol guardat i els missatges temporals d’esta conversa en este dispositiu.'),
      confirma: t('section.xat.iaia.oblit.confirma', 'Oblida la conversa')
    });
  /* regressio_ui_xat-06 · El diàleg es tanca per la via normal (obert=false)
     encara que ja no quede res per oblidar, i no es desmunta obert. Com que
     l'entrada del menú desapareix, el focus torna explícitament al «⋯» que
     l'ha obert (WCAG 2.4.3), després que Dialeg (fill: el seu efecte va
     abans) haja tancat el <dialog>; mai no cau a <body>. */
  const obridorOblitRef = useRef(null);
  const focusAlObridorRef = useRef(false);
  useEffect(() => {
    if (oblitObert !== false || !focusAlObridorRef.current) return;
    focusAlObridorRef.current = false;
    const obridor = obridorOblitRef.current;
    if (obridor?.isConnected) obridor.focus({ preventScroll: true });
  }, [oblitObert]);
  const confirmaOblit = async () => {
    if (oblidant) return;
    if (!viaDelDialeg || viaDelDialeg !== viaOblit) { focusAlObridorRef.current = true; setOblitObert(false); return; }
    setOblidant(true);
    setErrorOblit(false);
    try {
      if (viaDelDialeg === 'cortesia') {
        generacioLocalRef.current += 1;
        setRespostesLocals([]);
      } else {
        await onOblidaSessioIAIA(fil.id);
      }
      focusAlObridorRef.current = true;
      setOblitObert(false);
    } catch {
      setErrorOblit(true);
    } finally {
      setOblidant(false);
    }
  };
  const geometria = useRef({ claus: [], alcada: 0 });
  /* Als grups i als Avisos cada bombolla diu qui l'ha escrita. */
  const esGrup = fil?.tipus === 'grup' || fil?.tipus === 'canal';
  /* Es respon on es pot escriure: la mateixa regla que amaga el compositor. */
  const potRespondre = !esNomesLectura(fil);

  /* Esborrany de la conversa: es desa quan la persona escriu (un text buit
     l'esborra), mai en muntar. Així el text que porta ?context= (initialText)
     es mostra però no trepitja l'esborrany d'eixa conversa mentre no s'edite
     (#3). Sense clau, res no ix d'ací. */
  const canviaText = useCallback((valor) => {
    revisioCompositorRef.current += 1;
    esborranyPropiRef.current = true;
    setText(valor);
    onEscrivint?.(valor.trim().length > 0);
    desaEsborrany(clauEsborrany, valor);
  }, [clauEsborrany, onEscrivint]);

  /* Si la llista és a baix (a menys de LLINDAR_FONS_PX): ho recorda la ref,
     per a decidir en arribar un missatge, i l'estat, per al botó. Durant el
     salt suau de «Baixa al final» els scrolls intermedis de l'animació no
     desfan el «ja eres a baix»: el salt s'acaba en arribar al fons o quan la
     persona toca la llista (#5). scrollend no és de Baseline 2022. */
  const actualitzaFons = useCallback(() => {
    const ol = llistaRef.current;
    if (!ol) return;
    apuntaVist(vistRef.current, ol);
    const baix = estaAlFons(ol);
    if (baixantRef.current && !baix) return;
    baixantRef.current = false;
    aBaixRef.current = baix;
    setABaix(baix);
    if (baix) setNousAvall(0);
  }, []);

  /* Gauntlet 261025_0545 (XU-05, verificació en Chrome) · El navegador
     dispara el scroll pendent (el d'una fixació d'abans) ABANS que la crida
     del ResizeObserver del mateix fotograma: una foto que ja era a la memòria
     cau, o el compositor que creix a tecla seguida, el feien llegir lluny del
     fons i «ja eres a baix» queia; l'observador ja no fixava i el final
     quedava tapat amb «Baixa al final» (4 de 4 en Chrome). Un scroll només
     vol dir que la persona ha deixat el fons si scrollTop ha baixat: si eres
     a baix i no ha baixat, el que ha canviat és el contingut, i t'hi quedes.
     Pujar sempre baixa scrollTop; el salt al separador, la cita i els antics
     de dalt els decidix el codi que els fa (actualitzaFons), no este scroll.
     Gauntlet 261025_0545 (XU-05, revisió creuada) · No haver baixat no basta:
     un trackpad, un dit o una roda de precisió lents (uns 60 px/s o menys en
     Chrome) mouen la llista 1 px o menys per scroll, i com que cada scroll
     dins del fons apunta on és, en passar el llindar semblava contingut que
     creix i tornava al fons sense botó (6 de 6 en Chrome). Només es fixa si
     la llista pot baixar més que l'últim cop que s'ha vist (haCrescut). */
  const enScroll = useCallback(() => {
    const ol = llistaRef.current;
    if (!ol) return;
    if (aBaixRef.current && !baixantRef.current && !estaAlFons(ol) && haCrescut(vistRef.current, ol)) {
      ol.scrollTop = ol.scrollHeight;
      apuntaVist(vistRef.current, ol);
      return;
    }
    actualitzaFons();
  }, [actualitzaFons]);

  /* XU-05 (verificació) · Si la persona interromp el salt suau de «Baixa al
     final», la llista és seua des d'eixe moment: es mira on ha quedat (a mig
     camí, el botó torna) i el scroll següent ja no es pren per contingut que
     creix. Fora del salt no s'hi apunta res: la roda i el dit són passius, i
     Chrome pot haver mogut la llista ABANS d'avisar-ne (en Chrome, apuntar-hi
     el scrollTop tornava al fons qui pujava 120 px amb la roda). */
  const interrompBaixada = useCallback(() => {
    if (!baixantRef.current) return;
    baixantRef.current = false;
    actualitzaFons();
  }, [actualitzaFons]);

  /* Scroll segons el que ha canviat (conversa.js, classificaCanvi):
     · el salt inicial, una sola vegada i amb la llista llesta, va al
       separador de no llegits o, si no n'hi ha, al fons; mentre no és llesta,
       la primera llista va provisionalment al fons;
     · els antics carregats per dalt conserven la posició de lectura;
     · els nous baixen al fons si ja eres a baix o si n'hi ha de teus; si
       no, se sumen al recompte del botó «Baixa al final». Els d'altres
       s'anuncien a la regió en viu (#11). */
  useLayoutEffect(() => {
    const ol = llistaRef.current;
    if (!ol) return;
    const previ = geometria.current;
    const canvi = classificaCanvi(previ.claus, messages);
    if (llesta && !posicionadaRef.current && messages.length) {
      posicionadaRef.current = true;
      const separador = teuEnEsperaRef.current ? null : ol.querySelector('.sdp-xat-no-llegits');
      ol.scrollTop = separador
        ? scrollPerDeixarDalt(ol.scrollTop, ol.getBoundingClientRect(), separador.getBoundingClientRect(), coixiDalt(ol))
        : ol.scrollHeight;
      actualitzaFons();
    } else if (canvi.inicial) {
      ol.scrollTop = ol.scrollHeight;
      actualitzaFons();
    } else {
      /* Auditoria de Codex 2150, C6-X1: si en el mateix render entren antics
         per dalt i nous per baix (carregaMissatges i carregaMesAntics són
         independents), tot el creixement no és de dalt. Es compensa el que
         s'ha mogut el missatge que abans era el primer; sense maquetació per
         a mesurar-lo, el creixement sencer, com abans. */
      if (canvi.antics > 0) {
        const ara = posicioAlContingut(ol, previ.ancora?.clau);
        ol.scrollTop += ara != null && previ.ancora?.pos != null
          ? ara - previ.ancora.pos
          : ol.scrollHeight - previ.alcada;
        /* XU-05 (verificació) · La compensació és del codi, no de la persona. */
        apuntaVist(vistRef.current, ol);
      }
      if (canvi.nous.length) {
        const recent = Date.now() - darrerEnviamentRef.current < MS_ENVIAMENT_RECENT;
        const teu = canvi.nous.some((m) => m?.sender === 'me' && (m.seq == null || m.estatEnviament === 'pendent' || recent));
        if (teu && !posicionadaRef.current) teuEnEsperaRef.current = true;
        if (teu || aBaixRef.current) {
          ol.scrollTop = ol.scrollHeight;
          actualitzaFons();
        } else {
          /* Fase D (261020, tasca 2) · Els de qui has bloquejat no compten. */
          const aliens = canvi.nous.filter((m) => m?.sender !== 'me' && !m?.bloquejat).length;
          if (aliens) setNousAvall((n) => n + aliens);
        }
        /* Només després del salt inicial: la càrrega d'obrir no s'anuncia. */
        const anunciables = nousAnunciables(canvi.nous);
        if (posicionadaRef.current && anunciables.length) anunciRef.current?.(anunciables);
      }
    }
    const claus = messages.map(clauDe);
    geometria.current = { claus, alcada: ol.scrollHeight, ancora: { clau: claus[0], pos: posicioAlContingut(ol, claus[0]) } };
  }, [messages, llesta, actualitzaFons]);

  /* La barra de resposta ocupa lloc davall de la llista: si eres a baix, s'hi
     continua (com a les apps de missatgeria, l'últim missatge no queda tapat).
     Gauntlet 261025_0545 (XC-14) · L'avís del fil també hi ocupa lloc.
     IDEA-56 (Bloc F.2) · I la resposta local de la IAIA, que arriba pel final. */
  useLayoutEffect(() => {
    const ol = llistaRef.current;
    if (!ol || !aBaixRef.current) return;
    ol.scrollTop = ol.scrollHeight;
    apuntaVist(vistRef.current, ol);
  }, [resposta, avisFil, respostesLocals]);

  /* Gauntlet 261025_0545 (XU-05) · Enganxada al fons també quan canvia una
     mida i no la llista: la foto que acaba de carregar, el compositor que
     creix fins a 6 línies, la barra de l'adjunt o el teclat d'Android, que
     encongix la vista (SystemBars). Cap d'eixos canvis fa scroll, i el final
     quedava tapat sense «Baixa al final». Si eres a baix, t'hi quedes; si no,
     res no salta. S'observa la caixa de la llista i només les bombolles que
     creixen després de muntar (CREIXEN_DESPRES): observar-les totes serien
     10.000 observacions amb 10.000 missatges. Sense ResizeObserver, com abans.
     Verificació en Chrome · Si scrollTop ha baixat des de l'últim que s'ha
     vist (una animació de teclat que puja i el seu scroll encara no ha
     arribat), no es fixa: es mira on és. Una retallada del navegador quan el
     contingut s'encongix també el baixa, però deixa la llista al fons. */
  const midesRef = useRef(null);
  useEffect(() => {
    const ol = llistaRef.current;
    if (!ol || typeof ResizeObserver === 'undefined') return undefined;
    /* v1.2.28 · C1 · Lluny del fons, el que creix sencer per damunt de la vista (una foto o un vídeo que acaba de
       carregar, també els d'una pàgina d'antics) empenyia el que llegeixes. Chromium i Firefox ho compensen sols
       (overflow-anchor); Safari i el WKWebView, no: ací es compensa només sense ancoratge natiu, per no fer-ho dues
       vegades. Les alçades es recorden per node; la primera mesura no compensa res. */
    const alcades = new WeakMap();
    const ancoratgeNatiu = typeof CSS !== 'undefined' && typeof CSS.supports === 'function' && CSS.supports('overflow-anchor', 'auto');
    const creixementDeDalt = (entrades) => {
      let delta = 0;
      const dalt = ol.getBoundingClientRect().top;
      for (const entrada of entrades || []) {
        const node = entrada?.target;
        if (!node || node === ol) continue;
        const caixa = node.getBoundingClientRect();
        const abans = alcades.get(node);
        alcades.set(node, caixa.height);
        if (abans == null || caixa.height === abans) continue;
        if (caixa.bottom - (caixa.height - abans) <= dalt + MARGE_SCROLL_PX) delta += caixa.height - abans;
      }
      return ancoratgeNatiu ? 0 : delta;
    };
    const observador = new ResizeObserver((entrades) => {
      const delta = creixementDeDalt(entrades);
      if (aBaixRef.current && noHaPujat(vistRef.current, ol)) {
        ol.scrollTop = ol.scrollHeight;
        apuntaVist(vistRef.current, ol);
      } else {
        if (delta) {
          ol.scrollTop += delta;
          apuntaVist(vistRef.current, ol);
        }
        actualitzaFons();
      }
    });
    observador.observe(ol);
    midesRef.current = { observador, observats: new Set() };
    return () => {
      observador.disconnect();
      midesRef.current = null;
    };
  }, [actualitzaFons]);
  useEffect(() => {
    const mides = midesRef.current;
    const ol = llistaRef.current;
    if (!mides || !ol) return;
    const creixen = new Set(messages.filter((msg) => msg?.id != null && CREIXEN_DESPRES.has(msg.tipus)).map((msg) => String(msg.id)));
    const nodes = creixen.size ? [...ol.querySelectorAll('[data-missatge]')] : [];
    const actuals = new Set(nodes.filter((node) => creixen.has(node.getAttribute('data-missatge'))));
    for (const node of mides.observats) {
      if (actuals.has(node)) continue;
      mides.observador.unobserve?.(node);
      mides.observats.delete(node);
    }
    for (const node of actuals) {
      if (mides.observats.has(node)) continue;
      mides.observador.observe(node);
      mides.observats.add(node);
    }
  }, [messages]);

  useEffect(() => {
    setModeSeleccio(false);
    /* Gauntlet 261022_0225 (crítica Claude, F6) · Un Set nou sempre és un
       estat nou: en muntar, forçava un segon render de tota la conversa. Ara
       només es buida si hi havia res triat. */
    setTriats((previs) => (previs.size ? new Set() : previs));
    setAmagatsLocals((previs) => (previs.size ? new Set() : previs));
    setEliminatsLocals((previs) => (previs.size ? new Set() : previs));
    setReaccionsLocals((previs) => (previs.size ? new Map() : previs));
    setDestacatsLocals((previs) => (previs.size ? new Map() : previs));
    setFixatIdLocal((previ) => (previ !== undefined ? undefined : previ));
    setDialegElimina((previ) => (previ !== null ? null : previ));
    setLotReenvia((previ) => (previ !== null ? null : previ));
  }, [fil?.id]);

  /* L'espera a estar al dia té límit: passat MS_ESPERA_OBERTURA es fixa amb
     el que hi ha (el comportament d'abans), perquè una càrrega que no arriba
     no deixe mai la marca de lectura penjada (#1). */
  useEffect(() => {
    if (llesta) return undefined;
    const temporitzador = setTimeout(() => setEsperaEsgotada(true), MS_ESPERA_OBERTURA);
    return () => clearTimeout(temporitzador);
  }, [llesta]);

  /* Amb no llegits per damunt de la pàgina, es demana historial cap arrere
     fins que hi entra el primer (#4). Una petició que no porta res de nou, o
     passar de MAX_PAGINES_NO_LLEGITS, acaba l'espera: el separador es fixa
     amb el que hi ha i diu els no llegits del fil (noLlegitsEnObrir, total). */
  useEffect(() => {
    if (llesta || fase !== 'antics' || anticsEsgotats || carregantMes) return;
    const { minim } = extremsSeq(messages);
    const previ = enrereRef.current;
    if (previ.pagines >= MAX_PAGINES_NO_LLEGITS || previ.minim === minim) {
      setAnticsEsgotats(true);
      return;
    }
    enrereRef.current = { pagines: previ.pagines + 1, minim };
    onCarregaMes?.();
  }, [llesta, fase, anticsEsgotats, carregantMes, messages, onCarregaMes]);

  /* Carrega automàtica de l'historial en arribar a dalt (XAT-A23).
     Auditoria 261008 (B09) · Un observador nou notifica de seguida si el
     sentinella és a la vista: quan una càrrega fallava, `carregantMes` tornava
     a false, l'observador es tornava a crear i la tornava a demanar a
     l'instant (sense xarxa, un bucle de peticions). Amb `esperaAntics` (el
     context, esperaDeLHistorial) no es crea cap observador dins de l'espera
     (`fins`) i, amb `manual`, gens: només el botó «Carrega'n més» o la xarxa
     que torna. Passada l'espera, `despertaAntics` el torna a crear. Sense
     `esperaAntics`, com sempre. */
  const anticsManual = Boolean(esperaAntics?.manual);
  const anticsFins = Number(esperaAntics?.fins) || 0;
  const [despertaAntics, setDespertaAntics] = useState(0);
  const estatAnticsRef = useRef(null);
  estatAnticsRef.current = { filId: fil?.id, hiHaMes, carregantMes, anticsManual, anticsFins, onCarregaMes };
  useEffect(() => {
    const node = sentinellaRef.current;
    if (!node || !hiHaMes || carregantMes || anticsManual || typeof IntersectionObserver === 'undefined') return undefined;
    const resta = anticsFins - Date.now();
    if (resta > 0) {
      const temporitzador = setTimeout(() => setDespertaAntics((n) => n + 1), resta);
      return () => clearTimeout(temporitzador);
    }
    let vigent = true;
    const filId = fil?.id;
    const observador = new IntersectionObserver((entrades) => {
      /* Una notificació encolada abans de disconnect() no pot saltar
         l'espera ni demanar historial d'una altra conversa. */
      const actual = estatAnticsRef.current;
      if (!vigent || actual.filId !== filId || !actual.hiHaMes || actual.carregantMes
        || actual.anticsManual || actual.anticsFins > Date.now()) return;
      if (entrades.some((e) => e.isIntersecting)) actual.onCarregaMes?.();
    }, { root: llistaRef.current });
    observador.observe(node);
    return () => { vigent = false; observador.disconnect(); };
  }, [fil?.id, hiHaMes, carregantMes, onCarregaMes, anticsManual, anticsFins, despertaAntics]);

  /* Marcar com a llegit només el que ha entrat en pantalla amb la pestanya
     visible (XAT-C08). El context agrupa i mai fa retrocedir la marca. Res
     fins que la conversa és llesta: la llista provisional (memòria cau
     rància, o la pàgina sense el primer no llegit) no ha de fer pujar la
     marca per damunt de no llegits que ningú no ha vist (#1, #4).
     Gauntlet 261022_0225 (crítica Claude, F7) · Un sol observador mentre la
     conversa és llesta: cada canvi de la llista observa només les bombolles
     noves i deixa les que ja no hi són. Abans se'n creava un a cada missatge,
     que tornava a observar-les totes (6.668 observe() per un sol missatge
     amb 10.000). Com que ja no es torna a notificar tot, es recorda què és a
     la vista, i cada notificació amb la pestanya visible marca fins al més
     alt: el mateix que feia la notificació inicial de l'observador nou.
     Gauntlet 261025_0545 (XU-08, XC-12) · Llegit vol dir vist:
       · L'arrel és la pantalla i no la llista: la llista retalla igual, i ara
         també compta si la conversa és fora de la vista (l'encastament dins
         d'una pàgina de l'amfitrió que s'ha desplaçat).
       · La finestra ha d'estar atenta: visible i amb el focus. Desenfocada
         (darrere d'una altra app, l'altra pantalla) no es marca res. Sense
         focus però sense haver-lo perdut mai (un iframe que encara no s'ha
         tocat, un WebView que no el diu), com abans.
       · En tornar (focus de la finestra o pestanya visible), es marca el que
         ja hi ha a la vista, sense esperar cap missatge ni cap scroll.
     MISSED (verify-xat-ux) · Una bombolla més alta que el doble de la llista
     també es llig: esVista i LLINDARS_VIST. */
  const marcaVistRef = useRef(onMarcaVist);
  useEffect(() => { marcaVistRef.current = onMarcaVist; }, [onMarcaVist]);
  /* Gauntlet 261025_0545 (XU-08, revisió) · El focus es vigila des que es
     munta la conversa i no des que és llesta: si la finestra el perd mentre
     carrega (canviar d'app als primers segons), quan es fa llesta ja no és
     atenta. Tornar a ser visible només desfà el desenfocament amb el focus:
     una finestra destapada mentre una altra app el té continua desenfocada. */
  /* Gauntlet 261025_0545 (D4, revisió creuada) · Un WKWebView (Capacitor a
     iOS) que dispara blur en anar al fons però, en tornar, ni torna el focus
     ni dispara 'focus' deixava la conversa desenfocada per sempre: no es
     marcava res fins que la persona enfocava alguna cosa. També la desfan
     'pageshow' amb la pàgina visible i el primer toc o tecla DINS de la
     conversa (qui toca la conversa la mira). Sense res d'això, desenfocada
     no marca res, com fins ara. */
  const arrelRef = useRef(null);
  const atencioRef = useRef({ desenfocada: false, enTornar: null });
  useEffect(() => {
    const doc = llistaRef.current?.ownerDocument ?? globalThis.document;
    const finestra = doc?.defaultView;
    if (!doc) return undefined;
    const atencio = atencioRef.current;
    const arrel = arrelRef.current;
    const ambFocus = () => typeof doc.hasFocus !== 'function' || doc.hasFocus();
    const enDesenfocar = () => { atencio.desenfocada = true; };
    const enTornar = () => {
      atencio.desenfocada = false;
      atencio.enTornar?.();
    };
    const enCanviarVisibilitat = () => {
      if (doc.visibilityState !== 'visible') return;
      if (ambFocus()) atencio.desenfocada = false;
      atencio.enTornar?.();
    };
    /* Gauntlet 261025_0545 (D4, revisió creuada) · Només el pageshow d'una
       pàgina que torna (persisted): el de la primera càrrega arriba després
       de load i, si la conversa ja era muntada i la finestra havia perdut el
       focus, marcava com a llegit amb la finestra desenfocada. */
    const enMostrarPagina = (esdeveniment) => {
      if (esdeveniment?.persisted && doc.visibilityState === 'visible') enTornar();
    };
    const enInteractuar = () => {
      if (atencio.desenfocada) enTornar();
    };
    const opcionsInteraccio = { capture: true, passive: true };
    finestra?.addEventListener('blur', enDesenfocar);
    finestra?.addEventListener('focus', enTornar);
    finestra?.addEventListener('pageshow', enMostrarPagina);
    doc.addEventListener('visibilitychange', enCanviarVisibilitat);
    for (const tipus of ['pointerdown', 'touchstart', 'keydown']) arrel?.addEventListener(tipus, enInteractuar, opcionsInteraccio);
    return () => {
      finestra?.removeEventListener('blur', enDesenfocar);
      finestra?.removeEventListener('focus', enTornar);
      finestra?.removeEventListener('pageshow', enMostrarPagina);
      doc.removeEventListener('visibilitychange', enCanviarVisibilitat);
      for (const tipus of ['pointerdown', 'touchstart', 'keydown']) arrel?.removeEventListener(tipus, enInteractuar, opcionsInteraccio);
    };
  }, []);
  const vigiaRef = useRef(null);
  useEffect(() => {
    const ol = llistaRef.current;
    if (!ol || !llesta || typeof IntersectionObserver === 'undefined') return undefined;
    const doc = ol.ownerDocument;
    const aLaVista = new Set();
    const atencio = atencioRef.current;
    const atenta = () => doc.visibilityState === 'visible'
      && (typeof doc.hasFocus !== 'function' || doc.hasFocus() || !atencio.desenfocada);
    const marcaLaVista = () => {
      if (!atenta()) return;
      let maxim = null;
      for (const node of aLaVista) {
        const seq = Number(node.getAttribute('data-vist') ?? NaN);
        if (Number.isFinite(seq) && (maxim == null || seq > maxim)) maxim = seq;
      }
      if (maxim != null) marcaVistRef.current(maxim);
    };
    const observador = new IntersectionObserver((entrades) => {
      const alcada = ol.clientHeight;
      for (const e of entrades) {
        if (esVista(e, alcada)) aLaVista.add(e.target);
        else aLaVista.delete(e.target);
      }
      marcaLaVista();
    }, { threshold: LLINDARS_VIST });
    atencio.enTornar = marcaLaVista;
    vigiaRef.current = { observador, observats: new Set(), aLaVista };
    return () => {
      observador.disconnect();
      if (atencio.enTornar === marcaLaVista) atencio.enTornar = null;
      vigiaRef.current = null;
    };
  }, [llesta]);
  useEffect(() => {
    const vigia = vigiaRef.current;
    const ol = llistaRef.current;
    if (!vigia || !ol) return;
    const actuals = new Set(ol.querySelectorAll('[data-vist]'));
    for (const node of vigia.observats) {
      if (actuals.has(node)) continue;
      vigia.observador.unobserve(node);
      vigia.observats.delete(node);
      vigia.aLaVista.delete(node);
    }
    for (const node of actuals) {
      if (vigia.observats.has(node)) continue;
      vigia.observador.observe(node);
      vigia.observats.add(node);
    }
  }, [messages, llesta]);

  /* El ressalt del missatge citat dura MS_RESSALT; un objecte nou a cada
     salt el torna a encendre encara que siga el mateix missatge. */
  useEffect(() => {
    if (!ressalt) return undefined;
    const temporitzador = setTimeout(() => setRessalt(null), MS_RESSALT);
    return () => clearTimeout(temporitzador);
  }, [ressalt]);

  const encuaRespostaLocal = useCallback((value, idPropi, previs) => {
    if (!cortesiaIAIA || typeof respostaLocalIAIA !== 'function') return;
    const generacio = generacioLocalRef.current;
    cuaLocalRef.current = cuaLocalRef.current
      .then(() => respostaLocalIAIA(value))
      .catch(() => null)
      .then((trobada) => {
        if (!muntadaRef.current || generacio !== generacioLocalRef.current) return;
        comptadorLocalRef.current += 1;
        const missatge = {
          id: `iaia-local:${comptadorLocalRef.current}`, sender: 'other', author: NOM_IAIA, usuariId: IAIA_ID, is_ai: true,
          text: typeof trobada === 'string' && trobada.trim() ? trobada : RESPOSTA_IAIA, creatAl: new Date().toISOString()
        };
        const pregunta = { id: idPropi, text: value, previs };
        setRespostesLocals((previes) => [...previes, { missatge, pregunta }].slice(-MAXIM_RESPOSTES_LOCALS));
        anunciRef.current?.([missatge]);
      })
      .catch(() => {});
  }, [cortesiaIAIA, respostaLocalIAIA]);

  const envia = useCallback(async () => {
    const value = text.trim();
    if (!value) return;
    onEscrivint?.(false);
    const revisio = ++revisioCompositorRef.current;
    const citat = resposta;
    /* Enviar buida l'esborrany només si el camp era l'esborrany de la
       persona: enviar tal qual el text de ?context= no se'l menja (#3). */
    const propi = esborranyPropiRef.current;
    setText('');
    setResposta(null);
    if (propi) desaEsborrany(clauEsborrany, '');
    /* Gauntlet 261029 (cicle 1) · Els missatges propis amb este mateix text
       que ja hi eren abans de preguntar: la resposta local no s'hi ancora
       (intercalaRespostesLocals). Només amb la cortesia. */
    const previs = cortesiaIAIA
      ? new Set((establesRef.current?.llista || [])
        .filter((m) => m?.sender === 'me' && m.id != null && String(m.text ?? '').trim() === value).map((m) => String(m.id)))
      : null;
    let enviat = false;
    let idPropi = null;
    marcaEnviament();
    try {
      const enviats = citat?.id != null ? await onSendMessage(fil, value, { respostaA: citat.id }) : await onSendMessage(fil, value);
      /* XatContext torna [definitiu]: el mateix id que el pendent. */
      idPropi = Array.isArray(enviats) && enviats[0]?.id != null ? String(enviats[0].id) : null;
      enviat = !Array.isArray(enviats) || enviats.length > 0;
      /* E3 (marató 261101_2143; G2-A-doctr-01) · XatContext no llança: un enviament sense
         missatge definitiu ha fallat (la bombolla queda en error, sense el codi del motor). Si
         era un canvi de clau, els canvis es tornen a llegir ara (revisaCanvisRef, al muntatge
         de l'alerta) i l'alerta i el compositor bloquejat no esperen el ritme de 25 s. */
      if (E2EE_ACTIU_PER_DEFECTE && idPropi === null) revisaCanvisRef.current?.();
    } catch (error) {
      /* E3 · G2-A-doctr-01 · Un rebuig amb el codi del motor (clau-canviada-forta o
         clau-propia-alarma) també; unes normes rebutjades o la xarxa, no. */
      if (E2EE_ACTIU_PER_DEFECTE) revisaCanvisRef.current?.(error ?? {});
      /* Si el compositor continua igual, es recuperen el text i la cita.
         Si la persona ja ha continuat, mana el que ha fet després. */
      if (revisioCompositorRef.current !== revisio) return;
      setText(value);
      if (propi) desaEsborrany(clauEsborrany, value);
      if (citat) setResposta(citat);
    }
    /* IDEA-56 (Bloc F.2) · La pregunta ja ha anat al grup públic: la IAIA
       respon ací, només per a qui pregunta. Si no troba res, la seua frase
       de sempre (RESPOSTA_IAIA). */
    if (!enviat) return;
    encuaRespostaLocal(value, idPropi, previs);
  }, [text, resposta, fil, onSendMessage, clauEsborrany, cortesiaIAIA, encuaRespostaLocal, onEscrivint, marcaEnviament]);

  const enviaPreguntaRapida = useCallback(async (preguntaSuggerida) => {
    const value = String(preguntaSuggerida ?? '').trim();
    if (!value) return;
    if (!potRespondre || typeof onSendMessage !== 'function') {
      canviaText(value);
      campRef.current?.focus();
      return;
    }
    const previs = cortesiaIAIA
      ? new Set((establesRef.current?.llista || [])
        .filter((m) => m?.sender === 'me' && m.id != null && String(m.text ?? '').trim() === value).map((m) => String(m.id)))
      : null;
    marcaEnviament();
    try {
      const enviats = await onSendMessage(fil, value);
      if (Array.isArray(enviats) && enviats.length === 0) return;
      const idPropi = Array.isArray(enviats) && enviats[0]?.id != null ? String(enviats[0].id) : null;
      encuaRespostaLocal(value, idPropi, previs);
    } catch {
      canviaText(value);
    }
  }, [potRespondre, onSendMessage, canviaText, cortesiaIAIA, fil, encuaRespostaLocal, marcaEnviament]);

  const enviaEsborranyIAIA = useCallback(async (preguntaText, respostaText) => {
    if (creantNota || typeof onEnviaAlBloc !== 'function') return;
    const esborrany = esborranyDeRespostaIAIA(preguntaText, respostaText);
    if (!esborrany) return;
    setCreantNota(true);
    try {
      await onEnviaAlBloc([esborrany]);
    } catch {
      // El pare ja avisa.
    } finally {
      setCreantNota(false);
    }
  }, [creantNota, onEnviaAlBloc]);

  /* En triar «Respon» el focus va al camp, com a les apps de missatgeria.
     Directament i no amb un efecte sobre `resposta`: respondre al missatge que ja és la
     resposta no canvia l'estat, i el focus del menú desmuntat cauria a
     <body> (revisió adversarial 260930, #8). */
  const respon = useCallback((missatge) => {
    revisioCompositorRef.current += 1;
    setResposta(missatge);
    campRef.current?.focus();
  }, []);

  const cancelaResposta = useCallback(() => {
    revisioCompositorRef.current += 1;
    setResposta(null);
    campRef.current?.focus();
  }, []);
  /* D-T2b-1 (R16-G) · L'Arrere en estret cancel·la la resposta igual, però el
     focus va a la llista i no al camp: enfocar el camp reobriria el teclat del
     mòbil damunt de la conversa (com «Baixa al final», #6). En ample, el camí
     de l'Escape del camp (cancelaResposta). */
  const cancelaRespostaDesDEnrere = useCallback(() => {
    if (!estret) {
      cancelaResposta();
      return;
    }
    revisioCompositorRef.current += 1;
    setResposta(null);
    llistaRef.current?.focus({ preventScroll: true });
  }, [estret, cancelaResposta]);
  /* P0-24b (T2b, prompt 261102_1532) · Amb resposta, la barra és a la pila de
     l'Arrere d'Android (cancelaRespostaDesDEnrere). */
  useCapaEnrere(Boolean(resposta), cancelaRespostaDesDEnrere);

  const baixaAlFinal = () => {
    const ol = llistaRef.current;
    if (!ol) return;
    const comportament = comportamentDesplacament();
    baixantRef.current = comportament === 'smooth';
    desplacaLlista(ol, ol.scrollHeight, comportament);
    apuntaVist(vistRef.current, ol);
    aBaixRef.current = true;
    setABaix(true);
    setNousAvall(0);
    /* El botó desapareix i el focus no es pot perdre. En ample va al camp;
       en estret no, perquè obriria el teclat del mòbil damunt del final que
       volies llegir (#6), i sense camp (Avisos de només lectura, Retall)
       cauria a <body> (#9): en tots dos casos, a la llista.
       Onada R29 · NAT-02 · Una tauleta (un iPad) és tàctil i passa de 720 px: no és «estret», però el
       teclat en pantalla també tapa el final. Es mira també el punter (CONSULTA_TACTIL, com el Compositor). */
    const tactil = Boolean(globalThis.matchMedia?.(CONSULTA_TACTIL)?.matches);
    if (!estret && !tactil && campRef.current) campRef.current.focus();
    else ol.focus({ preventScroll: true });
  };

  /* La cita o la cerca porta a l'original: la llista el centra i el ressalta, i el
     focus hi va (#12). Costura C1+G1 (Codex C6b): si el missatge no és al DOM
     (anterior als 50 carregats) i existeix `onCarregaMissatgePerId`, el demana
     asíncronament amb generació de cancel·lació i completa el salt en rebre'l. */
  const saltPendentIdRef = useRef(null);
  /* v1.2.25 · Poliment P2 de l'auditoria de Codex (Guàrdia #7) · El salt remot ajornat conserva el seu `enfoca`:
     el salt que fa la cerca mentre s'hi escriu (enfoca: false) no roba el focus del cercador quan el missatge
     arriba després. */
  const saltPendentEnfocaRef = useRef(true);
  const saltGenRef = useRef(0);
  const [avisCercaSalt, setAvisCercaSalt] = useState(null);

  const centraNodeMissatge = useCallback((id, { enfoca = true } = {}) => {
    const ol = llistaRef.current;
    if (!ol || id == null) return false;
    const node = [...ol.querySelectorAll('[data-missatge]')].find((el) => el.getAttribute('data-missatge') === String(id));
    if (!node) return false;
    desplacaLlista(ol, scrollPerCentrar(ol.scrollTop, ol.getBoundingClientRect(), node.getBoundingClientRect()), comportamentDesplacament());
    if (enfoca) node.focus({ preventScroll: true });
    setRessalt({ id: String(id) });
    return true;
  }, []);

  const vesAlMissatge = useCallback((id, { enfoca = true } = {}) => {
    if (id == null) return;
    const gen = ++saltGenRef.current;
    saltPendentIdRef.current = null;
    setAvisCercaSalt(null);
    if (centraNodeMissatge(id, { enfoca })) {
      return;
    }
    if (typeof onCarregaMissatgePerId !== 'function' || !fil?.id) return;
    const targetId = String(id);
    saltPendentIdRef.current = targetId;
    saltPendentEnfocaRef.current = enfoca;
    Promise.resolve()
      .then(() => onCarregaMissatgePerId(fil.id, targetId))
      .then((trobat) => {
        if (saltGenRef.current !== gen) return;
        if (!trobat) {
          saltPendentIdRef.current = null;
          setAvisCercaSalt(textXatV1225(idiomaConversa, 'cercaConversa.missatgeNoDisponible'));
        }
      })
      .catch(() => {
        if (saltGenRef.current !== gen) return;
        saltPendentIdRef.current = null;
        setAvisCercaSalt(textXatV1225(idiomaConversa, 'cercaConversa.missatgeNoDisponible'));
      });
  }, [centraNodeMissatge, onCarregaMissatgePerId, fil?.id, idiomaConversa]);

  useEffect(() => {
    return () => {
      saltGenRef.current += 1;
      saltPendentIdRef.current = null;
    };
  }, [fil?.id]);

  useEffect(() => {
    const pendent = saltPendentIdRef.current;
    if (!pendent) return;
    if (centraNodeMissatge(pendent, { enfoca: saltPendentEnfocaRef.current })) {
      saltPendentIdRef.current = null;
    }
  }, [messages, centraNodeMissatge]);

  const saltInicialFetRef = useRef('');
  useEffect(() => {
    const objectiu = String(missatgeInicialId || '').trim();
    if (!objectiu || !fil?.id) return;
    const clau = `${fil.id}::${objectiu}`;
    if (saltInicialFetRef.current === clau) return;
    if (!messages.some((m) => m?.id != null && String(m.id) === objectiu)) return;
    saltInicialFetRef.current = clau;
    vesAlMissatge(objectiu);
  }, [fil?.id, missatgeInicialId, messages, vesAlMissatge]);

  const alterna = useCallback((clau) => {
    setTriats((previs) => {
      const nous = new Set(previs);
      if (nous.has(clau)) nous.delete(clau);
      else nous.add(clau);
      return nous;
    });
  }, []);

  const surtDeSeleccio = () => {
    setModeSeleccio(false);
    setTriats(new Set());
  };
  /* xat-ux-a11y-02 (T7a, 261104) · La selecció de missatges és a la pila de
     l'Arrere d'Android amb el camí de la creu (P0-24b ja la nomenava): l'Arrere
     n'ix i no trau la persona de la conversa. Oberta després de la resposta,
     el primer Arrere ix de la selecció i el segon cancel·la la resposta. */
  useCapaEnrere(modeSeleccio, surtDeSeleccio);
  /* xat-ux-a11y-02 · L'Escape dins de la conversa també n'ix, consumit: la
     selecció de xats l'escolta a window, darrere, i un sol Escape tanca UNA
     cosa. Ni el d'un diàleg obert ni el que un altre ja ha consumit. */
  const alTeclatDeLaConversa = (e) => {
    if (!modeSeleccio || e.key !== 'Escape' || e.defaultPrevented || escapeDUnDialeg(e)) return;
    e.preventDefault();
    surtDeSeleccio();
  };

  const enviaTriaAlBloc = async (tria) => {
    setCreantNota(true);
    try {
      await onEnviaAlBloc(tria);
      surtDeSeleccio();
    } catch {
      // El pare ja avisa.
    } finally {
      setCreantNota(false);
    }
  };
  /* O4-CLAUDE-3 (D-18 a) · La tria d'una conversa xifrada espera la confirmació:
     null (l'avís no s'ha obert mai), false (tancat, però muntat perquè el focus
     torne on era) o la llista de missatges triats (obert). */
  const [retallPendent, setRetallPendent] = useState(null);
  const enviaAlBloc = async () => {
    if (creantNota) return;
    const tria = messages.filter((m, i) => triats.has(clauDe(m, i)));
    if (tria.length === 0) return;
    if (E2EE_ACTIU_PER_DEFECTE && xifratge.estat === 'xifrat') {
      setRetallPendent(tria);
      return;
    }
    await enviaTriaAlBloc(tria);
  };
  const confirmaRetall = async () => {
    if (creantNota || !Array.isArray(retallPendent)) return;
    await enviaTriaAlBloc(retallPendent);
    setRetallPendent(false);
  };

  /* Files de la llista (conversa.js): separadors de dia, el de no llegits i
     les bombolles amb la marca de primera del grup. */
  const filesDelFil = useMemo(() => construeixFiles(messages, { noLlegits }), [messages, noLlegits]);
  /* Gauntlet 261029 (cicle 1) · Amb la cortesia, les respostes locals de la
     IAIA hi entren darrere de la seua pregunta (intercalaRespostesLocals). */
  const files = useMemo(
    () => (cortesiaIAIA && !carregantFil ? intercalaRespostesLocals(filesDelFil, respostesLocals) : filesDelFil),
    [carregantFil, filesDelFil, cortesiaIAIA, respostesLocals]
  );

  /* Els missatges per id, per a trobar el que cita cada resposta.
     IDEA-342 · Conserva els esborrats com a làpida sense text ni metadades
     perquè CitaResposta mostre «S'ha esborrat este missatge» si algú hi havia
     respost amb respostaA, mentre la bombolla solta desapareix de `messages`. */
  const perId = useMemo(() => {
    const mapa = new Map();
    for (const m of estables.llista) {
      if (m?.id == null) continue;
      const clau = String(m.id);
      if (amagatsLocals.has(clau)) continue;
      if (esMissatgeEsborrat(m)) {
        mapa.set(clau, m.esborrat === true && m.text === '' ? m : { ...m, text: '', metadades: {}, esborrat: true });
      } else {
        mapa.set(clau, m);
      }
    }
    return mapa;
  }, [estables.llista, amagatsLocals, esMissatgeEsborrat]);

  useEffect(() => {
    if (resposta && esMissatgeEsborrat(resposta)) setResposta(null);
  }, [resposta, esMissatgeEsborrat]);

  /* Gauntlet 261022_0225 (crítica Claude, F4) · Bombolla és memo i la llista
     es memoritza: una tecla al compositor ja no torna a fer cap bombolla, i un
     missatge nou només pinta el seu (també amb la llista que deriva
     XatContext: estabilitza, REV-ESTRES-2). Per a tindre props estables, les accions
     de moderació de cada missatge són sempre les mateixes funcions (es
     resolen en el clic, amb la moderació i el fil del darrer render), i la
     tria de cada bombolla només canvia quan canvia la seua casella. */
  const araRef = useRef({
    moderacio, fil, navigate, actorLlista, usuariAdjunts, onSendMessage, onCopia,
    onAlternaReaccio, onAlternaDestacat, onAlternaFixat, onReenviaMissatge, onObriDirecteAmb, onEliminaMissatge, messages
  });
  useLayoutEffect(() => {
    araRef.current = {
      moderacio, fil, navigate, actorLlista, usuariAdjunts, onSendMessage, onCopia,
      onAlternaReaccio, onAlternaDestacat, onAlternaFixat, onReenviaMissatge, onObriDirecteAmb, onEliminaMissatge, messages
    };
  });

  const responEnPrivat = useCallback((msg) => {
    if (!msg) return;
    const { onObriDirecteAmb: cb, navigate: nav } = araRef.current;
    if (typeof cb === 'function') {
      cb(msg, { cita: true });
      return;
    }
    const uid = msg.usuariId != null ? String(msg.usuariId) : '';
    if (!uid) return;
    /* GCR-05 / SV-04 (v1.2.26, Lot C1-0a) · Sense motor només hi porta, com «Reenvia» (D-REENVIA):
       el text del missatge mai no va a la URL (?context=), que queda a l'historial i a la barra d'adreces. */
    nav(`/xat?${new URLSearchParams({ amb: uid }).toString()}`);
  }, []);

  const enviaPrivat = useCallback((msg) => {
    if (!msg) return;
    const { onObriDirecteAmb: cb, navigate: nav } = araRef.current;
    if (typeof cb === 'function') {
      cb(msg, { cita: false });
      return;
    }
    const uid = msg.usuariId != null ? String(msg.usuariId) : '';
    if (!uid) return;
    nav(`/xat?${new URLSearchParams({ amb: uid }).toString()}`);
  }, []);

  const alternaReaccio = useCallback((msg, emoji) => {
    if (!msg || msg.id == null || !emoji) return;
    const id = String(msg.id);
    const { actorLlista: actor, usuariAdjunts: uidAdj, onAlternaReaccio: cb } = araRef.current;
    /* v1.2.28 · C1 · Amb el motor d'accions, l'optimista i el confirmat arriben projectats a msg.reaccions (una per
       persona, com el servidor): una còpia local els tapava per sempre, fins a tornar a entrar a la conversa. */
    if (typeof cb === 'function') {
      cb(msg, emoji);
      return;
    }
    const meuId = actor?.id ?? uidAdj ?? null;
    setReaccionsLocals((previs) => {
      const actual = previs.has(id)
        ? previs.get(id)
        : normalitzaReaccions(msg.reaccions ?? msg.metadades?.reaccions ?? null, meuId);
      const idx = actual.findIndex((r) => r.emoji === emoji);
      let seguent;
      if (idx >= 0) {
        const entrada = actual[idx];
        const nouQuants = entrada.meua ? entrada.quants - 1 : entrada.quants + 1;
        seguent = actual.map((r, i) => (i === idx ? { emoji, quants: nouQuants, meua: !entrada.meua } : r)).filter((r) => r.quants > 0);
      } else {
        seguent = [...actual, { emoji, quants: 1, meua: true }];
      }
      const nous = new Map(previs);
      nous.set(id, seguent);
      return nous;
    });
  }, []);

  const alternaDestacat = useCallback((msg, nouEstat) => {
    if (!msg || msg.id == null) return;
    const id = String(msg.id);
    setDestacatsLocals((previs) => {
      const nous = new Map(previs);
      nous.set(id, Boolean(nouEstat));
      return nous;
    });
    araRef.current.onAlternaDestacat?.(msg, Boolean(nouEstat));
  }, []);

  const alternaFixat = useCallback((msg, nouEstat) => {
    if (!msg || msg.id == null) return;
    const id = String(msg.id);
    setFixatIdLocal(nouEstat ? id : false);
    araRef.current.onAlternaFixat?.(msg, Boolean(nouEstat));
  }, []);

  const obriReenvia = useCallback((msg, obridor = null) => {
    if (!msg) return;
    obridorReenviaRef.current = obridor ?? null;
    const llista = Array.isArray(msg) ? msg : [msg];
    const textCombinat = llista.map((x) => String(x?.text ?? '').trim()).filter(Boolean).join('\n\n');
    setLotReenvia({ reenviat: true, missatges: llista, text: textCombinat });
  }, []);

  const demanaElimina = useCallback((msg, obridor = null) => {
    if (!msg) return;
    obridorEliminaRef.current = obridor ?? null;
    const llista = Array.isArray(msg) ? msg : [msg];
    setDialegElimina({ missatges: llista });
  }, []);

  const seleccionaDesDeMissatge = useCallback((msg) => {
    const { messages: llistaAra } = araRef.current;
    const idx = llistaAra.findIndex((x) => x === msg || (x?.id != null && msg?.id != null && String(x.id) === String(msg.id)));
    const clau = idx >= 0 ? clauDe(llistaAra[idx], idx) : (msg?.id != null ? String(msg.id) : null);
    setModeSeleccio(true);
    if (clau != null) {
      setTriats(new Set([clau]));
    }
  }, []);

  const missatgeFixat = useMemo(() => {
    if (fixatIdLocal === false) return null;
    if (typeof fixatIdLocal === 'string' && fixatIdLocal) {
      const candidat = perId.get(fixatIdLocal) ?? null;
      return candidat && !candidat.esborrat && !candidat.esborratAl ? candidat : null;
    }
    const idDelFil = fil?.missatgeFixatId ?? fil?.fixatId ?? null;
    if (idDelFil != null && perId.has(String(idDelFil))) {
      const candidat = perId.get(String(idDelFil));
      return candidat && !candidat.esborrat && !candidat.esborratAl ? candidat : null;
    }
    return messages.find((m) => m && !m.esborrat && !m.bloquejat && (m.fixat || m.metadades?.fixat)) ?? null;
  }, [fixatIdLocal, perId, fil, messages]);

  const [accionsPerMissatge] = useState(() => new WeakMap());
  const accionsDe = useCallback((msg) => {
    let accions = accionsPerMissatge.get(msg);
    if (!accions) {
      const objectiuAra = () => {
        const { moderacio: mod, fil: filAra } = araRef.current;
        return mod && !msg.bloquejat ? mod.objectiuDeMissatge?.(msg, filAra) ?? null : null;
      };
      accions = {
        denuncia: (obridor) => {
          const objectiu = objectiuAra();
          if (objectiu) araRef.current.moderacio.demanaDenuncia(objectiu, obridor);
        },
        bloqueja: (obridor) => {
          const objectiu = objectiuAra();
          if (objectiu) araRef.current.moderacio.demanaBloqueig(objectiu, obridor);
        }
      };
      accionsPerMissatge.set(msg, accions);
    }
    return accions;
  }, [accionsPerMissatge]);
  const [triesPerClau] = useState(() => new Map());
  const seleccioDe = useCallback((clau, triat) => {
    const previa = triesPerClau.get(clau);
    if (previa?.triat === triat) return previa;
    const tria = { actiu: true, triat, onAlterna: () => alterna(clau) };
    triesPerClau.set(clau, tria);
    return tria;
  }, [triesPerClau, alterna]);

  const [visorGaleria, setVisorGaleria] = useState(null);
  const obriImatgeGaleria = useCallback((msg, url, obridor) => {
    if (!msg || msg.id == null) return;
    setVisorGaleria({ missatgeId: String(msg.id), urlInicial: url || null, obridor: obridor || null });
  }, []);
  const tancaVisorGaleria = useCallback(() => setVisorGaleria(null), []);
  const caresFil = useMemo(() => caresDelFil(fil), [fil]);
  const galeriaImatges = useMemo(
    () => imatgesDeLaGaleria(messages, { t, fil, cares: caresFil }),
    [messages, t, fil, caresFil]
  );

  const bombolles = useMemo(() => {
    const pintaAccionsIAIA = (preguntaText, respostaText) => {
      const accionsIAIA = extreuAccionsDeRespostaIAIA(respostaText);
      const esborranyIAIA = !senseSessio && typeof onEnviaAlBloc === 'function' && String(preguntaText ?? '').trim()
        ? esborranyDeRespostaIAIA(preguntaText, respostaText)
        : null;
      if (accionsIAIA.length === 0 && !esborranyIAIA) return null;
      return (
        <li className="sdp-xat-iaia-accions">
          {accionsIAIA.map((accio) => (
            <Link key={accio.ruta} to={accio.ruta} className="sdp-xat-iaia-accio">
              {`${t('section.xat.iaia.accio.obri', 'Obri')} ${accio.titol}`}
            </Link>
          ))}
          {esborranyIAIA ? (
            <button
              type="button"
              className="sdp-xat-iaia-accio sdp-xat-iaia-accio--bloc"
              onClick={() => enviaEsborranyIAIA(preguntaText, respostaText)}
              disabled={creantNota}
              aria-busy={creantNota || undefined}
            >
              {t('section.xat.iaia.accio.enviaEsborrany', 'Envia l’esborrany al Bloc de Notes')}
            </button>
          ) : null}
        </li>
      );
    };
    return files.map((fila, idxFila) => {
      if (fila.tipus === 'dia') return <SeparadorDia key={fila.clau} iso={fila.iso} locale={locale} t={t} />;
      if (fila.tipus === 'no-llegits') return <SeparadorNoLlegits key={fila.clau} quants={fila.quants} t={t} />;
      if (fila.tipus === 'iaia-local') {
        return (
          <Fragment key={fila.clau}>
            <Bombolla missatge={fila.msg} locale={locale} t={t} onCopia={onCopia} />
            <li className="sdp-xat-conversa-buida">
              <small>{t('section.xat.iaia.local.avis', 'Resposta local de la IAIA: només la veus tu i no s’ha guardat al xat compartit.')}</small>
            </li>
            {pintaAccionsIAIA(fila.preguntaText, fila.msg?.text)}
          </Fragment>
        );
      }
      const msgOriginal = fila.msg;
      const clauId = msgOriginal?.id != null ? String(msgOriginal.id) : null;
      const msg = msgOriginal;
      const objectiu = moderacio && !msg.bloquejat ? moderacio.objectiuDeMissatge?.(msg, fil) ?? null : null;
      const accions = objectiu ? accionsDe(msgOriginal) : null;
      const esRespostaIAIA = (cortesiaIAIA || consultaIAIA) && Boolean(msg?.is_ai || msg?.esIA || msg?.usuariId === IAIA_ID);
      let preguntaPrevia = '';
      if (esRespostaIAIA) {
        for (let k = idxFila - 1; k >= 0; k -= 1) {
          if (files[k]?.tipus === 'missatge' && files[k].msg?.sender === 'me') {
            preguntaPrevia = String(files[k].msg?.text ?? '');
            break;
          }
        }
      }
      const accionsIAIANode = esRespostaIAIA ? pintaAccionsIAIA(preguntaPrevia, msg?.text) : null;
      const reaccionsMsg = clauId && reaccionsLocals.has(clauId) ? reaccionsLocals.get(clauId) : null;
      const destacatMsg = clauId && destacatsLocals.has(clauId)
        ? destacatsLocals.get(clauId)
        : Boolean(msg?.destacat || msg?.metadades?.destacat);
      const fixatMsg = missatgeFixat != null && clauId != null && String(missatgeFixat.id) === clauId;

      const bombollaNode = (
        <Bombolla
          key={accionsIAIANode ? undefined : fila.clau}
          missatge={msg}
          configAdjunts={configAdjunts}
          usuariAdjunts={usuariAdjunts}
          onDenuncia={objectiu ? accions.denuncia : null}
          onBloqueja={objectiu?.bloquejable && moderacio.potBloquejar ? accions.bloqueja : null}
          nomAutor={objectiu?.autor?.nom ?? ''}
          esGrup={esGrup}
          primerDelGrup={fila.primerDelGrup}
          citat={msg.respostaA != null ? perId.get(String(msg.respostaA)) ?? null : null}
          onVesACita={vesAlMissatge}
          onRespon={potRespondre ? respon : null}
          onResponEnPrivat={esGrup && potRespondre ? responEnPrivat : null}
          onReacciona={potRespondre ? alternaReaccio : null}
          onDestaca={alternaDestacat}
          onFixa={potRespondre ? alternaFixat : null}
          onReenvia={obriReenvia}
          onEnviaPrivat={esGrup ? enviaPrivat : null}
          onElimina={demanaElimina}
          onCancelaEnviament={onCancelaEnviament}
          onSelecciona={seleccionaDesDeMissatge}
          reaccions={reaccionsMsg}
          destacat={destacatMsg}
          fixat={fixatMsg}
          caraPropia={caraPropia}
          nomPropi={nomPropi}
          rutaPropia={rutaPropia}
          ressaltat={ressalt != null && msg.id != null && ressalt.id === String(msg.id)}
          locale={locale}
          t={t}
          seleccio={modeSeleccio ? seleccioDe(fila.clau, triats.has(fila.clau)) : null}
          onReintenta={onReintenta}
          onDescarta={onDescarta}
          onCopia={onCopia}
          actorLlista={actorLlista}
          onMutaLlista={onMutaLlista}
          onObriImatge={obriImatgeGaleria}
          caraAutor={caraDAutor(msg, fil, caresFil)}
          entitatId={fil?.entitatId || null}
        />
      );
      if (!accionsIAIANode) return bombollaNode;
      return (
        <Fragment key={fila.clau}>
          {bombollaNode}
          {accionsIAIANode}
        </Fragment>
      );
    });
  }, [
    files, moderacio, fil, accionsDe, configAdjunts, usuariAdjunts, esGrup, perId, vesAlMissatge, potRespondre, respon,
    responEnPrivat, alternaReaccio, alternaDestacat, alternaFixat, obriReenvia, enviaPrivat, demanaElimina, onCancelaEnviament, seleccionaDesDeMissatge,
    reaccionsLocals, destacatsLocals, missatgeFixat, caraPropia, nomPropi, rutaPropia,
    ressalt, locale, t, modeSeleccio, seleccioDe, triats, onReintenta, onDescarta, onCopia, actorLlista, onMutaLlista,
    obriImatgeGaleria, cortesiaIAIA, consultaIAIA, onEnviaAlBloc, enviaEsborranyIAIA, creantNota, senseSessio, caresFil
  ]);

  /* Fase D (261020, tasca 2) · L'altra part d'un directe 1:1 amb una persona
     (ni grups, ni la IAIA, ni canals d'entitat, ni fils de pàgina). */
  const contrapart = moderacio?.objectiuDeContrapart?.(fil) ?? null;
  const contrapartBloquejada = Boolean(contrapart) && moderacio.esPersonaBloquejada?.(contrapart.id) === true;
  const accionsDeLaContrapart = contrapart ? {
    onDenunciaPersona: (obridor) => moderacio.demanaDenuncia(contrapart, obridor),
    onBloqueja: moderacio.potBloquejar && !contrapartBloquejada ? (obridor) => moderacio.demanaBloqueig(contrapart, obridor) : null,
    onDesbloqueja: contrapartBloquejada
      ? () => moderacio.desbloqueja?.({ tipus: contrapart.tipus, id: contrapart.id, nom: contrapart.autor?.nom })?.catch?.(() => {})
      : null,
    nomContrapart: contrapart.autor?.nom || ''
  } : null;

  const contrapartReservaCapcalera = useMemo(() => {
    if (contrapart?.id != null) return { tipus: contrapart.tipus || 'persona', id: contrapart.id };
    if (!fil || esGrup || fil.subjecte || fil.esPropi || fil.comEntitat || fil.entitatId) return null;
    const ids = new Map();
    for (const m of messages || []) {
      if (!m || m.sender === 'me' || m.tipus === 'sistema' || m.comEntitat || m.usuariId == null) continue;
      const clau = String(m.usuariId);
      if (clau) ids.set(clau, m.is_ai ? 'ia' : 'persona');
    }
    if (ids.size !== 1) return null;
    const [[id, tipus]] = ids.entries();
    return { tipus, id };
  }, [contrapart, fil, esGrup, messages]);

  /* P1-12 pas 17 (T7 · S5) · Només amb la bandera encesa: l'entrada del menú i el diàleg. */
  const accioXifratge = E2EE_ACTIU_PER_DEFECTE && xifratge.visible
    ? { etiqueta: t(TEXTOS_XIFRATGE.menu[0], TEXTOS_XIFRATGE.menu[1]), onTria: () => setPanellXifratge(true) }
    : null;
  /* M02 (disseny §4.4) · Una sola instància dels canvis de clau del fil: l'alerta, el
     diàleg i el compositor (bloquejat amb un canvi fort pendent, l'alarma de la clau
     pròpia o una manipulació, amb la barra de només lectura de sempre). */
  const canvisClau = useCanvisDelFil({ fil, config: configAdjunts, actiu: E2EE_ACTIU_PER_DEFECTE && xifratge.estat === 'xifrat', ambit: usuariAdjunts ?? null });
  const avisBloqueig = E2EE_ACTIU_PER_DEFECTE ? avisDelBloqueig(canvisClau) : null;
  /* E3 (marató 261101_2143; G2-A-doctr-01) · `envia` (més amunt, abans d'este hook) avisa
     d'un enviament fallit per esta ref; apagada la bandera, sempre null. */
  const revisaCanvisRef = useRef(null);
  revisaCanvisRef.current = E2EE_ACTIU_PER_DEFECTE ? canvisClau.revisaEnviament ?? null : null;

  const potAdjuntarFitxers = !modeSeleccio && potRespondre && !contrapartBloquejada
    && fil.participant !== false && Boolean(onSendMedia) && !(E2EE_ACTIU_PER_DEFECTE && avisBloqueig);
  const triaFitxerRef = useRef(null);
  const dragDepthRef = useRef(0);
  const [arrossegantFitxer, setArrossegantFitxer] = useState(false);

  const reiniciaArrossegament = useCallback(() => {
    dragDepthRef.current = 0;
    setArrossegantFitxer(false);
  }, []);

  useEffect(() => {
    reiniciaArrossegament();
    setVisorGaleria(null);
    setContingutCompartitObert(false);
    setCercaConversaOberta(false);
  }, [fil?.id, reiniciaArrossegament]);

  useEffect(() => {
    if (!potAdjuntarFitxers && arrossegantFitxer) reiniciaArrossegament();
  }, [potAdjuntarFitxers, arrossegantFitxer, reiniciaArrossegament]);

  useEffect(() => {
    if (!arrossegantFitxer || typeof window === 'undefined') return undefined;
    window.addEventListener('blur', reiniciaArrossegament);
    window.addEventListener('dragend', reiniciaArrossegament);
    window.addEventListener('drop', reiniciaArrossegament);
    return () => {
      window.removeEventListener('blur', reiniciaArrossegament);
      window.removeEventListener('dragend', reiniciaArrossegament);
      window.removeEventListener('drop', reiniciaArrossegament);
    };
  }, [arrossegantFitxer, reiniciaArrossegament]);

  const portaFitxers = (dt) => Boolean(dt && Array.from(dt.types || []).includes('Files'));
  const alEntrarArrossegant = (e) => {
    if (!potAdjuntarFitxers || typeof triaFitxerRef.current !== 'function' || !portaFitxers(e.dataTransfer)) return;
    e.preventDefault();
    dragDepthRef.current += 1;
    setArrossegantFitxer(true);
  };
  const alPassarArrossegant = (e) => {
    if (!potAdjuntarFitxers || typeof triaFitxerRef.current !== 'function' || !portaFitxers(e.dataTransfer)) return;
    e.preventDefault();
    if (e.dataTransfer) e.dataTransfer.dropEffect = 'copy';
  };
  const alEixirArrossegant = (e) => {
    if (!arrossegantFitxer) return;
    e.preventDefault();
    dragDepthRef.current = Math.max(0, dragDepthRef.current - 1);
    if (dragDepthRef.current === 0) setArrossegantFitxer(false);
  };
  const alDeixarAnarFitxer = (e) => {
    if (!potAdjuntarFitxers || typeof triaFitxerRef.current !== 'function' || !portaFitxers(e.dataTransfer)) return;
    e.preventDefault();
    e.stopPropagation();
    reiniciaArrossegament();
    const fitxers = Array.from(e.dataTransfer?.files || []);
    const preferit = fitxers.find((f) => /^(image|video)\//i.test(String(f?.type || ''))) || fitxers[0];
    if (preferit) triaFitxerRef.current(preferit);
  };

  return (
    <div
      className="sdp-xat-conversa"
      ref={arrelRef}
      onKeyDown={alTeclatDeLaConversa}
      onBlurCapture={() => onEscrivint?.(false)}
      onDragEnter={alEntrarArrossegant}
      onDragOver={alPassarArrossegant}
      onDragLeave={alEixirArrossegant}
      onDrop={alDeixarAnarFitxer}
    >
      {arrossegantFitxer ? (
        <div className="sdp-xat-arrossega-vel" role="status" aria-live="polite">
          <div className="sdp-xat-arrossega-vel__caixa">
            <ImagePlus size={36} aria-hidden="true" focusable="false" />
            <p className="sdp-xat-arrossega-vel__text">
              {t('section.xat.adjunts.deixaAnar', 'Deixa anar la foto o el vídeo per a compartir-lo')}
            </p>
          </div>
        </div>
      ) : null}
      <CapcaleraConversa
        fil={fil}
        escrivint={escrivint}
        onTorna={onBack}
        onTornaAOrigen={onTornaAOrigen}
        canals={canals}
        onTriaCanal={onTriaCanal}
        contrapartReserva={contrapartReservaCapcalera}
        onSeleccionar={() => { setCercaConversaOberta(false); setModeSeleccio(true); }}
        seleccio={modeSeleccio ? { quants: triats.size, onEixir: surtDeSeleccio } : null}
        onAlternaCerca={!modeSeleccio ? () => setCercaConversaOberta((v) => !v) : null}
        cercaOberta={cercaConversaOberta}
        idBarraCerca={idBarraCerca}
        refBotoCerca={refBotoCerca}
        etiquetaCercaConversa={textXatV1225(idiomaConversa, 'cercaConversa.boto')}
        t={t}
        {...accionsDeLaContrapart}
        accioContingutCompartit={ambContingutCompartit && !fil?.perDefecte ? {
          etiqueta: t('section.xat.contingutCompartit.titol', 'Contingut compartit'),
          onTria: (obridor) => {
            obridorContingutRef.current = obridor ?? null;
            setContingutCompartitObert(true);
          }
        } : null}
        accioXifratge={accioXifratge}
        accioSilenci={silenci.accio}
        accioArxiva={ambArxivar ? arxiva.accio : null}
        accioOblit={viaOblit ? {
          etiqueta: textosOblit(viaOblit).accio,
          onTria: (obridor) => {
            obridorOblitRef.current = obridor ?? null;
            setErrorOblit(false);
            setViaDelDialeg(viaOblit);
            setOblitObert(true);
          }
        } : null}
      />
      {cercaConversaOberta && !modeSeleccio ? (
        <BarraCercaConversa
          id={idBarraCerca}
          missatges={messages}
          cercadorExtern={cercadorConversa}
          onCanviaConsulta={onCanviaConsultaCerca}
          resultatsExterns={resultatsCercaExterns}
          carregantExtern={carregantCercaExterns}
          errorExtern={errorCercaExterns || avisCercaSalt}
          onVesAlMissatge={vesAlMissatge}
          onTanca={tancaCercaConversa}
          idioma={idiomaConversa}
        />
      ) : null}
      {referenciaPagina && !modeSeleccio ? (
        <BanerReferenciaPagina referencia={referenciaPagina} t={t} />
      ) : null}
      {missatgeFixat && !modeSeleccio ? (
        <div className="sdp-xat-fixat-baner" role="region" aria-label={t('section.xat.missatge.fixatEtiqueta', 'Missatge fixat')}>
          <button
            type="button"
            className="sdp-xat-fixat-baner__ves"
            onClick={() => vesAlMissatge(missatgeFixat.id)}
          >
            <Pin size={16} aria-hidden="true" focusable="false" />
            <span className="sdp-xat-fixat-baner__text">
              <strong>{t('section.xat.missatge.fixatEtiqueta', 'Missatge fixat')}: </strong>
              {String(missatgeFixat.text ?? '').trim() || t('section.xat.missatge.opcions', 'Opcions del missatge')}
            </span>
          </button>
          {potRespondre ? (
            <button
              type="button"
              className="sdp-xat-icona"
              aria-label={t('section.xat.missatge.desfixa', 'Desfixa')}
              onClick={() => alternaFixat(missatgeFixat, false)}
            >
              <X size={18} aria-hidden="true" focusable="false" />
            </button>
          ) : null}
        </div>
      ) : null}
      <PanellAdjuntsConversa
        obert={contingutCompartitObert && !modeSeleccio}
        onTanca={() => setContingutCompartitObert(false)}
        obridor={obridorContingutRef.current}
        messages={messages}
        configAdjunts={configAdjunts}
        onVesAlMissatge={vesAlMissatge}
        onObriImatge={obriImatgeGaleria}
        locale={locale}
        t={t}
      />
      <DialegSilenci {...silenci.dialeg} t={t} />
      {oblitObert !== null ? (
        <DialegConfirmacio
          obert={oblitObert}
          onTanca={() => { if (!oblidant) setOblitObert(false); }}
          onConfirma={confirmaOblit}
          carregant={oblidant}
          destructiu
          titol={textosOblit(viaDelDialeg).accio}
          descripcio={textosOblit(viaDelDialeg).text}
          etiquetaConfirma={textosOblit(viaDelDialeg).confirma}
          etiquetaCancela={t('common.cancela', 'Cancel·lar')}
        >
          {errorOblit ? <p role="alert">{t('section.xat.iaia.oblit.error', 'No s’ha pogut oblidar la conversa. Torna-ho a provar.')}</p> : null}
        </DialegConfirmacio>
      ) : null}
      {E2EE_ACTIU_PER_DEFECTE && PanellSeguretatXat && panellXifratge !== null ? (
        <Suspense fallback={null}>
          <PanellSeguretatXat
            obert={panellXifratge === true}
            onTanca={() => setPanellXifratge(false)}
            fil={fil}
            estat={xifratge}
            nom={accionsDeLaContrapart?.nomContrapart || fil?.name || fil?.title || ''}
            config={configAdjunts}
            canvis={canvisClau}
            onAccepta={canvisClau.accepta}
            t={t}
          />
        </Suspense>
      ) : null}
      {E2EE_ACTIU_PER_DEFECTE && AvisClauCanviada && canvisClau.avis ? (
        <Suspense fallback={null}>
          <AvisClauCanviada
            canvis={canvisClau}
            nomDe={(usuari) => nomDelMembre(fil, usuari, accionsDeLaContrapart?.nomContrapart)}
            ocupat={canvisClau.ocupat}
            onAccepta={canvisClau.accepta}
            onObriNumero={xifratge.potVerificar ? () => setPanellXifratge(true) : null}
            onTancaSuau={canvisClau.tancaSuau}
            destiFocus={() => (estret ? llistaRef.current : campRef.current || llistaRef.current)}
            t={t}
          />
        </Suspense>
      ) : null}
      {E2EE_ACTIU_PER_DEFECTE && AvisRetallXifrat && retallPendent !== null ? (
        <Suspense fallback={null}>
          <AvisRetallXifrat
            obert={Array.isArray(retallPendent)}
            onTanca={() => setRetallPendent(false)}
            onConfirma={confirmaRetall}
            carregant={creantNota}
            t={t}
          />
        </Suspense>
      ) : null}

      {/* La llista no és una regió en viu: s'hi inserixen la càrrega d'obrir,
          els lots d'antics i els menús de les bombolles (#11). tabIndex -1:
          «Baixa al final» hi deixa el focus sense entrar a l'ordre de
          tabulació (#6, #9). Tocar-la interromp el salt suau (#5). */}
      <ol
        className="sdp-xat-missatges"
        ref={llistaRef}
        tabIndex={-1}
        onScroll={enScroll}
        onWheel={interrompBaixada}
        onTouchStart={interrompBaixada}
        onPointerDown={interrompBaixada}
        onKeyDown={interrompBaixada}
        aria-label={t('section.xat.missatges', 'Missatges')}
        aria-busy={llistaOcupada || undefined}
      >
        {hiHaMes ? (
          <li className="sdp-xat-carrega">
            <button type="button" className="sdp-xat-carrega__boto" onClick={onCarregaMes} disabled={carregantMes} aria-busy={carregantMes || undefined}>
              {carregantMes
                ? t('section.xat.carregantAntics', 'Carregant missatges anteriors…')
                : t('section.xat.carregaMes', "Carrega'n més")}
            </button>
          </li>
        ) : null}
        <li className="sdp-xat-sentinella" ref={sentinellaRef} aria-hidden="true" />
        {/* Gauntlet 261025_0545 (IA-07 i MISSED de verify-iaia-xat) · La
            benvinguda automàtica diu que és IA, com tota bombolla de la IA
            (Bombolla, «· IA»), i va dalt de tot, abans dels missatges: al
            final, al grup públic de /iaia semblava la resposta de la IAIA al
            que algú acabava d'escriure. En un fil buit es veu igual que abans. */}
        {cortesiaIAIA ? (
          <li className="sdp-xat-conversa-buida">
            <strong>{`${NOM_IAIA} · ${t('section.xat.ia.etiqueta', 'IA')}`}</strong>
            <p>{t('section.xat.iaia.salutacio', BENVINGUDA_IAIA)}</p>
            <small>{t('section.xat.iaia.cortesia', 'Benvinguda automàtica. Es mostra només ací; no és una resposta guardada al xat compartit.')}</small>
            <div className="sdp-xat-iaia-suggeriments" role="group" aria-label={t('section.xat.iaia.suggeriments', 'Suggeriments ràpids d’ajuda rural')}>
              {SUGGERIMENTS_RAPIDS_IAIA.map((sug) => (
                <button
                  key={sug.id}
                  type="button"
                  className="sdp-xat-iaia-suggeriment"
                  onClick={() => enviaPreguntaRapida(sug.pregunta)}
                >
                  {t(sug.clau, sug.etiqueta)}
                </button>
              ))}
            </div>
          </li>
        ) : consultaIAIA ? (
          <li className="sdp-xat-conversa-buida sdp-xat-iaia-benvinguda-suggeriments">
            <div className="sdp-xat-iaia-suggeriments" role="group" aria-label={t('section.xat.iaia.suggeriments', 'Suggeriments ràpids d’ajuda rural')}>
              {SUGGERIMENTS_RAPIDS_IAIA.map((sug) => (
                <button
                  key={sug.id}
                  type="button"
                  className="sdp-xat-iaia-suggeriment"
                  onClick={() => enviaPreguntaRapida(sug.pregunta)}
                >
                  {t(sug.clau, sug.etiqueta)}
                </button>
              ))}
            </div>
          </li>
        ) : null}
        {/* Gauntlet 261025_0545 (XC-14 / XU-07) · Mentre el fil no s'ha llegit
            mai, no es diu que és buit: «Carregant la conversa…». */}
        {textCarregant ? (
          <li className="sdp-xat-conversa-buida">
            <span role="status">{t('section.xat.carregantConversa', 'Carregant la conversa…')}</span>
          </li>
        ) : carregantFil ? null : messages.length === 0 && !cortesiaIAIA ? (
          <li className="sdp-xat-conversa-buida">{t('section.xat.conversaBuida', 'Cap missatge encara. Inicia la conversa!')}</li>
        ) : null}
        {/* Les bombolles i, amb la cortesia, les respostes locals de la IAIA
            darrere de la seua pregunta (Gauntlet 261029, cicle 1). */}
        {bombolles}
      </ol>

      {/* Només els nous d'altres que entren pel final (#11). */}
      <AnunciDeNous ref={anunciRef} t={t} />

      {/* Gauntlet 261025_0545 (XC-14) · L'avís del fil que no s'ha pogut
          llegir (o marcar): una línia damunt del compositor, amb la peça de
          l'avís públic i el botó de la bombolla en error. No tapa ni la
          llista ni el camp. El context en dona el text cru de l'error («Load
          failed»): ací es diu, traduït, què li passa a la conversa. */}
      {/* Gauntlet 261025_0545 (D5) · El text segons el que ha fallat: una
          marca de lectura que no s'ha pogut desar no és una conversa que no
          s'ha pogut llegir. Mentre una lectura vola, el botó continua al seu
          lloc i amb el focus (aria-disabled i no disabled), diu
          «Actualitzant…» i no torna a demanar. */}
      {avisFil && avisFilTancat !== clauAvisFil ? (
        <div className="sdp-xat-avis-public">
          <AlertTriangle size={16} aria-hidden="true" focusable="false" />
          <span role="status">
            {tipusAvisFil === 'marca'
              ? t('section.xat.conversa.avisMarca', "No s'ha pogut marcar la conversa com a llegida.")
              : t('section.xat.conversa.avisFil', "No s'ha pogut actualitzar la conversa.")}
          </span>
          {typeof onReintentaFil === 'function' ? (
            <button
              type="button"
              className="sdp-xat-bombolla__accio"
              onClick={llegintFil ? undefined : onReintentaFil}
              aria-busy={llegintFil ? true : undefined}
              aria-disabled={llegintFil ? true : undefined}
            >
              {llegintFil
                ? t('section.xat.conversa.actualitzant', 'Actualitzant…')
                : t('section.xat.missatge.reintenta', 'Torna-ho a provar')}
            </button>
          ) : null}
          <button
            type="button"
            className="sdp-xat-icona sdp-xat-avis-public__tanca"
            onClick={() => setAvisFilTancat(clauAvisFil)}
            aria-label={t('section.xat.adjunts.tancaAvis', 'Tanca l’avís')}
          >
            <X size={16} aria-hidden="true" focusable="false" />
          </button>
        </div>
      ) : null}

      {/* Ordre del Mestre (261026_2126; P1-37) + R21.3 · El botó «Baixa al
          final» flota sobre els missatges, damunt de la barra del compositor
          (eliminat definitivament el botó/modal inferior «Pregunta a la IAIA»). */}
      {aBaix ? null : <BotoBaixar nous={nousAvall} onBaixa={baixaAlFinal} t={t} />}

      {/* Pla 261028_1526 (P1-66) · Una sola barra: ControlsAdjunt guarda
          l'estat dels adjunts i munta el Compositor (render-prop), sempre el
          mateix element. Sense adjunts (convidats, llavor, IAIA, només
          lectura, bloquejats, fora de la conversa: actiu fals) el Compositor
          ix com sempre; si `actiu` canvia, el camp no es torna a muntar. */}
      {modeSeleccio ? (
        <div className="sdp-xat-compositor sdp-xat-compositor--seleccio">
          <div className="sdp-xat-seleccio-accions" role="toolbar" aria-label={t('section.xat.missatge.selecciona', 'Selecciona missatges')}>
            <button
              type="button"
              className="sdp-xat-seleccio-accions__boto"
              disabled={triats.size === 0}
              onClick={() => {
                const llista = messages.filter((m, i) => triats.has(clauDe(m, i)));
                if (llista.length > 0) obriReenvia(llista);
              }}
            >
              <CornerUpRight size={18} aria-hidden="true" focusable="false" />
              <span>{t('section.xat.seleccio.reenvia', 'Reenvia')}</span>
            </button>
            <button
              type="button"
              className="sdp-xat-seleccio-accions__boto"
              disabled={triats.size === 0}
              onClick={() => {
                const llista = messages.filter((m, i) => triats.has(clauDe(m, i)));
                for (const m of llista) alternaDestacat(m, true);
                surtDeSeleccio();
              }}
            >
              <Star size={18} aria-hidden="true" focusable="false" />
              <span>{t('section.xat.seleccio.destaca', 'Destaca')}</span>
            </button>
            <button
              type="button"
              className="sdp-xat-seleccio-accions__boto"
              disabled={triats.size === 0}
              onClick={() => {
                const textTria = messages
                  .filter((m, i) => triats.has(clauDe(m, i)))
                  .map((m) => String(m?.text ?? '').trim())
                  .filter(Boolean)
                  .join('\n\n');
                if (textTria) onCopia?.(textTria);
                surtDeSeleccio();
              }}
            >
              <Copy size={18} aria-hidden="true" focusable="false" />
              <span>{t('section.xat.seleccio.copia', 'Copia')}</span>
            </button>
            <button
              type="button"
              className="sdp-xat-seleccio-accions__boto sdp-xat-seleccio-accions__boto--perill"
              disabled={triats.size === 0}
              onClick={() => {
                const llista = messages.filter((m, i) => triats.has(clauDe(m, i)));
                if (llista.length > 0) demanaElimina(llista);
              }}
            >
              <Trash2 size={18} aria-hidden="true" focusable="false" />
              <span>{t('section.xat.seleccio.elimina', 'Elimina')}</span>
            </button>
            <button
              type="button"
              className="sdp-xat-accio-bloc"
              onClick={enviaAlBloc}
              disabled={triats.size === 0 || creantNota}
              aria-busy={creantNota || undefined}
            >
              <FileText size={20} aria-hidden="true" focusable="false" />
              <span>{creantNota ? t('section.xat.seleccio.creant', 'Creant la nota…') : t('section.xat.seleccio.enviaBloc', 'Enviar al Bloc de Notes')}</span>
            </button>
          </div>
        </div>
      ) : (
        <ControlsAdjunt
          actiu={potAdjuntarFitxers}
          triaFitxerRef={triaFitxerRef}
          fil={fil} externalConfig={configAdjunts} usuariId={usuariAdjunts} t={t} locale={locale}
          onTextOrfe={(orfe) => canviaText(text.trim() ? `${text}\n\n${orfe}` : orfe)}
          onEnvia={async (conversa, adjunt, opcions) => {
            let resultat;
            marcaEnviament();
            try {
              resultat = await onSendMedia(conversa, { ...adjunt, respostaA: resposta?.id || null }, opcions);
              /* La pujada pot tardar: el missatge arriba quan acaba, i compta des d'ací. */
              marcaEnviament();
            } catch (error) {
              /* E3 (G2-A-doctr-01) · Un adjunt parat per un canvi de clau (el motor llança amb el
                 codi) porta l'alerta al moment; ControlsAdjunt en pinta l'error com sempre. */
              if (E2EE_ACTIU_PER_DEFECTE) canvisClau.revisaEnviament?.(error ?? {});
              throw error;
            }
            if (resultat?.length) cancelaResposta();
            return resultat;
          }}
        >
          {(adjunts) => (
            <Compositor
              valor={text}
              onCanvia={canviaText}
              onEnvia={envia}
              t={t}
              fil={E2EE_ACTIU_PER_DEFECTE && avisBloqueig ? { ...fil, potEscriure: false, avisNomesLectura: t(avisBloqueig[0], avisBloqueig[1]) } : fil}
              campRef={campRef}
              onEscapa={resposta ? cancelaResposta : null}
              barra={resposta ? <BarraResposta missatge={resposta} onCancela={cancelaResposta} t={t} /> : null}
              adjunts={adjunts}
            />
          )}
        </ControlsAdjunt>
      )}
      {peu}
      {dialegElimina ? (() => {
        const llistaElimina = dialegElimina.missatges;
        const joIdEfectiu = usuariAdjunts ?? actorLlista?.id ?? null;
        const potPerATothom = typeof onEliminaPerATothom === 'function'
          && llistaElimina.length > 0
          && llistaElimina.every((m) => potEliminarMissatgePerATothom(m, { joId: joIdEfectiu, orgIdsPermeses, fil }));
        const tancaElimina = () => {
          setDialegElimina(null);
          obridorEliminaRef.current?.focus?.({ preventScroll: true });
        };
        const executaElimina = (abast) => {
          const idsElimina = llistaElimina.filter((m) => m?.id != null).map((m) => String(m.id));
          if (resposta?.id != null && idsElimina.includes(String(resposta.id))) {
            setResposta(null);
          }
          if (abast === 'mi') {
            setAmagatsLocals((previs) => {
              const nous = new Set(previs);
              for (const id of idsElimina) nous.add(id);
              return nous;
            });
          } else {
            setEliminatsLocals((previs) => {
              const nous = new Set(previs);
              for (const id of idsElimina) nous.add(id);
              return nous;
            });
          }
          for (const m of llistaElimina) onEliminaMissatge?.(m, { abast });
          if (abast === 'tothom') {
            const promesa = onEliminaPerATothom?.(llistaElimina);
            if (promesa && typeof promesa.catch === 'function') {
              promesa.catch(() => {
                if (!muntadaRef.current) return;
                setEliminatsLocals((previs) => {
                  if (!previs.size) return previs;
                  const nous = new Set(previs);
                  for (const id of idsElimina) nous.delete(id);
                  return nous;
                });
              });
            }
          }
          setDialegElimina(null);
          if (modeSeleccio) surtDeSeleccio();
          else obridorEliminaRef.current?.focus?.({ preventScroll: true });
        };
        return (
          <Dialeg
            obert={true}
            onTanca={tancaElimina}
            titol={t('section.xat.missatge.eliminaTitol', 'Vols eliminar el missatge?')}
            mida="s"
            className="sdp-xat-dialeg"
          >
            <div className="sdp-xat-dialeg__cos">
              <div className="sdp-xat-elimina-opcions">
                {potPerATothom ? (
                  <button
                    type="button"
                    className="sdp-xat-pindola sdp-xat-pindola--perill"
                    onClick={() => executaElimina('tothom')}
                  >
                    {t('section.xat.missatge.eliminaPerATothom', 'Elimina per a tothom')}
                  </button>
                ) : null}
                <button
                  type="button"
                  className="sdp-xat-pindola sdp-xat-pindola--perill"
                  onClick={() => executaElimina('mi')}
                >
                  {t('section.xat.missatge.eliminaPerAMi', 'Elimina per a mi')}
                </button>
                <button
                  type="button"
                  className="sdp-xat-pindola sdp-xat-pindola--secundaria"
                  onClick={tancaElimina}
                >
                  {t('common.cancela', 'Cancel·lar')}
                </button>
              </div>
            </div>
          </Dialeg>
        );
      })() : null}
      {lotReenvia ? (
        <DialegCompartir
          obert={true}
          lot={lotReenvia}
          fils={filsPerReenviar || canals || (fil ? [fil] : [])}
          filActiuId={fil?.id ?? null}
          senseSessio={senseSessio}
          tornar={`/xat/${encodeURIComponent(String(fil?.id ?? ''))}`}
          onTria={(desti) => {
            const textEnviar = String(lotReenvia.text || '').trim();
            if (typeof onReenviaMissatge === 'function') {
              onReenviaMissatge(lotReenvia.missatges, [desti]);
            } else if (desti && String(desti.id) === String(fil?.id) && textEnviar) {
              marcaEnviament();
              onSendMessage?.(fil, textEnviar);
            } else if (desti?.id != null) {
              /* D-REENVIA, opció (b) (integració v1.2.25, Guàrdia #7 de MarIA, Pla 261125_0321 §6) ·
                 XAT-B03 (Lots G6 i G9) continua tancat: sense el motor (onReenviaMissatge), triar una altra
                 conversa només hi porta. El text del missatge mai no va a la URL (?context=), que queda a
                 l'historial i a la barra d'adreces. La crònica de la v1.2.8 (R32.7–9) parla del seu dia.
                 «Nou grup» sense onNouGrupReenvia no s'oferix (XAT-B03). */
              navigate(`/xat/${encodeURIComponent(String(desti.id))}`);
            }
            setLotReenvia(null);
            if (modeSeleccio) surtDeSeleccio();
          }}
          onNouGrup={typeof onNouGrupReenvia === 'function' ? (lotActual) => {
            setLotReenvia(null);
            if (modeSeleccio) surtDeSeleccio();
            onNouGrupReenvia(lotActual);
          } : undefined}
          onDescarta={() => {
            setLotReenvia(null);
            obridorReenviaRef.current?.focus?.({ preventScroll: true });
          }}
          onVes={(ruta) => {
            setLotReenvia(null);
            navigate(ruta);
          }}
          locale={locale}
          t={t}
          joId={actorLlista?.id ?? usuariAdjunts ?? null}
        />
      ) : null}
      <VisorGaleriaXat
        obert={Boolean(visorGaleria)}
        imatges={galeriaImatges}
        missatgeInicialId={visorGaleria?.missatgeId ?? null}
        urlInicial={visorGaleria?.urlInicial ?? null}
        obridor={visorGaleria?.obridor ?? null}
        onTanca={tancaVisorGaleria}
        externalConfig={configAdjunts}
        locale={locale}
        t={t}
      />
    </div>
  );
}
