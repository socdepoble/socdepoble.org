/**
 * FitxaBotanica.integracio.cl27.test.jsx — Onada v1.2.27 · integració de Claude del kit G27-2 (grup «botanica»).
 * Proves regressives dels defectes confirmats pel Gauntlet (gauntlet_kits_gemini_cl27_3.json) i de les decisions
 * de l'integrador:
 *   K3, K10, K21 · D2: cap estudi ni segell d'auditoria sobre una fitxa sense estudi (les 117 + 128 fitxes reals).
 *   K7: l'avís de toxicitat no és una regió viva i no inventa el nivell «alta» sense estudi.
 *   K8: les diapositives amagades no deixen cap enllaç ni botó enfocable.
 *   K9: la «Portada del llibre» de la Columna 2 tanca el panell en mòbil i mou el focus; a l'Herbari la marca
 *       de la portada no sobreviu a un canvi de selecció.
 *   K11: sense fotos, la regió es diu «Estudi morfològic de X», no «Galeria fotogràfica verificada».
 *   K14: el recompte de catàlegs de la portada del Banc de Llavors en les 5 llengües.
 *   K16: el text visible del botó d'ampliar és dins del nom accessible i els rols del carrusel es tradueixen.
 *   rejected[3] · D3: només miniatures (mai l'original), no-referrer, lazy, async i el zoom no es baixa abans d'obrir-lo.
 *   rejected[5] · D3: lang="ca" només embolica el text de l'estudi, mai les etiquetes d'interfície.
 */
import { act, cleanup, fireEvent, render, screen, within } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, test, vi } from 'vitest';
import { MemoryRouter } from '../../app/contexts/RouterContext';
import { ESPECIES_HERBARI_LA_TORRE_117 } from '../../data/patrimoni/herbariLaTorre117.js';
import { FONTS_BANC_LLAVORS, entradesDelCataleg } from '../../data/patrimoni/bancLlavors.js';
import { OBRA_QUE_DINEM } from '../../data/patrimoni/queDinem.js';
import GaleriaBotanicaPedraSeca from './GaleriaBotanicaPedraSeca.jsx';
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
  useUIStateOpcional: () => ({ language: ui.language }),
}));
vi.mock('../../components/universal/NotificationContext.jsx', () => ({ useToast: () => ({ showToast: vi.fn() }) }));
vi.mock('../../hooks/useSEO', () => ({ useSEO: () => {} }));
vi.mock('../../hooks/useSEO.js', () => ({ useSEO: () => {} }));
vi.mock('../text/TextSection', () => ({
  default: ({ children }) => <article data-testid="text-section-mock"><header className="page-title"><h1>Pàgina de text</h1></header>{children}</article>,
}));

const trMock = (_clau, reserva, valors = null) => {
  let txt = reserva;
  if (valors) for (const [k, v] of Object.entries(valors)) txt = txt.split(`{${k}}`).join(String(v));
  return txt;
};

/* Les fotos tal com les deixa el Node 0 (marato_v1227_multiphotos_i_llavors_node0.py): original i miniatura de Commons. */
const ORIGINAL_1 = 'https://upload.wikimedia.org/wikipedia/commons/a/a1/Taxus_arils.jpg';
const MINIATURA_1 = 'https://upload.wikimedia.org/wikipedia/commons/thumb/a/a1/Taxus_arils.jpg/640px-Taxus_arils.jpg';
const ORIGINAL_2 = 'https://upload.wikimedia.org/wikipedia/commons/b/b2/Taxus_tree.jpg';
const MINIATURA_2 = 'https://upload.wikimedia.org/wikipedia/commons/thumb/b/b2/Taxus_tree.jpg/640px-Taxus_tree.jpg';
const FOTOS = [
  {
    file_title: 'File:Taxus baccata arils.jpg', url_original: ORIGINAL_1, url_thumb_640: MINIATURA_1,
    url_origen: 'https://commons.wikimedia.org/wiki/File:Taxus_baccata_arils.jpg', mime: 'image/jpeg', width: 640, height: 480,
    llicencia: 'CC BY-SA 4.0', llicencia_url: 'https://creativecommons.org/licenses/by-sa/4.0/', autoria: 'Botànic Test',
    verificacio_visio: { vista: 'fruit_llavor' }, aprovada: true, thumb_sha256: 'sha-fruit-1',
  },
  {
    file_title: 'File:Taxus baccata tree.jpg', url_original: ORIGINAL_2, url_thumb_640: MINIATURA_2,
    url_origen: 'https://commons.wikimedia.org/wiki/File:Taxus_baccata_tree.jpg', mime: 'image/jpeg', width: 640, height: 480,
    llicencia: 'CC0 1.0', llicencia_url: 'https://creativecommons.org/publicdomain/zero/1.0/', autoria: 'Fotògraf Test',
    verificacio_visio: { vista: 'habit' }, aprovada: true, thumb_sha256: 'sha-habit-1',
  },
];

const ESTUDI_MORTAL = {
  taxonomia_verificada: { nom_cientific_acceptat: 'Taxus baccata', autoritat: 'L.', familia: 'Taxaceae', gbif_usage_key: 5284517 },
  etnobotanica_i_usos_contrastats: { nota_de_prudencia: 'Espècie protegida; no recol·lectar.' },
  seguretat_i_toxicitat: {
    nivell: 'mortal',
    alerta_destacada_val: 'PLANTA MORTAL: conté alcaloides cardiotòxics.',
    organs_toxics: ['Fulles', 'Llavor'],
    principis_actius: ['Taxina A i B'],
    contrindicacions_i_primers_auxilis: 'En cas d’ingesta, telefoneu al 112.',
    risc_confusio: 'Es confon amb l’avet.',
  },
  segell_auditoria_ia: { autor_ia: 'Gemini', revisat_per: ['Claude'], data_iso: '2026-11-26', estat_revisio: 'pendent_revisio_humana' },
};

const marcs = () => act(() => new Promise((resolve) => setTimeout(resolve, 80)));
const amplada = (px) => vi.spyOn(HTMLElement.prototype, 'clientWidth', 'get').mockReturnValue(px);
const textVisible = (node) => [...node.childNodes]
  .filter((fill) => fill.nodeType === Node.TEXT_NODE || fill.getAttribute?.('aria-hidden') !== 'true')
  .map((fill) => fill.textContent).join('').trim();

beforeEach(() => {
  ui.language = 'ca';
  vi.stubGlobal('ResizeObserver', class { observe() {} unobserve() {} disconnect() {} });
  amplada(1440);
});
afterEach(() => { cleanup(); vi.restoreAllMocks(); vi.unstubAllGlobals(); ui.language = 'ca'; });

describe('K3 · K10 · K21 · D2: cap estudi ni segell d’auditoria sense estudi', () => {
  const afirmacions = CODIS_LLENGUA_BOTANICA.flatMap((idioma) => {
    const tx = textosFitxaBotanica(idioma);
    return [tx.segellTitol, tx.segellMultiIa, tx.academicTitol, tx.segellEstatRevisio('pendent_revisio_humana')];
  });
  const senseAfirmacions = (container) => {
    expect(container.querySelector('.sdp-botanica-segell, .sdp-botanica-academic')).toBeNull();
    for (const frase of afirmacions) expect(container.textContent).not.toContain(frase);
  };

  test('les 117 fitxes reals de l’Herbari no pinten cap segell ni cap «Estudi botànic universitari verificat»', () => {
    for (const especie of ESPECIES_HERBARI_LA_TORRE_117) {
      const { container, unmount } = render(<FitxaHerbari especie={especie} textos={TEXTOS_HERBARI.ca} llengua="ca" />);
      senseAfirmacions(container);
      unmount();
    }
  });

  test('les 128 fitxes reals del Banc de Llavors (oliveres incloses) tampoc', () => {
    let total = 0;
    for (const font of FONTS_BANC_LLAVORS) {
      const totes = entradesDelCataleg(font.id);
      for (const entrada of totes) {
        const { container, unmount } = render(
          <Fitxa entrada={entrada} totes={totes} font={font} tr={trMock} onTriaEntrada={() => {}} onTanca={() => {}} autoFocus={false} llengua="ca" />
        );
        senseAfirmacions(container);
        unmount();
        total += 1;
      }
    }
    expect(total).toBe(128);
  });

  test('BlocAcademicBotanic: sense estudi, amb un estudi buit o amb només un segell no pinta res; sense segell no n’inventa cap', () => {
    for (const estudi of [null, {}, { segell_auditoria_ia: ESTUDI_MORTAL.segell_auditoria_ia }]) {
      const { container, unmount } = render(<BlocAcademicBotanic estudi={estudi} llengua="ca" mostraSegellSenseEstudi />);
      expect(container.innerHTML).toBe('');
      unmount();
    }
    const senseSegell = { ...ESTUDI_MORTAL, segell_auditoria_ia: undefined };
    const { container } = render(<BlocAcademicBotanic estudi={senseSegell} llengua="ca" />);
    expect(container.textContent).toContain('Taxus baccata');
    expect(container.querySelector('.sdp-botanica-segell')).toBeNull();
  });
});

describe('K7 · l’avís de toxicitat', () => {
  test('amb estudi: és un aside amb nom i sense role="alert" (cap anunci assertiu en muntar)', () => {
    const tx = textosFitxaBotanica('ca');
    const { container } = render(<BlocToxicitatBotanica estudi={ESTUDI_MORTAL} llengua="ca" />);
    expect(container.querySelector('[role="alert"]')).toBeNull();
    const avis = screen.getByRole('complementary', { name: tx.toxicitatRegioAria });
    expect(avis.getAttribute('data-nivell-toxicitat')).toBe('mortal');
  });

  test.each(['herbari-021-baladre', 'herbari-055-grevol', 'herbari-111-teix'])('%s sense estudi: cap regió viva i cap nivell «alta» inventat', (id) => {
    const especie = ESPECIES_HERBARI_LA_TORRE_117.find((e) => e.id === id);
    const { container } = render(<FitxaHerbari especie={especie} textos={TEXTOS_HERBARI.ca} llengua="ca" />);
    expect(container.querySelector('[role="alert"]')).toBeNull();
    const avis = container.querySelector('.sdp-botanica-toxicitat');
    expect(avis).toBeTruthy();
    expect(avis.getAttribute('data-nivell-toxicitat')).not.toBe('alta');
    for (const idioma of CODIS_LLENGUA_BOTANICA) {
      expect(avis.textContent).not.toContain(textosFitxaBotanica(idioma).toxicitatNivell.alta);
    }
  });
});

describe('rejected[5] · D3: lang="ca" només al text de l’estudi', () => {
  test.each(['es', 'en', 'eu', 'gl'])('avís de toxicitat en %s: etiquetes fora de lang="ca", valors de l’estudi dins', (idioma) => {
    const tx = textosFitxaBotanica(idioma);
    const { container } = render(<BlocToxicitatBotanica estudi={ESTUDI_MORTAL} llengua={idioma} />);
    const etiquetes = [...container.querySelectorAll('strong')].filter((s) => [tx.toxicitatParts, tx.toxicitatPrincipis,
      tx.toxicitatPrimersAuxilis, tx.toxicitatConfusio].some((e) => s.textContent.startsWith(e)));
    expect(etiquetes).toHaveLength(4);
    for (const etiqueta of etiquetes) expect(etiqueta.closest('[lang="ca"]')).toBeNull();
    for (const valor of ['Fulles, Llavor', 'Taxina A i B', 'telefoneu al 112', 'avet', 'PLANTA MORTAL']) {
      const node = [...container.querySelectorAll('[lang="ca"]')].find((n) => n.textContent.includes(valor));
      expect(node, valor).toBeTruthy();
    }
  });

  test.each(['es', 'en', 'eu', 'gl'])('estudi acadèmic en %s: la «Nota de prudència» localitzada no és dins de lang="ca"', (idioma) => {
    const tx = textosFitxaBotanica(idioma);
    const { container } = render(<BlocAcademicBotanic estudi={ESTUDI_MORTAL} llengua={idioma} />);
    const etiqueta = [...container.querySelectorAll('strong')].find((s) => s.textContent.startsWith(tx.prudenciaTitol));
    expect(etiqueta).toBeTruthy();
    expect(etiqueta.closest('[lang="ca"]')).toBeNull();
    expect([...container.querySelectorAll('[lang="ca"]')].some((n) => n.textContent.includes('Espècie protegida'))).toBe(true);
  });

  test('portada de l’Herbari en anglés: el recompte localitzat no és dins de lang="ca"', () => {
    ui.language = 'en';
    const { container } = render(
      <MemoryRouter rutaInicial="/page/herbari"><HerbariWorkspaceSection page={{ title: 'Herbari', html: '<p>Cos</p>' }} /></MemoryRouter>
    );
    const subtitol = container.querySelector('[data-testid="portada-llibre-columna2"] .sdp-portada-columna2__subtitol');
    expect(subtitol.textContent).toContain('117 records');
    const ambCa = [...subtitol.querySelectorAll('[lang="ca"]'), ...(subtitol.closest('[lang="ca"]') ? [subtitol.closest('[lang="ca"]')] : [])];
    for (const node of ambCa) expect(node.textContent).not.toContain('records');
  });
});

describe('K11 · la regió de la morfologia sense fotos', () => {
  test.each(CODIS_LLENGUA_BOTANICA)('Timó sense fotos en %s: regió «estudi morfològic», mai «galeria fotogràfica verificada»', async (idioma) => {
    const tx = textosFitxaBotanica(idioma);
    const timo = ESPECIES_HERBARI_LA_TORRE_117.find((e) => e.id === 'herbari-113-timo');
    render(<FitxaHerbari especie={timo} textos={TEXTOS_HERBARI[idioma] || TEXTOS_HERBARI.ca} llengua={idioma} />);
    const regio = await screen.findByRole('region', { name: tx.morfologiaRegioAria('Timó') });
    expect(within(regio).queryByRole('img')).toBeNull();
    expect(screen.queryByRole('region', { name: tx.galeriaRegioAria('Timó') })).toBeNull();
  });
});

describe('K8 · K16 · rejected[3] (D3) · la galeria i el zoom', () => {
  test('K8: cap diapositiva amagada deixa un enllaç o un botó enfocable', () => {
    const tx = textosFitxaBotanica('ca');
    const { container } = render(<GaleriaBotanicaPedraSeca fotos={FOTOS} nom="Teix" binomi="Taxus baccata" llengua="ca" />);
    const comprova = () => {
      const amagades = [...container.querySelectorAll('.sdp-galeria-botanica__diapositiva[aria-hidden="true"]')];
      expect(amagades).toHaveLength(1);
      for (const diapositiva of amagades) {
        expect(diapositiva.hasAttribute('inert')).toBe(true);
        for (const enfocable of diapositiva.querySelectorAll('a[href], button')) {
          expect(enfocable.getAttribute('tabindex')).toBe('-1');
        }
      }
      const activa = container.querySelector('.sdp-galeria-botanica__diapositiva:not([aria-hidden])');
      expect(activa.hasAttribute('inert')).toBe(false);
      expect([...activa.querySelectorAll('a[href]')].every((a) => a.getAttribute('tabindex') !== '-1')).toBe(true);
    };
    comprova();
    fireEvent.click(screen.getByRole('button', { name: tx.seguent }));
    comprova();
  });

  test.each(CODIS_LLENGUA_BOTANICA)('K16 en %s: rols del carrusel traduïts i el text visible del botó d’ampliar comença el nom accessible', (idioma) => {
    const tx = textosFitxaBotanica(idioma);
    const { container } = render(<GaleriaBotanicaPedraSeca fotos={FOTOS} nom="Teix" binomi="Taxus baccata" llengua={idioma} />);
    const seccio = container.querySelector('section.sdp-galeria-botanica');
    expect(seccio.getAttribute('aria-roledescription')).toBe(tx.rolCarrusel);
    for (const diapositiva of container.querySelectorAll('.sdp-galeria-botanica__diapositiva')) {
      expect(diapositiva.getAttribute('aria-roledescription')).toBe(tx.rolDiapositiva);
    }
    if (idioma !== 'en') {
      expect(container.querySelector('[aria-roledescription="carousel"], [aria-roledescription="slide"]')).toBeNull();
    }
    for (const boto of container.querySelectorAll('.sdp-galeria-botanica__boto-zoom')) {
      const visible = textVisible(boto);
      expect(visible).toBe(tx.zoomVisible);
      expect(boto.getAttribute('aria-label').toLocaleLowerCase(idioma).startsWith(visible.toLocaleLowerCase(idioma))).toBe(true);
    }
    if (idioma === 'ca') expect(container.textContent).not.toContain('Zoom');
  });

  test('D3: només miniatures de Commons, no-referrer, lazy i async; el zoom no es baixa fins que s’obri el diàleg', () => {
    const fotos = [
      ...FOTOS,
      { file_title: 'File:Nomes_original.jpg', url_original: 'https://upload.wikimedia.org/wikipedia/commons/c/c3/Nomes_original.jpg', mime: 'image/jpeg', aprovada: true, verificacio_visio: { vista: 'flor_fulla' } },
      { file_title: 'File:Altre_host.jpg', url_thumb_640: 'https://exemple.org/thumb/640px-Altre_host.jpg', mime: 'image/jpeg', aprovada: true },
      { file_title: 'File:Nom_nu.jpg', thumb_local: '007_1_5fe11e32d1.jpg', url_thumb_640: 'https://upload.wikimedia.org/wikipedia/commons/thumb/d/d4/Nom_nu.jpg/640px-Nom_nu.jpg', mime: 'image/jpeg', aprovada: true, verificacio_visio: { vista: 'lamina' } },
    ];
    const { container } = render(<GaleriaBotanicaPedraSeca fotos={fotos} nom="Teix" binomi="Taxus baccata" llengua="ca" />);
    const imatges = () => [...container.querySelectorAll('img')];
    const comprovaImatges = () => {
      for (const img of imatges()) {
        const src = img.getAttribute('src');
        expect(src).toMatch(/^https:\/\/upload\.wikimedia\.org\/wikipedia\/commons\/thumb\//);
        expect([ORIGINAL_1, ORIGINAL_2]).not.toContain(src);
        expect(img.getAttribute('referrerpolicy')).toBe('no-referrer');
        expect(img.getAttribute('loading')).toBe('lazy');
        expect(img.getAttribute('decoding')).toBe('async');
      }
    };
    expect(container.querySelectorAll('.sdp-galeria-botanica__diapositiva')).toHaveLength(3);
    comprovaImatges();
    const dialeg = container.querySelector('dialog.sdp-galeria-zoom');
    expect(dialeg.querySelector('img')).toBeNull();
    fireEvent.click(container.querySelector('.sdp-galeria-botanica__diapositiva:not([aria-hidden]) .sdp-galeria-botanica__boto-zoom'));
    expect(dialeg.hasAttribute('open')).toBe(true);
    const zoom = dialeg.querySelector('img');
    expect(zoom).toBeTruthy();
    comprovaImatges();
    fireEvent.click(within(dialeg).getByRole('button', { name: textosFitxaBotanica('ca').tancarZoom }));
    expect(dialeg.querySelector('img')).toBeNull();
  });
});

describe('K14 · el recompte de catàlegs de la portada del Banc de Llavors', () => {
  test.each(CODIS_LLENGUA_BOTANICA)('en %s el subtítol de «Tots els catàlegs» es tradueix', (idioma) => {
    ui.language = idioma;
    const tx = textosFitxaBotanica(idioma);
    const { container } = render(
      <MemoryRouter rutaInicial="/page/banc-de-llavors"><BancLlavorsWorkspaceSection page={{ title: 'Banc de llavors', html: '<p>Cos</p>' }} /></MemoryRouter>
    );
    const subtitol = container.querySelector('[data-testid="portada-llibre-columna2"] .sdp-portada-columna2__subtitol');
    expect(subtitol.textContent).toBe(`${tx.portadaRecompteCatalegs(FONTS_BANC_LLAVORS.length)} · 128`);
    if (idioma !== 'ca') expect(subtitol.textContent).not.toContain('catàlegs');
    expect(subtitol.closest('[lang="ca"]')).toBeNull();
  });
});

describe('K9 · la «Portada del llibre» de la Columna 2 fa alguna cosa visible', () => {
  const casos = [
    ['Herbari', '/page/herbari', HerbariWorkspaceSection, 'Consulta les 117 fitxes', 'Herbari de La Torre'],
    ['Banc de Llavors', '/page/banc-de-llavors', BancLlavorsWorkspaceSection, 'Varietats', 'Pàgina de text'],
    ['«Què dinem?» (control)', '/page/receptes', ReceptesWorkspaceSection, 'Receptes', OBRA_QUE_DINEM.titol],
  ];

  test.each(casos)('%s a 375 px: amb el panell de la llista obert, la portada el tanca i porta el focus al títol del detall', async (_nom, ruta, Seccio, etiquetaLlista, titolEsperat) => {
    amplada(375);
    const { container } = render(<MemoryRouter rutaInicial={ruta}><Seccio page={{ title: 'Pàgina', html: '<p>Cos</p>' }} /></MemoryRouter>);
    await marcs();
    const closca = container.querySelector('.app-grid-shell');
    fireEvent.click(container.querySelectorAll('#app-grid-list .sdp-gestor-fitxa')[3]);
    await marcs();
    expect(closca.getAttribute('data-panell')).toBe('');
    fireEvent.click(screen.getByRole('button', { name: `Expandir ${etiquetaLlista}` }));
    await marcs();
    expect(closca.getAttribute('data-panell')).toBe('middle');
    const boto = within(container.querySelector('[data-testid="portada-llibre-columna2"]')).getByRole('button');
    act(() => boto.focus());
    fireEvent.click(boto);
    await marcs();
    expect(closca.getAttribute('data-panell')).toBe('');
    const enfocat = document.activeElement;
    expect(enfocat.closest('#app-grid-main')).toBeTruthy();
    expect(enfocat.tagName).toBe('H1');
    expect(enfocat.textContent).toContain(titolEsperat);
  });

  test('Herbari: la presentació demanada des de la portada no sobreviu a la tria d’una categoria', async () => {
    const { container } = render(
      <MemoryRouter rutaInicial="/page/herbari"><HerbariWorkspaceSection page={{ title: 'Herbari', html: '<p>Cos</p>' }} /></MemoryRouter>
    );
    const titolDelDetall = () => [...container.querySelectorAll('#app-grid-main h1')].map((h) => h.textContent).join('|');
    const boto = () => within(container.querySelector('[data-testid="portada-llibre-columna2"]')).getByRole('button');
    expect(titolDelDetall()).toBe('Pàgina de text');
    fireEvent.click(boto());
    await marcs();
    expect(titolDelDetall()).toContain('Herbari de La Torre');
    expect(boto().getAttribute('aria-current')).toBe('page');
    fireEvent.click(within(container.querySelector('#app-grid-sidebar')).getByRole('button', { name: /^Aliment/ }));
    await marcs();
    /* v1.2.28 · C5 (IDEA-409) · L'ús és un capítol: la presentació tampoc no hi sobreviu, però el detall ja no torna al
       text de la pàgina sinó a la primera fitxa del capítol, i la Card de Portada no hi encapçala la Columna 2. */
    const primeraAlimentaria = ESPECIES_HERBARI_LA_TORRE_117.find((e) => e.usos.includes('Aliment'));
    expect(titolDelDetall()).not.toContain('Herbari de La Torre');
    expect(titolDelDetall()).toBe(primeraAlimentaria.nomValencia);
    expect(container.querySelector('[data-testid="portada-llibre-columna2"]')).toBeNull();
  });
});
