import { useMemo } from 'react';
import CatalegWorkspace from '../../components/universal/CatalegWorkspace.jsx';
import { UniversalPage } from '../../components/universal/UniversalPage';
import { COPYRIGHT_SDP } from '../../components/universal/editorial.js';
import { usePublicadorsRegistrats } from '../../hooks/usePublicadorsRegistrats.js';
import { useSEO } from '../../hooks/useSEO';
import { useUIActions } from '../../app/contexts/UIContext';
import { useSessioOpcional } from '../../app/contexts/SessionContext.jsx';
import { Link, useRouter } from '../../app/contexts/RouterContext.jsx';
import { llibresDelBancDeLlavors } from '../../data/patrimoni/bancLlavors.js';
import { varietatsDeLaFitxaHerbari } from '../../data/patrimoni/baseUniversalEspecies.js';
import { textosBibliotecaAgricola } from './i18nBibliotecaAgricola.js';
import { resolRutaCataleg } from '../../data/patrimoni/catalegsMultipoble.js';
import TextSection from '../text/TextSection';
import FitxaHerbari from './FitxaHerbari.jsx';
import { useEstudiUniversitariHerbari } from './useEstudiUniversitariHerbari.js';
import PortadaLlibreColumna2 from './PortadaLlibreColumna2.jsx';
import { useLaminesBotaniquesNode0 } from './useLaminesBotaniquesNode0.js';
import { textosHerbari } from './textosHerbari.js';
import { modelHerbariWorkspace } from './modelHerbariWorkspace.js';

function useSearchHerbari() {
  try {
    return useRouter()?.searchParams?.toString() ?? '';
  } catch {
    return '';
  }
}

function PaginaPresentacioHerbari({ item, onClose, children }) {
  const { presentacio } = item;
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
      copyright={COPYRIGHT_SDP}
      labels={[
        { text: 'Catàlegs', className: 'sdp-badge-system', href: '/categoria/catalegs' },
        { text: presentacio.procedencia || 'La Torre de les Maçanes', className: 'sdp-badge-category' }
      ]}
    >
      <div className="sdp-cataleg-workspace__fitxa">
        <p lang="ca">{presentacio.lead}</p>
      </div>
      {children}
    </UniversalPage>
  );
}

/* IDEA-407/408 (v1.2.28 · C5) · Una de les 4 espècies compartides de la Base Universal (alfàbega, julivert, olivera i
   panís) porta a les seues varietats del Llibre «Banc de Llavors», pel camí canònic de cada fitxa. Les altres 113, res. */
function VarietatsAlBancDeLlavors({ idFitxa, llengua }) {
  const varietats = useMemo(() => {
    const ids = varietatsDeLaFitxaHerbari(idFitxa);
    if (!ids.length) return [];
    const fitxes = llibresDelBancDeLlavors().flatMap(llibre => llibre.items.filter(item => item !== llibre.presentacio));
    return ids.map(id => fitxes.find(fitxa => fitxa.id === id)).filter(Boolean);
  }, [idFitxa]);
  if (!varietats.length) return null;
  const titol = textosBibliotecaAgricola(llengua).varietatsAlBanc;
  return (
    <section className="sdp-cataleg-workspace__fitxa" aria-label={titol}>
      <h3>{titol}</h3>
      <ul>
        {varietats.map(fitxa => (
          <li key={fitxa.id}><Link to={fitxa.href}><span lang="ca">{fitxa.nom}</span></Link> (<i>{fitxa.nomCientific}</i>)</li>
        ))}
      </ul>
    </section>
  );
}

/* CL27-3 (v1.2.27) · La fitxa amb el seu estudi universitari i les fotos verificades, quan n'hi ha. */
function FitxaHerbariAmbEstudi({ especie, textos, llengua }) {
  const dades = useEstudiUniversitariHerbari(especie?.id);
  return <FitxaHerbari especie={especie} textos={textos} llengua={llengua} estudi={dades?.estudi || null} fotos={dades?.fotos || null} />;
}

function PaginaFitxaHerbari({ item, textos, onClose, children }) {
  const { dadesBarra } = usePublicadorsRegistrats({ recursTipus: 'planta', recursId: item.id });
  const imatgeHero = item.dades?.imatgesDoctorals?.[0]?.src || item.imageUrl || undefined;
  useSEO({
    title: `${item.title} (${item.subtitle}) · ${textos.titol}`,
    description: `${item.title} (${item.subtitle}) · Herbari etnobotànic de La Torre de les Maçanes.`,
    image: imatgeHero,
    index: true
  });
  return (
    <UniversalPage
      chrome="full"
      title={item.title}
      subtitle={item.subtitle}
      heroImage={imatgeHero}
      heroAlt={imatgeHero ? `${item.title} (${item.subtitle})` : undefined}
      llenguaDelContingut="ca"
      showLogos={true}
      topBarData={{ showPin: false, ...dadesBarra }}
      onBack={onClose}
      copyright={COPYRIGHT_SDP}
    >
      {children}
    </UniversalPage>
  );
}

export default function HerbariWorkspaceSection({
  page = null,
  accioPrincipal = null,
  children = null,
  itemSlug = null,
  sincronitzaRuta = false
}) {
  const { language = 'ca' } = useUIActions();
  const esSuperadmin = useSessioOpcional()?.esSuperadmin === true;
  const search = useSearchHerbari();
  const textos = textosHerbari(language);
  const cataleg = useLaminesBotaniquesNode0();
  const model = useMemo(() => modelHerbariWorkspace(textos, cataleg?.obteLaminaBotanicaNode0), [textos, cataleg]);
  const llibrePrincipal = model.llibres?.[0] || null;
  const resolucioCataleg = useMemo(() => {
    const params = new URLSearchParams(search || '');
    if (!params.has('cataleg') && !params.has('fitxa')) return null;
    return Array.isArray(model.llibres) ? resolRutaCataleg(search, model.llibres) : null;
  }, [search, model.llibres]);

  const fitxa = (item) => (item ? (
    <section className="sdp-cataleg-workspace__fitxa" aria-label={item.title}>
      <FitxaHerbariAmbEstudi key={item.id} especie={item.dades} textos={textos} llengua={language} />
    </section>
  ) : (
    <p>{textos.documental}</p>
  ));

  return (
    <CatalegWorkspace
      font="herbari"
      destiPublicacio="herbari"
      model={model}
      id="herbari-p069"
      ruta="/page/herbari"
      itemSlug={itemSlug}
      sincronitzaRuta={sincronitzaRuta}
      afegirCataleg={esSuperadmin}
      permetreAfigCataleg
      navegacioLlibres={resolucioCataleg ? {
        categoriaInicial: '__all__',
        fitxaInicial: resolucioCataleg.item?.kind === 'presentacio' ? null : resolucioCataleg.item?.id ?? null,
        portadaInicial: resolucioCataleg.item?.kind === 'presentacio' ? resolucioCataleg.item.id : null
      } : null}
      /* IDEA-378 (K9, integració CL27-3) · `portadaOberta` és la marca del workspace: dura fins al canvi de
         selecció següent («Tots», una categoria o una fitxa tornen al detall de sempre). El subtítol (rejected[5])
         només marca lang="ca" el paratge; el recompte va en la llengua de la interfície. */
      avisLlista={({ selection, portadaOberta, onObrePortada }) => (llibrePrincipal ? (
        <PortadaLlibreColumna2
          titol={llibrePrincipal.presentacio?.title || llibrePrincipal.title}
          subtitol={<><span lang="ca">{llibrePrincipal.presentacio?.procedencia || 'La Torre de les Maçanes'}</span>{` · ${model.items.length} ${textos.fitxes}`}</>}
          glif="🌿"
          activa={selection?.itemId == null && (portadaOberta || resolucioCataleg?.item?.kind === 'presentacio' || !page)}
          llengua={language}
          onObrePortada={() => onObrePortada(selection?.categoryId ?? '__all__')}
        />
      ) : null)}
      labels={{
        categories: textos.us,
        items: textos.titol,
        all: textos.tots,
        search: textos.cerca,
        empty: textos.buit,
        noResults: textos.buit
      }}
      renderDetail={({ item, onClose, portadaOberta }) => {
        if (item) {
          return (
            <PaginaFitxaHerbari key={item.id} item={item} textos={textos} onClose={onClose}>
              {fitxa(item)}
              <VarietatsAlBancDeLlavors idFitxa={item.id} llengua={language} />
              {children}
            </PaginaFitxaHerbari>
          );
        }
        if ((portadaOberta && llibrePrincipal?.presentacio) || (resolucioCataleg?.item?.kind === 'presentacio' && resolucioCataleg.llibre?.presentacio)) {
          const presentacio = resolucioCataleg?.llibre?.presentacio || llibrePrincipal.presentacio;
          return (
            <PaginaPresentacioHerbari
              key={presentacio.id}
              item={{ presentacio }}
              onClose={onClose}
            >
              {children}
            </PaginaPresentacioHerbari>
          );
        }
        if (!page) return fitxa(null);
        return (
          <TextSection page={page} pageKey="herbari" accioPrincipal={accioPrincipal}>
            {fitxa(null)}
            {children}
          </TextSection>
        );
      }}
    />
  );
}
