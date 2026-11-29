/**
 * paginaDeText.js — T71 · Una pàgina de text de Sóc de Poble (PAGE_COPY o
 * pageCopy del contingut core), resolta i pintada d'una sola manera.
 *
 *   · propsDePaginaDeText: les props que TextSection passa a la UniversalPage
 *     (títol, subtítol, entradilla, hero resolt, etiquetes, drets i data). Les
 *     comparteix el lector de connexions (notes/ConnexioDetall.jsx): una
 *     connexió a /anima es llig igual que /anima; /iaia i /ia, les rutes
 *     velles del manifest, es conserven com a àlies (Bloc 3.6.3).
 *   · pageKeyDeRuta i paginaDeRuta: de la ruta desada en connectar a la clau
 *     i a la pàgina, amb la mateixa precedència que les rutes de veres
 *     (TextRoute a App.jsx i PageDetailSection).
 *   · rutaVigentDePagina: la ruta on viu hui eixa pàgina (/iaia i /ia del
 *     manifest → /anima), per a obrir-la i compartir-la.
 *
 * Només es resol una ruta que és de veres una pàgina de text:
 *   · una secció de config/sections.js amb kind 'text' i pageKey propi. Les
 *     que no en porten (/connectar, /control, /realitat) tenen component
 *     propi, i /disseny, encara que en porta, munta DesignSection (App.jsx),
 *     no PAGE_COPY.disseny: el lector mostraria una pàgina que no és la de la
 *     ruta. Totes quatre queden fora;
 *   · /page/:slug, amb la redirecció de PageDetailSection: un slug amb ruta
 *     canònica es resol per eixa ruta (/page/disseny cau fora, com /disseny).
 * La query i el fragment no canvien la pàgina (TextRoute no els llig). Les
 * claus són sempre pròpies (Object.hasOwn): «constructor» no és cap pàgina.
 *
 * Pur: sense React ni xarxa. La ruta ve de dades desades i es torna a validar.
 */
import { SECTIONS } from '../../config/sections.js';
import { esRutaInterna, resolvePageSlugPath } from '../../config/navigation.js';
import { resolveAsset } from '../../config/assetResolver.js';
import {
  COPYRIGHT_NODE_ZERO,
  COPYRIGHT_SDP,
  COPYRIGHT_SDP_EDITORIAL,
  COPYRIGHT_VIQUIPEDIA,
} from '../../components/universal/editorial.js';
import {
  esFontWikimediaCommons,
  esFotoMacMiniNodeZero,
  esImatgeDelNodeZero,
  esImatgeNoIaia,
  netejaCreditVisibleCommons,
} from '../../utils/atribucioImatgeSistema.js';
import { dataRealPaginaSistema, marcaRevisioVisible } from '../../config/datesModificacioPagines.js';
import { esAppNativa } from '../../config/origenPublic.js';
import { esPaginaVisible } from '../../config/systemPages.js';
import { HERO_PER_DEFECTE } from '../../config/imatgeSocial.js';
import { PAGE_COPY } from './pageContent.js';
import { paginaPerAppNativa } from './perAppNativa.js';
import { revisaPaginaSistema } from '../../data/revisionsEditorialsDelNavegador.js';

/** Rutes de kind 'text' que no pinta TextSection: mai es resolen ací. */
export const RUTES_SENSE_PAGINA_DE_TEXT = Object.freeze(['/disseny', '/connectar', '/control', '/realitat']);

/* Onada 3 (P2) · La portada de reserva (HERO_PER_DEFECTE) viu a public/, que
   és el que viatja al paquet.
   Pla 261027_1154 (P1-61) · La constant viu ara a config/imatgeSocial.js, amb
   el mateix camí: el selector de la imatge social la reconeix com a reserva
   (una pàgina que només la porta no té cap imatge pròpia). L'alt es queda
   ací. */
const ALT_PER_DEFECTE = "Panoràmica d'un poble fictici";

/**
 * Les props de la UniversalPage d'una pàgina de text, les mateixes que
 * TextSection ha passat sempre. Sense les del marc (logos, chrome i barra),
 * que posa qui la munta.
 */
function dretsDePortadaPaginaSistema(page) {
  if (typeof page.copyright === 'string' && page.copyright.trim()) {
    return netejaCreditVisibleCommons(page.copyright.trim());
  }
  const src = String(page.image || HERO_PER_DEFECTE).trim();
  if (esImatgeDelNodeZero(src)) return COPYRIGHT_NODE_ZERO;
  if (esFotoMacMiniNodeZero(src)) {
    return `Foto: Javi Llinares · ${COPYRIGHT_SDP_EDITORIAL} · Node 0`;
  }
  if (esFontWikimediaCommons(src) || /\/assets\/towns\//iu.test(src)) {
    return COPYRIGHT_VIQUIPEDIA;
  }
  if (esImatgeNoIaia(src)) return COPYRIGHT_SDP_EDITORIAL;
  return COPYRIGHT_SDP;
}

export function propsDePaginaDeText(page, pageKey, t) {
  return {
    title: page.title,
    subtitle: page.subtitle,
    lead: page.lead,
    heroImage: resolveAsset(page.image || HERO_PER_DEFECTE),
    heroAlt: page.imageAlt || ALT_PER_DEFECTE,
    ...(page.image && page.imageWidth != null && page.imageHeight != null
      ? { heroWidth: page.imageWidth, heroHeight: page.imageHeight } : {}),
    ...(page.imageFetchPriority === 'high' ? { heroFetchPriority: 'high' } : {}),
    labels: page.labels || [
      { text: String(pageKey).toUpperCase(), className: 'sdp-badge-system' },
      { text: t?.('section.text.page', 'Pàgina') || 'Pàgina', className: 'sdp-badge-category' }
    ],
    copyright: dretsDePortadaPaginaSistema(page),
    /* T51 + IDEA-386 · la data real de la pàgina: la de creació del seu copy
       (PAGE_COPY, o la pàgina del contingut core) o, si és posterior, la de la
       seua última modificació o revisió humana real que es veu a la pàgina
       (marcaRevisioVisible). Sense font, cap (D6). */
    ...dataRealPaginaSistema(page)
  };
}

/* El camí de la ruta: sense query ni fragment i sense barra final. */
function camiDe(ruta) {
  if (!esRutaInterna(ruta)) return '';
  const cami = ruta.split(/[?#]/)[0].replace(/\/+$/, '');
  return cami || '/';
}

/* Gauntlet 261016_1530 (Bloc 3.6.3) · El manifest «L'Ànima de la IAIA»
   (PAGE_ROUTE_MAP.anima, /anima) i les dues rutes per on ha passat abans. */
const CLAU_DEL_MANIFEST = 'anima';
const RUTES_VELLES_DEL_MANIFEST = Object.freeze(['/ia', '/iaia']);

const propia = (taula, clau) => (taula && typeof taula === 'object' && Object.hasOwn(taula, clau) ? taula[clau] : null);

/* El slug de /page/:slug, descodificat; '' si no ho és o no es pot llegir. */
function slugDe(cami) {
  const trobat = /^\/page\/([^/]+)$/.exec(cami);
  if (!trobat) return '';
  try {
    return decodeURIComponent(trobat[1]);
  } catch {
    return '';
  }
}

/* { pageKey, via }: 'seccio' (TextRoute) o 'slug' (PageDetailSection); null si no n'és cap. */
function clauDeRuta(ruta) {
  const cami = camiDe(ruta);
  if (!cami || RUTES_SENSE_PAGINA_DE_TEXT.includes(cami)) return null;
  /* Les connexions desades abans de la ruta canònica continuen llegint la
     mateixa pàgina. Gauntlet 261016_1530 (Bloc 3.6.3) · El manifest ha anat
     de /ia a /iaia i de /iaia a /anima: una connexió a una 'pagina' amb
     qualsevol de les dues rutes velles és la d'eixe manifest, perquè la fitxa
     de la IAIA que ara viu a /iaia es connecta com a perfil (objecteDePerfil:
     /perfil/<id>), mai com a pàgina de text. */
  if (RUTES_VELLES_DEL_MANIFEST.includes(cami)) return clauDeRuta(resolvePageSlugPath(CLAU_DEL_MANIFEST));
  const seccio = SECTIONS.find((s) => s.kind === 'text' && s.path === cami);
  if (seccio) return typeof seccio.pageKey === 'string' && seccio.pageKey ? { pageKey: seccio.pageKey, via: 'seccio' } : null;
  const slug = slugDe(cami);
  if (!slug) return null;
  /* PageDetailSection redirigix un slug conegut a la seua ruta canònica. */
  const canonica = resolvePageSlugPath(slug);
  if (canonica) return clauDeRuta(canonica);
  return { pageKey: slug, via: 'slug' };
}

/** La clau de la pàgina de text d'una ruta, o null si la ruta no n'és cap. */
export function pageKeyDeRuta(ruta) {
  return clauDeRuta(ruta)?.pageKey ?? null;
}

/**
 * La ruta on viu HUI la pàgina de text d'una ruta desada (Bloc 3.6.3). Una
 * ruta vella del manifest (/iaia o /ia, que es llig com /anima) torna /anima
 * amb la mateixa consulta i el mateix fragment: /iaia ara és la fitxa de la
 * IAIA, i «Obri l'original» i «Compartir» han de portar a la pàgina que es
 * llig. Qualsevol altra ruta torna tal qual. Només té sentit per a una
 * 'pagina': un perfil es desa a /perfil/<id> (objecteDePerfil).
 */
export function rutaVigentDePagina(ruta) {
  if (!RUTES_VELLES_DEL_MANIFEST.includes(camiDe(ruta)) || pageKeyDeRuta(ruta) !== CLAU_DEL_MANIFEST) return ruta;
  const vigent = resolvePageSlugPath(CLAU_DEL_MANIFEST);
  if (!vigent) return ruta;
  const tall = ruta.search(/[?#]/);
  return tall === -1 ? vigent : `${vigent}${ruta.slice(tall)}`;
}

/**
 * La pàgina de text d'una ruta: { pageKey, page } o null. `pageCopy` i
 * `pages` són els del contingut core (useCoreContent); PAGE_COPY fa de
 * reserva, com a les rutes de veres.
 * Ordre del Mestre (261027) · Dins de l'app nativa (`nativa`, per defecte
 * esAppNativa), una pàgina només web (esPaginaVisible: Descàrregues) no es
 * resol: el lector de connexions i la targeta incrustada no la pinten.
 * Pla 261027_0845 (Guarda Nocturna), T1-06 · I la que es resol hi arriba
 * passada per paginaPerAppNativa: el lector de connexions (ConnexioDetall)
 * en pinta l'HTML pel seu compte, i el Full de ruta o l'Avís legal no hi han
 * de nomenar cap altra plataforma mòbil. Fora de l'app, el mateix objecte.
 */
export function paginaDeRuta(ruta, { pageCopy, pages, nativa = esAppNativa() } = {}) {
  const clau = clauDeRuta(ruta);
  if (!clau) return null;
  const { pageKey, via } = clau;
  if (!esPaginaVisible(pageKey, { nativa })) return null;
  const delSlug = via === 'slug' && Array.isArray(pages)
    ? pages.find((p) => p && (String(p.slug) === pageKey || String(p.id) === pageKey)) || null
    : null;
  const page = propia(pageCopy, pageKey) || delSlug || propia(PAGE_COPY, pageKey);
  if (!page) return null;
  /* IDEA-386 · La pàgina que es lliura porta la marca de la revisió que s'hi veu (datesModificacioPagines.js):
     la targeta d'una connexió diu la mateixa data que la Barra Taronja de la pàgina. */
  const revisada = revisaPaginaSistema(pageKey, page);
  return { pageKey, page: marcaRevisioVisible(pageKey, page, revisada, paginaPerAppNativa(revisada, { nativa })) };
}
