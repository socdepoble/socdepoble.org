/* Gauntlet cl27 (troballa 7) · «Borrar per sempre» que falla (sense xarxa,
   5xx o 409): el toast diu «Continua on estava», i és veritat. L'esborrany
   pendent (disc i cua) es conserva fins que el servidor confirma l'esborrat:
   en recarregar, en eixir o si després es tria la paperera, el canvi fet
   sense cobertura no s'ha perdut. Si l'esborrat va bé, el registre i la cua
   s'obliden com abans. */
import { creaIdbFalsEstructurat } from '../../../tests/helpers/idbFalsEstructurat.js';
import { renderHook, act, cleanup } from '@testing-library/react';
import { afterEach, beforeEach, expect, test, vi } from 'vitest';

const mocks = vi.hoisted(() => ({
  update: vi.fn(), toast: vi.fn(), mou: vi.fn(), esborra: vi.fn(), notes: [], records: new Map(), abansDeRetira: null
}));
vi.mock('./NotesDataContext', () => ({ useNotesData: () => ({
  notes: mocks.notes, noteFolders: [], scopeKey: 'tenant-user', workspaceKey: 'session', config: { tenantId: 'tenant' },
  status: 'ready', updateNote: mocks.update, confirmaPublicacioNota: vi.fn(), mouNota: mocks.mou, esborraNota: mocks.esborra
}) }));
vi.mock('../../app/contexts/UIContext', () => ({
  useUIState: () => ({ locale: 'ca', externalConfig: {} }),
  useUIActions: () => ({ normalizeSearchText: s => s, t: (_key, fallback) => fallback })
}));
vi.mock('@/components/universal/NotificationContext.jsx', () => ({ useToast: () => ({ showToast: mocks.toast }) }));
vi.mock('../mur/MurContext', () => ({ useMur: () => ({ sendSectionSubmission: vi.fn() }) }));
vi.mock('../../app/contexts/IdentitatContext.jsx', () => ({ useIdentitat: () => ({ actor: null }) }));
vi.mock('../../app/contexts/SessionContext.jsx', () => ({ useSession: () => ({ currentUser: null }) }));
vi.mock('../../data/backendPort.js', () => ({ promoteToPublic: vi.fn(), teCapacitat: () => false }));
vi.mock('./GlobalSaveManager.js', async importOriginal => {
  const actual = await importOriginal();
  const persist = async (key, transform) => {
    const next = transform(structuredClone(mocks.records.get(key) || {}));
    if (next == null) mocks.records.delete(key); else mocks.records.set(key, structuredClone(next));
    return next;
  };
  return { ...actual, bgSaveManager: new actual.GlobalSaveManager({ persist, delay: 60000, retroces: [600000], finestra: null }) };
});
// El diari de publicacions de sempre; una prova pot fer esperar el seu `retira`.
vi.mock('./actesPublicacio.js', async importOriginal => {
  const actual = await importOriginal();
  return { ...actual, creaDiariPublicacions: (...args) => {
    const diari = actual.creaDiariPublicacions(...args);
    return { ...diari, retira: async (...a) => { await mocks.abansDeRetira?.(); return diari.retira(...a); } };
  } };
});
import { NotesProvider, useNotes } from './NotesContext';
import { bgSaveManager, draftFields } from './GlobalSaveManager.js';

const KEY = 'tenant-user:n';
const errorXarxa = () => Object.assign(new Error('Error de xarxa'), { name: 'ErrorSupabase', status: 0 });

afterEach(() => { bgSaveManager.cancelaCua(KEY); cleanup(); });
beforeEach(() => {
  globalThis.indexedDB = creaIdbFalsEstructurat();
  mocks.records.clear();
  mocks.abansDeRetira = null;
  mocks.notes = [{ id: 'n', title: 'Fira', lead: 'vella', revision: 3 }];
  mocks.toast.mockReset();
  mocks.mou.mockReset();
  mocks.esborra.mockReset();
  mocks.update.mockReset().mockRejectedValue(errorXarxa());
});

/** Sense cobertura: l'entradilla nova queda pendent al disc i a la cua. */
async function ambEntradillaPendent() {
  const hook = renderHook(useNotes, { wrapper: NotesProvider });
  await act(async () => {
    hook.result.current.setLocalNoteField('n', 'lead', 'nova');
    expect(await bgSaveManager.flush('tenant-user', 'n')).toBe(false);
  });
  expect(draftFields(mocks.records.get(KEY))).toEqual({ lead: 'nova' });
  expect(bgSaveManager.queues.has(KEY)).toBe(true);
  return hook;
}

test('un esborrat definitiu fallit conserva l’esborrany pendent al disc i a la cua', async () => {
  const { result } = await ambEntradillaPendent();
  mocks.esborra.mockRejectedValueOnce(errorXarxa());
  await act(async () => { expect(await result.current.esborraNota({ id: 'n', revision: 3 })).toBe(false); });
  expect(mocks.toast).toHaveBeenCalledWith('No s’ha pogut borrar la nota. Continua on estava.', 'error');
  // El lot tornat a la cua es reintenta de seguida; s'espera que acabe.
  await act(async () => { await new Promise(r => setTimeout(r, 0)); await bgSaveManager.locks.get(KEY); });

  expect(result.current.notes.find(n => n.id === 'n').lead).toBe('nova');
  expect(draftFields(mocks.records.get(KEY) || {})).toEqual({ lead: 'nova' });
  expect(bgSaveManager.queues.has(KEY)).toBe(true);
  expect(bgSaveManager.estat('tenant-user', 'n').estat).not.toBe('net');
});

test('després de l’esborrat fallit, «Guardar durant 30 dies» sense xarxa tampoc no perd l’entradilla', async () => {
  const { result } = await ambEntradillaPendent();
  mocks.esborra.mockRejectedValueOnce(errorXarxa());
  await act(async () => { await result.current.esborraNota({ id: 'n', revision: 3 }); });
  await act(async () => { expect(await result.current.mouNota({ id: 'n', revision: 3 }, 'paperera')).toBe(false); });
  expect(mocks.mou).not.toHaveBeenCalled();
  expect(draftFields(mocks.records.get(KEY) || {})).toEqual({ lead: 'nova' });
});

test('el lot pendent no s’envia a la nota esborrada encara que el seu temporitzador salte mentre l’esborrat espera un desat en curs', async () => {
  let acaba;
  mocks.update.mockReset().mockImplementationOnce(() => new Promise(r => { acaba = r; }));
  const { result } = renderHook(useNotes, { wrapper: NotesProvider });
  let enCurs;
  await act(async () => {
    result.current.setLocalNoteField('n', 'lead', 'nova');
    enCurs = bgSaveManager.flush('tenant-user', 'n');
    await new Promise(r => setTimeout(r, 0));
    result.current.setLocalNoteField('n', 'title', 'Fira 2');
  });
  expect(mocks.update).toHaveBeenCalledTimes(1);
  expect(bgSaveManager.queues.has(KEY)).toBe(true);
  mocks.esborra.mockResolvedValueOnce({ id: 'n' });
  await act(async () => {
    const esborrat = result.current.esborraNota({ id: 'n', revision: 3 });
    void bgSaveManager.flush('tenant-user', 'n'); // el temporitzador del lot salta ara
    acaba({ id: 'n', lead: 'nova', revision: 4 });
    expect(await esborrat).toBe(true);
    await enCurs;
  });
  await act(async () => { await new Promise(r => setTimeout(r, 0)); await bgSaveManager.locks.get(KEY); });
  expect(mocks.update).toHaveBeenCalledTimes(1);
  expect(mocks.esborra).toHaveBeenCalledWith('n', 4);
  expect(mocks.records.has(KEY)).toBe(false);
});

test('un esborrat definitiu confirmat oblida el registre i la cua, sense cap desat posterior', async () => {
  const { result } = await ambEntradillaPendent();
  mocks.esborra.mockResolvedValueOnce({ id: 'n' });
  const intents = mocks.update.mock.calls.length;
  await act(async () => { expect(await result.current.esborraNota({ id: 'n', revision: 3 })).toBe(true); });
  expect(mocks.esborra).toHaveBeenCalledWith('n', 3);
  expect(mocks.records.has(KEY)).toBe(false);
  expect(bgSaveManager.queues.has(KEY)).toBe(false);
  expect(bgSaveManager.estat('tenant-user', 'n').estat).toBe('net');
  expect(mocks.update.mock.calls.length).toBe(intents);
});

/* Esmena del revisor · El desat en curs falla i torna a la cua el seu lot, amb
   la instantània VELLA (només l'entradilla). El lot cancel·lat en el clic és més
   nou i porta també el títol escrit mentre el desat era en vol: és el que s'ha
   de tornar a enviar si l'esborrat falla, i la ploma no pot dir «net» amb el
   títol encara al disc. */
test('esborrat fallit amb un desat en curs que també falla: el lot tornat porta també els camps escrits mentrestant', async () => {
  let falla;
  mocks.update.mockReset()
    .mockImplementationOnce(() => new Promise((_, rebutja) => { falla = rebutja; }))
    .mockImplementation(async (id, cos, revisio) => ({ id, ...cos, revision: revisio + 1 }));
  const { result } = renderHook(useNotes, { wrapper: NotesProvider });
  let enCurs;
  await act(async () => {
    result.current.setLocalNoteField('n', 'lead', 'nova');
    enCurs = bgSaveManager.flush('tenant-user', 'n');
    await new Promise(r => setTimeout(r, 0));
    result.current.setLocalNoteField('n', 'title', 'Fira 2');
  });
  expect(mocks.update).toHaveBeenCalledTimes(1);
  mocks.esborra.mockRejectedValueOnce(errorXarxa());
  await act(async () => {
    const esborrat = result.current.esborraNota({ id: 'n', revision: 3 });
    falla(errorXarxa());
    expect(await esborrat).toBe(false);
    await enCurs;
  });
  await act(async () => { await new Promise(r => setTimeout(r, 0)); await bgSaveManager.locks.get(KEY); });

  expect(mocks.update).toHaveBeenCalledTimes(2);
  expect(mocks.update).toHaveBeenLastCalledWith('n', { lead: 'nova', title: 'Fira 2' }, 3);
  expect(draftFields(mocks.records.get(KEY) || {})).toEqual({});
  expect(bgSaveManager.estat('tenant-user', 'n').estat).toBe('net');
});

/* Esmena del revisor · Confirmat l'esborrat, l'esborrany s'oblida abans de
   cap espera: una pàgina d'una càrrega en vol, llegida abans de l'esborrat,
   pot cridar repren mentre el diari retira la publicació, i no ha de trobar
   cap camp al disc que envie un PATCH a la nota esborrada. */
test('després d’un esborrat confirmat, un repren tardà no envia cap PATCH a la nota esborrada', async () => {
  const { result } = await ambEntradillaPendent();
  mocks.esborra.mockResolvedValueOnce({ id: 'n' });
  let obri;
  mocks.abansDeRetira = () => new Promise(r => { obri = r; });
  const intents = mocks.update.mock.calls.length;
  await act(async () => {
    const esborrat = result.current.esborraNota({ id: 'n', revision: 3 });
    await vi.waitFor(() => expect(obri).toBeTypeOf('function'));
    // La pàgina vella arriba ara: reprenEsborranys crida repren.
    bgSaveManager.repren('tenant-user', 'n', { update: mocks.update, getBase: () => ({ revision: 3 }) });
    await new Promise(r => setTimeout(r, 0));
    await bgSaveManager.locks.get(KEY);
    obri();
    expect(await esborrat).toBe(true);
  });
  await act(async () => { await new Promise(r => setTimeout(r, 0)); await bgSaveManager.locks.get(KEY); });

  expect(mocks.update.mock.calls.length).toBe(intents);
  expect(draftFields(mocks.records.get(KEY) || {})).toEqual({});
});
