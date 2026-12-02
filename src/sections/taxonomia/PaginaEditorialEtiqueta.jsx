/**
 * PaginaEditorialEtiqueta.jsx — IDEA-370 (v1.2.26 · Pàgina Editorial
 * d'Etiqueta i Categoria estil `/etiqueta/idees`, consumint `C26-1`).
 *
 * Rutes `/etiqueta/:slug` i `/categoria/:slug`, carregades sempre via
 * `lazyRoute` (+0 B al nucli WP). Mostra H1 + H2 + entradeta plana editable +
 * àlies + accés a ruta dedicada + graella de targetes coincidents + panell
 * `IDEA-375` per a superadmin AAL2.
 *
 * D3 (IDEA-365, Llibre Mestre línies 3820 i 3825) · Una classificació que no
 * és del catàleg editorial però que porten publicacions té pàgina automàtica:
 * H1 amb el text de la primera coincidència, H2 i entradeta genèriques en 5
 * llengües, sense àlies ni ruta dedicada, fora de l'índex dels cercadors
 * (contingut prim) i sense panell IDEA-375 (no hi ha cap editorial desat).
 * Sense cap publicació coincident, «Classificació no trobada».
 */
import { useMemo, useRef } from 'react';
import { Link, useLocation, useParams } from '../../app/contexts/RouterContext.jsx';
import { useCoreContent } from '../../app/contexts/CoreContentContext.jsx';
import { useMur } from '../mur/MurContext.jsx';
import { useUIActions } from '../../app/contexts/UIContext.jsx';
import { useSEO } from '../../hooks/useSEO.js';
import { UniversalPage } from '../../components/universal/UniversalPage.jsx';
import { UniversalCard } from '../../components/PedraSeca/organismes/UniversalCard.jsx';
import { COPYRIGHT_SDP, COPYRIGHT_SDP_EDITORIAL, encapcalamentDeTargeta } from '../../components/universal/editorial.js';
import { resolDretsElementAmbImatge } from '../../utils/atribucioImatgeSistema.js';
import { dataUltimaPublicacio } from '../../components/universal/dataUltimaPublicacio.js';
import {
  resolPaginaEditorialTaxonomia,
  slugTaxonomia
} from '../../data/taxonomia/taxonomiaCanonica.js';
import {
  CATEGORIES_SISTEMA_INICIALS,
  CATEGORIA_SISTEMA_CANONICA,
  pindolaCategoriaSistema
} from '../../data/taxonomia/fontUnicaTaxonomia.js';
import { esPublicacioMacMiniNodeZero, projectaLabelsV27 } from '../../data/taxonomia/projeccioTaxonomiaV27.js';
import { elementsTerritorialsDe } from '../../data/taxonomia/taxonomiaGeografica.js';
import { textosTaxonomiaV26 } from '../../data/taxonomia/i18nTaxonomiaV26.js';
import { useFullDiferit } from '../../config/fullDiferit.js';
import cssTaxonomiaV26 from '../../css/diferit-taxonomia-v26.css?inline';
import ControlEdicioTaxonomia from './ControlEdicioTaxonomia.jsx';
import { projectaOverlayALabels, useEstatUITaxonomia, useTaxonomiaPaginaOverlay } from './useTaxonomiaPaginaOverlay.js';
import { formataEtiquetaHumana } from '../mercat/etiquetesMercat.js';
import { targetesDeSistema } from '../mur/targetesMur.js';
import { rutaDeLaBoinaDelMur } from '../mur/TargetaDelMur.jsx';
import { DEFAULT_AUTHOR } from '../../components/universal/UniversalUtils.js';
import { autorDe } from '../../config/navigation.js';
import { resolveAsset } from '../../config/assetResolver.js';
import { signaturaDeQuiSigna } from '../../data/identitatsSeed.js';
import { fontImatgePropia } from '../../utils/sanitize.js';
import { esMitjaOpac, fotoDelBucketPublic } from '../../utils/mitjaOpac.js';

/* IDEA-379 (v1.2.26 · pegat pre-deploy) · La boina de cada card amb les mateixes
   regles i peces que la del Mur (TargetaDelMur.jsx): qui signa, amb el resolutor
   únic (signaturaDeQuiSigna); la ruta de la boina (rutaDeLaBoinaDelMur); i l'avatar
   amb la regla de la imatge pròpia i del bucket públic. Una pàgina del sistema o una
   publicació sense nom propi la signa Sóc de Poble: el seu avatar oficial i el seu
   poble (DEFAULT_AUTHOR), mai la silueta ni «Poble no indicat». Una persona sense
   avatar, la silueta (Gauntlet 261017, ID1); un llibre dels Catàlegs el signa la
   seua associació (C26-2 #4).
   El poble, amb la mateixa cadena que la superfície del Mur per a cada tipus (segon Gauntlet, wf_6142983e-2ac: abans
   esta pàgina i el Mur podien dir dos pobles diferents de la mateixa card): un acte, la d'EventCard.jsx (author_location,
   location, population i La Torre de les Maçanes); qualsevol altra publicació, la de TargetaDelMur.jsx (author_location,
   population i La Torre de les Maçanes, o el marcador honest per al Mur públic). La regla única del poble de qui signa
   per a totes les superfícies és la IDEA-380 (v1.2.27). */
function boinaDeLaCard(item) {
  const signaPersona = autorDe(item)?.tipus === 'persona';
  const esPaginaDeCataleg = !item.isSystem && item.type === 'cataleg'
    && typeof item.mainHref === 'string' && item.mainHref.startsWith('/page/');
  const signatura = signaturaDeQuiSigna(item, {
    nom: item.author_name || item.seller || (item._murPublic ? 'Autoria no publicada' : DEFAULT_AUTHOR.name),
    avatar: item.author_avatar || item.avatar_url
      || (signaPersona || item._murPublic || esPaginaDeCataleg ? null : DEFAULT_AUTHOR.avatarUrl)
  });
  const avatarUrl = esMitjaOpac(signatura.avatar)
    ? fotoDelBucketPublic(signatura.avatar)
    : fontImatgePropia(resolveAsset(signatura.avatar));
  return {
    author: signatura.nom,
    authorHref: rutaDeLaBoinaDelMur(item),
    avatarUrl: avatarUrl || undefined,
    location: item.type === 'event'
      ? (item.author_location || item.location || item.population || DEFAULT_AUTHOR.location)
      : (item.author_location || item.population || (item._murPublic ? undefined : DEFAULT_AUTHOR.location))
  };
}

function textDeEtiqueta(etiqueta) {
  return typeof etiqueta === 'string' ? etiqueta : etiqueta?.text || '';
}

/* Els valors de taxonomia d'una publicació que tenen text: etiquetes, tags i
   categories (de sistema i temàtiques). v1.2.26 · Els productes del Mercat
   porten la seua classificació a `category_slug` i `tag` (destinsDeProducte.js),
   sense `labels`: les píndoles de producte porten a /categoria/<category_slug>
   i /etiqueta/<tag>, i la pàgina les ha de trobar. */
function valorsTaxonomia(item) {
  if (!item || typeof item !== 'object') return [];
  const candidats = [];
  if (Array.isArray(item.labels)) candidats.push(...item.labels.map(textDeEtiqueta));
  if (Array.isArray(item.tags)) candidats.push(...item.tags);
  if (Array.isArray(item.categoriesSistema)) candidats.push(...item.categoriesSistema);
  if (Array.isArray(item.categories)) candidats.push(...item.categories);
  if (typeof item.category === 'string') candidats.push(item.category);
  if (typeof item.categoria_tematica_id === 'string') candidats.push(item.categoria_tematica_id);
  if (typeof item.category_slug === 'string') candidats.push(item.category_slug);
  if (typeof item.tag === 'string') candidats.push(item.tag);
  return candidats.filter((valor) => typeof valor === 'string' && valor.trim());
}

function elementCoincideixAmbClaus(item, clausSlug) {
  return valorsTaxonomia(item).some((valor) => clausSlug.has(slugTaxonomia(valor)));
}

/* D3 · La pàgina automàtica: la primera publicació que porta la classificació
   en dona el nom (H1). Cap coincidència: null. */
function paginaAutomatica(publicacions, slug, tipus, tx, idioma) {
  const clau = slugTaxonomia(slug);
  if (!clau) return null;
  for (const item of publicacions) {
    const trobat = valorsTaxonomia(item).find((valor) => slugTaxonomia(valor) === clau)?.trim();
    /* Un slug intern de producte (`roba`, `oli-verge-extra`) es mostra amb el seu nom
       humà en la llengua de la interfície, el mateix de la píndola (etiquetesMercat.js). */
    const nom = trobat && (trobat === item.category_slug || trobat === item.tag)
      ? formataEtiquetaHumana(trobat, idioma)
      : trobat;
    if (nom) {
      return {
        tipus,
        slug: clau,
        h1: nom,
        h2: tx.taxonomiaV26EditorialAutomaticaSubtitol,
        entradeta: tx.taxonomiaV26EditorialAutomaticaEntradeta.replace('{nom}', () => nom),
        alies: [],
        rutaDedicada: null,
        automatica: true
      };
    }
  }
  return null;
}

export default function PaginaEditorialEtiqueta({ tipusRuta = null }) {
  const { slug = '' } = useParams();
  const { pathname } = useLocation();
  const { feedPosts = [], events = [], marketItems = [] } = useMur();
  const { towns = [], personalitzacio = null, pageCopy = null } = useCoreContent();
  const { language = 'ca' } = useUIActions();
  const externalConfig = useEstatUITaxonomia()?.externalConfig || null;
  const tx = textosTaxonomiaV26(language);
  const arrelRef = useRef(null);
  useFullDiferit(arrelRef, 'taxonomia-v26', cssTaxonomiaV26);

  const tipusEfectiu = tipusRuta || (pathname?.startsWith('/categoria/') ? 'categoria' : 'etiqueta');
  const rutaConsulta = `/${tipusEfectiu}/${slug}`;
  /* IDEA-365 (línia 3820) · La pàgina mostra totes les cards categoritzades així, també les
     de les pàgines del sistema i dels catàlegs que es pinten al /mur (targetesDeSistema):
     /categoria/catalegs llista les biblioteques i «Què dinem?». */
  const tots = useMemo(
    () => [
      ...(feedPosts || []).map((item) => (Array.isArray(item?.labels) || esPublicacioMacMiniNodeZero(item)
        ? { ...item, labels: projectaLabelsV27(Array.isArray(item?.labels) ? item.labels : [], { clauPagina: item.isSystem ? item.id : null, idioma: language, item }) }
        : item)),
      ...(events || []),
      ...(marketItems || []),
      ...(pageCopy ? targetesDeSistema(pageCopy, { language }).map((card) => ({
        ...card,
        labels: projectaLabelsV27(card.labels, { clauPagina: card.id, idioma: language })
      })) : [])
    ],
    [feedPosts, events, marketItems, pageCopy, language]
  );
  const editorialCataleg = useMemo(() => {
    const edicionsCms = personalitzacio?.taxonomia?.payload?.editorials ?? {};
    return resolPaginaEditorialTaxonomia(rutaConsulta, edicionsCms)
      || resolPaginaEditorialTaxonomia(slug, edicionsCms);
  }, [rutaConsulta, slug, personalitzacio]);
  const editorial = useMemo(
    () => editorialCataleg || paginaAutomatica(tots, slug, tipusEfectiu, tx, language),
    [editorialCataleg, tots, slug, tipusEfectiu, tx, language]
  );

  const idPagina = editorialCataleg ? `${editorialCataleg.tipus}/${editorialCataleg.slug}` : null;
  const overlay = useTaxonomiaPaginaOverlay(idPagina, externalConfig);

  const clausCoincidencia = useMemo(() => {
    if (!editorial) return new Set();
    return new Set([
      slugTaxonomia(editorial.slug),
      slugTaxonomia(editorial.h1),
      ...(editorial.alies || []).map(slugTaxonomia)
    ].filter(Boolean));
  }, [editorial]);

  const publicacions = useMemo(() => {
    if (!editorial) return [];
    return tots.filter((item) => elementCoincideixAmbClaus(item, clausCoincidencia));
  }, [editorial, tots, clausCoincidencia]);

  /* IDEA-380 (v1.2.27 · G27-3) · Llei Fractal a la Barra Taronja: data i hora
     de l'última Card publicada dins esta categoria o etiqueta. */
  const dataFractal = useMemo(() => dataUltimaPublicacio(publicacions), [publicacions]);

  useSEO({
    title: editorial ? `${editorial.h1} · ${editorial.h2}` : tx.taxonomiaV26EditorialNoTrobada,
    description: editorial ? editorial.entradeta : tx.taxonomiaV26EditorialNoTrobadaSub,
    index: Boolean(editorialCataleg)
  });

  if (!editorial) {
    return (
      <UniversalPage
        title={tx.taxonomiaV26EditorialNoTrobada}
        subtitle={tx.taxonomiaV26EditorialNoTrobadaSub}
        chrome="system"
        showLogos={true}
        copyright={COPYRIGHT_SDP_EDITORIAL}
      >
        <div className="content-wrapper">
          <Link className="sdp-boto sdp-boto--primari" to="/mur">
            {tx.taxonomiaV26EditorialTornarMur}
          </Link>
        </div>
      </UniversalPage>
    );
  }

  /* D3 · A la pàgina automàtica, la segona píndola és la mateixa classificació
     (com la comarca a PaginaComarca), no «Etiqueta editorial»: no en té. */
  const pindolesBase = [
    pindolaCategoriaSistema(CATEGORIA_SISTEMA_CANONICA, { idioma: language, href: '/categoria/sistema' }),
    editorial.automatica ? {
      text: editorial.h1,
      className: editorial.tipus === 'categoria' ? 'sdp-badge-category' : 'sdp-badge-tag',
      href: `/${editorial.tipus}/${editorial.slug}`
    } : {
      text: editorial.tipus === 'categoria' ? tx.taxonomiaV26EditorialTipusCategoria : tx.taxonomiaV26EditorialTipusEtiqueta,
      className: 'sdp-badge-category',
      href: `/${editorial.tipus}/${editorial.slug}`
    }
  ];
  const labels = projectaOverlayALabels(overlay, pindolesBase, language);
  const mostraRutaDedicada = Boolean(editorial.rutaDedicada && editorial.rutaDedicada !== `/${editorial.tipus}/${editorial.slug}`);

  return (
    <UniversalPage
      chrome="system"
      title={editorial.h1}
      subtitle={editorial.h2}
      lead={editorial.entradeta}
      labels={labels}
      showLogos={true}
      copyright={COPYRIGHT_SDP_EDITORIAL}
      {...dataFractal}
      llenguaDelContingut={editorial.automatica ? null : 'ca'}
      accioPrincipal={mostraRutaDedicada ? (
        <Link className="sdp-boto sdp-boto--primari" to={editorial.rutaDedicada}>
          {tx.taxonomiaV26EditorialRutaDedicada}
        </Link>
      ) : null}
    >
      <div ref={arrelRef} className="content-wrapper">
        {editorial.alies.length > 0 ? (
          <p className="sdp-taxonomia-alies">
            {tx.taxonomiaV26EditorialAlies}: {editorial.alies.join(' · ')}
          </p>
        ) : null}

        <section aria-labelledby="editorial-taxonomia-publicacions">
          <h3 id="editorial-taxonomia-publicacions">{tx.taxonomiaV26EditorialPublicacionsTitol}</h3>
          {publicacions.length > 0 ? (
            <div className="sdp-card-grid">
              {publicacions.map((item) => {
                const seccio = item.type === 'event' ? 'events' : item.type === 'market' || item.type === 'product' ? 'mercat' : 'mur';
                /* Una card de sistema o de catàleg porta la seua pàgina (mainHref, /page/…). */
                const ruta = typeof item.mainHref === 'string' && item.mainHref.startsWith('/')
                  ? item.mainHref
                  : `/${seccio}/${encodeURIComponent(item.slug || item.id)}`;
                /* LU02 · La capçalera de lectura completa, de la font editorial
                   compartida (encapcalamentDeTargeta, que llig la data amb
                   dataDElement): sense dada, el marcador honest «no indicat»,
                   mai una data inventada. IDEA-379 · Qui signa, el seu
                   avatar, la ruta i el poble, amb les regles del Mur. */
                const boina = boinaDeLaCard(item);
                return (
                  <UniversalCard
                    key={`${seccio}-${item.id}`}
                    headingLevel="h4"
                    title={item.title || item.titol}
                    subtitle={item.subtitle}
                    body={item.entradilla || item.summary || item.lead || undefined}
                    imageUrl={item.image_url || item.image || undefined}
                    imageAlt={item.title || ''}
                    mainHref={ruta}
                    labels={Array.isArray(item.labels) ? item.labels : []}
                    territori={elementsTerritorialsDe(item, towns)}
                    copyright={resolDretsElementAmbImatge(item, COPYRIGHT_SDP)}
                    authorHref={boina.authorHref}
                    avatarUrl={boina.avatarUrl}
                    {...encapcalamentDeTargeta(item, {
                      author: boina.author,
                      location: boina.location,
                      idioma: language
                    })}
                  />
                );
              })}
            </div>
          ) : (
            <p>{tx.taxonomiaV26EditorialSensePublicacions}</p>
          )}
        </section>

        {idPagina ? (
          <ControlEdicioTaxonomia
            idPagina={idPagina}
            categoriesSistemaInicials={editorial.tipus === 'categoria' ? [editorial.h1] : CATEGORIES_SISTEMA_INICIALS}
            etiquetesInicials={editorial.tipus === 'etiqueta' ? [editorial.h1] : []}
          />
        ) : null}
      </div>
    </UniversalPage>
  );
}
