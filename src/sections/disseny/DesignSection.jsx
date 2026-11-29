// src/sections/disseny/DesignSection.jsx
import { Suspense, useCallback, useMemo } from 'react';
import { useSearchParams } from '../../app/contexts/RouterContext';
import { useCoreContent } from '../../app/contexts/CoreContentContext';
import { useUIActionsOpcional, useUIStateOpcional } from '../../app/contexts/UIContext';
import { UniversalPage } from '../../components/universal/UniversalPage';
import { Carregant } from '../../components/PedraSeca';
import { LayoutGrid, Component } from 'lucide-react';
import { UniversalWorkspace } from '../../components/universal/workspace/UniversalWorkspace';
import { COPYRIGHT_SDP, dataHoraDeBarra, pindolesUniques } from '../../components/universal/editorial.js';
import { BarreraDelTrosAccessori, lazyRoute } from '../../apps/plataforma/lazyRoute.js';
import { projectaOverlayAPaginaDeSistema, useEstatUITaxonomia, usePotEditarTaxonomia, useTaxonomiaPaginaOverlay } from '../taxonomia/useTaxonomiaPaginaOverlay.js';
import { CATEGORIES_SISTEMA_INICIALS } from '../../data/taxonomia/fontUnicaTaxonomia.js';
import { projectaLabelsV27 } from '../../data/taxonomia/projeccioTaxonomiaV27.js';
import { elementsTerritorialsDe } from '../../data/taxonomia/taxonomiaGeografica.js';
import { BlocTerritoriTargeta } from '../../components/PedraSeca/organismes/BlocTerritoriTargeta.jsx';
import { CATALOG_DETAIL_LOADERS } from './cataleg/detailRegistry';
import { ETIQUETES_MARC_ESPECIMEN, localitzaItemCataleg, normalitzaLlenguaDisseny } from './cataleg/i18nControlsBarra.js';
import { CATALOG_CATEGORIES, CATALOG_ITEMS } from './cataleg/manifest';
import { TEXTOS_REGISTRE_CANVIS, localitzaItemRegistreCanvis, normalitzaLlenguaRc } from './registre-canvis/dadesRegistreCanvis.js';
/* T51 · La data de la versió del catàleg viu al costat del manifest
   (cataleg/versio.js), on la veu qui edita el catàleg i l'ha de posar al dia. */
import { VERSIO_CATALEG } from './cataleg/versio.js';
import { PAGE_COPY } from '../text/pageContent';
import { localitzaPagina } from '../text/pageContent.r10.js';
import { sanitizeHtml } from '../../utils/sanitize.js';
import { resolRecursosDeHtml, resolveAsset } from '../../config/assetResolver.js';
import { CAP_SOCIAL_BASE } from '../../config/imatgeSocial.js';
import { LIMIT_DESCRIPCIO, LIMIT_TITOL, metadadesDePagina, textPla } from '../../config/metadadesSocials.js';
import { useSEO } from '../../hooks/useSEO';
/* Ordre del Mestre (30-10-2026, prompt 2208; SEO-CRIT-02) · Del mòdul pur de
   config/, no de TextSection.jsx: /disseny no carrega cap component de Text. */
import { opcionsDeLaImatgeSocial } from '../../config/opcionsImatgeSocial.js';
import { tradueix, useTraductorOpcional } from '../../components/PedraSeca/hooks/useTraductorOpcional.js';
import { omple } from '../../config/moderacio.js';
import PeuEditorialIdioma, { etiquetaPeuEditorialIdioma } from '../../components/universal/PeuEditorialIdioma.jsx';

/* IDEA-387 · D5 (Gauntlet cl27_3) · El control d'edició de taxonomia de la portada, en diferit i només
   per a superadmin AAL2: el tros de /disseny no porta el diccionari de taxonomia a cap altra visita. */
const ControlEdicioTaxonomia = lazyRoute(() => import('../taxonomia/ControlEdicioTaxonomia.jsx'));

const pDisseny = (nom, reserva) => Object.freeze([`section.disseny.${nom}`, reserva]);
export const TEXTOS_ESPAI_DISSENY = Object.freeze({
  categories: pDisseny('categories', 'DISSENY'),
  items: pDisseny('items', 'COMPONENTS'),
  tria: pDisseny('tria', 'Tria un component del catàleg.'),
  recompte: pDisseny('espai.recompte', '{n} espècimens'),
  recompteU: pDisseny('espai.recompteU', '{n} espècimen'),
});

/* Família del catàleg on viu l'espècimen (la primera, si en té més d'una). */
const etiquetaCategoria = (item) => (
  CATALOG_CATEGORIES.find((categoria) => categoria.id === item.categoryIds?.[0])?.label || null
);

/* Els espècimens encara no tenen fitxa editorial pròpia. Ho diem clar
   (ordre del Mestre, 260925: «Crea una presentació bonica, sigues honest i
   digues que està en curs»). */
const entradillaEnCurs = (categoria) => (
  `Espècimen viu del catàleg Pedra Seca${categoria ? `, a la família ${categoria}` : ''}. `
  + 'El que veus davall és el component de veres, funcionant; la seua fitxa editorial encara està en curs.'
);

/**
 * Ordre del Mestre, 261001 · El copy de la portada: primer el del contingut
 * core (useCoreContent().pageCopy) i PAGE_COPY només de reserva, amb la
 * mateixa precedència que TextRoute (App.jsx) i paginaDeText.js.
 *
 * Per què: la targeta de Disseny al Mur i al Calendari porta la data del
 * pageCopy (en mode seed, la de prova de mur/datesDeProvaMur.js, que aplica
 * data/supabase/content.js). Si la portada llig PAGE_COPY directament, la
 * seua pastilla diu un altre dia i porta a un Calendari on la seua targeta no
 * hi és. Mentre el core carrega (pageCopy buit), mana PAGE_COPY, com abans.
 */
const PORTADA_ANTIGA = '/assets/uploads/brain/ibanez_pedra_seca_design_1780873465211.png';
/* Pla 261022_1645 (ordre del Mestre, 261022: el .png és l'original canònic i
   el .jpg de 768 px es retira de public/) · El derivat lleuger és ara la
   bessona .webp del .png: 1.024 px i 348 KB, menys que els 367 KB del .jpg
   d'abans. Un copy que encara cite el .jpg retirat (un core vell, una llavor
   a mitges) també hi va: el fitxer ja no hi és. */
const PORTADA_JPG_RETIRADA = '/assets/uploads/brain/ibanez_pedra_seca_design_1780873465211.jpg';
const PORTADA_LLEUGERA = '/assets/uploads/brain/ibanez_pedra_seca_design_1780873465211.webp';
const MIDA_PORTADA_LLEUGERA = 1024;
const copyDeLaPortada = (pageCopy, language = 'ca') => {
  const base = pageCopy?.disseny || PAGE_COPY.disseny;
  const page = localitzaPagina(base, language, 'disseny');
  // Derivat del mateix recurs propi: el core antic conserva text/data/autoria.
  // Una portada diferent conserva la seua URL i metadades, sense inferir mida.
  return [PORTADA_ANTIGA, PORTADA_JPG_RETIRADA, PORTADA_LLEUGERA].includes(page.image)
    ? { ...page, image: PORTADA_LLEUGERA, imageWidth: MIDA_PORTADA_LLEUGERA, imageHeight: MIDA_PORTADA_LLEUGERA }
    : page;
};

/* Ordre del Mestre (30-10-2026, prompt 2208, T2.1; OG-GAP-01) · /disseny és
   pública i indexable. El head de la portada és el que prerenderitza el build
   (metadadesDePagina sobre el copy de la portada, la imatge pel selector social:
   la WebP va al <head> per la variant JPEG de 1200x630); el d'un espècimen, el
   seu títol i l'entradeta que pinta. La pàgina no canvia (Llei del Píxel). */
function localitzaEspecimenDisseny(item, language) {
  return localitzaItemRegistreCanvis(item, language) || localitzaItemCataleg(item, language);
}

function seoDelDetall(item, pageCopy, language = 'ca') {
  if (!item || item.id === '__intro') {
    const metadades = metadadesDePagina(copyDeLaPortada(pageCopy, language), opcionsDeLaImatgeSocial());
    return { title: metadades.title, description: metadades.description, image: metadades.image || resolveAsset(CAP_SOCIAL_BASE.image.url) };
  }
  const itemLocalitzat = localitzaEspecimenDisseny(item, language);
  return {
    title: textPla(itemLocalitzat.title, LIMIT_TITOL),
    description: textPla(itemLocalitzat.lead || entradillaEnCurs(itemLocalitzat.categoriaLabel || etiquetaCategoria(itemLocalitzat)), LIMIT_DESCRIPCIO)
  };
}

function CatalogDetail({ item }) {
  const { pageCopy, towns = [] } = useCoreContent();
  const language = useLlenguaOpcional();
  const tPortada = useTraductorOpcional();
  const externalConfig = useEstatUITaxonomia()?.externalConfig ?? null;
  const overlayDisseny = useTaxonomiaPaginaOverlay('page/disseny', externalConfig);
  const potEditarTaxonomia = usePotEditarTaxonomia();
  const seo = useMemo(() => seoDelDetall(item, pageCopy, language), [item, pageCopy, language]);
  useSEO(seo);
  if (!item || item.id === '__intro') {
    const page = copyDeLaPortada(pageCopy, language);
    // T51 · la data real de la portada: la del seu copy (copyDeLaPortada).
    // Sense hora si el copy és un dia sol (editorial.js no n'inventa cap de la
    // mitjanit UTC); amb hora si el core en porta una (les de prova, 261001).
    // D6 (Gauntlet cl27_3) · Sense la data de revisió de `sistema:disseny`:
    // esta portada no pinta cap revisió (copyDeLaPortada no crida
    // revisaPaginaSistema), i la barra no pot dir una modificació que no es veu.
    const data = dataHoraDeBarra({ creat: page.date });
    // Reesmena del revisor + IDEA-392/393/394 (G27-7) · Projecció de les 4 capes + Xarxa de Pobles.
    const labelsBaseDisseny = projectaLabelsV27(page.labels, { clauPagina: 'disseny', idioma: language });
    const labelsDisseny = projectaOverlayAPaginaDeSistema(overlayDisseny, labelsBaseDisseny, language, page.contentLanguage || 'ca');
    const territoriDisseny = elementsTerritorialsDe({ id: 'disseny', isSystem: true }, towns, overlayDisseny?.geografia || null);
    return (
      <UniversalPage
        chrome="context"
        title={page.title}
        subtitle={page.subtitle}
        lead={page.lead}
        heroImage={page.image}
        heroAlt={page.imageAlt || ''}
        heroWidth={page.imageWidth}
        heroHeight={page.imageHeight}
        heroFetchPriority="high"
        showLogos={true}
        labels={labelsDisseny}
        territori={territoriDisseny.length > 0 ? <BlocTerritoriTargeta elements={territoriDisseny} idioma={language} /> : null}
        copyright={COPYRIGHT_SDP}
        llenguaDelContingut={page.contentLanguage || 'ca'}
        peuDePagina={<PeuEditorialIdioma />}
        etiquetaPeuDePagina={etiquetaPeuEditorialIdioma(tPortada)}
        {...data}
      >
        {/* SPEC G · les imatges del copy, amb la base de l'amfitrió en pintar-lo. */}
        <div
          className="sdp-prose sdp-prose--encoixinada"
          dangerouslySetInnerHTML={{ __html: sanitizeHtml(resolRecursosDeHtml(page.html)) }}
        />
        {/* K19 · El panell parteix de les píndoles que es veuen (Sistema + Mur, temàtica i etiquetes). «Disseny»
            és etiqueta comuna, no categoria de sistema: com a reserva de sistema, només «Sistema». */}
        {potEditarTaxonomia ? (
          <BarreraDelTrosAccessori>
            <Suspense fallback={null}>
              <ControlEdicioTaxonomia
                idPagina="page/disseny"
                categoriesSistemaInicials={CATEGORIES_SISTEMA_INICIALS}
                labelsActuals={overlayDisseny ? labelsDisseny : labelsBaseDisseny}
              />
            </Suspense>
          </BarreraDelTrosAccessori>
        ) : null}
      </UniversalPage>
    );
  }

  const Detail = CATALOG_DETAIL_LOADERS[item.detailKey];
  if (!Detail) return <p>Espècimen encara no migrat.</p>;

  // Sense fitxa editorial (lead) l'espècimen es presenta «En curs». T51 · la
  // seua data és la de la versió del catàleg (VERSIO_CATALEG), o la pròpia
  // quan el manifest la porte.
  const itemLocalitzat = localitzaEspecimenDisseny(item, language);
  const categoria = itemLocalitzat.categoriaLabel || etiquetaCategoria(itemLocalitzat);
  const enCurs = !itemLocalitzat.lead;
  const etiquetesMarc = ETIQUETES_MARC_ESPECIMEN[normalitzaLlenguaDisseny(language)];
  const data = dataHoraDeBarra({ creat: itemLocalitzat.creat, modificat: itemLocalitzat.modificat || VERSIO_CATALEG });
  return (
    <UniversalPage
      chrome="context"
      title={itemLocalitzat.title}
      subtitle={itemLocalitzat.subtitle || categoria}
      lead={itemLocalitzat.lead || entradillaEnCurs(categoria)}
      showLogos={true}
      labels={pindolesUniques([
        categoria && { text: categoria, className: 'sdp-badge-system' },
        enCurs && { text: 'En curs', className: 'sdp-badge-category' },
        ...(itemLocalitzat.tags || []).map((tag) => ({ text: tag, className: 'sdp-badge-tag' }))
      ])}
      copyright={COPYRIGHT_SDP}
      {...(itemLocalitzat.contentLanguage ? {
        llenguaDelContingut: itemLocalitzat.contentLanguage,
        peuDePagina: <PeuEditorialIdioma />,
        etiquetaPeuDePagina: etiquetaPeuEditorialIdioma(tPortada),
      } : null)}
      {...data}
    >
      <Suspense fallback={<Carregant etiqueta={etiquetesMarc.carregant} />}>
        <Detail />
      </Suspense>
    </UniversalPage>
  );
}

function useAccionsOpcionalSegur() {
  try {
    return useUIActionsOpcional();
  } catch {
    return null;
  }
}

function useEstatOpcionalSegur() {
  try {
    return useUIStateOpcional();
  } catch {
    return null;
  }
}

function useLlenguaOpcional() {
  const accions = useAccionsOpcionalSegur();
  const estat = useEstatOpcionalSegur();
  return accions?.language || estat?.language || 'ca';
}

const ALIES_CATEGORIA_DISSENY = Object.freeze({
  inventari: Object.freeze({ categoryId: 'fonaments', itemFallback: 'inventari-global' }),
  emoticones: Object.freeze({ categoryId: 'fonaments', itemFallback: 'emoticones-xl' }),
});

export default function DesignSection() {
  const t = useTraductorOpcional();
  const [params, setParams] = useSearchParams();
  const rawCategoryId = params.get('categoria') ?? 'fonaments';
  const aliesCat = Object.hasOwn(ALIES_CATEGORIA_DISSENY, rawCategoryId) ? ALIES_CATEGORIA_DISSENY[rawCategoryId] : null;
  const categoryId = aliesCat ? aliesCat.categoryId : rawCategoryId;
  const rawItemId = params.get('item');
  const itemId = rawItemId ?? (aliesCat ? aliesCat.itemFallback : null);
  /* 261001 · La llista i el detall lligen el mateix copy (copyDeLaPortada). */
  const { pageCopy } = useCoreContent();
  const language = useLlenguaOpcional();
  const portada = copyDeLaPortada(pageCopy, language);
  const itemsLocalitzats = useMemo(
    () => CATALOG_ITEMS.map((item) => localitzaEspecimenDisseny(item, language)),
    [language]
  );
  const itemsTotals = useMemo(() => ([
    {
      id: '__intro',
      categoryId: 'fonaments',
      categoryIds: ['fonaments'],
      title: portada.title,
      subtitle: portada.subtitle,
      image: portada.image
    },
    ...itemsLocalitzats
  ]), [portada, itemsLocalitzats]);
  const categoriesLocalitzades = useMemo(() => {
    const nomRc = TEXTOS_REGISTRE_CANVIS[normalitzaLlenguaRc(language)].categoriaNom;
    const recomptes = new Map();
    for (const item of itemsTotals) {
      for (const cid of item.categoryIds || []) {
        recomptes.set(cid, (recomptes.get(cid) || 0) + 1);
      }
    }
    return CATALOG_CATEGORIES.map((c) => ({
      ...(c.id === 'registre-de-canvis' ? { ...c, label: nomRc } : c),
      count: recomptes.get(c.id) || 0,
    }));
  }, [language, itemsTotals]);
  const model = useMemo(() => ({
    status: 'ready',
    /* Onada R29 · R29-02-1 · El catàleg és estàtic i complet (CATALOG_ITEMS i la portada): un ?item= que
       no hi és es reconcilia amb la fitxa de reserva de la categoria, no amb un error de càrrega. */
    itemsComplete: true,
    categories: categoriesLocalitzades,
    items: itemsTotals
  }), [categoriesLocalitzades, itemsTotals]);

  const handleSelectionChange = useCallback((selection, meta) => {
    const currentCategory = params.get('categoria');
    const currentItem = params.get('item');
    if (
      currentCategory === selection.categoryId
      && (currentItem ?? null) === (selection.itemId ?? null)
      && !params.has('pagina')
    ) return;

    const next = new URLSearchParams(params);
    next.set('categoria', selection.categoryId);
    if (selection.itemId == null) next.delete('item');
    else next.set('item', String(selection.itemId));
    next.delete('pagina');

    const isPush = meta?.reason === 'user' || meta?.reason === 'create';
    setParams(next, { replace: !isPush });
  }, [params, setParams]);

  return (
    <UniversalWorkspace
      collapsibleNavigation={false}
      sortable
      /* MD (ordre del Mestre, 261003) · En mòbil, primer DISSENY; amb
         ?item= a l'entrada, l'espècimen, tret que siga el que hi havia quan
         la persona va deixar Disseny (la reconciliació escriu item=__intro
         sola): llavors, el nivell on era (nivellMestreDetall.js). */
      mestreDetall={{ clau: 'disseny', element: itemId }}
      model={model}
      initialSelection={{ categoryId, itemId }}
      selection={{ categoryId, itemId }}
      onSelectionChange={handleSelectionChange}
      labels={{
        categories: tradueix(t, TEXTOS_ESPAI_DISSENY.categories),
        items: tradueix(t, TEXTOS_ESPAI_DISSENY.items),
        select: tradueix(t, TEXTOS_ESPAI_DISSENY.tria),
        count: (n) => omple(tradueix(t, n === 1 ? TEXTOS_ESPAI_DISSENY.recompteU : TEXTOS_ESPAI_DISSENY.recompte), { n }),
      }}
      icons={{ categories: LayoutGrid, items: Component }}

      renderDetail={({ item }) => <CatalogDetail item={item} />}
    />
  );
}
