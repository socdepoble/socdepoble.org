/* v1.2.28 · Carril C5 · IDEA-405 · /page/rutes-de-poble és un CatalegWorkspace: la Card de Portada i les 6 rutes a la
   Columna 2, la consulta de sempre com a portada i una fitxa per ruta amb camí propi (/page/rutes-de-poble/ruta-<n>). */
import { cleanup, fireEvent, render, screen, within } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, test, vi } from 'vitest';
import { MemoryRouter, Route, Routes, useLocation, useParams } from '../../app/contexts/RouterContext';
import { RUTES_LA_TORRE } from '../../data/patrimoni/rutesDePoble.js';
import RutesWorkspaceSection, { modelRutesDePoble, textosRutesWorkspace } from './RutesWorkspaceSection.jsx';

const ui = vi.hoisted(() => ({ language: 'ca', t: (_clau, reserva, vars) => (vars ? reserva.replace(/\{(\w+)\}/g, (_m, k) => String(vars[k] ?? '')) : reserva) }));
vi.mock('../../app/contexts/UIContext', async (orig) => ({ ...(await orig()), useUIActions: () => ui, useUIActionsOpcional: () => ui }));
vi.mock('../../components/universal/NotificationContext.jsx', () => ({ useToast: () => ({ showToast: vi.fn() }) }));
vi.mock('../text/TextSection', () => ({ default: ({ children }) => <article data-testid="portada-rutes"><header className="page-title"><h1>Rutes de poble</h1></header>{children}</article> }));
vi.mock('../../hooks/useSEO.js', () => ({ useSEO: () => {} }));

beforeEach(() => {
  ui.language = 'ca';
  vi.stubGlobal('ResizeObserver', class { observe() {} unobserve() {} disconnect() {} });
  vi.spyOn(HTMLElement.prototype, 'clientWidth', 'get').mockReturnValue(1440);
});
afterEach(() => { cleanup(); vi.restoreAllMocks(); vi.unstubAllGlobals(); });

function Path() {
  const { pathname, search } = useLocation();
  return <output data-testid="path">{pathname + (search ? (search.startsWith('?') ? search : `?${search}`) : '')}</output>;
}
function Espai(props) {
  const { itemSlug = null } = useParams();
  return <><RutesWorkspaceSection page={{ title: 'Rutes de poble' }} itemSlug={itemSlug} sincronitzaRuta {...props} /><Path /></>;
}
const munta = (rutaInicial, props = {}) => render(
  <MemoryRouter rutaInicial={rutaInicial}><Routes>
    <Route path="/page/rutes-de-poble/:itemSlug" element={<Espai {...props} />} />
    <Route path="/page/rutes-de-poble" element={<Espai {...props} />} />
  </Routes></MemoryRouter>
);
const files = () => [...document.querySelectorAll('#app-grid-list .sdp-gestor-fitxa')];

describe('IDEA-405 · Rutes de poble com a CatalegWorkspace', () => {
  test('el model: un llibre pel poble i una fitxa per ruta, amb les dades literals de la font', () => {
    const model = modelRutesDePoble(RUTES_LA_TORRE);
    expect(model.categories).toEqual([expect.objectContaining({ id: 'la-torre-de-les-macanes', label: RUTES_LA_TORRE.font.titol, count: 6 })]);
    expect(model.items.map(item => item.slugRuta)).toEqual(RUTES_LA_TORRE.rutes.map(ruta => `ruta-${ruta.numero}`));
    expect(model.items[5].title).toBe('Ruta 6 · SOM PAISATGE');
    expect(model.items[0].subtitle).toBe(`${RUTES_LA_TORRE.rutes[0].temps} · ${RUTES_LA_TORRE.rutes[0].distancia}`);
    expect(modelRutesDePoble({ poble: 'Poble de prova', rutes: [] }).items).toEqual([]);
  });

  test('la portada: Card de Portada dalt de la Columna 2, les 6 rutes i la consulta de sempre a la Columna 3', () => {
    munta('/page/rutes-de-poble');
    const portada = screen.getByTestId('portada-llibre-columna2');
    expect(files()).toHaveLength(6);
    expect(portada.compareDocumentPosition(files()[0]) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
    expect(screen.getAllByRole('heading', { level: 1 })).toHaveLength(1);
    expect(screen.getByRole('region', { name: 'Els itineraris de La Torre de les Maçanes' })).toBeTruthy();
    // Un sol botó per afegir: el del peu del workspace, no el de la consulta.
    expect(screen.getAllByRole('button', { name: 'Afig Catàleg / Fitxa', exact: true })).toHaveLength(1);
  });

  test('una ruta s’obri amb el seu camí, un sol H1 i les parades literals', () => {
    munta('/page/rutes-de-poble');
    fireEvent.click(files()[5]);
    expect(screen.getByTestId('path').textContent).toBe('/page/rutes-de-poble/ruta-6');
    expect(screen.getAllByRole('heading', { level: 1 })).toHaveLength(1);
    expect(screen.getByRole('heading', { level: 1 }).textContent).toBe('Ruta 6 · SOM PAISATGE');
    const fitxa = screen.getByRole('article', { name: 'Ruta 6 · SOM PAISATGE' });
    expect(within(fitxa).queryByRole('heading', { level: 4 })).toBeNull();
    expect(fitxa.textContent).toContain('11:00 · Excursió al Pou de la Neu.');
    expect(document.body.textContent).not.toMatch(/mas[ií]a/i);
  });

  test('entrada freda per camí i ?item= de compatibilitat', async () => {
    munta('/page/rutes-de-poble/ruta-2');
    expect(screen.getByRole('heading', { level: 1 }).textContent).toBe(`Ruta 2 · ${RUTES_LA_TORRE.rutes[1].eix}`);
    cleanup();
    munta('/page/rutes-de-poble?item=ruta-3');
    expect(await screen.findByRole('heading', { level: 1, name: `Ruta 3 · ${RUTES_LA_TORRE.rutes[2].eix}` })).toBeTruthy();
    expect(screen.getByTestId('path').textContent).toBe('/page/rutes-de-poble/ruta-3');
  });

  test('els rètols del workspace en les 5 llengües', () => {
    for (const llengua of ['ca', 'es', 'en', 'eu', 'gl']) {
      const tx = textosRutesWorkspace(llengua);
      expect(Object.keys(tx).sort()).toEqual(['buit', 'cerca', 'llibres', 'rutes', 'totes']);
      expect(tx.totes(6)).toContain('6');
    }
    expect(textosRutesWorkspace('xx')).toBe(textosRutesWorkspace('ca'));
  });
});
