import { useMemo } from 'react';
import CatalegWorkspace from '../../components/universal/CatalegWorkspace.jsx';
import { UniversalPage } from '../../components/universal/UniversalPage.jsx';
import { COPYRIGHT_SDP_EDITORIAL } from '../../components/universal/editorial.js';
import { useSessioOpcional } from '../../app/contexts/SessionContext.jsx';
import { useUIActions } from '../../app/contexts/UIContext';
import { adoptaFullDiferit } from '../../config/fullDiferit.js';
import cssRutesPoble from '../../css/diferit-rutes-poble.css?inline';
import { RUTES_LA_TORRE } from '../../data/patrimoni/rutesDePoble.js';
import { useSEO } from '../../hooks/useSEO.js';
import TextSection from '../text/TextSection';
import EmpremtaFont from './EmpremtaFont.jsx';
import PortadaLlibreColumna2 from './PortadaLlibreColumna2.jsx';
import RutesDePobleSection, { Ruta } from './RutesDePobleSection.jsx';
import { traductorPatrimoni } from './textosPatrimoni.js';

const adoptaEstilsRutesPoble = (node) => {
  if (node) adoptaFullDiferit(node, 'rutes-poble', cssRutesPoble);
};

/* IDEA-405 (v1.2.28 · carril C5) · Els rètols del workspace, en les 5 llengües. El contingut documental (els eixos, les
   parades i el programa) continua en la llengua de la font. */
const TEXTOS = Object.freeze({
  ca: Object.freeze({ llibres: 'Itineraris', rutes: 'Rutes', totes: (n) => `Totes les rutes (${n})`, cerca: 'Cerca una ruta o una parada', buit: 'Cap ruta no coincidix amb la cerca.' }),
  es: Object.freeze({ llibres: 'Itinerarios', rutes: 'Rutas', totes: (n) => `Todas las rutas (${n})`, cerca: 'Busca una ruta o una parada', buit: 'Ninguna ruta coincide con la búsqueda.' }),
  en: Object.freeze({ llibres: 'Itineraries', rutes: 'Routes', totes: (n) => `All routes (${n})`, cerca: 'Search a route or a stop', buit: 'No route matches the search.' }),
  eu: Object.freeze({ llibres: 'Ibilbideak', rutes: 'Ibilbideak', totes: (n) => `Ibilbide guztiak (${n})`, cerca: 'Bilatu ibilbide edo geldialdi bat', buit: 'Ez dago bilaketarekin bat datorren ibilbiderik.' }),
  gl: Object.freeze({ llibres: 'Itinerarios', rutes: 'Rutas', totes: (n) => `Todas as rutas (${n})`, cerca: 'Busca unha ruta ou unha parada', buit: 'Ningunha ruta coincide coa busca.' })
});
export const textosRutesWorkspace = (llengua = 'ca') => TEXTOS[String(llengua || 'ca').slice(0, 2)] ?? TEXTOS.ca;

const slugDe = (text) => String(text ?? '').normalize('NFD').replace(/\p{M}/gu, '').toLowerCase()
  .replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '');

/** El model del workspace des de la mateixa forma de dades (PLANTILLA_RUTES_DE_POBLE): el conjunt d'un poble és un
    llibre i cada ruta n'és una fitxa amb el seu camí (/page/rutes-de-poble/ruta-<n>). Cap dada nova. */
export function modelRutesDePoble(conjunt = RUTES_LA_TORRE, tr = (_clau, reserva) => reserva) {
  const rutes = Array.isArray(conjunt?.rutes) ? conjunt.rutes : [];
  const idLlibre = slugDe(conjunt?.poble) || 'rutes';
  return {
    status: 'ready',
    itemsComplete: true,
    canAutoSelect: () => false,
    categories: [{ id: idLlibre, slugRuta: idLlibre, label: conjunt?.font?.titol || conjunt?.poble || idLlibre, count: rutes.length }],
    items: rutes.map((ruta) => ({
      id: `ruta-${ruta.numero}`,
      slugRuta: `ruta-${ruta.numero}`,
      title: `${tr('patrimoni.rutes.ruta', 'Ruta')} ${ruta.numero} · ${ruta.eix}`,
      subtitle: `${ruta.temps} · ${ruta.distancia}`,
      lead: ruta.lema || '',
      glyph: '🥾',
      lang: 'ca',
      categoryIds: [idLlibre],
      ruta,
      searchText: [ruta.eix, ruta.lema, ...ruta.parades.map((parada) => `${parada.titol} ${parada.explicacio || ''}`)].join(' ')
    }))
  };
}

function PaginaDeRuta({ item, conjunt, tr, onClose }) {
  const font = conjunt.font ?? {};
  useSEO({
    title: `${item.title} · ${conjunt.poble}`,
    description: `${item.title} (${item.subtitle}) · ${font.titol || conjunt.poble}.`,
    index: true
  });
  return (
    <UniversalPage chrome="full" title={item.title} subtitle={item.subtitle} llenguaDelContingut="ca" showLogos={true}
      copyright={COPYRIGHT_SDP_EDITORIAL} topBarData={{ showPin: false }} onBack={onClose}>
      <section ref={adoptaEstilsRutesPoble} className="sdp-rutes-poble sdp-cataleg-workspace__fitxa" aria-label={item.title}>
        <Ruta ruta={item.ruta} tr={tr} ambTitol={false} />
        <EmpremtaFont font={font} tr={tr} />
      </section>
    </UniversalPage>
  );
}

/** IDEA-405 (v1.2.28 · carril C5) · /page/rutes-de-poble com a CatalegWorkspace: Columna 1 amb el llibre d'itineraris
    del poble, Columna 2 amb la Card de Portada i les rutes, i Columna 3 amb la portada (la consulta de sempre) o la
    fitxa de cada ruta, amb camí propi. */
export default function RutesWorkspaceSection({ page = null, accioPrincipal = null, children = null, itemSlug = null, sincronitzaRuta = false, conjunt = RUTES_LA_TORRE }) {
  const { t, language = 'ca' } = useUIActions();
  const esSuperadmin = useSessioOpcional()?.esSuperadmin === true;
  const tr = useMemo(() => traductorPatrimoni(t), [t]);
  const tx = textosRutesWorkspace(language);
  const model = useMemo(() => modelRutesDePoble(conjunt, tr), [conjunt, tr]);
  const total = model.items.length;
  const titolLlibre = conjunt?.font?.titol || conjunt?.poble || '';
  return (
    /* Sense `font`: les rutes no són cap font de projeccions (FONTS_CATALEG). L'id és la clau que ja duia el modal
       «Afig Catàleg / Fitxa» de la consulta (font="rutes-de-poble"). */
    <CatalegWorkspace
      id="rutes-de-poble"
      ruta="/page/rutes-de-poble"
      model={model}
      itemSlug={itemSlug}
      sincronitzaRuta={sincronitzaRuta}
      afegirCataleg={esSuperadmin}
      permetreAfigCataleg
      avisLlista={({ selection, onObrePortada }) => (
        <PortadaLlibreColumna2
          titol={titolLlibre}
          subtitol={<><span lang="ca">{conjunt?.poble}</span>{` · ${total}`}</>}
          glif="🥾"
          activa={selection?.itemId == null}
          llengua={language}
          onObrePortada={() => onObrePortada(selection?.categoryId ?? '__all__')}
        />
      )}
      labels={{ categories: tx.llibres, items: tx.rutes, all: tx.totes(total), search: tx.cerca, empty: tx.buit, noResults: tx.buit }}
      renderDetail={({ item, onClose }) => {
        if (item?.ruta) return <PaginaDeRuta key={item.id} item={item} conjunt={conjunt} tr={tr} onClose={onClose} />;
        const consulta = <RutesDePobleSection conjunt={conjunt} ambAfig={false} />;
        /* Integració v1.2.28 · IDEA-23 (barra sencera amb CONNECTAR): també la caiguda sense pàgina de text porta la barra. */
        if (!page) return <UniversalPage chrome="full" title={titolLlibre} copyright={COPYRIGHT_SDP_EDITORIAL} llenguaDelContingut="ca">{consulta}{children}</UniversalPage>;
        return (
          <TextSection page={page} pageKey="rutes-de-poble" accioPrincipal={accioPrincipal}>
            {consulta}
            {children}
          </TextSection>
        );
      }}
    />
  );
}
