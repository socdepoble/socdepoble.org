import { afterEach, expect, test, vi } from 'vitest';
import { cleanup, render, waitFor } from '@testing-library/react';
import PedraSecaEmbed from '../PedraSecaEmbed';
import { CONTRACTE_NUCLI } from '../data/contracte.js';
import { getBackendImplementation, setBackendImplementation } from '../data/backendPort.js';
import { getSessionState, sincronitza } from '../data/sessionService.js';
import { oblidaRecuperacioPendent } from '../data/recuperacioPendent.js';

vi.hoisted(() => {
  for (const variable of [
    'VITE_SUPABASE_URL', 'VITE_SUPABASE_ANON_KEY', 'VITE_DATA_MODE', 'VITE_TENANT_ID',
    'VITE_UMAMI_WEBSITE_ID', 'VITE_UMAMI_HOST', 'VITE_UMAMI_SHARE_URL'
  ]) vi.stubEnv(variable, '');
});
vi.mock('../host.js', () => ({ quanLlest: async () => undefined }));
vi.mock('../sections/notes/GlobalSaveManager.js', async (importOriginal) => ({
  ...await importOriginal(),
  getDraftsForScope: async () => ({})
}));
vi.mock('../config/dataMode.js', async (importOriginal) => ({
  ...(await importOriginal()),
  enterRemoteMode: vi.fn()
}));

const DEL_LLOC = Object.freeze({ routerType: 'browser', manageDocumentHead: true });

afterEach(() => {
  cleanup();
  window.history.replaceState(null, '', '/');
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
  oblidaRecuperacioPendent();
});

async function muntaRuta(ruta, cos) {
  vi.stubGlobal('innerWidth', 1024);
  vi.stubGlobal('ResizeObserver', class { observe() {} unobserve() {} disconnect() {} });
  vi.stubGlobal('matchMedia', vi.fn((query) => ({
    matches: false, media: query, onchange: null,
    addListener: vi.fn(), removeListener: vi.fn(),
    addEventListener: vi.fn(), removeEventListener: vi.fn(),
    dispatchEvent: vi.fn()
  })));
  vi.stubGlobal('fetch', vi.fn(async (url) => { throw new Error('Xarxa inesperada: ' + url); }));

  const propis = {
    getCurrentUser: () => null,
    getRuntimeDataMode: () => 'seed',
    getBackendConfigurat: () => true,
    getDefaultUserId: () => 'convidat-g6',
    recullTornadaOAuth: async () => null,
    loadCoreContent: async () => ({ towns: [], pages: [], agents: [] }),
    loadMur: async () => ({ feedPosts: [], events: [], marketItems: [] }),
    loadNotes: async () => ({ notes: [], noteFolders: [] }),
    loadMultimedia: async () => ({ mediaItems: [], mediaTimelineGroups: [] }),
    loadFils: async () => [],
    listMyOrganizations: async () => []
  };
  const anterior = { ...getBackendImplementation() };
  setBackendImplementation(Object.fromEntries(CONTRACTE_NUCLI.map((nom) => [
    nom,
    (...args) => (propis[nom] ? propis[nom](...args) : Promise.resolve(null))
  ])));
  sincronitza();
  window.history.replaceState(null, '', ruta);
  try {
    render(<PedraSecaEmbed config={{ ...DEL_LLOC, dataMode: 'seed' }} />);
    await waitFor(() => expect(getSessionState().estat).toBe('fora'));
    await cos();
  } finally {
    cleanup();
    if (Object.keys(anterior).length) setBackendImplementation(anterior);
  }
}

test('KIT_G6 · /gestoria redirigix a /app/gestoria/facturacio i munta Facturació', async () => {
  await muntaRuta('/gestoria', async () => {
    await waitFor(() => expect(window.location.pathname).toBe('/app/gestoria/facturacio'), { timeout: 8000 });
    await waitFor(() => {
      const h1 = document.querySelector('.sdp-app-contenidor[data-sdp-app="gestoria"] h1');
      expect(h1?.textContent).toBe('Facturació');
    }, { timeout: 8000 });
  });
}, 15000);
