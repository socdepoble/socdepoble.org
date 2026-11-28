/* v1.2.28 · Gauntlet C5 · El Llibre de l'Herbari és el contingut principal de /page/herbari: el seu tros diferit passa
   per lazyRoute (com feia PageDetailSection abans d'IDEA-407), de manera que, si no arriba, la barrera de la ruta rep un
   LazyRouteError (avís honest de desplegament i «Recarrega l'aplicació», incident com a 'tros') i no l'error cru. */
import { Component } from 'react';
import { cleanup, render, screen } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, test, vi } from 'vitest';
import { MemoryRouter, Route, Routes } from '../../app/contexts/RouterContext';
import { esErrorLazy } from '../../apps/plataforma/lazyRoute.js';
import EspaiHerbariSection from './EspaiHerbariSection.jsx';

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
/* El segon tros (el de l'Herbari) no arriba, com després d'un desplegament o sense xarxa. */
vi.mock('./HerbariWorkspaceSection.jsx', () => {
  throw new TypeError('Failed to fetch dynamically imported module: /assets/HerbariWorkspaceSection-vell.js');
});

class Barrera extends Component {
  constructor(props) {
    super(props);
    this.state = { error: null };
  }
  static getDerivedStateFromError(error) { return { error }; }
  render() {
    if (this.state.error) {
      this.props.onError(this.state.error);
      return <p role="alert">barrera</p>;
    }
    return this.props.children;
  }
}

beforeEach(() => {
  vi.stubGlobal('ResizeObserver', class { observe() {} unobserve() {} disconnect() {} });
  vi.spyOn(HTMLElement.prototype, 'clientWidth', 'get').mockReturnValue(1440);
  vi.spyOn(console, 'error').mockImplementation(() => {});
});
afterEach(() => { cleanup(); vi.restoreAllMocks(); vi.unstubAllGlobals(); });

describe('el tros de l’Herbari dins de l’Espai', () => {
  test('si no arriba, la barrera rep un LazyRouteError (lazyRoute), no l’error cru de React.lazy', async () => {
    let capturat = null;
    render(<MemoryRouter rutaInicial="/page/herbari"><Routes>
      <Route path="/page/herbari" element={<Barrera onError={(error) => { capturat = error; }}>
        <EspaiHerbariSection page={{}} itemSlug={null} sincronitzaRuta />
      </Barrera>} />
    </Routes></MemoryRouter>);
    await screen.findByRole('alert', {}, { timeout: 5000 });
    expect(capturat).toBeTruthy();
    expect(esErrorLazy(capturat)).toBe(true);
  });
});
