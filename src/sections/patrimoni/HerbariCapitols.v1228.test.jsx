/* v1.2.28 · Carril C5 · IDEA-409 a l'Herbari: els usos (Alimentària, Aromàtica…) són capítols del llibre. La Card de
   Portada només encapçala la Columna 2 a «Tots» i, en triar un ús, s'obri sola la seua primera fitxa. Els usos
   continuen a la Columna 1 com sempre (cap carpeta nova): ho declara el model amb `capitol: true`. */
import { act, cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, beforeEach, expect, test, vi } from 'vitest';
import { MemoryRouter, Route, Routes, useLocation, useParams } from '../../app/contexts/RouterContext';
import HerbariWorkspaceSection from './HerbariWorkspaceSection.jsx';
import { modelHerbariWorkspace } from './modelHerbariWorkspace.js';
import { ESPECIES_HERBARI_LA_TORRE_117 } from '../../data/patrimoni/herbariLaTorre117.js';
import { TEXTOS_HERBARI } from './textosHerbari.js';

const m = vi.hoisted(() => ({ language: 'ca' }));
vi.mock('../../app/contexts/UIContext', async (orig) => ({
  ...(await orig()),
  useUIActions: () => ({ language: m.language, t: (_k, fallback) => fallback }),
}));
vi.mock('../../components/universal/NotificationContext.jsx', () => ({ useToast: () => ({ showToast() {} }) }));
vi.mock('../../hooks/useSEO', () => ({ useSEO: () => {} }));

beforeEach(() => {
  vi.stubGlobal('ResizeObserver', class { observe() {} unobserve() {} disconnect() {} });
  vi.spyOn(HTMLElement.prototype, 'clientWidth', 'get').mockReturnValue(1440);
});
afterEach(() => { cleanup(); vi.restoreAllMocks(); vi.unstubAllGlobals(); m.language = 'ca'; });

function Ubicacio() {
  const { pathname } = useLocation();
  return <output data-testid="ruta">{pathname}</output>;
}
function Espai() {
  const { itemSlug = null } = useParams();
  return <><HerbariWorkspaceSection itemSlug={itemSlug} sincronitzaRuta /><Ubicacio /></>;
}
const munta = () => render(<MemoryRouter rutaInicial="/page/herbari"><Routes>
  <Route path="/page/herbari/:itemSlug" element={<Espai />} />
  <Route path="/page/herbari" element={<Espai />} />
</Routes></MemoryRouter>);
const marcs = () => act(() => new Promise(resolve => setTimeout(resolve, 80)));

test('el model declara els usos com a capítols, sense canviar-ne ni l’id ni el lloc', () => {
  const model = modelHerbariWorkspace(TEXTOS_HERBARI.ca);
  expect(model.categories.every(cat => cat.capitol === true && cat.parentId == null && /^us-\d$/.test(cat.id))).toBe(true);
});

test('a «Tots» hi ha la Card de Portada; triar «Tòxic» la lleva i obri la primera planta tòxica', async () => {
  munta();
  expect(screen.getByTestId('portada-llibre-columna2')).toBeTruthy();
  fireEvent.click(screen.getByRole('button', { name: /^Tòxic/ }));
  await marcs();
  expect(screen.queryByTestId('portada-llibre-columna2')).toBeNull();
  const primeraToxica = ESPECIES_HERBARI_LA_TORRE_117.find(especie => especie.usos.includes('Tòxic'));
  expect(screen.getByTestId('ruta').textContent).toBe(`/page/herbari/${primeraToxica.id}`);
  expect(screen.getByRole('heading', { level: 1 }).textContent).toBe(primeraToxica.nomValencia);
  fireEvent.click(screen.getByRole('button', { name: 'Tot', exact: true }));
  await marcs();
  expect(screen.getByTestId('portada-llibre-columna2')).toBeTruthy();
});
