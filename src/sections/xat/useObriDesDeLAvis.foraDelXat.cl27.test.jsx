/* Gauntlet nucli cl27 · troballa 12, esmena del revisor (grup «sw») · El toc
   d'un avís push amb la pàgina de la web FORA del Xat, de punta a punta dins
   de la pàgina: l'oient real del worker (src/pwa/registre.js), el toc real de
   l'adaptador web (src/pwa/adaptadorAvisosPush.js) dins del registre real dels
   avisos, el ReceptorCompartit real (useObriDesDeLAvis i el tros diferit
   SincronitzaAvisosPush) i un router fals que es mou de veres (la ruta del
   router i la de la finestra, que registre.js llig).
   Abans de cl27-12, el worker recarregava la finestra a /xat?obri=no-llegits
   i useObriDesDeLAvis hi entrava pel disparador 'ruta': la llista al moment,
   després /xat/<id> amb replace, i /xat sense candidates o sense sessió. La
   primera correcció hi enviava un 'toc' i la persona es quedava on era. Estes
   proves fixen les pantalles de sempre, ara sense recarregar:
     (a) sense cap conversa candidata → la llista i, resolta, /xat (replace);
     (b) amb la sessió fora → la llista i /xat (replace), sense recarregar el Xat;
     (c) amb la recàrrega penjada → la llista AL MOMENT, i als 8 s el destí;
     (d) una sola candidata → la llista i /xat/<id> (replace).
   I el que no canvia: dins del Xat el toc continua sent un toc, i el toc
   natiu (sense l'esdeveniment de la finestra) també, fora del Xat. */
import { act, cleanup, render } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, test, vi } from 'vitest';

const router = vi.hoisted(() => ({ ruta: '/mur', oients: new Set(), navigate: null }));
const mock = vi.hoisted(() => ({ sessio: null, fils: [], recarrega: null }));
const tros = vi.hoisted(() => ({ muntatges: 0 }));

vi.mock('../../app/contexts/RouterContext', async () => {
  const { useSyncExternalStore } = await import('react');
  const escolta = (fn) => { router.oients.add(fn); return () => { router.oients.delete(fn); }; };
  const llig = () => router.ruta;
  return {
    useLocation: () => {
      const ruta = useSyncExternalStore(escolta, llig, llig);
      const i = ruta.indexOf('?');
      return { pathname: i < 0 ? ruta : ruta.slice(0, i), search: i < 0 ? '' : ruta.slice(i + 1), state: null, hash: '' };
    },
    useNavigate: () => router.navigate
  };
});
vi.mock('../../app/contexts/SessionContext.jsx', () => ({ useSessioOpcional: () => mock.sessio }));
vi.mock('./XatContext', () => ({ useXat: () => ({ chatThreads: mock.fils, recarrega: mock.recarrega, modeDades: 'local' }) }));
vi.mock('./SincronitzaAvisosPush.jsx', async (importOriginal) => {
  const real = await importOriginal();
  return { default: function SincronitzaComptada() { tros.muntatges += 1; return real.default(); } };
});

/* Onada R9 (C3) · El motor del registre, que s'endolla a la façana en avaluar-se (com a l'entrada). */
import '../../config/motorAvisosPushXat.js';
import { registraAvisosPush } from '../../config/avisosPushXat.js';
import { creaAvisosPushWeb } from '../../pwa/adaptadorAvisosPush.js';
import { ESDEVENIMENT_AVIS_XAT, ESDEVENIMENT_OBRI_XAT, MISSATGE_AVIS_XAT, escoltaAvisosDelWorker } from '../../pwa/registre.js';
import ReceptorCompartit from './ReceptorCompartit.jsx';
import { CAMI_AVIS_XAT } from './destiDelAvis.js';
import * as tocForaDelXat from './useTocForaDelXat.js';
import { ESPERA_AVIS_MS } from './useObriDesDeLAvis.js';

/* El router fals es mou de veres: el router i la finestra. */
function vesA(ruta) {
  router.ruta = ruta;
  window.history.replaceState(null, '', ruta);
  for (const fn of [...router.oients]) fn();
}

/* L'adaptador web, amb el seu toc DE DEBÒ (escolta ESDEVENIMENT_AVIS_XAT a la
   finestra); la resta, inert. `tocNatiu` és el toc que arriba al registre
   sense passar per la finestra, com el de l'app nativa. */
let tocNatiu = null;
const web = creaAvisosPushWeb({ esdevenimentToc: ESDEVENIMENT_AVIS_XAT, finestra: window, navegador: {} });
registraAvisosPush({
  tipus: 'web',
  motiu: () => null,
  estat: async () => ({ estat: 'inactiu' }),
  activa: async () => ({ estat: 'actiu' }),
  desactiva: async () => ({ estat: 'inactiu' }),
  sincronitza: async () => ({ estat: 'inactiu' }),
  neteja: async () => {},
  oblida: () => {},
  escoltaToc: (fn) => { tocNatiu = fn; return web.escoltaToc(fn); }
});

/* L'oient real dels missatges del worker, en la finestra de la prova. */
const oientsDelWorker = new Set();
escoltaAvisosDelWorker({
  navegador: { serviceWorker: { addEventListener: (tipus, fn) => { if (tipus === 'message') oientsDelWorker.add(fn); }, removeEventListener: () => {} } },
  finestra: window
});
/* El toc del worker (public/sw.js, avisaLaFinestra): { tipus } i un port. Torna el que la pàgina hi respon. */
function tocDelWorker() {
  const respostes = [];
  const port = { postMessage: (dada) => { respostes.push(dada); } };
  for (const fn of [...oientsDelWorker]) fn({ data: { tipus: MISSATGE_AVIS_XAT }, origin: window.location.origin, ports: [port] });
  return respostes;
}

const fil = (id, noLlegits = 0) => ({ id, noLlegits });
const DINS = Object.freeze({ estat: 'dins', currentUser: { id: 'A' } });
const buida = () => act(async () => { for (let i = 0; i < 8; i += 1) await Promise.resolve(); });
async function munta() {
  render(<ReceptorCompartit />);
  /* El tros diferit es munta quan el registre ja té adaptador. */
  await vi.waitFor(() => expect(tros.muntatges).toBeGreaterThan(0));
  await buida();
  router.navigate.mockClear();
}
async function toca() {
  let respostes = null;
  await act(async () => { respostes = tocDelWorker(); });
  await buida();
  return respostes;
}

beforeEach(() => {
  tros.muntatges = 0;
  mock.sessio = DINS;
  mock.fils = [];
  mock.recarrega = vi.fn(async () => true);
  router.navigate = vi.fn((to) => { if (typeof to === 'string') vesA(to); });
  vesA('/mur');
});
afterEach(() => {
  cleanup();
  vi.useRealTimers();
});

describe('cl27 · el toc d\'un avís amb la pàgina fora del Xat dona les pantalles d\'abans, sense recarregar', () => {
  test('(a) sense cap conversa candidata: la llista al moment i, resolta, /xat amb replace; el registre confirma el toc al worker', async () => {
    mock.fils = [fil('f-1', 0), fil('f-2', 0)];
    await munta();
    const respostes = await toca();
    expect(respostes).toEqual([true]);
    expect(router.navigate.mock.calls).toEqual([[CAMI_AVIS_XAT], ['/xat', { replace: true }]]);
    expect(mock.recarrega).toHaveBeenCalledTimes(1);
    expect(router.ruta).toBe('/xat');
  });

  test('(b) amb la sessió fora: la llista i /xat amb replace, sense recarregar el Xat', async () => {
    mock.sessio = { estat: 'fora', currentUser: null };
    mock.fils = [fil('f-1', 3)];
    await munta();
    const respostes = await toca();
    expect(respostes).toEqual([true]);
    expect(router.navigate.mock.calls).toEqual([[CAMI_AVIS_XAT], ['/xat', { replace: true }]]);
    expect(mock.recarrega).not.toHaveBeenCalled();
    expect(router.ruta).toBe('/xat');
  });

  test('(c) amb la recàrrega penjada: la llista AL MOMENT (no es queda al Mur) i, als 8 s, el destí amb la llista que hi ha', async () => {
    mock.recarrega = vi.fn(() => new Promise(() => {}));
    mock.fils = [fil('f-1', 1)];
    await munta();
    vi.useFakeTimers();
    const respostes = await toca();
    expect(respostes).toEqual([true]);
    expect(router.ruta).toBe(CAMI_AVIS_XAT);
    expect(router.navigate.mock.calls).toEqual([[CAMI_AVIS_XAT]]);
    await act(async () => { await vi.advanceTimersByTimeAsync(ESPERA_AVIS_MS - 10); });
    expect(router.navigate).toHaveBeenCalledTimes(1);
    await act(async () => { await vi.advanceTimersByTimeAsync(20); });
    expect(router.navigate.mock.calls).toEqual([[CAMI_AVIS_XAT], ['/xat/f-1', { replace: true }]]);
  });

  test('(d) una sola conversa candidata: la llista i /xat/<id codificat> amb replace (la ruta neutra no queda a l\'historial)', async () => {
    mock.fils = [fil('f 1', 2), fil('f-2', 0)];
    await munta();
    const respostes = await toca();
    expect(respostes).toEqual([true]);
    expect(router.navigate.mock.calls).toEqual([[CAMI_AVIS_XAT], ['/xat/f%201', { replace: true }]]);
    expect(mock.recarrega).toHaveBeenCalledTimes(1);
  });
});

describe('cl27 · la paritat dels noms escrits al tros diferit', () => {
  test('useTocForaDelXat.js escolta l\'esdeveniment que dispara registre.js i porta a la ruta neutra de destiDelAvis.js (i de public/sw.js)', () => {
    expect(tocForaDelXat.ESDEVENIMENT_OBRI_XAT).toBe(ESDEVENIMENT_OBRI_XAT);
    expect(tocForaDelXat.CAMI_AVIS_XAT).toBe(CAMI_AVIS_XAT);
  });
});

describe('cl27 · el que no canvia', () => {
  test('dins del Xat, el toc continua sent un toc: sense cap no llegit, la persona es queda on és', async () => {
    vesA('/xat/123');
    mock.fils = [fil('123', 0)];
    await munta();
    const respostes = await toca();
    expect(respostes).toEqual([true]);
    expect(mock.recarrega).toHaveBeenCalledTimes(1);
    expect(router.navigate).not.toHaveBeenCalled();
    expect(router.ruta).toBe('/xat/123');
  });

  test('el toc natiu (sense l\'esdeveniment de la finestra) fora del Xat continua sent un toc: cap ruta neutra', async () => {
    mock.fils = [fil('f-2', 1)];
    await munta();
    await act(async () => { tocNatiu({}); });
    await buida();
    expect(router.navigate.mock.calls).toEqual([['/xat/f-2', undefined]]);
  });
});
