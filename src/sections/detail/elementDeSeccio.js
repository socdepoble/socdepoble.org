import { categoriesSistemaDe, labelsSistema } from '../../data/taxonomia/taxonomiaPublicacio.js';
import { localitzaCategoriesMares } from '../../data/taxonomia/taxonomiaCanonica.js';
import { esPublicacioMacMiniNodeZero, projectaLabelsV27 } from '../../data/taxonomia/projeccioTaxonomiaV27.js';
import { propsDeTargetaDeProducte } from '../mercat/targetaDeProducte.js';
import { localitzaPindolesDeSistema } from '../mur/pindolesDeSistema.js';
/**
 * elementDeSeccio.js — T54 · L'element original d'una secció (Mur, Mercat,
 * agenda, Pobles, Multimèdia) resolt amb sectionId + itemId sobre les dades
 * que ja tenen els proveïdors. Una sola font per a tres llocs:
 *   · ItemDetailSection, la pàgina de detall de la ruta;
 *   · el diàleg Connectar, la mini-card amb la foto de l'original;
 *   · el lector de connexions del MAS (notes/ConnexioDetall.jsx).
 *
 * La imatge es resol ací, en local: no viatja per l'URL de Connectar, i així
 * una URL manipulada no pot colar cap foto a la previsualització.
 *
 * trobaElement i paginaDElement són pures (sense React ni xarxa);
 * useElementDeSeccio només hi afig la lectura dels proveïdors.
 *
 * T71 · useOriginalDeConnexio és el resolvedor únic de l'original d'una
 * connexió: primer l'element d'una secció (useElementDeSeccio, intacte) i,
 * si l'origen no ve de cap secció, la pàgina de text de la seua ruta
 * (text/paginaDeText.js: /ia, /projecte, /page/:slug…). Torna també una
 * `targeta` amb les dades de l'original (títol, imatge, autor, data) per a
 * la fitxa del Bloc i la mini-card de Connectar: quan l'original es resol,
 * manen estes dades, mai les que l'URL de Connectar va escriure a l'origen.
 *
 * Ordre E del Mestre (261007, prompt 261007_1628) · El logotip propi d'un
 * element (logo_image, el que la persona puja damunt de l'H1 a l'editor de
 * Notes): logoEntitatDElement, pur, per als que es pinten sense el port, i
 * useLogoEntitatDElement, que hi afig els sdp-media:// resolts pel port.
 */
import { useMemo } from 'react';
import { useMur } from '../mur/MurContext';
import { useCoreContent } from '../../app/contexts/CoreContentContext';
import { useMultimedia } from '../multimedia/MultimediaContext';
import { useUIActions } from '../../app/contexts/UIContext';
import { buildDetailSectionMeta, imatgePropiaDelDetall } from './detailSectionMeta.jsx';
import { autorDe, rutaDePerfilDAutor } from '../../config/navigation.js';
import { resolveAsset } from '../../config/assetResolver.js';
import { textPlaSenseMarkdown } from '../../config/textPlaSenseMarkdown.js';
import {
  COPYRIGHT_SDP, COPYRIGHT_VIQUIPEDIA, RUTA_CALENDARI, dataDElement, dataHoraDeBarra, insigniaDeCalendari, rutaCalendariDeLaData
} from '../../components/universal/editorial.js';
import { netejaCreditVisibleCommons, resolDretsElementAmbImatge } from '../../utils/atribucioImatgeSistema.js';
import { acteAEsdeveniment } from '../mur/agendaMur.js';
import { revisaElement } from '../../data/revisionsEditorials.js';
import { DEFAULT_AUTHOR, esAvatarSegur, esMarcaDeLEntitat, esRutaDelProjecte } from '../../components/universal/UniversalUtils.js';
import { useResolvedAssetState } from '../../hooks/useResolvedAsset.js';
import { esFontImatgePropia } from '../../utils/sanitize.js';
import { pageKeyDeRuta, paginaDeRuta, propsDePaginaDeText } from '../text/paginaDeText.js';
import { nomDeLaGent } from '../pobles/nomsDelPoble.js';
import { etiquetaDelPoble } from '../pobles/etiquetaDelPoble.js';
import { signaturaDeQuiSigna } from '../../data/identitatsSeed.js';
import { CATEGORIES_CANONIQUES_BASE } from '../../data/taxonomia/vocabulariCanonic.js';
import { senseHtmlReal } from '../mercat/etiquetesMercat.js';
/* P1-f (Onada R6 · Bloc 2) · El transformador (i el tesaurus de ~450 KB) arriba a demanda: mai al chunk comú. */
import { trobaArticleImportatComAPublicacio, useEstatArticleImportat } from '../../utils/articlesImportatsMandros.js';

/* IDEA-357 + IDEA-377 (v1.2.27 · G27-3) · Paritat 1:1 del subtítol entre la
   Card del Mur (TargetaDelMur.jsx) i la seua UniversalPage: totes dues netegen
   el Markdown cru i eviten repetir l'entradeta com a subtítol. */
function subtitolNetMur(item, subtitol) {
  const net = typeof subtitol === 'string' ? textPlaSenseMarkdown(subtitol) : subtitol;
  if (!net) return undefined;
  const entradetaNeta = textPlaSenseMarkdown(item?.entradilla || item?.lead || item?.description);
  if (entradetaNeta && net === entradetaNeta) return undefined;
  return net;
}

const CAP = Object.freeze([]);

/* D'on ve cada secció que es pot resoldre. Les notes (són d'un MAS aliè),
   els perfils i les pàgines no hi són: el lector hi posa la seua caiguda
   (T71 · les pàgines de text les resol useOriginalDeConnexio, més avall).
   Un Map, no un objecte: un sectionId com «constructor» no casa amb res. */
const FONT_DE_SECCIO = new Map([
  ['mur', 'mur'], ['mercat', 'mur'], ['events', 'mur'], ['pobles', 'core'], ['multimedia', 'media'],
  /* IDEA-61 i AH-04 · Les verticals i el calendari són files de la secció
     'mur' amb àmbit: la mateixa font. */
  ['calendari', 'mur'], ['mapa', 'mur'], ['vehicle', 'mur'],
  ['animalets', 'mur'], ['treball', 'mur'], ['habitatge', 'mur']
]);

/* La secció de les revisions editorials (revisionsEditorials.js) de cada llista. */
const SECCIO_DE_LA_LLISTA = Object.freeze({ '/mur': 'mur', '/calendari': 'events' });

/** L'element d'una secció per id o, si cap id no casa, per slug; null si no hi és.
 *  Auditoria 261007 (B) · Abans es tornava el PRIMER element que casava per
 *  id O per slug. El `slug` d'una fila de section_submissions ve del payload
 *  (content.js l'estén sencer) i les files arriben de la més nova a la més
 *  vella: una publicació posterior amb slug igual a l'id d'una altra li feia
 *  ombra i en segrestava el detall, Connectar i el lector del MAS. L'id mana
 *  a tota la llista; el slug només es mira si cap id no hi casa. */
export function trobaElement(section, itemId) {
  if (!Array.isArray(section?.items) || itemId == null || itemId === '') return null;
  const clau = String(itemId);
  const directe = section.items.find((item) => item?.id != null && String(item.id) === clau)
    || section.items.find((item) => item?.slug != null && String(item.slug) === clau)
    || section.items.find((item) => Array.isArray(item?.alies) && item.alies.some((a) => String(a) === clau))
    || section.items.find((item) => Array.isArray(item?.aliesRuta) && item.aliesRuta.some((a) => String(a) === clau))
    || (clau === 'aplec-pel-territori-2023'
      ? section.items.find((item) => String(item?.id) === 'aplec-2023')
      : null);
  /* P0-25 (Onada R6, Bloc 2) · La revisió editorial desada des de /notes
     (revisionsEditorials.js). MurContext ja la posa a les seues llistes i
     revisaElement torna el MATEIX element si ja la porta. */
  if (directe) return revisaElement(SECCIO_DE_LA_LLISTA[section.listPath], directe);
  /* D-R6-1 (Onada R6, Bloc 3; decisió de MarIA) · Un article importat
     revisat des de /notes també mostra la seua revisió al detall. */
  if (section?.listPath === '/mur') {
    return revisaElement('mur', trobaArticleImportatComAPublicacio(clau));
  }
  return null;
}

/* Ordre E del Mestre (261007, prompt 261007_1628: «no es pot posar el
   logotip damunt de l'H1») · El logotip que la persona puja des de l'editor
   de Notes («Editar logotip», logoImage) arriba a la publicació com a
   `logo_image` (NotesContext · publishNote) i la pàgina publicada el pinta
   per la via c) de PageFrame (logoEntitat), davant de la marca de sèrie (via
   d) i de l'avatar redó (via f). El filtre és el de l'avatar de capçalera de
   PageFrame (esAvatarSegur i esMarcaDeLEntitat): isSafeAsset abans i després
   de resoldre'l (i, des de la Decisió 3 del Mestre del 261007, també el
   mode estricte del Mur: vegeu logoDeSrc), i mai la marca de Sóc de Poble,
   que ja té la seua via amb el clar i el fosc (sola, la negra es perdria en
   el tema fosc).
   Relleu 261007 («Límits» §5) · Ací hi havia còpies de camiDe i de
   esMarcaDeLEntitat (esMarcaDeSocDePoble), perquè PageFrame no les exportava.
   Ara totes dues guardes són d'UniversalUtils.js, amb el mateix cos, i el
   detall, PageFrame i mercat/imatgesDeProducte.js en lligen la mateixa.
   El logoDescrit de PageFrame no valida res: el filtre va abans. */
const DEL_PORT = 'sdp-media://';
const textNet = (valor) => (typeof valor === 'string' ? valor.trim() : '');

/* El descriptor logoEntitat d'un src que ja es pot pintar, o null.
   Decisió 3 del Mestre (261007, confirmada) · «Imatges externes al Mur:
   PROHIBIDES (PRIVACITAT).» Revisió adversarial del 261007 · El logotip
   també és una imatge del Mur (logo_image només el porta una publicació:
   NotesContext · publishNote, sectionId 'mur'), i isSafeAsset admet qualsevol
   https: un logo_image d'un servidor de fora (o un avatar de Google) es
   demanava des de /mur/:id, el lector del MAS i ConnexioDetall. Ara, a més del
   filtre de sempre, el mode estricte (esFontImatgePropia de utils/sanitize.js)
   abans i després de resoldre'l. Tots dos: el que no hi passa queda com abans
   (null i la capçalera de sempre), i un sdp-media:// el continua resolent el
   port (useLogoEntitatDElement). Ho hereten paginaDElement i
   useLogoEntitatDElement, perquè els dos passen per ací. */
function srcDeLogo(valor) {
  const src = textNet(valor);
  if (!src || esMarcaDeLEntitat(src)) return null;
  const resolt = resolveAsset(src);
  if (!esAvatarSegur(src) || !esFontImatgePropia(src) || !esFontImatgePropia(resolt)) return null;
  return resolt;
}

function logoDeSrc(clar, fosc) {
  const resoltClar = srcDeLogo(clar);
  if (!resoltClar) return null;
  const resoltFosc = srcDeLogo(fosc);
  return { clar: resoltClar, ...(resoltFosc ? { fosc: resoltFosc } : {}), alt: '' };
}

/** El logotip propi (logo_image i, opcionalment, logo_image_dark) com a
 *  logoEntitat de PageFrame ({ clar, fosc?, alt }), o null. Les dues variants
 *  passen la mateixa guarda de privacitat. Un sdp-media:// no es pot pintar sense el port:
 *  ací torna null i el resol useLogoEntitatDElement. */
export function logoEntitatDElement(item) {
  return logoDeSrc(item?.logo_image, item?.logo_image_dark);
}

/** logoEntitatDElement, també per als logotips sdp-media:// (els resol el
 *  port, useResolvedAssetState, i la URL resolta passa pel mateix filtre):
 *  { logo, carregant }. `logo`, el descriptor o null: mentre es resol, o si
 *  no es pot resoldre, null i la capçalera de sempre. `carregant`, cert només
 *  mentre el port resol un sdp-media://.
 *  Revisió adversarial del 261007 · Sense `carregant`, un lector pintava
 *  l'avatar redó de qui signa (PageFrame, via f) mentre el port resolia el
 *  logotip, i el canviava pel logotip en arribar: la capçalera mostrava una
 *  identitat que no era la triada. Amb `carregant`, el lector calla l'avatar
 *  fins que se sap si hi ha logotip (ItemDetailSection, PublicacioDetall). */
export function useLogoEntitatDElement(item) {
  const valor = textNet(item?.logo_image);
  const delPort = valor.startsWith(DEL_PORT);
  const { url, isLoading } = useResolvedAssetState(delPort ? valor : '');
  const valorFosc = textNet(item?.logo_image_dark);
  const foscDelPort = valorFosc.startsWith(DEL_PORT);
  const { url: urlFosc, isLoading: carregaFosc } = useResolvedAssetState(foscDelPort ? valorFosc : '');
  return {
    logo: logoDeSrc(delPort ? url : valor, foscDelPort ? urlFosc : valorFosc),
    carregant: (delPort && isLoading) || (foscDelPort && carregaFosc)
  };
}

/* Decisió 3 del Mestre (261007, confirmada) · «Imatges externes al Mur:
   PROHIBIDES (PRIVACITAT).» La portada i l'avatar de la barra taronja del
   detall passen pel mode estricte del Mur (esFontImatgePropia de
   utils/sanitize.js: cap servidor de tercers, tampoc els avatars OAuth), tant
   el valor que arriba com el resolt (resolveAsset), que és el que demanaria
   la pàgina. El que hi passa torna intacte: es pinta com abans. Un valor buit
   torna tal qual (sense avatar, PageFrame posa el de sèrie, com sempre). Un
   de fora torna null, no undefined: PageFrame no hi posa el logotip de Sóc de
   Poble (signaria amb la marca la publicació d'un veí) i la barra pinta la
   silueta de sempre; sense portada, cap. Ho hereten tots els que lligen estes
   props: ItemDetailSection, el lector del MAS (ConnexioDetall), Connectar i
   les targetes incrustades (targetaDElement, SincronitzacioTargetes).
   Revisió adversarial del 261007 · És una regla del Mur: només les seccions
   que el Mur llig (section_submissions 'mur', 'mercat' i 'events', loadMur de
   data/supabase/content.js). Pobles i Multimèdia queden com abans (Llei del
   Píxel) fins que el Mestre diga si també hi van.
   Relleu 261007 (peça «imatges-detall») · La regla (imatgePropiaDelDetall) és
   ara de detailSectionMeta.jsx, una sola vegada: la lligen també l'avatar redó
   de davant de l'H1, el carrusel, les variacions, og:image i el lector del
   MAS (PublicacioDetall). */

/* Onada 6 (prompt 261009_0230, punt 1; pla de l'Onada 5, tasca 16) · La
   primera etiqueta del detall és la de la secció. La d'un acte («Agenda»: la
   meta dels actes té per llista /calendari) porta al dia de l'acte al
   Calendari, la vista Mes amb el dia triat, com la de la seua targeta
   (EventCard · etiquetaAgendaDelDia). El dia és el de la insígnia i la
   pastilla de l'acte (EventCard · fontsDeLActe, llegit en hora local amb
   dataHoraDeBarra); EventCard no s'importa ací per no arrossegar el barril de
   Pedra Seca (Esmena 3 del pla 261007_1645). Sense acte vàlid, l'etiqueta de
   sempre. */
function etiquetaDeLaSeccio(section, item) {
  const etiqueta = { text: section.label, className: 'sdp-badge-system' };
  const esdeveniment = section?.listPath === RUTA_CALENDARI ? acteAEsdeveniment(item) : null;
  if (!esdeveniment) return etiqueta;
  const { dateTime } = dataHoraDeBarra({ publicat: esdeveniment.totElDia ? esdeveniment.inici.data : esdeveniment.inici.dataHora });
  const ruta = rutaCalendariDeLaData(typeof dateTime === 'string' ? dateTime.slice(0, 10) : null);
  return ruta === RUTA_CALENDARI ? etiqueta : { ...etiqueta, className: 'sdp-badge-system sp-card-label--enllac', href: ruta };
}

/* P0-40 (Kit R88; arbitratge R11) · Les etiquetes pròpies d'un element
   (labels) passen al detall en dos casos: un acte del Calendari, com abans, i
   una targeta recategoritzada amb la taxonomia acotada (porta
   categoria_tematica_id: el Manifest de Poble, el Pou de Neu 3D, l'Aplec i els
   Cursos). La resta (una publicació del veïnat, un producte del Mercat)
   continua amb [secció, id] (Llei del Píxel). Una etiqueta pròpia que porta al
   mateix lloc que la de la secció (el dia de l'acte al Calendari) no hi
   repeteix l'enllaç: ja hi porta la de la secció. */
/* v1.2.28 · C4 · IDEA-412 (ordre del Mestre, 261128_0013) · La pastilla de secció d'un acte diu «Calendari»; una
   còpia pròpia amb el nom d'abans («Agenda» o «Esdeveniments»: la llavor i les publicacions antigues) també és la
   de la secció i no es repetix al costat. */
const NOMS_DABANS_DEL_CALENDARI = Object.freeze(['Agenda', 'Esdeveniments']);
const esCopiaDeLaSeccio = (section, text) => text === section.label
  || (section?.listPath === RUTA_CALENDARI && NOMS_DABANS_DEL_CALENDARI.includes(text));

function etiquetaSenseEnllac(etiqueta) {
  const resultat = {};
  for (const [clau, valor] of Object.entries(etiqueta)) if (clau !== 'href') resultat[clau] = valor;
  if (typeof etiqueta.className === 'string') {
    resultat.className = etiqueta.className.split(/\s+/).filter((c) => c && c !== 'sp-card-label--enllac').join(' ');
  }
  return resultat;
}

function etiquetesDelDetall(section, item, idioma, t) {
  if (section?.listPath === '/mercat') {
    // La mateixa projecció que la Card: formats humans, variants i 5L.
    return propsDeTargetaDeProducte(item, t, { idioma }).labels;
  }
  // Categories de sistema explícites i canòniques: la mateixa llista que
  // la Card, inclosa la diana de data de la categoria temàtica dels actes.
  // C26-2 #9 (IDEA-365, 21:40, regla 3; 21:58, punt 1) · Les píndoles de sistema, amb labelsSistema en la
  // llengua de la interfície i la ruta canònica, la MATEIXA regla que TargetaDelMur (pindolesDeSistema.js).
  if (Object.hasOwn(item, 'categoriesSistema') && Array.isArray(item.categoriesSistema)
    && item.categoriesSistema.length > 0
    && categoriesSistemaDe(item.categoriesSistema).length === new Set(item.categoriesSistema).size
    && Array.isArray(item.labels) && item.labels.length > 0) {
    // IDEA-365 + IDEA-392/393 · La mateixa seqüència pura que TargetaDelMur, sense mutar l'original.
    const base = localitzaPindolesDeSistema(localitzaCategoriesMares(item.labels, idioma), item.categoriesSistema, idioma);
    const clauPagina = item.isSystem ? item.id : (item.id === 'que-dinem' ? 'que-dinem' : null);
    return projectaLabelsV27(base, { clauPagina, idioma, item });
  }
  if (!item.isSystem && esPublicacioMacMiniNodeZero(item)) {
    return projectaLabelsV27(Array.isArray(item.labels) ? item.labels : [], { clauPagina: null, idioma, item });
  }
  /* Integrador C1-3 (IDEA-365, línies 3804 i 3827) · Una publicació del Mur que declara les seues
     Categories de Sistema i no porta labels (tota publicació nova: categoriesSistemaPerPublicar sempre
     afig el camp) pinta a la pàgina les MATEIXES píndoles que la seua Card (TargetaDelMur, reserva
     destinsDeReserva): labelsSistema en la llengua de la interfície, amb la ruta canònica. Abans, la
     pàgina pintava «Publicació» en valencià cap a /categoria/publicacio, «no trobada». Sense
     categoriesSistema, el detall de sempre (C2-05; pendent del Mestre). */
  if (section?.listPath === '/mur' && Array.isArray(item.categoriesSistema) && item.categoriesSistema.length > 0
    && categoriesSistemaDe(item.categoriesSistema).length === new Set(item.categoriesSistema).size
    && !(Array.isArray(item.labels) && item.labels.length > 0)
    && !item.isSystem && item.type !== 'market' && item.type !== 'product') return labelsSistema(item.categoriesSistema, idioma);
  const deLaSeccio = etiquetaDeLaSeccio(section, item);
  /* R12a (R49 · C2-05) · Només una mare canònica, com a propietat pròpia de
     l'element, dona pas a les etiquetes pròpies: un id inventat, 'constructor',
     '__proto__' o una mare heretada del prototip no són cap classificació. */
  const mareCanonica = Object.hasOwn(item, 'categoria_tematica_id') && typeof item.categoria_tematica_id === 'string'
    && Object.hasOwn(CATEGORIES_CANONIQUES_BASE, item.categoria_tematica_id);
  const ambPropies = Array.isArray(item.labels) && item.labels.length > 0
    && (section?.listPath === RUTA_CALENDARI || mareCanonica);
  if (!ambPropies) return [deLaSeccio];
  // Llegat sense categoriesSistema: la pastilla de secció conserva la
  // data i substituïx qualsevol còpia pròpia amb el mateix nom.
  return [
    deLaSeccio,
    ...item.labels
      .filter((l) => !esCopiaDeLaSeccio(section, typeof l === 'string' ? l : l?.text))
      .map((l) => (l && typeof l === 'object' && deLaSeccio.href && l.href === deLaSeccio.href ? etiquetaSenseEnllac(l) : l))
  ];
}

/* R22 (Llibre Mestre, «4a Etiqueta Geogràfica Final») · La pastilla del poble
   va sempre l'última, enllaçada a /pobles/<slug>. Només la porten les seccions
   que saben trobar la fitxa del poble (getPoble): hui, només el Mercat. El
   Mur i l'Agenda queden pendents del Mestre: una publicació de sistema hi
   cauria al poble per defecte (clauDelPoble.js · esDeSistema) i la pastilla
   afirmaria un poble que no és el seu. Una pastilla que ja porta al mateix
   poble no es repetix. */
/* IDEA-448 (v1.2.29) · /mercat ja no pinta la píndola crema de poble a labels:
   mostra les geoetiquetes unificades (territori) davall, igual que el Mur. */
function etiquetesAmbElPoble(section, item, idioma, t) {
  const etiquetes = etiquetesDelDetall(section, item, idioma, t);
  if (section?.listPath === '/mercat') return etiquetes;
  const delPoble = typeof section?.getPoble === 'function' ? etiquetaDelPoble(section.getPoble(item)) : null;
  if (!delPoble) return etiquetes;
  return [...etiquetes.filter((l) => !(l && typeof l === 'object' && l.href === delPoble.href)), delPoble];
}

/* P0-27 / IDEA-102 (R7, substituïx AH-20 / IDEA-77) · El quadrat de 128×128 px
   d'un acte d'agenda (SquareBadge) es pinta a la UniversalPage en una fila
   pròpia (.sdp-pagina-insignia) davall de l'entradilla, no a header.page-title.
   Calcula exactament la mateixa insígnia que EventCard. */
function insigniaDElement(section, item) {
  const esActe = section?.listPath === RUTA_CALENDARI || item?.type === 'event' || Boolean(item?.calendar_badge);
  if (!esActe) return null;
  const esdeveniment = acteAEsdeveniment(item);
  const { dateTime } = esdeveniment && item?.boinaDataPublicacio !== true
    ? dataHoraDeBarra({ publicat: esdeveniment.totElDia ? esdeveniment.inici.data : esdeveniment.inici.dataHora })
    : dataDElement(item);
  return insigniaDeCalendari(esdeveniment, dateTime, item);
}

/** Les props de la UniversalPage d'un element: les de la pàgina de detall
 *  (ItemDetailSection), sense les accions ni chrome. L'autoria aporta el logotip. */
export function paginaDElement(section, item, { idioma = section?.idioma ?? 'ca', t = section?.t } = {}) {
  const titol = section.getTitle(item);
  const rutaDAutoria = rutaDePerfilDAutor(item);
  const logoPropi = logoEntitatDElement(item);
  const calendarBadge = insigniaDElement(section, item);
  /* Onada 5 (ordre del Mestre, 261008) · Les metes no porten id: un poble es
     reconeix per la seua llista (listPath), com esSeccioDelMur. Abans es
     mirava section.id === 'pobles', que no era cert mai, i la barra taronja
     d'un poble signava amb l'autor de sèrie. */
  const esPoble = section?.listPath === '/pobles';
  /* Gauntlet 261016 (Bloc -1; ordre del Mestre: «sempre la seua foto
     personal de perfil», mai el logotip verd) · Qui signa, amb el resolutor
     únic (identitatsSeed.js · signaturaDeQuiSigna). La persona pilot porta
     SEMPRE el seu nom i la seua foto: sense cap avatar, la barra taronja ja no
     cau al de sèrie de PageFrame (DEFAULT_AUTHOR, el quadrat verd), i amb el
     logotip a avatar_url ja no el pinta. Ho hereten les targetes incrustades
     (targetaDElement, SincronitzacioTargetes · targetaDeLaPagina.js), que
     reben l'avatar ja resolt. Qualsevol altre autor, els valors de sempre. */
  const signatura = signaturaDeQuiSigna(item, {
    nom: item.author_name,
    avatar: item.author_avatar || item.avatar_url || item.avatarUrl
  });
  let authorName = signatura.nom;
  let authorLocation = item.author_location || item.location;
  let authorAvatar = signatura.avatar;

  if (esPoble) {
    /* La barra signa com la targeta: l'entitat (la gent del poble) i el
       poble. Les dades manen (l'`author` de la fitxa: la llavor porta el nom
       curt «Gent de la Torre»); si no en porta, la regla única de
       nomsDelPoble.js sobre el nom del poble, no sobre l'H1 (getTitle ja és
       «Gent de …»). Sense nom de poble, l'H1. */
    const nomDelPoble = item.title || item.name || '';
    authorName = authorName || item.author || nomDeLaGent(nomDelPoble) || titol;

    if (!authorLocation) authorLocation = nomDelPoble || titol;
    if (!authorAvatar) authorAvatar = item.avatar_url || item.image_url;
  }
  /* Revisió del Gauntlet 261017 (ID1; ordre del Mestre: «TERMINANTMENT
     PROHIBIT que aparega el logotip verd de l'entitat Sóc de Poble associat a
     Javi Llinares», i relleu 3) · Una persona (autorDe) sense cap avatar porta
     null, no undefined: PageFrame no hi posa el de sèrie (DEFAULT_AUTHOR, el
     quadrat verd) i la barra taronja hi pinta la silueta, com la targeta del
     Mur (TargetaDelMur.jsx) i la del Mercat. imatgePropiaDelDetall torna el
     null tal qual, i targetaDeLaPagina.js tampoc no hi aplica la reserva: ho
     hereten les targetes incrustades. Sense signatura o amb una entitat,
     com sempre (Llei del Píxel). */
  if (authorAvatar === undefined && autorDe(item)?.tipus === 'persona') authorAvatar = null;

  return {
    title: titol,
    subtitle: section?.listPath === '/mur' ? subtitolNetMur(item, section.getSubtitle(item)) : section.getSubtitle(item),
    /* Revisió de l'Onada 5 · L'entradilla és la de l'element. Només un poble
       hi posa el seu text (content, el de la Viquipèdia) quan no en porta:
       el content d'una publicació, d'una nota o d'un acte és el cos HTML, que
       ja es pinta davall.
       IDEA-357 (Llibre Mestre, línia 3677: «Entradetes de Targetes i Pàgines sense Negretes») i
       P0-33/IDEA-150 (Llei 1:1) · L'entradeta és la mateixa que pinta la seua Card, en text pla net,
       sense Markdown cru: la d'una publicació, la de la Card del Mur (TargetaDelMur · netMd, que lleva
       una etiqueta HTML vàlida); la de la resta, la del cos de text de la UniversalCard, on el text ja
       és text («Feta al <poble>» es queda, ConnectarSection D4). Sense entradeta, cap lead (Onada 5).
       K1 (Gauntlet cl27_3, IDEA-377 · Card = Pàgina) · Al Mur, la MATEIXA cadena que la Card
       (entradilla || lead || description): una nota publicada des del Mas i tota la projecció pública
       anònima (murPublic.js) porten l'entradeta només a `description`, i subtitolNetMur ja no la repetix
       com a subtítol; sense llegir-la ací, la pàgina la perdia. */
    lead: esPoble ? (item.entradilla || item.content)
      : (section?.listPath === '/mercat'
        ? (textPlaSenseMarkdown(senseHtmlReal(item.entradilla || item.lead || ''), { llevaHtml: false }) || undefined)
        : (textPlaSenseMarkdown(item.entradilla || item.lead || (section?.listPath === '/mur' ? item.description : undefined),
          { llevaHtml: section?.listPath === '/mur' }) || undefined)),
    heroImage: imatgePropiaDelDetall(section, section.getImage(item)),
    heroAlt: titol,
    /* Onada 5 (ordre del Mestre, 261008) · Un poble es classifica per la
       província (categoria) i la comarca (etiqueta); la que no porta, no es
       pinta. */
    labels: esPoble
      ? [
        { text: section.label, className: 'sdp-badge-system' },
        { text: textNet(item.provincia), className: 'sdp-badge-category' },
        { text: textNet(item.comarca), className: 'sdp-badge-tag' }
      ].filter((label) => label.text)
      : etiquetesAmbElPoble(section, item, idioma, t),
    /* T39 · els drets triats a la publicació; el text de sèrie, només si no en porta.
       Onada 5 · El d'un poble és el de la Viquipèdia (CC BY-SA), el de la seua targeta. */
    copyright: esPoble
      ? (item.copyright ? netejaCreditVisibleCommons(item.copyright) : COPYRIGHT_VIQUIPEDIA)
      : resolDretsElementAmbImatge(item, COPYRIGHT_SDP),
    authorName,
    authorLocation,
    authorAvatar: imatgePropiaDelDetall(section, authorAvatar),
    /* La marca depén de la identitat declarada, encara que la boina del
       Mercat porte al perfil públic. Cap nom visible dona un logotip.
       Ordre E (261007) · El logotip propi de l'element (logo_image) hi passa
       davant: el que va triar qui publica.
       Onada 5 (ordre del Mestre, 261008) · Un poble porta el logotip de Sóc
       de Poble damunt de l'H1. La barra ja signa amb la gent del poble, i
       PageFrame només el posa sol quan signa Sóc de Poble: cal dir-ho ací.
       Onada 8 (261009) · L'entitat es reconeix per esRutaDelProjecte (el seu
       perfil, o la ruta vella /projecte). */
    ...(logoPropi ? { logoEntitat: logoPropi }
      : esPoble || esRutaDelProjecte(rutaDAutoria) ? { logoEntitat: DEFAULT_AUTHOR.logo } : {}),
    /* T4: l'autoria de la barra taronja enllaça al perfil públic de qui signa.
       Onada 8 (261009) · La d'un poble, a la seua fitxa (getAuthorHref). */
    authorHref: section.getAuthorHref ? section.getAuthorHref(item) : rutaDAutoria,
    ...(calendarBadge ? { calendarBadge } : {}),
    /* T51 · la regla de data viu a editorial.js (pura, sense React). */
    ...dataDElement(item)
  };
}

/**
 * L'element original d'una connexió o d'un enllaç: { section, item, estat }.
 * `estat` és 'trobat', 'carregant' (la seua font encara carrega), 'error' (la
 * seua font no s'ha pogut carregar: no sabem si hi és) o 'absent' (la font és
 * llesta i no hi és, o la secció no es resol ací).
 */
export function useElementDeSeccio(sectionId, itemId) {
  const { events, feedPosts, marketItems, status: estatMur } = useMur();
  const { towns, status: estatCore } = useCoreContent();
  const { mediaItems, status: estatMedia } = useMultimedia();
  const { t, language = 'ca' } = useUIActions();
  const font = FONT_DE_SECCIO.get(sectionId) || null;
  const section = useMemo(() => {
    const meta = font ? buildDetailSectionMeta({ events, feedPosts, marketItems, mediaItems, notes: CAP, towns, t })[sectionId] : null;
    return meta ? { ...meta, idioma: language, t } : null;
  }, [font, sectionId, events, feedPosts, marketItems, mediaItems, towns, t, language]);
  const item = trobaElement(section, itemId);
  /* P1-f · Una clau d'article importat espera el transformador ('carregant') i es torna a pintar quan arriba. */
  const estatImportat = useEstatArticleImportat(!item && section?.listPath === '/mur' ? itemId : null);
  const estatFont = font === 'mur' ? estatMur : font === 'core' ? estatCore : estatMedia;
  const estatSenseElement = !font ? 'absent'
    : estatFont === 'loading' ? 'carregant'
      : estatFont === 'error' ? 'error' : 'absent';
  const estat = item ? 'trobat' : (estatImportat || estatSenseElement);
  return { section, item, estat };
}

const dataDeProps = (props) => ({ time: props.time, date: props.date, dateTime: props.dateTime });

/* La targeta d'un element de secció: el que pinta la seua pàgina de detall
   (paginaDElement). Sense autor declarat, la barra taronja d'eixa pàgina
   signa amb el de sèrie (PageFrame): la targeta diu el mateix, i `propi`
   diu si l'autor ve de l'element.
   T6 (ordre del Mestre, 261004, prompt 261004_0515 §5) · I porta on porta la
   barra: la pàgina de qui signa o, amb l'autor de sèrie, el perfil de Sóc de
   Poble (DEFAULT_AUTHOR.href, el mateix que hi posa PageFrame; Onada 8). Un
   autor propi sense pàgina coneguda, cap ruta. */
function targetaDElement(section, item) {
  const props = paginaDElement(section, item);
  const propi = Boolean(props.authorName);
  return {
    titol: props.title ? String(props.title) : '',
    subtitol: props.subtitle ? String(props.subtitle) : '',
    entradilla: props.lead ? String(props.lead) : '',
    imatge: resolveAsset(props.heroImage || ''),
    autor: {
      nom: props.authorName || DEFAULT_AUTHOR.name,
      propi,
      ruta: props.authorHref || (propi ? null : DEFAULT_AUTHOR.href),
      avatar: props.authorAvatar !== undefined ? props.authorAvatar : (propi ? null : DEFAULT_AUTHOR.avatarUrl),
      poble: props.authorLocation || (propi ? '' : DEFAULT_AUTHOR.location)
    },
    data: dataDeProps(props)
  };
}

/* La targeta d'una pàgina de text: les props de TextSection. Una pàgina de
   text no declara autor i la seua barra taronja signa amb el de sèrie.
   T6 (261004) · Derogat per l'ordre del Mestre del 261004 (prompt
   261004_0515): la ruta ja no és null, és la de Sóc de Poble, la mateixa de
   la barra taronja de la pàgina (PageFrame, DEFAULT_AUTHOR.href: el seu
   perfil des de l'Onada 8). */
function targetaDePagina(page, pageKey, t) {
  const props = propsDePaginaDeText(page, pageKey, t);
  return {
    titol: props.title ? String(props.title) : '',
    subtitol: props.subtitle ? String(props.subtitle) : '',
    entradilla: props.lead ? String(props.lead) : '',
    imatge: props.heroImage || '',
    autor: {
      nom: DEFAULT_AUTHOR.name,
      propi: false,
      ruta: DEFAULT_AUTHOR.href,
      avatar: DEFAULT_AUTHOR.avatarUrl,
      poble: DEFAULT_AUTHOR.location
    },
    data: dataDeProps(props)
  };
}

/**
 * T71 · L'original d'una connexió (origen de la nota), siga un element d'una
 * secció o una pàgina de text:
 *   { tipus: 'seccio'|'pagina'|null, section, item, page, pageKey, estat, targeta }
 * `estat` com useElementDeSeccio; per a una ruta de pàgina de text que encara
 * no és al contingut, el del contingut core. `targeta` (null si no es
 * resol): { titol, subtitol, entradilla, imatge (resolta), autor: { nom,
 * propi, ruta }, data: { time, date, dateTime } } de l'ORIGINAL.
 */
export function useOriginalDeConnexio(origen) {
  const { section, item, estat: estatElement } = useElementDeSeccio(origen?.sectionId, origen?.itemId);
  const { pageCopy, pages, status: estatCore } = useCoreContent();
  const { t } = useUIActions();
  const ruta = origen?.ruta;
  /* Només si l'origen no ve de cap secció: una ruta no pot fer passar un
     element de secció que no hi és per una pàgina.
     v1.2.28 · VER-9 (Onada 2) · Ni un perfil (origen.objecte 'ia', 'persona',
     'entitat'…): des que el descriptor porta la ruta pública, la IAIA és a
     /iaia, una ruta vella del manifest (paginaDeText.js), i no és cap pàgina. */
  const senseSeccio = !section && (!origen?.objecte || origen.objecte === 'pagina');
  const pagina = useMemo(
    () => (senseSeccio ? paginaDeRuta(ruta, { pageCopy, pages }) : null),
    [senseSeccio, ruta, pageCopy, pages]
  );
  const targeta = useMemo(() => {
    if (item) return targetaDElement(section, item);
    if (pagina) return targetaDePagina(pagina.page, pagina.pageKey, t);
    return null;
  }, [section, item, pagina, t]);
  if (item) return { tipus: 'seccio', section, item, page: null, pageKey: null, estat: 'trobat', targeta };
  if (pagina) return { tipus: 'pagina', section: null, item: null, page: pagina.page, pageKey: pagina.pageKey, estat: 'trobat', targeta };
  const esperaPagina = senseSeccio && pageKeyDeRuta(ruta) !== null;
  const estat = !esperaPagina ? estatElement
    : estatCore === 'loading' ? 'carregant'
      : estatCore === 'error' ? 'error' : 'absent';
  return { tipus: null, section, item: null, page: null, pageKey: null, estat, targeta: null };
}
