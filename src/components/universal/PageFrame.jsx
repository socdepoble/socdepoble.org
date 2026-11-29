import { desplacaASeccio, destiDelSalt, dinsDeLEncastat } from '../../utils/desplacamentApp.js';
export { desplacaASeccio } from '../../utils/desplacamentApp.js';
import { resolveAsset } from '../../config/assetResolver';
import { Suspense, useCallback, useEffect, useId, useLayoutEffect, useMemo, useState, useRef } from 'react';
import { createPortal } from 'react-dom';
import { useRouter } from '../../app/contexts/RouterContext';
import { Camera, Image as ImageIcon, LoaderCircle, Trash2 } from 'lucide-react';
import { isSafeAsset, isSafeUrl, DEFAULT_AUTHOR, MARQUES_SVG_ANTIGUES, PAGE_CHROME_MODES, esAvatarSegur, esMarcaDeLEntitat, esRutaDelProjecte } from './UniversalUtils';
import { RUTA_DRETS_AUTOR } from '../../config/systemPages.js';
import { useResolvedAssetState } from '../../hooks/useResolvedAsset.js';
import { ambClassesDelMarc, proporcioVisible, useEnquadramentDeImatge } from '../../hooks/useEnquadramentDeImatge.js';
import { esMitjaOpac } from '../../utils/mitjaOpac.js';
import { relEnllacExtern } from '../../utils/enllacosExterns.js';
import { escriuSeccio, llegixSeccio, rutaAmbConsulta, seccioDelFragment, slugsDeSeccions } from './workspace/seleccioUrl.js';
import { useAccions } from '../PedraSeca/hooks/useAccions.js';
import { useTraduccioPagina } from '../PedraSeca/hooks/useTraduccioPagina.js';
import { llevaPuntFinal } from './editorial.js';
import { BarraBlava } from './barres/BarraBlava.jsx';
import { BarraTaronja } from './barres/BarraTaronja.jsx';
import { TEXTOS_BARRA, TEXTOS_INDEX } from './barres/textosBarres.js';
import { BotoModeracio } from '../PedraSeca/organismes/Moderacio.jsx';
import { SquareBadge } from '../PedraSeca/organismes/SquareBadge.jsx';
import { BlocTerritoriTargeta } from '../PedraSeca/organismes/BlocTerritoriTargeta.jsx';
import { rutaDePindola } from '../PedraSeca/organismes/rutaDePindola.js';
import { AvisTraduccio, CosTraduit } from './traduccio/TraduccioPagina.jsx';
import { LlenguaDelContingut } from './traduccio/llenguaDelContingut.js';
import { useToast } from './NotificationContext.jsx';
import { tradueix, useTraductorOpcional } from '../PedraSeca/hooks/useTraductorOpcional.js';
import { omple } from '../../config/moderacio.js';
import { VeuLecturaPaginaContext } from './veu/VeuLecturaPaginaContext.js';
import { teProsaDeLectura } from './veu/deteccioLecturaVeu.js';
import { esModeHumaPur } from '../../sections/realitat/nivellIaia.js';
import useNivellIaia from '../../sections/realitat/useNivellIaia.js';

import { BarreraDelTrosAccessori, lazyRoute } from '../../apps/plataforma/lazyRoute.js';

/* Onada R29 · R29-RUT-01 i R29-RUT-04 · La barra de veu és un accessori de la pàgina: amb lazyRoute i
   dins de BarreraDelTrosAccessori. Si el tros no arriba, el reproductor es tanca (el botó torna a l'estat
   de repòs) i la pàgina es queda; abans, el TypeError del lazy nu tombava la ruta sencera. */
const BarraReproductorVeuLazy = lazyRoute(() => import('./veu/BarraReproductorVeu.jsx'));
const PARELL_ESCOLTA_VEU = Object.freeze(['common.veuIaiaEscolta', '🔊 Escolta la IAIA']);
const RE_EMOJI_INICIAL_VEU = /^\p{Extended_Pictographic}️?\s*/u;

/* Ordre del Mestre, 261004 (D-A) · El Traduir d'una pàgina que no es
   traduïx (traduccio={false}: la pàgina de les apps, PaginaApp): ho diu i no
   envia res al servei de traducció, com les eines locals de la Wiki
   (AVIS_EINA_LOCAL_SENSE_TRADUCCIO de WikiDePobleSection).
   Gauntlet 261029 (cicle 1, i18n) · L'avís, en la llengua de la interfície
   (parell [clau, reserva]); la reserva valenciana és la constant exportada.
   honestedat_textos-13 (R21) · Abans deia que el que mostra «no ix d'este
   dispositiu», fals per al Mur i el Mercat públics (el contingut ve del
   servidor i el llig qualsevol persona). Ara diu només el que fa el botó en
   totes les pàgines que el porten: no envia res al servei de traducció. */
const pPagina = (nom, reserva) => Object.freeze([`pagina.${nom}`, reserva]);
const PARELL_SENSE_TRADUCCIO = pPagina('senseTraduccio', 'Esta pàgina no es traduïx: el que mostra no s’envia al servei de traducció.');
export const AVIS_PAGINA_SENSE_TRADUCCIO = PARELL_SENSE_TRADUCCIO[1];
const PARELL_CANVIA_DRETS_SUFIX = pPagina('canviaDretsSufix', "canviar els drets d'autor");
const PARELL_CANVIA_DRETS_AMB_VALOR = pPagina('canviaDretsAmbValor', "{drets}: canviar els drets d'autor");
const PARELL_CANVIA_DRETS = pPagina('canviaDrets', "Canviar els drets d'autor");
const PARELL_CONNECTAR = pPagina('connectar', 'Connectar');
const PARELL_CANVIA_AVATAR = pPagina('canviaAvatar', 'Canvia la teua imatge');
const PARELL_LLEVA_AVATAR = pPagina('llevaAvatar', "Llevar l'avatar");

/* T2 (ordre del Mestre, 260930) · Fins a quin nivell d'encapçalament arriba
   l'Índex: h6 per defecte, perquè tot nivell d'encapçalament del contingut hi
   entra (els h4, h5 i h6 de les targetes decoren i estructuren, i el Mestre
   els vol a l'Índex); els sr-only i els buits, no. Cada pàgina encara en pot
   demanar d'1 a 6. Un sol selector per a la consulta i
   per al filtre de l'observador: si no coincidixen, l'Índex obert no
   s'assabenta quan Refrescar canvia el text d'un h5. */
export const NIVELL_INDEX_PER_DEFECTE = 6;

export function selectorIndex(nivellMax) {
  const n = Number.isInteger(nivellMax) ? Math.min(6, Math.max(1, nivellMax)) : NIVELL_INDEX_PER_DEFECTE;
  return Array.from({ length: n }, (_, i) => `h${i + 1}`).join(', ');
}

/* T7 (P9) · Les entrades de l'Índex d'un contenidor, amb el slug estable de
   cada una: fet del text i, si es repetix, amb sufix (-2, -3…) en l'ordre del
   document (seleccioUrl.js). El mateix recorregut servix per a pintar
   l'Índex i per a trobar la secció de la URL en carregar.
   Ordre del Mestre (261026_2126, §5) · Tampoc no hi entra el títol d'un
   <dialog> tancat del cos (a l'editor, «Vista prèvia d'impressió», dins del
   selector de drets): no es pinta i l'entrada no portava enlloc.
   O4-CLAUDE-1 (ordre del Mestre, captura 261102_2121) · Ni res del que viu
   dins de l'«Edició avançada» de l'editor (details.sdp-edicio-avancada),
   plegada o oberta: hi ha eines de configuració, no seccions del document, i
   la previsualització en línia de «On es publica?» hi pinta la targeta
   pública amb el títol (h3) i el subtítol (h4) de la nota. */
export function encapcalamentsIndex(container, selector) {
  const elements = Array.from(container?.querySelectorAll?.(selector) || [])
    .filter((el) => !el.classList.contains('sr-only') && el.textContent.trim() !== ''
      && !dinsDUnDialegTancat(el, container) && !dinsDeLEdicioAvancada(el, container));
  const slugs = slugsDeSeccions(elements.map((el) => el.textContent));
  return elements.map((element, i) => ({ element, slug: slugs[i] }));
}

function dinsDUnDialegTancat(el, container) {
  const dialeg = el.closest('dialog');
  return Boolean(dialeg && !dialeg.hasAttribute('open') && container.contains(dialeg));
}

function dinsDeLEdicioAvancada(el, container) {
  const desplegable = el.closest('details.sdp-edicio-avancada');
  return Boolean(desplegable && container.contains(desplegable));
}

/* Fase D (261020, tasca 3.2) · L'àncora estable d'un encapçalament: data-sdp-ancora
   (el sanejador conserva els data-*, mai l'id). Només h1-h6: és el que recorre l'Índex. */
const RE_ANCORA = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;
export function ancoraDe(element) {
  const valor = element?.getAttribute?.('data-sdp-ancora') ?? '';
  return valor.length <= 80 && RE_ANCORA.test(valor) ? valor : null;
}

/* En memòria només el fragment propi de l'entrada; mai el hash de l'amfitrió.
   Al navegador, el del document dins de la base, com useLocation. */
function fragmentDelDocument(router) {
  if (!router || typeof router.currentPath !== 'string') return '';
  if (router.memoria === true) return router.fragment || '';
  if (typeof window === 'undefined') return '';
  return window.location.hash || '';
}

/* Ordre del Mestre, 261004 (integració final, auditoria d'amfitrió) · Dins de
   WordPress l'app viu en l'arrel ombra tancada de <soc-de-poble>. L'Índex es
   pintava amb un portal al body del tema (sense estils, al peu de la pàgina)
   i els salts a una secció feien scrollIntoView, que també desplaçava la
   pàgina de l'amfitrió. Ara l'Índex es pinta dins de l'app i el salt només
   mou el desplaçador de l'app. A socdepoble.org, el portal continua al body. */

/* On es pinta l'Índex, com Dialeg.jsx: encastat, a l'arrel de l'app
   (.sdp-root, la caixa que l'amfitrió reserva; layout.css, :host
   .toc-overlay); si no, al body de sempre (Llei del Píxel). */
function destiDeLIndex(node) {
  if (dinsDeLEncastat(node)) return node.closest('.sdp-root') || node.getRootNode();
  return document.body;
}

/* La capa de dalt per a un visor a pantalla completa (xat-01): la mateixa destinació de l'Índex.
   Encastat, la .sdp-root de l'arrel ombra (els tokens i el tema de l'amfitrió); a la SPA, el <body>,
   per damunt de la barra negra i del menú lateral. PageFrame és la porta única del <body> (LLEI_06). */
export function capaDeDalt(node) {
  return destiDeLIndex(node);
}

/* L'id estable del diàleg de l'Índex: el botó «Índex» de la barra blava hi
   apunta amb aria-controls, i qui el busque (el Lector) no depén de la
   classe. El doble guió no ix mai d'un slug (seleccioUrl.js): no pot
   coincidir amb l'id que l'Índex posa als encapçalaments (`${idPrefix}-${slug}`). */
export const idDeLIndex = (idPrefix = 'toc') => `${idPrefix}--index`;

/* Verificació «index-amfitrio», D1 (ordre del Mestre, 261004) · En tancar
   l'Índex encastat, el focus es pot tornar al botó «Índex» sense robar-lo:
   és al calaix (o en un fill seu) o s'ha perdut (el calaix ja s'ha desmuntat i
   el document l'ha portat al body o a l'amfitrió). Si és en un altre control de
   l'app o en un camp de la pàgina de WordPress, és d'un altre i no es toca
   (el mateix criteri que focusPerdutALOmbra del Lector).
   Correcció final (ordre del Mestre, 261004) · A socdepoble.org l'arrel és el
   document: quan el calaix es desmunta, el focus perdut és al body (o a
   l'element arrel), no a null. */
function focusDelCalaixOPerdut(arrel, calaix) {
  const actiu = arrel?.activeElement;
  if (!arrel?.host) return !actiu || actiu === arrel?.body || actiu === arrel?.documentElement || calaix.contains(actiu);
  if (actiu) return calaix.contains(actiu);
  const pagina = arrel?.host?.ownerDocument;
  const delDocument = pagina?.activeElement;
  return !delDocument || delDocument === arrel.host || delDocument === pagina.body || delDocument === pagina.documentElement;
}

/* Correcció final (ordre del Mestre, 261004) · Si la secció ja no és on la
   deixaria desplacaASeccio (el contingut de dalt ha canviat d'alçada després
   del salt): el scroll d'ara no és el que toca, amb el límit natural del
   desplaçador (a dalt de tot o al final no es pot anar més enllà). Un píxel
   de marge, pels arredoniments del navegador. Sense desplaçador de l'app no
   hi ha res a corregir. */
function seccioFora(element) {
  const desti = destiDelSalt(element);
  if (!desti) return false;
  const { desplacador, top } = desti;
  const maxim = Math.max(0, desplacador.scrollHeight - desplacador.clientHeight);
  return Math.abs(desplacador.scrollTop - Math.min(Math.max(top, 0), maxim)) > 1;
}


/* Ordre del Mestre (261026_2126, pla 261026_1615 §5) · L'H1 de la pàgina
   (header.page-title h1) viu fora de l'article (contentRef) i l'Índex no el
   veia mai. Ara n'és la primera entrada, de nivell 1, si porta text. No té
   slug ni id: el seu slug no ha de canviar els de les seccions del cos
   (?seccio= continua comptant només l'article, encapcalamentsIndex) ni pot
   donar un id repetit si coincidix amb el text d'una secció. El preu que
   l'H1 porta dins (sp-card-price) no és títol i no hi entra. null si la
   capçalera no té H1 o el té buit (una nota nova a l'editor: el text d'ajuda
   és un data-placeholder, no text). */
export function titolDeLIndex(capcalera) {
  const h1 = [...(capcalera?.children || [])].find((el) => el.tagName === 'H1');
  if (!h1 || h1.classList.contains('sr-only')) return null;
  const text = [...h1.childNodes]
    .filter((node) => !node.classList?.contains('sp-card-price'))
    .map((node) => node.textContent)
    .join('')
    .replace(/\s+/g, ' ')
    .trim();
  return text ? { id: null, slug: null, text, level: 1, element: h1, titol: true } : null;
}

/* Ordre del Mestre (261026_2126, §5: «el comportament erràtic del calaix») ·
   Dins d'un cos editable (el TipTap del Bloc de Notes) l'Índex no escriu cap
   id. L'editor és l'amo del seu DOM: un atribut que no ix del document li fa
   redibuixar el node (comprovat al navegador a /notes, 261026: l'H3 amb id
   nou se substituïx per un H3 sense id). El node nou disparava l'observador,
   l'Índex hi tornava a escriure l'id i la pàgina es quedava penjada en un
   bucle sense fi. Sense id, el salt continua: l'entrada porta l'element. Un
   illot no editable (contenteditable="false", una targeta incrustada) dins
   del cos editable també és del cos: compta l'avantpassat editable. */
const SELECTOR_EDITABLE = '[contenteditable]:not([contenteditable="false"])';
const esEditable = (element) => Boolean(element?.closest?.(SELECTOR_EDITABLE));

/* Gauntlet 261030 (cicle 2) · El lang que declara la pàgina per a un
   element: el de l'avantpassat més proper amb lang, si és dins del cos o de
   la capçalera (mai el de l'<html> ni el de l'amfitrió); si no, undefined. */
const CLASSES_NIVELL_TOC = Object.freeze({
  1: 'toc-item toc-level-1',
  2: 'toc-item toc-level-2',
  3: 'toc-item toc-level-3',
  4: 'toc-item toc-level-4',
  5: 'toc-item toc-level-5',
  6: 'toc-item toc-level-6',
});

function langDeLaPagina(element, ...arrels) {
  const ambLang = element?.closest?.('[lang]');
  return ambLang && arrels.some((arrel) => arrel?.contains?.(ambLang)) ? ambLang.getAttribute('lang') || undefined : undefined;
}

export function TableOfContentsDrawer({
  isOpen, onClose, contentRef, idPrefix = 'toc', nivellMaxIndex = NIVELL_INDEX_PER_DEFECTE,
  /* T7 (P9) · Opcional: rep el slug de l'entrada clicada (PageFrame l'escriu a ?seccio=).
     L'entrada del títol (H1) hi passa null: la secció s'esborra de la URL. */
  onSeccio = null,
  /* Ordre del Mestre (261026_2126, §5) · Opcional: la capçalera de la pàgina
     (header.page-title), d'on l'Índex pren l'H1 (titolDeLIndex). Sense, cap
     títol: l'Índex del cos de sempre. */
  capcaleraRef = null
}) {
  /* T7 · P1-22 (261101) · El títol, l'aspa i l'avís de buit, en la llengua
     de la interfície (TEXTOS_INDEX); fora de l'app o en valencià, els de sempre. */
  const t = useTraductorOpcional();
  const [headings, setHeadings] = useState([]);
  /* Ordre del Mestre, 261004 (integració final) · On es pinta l'Índex: es
     decidix per node en obrir, abans de pintar (com Dialeg.jsx). */
  const [desti, setDesti] = useState(null);
  const selector = selectorIndex(nivellMaxIndex);

  useLayoutEffect(() => {
    setDesti(isOpen ? destiDeLIndex(contentRef?.current) : null);
  }, [contentRef, isOpen]);

  useEffect(() => {
    if (!isOpen) return;

    const container = contentRef?.current;
    if (!container) return;
    const OBSERVA = { childList: true, subtree: true, characterData: true };
    /* Ordre del Mestre (261027; auditoria Gauntlet R5, G3-01 de Gemini) · La
       capçalera es llig a cada reconstrucció, no només en obrir: si es munta
       després d'obrir l'Índex, el seu H1 hi entra amb el pròxim canvi del cos,
       i des d'aleshores també se n'observa el text. */
    let capcalera = null;
    let observer = null;
    const seguixCapcalera = () => {
      const actual = capcaleraRef?.current || null;
      if (actual !== capcalera && actual && observer) observer.observe(actual, OBSERVA);
      capcalera = actual;
    };

    let currentParsed = [];

    const buildToc = () => {
      seguixCapcalera();
      /* T7 (P9) · L'id que posa l'Índex ja no és la posició: és el slug del
         text, estable entre càrregues. Si el text canvia, l'id el seguix. Un
         id propi de l'encapçalament no es toca. */
      const cos = encapcalamentsIndex(container, selector).map(({ element: el, slug }) => {
        if (!esEditable(el) && (!el.id || el.dataset.sdpTocGenerated === 'true')) {
          el.id = `${idPrefix}-${slug}`;
          el.dataset.sdpTocGenerated = 'true';
        }
        return {
          id: el.id || null,
          slug,
          /* Correcció final (ordre del Mestre, 261004) · El text tal com està
             escrit, no com el pinta la CSS: innerText copiava el text-transform
             de l'encapçalament (un h6 eixia en majúscules a l'Índex i al lector
             de pantalla). Els espais, plegats. El slug ja ve de textContent. */
          text: el.textContent.replace(/\s+/g, ' ').trim(),
          level: parseInt(el.tagName.substring(1), 10),
          element: el
        };
      });
      // §5 (261026_2126) · L'H1 de la capçalera, primer: va abans de l'article.
      const titol = titolDeLIndex(capcalera);
      /* Gauntlet 261030 (cicle 2, traduccio-lang-index-i-blocs-de-reserva) ·
         El calaix va en un portal i hereta el lang de l'arrel: cada entrada
         porta el de l'encapçalament si el declara la pàgina (la traducció, el
         seu H1, un bloc que torna en l'original). Sense, res (com abans). */
      const parsedHeadings = (titol ? [titol, ...cos] : cos)
        .map((entrada) => ({ ...entrada, lang: langDeLaPagina(entrada.element, container, capcalera) }));

      currentParsed = parsedHeadings;
      setHeadings(parsedHeadings);
    };

    /* G5-07 · El text d'un encapçalament pot viure dins d'un fill en línia
       (<h2>Preu <strong>vell</strong></h2>, cas real de TipTap): el pare del
       node de text és el <strong>, no l'<h2>. Compta l'encapçalament més pròxim
       cap amunt, sempre que siga dins del cos observat. */
    const dinsDUnEncapcalament = (node) => {
      const encapcalament = node.parentElement?.closest?.(selector);
      return Boolean(encapcalament && container.contains(encapcalament));
    };

    // Use MutationObserver for live updates as suggested by the Council
    observer = new MutationObserver((mutations) => {
      // Only rebuild if there are meaningful text or node changes
      /* §5 (261026_2126) · A la capçalera, qualsevol canvi de text compta: a
         l'editor el títol s'escriu dins d'un span editable, fill de l'H1. */
      const shouldRebuild = mutations.some(m =>
        m.type === 'childList' ||
        (m.type === 'characterData' && (dinsDUnEncapcalament(m.target) || Boolean(capcalera?.contains(m.target))))
      );
      if (shouldRebuild) {
        buildToc();
      }
    });

    observer.observe(container, OBSERVA);
    // La primera construcció ja troba l'observador: si hi ha capçalera, l'observa.
    buildToc();

    return () => {
      observer.disconnect();
      currentParsed.forEach(({ element, id }) => {
        if (element.dataset.sdpTocGenerated === 'true' && element.id === id) {
          element.removeAttribute('id');
          delete element.dataset.sdpTocGenerated;
        }
      });
      setHeadings([]);
    };
  }, [capcaleraRef, contentRef, idPrefix, isOpen, selector]);

  /* Ordre del Mestre, 261004 (integració final) · Esc s'escolta a l'arrel
     del destí: el document a socdepoble.org, com abans; encastat, l'arrel
     ombra de la instància (com modalLocal.js i el Lector): una tecla de la
     pàgina de WordPress no tanca l'Índex de dins. */
  useEffect(() => {
    if (!isOpen || !desti) return undefined;
    const arrel = desti.getRootNode();
    const handleKeyDown = (e) => {
      if (e.key === 'Escape') onClose();
    };
    arrel.addEventListener('keydown', handleKeyDown);
    return () => arrel.removeEventListener('keydown', handleKeyDown);
  }, [desti, isOpen, onClose]);

  /* Ordre del Mestre (261026_2126, §5) · El vel comença davall de la barra
     negra, que es queda a la vista i a l'abast: un toc a la barra ja no queia
     al vel, el diàleg aria-modal es quedava obert i el menú lateral s'obria
     damunt. Ara un pointerdown fora del vel tanca l'Índex, i el toc continua
     al seu botó. S'escolta en captura a l'arrel del destí, com l'Esc: el
     document a socdepoble.org; encastat, l'arrel ombra (un toc a la pàgina de
     WordPress no tanca l'Índex de dins). El vel conserva el seu clic: tancar
     en el pointerdown faria caure el clic (o el toc) al que hi ha davall. El
     botó «Índex» que hi apunta (aria-controls) no compta: no es tanca per a
     tornar-se a obrir.
     Verificació (261027) · El teclat, igual que el toc: un Maj+Tab que ix del
     calaix cap a un botó de la barra negra deixava dos diàlegs a la vista (el
     menú lateral i l'Índex). Ara un focusin fora del vel, en captura a la
     mateixa arrel, també tanca l'Índex, amb les mateixes excepcions. No és cap
     trampa de focus: el focus es queda on la persona l'ha dut. Encastat, un
     focus a la pàgina de WordPress no arriba a l'arrel ombra i l'Índex es
     queda, com amb el toc. El focus que el calaix rep en obrir-se és dins del
     vel; el que torna al botó «Índex» en tancar-se arriba quan este oient ja
     s'ha llevat (es neteja abans que l'efecte del calaix, declarat després). */
  const velRef = useRef(null);
  useEffect(() => {
    if (!isOpen || !desti) return undefined;
    const arrel = desti.getRootNode();
    const id = idDeLIndex(idPrefix);
    const foraDelVel = (e) => {
      const cami = e.composedPath();
      if (velRef.current && cami.includes(velRef.current)) return false;
      return !cami.some((node) => node?.getAttribute?.('aria-controls') === id);
    };
    const handlePointerDown = (e) => {
      if (e.button > 0) return;
      if (foraDelVel(e)) onClose();
    };
    const handleFocusIn = (e) => {
      if (foraDelVel(e)) onClose();
    };
    arrel.addEventListener('pointerdown', handlePointerDown, true);
    arrel.addEventListener('focusin', handleFocusIn, true);
    return () => {
      arrel.removeEventListener('pointerdown', handlePointerDown, true);
      arrel.removeEventListener('focusin', handleFocusIn, true);
    };
  }, [desti, idPrefix, isOpen, onClose]);

  /* Verificació «index-amfitrio», D1 (ordre del Mestre, 261004) · Encastat,
     Esc només arriba a l'oient de l'arrel ombra si el focus és dins d'ella.
     Safari i Firefox de macOS no enfoquen el botó «Índex» en clicar-lo, i un
     clic a un text no enfocable del calaix portava el focus al body del tema:
     la tecla anava a la pàgina de WordPress i l'Índex no es tancava mai. Ara,
     encastat, el calaix és enfocable (tabIndex -1: un clic a un text de dins
     deixa el focus en ell) i el rep en obrir-se, com enfoca() de
     modalLocal.js. En tancar-se, el focus torna al botó «Índex» (el que hi
     apunta amb aria-controls), si no se n'ha anat a una altra banda.
     Correcció final (ordre del Mestre, 261004) · Derogat «a socdepoble.org,
     res»: el diàleg aria-modal no rebia el focus i el teclat havia de
     travessar tota la pàgina per a arribar-hi. Ara la SPA fa el mateix que
     l'encastat. El calaix és un contenidor enfocat per programa: no pinta cap
     anell, tampoc després d'un ús del teclat (modules.css, .toc-drawer:focus);
     les entrades i l'aspa conserven el seu. Depén de `desti`: el calaix es
     munta en el pintat que el posa. */
  const calaixRef = useRef(null);
  useEffect(() => {
    const calaix = calaixRef.current;
    if (!isOpen || !desti || !calaix) return undefined;
    const id = idDeLIndex(idPrefix);
    const pagina = contentRef?.current?.closest?.('.sdp-universal-page-container');
    const boto = pagina
      ? [...pagina.querySelectorAll('[aria-controls]')].find((el) => el.getAttribute('aria-controls') === id) || null
      : null;
    calaix.focus({ preventScroll: true });
    return () => {
      if (boto?.isConnected && focusDelCalaixOPerdut(boto.getRootNode(), calaix)) boto.focus({ preventScroll: true });
    };
  }, [contentRef, desti, idPrefix, isOpen]);

  if (!isOpen || !desti) return null;

  return createPortal(
    <div ref={velRef} className="toc-overlay" onClick={onClose}>
      <aside
        id={idDeLIndex(idPrefix)}
        ref={calaixRef}
        tabIndex={-1}
        className="toc-drawer"
        onClick={(e) => e.stopPropagation()}
        role="dialog"
        aria-modal="true"
        aria-labelledby="toc-title"
      >
        <div className="toc-header">
          <h2 id="toc-title">{tradueix(t, TEXTOS_INDEX.titol)}</h2>
          <button
            type="button"
            className="toc-close-btn"
            onClick={onClose}
            aria-label={tradueix(t, TEXTOS_INDEX.tanca)}
            title={tradueix(t, TEXTOS_INDEX.tanca)}
          >
            <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true" focusable="false">
              <line x1="18" y1="6" x2="6" y2="18"></line>
              <line x1="6" y1="6" x2="18" y2="18"></line>
            </svg>
          </button>
        </div>
        <nav className="toc-nav">
          {headings.length === 0 ? (
            <p className="toc-empty">{tradueix(t, TEXTOS_INDEX.buit)}</p>
          ) : (
            <ul>
              {headings.map((h, idx) => (
                <li key={idx} className={CLASSES_NIVELL_TOC[h.level] || CLASSES_NIVELL_TOC[6]}>
                  <button
                    type="button"
                    lang={h.lang}
                    onClick={() => {
                      desplacaASeccio(h.element, { behavior: 'smooth', block: 'start' });
                      onSeccio?.(h.slug);
                      onClose();
                    }}
                  >
                    {h.text}
                  </button>
                </li>
              ))}
            </ul>
          )}
        </nav>
      </aside>
    </div>,
    desti
  );
}

/* T7 (P9) · El router on viu la pàgina, si n'hi ha cap de llegible; null si
   no (una prova sense RouterProvider, o un mock que només porta useNavigate):
   llavors l'Índex no escriu cap URL ni en llig la secció, com abans. Mateix
   patró que useUbicacioApp (useAccions.js): `return useRouter()` dins del try. */
function useRouterOpcional() {
  try {
    return useRouter() ?? null;
  } catch {
    return null;
  }
}

/* Quant espera, com a molt, que la secció de la URL aparega al cos (un
   contingut que arriba tard). Després ja no fa scroll: la persona pot estar
   escrivint i un encapçalament nou no l'ha d'arrossegar. També és el temps
   que, després del salt, la pàgina vigila que la secció no se'n vaja quan el
   contingut de dalt canvia d'alçada. */
const ESPERA_SECCIO_MS = 3000;

/* Qualsevol d'estes vol dir que la persona ja mou la pàgina: el salt a la
   secció de la URL deixa de corregir-se. */
const GESTOS_DE_LA_PERSONA = ['wheel', 'touchstart', 'pointerdown', 'keydown'];

/* La secció de la URL que ja s'ha fet servir en esta sessió: l'ha escrita un
   Índex o una pàgina ja hi ha fet scroll. Una pàgina que es munta després
   amb la mateixa secció a la URL no hi torna a saltar: les seccions que
   arrosseguen la Wiki o el Disseny en canviar de document (no l'esborren)
   no mouen el document nou. Un enllaç que entra de fora sí que hi salta. Es
   buida quan la URL ja no porta cap secció. */
let seccioConsumida = null;

/* Decisió del Mestre (261008) · El nom del botó del copyright en edició:
   comença pel text visible (WCAG 2.5.3: qui dona ordres amb la veu diu el
   que veu) i diu què fa («CC BY 4.0: canviar els drets d'autor»). Un copyright que no
   és text (un node) es queda amb l'acció sola. */
export const ETIQUETA_CANVIA_DRETS = PARELL_CANVIA_DRETS_SUFIX[1];
export function nomDelBotoDeDrets(copyright, t = null) {
  if (typeof copyright === 'string' && copyright.trim()) {
    return omple(tradueix(t, PARELL_CANVIA_DRETS_AMB_VALOR), { drets: copyright.trim() });
  }
  return tradueix(t, PARELL_CANVIA_DRETS);
}

export function PageFrame({
  title, subtitle, lead, labels = [], territori = null, copyright, showLogos = false,
  chrome = 'page', topBarData = {}, heroImage, heroAlt = '',
  /* v1.2.17 · El full diferit del mode de taulell (chrome="feed"): la funció que l'adopta arriba amb la
     config del Mur, del Mercat i del Calendari (estilsTaulellFeed.js), mai amb l'arrencada. */
  adoptaEstilsChrome = null,
  heroWidth, heroHeight, heroFetchPriority,
  portadaSencera = false,
  authorName, authorLocation = DEFAULT_AUTHOR.location,
  authorAvatar = DEFAULT_AUTHOR.avatarUrl,
  authorHref = null,
  time, date, dateTime,
  dateTimeLabel,
  onBack, onForward, onIndex, onTranslate, onComment, onShare, onConnect, onDateTime,
  connectLabel, price, calendarBadge = null, squareBadge = null, layout = 'page',
  /* T43 (ordre del Mestre, 260928, D1) · showConnect={false} amaga el botó
     CONNECTAR de la barra blava (UniversalPage el passa amb onConnect={false}).
     Sense la prop, el de sempre: visible. */
  showConnect,
  /* T63.2 (doctrina del Mestre, 260928) · `objecte`: el descriptor tipat de
     l'element de la pàgina. Sense onComment propi, Comentar obri el menú de
     dues vies (ordre del Mestre, 261007): «En privat» i «En públic», el xat
     públic de l'objecte (useAccions); una nota no en té i Comentar no es
     pinta. objecte={null}: ara no hi ha cap element (carregant, no trobat):
     «En públic» queda desactivada i diu per què.
     showComment={false} l'amaga (UniversalPage el passa amb onComment={false}).
     Amb accionsInoperatives (l'editor, T36) l'objecte no hi compta: el botó
     es queda inoperatiu, amb l'avís de la closca, siga quin siga el document. */
  objecte,
  showComment,
  /* Ordre del Mestre, 261004 (D-A) · showShare={false} amaga Compartir de la
     barra blava (una llista privada d'una app no té res a compartir). Sense
     la prop, el de sempre: visible. */
  showShare,
  // Ranura opcional de l'editor: la botonera de classificació ocupa el lloc
  // de les píndoles, davall del títol. Sense ella el DOM és el de sempre.
  classificacio = null,
  /* T36 · Ranures opcionals de l'editor (UniversalEditorShell). Amb
     accionsInoperatives, Comentar, Compartir i Connectar es pinten igual i
     continuen clicables, però el clic va a onClickInoperatiu (la closca hi
     mostra l'avís) i no fa la seua acció; Índex, Traduir i les fletxes
     continuen vius. avisAccions es pinta just davall de la barra blava.
     Sense elles el DOM és el de sempre. */
  accionsInoperatives = false,
  onClickInoperatiu = null,
  avisAccions = null,
  /* Gauntlet 261016 (Bloc 3.9) · Opcional, només amb accionsInoperatives:
     Traduir també es pinta inoperatiu i el seu clic va a
     onClickInoperatiu('traduir'). Només el passa l'editor
     (UniversalEditorShell): en edició, Traduir portava a /traduccions i treia
     la persona de l'editor. Sense la prop (la Gestoria, la lectura), Traduir
     com sempre. */
  traduirInoperatiu = false,
  /* T2 (ordre del Mestre, 260930) · últim nivell d'encapçalament que recull
     l'Índex (1-6). Sense la prop, h1-h6: tots. */
  nivellMaxIndex = NIVELL_INDEX_PER_DEFECTE,
  /* Ordre del Mestre, 261004 (prompt 261004_0515 §6, «el botonaco de
     Publicar») · `accioPrincipal`: l'acció gran de la pàgina, dins del bloc
     del títol, davall de l'H1 i de les etiquetes (o de la classificació) i
     abans del copyright, en un div.page-title-accio. Sense, el DOM de sempre.
     Ordre del Mestre, 261107 (P0-48 / IDEA-179, cercador a /cerca) ·
     `accioPrincipalDalt`: quan és true, `div.page-title-accio` es pinta com a
     primer element dins de `header.page-title` (just davall de la barra
     taronja, abans del logo i de l'H1), amb el modificador
     .page-title-accio--dalt (modules.css: sense aire dalt, perquè el bloc
     blanc ja en porta, i amb l'aire de baix que la separa del logotip).
     Sense la prop, davall de l'H1 com sempre: el mateix DOM i la mateixa
     classe (PageFrame.apps.test.jsx). */
  accioPrincipal = null,
  accioPrincipalDalt = false,
  quadreInsignia = null,
  /* Ordre del Mestre, 261004 (D-A) · `traduccio={false}`: la pàgina no es
     traduïx. Traduir avisa (AVIS_PAGINA_SENSE_TRADUCCIO) i el Traductor
     de Poble queda inert: cap text ix cap al servei. Sense la prop, el de
     sempre. */
  traduccio: ambTraduccio = true,
  /* Gauntlet 261030 (Fase 3, TC3.3; lang-interficie-sobre-contingut-valencia)
     · `llenguaDelContingut`: la llengua en què està escrit el contingut de
     la pàgina (TextSection: 'ca', PAGE_COPY és sempre en valencià). Amb la
     interfície en una altra llengua, l'H1 i l'article original porten eixe
     lang (WCAG 3.1.2): un lector de pantalla no llig el valencià amb la veu
     anglesa. Amb la mateixa llengua, o sense la prop, el DOM de sempre.
     Gauntlet 261030 (cicle 3, tc3-lang-ca-sobre-interficie-traduida) · No
     tot l'article: dins hi ha peces de la interfície (el botó del final,
     «Instal·la l'App»…), traduïdes amb t(). El lang va només on hi ha text de
     la pàgina: l'H1, la .page-intro, l'alt de la portada que ve de la pàgina
     (heroAlt), cada etiqueta que el declara (`lang` a l'objecte de l'etiqueta)
     i el cos que el demana (useLlenguaDelContingut: CosDeLaPagina). */
  llenguaDelContingut = null,
  /* Ordre del Mestre, 261004 (D-A) · `refTitol`: un ref a l'H1 perquè qui
     obri la pàgina hi porte el focus. Només amb ell l'H1 porta tabIndex -1. */
  refTitol,
  /* Gauntlet 261029 (cicle 1) · `seccioALaUrl={false}`: clicar una entrada de
     l'Índex hi porta però no escriu ?seccio= (el slug es fa del text de
     l'encapçalament: a les pàgines dels arxius locals de /multimedia, el nom
     d'un volum o d'una carpeta, que no pot anar a l'historial ni a cap enllaç).
     Sense la prop, el de sempre. */
  seccioALaUrl = true,
  /* Ordre del Mestre, 261004 (D-A) · `telemetria`: com es compta el
     Connectar de la barra (useAccions). { comptar: false } no el compta (les
     apps no hi entren). L'origen sempre és 'pagina'. Sense, el de sempre. */
  telemetria,
  /* Ordre del Mestre, 261004 (segona decisió: barra taronja universal) ·
     Tota pàgina porta la barra taronja, siga quin siga el `chrome` (també
     'system', 'page' i 'none') i encara que no tinga portada. Esta és l'única
     via d'excepció: senseBarraTaronja la lleva. Només s'hi pot posar per ordre
     explícita del Mestre, amb el motiu escrit al costat; hui no la passa cap
     pàgina (PageFrame.barraTaronja.test.jsx ho fixa). */
  senseBarraTaronja = false,
  /* Fase D (261020, tasca 2; pla 261020_1300) · `ambModeracio`: la barra
     taronja porta «Més opcions» (denunciar i bloquejar l'element o el
     perfil) darrere de la pastilla, si l'app té el proveïdor i el backend la
     capacitat (useAccions). Mai en edició (accionsInoperatives). Opt-in:
     sense la prop, el DOM de sempre. */
  ambModeracio = false,
  /* Norma del Mestre, 261004 (prompt 261004_1108, logotips) · `logoEntitat`:
     el logotip de l'entitat que signa la pàgina, { clar, fosc?, alt }, amb
     els src ja resolts (un sdp-media:// es resol abans, amb
     useResolvedAsset: PageFrame no el resol). Amb `fosc`, dues imatges (tema
     clar i fosc), el format ample de Sóc de Poble; sense, una sola per als
     dos temes (page-title-logo--entitat: fins a 600x600). */
  logoEntitat = null,
  /* Norma del Mestre, 261004 · L'única via d'excepció del logotip de
     l'entitat: senseLogo el lleva, i només amb `true` explícit. Només s'hi
     pot posar per ordre explícita del Mestre, amb el motiu escrit al costat;
     hui no la passa cap pàgina (PageFrame.logo.test.jsx ho fixa). No lleva la
     ranura de l'editor: el logotip que puja la persona és contingut. */
  senseLogo = false,
  /* Norma del Mestre, 261004 (prompt 261004_1108, línies 66-69 i T2) ·
     `avatarAutor`: l'avatar redó de qui signa quan és una persona o la IA,
     { src, alt, onCanvia? }. El passa qui sap que signa una persona o la IA
     (la fitxa pública, el detall d'un element), mai s'endevina de la ruta
     de la boina. El src pot ser un camí, una URL o un sdp-media://: PageFrame
     el resol (resolveAsset, o useResolvedAsset per a sdp-media://). Va
     després de les vies del logotip: amb logotip, cap avatar; senseLogo
     també el lleva. Amb onCanvia (la pàgina és de qui mira i la pot
     editar), l'avatar és un botó que obri el canvi d'imatge.
     Contracte-1 (pla 261008_1201, el retallador) · Claus opcionals noves:
     amb onCanvia i `etiquetaCanvia` (text), davall de l'avatar una píndola
     de text visible que fa el mateix que l'avatar; amb `onLleva` (funció) i
     una imatge pintada, una segona píndola que la lleva (`etiquetaLleva`,
     per defecte ETIQUETA_LLEVA_AVATAR). Sense eixes claus, el DOM de sempre.
     Correcció de la revisió (261008) · Si la referència no es pot pintar (la
     marca, una adreça insegura, un sdp-media:// que el port no resol), les
     píndoles es pinten soles, «lleva» inclosa: la persona la pot substituir
     o buidar.
     Línia I1 de l'Onada 4 (pla 261008_1201) · Dues claus opcionals més, que
     només compten si hi ha fila de píndoles (també la de les píndoles
     soles): `ajuda` (text no buit) pinta una línia .sdp-camp__ajuda davall
     de les píndoles, dins de la fila; `pujant` (només true) deixa les
     píndoles disabled i aria-busy mentre la imatge puja. Sense, el DOM de
     sempre. */
  avatarAutor = null,
  /* P0-110 / IDEA-241 · `abansIntro`: contingut visual opcional (com el visor
     interactiu del Mapa Fotogràfic a /page/publicar_mapa) que va al començament
     del contenidor de l'article, just entre el bloc blanc de l'H1 i l'H2
     taronja (.page-intro). Sense la prop, null i el DOM de sempre. */
  abansIntro = null,
  /* Esmena 2 del pla 261007_1645 (ordre del Mestre, 261007: «Esta lògica de
     llistar elements de la categoria per a l'avatar actiu ha d'estar
     disponible per tot el sistema») · `peuDePagina`: el que va al peu de la
     pàgina, DESPRÉS de l'article original i de la traducció, dins del
     contenidor que fa scroll (.sdp-universal-page-container), en un
     section.sdp-pagina-peu amb nom accessible (`etiquetaPeuDePagina`). Queda
     fora de l'article (containerRef): l'Índex, la traducció i el Lector no el
     recullen. No és el `peu` fix de MarcColumna. Arriba sol per {...props}
     d'UniversalPage i, a l'editor, per {...rest} d'UniversalEditorShell i de
     DocumentEditor (la clau d'adaptador del mateix nom). Sense la prop, el DOM
     de sempre. */
  peuDePagina = null,
  etiquetaPeuDePagina,
  /* Pla 261028_1526 (P1-58; Llibre Mestre, Fita 22) · `despresAutoria`: el
     que va just davall de la barra taronja (l'autoria) i damunt de la
     capçalera de l'H1, en un div.sdp-pagina-despres-autoria dins del
     contenidor que fa scroll. Com `peuDePagina`, queda fora de la capçalera
     (capcaleraRef) i de l'article (containerRef): l'Índex, la traducció i el
     Lector no el recullen. No depén de la barra ni de la capçalera. Hui el
     passa la closca de l'editor (UniversalEditorShell) amb
     posicioEdicioAvancada 'despres-autoria', el valor per defecte des d'AH-03
     (ordre del Mestre, 261104 17:05): l'«Edició avançada» del Bloc de Notes i
     la de la fitxa del Perfil, just davall de la barra taronja i damunt de
     l'H1. 'cos' (dins de l'article, damunt de les eines) només és una opció
     explícita (G3-g2-matriu-08). UniversalPage el pren només de les seues
     props, mai del config. Sense la prop, el DOM de sempre. */
  despresAutoria = null,
  /* Decisió del Mestre (261008, drets d'autor dins de l'editor) ·
     `onCanviaCopyright`: només el passa l'editor (DocumentEditor, quan la
     persona pot triar els drets). Si és una funció, el text del copyright de
     la capçalera és un botó que obri el selector de drets, sense eixir de
     l'editor. Sense la prop (lectura, connexions, l'estat buit), l'enllaç de
     sempre a la pàgina «Drets d'autor». */
  onCanviaCopyright,
  /* IDEA-255 (Onada R23) + IDEA-268 (Onada R27) · `veuLectura` i `fontSo`: en
     totes les pàgines de lectura amb prosa real (o amb una `fontSo` explícita
     com futura Ràdio de Poble), excloent mode edició, `chrome="none"` i
     `veuLectura={false}`, pinta el botó sota l'entradilla (.page-intro) i obri
     el Reproductor Universal de So (`BarraReproductorVeu`) centrat sobre el
     panell de lectura tant en mòbil com en escriptori. */
  veuLectura = true,
  fontSo = null,
  showEdit = false,
  onEdit = null,
  editLabel = null,
  children,
  className = '',
  LinkComponent = 'a' // To decouple from React Router's Link
}) {
  const [isTocOpen, setIsTocOpen] = useState(false);
  /* Estable: els escoltadors de tecla, toc i focus de l'Índex depenen
     d'onClose i no s'han de tornar a subscriure a cada pintada. */
  const tancaIndex = useCallback(() => setIsTocOpen(false), []);
  const containerRef = useRef(null);
  /* v1.2.17 · Abans del primer pintat, el full del mode de taulell a l'arrel de la pàgina (idempotent). */
  useLayoutEffect(() => {
    if (chrome === 'feed' && typeof adoptaEstilsChrome === 'function' && containerRef.current) adoptaEstilsChrome(containerRef.current);
  });
  const traduccioRef = useRef(null);
  /* §5 (261026_2126) · La capçalera, perquè l'Índex hi trobe l'H1. */
  const capcaleraRef = useRef(null);
  const botoVeuLecturaRef = useRef(null);
  const tocIdPrefix = `toc-${useId().replace(/:/g, '')}`;
  const modeHumaPur = esModeHumaPur(useNivellIaia());
  /* v1.2.17 · Gauntlet R1 (L3-01) · El mode de taulell (chrome 'feed') conserva el botó d'escoltar la pàgina: IDEA-305
     només hi lleva el tercer logotip i l'entradeta, i retirar la veu dels taulells és una decisió del Mestre.
     v1.2.23 · IDEA-334 · En Experiència 100 % humana (nivell d'IA 0) s'oculta el botó «Escolta la IAIA» i es tanca el reproductor. */
  const enEdicioVeu = Boolean(onCanviaCopyright) || Boolean(accionsInoperatives) || chrome === 'none' || veuLectura === false || modeHumaPur;
  const [teLecturaVeu, setTeLecturaVeu] = useState(false);
  const [reproductorVeuObert, setReproductorVeuObert] = useState(false);
  const [estatVeu, setEstatVeu] = useState({ oberta: false, parlant: false });
  /* IDEA-268 · Qui ha obert el reproductor des de dins de l'article (p. ex.
     «Tria esta veu») i si la lectura ha de seguir el bloc amb el scroll. */
  const invocadorVeuRef = useRef(null);
  const [seguixLecturaVeu, setSeguixLecturaVeu] = useState(true);

  /* Traductor de Poble (ordre del Mestre, 260930 · via B) · L'estat de la
     traducció d'esta pàgina. La font és sempre l'article original
     (containerRef), que no es desmunta mai. A l'editor (T36) no hi ha
     traducció: substituiria el cos que s'està escrivint. */
  const traduccio = useTraduccioPagina(ambTraduccio ? { titol: title, cosRef: containerRef } : {});
  /* D-A · Sense traducció el hook es munta (l'ordre dels hooks no canvia mai)
     però no rep ni títol ni cos, i ningú no li demana res: inert. */
  const ambTraductor = ambTraduccio && !accionsInoperatives;
  const traduida = ambTraductor && traduccio.llengua ? traduccio : null;
  /* TC3.3 · El lang d'un text de la pàgina, només si la interfície és en una
     altra llengua (useTraduccioPagina · llenguaInterficie, la del text de
     l'app). Cicle 3 · El mateix criteri per al contingut i per a cada
     etiqueta que declara la seua llengua. */
  const langSiDiferent = (llengua) => (typeof llengua === 'string' && llengua
    && typeof traduccio.llenguaInterficie === 'string' && traduccio.llenguaInterficie
    && traduccio.llenguaInterficie !== llengua ? llengua : undefined);
  const langDelContingut = langSiDiferent(llenguaDelContingut);
  /* Gauntlet 261030 (cicle 2, traduir-veure-original-focus-a-body) · «Veure
     l'original» viu dins de l'avís, que desapareix en tornar a l'original:
     el focus quedava a <body>. Abans de desmuntar-lo, el focus va al botó
     Traduir de la barra blava, com fa el camí del menú (useMenuEmergent). */
  const { original: tornaATraduccioOriginal } = traduccio;
  const { showToast } = useToast();
  const tAvis = useTraductorOpcional();
  /* T7 · P1-22 (261101) · Traduir es diu en la llengua de la interfície
     (BarraBlava · TEXTOS_BARRA): el botó es busca pel nom traduït, comparat
     com a text (cap selector amb el nom dins de cometes). */
  const tornaAlOriginal = useCallback(() => {
    const pagina = containerRef.current?.closest?.('.sdp-universal-page-container');
    const nomTraduir = tradueix(tAvis, TEXTOS_BARRA.traduir);
    [...(pagina?.querySelectorAll('.bar-blue button[aria-label]') ?? [])]
      .find((boto) => boto.getAttribute('aria-label') === nomTraduir)?.focus({ preventScroll: true });
    tornaATraduccioOriginal?.();
  }, [tAvis, tornaATraduccioOriginal]);
  const senseTraduccio = useCallback(() => showToast(tradueix(tAvis, PARELL_SENSE_TRADUCCIO)), [showToast, tAvis]);

  const {
    handleConnect,
    handleTranslate,
    handleComment,
    handleShare,
    traduirVisible,
    comentarVisible,
    compartirVisible,
    connectarVisible,
    comentarXat,
    comentarPrivatAmb,
    menuTraduir,
    moderacio
  } = useAccions({
    title,
    objecte: accionsInoperatives ? undefined : objecte,
    onConnect,
    onTranslate: ambTraduccio ? onTranslate : (onTranslate || senseTraduccio),
    onComment,
    onShare,
    showConnect,
    showComment,
    showShare,
    hasFooter: true, // Assuming full chrome provides a footer-like context for these
    // el Connectar de la barra es compta ací, i només ací (D-A: {comptar:false} no el compta)
    telemetria: { ...telemetria, origen: 'pagina' },
    traduccio: ambTraductor ? traduccio : undefined,
    ambModeracio: !accionsInoperatives && ambModeracio === true
  });

  const handleIndex = onIndex || (() => setIsTocOpen(true));

  /* T7 (P9) · La secció a la URL (?seccio=). Clicar una entrada de l'Índex
     l'escriu amb replace (no omple l'historial i conserva l'estat de
     l'entrada, com el preloadedItem del detall); en carregar amb una secció,
     la pàgina hi fa scroll. La que acaba d'escriure l'Índex no torna a fer
     scroll: el clic ja l'ha portada (seccioConsumida). */
  const router = useRouterOpcional();
  const rutaActualVeu = router?.currentPath || '';

  useEffect(() => {
    setReproductorVeuObert(false);
    setEstatVeu({ oberta: false, parlant: false });
  }, [rutaActualVeu, enEdicioVeu]);

  useLayoutEffect(() => {
    const cosNode = containerRef.current;
    if (!cosNode || enEdicioVeu) {
      setTeLecturaVeu(false);
      return undefined;
    }
    const comprova = () => {
      const disponible = Boolean(fontSo) || teProsaDeLectura(cosNode, { enEdicio: enEdicioVeu });
      setTeLecturaVeu((abans) => (abans === disponible ? abans : disponible));
    };
    comprova();
    if (typeof MutationObserver !== 'function') return undefined;
    const obs = new MutationObserver(comprova);
    obs.observe(cosNode, { childList: true, subtree: true });
    return () => obs.disconnect();
  }, [enEdicioVeu, children, title, fontSo]);

  /* IDEA-268 · Precarrega el tros del reproductor quan la pàgina té lectura o
     font sonora disponible perquè en tocar el botó en mòbil s'òbriga a l'instant. */
  useEffect(() => {
    if (!teLecturaVeu || enEdicioVeu) return;
    import('./veu/BarraReproductorVeu.jsx').catch(() => {});
  }, [teLecturaVeu, enEdicioVeu]);

  /* `obriReproductor({ invocador, seguixLectura })` des del context: el focus
     torna a `invocador` en tancar i, amb `seguixLectura: false`, l'avanç de
     bloc no s'emporta la persona lluny d'on és. Sense opcions (o amb un
     esdeveniment com a argument), es comporta com el botó de dalt. */
  const obriReproductorVeu = useCallback((opcions) => {
    const valides = opcions && typeof opcions === 'object' && !('nativeEvent' in opcions) ? opcions : {};
    const invocador = valides.invocador;
    invocadorVeuRef.current = invocador && typeof invocador.focus === 'function' ? invocador : null;
    setSeguixLecturaVeu(valides.seguixLectura !== false);
    setReproductorVeuObert(true);
  }, []);

  const tancaReproductorVeu = useCallback(() => {
    setReproductorVeuObert(false);
    setEstatVeu({ oberta: false, parlant: false });
    invocadorVeuRef.current = null;
  }, []);

  /* Onada R28 · veu-editorial-05 · Tancar amb el botó de dalt passa pel mateix camí que l'aspa de
     la barra (tancaReproductorVeu): la barra es desmunta sense avisar onCanviEstat, i l'estat
     «parlant» d'abans no es pot quedar ni al botó ni al context. */
  const premBotoVeuLectura = useCallback(() => {
    if (reproductorVeuObert) {
      tancaReproductorVeu();
      return;
    }
    invocadorVeuRef.current = null;
    setSeguixLecturaVeu(true);
    setReproductorVeuObert(true);
  }, [reproductorVeuObert, tancaReproductorVeu]);

  /* Onada R28 · veu-editorial-05 · «Parlant» només mentre la barra és oberta i pintada: cap
     estat caducat d'una barra ja desmuntada arriba al botó ni als fills. */
  const veuParlant = reproductorVeuObert && teLecturaVeu && Boolean(estatVeu.parlant);
  const classeBotoVeu = veuParlant ? 'sdp-boto sdp-boto--primari sdp-boto-veu-iaia' : 'sdp-boto sdp-boto--secundari sdp-boto-veu-iaia';

  const valorContextVeu = useMemo(() => {
    if (enEdicioVeu) return false;
    return {
      activa: true,
      reproductorObert: reproductorVeuObert,
      parlant: veuParlant,
      obriReproductor: obriReproductorVeu,
      tancaReproductor: tancaReproductorVeu,
      alternaReproductor: premBotoVeuLectura,
    };
  }, [enEdicioVeu, reproductorVeuObert, veuParlant, obriReproductorVeu, tancaReproductorVeu, premBotoVeuLectura]);

  const etiquetaVeuTraduida = String(tradueix(tAvis, PARELL_ESCOLTA_VEU));
  const etiquetaEscoltaVeu = etiquetaVeuTraduida.replace(RE_EMOJI_INICIAL_VEU, '') || etiquetaVeuTraduida;
  const idiomaVeuLectura = traduida?.lang || llenguaDelContingut || traduccio?.llenguaInterficie || 'ca';
  /* Fase D (tasca 3.2) · ?seccio= mana; si no n'hi ha, el fragment del document
     (/legal#esborra-compte, l'adreça de la Play Console) també hi porta. */
  const seccioUrl = llegixSeccio(router?.searchParams) ?? seccioDelFragment(fragmentDelDocument(router));

  const escriuSeccioUrl = useCallback((slug) => {
    seccioConsumida = slug;
    if (!router || typeof router.navigate !== 'function' || typeof router.currentPath !== 'string') return;
    const abans = router.searchParams instanceof URLSearchParams ? router.searchParams : new URLSearchParams();
    const despres = escriuSeccio(abans, slug);
    if (despres.toString() === abans.toString()) return;
    const estat = router.memoria ? (router.estat ?? null) : (window.history?.state ?? null);
    router.navigate(rutaAmbConsulta(router.currentPath, despres), { replace: true, state: estat });
  }, [router]);

  useEffect(() => {
    if (!seccioUrl) {
      seccioConsumida = null;
      return undefined;
    }
    if (seccioUrl === seccioConsumida) return undefined;
    const container = containerRef.current;
    if (!container || typeof MutationObserver !== 'function') return undefined;
    const selector = selectorIndex(nivellMaxIndex);
    let observador = null;
    let termini = null;
    let fotograma = null;
    let paraLaVigilancia = null;
    const deixaDeVigilar = () => {
      paraLaVigilancia?.();
      paraLaVigilancia = null;
    };
    /* Correcció final (ordre del Mestre, 261004) · El salt es feia una sola
       vegada. Si després el contingut de dalt canvia d'alçada (les dades de la
       Consola, una imatge sense mides a Safari 16), la secció se n'anava
       davall de la barra taronja. Fins a ESPERA_SECCIO_MS després del salt,
       cada canvi del cos (MutationObserver) o de mida de l'article o de la
       pàgina (ResizeObserver) comprova si la secció continua on la deixa
       desplacaASeccio i, si no, hi torna. El primer gest de la persona (roda,
       toc, clic o tecla) ho para: qui ja llig no s'arrossega. Els gestos
       s'escolten a l'arrel del cos: el document o, encastat, l'arrel ombra. */
    const vigilaElSalt = (element) => {
      deixaDeVigilar();
      const arrel = container.getRootNode();
      const pagina = container.closest('.sdp-universal-page-container') || container.parentElement;
      const reajusta = () => {
        if (!element.isConnected) deixaDeVigilar();
        else if (seccioFora(element)) desplacaASeccio(element, { block: 'start' });
      };
      const mutacions = new MutationObserver(reajusta);
      mutacions.observe(container, { childList: true, subtree: true, characterData: true });
      const mides = typeof ResizeObserver === 'function' ? new ResizeObserver(reajusta) : null;
      for (const node of [container, pagina]) if (node) mides?.observe(node);
      const opcions = { capture: true, passive: true };
      for (const gest of GESTOS_DE_LA_PERSONA) arrel.addEventListener(gest, deixaDeVigilar, opcions);
      const fi = setTimeout(deixaDeVigilar, ESPERA_SECCIO_MS);
      paraLaVigilancia = () => {
        mutacions.disconnect();
        mides?.disconnect();
        for (const gest of GESTOS_DE_LA_PERSONA) arrel.removeEventListener(gest, deixaDeVigilar, opcions);
        clearTimeout(fi);
      };
    };
    /* Correcció T3 · El scroll es fa en el fotograma següent. Un enllaç intern
       clicat amb el router en memòria o amb base (l'interceptor d'App.jsx,
       preparaRecolocacio) torna el desplaçador a dalt en el fotograma següent
       al clic; el que demana este efecte va a la cua després i guanya. La
       secció només es dona per consumida quan s'hi ha fet scroll: un efecte
       que es desfà abans (StrictMode, un remuntatge) no se la menja. */
    const salta = (element) => {
      const fes = () => {
        fotograma = null;
        if (!element.isConnected) return;
        seccioConsumida = seccioUrl;
        // Ordre del Mestre, 261004 (integració final) · només el desplaçador de l'app (desplacaASeccio).
        desplacaASeccio(element, { block: 'start' });
        vigilaElSalt(element);
      };
      if (typeof requestAnimationFrame === 'function') fotograma = requestAnimationFrame(fes);
      else fes();
    };
    const busca = () => {
      const trobat = encapcalamentsIndex(container, selector).find(({ element, slug }) => slug === seccioUrl || ancoraDe(element) === seccioUrl);
      if (!trobat) return false;
      salta(trobat.element);
      return true;
    };
    const deixaDEsperar = () => {
      observador?.disconnect();
      clearTimeout(termini);
    };
    const para = () => {
      deixaDEsperar();
      deixaDeVigilar();
      if (fotograma !== null && typeof cancelAnimationFrame === 'function') cancelAnimationFrame(fotograma);
      fotograma = null;
    };
    if (busca()) return para;
    // El cos encara no hi és (un editor que carrega): s'espera, amb un límit.
    observador = new MutationObserver(() => {
      if (busca()) deixaDEsperar();
    });
    observador.observe(container, { childList: true, subtree: true, characterData: true });
    termini = setTimeout(deixaDEsperar, ESPERA_SECCIO_MS);
    return para;
  }, [seccioUrl, nivellMaxIndex]);

  /* T6 · Signa per defecte qui no porta nom ni ací ni a topBarData (abans,
     el valor per defecte del paràmetre: el mateix nom, ara amb ruta). */
  const nomDeLaBarra = topBarData.authorName ?? authorName;
  const signaPerDefecte = nomDeLaBarra === undefined;
  const barAuthorName = signaPerDefecte ? DEFAULT_AUTHOR.name : nomDeLaBarra;
  const barAuthorLocation = topBarData.authorLocation ?? authorLocation;
  // La barra taronja resol i valida l'avatar i la ruta de l'autoria (BarraTaronja).
  const barAuthorAvatar = topBarData.authorAvatar ?? authorAvatar;
  const barAuthorHref = topBarData.authorHref ?? authorHref ?? (signaPerDefecte ? DEFAULT_AUTHOR.href : null);
  const barTime = topBarData.time ?? time;
  const barDate = topBarData.date ?? date;
  const barDateTime = topBarData.dateTime ?? dateTime;
  const barHeroImage = topBarData.heroImage ?? heroImage;
  const barHeroAlt = topBarData.heroAlt ?? heroAlt;
  // El parell és una unitat lligada a la imatge: una portada nova no
  // hereta la proporció de la que topBarData ha substituït.
  const dimensionsHero = topBarData.heroWidth !== undefined || topBarData.heroHeight !== undefined
    ? [topBarData.heroWidth, topBarData.heroHeight] : (barHeroImage === heroImage ? [heroWidth, heroHeight] : null);
  const midaHero = dimensionsHero?.every((valor) => Number.isFinite(valor) && valor > 0)
    ? { width: dimensionsHero[0], height: dimensionsHero[1] } : null;
  const prioritatHero = (topBarData.heroFetchPriority ?? heroFetchPriority) === 'high' ? 'high' : undefined;
  /* Directiva del Mestre (261024, àudio 22:47) · La capçalera ja no és sempre
     quadrada: pot ser vertical (4:5, 3:4, 9:16). A tota l'amplada, una
     vertical faria la portada més alta que la pantalla: la classe
     hero-image--vertical la centra i la limita en alçada (layout.css). Si la
     pàgina ja en diu la mida (midaHero), es decidix d'ella; si no, en carregar
     la imatge (naturalWidth/naturalHeight), lligat al seu src: una portada
     nova torna a començar. Les quadrades i les apaïsades no canvien (Llei
     del Píxel). Només la portada de lectura (ImatgeDePortada), no la ranura
     heroComponent de l'editor. */
  const [portadaCarregada, setPortadaCarregada] = useState(null);
  const heroVertical = midaHero
    ? midaHero.height > midaHero.width
    : Boolean(portadaCarregada && portadaCarregada.src === barHeroImage && portadaCarregada.vertical);
  /* P0-80 · Amb el marc (#sdp-crop=), la forma que es veu és la del marc, no la de la foto sencera. */
  const onCarregaPortada = (ev) => {
    const { naturalWidth: amplada, naturalHeight: alcada } = ev.currentTarget;
    if (amplada > 0 && alcada > 0) setPortadaCarregada({ src: barHeroImage, vertical: proporcioVisible(barHeroImage, amplada, alcada) < 1 });
  };

  const resolvedChrome = PAGE_CHROME_MODES.has(chrome) ? chrome : 'page';
  const isFeedChrome = resolvedChrome === 'feed';
  const showBlueBar = resolvedChrome === 'full' || resolvedChrome === 'context' || resolvedChrome === 'system' || isFeedChrome;
  /* Ordre del Mestre, 261004 · La barra taronja ja no depén del `chrome`:
     abans només la portaven 'full' i 'context', i les pàgines de sistema (la
     Consola, el Mur, el Control…) en quedaven sense. Signa qui passa la pàgina
     o, si ningú no en passa cap, DEFAULT_AUTHOR (logo, nom i poble de Sóc de
     Poble) enllaçat al seu perfil (Onada 8). La pastilla de data és la que du la pàgina:
     ací no se n'inventa cap (ni la d'ara ni guionets; skill sdp-pedra-seca
     §10 i barraTaronjaData.contracte.test.jsx). Només un `true` explícit
     la lleva: un text o un 1 no l'apaguen, i la config del ContentProvider
     tampoc, perquè UniversalPage hi torna a escriure la prop de la pàgina
     damunt de la config (PageFrame.barraTaronja.test.jsx). */
  const showOrangeBar = senseBarraTaronja !== true;
  /* Sense barra blava ('page' i 'none') la taronja no té res damunt: el
     modificador la deixa enganxar-se a dalt de tot (modules.css) en lloc de
     deixar el forat de la blava que no hi és. Amb la blava, cap classe nova. */
  const senseBlava = showOrangeBar && !showBlueBar ? 'sdp-universal-page-container--sense-blava' : '';
  const classeFeed = isFeedChrome ? 'sdp-universal-page-container--feed' : '';
  const showPageHeader = resolvedChrome !== 'none';
  const pageLabels = Array.isArray(labels) ? labels.filter(Boolean) : [];
  // L'H1 i l'H2 no porten punt final (poliment editorial 260925). Només es
  // toca el text: un node de React passa tal qual.
  const titol = llevaPuntFinal(title);
  const subtitol = llevaPuntFinal(subtitle);
  const leadEfectiu = isFeedChrome ? null : lead;
  /* Norma del Mestre, 261004 (prompt 261004_1108, logotips) · Tota pàgina
     creada per una entitat, també les de sistema, porta dalt de l'H1 el
     logotip de l'entitat, gran (fins a 600px) i responsiu. Qui decidix és qui
     signa, no un interruptor. Per ordre de prioritat:
       a) la ranura de l'editor (topBarData.logoComponent), com sempre;
       b) senseLogo === true: cap logotip. L'única excepció, per ordre
          explícita del Mestre (una cadena o un 1 no l'activen);
       c) logoEntitat: el logotip de l'entitat que signa;
       d) signa Sóc de Poble: la ruta de la boina és la del projecte
          (esRutaDelProjecte: DEFAULT_AUTHOR.href, '/empresa/socdepoble'
          des de l'Onada 8, o la vella '/projecte'), que rutaDAutoria només
          dona per identificador, mai pel nom. El seu logotip rectangular,
          amb el marcatge de sempre. Onada 8 (261009, revisió) · També el
          guanya una pàgina que ja signava amb rutaDePerfil del pilot, com la
          caiguda d'una connexió al seu perfil (ConnexioDetall.test.jsx):
          pendent de confirmar per MarIA;
       e) compatibilitat: showLogos === true continua pintant el de Sóc de
          Poble, de manera que cap pàgina no el perd hui (Llei del Píxel);
       f) avatarAutor: una persona o la IA no porten logotip, porten el seu
          avatar redó (ordre del Mestre, 261004, prompt 261004_1108 T2);
       g) altrament, res: una font de fora no en porta.
       v1.2.17 (R32.26 · IDEA-305) + v1.2.25 (IDEA-352, ordre del Mestre 261124) · En mode de taulell
       (chrome 'feed'), showLogos={true} explícit pinta el logotip de Sóc de Poble igual que a Pobles
       (Mur, Mercat i Calendari); sense showLogos={true}, es manté el taulell compacte sense 3r logotip.
     Derogat per l'ordre del Mestre, 261004: showLogos ja no decidix sol, i
     showLogos={false} no lleva el logotip a una pàgina que signa Sóc de
     Poble. El logotip, o l'avatar, compta per a fer aparéixer el bloc del
     títol. */
  const logoDeLaRanura = topBarData?.logoComponent || null;
  const logoAutomatic = senseLogo === true || (isFeedChrome && showLogos !== true) ? null
    : (logoDescrit(logoEntitat) ?? (esRutaDelProjecte(barAuthorHref) || showLogos === true ? DEFAULT_AUTHOR.logo : null));
  const avatarDeCapcalera = logoDeLaRanura || logoAutomatic || senseLogo === true ? null : avatarDescrit(avatarAutor, tAvis);
  /* Correcció de la revisió (261008, CONTRACTE-1) · Una referència que no es
     pot pintar, amb les claus per a canviar-la: les píndoles soles. */
  const accionsSenseAvatar = logoDeLaRanura || logoAutomatic || senseLogo === true || avatarDeCapcalera ? null : accionsDAvatarNoPintable(avatarAutor, tAvis);
  const ambLogo = Boolean(logoDeLaRanura || logoAutomatic || avatarDeCapcalera || accionsSenseAvatar);
  const activeBadge = squareBadge || (price ? { type: 'price', value: price } : null) || calendarBadge;
  /* P0-27 / IDEA-102 (R7) · El quadrat ja no penja de la capçalera: va en una fila
     pròpia davall de l'entradilla (filaInsignia), de manera que la capçalera no
     porta classes d'aside ni compta com a contingut. translate="no": ni el
     traductor ni l'Índex llegeixen el dia o el preu. */
  const classesTitol = 'page-title';
  const hasHeader = Boolean(showPageHeader && (ambLogo || titol || pageLabels.length || copyright || classificacio || accioPrincipal));
  const filaInsignia = quadreInsignia ? (
    <div className="sdp-pagina-insignia" translate="no">
      {quadreInsignia}
    </div>
  ) : activeBadge ? (
    <div className={activeBadge.type === 'price' || (!squareBadge && price) ? 'sdp-pagina-insignia sdp-pagina-insignia--preu' : 'sdp-pagina-insignia'} translate="no">
      <SquareBadge badge={activeBadge} />
    </div>
  ) : null;

  return (
    <>
      {/* Onada R28 · veu-editorial-04 · Amb la barra de veu oberta, el contenidor reserva al final
          l'alçada de la barra (diferit-barra-veu.css): el final de la pàgina es pot desplaçar a la
          vista per damunt d'ella, faça scroll el visor o el contenidor mateix. Tancada, el DOM és el de sempre. */}
      <div
        className={['sdp-universal-page-container', `sdp-universal-page-container--${layout}`, senseBlava, classeFeed, className].filter(Boolean).join(' ')}
        data-sdp-veu-reserva={reproductorVeuObert && teLecturaVeu ? 'true' : undefined}
      >
      {/* T51 · Les dues barres de color són components propis (barres/): el
          catàleg pinta les de veres. PageFrame hi posa useAccions i les dades. */}
      {showBlueBar && (
        <BarraBlava
          onBack={onBack}
          onForward={onForward}
          onIndex={handleIndex}
          /* Ordre del Mestre, 261004 (integració final) · obert, el botó
             apunta al diàleg de l'Índex propi (aria-controls); tancat, o amb
             un onIndex de fora, a cap: cap id penjat a un element que no hi
             és, i el DOM tancat és el de sempre. */
          indexControla={!onIndex && isTocOpen ? idDeLIndex(tocIdPrefix) : undefined}
          traduirVisible={traduirVisible}
          comentarVisible={comentarVisible}
          compartirVisible={compartirVisible}
          connectarVisible={connectarVisible}
          editarVisible={!accionsInoperatives && Boolean(showEdit && typeof onEdit === 'function')}
          onTranslate={handleTranslate}
          onComment={handleComment}
          onShare={handleShare}
          onConnect={handleConnect}
          onEdit={onEdit}
          connectLabel={connectLabel ?? tradueix(tAvis, PARELL_CONNECTAR)}
          editLabel={editLabel}
          /* T63.2 · Inoperatiu (l'editor, T36) no porta enlloc: el nom no en promet cap xat. */
          comentarXat={accionsInoperatives ? null : comentarXat}
          comentarPrivatAmb={comentarPrivatAmb}
          accionsInoperatives={accionsInoperatives}
          onClickInoperatiu={onClickInoperatiu}
          {...(traduirInoperatiu === true ? { traduirInoperatiu: true } : null)}
          menuTraduir={menuTraduir}
        />
      )}
      {showBlueBar && avisAccions}

      {topBarData?.heroComponent ? (
        <div className={`hero-image ${topBarData.isEmptyHero ? 'hero-image--buit' : ''}`.trim()}>
          {topBarData.heroComponent}
        </div>
      ) : barHeroImage ? (
        <div className={heroVertical ? (portadaSencera === true ? 'hero-image hero-image--vertical hero-image--sencera' : 'hero-image hero-image--vertical') : 'hero-image'}>
          {/* Cicle 3 (tc3-lang-ca-sobre-interficie-traduida) · L'alt que ve de
              la pàgina (heroAlt, no el de topBarData) és text de la pàgina. */}
          <ImatgeDePortada alt={barHeroAlt} src={barHeroImage} width={midaHero?.width} height={midaHero?.height} fetchpriority={prioritatHero}
            lang={barHeroAlt && topBarData.heroAlt == null ? langDelContingut : undefined}
            onLoad={onCarregaPortada}
            onClick={typeof topBarData?.onHeroClick === 'function' ? topBarData.onHeroClick : undefined} />
        </div>
      ) : null}

      {/* T51 · Espai central: topBarData.emoticona (camp cru del document) i,
          en edició, topBarData.onObriEmoticona (obri el diàleg d'emoticona). */}
      {showOrangeBar && (
        <BarraTaronja
          authorName={barAuthorName}
          authorLocation={barAuthorLocation}
          authorAvatar={barAuthorAvatar}
          authorHref={barAuthorHref}
          LinkComponent={LinkComponent}
          {...(Array.isArray(topBarData?.publicadorsRegistrats)
            ? { publicadorsRegistrats: topBarData.publicadorsRegistrats }
            : null)}
          emoticona={topBarData?.emoticona}
          onObriEmoticona={topBarData?.onObriEmoticona ?? null}
          barActions={topBarData?.barActions}
          time={barTime}
          date={barDate}
          dateTime={barDateTime}
          onDateTime={onDateTime}
          etiquetaData={dateTimeLabel}
          /* Fase D (261020, tasca 2) · El ⋮ «Més opcions» (Moderacio.jsx),
             amb el títol de la pàgina al nom accessible. */
          accioModeracio={moderacio ? (
            <BotoModeracio titol={typeof title === 'string' ? title : ''} nomAutor={moderacio.objectiu.autor?.nom}
              tipusObjectiu={moderacio.objectiu.tipus} potBloquejar={moderacio.potBloquejar} onTria={moderacio.onTria} />
          ) : null}
        />
      )}

      {/* P1-58 · Sempre en esta posició: la capçalera i l'article no canvien
          de lloc quan apareix, i el cos que s'escriu (TipTap) no es remunta. */}
      {despresAutoria ? <div className="sdp-pagina-despres-autoria">{despresAutoria}</div> : null}

      {hasHeader && (
        <header className={classesTitol} ref={capcaleraRef}>
          {accioPrincipal && accioPrincipalDalt ? <div className="page-title-accio page-title-accio--dalt">{accioPrincipal}</div> : null}
          {/* Onada R30 · T3-VOC · La ranura del logotip es diu amb data-sdp-ranura: la
              classe page-title-logo-personalitzat no tenia cap estil (classe forastera);
              hi apunten DESTINS_FOCUS (UniversalEditorShell) i DESTI_FOCUS_RANURA (Perfil). */}
          {logoDeLaRanura ? (
            <div data-sdp-ranura="logotip-personalitzat">
              {logoDeLaRanura}
            </div>
          ) : logoAutomatic ? (
            <LogoDeCapcalera {...logoAutomatic} onClick={typeof topBarData?.onLogoClick === 'function' ? topBarData.onLogoClick : undefined} />
          ) : avatarDeCapcalera ? (
            <AvatarDeCapcalera {...avatarDeCapcalera} />
          ) : accionsSenseAvatar}
          {titol && (
            <h1 lang={traduida?.titol ? traduida.lang : langDelContingut} ref={refTitol} tabIndex={refTitol ? -1 : undefined}>
              {traduida?.titol ? llevaPuntFinal(traduida.titol) : titol}
              {price && <span className="sp-card-price sp-card-price--en-linia">{price}</span>}
            </h1>
          )}
          {classificacio ? (
            <div className="page-title-classificacio">{classificacio}</div>
          ) : pageLabels.length > 0 && (
            <ul className="sp-card-labels page-title-labels" aria-label={tradueix(tAvis, ['common.categories', 'Categories'])}>
              {pageLabels.map((label, index) => {
                const text = typeof label === 'string' ? label : label.text;
                const className = typeof label === 'string' ? 'sdp-badge-tag' : label.className || 'sdp-badge-tag';
                const href = label?.onClick ? null : rutaDePindola(label);
                const safeHref = href && isSafeUrl(href) ? href : null;
                /* D-C (ordre del Mestre, 261004) · `sp-card-label--amb-accio`
                   marca l'etiqueta que porta botó: la CSS hi deixa de
                   preguntar amb :has() (fora de la Baseline 2022).
                   Cicle 3 (tc3-lang-ca-sobre-interficie-traduida) · Una
                   etiqueta que declara la seua llengua (`lang`, les de
                   PAGE_COPY a TextSection) la porta quan la interfície és en
                   una altra; les traduïdes amb t() no en declaren cap. */
                return (
                  <li key={`${text}-${index}`} lang={typeof label === 'string' ? undefined : langSiDiferent(label.lang)}
                    className={['sp-card-label', className, label.onClick && 'sp-card-label--amb-accio'].filter(Boolean).join(' ')}>
                    {label.onClick ? (
                      <button type="button" className="sp-card-label__action" onClick={label.onClick}>
                        {text}
                      </button>
                    ) : safeHref ? (
                      safeHref.startsWith('http') ? (
                        <a href={safeHref} target="_blank" rel={relEnllacExtern(label)} className="sp-card-label">{text}</a>
                      ) : LinkComponent === 'a' ? (
                        <a href={safeHref} className="sp-card-label">{text}</a>
                      ) : (
                        <LinkComponent to={safeHref} className="sp-card-label">{text}</LinkComponent>
                      )
                    ) : (
                      text
                    )}
                  </li>
                );
              })}
            </ul>
          )}
          {accioPrincipal && !accioPrincipalDalt ? <div className="page-title-accio">{accioPrincipal}</div> : null}
          {Array.isArray(territori)
            ? (territori.length > 0 ? <BlocTerritoriTargeta elements={territori} idioma={traduccio?.llenguaInterficie || 'ca'} /> : null)
            : territori}
          {/* Ordre del Mestre (261007) · En LECTURA el copyright, siga quin
              siga el text, és SEMPRE un enllaç a la pàgina «Drets d'autor»
              (RUTA_DRETS_AUTOR), amb el LinkComponent de les etiquetes: el
              router de l'app (UniversalPage hi passa Link) o, sense, un <a>
              que l'interceptor d'App.jsx passa al router. El paràgraf es
              queda; l'enllaç va dins (.sp-card-copyright__enllac,
              components.css).
              Decisió del Mestre (261008) · En EDICIÓ (onCanviaCopyright), el
              mateix text dins del mateix paràgraf és un botó que obri el
              selector de drets: l'enllaç treia la persona de l'editor. La
              classe és la de l'enllaç (es veu igual) i el nom accessible
              comença pel text visible. data-sdp-drets és el destí estable del
              focus (UniversalEditorShell, DESTINS_FOCUS). */}
          {copyright && (
            <p className="sp-card-copyright page-title-copyright">
              {typeof onCanviaCopyright === 'function' ? (
                <button type="button" className="sp-card-copyright__enllac" data-sdp-drets=""
                  aria-label={nomDelBotoDeDrets(copyright, tAvis)} onClick={onCanviaCopyright}>{copyright}</button>
              ) : LinkComponent === 'a' ? (
                <a href={RUTA_DRETS_AUTOR} className="sp-card-copyright__enllac">{copyright}</a>
              ) : (
                <LinkComponent to={RUTA_DRETS_AUTOR} className="sp-card-copyright__enllac">{copyright}</LinkComponent>
              )}
            </p>
          )}
        </header>
      )}

      {/* Traductor de Poble · L'avís, entre el títol i el cos: «Traduint…» o
          «Traduït automàticament del valencià · Veure l'original». Sense
          traducció no es pinta res (Llei del Píxel). */}
      {ambTraductor ? (
        <AvisTraduccio llengua={traduccio.llengua} carregant={traduccio.carregant} onOriginal={tornaAlOriginal} />
      ) : null}

      {/* L'original no es desmunta mai: amb una traducció a la vista s'amaga
          (hidden) i conserva el seu estat; la traducció és un article germà
          amb el seu lang. Sense traducció, el DOM és el de sempre. */}
      {/* Cicle 3 (tc3-lang-ca-sobre-interficie-traduida) · L'article no
          porta lang: la .page-intro sí, i els fills que són text de la pàgina
          el demanen (useLlenguaDelContingut). La resta de fills (la
          interfície, traduïda) hereten el de la interfície. El proveïdor no
          pinta cap node i sempre és ací: el cos que s'escriu no es remunta. */}
      <article className="content-wrapper" ref={containerRef} hidden={traduida ? true : undefined}>
        {abansIntro}
        {(subtitol || leadEfectiu) && (
          <div className="page-intro" lang={langDelContingut}>
            {subtitol && <h2>{subtitol}</h2>}
            {leadEfectiu && <p className="lead">{leadEfectiu}</p>}
          </div>
        )}
        {filaInsignia}
        {teLecturaVeu && !traduida ? (
          <div className="sdp-veu-lectura-marc" translate="no" data-sdp-no-locutar="">
            <button
              ref={botoVeuLecturaRef}
              type="button"
              className={classeBotoVeu}
              aria-pressed={reproductorVeuObert}
              onClick={premBotoVeuLectura}
            >
              <span aria-hidden="true">🔊</span>
              <span>{etiquetaEscoltaVeu}</span>
            </button>
          </div>
        ) : null}
        <VeuLecturaPaginaContext.Provider value={valorContextVeu}>
          <LlenguaDelContingut.Provider value={langDelContingut}>
            {children}
          </LlenguaDelContingut.Provider>
        </VeuLecturaPaginaContext.Provider>
      </article>
      {traduida && teLecturaVeu ? (
        <div className="sdp-veu-lectura-marc sdp-veu-lectura-marc--traduit" translate="no" data-sdp-no-locutar="">
          <button
            ref={botoVeuLecturaRef}
            type="button"
            className={classeBotoVeu}
            aria-pressed={reproductorVeuObert}
            onClick={premBotoVeuLectura}
          >
            <span aria-hidden="true">🔊</span>
            <span>{etiquetaEscoltaVeu}</span>
          </button>
        </div>
      ) : null}
      {traduida ? (
        <article className="content-wrapper sdp-traduccio-cos" ref={traduccioRef} lang={traduida.lang}>
          {/* Cicle 4 (traduccio-llista-niuada-hereta-lang-ca) · La llengua de
              la traducció, per als elements traduïts que pengen d'un bloc que
              ha tornat en l'original. */}
          {abansIntro}
          {filaInsignia}
          <CosTraduit blocs={traduida.blocs} llengua={traduida.lang} />
        </article>
      ) : null}
      {/* Esmena 2 (261007_1645) · El peu de la pàgina, l'últim fill i sempre en
          esta posició: l'article no canvia de lloc i el cos que s'escriu
          (TipTap) no es remunta quan el peu apareix o canvia. */}
      {peuDePagina ? (
        <section className="sdp-pagina-peu" aria-label={etiquetaPeuDePagina || undefined}>
          {peuDePagina}
        </section>
      ) : null}
      </div>

      {/* L'Índex llig el cos que es veu: la traducció o l'original.
          Correcció T2 · Traduïda, l'Índex no escriu ?seccio=: el slug seria
          el del text traduït, que un enllaç copiat (sempre en l'original) no
          troba, i canviar la consulta canvia la clau de useTraduccioPagina i
          tornaria la pàgina a l'original. La URL conserva la secció d'abans.
          Ordre del Mestre (261026_2126, §5) · I l'H1 de la capçalera, la
          primera entrada (traduït, l'H1 ja porta el títol traduït).
          Gauntlet 261029 (cicle 1) · Amb seccioALaUrl={false}, tampoc. */}
      <TableOfContentsDrawer isOpen={isTocOpen} onClose={tancaIndex}
        contentRef={traduida ? traduccioRef : containerRef} capcaleraRef={capcaleraRef}
        idPrefix={tocIdPrefix} nivellMaxIndex={nivellMaxIndex} onSeccio={traduida || seccioALaUrl === false ? null : escriuSeccioUrl} />
      {reproductorVeuObert && teLecturaVeu ? (
        <BarreraDelTrosAccessori onFalla={tancaReproductorVeu}>
          <Suspense fallback={null}>
            <BarraReproductorVeuLazy
              oberta={reproductorVeuObert}
              capcaleraRef={capcaleraRef}
              cosRef={traduida ? traduccioRef : containerRef}
              idioma={idiomaVeuLectura}
              privat={!ambTraductor}
              fontSo={fontSo}
              botoActivadorRef={botoVeuLecturaRef}
              invocadorRef={invocadorVeuRef}
              seguixLectura={seguixLecturaVeu}
              onTanca={tancaReproductorVeu}
              onCanviEstat={setEstatVeu}
            />
          </Suspense>
        </BarreraDelTrosAccessori>
      ) : null}
    </>
  );
}

/* Una portada pujada és una referència opaca: només el port la pot
   convertir en URL. Mentre es resol, o si falla, no es demana cap imatge.
   La resta de fonts conserva la resolució síncrona de l'amfitrió. */
/* P0-80 / IDEA-211 (llei del Mestre, 09-11-2026: ENQUADRAMENT NO DESTRUCTIU) ·
   La portada sencera amb el seu marc (#sdp-crop=, que el port i resolveAsset
   conserven): la caixa pren la forma del marc i la foto s'hi pinta amb CSS
   (useEnquadramentDeImatge, caixa 'marc'), com s'ensenyava el retall d'abans.
   Sense fragment, l'<img> de sempre. */
export function ImatgeDePortada({ src, className, onLoad, fetchpriority, loading, ...props }) {
  const ref = esMitjaOpac(src) ? src.trim().replace(/^sdp-media:/i, 'sdp-media:') : '';
  const { url } = useResolvedAssetState(ref);
  const font = ref ? (!esMitjaOpac(url) && isSafeAsset(url) ? url : '') : resolveAsset(src);
  const pintor = useEnquadramentDeImatge(font, { caixa: 'marc', onLoad });
  /* Onada R22 · T3 (Tellado WPO + modern-web-guidance optimize-image-priority):
     mai es combina `fetchpriority="high"` amb `loading="lazy"`, i `fetchpriority="auto"`
     s'omet per mantindre el DOM net i deixar actuar l'heurística nativa. */
  const prioritatEfectiva = fetchpriority === 'auto' ? undefined : fetchpriority;
  const carregaEfectiva = prioritatEfectiva === 'high' && loading === 'lazy' ? undefined : loading;
  const politicaReferrer = /^https?:\/\//i.test(pintor.src || font || '') ? 'no-referrer' : undefined;
  return font ? (
    <img
      {...props}
      fetchpriority={prioritatEfectiva}
      loading={carregaEfectiva}
      referrerPolicy={politicaReferrer}
      ref={pintor.ref}
      src={pintor.src}
      className={ambClassesDelMarc(className, pintor.className)}
      onLoad={pintor.onLoad}
    />
  ) : null;
}

/* Norma del Mestre, 261004 (prompt 261004_1108, logotips) · Un src de
   logotip: un text no buit, o res. */
const srcDeLogo = (valor) => (typeof valor === 'string' && valor.trim() ? valor.trim() : null);

/* El descriptor `logoEntitat` net ({ clar, fosc, alt }), o null si no porta
   cap imatge clara: llavors és com si no n'hi haguera. */
function logoDescrit(logo) {
  if (!logo || typeof logo !== 'object') return null;
  const clar = srcDeLogo(logo.clar);
  if (!clar) return null;
  return { clar, fosc: srcDeLogo(logo.fosc), alt: typeof logo.alt === 'string' ? logo.alt : '' };
}

/* Correcció final (ordre del Mestre, 261004; risc de Safari 16 en el salt de
   ?seccio=) · La mida natural de l'SVG del logotip de Sóc de Poble: viewBox
   800x208 (el negre) i 3334x867 (el blanc), 300x78 en px CSS. Amb width i
   height el navegador reserva el lloc del logotip abans de carregar-lo i la
   secció de la URL no salta quan arriba. El CSS continua manant l'ample
   (.page-title-logo: fins a 600px, i l'ample de la capçalera en pantalla
   estreta) amb height: auto, i un cop carregat val la proporció de l'SVG:
   els píxels finals són els d'abans. Només per als dos fitxers de Sóc de
   Poble: el d'una altra entitat té la seua mida, que ací no sabem.
   Onada 8 (261009) · Ara són PNG de 985x256, amb la mateixa proporció. Els
   SVG d'abans (MARQUES_SVG_ANTIGUES) continuen portant la seua mida: una
   pàgina desada amb ells no salta. */
const MIDA_NATURAL_LOGO_SDP = Object.freeze({ width: '300', height: '78' });
function midaNaturalDelLogo(clar, fosc) {
  const sdp = DEFAULT_AUTHOR.logo;
  const esLaMarca = (src, ara, antic) => src === ara || src === resolveAsset(antic);
  return esLaMarca(clar, sdp.clar, MARQUES_SVG_ANTIGUES.clar) && esLaMarca(fosc, sdp.fosc, MARQUES_SVG_ANTIGUES.fosc)
    ? MIDA_NATURAL_LOGO_SDP
    : null;
}

/* El logotip del bloc del títol, abans de l'H1.
   · Amb `fosc`: dues imatges, la clara (light-only) i la fosca (dark-only).
     És el marcatge de sempre del logotip de Sóc de Poble: el mateix ordre
     d'atributs i les mateixes classes (la mida la dona .page-title-logo:
     fins a 600px d'ample, i a l'ample de la capçalera en pantalla estreta).
     Derogat (ordre del Mestre, 261004): ja no és byte a byte el d'abans, el
     de Sóc de Poble porta al final width i height (la seua mida natural).
   · Sense `fosc`: una sola imatge per als dos temes, el logo_url d'una
     altra entitat (sovint quadrat). page-title-logo--entitat la limita a
     600px d'alt (fins a 600x600, skill sdp-universal-page §1.D) i no envia
     cap Referer, com l'avatar de la boina (BarraTaronja).
   resolveAsset és idempotent sobre el que ja ha resolt: un src resolt
   (DEFAULT_AUTHOR.logo, useResolvedAsset) no canvia. */
function LogoDeCapcalera({ clar, fosc, alt, onClick }) {
  if (fosc) {
    const srcClar = resolveAsset(clar);
    const srcFosc = resolveAsset(fosc);
    const mida = midaNaturalDelLogo(srcClar, srcFosc);
    return (
      <>
        <img alt={alt} className={mida ? 'page-title-logo light-only' : 'page-title-logo page-title-logo--entitat light-only'} src={srcClar} width={mida?.width} height={mida?.height} referrerPolicy={mida ? undefined : 'no-referrer'} onClick={onClick} />
        <img alt={alt} className={mida ? 'page-title-logo dark-only' : 'page-title-logo page-title-logo--entitat dark-only'} src={srcFosc} width={mida?.width} height={mida?.height} referrerPolicy={mida ? undefined : 'no-referrer'} onClick={onClick} />
      </>
    );
  }
  return <img alt={alt} className="page-title-logo page-title-logo--entitat" src={resolveAsset(clar)} referrerPolicy="no-referrer" onClick={onClick} />;
}

/* Norma del Mestre, 261004 (prompt 261004_1108, línies 66-69 i T2) · Un
   sdp-media:// és una referència opaca: només la resol el port. */
const esDelPort = (src) => src.startsWith('sdp-media://');

/* El descriptor `avatarAutor` net ({ src, alt, onCanvia }), o null si no
   porta cap imatge que es puga pintar: un src buit, o una adreça que no és
   segura ni abans ni després de resoldre-la (esAvatarSegur). Un sdp-media://
   passa: el resol AvatarDeCapcalera. Mai la marca de Sóc de Poble
   (esMarcaDeLEntitat), que es pintava com a avatar redó de 300px.
   Relleu 261007 («Límits» §5) · esAvatarSegur, camiDe i esMarcaDeLEntitat
   vivien ací, sense exportar, i el detall i el Mercat en portaven còpies:
   ara són d'UniversalUtils.js, amb el mateix cos (DOM idèntic). */
function avatarDescrit(avatar, t = null) {
  if (!avatar || typeof avatar !== 'object') return null;
  const src = srcDeLogo(avatar.src);
  if (!src || (!esDelPort(src) && (!esAvatarSegur(src) || esMarcaDeLEntitat(src)))) return null;
  return {
    src,
    alt: typeof avatar.alt === 'string' ? avatar.alt : '',
    ...clausDeLAvatar(avatar, t)
  };
}

function clausDeLAvatar(avatar, t = null) {
  return {
    onCanvia: typeof avatar.onCanvia === 'function' ? avatar.onCanvia : null,
    etiquetaCanvia: srcDeLogo(avatar.etiquetaCanvia),
    onLleva: typeof avatar.onLleva === 'function' ? avatar.onLleva : null,
    etiquetaLleva: srcDeLogo(avatar.etiquetaLleva) || tradueix(t, PARELL_LLEVA_AVATAR),
    ajuda: srcDeLogo(avatar.ajuda),
    pujant: avatar.pujant === true
  };
}

function accionsDAvatarNoPintable(avatar, t = null) {
  if (!avatar || typeof avatar !== 'object' || !srcDeLogo(avatar.src)) return null;
  const claus = clausDeLAvatar(avatar, t);
  return teFilaDeLAvatar(claus) ? <FilaDeLAvatarSola {...claus} /> : null;
}

function FilaDeLAvatarSola(claus) {
  const id = useId();
  return filaDeLAvatar({ ...claus, idAjuda: `${id}-ajuda` });
}

/* El nom del botó de l'avatar quan la pàgina és de qui mira. */
export const ETIQUETA_CANVIA_AVATAR = PARELL_CANVIA_AVATAR[1];
/* Contracte-1 (261008) · El text de la píndola que lleva l'avatar, si qui
   passa onLleva no en dona cap. */
export const ETIQUETA_LLEVA_AVATAR = PARELL_LLEVA_AVATAR[1];

function PindolaDeLAvatar({ icona: Icona, text, onClick, pujant = false, descritPer = undefined }) {
  return (
    <button type="button" className="sdp-classificacio-pindola" onClick={onClick}
      disabled={pujant} aria-busy={pujant ? 'true' : undefined} aria-describedby={descritPer}>
      <span className="sp-card-label sdp-badge-buit">
        <Icona aria-hidden="true" focusable="false" />
        <span className="sdp-classificacio-pindola__text">{text}</span>
      </span>
    </button>
  );
}

const teFilaDeLAvatar = ({ onCanvia = null, etiquetaCanvia = null, onLleva = null }) => Boolean((onCanvia && etiquetaCanvia) || onLleva);

function filaDeLAvatar({ onCanvia = null, etiquetaCanvia = null, onLleva = null, etiquetaLleva = null, ajuda = null, pujant = false, idAjuda = null, t = null }) {
  if (!teFilaDeLAvatar({ onCanvia, etiquetaCanvia, onLleva })) return null;
  const descritPer = ajuda && idAjuda ? idAjuda : undefined;
  const canvia = onCanvia && etiquetaCanvia
    ? <PindolaDeLAvatar icona={Camera} text={etiquetaCanvia} onClick={onCanvia} pujant={pujant} descritPer={descritPer} /> : null;
  const lleva = onLleva ? <PindolaDeLAvatar icona={Trash2} text={etiquetaLleva || tradueix(t, PARELL_LLEVA_AVATAR)} onClick={onLleva} pujant={pujant} /> : null;
  return (
    <div className="page-title-avatar-accions">
      {canvia}
      {lleva}
      {ajuda ? <p id={descritPer} className="sdp-camp__ajuda">{ajuda}</p> : null}
    </div>
  );
}

export function AvatarDeCapcalera({
  src, alt, onCanvia, etiquetaCanvia = null, onLleva = null, etiquetaLleva = null, ajuda = null, pujant = false,
  nomBoto = null, etiquetaBoto = null, botoBuit = false, obriFinestra = false, ocupat = false, textOcupat = null,
}) {
  const t = useTraductorOpcional();
  const idAjuda = `${useId()}-ajuda`;
  const delPort = esDelPort(src);
  const resolucio = useResolvedAssetState(delPort ? src : '');
  const url = delPort ? resolucio.url : resolveAsset(src);
  const textLleva = srcDeLogo(etiquetaLleva) || tradueix(t, PARELL_LLEVA_AVATAR);
  const textBoto = srcDeLogo(etiquetaBoto);
  // Correcció dels verificadors (261004) · tampoc si el port resol la marca de l'entitat.
  const imatge = url && isSafeAsset(url) && !esMarcaDeLEntitat(url)
    ? <img className="page-title-avatar__imatge" src={url} alt={alt} decoding="async" referrerPolicy="no-referrer" />
    : null;
  const buit = botoBuit === true && typeof onCanvia === 'function';
  if (!imatge && !(delPort && resolucio.isLoading) && !buit) return filaDeLAvatar({ onCanvia, etiquetaCanvia, onLleva, etiquetaLleva: textLleva, ajuda, pujant, idAjuda, t });
  const accions = filaDeLAvatar({ onCanvia, etiquetaCanvia, onLleva: imatge ? onLleva : null, etiquetaLleva: textLleva, ajuda, pujant, idAjuda, t });
  const avatar = onCanvia ? (
    <button type="button" className="page-title-avatar page-title-avatar--canvia" aria-label={srcDeLogo(nomBoto) || tradueix(t, PARELL_CANVIA_AVATAR)}
      aria-haspopup={obriFinestra === true ? 'dialog' : undefined} aria-busy={ocupat === true ? 'true' : undefined}
      aria-describedby={accions && ajuda ? idAjuda : undefined} onClick={onCanvia}>
      {imatge}
      <span className="page-title-avatar__marca" aria-hidden="true">
        {ocupat === true
          ? <LoaderCircle className="page-title-avatar__gir" size={24} focusable="false" />
          : <Camera size={24} focusable="false" />}
      </span>
    </button>
  ) : <div className="page-title-avatar">{imatge}</div>;
  const botoImatgePerfil = onCanvia && textBoto ? (
    <div className="sdp-alerta__accions sdp-camp sdp-camp--centrat">
      <button type="button" className="sdp-boto sdp-boto--secundari"
        aria-haspopup={obriFinestra === true ? 'dialog' : undefined}
        disabled={ocupat === true || pujant}
        aria-busy={ocupat === true ? 'true' : undefined}
        onClick={onCanvia}>
        <ImageIcon size={16} aria-hidden="true" focusable="false" /> {textBoto}
      </button>
    </div>
  ) : null;
  const textDeLaPujada = onCanvia ? srcDeLogo(textOcupat) : '';
  const estat = textDeLaPujada
    ? <span className="sdp-sr-only" role="status">{ocupat === true ? textDeLaPujada : ''}</span>
    : null;
  if (!botoImatgePerfil && !accions && !estat) return avatar;
  return (
    <>
      {avatar}
      {botoImatgePerfil}
      {accions}
      {estat}
    </>
  );
}
