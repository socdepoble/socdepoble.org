import { CopublicacioDePaginaContext } from '../detail/CopublicacioDePaginaContext.js';
import { UniversalPage } from '../../components/universal/UniversalPage';
import { usePublicadorsBarraRecurs } from '../../hooks/usePublicadorsBarraRecurs.js';
import { MARCA_GRUP, segmentsAmbTargetes } from '../../components/universal/richText/extensions/targetes/formaDelGrup.js';
import { CosAmbTargetes } from '../../components/universal/richText/extensions/targetes/CosAmbTargetes.jsx';
import { useLlenguaDelContingut } from '../../components/universal/traduccio/llenguaDelContingut.js';
import { sanitizeHtml } from '../../utils/sanitize';
import { etiquetaEnllacosDImatge } from '../detail/etiquetaEnllacosDImatge.js';
/* T71 · les props de la pàgina viuen a paginaDeText.js: el lector de
   connexions del MAS pinta una pàgina de text amb les mateixes. */
import { propsDePaginaDeText } from './paginaDeText.js';
import { ProveidorSincronitzacioTargetes } from '../detail/SincronitzacioTargetes.jsx';

import { Suspense, useCallback, useContext, useLayoutEffect, useMemo, useRef, useState, useSyncExternalStore } from 'react';
import { useUIActions } from '../../app/contexts/UIContext';
import { localitzaPagina } from './pageContent.r10.js';
import { planTraduccioPagina } from './planTraduccioPagina.js';
import {
  revisaPaginaSistema,
  subscriuRevisionsEditorials,
  versioRevisionsEditorials
} from '../../data/revisionsEditorialsDelNavegador.js';
import { Alerta } from '../../components/PedraSeca/molecules/Alerta.jsx';
import { BarreraDelTrosAccessori, lazyRoute } from '../../apps/plataforma/lazyRoute.js';
/* Onada R29 · R29-RUT-01 i R29-RUT-04 · Dos accessoris de la pàgina: amb lazyRoute i, en pintar-los,
   dins de BarreraDelTrosAccessori. Si el tros no arriba, el text de la pàgina es queda sense ells. */
/* IDEA-340 (R32.61) · El tros CreditsComunitatS23 de /legal passa a /page/reconeixements amb CreditsReconeixementsComplet. */
const AparadorFediversity = lazyRoute(() => import('./AparadorFediversity.jsx'));
const ConsolaIncrustada = lazyRoute(() => import('../consola/ConsolaSection.jsx').then((m) => ({ default: m.ConsolaIncrustada })));
const CreditsReconeixementsComplet = lazyRoute(() => import('./CreditsReconeixementsComplet.jsx'));
/* Onada v1.2.28 · EAA (kit Gemini T3) · La declaració d'accessibilitat de /legal, tros diferit fora de legalContent.js. */
const DeclaracioAccessibilitatEAA = lazyRoute(() => import('./DeclaracioAccessibilitatEAA.jsx'));
const QuadreEstatCanalsVersions = lazyRoute(() => import('./QuadreEstatCanalsVersions.jsx'));
const ArxiuHistoricVersions = lazyRoute(() => import('./ArxiuHistoricVersions.jsx'));
/* IDEA-387 · D5 (Gauntlet cl27_3) · El control d'edició de taxonomia (i el seu diccionari en 5 llengües)
   és un tros a banda: només el baixa i el pinta una sessió superadmin AAL2 (usePotEditarTaxonomia). */
const ControlEdicioTaxonomia = lazyRoute(() => import('../taxonomia/ControlEdicioTaxonomia.jsx'));
/* v1.2.29 · IDEA-395 (b) · L'edició en el mateix lloc és un tros a banda: només el baixa qui clica el ✏️. */
const EdicioDePaginaEnLloc = lazyRoute(() => import('./EdicioDePaginaEnLloc.jsx'));
import { projeccioLecturaLegal } from './projeccioLecturaLegal.js';
import { useSEO } from '../../hooks/useSEO';
import { useEdicioEnLloc } from '../../hooks/useEdicioEnLloc.js';
import { desplacadorDeNavegacio } from '../../hooks/useScrollDeNavegacio.js';
import { useToast } from '@/components/universal/NotificationContext.jsx';
import { textosEdicioSistema } from '../notes/i18nEdicioSistema.js';
import { resolveAsset, resolRecursosDeHtml } from '../../config/assetResolver.js';
import { esAppNativa } from '../../config/origenPublic.js';
/* Pla 261027_1154 (P1-61) · La imatge del <head>: el selector únic i la base
   del Supabase de la capa del paquet.
   Pla 261028_1526 (P1-61, Fase 2) · Títol, descripció i imatge ixen de
   metadadesDePagina, la mateixa funció que crida el prerender del build. */
import { CAP_SOCIAL_BASE } from '../../config/imatgeSocial.js';
import { metadadesDePagina } from '../../config/metadadesSocials.js';
/* Pla 261027_1154 (P1-61) · Les opcions d'urlSocialDe, les mateixes que
   detail/ItemDetailSection.jsx.
   Ordre del Mestre (30-10-2026, prompt 2208; SEO-CRIT-02) · Viuen a
   config/opcionsImatgeSocial.js: PluginPage, DesignSection i ConsolaSection
   les prenen d'allí, sense carregar este component. */
import { opcionsDeLaImatgeSocial } from '../../config/opcionsImatgeSocial.js';
/* Pla 261027_0845 (Guarda Nocturna), T1-06 · el text de les pàgines dins de
   l'app nativa, sense cap altra plataforma mòbil (regla 2.3.10 de l'App Store). */
import { htmlPerAppNativa, paginaPerAppNativa } from './perAppNativa.js';
import { marcaRevisioVisible } from '../../config/datesModificacioPagines.js';
/* Onada v1.2.7 · P0-123 · A /versions, la línia «Instal·lada al dispositiu · Última publicada» (fora de
   PAGE_COPY: la Frontissa de la pàgina no canvia). */
import LiniaVersioInstallada from '../../components/universal/LiniaVersioInstallada.jsx';
import {
  idPaginaValidTaxonomia,
  projectaOverlayAPaginaDeSistema,
  useEstatUITaxonomia,
  usePotEditarTaxonomia,
  useTaxonomiaPaginaOverlay
} from '../taxonomia/useTaxonomiaPaginaOverlay.js';
import { projectaLabelsV27 } from '../../data/taxonomia/projeccioTaxonomiaV27.js';
import { elementsTerritorialsDe } from '../../data/taxonomia/taxonomiaGeografica.js';
import { useCoreContent } from '../../app/contexts/CoreContentContext';

/* Les etiquetes públiques localitzades declaren la seua llengua; les altres
   hereten la del contingut. Traduir una píndola no traduïx el cos. */
/* Ordre del Mestre (261007) · El cos d'una pàgina de text amb targetes
   incrustades (un grup data-sdp-targetes de primer nivell: la de «Drets
   d'autor» dins de «Legal i privacitat», apartat 4) es llig pel MATEIX camí
   que les notes (renderRichText de sections/detail/detailRichText.jsx):
   segmentsAmbTargetes parteix l'HTML sanejat i CosAmbTargetes pinta cada
   targeta com la del Mur (UniversalCard). L'article conserva la seua classe
   de sempre, «cms-preview». Sense cap grup, el camí de sempre, byte a byte
   (Llei del Píxel). Ordre del Mestre (261007, «cards de veritat») · Les
   targetes es pinten sincronitzades amb el seu original
   (ProveidorSincronitzacioTargetes); la instantània, de reserva.
   Grup E (261008) · Exportat: el lector del MAS (notes/PublicacioDetall.jsx)
   pinta el cos d'una pàgina del sistema pel mateix camí.
   Pla 261027_0845 (Guarda Nocturna), T1-06 · Dins de l'app nativa
   (esAppNativa), el cos passa abans per htmlPerAppNativa: cap altra plataforma
   mòbil ni cap altra botiga (perAppNativa.js). Ho fa per a tots els qui el
   pinten (TextSection, PublicacioDetall i PluginPage). Fora de l'app, l'HTML
   de sempre, byte a byte.
   Gauntlet 261030 (cicle 3, tc3-lang-ca-sobre-interficie-traduida) · El cos
   és text de la pàgina: porta el lang que li dona PageFrame
   (useLlenguaDelContingut; només amb llenguaDelContingut i la interfície en
   una altra llengua). Sense, cap atribut. */
export function CosDeLaPagina({ html, children = null }) {
  const lang = useLlenguaDelContingut();
  const projectat = projeccioLecturaLegal(html);
  const cos = esAppNativa() ? htmlPerAppNativa(projectat) : projectat;
  if (String(cos || '').includes(MARCA_GRUP)) {
    const segments = segmentsAmbTargetes(sanitizeHtml(etiquetaEnllacosDImatge(resolRecursosDeHtml(cos)), { enllacosEditorials: true }));
    if (segments.some((segment) => segment.tipus === 'targetes')) {
      return (
        <ProveidorSincronitzacioTargetes>
          <CosAmbTargetes segments={segments} className="cms-preview" lang={lang} enllacosEditorials>{children}</CosAmbTargetes>
        </ProveidorSincronitzacioTargetes>
      );
    }
  }
  const article = <article className="cms-preview" lang={lang} dangerouslySetInnerHTML={{ __html: sanitizeHtml(etiquetaEnllacosDImatge(resolRecursosDeHtml(cos)), { enllacosEditorials: true }) }} />;
  return children ? <>{article}{children}</> : article;
}

/* `children`: peces vives de la pàgina, davall del text. IDEA-373 (v1.2.26,
   kit G26-4) · A /legal, quan el cos porta targetes (MARCA_GRUP), van dins de
   CosDeLaPagina (integraFillsAlCos): el Tauler de Telemetria es pinta dins
   d'article.cms-preview.sdp-amb-targetes, després del text i abans del
   clearfix, en flux de bloc al costat de la targeta flotant. A la resta de
   pàgines, i a /legal sense targetes, van al final de la pàgina, fora de
   l'article, com sempre. El text continua sent HTML sanejat; els fills són React i no
   passen per dangerouslySetInnerHTML. Les imatges pròpies del text
   (src="/assets/…") es resolen en pintar-lo, amb la base de l'amfitrió.
   T8 (ordre del Mestre, 261004, prompt 261004_0515 §6) · `accioPrincipal`:
   l'acció gran de la pàgina, davall de l'H1 (la ranura de PageFrame). Només
   es passa quan n'hi ha: sense, les props de sempre, exactes.
   Ordre del Mestre (261007) ·
    · «Comentaris = xat» · Esta peça no passa cap Comentar propi: el de la
      barra blava és el menú de dues vies de totes les pàgines (PageFrame i
      useAccions), «En privat» (el xat privat amb Sóc de Poble) i «En públic»
      (el xat comú de la ruta on està la persona, si el contracte l'admet;
      si no, desactivat). Derogat el gestor propi del mateix dia, que
      saltava la via pública.
    · `onConnect` (proposta P4) · el Connectar propi d'una pàgina que es
      munta fora de la seua ruta (el document destacat de /xat). Com
      accioPrincipal, només es passa quan n'hi ha.
    · `objecte` (revisió del 261007, M3-10) · el descriptor de la pàgina
      quan es munta fora de la seua ruta: el xat públic de «En públic» és el
      de la pàgina, no el de la ruta on està la persona (/xat), el mateix
      destí que el seu Connectar. Com onConnect, només es passa quan n'hi ha.
   Pla 261027_0845 (Guarda Nocturna), T1-06 · Dins de l'app nativa, la pàgina
   que es pinta (capçalera, descripció de useSEO i cos) és la de
   paginaPerAppNativa: el Full de ruta i l'Avís legal no hi nomenen cap altra
   plataforma mòbil. Fora de l'app, el mateix objecte.
   P1-46 (guàrdia nocturna 261030, Fase 3) · `etiquetaFinal`: una etiqueta més
   al final de la fila de davall de l'H1 (la pastilla de versió de
   /page/descarregues, detail/pastillaDeVersio.js): l'etiqueta o una funció
   que la torna amb el traductor d'ací (t). Com accioPrincipal, només es passa
   quan n'hi ha: sense, o si la funció torna null, les etiquetes de sempre.
   R16 · `amagaCos`: amb una fitxa oberta al Workspace (HerbariWorkspaceSection i
   BancLlavorsWorkspaceSection), el cos de la pàgina (page.html) no es pinta:
   la fitxa, que arriba com a children, no queda davall del text llarg. */
export default function TextSection({ page: original, pageKey, accioPrincipal = null, abansIntro = null, peuDePagina = null, etiquetaPeuDePagina = null, onConnect = null, objecte = null, etiquetaFinal = null, amagaCos = false, publicadorsRegistrats = null, children = null }) {
  const { t, language = 'ca' } = useUIActions();
  const { towns = [] } = useCoreContent();
  const copublicacio = useContext(CopublicacioDePaginaContext);
  const esPaginaDelContext = copublicacio?.pageKey === pageKey && copublicacio !== null;
  const { publicadorsRegistrats: publicadorsDelPort } = usePublicadorsBarraRecurs(
    esPaginaDelContext ? undefined : { recursTipus: 'pagina', recursId: pageKey || '' }
  );
  const publicadorsEfectius = esPaginaDelContext ? copublicacio.publicadorsRegistrats : publicadorsRegistrats ?? publicadorsDelPort;
  const versioRevisions = useSyncExternalStore(
    subscriuRevisionsEditorials,
    versioRevisionsEditorials,
    versioRevisionsEditorials
  );
  /* R51 (P0-46 / IDEA-177) · Una pàgina que declara el seu translation_mode es
     pinta segons el pla del contracte (planTraduccioPagina.js); sense, el camí
     de sempre (localitzaPagina), byte a byte.
     R32.44 · IDEA-324 · Si hi ha una revisió humana desada per a `sistema:<pageKey>`,
     es solapa reactivament damunt sense perdre etiquetes canòniques ni cap widget React fill.
     IDEA-386 (reesmena del revisor) · Amb la base i la revisada a la mà, la pàgina que es pinta porta la
     marca de la revisió si esta s'hi veu (datesModificacioPagines.js): la Barra Taronja no diu mai
     l'instant d'una revisió que només toca tags o mostrarAlMur, ni tapa una data de publicació triada. */
  const plaR51 = useMemo(() => planTraduccioPagina(original, language), [original, language]);
  const page = useMemo(() => {
    void versioRevisions;
    const base = plaR51 ? plaR51.pagina : localitzaPagina(original, language, pageKey);
    const revisada = pageKey ? revisaPaginaSistema(pageKey, base) : base;
    return marcaRevisioVisible(pageKey, base, revisada, paginaPerAppNativa(revisada));
  }, [plaR51, original, language, pageKey, versioRevisions]);
  const contentLanguage = page.contentLanguage || 'ca';
  const etiquetaExtra = typeof etiquetaFinal === 'function' ? etiquetaFinal(t) : etiquetaFinal;
  /* Pla 261027_1154 (P1-61), Fase 1 (ordre del Mestre, 261027) · Abans, la
     targeta genèrica sempre. Ara og:image és la imatge que l'autor ha triat
     per a xarxes (og_image, o si no, featured_image; Llibre Mestre, P1-61) o,
     sense, la primera imatge pròpia de la pàgina (primeraImatgeSocial
     ('pagina'): page.image i, després, les del cos), ja absoluta i https. Els
     logotips no compten, ni el panorama que la pintura posa a una pàgina sense
     image (HERO_PER_DEFECTE): eixa pàgina, i una primera imatge que no es pot
     servir ('bloquejada'), porten la targeta genèrica de sempre
     (CAP_SOCIAL_BASE, OG-1). Una pàgina que nomena el panorama ella mateixa
     (/projecte) el porta: és la seua panoràmica (P1-60). La portada que es
     pinta no canvia (Llei del Píxel).
     Revisió adversarial (261027) · La triada viatja amb el seu alt: el de
     page.image (imageAlt) si és ella, i si no (la triada per l'autor o una
     foto del cos), el títol de la pàgina. Sense MIME ni mides: no es lligen
     dels bytes.
     Pla 261028_1526 (P1-61, Fase 2) · La regla viu a metadadesDePagina
     (config/metadadesSocials.js), compartida amb el prerender: la descripció
     és ara l'entradeta i, sense, el subtítol (decisió per defecte D6, igual
     al build), en text pla i amb el seu límit; el títol, també en text pla.
     Abans era el subtítol primer, i el head servit i el de l'app no deien el
     mateix. */
  const seo = useMemo(() => {
    const metadades = metadadesDePagina(page, opcionsDeLaImatgeSocial());
    return { ...metadades, image: metadades.image || resolveAsset(CAP_SOCIAL_BASE.image.url) };
  }, [page]);
  /* Revisió adversarial (261027) · Una pàgina muntada en context (chrome
     'context': el document destacat de la columna dreta del Xat) no és la de
     la ruta: el <head> és de qui la incrusta, i ella només n'és la reserva
     (fallback, la prioritat de RouteSEO). Abans es registrava com a vista i,
     des que la imatge depén de la pàgina, cada canvi de la seua foto (una
     còpia remota que arriba) la tornava a registrar darrere de SeoDelXat
     (XatSection.jsx), que només es remunta amb el títol o la descripció: la
     pestanya perdia «(N) Xat» i l'og:image era la foto del document. */
  const enContext = page.chrome === 'context';
  const externalConfig = useEstatUITaxonomia()?.externalConfig ?? null;
  const idPaginaTaxonomia = !enContext && pageKey ? idPaginaValidTaxonomia(`page/${pageKey}`) : null;
  const overlayTaxonomia = useTaxonomiaPaginaOverlay(idPaginaTaxonomia, externalConfig);
  const potEditarTaxonomia = usePotEditarTaxonomia();
  /* v1.2.29 · IDEA-395 (b) (Mestre, 29-11-2026) · El ✏️ de la barra blava convertix esta mateixa pàgina en l'espai
     de treball (EdicioDePaginaEnLloc), sense canviar de ruta ni d'URL, i en desar o tornar es torna a pintar la
     pàgina al mateix punt del desplaçament. L'estat recorda de quina pàgina és l'edició i on estava la lectura. */
  /* Revisió adversarial · L'estat és d'esta pàgina i d'esta obertura: es busca la closca des del ✏️ clicat (també dins
     de l'arrel ombra del connector de WordPress), cada obertura porta el seu testimoni (un desat lent d'una obertura
     anterior no tanca la nova) i, si la pàgina canvia o el permís desapareix, l'estat s'oblida (tornar enrere a la
     pàgina no reobri l'editor sol). En tornar, el desplaçament i el focus tornen al ✏️ de la lectura. */
  const { showToast } = useToast();
  const [enLloc, setEnLloc] = useState(null);
  const tornada = useRef(null);
  const obreEnLloc = useCallback(({ notaId = '', origen = null } = {}) => {
    const content = closcaDeLaRuta(origen);
    const node = content ? desplacadorDeNavegacio(content) : null;
    setEnLloc({ clau: pageKey, notaId, content, scrollTop: node ? node.scrollTop : 0, obertura: {} });
  }, [pageKey]);
  const surtDeLEdicio = useCallback((obertura) => {
    setEnLloc((previ) => {
      if (!previ || previ.obertura !== obertura) return previ;
      tornada.current = { content: previ.content, scrollTop: previ.scrollTop };
      return null;
    });
  }, []);
  const edicio = useEdicioEnLloc({ tipus: 'pagina', pageKey, enContext, onObriEnLloc: obreEnLloc });
  if (enLloc && (enLloc.clau !== pageKey || !edicio.editarVisible)) setEnLloc(null);
  const editantEnLloc = Boolean(enLloc && enLloc.clau === pageKey && edicio.editarVisible);
  const oberturaActual = editantEnLloc ? enLloc.obertura : null;
  const surtDAquestaObertura = useCallback(() => surtDeLEdicio(oberturaActual), [surtDeLEdicio, oberturaActual]);
  const anulaEdicio = edicio.anulaEnLloc;
  const notaEnLloc = editantEnLloc ? enLloc.notaId : '';
  const fallaDeLEdicio = useCallback(() => {
    anulaEdicio?.({ notaId: notaEnLloc });
    showToast?.(textosEdicioSistema(language).editorNoDisponible, 'info');
    surtDeLEdicio(oberturaActual);
  }, [anulaEdicio, notaEnLloc, showToast, language, surtDeLEdicio, oberturaActual]);
  useLayoutEffect(() => {
    const desti = tornada.current;
    if (editantEnLloc || !desti) return undefined;
    tornada.current = null;
    desti.content?.querySelector?.('header.bar-blue .bar-blue-right__editar')?.focus?.({ preventScroll: true });
    return restauraDesplacament(desti.content, desti.scrollTop);
  }, [editantEnLloc, pageKey]);
  useSEO({
    title: seo.title,
    description: seo.description,
    image: seo.image,
    ...(enContext ? { fallback: true } : null)
  });
  const propsDeText = propsDePaginaDeText(page, pageKey, t);
  /* Gauntlet 261030 (cicle 3, tc3-lang-ca-sobre-interficie-traduida) · Les
     etiquetes de la pàgina (page.labels, PAGE_COPY) són en valencià: cada una
     ho declara i PageFrame en posa el lang amb la interfície en una altra
     llengua. Les de reserva (la clau i «Pàgina», amb t) i la pastilla final
     (etiquetaFinal, amb t) són de la interfície: tal qual.
     IDEA-387 (v1.2.27 · G27-5) · Si hi ha overlay de taxonomia desat per a
     `page/<pageKey>`, la projecció s'aplica a l'instant a la capçalera.
     Reesmena del revisor · La projecció d'una pàgina de Sistema parla la llengua de la interfície com
     el copy (la lliure, amb el lang del contingut) i conserva davant les píndoles que no són taxonomia
     (la pastilla de llançament de /versions). Les de reserva (sense page.labels) no s'hi conserven: amb
     overlay, com abans, no es pinten. */
  const etiquetesCrudes = Array.isArray(page.labels) ? propsDeText.labels.map(label => typeof label === 'string' ? { text:label, lang:contentLanguage } : { ...label, lang:label?.lang||contentLanguage }) : propsDeText.labels;
  const etiquetesBase = Array.isArray(page.labels)
    ? projectaLabelsV27(etiquetesCrudes, { clauPagina: pageKey || null, idioma: language })
    : etiquetesCrudes;
  const etiquetesDeLOverlay = overlayTaxonomia
    ? projectaOverlayAPaginaDeSistema(overlayTaxonomia, Array.isArray(page.labels) ? etiquetesBase : [], language, contentLanguage)
    : null;
  const etiquetes = etiquetesDeLOverlay?.length ? etiquetesDeLOverlay : etiquetesBase;
  const esPaginaTerritorial = Boolean(
    !enContext && pageKey && (
      Array.isArray(page.labels)
      || page.isSystem
      || page.geografia
      || page.paratges
      || overlayTaxonomia?.geografia
    )
  );
  const elementsTerritori = esPaginaTerritorial
    ? elementsTerritorialsDe({ id: pageKey, isSystem: true, geografia: page.geografia, paratges: page.paratges }, towns, overlayTaxonomia?.geografia || null)
    : [];
  /* K19 (Gauntlet cl27_3) · El panell parteix de la taxonomia que la capçalera mostra de veres (la de
     l'overlay o la del copy), no d'una llista buida: desar no n'esborra cap categoria ni cap etiqueta.
     Les píndoles de reserva (la clau i «Pàgina») són de la interfície, no taxonomia: no hi compten.
     K4 · Este és l'únic control de `page/<pageKey>`, també a les portades de catàleg. */
  const labelsTaxonomia = overlayTaxonomia ? etiquetes : (Array.isArray(page.labels) ? etiquetesBase : []);
  /* IDEA-373 (Onada v1.2.26 · Lot G26-4) · A /legal, els fills editorials (TaulerTelemetria) entren
     dins de CosDeLaPagina (.sdp-amb-targetes, abans del clearfix ::after) perquè l'H3 i els paràgrafs
     s'adapten al costat de la targeta flotant de Reconeixements sense deixar cap buit vertical. */
  const integraFillsAlCos = !amagaCos && pageKey === 'legal' && String(projeccioLecturaLegal(page.html) || '').includes(MARCA_GRUP);
  const lectura = (
    <UniversalPage
      {...propsDeText}
      labels={etiquetaExtra ? [...etiquetes, etiquetaExtra] : etiquetes}
      {...(elementsTerritori.length > 0 ? { territori: elementsTerritori } : null)}
      showLogos={true}
      chrome={page.chrome || 'full'}
      topBarData={{
        showPin: false,
        ...(publicadorsEfectius ? { publicadorsRegistrats: publicadorsEfectius } : null)
      }}
      /* Gauntlet 261030 (Fase 3, TC3.3) · PAGE_COPY és sempre en valencià:
         amb la interfície en una altra llengua, l'H1, l'entradilla, l'alt de
         la portada i el cos en porten el lang (PageFrame ·
         llenguaDelContingut); els fills d'ací baix (botons de la interfície),
         no (cicle 3). */
      llenguaDelContingut={contentLanguage}
      {...(accioPrincipal ? { accioPrincipal } : null)}
      {...(abansIntro ? { abansIntro } : null)}
      {...(peuDePagina ? { peuDePagina } : null)}
      {...(etiquetaPeuDePagina ? { etiquetaPeuDePagina } : null)}
      {...(onConnect ? { onConnect } : null)}
      {...(objecte ? { objecte } : null)}
      {...(edicio.editarVisible ? { showEdit: true, onEdit: edicio.onEdit, editLabel: edicio.editLabel } : null)}
      {...(plaR51 && !plaR51.traduccio ? { traduccio: false } : null)}
    >
      {plaR51?.tipus === 'error' ? (
        <Alerta to="avis">{t('section.text.traduccioR51Error', 'Esta pàgina no té la traducció ben configurada: es mostra en la llengua original, sense traducció automàtica.')}</Alerta>
      ) : null}
      {pageKey === 'versions' ? (
        <BarreraDelTrosAccessori>
          <Suspense fallback={<LiniaVersioInstallada llengua={language} />}>
            <QuadreEstatCanalsVersions llengua={language} etiquetes={page.labels} />
          </Suspense>
        </BarreraDelTrosAccessori>
      ) : null}
      {!amagaCos && (
        <CosDeLaPagina html={page.html}>
          {pageKey==='reconeixements'?<BarreraDelTrosAccessori><Suspense fallback={null}><CreditsReconeixementsComplet language={language}/></Suspense></BarreraDelTrosAccessori>:null}
          {integraFillsAlCos ? children : null}
          {pageKey==='legal'?<BarreraDelTrosAccessori><Suspense fallback={null}><DeclaracioAccessibilitatEAA language={language}/></Suspense></BarreraDelTrosAccessori>:null}
        </CosDeLaPagina>
      )}
      {pageKey === 'versions' && !amagaCos ? (
        <BarreraDelTrosAccessori>
          <Suspense fallback={null}>
            <ArxiuHistoricVersions llengua={language} renderCos={(htmlHistoric) => <CosDeLaPagina html={htmlHistoric} />} />
          </Suspense>
        </BarreraDelTrosAccessori>
      ) : null}
      {pageKey==='fedivers'&&<BarreraDelTrosAccessori><Suspense fallback={null}><AparadorFediversity language={language}/></Suspense></BarreraDelTrosAccessori>}
      {pageKey==='node-zero'&&<BarreraDelTrosAccessori><Suspense fallback={null}><section className="cms-preview" data-testid="node-zero-consola-incrustada-section"><ConsolaIncrustada/></section></Suspense></BarreraDelTrosAccessori>}
      {integraFillsAlCos ? null : children}
      {idPaginaTaxonomia && potEditarTaxonomia ? (
        <BarreraDelTrosAccessori>
          <Suspense fallback={null}>
            <ControlEdicioTaxonomia
              idPagina={idPaginaTaxonomia}
              categoriesSistemaInicials={['Sistema']}
              labelsActuals={labelsTaxonomia}
            />
          </Suspense>
        </BarreraDelTrosAccessori>
      ) : null}
    </UniversalPage>
  );
  if (!editantEnLloc) return lectura;
  /* Mentre el tros arriba, la mateixa lectura i un avís per al lector de pantalla; si no arriba, la lectura, el canvi
     d'identitat desfet i un avís honest (fallaDeLEdicio). */
  return (
    <BarreraDelTrosAccessori fallback={lectura} onFalla={fallaDeLEdicio}>
      <Suspense fallback={<>{lectura}<p role="status" className="sr-only">{textosEdicioSistema(language).obrintEditor}</p></>}>
        <EdicioDePaginaEnLloc pageKey={pageKey} original={original} onSurt={surtDAquestaObertura} />
      </Suspense>
    </BarreraDelTrosAccessori>
  );
}

/* v1.2.29 · IDEA-395 (b) · En tornar de l'edició, la lectura encara no té tota l'alçada (portada, trossos diferits):
   es torna a posar el desplaçament cada 16 ms durant 1,5 s com a molt, i es para en arribar-hi, en el primer gest de
   la persona (roda, toc, punter o tecla) o quan la pàgina canvia (la neteja de l'efecte), com el restaurador del
   router (useScrollDeNavegacio). Temporitzadors i no requestAnimationFrame: una pestanya en segon pla també torna. */
const GESTOS_QUE_ATUREN = ['wheel', 'touchstart', 'pointerdown', 'keydown'];
const TERMINI_RESTAURACIO_MS = 1500;
function restauraDesplacament(content, top) {
  if (typeof window === 'undefined' || !content || !Number.isFinite(top)) return undefined;
  const inici = Date.now();
  let marca = null;
  let aturat = false;
  const atura = () => {
    aturat = true;
    if (marca != null) window.clearTimeout(marca);
    for (const gest of GESTOS_QUE_ATUREN) window.removeEventListener(gest, atura, true);
  };
  for (const gest of GESTOS_QUE_ATUREN) window.addEventListener(gest, atura, { capture: true, passive: true });
  const prova = () => {
    if (aturat) return;
    const node = desplacadorDeNavegacio(content);
    if (node) node.scrollTop = top;
    if (!node || Math.abs(node.scrollTop - top) <= 1 || Date.now() - inici >= TERMINI_RESTAURACIO_MS) {
      atura();
      return;
    }
    marca = window.setTimeout(prova, 16);
  };
  prova();
  return atura;
}

/* v1.2.29 · IDEA-395 (b) · La closca de l'app (.app-main__content, la del restaurador del router) buscada des del ✏️
   clicat: closest funciona dins de l'arrel ombra del connector de WordPress, on document no hi arriba. Sense origen
   (proves, cridades sense esdeveniment), la del document. */
function closcaDeLaRuta(origen) {
  const desDelBoto = origen?.closest?.('.app-main__content');
  if (desDelBoto) return desDelBoto;
  if (typeof document === 'undefined') return null;
  return document.querySelector('.app-main__content');
}
