/**
 * Carril 1 (r31, 261201) · Els enllaços de socdepoble.org que obrin l'App (Universal Links a iOS,
 * App Links a Android). El pont natiu (src/natiu/enllacEntrant.js) deixa la ruta interna al registre
 * pur (config/enllacEntrant.js), i la closca (AppShell, App.jsx) hi navega amb el seu router: una
 * entrada nova a l'historial amb pushState, mai window.location. Es prova amb l'app de veres
 * (PedraSecaEmbed), com App.descarregues.test.jsx: només muntant App es veu que la closca registra
 * l'obridor, que l'enllaç de l'arrencada en fred hi arriba i que, desmuntada, ja no navega.
 */
import { act, cleanup, render, waitFor } from '@testing-library/react';
import { afterEach, expect, test, vi } from 'vitest';
import PedraSecaEmbed from '../PedraSecaEmbed';
import { _reiniciaEnllacEntrant, lliuraEnllacEntrant } from '../config/enllacEntrant.js';
import { CONTRACTE_NUCLI } from '../data/contracte.js';
import { getBackendImplementation, setBackendImplementation } from '../data/backendPort.js';
import { getSessionState } from '../data/sessionService.js';

/* Com a App.test.jsx: l'amfitrió ja és llest i Notes no té esborranys. */
vi.mock('../host.js', () => ({ quanLlest: async () => undefined }));
vi.mock('../sections/notes/GlobalSaveManager.js', async (importOriginal) => ({
  ...await importOriginal(),
  getDraftsForScope: async () => ({})
}));

afterEach(() => {
  cleanup();
  _reiniciaEnllacEntrant();
  window.history.replaceState(null, '', '/');
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
});

/* Cada espera caduca abans que la prova: si falla, falla amb la seua asserció. */
const ESPERA = { timeout: 8000 };

/* Backend fals sense sessió ni xarxa, com muntaSenseSessio d'App.descarregues.test.jsx. */
async function muntaSenseSessio(ruta, cos) {
  vi.stubGlobal('ResizeObserver', class { observe() {} unobserve() {} disconnect() {} });
  vi.stubGlobal('matchMedia', vi.fn((query) => ({
    matches: false, media: query, onchange: null,
    addListener: vi.fn(), removeListener: vi.fn(),
    addEventListener: vi.fn(), removeEventListener: vi.fn(),
    dispatchEvent: vi.fn()
  })));
  vi.stubGlobal('fetch', vi.fn(async (url) => {
    if (String(url).startsWith('/__iaia/')) return { status: 404, ok: false, statusText: 'Not Found' };
    throw new Error('Xarxa inesperada: ' + url);
  }));
  const anterior = { ...getBackendImplementation() };
  setBackendImplementation({
    ...Object.fromEntries(CONTRACTE_NUCLI.map((nom) => [nom, async () => null])),
    getCurrentUser: () => null,
    getRuntimeDataMode: () => 'local',
    getBackendConfigurat: () => true,
    getDefaultUserId: () => null,
    recullTornadaOAuth: async () => null,
    loadCoreContent: async () => ({ towns: [], pages: [], agents: [] }),
    loadMur: async () => ({ feedPosts: [], events: [], marketItems: [] }),
    loadNotes: async () => ({ notes: [], noteFolders: [] }),
    loadMultimedia: async () => ({ mediaItems: [], mediaTimelineGroups: [] }),
    loadFils: async () => []
  });
  window.history.replaceState(null, '', ruta);
  try {
    render(<PedraSecaEmbed config={{ routerType: 'browser' }} />);
    await waitFor(() => expect(getSessionState().estat).toBe('fora'));
    await cos();
  } finally {
    cleanup();
    if (Object.keys(anterior).length) setBackendImplementation(anterior);
  }
}

test('arrencada en fred: l’enllaç que ha obert l’App espera la closca i s’hi navega amb el router (pushState)', async () => {
  expect(lliuraEnllacEntrant('/notes/a?b=1')).toBe(true);
  const empeny = vi.spyOn(window.history, 'pushState');
  await muntaSenseSessio('/mur', async () => {
    await waitFor(() => expect(`${window.location.pathname}${window.location.search}`).toBe('/notes/a?b=1'), ESPERA);
    expect(empeny.mock.calls.some(([, , desti]) => desti === '/notes/a?b=1')).toBe(true);
  });
}, 15000);

test('en calent: amb la closca muntada, cada enllaç és una entrada nova; desmuntada, ja no navega', async () => {
  const empeny = vi.spyOn(window.history, 'pushState');
  await muntaSenseSessio('/mur', async () => {
    await waitFor(() => expect(window.location.pathname).toBe('/mur'), ESPERA);
    act(() => { lliuraEnllacEntrant('/pobles/la-torre'); });
    await waitFor(() => expect(window.location.pathname).toBe('/pobles/la-torre'), ESPERA);
    act(() => { lliuraEnllacEntrant('/mercat/7?vista=fotos'); });
    await waitFor(() => expect(`${window.location.pathname}${window.location.search}`).toBe('/mercat/7?vista=fotos'), ESPERA);
    expect(empeny.mock.calls.map(([, , desti]) => desti)).toEqual(expect.arrayContaining(['/pobles/la-torre', '/mercat/7?vista=fotos']));
  });
  // Sense closca (desmuntada), l'enllaç queda pendent i l'URL no es mou.
  window.history.replaceState(null, '', '/mur');
  expect(lliuraEnllacEntrant('/notes/x')).toBe(true);
  expect(window.location.pathname).toBe('/mur');
}, 20000);
