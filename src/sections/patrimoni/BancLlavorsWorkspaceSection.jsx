import { useMemo, useRef } from 'react';
import CatalegWorkspace from '../../components/universal/CatalegWorkspace.jsx';
import { UniversalPage } from '../../components/universal/UniversalPage';
import { COPYRIGHT_SDP_EDITORIAL } from '../../components/universal/editorial.js';
import { useFullDiferit } from '../../config/fullDiferit.js';
import cssWorkspaceLlibres from '../../css/diferit-workspace-llibres.css?inline';
import { usePublicadorsRegistrats } from '../../hooks/usePublicadorsRegistrats.js';
import { useSEO } from '../../hooks/useSEO';
import { Navigate, Link, useRouter } from '../../app/contexts/RouterContext';
import { FONTS_BANC_LLAVORS, entradesDelCataleg, llibresDelBancDeLlavors, textDeCercaDeLEntrada } from '../../data/patrimoni/bancLlavors.js';
import { presentacioDeLaFont } from '../../data/patrimoni/catalegsMultipoble.js';
import { useSessioOpcional } from '../../app/contexts/SessionContext.jsx';
import { useLaminesBotaniquesNode0 } from './useLaminesBotaniquesNode0.js';
import { useEstudiUniversitariLlavors } from './useEstudiUniversitariLlavors.js';
import { useCarpologiaLlavors34 } from './useCarpologiaLlavors34.js';
import { ESPECIES_HERBARI_LA_TORRE_117 } from '../../data/patrimoni/herbariLaTorre117.js';
import { fitxaHerbariDeLaVarietat } from '../../data/patrimoni/baseUniversalEspecies.js';
import { useUIActions, useUIStateOpcional } from '../../app/contexts/UIContext';
import TextSection from '../text/TextSection';
import { Fitxa, FitxaDeLaFont } from './BancLlavorsSection.jsx';
import PortadaLlibreColumna2 from './PortadaLlibreColumna2.jsx';
import { resolPortadaBotanicaColor } from './portadaBotanicaColor.js';
import { textosBibliotecaAgricola } from './i18nBibliotecaAgricola.js';
import { textosFitxaBotanica } from './i18nFitxaBotanica.js';
import { textosPatrimoniA11y } from './i18nPatrimoniA11y.js';
import { traductorPatrimoni } from './textosPatrimoni.js';

function useConsultaDelRouterObjeto() {
  try {
    return useRouter() ?? null;
  } catch {
    return null;
  }
}

function useConsultaDelRouter() {
  return useConsultaDelRouterObjeto()?.searchParams?.toString() ?? '';
}

export const TOTAL_FITXES_BANC_LLAVORS = FONTS_BANC_LLAVORS.reduce((suma, font) => suma + entradesDelCataleg(font.id).length, 0);

export function rotolDelLlibre(txBib, clauText) {
  const rotol = txBib?.[clauText];
  if (typeof rotol !== 'function') return rotol;
  return rotol(clauText === 'llibreHerbari' ? ESPECIES_HERBARI_LA_TORRE_117.length : TOTAL_FITXES_BANC_LLAVORS);
}

export function elementsDelBancDeLlavors(cataleg = null, etiquetaLamina = '') {
  return FONTS_BANC_LLAVORS.flatMap((font) => entradesDelCataleg(font.id).map((entrada) => {
    const lamina = cataleg?.obteLaminaBotanicaNode0(entrada.id);
    return {
      id: entrada.id,
      title: entrada.nom,
      subtitle: entrada.nomCientific,
      categoryIds: [font.id],
      glyph: '🌱',
      ...(lamina?.imatgePrincipal ? {
        imageUrl: lamina.imatgePrincipal,
        imageAlt: `${entrada.nom} (${entrada.nomCientific}) · ${etiquetaLamina}`
      } : null),
      lead: font.autoria,
      entrada,
      font,
      searchText: [textDeCercaDeLEntrada(entrada), font.autoria].join(' ')
    };
  }));
}

function PaginaVarietatLlavors({ item, dadesEstudi, carpologia = null, onClose, children }) {
  const routerOpcional = useConsultaDelRouterObjeto();
  const uiStateOpcional = useUIStateOpcional();
  if (!routerOpcional || !uiStateOpcional) return <article>{children}</article>;
  return (
    <PaginaVarietatLlavorsAmbRouter item={item} dadesEstudi={dadesEstudi} carpologia={carpologia} onClose={onClose}>
      {children}
    </PaginaVarietatLlavorsAmbRouter>
  );
}

function PaginaVarietatLlavorsAmbRouter({ item, dadesEstudi, carpologia = null, onClose, children }) {
  const { dadesBarra } = usePublicadorsRegistrats({ recursTipus: 'llavor', recursId: item.id });
  const { entrada, font } = item;
  const fotosPortada = useMemo(() => {
    const estudiFotos = Array.isArray(dadesEstudi?.fotos) ? dadesEstudi.fotos : [];
    const carpFotos = Array.isArray(carpologia?.fotos_llavor)
      ? carpologia.fotos_llavor.map((f) => ({
        vista: 'llavor_seca',
        file_title: f.titol_fitxer,
        src: f.url_imatge,
        autoria: f.autoria,
        llicencia: f.llicencia,
        llicencia_url: f.llicencia_url,
        url_origen: f.url_pagina_commons,
      }))
      : [];
    return [...estudiFotos, ...carpFotos];
  }, [dadesEstudi?.fotos, carpologia?.fotos_llavor]);
  const catalegNode0 = useLaminesBotaniquesNode0();
  const lamina = catalegNode0?.obteLaminaBotanicaNode0(entrada.id);
  const dretsLlibre = presentacioDeLaFont(font).llicencia;
  const portada = resolPortadaBotanicaColor({
    fotos: fotosPortada,
    imatgesDoctorals: entrada.imatgesDoctorals,
    lamina,
    fallbackUrl: item.imageUrl,
    dretsText: dretsLlibre,
    inclouDretsText: true,
  });
  const imatgeHero = portada.src;
  useSEO({
    title: `${entrada.nom} (${entrada.nomCientific}) · Banc de llavors`,
    description: `${entrada.nom} (${entrada.nomCientific}) · ${font.autoria}.`,
    image: imatgeHero,
    index: true
  });
  return (
    <UniversalPage
      chrome="full"
      title={entrada.nom}
      subtitle={entrada.nomCientific}
      heroImage={imatgeHero}
      heroAlt={imatgeHero ? `${entrada.nom} (${entrada.nomCientific})` : undefined}
      llenguaDelContingut="ca"
      showLogos={true}
      topBarData={{ showPin: false, ...dadesBarra }}
      onBack={onClose}
      copyright={portada.src ? portada.copyright : dretsLlibre}
    >
      {children}
    </UniversalPage>
  );
}

function VistaFitxaVarietatLlavors({ item, tr, language, txBib, onClose, onTriaItem, children }) {
  const { entrada } = item;
  const dades = useEstudiUniversitariLlavors(entrada.id);
  const carpologia = useCarpologiaLlavors34(entrada.id);
  return (
    <PaginaVarietatLlavors item={item} dadesEstudi={dades} carpologia={carpologia} onClose={onClose}>
      <div className="sdp-cataleg-workspace__fitxa">
        <FitxaLlavorsUniversitaria
          key={entrada.id}
          entrada={entrada}
          dadesCarregades={dades}
          carpologia={carpologia}
          autoFocus={false}
          totes={entradesDelCataleg(item.font.id)}
          font={item.font}
          tr={tr}
          onTriaEntrada={(nou) => onTriaItem(nou.id)}
          onTanca={onClose}
          llengua={language}
        />
      </div>
      <EspecieALHerbari idVarietat={entrada.id} titol={txBib.especieALHerbari} />
      <section className="sdp-cataleg-workspace__font" key={item.font.id}>
        <h3>{item.font.autoria}</h3>
        <FitxaDeLaFont font={item.font} tr={tr} llengua={language} />
      </section>
      {children}
    </PaginaVarietatLlavors>
  );
}

function PaginaPresentacioLlibreLlavors({ item, tr, language, onClose, children }) {
  const { presentacio, font } = item;
  return (
    <UniversalPage
      chrome="full"
      title={presentacio.title}
      subtitle={presentacio.subtitle}
      lead={presentacio.lead}
      llenguaDelContingut="ca"
      showLogos={true}
      topBarData={{ showPin: false }}
      onBack={onClose}
      copyright={font?.llicencia || presentacio.llicencia || COPYRIGHT_SDP_EDITORIAL}
      labels={[
        { text: 'Catàlegs', className: 'sdp-badge-system', href: '/categoria/catalegs' },
        { text: font?.ambit || presentacio.procedencia || 'Banc de llavors', className: 'sdp-badge-category' }
      ]}
    >
      <div className="sdp-cataleg-workspace__fitxa">
        {font ? <FitxaDeLaFont font={font} tr={tr} llengua={language} /> : null}
      </div>
      {children}
    </UniversalPage>
  );
}

function EspecieALHerbari({ idVarietat, titol }) {
  const idHerbari = fitxaHerbariDeLaVarietat(idVarietat);
  const fitxa = idHerbari ? ESPECIES_HERBARI_LA_TORRE_117.find((e) => e.id === idHerbari) : null;
  if (!fitxa) return null;
  return (
    <section className="sdp-cataleg-workspace__fitxa" aria-label={titol}>
      <h3>{titol}</h3>
      <p><Link to={`/page/herbari/${encodeURIComponent(fitxa.id)}`}><span lang="ca">{fitxa.nomValencia}</span> (<i>{fitxa.nomCientific}</i>)</Link></p>
    </section>
  );
}

export function FitxaLlavorsUniversitaria(props) {
  const { dadesCarregades, carpologia, ...restaProps } = props;
  const dadesHook = useEstudiUniversitariLlavors(dadesCarregades !== undefined ? null : restaProps.entrada?.id);
  const carpologiaHook = useCarpologiaLlavors34(carpologia !== undefined ? null : restaProps.entrada?.id);
  const dades = dadesCarregades !== undefined ? dadesCarregades : dadesHook;
  const carpologiaEfectiva = carpologia !== undefined ? carpologia : carpologiaHook;
  return <Fitxa {...restaProps} estudi={dades?.estudi || null} fotos={dades?.fotos || null} carpologia={carpologiaEfectiva} />;
}

export default function BancLlavorsWorkspaceSection({ page, accioPrincipal, children, itemSlug = null, sincronitzaRuta = false }) {
  const arrelRef = useRef(null);
  useFullDiferit(arrelRef, 'workspace-llibres', cssWorkspaceLlibres);
  const search = useConsultaDelRouter();
  const llibreLlegat = new URLSearchParams(search || '').get('llibre');
  const esSuperadmin = useSessioOpcional()?.esSuperadmin === true;
  const uiActions = useUIActions();
  const t = uiActions?.t;
  const language = useUIStateOpcional()?.language || uiActions?.language || 'ca';
  const txPat = textosPatrimoniA11y(language);
  const txBib = textosBibliotecaAgricola(language);
  const tr = useMemo(() => traductorPatrimoni(t), [t]);
  const llibresLlavors = useMemo(() => llibresDelBancDeLlavors(), []);
  const cataleg = useLaminesBotaniquesNode0(true);

  const model = useMemo(() => {
    const fitxes = elementsDelBancDeLlavors(cataleg, txBib.laminaBotanicaNode0);
    return {
      status: 'ready',
      itemsComplete: true,
      canAutoSelect: () => false,
      llibres: llibresLlavors,
      categories: llibresLlavors.map((llibre) => ({
        id: llibre.id,
        slugRuta: llibre.id,
        label: llibre.titolCurt,
        count: entradesDelCataleg(llibre.id).length
      })),
      items: fitxes
    };
  }, [cataleg, txBib.laminaBotanicaNode0, llibresLlavors]);

  if (llibreLlegat === 'calendari') return <Navigate to="/page/calendari-agricola" replace />;
  if (llibreLlegat === 'anatomia') return <Navigate to="/page/pou-de-la-neu" replace />;

  return (
    <div ref={arrelRef} className="sdp-workspace-llibres sdp-workspace-llibres--conte-columnes">
      <div className="sdp-workspace-llibres__cos">
        <CatalegWorkspace
      id="banc-llavors-p069"
      font="llavors"
      destiPublicacio="llavors"
      ruta="/page/banc-de-llavors"
      itemSlug={itemSlug}
      sincronitzaRuta={sincronitzaRuta}
      afegirCataleg={esSuperadmin}
      permetreAfigCataleg
      model={model}
      avisLlista={({ selection, onObrePortada }) => {
        const llibreActiuCat = selection?.categoryId && selection.categoryId !== '__all__'
          ? llibresLlavors.find((l) => l.id === selection.categoryId) || null
          : null;
        const titolContingut = llibreActiuCat ? llibreActiuCat.titolCurt : page?.title;
        const titolPortada = titolContingut || txPat.totsElsCatalegs;
        const recomptePortada = llibreActiuCat
          ? entradesDelCataleg(llibreActiuCat.id).length
          : TOTAL_FITXES_BANC_LLAVORS;
        const subtitolPortada = llibreActiuCat
          ? <><span lang="ca">{llibreActiuCat.presentacio?.procedencia || llibreActiuCat.presentacio?.title || llibreActiuCat.titolCurt}</span>{` · ${recomptePortada}`}</>
          : `${textosFitxaBotanica(language).portadaRecompteCatalegs(FONTS_BANC_LLAVORS.length)} · ${recomptePortada}`;
        return (
          <PortadaLlibreColumna2
            titol={titolPortada}
            llenguaTitol={titolContingut ? 'ca' : undefined}
            subtitol={subtitolPortada}
            glif="🌱"
            activa={selection?.itemId == null}
            llengua={language}
            onObrePortada={() => onObrePortada(llibreActiuCat ? llibreActiuCat.id : '__all__')}
          />
        );
      }}
      labels={{ categories: txPat.catalegs, items: txPat.varietats, all: txPat.totsElsCatalegs }}
      renderDetail={({ item, selection, onClose, onTriaItem }) => {
        if (item) {
          return (
            <VistaFitxaVarietatLlavors
              key={item.entrada.id}
              item={item}
              tr={tr}
              language={language}
              txBib={txBib}
              onClose={onClose}
              onTriaItem={onTriaItem}
            >
              {children}
            </VistaFitxaVarietatLlavors>
          );
        }
        const llibreSeleccionat = selection?.categoryId && selection.categoryId !== '__all__'
          ? llibresLlavors.find((l) => l.id === selection.categoryId)
          : null;
        if (llibreSeleccionat?.presentacio) {
          const fontDelLlibre = FONTS_BANC_LLAVORS.find((f) => f.id === llibreSeleccionat.id) || null;
          return (
            <PaginaPresentacioLlibreLlavors
              key={llibreSeleccionat.presentacio.id}
              item={{ presentacio: llibreSeleccionat.presentacio, font: fontDelLlibre }}
              tr={tr}
              language={language}
              onClose={onClose}
            >
              {children}
            </PaginaPresentacioLlibreLlavors>
          );
        }
        return (
          <TextSection
            page={page}
            pageKey="banc-de-llavors"
            accioPrincipal={accioPrincipal}
          >
            {FONTS_BANC_LLAVORS.map((font) => (
              <section className="sdp-cataleg-workspace__fitxa" key={font.id}>
                <h3>{font.autoria}</h3>
                <FitxaDeLaFont font={font} tr={tr} llengua={language} />
              </section>
            ))}
            {children}
          </TextSection>
        );
      }}
        />
      </div>
    </div>
  );
}
