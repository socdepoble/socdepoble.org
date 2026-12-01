/**
 * v1.2.30 · P0 de la captura del Mestre (02-12-2026, 00:09) · Google indexa /media, l'adreça de la galeria al lloc
 * anterior, i l'app hi pintava «Ací no hi ha res». Firebase hi respon amb un 301 (firebaseHosting.test.js); dins de
 * l'app (natiu, connector WordPress, navegació interna) la ruta del Router fa el mateix: /media porta a /multimedia
 * amb replace, conservant la consulta, sense cap component nou. Es prova amb l'app de veres (PedraSecaEmbed), com
 * App.fediversity.test.jsx: només muntant App es veu que cap ruta d'abans no se la queda.
 */
import { afterEach, expect, test, vi } from 'vitest';
import { cleanup, render, waitFor } from '@testing-library/react';
import PedraSecaEmbed from '../PedraSecaEmbed';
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
  window.history.replaceState(null, '', '/');
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
});

/* Cada espera caduca abans que la prova: si falla, falla amb la seua asserció. */
const ESPERA = { timeout: 8000 };

/* Backend fals sense sessió ni xarxa, com muntaSenseSessio d'App.descarregues.test.jsx. */
async function muntaSenseSessio(ruta, cos, { pages = [] } = {}) {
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
    loadCoreContent: async () => ({ towns: [], pages, agents: [] }),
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

test('/media porta a /multimedia amb replace, i la galeria es pinta', async () => {
  const empeny = vi.spyOn(window.history, 'pushState');
  await muntaSenseSessio('/media', async () => {
    await waitFor(() => expect(window.location.pathname).toBe('/multimedia'), ESPERA);
    // replace: l'adreça vella no queda a l'historial (enrere no torna a /media).
    expect(empeny.mock.calls.filter(([, , url]) => String(url).startsWith('/multimedia'))).toEqual([]);
    await waitFor(() => expect(document.querySelector('header.page-title h1')).not.toBeNull(), ESPERA);
    expect(document.body.textContent).not.toMatch(/Ací no hi ha res/);
  });
});

test('/media/qualsevol-cosa no és l\'àlies: el 301 i la ruta són exactes', async () => {
  await muntaSenseSessio('/media/x', async () => {
    await waitFor(() => expect(getSessionState().estat).toBe('fora'), ESPERA);
    expect(window.location.pathname).toBe('/media/x');
  });
});
