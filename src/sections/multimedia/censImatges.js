/**
 * censImatges.js — el cens de les imatges de public/assets per a l'Arxiu
 * visual (/multimedia).
 *
 * Onada 0.3 (Gauntlet 261016, M03; pla 261016_1530: «Eliminar el límit
 * artificial d'11 fotos de mostra […] L'Arxiu Visual ha de recuperar i
 * reflectir totes les imatges del sistema») · Fet a mà a partir de
 * `rg --files public/assets` (cap script), el 16-10-2026. Cada entrada és
 * { src, titol, ambit, origen } i, si és d'un poble, `poble` (el slug):
 *   · ambit · 'poble' (towns/, uploads/poble/), 'persona' (la gent de veres),
 *     'entitat' (empreses, ajuntaments i grups), 'ia' (els personatges i els
 *     agents IA) o 'contingut' (les il·lustracions, les vinyetes i les fotos
 *     dels articles). 'sistema' queda per als recursos de la interfície, que no
 *     hi entren.
 *   · origen · 'ia' (generada amb IA), 'foto' (fotografia o document real, no
 *     generat) o 'sistema' (captures i esquemes de la mateixa app). En el
 *     dubte, 'foto': els drets d'una foto real mai poden dir «Fet per la
 *     IAIA», i una il·lustració marcada com a foto només diu «No declarats».
 *     Els dubtosos es van mirar a ull (16-10-2026): els de uploads/brain/ amb
 *     marca de temps són il·lustracions generades; el Mac Mini es queda com a
 *     'foto' fins que el Mestre diga d'on ve.
 * Fora del cens (EXCLOSES, amb el motiu): els logotips i les insígnies, tot
 * system/ui (logotips, la imatge d'OpenGraph i el fons del Xat), els SVG i les
 * còpies. Els avatars triplicats (uploads/avatars, uploads/gent/avatars i
 * uploads/ia/NN-…/avatars) es queden una sola vegada, a uploads/avatars, que
 * és el camí que nomena el codi; les còpies amb un altre nom (la mateixa mida
 * i el mateix contingut) també fora, i les variants de resolució o de format
 * de la mateixa imatge es queden en una.
 * Cap EXIF al cens: cap ordre pot llegir binaris en esta fase. El visor llig
 * l'EXIF de la foto oberta al client (useMetadadesFoto.js).
 * Es carrega amb import() només a /multimedia (useCensImatges.js): ni el
 * Cercador ni la resta de l'app no el paguen. Mòdul de dades pures: el mapa de variants socials és compartit; cap JSX.
 * Prova: censImatges.test.js (cada src existix al disc i cada imatge ràster de
 * public/assets és al cens, a EXCLOSES o n'és la bessona .webp).
 * Bessones WebP (encàrrec 261019_1425) · tooling/media/optimitzar_webp.mjs
 * escriu NOM.webp al costat de les fotos pesants i no toca mai l'original
 * (regla a src/config/politicaDeMitjans.js). El cens continua nomenant
 * l'original, una sola entrada per foto: l'id, els drets, l'origen i la fusió
 * de l'Arxiu no canvien. Quin dels dos fitxers se servix ho decidix el
 * resolutor de recursos (assetResolver.js) segons el paquet.
 * Ordre del Mestre (261021, torn fase 2, Mòdul B, P0-14) · Els originals que
 * tenien bessona amb les mateixes dimensions i que cap SQL, ni index.html ni
 * el manifest no citaven ixen de public/ (evacuats, no esborrats, a
 * _multimedia_de_poble/originals_raster_public/). Sense original, la .webp ja
 * no és la bessona de ningú: és la imatge, i el cens (i EXCLOSES) la nomena
 * a ella, amb la mateixa entrada, el mateix id (idDelCens lleva l'extensió) i
 * les mateixes mides.
 */

import { VARIANTS_SOCIALS } from '../../config/imatgeSocial.js';
import { DADES_POBLES_APLEC_VIQUIPEDIA } from '../pobles/poblesAplecViquipedia.js';
import { metadadesDeCommons } from './origenImatges.js';

export const AMBITS = Object.freeze(['poble', 'persona', 'entitat', 'ia', 'contingut']);

const CREDITS_COMMONS_AH27 = new Map(Object.values(DADES_POBLES_APLEC_VIQUIPEDIA)
  .map(poble => [poble.image_url, poble.wikipedia_provenance.photo]));
const e = (src, titol, ambit, origen, poble) => Object.freeze({
  src, titol, ambit, origen, ...(poble ? { poble } : {}),
  ...metadadesDeCommons(CREDITS_COMMONS_AH27.get(src))
});

/* Les dues fotos de cada poble de la Viquipèdia (scripts/fetch_town_media.mjs). */
const POBLES_VIQUIPEDIA = [
  ['la-torre-de-les-macanes', 'La Torre de les Maçanes'], ['penaguila', 'Penàguila'], ['benifallim', 'Benifallim'],
  ['sella', 'Sella'], ['orxeta', 'Orxeta'], ['relleu', 'Relleu'], ['alcoleja', 'Alcoleja'], ['xixona', 'Xixona'], ['tibi', 'Tibi']
];

/* Les vinyetes de les apps (ui/plugins), il·lustracions d'IA. L'extensió,
   'jpg' si no en porta: les que diuen 'webp' només viuen ja com a WebP (Mòdul
   B, 261021, capçalera). */
const VINYETES = [
  ['animalets', 'Vinyeta d’Animalets', 'webp'], ['bascula', 'Vinyeta de la Bàscula'], ['cervell', 'Vinyeta del Cervell'],
  ['consola', 'Vinyeta de la Consola'], ['disseny', 'Vinyeta de Disseny'], ['fedivers', 'Vinyeta del Fedivers', 'webp'],
  ['gestoria', 'Vinyeta de la Gestoria'], ['habitatge', 'Vinyeta d’Habitatge', 'webp'], ['mapa', 'Vinyeta del Mapa', 'webp'],
  ['nodrir_la_iaia', 'Vinyeta de La IAIA Sabuda', 'webp'], ['rebost', 'Vinyeta del Rebost', 'webp'], ['rss', 'Vinyeta de Notícies'], ['salut', 'Vinyeta de Salut', 'webp'],
  ['sistema_nervios', 'Vinyeta del Sistema Nerviós'],
  ['treball', 'Vinyeta de Treball', 'webp'], ['vehicle', 'Vinyeta de Vehicles', 'webp'],
  /* v1.2.17 · Gauntlet R1 (L3-14) · La portada de la Wiki (lot_03 de Gemini R32.26), il·lustració
     d'IA: l'original .jpg, amb la bessona .webp al costat (mapaBessonesPublic.js). */
  ['wikidepoble', 'Vinyeta de la Wiki de Poble']
];

export const CENS_IMATGES = Object.freeze([
  /* R55 · Pou de Neu: sis fotos de Javi17-10-2023; planta i seccions
     de Segura1987 reproduïdes per El Rentonar el17-04-2020; fissura de
     l’Associació El Rentonar, foto28-10-2020 publicada30-10-2020.
     Dates de procedència, no created_at. Drets d’ús no declarats. */
  e("/assets/uploads/patrimoni/pou-neu-rentonar-exterior-frontal-2023.jpg", "Pou de Neu del Rentonar · Façana exterior (Javi, 17-10-2023)", 'contingut', 'foto', 'la-torre-de-les-macanes'),
  e("/assets/uploads/patrimoni/pou-neu-rentonar-cupula-escala-humana-2023.jpg", "Pou de Neu del Rentonar · Cúpula a escala humana (Javi, 17-10-2023)", 'contingut', 'foto', 'la-torre-de-les-macanes'),
  e("/assets/uploads/patrimoni/pou-neu-rentonar-galeria-sud-volta-2023.jpg", "Pou de Neu del Rentonar · Galeria sud (Javi, 17-10-2023)", 'contingut', 'foto', 'la-torre-de-les-macanes'),
  e("/assets/uploads/patrimoni/pou-neu-rentonar-interior-cilindre-finestres-2023.jpg", "Pou de Neu del Rentonar · Interior del dipòsit (Javi, 17-10-2023)", 'contingut', 'foto', 'la-torre-de-les-macanes'),
  e("/assets/uploads/patrimoni/pou-neu-rentonar-falsa-volta-filades-2023.jpg", "Pou de Neu del Rentonar · Falsa volta i filades (Javi, 17-10-2023)", 'contingut', 'foto', 'la-torre-de-les-macanes'),
  e("/assets/uploads/patrimoni/pou-neu-rentonar-carrasca-entorn-2023.jpg", "Pou de Neu del Rentonar · El pou i la carrasca (Javi, 17-10-2023)", 'contingut', 'foto', 'la-torre-de-les-macanes'),
  e("/assets/uploads/patrimoni/pou-neu-rentonar-planta-segura-1987.jpg", "Pou de Neu del Rentonar · Planta (Josep Mª Segura Martí, 1987)", 'contingut', 'foto', 'la-torre-de-les-macanes'),
  e("/assets/uploads/patrimoni/pou-neu-rentonar-seccions-segura-1987.jpg", "Pou de Neu del Rentonar · Seccions A-B i C-D (Josep Mª Segura Martí, 1987)", 'contingut', 'foto', 'la-torre-de-les-macanes'),
  e("/assets/uploads/patrimoni/pou-neu-rentonar-fissura-sostre-2020.jpg", "Pou de Neu del Rentonar · Fissura del sostre (Associació El Rentonar, 28-10-2020)", 'contingut', 'foto', 'la-torre-de-les-macanes'),
  /* AH-27 · fotografies reals de l’arxiu WordPress 16880 i Commons.
     Les tres còpies exactes es resolen amb àlies; escuts i documents queden fora. */
  e("/assets/events/aplec-2023/WhatsApp-Image-2023-01-29-at-14.51.33-1-1024x769.jpeg", "2n Aplec pel Territori a Benillup · 1", 'contingut', 'foto'),
  e("/assets/events/aplec-2023/WhatsApp-Image-2023-01-29-at-14.51.33-1024x769.jpeg", "2n Aplec pel Territori a Benillup · 2", 'contingut', 'foto'),
  e("/assets/events/aplec-2023/WhatsApp-Image-2023-01-29-at-14.51.33-2-1024x769.jpeg", "2n Aplec pel Territori a Benillup · 3", 'contingut', 'foto'),
  e("/assets/events/aplec-2023/WhatsApp-Image-2023-01-29-at-14.51.33-3-1024x769.jpeg", "2n Aplec pel Territori a Benillup · 4", 'contingut', 'foto'),
  e("/assets/events/aplec-2023/WhatsApp-Image-2023-01-29-at-14.51.33-4-1024x769.jpeg", "2n Aplec pel Territori a Benillup · 5", 'contingut', 'foto'),
  e("/assets/events/aplec-2023/WhatsApp-Image-2023-01-29-at-14.51.33-5-1024x769.jpeg", "2n Aplec pel Territori a Benillup · 6", 'contingut', 'foto'),
  e("/assets/events/aplec-2023/WhatsApp-Image-2023-01-29-at-14.51.34-1-1024x769.jpeg", "2n Aplec pel Territori a Benillup · 7", 'contingut', 'foto'),
  e("/assets/events/aplec-2023/WhatsApp-Image-2023-01-29-at-14.51.34-1024x769.jpeg", "2n Aplec pel Territori a Benillup · 8", 'contingut', 'foto'),
  e("/assets/events/aplec-2023/WhatsApp-Image-2023-01-29-at-14.51.34-2-1024x769.jpeg", "2n Aplec pel Territori a Benillup · 9", 'contingut', 'foto'),
  e("/assets/events/aplec-2023/WhatsApp-Image-2023-01-29-at-14.51.34-3-1024x769.jpeg", "2n Aplec pel Territori a Benillup · 10", 'contingut', 'foto'),
  e("/assets/events/aplec-2023/WhatsApp-Image-2023-01-29-at-14.51.34-4-768x1024.jpeg", "2n Aplec pel Territori a Benillup · 11", 'contingut', 'foto'),
  e("/assets/events/aplec-2023/WhatsApp-Image-2023-01-29-at-14.51.34-5-1024x769.jpeg", "2n Aplec pel Territori a Benillup · 12", 'contingut', 'foto'),
  e("/assets/events/aplec-2023/WhatsApp-Image-2023-01-29-at-14.51.35-768x1024.jpeg", "2n Aplec pel Territori a Benillup · 13", 'contingut', 'foto'),
  e("/assets/events/aplec-2023/WhatsApp-Image-2023-01-29-at-14.51.36-1024x766.jpeg", "2n Aplec pel Territori a Benillup · 14", 'contingut', 'foto'),
  e("/assets/events/aplec-2023/WhatsApp-Image-2023-01-29-at-19.24.25-766x1024.jpeg", "2n Aplec pel Territori a Benillup · 15", 'contingut', 'foto'),
  e("/assets/events/aplec-2023/WhatsApp-Image-2023-01-29-at-19.24.28-1-766x1024.jpeg", "2n Aplec pel Territori a Benillup · 16", 'contingut', 'foto'),
  e("/assets/events/aplec-2023/WhatsApp-Image-2023-01-29-at-19.24.28-2-766x1024.jpeg", "2n Aplec pel Territori a Benillup · 17", 'contingut', 'foto'),
  e("/assets/events/aplec-2023/WhatsApp-Image-2023-01-29-at-19.24.28-3-1024x766.jpeg", "2n Aplec pel Territori a Benillup · 18", 'contingut', 'foto'),
  e("/assets/events/aplec-2023/WhatsApp-Image-2023-01-29-at-19.24.28-766x1024.jpeg", "2n Aplec pel Territori a Benillup · 19", 'contingut', 'foto'),
  e("/assets/events/aplec-2023/WhatsApp-Image-2023-01-29-at-19.24.29-1-766x1024.jpeg", "2n Aplec pel Territori a Benillup · 20", 'contingut', 'foto'),
  e("/assets/events/aplec-2023/WhatsApp-Image-2023-01-29-at-19.24.29-1024x766.jpeg", "2n Aplec pel Territori a Benillup · 21", 'contingut', 'foto'),
  e("/assets/events/aplec-2023/WhatsApp-Image-2023-01-29-at-19.27.18-766x1024.jpeg", "2n Aplec pel Territori a Benillup · 22", 'contingut', 'foto'),
  e("/assets/events/aplec-2023/WhatsApp-Image-2023-01-29-at-19.27.39-1024x766.jpeg", "2n Aplec pel Territori a Benillup · 23", 'contingut', 'foto'),
  e("/assets/events/aplec-2023/WhatsApp-Image-2023-01-29-at-19.28.07-1024x769.jpeg", "2n Aplec pel Territori a Benillup · 24", 'contingut', 'foto'),
  e("/assets/events/aplec-2023/WhatsApp-Image-2023-01-29-at-19.29.11-1024x769.jpeg", "2n Aplec pel Territori a Benillup · 25", 'contingut', 'foto'),
  e("/assets/events/aplec-2023/WhatsApp-Image-2023-01-30-at-14.42.28-1-1024x682.jpeg", "2n Aplec pel Territori a Benillup · 26", 'contingut', 'foto'),
  e("/assets/events/aplec-2023/WhatsApp-Image-2023-01-30-at-14.42.28-1024x682.jpeg", "2n Aplec pel Territori a Benillup · 27", 'contingut', 'foto'),
  e("/assets/events/aplec-2023/WhatsApp-Image-2023-01-30-at-16.25.20-1-576x1024.jpeg", "2n Aplec pel Territori a Benillup · 28", 'contingut', 'foto'),
  e("/assets/events/aplec-2023/WhatsApp-Image-2023-01-30-at-16.25.20-1024x576.jpeg", "2n Aplec pel Territori a Benillup · 29", 'contingut', 'foto'),
  e("/assets/events/aplec-2023/aplec-pel-territori-reunions-als-pobles-1-1024x766.jpg", "Reunió preparatòria del 2n Aplec pel Territori", 'contingut', 'foto'),
  e("/assets/events/aplec-2023/xphoto_2023-01-30-17.06.54-768x1024.jpeg", "2n Aplec pel Territori a Benillup · 31", 'contingut', 'foto'),
  e("/assets/events/aplec-2023/xphoto_2023-01-30-17.06.56-768x1024.jpeg", "2n Aplec pel Territori a Benillup · 32", 'contingut', 'foto'),
  e("/assets/towns/balones/commons-ah27.webp", "Balones · fotografia de Wikimedia Commons", 'poble', 'foto', "balones"),
  e("/assets/towns/benialfaqui/commons-ah27.webp", "Benialfaquí · fotografia de Wikimedia Commons", 'poble', 'foto', "benialfaqui"),
  e("/assets/towns/benillup/commons-ah27.webp", "Benillup · fotografia de Wikimedia Commons", 'poble', 'foto', "benillup"),
  e("/assets/towns/benimassot/commons-ah27.webp", "Benimassot · fotografia de Wikimedia Commons", 'poble', 'foto', "benimassot"),
  e("/assets/towns/fageca/commons-ah27.webp", "Fageca · fotografia de Wikimedia Commons", 'poble', 'foto', "fageca"),
  e("/assets/towns/famorca/commons-ah27.webp", "Famorca · fotografia de Wikimedia Commons", 'poble', 'foto', "famorca"),
  e("/assets/towns/gorga/commons-ah27.webp", "Gorga · fotografia de Wikimedia Commons", 'poble', 'foto', "gorga"),
  e("/assets/towns/millena/commons-ah27.webp", "Millena · fotografia de Wikimedia Commons", 'poble', 'foto', "millena"),
  e("/assets/towns/muro-d-alcoi/commons-ah27.webp", "Muro d'Alcoi · fotografia de Wikimedia Commons", 'poble', 'foto', "muro-d-alcoi"),
  e("/assets/towns/planes/commons-ah27.webp", "Planes · fotografia de Wikimedia Commons", 'poble', 'foto', "planes"),
  e("/assets/towns/quatretondeta/commons-ah27.webp", "Quatretondeta · fotografia de Wikimedia Commons", 'poble', 'foto', "quatretondeta"),
  e("/assets/towns/tollos/commons-ah27.webp", "Tollos · fotografia de Wikimedia Commons", 'poble', 'foto', "tollos"),
  e("/assets/towns/beniaia/commons-ah27.webp", "Beniaia · fotografia de Wikimedia Commons", 'poble', 'foto', "beniaia"),
  e("/assets/towns/castell-de-castells/commons-ah27.webp", "Castell de Castells · fotografia de Wikimedia Commons", 'poble', 'foto', "castell-de-castells"),
  e("/assets/towns/l-atzubia/commons-ah27.webp", "L'Atzúbia · fotografia de Wikimedia Commons", 'poble', 'foto', "l-atzubia"),
  e("/assets/towns/la-vall-d-alcala/commons-ah27.webp", "La Vall d'Alcalà · fotografia de Wikimedia Commons", 'poble', 'foto', "la-vall-d-alcala"),
  e("/assets/towns/la-vall-de-gallinera/commons-ah27.webp", "La Vall de Gallinera · fotografia de Wikimedia Commons", 'poble', 'foto', "la-vall-de-gallinera"),
  e("/assets/towns/pego/commons-ah27.webp", "Pego · fotografia de Wikimedia Commons", 'poble', 'foto', "pego"),
  e("/assets/towns/tormos/commons-ah27.webp", "Tormos · fotografia de Wikimedia Commons", 'poble', 'foto', "tormos"),
  e("/assets/towns/callosa-d-en-sarria/commons-ah27.webp", "Callosa d'en Sarrià · fotografia de Wikimedia Commons", 'poble', 'foto', "callosa-d-en-sarria"),
  e("/assets/towns/la-torre-de-les-macanes/commons-ah27.webp", "La Torre de les Maçanes · fotografia de Wikimedia Commons", 'poble', 'foto', "la-torre-de-les-macanes"),
  e("/assets/towns/la-vall-d-ebo/commons-ah27.webp", "La Vall d'Ebo · fotografia de Wikimedia Commons", 'poble', 'foto', "la-vall-d-ebo"),

  e('/assets/soc_de_poble_ibanez.webp', 'Sóc de Poble a l’estil Ibáñez', 'contingut', 'ia'),

  e('/assets/events/aplec_2023_cartell.jpg', 'Cartell del 2n Aplec pel Territori', 'contingut', 'foto'),
  e('/assets/events/aplec_2023_ponents.png', 'Cartell de ponents del 2n Aplec pel Territori', 'contingut', 'foto'),
  e('/assets/events/aplec_2023_reunio.webp', 'Reunió preparatòria del 2n Aplec pel Territori als pobles', 'contingut', 'foto'),
  e('/assets/events/cartell_pedra_en_sec_alcosser_2026.webp', 'Cartell del curs de pedra en sec a Alcosser (novembre 2026)', 'contingut', 'foto'),
  e('/assets/events/cartell_pedra_en_sec_fageca_2026.webp', 'Cartell del curs de pedra en sec a Fageca (octubre 2026)', 'contingut', 'foto'),
  e('/assets/events/cursos_pedra_en_sec_2026_poster.webp', 'Taller de pedra en sec al Comtat amb Ivana Ponsoda Revert', 'contingut', 'foto'),
  e('/assets/events/nano_sessio_treball.png', 'Sessió de treball', 'contingut', 'ia'),

  e('/assets/fotos/carla-soriano.png', 'Carla Soriano', 'ia', 'ia'),
  e('/assets/fotos/el-viatjant.png', 'El Viatjant', 'ia', 'ia'),
  e('/assets/fotos/iaia-maria.png', 'IAIA MarIA', 'ia', 'ia'),
  e('/assets/fotos/javi-llinares-perfil-1200px.jpg', 'Javi Llinares', 'persona', 'foto'),
  e('/assets/fotos/sultan.png', 'Sultan', 'ia', 'ia'),

  e('/assets/img/nano_porta_del_mas.png', 'La porta del Mas', 'contingut', 'ia'),
  e('/assets/img/nano_porta_masia_roure_1774195469079.png', 'La porta del Mas del Roure', 'contingut', 'ia'),
  e('/assets/img/pi-pla-verd.jpg', 'El pi del Pla Verd', 'contingut', 'foto'),
  e('/assets/img/que-es-socdepoble-1.jpg', 'Què és Sóc de Poble? (1)', 'contingut', 'foto'),
  e('/assets/img/que-es-socdepoble-2.jpg', 'Què és Sóc de Poble? (2)', 'contingut', 'foto'),
  e('/assets/img/que-es-socdepoble-3.jpg', 'Què és Sóc de Poble? (3)', 'contingut', 'foto'),
  e('/assets/img/que-es-socdepoble-4.jpg', 'Què és Sóc de Poble? (4)', 'contingut', 'foto'),

  e('/assets/nano_cards/animalets_nano_card.jpg', 'Animalets', 'contingut', 'ia'),
  e('/assets/nano_cards/cada_cosa_al_seu_lloc_nano_card.jpg', 'Cada cosa al seu lloc', 'contingut', 'ia'),
  e('/assets/nano_cards/calendari_nano_card.jpg', 'Calendari', 'contingut', 'ia'),
  e('/assets/nano_cards/cervell_nano_card.jpg', 'Cervell', 'contingut', 'ia'),
  e('/assets/nano_cards/drets_autor_comic.jpg', 'Drets d’autor', 'contingut', 'ia'),
  e('/assets/nano_cards/gestoria_nano_card.jpg', 'Gestoria', 'contingut', 'ia'),
  /* Ordre del Mestre del 30-10-2026 (B1) · Les portades del Govern del Mestre a /consola (imatgesConsola.js). */
  e('/assets/nano_cards/govern_balanc_nano_card.jpg', 'Govern del Mestre: balanç', 'contingut', 'ia'),
  e('/assets/nano_cards/govern_certificacio_nano_card.jpg', 'Govern del Mestre: certificació', 'contingut', 'ia'),
  e('/assets/nano_cards/govern_comunicacio_nano_card.jpg', 'Govern del Mestre: comunicació', 'contingut', 'ia'),
  e('/assets/nano_cards/govern_requeriments_nano_card.jpg', 'Govern del Mestre: requeriments', 'contingut', 'ia'),
  e('/assets/nano_cards/lector_rss_nano_card.jpg', 'Lector RSS', 'contingut', 'ia'),
  e('/assets/nano_cards/mercat_nano_card.webp', 'Mercat', 'contingut', 'ia'),
  e('/assets/nano_cards/metriques_nano_card.jpg', 'Mètriques', 'contingut', 'ia'),
  e('/assets/nano_cards/mur_nano_card.jpg', 'Mur', 'contingut', 'ia'),
  e('/assets/nano_cards/reconeixements_nano_card.jpg', 'Reconeixements i fonts d’inspiració', 'contingut', 'ia'),
  e('/assets/nano_cards/snippet_nano_card.jpg', 'Snippet', 'contingut', 'ia'),
  e('/assets/nano_cards/vehicle_nano_card.jpg', 'Vehicle', 'contingut', 'ia'),

  e('/assets/notes/bloc_notes_vintage.jpg', 'Bloc de notes', 'contingut', 'ia'),

  ...POBLES_VIQUIPEDIA.flatMap(([slug, nom]) => [
    e(`/assets/towns/${slug}/1.jpg`, nom, 'poble', 'foto', slug),
    e(`/assets/towns/${slug}/2.jpg`, `${nom}, segona vista`, 'poble', 'foto', slug)
  ]),

  ...VINYETES.map(([fitxer, titol, extensio = 'jpg']) => e(`/assets/ui/plugins/${fitxer}_vinyeta.${extensio}`, titol, 'contingut', 'ia')),
  e('/assets/ui/plugins/tpv_vinyeta.webp', 'Vinyeta del Bar', 'contingut', 'ia'),
  e('/assets/ui/plugins/genealogia_vinyeta.webp', 'Vinyeta de l’Arbre Genealògic', 'contingut', 'ia'),
  /* P0-114 (ordre del Mestre, 261111) · La vinyeta de L'Avisador. Procedència: Kit R17.3 de Gemini
     Carbon, il·lustració generada amb IA, copiada a public/ per MarIA el 11-11-2026. Llicència: no
     declarada al kit (el cens no en porta camp; els drets els decidix l'Arxiu pel seu `origen`). La
     seua variant social (avisador_vinyeta-social-1200x630.jpg) entra pel mapa de VARIANTS_SOCIALS. */
  e('/assets/ui/plugins/avisador_vinyeta.webp', 'Vinyeta de L’Avisador', 'contingut', 'ia'),

  e('/assets/uploads/ajuntament/la-torre-de-les-macanes/avatar/IMG_20200904_143451.jpg', 'Ajuntament de la Torre de les Maçanes', 'entitat', 'foto', 'la-torre-de-les-macanes'),
  e('/assets/uploads/ajuntament/la-torre-de-les-macanes/post/collita-poma-local.webp', 'Collita de poma local', 'entitat', 'ia'),

  e('/assets/uploads/avatars/andreu-soler-comic.png', 'Andreu Soler', 'ia', 'ia'),
  e('/assets/uploads/avatars/avatar-marc-comic.png', 'Marc (El Gall)', 'ia', 'ia'),
  e('/assets/uploads/avatars/avatar-ratoli-comic.png', 'Súper Ratolí', 'ia', 'ia'),
  e('/assets/uploads/avatars/beatriz-ortega-comic.png', 'Beatriz Ortega', 'ia', 'ia'),
  e('/assets/uploads/avatars/carla-soriano_comic.png', 'Carla Soriano, en còmic', 'ia', 'ia'),
  e('/assets/uploads/avatars/elena-popova-comic.png', 'Elena Popova', 'ia', 'ia'),
  e('/assets/uploads/avatars/flash-comic.png', 'Flash', 'ia', 'ia'),
  e('/assets/uploads/avatars/joan-batiste-comic.png', 'Joan Batiste', 'ia', 'ia'),
  e('/assets/uploads/avatars/mixa-comic.png', 'La Mixa', 'ia', 'ia'),
  e('/assets/uploads/avatars/nano-banana-comic.png', 'Nano Banana', 'ia', 'ia'),
  e('/assets/uploads/avatars/nano_cita_metge.png', 'Cita amb el metge', 'ia', 'ia'),
  e('/assets/uploads/avatars/nano_escola_comic.png', 'L’escola', 'ia', 'ia'),
  e('/assets/uploads/avatars/nano_salut_comic.png', 'La salut', 'ia', 'ia'),
  e('/assets/uploads/avatars/nano_simbiosi_sobirana.png', 'La simbiosi', 'ia', 'ia'),
  e('/assets/uploads/avatars/pepica-vall-comic.png', 'Pepica la Vall', 'ia', 'ia'),
  e('/assets/uploads/avatars/vicent-ferris-comic.png', 'Vicent Ferris', 'ia', 'ia'),

  e('/assets/uploads/brain/aplec_danses_1774952191348.png', 'Danses a l’Aplec', 'contingut', 'ia'),
  e('/assets/uploads/brain/art_trellat_farmer_1774708525806.png', 'El trellat del llaurador', 'contingut', 'ia'),
  e('/assets/uploads/brain/art_trellat_v2_1774708257858.png', 'El trellat', 'contingut', 'ia'),
  e('/assets/uploads/brain/beatriz_somriure_1774195114538.png', 'Beatriz somriu', 'contingut', 'ia'),
  e('/assets/uploads/brain/caricatura_socdepoble_portada.webp', 'Caricatura de Sóc de Poble', 'contingut', 'ia'),
  e('/assets/uploads/brain/collita_pomes_valencia_1779774496548.png', 'Collita de pomes', 'contingut', 'ia'),
  e('/assets/uploads/brain/forensic_psychiatry_ai_1775882113147.png', 'Psiquiatria forense i IA', 'contingut', 'ia'),
  e('/assets/uploads/brain/hero_panoramic_landscape_1774710654078.png', 'Paisatge panoràmic', 'contingut', 'ia'),
  e('/assets/uploads/brain/hero_panoramic_rural_view_1774720664221.png', 'Vista rural panoràmica', 'contingut', 'ia'),
  e('/assets/uploads/brain/hero_serrella_comic_1774709602282.png', 'La Serrella, en còmic', 'contingut', 'ia'),
  e('/assets/uploads/brain/iaia_maria_avatar.jpg', 'La IAIA MarIA', 'ia', 'ia'),
  /* Ordre del Mestre (261021) · L'avatar oficial de la IAIA amb el mòbil (a60d6fd3); la seua bessona .webp és la que pinta /iaia. */
  e('/assets/uploads/brain/iaia_maria_avatar_mobil.png', 'La IAIA MarIA amb el mòbil', 'ia', 'ia'),
  e('/assets/uploads/brain/ibanez_design_system_1780246898431.png', 'El sistema de disseny a l’estil Ibáñez', 'contingut', 'ia'),
  /* Pla 261022_1645 · L'original canònic és el .png (ordre del Mestre); el .jpg duplicat ja no és a public/. */
  e('/assets/uploads/brain/ibanez_pedra_seca_design_1780873465211.png', 'Pedra Seca a l’estil Ibáñez', 'contingut', 'ia'),
  e('/assets/uploads/brain/llibre_anima_cover_1776032370908.png', 'Portada del llibre de l’ànima', 'contingut', 'ia'),
  /* v1.2.29 · Verificat manifest C2PA JUMBF (Google Generative AI + SynthID): és generada per IA, no foto humana. */
  e('/assets/uploads/brain/mac_mini_m4_1787721966622.jpg', 'Mac Mini M4', 'contingut', 'ia'),
  e('/assets/uploads/brain/media__1775376768839.webp', 'Infografia de Sóc de Poble', 'contingut', 'ia'),
  e('/assets/uploads/brain/media__1775516493101.webp', 'Les IA i el CSS', 'contingut', 'ia'),
  e('/assets/uploads/brain/nano-banana_arxiver_1774284589999.webp', 'La Nano Banana arxivera', 'contingut', 'ia'),
  e('/assets/uploads/brain/nano_agricola_mas_1773539958988.png', 'El Mas agrícola', 'contingut', 'ia'),
  e('/assets/uploads/brain/nano_anima_mas_ibanez_v3_1781060081431.webp', 'L’ànima del Mas', 'contingut', 'ia'),
  /* Ordre del Mestre (261026_2126; prompt 261026_2130, tasca 1) · La portada de
     «Descàrregues i Aplicacions» (PAGE_COPY.descarregues), com la del Xat. Es
     nomena l'original: el .webp que pinta la pàgina n'és la bessona. */
  e('/assets/uploads/brain/nano_descarregues_app.jpg', 'Portada de Descàrregues', 'contingut', 'ia'),
  e('/assets/uploads/brain/nano_mel_font_roja_1774216345755.png', 'Mel de la Font Roja', 'contingut', 'ia'),
  e('/assets/uploads/brain/nano_mixa_socis_1774215027069.png', 'La Mixa i els socis', 'contingut', 'ia'),
  e('/assets/uploads/brain/nano_oli_oliva_1774198089084.png', 'Oli d’oliva', 'contingut', 'ia'),
  e('/assets/uploads/brain/nano_pedra_seca_1777089570387.webp', 'Pedra seca', 'contingut', 'ia'),
  e('/assets/uploads/brain/nano_versions_ibanez_v1_1_10.webp', 'El tauler de versions del poble', 'contingut', 'ia'),
  e('/assets/uploads/brain/thermodynamics_ai_hardware_1775882083812.png', 'Termodinàmica i maquinari d’IA', 'contingut', 'ia'),
  e('/assets/uploads/brain/xat_portada.webp', 'Portada del Xat', 'contingut', 'ia'),

  /* Ordre del Mestre (30-10-2026; candidatura NLnet NGI Fediversity) · La
     portada i la panoràmica del cos de /page/fediversity (PAGE_COPY.fediversity).
     Es nomena l'original .png de paleta: la .webp que pinta la pàgina n'és la
     bessona, com a Descàrregues. */
  e('/assets/uploads/fediversity-hero.png', 'Portada de la candidatura NLnet', 'contingut', 'ia'),
  e('/assets/uploads/fediversity-maquinaria.png', 'La maquinària de la candidatura NLnet', 'contingut', 'ia'),
  /* Ordres del Mestre del 30-10-2026 (Gauntlet, cicle 2) · La caldera de coure,
     segona il·lustració dins del cos de /page/consola (PAGE_COPY.consola). Es
     nomena l'original .png de paleta: la .webp que pinta la pàgina n'és la
     bessona, com a /page/fediversity. */
  e('/assets/uploads/consola-caldera.png', 'La caldera de la Consola', 'contingut', 'ia'),

  /* Il·lustracions didàctiques d'estil Ibáñez de Patrimoni i Cultura Rural (261107). */
  e('/assets/uploads/patrimoni/anatomia-rural-pou-neu-ibanez.webp', 'Anatomia rural: el Pou de la Neu, l’almàssera i el forn de calç', 'contingut', 'ia', 'la-torre-de-les-macanes'),
  e('/assets/uploads/patrimoni/arbres-monumentals-ibanez.webp', 'Arbres monumentals de les nostres comarques', 'contingut', 'ia', 'la-torre-de-les-macanes'),
  e('/assets/uploads/patrimoni/banc-de-llavors-ibanez.webp', 'Banc de llavors tradicional', 'contingut', 'ia', 'la-torre-de-les-macanes'),
  e('/assets/uploads/patrimoni/herbari-la-torre-ibanez.webp', 'Herbari de La Torre: les 117 plantes del terme', 'contingut', 'ia', 'la-torre-de-les-macanes'),
  e('/assets/uploads/patrimoni/rutes-de-poble-ibanez.webp', 'Rutes de Poble i camins de ferradura', 'contingut', 'ia', 'la-torre-de-les-macanes'),
  e('/assets/uploads/patrimoni/receptes-ibanez.webp', 'Receptes de la cuina tradicional de les nostres comarques', 'contingut', 'ia', 'muro-d-alcoi'),
  /* Onada R23 (14-11-2026) · La portada de l'article «La Veu de Sóc de Poble» (/mur/la-veu-de-soc-de-poble,
     laVeuDeSocDePobleContent.js), vinyeta d'IA; la seua variant social entra per VARIANTS_SOCIALS. */
  e('/assets/mur/la_veu_de_soc_de_poble_nano_v4.webp', 'La Veu de Sóc de Poble: la iaia, el llaurador i el Destil·lador d’Accents', 'contingut', 'ia', 'la-torre-de-les-macanes'),
  /* Onada R25 (14-11-2026) · Les dues vinyetes didàctiques d'IA d'«El Farcellet Digital de Sóc de Poble»
     (/mur/copies-de-seguretat-soc-de-poble, copiesSeguretatSocDePobleContent.js); les variants socials entren per VARIANTS_SOCIALS. */
  e('/assets/mur/copies_seguretat_farcellet_hero.webp', 'El Farcellet Digital de Sóc de Poble: còpia segura davant del núvol de 15 GB plens', 'contingut', 'ia', 'la-torre-de-les-macanes'),
  e('/assets/mur/copies_seguretat_quatre_capes.webp', 'Les quatre capes de custòdia de Sóc de Poble i el calaix de casa', 'contingut', 'ia', 'la-torre-de-les-macanes'),

  /* P0-52 / IDEA-183 (ordres del Mestre del 08-11-2026; R53) · Les imatges de
     l'article del Pou de Neu del Rentonar, al terme de La Torre de les Maçanes:
     sis fotos del Mestre del 17-10-2023, els dos plànols de Josep Mª Segura
     Martí (1987) i la fissura del sostre (Associació El Rentonar, 2020). Totes
     són documents reals ('foto'), sense GPS (OG-7). */

  e('/assets/uploads/companies/mercat/aitana.png', 'Oli verge', 'entitat', 'ia'),
  e('/assets/uploads/companies/mercat/camiseta_portada.png', 'Samarreta', 'entitat', 'ia'),
  e('/assets/uploads/companies/mercat/flowers_bouquet.png', 'Ram de flors', 'entitat', 'ia'),
  e('/assets/uploads/companies/mercat/generic_market.png', 'Hort del mercat', 'entitat', 'ia'),

  e('/assets/uploads/empresa/soc-de-poble/mercat/samarreta-soc-de-poble/01-chica-jersey.png', 'Samarreta Sóc de Poble a la festa', 'entitat', 'ia'),
  e('/assets/uploads/empresa/soc-de-poble/mercat/samarreta-soc-de-poble/02-samarreta-socdepoble-roly-plom-oscur-1024px.png', 'Samarreta Sóc de Poble, gris plom', 'entitat', 'foto'),
  e('/assets/uploads/empresa/soc-de-poble/mercat/samarreta-soc-de-poble/03-young-man-tshirt.png', 'Samarreta Sóc de Poble, un jove', 'entitat', 'ia'),
  e('/assets/uploads/empresa/soc-de-poble/mercat/samarreta-soc-de-poble/04-iaia-tshirt.png', 'Samarreta Sóc de Poble, la iaia', 'entitat', 'ia'),
  e('/assets/uploads/empresa/soc-de-poble/mercat/samarreta-soc-de-poble/05-samarreta-socdepoble-muntanya.jpg', 'Samarreta Sóc de Poble a la muntanya', 'entitat', 'ia'),
  e('/assets/uploads/empresa/soc-de-poble/mercat/samarreta-soc-de-poble/06-group-tshirt.png', 'Samarreta Sóc de Poble, la colla', 'entitat', 'ia'),
  e('/assets/uploads/empresa/soc-de-poble/mercat/samarreta-soc-de-poble/07-rustic-detail.png', 'Samarreta Sóc de Poble, plegada', 'entitat', 'ia'),
  e('/assets/uploads/empresa/soc-de-poble/mercat/samarreta-soc-de-poble/08-javi-llinares-perfil-1024px.jpg', 'Javi Llinares amb la samarreta', 'persona', 'foto'),
  e('/assets/uploads/empresa/soc-de-poble/mercat/samarreta-soc-de-poble/samarreta-socdepoble-verd-638px.jpg', 'Samarreta Sóc de Poble, verda', 'entitat', 'foto'),

  e('/assets/uploads/empresa/soc-de-poble/posts/disseny/0-container.webp', 'Anatomia de Pedra Seca: el contenidor', 'entitat', 'sistema'),
  e('/assets/uploads/empresa/soc-de-poble/posts/disseny/1-header.png', 'Anatomia de Pedra Seca: la capçalera', 'entitat', 'sistema'),
  e('/assets/uploads/empresa/soc-de-poble/posts/disseny/3-content.webp', 'Anatomia de Pedra Seca: el contingut', 'entitat', 'sistema'),
  e('/assets/uploads/empresa/soc-de-poble/posts/disseny/4-secction-header.png', 'Anatomia de Pedra Seca: la capçalera de secció', 'entitat', 'sistema'),
  e('/assets/uploads/empresa/soc-de-poble/posts/disseny/5-section-media.webp', 'Anatomia de Pedra Seca: el mitjà', 'entitat', 'sistema'),
  e('/assets/uploads/empresa/soc-de-poble/posts/disseny/6-section-capucha-identidad.png', 'Anatomia de Pedra Seca: la caputxa d’identitat', 'entitat', 'sistema'),
  e('/assets/uploads/empresa/soc-de-poble/posts/disseny/7-section-title-decoration.png', 'Anatomia de Pedra Seca: la decoració del títol', 'entitat', 'sistema'),
  e('/assets/uploads/empresa/soc-de-poble/posts/el-projecte/art-codig-v3.webp', 'L’art del codi', 'entitat', 'ia'),
  e('/assets/uploads/empresa/soc-de-poble/posts/el-projecte/art-iaia-v4.webp', 'L’art de la IAIA', 'entitat', 'ia'),
  e('/assets/uploads/empresa/soc-de-poble/posts/el-projecte/art-sobirania-v2.webp', 'L’art de la sobirania', 'entitat', 'ia'),
  e('/assets/uploads/empresa/soc-de-poble/posts/el-projecte/art-trellat-v3.webp', 'L’art del trellat', 'entitat', 'ia'),
  e('/assets/uploads/empresa/soc-de-poble/posts/el-projecte/exemple-de-poble-001.png', 'Exemple de poble', 'entitat', 'ia'),
  e('/assets/uploads/empresa/soc-de-poble/posts/el-projecte/nano-banana.webp', 'La Nano Banana', 'entitat', 'ia'),
  e('/assets/uploads/empresa/soc-de-poble/posts/el-projecte/presentacio.jpg', 'Presentació de Sóc de Poble', 'entitat', 'ia'),
  e('/assets/uploads/empresa/soc-de-poble/posts/genotip/portada_genotip.png', 'Portada del Genotip', 'entitat', 'ia'),
  e('/assets/uploads/empresa/soc-de-poble/posts/iaies-mundials/portada_iaies.webp', 'Les iaies del món', 'entitat', 'ia'),

  e('/assets/uploads/ia/10-joanet-serra-xiquet/avatars/joanet-serra-comic.png', 'Joanet Serra', 'ia', 'ia'),
  e('/assets/uploads/ia/11-tio-colau-viajant/avatars/tio-colau-comic.webp', 'Tio Colau', 'ia', 'ia'),
  e('/assets/uploads/ia/05-carla-soriano-doctora/posts/post-carla-salut.png', 'Carla Soriano: la salut', 'ia', 'ia'),
  e('/assets/uploads/ia/06-pepica-la-vall-cuinera/posts/post-pepica-cuina.png', 'Pepica la Vall: la cuina', 'ia', 'ia'),
  e('/assets/uploads/ia/15-marc-el-gall-el-temps/posts/post-gall-meteo.png', 'El Gall: el temps', 'ia', 'ia'),

  e('/assets/uploads/poble/benimassot/img-benimassot-main.jpg', 'Benimassot', 'poble', 'foto', 'benimassot'),
  e('/assets/uploads/poble/la-torre-de-les-macanes/DSC00320.JPG', 'La Torre de les Maçanes (DSC00320)', 'poble', 'foto', 'la-torre-de-les-macanes'),
  e('/assets/uploads/poble/la-torre-de-les-macanes/DSC00410.JPG', 'La Torre de les Maçanes (DSC00410)', 'poble', 'foto', 'la-torre-de-les-macanes'),
  e('/assets/uploads/poble/la-torre-de-les-macanes/DSC01197.JPG', 'La Torre de les Maçanes (DSC01197)', 'poble', 'foto', 'la-torre-de-les-macanes'),
  e('/assets/uploads/poble/la-torre-de-les-macanes/P_20161028_150735.jpg', 'La Torre de les Maçanes, octubre de 2016', 'poble', 'foto', 'la-torre-de-les-macanes'),
  e('/assets/uploads/poble/la-torre-de-les-macanes/P_20161028_153325_SRES.jpg', 'La Torre de les Maçanes, octubre de 2016 (2)', 'poble', 'foto', 'la-torre-de-les-macanes'),
  e('/assets/uploads/poble/la-torre-de-les-macanes/img-la-torre-de-les-ma-anes-main.jpg', 'La Torre de les Maçanes', 'poble', 'foto', 'la-torre-de-les-macanes'),
  e('/assets/uploads/poble/la-torre-de-les-macanes/toponim-la-torre-de-les-macanes-2048px.jpg', 'Topònim de la Torre de les Maçanes', 'poble', 'foto', 'la-torre-de-les-macanes'),
  e('/assets/uploads/poble/penaguila/img-pen-guila-main.jpg', 'Penàguila', 'poble', 'foto', 'penaguila')
]);

/* Els avatars repetits als calaixos de gent/ i ia/: el codi nomena el de
   uploads/avatars. */
const COPIES_DELS_AVATARS = [
  'andreu-soler-comic.png', 'avatar-marc-comic.png', 'avatar_samir_comic.png', 'beatriz-ortega-comic.png', 'carla-soriano_comic.png',
  'el-viatjant.png', 'elena-popova-comic.png', 'flash-comic.png', 'iaia_comic_matriarch.png', 'joan-batiste-comic.png', 'mixa-comic.png',
  'nano-banana-comic.png', 'nano_escola_comic.png', 'nano_salut_comic.png', 'pepica-vall-comic.png', 'vicent-ferris-comic.png'
];
const COPIES_IA = [
  ['02-nano-banana-artiste', 'nano-banana-comic.png'], ['03-vicent-ferris-agronom', 'vicent-ferris-comic.png'],
  ['04-beatriz-ortega-mestra', 'beatriz-ortega-comic.png'], ['05-carla-soriano-doctora', 'carla-soriano-ibanez.png'],
  ['06-pepica-la-vall-cuinera', 'pepica-vall-comic.png'], ['07-andreu-soler-capatas', 'andreu-soler-comic.png'],
  ['08-elena-popova-music', 'elena-popova-comic.png'], ['09-joan-batiste-arxiver', 'joan-batiste-comic.png'],
  ['12-el-ratoli-informatic', 'avatar-ratoli-comic.png'], ['13-flash-carter', 'flash-comic.png'],
  ['14-la-mixa-gestora', 'mixa-comic.png'], ['15-marc-el-gall-el-temps', 'avatar-marc-comic.png']
];

/** Les imatges ràster de public/assets que NO entren al cens, amb el motiu. Tot
 *  /assets/system/ (la interfície) i els SVG en queden fora sense nomenar-los. */
export const EXCLOSES = Object.freeze({
  /* AH-27 · elements documentals i heràldics, més còpies verificades amb SHA-256. */
  "/assets/events/aplec-2023/WhatsApp-Image-2023-01-29-at-21.04.50-1-1024x766.jpeg": "còpia de /assets/events/aplec-2023/WhatsApp-Image-2023-01-29-at-19.24.28-3-1024x766.jpeg",
  "/assets/events/aplec-2023/WhatsApp-Image-2023-01-29-at-21.04.50-7-1024x766.jpeg": "còpia de /assets/events/aplec-2023/WhatsApp-Image-2023-01-29-at-19.27.39-1024x766.jpeg",
  "/assets/events/aplec-2023/WhatsApp-Image-2023-01-29-at-21.04.50-8-1024x769.jpeg": "còpia de /assets/events/aplec-2023/WhatsApp-Image-2023-01-29-at-19.28.07-1024x769.jpeg",
  "/assets/events/aplec-2023/aplec-pel-territori-2023-A4-1900px-1.jpg": "cartell documental de l’Aplec conservat íntegre a l’article; no és una fotografia",
  "/assets/events/aplec-2023/facebook-aplec-pel-territori.jpg": "capçalera social de l’Aplec; no és una fotografia",
  "/assets/events/aplec-2023/logo-coordinadora-circular-300x300.jpg": "logotip o insígnia de l’arxiu editorial de l’Aplec; no és una fotografia",
  "/assets/events/aplec-2023/logo-manifest-de-poble-1024x891.png": "logotip o insígnia de l’arxiu editorial de l’Aplec; no és una fotografia",
  "/assets/events/aplec-2023/logo-rentonar-300x300.png": "logotip o insígnia de l’arxiu editorial de l’Aplec; no és una fotografia",
  "/assets/events/aplec-2023/logo-socdepoble-300x300.png": "logotip o insígnia de l’arxiu editorial de l’Aplec; no és una fotografia",
  "/assets/events/aplec-2023/ponents-aplec-2023-1900px.jpg": "cartell documental de l’Aplec conservat íntegre a l’article; no és una fotografia",
  "/assets/events/aplec-2023/socdepoble_facebook-128x128-1.png": "logotip o insígnia de l’arxiu editorial de l’Aplec; no és una fotografia",
  "/assets/events/aplec-2023/telegram-manifest-de-poble.jpg": "captura documental del grup de Telegram del Manifest de Poble; no és una fotografia",
  "/assets/mur/manifest-de-poble/Manifest_de_Poble_1.webp": "primera pàgina documental del Manifest de Poble, reproduïda íntegra a l’article; no és una fotografia",
  "/assets/mur/manifest-de-poble/logo-manifest-de-poble-retallat.webp": "logotip del Manifest de Poble; no és una fotografia",
  '/assets/uploads/brain/oli_de_la_torre_logo.webp': 'logotip públic d’Oli de La Torre (còpia portable del perfil, Teler 2026-11-03)',
  /* v1.2.17 · Gauntlet R2 (L3R2-04) · La variant social de la portada de la Wiki (1200×630, JPEG
     baseline, 272 474 B, sense APP1), feta amb la recepta de tria-imatge-seo.mjs (posicioY 0,55: les
     quatre cares, el gat i els llibres sencers). Va davant del mapa: quan VARIANTS_SOCIALS
     (config/imatgeSocial.js) la registre, la línia del mapa la reescriu amb el motiu canònic. */
  '/assets/ui/plugins/wikidepoble_vinyeta-social-1200x630.jpg': 'targeta social dedicada de /assets/ui/plugins/wikidepoble_vinyeta.jpg: no és cap foto nova de l’Arxiu',
  /* R-01: derivades socials explícites del mapa canònic, una sola foto a l’Arxiu. */
  ...Object.fromEntries(Object.entries(VARIANTS_SOCIALS).map(([original, social]) => [social, `targeta social dedicada de ${original}: no és cap foto nova de l’Arxiu`])),
  '/assets/ui/plugins/tpv_vinyeta.jpg': 'la mateixa vinyeta en JPEG; el codi només nomena la WebP (registrePlugins.js)',
  /* P1-26 · El mateix fitxer, byte a byte, que l'original de brain/ (el que
     nomenen el cens i agentsSeed.js); la .webp germana en seguix l'estat. */
  '/assets/fotos/iaia_maria_avatar_mobil.png': 'còpia de /assets/uploads/brain/iaia_maria_avatar_mobil.png',
  '/assets/uploads/avatars/el-viatjant.png': 'còpia de /assets/fotos/el-viatjant.png',
  '/assets/uploads/avatars/iaia_comic_matriarch.png': 'còpia de /assets/fotos/iaia-maria.png',
  '/assets/uploads/avatars/javi-llinares-foto_perfil-01.jpg': 'còpia de /assets/fotos/javi-llinares-perfil-1200px.jpg',
  '/assets/uploads/avatars/nano_sessio_treball.png': 'còpia de /assets/events/nano_sessio_treball.png',
  '/assets/uploads/avatars/avatar_samir_comic.png': 'còpia de /assets/uploads/brain/hero_serrella_comic_1774709602282.png',
  ...Object.fromEntries(COPIES_DELS_AVATARS.map((nom) => [`/assets/uploads/gent/avatars/${nom}`, 'còpia de l’avatar de /assets/uploads/avatars/'])),
  ...Object.fromEntries(COPIES_IA.map(([calaix, nom]) => [`/assets/uploads/ia/${calaix}/avatars/${nom}`, 'còpia de l’avatar de /assets/uploads/avatars/'])),
  '/assets/uploads/gent/javi-llinares/avatars/javi-llinares-perfil-1200px.jpg': 'còpia de /assets/fotos/javi-llinares-perfil-1200px.jpg',
  '/assets/uploads/gent/javi-llinares/avatars/javi-llinares-perfil-1600px.webp': 'la mateixa foto de perfil a més resolució',
  /* P1-70 (marató nocturna 261101, T5.2) · La miniatura de les cares del xat
     (AGENTS_MAP.JAVI.avatar_miniatura); la seua .webp germana en seguix l'estat. */
  '/assets/fotos/javi-llinares-256x256.jpg': 'la mateixa foto de perfil en miniatura de 256 px per a les cares del xat',
  '/assets/uploads/brain/avatar_ratoli_comic_1778960942888.webp': 'còpia de /assets/uploads/avatars/avatar-ratoli-comic.png',
  '/assets/uploads/brain/cuc-de-pi-poster.png': 'còpia de /assets/uploads/brain/thermodynamics_ai_hardware_1775882083812.png',
  '/assets/uploads/brain/nano_astronauta_esmorzar_1773441997380.webp': 'còpia de /assets/uploads/brain/hero_panoramic_rural_view_1774720664221.png',
  '/assets/uploads/brain/nano_mercat_llaurador_1774197050578.png': 'còpia de /assets/nano_cards/mercat_nano_card.webp',
  /* Pla 261022_1645 (ordre del Mestre) · Abans s'excloïa el .png i es quedava el JPEG; ara el
     canònic és el .png, que és al cens, i el .jpg duplicat ja no és a public/. */
  '/assets/uploads/grup/el-rentonar/avatars/logo-rentonar-socdepoble-1600-c.jpg': 'logotip',
  '/assets/uploads/poble/la-torre-de-les-macanes/gentdelatorre-logo-bn-q.png': 'logotip',
  '/assets/uploads/poble/la-torre-de-les-macanes/gentdelatorre-logo-bn-r-trans.png': 'logotip',
  '/assets/uploads/poble/la-torre-de-les-macanes/gentdelatorre-logo-bn-r.png': 'logotip',
  '/assets/uploads/empresa/soc-de-poble/posts/el-projecte/antigravity-badge.webp': 'insígnia d’una eina (logotip)',
  /* Ordre del Mestre (18-10-2026, relleu del Pla 2000, punt 5; Gemini 2030,
     A3.1) · La captura fòssil de la barra lateral antiga (v10.38.20, amb el
     botó «+ CONNECTAR» d'abans): cap article no la fa servir i l'Arxiu la
     pintava com una foto «de l'arxiu». El fitxer es queda a public/. */
  '/assets/uploads/empresa/soc-de-poble/posts/disseny/2-sidebar.png': 'captura fòssil de la barra lateral antiga: ja no ensenya la interfície vigent',
  /* Ordre del Mestre (18-10-2026, relleu del Pla 2000, punt 5) · Les imatges
     d'OpenGraph de La Torre: targetes socials, no fotos de l'Arxiu. */
  ...Object.fromEntries([
    '/assets/towns/la-torre-de-les-macanes/og-la-torre-1200x630.jpg',
    /* Pla 261022_1645 (ordre del Mestre) · De mapa_cuadrat_halo es queda el .png (canònic); el .jpg ja no és a public/. */
    ...['apaisat.jpg', 'classic.jpg', 'foto.jpg', 'mapa_apaisat.jpg', 'mapa_cuadrat_blanc.jpg',
      'mapa_cuadrat_halo.png', 'verd_net.jpg'].map((nom) => `/assets/uploads/poble/la-torre-de-les-macanes/og_gentdelatorre_${nom}`)
  ].map((src) => [src, 'targeta social (OpenGraph): no és cap foto de l’Arxiu'])),
  /* Onada R14 · El receptari «Què dinem?» (Muro, 2019): les làmines del llibre que pinten /page/receptes i
     /receptes/:slug (src/data/patrimoni/queDinem.js) i la seua portada social, que només va al <head>. Són pàgines
     d'un llibre amb permís d'ús, no fotos de l'Arxiu. Rangs de pàgines del llibre: fora les pàgines sense làmina de
     recepta (55, 88, 115, 126, 138 i 156) i la foto de grup de la 163, que no es publica. */
  ...Object.fromEntries([[9, 54], [56, 87], [89, 114], [116, 125], [127, 137], [139, 155], [157, 162]]
    .flatMap(([de, a]) => Array.from({ length: a - de + 1 }, (_, i) => `/assets/uploads/patrimoni/que-dinem/p${String(de + i).padStart(3, '0')}.webp`))
    .map((src) => [src, 'làmina del llibre «Què dinem?» (receptari amb permís d’ús): no és cap foto de l’Arxiu'])),
  '/assets/uploads/patrimoni/que-dinem/p090-social-1200x630.jpg': 'targeta social (OpenGraph) de /page/receptes: només per al <head>',
  '/assets/uploads/patrimoni/portada_que_dinem_muro.webp': 'portada del llibre «Què dinem?» (receptari amb permís d’ús): no és cap foto de l’Arxiu',
  /* v1.2.28 · C5 · La Hero 16:9 de la portada unificada d'Arbres: un retall de la portada original de 2007, que ja és al
     registre de l'import (/assets/importacio-wp/wp-bbea29b1a5ee6a107f93e5e8-1eda742e92b4501f.jpg). */
  '/assets/uploads/patrimoni/arbres-monumentals-portada-2007-16x9.webp': 'portada del Catàleg d’Arbres de 2007 (Pedro Ferrer Rodriguez amb l’Associació El Rentonar, amb permís d’ús), retall 16:9 de /assets/importacio-wp/wp-bbea29b1a5ee6a107f93e5e8-1eda742e92b4501f.jpg: no és cap foto de l’Arxiu',
  /* P0-108 + P0-111 · Catàleg d’Arbres Emblemàtics i Monumentals de La Torre de les Maçanes
     (Associació El Rentonar · estudi tècnic de Pedro Ferrer Rodriguez, 2007–2020): fotografies
     documentals del llibre catalogat a /page/arbres-monumentals amb permís d’ús, tractades com
     «Què dinem?» fora de la galeria general de l’Arxiu. */
  ...Object.fromEntries([
    'arbre-01-albers-blancs-del-pont-2007.webp', 'arbre-01-albers-blancs-del-pont-2020.webp', 'arbre-01-albers-blancs-del-pont-detall-2007.webp',
    'arbre-02-alborc-del-xipreret-2007.webp', 'arbre-02-alborc-del-xipreret-detall-2007.webp',
    'arbre-03-carrasca-de-la-foia-blanca-2007.webp', 'arbre-03-carrasca-de-la-foia-blanca-detall-2007.webp',
    'arbre-04-carrasca-de-la-zurca-2007.webp', 'arbre-04-carrasca-de-la-zurca-detall-2007.webp',
    'arbre-05-carrasca-de-nofre-2007.webp', 'arbre-05-carrasca-de-nofre-detall-2007.webp',
    'arbre-06-carrasca-del-buitre-2007.webp', 'arbre-06-carrasca-del-buitre-detall-2007.webp',
    'arbre-07-carrasca-del-moral-2007.webp', 'arbre-07-carrasca-del-moral-detall-2007.webp',
    'arbre-08-fleixos-del-barranc-d-horta-2007.webp', 'arbre-08-fleixos-del-barranc-d-horta-detall-2007.webp',
    'arbre-09-ginebre-de-mitja-orella-2007.webp', 'arbre-09-ginebre-de-mitja-orella-detall-2007.webp',
    'arbre-10-llorer-de-villa-maria-2007.webp', 'arbre-10-llorer-de-villa-maria-detall-2007.webp',
    'arbre-11-oms-de-la-placa-de-l-esglesia-2007.webp', 'arbre-11-oms-de-la-placa-de-l-esglesia-2020.webp', 'arbre-11-oms-de-la-placa-de-l-esglesia-detall-2007.webp',
    'arbre-12-pi-de-la-foia-boix-2007.webp', 'arbre-12-pi-de-la-foia-boix-detall-2007.webp',
    'arbre-13-pi-del-mas-de-pipa-2007.webp', 'arbre-13-pi-del-mas-de-pipa-detall-2007.webp',
    'arbre-14-pi-del-pla-verd-2007.webp', 'arbre-14-pi-del-pla-verd-2020.webp', 'arbre-14-pi-del-pla-verd-detall-2007.webp',
    'arbre-15-pi-dels-arrendaors-2007.webp', 'arbre-15-pi-dels-arrendaors-detall-2007.webp',
    'arbre-16-roures-de-nofre-2007.webp', 'arbre-16-roures-de-nofre-detall-2007.webp',
    'arbre-17-xiprer-de-la-foia-2007.webp', 'arbre-17-xiprer-de-la-foia-2020.webp', 'arbre-17-xiprer-de-la-foia-detall-2007.webp',
    'arbre-18-xiprers-del-calvari-2007.webp', 'arbre-18-xiprers-del-calvari-2020.webp', 'arbre-18-xiprers-del-calvari-detall-2007.webp',
    'arbre-19-xiprers-del-cementeri-2007.webp', 'arbre-19-xiprers-del-cementeri-2020.webp', 'arbre-19-xiprers-del-cementeri-detall-2007.webp'
  ].map((nom) => [`/assets/uploads/patrimoni/arbres-2020/${nom}`, 'fotografia documental del Catàleg d’Arbres 2020 (Associació El Rentonar · Pedro Ferrer Rodriguez, amb permís d’ús): sèrie de /page/arbres-monumentals']))
});

/* El camí de l'original que nomena el motiu d'una còpia: «còpia de /assets/…»
   o «còpia de l’avatar de /assets/uploads/avatars/» (la carpeta: l'original
   porta el mateix nom de fitxer que la còpia). Cap altre motiu en nomena. */
const originalDe = (copia, motiu) => {
  const trossos = /^còpia de (?:l’avatar de )?(\/assets\/\S+)$/.exec(motiu);
  if (!trossos) return null;
  return trossos[1].endsWith('/') ? `${trossos[1]}${copia.split('/').pop()}` : trossos[1];
};
const SRCS_DEL_CENS = new Set(CENS_IMATGES.map((entrada) => entrada.src));

/** Revisió adversarial del 261016 · Les còpies d'EXCLOSES amb el seu original
 *  del cens ({ còpia: original }), per a la fusió de l'Arxiu (mediaContent.js ·
 *  fusionaMitjans): un mitjà del port que porta la còpia (la fila remota porta
 *  /assets/uploads/gent/javi-llinares/avatars/javi-llinares-perfil-1200px.jpg)
 *  ja és l'original, i el cens no torna a afegir la mateixa foto amb un altre
 *  camí. Només les còpies que nomenen el seu original, i l'original és al cens. */
export const ALIES_DEL_CENS = Object.freeze(Object.fromEntries(
  Object.entries(EXCLOSES)
    .map(([copia, motiu]) => [copia, originalDe(copia, motiu)])
    .filter(([, original]) => original && SRCS_DEL_CENS.has(original))
));

/** L'id d'una entrada del cens, estable i apte per a ?foto=: «cens-» i el camí
 *  sense /assets/ ni l'extensió, amb guions. */
export function idDelCens(src) {
  const cami = String(src || '').replace(/^\/assets\//, '').replace(/\.[A-Za-z0-9]+$/, '');
  return `cens-${cami.replace(/[^A-Za-z0-9]+/g, '-').replace(/^-+|-+$/g, '').toLowerCase()}`;
}

/** Les entrades del cens amb la forma dels mitjans de l'Arxiu visual
 *  (mediaContent.js): sense data ni article, de l'arxiu. */
export function mitjansDelCens(cens = CENS_IMATGES) {
  return cens.map((entrada) => ({
    id: idDelCens(entrada.src),
    title: entrada.titol,
    src: entrada.src,
    kind: 'image',
    tag: 'Arxiu',
    origen: entrada.origen,
    ambit: entrada.ambit,
    ...(entrada.poble ? { poble: entrada.poble } : {}),
    ...metadadesDeCommons(entrada.creditCommons),
    sectionId: 'multimedia'
  }));
}

/** P1-29 (D10/D12 · Lot 4) · Els tres fitxers vectorials SVG de `public/assets/`
 *  (fora de `system/`) que resten fora del cens ràster, amb el seu origen i
 *  consumidors explícits (inclosa la insígnia NGI Fediversity incorporada a la
 *  Ronda 1, `dbc5a1c14`). */
export const SVG_DOCUMENTATS_ARXIU = Object.freeze({
  '/assets/cc-by-nc-sa.svg': Object.freeze({
    ambit: 'contingut',
    commit: 'historic',
    motiu: 'insígnia vectorial Creative Commons CC BY-NC-SA 4.0; cap mòdul de l’App la carrega en temps d’execució: només la cita la prova del service worker',
    consumidors: Object.freeze(['src/pwa/sw.test.js'])
  }),
  '/assets/uploads/empresa/soc-de-poble/avatars/logo-socdepoble-cuadrat-verd.svg': Object.freeze({
    ambit: 'entitat',
    commit: 'historic',
    motiu: 'logotip vectorial institucional quadrat de Sóc de Poble; còpia idèntica de /assets/system/ui/logo-socdepoble-cuadrat-verd.svg: cap mòdul la cita',
    consumidors: Object.freeze([])
  }),
  '/assets/uploads/ngi-fediversity-tag.svg': Object.freeze({
    ambit: 'entitat',
    commit: 'dbc5a1c14',
    motiu: 'insígnia vectorial NGI Fediversity per a la pàgina institucional /fediversity',
    consumidors: Object.freeze(['src/sections/text/pageContent.js'])
  }),
  /* v1.2.29 · KIT3 de Codex (costura de Claude) · Els cinc mapes comarcals locals de /comarca/:slug. */
  '/assets/comarques/el-comtat.svg': Object.freeze({
    ambit: 'poble',
    commit: 'v1.2.29-kit3',
    motiu: 'mapa comarcal local de el Comtat (Joan M. Borràs, ebrenc, CC BY-SA 2.5, original de Wikimedia Commons byte a byte, amb .svg.license REUSE i SHA-256 al catàleg Tellado); el carrega /comarca/:slug amb gest opt-in',
    consumidors: Object.freeze(['src/sections/pobles/PaginaComarca.jsx'])
  }),
  '/assets/comarques/l-alacanti.svg': Object.freeze({
    ambit: 'poble',
    commit: 'v1.2.29-kit3',
    motiu: 'mapa comarcal local de l’Alacantí (Joan M. Borràs, ebrenc, CC BY-SA 2.5, original de Wikimedia Commons byte a byte, amb .svg.license REUSE i SHA-256 al catàleg Tellado); el carrega /comarca/:slug amb gest opt-in',
    consumidors: Object.freeze(['src/sections/pobles/PaginaComarca.jsx'])
  }),
  '/assets/comarques/l-alcoia.svg': Object.freeze({
    ambit: 'poble',
    commit: 'v1.2.29-kit3',
    motiu: 'mapa comarcal local de l’Alcoià (Joan M. Borràs, ebrenc, CC BY-SA 2.5, original de Wikimedia Commons byte a byte, amb .svg.license REUSE i SHA-256 al catàleg Tellado); el carrega /comarca/:slug amb gest opt-in',
    consumidors: Object.freeze(['src/sections/pobles/PaginaComarca.jsx'])
  }),
  '/assets/comarques/la-marina-alta.svg': Object.freeze({
    ambit: 'poble',
    commit: 'v1.2.29-kit3',
    motiu: 'mapa comarcal local de la Marina Alta (Joan M. Borràs, ebrenc, CC BY-SA 2.5, original de Wikimedia Commons byte a byte, amb .svg.license REUSE i SHA-256 al catàleg Tellado); el carrega /comarca/:slug amb gest opt-in',
    consumidors: Object.freeze(['src/sections/pobles/PaginaComarca.jsx'])
  }),
  '/assets/comarques/la-marina-baixa.svg': Object.freeze({
    ambit: 'poble',
    commit: 'v1.2.29-kit3',
    motiu: 'mapa comarcal local de la Marina Baixa (Joan M. Borràs, ebrenc, CC BY-SA 2.5, original de Wikimedia Commons byte a byte, amb .svg.license REUSE i SHA-256 al catàleg Tellado); el carrega /comarca/:slug amb gest opt-in',
    consumidors: Object.freeze(['src/sections/pobles/PaginaComarca.jsx'])
  })
});

/** P1-29 (D10/D12 · Lot 4) · Traçabilitat explícita dels mitjans incorporats o
 *  regenerats a la Ronda 1 (`e7b05b3a5`, `80d406b60`, `dbc5a1c14`), amb el seu
 *  `assetId`, commit d'origen, bessona WebP, variant social 1200×630 (si n'hi ha)
 *  i consumidors de codi. */
const tracaRonda1 = (src, commit, bessonaWebp, variantSocial, consumidors) => Object.freeze({
  src,
  assetId: idDelCens(src),
  commit,
  bessonaWebp,
  variantSocial,
  consumidors: Object.freeze(consumidors)
});

export const TRAZABILITAT_RONDA1_CENS = Object.freeze({
  '/assets/nano_cards/govern_requeriments_nano_card.jpg': tracaRonda1(
    '/assets/nano_cards/govern_requeriments_nano_card.jpg',
    '80d406b60',
    '/assets/nano_cards/govern_requeriments_nano_card.webp',
    '/assets/nano_cards/govern_requeriments_nano_card-social-1200x630.jpg',
    ['src/sections/consola/imatgesConsola.js', 'src/sections/multimedia/censImatges.js']
  ),
  '/assets/nano_cards/govern_balanc_nano_card.jpg': tracaRonda1(
    '/assets/nano_cards/govern_balanc_nano_card.jpg',
    '80d406b60',
    '/assets/nano_cards/govern_balanc_nano_card.webp',
    '/assets/nano_cards/govern_balanc_nano_card-social-1200x630.jpg',
    ['src/sections/consola/imatgesConsola.js', 'src/sections/multimedia/censImatges.js']
  ),
  '/assets/nano_cards/govern_certificacio_nano_card.jpg': tracaRonda1(
    '/assets/nano_cards/govern_certificacio_nano_card.jpg',
    '80d406b60',
    '/assets/nano_cards/govern_certificacio_nano_card.webp',
    '/assets/nano_cards/govern_certificacio_nano_card-social-1200x630.jpg',
    ['src/sections/consola/imatgesConsola.js', 'src/sections/multimedia/censImatges.js']
  ),
  '/assets/nano_cards/govern_comunicacio_nano_card.jpg': tracaRonda1(
    '/assets/nano_cards/govern_comunicacio_nano_card.jpg',
    '80d406b60',
    '/assets/nano_cards/govern_comunicacio_nano_card.webp',
    '/assets/nano_cards/govern_comunicacio_nano_card-social-1200x630.jpg',
    ['src/sections/consola/imatgesConsola.js', 'src/sections/multimedia/censImatges.js']
  ),
  '/assets/nano_cards/animalets_nano_card.jpg': tracaRonda1(
    '/assets/nano_cards/animalets_nano_card.jpg',
    'e7b05b3a5',
    '/assets/nano_cards/animalets_nano_card.webp',
    '/assets/nano_cards/animalets_nano_card-social-1200x630.jpg',
    ['src/sections/multimedia/censImatges.js', 'src/sections/multimedia/legacyMedia.js']
  ),
  '/assets/nano_cards/cervell_nano_card.jpg': tracaRonda1(
    '/assets/nano_cards/cervell_nano_card.jpg',
    'e7b05b3a5',
    '/assets/nano_cards/cervell_nano_card.webp',
    '/assets/nano_cards/cervell_nano_card-social-1200x630.jpg',
    /* v1.2.8 · Gemini R32.9 (lot 03) dona /consola/agents la vinyeta snippet_nano_card: la Consola ja no la cita. */
    ['src/sections/multimedia/censImatges.js', 'src/sections/multimedia/legacyMedia.js']
  ),
  '/assets/nano_cards/gestoria_nano_card.jpg': tracaRonda1(
    '/assets/nano_cards/gestoria_nano_card.jpg',
    'e7b05b3a5',
    '/assets/nano_cards/gestoria_nano_card.webp',
    null,
    ['src/sections/multimedia/censImatges.js', 'src/sections/multimedia/legacyMedia.js']
  ),
  '/assets/nano_cards/lector_rss_nano_card.jpg': tracaRonda1(
    '/assets/nano_cards/lector_rss_nano_card.jpg',
    'e7b05b3a5',
    '/assets/nano_cards/lector_rss_nano_card.webp',
    '/assets/nano_cards/lector_rss_nano_card-social-1200x630.jpg',
    ['src/sections/consola/imatgesConsola.js', 'src/sections/multimedia/censImatges.js', 'src/sections/multimedia/legacyMedia.js']
  ),
  '/assets/ui/plugins/cervell_vinyeta.jpg': tracaRonda1(
    '/assets/ui/plugins/cervell_vinyeta.jpg',
    'dbc5a1c14',
    '/assets/ui/plugins/cervell_vinyeta.webp',
    '/assets/ui/plugins/cervell_vinyeta-social-1200x630.jpg',
    ['src/sections/consola/imatgesConsola.js', 'src/sections/text/pageContent.js']
  ),
  '/assets/ui/plugins/consola_vinyeta.jpg': tracaRonda1(
    '/assets/ui/plugins/consola_vinyeta.jpg',
    'dbc5a1c14',
    '/assets/ui/plugins/consola_vinyeta.webp',
    '/assets/ui/plugins/consola_vinyeta-social-1200x630.jpg',
    ['src/sections/consola/imatgesConsola.js', 'src/sections/text/pageContent.js']
  ),
  '/assets/ui/plugins/disseny_vinyeta.jpg': tracaRonda1(
    '/assets/ui/plugins/disseny_vinyeta.jpg',
    'dbc5a1c14',
    '/assets/ui/plugins/disseny_vinyeta.webp',
    null,
    ['src/sections/disseny/cataleg/detalls/EspecimenPanell.jsx', 'src/sections/multimedia/censImatges.js']
  ),
  '/assets/ui/plugins/fedivers_vinyeta.webp': tracaRonda1(
    '/assets/ui/plugins/fedivers_vinyeta.webp',
    'dbc5a1c14',
    '/assets/ui/plugins/fedivers_vinyeta.webp',
    '/assets/ui/plugins/fedivers_vinyeta-social-1200x630.jpg',
    ['src/sections/text/pageContent.js', 'src/sections/multimedia/censImatges.js']
  ),
  '/assets/uploads/consola-caldera.png': tracaRonda1(
    '/assets/uploads/consola-caldera.png',
    'dbc5a1c14',
    '/assets/uploads/consola-caldera.webp',
    null,
    ['src/sections/text/pageContent.js', 'src/sections/multimedia/censImatges.js']
  ),
  '/assets/uploads/fediversity-hero.png': tracaRonda1(
    '/assets/uploads/fediversity-hero.png',
    'dbc5a1c14',
    '/assets/uploads/fediversity-hero.webp',
    '/assets/uploads/fediversity-hero-social-1200x630.jpg',
    ['src/sections/text/pageContent.js', 'src/sections/multimedia/censImatges.js']
  ),
  '/assets/uploads/fediversity-maquinaria.png': tracaRonda1(
    '/assets/uploads/fediversity-maquinaria.png',
    'dbc5a1c14',
    '/assets/uploads/fediversity-maquinaria.webp',
    null,
    ['src/sections/text/pageContent.js', 'src/sections/multimedia/censImatges.js']
  ),
  '/assets/uploads/brain/ibanez_pedra_seca_design_1780873465211.png': tracaRonda1(
    '/assets/uploads/brain/ibanez_pedra_seca_design_1780873465211.png',
    'dbc5a1c14',
    '/assets/uploads/brain/ibanez_pedra_seca_design_1780873465211.webp',
    '/assets/uploads/brain/ibanez_pedra_seca_design_1780873465211-social-1200x630.jpg',
    ['src/sections/text/pageContent.js', 'src/sections/multimedia/censImatges.js']
  ),
  /* v1.2.17 · Gauntlet R2 (L3R2-04) · La portada de la Wiki ja és la vinyeta (PAGE_COPY.wikidepoble):
     pageContent.js no cita el Genotip. Es queda a l'Arxiu i al mapa de variants socials (imatgeSocial.js). */
  '/assets/uploads/empresa/soc-de-poble/posts/genotip/portada_genotip.png': tracaRonda1(
    '/assets/uploads/empresa/soc-de-poble/posts/genotip/portada_genotip.png',
    'dbc5a1c14',
    '/assets/uploads/empresa/soc-de-poble/posts/genotip/portada_genotip.webp',
    '/assets/uploads/empresa/soc-de-poble/posts/genotip/portada_genotip-social-1200x630.jpg',
    ['src/config/imatgeSocial.js', 'src/sections/multimedia/censImatges.js']
  )
});

/** P1-29 (D10/D12 · Lot 4) · Les cinc parelles d'entrades dins de `CENS_IMATGES`
 *  que compartixen els mateixos bytes (SHA-256 idèntic) per raons històriques o
 *  de regeneració a sang a la Ronda 1 (`e7b05b3a5` / `dbc5a1c14`), acreditades
 *  explícitament perquè cap duplicat ocult puga entrar a `CENS_IMATGES` sense
 *  declaració. */
export const PARES_IDENTIQUES_ACREDITADES_CENS = Object.freeze([
  Object.freeze({
    primaria: '/assets/ui/plugins/cervell_vinyeta.jpg',
    secundaria: '/assets/nano_cards/cervell_nano_card.jpg',
    assetIdPrimari: idDelCens('/assets/ui/plugins/cervell_vinyeta.jpg'),
    assetIdSecundari: idDelCens('/assets/nano_cards/cervell_nano_card.jpg'),
    commit: 'e7b05b3a5+dbc5a1c14',
    motiu: 'regenerades a sang (1024×1024, B4) des de la mateixa il·lustració del Cervell Mecànic; la vinyeta servix Explorador (.webp) i la nano card servix Agents (.jpg)'
  }),
  Object.freeze({
    primaria: '/assets/towns/la-torre-de-les-macanes/1.jpg',
    secundaria: '/assets/uploads/poble/la-torre-de-les-macanes/img-la-torre-de-les-ma-anes-main.jpg',
    assetIdPrimari: idDelCens('/assets/towns/la-torre-de-les-macanes/1.jpg'),
    assetIdSecundari: idDelCens('/assets/uploads/poble/la-torre-de-les-macanes/img-la-torre-de-les-ma-anes-main.jpg'),
    commit: 'historic',
    motiu: 'fotografia principal de La Torre de les Maçanes conservada a towns/ i al calaix d’uploads/poble/'
  }),
  Object.freeze({
    primaria: '/assets/towns/penaguila/1.jpg',
    secundaria: '/assets/uploads/poble/penaguila/img-pen-guila-main.jpg',
    assetIdPrimari: idDelCens('/assets/towns/penaguila/1.jpg'),
    assetIdSecundari: idDelCens('/assets/uploads/poble/penaguila/img-pen-guila-main.jpg'),
    commit: 'historic',
    motiu: 'fotografia principal de Penàguila conservada a towns/ i al calaix d’uploads/poble/'
  }),
  Object.freeze({
    primaria: '/assets/uploads/brain/hero_panoramic_rural_view_1774720664221.png',
    secundaria: '/assets/uploads/empresa/soc-de-poble/posts/el-projecte/exemple-de-poble-001.png',
    assetIdPrimari: idDelCens('/assets/uploads/brain/hero_panoramic_rural_view_1774720664221.png'),
    assetIdSecundari: idDelCens('/assets/uploads/empresa/soc-de-poble/posts/el-projecte/exemple-de-poble-001.png'),
    commit: 'historic',
    motiu: 'panoràmica rural de brain/ reutilitzada com a il·lustració de l’article El Projecte'
  }),
  Object.freeze({
    primaria: '/assets/uploads/companies/mercat/camiseta_portada.png',
    secundaria: '/assets/uploads/empresa/soc-de-poble/mercat/samarreta-soc-de-poble/06-group-tshirt.png',
    assetIdPrimari: idDelCens('/assets/uploads/companies/mercat/camiseta_portada.png'),
    assetIdSecundari: idDelCens('/assets/uploads/empresa/soc-de-poble/mercat/samarreta-soc-de-poble/06-group-tshirt.png'),
    commit: 'historic',
    motiu: 'portada històrica de la samarreta al Mercat i peça 06 de la galeria del producte'
  })
]);
