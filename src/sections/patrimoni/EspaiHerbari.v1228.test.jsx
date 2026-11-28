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
    </Routes>
  </MemoryRouter>
);
const fitxesDeLaLlista = () => document.querySelectorAll('#app-grid-list .sdp-gestor-fitxa');

describe('Espai de Treball únic de l’Herbari', () => {
  test('/page/herbari obri el Llibre de l’Herbari (117) dins de l’Espai, amb la Base Universal de 147 fitxes d’espècie', async () => {
    munta('/page/herbari');
    const pestanyes = screen.getAllByRole('tab');
    expect(pestanyes).toHaveLength(4);
    expect(pestanyes[0].getAttribute('aria-selected')).toBe('true');
    expect(pestanyes[0].textContent).toContain('Herbari de La Torre (117 fitxes)');
    expect(screen.getByText(/147 fitxes d’espècie: 117 fitxes de l’Herbari i 34 espècies del Banc de Llavors \(4 compartides\)/)).toBeTruthy();
    await screen.findByRole('button', { name: /^Olivera/ }, { timeout: 5000 });
    expect(fitxesDeLaLlista()).toHaveLength(117);
  });

  test('/page/banc-de-llavors continua obrint el Llibre del Banc (128), i la pestanya de l’Herbari porta al seu camí', async () => {
    munta('/page/banc-de-llavors');
    const pestanyes = screen.getAllByRole('tab');
    expect(pestanyes[1].getAttribute('aria-selected')).toBe('true');
    expect(fitxesDeLaLlista()).toHaveLength(128);
    fireEvent.click(pestanyes[0]);
    expect(screen.getByTestId('path').textContent).toBe('/page/herbari');
    await screen.findByRole('button', { name: /^Olivera/ }, { timeout: 5000 });
    // El focus segueix la persona fins a la pestanya del llibre nou.
    expect(document.activeElement?.getAttribute('role')).toBe('tab');
    expect(document.activeElement?.textContent).toContain('Herbari de La Torre');
    fireEvent.click(screen.getAllByRole('tab')[1]);
    expect(screen.getByTestId('path').textContent).toBe('/page/banc-de-llavors');
    expect(fitxesDeLaLlista()).toHaveLength(128);
  });

  test('el Calendari des de l’Herbari porta al camí del Banc amb ?llibre=calendari', async () => {
    munta('/page/herbari');
    fireEvent.click(screen.getAllByRole('tab')[2]);
    expect(screen.getByTestId('path').textContent).toBe('/page/banc-de-llavors?llibre=calendari');
    expect(screen.getAllByRole('tab')[2].getAttribute('aria-selected')).toBe('true');
  });

  /* Gauntlet v1.2.28 · Dins del camí del Banc, ?llibre= seguix el llibre obert (replace): la URL no es queda en
     ?llibre=calendari mentre es veu el Banc, ni en el Banc mentre es veu el Calendari. */
  test('dins del camí del Banc, ?llibre= seguix el llibre obert (Calendari → Banc → Pou de la Neu)', async () => {
    munta('/page/herbari');
    fireEvent.click(screen.getAllByRole('tab')[2]);
    expect(screen.getByTestId('path').textContent).toBe('/page/banc-de-llavors?llibre=calendari');
    fireEvent.click(screen.getAllByRole('tab')[1]);
    expect(screen.getByTestId('path').textContent).toBe('/page/banc-de-llavors');
    expect(screen.getAllByRole('tab')[1].getAttribute('aria-selected')).toBe('true');
    expect(fitxesDeLaLlista()).toHaveLength(128);
    fireEvent.click(screen.getAllByRole('tab')[3]);
    expect(screen.getByTestId('path').textContent).toBe('/page/banc-de-llavors?llibre=anatomia');
    expect(screen.getAllByRole('tab')[3].getAttribute('aria-selected')).toBe('true');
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
