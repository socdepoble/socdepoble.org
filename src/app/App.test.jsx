import { afterEach, expect, test, vi } from 'vitest';
import '../../tests/helpers/diccionaris.js';
import { render, screen, waitFor, cleanup, fireEvent, within, act } from '@testing-library/react';
import PedraSecaEmbed from '../PedraSecaEmbed';
import { CONTRACTE_NUCLI } from '../data/contracte.js';
import { getBackendImplementation, setBackendImplementation } from '../data/backendPort.js';
import { getSessionState, sincronitza } from '../data/sessionService.js';
import { copyConsola, paginaConsola } from '../sections/consola/consolaPagines.js';
import { createTranslator } from '../config/i18n';
import {
  CLAU_FRANJA_TANCADA, desaFranjaTancada, etiquetesDeLaFranja, franjaTancadaPer, textDelNode
} from '../components/universal/MarcaAmfitrio.jsx';
import { STORAGE_PREFIX } from '../config/storage.js';
import {
  CLAU_ENLLAC_OBERT, ESTAT_ENLLAC, EVENT_ADRECA_DE_RECUPERACIO, anunciaEnllacDeRecuperacio, avisaEnllacDAccesInservible,
  estatEnllacDeRecuperacio, marcaRecuperacioPendent, ofereixAdrecaDeRecuperacio, oblidaRecuperacioPendent, prenAdrecaDArribada,
  recuperacioPendentPer
} from '../data/recuperacioPendent.js';
import { MemoryRouter } from './contexts/RouterContext.jsx';
import EspecimenShell from '../sections/disseny/cataleg/detalls/EspecimenShell.jsx';

vi.mock('../host.js', () => ({ quanLlest: async () => undefined }));
vi.mock('../sections/notes/GlobalSaveManager.js', async importOriginal => ({
  ...await importOriginal(),
  getDraftsForScope: async () => ({})
}));

/* T7 (261001) · La X de la franja es recorda a sessionStorage: cada prova
   comença sense. Les proves són fora de L2 (tractor-persistencia). */
const CLAU_DESADA = STORAGE_PREFIX + CLAU_FRANJA_TANCADA;

afterEach(() => {
  cleanup();
  window.history.replaceState(null, '', '/');
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
  window.sessionStorage.removeItem(CLAU_DESADA);
  delete window.navigator.onLine;
  /* R · la marca de recuperació pendent viu a localStorage: cap prova l'hereta. */
  oblidaRecuperacioPendent();
});

test('arranca el shell real i carrega els providers sense activar ErrorBoundary', async () => {
  vi.stubGlobal('ResizeObserver', class {
    observe() {}
    unobserve() {}
    disconnect() {}
  });
  vi.stubGlobal('matchMedia', vi.fn(query => ({
    matches: false, media: query, onchange: null,
    addListener: vi.fn(), removeListener: vi.fn(),
    addEventListener: vi.fn(), removeEventListener: vi.fn(),
    dispatchEvent: vi.fn()
  })));
  const peticioExterna = vi.fn(() => { throw new Error('Xarxa inesperada al smoke test'); });
  vi.stubGlobal('fetch', peticioExterna);
  const inesperat = vi.fn(name => { throw new Error('Mètode inesperat: ' + name); });
  const errors = vi.spyOn(console, 'error');
  const anterior = { ...getBackendImplementation() };
  const backend = {
    ...Object.fromEntries(CONTRACTE_NUCLI.map(name => [name, (...args) => inesperat(name, ...args)])),
    getCurrentUser: () => ({ id: '123' }),
    getRuntimeDataMode: () => 'local',
    getBackendConfigurat: () => true,
    getDefaultUserId: () => '123',
    recullTornadaOAuth: async () => null,
    loadCoreContent: vi.fn(async () => ({ towns: [], pages: [], agents: [] })),
    loadMur: vi.fn(async () => ({ feedPosts: [], events: [], marketItems: [] })),
    loadNotes: vi.fn(async () => ({ notes: [], noteFolders: [] })),
    loadMultimedia: vi.fn(async () => ({ mediaItems: [], mediaTimelineGroups: [] })),
    loadFils: vi.fn(async () => []),
    /* Amb sessió, la identitat carrega les organitzacions on la persona mana
       (IdentitatContext): és una lectura esperada, no una crida inesperada. */
    listMyOrganizations: vi.fn(async () => []),
    /* Ordre del Mestre, 13-10-2026 (pla 261013_1405, front A) · I la fila de
       profiles de la persona, per a pintar-la a la barra negra: també esperada. */
    getProfile: vi.fn(async () => null)
  };
  setBackendImplementation(backend);
  try {
    render(<PedraSecaEmbed config={{ routerType: 'memory' }} />);
    await waitFor(() => {
      expect(backend.loadCoreContent).toHaveBeenCalled();
      expect(backend.loadNotes).toHaveBeenCalled();
      expect(backend.loadMur).toHaveBeenCalled();
      expect(backend.loadMultimedia).toHaveBeenCalled();
      expect(backend.loadFils).toHaveBeenCalled();
      expect(backend.listMyOrganizations).toHaveBeenCalled();
      expect(backend.getProfile).toHaveBeenCalled();
      expect(screen.getByRole('main')).toBeTruthy();
    });
    /* La ruta lazy real encara ha de resoldre després dels providers. El
       límit de Testing Library (1 s) no és un pressupost de transformació de
       Vite en fred; manté el botó i totes les guàrdies de xarxa/error exigits. */
    await screen.findByRole('button', { name: 'Nova conversa' }, { timeout: 8000 });
    expect(screen.queryByText("No s'ha pogut carregar Sóc de Poble")).toBeNull();
    expect(screen.queryByText('Hi ha hagut un problema')).toBeNull();
    expect(inesperat).not.toHaveBeenCalled();
    expect(peticioExterna).not.toHaveBeenCalled();
    expect(errors).not.toHaveBeenCalled();
    /* Onada 11 (261010; prompt 261010_1730, tasca 2) · Llei del Píxel: sense
       estil desat (este loadCoreContent no torna `personalitzacio`),
       EstilDelPoble no afig cap <style> ni cap full al document. */
    expect(document.querySelector('style[data-sdp-estil]')).toBeNull();
    expect(document.adoptedStyleSheets?.length ?? 0).toBe(0);
  } finally {
    cleanup();
    // Si hi havia backend, el restaurem; el cas inicial buit queda aïllat per Vitest.
    if (Object.keys(anterior).length) setBackendImplementation(anterior);
  }
}, 10000);

/* ── T43 (ordre del Mestre, 260928) · Identitat activa a la barra negra ──
   Shell real amb sessió: el botó diu amb qui actues, el calaix és germà del
   header (no n'hereta el crom), sense estils en línia, i triar una entitat
   canvia el botó a les SEUES inicials amb l'anell d'entitat. */
test('T43 · la barra negra diu amb qui actues i el calaix d’identitats viu fora del header', async () => {
  vi.stubGlobal('ResizeObserver', class {
    observe() {}
    unobserve() {}
    disconnect() {}
  });
  vi.stubGlobal('matchMedia', vi.fn(query => ({
    matches: false, media: query, onchange: null,
    addListener: vi.fn(), removeListener: vi.fn(),
    addEventListener: vi.fn(), removeEventListener: vi.fn(),
    dispatchEvent: vi.fn()
  })));
  vi.stubGlobal('fetch', vi.fn(() => { throw new Error('Xarxa inesperada'); }));
  const anterior = { ...getBackendImplementation() };
  const usuari = { id: 'u-t43', user_metadata: { full_name: 'Pepa Soler' } };
  setBackendImplementation({
    ...Object.fromEntries(CONTRACTE_NUCLI.map(name => [name, async () => null])),
    getCurrentUser: () => usuari,
    getRuntimeDataMode: () => 'local',
    getBackendConfigurat: () => true,
    getDefaultUserId: () => usuari.id,
    recullTornadaOAuth: async () => null,
    loadCoreContent: async () => ({ towns: [], pages: [], agents: [] }),
    loadMur: async () => ({ feedPosts: [], events: [], marketItems: [] }),
    loadNotes: async () => ({ notes: [], noteFolders: [] }),
    loadMultimedia: async () => ({ mediaItems: [], mediaTimelineGroups: [] }),
    loadFils: async () => [],
    listMyOrganizations: async () => [{ id: 'o-forn', name: 'Forn de la Torre', role: 'owner', slug: 'forn', kind: 'company', logo_url: null }]
  });
  try {
    render(<PedraSecaEmbed config={{ routerType: 'memory' }} />);
    // La identitat viu al header: mantenim rol/nom accessibles sense recórrer tot el catàleg.
    const header = await waitFor(() => {
      const trobat = document.querySelector('header.bar-black');
      expect(trobat).not.toBeNull();
      return trobat;
    });
    const boto = await within(header).findByRole('button', { name: 'Identitat activa: Pepa Soler. Canviar identitat, idioma o eixir' });
    expect(boto.closest('header.bar-black')).not.toBeNull();
    expect(boto.hasAttribute('style')).toBe(false);
    fireEvent.click(boto);
    const dialeg = await screen.findByRole('dialog', { name: 'Amb qui actues?' });
    expect(dialeg.closest('header.bar-black')).toBeNull();
    expect(dialeg.querySelectorAll('[style]')).toHaveLength(0);
    const forn = await within(dialeg).findByRole('button', { name: /Forn de la Torre/ });
    expect(within(dialeg).getByRole('button', { name: /Pepa Soler/ }).getAttribute('aria-current')).toBe('true');
    fireEvent.click(forn);
    const entitat = await within(header).findByRole('button', { name: 'Identitat activa: Forn de la Torre (organització). Canviar identitat, idioma o eixir' });
    expect(entitat.classList.contains('sdp-top-bar-avatar--entitat')).toBe(true);
    expect(entitat.querySelector('.sdp-avatar').textContent).toBe('FD');
    /* Deixa la preferència com estava: es torna a actuar com a persona. */
    fireEvent.click(entitat);
    fireEvent.click(within(await screen.findByRole('dialog', { name: 'Amb qui actues?' })).getByRole('button', { name: /Pepa Soler/ }));
    await within(header).findByRole('button', { name: 'Identitat activa: Pepa Soler. Canviar identitat, idioma o eixir' });
  } finally {
    cleanup();
    if (Object.keys(anterior).length) setBackendImplementation(anterior);
  }
});

/* ── Acta 261004_1027 §3 (ordre del Mestre, beta testers) ────────────────
   Shell real amb sessió i sense cap organització: a la barra negra, en lloc
   del Foraster, l'avatar de la persona, gran (Avatar lg) i redó, que porta
   al perfil propi. Sense sessió, el Foraster de sempre («Entrar»). */
test('acta 261004_1027 · amb sessió, l’avatar gran de la barra negra porta a /el-meu-perfil', async () => {
  vi.stubGlobal('ResizeObserver', class {
    observe() {}
    unobserve() {}
    disconnect() {}
  });
  vi.stubGlobal('matchMedia', vi.fn(query => ({
    matches: false, media: query, onchange: null,
    addListener: vi.fn(), removeListener: vi.fn(),
    addEventListener: vi.fn(), removeEventListener: vi.fn(),
    dispatchEvent: vi.fn()
  })));
  vi.stubGlobal('fetch', vi.fn(() => { throw new Error('Xarxa inesperada'); }));
  const anterior = { ...getBackendImplementation() };
  const usuari = { id: 'u-beta', user_metadata: { full_name: 'Pepa Soler', avatar_url: 'https://lh3.googleusercontent.com/a/pepa.png' } };
  setBackendImplementation({
    ...Object.fromEntries(CONTRACTE_NUCLI.map(name => [name, async () => null])),
    getCurrentUser: () => usuari,
    getRuntimeDataMode: () => 'local',
    getBackendConfigurat: () => true,
    getDefaultUserId: () => usuari.id,
    recullTornadaOAuth: async () => null,
    loadCoreContent: async () => ({ towns: [], pages: [], agents: [] }),
    loadMur: async () => ({ feedPosts: [], events: [], marketItems: [] }),
    loadNotes: async () => ({ notes: [], noteFolders: [] }),
    loadMultimedia: async () => ({ mediaItems: [], mediaTimelineGroups: [] }),
    loadFils: async () => [],
    listMyOrganizations: async () => []
  });
  window.history.replaceState(null, '', '/mur');
  try {
    render(<PedraSecaEmbed config={{ routerType: 'browser' }} />);
    const boto = await screen.findByRole('button', { name: 'El teu perfil: Pepa Soler' });
    const header = boto.closest('header.bar-black');
    expect(header).not.toBeNull();
    /* El Foraster ja no hi és: el botó d'entrar de la barra és l'avatar. */
    expect(within(header).queryByRole('button', { name: 'Entrar' })).toBeNull();
    expect(boto.className).toBe('sdp-top-bar-avatar');
    expect(boto.hasAttribute('aria-haspopup')).toBe(false);
    expect(boto.querySelector('.sdp-avatar.sdp-avatar--lg')).not.toBeNull();
    const img = await waitFor(() => {
      const trobada = boto.querySelector('img');
      expect(trobada).not.toBeNull();
      return trobada;
    });
    expect(img.getAttribute('referrerpolicy')).toBe('no-referrer');
    expect(header.querySelectorAll('[style]')).toHaveLength(0);
    fireEvent.click(boto);
    await waitFor(() => expect(window.location.pathname).toBe('/el-meu-perfil'));
  } finally {
    cleanup();
    if (Object.keys(anterior).length) setBackendImplementation(anterior);
  }
});

/* ── Front A (ordre del Mestre, 13-10-2026; pla 261013_1405) · Avatar ──────
   Shell real amb una sessió d'entrada amb contrasenya: sense metadades, només
   el correu. Abans la barra negra pintava la inicial del correu i cap foto;
   ara pinta el nom i la foto de la fila de profiles, que IdentitatContext
   llig pel port neutral (getProfile). El control: sense fila, o amb la de
   reserva de l'adaptador, la reserva de sempre. El DOM del botó és el de
   l'acta 261004_1027 (Llei del Píxel): només en canvia el contingut. */
const FOTO_FRONT_A = 'https://lh3.googleusercontent.com/a/pepa.png';
const SENSE_METADADES = Object.freeze({ id: 'u-front-a', email: 'pepa@poble.test', user_metadata: Object.freeze({}) });

async function muntaSenseMetadades(getProfile, cos) {
  vi.stubGlobal('ResizeObserver', class {
    observe() {}
    unobserve() {}
    disconnect() {}
  });
  vi.stubGlobal('matchMedia', vi.fn(query => ({
    matches: false, media: query, onchange: null,
    addListener: vi.fn(), removeListener: vi.fn(),
    addEventListener: vi.fn(), removeEventListener: vi.fn(),
    dispatchEvent: vi.fn()
  })));
  vi.stubGlobal('fetch', vi.fn(() => { throw new Error('Xarxa inesperada'); }));
  const anterior = { ...getBackendImplementation() };
  setBackendImplementation({
    ...Object.fromEntries(CONTRACTE_NUCLI.map(name => [name, async () => null])),
    getCurrentUser: () => SENSE_METADADES,
    getRuntimeDataMode: () => 'local',
    getBackendConfigurat: () => true,
    getDefaultUserId: () => SENSE_METADADES.id,
    recullTornadaOAuth: async () => null,
    loadCoreContent: async () => ({ towns: [], pages: [], agents: [] }),
    loadMur: async () => ({ feedPosts: [], events: [], marketItems: [] }),
    loadNotes: async () => ({ notes: [], noteFolders: [] }),
    loadMultimedia: async () => ({ mediaItems: [], mediaTimelineGroups: [] }),
    loadFils: async () => [],
    listMyOrganizations: async () => [],
    getProfile
  });
  /* L'estat de sessionService és de mòdul: se sincronitza abans de muntar (muntaAmbSessio). */
  sincronitza();
  window.history.replaceState(null, '', '/mur');
  try {
    render(<PedraSecaEmbed config={{ routerType: 'browser' }} />);
    await cos();
  } finally {
    cleanup();
    if (Object.keys(anterior).length) setBackendImplementation(anterior);
  }
}

test('Front A (pla 261013_1405) · sense metadades, la barra negra pinta el nom i la foto de profiles', async () => {
  const getProfile = vi.fn(async () => ({
    id: SENSE_METADADES.id, full_name: 'Pepa Soler', avatar_url: FOTO_FRONT_A, town_name: 'La Torre de les Maçanes'
  }));
  await muntaSenseMetadades(getProfile, async () => {
    const boto = await screen.findByRole('button', { name: 'El teu perfil: Pepa Soler' });
    expect(getProfile).toHaveBeenCalled();
    const header = boto.closest('header.bar-black');
    expect(header).not.toBeNull();
    expect(boto.className).toBe('sdp-top-bar-avatar');
    expect(boto.querySelector('.sdp-avatar.sdp-avatar--lg')).not.toBeNull();
    const img = await waitFor(() => {
      const trobada = boto.querySelector('img');
      expect(trobada).not.toBeNull();
      return trobada;
    });
    expect(img.getAttribute('src')).toBe(FOTO_FRONT_A);
    expect(img.getAttribute('referrerpolicy')).toBe('no-referrer');
    /* Ni la inicial del correu ni el correu enlloc de la barra. */
    expect(boto.querySelector('.sdp-avatar > span[aria-hidden="true"]')).toBeNull();
    expect(header.textContent).not.toContain('pepa@poble.test');
    expect(boto.getAttribute('title')).toBe('El teu perfil: Pepa Soler');
    expect(header.querySelectorAll('[style]')).toHaveLength(0);
  });
});

test.each([
  ['sense fila (null)', null],
  ['amb la fila de reserva de l’adaptador', { reserva: true, id: 'u-front-a', full_name: '', avatar_url: '', visibility: 'private', town_name: '' }]
])('Front A (pla 261013_1405) · control: %s, la reserva de sempre (el correu i la seua inicial, cap foto)', async (_cas, fila) => {
  const getProfile = vi.fn(async () => fila);
  await muntaSenseMetadades(getProfile, async () => {
    const boto = await screen.findByRole('button', { name: 'El teu perfil: pepa@poble.test' });
    await waitFor(() => expect(getProfile).toHaveBeenCalled());
    await act(async () => { await new Promise((r) => setTimeout(r, 0)); });
    expect(boto.isConnected).toBe(true);
    expect(boto.getAttribute('aria-label')).toBe('El teu perfil: pepa@poble.test');
    expect(boto.querySelector('img')).toBeNull();
    expect(boto.querySelector('.sdp-avatar > span[aria-hidden="true"]').textContent).toBe('P');
  });
});

/* ── Rutes amb barrera, sense sessió ─────────────────────────────────────
   Router de navegador sobre la URL de jsdom: RequireAuth porta a
   /registre?tornar=… amb replaceState i es llig a window.location. */

/* `backendExtra` (T4) · substituïx mètodes del backend fals, per a espiar-ne un. */
async function muntaSenseSessio(ruta, cos, config = { routerType: 'browser' }, backendExtra = {}, observer = class {
    observe() {}
    unobserve() {}
    disconnect() {}
  }) {
  vi.stubGlobal('ResizeObserver', observer ?? undefined);
  vi.stubGlobal('matchMedia', vi.fn(query => ({
    matches: false, media: query, onchange: null,
    addListener: vi.fn(), removeListener: vi.fn(),
    addEventListener: vi.fn(), removeEventListener: vi.fn(),
    dispatchEvent: vi.fn()
  })));
  // Fora del middleware de dev, /__iaia/* és 404: la Consola ho diu «no disponible».
  vi.stubGlobal('fetch', vi.fn(async url => {
    if (String(url).startsWith('/__iaia/')) return { status: 404, ok: false, statusText: 'Not Found' };
    throw new Error('Xarxa inesperada: ' + url);
  }));
  const anterior = { ...getBackendImplementation() };
  setBackendImplementation({
    ...Object.fromEntries(CONTRACTE_NUCLI.map(name => [name, async () => null])),
    getCurrentUser: () => null,
    getRuntimeDataMode: () => 'local',
    getBackendConfigurat: () => true,
    getDefaultUserId: () => null,
    recullTornadaOAuth: async () => null,
    loadCoreContent: async () => ({ towns: [], pages: [], agents: [] }),
    loadMur: async () => ({ feedPosts: [], events: [], marketItems: [] }),
    loadNotes: async () => ({ notes: [], noteFolders: [] }),
    loadMultimedia: async () => ({ mediaItems: [], mediaTimelineGroups: [] }),
    loadFils: async () => [],
    ...backendExtra
  });
  window.history.replaceState(null, '', ruta);
  try {
    render(<PedraSecaEmbed config={config} />);
    await waitFor(() => expect(getSessionState().estat).toBe('fora'));
    await cos();
  } finally {
    cleanup();
    if (Object.keys(anterior).length) setBackendImplementation(anterior);
  }
}

const tornar = () => new URLSearchParams(window.location.search).get('tornar');

test('R32.27 · anti Back-Button Hijacking: aterratge / → /xat sense cap pushState', async () => {
  const push = vi.spyOn(window.history, 'pushState');
  const replace = vi.spyOn(window.history, 'replaceState');
  await muntaSenseSessio('/', async () => {
    await waitFor(() => expect(window.location.pathname).toBe('/xat'));
    expect(push).not.toHaveBeenCalled();
    expect(replace.mock.calls.some(([, , url]) => url === '/xat')).toBe(true);
  });
});

/* Acta 261004_1027 §3 · Sense sessió, el Foraster de sempre a la barra negra:
   la icona de persona amb «Entrar», cap avatar. */
test('acta 261004_1027 · sense sessió, la barra negra porta el Foraster de sempre i cap avatar', async () => {
  await muntaSenseSessio('/mur', async () => {
    const header = await waitFor(() => {
      const trobat = document.querySelector('header.bar-black');
      expect(trobat).not.toBeNull();
      return trobat;
    });
    const entrar = await within(header).findByRole('button', { name: 'Entrar' });
    expect(entrar.className).toBe('icon sdp-top-bar-btn');
    expect(entrar.getAttribute('title')).toBe('Entrar');
    expect(entrar.querySelector('svg[aria-hidden="true"]')).not.toBeNull();
    expect(header.querySelector('.sdp-top-bar-avatar, .sdp-avatar')).toBeNull();
    expect(within(header).queryByRole('button', { name: /El teu perfil/ })).toBeNull();
  });
});

test('a vite serve el tauler de la Consola es pinta sense sessió i no porta a /registre', async () => {
  await muntaSenseSessio('/consola', async () => {
    // Import real de la Consola: el primer transform de Vite pot superar 1s.
    // Esperem el resultat accessible amb límit, sense substituir el lazy per un mock.
    expect(await screen.findByRole('heading', { name: copyConsola().title }, { timeout: 8000 })).toBeTruthy();
    expect(window.location.pathname).toBe('/consola');
    expect(screen.getByRole('navigation', { name: 'Pàgines de la Consola' })).toBeTruthy();
  });
}, 10000);

test('a vite serve una pàgina de la Consola (/consola/pols) es pinta sense sessió', async () => {
  await muntaSenseSessio('/consola/pols', async () => {
    expect(await screen.findByRole('heading', { name: paginaConsola('pols').title }, { timeout: 8000 })).toBeTruthy();
    expect(window.location.pathname).toBe('/consola/pols');
    // 404 de /__iaia/consola.json → la pàgina ho diu, no inventa dades.
    expect(await screen.findByText('Consola no disponible')).toBeTruthy();
    expect(screen.queryByText('Hi ha hagut un problema')).toBeNull();
  });
}, 10000);

/* Ordre del Mestre (30-10-2026, prompt 2208, T2.2) · Prova actualitzada a
   propòsit: /consola/* és de lectura pública també en un build. Sense sessió
   i amb DEV fals, la pàgina es pinta i no porta a /registre; fora de DEV no
   demana res a /__iaia/* i ho diu. Derogat: «en un build (DEV false)
   /consola/pols sense sessió continua portant a /registre». */
test('en un build (DEV false) /consola/pols sense sessió es pinta i no porta a /registre', async () => {
  vi.stubEnv('DEV', false);
  try {
    await muntaSenseSessio('/consola/pols', async () => {
      expect(await screen.findByRole('heading', { name: paginaConsola('pols').title }, { timeout: 8000 })).toBeTruthy();
      expect(window.location.pathname).toBe('/consola/pols');
      expect(await screen.findByText('Consola no disponible')).toBeTruthy();
      expect(screen.queryByText('Accés restringit')).toBeNull();
    });
  } finally {
    vi.unstubAllEnvs();
  }
}, 10000);

/* ── Lliscar per recarregar ──────────────────────────────────────────────
   Les regles del gest es proven a hooks/usePullToRefresh.test.js; ací només
   el cablejat al shell real: indicador accessible i contenidor intern. */
function toca(el, tipus, punts = []) {
  const ev = new Event(tipus, { bubbles: true, cancelable: true });
  Object.defineProperty(ev, 'touches', { value: punts.map(([x, y]) => ({ clientX: x, clientY: y })) });
  el.dispatchEvent(ev);
  return ev;
}

test('lliscar per recarregar: indicador accessible i cap gest amb un contenidor intern desplaçat', async () => {
  await muntaSenseSessio('/consola', async () => {
    const main = await screen.findByRole('main');
    const indicador = main.querySelector('.sdp-ptr-indicator');
    expect(indicador.getAttribute('role')).toBe('status');
    expect(indicador.getAttribute('aria-live')).toBe('polite');
    expect(indicador.hasAttribute('aria-hidden')).toBe(false);
    expect(indicador.dataset.estat).toBe('repos');
    expect(indicador.textContent).toBe('');

    const contingut = main.querySelector('.app-main__content');
    const objectiu = contingut.firstElementChild || contingut;

    // Contenidor intern a mitja llista: el dit que baixa vol pujar, no recarregar.
    Object.defineProperty(objectiu, 'scrollTop', { configurable: true, value: 1200 });
    toca(objectiu, 'touchstart', [[100, 100]]);
    expect(toca(objectiu, 'touchmove', [[100, 400]]).defaultPrevented).toBe(false);
    expect(indicador.dataset.estat).toBe('repos');
    toca(objectiu, 'touchend');

    // A dalt de tot s'arma; touchcancel el desfà sense recarregar.
    Object.defineProperty(objectiu, 'scrollTop', { configurable: true, value: 0 });
    toca(objectiu, 'touchstart', [[100, 100]]);
    toca(objectiu, 'touchmove', [[100, 160]]);
    expect(indicador.dataset.estat).toBe('estirant');
    expect(indicador.textContent).not.toBe('');
    toca(objectiu, 'touchcancel');
    expect(indicador.dataset.estat).toBe('repos');
    expect(contingut.style.transform).toBe('');
  });
});

/* ── Punt de tall de la barra lateral (ordre del Mestre, 260926) ─────────
   A 1024px la barra es veu com a columna fixa; a 1023px i menys és el calaix
   (Dialeg) de sempre. layout.css talla al mateix número; l'ample al contingut
   i el topall de 260px són CSS i es comproven al navegador, no a jsdom. */
test('a 1024px la barra lateral és columna fixa, fora del calaix', async () => {
  vi.stubGlobal('innerWidth', 1024);
  await muntaSenseSessio('/consola', async () => {
    const barra = await screen.findByRole('navigation', { name: 'Navegació principal' });
    expect(barra.closest('dialog')).toBeNull();
    expect(barra.classList.contains('app-sidebar--oberta')).toBe(true);
    expect(screen.getByRole('button', { name: 'Obrir o tancar menú Sóc de Poble' }).getAttribute('aria-expanded')).toBe('true');
  });
});

/* Prompt 261014_0400 (ordre del Mestre), front B · 'sidebar-closed' ve només
   del className de l'arrel, en el mateix commit que el plegat: cap efecte
   l'afig ni la lleva amb classList després del pintat (on una restauració
   desada arribaria tard i faria CLS). */
test('plegar i desplegar la barra lateral posa i lleva sidebar-closed des del render de l’arrel', async () => {
  vi.stubGlobal('innerWidth', 1440);
  await muntaSenseSessio('/consola', async () => {
    const barra = await screen.findByRole('navigation', { name: 'Navegació principal' });
    const arrel = barra.closest('.sdp-root');
    expect(arrel.classList.contains('sidebar-closed')).toBe(false);
    fireEvent.click(within(barra).getByRole('button', { name: 'Plegar barra lateral' }));
    expect(arrel.classList.contains('sidebar-closed')).toBe(true);
    expect(barra.classList.contains('app-sidebar--tancada')).toBe(true);
    fireEvent.click(within(barra).getByRole('button', { name: 'Desplegar barra lateral' }));
    expect(arrel.classList.contains('sidebar-closed')).toBe(false);
    expect(barra.classList.contains('app-sidebar--oberta')).toBe(true);
  });
  const { readFileSync } = await import('node:fs');
  const { resolve } = await import('node:path');
  const codi = readFileSync(resolve(process.cwd(), 'src/app/App.jsx'), 'utf8').replace(/\/\*[\s\S]*?\*\//g, '');
  expect(codi).not.toMatch(/classList\.(add|remove|toggle)\(\s*'sidebar-closed'/);
});

test('a 1023px la barra lateral continua dins del calaix compacte', async () => {
  vi.stubGlobal('innerWidth', 1023);
  await muntaSenseSessio('/consola', async () => {
    await screen.findByRole('main');
    const barra = document.getElementById('app-sidebar');
    expect(barra.closest('dialog.sdp-dialeg-sidebar')).not.toBeNull();
    expect(barra.classList.contains('app-sidebar--oberta')).toBe(false);
  });
});

/* ── Front 1a (pla 261013_1930) · Guarda de DOM de «Sistema» ─────────────
   El taronja de «Sistema» (layout.css, `nav.app-sidebar .nav-item--desplegable`
   a @layer components, ordre del Mestre del 13-10) penja d'este DOM: un
   <button> amb les dues classes, l'únic desplegable de la barra i mai un
   enllaç (els enllaços continuen blancs). Les icones no porten color propi:
   pinten amb currentColor i hereten el taronja. Si algú reanomena la classe
   o el convertix en NavLink, el CSS deixa de casar en silenci; ho diu ací.
   Des de /mur, que no és de «Sistema», el grup comença plegat. */
function comprovaSistema(barra) {
  const sistema = within(barra).getByRole('button', { name: 'Sistema' });
  expect(sistema.tagName).toBe('BUTTON');
  expect([...sistema.classList]).toEqual(['nav-item', 'nav-item--desplegable']);
  /* Tot el selector de layout.css: l'avantpassat també ha de ser nav.app-sidebar. */
  expect(sistema.closest('nav.app-sidebar')).toBe(barra);
  expect([...barra.querySelectorAll('.nav-item--desplegable')]).toEqual([sistema]);
  /* Cap enllaç, tampoc els del grup amagat, porta la classe ni l'embolcalla.
     Abans, que n'hi haja: sense enllaços el bucle seria cert per buit. */
  expect(barra.querySelector('a[href="/pobles"]')).not.toBeNull();
  expect(barra.querySelector('#app-sidebar-sistema a')).not.toBeNull();
  for (const enllac of barra.querySelectorAll('a, [role="link"]')) {
    expect(enllac.classList.contains('nav-item--desplegable')).toBe(false);
    expect(enllac.contains(sistema)).toBe(false);
  }
  expect(sistema.querySelector('a, [role="link"]')).toBeNull();
  /* La icona i el xebró, sense estil en línia i amb el traç de la lletra. */
  const icones = [...sistema.querySelectorAll('svg')];
  expect(icones).toHaveLength(2);
  for (const icona of icones) {
    expect(icona.hasAttribute('style')).toBe(false);
    expect(icona.getAttribute('stroke')).toBe('currentColor');
  }
  /* Un style= al mateix botó guanyaria la regla de @layer components. */
  expect(sistema.hasAttribute('style')).toBe(false);
  expect(sistema.querySelectorAll('[style]')).toHaveLength(0);
  /* aria-controls apunta al grup que existix, i el clic inverteix l'estat. */
  const grup = document.getElementById(sistema.getAttribute('aria-controls'));
  expect(grup).not.toBeNull();
  expect(barra.contains(grup)).toBe(true);
  expect(sistema.getAttribute('aria-expanded')).toBe('false');
  expect(grup.hidden).toBe(true);
  fireEvent.click(sistema);
  expect(sistema.getAttribute('aria-expanded')).toBe('true');
  expect(grup.hidden).toBe(false);
  expect(within(barra).getByRole('group', { name: 'Sistema' })).toBe(grup);
  fireEvent.click(sistema);
  expect(sistema.getAttribute('aria-expanded')).toBe('false');
  expect(grup.hidden).toBe(true);
}

test('Front 1a · a 1024px «Sistema» és el botó desplegable de la columna fixa, mai un enllaç, i el clic l’obri i el plega', async () => {
  vi.stubGlobal('innerWidth', 1024);
  await muntaSenseSessio('/mur', async () => {
    const barra = await screen.findByRole('navigation', { name: 'Navegació principal' });
    expect(barra.closest('dialog')).toBeNull();
    comprovaSistema(barra);
  });
});

/* v1.2.28 · C4 · IDEA-397 (ordre del Mestre, 261127_2113) · L'ordre per defecte del Mode Sóc de Poble: les 4
   principals (les de la barra mòbil), «Sistema» amb Bloc de notes, Calendari, Multimèdia, Dispositius, Disseny,
   Wiki de Poble, El projecte, Constitució, L'ànima de la IAIA i Full de ruta, sense cap filet, i «Legal i
   privacitat» al peu. IDEA-443 (Mestre, v1.2.28) · Cap entrada «Idioma» a la barra i el peu invertit: el número de
   versió damunt i «Legal i privacitat» l'última entrada de la llista. */
test('IDEA-397 + IDEA-443 · 4 principals, «Sistema» en l’ordre del Mestre sense filets, la versió damunt i Legal l’últim', async () => {
  vi.stubGlobal('innerWidth', 1024);
  await muntaSenseSessio('/mur', async () => {
    const barra = await screen.findByRole('navigation', { name: 'Navegació principal' });
    const seccions = within(barra).getByRole('group', { name: 'Seccions' });
    const sistema = document.getElementById('app-sidebar-sistema');
    const fills = [...seccions.children];
    const abansDeSistema = fills.slice(0, fills.indexOf(within(seccions).getByRole('button', { name: 'Sistema' })));
    expect(abansDeSistema.map((a) => a.getAttribute('href'))).toEqual(['/xat', '/mur', '/mercat', '/pobles']);
    expect([...sistema.querySelectorAll('a')].map((a) => a.getAttribute('href'))).toEqual([
      '/notes', '/calendari', '/mapa', '/multimedia', '/dispositius', '/disseny', '/wikidepoble'
    ]);
    expect(barra.querySelectorAll('hr.app-sidebar-divider')).toHaveLength(0);
    const legal = within(barra).getByRole('link', { name: 'Legal i privacitat' });
    expect(sistema.contains(legal)).toBe(false);
    expect(legal.classList.contains('nav-item--legal-peu')).toBe(true);
    const versio = within(barra).getByTestId('barra-versio-peu');
    expect(versio.nextElementSibling).toBe(legal);
    /* v1.2.29 · IDEA-397 (resposta del Mestre, 29-11-2026) · El peu fix ja no és dins de la llista que fa scroll: és
       el seu germà, l'últim fill de .app-sidebar-nav, i «Legal i privacitat» en tanca la barra. La llista acaba en
       el grup «Sistema». */
    const peu = within(barra).getByTestId('barra-peu-fix');
    expect(seccions.contains(versio)).toBe(false);
    expect(peu.previousElementSibling).toBe(seccions);
    expect(peu.parentElement.lastElementChild).toBe(peu);
    expect([...peu.children]).toEqual([versio, legal]);
    expect(seccions.lastElementChild).toBe(sistema);
    expect(barra.querySelector('a[href="/traduccions"]')).toBeNull();
    expect(within(barra).queryByRole('link', { name: 'Idioma' })).toBeNull();
    const mobil = screen.getByRole('navigation', { name: 'Navegació mòbil' });
    expect([...mobil.querySelectorAll('a')].map((a) => a.getAttribute('href')).filter((h) => ['/xat', '/mur', '/mercat', '/pobles', '/notes'].includes(h)))
      .toEqual(['/xat', '/mur', '/mercat', '/pobles']);
  });
});

test('Front 1a · a 1023px «Sistema» és el mateix botó dins del calaix obert', async () => {
  vi.stubGlobal('innerWidth', 1023);
  await muntaSenseSessio('/mur', async () => {
    await screen.findByRole('main');
    const barra = document.getElementById('app-sidebar');
    const calaix = barra.closest('dialog.sdp-dialeg-sidebar');
    expect(calaix).not.toBeNull();
    /* El calaix s'obri com ho fa la persona: el logotip de la barra negra. */
    fireEvent.click(within(document.querySelector('header.bar-black')).getByRole('button', { name: 'Obrir menú' }));
    await waitFor(() => expect(calaix.open).toBe(true));
    comprovaSistema(barra);
  });
});

/* /realitat ja no porta guarda de sessió: el Selector de Realitat es va
   desbloquejar el 260927 (informe de vistes 0050) i s'obri sense registre. */
test.each(['/admin', '/el-meu-perfil'])('%s continua portant a /registre sense sessió també a vite serve', async ruta => {
  await muntaSenseSessio(ruta, async () => {
    await waitFor(() => expect(window.location.pathname).toBe('/registre'));
    expect(tornar()).toBe(ruta);
  });
});

/* ── T61 (decisió del Mestre, 260928) · Cap fals actiu a les barres ───────
   El perfil propi és un espai de la identitat activa (s'hi arriba des de la
   barra negra), no una filla de Pobles: a /el-meu-perfil no s'encén cap
   entrada, ni a la barra lateral ni a la mòbil. Les filles legítimes de T27
   continuen encenent el seu pare. A 1024px la barra lateral és columna fixa i
   la mòbil sempre és al DOM: totes dues es poden llegir alhora. */

/* Què diu «estic ací» dins d'una barra: href dels enllaços, nom dels botons. */
const actius = nav => [...nav.querySelectorAll('[aria-current], .active')]
  .map(el => el.getAttribute('href') ?? el.getAttribute('aria-label'));

async function barres() {
  const principal = await screen.findByRole('navigation', { name: 'Navegació principal' });
  const mobil = screen.getByRole('navigation', { name: 'Navegació mòbil' });
  /* Sense Pobles pintat, «cap actiu» seria cert per buit. */
  for (const nav of [principal, mobil]) expect(nav.querySelector('a[href="/pobles"]')).not.toBeNull();
  return [principal, mobil];
}

/* Shell real amb sessió i router de navegador. La sessió se sincronitza abans
   de muntar: l'estat de sessionService és de mòdul i una prova anterior el pot
   haver deixat en 'fora', i RequireAuth portaria a /registre abans d'hora. */
async function muntaAmbSessio(ruta, cos) {
  vi.stubGlobal('ResizeObserver', class {
    observe() {}
    unobserve() {}
    disconnect() {}
  });
  vi.stubGlobal('matchMedia', vi.fn(query => ({
    matches: false, media: query, onchange: null,
    addListener: vi.fn(), removeListener: vi.fn(),
    addEventListener: vi.fn(), removeEventListener: vi.fn(),
    dispatchEvent: vi.fn()
  })));
  vi.stubGlobal('fetch', vi.fn(() => { throw new Error('Xarxa inesperada'); }));
  const anterior = { ...getBackendImplementation() };
  const usuari = { id: 'u-t61', user_metadata: { full_name: 'Pepa Soler' } };
  setBackendImplementation({
    ...Object.fromEntries(CONTRACTE_NUCLI.map(name => [name, async () => null])),
    getCurrentUser: () => usuari,
    getRuntimeDataMode: () => 'local',
    getBackendConfigurat: () => true,
    getDefaultUserId: () => usuari.id,
    recullTornadaOAuth: async () => null,
    loadCoreContent: async () => ({ towns: [], pages: [], agents: [] }),
    loadMur: async () => ({ feedPosts: [], events: [], marketItems: [] }),
    loadNotes: async () => ({ notes: [], noteFolders: [] }),
    loadMultimedia: async () => ({ mediaItems: [], mediaTimelineGroups: [] }),
    loadFils: async () => [],
    listMyOrganizations: async () => [{ id: 'o-1', name: 'Forn de la Torre', role: 'owner', slug: 'forn', kind: 'company', logo_url: null }]
  });
  sincronitza();
  window.history.replaceState(null, '', ruta);
  try {
    render(<PedraSecaEmbed config={{ routerType: 'browser' }} />);
    await waitFor(() => expect(getSessionState().estat).toBe('dins'));
    await cos();
  } finally {
    cleanup();
    if (Object.keys(anterior).length) setBackendImplementation(anterior);
  }
}

test.each([
  ['/esdeveniments?vista=mes&mes=2026-01#agenda', '/calendari?vista=mes&mes=2026-01#agenda'],
  /* v1.2.28 · C4 · IDEA-412 · /agenda i /events (adreces antigues dels actes) porten a /calendari. */
  ['/agenda?vista=mes&mes=2026-01#agenda', '/calendari?vista=mes&mes=2026-01#agenda'],
  ['/events', '/calendari'],
  ['/panell?origen=prova%20local#utilitats', '/control?origen=prova+local#utilitats'],
  ['/app/avisador?origen=app#preferencies', '/page/avisador?origen=app#preferencies']
])('R21.6 · public alias %s preserves query and fragment', async (origin, expected) => {
  await muntaAmbSessio(origin, async () => {
    await waitFor(() => expect(window.location.pathname + window.location.search + window.location.hash).toBe(expected));
  });
});

test.each(['/el-meu-perfil', '/el-meu-perfil?organitzacio=o-1'])('T61 · a %s no s’encén cap entrada de la barra lateral ni de la mòbil', async ruta => {
  vi.stubGlobal('innerWidth', 1024);
  await muntaAmbSessio(ruta, async () => {
    const [principal, mobil] = await barres();
    /* La guarda ha deixat passar: és el perfil propi, no /registre.
       PerfilShell és un chunk lazy(): amb la suite sencera la càrrega passa
       del segon per defecte de waitFor (1.068-1.345 ms mesurats el 260929). */
    await waitFor(() => expect(document.querySelector('.sdp-gestor-pagina')).not.toBeNull(), { timeout: 3000 });
    expect(window.location.pathname + window.location.search).toBe(ruta);
    for (const nav of [principal, mobil]) {
      const pobles = nav.querySelector('a[href="/pobles"]');
      expect(pobles.hasAttribute('aria-current')).toBe(false);
      expect(pobles.classList.contains('active')).toBe(false);
      expect(actius(nav)).toEqual([]);
    }
  });
});

test.each([
  ['/pobles', '/pobles'],
  ['/poblacio', '/pobles'],
  ['/control-xat', '/xat']
])('T61 · no-regressió: %s encén %s i només eixa entrada a totes dues barres', async (ruta, entrada) => {
  vi.stubGlobal('innerWidth', 1024);
  await muntaSenseSessio(ruta, async () => {
    const navs = await barres();
    expect(window.location.pathname).toBe(ruta);
    for (const nav of navs) {
      const enllac = nav.querySelector(`a[href="${entrada}"]`);
      expect(enllac.getAttribute('aria-current')).toBe('page');
      expect(enllac.classList.contains('active')).toBe(true);
      expect(actius(nav)).toEqual([entrada]);
    }
  });
});

/* Onada 3B · Les vistes del rail del Xat (?vista=) són /xat: les barres
   continuen encenent només «Xat», i és el rail del Xat qui marca la vista. */
test('3B · /xat?vista=comunitats encén només /xat a les barres i el rail del Xat marca «Comunitats»', async () => {
  vi.stubGlobal('innerWidth', 1024);
  await muntaSenseSessio('/xat?vista=comunitats', async () => {
    const navs = await barres();
    expect(window.location.pathname).toBe('/xat');
    expect(window.location.search).toBe('?vista=comunitats');
    for (const nav of navs) expect(actius(nav)).toEqual(['/xat']);
    /* Gauntlet 261016 (Bloc 3.6) · La mostra sense sessió porta sempre una
       comunitat: la vista ja no és buida. IDEA-323.1 (v1.2.22, ordre del
       Mestre del 261122) · Sense amfitrió, la de Sóc de Poble i cap poble
       («Gent de la Torre» ja no hi és per defecte). S'actualitza a posta. */
    await waitFor(() => expect(document.getElementById('app-grid-list')?.textContent).toContain('Sóc de Poble'));
    expect(document.getElementById('app-grid-list').textContent).not.toContain('Gent de la Torre');
    expect(document.getElementById('app-grid-list').textContent).not.toContain('Encara no formes part de cap comunitat');
    const columna = document.getElementById('app-grid-list');
    expect(columna.querySelector('aside[aria-label="Comunitats"]')).not.toBeNull();
    expect(columna.querySelector('input[name="xatSearch"]')).toBeNull();
    const marcades = [...document.getElementById('app-grid-sidebar').querySelectorAll('[aria-current="page"]')];
    expect(marcades.map((el) => el.getAttribute('aria-label') ?? el.textContent)).toEqual(['Comunitats']);
  });
});

test('T61 · no-regressió: a /control l’únic actiu és el botó CONTROL de la barra lateral', async () => {
  vi.stubGlobal('innerWidth', 1024);
  await muntaSenseSessio('/control', async () => {
    const [principal, mobil] = await barres();
    expect(window.location.pathname).toBe('/control');
    expect(within(principal).getByRole('button', { name: 'Panell de control' }).getAttribute('aria-current')).toBe('page');
    expect(actius(principal)).toEqual(['Panell de control']);
    expect(actius(mobil)).toEqual([]);
  });
});

/* ── T3 (ordre del Mestre, 260930; esmena del 261006) · Barra inferior mòbil ──
   Ordre explícit (ja no ix de tallar SECTIONS). Telefonades n'ha eixit per
   decisió del Mestre (261006, «Sí, fora de la barra»): l'avís de D17 viu a
   la vista Telefonades del rail del Xat (/xat?vista=telefonades), no a la
   barra. Onada 5 (ordre del Mestre, 261008): Xat, Mur, el botó central
   «Panell de Control», Mercat i Pobles, el mateix ordre que les quatre
   primeres de la barra lateral, que conserva el seu. */
const AVIS_D17 = 'Aquest és un projecte lliure CC. Aquesta funció està prevista per a quan puguem mantenir-la econòmicament.';
const casellaMobil = (el) => el.getAttribute('href') ?? el.getAttribute('aria-label') ?? el.textContent;

test('T3 · la barra mòbil porta Xat, Mur, Panell de Control, Mercat i Pobles, en eixe ordre, i res més', async () => {
  vi.stubGlobal('innerWidth', 1024);
  await muntaSenseSessio('/mur', async () => {
    const [principal, mobil] = await barres();
    expect([...mobil.children].map(casellaMobil)).toEqual(['/xat', '/mur', 'Panell de Control', '/mercat', '/pobles']);
    expect([...mobil.children].map((el) => el.getAttribute('aria-label') ?? el.textContent))
      .toEqual(['Xat', 'Mur', 'Panell de Control', 'Mercat', 'Pobles']);
    expect([...mobil.children].map((el) => el.tagName)).toEqual(['A', 'A', 'BUTTON', 'A', 'A']);
    /* La barra mòbil és germana directa del <main> i l'últim node de la
       closca: cap embolcall ni cap node buit al voltant (MobileNav). */
    expect(mobil.previousSibling).toBe(document.getElementById('main-content'));
    expect(mobil.nextSibling).toBeNull();
    /* La barra lateral no canvia: continua amb l'ordre de SECTIONS. */
    expect([...principal.querySelectorAll('a.nav-item')].slice(0, 4).map((a) => a.getAttribute('href')))
      .toEqual(['/xat', '/mur', '/mercat', '/pobles']);
    /* Onada 5 · Coherència: els enllaços de la barra mòbil són, en el mateix
       ordre, les quatre primeres de la lateral. v1.2.29 · IDEA-397 · Ja no són
       dues llistes: la barra mòbil es deriva de la lateral (app/barraMobil.js),
       i esta línia comprova la derivació sobre la closca muntada. */
    expect([...mobil.querySelectorAll('a.nav-item')].map((a) => a.getAttribute('href')))
      .toEqual([...principal.querySelectorAll('a.nav-item')].slice(0, 4).map((a) => a.getAttribute('href')));
    /* Telefonades no és cap ruta, ni a la barra mòbil ni a la lateral. */
    for (const nav of [principal, mobil]) expect(nav.querySelector('a[href*="telefonades"]')).toBeNull();
    expect(actius(mobil)).toEqual(['/mur']);
  });
});

test('T3 · el botó central es diu «Panell de Control», no té text visible ni estat actiu, i porta a /control', async () => {
  vi.stubGlobal('innerWidth', 1024);
  await muntaSenseSessio('/mur', async () => {
    const [, mobil] = await barres();
    const central = within(mobil).getByRole('button', { name: 'Panell de Control' });
    expect(central.classList.contains('mobile-nav__cta')).toBe(true);
    expect(central.textContent).toBe('');
    expect(central.hasAttribute('aria-current')).toBe(false);
    fireEvent.click(central);
    await waitFor(() => expect(window.location.pathname).toBe('/control'));
    /* Garantia de T61: a /control la barra mòbil no encén res. */
    expect(central.hasAttribute('aria-current')).toBe(false);
    expect(actius(mobil)).toEqual([]);
  });
});

test('T3 · Telefonades no és a la barra mòbil; l’avís de D17 s’obri des del rail del Xat, sense xarxa, i les barres només encenen Xat', async () => {
  vi.stubGlobal('innerWidth', 1024);
  await muntaSenseSessio('/mur', async () => {
    const [principal, mobil] = await barres();
    /* Decisió del Mestre (261006): ni botó ni rètol Telefonades a la barra
       mòbil, ni el diàleg de D17 que obria. L'únic botó és el central. */
    expect(within(mobil).getAllByRole('button').map((b) => b.getAttribute('aria-label'))).toEqual(['Panell de Control']);
    expect(within(mobil).queryByRole('button', { name: 'Telefonades' })).toBeNull();
    expect(within(mobil).queryByText('Telefonades')).toBeNull();
    expect(mobil.querySelector('[aria-haspopup]')).toBeNull();
    expect(screen.queryByRole('dialog', { name: 'Telefonades' })).toBeNull();
    expect(screen.queryByText(AVIS_D17)).toBeNull();
    const peticions = globalThis.fetch.mock.calls.length;

    /* L'avís de D17 continua accessible: Xat (barra mòbil) → Menú (obri el
       rail del Xat, que fora d'«ample» és un panell tancat) → Telefonades. */
    fireEvent.click(within(mobil).getByRole('link', { name: 'Xat' }));
    await waitFor(() => expect(window.location.pathname).toBe('/xat'));
    const obriRail = await waitFor(() => {
      const trobat = document.getElementById('app-grid-list')?.querySelector('.sdp-xat-obri-rail');
      expect(trobat).toBeTruthy();
      return trobat;
    });
    expect(obriRail.getAttribute('aria-controls')).toBe('app-grid-sidebar');
    fireEvent.click(obriRail);
    const rail = document.getElementById('app-grid-sidebar');
    await waitFor(() => expect(rail.getAttribute('data-obert')).toBe('true'));
    fireEvent.click(within(rail).getByRole('button', { name: 'Telefonades' }));
    await waitFor(() => expect(window.location.pathname + window.location.search).toBe('/xat?vista=telefonades'));
    const columna = await screen.findByRole('complementary', { name: 'Telefonades' });
    const targeta = within(columna).getByRole('region', { name: 'En construcció' });
    expect(targeta.querySelector('.sdp-xat-construccio__avis').textContent).toBe(AVIS_D17);
    expect([...rail.querySelectorAll('[aria-current="page"]')].map((el) => el.getAttribute('aria-label') ?? el.textContent))
      .toEqual(['Telefonades']);
    /* És una vista del Xat, no una ruta pròpia: les dues barres encenen només Xat. */
    for (const nav of [principal, mobil]) expect(actius(nav)).toEqual(['/xat']);
    expect(screen.queryByRole('dialog', { name: 'Telefonades' })).toBeNull();
    expect(globalThis.fetch.mock.calls.length).toBe(peticions);
  });
});

/* ── T4 (ordre del Mestre, 260930) · Àlies d'entrada ─────────────────────
   /login, /accedir i /entrar obrin /registre en mode Entrar; /crear-compte,
   en mode Crear. La consulta rebuda es conserva, però el ?tornar només passa
   si és intern i no torna a l'entrada (tornadaSegura). */
const consulta = () => Object.fromEntries(new URLSearchParams(window.location.search));

test.each([
  ['/login?tornar=%2Fmur', { mode: 'entrar', tornar: '/mur' }],
  ['/accedir?tornar=%2Fmercat', { mode: 'entrar', tornar: '/mercat' }],
  ['/entrar?tornar=%2Fpobles', { mode: 'entrar', tornar: '/pobles' }],
  ['/entrar', { mode: 'entrar' }],
  ['/crear-compte', { mode: 'crear' }],
  ['/crear-compte?tornar=%2Fxat%3Fvista%3Dcomunitats', { mode: 'crear', tornar: '/xat?vista=comunitats' }],
  /* Encàrrec 261018_1220 (Tasca 2) · /registra, sense mode propi: passa el rebut. */
  ['/registra', {}],
  ['/registra?mode=entrar&tornar=%2Fmur', { mode: 'entrar', tornar: '/mur' }]
])('T4 · %s porta a /registre amb el mode de l’àlies i el tornar intern', async (ruta, esperat) => {
  await muntaSenseSessio(ruta, async () => {
    await waitFor(() => expect(window.location.pathname).toBe('/registre'));
    expect(consulta()).toEqual(esperat);
  });
});

test.each([
  '/login?tornar=%2F%2Fdolent.example',
  '/login?tornar=https%3A%2F%2Fdolent.example%2Fmur',
  '/login?tornar=%2Fregistre%3Fmode%3Dcrear',
  '/login?tornar=%2Fmur%5Cx'
])('T4 · %s descarta un tornar extern, amb barra inversa o que torna a l’entrada', async (ruta) => {
  await muntaSenseSessio(ruta, async () => {
    await waitFor(() => expect(window.location.pathname).toBe('/registre'));
    expect(consulta()).toEqual({ mode: 'entrar' });
  });
});

/* Correcció de la revisió (260930) · Totes les portes porten a Entrar, i ni
   Onboarding ni UniversalPage registren SEO propi: el títol de la pestanya és
   la reserva de RouteSEO, que no ha de dir «Crear compte» sobre el formulari
   d'Entrar. manageDocumentHead fa que el títol s'escriga de veres. */
test.each(['/login', '/crear-compte'])('T4 · a %s la pestanya diu «Entrar o crear compte», mai només un dels dos modes', async (ruta) => {
  await muntaSenseSessio(ruta, async () => {
    await waitFor(() => expect(window.location.pathname).toBe('/registre'));
    await waitFor(() => expect(document.title).toBe('Entrar o crear compte | Sóc de Poble'));
  }, { routerType: 'browser', manageDocumentHead: true });
});

test('T4 · el mode de l’àlies mana sobre un ?mode rebut i la resta de la consulta es conserva', async () => {
  await muntaSenseSessio('/crear-compte?mode=entrar&tornar=%2Fmur&origen=cartell', async () => {
    await waitFor(() => expect(window.location.pathname).toBe('/registre'));
    expect(consulta()).toEqual({ mode: 'crear', tornar: '/mur', origen: 'cartell' });
  });
});

/* Onada 5 (ordre del Mestre, 261008) · Àlies «chat» → «xat», amb el patró
   de /ia → /iaia: un enllaç copiat amb la paraula anglesa aterra al Xat i
   conserva la consulta. Abans /chat era NotFound i /chat/<fil>, «Element no
   trobat». El fil es torna a codificar: una barra dins de l'identificador
   no talla la ruta en dos. */
test.each([
  ['/chat', '/xat', {}],
  ['/chat?vista=comunitats', '/xat', { vista: 'comunitats' }],
  ['/chat/abc', '/xat/abc', {}],
  ['/chat/fil%2F1?vista=comunitats', '/xat/fil%2F1', { vista: 'comunitats' }]
])('Onada 5 · l’àlies %s porta a %s i conserva la consulta', async (ruta, desti, esperat) => {
  await muntaSenseSessio(ruta, async () => {
    await waitFor(() => expect(window.location.pathname).toBe(desti));
    expect(consulta()).toEqual(esperat);
  });
});

/* T4 · La tornada d'OAuth només es recull en mode remot. En llavor o local
   l'adaptador la rebutja sempre i, en un build, cada càrrega pintava el toast
   «L’entrada real…». El cas remot és el control: sense ell, «no es crida»
   podria ser cert per buit. */
test.each([
  ['seed', 0],
  ['local', 0],
  ['remote', 1]
])('T4 · amb dataMode %s, recullTornadaOAuth es crida %i vegades', async (dataMode, vegades) => {
  vi.stubGlobal('innerWidth', 1024);
  const recull = vi.fn(async () => null);
  await muntaSenseSessio('/mur', async () => {
    await barres();
    expect(recull).toHaveBeenCalledTimes(vegades);
    expect(screen.queryByText(/L’entrada real/)).toBeNull();
  }, { routerType: 'browser', dataMode }, { recullTornadaOAuth: recull });
});

/* Ordre del Mestre (261002) · Google per redirecció: una tornada d'OAuth que
   porta sessió aterra al propi perfil encara que el relé no torne a /registre
   (router en memòria dins d'una pàgina amfitriona, o un sdp_path que
   callback.html rebutja i porta a l'arrel). La sessió arriba com en
   oauthRelay.bescanvia: primer l'avís sdp:auth-change, després la promesa. */
test('261002 · una tornada d’OAuth amb sessió aterra a /el-meu-perfil des de qualsevol ruta', async () => {
  vi.stubGlobal('innerWidth', 1024);
  let usuari = null;
  let resol = null;
  const recull = vi.fn(() => new Promise((r) => { resol = r; }));
  await muntaSenseSessio('/mur', async () => {
    await barres();
    expect(recull).toHaveBeenCalledTimes(1);
    expect(window.location.pathname).toBe('/mur');
    usuari = { id: 'u-261002', user_metadata: { full_name: 'Pepa Soler' } };
    await act(async () => {
      window.dispatchEvent(new CustomEvent('sdp:auth-change', { detail: { user: usuari } }));
      resol({ access_token: 'sintetic', user: usuari });
    });
    await waitFor(() => expect(window.location.pathname).toBe('/el-meu-perfil'));
    expect(window.location.search).toBe('');
  }, { routerType: 'browser', dataMode: 'remote' },
  { recullTornadaOAuth: recull, getCurrentUser: () => usuari, listMyOrganizations: async () => [] });
});

/* Petició del Mestre (261012_2148) i GES-07 (auditoria de Codex 261012_2022) ·
   La tornada de Google per redirecció decidix com l'entrada
   (aterratgeDespresDEntrar): la porta de la Gestoria porta ?tornar al Tauler i
   urlDeTornada el conserva. La closca i l'entrada ja no discrepen. */
const tornadaOAuthAmbSessio = async (ruta, desti) => {
  vi.stubGlobal('innerWidth', 1024);
  let usuari = null;
  let resol = null;
  const recull = vi.fn(() => new Promise((r) => { resol = r; }));
  await muntaSenseSessio(ruta, async () => {
    await barres();
    expect(recull).toHaveBeenCalledTimes(1);
    usuari = { id: 'u-261012', user_metadata: { full_name: 'Pepa Soler' } };
    await act(async () => {
      window.dispatchEvent(new CustomEvent('sdp:auth-change', { detail: { user: usuari } }));
      resol({ access_token: 'sintetic', user: usuari });
    });
    await waitFor(() => expect(window.location.pathname).toBe(desti));
  }, { routerType: 'browser', dataMode: 'remote' },
  { recullTornadaOAuth: recull, getCurrentUser: () => usuari, listMyOrganizations: async () => [] });
};

test('261012 · una tornada d’OAuth amb sessió des de la porta de la Gestoria aterra al Tauler', async () => {
  await tornadaOAuthAmbSessio('/registre?mode=entrar&tornar=%2Fapp%2Fgestoria%2Ftauler', '/app/gestoria/tauler');
});

test('261012 · la decisió és de la closca: amb el ?tornar al Tauler també hi aterra fora de /registre', async () => {
  await tornadaOAuthAmbSessio('/mur?tornar=%2Fapp%2Fgestoria%2Ftauler', '/app/gestoria/tauler');
});

test('261012 · una tornada d’OAuth amb el ?tornar d’una altra app continua aterrant al perfil', async () => {
  await tornadaOAuthAmbSessio('/registre?mode=entrar&tornar=%2Fapp%2Fbar%2Fcarta', '/el-meu-perfil');
});

/* P0-ANDROID-PUSH (v1.2.16) · B8b (doctrina del Foraster, ordre del Mestre 261121; prompt 0216, T2.4) ·
   La tornada de Google per redirecció a /registre torna a la fitxa de lectura d'on venia la persona
   (OnboardingSection decidix amb aterratgeAmbLectura; la closca no hi navega darrere). Fora de la
   llista tancada, al perfil com sempre. */
test('B8b · una tornada d’OAuth amb sessió des d’un enllaç de lectura hi torna', async () => {
  await tornadaOAuthAmbSessio('/registre?mode=entrar&tornar=%2Fevents%2Faplec-2023', '/events/aplec-2023');
});

test('B8b · una tornada d’OAuth amb sessió des del calendari continua aterrant al perfil', async () => {
  await tornadaOAuthAmbSessio('/registre?mode=entrar&tornar=%2Fcalendari%3Fmes%3D2026-11', '/el-meu-perfil');
});

/* v1.2.29 · Costura final (R3, Mestre 261130_1257) · La persona guanya: si navega mentre la
   tornada d'OAuth es resol, la closca no l'arrabassa al perfil (abans, el replace substituïa
   l'entrada on havia anat). El toast d'entrada es diu igual. Les tornades sense cursa (261002,
   261012, B8b) aterren com sempre; també la que arriba a l'arrel i la closca redirigix (/ → /xat):
   eixa redirecció no és de la persona. */
test('R3 · una tornada d’OAuth lenta no arrabassa la persona de la pàgina on ja ha anat', async () => {
  vi.stubGlobal('innerWidth', 1024);
  let usuari = null;
  let resol = null;
  const recull = vi.fn(() => new Promise((r) => { resol = r; }));
  await muntaSenseSessio('/mur', async () => {
    const [principal] = await barres();
    expect(recull).toHaveBeenCalledTimes(1);
    await act(async () => { fireEvent.click(principal.querySelector('a[href="/pobles"]')); });
    await waitFor(() => expect(window.location.pathname).toBe('/pobles'));
    usuari = { id: 'u-r3', user_metadata: { full_name: 'Pepa Soler' } };
    await act(async () => {
      window.dispatchEvent(new CustomEvent('sdp:auth-change', { detail: { user: usuari } }));
      resol({ access_token: 'sintetic', user: usuari });
    });
    await screen.findByText('Sessió iniciada.');
    await act(async () => { await new Promise((r) => setTimeout(r, 20)); });
    expect(window.location.pathname).toBe('/pobles');
  }, { routerType: 'browser', dataMode: 'remote' },
  { recullTornadaOAuth: recull, getCurrentUser: () => usuari, listMyOrganizations: async () => [] });
});

test('R3 · control: una tornada d’OAuth a l’arrel (/ → /xat, redirecció de la closca) continua aterrant a /el-meu-perfil', async () => {
  await tornadaOAuthAmbSessio('/', '/el-meu-perfil');
});

/* v1.2.29 · Costura final (R3, G1-NAV-03, Mestre 261130_1257) · Un REPLACE que només canvia la
   consulta no és per força de la persona: el Mur reescriu tot sol un filtre vell (IDEA-414,
   ?filtre=sdp → ?filtre=socdepoble, replace). Si comptara com un pas seu, la tornada no aterraria. */
test('R3 · control: la reescriptura automàtica de la consulta (IDEA-414) durant la tornada no és un pas de la persona', async () => {
  vi.stubGlobal('innerWidth', 1024);
  let usuari = null;
  let resol = null;
  const recull = vi.fn(() => new Promise((r) => { resol = r; }));
  await muntaSenseSessio('/mur?filtre=sdp', async () => {
    await barres();
    expect(recull).toHaveBeenCalledTimes(1);
    await waitFor(() => expect(window.location.pathname + window.location.search).toBe('/mur?filtre=socdepoble'));
    usuari = { id: 'u-r3-414', user_metadata: { full_name: 'Pepa Soler' } };
    await act(async () => {
      window.dispatchEvent(new CustomEvent('sdp:auth-change', { detail: { user: usuari } }));
      resol({ access_token: 'sintetic', user: usuari });
    });
    await waitFor(() => expect(window.location.pathname).toBe('/el-meu-perfil'));
  }, { routerType: 'browser', dataMode: 'remote' },
  { recullTornadaOAuth: recull, getCurrentUser: () => usuari, listMyOrganizations: async () => [] });
});

test('261002 · una tornada d’OAuth sense sessió no mou la ruta', async () => {
  vi.stubGlobal('innerWidth', 1024);
  const recull = vi.fn(async () => null);
  await muntaSenseSessio('/mur', async () => {
    await barres();
    expect(recull).toHaveBeenCalledTimes(1);
    await act(async () => { await Promise.resolve(); });
    expect(window.location.pathname).toBe('/mur');
  }, { routerType: 'browser', dataMode: 'remote' }, { recullTornadaOAuth: recull });
});

/* R (Onada 3, 261003) · La tornada d'un enllaç de recuperació de contrasenya
   (`recuperacio: true`, contracte.js) aterra a l'entrada, on la secció demana
   la contrasenya nova; ni el perfil ni el toast de benvinguda. Amb el port
   real i la capacitat al backend fals.
   R2 (decisió del Mestre, 261003) · Arriba SENSE sessió: l'enllaç espera
   «Desa» (data/recuperacioPendent.js). Este backend fals no l'anuncia: ho fa
   App.jsx en rebre `recuperacio: true`. «Desa» (definixContrasenyaNova) és qui
   obri la sessió. */
const TITOL_NOVA = 'Definix la contrasenya nova';
const TITOL_PERDUT = 'Torna a obrir l’enllaç del correu';
const NOVA = 'contrasenya-nova-llarga';
const ambRecuperacio = (usuariDe, extra = {}) => ({
  getCurrentUser: () => usuariDe(), listMyOrganizations: async () => [],
  demanaRecuperacioContrasenya: async () => ({ enviat: true }), definixContrasenyaNova: async () => true,
  ...extra
});
const omplIDesa = async () => {
  fireEvent.change(screen.getByLabelText('Contrasenya nova'), { target: { name: 'password', value: NOVA } });
  fireEvent.change(screen.getByLabelText('Confirmar contrasenya nova'), { target: { name: 'confirmPassword', value: NOVA } });
  await act(async () => { fireEvent.click(screen.getByRole('button', { name: 'Desa la contrasenya nova' })); });
};

test('R2 · una tornada de recuperació arriba sense sessió: /registre amb la pantalla genèrica, cap compte ni perfil', async () => {
  vi.stubGlobal('innerWidth', 1024);
  let resol = null;
  const recull = vi.fn(() => new Promise((r) => { resol = r; }));
  await muntaSenseSessio('/mur', async () => {
    await barres();
    expect(recull).toHaveBeenCalledTimes(1);
    await act(async () => { resol({ recuperacio: true }); });
    await waitFor(() => expect(window.location.pathname).toBe('/registre'));
    expect(estatEnllacDeRecuperacio()).toBe(ESTAT_ENLLAC.PENDENT);
    expect(await screen.findByRole('heading', { name: TITOL_NOVA })).toBeTruthy();
    expect(screen.queryByText(/Compte:/)).toBeNull();
    expect(getSessionState().estat).toBe('fora');
    expect(screen.queryByText('Benvingut de nou!')).toBeNull();
  }, { routerType: 'browser', dataMode: 'remote' },
  { recullTornadaOAuth: recull, ...ambRecuperacio(() => null) });
});

/* Onada R17 · AH-R17-11 / P0-88 (Sofía Bornay, Android) · L'enllaç del correu
   que el pont natiu oferix després d'arrencar (compartit amb l'App o obert per
   Android): la closca torna a recollir la tornada i porta a la pantalla de la
   contrasenya nova. Un avís sense cap adreça oferida no crida res. */
test('AH-R17-11 · l’enllaç de recuperació que oferix el pont natiu porta a «Definix la contrasenya nova»', async () => {
  vi.stubGlobal('innerWidth', 1024);
  const recull = vi.fn(async () => null);
  try {
    await muntaSenseSessio('/mur', async () => {
      await barres();
      expect(recull).toHaveBeenCalledTimes(1);
      await act(async () => { window.dispatchEvent(new CustomEvent(EVENT_ADRECA_DE_RECUPERACIO)); });
      expect(recull).toHaveBeenCalledTimes(1);
      // L'adaptador de veres pren l'adreça (prenAdrecaDArribada) i torna `recuperacio: true`.
      recull.mockImplementationOnce(async () => (prenAdrecaDArribada() ? { recuperacio: true } : null));
      await act(async () => { ofereixAdrecaDeRecuperacio(`https://socdepoble.org/registre#token_hash=${'a'.repeat(56)}&type=recovery`); });
      expect(recull).toHaveBeenCalledTimes(2);
      await waitFor(() => expect(window.location.pathname).toBe('/registre'));
      expect(estatEnllacDeRecuperacio()).toBe(ESTAT_ENLLAC.PENDENT);
      expect(await screen.findByRole('heading', { name: TITOL_NOVA })).toBeTruthy();
      expect(getSessionState().estat).toBe('fora');
    }, { routerType: 'browser', dataMode: 'remote' },
    { recullTornadaOAuth: recull, ...ambRecuperacio(() => null) });
  } finally {
    prenAdrecaDArribada();
  }
});

/* AH-R17-11 · Gauntlet R17 · Una credencial d'accés que el pont natiu no pot
   usar (d'un origen que no és nostre) no obri el Xat: ho diu i porta a
   l'entrada, on hi ha «Has oblidat la contrasenya?». */
test('AH-R17-11 · una credencial d’accés inservible ho diu i porta a l’entrada, sense tornar a recollir res', async () => {
  vi.stubGlobal('innerWidth', 1024);
  const recull = vi.fn(async () => null);
  await muntaSenseSessio('/mur', async () => {
    await barres();
    await act(async () => { avisaEnllacDAccesInservible(); });
    await waitFor(() => expect(window.location.pathname).toBe('/registre'));
    expect(await screen.findByText(/enllaç d’accés: no es pot enviar al xat/)).toBeTruthy();
    expect(recull).toHaveBeenCalledTimes(1);
  }, { routerType: 'browser', dataMode: 'remote' },
  { recullTornadaOAuth: recull, ...ambRecuperacio(() => null) });
});

/* P0-63 / IDEA-194 (ordre del Mestre, 261108) · El cas de la verificadora:
   l'enllaç del correu cau a «/» (la Site URL) en un Chrome on JA hi ha la
   sessió de Google. «/» redirigix a /xat en el primer pintat; la sessió arriba;
   l'adaptador recull el token (de l'adreça d'arribada: supabase/
   auth.arribadaRecuperacio.test.js) i torna `recuperacio: true`. La closca porta
   a /registre i la pantalla genèrica passa davant de la sessió: ni el perfil
   ni el Xat, i «Desa» definix la contrasenya nova. */
test('P0-63 · enllaç a «/» amb la sessió de Google activa: /registre amb «Definix la contrasenya nova», ni Xat ni perfil, i «Desa» la definix', async () => {
  vi.stubGlobal('innerWidth', 1024);
  let usuari = null;
  let resol = null;
  const recull = vi.fn(() => new Promise((r) => { resol = r; }));
  const desa = vi.fn(async () => true);
  await muntaSenseSessio('/', async () => {
    await barres();
    expect(window.location.pathname).toBe('/xat');
    expect(recull).toHaveBeenCalledTimes(1);
    usuari = { id: 'u-p063-google', email: 'ana@poble.test' };
    await act(async () => { window.dispatchEvent(new CustomEvent('sdp:auth-change', { detail: { user: usuari } })); });
    await waitFor(() => expect(getSessionState().estat).toBe('dins'));
    await act(async () => { resol({ recuperacio: true }); });
    await waitFor(() => expect(window.location.pathname).toBe('/registre'));
    expect(estatEnllacDeRecuperacio()).toBe(ESTAT_ENLLAC.PENDENT);
    expect(await screen.findByRole('heading', { name: TITOL_NOVA })).toBeTruthy();
    expect(screen.queryByText(/Compte:/)).toBeNull();
    await act(async () => { await new Promise((r) => setTimeout(r, 0)); });
    expect(window.location.pathname).toBe('/registre');
    await omplIDesa();
    expect(desa).toHaveBeenCalledWith(NOVA, expect.objectContaining({ dataMode: 'remote' }));
    await waitFor(() => expect(window.location.pathname).toBe('/el-meu-perfil'));
  }, { routerType: 'browser', dataMode: 'remote' },
  { recullTornadaOAuth: recull, ...ambRecuperacio(() => usuari, { definixContrasenyaNova: desa }) });
});

/* R2 · Sense sessió, la guarda també porta qualsevol ruta a la pantalla; «Desa»
   (el port verifica i definix) obri la sessió, oblida l'enllaç i l'entrada és
   la normal, al perfil, sense tornar enrere. */
test('R2 · amb l’enllaç pendent, navegar a /mur torna a la pantalla; «Desa» obri la sessió i porta al perfil, i s’hi queda', async () => {
  vi.stubGlobal('innerWidth', 1024);
  let usuari = null;
  const desa = vi.fn(async () => {
    usuari = { id: 'u-r2-desa', email: 'ana@poble.test' };
    window.dispatchEvent(new CustomEvent('sdp:auth-change', { detail: { user: usuari } }));
    return true;
  });
  await muntaSenseSessio('/registre?mode=entrar', async () => {
    const [principal] = await barres();
    await act(async () => { anunciaEnllacDeRecuperacio(); });
    expect(await screen.findByRole('heading', { name: TITOL_NOVA })).toBeTruthy();

    await act(async () => { fireEvent.click(principal.querySelector('a[href="/mur"]')); });
    await waitFor(() => expect(window.location.pathname).toBe('/registre'));
    expect(await screen.findByRole('heading', { name: TITOL_NOVA })).toBeTruthy();
    expect(getSessionState().estat).toBe('fora');

    await omplIDesa();
    expect(desa).toHaveBeenCalledWith(NOVA, expect.objectContaining({ dataMode: 'remote' }));
    await waitFor(() => expect(window.location.pathname).toBe('/el-meu-perfil'));
    expect(estatEnllacDeRecuperacio()).toBeNull();
    await act(async () => { await new Promise((r) => setTimeout(r, 0)); });
    expect(window.location.pathname).toBe('/el-meu-perfil');
  }, { routerType: 'browser', dataMode: 'remote' },
  { ...ambRecuperacio(() => usuari, { definixContrasenyaNova: desa }) });
});

/* R2 · Incrustació (router en memòria): una recàrrega perd la memòria del
   document, i amb ella el token, però no la marca de la pestanya. La pantalla
   diu que cal tornar a obrir l'enllaç, i la URL de l'amfitrió no es toca. */
test('R2 · MEMÒRIA: després de recarregar sense el token, la pantalla demana tornar a obrir l’enllaç sense tocar la URL de l’amfitrió', async () => {
  vi.stubGlobal('innerWidth', 1024);
  window.sessionStorage.setItem(STORAGE_PREFIX + CLAU_ENLLAC_OBERT, '{"v":1}');
  await muntaSenseSessio('/pagina-de-lamfitrio', async () => {
    await screen.findByRole('main');
    expect(estatEnllacDeRecuperacio()).toBe(ESTAT_ENLLAC.PERDUT);
    expect(await screen.findByRole('heading', { name: TITOL_PERDUT })).toBeTruthy();
    expect(screen.queryByLabelText('Contrasenya nova')).toBeNull();
    expect(window.location.pathname).toBe('/pagina-de-lamfitrio');
  }, { routerType: 'memory', dataMode: 'remote' }, ambRecuperacio(() => null));
});

/* Compatibilitat (correcció de la revisió de R) · Un backend que torna una
   sessió amb l'enllaç (el contracte d'abans de R2): la sessió és completa i,
   fins que es definix la contrasenya nova, cap altra ruta. Una navegació des de
   la barra lateral torna a l'entrada; desar la contrasenya nova esborra la marca
   i l'entrada és la normal, al perfil, sense tornar enrere. */
test('R · compatibilitat: una tornada amb sessió es marca i aterra a /registre amb el compte, no al perfil', async () => {
  vi.stubGlobal('innerWidth', 1024);
  let usuari = null;
  let resol = null;
  const recull = vi.fn(() => new Promise((r) => { resol = r; }));
  await muntaSenseSessio('/mur', async () => {
    await barres();
    expect(recull).toHaveBeenCalledTimes(1);
    usuari = { id: 'u-r261003', email: 'ana@poble.test', user_metadata: { full_name: 'Ana Puig' } };
    await act(async () => {
      window.dispatchEvent(new CustomEvent('sdp:auth-change', { detail: { user: usuari } }));
      resol({ access_token: 'sintetic', user: usuari, recuperacio: true });
    });
    await waitFor(() => expect(window.location.pathname).toBe('/registre'));
    expect(recuperacioPendentPer('u-r261003')).toBe(true);
    expect(estatEnllacDeRecuperacio()).toBeNull();
    expect(await screen.findByRole('heading', { name: TITOL_NOVA })).toBeTruthy();
    expect(screen.getByText('ana@poble.test')).toBeTruthy();
    expect(window.location.pathname).toBe('/registre');
    expect(screen.queryByText('Benvingut de nou!')).toBeNull();
  }, { routerType: 'browser', dataMode: 'remote' },
  { recullTornadaOAuth: recull, ...ambRecuperacio(() => usuari) });
});

test('R · compatibilitat: amb una sessió marcada, navegar a /mur torna a la pantalla nova; desar-la porta al perfil i s’hi queda', async () => {
  vi.stubGlobal('innerWidth', 1024);
  let usuari = null;
  const desa = vi.fn(async () => true);
  await muntaSenseSessio('/registre?mode=entrar', async () => {
    const [principal] = await barres();
    usuari = { id: 'u-r-guarda', email: 'ana@poble.test' };
    await act(async () => {
      marcaRecuperacioPendent(usuari.id);
      window.dispatchEvent(new CustomEvent('sdp:auth-change', { detail: { user: usuari } }));
    });
    expect(await screen.findByRole('heading', { name: TITOL_NOVA })).toBeTruthy();

    await act(async () => { fireEvent.click(principal.querySelector('a[href="/mur"]')); });
    await waitFor(() => expect(window.location.pathname).toBe('/registre'));
    expect(await screen.findByRole('heading', { name: TITOL_NOVA })).toBeTruthy();

    fireEvent.change(screen.getByLabelText('Contrasenya nova'), { target: { name: 'password', value: 'contrasenya-nova-llarga' } });
    fireEvent.change(screen.getByLabelText('Confirmar contrasenya nova'), { target: { name: 'confirmPassword', value: 'contrasenya-nova-llarga' } });
    await act(async () => { fireEvent.click(screen.getByRole('button', { name: 'Desa la contrasenya nova' })); });
    expect(desa).toHaveBeenCalledWith('contrasenya-nova-llarga', expect.objectContaining({ dataMode: 'remote' }));
    await waitFor(() => expect(window.location.pathname).toBe('/el-meu-perfil'));
    expect(recuperacioPendentPer('u-r-guarda')).toBe(false);
    await act(async () => { await new Promise((r) => setTimeout(r, 0)); });
    expect(window.location.pathname).toBe('/el-meu-perfil');
  }, { routerType: 'browser', dataMode: 'remote' },
  { ...ambRecuperacio(() => usuari, { definixContrasenyaNova: desa }) });
});

/* Correcció de la revisió · El cas de l'app independent: l'enllaç torna a la
   mateixa pàgina on s'ha demanat el correu, /registre?mode=entrar, amb
   OnboardingSection ja muntada. L'adaptador posa la marca ABANS d'avisar de la
   sessió (com auth.js): la secció no salta mai al perfil, ni un moment. */
test('R · app independent: la tornada a /registre?mode=entrar mostra la pantalla nova sense passar mai pel perfil', async () => {
  vi.stubGlobal('innerWidth', 1024);
  let usuari = null;
  let resol = null;
  const recull = vi.fn(() => new Promise((r) => { resol = r; }));
  await muntaSenseSessio('/registre?mode=entrar', async () => {
    await barres();
    expect(recull).toHaveBeenCalledTimes(1);
    const camins = [];
    const apunta = (_estat, _titol, url) => { camins.push(String(url ?? '')); };
    const original = { push: window.history.pushState, replace: window.history.replaceState };
    vi.spyOn(window.history, 'pushState').mockImplementation(function (...args) { apunta(...args); return original.push.apply(this, args); });
    vi.spyOn(window.history, 'replaceState').mockImplementation(function (...args) { apunta(...args); return original.replace.apply(this, args); });
    usuari = { id: 'u-r-independent', email: 'ana@poble.test' };
    await act(async () => {
      marcaRecuperacioPendent(usuari.id);
      window.dispatchEvent(new CustomEvent('sdp:auth-change', { detail: { user: usuari } }));
      resol({ access_token: 'sintetic', user: usuari, recuperacio: true });
    });
    expect(await screen.findByRole('heading', { name: TITOL_NOVA })).toBeTruthy();
    expect(window.location.pathname).toBe('/registre');
    expect(camins.some((cami) => cami.includes('/el-meu-perfil'))).toBe(false);
  }, { routerType: 'browser', dataMode: 'remote' },
  { recullTornadaOAuth: recull, ...ambRecuperacio(() => usuari) });
});

/* Correcció de la revisió · Incrustació (router en memòria): una recàrrega
   perd l'estat del router, però no la marca. La sessió restaurada torna a la
   pantalla nova, i la URL de l'amfitrió no es toca. */
test('R · MEMÒRIA: després de recarregar, la sessió restaurada torna a la pantalla nova sense tocar la URL de l’amfitrió', async () => {
  vi.stubGlobal('innerWidth', 1024);
  let usuari = null;
  await muntaSenseSessio('/pagina-de-lamfitrio', async () => {
    await screen.findByRole('main');
    usuari = { id: 'u-r-memoria', email: 'ana@poble.test' };
    await act(async () => {
      marcaRecuperacioPendent(usuari.id);
      window.dispatchEvent(new CustomEvent('sdp:auth-change', { detail: { user: usuari } }));
    });
    expect(await screen.findByRole('heading', { name: TITOL_NOVA })).toBeTruthy();
    expect(window.location.pathname).toBe('/pagina-de-lamfitrio');
  }, { routerType: 'memory', dataMode: 'remote' }, ambRecuperacio(() => usuari));
});

test('R · sense la marca, una sessió restaurada no passa per la pantalla nova', async () => {
  vi.stubGlobal('innerWidth', 1024);
  let usuari = null;
  await muntaSenseSessio('/mur', async () => {
    await barres();
    usuari = { id: 'u-r-sense-marca', email: 'ana@poble.test' };
    await act(async () => {
      window.dispatchEvent(new CustomEvent('sdp:auth-change', { detail: { user: usuari } }));
    });
    await act(async () => { await new Promise((r) => setTimeout(r, 0)); });
    expect(window.location.pathname).toBe('/mur');
    expect(screen.queryByRole('heading', { name: TITOL_NOVA })).toBeNull();
  }, { routerType: 'browser', dataMode: 'remote' }, ambRecuperacio(() => usuari));
});

test('R · un enllaç de recuperació que ja no val: la frase en un toast i a l’entrada, on se’n demana un altre', async () => {
  vi.stubGlobal('innerWidth', 1024);
  const frase = 'L’enllaç per a restablir la contrasenya ja no val: ha caducat o ja s’ha fet servir.';
  const recull = vi.fn(async () => { throw Object.assign(new Error(frase), { recuperacio: true }); });
  await muntaSenseSessio('/mur', async () => {
    await barres();
    await waitFor(() => expect(window.location.pathname).toBe('/registre'));
    expect(window.location.search).toBe('?mode=entrar');
    expect(await screen.findByText(frase)).toBeTruthy();
  }, { routerType: 'browser', dataMode: 'remote' }, { recullTornadaOAuth: recull });
});

/* ── Enxufe universal, T2 (260929) · Marca de l'amfitrió ─────────────────
   Amb nomPoble, escriptori (contenidor de 1024px) el diu a la barra negra i
   compacte (1023px) en una franja davall d'ella. Sense nomPoble, el DOM de la
   barra és el de sempre: cap node, cap classe, cap embolcall. */
const NOM = 'Gent de la Torre';
const MEMORIA_AMB_NOM = Object.freeze({ routerType: 'memory', nomPoble: NOM });
/* T7 (261001) · El verd només amb servidor de veres: el backend fals de
   muntaSenseSessio fa de servidor i el contingut core arriba 'ready'. */
const MEMORIA_REMOTA = Object.freeze({ ...MEMORIA_AMB_NOM, dataMode: 'remote' });
const TANCA = 'Tancar l’avís del node';
const franjaDe = (main) => main.querySelector('.sdp-amfitrio-franja');
const esperaText = (main, text) => waitFor(() => expect(franjaDe(main)?.querySelector('.sdp-amfitrio-franja__text')?.textContent).toBe(text));

test('T2 · escriptori: el nom de l’amfitrió és el primer fill de la barra negra, sense estils en línia', async () => {
  vi.stubGlobal('innerWidth', 1024);
  await muntaSenseSessio('/pagina-de-lamfitrio', async () => {
    await screen.findByRole('main');
    const header = document.querySelector('header.bar-black');
    const titol = header.firstElementChild;
    expect(titol.tagName).toBe('P');
    expect(titol.classList.contains('sdp-amfitrio-titol')).toBe(true);
    expect(titol.textContent).toBe(`| ${NOM}`);
    expect(titol.querySelector('span').getAttribute('aria-hidden')).toBe('true');
    expect(header.textContent).toContain(NOM);
    expect(header.querySelectorAll('[style]')).toHaveLength(0);
    expect(header.hasAttribute('style')).toBe(false);
    expect(document.querySelector('.sdp-amfitrio-franja')).toBeNull();
    /* T7 · el títol d'escriptori no canvia: ni pilot ni X a la barra negra. */
    expect(document.querySelector('.sdp-pilot')).toBeNull();
    expect(screen.queryByRole('button', { name: TANCA })).toBeNull();
  }, MEMORIA_REMOTA);
});

/* T7 (ordre del Mestre, 261001) · La franja diu l'estat de veres: només el
   verd diu «Connectat», enllaça amb /fedivers i porta una X germana. */
test('T2/T7 · compacte: franja «Connectat al node de …» amb pilot verd, enllaç a /fedivers i X, entre la barra negra i l’indicador', async () => {
  vi.stubGlobal('innerWidth', 1023);
  await muntaSenseSessio('/pagina-de-lamfitrio', async () => {
    const main = await screen.findByRole('main');
    await esperaText(main, `Connectat al node de ${NOM}`);
    const franja = franjaDe(main);
    expect(franja.tagName).toBe('DIV');
    expect(franja.previousElementSibling.matches('header.bar-black')).toBe(true);
    expect(franja.nextElementSibling.classList.contains('sdp-ptr-indicator')).toBe(true);
    const pilot = franja.querySelector('.sdp-pilot');
    expect(pilot.getAttribute('data-estat')).toBe('connectat');
    expect(pilot.getAttribute('aria-hidden')).toBe('true');
    // Dos germans: l'enllaç i la X; mai un botó dins de l'enllaç.
    expect([...franja.children].map((el) => el.tagName)).toEqual(['A', 'BUTTON']);
    const enllac = within(franja).getByRole('link', { name: `Connectat al node de ${NOM} Què és un node?` });
    expect(enllac.getAttribute('href')).toBe('/fedivers');
    expect(enllac.querySelector('button')).toBeNull();
    for (const icona of franja.querySelectorAll('svg')) {
      expect(icona.getAttribute('aria-hidden')).toBe('true');
      expect(icona.getAttribute('focusable')).toBe('false');
    }
    const tanca = within(franja).getByRole('button', { name: TANCA });
    expect(tanca.getAttribute('type')).toBe('button');
    expect(franja.querySelectorAll('[style]')).toHaveLength(0);
    expect(franja.hasAttribute('style')).toBe(false);
    expect(document.querySelector('.sdp-amfitrio-titol')).toBeNull();
  }, MEMORIA_REMOTA);
});

test('T7 · groc: en mode de proves (llavor) la franja diu «Sense connexió amb el node de …»', async () => {
  vi.stubGlobal('innerWidth', 1023);
  await muntaSenseSessio('/pagina-de-lamfitrio', async () => {
    const main = await screen.findByRole('main');
    await esperaText(main, `Sense connexió amb el node de ${NOM}`);
    expect(franjaDe(main).querySelector('.sdp-pilot').getAttribute('data-estat')).toBe('desconnectat');
    expect(main.textContent).not.toContain('Connectat al node');
  }, { ...MEMORIA_AMB_NOM, dataMode: 'seed' });
});

test('T7 · groc: si el contingut del servidor no carrega, «Sense connexió», mai verd', async () => {
  vi.stubGlobal('innerWidth', 1023);
  vi.spyOn(console, 'warn').mockImplementation(() => {});
  await muntaSenseSessio('/pagina-de-lamfitrio', async () => {
    const main = await screen.findByRole('main');
    await esperaText(main, `Sense connexió amb el node de ${NOM}`);
    expect(franjaDe(main).querySelector('.sdp-pilot').getAttribute('data-estat')).toBe('desconnectat');
  }, MEMORIA_REMOTA, { loadCoreContent: async () => { throw new Error('Servidor caigut'); } });
});

/* v1.2.28 · C8 Gauntlet · Sense backend configurat (una arrencada sense .env: C8-d fa recaure loadCoreContent
   en el catàleg seed), el contingut arriba 'ready' però darrere no hi ha cap servidor: mai verd. La pregunta
   va pel port (getBackendConfigurat, mètode del contracte nucli), no per cap clau de Supabase. */
test('T7 · sense backend configurat, el catàleg de reserva arriba «ready» però la franja diu «Sense connexió», mai verd', async () => {
  vi.stubGlobal('innerWidth', 1023);
  const configurat = vi.fn(() => false);
  await muntaSenseSessio('/pagina-de-lamfitrio', async () => {
    const main = await screen.findByRole('main');
    await esperaText(main, `Sense connexió amb el node de ${NOM}`);
    expect(franjaDe(main).querySelector('.sdp-pilot').getAttribute('data-estat')).toBe('desconnectat');
    expect(main.textContent).not.toContain('Connectat al node');
    expect(configurat).toHaveBeenCalledWith(expect.objectContaining({ dataMode: 'remote', nomPoble: NOM }));
  }, MEMORIA_REMOTA, { getBackendConfigurat: configurat });
});

test('T7 · el dispositiu es queda sense xarxa: la franja passa a «Sense connexió» sense recarregar, i torna', async () => {
  vi.stubGlobal('innerWidth', 1023);
  await muntaSenseSessio('/pagina-de-lamfitrio', async () => {
    const main = await screen.findByRole('main');
    await esperaText(main, `Connectat al node de ${NOM}`);
    act(() => {
      Object.defineProperty(window.navigator, 'onLine', { configurable: true, get: () => false });
      window.dispatchEvent(new Event('offline'));
    });
    await esperaText(main, `Sense connexió amb el node de ${NOM}`);
    expect(franjaDe(main).querySelector('.sdp-pilot').getAttribute('data-estat')).toBe('desconnectat');
    act(() => {
      Object.defineProperty(window.navigator, 'onLine', { configurable: true, get: () => true });
      window.dispatchEvent(new Event('online'));
    });
    await esperaText(main, `Connectat al node de ${NOM}`);
  }, MEMORIA_REMOTA);
});

test('T7 · la X amaga la franja, ho recorda a sessionStorage per a eixe node, porta el focus a main i no navega', async () => {
  vi.stubGlobal('innerWidth', 1023);
  await muntaSenseSessio('/pagina-de-lamfitrio', async () => {
    const main = await screen.findByRole('main');
    await esperaText(main, `Connectat al node de ${NOM}`);
    const abans = window.location.href;
    fireEvent.click(within(franjaDe(main)).getByRole('button', { name: TANCA }));
    await waitFor(() => expect(franjaDe(main)).toBeNull());
    expect(JSON.parse(window.sessionStorage.getItem(CLAU_DESADA))).toEqual({ v: 1, nom: NOM });
    expect(document.activeElement).toBe(main);
    expect(window.location.href).toBe(abans);
    expect(screen.queryByRole('heading', { level: 1, name: 'Nodes i Fedivers' })).toBeNull();
  }, MEMORIA_REMOTA);
});

test('T7 · amb la franja ja tancada per a este node no es pinta; per a un altre node, sí', async () => {
  vi.stubGlobal('innerWidth', 1023);
  window.sessionStorage.setItem(CLAU_DESADA, JSON.stringify({ v: 1, nom: NOM }));
  await muntaSenseSessio('/pagina-de-lamfitrio', async () => {
    const main = await screen.findByRole('main');
    await waitFor(() => expect(main.querySelector('.sdp-ptr-indicator')).not.toBeNull());
    expect(franjaDe(main)).toBeNull();
  }, MEMORIA_REMOTA);
  window.sessionStorage.setItem(CLAU_DESADA, JSON.stringify({ v: 1, nom: 'Un altre poble' }));
  await muntaSenseSessio('/pagina-de-lamfitrio', async () => {
    const main = await screen.findByRole('main');
    await esperaText(main, `Connectat al node de ${NOM}`);
  }, MEMORIA_REMOTA);
});

test('T7 · si sessionStorage no deixa escriure, la X l’amaga igual i sense errors a la consola', async () => {
  vi.stubGlobal('innerWidth', 1023);
  await muntaSenseSessio('/pagina-de-lamfitrio', async () => {
    const main = await screen.findByRole('main');
    await esperaText(main, `Connectat al node de ${NOM}`);
    const errors = vi.spyOn(console, 'error');
    const escriu = vi.spyOn(Storage.prototype, 'setItem').mockImplementation(() => { throw new Error('QuotaExceededError'); });
    fireEvent.click(within(franjaDe(main)).getByRole('button', { name: TANCA }));
    await waitFor(() => expect(franjaDe(main)).toBeNull());
    escriu.mockRestore();
    expect(window.sessionStorage.getItem(CLAU_DESADA)).toBeNull();
    expect(errors).not.toHaveBeenCalled();
    expect(document.activeElement).toBe(main);
  }, MEMORIA_REMOTA);
});

/* T8 (ordre del Mestre, 261001) · La franja porta a /fedivers dins de l'app:
   en memòria, sense tocar la URL de l'amfitrió. */
test('T8 · en memòria, l’enllaç de la franja obri /fedivers sense tocar la URL de l’amfitrió i passa a aria-current', async () => {
  vi.stubGlobal('innerWidth', 1023);
  await muntaSenseSessio('/pagina-de-lamfitrio', async () => {
    const main = await screen.findByRole('main');
    await esperaText(main, `Connectat al node de ${NOM}`);
    const abans = window.location.href;
    const empenta = vi.spyOn(window.history, 'pushState');
    expect(fireEvent.click(within(franjaDe(main)).getByRole('link'))).toBe(false);
    expect(await screen.findByRole('heading', { level: 1, name: 'Nodes i Fedivers' }, { timeout: 3000 })).toBeTruthy();
    expect(screen.getByRole('heading', { level: 2, name: 'Com es connecten els pobles?' })).toBeTruthy();
    expect(window.location.href).toBe(abans);
    expect(empenta).not.toHaveBeenCalled();
    expect(within(franjaDe(main)).getByRole('link').getAttribute('aria-current')).toBe('page');
  }, MEMORIA_REMOTA);
});

test.each([1024, 1023])('T2 · sense nomPoble (%ipx) la barra negra té els fills de sempre i no hi ha cap marca', async (ample) => {
  vi.stubGlobal('innerWidth', ample);
  await muntaSenseSessio('/xat', async () => {
    await screen.findByRole('main');
    const header = document.querySelector('header.bar-black');
    expect([...header.children].map((el) => el.className)).toEqual(['mobile-logo-wrapper sdp-unstyled-btn', 'right-icons']);
    expect(document.querySelector('.sdp-amfitrio-titol, .sdp-amfitrio-franja, [class*="sdp-amfitrio"]')).toBeNull();
    expect(screen.getByRole('main').querySelector('.sdp-ptr-indicator').previousElementSibling.matches('header.bar-black')).toBe(true);
  });
});

test('T2 · un nom amb invisibles o bidi es saneja abans de pintar-se', async () => {
  vi.stubGlobal('innerWidth', 1024);
  const nomBrut = '  Gent\u{202E} de la\u{200B} Torre\u{2066}  ';
  await muntaSenseSessio('/pagina-de-lamfitrio', async () => {
    await screen.findByRole('main');
    expect(document.querySelector('.sdp-amfitrio-titol').textContent).toBe(`| ${NOM}`);
  }, { routerType: 'memory', nomPoble: nomBrut });
});

/* T7 (261001) · MarcaAmfitrio, unitat: el text per estat, les etiquetes i
   la memòria de la X (capa efímera de storage.js). La paritat de les claus
   a les cinc llengües la guarda i18n.claus.test.js. */
test('T7 · textDelNode: un text per estat, traduït, sense reinterpretar el nom, i la reserva valenciana sense traductor', () => {
  const ca = createTranslator('ca');
  const en = createTranslator('en');
  expect(['connectat', 'connectant', 'desconnectat'].map((estat) => textDelNode(ca, NOM, estat))).toEqual([
    `Connectat al node de ${NOM}`, `Connectant amb el node de ${NOM}…`, `Sense connexió amb el node de ${NOM}`
  ]);
  expect(['connectat', 'connectant', 'desconnectat'].map((estat) => textDelNode(en, NOM, estat))).toEqual([
    `Connected to the ${NOM} node`, `Connecting to the ${NOM} node…`, `No connection to the ${NOM} node`
  ]);
  // Un estat desconegut mai diu «Connectat».
  expect(textDelNode(ca, NOM, 'verd')).toBe(`Sense connexió amb el node de ${NOM}`);
  // «$&» dins del nom és text, no un patró de substitució.
  expect(textDelNode(ca, 'Poble $& $1', 'connectat')).toBe('Connectat al node de Poble $& $1');
  expect(textDelNode(null, NOM, 'connectant')).toBe(`Connectant amb el node de ${NOM}…`);
  expect(etiquetesDeLaFranja(en)).toEqual({ mesInfo: 'What is a node?', tanca: 'Close the node notice' });
  expect(etiquetesDeLaFranja(undefined)).toEqual({ mesInfo: 'Què és un node?', tanca: TANCA });
});

test('T7 · la X es recorda amb {v:1, nom} a sdp_embed_amfitrio-franja-tancada; un valor mal format no compta', () => {
  expect(CLAU_DESADA).toBe('sdp_embed_amfitrio-franja-tancada');
  expect(franjaTancadaPer()).toBeNull();
  expect(desaFranjaTancada(NOM)).toBe(true);
  expect(JSON.parse(window.sessionStorage.getItem(CLAU_DESADA))).toEqual({ v: 1, nom: NOM });
  expect(franjaTancadaPer()).toBe(NOM);
  for (const dolent of [JSON.stringify({ v: 2, nom: NOM }), JSON.stringify({ v: 1, nom: 42 }), JSON.stringify(NOM), '{trencat', JSON.stringify(null)]) {
    window.sessionStorage.setItem(CLAU_DESADA, dolent);
    expect([dolent, franjaTancadaPer()]).toEqual([dolent, null]);
  }
  expect(desaFranjaTancada('')).toBe(false);
  expect(desaFranjaTancada(undefined)).toBe(false);
});

test('T7 · si sessionStorage llança en escriure, desaFranjaTancada torna false sense llançar', () => {
  vi.spyOn(Storage.prototype, 'setItem').mockImplementation(() => { throw new Error('QuotaExceededError'); });
  expect(() => desaFranjaTancada(NOM)).not.toThrow();
  expect(desaFranjaTancada(NOM)).toBe(false);
});

test('T2/T7 · el catàleg (Pedra Seca §9) pinta el títol i la franja en els tres estats, i la X de mostra amaga la seua', () => {
  const { container } = render(<MemoryRouter><EspecimenShell /></MemoryRouter>);
  // En muntar, cap mostra s'endú el focus.
  expect(document.activeElement).toBe(document.body);
  const especimen = container.querySelector('section#amfitrio');
  expect(within(especimen).getByRole('heading', { level: 3, name: 'Marca de l’amfitrió' })).toBeTruthy();
  const mostra = within(especimen).getByRole('group', { name: 'Mostra de la barra negra amb el nom de l’amfitrió' });
  expect(mostra.classList.contains('sdp-amfitrio-mostra')).toBe(true);
  expect(mostra.querySelector('p.sdp-amfitrio-titol').textContent).toBe(`| ${NOM}`);
  const franges = () => [...especimen.querySelectorAll('.sdp-amfitrio-franja')];
  expect(franges().map((f) => [f.querySelector('.sdp-amfitrio-franja__text').textContent, f.querySelector('.sdp-pilot').getAttribute('data-estat')])).toEqual([
    [`Connectat al node de ${NOM}`, 'connectat'],
    [`Connectant amb el node de ${NOM}…`, 'connectant'],
    [`Sense connexió amb el node de ${NOM}`, 'desconnectat']
  ]);
  fireEvent.click(within(franges()[0]).getByRole('button', { name: TANCA }));
  expect(franges()).toHaveLength(2);
  const torna = within(especimen).getByRole('button', { name: 'Tornar a mostrar la franja' });
  expect(document.activeElement).toBe(torna);
  fireEvent.click(torna);
  expect(franges()).toHaveLength(3);
  // En reobrir, el focus va a la X de la franja reoberta, no al body (WCAG 2.4.3).
  expect(document.activeElement).not.toBe(document.body);
  expect(document.activeElement).toBe(within(franges()[0]).getByRole('button', { name: TANCA }));
  expect(window.sessionStorage.getItem(CLAU_DESADA)).toBeNull();
  expect(especimen.querySelectorAll('[style]')).toHaveLength(0);
  expect(container.querySelector('h1')).toBeNull();
});

/* ── Enxufe universal (260929) · Enllaços interns ─────────────────────────
   Els <a> que no són <Link> (HTML de la Wiki, articles) passen al router
   només quan l'app no és ama d'una URL d'arrel neta: en memòria o amb base
   declarada. A socdepoble.org (navegador sense base) el clic és natiu.
   L'enllaç de prova s'injecta al contingut com ho fa dangerouslySetInnerHTML:
   un node sense fibra dins d'un contenidor de React. */
/* La ruta de l'app ja és /xat (el '/' inicial redirigix): una consulta
   relativa es resol sobre ella. */
const xatPintat = () => waitFor(() => expect(document.getElementById('app-grid-list')).not.toBeNull());

function enllacAlContingut(href, pare = document.querySelector('.app-main__content')) {
  const a = document.createElement('a');
  a.setAttribute('href', href);
  a.textContent = 'Enllaç del contingut';
  pare.append(a);
  return a;
}

/* Un desplaçador del contingut com .sdp-workspace-detail, baixat a mitja
   pàgina. jsdom no maqueta: overflow-y el llig getComputedStyle i les mides
   es fixen a mà; scrollTop sí que es guarda. */
function desplacadorAlContingut(posicio = 12242) {
  const caixa = document.createElement('div');
  caixa.style.setProperty('overflow-y', 'auto');
  Object.defineProperty(caixa, 'scrollHeight', { configurable: true, value: 20000 });
  Object.defineProperty(caixa, 'clientHeight', { configurable: true, value: 800 });
  caixa.scrollTop = posicio;
  document.querySelector('.app-main__content').append(caixa);
  return caixa;
}

test('enllaços interns · en memòria, un <a href="?…"> no toca la URL de l’amfitrió i el router hi va', async () => {
  vi.stubGlobal('innerWidth', 1024);
  await muntaSenseSessio('/pagina-de-lamfitrio', async () => {
    await xatPintat();
    const abans = window.location.href;
    const empenta = vi.spyOn(window.history, 'pushState');
    const substituix = vi.spyOn(window.history, 'replaceState');

    // '?item=x': el clic natiu recarregaria la pàgina de l'amfitrió amb ?item=x.
    expect(fireEvent.click(enllacAlContingut('?item=x'))).toBe(false);
    expect(window.location.href).toBe(abans);

    // '?vista=comunitats' es resol sobre /xat (la ruta de l'app): el rail canvia de vista.
    expect(fireEvent.click(enllacAlContingut('?vista=comunitats'))).toBe(false);
    /* Gauntlet 261016 (Bloc 3.6) · La vista de comunitats de la mostra porta
       sempre una comunitat: s'espera la vista, no l'estat buit. IDEA-323.1
       (v1.2.22) · Sense amfitrió, la de Sóc de Poble. */
    await waitFor(() => expect(document.getElementById('app-grid-list')?.querySelector('aside[aria-label="Comunitats"]')).not.toBeNull());
    expect(document.getElementById('app-grid-list').textContent).toContain('Sóc de Poble');
    expect(window.location.href).toBe(abans);
    expect(empenta).not.toHaveBeenCalled();
    expect(substituix).not.toHaveBeenCalled();
  }, { routerType: 'memory' });
});

test('enllaços interns · en memòria, el desplaçador de l’enllaç torna a dalt i un #fragment es porta a la vista', async () => {
  vi.stubGlobal('innerWidth', 1024);
  await muntaSenseSessio('/pagina-de-lamfitrio', async () => {
    await xatPintat();
    const detall = desplacadorAlContingut();

    // Sense fragment: el desplaçador reaprofitat torna a dalt, com un document nou.
    expect(fireEvent.click(enllacAlContingut('?item=x', detall))).toBe(false);
    await waitFor(() => expect(detall.scrollTop).toBe(0));

    // Amb fragment: l'element amb eixe id es porta a la vista i el desplaçador no torna a dalt.
    detall.scrollTop = 12242;
    const preu = document.createElement('h2');
    preu.id = 'preu';
    preu.scrollIntoView = vi.fn();
    detall.append(preu);
    expect(fireEvent.click(enllacAlContingut('?item=y#preu', detall))).toBe(false);
    await waitFor(() => expect(preu.scrollIntoView).toHaveBeenCalledTimes(1));
    expect(detall.scrollTop).toBe(12242);
  }, { routerType: 'memory' });
});

/* Llei del Píxel (C1) · socdepoble.org (main.jsx: navegador, sense base) és
   ama de la URL d'arrel. Abans de l'enxufe, un enllaç del contingut feia una
   recàrrega sencera i la pàgina nova apareixia des de dalt; ha de continuar
   igual: l'arrel no el cancel·la ni el passa al router, i el desplaçador no
   es toca. L'escoltador de window (fase de bombolla, DESPRÉS de React) anota
   què ha deixat l'app i atura el clic perquè jsdom no intente navegar. */
test('enllaços interns · a socdepoble.org (navegador sense base) el clic d’un enllaç del contingut és natiu', async () => {
  vi.stubGlobal('innerWidth', 1024);
  await muntaSenseSessio('/xat', async () => {
    await barres();
    const detall = desplacadorAlContingut();
    const empenta = vi.spyOn(window.history, 'pushState');
    const substituix = vi.spyOn(window.history, 'replaceState');
    const vistos = [];
    const anotaIAtura = (e) => { vistos.push(e.defaultPrevented); e.preventDefault(); };
    window.addEventListener('click', anotaIAtura);
    try {
      fireEvent.click(enllacAlContingut('?item=x', detall));
      fireEvent.click(enllacAlContingut('/pobles', detall));
      fireEvent.click(enllacAlContingut('/mercat/samarreta#preu', detall));
    } finally {
      window.removeEventListener('click', anotaIAtura);
    }
    expect(vistos).toEqual([false, false, false]);
    // Un fotograma i escaig: cap recol·locació diferida.
    await new Promise((resol) => { requestAnimationFrame(() => requestAnimationFrame(resol)); });
    expect(detall.scrollTop).toBe(12242);
    expect(empenta).not.toHaveBeenCalled();
    expect(substituix).not.toHaveBeenCalled();
    expect(window.location.pathname + window.location.search).toBe('/xat');
  });
});

test('enllaços interns · un <Link> de la barra lateral continua navegant una sola vegada (l’arrel no el repetix)', async () => {
  vi.stubGlobal('innerWidth', 1024);
  await muntaSenseSessio('/xat', async () => {
    const [principal] = await barres();
    const empenta = vi.spyOn(window.history, 'pushState');
    expect(fireEvent.click(principal.querySelector('a[href="/pobles"]'))).toBe(false);
    await waitFor(() => expect(window.location.pathname).toBe('/pobles'));
    expect(empenta).toHaveBeenCalledTimes(1);
    expect(empenta.mock.calls[0][2]).toBe('/pobles');
  });
});

/* Base declarada per l'amfitrió: l'app és ama de la URL a partir de
   /comunitat. Els <Link> pinten /comunitat/… i el contingut en pot copiar un:
   el router hi posa la base una sola vegada, mai /comunitat/comunitat/xat. */
const AMB_BASE = Object.freeze({ routerType: 'browser', basename: '/comunitat' });
const actiuALaBarra = (href) => waitFor(() => expect(
  screen.getByRole('navigation', { name: 'Navegació principal' }).querySelector(`a[href="${href}"][aria-current="page"]`)
).not.toBeNull());

test('enllaços interns · amb base, un <a href="/comunitat/xat"> del contingut va a /xat de l’app amb una sola entrada', async () => {
  vi.stubGlobal('innerWidth', 1024);
  await muntaSenseSessio('/comunitat/pobles', async () => {
    await actiuALaBarra('/comunitat/pobles');
    const empenta = vi.spyOn(window.history, 'pushState');
    expect(fireEvent.click(enllacAlContingut('/comunitat/xat'))).toBe(false);
    await waitFor(() => expect(window.location.pathname).toBe('/comunitat/xat'));
    await actiuALaBarra('/comunitat/xat');
    expect(empenta).toHaveBeenCalledTimes(1);
    expect(empenta.mock.calls[0][2]).toBe('/comunitat/xat');
  }, AMB_BASE);
});

test('enllaços interns · amb base, una ruta de l’app escrita sense base (l’Aplec: /events/…) rep la base una vegada', async () => {
  vi.stubGlobal('innerWidth', 1024);
  await muntaSenseSessio('/comunitat/xat', async () => {
    await actiuALaBarra('/comunitat/xat');
    const empenta = vi.spyOn(window.history, 'pushState');
    expect(fireEvent.click(enllacAlContingut('/pobles'))).toBe(false);
    await waitFor(() => expect(window.location.pathname).toBe('/comunitat/pobles'));
    await actiuALaBarra('/comunitat/pobles');
    expect(empenta).toHaveBeenCalledTimes(1);
    expect(empenta.mock.calls[0][2]).toBe('/comunitat/pobles');
  }, AMB_BASE);
});

test('enllaços interns · amb base, una consulta es resol sobre la ruta de l’app i una URL completa és de l’amfitrió', async () => {
  vi.stubGlobal('innerWidth', 1024);
  await muntaSenseSessio('/comunitat/xat', async () => {
    await actiuALaBarra('/comunitat/xat');
    const empenta = vi.spyOn(window.history, 'pushState');
    /* Com a la prova dels natius: l'escoltador de window anota què ha deixat
       l'app i atura el clic perquè jsdom no intente navegar. */
    const vistos = [];
    const anotaIAtura = (e) => { vistos.push(e.defaultPrevented); e.preventDefault(); };
    window.addEventListener('click', anotaIAtura);
    try {
      fireEvent.click(enllacAlContingut('https://exemple.org/comunitat/pobles'));
      // '?…' continua dins de l'app, sota la base.
      fireEvent.click(enllacAlContingut('?vista=comunitats'));
    } finally {
      window.removeEventListener('click', anotaIAtura);
    }
    expect(vistos).toEqual([false, true]);
    await waitFor(() => expect(window.location.search).toBe('?vista=comunitats'));
    expect(window.location.pathname).toBe('/comunitat/xat');
    expect(empenta).toHaveBeenCalledTimes(1);
    expect(empenta.mock.calls[0][2]).toBe('/comunitat/xat?vista=comunitats');
  }, AMB_BASE);
});

test('enllaços interns · un clic amb modificador, un target _blank o un enllaç extern no es toquen', async () => {
  vi.stubGlobal('innerWidth', 1024);
  await muntaSenseSessio('/pagina-de-lamfitrio', async () => {
    await xatPintat();
    /* Qui decidix és el navegador: ací només es mira que l'arrel no l'haja
       cancel·lat. L'escoltador de window (fase de bombolla) arriba DESPRÉS del
       de React: anota què ha deixat l'app i atura el clic perquè jsdom no
       intente navegar. */
    const vistos = [];
    const anotaIAtura = (e) => { vistos.push(e.defaultPrevented); e.preventDefault(); };
    window.addEventListener('click', anotaIAtura);
    try {
      fireEvent.click(enllacAlContingut('?item=x'), { ctrlKey: true });
      const blanc = enllacAlContingut('/pobles');
      blanc.setAttribute('target', '_blank');
      fireEvent.click(blanc);
      fireEvent.click(enllacAlContingut('https://exemple.org/'));
      fireEvent.click(enllacAlContingut('/assets/doc.pdf'));
      // Control: el mateix escoltador sí que veu cancel·lat un intern net.
      fireEvent.click(enllacAlContingut('?item=x'));
    } finally {
      window.removeEventListener('click', anotaIAtura);
    }
    expect(vistos).toEqual([false, false, false, false, true]);
  }, { routerType: 'memory' });
});


/* La barra principal depén de la caixa, encara que el navegador no tinga
   @container. CSS no participa en estes proves de la decisió de React. */
test('AppShell · amplària inicial i canvis fraccionaris del contenidor, sense canviar el viewport', async () => {
  vi.stubGlobal('innerWidth', 1440);
  let ample = 700;
  let notifica;
  const disconnect = vi.fn();
  vi.spyOn(HTMLElement.prototype, 'getBoundingClientRect').mockImplementation(function () {
    return { width: this.classList.contains('sdp-root') ? ample : 1440, height: 480, top: 0, left: 0, bottom: 480, right: ample };
  });
  /* KIT_G3 (v1.2.30) · La barra taronja també mesura el seu ample amb un observador: la notificació va al de la
     closca (el que observa .sdp-root), no a l'últim que s'ha creat. */
  class Observer {
    constructor(callback) { this.callback = callback; }
    observe(node) { if (node?.classList?.contains('sdp-root')) notifica = () => this.callback([]); }
    disconnect() { disconnect(); }
  }
  await muntaSenseSessio('/legal', async () => {
    const root = document.querySelector('.sdp-root');
    expect(root.classList.contains('is-compact')).toBe(true);
    expect(document.querySelector('nav.mobile-nav')).not.toBeNull();
    expect(root.hasAttribute('data-sdp-estret')).toBe(true);
    ample = 720;
    act(() => notifica());
    expect(root.hasAttribute('data-sdp-estret')).toBe(true);
    ample = 720.5;
    act(() => notifica());
    expect(root.hasAttribute('data-sdp-estret')).toBe(false);
    expect(root.classList.contains('is-compact')).toBe(true);
    ample = 1023.5;
    act(() => notifica());
    expect(root.classList.contains('is-compact')).toBe(false);
    expect(document.querySelector('nav.app-sidebar')).not.toBeNull();
    ample = 1023;
    act(() => notifica());
    expect(root.classList.contains('is-compact')).toBe(true);
  }, { routerType: 'browser' }, {}, Observer);
  expect(disconnect).toHaveBeenCalled();
});

test('AppShell · sense ResizeObserver mesura i respon a resize, i retira l’escolta', async () => {
  vi.stubGlobal('innerWidth', 1440);
  let ample = 375;
  vi.spyOn(HTMLElement.prototype, 'getBoundingClientRect').mockImplementation(() => ({ width: ample, height: 320, top: 0, left: 0, bottom: 320, right: ample }));
  const remove = vi.spyOn(window, 'removeEventListener');
  await muntaSenseSessio('/legal', async () => {
    const root = document.querySelector('.sdp-root');
    expect(root.classList.contains('is-compact')).toBe(true);
    ample = 1200;
    fireEvent(window, new Event('resize'));
    expect(root.classList.contains('is-compact')).toBe(false);
    expect(root.hasAttribute('data-sdp-estret')).toBe(false);
  }, { routerType: 'browser' }, {}, null);
  expect(remove).toHaveBeenCalledWith('resize', expect.any(Function));
});

/* v1.2.29 · Gauntlet r30 (R6) · Codi mort fora: ningú no emet
   sdp:submission-rejected ni sdp:chat-rejected (ni el plugin WP, ni el natiu,
   ni el bot), i reclamaContingutDelConvidat tornava sempre { migrat: 0 }.
   Els escoltadors llegien e.detail.error sense protegir-lo. Ara la closca no
   els escolta: un esdeveniment solt no llança ni pinta cap toast. Les claus
   dels diccionaris es queden. */
test('R6 · sdp:submission-rejected i sdp:chat-rejected no llancen ni pinten cap toast', async () => {
  const errors = [];
  const recull = (event) => { errors.push(event.error ?? event.message); event.preventDefault(); };
  window.addEventListener('error', recull);
  try {
    await muntaSenseSessio('/legal', async () => {
      await screen.findByRole('main');
      await act(async () => {
        window.dispatchEvent(new CustomEvent('sdp:submission-rejected'));
        window.dispatchEvent(new CustomEvent('sdp:chat-rejected'));
        window.dispatchEvent(new CustomEvent('sdp:submission-rejected', { detail: { error: 'x' } }));
        window.dispatchEvent(new CustomEvent('sdp:chat-rejected', { detail: { error: 'x' } }));
        await new Promise((resol) => setTimeout(resol, 0));
      });
      expect(errors).toEqual([]);
      expect(screen.queryByText(/S'ha rebutjat l'acció/)).toBeNull();
      expect(screen.queryByText(/El missatge no s'ha pogut enviar/)).toBeNull();
    });
  } finally {
    window.removeEventListener('error', recull);
  }
});

test('R6 · App.jsx ja no porta el taló reclamaContingutDelConvidat ni els escoltadors de rebuig', async () => {
  const { readFileSync } = await import('node:fs');
  const { resolve } = await import('node:path');
  const codi = readFileSync(resolve(process.cwd(), 'src/app/App.jsx'), 'utf8').replace(/\/\*[\s\S]*?\*\//g, '');
  expect(codi).not.toContain('reclamaContingutDelConvidat');
  expect(codi).not.toContain('sdp:submission-rejected');
  expect(codi).not.toContain('sdp:chat-rejected');
});

/* v1.2.29 · Gauntlet r30 (R8) · El calaix mòbil no sobrevix al canvi de punt
   de tall: obert en compacte, passar a ample i tornar a compacte el deixa
   tancat. Abans el Dialeg es desmuntava amb l'estat encara obert i, en tornar,
   reapareixia obert sense cap gest. */
test('R8 · el calaix mòbil obert es tanca en passar a ample i no reapareix en tornar a compacte', async () => {
  vi.stubGlobal('innerWidth', 1440);
  let ample = 700;
  let notifica;
  vi.spyOn(HTMLElement.prototype, 'getBoundingClientRect').mockImplementation(function () {
    return { width: this.classList.contains('sdp-root') ? ample : 1440, height: 480, top: 0, left: 0, bottom: 480, right: ample };
  });
  class Observer {
    constructor(callback) { this.callback = callback; }
    observe(node) { if (node?.classList?.contains('sdp-root')) notifica = () => this.callback([]); }
    disconnect() {}
  }
  await muntaSenseSessio('/mur', async () => {
    await screen.findByRole('main');
    const root = document.querySelector('.sdp-root');
    expect(root.classList.contains('is-compact')).toBe(true);
    const calaix = () => document.querySelector('dialog.sdp-dialeg-sidebar');
    fireEvent.click(within(document.querySelector('header.bar-black')).getByRole('button', { name: 'Obrir menú' }));
    await waitFor(() => expect(calaix().open).toBe(true));

    ample = 1200;
    act(() => notifica());
    expect(root.classList.contains('is-compact')).toBe(false);
    expect(calaix()).toBeNull();

    ample = 700;
    act(() => notifica());
    expect(root.classList.contains('is-compact')).toBe(true);
    await act(async () => { await new Promise((resol) => setTimeout(resol, 0)); });
    expect(calaix()).not.toBeNull();
    expect(calaix().open).toBe(false);
    expect(within(document.querySelector('header.bar-black')).getByRole('button', { name: 'Obrir menú' }).getAttribute('aria-expanded')).not.toBe('true');
  }, { routerType: 'browser' }, {}, Observer);
});

/* Gauntlet v1.2.30 KUI-04 · Sense cap mesura, jsdom dona 1024 px (ample, AMPLE_MAXIM_COMPACTE és 1023): el calaix
   compacte no existia i les asserts protegides amb `if (calaix)` no corrien mai. Ara cada prova fixa l'ample de la
   closca com R8 (.sdp-root) i diu quin camí prova: en compacte el calaix ha d'existir; en ample, no. */
function fixaAmpleDeLaClosca(ample) {
  vi.stubGlobal('innerWidth', 1440);
  vi.spyOn(HTMLElement.prototype, 'getBoundingClientRect').mockImplementation(function () {
    return { width: this.classList.contains('sdp-root') ? ample : 1440, height: 480, top: 0, left: 0, bottom: 480, right: ample };
  });
}

async function obriElCalaixSiEsCompacte(compacte) {
  expect(document.querySelector('.sdp-root').classList.contains('is-compact')).toBe(compacte);
  const calaix = document.querySelector('dialog.sdp-dialeg-sidebar');
  if (!compacte) {
    expect(calaix).toBeNull();
    return null;
  }
  expect(calaix).not.toBeNull();
  fireEvent.click(within(document.querySelector('header.bar-black')).getByRole('button', { name: 'Obrir menú' }));
  await waitFor(() => expect(calaix.open).toBe(true));
  return calaix;
}

test.each([['ample', 1280, false], ['compacte', 700, true]])('S5 B7 D23 · barra lateral (%s) recorre ↑↓ Home/End en viu, conserva focus després de ruta i el calaix obert', async (_mode, ample, compacte) => {
  fixaAmpleDeLaClosca(ample);
  await muntaSenseSessio('/xat', async () => {
    const calaix = await obriElCalaixSiEsCompacte(compacte);
    const calaixObert = () => { if (compacte) expect(calaix.open).toBe(true); };
    const nav = document.getElementById('app-sidebar');
    const xat = nav.querySelector('a[href="/xat"]');
    const mur = nav.querySelector('a[href="/mur"]');
    expect(xat).not.toBeNull(); expect(mur).not.toBeNull();
    xat.focus(); fireEvent.keyDown(xat, { key: 'ArrowDown' });
    await waitFor(() => expect(window.location.pathname).toBe('/mur'));
    expect(document.activeElement).toBe(mur);
    calaixObert();
    fireEvent.keyDown(mur, { key: 'ArrowUp' });
    await waitFor(() => expect(window.location.pathname).toBe('/xat'));
    expect(document.activeElement).toBe(xat);
    calaixObert();
    fireEvent.keyDown(xat, { key: 'End' });
    const legal = nav.querySelector('.nav-item--legal-peu');
    await waitFor(() => expect(window.location.pathname).toBe(legal.getAttribute('href')));
    expect(document.activeElement).toBe(legal);
    calaixObert();
    fireEvent.keyDown(legal, { key: 'Home' });
    await waitFor(() => expect(window.location.pathname).toBe('/xat'));
    expect(document.activeElement).toBe(xat);
    calaixObert();
  });
});

test('S5 B7 D23 · barra lateral respecta camps, editors, IME, modificadors i modals', async () => {
  await muntaSenseSessio('/xat', async () => {
    const nav = document.getElementById('app-sidebar');
    const input = document.createElement('input');
    const editor = document.createElement('div'); editor.setAttribute('contenteditable', 'true'); editor.tabIndex = 0;
    const modal = document.createElement('div'); modal.setAttribute('role', 'dialog');
    const button = document.createElement('button'); button.className = 'nav-item'; button.textContent = 'Dins del modal'; modal.append(button);
    nav.append(input, editor, modal);
    for (const element of [input, editor, button]) {
      element.focus(); expect(fireEvent.keyDown(element, { key: 'ArrowDown' })).toBe(true);
      expect(document.activeElement).toBe(element); expect(window.location.pathname).toBe('/xat');
    }
    const link = nav.querySelector('a[href="/xat"]');
    link.focus(); expect(fireEvent.keyDown(link, { key: 'ArrowDown', ctrlKey: true })).toBe(true);
    expect(fireEvent.keyDown(link, { key: 'ArrowDown', isComposing: true })).toBe(true);
    expect(window.location.pathname).toBe('/xat');
  });
});

test.each([['ample', 1280, false], ['compacte', 700, true]])('S5 B7 D23 · clic normal (%s) conserva el focus de ruta i, en compacte, tanca el calaix', async (_mode, ample, compacte) => {
  fixaAmpleDeLaClosca(ample);
  await muntaSenseSessio('/xat', async () => {
    const calaix = await obriElCalaixSiEsCompacte(compacte);
    fireEvent.click(document.querySelector('#app-sidebar a[href="/mur"]'));
    await waitFor(() => expect(window.location.pathname).toBe('/mur'));
    if (compacte) await waitFor(() => expect(calaix.open).toBe(false));
    expect(document.activeElement).not.toBe(document.querySelector('#app-sidebar a[href="/mur"]'));
  });
});
