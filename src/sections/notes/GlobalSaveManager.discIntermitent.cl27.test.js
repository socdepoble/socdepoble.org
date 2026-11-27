/* Gauntlet cl27 (troballa 4) · IndexedDB que cau a MITJA sessió (quota plena,
   o la connexió perduda de WebKit en tornar de segon pla). La clau passa a
   memòria, però partint del registre que ja era al disc: els camps pendents
   que el disc guardava (el títol escrit abans) continuen eixint cap al
   servidor, l'avís d'eixida els veu i la ploma no diu «net» abans d'hora. */
import { afterEach, beforeEach, expect, test, vi } from 'vitest';
import { GlobalSaveManager, draftFields } from './GlobalSaveManager.js';

const SCOPE = 'backend:["x"]_persona::u1_global';
const KEY = `${SCOPE}:n`;

let avisos;
beforeEach(() => { avisos = vi.spyOn(console, 'warn').mockImplementation(() => {}); });
afterEach(() => { avisos.mockRestore(); });

/** Un disc que funciona fins que `falla` és cert; la lectura continua (quota). */
function muntatge({ lecturaFalla = false } = {}) {
  const disc = new Map();
  const estat = { falla: false };
  const persist = async (key, transform) => {
    if (estat.falla) throw new DOMException('Connection to Indexed Database server lost.', 'UnknownError');
    const result = transform(structuredClone(disc.get(key) || {}));
    if (result == null) disc.delete(key); else disc.set(key, structuredClone(result));
    return result;
  };
  const llegeix = async (predicat) => {
    if (lecturaFalla) throw new DOMException('Connection lost.', 'UnknownError');
    return [...disc].filter(([clau]) => predicat(clau)).map(([clau, registre]) => [clau, structuredClone(registre)]);
  };
  const purga = async (predicat) => {
    const claus = [...disc.keys()].filter(predicat);
    claus.forEach(clau => disc.delete(clau));
    return claus;
  };
  const manager = new GlobalSaveManager({ persist, llegeix, purga, delay: 60000, retroces: [600000], finestra: null });
  return { disc, estat, manager };
}

const base3 = () => ({ revision: 3 });
const desa = async (_id, cos, revision) => ({ ...cos, revision: revision + 1 });
const errorXarxa = () => Object.assign(new Error('Error de xarxa'), { name: 'ErrorSupabase', status: 0 });

test('el títol que ja era al disc ix amb la tecla següent quan el disc cau', async () => {
  const { disc, estat, manager } = muntatge();
  const update = vi.fn(desa);
  void manager.enqueue(SCOPE, 'n', 'title', 'Fira de la tomaca', base3, update);
  await manager.writes.get(KEY);
  expect(draftFields(disc.get(KEY))).toEqual({ title: 'Fira de la tomaca' });

  estat.falla = true;
  void manager.enqueue(SCOPE, 'n', 'content', '<p>cos</p>', base3, update);
  expect(await manager.flush(SCOPE, 'n')).toBe(true);
  expect(update).toHaveBeenCalledTimes(1);
  expect(update).toHaveBeenCalledWith('n', { title: 'Fira de la tomaca', content: '<p>cos</p>' }, 3);
});

test('mentre no arriba al servidor, l’avís d’eixida veu els dos camps i la ploma no diu «net»', async () => {
  const { estat, manager } = muntatge();
  const update = vi.fn(async () => { throw errorXarxa(); });
  void manager.enqueue(SCOPE, 'n', 'title', 'Fira de la tomaca', base3, update);
  await manager.writes.get(KEY);
  estat.falla = true;
  void manager.enqueue(SCOPE, 'n', 'content', '<p>cos</p>', base3, update);
  expect(await manager.flush(SCOPE, 'n')).toBe(false);

  expect(update).toHaveBeenCalledWith('n', { title: 'Fira de la tomaca', content: '<p>cos</p>' }, 3);
  expect(await manager.pendentsDe('u1')).toEqual([{ entitat: 'nota', id: 'n', camps: ['title', 'content'] }]);
  expect(manager.estat(SCOPE, 'n').estat).not.toBe('net');
  manager.cancelaCua(KEY);
});

test('si el disc tampoc no es pot llegir, la clau continua en memòria com abans (sense trencar el desat)', async () => {
  const { estat, manager } = muntatge({ lecturaFalla: true });
  const update = vi.fn(desa);
  estat.falla = true;
  void manager.enqueue(SCOPE, 'n', 'title', 'Només ací', base3, update);
  expect(await manager.flush(SCOPE, 'n')).toBe(true);
  expect(update).toHaveBeenCalledWith('n', { title: 'Només ací' }, 3);
  expect(manager.estat(SCOPE, 'n').pestanya).toBe(true);
});
