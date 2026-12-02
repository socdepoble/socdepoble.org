/**
 * FractalDatesIEdicioPagines.g27_4.test.jsx — Onada Nocturna v1.2.27 (G27-4 + G27-5),
 * reforçada per l'integrador de Claude (Gauntlet cl27_3, grup «taxonomia-dates»).
 * Verifica:
 *   1. IDEA-386 (D6): la Barra Taronja d'una pàgina de Sistema diu la data real del seu copy o
 *      la de l'última revisió humana desada, i mai una d'inventada (K6: /dispositius no rep cap
 *      hora sense font; el registre de marques mortes i resolBarraFractal es retiren). Prova de
 *      render de la Barra Taronja de TextSection.
 *   2. IDEA-380 (K5): la «data de l'última publicació» d'una pàgina contenidora no és mai la de
 *      celebració d'un acte de l'agenda; render de la Barra Taronja de /comarca i /etiqueta.
 *   3. IDEA-387: edició directa de taxonomia a les pàgines de Sistema, només per a superadmin
 *      AAL2 (K4: un sol control per idPagina, també a les portades de catàleg; K19: el panell
 *      parteix de la taxonomia que es veu i desar no n'esborra res; sense-permis i
 *      conflicte-versio no toquen res; D4: l'overlay del navegador es valida en hidratar i no es
 *      pinta mai a qui no és superadmin AAL2; D5: el control i el seu diccionari no viatgen al
 *      tros de TextSection ni de DesignSection).
 *   4. Reesmena del revisor (grup «taxonomia-dates»): la barra només diu l'instant de desar d'una
 *      revisió que es veu i mai tapa una data de publicació triada; la projecció de l'overlay
 *      conserva les píndoles que no són taxonomia (la pastilla de llançament de /versions) i parla
 *      les 5 llengües amb el payload en valencià; /disseny té les seues proves de render (AAL2 i
 *      anònim).
 */
import fs from 'node:fs';
import path from 'node:path';
import { afterEach, describe, expect, test, vi } from 'vitest';
import { act, cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { MemoryRouter } from '../../app/contexts/RouterContext.jsx';
import {
  CoreContentContext,
  RouteParamsContext,
  SessionContext,
  UIActionsContext,
  UIContext
} from '../../app/contexts/objectesDeContext.js';
import { MurContext } from '../mur/objectesDeContext.js';
import * as modulDatesPagines from '../../config/datesModificacioPagines.js';
import { dataRealPaginaSistema } from '../../config/datesModificacioPagines.js';
import { dataHoraDeBarra } from '../../components/universal/editorial.js';
import { dataUltimaPublicacio } from '../../components/universal/dataUltimaPublicacio.js';
import { getVal, setVal } from '../../config/storage.js';
import { paginaDeRuta, propsDePaginaDeText } from '../text/paginaDeText.js';
import { PAGE_COPY } from '../text/pageContent.js';
import {
  _buidaRevisionsDelNavegadorPerAProves,
  carregaMapa,
  desaRevisioEditorial
} from '../../data/revisionsEditorialsDelNavegador.js';
import TextSection from '../text/TextSection.jsx';
import PageDetailSection from '../detail/PageDetailSection.jsx';
import PaginaComarca from '../pobles/PaginaComarca.jsx';
import PaginaEditorialEtiqueta from './PaginaEditorialEtiqueta.jsx';
import DesignSection from '../disseny/DesignSection.jsx';
import { resetOverlaysTaxonomiaPerTests } from './useTaxonomiaPaginaOverlay.js';
import { textosTaxonomiaV26 } from '../../data/taxonomia/i18nTaxonomiaV26.js';

const mockLligTaxonomiaPagina = vi.fn();
const mockActualitzaTaxonomiaPagina = vi.fn();
const mockTeCapacitat = vi.fn(() => true);

vi.mock('../../data/backendPort.js', async (orig) => {
  const actual = await orig();
  return {
    ...actual,
    lligTaxonomiaPagina: (...args) => mockLligTaxonomiaPagina(...args),
    actualitzaTaxonomiaPagina: (...args) => mockActualitzaTaxonomiaPagina(...args),
    teCapacitat: (...args) => mockTeCapacitat(...args)
  };
});
vi.mock('../../hooks/useSEO', () => ({ useSEO: () => {} }));
vi.mock('../../hooks/usePublicadorsBarraRecurs.js', () => ({
  usePublicadorsBarraRecurs: () => ({ publicadorsRegistrats: null, recarrega: () => {} })
}));
vi.mock('../../components/universal/NotificationContext.jsx', () => ({
  useToast: () => ({ showToast: vi.fn() })
}));
/* K4 · Les portades de catàleg (/page/<slug>) amb l'arnés de PageDetailSection.copublicacio:
   cada Workspace pinta la portada amb <TextSection pageKey=slug> i hi passa els fills del pare. */
vi.mock('../../app/contexts/ProveidorProjeccionsCataleg.jsx', () => ({ default: ({ children }) => children }));
vi.mock('../control/PublicarDeLaPagina.jsx', () => ({ PublicarDeLaPagina: () => null }));
vi.mock('../detail/InstalaLaPwa.jsx', () => ({ InstalaLaPwa: () => null, useInstalacioDeLaPagina: () => null }));
async function portadaDeCataleg(slug) {
  const { default: TextSectionReal } = await import('../text/TextSection.jsx');
  return { default: ({ page, children, accioPrincipal }) => (
    <TextSectionReal page={page} pageKey={slug} accioPrincipal={accioPrincipal}>{children}</TextSectionReal>
  ) };
}
vi.mock('../patrimoni/HerbariWorkspaceSection.jsx', () => portadaDeCataleg('herbari'));
vi.mock('../patrimoni/ReceptesWorkspaceSection.jsx', () => portadaDeCataleg('receptes'));
vi.mock('../patrimoni/BancLlavorsWorkspaceSection.jsx', () => portadaDeCataleg('banc-de-llavors'));
vi.mock('../patrimoni/NaturaPatrimoniWorkspaceSection.jsx', () => portadaDeCataleg('arbres-monumentals'));
/* D6 · La portada de /disseny: el detall de l'element '__intro' del model (DesignSection.datesDeProva). */
vi.mock('../disseny/cataleg/detailRegistry', () => ({ CATALOG_DETAIL_LOADERS: {} }));
vi.mock('../../components/universal/workspace/UniversalWorkspace', () => ({
  UniversalWorkspace: ({ model, renderDetail }) => renderDetail({ item: model.items.find((item) => item.id === '__intro') })
}));

const CLAU_LOCAL = 'taxonomia.pagines.local.v1';
const ANONIM = Object.freeze({ esSuperadmin: false, nivell: 'anonim' });
const AAL1 = Object.freeze({ esSuperadmin: true, nivell: 'aal1' });
const AAL2 = Object.freeze({ esSuperadmin: true, nivell: 'aal2', currentUser: { id: 'admin-1' } });
const BOTO = 'Editar taxonomia';
/* IDEA-392 + IDEA-393 (G27-7) · Projecció visible de 4 capes amb 💻 TIC + Documentació + Identitat|Màquina. */
const BASE_PROJECTE = ['Sistema', 'Mur', '💻 TIC', 'Documentació', 'Identitat'];

afterEach(() => {
  cleanup();
  vi.clearAllMocks();
  resetOverlaysTaxonomiaPerTests();
  _buidaRevisionsDelNavegadorPerAProves();
});

function embolcall(ui, sessio = ANONIM, { ruta = '/projecte', params = {}, mur = null, towns = [], llengua = 'ca' } = {}) {
  return (
    /* llenguaDelText (UIContext): la llengua del diccionari carregat, la que PageFrame compara amb el lang de
       cada píndola (useTraduccioPagina · llenguaInterficie). */
    <UIContext.Provider value={{ language: llengua, llenguaDelText: llengua, externalConfig: null }}>
      <UIActionsContext.Provider value={{ language: llengua, t: (_k, r) => r ?? _k, resolveAsset: (v) => v }}>
        <SessionContext.Provider value={sessio}>
          <CoreContentContext.Provider value={{ status: 'ready', pages: [], pageCopy: {}, towns, personalitzacio: null }}>
            <MurContext.Provider value={mur ?? { feedPosts: [], events: [], marketItems: [] }}>
              <MemoryRouter rutaInicial={ruta}>
                <RouteParamsContext.Provider value={params}>
                  {ui}
                </RouteParamsContext.Provider>
              </MemoryRouter>
            </MurContext.Provider>
          </CoreContentContext.Provider>
        </SessionContext.Provider>
      </UIActionsContext.Provider>
    </UIContext.Provider>
  );
}

const pindolesCapcalera = (container) => [...container.querySelectorAll('ul.page-title-labels > li')]
  .map((li) => li.textContent.trim());
const pastillaDeLaBarra = (container) => {
  const pastilla = container.querySelector('section.bar-orange .btn-date-time');
  return pastilla ? [...pastilla.querySelectorAll('span')].map((s) => s.textContent) : [];
};
const pastillaEsperada = (barra) => [barra.time, barra.date].filter(Boolean);
/* [text, lang] de cada píndola: el lang que PageFrame hi posa (només si no és el de la interfície). */
const pindolesAmbLlengua = (container) => [...container.querySelectorAll('ul.page-title-labels > li')]
  .map((li) => [li.textContent.trim(), li.getAttribute('lang')]);
const textExacte = (text) => new RegExp(text.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'));
const textsDelCopy = (page) => (page.labels || []).map((l) => (typeof l === 'string' ? l : l.text));
/* Deixa arribar els trossos diferits (lazyRoute) abans de comptar el que s'ha pintat. */
const esperaTrossos = () => act(() => new Promise((resolve) => { setTimeout(resolve, 40); }));

describe('IDEA-386 · D6/K6 · la data real de les pàgines de Sistema, mai inventada', () => {
  test('sense revisió, cada pàgina de PAGE_COPY pinta la data del seu copy; /dispositius, sense data, no en rep cap', () => {
    for (const [clau, page] of Object.entries(PAGE_COPY)) {
      if (!page || typeof page !== 'object' || Array.isArray(page)) continue;
      if (page.updated_at || page.updatedAt) continue;
      const props = propsDePaginaDeText(page, clau);
      expect({ time: props.time, date: props.date, dateTime: props.dateTime }, clau)
        .toEqual(dataHoraDeBarra({ creat: page.date }));
    }
    expect(PAGE_COPY.dispositius.date).toBeFalsy();
    expect(propsDePaginaDeText(PAGE_COPY.dispositius, 'dispositius'))
      .toMatchObject({ time: '', date: '', dateTime: '' });
  });

  test('el mòdul només exporta el que la producció pinta: cap registre de marques ni motor sense consumidor', () => {
    expect(Object.keys(modulDatesPagines).sort()).toEqual(['dataRealPaginaSistema', 'marcaRevisioVisible']);
  });

  test('una modificació real del copy (updated_at) guanya a la creació si és més recent', () => {
    const ambRevisioHumana = dataRealPaginaSistema({
      ...PAGE_COPY.projecte,
      updated_at: '2026-11-28T08:30:00+01:00'
    });
    expect(ambRevisioHumana).toEqual(dataHoraDeBarra({ modificat: '2026-11-28T08:30:00+01:00' }));
  });

  test('una revisió que es veu (subtitle) actualitza la data de la pàgina que lliura paginaDeRuta (la de les targetes de connexió)', () => {
    desaRevisioEditorial('sistema', 'projecte', { subtitle: 'Subtítol revisat pel Mestre' });
    const { page: revisada } = paginaDeRuta('/projecte', { pageCopy: {}, pages: [], nativa: false });
    expect(revisada.subtitle).toBe('Subtítol revisat pel Mestre');
    const props = propsDePaginaDeText(revisada, 'projecte');
    const desadaEl = carregaMapa().get('sistema:projecte')?.desadaEl;
    expect(desadaEl).toBeTruthy();
    expect({ time: props.time, date: props.date, dateTime: props.dateTime })
      .toEqual(dataHoraDeBarra({ creat: PAGE_COPY.projecte.date, modificat: desadaEl }));
    expect(props.date).not.toBe('20/08/26');
  });

  test('render · la Barra Taronja de /projecte pinta la creació del copy i, amb una revisió desada, la de la revisió', () => {
    const { container, unmount } = render(embolcall(<TextSection page={PAGE_COPY.projecte} pageKey="projecte" />));
    expect(pastillaDeLaBarra(container)).toEqual(pastillaEsperada(dataHoraDeBarra({ creat: PAGE_COPY.projecte.date })));
    unmount();

    desaRevisioEditorial('sistema', 'projecte', { subtitle: 'Subtítol revisat pel Mestre' });
    const desadaEl = carregaMapa().get('sistema:projecte')?.desadaEl;
    const revisat = render(embolcall(<TextSection page={PAGE_COPY.projecte} pageKey="projecte" />));
    expect(pastillaDeLaBarra(revisat.container)).toEqual(pastillaEsperada(dataHoraDeBarra({ modificat: desadaEl })));
  });

  /* Reesmena del revisor (S3 i S7) · L'instant de desar només compta si la revisió canvia un camp que es veu, i
     una data de publicació triada pel Mestre mana com a HEAD. Render de la Barra Taronja i, per a les targetes de
     connexió, la pàgina de paginaDeRuta. */
  const DATA_TRIADA = '2026-09-01T10:00:00+02:00';
  test.each([
    ['només tags (revisaPaginaSistema no els aplica)', { tags: ['Etiqueta nova'] }, () => dataHoraDeBarra({ creat: PAGE_COPY.projecte.date })],
    ['només mostrarAlMur', { mostrarAlMur: false }, () => dataHoraDeBarra({ creat: PAGE_COPY.projecte.date })],
    ['un subtítol idèntic al del copy', { subtitle: PAGE_COPY.projecte.subtitle }, () => dataHoraDeBarra({ creat: PAGE_COPY.projecte.date })],
    ['només publishDate: la data triada, com a HEAD', { publishDate: DATA_TRIADA }, () => dataHoraDeBarra({ creat: DATA_TRIADA })],
    ['publishDate i subtítol: la data triada mana', { publishDate: DATA_TRIADA, subtitle: 'Subtítol revisat pel Mestre' }, () => dataHoraDeBarra({ creat: DATA_TRIADA })]
  ])('render · una revisió de /projecte amb %s no pinta l’instant de desar', (_cas, camps, esperada) => {
    desaRevisioEditorial('sistema', 'projecte', camps);
    const desadaEl = carregaMapa().get('sistema:projecte')?.desadaEl;
    expect(desadaEl).toBeTruthy();
    expect(pastillaEsperada(esperada())).not.toEqual(pastillaEsperada(dataHoraDeBarra({ modificat: desadaEl })));
    const { container } = render(embolcall(<TextSection page={PAGE_COPY.projecte} pageKey="projecte" />));
    expect(pastillaDeLaBarra(container)).toEqual(pastillaEsperada(esperada()));
    const { page } = paginaDeRuta('/projecte', { pageCopy: {}, pages: [], nativa: false });
    const props = propsDePaginaDeText(page, 'projecte');
    expect({ time: props.time, date: props.date, dateTime: props.dateTime }).toEqual(esperada());
  });

  test('render · /disseny, que no pinta cap revisió de la portada, conserva la data del copy encara que n’hi haja una de desada', () => {
    desaRevisioEditorial('sistema', 'disseny', { subtitle: 'Subtítol revisat pel Mestre' });
    expect(carregaMapa().get('sistema:disseny')?.desadaEl).toBeTruthy();
    const { container } = render(embolcall(<DesignSection />, ANONIM, { ruta: '/disseny' }));
    expect(screen.getByRole('heading', { level: 1, name: PAGE_COPY.disseny.title })).toBeTruthy();
    expect(screen.queryByText('Subtítol revisat pel Mestre')).toBeNull();
    expect(pastillaDeLaBarra(container)).toEqual(pastillaEsperada(dataHoraDeBarra({ creat: PAGE_COPY.disseny.date })));
  });
});

/* K5 · Un acte de l'agenda porta a `date`/`time` el dia de la CELEBRACIÓ: no és cap publicació. */
const POST_TERRITORI = Object.freeze({
  id: 'post-territori',
  type: 'post',
  title: 'Crònica de la trobada',
  created_at: '2026-11-20T10:00:00+01:00',
  labels: [{ text: 'Idees', className: 'sdp-badge-tag' }],
  pobles_esmentats: ['Xixona']
});
const ACTE_FUTUR = Object.freeze({
  id: 'acte-futur',
  type: 'event',
  title: 'Concert de primavera',
  date: '2027-03-15',
  time: '18:00',
  created_at: '2026-11-01T09:00:00+01:00',
  labels: [{ text: 'Idees', className: 'sdp-badge-tag' }],
  pobles_esmentats: ['Xixona']
});
const ACTE_PASSAT_PUBLICAT_ABANS = Object.freeze({
  id: 'acte-passat',
  type: 'event',
  title: 'Sopar de germanor',
  date: '2026-11-25',
  time: '20:00',
  created_at: '2026-06-01T09:00:00+02:00'
});
const TOWNS = Object.freeze([
  { id: 'xixona', slug: 'xixona', title: 'Xixona', comarca: "L'Alacantí", provincia: 'Alacant' },
  { id: 'la-torre-de-les-macanes', slug: 'la-torre-de-les-macanes', title: 'La Torre de les Maçanes', comarca: "L'Alacantí", provincia: 'Alacant' }
]);
const BARRA_DEL_POST = dataHoraDeBarra({ creat: POST_TERRITORI.created_at });

describe('IDEA-380 · K5 · l’última publicació no és mai la data de celebració d’un acte', () => {
  test('pur · un acte futur o celebrat després no desplaça la darrera Card; publicat més tard, sí, amb la seua data de publicació', () => {
    expect(dataUltimaPublicacio([POST_TERRITORI, ACTE_FUTUR])).toEqual(BARRA_DEL_POST);
    expect(dataUltimaPublicacio([POST_TERRITORI, ACTE_PASSAT_PUBLICAT_ABANS])).toEqual(BARRA_DEL_POST);
    const publicatDespres = { ...ACTE_FUTUR, publish_date: '2026-11-24T08:15:00+01:00' };
    expect(dataUltimaPublicacio([POST_TERRITORI, publicatDespres]))
      .toEqual(dataHoraDeBarra({ publicat: '2026-11-24T08:15:00+01:00' }));
    expect(dataUltimaPublicacio([ACTE_FUTUR])).toEqual(dataHoraDeBarra({ creat: ACTE_FUTUR.created_at }));
  });

  test('render · la Barra Taronja de /comarca pinta la darrera publicació del territori, no el concert de 2027', () => {
    const { container } = render(embolcall(<PaginaComarca />, ANONIM, {
      ruta: '/comarca/l-alacanti',
      params: { slug: 'l-alacanti' },
      towns: TOWNS,
      mur: { feedPosts: [POST_TERRITORI], events: [ACTE_FUTUR], marketItems: [] }
    }));
    expect(screen.getByRole('heading', { level: 1, name: "Gent de l'Alacantí" })).toBeTruthy();
    expect(pastillaDeLaBarra(container)).toEqual(pastillaEsperada(BARRA_DEL_POST));
  });

  test('render · la Barra Taronja de /etiqueta/idees pinta la darrera Card amb l’etiqueta, no el concert de 2027', () => {
    const { container } = render(embolcall(<PaginaEditorialEtiqueta tipusRuta="etiqueta" />, ANONIM, {
      ruta: '/etiqueta/idees',
      params: { slug: 'idees' },
      towns: TOWNS,
      mur: { feedPosts: [POST_TERRITORI], events: [ACTE_FUTUR], marketItems: [] }
    }));
    expect(pastillaDeLaBarra(container)).toEqual(pastillaEsperada(BARRA_DEL_POST));
  });
});

describe('IDEA-387 · edició directa de taxonomia a les pàgines de Sistema', () => {
  test('anònim i AAL1: cap control, capçalera idèntica a la del copy i res escrit al navegador', async () => {
    const { container, rerender } = render(embolcall(
      <TextSection page={PAGE_COPY.projecte} pageKey="projecte" />, ANONIM
    ));
    await esperaTrossos();
    expect(screen.queryByRole('button', { name: BOTO })).toBeNull();
    expect(pindolesCapcalera(container)).toEqual(BASE_PROJECTE);

    rerender(embolcall(<TextSection page={PAGE_COPY.projecte} pageKey="projecte" />, AAL1));
    await esperaTrossos();
    expect(screen.queryByRole('button', { name: BOTO })).toBeNull();
    expect(pindolesCapcalera(container)).toEqual(BASE_PROJECTE);
    expect(getVal(CLAU_LOCAL, null)).toBeNull();
  });

  test('K19 · AAL2: el panell parteix de la taxonomia de la capçalera i desar (degradació local) només hi afig la categoria nova', async () => {
    mockLligTaxonomiaPagina.mockResolvedValue(null);
    mockActualitzaTaxonomiaPagina.mockRejectedValue(Object.assign(new Error('Sense servidor'), { code: 'no-disponible' }));

    const { container } = render(embolcall(<TextSection page={PAGE_COPY.projecte} pageKey="projecte" />, AAL2));
    expect(pindolesCapcalera(container)).toEqual(BASE_PROJECTE);

    fireEvent.click(await screen.findByRole('button', { name: BOTO }));
    await screen.findByTestId('panell-edicio-taxonomia');
    expect(screen.getByRole('checkbox', { name: 'Sistema' }).checked).toBe(true);
    expect(screen.getByRole('checkbox', { name: 'Mur' }).checked).toBe(true);
    expect(screen.getByRole('checkbox', { name: '💻 TIC' }).checked).toBe(true);
    expect(screen.getByRole('checkbox', { name: 'Documentació' }).checked).toBe(true);
    expect(screen.getByRole('checkbox', { name: 'Calendari' }).checked).toBe(false);

    fireEvent.click(screen.getByRole('checkbox', { name: 'Calendari' }));
    fireEvent.click(screen.getByRole('button', { name: 'Desar taxonomia' }));

    await screen.findByText(/Taxonomia desada en este navegador/i);
    await waitFor(() => {
      expect(pindolesCapcalera(container)).toEqual(['Sistema', 'Mur', 'Calendari', '💻 TIC', 'Documentació', 'Identitat']);
    });
  });

  test.each([
    ['sense-permis', 403, /No s’ha pogut desar la taxonomia en este entorn/],
    ['conflicte-versio', 409, /Una altra edició ha canviat la versió/]
  ])('K19 · %s: cap fallback local, capçalera intacta i res al navegador', async (code, status, missatge) => {
    mockLligTaxonomiaPagina.mockResolvedValue(null);
    mockActualitzaTaxonomiaPagina.mockRejectedValue(Object.assign(new Error('Rebutjat pel servidor'), { code, status }));

    const { container } = render(embolcall(<TextSection page={PAGE_COPY.projecte} pageKey="projecte" />, AAL2));
    fireEvent.click(await screen.findByRole('button', { name: BOTO }));
    await screen.findByTestId('panell-edicio-taxonomia');
    fireEvent.click(screen.getByRole('checkbox', { name: 'Calendari' }));
    fireEvent.click(screen.getByRole('button', { name: 'Desar taxonomia' }));

    await screen.findByText(missatge);
    expect(screen.queryByText(/Taxonomia desada en este navegador/i)).toBeNull();
    expect(pindolesCapcalera(container)).toEqual(BASE_PROJECTE);
    expect(getVal(CLAU_LOCAL, null)).toBeNull();
  });

  test.each(['herbari', 'receptes', 'banc-de-llavors', 'arbres-monumentals'])(
    'K4 · /page/%s: un sol «Editar taxonomia» per a page/<slug>, que parteix de Mur + Catàlegs',
    async (slug) => {
      mockLligTaxonomiaPagina.mockResolvedValue(null);
      render(embolcall(<PageDetailSection />, AAL2, { ruta: `/page/${slug}`, params: { slug } }));
      await screen.findByRole('button', { name: BOTO });
      await esperaTrossos();
      expect(screen.getAllByRole('button', { name: BOTO })).toHaveLength(1);

      fireEvent.click(screen.getByRole('button', { name: BOTO }));
      await screen.findByTestId('panell-edicio-taxonomia');
      const sistema = ['Sistema', 'Mur', 'Catàlegs'].filter((nom) => screen.getByRole('checkbox', { name: nom }).checked);
      expect(sistema).toEqual(['Mur', 'Catàlegs']);
    }
  );

  /* Reesmena del revisor (S1) · La pastilla de llançament de /versions (sdp-badge-system, PAGE_COPY) no és
     taxonomia: el panell no la classifica i la projecció de l'overlay la conserva davant. */
  const VERSIO = PAGE_COPY.versions.labels[0].text;
  const BASE_VERSIONS = [VERSIO, 'Sistema', 'Mur', '💻 TIC', 'Documentació', 'Màquina'];

  test('K19 · /versions: desar la taxonomia (degradació local) conserva la pastilla de llançament davant de la projecció', async () => {
    expect(VERSIO).toMatch(/^v\d/);
    mockLligTaxonomiaPagina.mockResolvedValue(null);
    mockActualitzaTaxonomiaPagina.mockRejectedValue(Object.assign(new Error('Sense servidor'), { code: 'no-disponible' }));
    const { container } = render(embolcall(<TextSection page={PAGE_COPY.versions} pageKey="versions" />, AAL2, { ruta: '/versions' }));
    expect(pindolesCapcalera(container)).toEqual(BASE_VERSIONS);

    fireEvent.click(await screen.findByRole('button', { name: BOTO }));
    await screen.findByTestId('panell-edicio-taxonomia');
    fireEvent.click(screen.getByRole('checkbox', { name: 'Calendari' }));
    fireEvent.click(screen.getByRole('button', { name: 'Desar taxonomia' }));
    await screen.findByText(/Taxonomia desada en este navegador/i);

    await waitFor(() => expect(pindolesCapcalera(container)).toEqual([VERSIO, 'Sistema', 'Mur', 'Calendari', '💻 TIC', 'Documentació', 'Màquina']));
    const [, payload] = mockActualitzaTaxonomiaPagina.mock.calls[0];
    expect(payload).toMatchObject({ categoriesSistema: ['Sistema', 'Mur', 'Calendari'], categoriesTematiques: ['💻 Tecnologia i Disseny'], etiquetes: ['Documentació', 'Màquina'] });
  });

  test('K19 · /versions amb una taxonomia publicada: cap visitant no perd la pastilla de llançament', async () => {
    mockLligTaxonomiaPagina.mockResolvedValue({
      idPagina: 'page/versions', categoriesSistema: ['Sistema', 'Mapa'], categoriesTematiques: ['💻 Tecnologia i Disseny'],
      etiquetes: ['Documentació'], geografia: {}, mencions: [], versio: 2
    });
    const { container } = render(embolcall(<TextSection page={PAGE_COPY.versions} pageKey="versions" />, ANONIM, { ruta: '/versions' }));
    await waitFor(() => expect(pindolesCapcalera(container)).toEqual([VERSIO, 'Sistema', 'Mapa', '💻 TIC', 'Documentació']));
  });

  /* Reesmena del revisor (S6) · La capçalera projectada parla la llengua de la interfície com la del copy
     (etiquetesDePaginaPublica: text i lang), i el payload continua canònic, en valencià. */
  test.each(['ca', 'es', 'en', 'eu', 'gl'])(
    '5 llengües · %s: desar /projecte sense cap canvi deixa la capçalera idèntica (text i lang) i el payload en valencià',
    async (llengua) => {
      const tx = textosTaxonomiaV26(llengua);
      mockLligTaxonomiaPagina.mockResolvedValue(null);
      mockActualitzaTaxonomiaPagina.mockRejectedValue(Object.assign(new Error('Sense servidor'), { code: 'no-disponible' }));
      const { container } = render(embolcall(<TextSection page={PAGE_COPY.projecte} pageKey="projecte" />, AAL2, { llengua }));
      const abans = pindolesAmbLlengua(container);
      if (llengua === 'es') expect(abans).toEqual([['Sistema', null], ['Muro', null], ['💻 TIC', null], ['Documentación', null], ['Identidad', null]]);

      fireEvent.click(await screen.findByRole('button', { name: tx.taxonomiaV26EditorBotoObrir }));
      await screen.findByTestId('panell-edicio-taxonomia');
      fireEvent.click(screen.getByRole('button', { name: tx.taxonomiaV26EditorDesar }));
      await screen.findByText(textExacte(tx.taxonomiaV26EditorDesatLocal));
      await esperaTrossos();

      expect(getVal(CLAU_LOCAL, null)?.['page/projecte']).toBeTruthy();
      expect(pindolesAmbLlengua(container)).toEqual(abans);
      const [, payload] = mockActualitzaTaxonomiaPagina.mock.calls[0];
      expect(payload).toMatchObject({ categoriesSistema: ['Sistema', 'Mur'], categoriesTematiques: ['💻 Tecnologia i Disseny'], etiquetes: ['Documentació', 'Identitat'] });
    }
  );

  test('5 llengües · es: /constitucio es desa amb els noms canònics valencians i la capçalera no canvia', async () => {
    const tx = textosTaxonomiaV26('es');
    mockLligTaxonomiaPagina.mockResolvedValue(null);
    mockActualitzaTaxonomiaPagina.mockRejectedValue(Object.assign(new Error('Sense servidor'), { code: 'no-disponible' }));
    const { container } = render(embolcall(<TextSection page={PAGE_COPY.constitucio} pageKey="constitucio" />, AAL2, { ruta: '/constitucio', llengua: 'es' }));
    const abans = pindolesAmbLlengua(container);
    expect(abans.map(([text]) => text)).toEqual(['Sistema', 'Muro', '💻 TIC', 'Documentación', 'Identidad']);

    fireEvent.click(await screen.findByRole('button', { name: tx.taxonomiaV26EditorBotoObrir }));
    await screen.findByTestId('panell-edicio-taxonomia');
    fireEvent.click(screen.getByRole('button', { name: tx.taxonomiaV26EditorDesar }));
    await screen.findByText(textExacte(tx.taxonomiaV26EditorDesatLocal));
    await esperaTrossos();

    const [, payload] = mockActualitzaTaxonomiaPagina.mock.calls[0];
    expect(payload.categoriesTematiques).toEqual(['💻 Tecnologia i Disseny']);
    expect(payload.etiquetes).toEqual(['Documentació', 'Identitat']);
    expect(pindolesAmbLlengua(container)).toEqual(abans);
  });

  /* La lliure porta el lang del contingut, com les etiquetes del copy a TextSection: /projecte té el cos
     traduït al castellà (cap atribut), /legal el té en valencià (lang="ca"). */
  test.each([['projecte', null], ['legal', 'ca']])(
    '5 llengües · es: la taxonomia publicada de /%s es pinta localitzada; la temàtica i l’etiqueta lliures, tal qual i amb el lang del contingut (%s)',
    async (clau, langLliure) => {
      mockLligTaxonomiaPagina.mockResolvedValue({
        idPagina: `page/${clau}`, categoriesSistema: ['Sistema', 'Mur', 'Calendari'],
        categoriesTematiques: ['💻 Tecnologia i Disseny', 'Temàtica lliure'], etiquetes: ['Projectes', 'Associacionisme', 'Etiqueta lliure'],
        geografia: {}, mencions: [], versio: 2
      });
      const { container } = render(embolcall(<TextSection page={PAGE_COPY[clau]} pageKey={clau} />, ANONIM, { ruta: `/${clau}`, llengua: 'es' }));
      await waitFor(() => expect(pindolesAmbLlengua(container)).toEqual([
        ['Sistema', null], ['Muro', null], ['Calendario', null], ['💻 TIC', null], ['Temàtica lliure', langLliure],
        ['Proyectos', null], ['Asociacionismo', null], ['Etiqueta lliure', langLliure]
      ]));
    }
  );

  test('5 llengües · es: /disseny amb una taxonomia publicada pinta la projecció en castellà, com el copy', async () => {
    const anonim = render(embolcall(<DesignSection />, ANONIM, { ruta: '/disseny', llengua: 'es' }));
    const base = pindolesAmbLlengua(anonim.container);
    expect(base.map(([text]) => text)).toContain('Muro');
    anonim.unmount();
    resetOverlaysTaxonomiaPerTests();

    mockLligTaxonomiaPagina.mockResolvedValue({
      idPagina: 'page/disseny', categoriesSistema: ['Sistema', 'Mur', 'Calendari'], categoriesTematiques: ['💻 Tecnologia i Disseny'],
      etiquetes: ['Documentació', 'Màquina'], geografia: {}, mencions: [], versio: 2
    });
    const { container } = render(embolcall(<DesignSection />, ANONIM, { ruta: '/disseny', llengua: 'es' }));
    await waitFor(() => expect(pindolesAmbLlengua(container)).toEqual([...base.slice(0, 2), ['Calendario', null], ...base.slice(2)]));
  });

  test('D4 · el que es desa en este navegador no es pinta mai a qui no és superadmin AAL2, ni després de tancar la sessió ni de recarregar', async () => {
    mockLligTaxonomiaPagina.mockResolvedValue(null);
    mockActualitzaTaxonomiaPagina.mockRejectedValue(Object.assign(new Error('Sense servidor'), { code: 'no-disponible' }));
    const pagina = <TextSection page={PAGE_COPY.projecte} pageKey="projecte" />;
    const ambCalendari = ['Sistema', 'Mur', 'Calendari', '💻 TIC', 'Documentació', 'Identitat'];

    const { container, rerender, unmount } = render(embolcall(pagina, AAL2));
    fireEvent.click(await screen.findByRole('button', { name: BOTO }));
    await screen.findByTestId('panell-edicio-taxonomia');
    fireEvent.click(screen.getByRole('checkbox', { name: 'Calendari' }));
    fireEvent.click(screen.getByRole('button', { name: 'Desar taxonomia' }));
    await screen.findByText(/Taxonomia desada en este navegador/i);
    await waitFor(() => expect(pindolesCapcalera(container)).toEqual(ambCalendari));

    /* Tanca la sessió sense recarregar: la capçalera torna a ser la del copy. */
    rerender(embolcall(pagina, ANONIM));
    expect(pindolesCapcalera(container)).toEqual(BASE_PROJECTE);
    unmount();

    /* Recàrrega: cau buida, storage conservat. */
    const desat = getVal(CLAU_LOCAL, null);
    expect(desat?.['page/projecte']?.categoriesSistema).toEqual(['Sistema', 'Mur', 'Calendari']);
    resetOverlaysTaxonomiaPerTests();
    setVal(CLAU_LOCAL, desat);

    const visitant = render(embolcall(pagina, ANONIM));
    await esperaTrossos();
    expect(pindolesCapcalera(visitant.container)).toEqual(BASE_PROJECTE);
    expect(mockLligTaxonomiaPagina).toHaveBeenCalled();
    visitant.unmount();

    const mestre = render(embolcall(pagina, AAL2));
    expect(pindolesCapcalera(mestre.container)).toEqual(ambCalendari);
  });

  test('D4 · cada fila del navegador passa capturaTaxonomiaPagina en hidratar: una de malmesa no trenca la pàgina ni es pinta', async () => {
    setVal(CLAU_LOCAL, {
      'page/projecte': { idPagina: 'page/projecte', categoriesSistema: ['Sistema'], categoriesTematiques: 'no és una llista', etiquetes: [{}], versio: 1, _desti: 'navegador' },
      'page/legal': { idPagina: 'page/legal', categoriesSistema: ['Inventada'], categoriesTematiques: [], etiquetes: [], geografia: {}, mencions: [], versio: 1 },
      'page/anima': { idPagina: 'page/altra', categoriesSistema: ['Sistema'], versio: 1 }
    });
    mockLligTaxonomiaPagina.mockResolvedValue(null);

    for (const [clau, base] of [
      ['projecte', ['Sistema', 'Mur', '💻 TIC', 'Documentació', 'Identitat']],
      ['legal', ['Sistema', 'Mur', '💻 TIC', 'Documentació', 'Identitat']],
      /* v1.2.30 · KIT_G5 (ordre del Mestre): la targeta de l'ànima torna al Mur, i la capçalera de /anima porta
         la píndola Mur com projecte i legal (TextSection.test.jsx). */
      ['anima', ['Sistema', 'Mur', '💻 TIC', 'Documentació', 'Identitat']]
    ]) {
      const page = PAGE_COPY[clau];
      const { container, unmount } = render(embolcall(<TextSection page={page} pageKey={clau} />, AAL2, { ruta: `/${clau}` }));
      await esperaTrossos();
      expect(pindolesCapcalera(container), clau).toEqual(base);
      unmount();
    }
  });
});

/* Reesmena del revisor · /disseny: el control diferit només per a AAL2, la reserva de sistema i labelsActuals. En fred
   el tros diferit pot tardar més d'1 s: findByRole amb un temps ampli. */
const BASE_DISSENY = ['Sistema', 'Mur', '💻 TIC', 'Documentació', 'Màquina'];
describe('IDEA-387 · /disseny: edició de taxonomia de la portada', () => {
  test('AAL2: un sol «Editar taxonomia», i el panell parteix exactament de les píndoles de la portada', async () => {
    mockLligTaxonomiaPagina.mockResolvedValue(null);
    const { container } = render(embolcall(<DesignSection />, AAL2, { ruta: '/disseny' }));
    expect(pindolesCapcalera(container)).toEqual(BASE_DISSENY);
    const boto = await screen.findByRole('button', { name: BOTO }, { timeout: 10000 });
    await esperaTrossos();
    expect(screen.getAllByRole('button', { name: BOTO })).toHaveLength(1);

    fireEvent.click(boto);
    await screen.findByTestId('panell-edicio-taxonomia', {}, { timeout: 10000 });
    const marcades = screen.getAllByRole('checkbox').filter((casella) => casella.checked)
      .map((casella) => casella.closest('label')?.textContent?.trim());
    expect(marcades).toEqual(['Sistema', 'Mur', '💻 TIC', 'Documentació']);
    expect(mockLligTaxonomiaPagina).toHaveBeenCalledWith(
      'page/disseny',
      expect.objectContaining({ signal: expect.any(AbortSignal) })
    );
  }, 20000);

  test.each([['anònim', ANONIM], ['AAL1', AAL1]])('%s: cap control i les píndoles projectades d’IDEA-392/393', async (_nom, sessio) => {
    const { container } = render(embolcall(<DesignSection />, sessio, { ruta: '/disseny' }));
    await esperaTrossos();
    await esperaTrossos();
    expect(screen.queryByRole('button', { name: BOTO })).toBeNull();
    expect(screen.queryByTestId('panell-edicio-taxonomia')).toBeNull();
    expect(pindolesCapcalera(container)).toEqual(BASE_DISSENY);
    expect(textsDelCopy(PAGE_COPY.disseny)).toEqual(['Sistema', 'Mur', '💻 Tecnologia i Disseny', 'Disseny', 'Documentació']);
  });
});

/* D5 · El tancament ESTÀTIC dels imports (els import() no hi compten), com XatSection.pes.test.js. */
const ARREL = process.cwd();
const SRC = path.join(ARREL, 'src');
const IMPORT_ESTATIC = /\b(?:import|export)\s+(?:[\w*{}\s,$]+?\s+from\s+)?['"]([^'"\n]+)['"]/g;
const EXTENSIONS = ['', '.js', '.jsx', '/index.js', '/index.jsx'];
const senseComentaris = (codi) => codi.replace(/\/\*[\s\S]*?\*\//g, '').replace(/^\s*\/\/.*$/gm, '');
function resol(des, especificador) {
  const base = especificador.startsWith('@/') ? path.join(SRC, especificador.slice(2))
    : especificador.startsWith('.') ? path.resolve(path.dirname(des), especificador) : null;
  if (!base || especificador.includes('?')) return null;
  for (const ext of EXTENSIONS) {
    const cami = base + ext;
    try { if (fs.statSync(cami).isFile()) return cami; } catch { /* el següent */ }
  }
  return null;
}
function tancamentEstatic(entradaRel) {
  const entrada = path.join(ARREL, entradaRel);
  const vistos = new Set([entrada]);
  const pendents = [entrada];
  while (pendents.length) {
    const fitxer = pendents.pop();
    for (const [, especificador] of senseComentaris(fs.readFileSync(fitxer, 'utf8')).matchAll(IMPORT_ESTATIC)) {
      const fill = resol(fitxer, especificador);
      if (fill && !vistos.has(fill)) { vistos.add(fill); pendents.push(fill); }
    }
  }
  return new Set([...vistos].map((f) => path.relative(ARREL, f).split(path.sep).join('/')));
}

describe('D5 · el control d’edició de taxonomia només baixa per a superadmin AAL2', () => {
  const NOMES_AAL2 = [
    'src/sections/taxonomia/ControlEdicioTaxonomia.jsx',
    'src/sections/taxonomia/PanellEdicioTaxonomia.jsx',
    'src/data/taxonomia/i18nTaxonomiaV26.js'
  ];

  test.each(['src/sections/text/TextSection.jsx', 'src/sections/disseny/DesignSection.jsx', 'src/sections/detail/PageDetailSection.jsx'])(
    '%s no porta estàticament el control, el panell ni el diccionari de taxonomia',
    (entrada) => {
      const tancament = tancamentEstatic(entrada);
      expect(NOMES_AAL2.filter((rel) => tancament.has(rel))).toEqual([]);
      /* sanitat: el recorregut sí que veu l'overlay, que tot visitant necessita per a la capçalera */
      expect(tancament.has('src/sections/taxonomia/useTaxonomiaPaginaOverlay.js')).toBe(true);
    }
  );
});
