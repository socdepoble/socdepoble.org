/* v1.2.28 · Carril C5 · IDEA-407/408 · L'Espai de Treball únic de l'Herbari: el Llibre «Herbari de La Torre» i el Llibre
   «Banc de Llavors» comparteixen pestanyes i la Base Universal de 147 fitxes d’espècie; /page/herbari obri el primer i
   /page/banc-de-llavors continua obrint el segon. Les 4 espècies compartides s'enllacen en els dos sentits. */
import { cleanup, fireEvent, render, screen, within } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, test, vi } from 'vitest';
import { MemoryRouter, Route, Routes, useLocation, useParams } from '../../app/contexts/RouterContext';
import { entradesDelCataleg } from '../../data/patrimoni/bancLlavors.js';
import EspaiHerbariSection from './EspaiHerbariSection.jsx';
import BancLlavorsWorkspaceSection from './BancLlavorsWorkspaceSection.jsx';

const ui = vi.hoisted(() => ({ language: 'ca', t: (_clau, reserva) => reserva }));
vi.mock('../../app/contexts/UIContext', async (orig) => ({
  ...(await orig()),
  useUIActions: () => ui,
  useUIActionsOpcional: () => ui,
  useUIStateOpcional: () => ({ language: ui.language })
}));
vi.mock('../../app/contexts/UIContext.jsx', async (orig) => ({
  ...(await orig()),
  useUIActions: () => ui,
  useUIActionsOpcional: () => ui,
  useUIStateOpcional: () => ({ language: ui.language })
}));
vi.mock('../../components/universal/NotificationContext.jsx', () => ({ useToast: () => ({ showToast: vi.fn() }) }));
vi.mock('../text/TextSection', () => ({ default: ({ children }) => <article>{children}</article> }));
vi.mock('../../hooks/useSEO', () => ({ useSEO: () => {} }));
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
function Herbari() {
  const { itemSlug = null } = useParams();
  return <><EspaiHerbariSection page={{}} itemSlug={itemSlug} sincronitzaRuta /><Path /></>;
}
function Banc() {
  const { itemSlug = null } = useParams();
  return <><BancLlavorsWorkspaceSection page={{}} itemSlug={itemSlug} sincronitzaRuta /><Path /></>;
}
const munta = (rutaInicial) => render(
  <MemoryRouter rutaInicial={rutaInicial}>
    <Routes>
      <Route path="/page/herbari/:itemSlug" element={<Herbari />} />
      <Route path="/page/herbari" element={<Herbari />} />
      <Route path="/page/banc-de-llavors/:itemSlug" element={<Banc />} />
      <Route path="/page/banc-de-llavors" element={<Banc />} />
      <Route path="/page/calendari-agricola" element={<Path />} />
      <Route path="/page/pou-de-la-neu" element={<Path />} />
    </Routes>
  </MemoryRouter>
);
const fitxesDeLaLlista = () => document.querySelectorAll('#app-grid-list .sdp-gestor-fitxa');

describe('Espais de Treball autònoms de l’Herbari i del Banc de Llavors (IDEA-456)', () => {
  test('/page/herbari obri directament les 117 espècies de l’Herbari sense barra superior de pestanyes', async () => {
    munta('/page/herbari');
    expect(screen.queryByRole('tablist')).toBeNull();
    await screen.findByRole('button', { name: /^Olivera/ }, { timeout: 5000 });
    expect(fitxesDeLaLlista()).toHaveLength(117);
  });

  test('/page/banc-de-llavors obri directament les 128 varietats del Banc sense barra superior de pestanyes', async () => {
    munta('/page/banc-de-llavors');
    expect(screen.queryByRole('tablist')).toBeNull();
    expect(fitxesDeLaLlista()).toHaveLength(128);
  });

  test('?llibre=calendari redirigix de forma neta a /page/calendari-agricola', () => {
    munta('/page/banc-de-llavors?llibre=calendari');
    expect(screen.getByTestId('path').textContent).toBe('/page/calendari-agricola');
  });

  test('?llibre=anatomia redirigix de forma neta a /page/pou-de-la-neu', () => {
    munta('/page/banc-de-llavors?llibre=anatomia');
    expect(screen.getByTestId('path').textContent).toBe('/page/pou-de-la-neu');
  });

  test('l’olivera de l’Herbari enllaça les seues 3 varietats del Banc, i cada varietat torna a la fitxa de l’Herbari', async () => {
    munta('/page/herbari/herbari-083-olivera');
    const seccio = await screen.findByRole('region', { name: 'Varietats d’esta espècie al Banc de Llavors' }, { timeout: 5000 });
    const enllacos = within(seccio).getAllByRole('link');
    expect(enllacos).toHaveLength(entradesDelCataleg('oliveres-gva-ivia').length);
    for (const enllac of enllacos) expect(enllac.getAttribute('href')).toMatch(/^\/page\/banc-de-llavors\//);
    fireEvent.click(enllacos[0]);
    const tornada = await screen.findByRole('region', { name: 'Esta espècie a l’Herbari de La Torre' }, { timeout: 5000 });
    expect(within(tornada).getByRole('link').getAttribute('href')).toBe('/page/herbari/herbari-083-olivera');
  });

  test('una espècie no compartida no pinta cap enllaç creuat', async () => {
    munta('/page/herbari/herbari-082-olivaro');
    await screen.findByRole('heading', { level: 1, name: /Olivaró/ }, { timeout: 5000 });
    expect(screen.queryByRole('region', { name: 'Varietats d’esta espècie al Banc de Llavors' })).toBeNull();
  });
});
