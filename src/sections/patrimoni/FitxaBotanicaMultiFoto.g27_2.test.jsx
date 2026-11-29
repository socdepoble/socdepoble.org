/**
 * FitxaBotanicaMultiFoto.g27_2.test.jsx — Onada Nocturna v1.2.27 (G27-2)
 * Verifica:
 *   1. GaleriaBotanicaPedraSeca (multi-foto Node 0 + làmines, rebuig SVG/no aprovades/insegures,
 *      ordenació de vistes, miniatures clicables, fletxes, aria-live, atribució CC i <dialog> zoom).
 *   2. BlocToxicitatBotanica (banner superior WCAG AAA per mortal, alta, moderada_per_organ; ocult si innòcua).
 *   3. BlocAcademicBotanic (taxonomia GBIF, bibliografia oficial, contradiccions i Segell Multi-IA en 5 idiomes).
 *   4. Reutilització compartida a FitxaHerbari i BancLlavorsSection (Fitxa), amb dades de mostra: cap font de
 *      producció no porta encara estudi ni fotos; la fitxa real (sense estudi) la fixa
 *      FitxaBotanica.integracio.cl27.test.jsx (K21).
 *   5. IDEA-378: Portada del llibre sempre 1a fila de la Columna 2 a Herbari, Banc de Llavors i «Què dinem?», i el
 *      clic canvia el detall de veritat (K20: el títol h1 del detall i aria-current, no un text que ja hi era).
 * Integració CL27-3: els rols del carrusel són els de la llengua (K16) i l'avís de toxicitat no és role="alert" (K7).
 */
import { cleanup, fireEvent, render, screen, within } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, test, vi } from 'vitest';
import { MemoryRouter } from '../../app/contexts/RouterContext';
import { ESPECIES_HERBARI_LA_TORRE_117 } from '../../data/patrimoni/herbariLaTorre117.js';
import { FONTS_BANC_LLAVORS, entradesDelCataleg } from '../../data/patrimoni/bancLlavors.js';
import { RECEPTES_QUE_DINEM, OBRA_QUE_DINEM } from '../../data/patrimoni/queDinem.js';
import GaleriaBotanicaPedraSeca, { normalitzaFotosBotaniques } from './GaleriaBotanicaPedraSeca.jsx';
import BlocToxicitatBotanica from './BlocToxicitatBotanica.jsx';
import BlocAcademicBotanic from './BlocAcademicBotanic.jsx';
import FitxaHerbari from './FitxaHerbari.jsx';
import { Fitxa } from './BancLlavorsSection.jsx';
import HerbariWorkspaceSection from './HerbariWorkspaceSection.jsx';
import BancLlavorsWorkspaceSection from './BancLlavorsWorkspaceSection.jsx';
import ReceptesWorkspaceSection from './ReceptesWorkspaceSection.jsx';
import { TEXTOS_HERBARI } from './textosHerbari.js';
import { CODIS_LLENGUA_BOTANICA, textosFitxaBotanica } from './i18nFitxaBotanica.js';

const ui = vi.hoisted(() => ({ language: 'ca', t: (_clau, reserva) => reserva }));
vi.mock('../../app/contexts/UIContext', async (orig) => ({
  ...(await orig()),
  useUIActions: () => ui,
  useUIActionsOpcional: () => ui,
}));
vi.mock('../../components/universal/NotificationContext.jsx', () => ({
  useToast: () => ({ showToast: vi.fn() }),
}));
vi.mock('../../hooks/useSEO', () => ({ useSEO: () => {} }));
vi.mock('../../hooks/useSEO.js', () => ({ useSEO: () => {} }));
vi.mock('../text/TextSection', () => ({
  default: ({ children }) => <article data-testid="text-section-mock">{children}</article>,
}));

const FOTOS_NODE0_MOSTRA = [
  {
    file_title: 'File:Taxus baccata arils.jpg',
    url_original: 'https://upload.wikimedia.org/wikipedia/commons/a/a1/Taxus_arils.jpg',
    url_thumb_640: 'https://upload.wikimedia.org/wikipedia/commons/thumb/a/a1/Taxus_arils.jpg/640px-Taxus_arils.jpg',
    mime: 'image/jpeg',
    width: 640,
    height: 480,
    llicencia: 'CC BY-SA 4.0',
    llicencia_url: 'https://creativecommons.org/licenses/by-sa/4.0/',
    autoria: 'Botànic Test',
    verificacio_visio: { es_planta_real: true, vista: 'fruit_llavor' },
    aprovada: true,
    thumb_sha256: 'sha-fruit-1',
  },
  {
    file_title: 'File:Taxus baccata tree.jpg',
    url_original: 'https://upload.wikimedia.org/wikipedia/commons/b/b2/Taxus_tree.jpg',
    url_thumb_640: 'https://upload.wikimedia.org/wikipedia/commons/thumb/b/b2/Taxus_tree.jpg/640px-Taxus_tree.jpg',
    mime: 'image/jpeg',
    width: 640,
    height: 480,
    llicencia: 'CC0 1.0',
    llicencia_url: 'https://creativecommons.org/publicdomain/zero/1.0/',
    autoria: 'Fotògraf Test',
    verificacio_visio: { es_planta_real: true, vista: 'habit' },
    aprovada: true,
    thumb_sha256: 'sha-habit-1',
  },
  {
    file_title: 'File:Reject_unapproved.jpg',
    url_original: 'https://upload.wikimedia.org/wikipedia/commons/c/c3/Reject.jpg',
    mime: 'image/jpeg',
    aprovada: false,
  },
  {
    file_title: 'File:Diagram_forbidden.svg',
    url_original: 'https://upload.wikimedia.org/wikipedia/commons/d/d4/Diagram.svg',
    mime: 'image/svg+xml',
    aprovada: true,
  },
  {
    file_title: 'File:Unsafe_proto.jpg',
    url_original: 'javascript:alert(1)',
    mime: 'image/jpeg',
    aprovada: true,
  },
];

const ESTUDI_TEIX_MOSTRA = {
  taxonomia_verificada: {
    nom_cientific_acceptat: 'Taxus baccata',
    autoritat: 'L.',
    familia: 'Taxaceae',
    gbif_usage_key: 5284517,
    gbif_url: 'https://www.gbif.org/species/5284517',
    powo_url: 'https://powo.science.kew.org/results?q=Taxus%20baccata',
  },
  descripcio_botanica_rigorosa: {
    port_i_habit: 'Arbre perennifoli dioic d’agulles planes verdes fosques i llavor envoltada d’un aril carnós roig.',
    fulles: 'Acícules planes dístiques de revers més pàl·lid sense bandes estomàtiques blanques.',
  },
  ecologia_i_distribucio: {
    ambit_geografic_sdp: 'Serres fresques de les comarques centrals valencianes.',
    habitat: 'Ombries fresques i barrancs calcaris de muntanya mediterrània subhumida.',
  },
  etnobotanica_i_usos_contrastats: {
    usos_tradicionals_documentats: ['Fusta elàstica emprada històricament en eines i arcs.'],
    nota_de_prudencia: 'Espècie estrictament protegida i altament tòxica; no recol·lectar ni ingerir.',
  },
  seguretat_i_toxicitat: {
    nivell: 'mortal',
    alerta_destacada_val: 'PLANTA MORTAL: tota la planta excepte la polpa de l’aril conté alcaloides cardiotòxics letals.',
    organs_toxics: ['Fulles', 'Llavor', 'Escorça', 'Fusta'],
    principis_actius: ['Taxina A i B', 'Baccatina'],
    contrindicacions_i_primers_auxilis: 'Intoxicació potencialment letal. En cas d’ingesta, telefoneu immediatament al 112 o INTCF 91 562 04 20.',
  },
  bibliografia_universitaria: [
    { font: 'GBIF Backbone', cita_apa: 'Taxus baccata L. (GBIF Backbone Taxonomy).', url_oficial: 'https://www.gbif.org/species/5284517', tipus: 'taxonomia' },
    { font: 'Flora Iberica (CSIC)', cita_apa: 'Castroviejo, S. (coord.). Flora Iberica, Vol. I.', url_oficial: 'https://www.floraiberica.es/', tipus: 'flora' },
    { font: 'Enllaç insegur ignorat', cita_apa: 'Protocol no segur', url_oficial: 'http://example.org/insegur', tipus: 'altre' },
  ],
  contradiccions_i_dubtes_oberts: [
    'L’aril carnós no conté taxina, però la llavor continguda al seu interior és mortal si es trenca.',
  ],
  segell_auditoria_ia: {
    autor_ia: 'Gemini',
    estat_revisio: 'pendent_revisio_humana',
  },
};

const trMock = (_clau, reserva, valors = null) => {
  let txt = reserva;
  if (valors) {
    for (const [k, v] of Object.entries(valors)) txt = txt.split(`{${k}}`).join(String(v));
  }
  return txt;
};

beforeEach(() => {
  vi.stubGlobal('ResizeObserver', class { observe() {} unobserve() {} disconnect() {} });
  vi.spyOn(HTMLElement.prototype, 'clientWidth', 'get').mockReturnValue(1440);
});

afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
});

describe('G27-2 · Fitxa botànica multi-foto Pedra Seca reutilitzable (Herbari + Banc de Llavors)', () => {
  test('normalitzaFotosBotaniques filtra no aprovades, SVG i URLs insegures i ordena habit abans de fruit_llavor', () => {
    const tx = textosFitxaBotanica('ca');
    const norm = normalitzaFotosBotaniques({
      fotos: FOTOS_NODE0_MOSTRA,
      nom: 'Teix',
      binomi: 'Taxus baccata',
      tx,
    });
    expect(norm).toHaveLength(2);
    expect(norm[0].vista).toBe('habit');
    expect(norm[1].vista).toBe('fruit_llavor');
  });

  test('GaleriaBotanicaPedraSeca permet navegar amb miniatures i fletxes, anuncia canvis i obri/tanca el <dialog> natiu de zoom', () => {
    const { container } = render(
      <GaleriaBotanicaPedraSeca
        fotos={FOTOS_NODE0_MOSTRA}
        nom="Teix"
        binomi="Taxus baccata"
        llengua="ca"
      />
    );
    const tx = textosFitxaBotanica('ca');
    expect(container.querySelector(`section[aria-roledescription="${tx.rolCarrusel}"]`)).toBeTruthy();
    expect(screen.getByText('Imatge 1 de 2')).toBeTruthy();

    // Navegació a la segona imatge amb el botó Següent
    fireEvent.click(screen.getByRole('button', { name: tx.seguent }));
    expect(screen.getByText('Imatge 2 de 2')).toBeTruthy();
    expect(screen.getByRole('status').textContent).toContain('Imatge 2 de 2'.replace('Imatge', 'Mostrant imatge'));

    // Tornada a la 1a via miniatura clicable
    const miniatures = container.querySelectorAll('.sdp-galeria-botanica__miniatura-boto');
    expect(miniatures).toHaveLength(2);
    fireEvent.click(miniatures[0]);
    expect(miniatures[0].getAttribute('aria-current')).toBe('true');

    // Peu amb autoria i llicència CC verificada
    expect(container.textContent).toContain('Fotògraf Test');
    expect(container.textContent).toContain('CC0 1.0');

    // Zoom en <dialog> natiu amb closedby="any" i sense role="dialog" redundant
    const dialeg = container.querySelector('dialog.sdp-galeria-zoom');
    expect(dialeg).toBeTruthy();
    expect(dialeg.getAttribute('closedby')).toBe('any');
    expect(dialeg.hasAttribute('role')).toBe(false);

    const botonsZoom = screen.getAllByRole('button', { name: /Amplia la imatge/i });
    fireEvent.click(botonsZoom[0]);
    expect(dialeg.hasAttribute('open') || dialeg.open).toBe(true);

    const botoTancar = within(dialeg).getByRole('button', { name: tx.tancarZoom });
    fireEvent.click(botoTancar);
    expect(dialeg.hasAttribute('open')).toBe(false);
  });

  test('BlocToxicitatBotanica pinta banner alt contrast per mortal/alta/moderada i s’oculta per espècies innòcues', () => {
    const { rerender, container } = render(
      <BlocToxicitatBotanica estudi={ESTUDI_TEIX_MOSTRA} llengua="ca" />
    );
    expect(container.querySelector('[role="alert"]')).toBeNull();
    const alerta = screen.getByRole('complementary', { name: textosFitxaBotanica('ca').toxicitatRegioAria });
    expect(alerta.getAttribute('data-nivell-toxicitat')).toBe('mortal');
    expect(alerta.textContent).toContain('Taxina A i B');
    expect(alerta.textContent).toContain('112');

    rerender(
      <BlocToxicitatBotanica
        estudi={{ toxicitat_i_seguretat: { nivell: 'moderada_per_organ', parts_toxiques: ['Llavors'] } }}
        llengua="ca"
      />
    );
    expect(container.querySelector('[data-nivell-toxicitat="moderada_per_organ"]')).toBeTruthy();

    rerender(
      <BlocToxicitatBotanica
        estudi={{ toxicitat_i_seguretat: { nivell: 'sense_toxicitat_coneguda' } }}
        esToxica={false}
        llengua="ca"
      />
    );
    expect(container.querySelector('.sdp-botanica-toxicitat')).toBeNull();
  });

  test.each(CODIS_LLENGUA_BOTANICA)('BlocAcademicBotanic pinta bibliografia oficial, contradiccions i el Segell Multi-IA en %s', (idioma) => {
    const tx = textosFitxaBotanica(idioma);
    const { container } = render(<BlocAcademicBotanic estudi={ESTUDI_TEIX_MOSTRA} llengua={idioma} />);
    expect(container.textContent).toContain(tx.segellMultiIa);
    expect(container.textContent).toContain('Taxus baccata');
    expect(container.textContent).toContain('aril carnós');
    const enllacos = [...container.querySelectorAll('a')].map((a) => a.getAttribute('href'));
    expect(enllacos).toContain('https://www.gbif.org/species/5284517');
    expect(enllacos).not.toContain('http://example.org/insegur');
  });

  test('IDEA-456 · reutilització amb dades de mostra: FitxaHerbari i BancLlavorsSection.Fitxa compartixen Galeria Multi-Foto dalt, nota botànica serena de toxicitat i Segell Multi-IA', () => {
    const carrusel = `section[aria-roledescription="${textosFitxaBotanica('ca').rolCarrusel}"]`;
    const teix = ESPECIES_HERBARI_LA_TORRE_117.find((e) => e.slug === 'teix') || ESPECIES_HERBARI_LA_TORRE_117.find((e) => e.esToxica);
    const { container: cHerbari, unmount: uHerbari } = render(
      <FitxaHerbari especie={teix} textos={TEXTOS_HERBARI.ca} llengua="ca" estudi={ESTUDI_TEIX_MOSTRA} fotos={FOTOS_NODE0_MOSTRA} />
    );
    const nodeCarrusel = cHerbari.querySelector(carrusel);
    const nodeTox = cHerbari.querySelector('.sdp-botanica-toxicitat');
    expect(nodeCarrusel).toBeTruthy();
    expect(nodeTox).toBeTruthy();
    expect(Boolean(nodeCarrusel.compareDocumentPosition(nodeTox) & Node.DOCUMENT_POSITION_FOLLOWING)).toBe(true);
    expect(cHerbari.textContent).toContain(textosFitxaBotanica('ca').segellMultiIa);
    uHerbari();

    const fontVal = FONTS_BANC_LLAVORS[0];
    const totes = entradesDelCataleg(fontVal.id);
    const { container: cLlavors } = render(
      <Fitxa
        entrada={totes[0]}
        totes={totes}
        font={fontVal}
        tr={trMock}
        onTriaEntrada={() => {}}
        onTanca={() => {}}
        autoFocus={false}
        llengua="ca"
        estudi={ESTUDI_TEIX_MOSTRA}
        fotos={FOTOS_NODE0_MOSTRA}
      />
    );
    expect(cLlavors.querySelector('.sdp-botanica-toxicitat')).toBeTruthy();
    expect(cLlavors.querySelector(carrusel)).toBeTruthy();
    expect(cLlavors.textContent).toContain(textosFitxaBotanica('ca').segellMultiIa);
  });
});

/* Els títols h1 i h4 del detall (Columna 3): la pàgina o la fitxa que es mostra de veritat. */
const titolsDelDetall = (container) => [...container.querySelectorAll('#app-grid-main h1, #app-grid-main h4')].map((h) => h.textContent.trim());

describe('IDEA-378 · Portada del llibre sempre 1a fila de la Columna 2 a tots els Catàlegs', () => {
  test('Herbari: la Portada del llibre és la 1a fila de #app-grid-list abans de les 117 espècies i obri la presentació', () => {
    const { container } = render(
      <MemoryRouter rutaInicial="/page/herbari">
        <HerbariWorkspaceSection page={{ title: 'Herbari', html: '<p>Cos</p>' }} />
      </MemoryRouter>
    );
    const col2 = container.querySelector('#app-grid-list .sdp-workspace-column__body--llista');
    const portada = col2.querySelector('[data-testid="portada-llibre-columna2"]');
    const llista = col2.querySelector('ul.sdp-gestor-llista');
    expect(portada).toBeTruthy();
    expect(col2.firstElementChild).toBe(portada);
    expect(portada.compareDocumentPosition(llista) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
    expect(container.querySelectorAll('#app-grid-list .sdp-gestor-fitxa')).toHaveLength(117);

    const boto = within(portada).getByRole('button');
    expect(titolsDelDetall(container)).not.toContain('Herbari de La Torre');
    expect(boto.getAttribute('aria-current')).toBeNull();
    fireEvent.click(boto);
    expect(titolsDelDetall(container).some((t) => t.startsWith('Herbari de La Torre'))).toBe(true);
    expect(boto.getAttribute('aria-current')).toBe('page');
  });

  test('Banc de Llavors: la Portada del llibre és la 1a fila de #app-grid-list sense alterar les 128 fitxes', () => {
    const { container } = render(
      <MemoryRouter rutaInicial="/page/banc-de-llavors">
        <BancLlavorsWorkspaceSection page={{ title: 'Banc de llavors', html: '<p>Cos</p>' }} />
      </MemoryRouter>
    );
    const col2 = container.querySelector('#app-grid-list .sdp-workspace-column__body--llista');
    const portada = col2.querySelector('[data-testid="portada-llibre-columna2"]');
    const llista = col2.querySelector('ul.sdp-gestor-llista');
    expect(portada).toBeTruthy();
    expect(col2.firstElementChild).toBe(portada);
    expect(portada.compareDocumentPosition(llista) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
    expect(container.querySelectorAll('#app-grid-list .sdp-gestor-fitxa')).toHaveLength(128);

    /* K20 · El clic es prova de veritat: amb una fitxa oberta, la portada torna a la pàgina del Banc. */
    const boto = () => within(container.querySelector('[data-testid="portada-llibre-columna2"]')).getByRole('button');
    const primera = entradesDelCataleg(FONTS_BANC_LLAVORS[0].id)[0];
    fireEvent.click(container.querySelector(`#app-grid-list .sdp-gestor-fitxa[data-element="${primera.id}"]`));
    expect(titolsDelDetall(container)).toContain(primera.nom);
    expect(screen.queryByTestId('text-section-mock')).toBeNull();
    expect(boto().getAttribute('aria-current')).toBeNull();
    fireEvent.click(boto());
    expect(titolsDelDetall(container)).not.toContain(primera.nom);
    expect(within(container.querySelector('#app-grid-main')).getByTestId('text-section-mock')).toBeTruthy();
    expect(boto().getAttribute('aria-current')).toBe('page');
  });

  test('«Què dinem?»: la Portada del llibre amb imatge de coberta és la 1a fila de #app-grid-list abans de les 149 receptes', () => {
    const { container } = render(
      <MemoryRouter rutaInicial="/page/receptes">
        <ReceptesWorkspaceSection page={{ title: 'Receptes', html: '<p>Cos</p>' }} />
      </MemoryRouter>
    );
    const col2 = container.querySelector('#app-grid-list .sdp-workspace-column__body--llista');
    const portada = col2.querySelector('[data-testid="portada-llibre-columna2"]');
    const llista = col2.querySelector('ul.sdp-gestor-llista');
    expect(portada).toBeTruthy();
    expect(col2.firstElementChild).toBe(portada);
    expect(portada.compareDocumentPosition(llista) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
    expect(portada.querySelector('img')).toBeTruthy();
    expect(container.querySelectorAll('#app-grid-list .sdp-gestor-fitxa')).toHaveLength(RECEPTES_QUE_DINEM.length);

    /* K20 · El títol del llibre ja és al text del detall abans del clic (els crèdits de l'obra): es mira l'h1. */
    const boto = within(portada).getByRole('button');
    expect(titolsDelDetall(container)).not.toContain(OBRA_QUE_DINEM.titol);
    expect(boto.getAttribute('aria-current')).toBeNull();
    fireEvent.click(boto);
    expect(titolsDelDetall(container)).toContain(OBRA_QUE_DINEM.titol);
    expect(boto.getAttribute('aria-current')).toBe('page');
  });
});
