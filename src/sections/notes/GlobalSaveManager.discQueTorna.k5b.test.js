/* K5b-CLR15-01 · IndexedDB que cau a mitja sessió i TORNA (la connexió perduda
   de WebKit en tornar de segon pla, o la quota que s'allibera). La clau passa a
   memòria partint del registre del disc (Gauntlet cl27), però abans cap
   escriptura posterior tornava a tocar el disc: el registre hi quedava congelat
   amb el text vell i la _baseRevision d'abans de la fallada. En recarregar,
   getDraftsForScope el llegia i applyDraft el pintava com a draftConflict
   («Conservar el meu» reenviava el text vell).

   La correcció ha de ser CAS-segura entre pestanyes: el primer pegat (una còpia
   cega de la memòria al disc) xafava el camp d'una altra pestanya i penjava el
   desat amb un disc que penja. Ací, dues instàncies de GlobalSaveManager sobre
   un mateix Map fan de dues pestanyes; cada una té el seu disc, que pot caure. */
import { afterEach, beforeEach, expect, test, vi } from 'vitest';
import { GlobalSaveManager, draftFields } from './GlobalSaveManager.js';

const SCOPE = 'backend:["x"]_persona::u1_global';
const KEY = `${SCOPE}:n`;
const RETROCES = 600000;
const esperaReal = globalThis.setTimeout;
/** Deixa acabar tota la feina de fons (microtasques) sense moure cap rellotge. */
const buida = () => new Promise(resolve => esperaReal(resolve, 0));

let avisos;
beforeEach(() => { avisos = vi.spyOn(console, 'warn').mockImplementation(() => {}); });
afterEach(() => { vi.useRealTimers(); avisos.mockRestore(); });

/** Una pestanya: el seu propi accés (que pot caure o penjar) a un disc compartit.
 * Llegir, transformar i escriure és atòmic, com la transacció de mutateDraft. */
function pestanya(disc) {
  const estat = { falla: false, penja: false };
  const persist = vi.fn(async (key, transform) => {
    if (estat.penja) return new Promise(() => {});
    if (estat.falla) throw new DOMException('Connection to Indexed Database server lost.', 'UnknownError');
    const result = transform(structuredClone(disc.get(key) || {}));
    if (result == null) disc.delete(key); else disc.set(key, structuredClone(result));
    return result;
  });
  const llegeix = async (predicat) =>
    [...disc].filter(([clau]) => predicat(clau)).map(([clau, registre]) => [clau, structuredClone(registre)]);
  const manager = new GlobalSaveManager({
    persist, llegeix, purga: async () => [], delay: 60000, retroces: [RETROCES], finestra: null
  });
  return { estat, persist, manager, disc };
}

const base5 = () => ({ revision: 5 });
const desa = async (_id, cos, revision) => ({ ...cos, revision: revision + 1 });
const errorXarxa = () => Object.assign(new Error('Error de xarxa'), { name: 'ErrorSupabase', status: 0 });

/** «Text vell» ja és al disc; després el disc d'A cau i A escriu «Text nou» en memòria. */
async function abansDeLaFallada(A, update = vi.fn(desa)) {
  void A.manager.enqueue(SCOPE, 'n', 'title', 'Text vell', base5, vi.fn());
  await A.manager.writes.get(KEY);
  expect(draftFields(A.disc.get(KEY))).toEqual({ title: 'Text vell' });
  A.estat.falla = true;
  void A.manager.enqueue(SCOPE, 'n', 'title', 'Text nou', base5, update);
  await A.manager.writes.get(KEY);
  expect(A.manager.estat(SCOPE, 'n').pestanya).toBe(true);
}

test('K5b (1) · el disc torna després de la confirmació: en recarregar no ressuscita «Text vell» com a pendent', async () => {
  vi.useFakeTimers();
  const mapa = new Map();
  const A = pestanya(mapa);
  const update = vi.fn(async () => ({ revision: 6 }));
  await abansDeLaFallada(A, update);
  expect(await A.manager.flush(SCOPE, 'n')).toBe(true);
  expect(update).toHaveBeenCalledWith('n', { title: 'Text nou' }, 5);

  // El disc torna quan ja no hi ha cap tecla més: el reintent de fons l'arregla.
  A.estat.falla = false;
  await vi.advanceTimersByTimeAsync(RETROCES);
  await buida();

  // El que llegiria getDraftsForScope en recarregar (la memòria s'ha perdut).
  const registre = mapa.get(KEY) || {};
  expect(draftFields(registre)).toEqual({});
  expect(registre.title).toBeUndefined();
  expect(registre._baseRevision).toBe(6);
  // Una pestanya nova (recàrrega) no hi veu res pendent, i l'avís d'eixida tampoc.
  expect(await pestanya(mapa).manager.pendentsDe('u1')).toEqual([]);
});

test('K5b (1b) · oblida i clearDraft en memòria arriben al disc que torna', async () => {
  const mapa = new Map();
  const A = pestanya(mapa);
  await abansDeLaFallada(A);
  void A.manager.enqueue(SCOPE, 'm', 'title', 'Un altre vell', base5, vi.fn());
  A.estat.falla = false;
  await A.manager.writes.get(`${SCOPE}:m`);
  A.estat.falla = true;
  void A.manager.enqueue(SCOPE, 'm', 'title', 'Un altre nou', base5, vi.fn());
  await A.manager.writes.get(`${SCOPE}:m`);

  A.estat.falla = false;
  await A.manager.oblida(SCOPE, 'n');
  await A.manager.clearDraft(SCOPE, 'm');
  await buida();
  expect(mapa.has(KEY)).toBe(false);
  expect(draftFields(mapa.get(`${SCOPE}:m`) || {})).toEqual({});
});

test('K5b (2a) · B escriu un camp mentre A, en memòria, tecleja i desa: el camp de B arriba al servidor', async () => {
  const mapa = new Map();
  const A = pestanya(mapa);
  const B = pestanya(mapa);
  const updA = vi.fn(desa);
  await abansDeLaFallada(A, updA);

  const updB = vi.fn(desa);
  const promesaB = B.manager.enqueue(SCOPE, 'n', 'lead', 'Entradeta de B', base5, updB);
  await B.manager.writes.get(KEY);

  A.estat.falla = false;
  void A.manager.enqueue(SCOPE, 'n', 'content', '<p>cos</p>', base5, updA);
  expect(await A.manager.flush(SCOPE, 'n')).toBe(true);
  expect(updA).toHaveBeenCalledWith('n', { title: 'Text nou', content: '<p>cos</p>' }, 5);
  await buida();
  expect(mapa.get(KEY)).toMatchObject({ lead: 'Entradeta de B' });

  expect(await B.manager.flush(SCOPE, 'n')).toBe(true);
  expect(await promesaB).toBe(true);
  expect(updB).toHaveBeenCalledWith('n', expect.objectContaining({ lead: 'Entradeta de B' }), expect.any(Number));
});

test('K5b (2b) · B en reintent per xarxa i A fa només el flush de fons: el reintent de B porta el camp', async () => {
  const mapa = new Map();
  const A = pestanya(mapa);
  const B = pestanya(mapa);
  const updA = vi.fn(desa);
  await abansDeLaFallada(A, updA);

  const updB = vi.fn().mockRejectedValueOnce(errorXarxa()).mockImplementation(desa);
  void B.manager.enqueue(SCOPE, 'n', 'lead', 'Entradeta de B', base5, updB);
  expect(await B.manager.flush(SCOPE, 'n')).toBe(false);
  expect(B.manager.estat(SCOPE, 'n').problema).toMatchObject({ tipus: 'temporal' });

  A.estat.falla = false;
  expect(await A.manager.flush(SCOPE, 'n')).toBe(true);
  expect(updA).toHaveBeenCalledWith('n', { title: 'Text nou' }, 5);
  await buida();

  expect(await B.manager.flush(SCOPE, 'n')).toBe(true);
  expect(updB).toHaveBeenCalledTimes(2);
  expect(updB).toHaveBeenLastCalledWith('n', expect.objectContaining({ lead: 'Entradeta de B' }), expect.any(Number));
});

test('K5b (2c) · si B ha reescrit el mateix camp al disc, A no el toca ni n’avança la base', async () => {
  const mapa = new Map();
  const A = pestanya(mapa);
  const B = pestanya(mapa);
  const updA = vi.fn(async () => ({ revision: 6 }));
  await abansDeLaFallada(A, updA);

  void B.manager.enqueue(SCOPE, 'n', 'title', 'Text de B', base5, vi.fn());
  await B.manager.writes.get(KEY);
  await B.manager.rebaseDraft(SCOPE, 'n', 7);

  A.estat.falla = false;
  expect(await A.manager.flush(SCOPE, 'n')).toBe(true);
  await buida();
  expect(mapa.get(KEY)).toMatchObject({ title: 'Text de B', _baseRevision: 7 });
  B.manager.cancelaCua(KEY);
});

test('K5b (3) · un disc que cau i després penja no penja el desat ni la publicació d’A', async () => {
  const mapa = new Map();
  const A = pestanya(mapa);
  const update = vi.fn(desa);
  void A.manager.enqueue(SCOPE, 'n', 'title', 'Text vell', base5, vi.fn());
  await A.manager.writes.get(KEY);
  A.estat.falla = true;
  const pendent = A.manager.enqueue(SCOPE, 'n', 'title', 'Text nou', base5, update);
  await A.manager.writes.get(KEY);
  // A partir d'ara, el disc d'A ni respon ni falla.
  A.estat.penja = true;

  const PENJAT = Symbol('penjat');
  const limit = (promesa) => Promise.race([promesa, new Promise(resolve => esperaReal(() => resolve(PENJAT), 1000))]);
  expect(await limit(A.manager.flush(SCOPE, 'n'))).toBe(true);
  expect(await limit(pendent)).toBe(true);
  expect(update).toHaveBeenCalledWith('n', { title: 'Text nou' }, 5);

  void A.manager.enqueue(SCOPE, 'n', 'content', '<p>cos</p>', base5, update);
  expect(await limit(A.manager.flush(SCOPE, 'n'))).toBe(true);
  expect(await limit(A.manager.runExclusive(SCOPE, 'n', async () => 'publicada'))).toBe('publicada');
  expect(update).toHaveBeenLastCalledWith('n', { content: '<p>cos</p>' }, 6);
});
