/* Gauntlet cl27 (troballa 5) · El PATCH de l'autodesat arriba al servidor
   (COMMIT, revisió 3→4) però la resposta es perd (temps esgotat o tall de
   xarxa). El reintent porta la base vella (3): abans no tocava cap fila i
   eixia un 409 que la cua convertia en un conflicte D01 fals, amb «Descartar
   el meu esborrany» capaç d'esborrar el que s'havia escrit després. Ara, si
   la nota és just a la revisió següent i té els valors del lot perdut, el
   canvi era el nostre: es torna a enviar damunt d'eixa revisió. Un canvi
   d'un altre dispositiu continua sent un conflicte. */
import { beforeEach, expect, test, vi } from 'vitest';

const mocks = vi.hoisted(() => ({ request: vi.fn(), user: { id: '11111111-1111-4111-8111-111111111111' } }));
vi.mock('./runtime.js', () => ({
  request: (...args) => mocks.request(...args),
  getResolvedConfig: config => ({ hasSupabaseConfig: true, runtimeDataMode: 'remote', ...config }),
  getCurrentUser: () => mocks.user,
  generateUUID: () => '22222222-2222-4222-8222-222222222222',
  ErrorSupabase: class extends Error { constructor(message, status) { super(message); this.status = status; } }
}));
import { updateNote } from './notes.js';
import { GlobalSaveManager } from '../../sections/notes/GlobalSaveManager.js';

const config = { tenantId: '33333333-3333-4333-8333-333333333333' };
const NOTA = '44444444-4444-4444-8444-444444444444';
const temps = () => Object.assign(new Error('La petició ha trigat massa temps.'), { name: 'TimeoutError' });

/** Un PostgREST mínim: PATCH amb revision=eq.N, el trigger suma 1. */
function servidor({ commitISenseResposta = 1 } = {}) {
  const fila = { id: NOTA, title: 'Fira', content: '<p>vell</p>', revision: 3 };
  let perdudes = commitISenseResposta;
  mocks.request.mockImplementation(async (ruta, _config, opcions = {}) => {
    if (opcions.method === 'PATCH') {
      if (Number(/revision=eq\.(\d+)/.exec(ruta)?.[1]) !== fila.revision) return [];
      Object.assign(fila, opcions.body);
      fila.revision += 1;
      if (perdudes > 0) { perdudes -= 1; throw temps(); }
      return [{ ...fila }];
    }
    return [{ ...fila }];
  });
  return fila;
}

beforeEach(() => mocks.request.mockReset());

test('el reintent idèntic d’un PATCH amb l’ACK perdut no és cap conflicte', async () => {
  const fila = servidor();
  await expect(updateNote(NOTA, { content: '<p>A</p>' }, 3, config)).rejects.toMatchObject({ name: 'TimeoutError' });
  expect(fila.revision).toBe(4);
  const desada = await updateNote(NOTA, { content: '<p>A</p>' }, 3, config);
  expect(desada).toMatchObject({ content: '<p>A</p>' });
  expect(desada.revision).toBeGreaterThan(4);
});

test('el text escrit durant la petició perduda ix damunt del lot perdut, sense 409', async () => {
  const fila = servidor();
  await expect(updateNote(NOTA, { content: '<p>A</p>' }, 3, config)).rejects.toMatchObject({ name: 'TimeoutError' });
  const desada = await updateNote(NOTA, { content: '<p>A</p><p>dos paràgrafs nous</p>' }, 3, config);
  expect(desada).toMatchObject({ content: '<p>A</p><p>dos paràgrafs nous</p>', revision: 5 });
  expect(fila.content).toBe('<p>A</p><p>dos paràgrafs nous</p>');
});

test('si la lectura de verificació també es talla, el lot perdut es recorda per al reintent següent', async () => {
  servidor();
  await expect(updateNote(NOTA, { content: '<p>A</p>' }, 3, config)).rejects.toMatchObject({ name: 'TimeoutError' });
  const real = mocks.request.getMockImplementation();
  mocks.request
    .mockImplementationOnce(real) // el PATCH amb la base vella: cap fila
    .mockImplementationOnce(async () => { throw temps(); }); // la verificació es talla
  await expect(updateNote(NOTA, { content: '<p>A</p>' }, 3, config)).rejects.toMatchObject({ name: 'TimeoutError' });
  const desada = await updateNote(NOTA, { content: '<p>A</p>' }, 3, config);
  expect(desada).toMatchObject({ content: '<p>A</p>' });
});

test('si el lot perdut no va arribar i un altre dispositiu ha escrit, continua sent un 409', async () => {
  const fila = servidor({ commitISenseResposta: 0 });
  mocks.request.mockImplementationOnce(async () => { throw temps(); }); // tall ABANS del COMMIT
  await expect(updateNote(NOTA, { content: '<p>A</p>' }, 3, config)).rejects.toMatchObject({ name: 'TimeoutError' });
  Object.assign(fila, { content: '<p>Un altre dispositiu</p>', revision: 4 });
  await expect(updateNote(NOTA, { content: '<p>A</p>' }, 3, config)).rejects.toMatchObject({ status: 409 });
  expect(fila.content).toBe('<p>Un altre dispositiu</p>');
});

test('si després del lot perdut un altre dispositiu ha tornat a escriure, continua sent un 409', async () => {
  const fila = servidor();
  await expect(updateNote(NOTA, { content: '<p>A</p>' }, 3, config)).rejects.toMatchObject({ name: 'TimeoutError' });
  Object.assign(fila, { title: 'Altre', revision: 5 });
  await expect(updateNote(NOTA, { content: '<p>A</p>' }, 3, config)).rejects.toMatchObject({ status: 409 });
});

test('integrat amb la cua de Notes: cap conflicte i la base avança a la revisió desada', async () => {
  const fila = servidor();
  const disc = new Map();
  const persist = async (key, transform) => {
    const result = transform(structuredClone(disc.get(key) || {}));
    if (result == null) disc.delete(key); else disc.set(key, structuredClone(result));
    return result;
  };
  const manager = new GlobalSaveManager({ persist, delay: 60000, retroces: [600000], finestra: null });
  const update = (id, cos, revisio) => updateNote(id, cos, revisio, config);
  const toast = vi.fn();
  void manager.enqueue('ambit', NOTA, 'content', '<p>A</p>', () => ({ revision: 3 }), update, vi.fn(), toast);
  expect(await manager.flush('ambit', NOTA)).toBe(false);
  expect(manager.estat('ambit', NOTA).problema?.tipus).toBe('temporal');

  void manager.enqueue('ambit', NOTA, 'content', '<p>A</p><p>dos paràgrafs nous</p>', () => ({ revision: 3 }), update, vi.fn(), toast);
  expect(await manager.flush('ambit', NOTA)).toBe(true);
  expect(manager.estat('ambit', NOTA).problema).toBeNull();
  expect(toast).not.toHaveBeenCalledWith(expect.stringContaining('Conflicte'), 'error');
  expect(fila).toMatchObject({ content: '<p>A</p><p>dos paràgrafs nous</p>', revision: 5 });
  expect(disc.get(`ambit:${NOTA}`)).toMatchObject({ _baseRevision: 5, _fieldVersions: {} });
});

/* Esmena del revisor · També es perd l'ACK del re-PATCH intern (damunt de la
   revisió 4): la cua no avança la base i torna a enviar amb la 3. El lot
   perdut es recorda respecte d'eixa base, no de la revisió del re-PATCH. */
test('dos ACK perduts seguits: el tercer reintent amb la base de la cua tampoc no és cap conflicte', async () => {
  const fila = servidor({ commitISenseResposta: 2 });
  await expect(updateNote(NOTA, { content: '<p>A</p>' }, 3, config)).rejects.toMatchObject({ name: 'TimeoutError' });
  await expect(updateNote(NOTA, { content: '<p>A</p><p>B</p>' }, 3, config)).rejects.toMatchObject({ name: 'TimeoutError' });
  expect(fila).toMatchObject({ content: '<p>A</p><p>B</p>', revision: 5 });
  const desada = await updateNote(NOTA, { content: '<p>A</p><p>B</p>' }, 3, config);
  expect(desada).toMatchObject({ content: '<p>A</p><p>B</p>', revision: 6 });
});

test('dos ACK perduts seguits i, després, un altre dispositiu escriu: continua sent un 409', async () => {
  const fila = servidor({ commitISenseResposta: 2 });
  await expect(updateNote(NOTA, { content: '<p>A</p>' }, 3, config)).rejects.toMatchObject({ name: 'TimeoutError' });
  await expect(updateNote(NOTA, { content: '<p>A</p><p>B</p>' }, 3, config)).rejects.toMatchObject({ name: 'TimeoutError' });
  Object.assign(fila, { title: 'Altre', revision: 6 });
  await expect(updateNote(NOTA, { content: '<p>A</p><p>B</p>' }, 3, config)).rejects.toMatchObject({ status: 409 });
  expect(fila).toMatchObject({ title: 'Altre', revision: 6 });
});

test('integrat amb la cua de Notes: dos ACK perduts seguits no acaben en un D01 fals', async () => {
  const fila = servidor({ commitISenseResposta: 2 });
  const disc = new Map();
  const persist = async (key, transform) => {
    const result = transform(structuredClone(disc.get(key) || {}));
    if (result == null) disc.delete(key); else disc.set(key, structuredClone(result));
    return result;
  };
  const manager = new GlobalSaveManager({ persist, delay: 60000, retroces: [600000], finestra: null });
  const update = (id, cos, revisio) => updateNote(id, cos, revisio, config);
  const toast = vi.fn();
  void manager.enqueue('ambit', NOTA, 'content', '<p>A</p>', () => ({ revision: 3 }), update, vi.fn(), toast);
  expect(await manager.flush('ambit', NOTA)).toBe(false);
  void manager.enqueue('ambit', NOTA, 'content', '<p>A</p><p>B</p>', () => ({ revision: 3 }), update, vi.fn(), toast);
  expect(await manager.flush('ambit', NOTA)).toBe(false);
  expect(manager.estat('ambit', NOTA).problema?.tipus).toBe('temporal');

  expect(await manager.flush('ambit', NOTA)).toBe(true);
  expect(manager.estat('ambit', NOTA).problema).toBeNull();
  expect(toast).not.toHaveBeenCalledWith(expect.stringContaining('Conflicte'), 'error');
  expect(fila).toMatchObject({ content: '<p>A</p><p>B</p>', revision: 6 });
  expect(disc.get(`ambit:${NOTA}`)).toMatchObject({ _baseRevision: 6, _fieldVersions: {} });
});
