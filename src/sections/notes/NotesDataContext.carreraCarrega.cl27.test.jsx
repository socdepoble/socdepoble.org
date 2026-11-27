/* Gauntlet cl27 (troballa 3) · Una pàgina de la llista llegida ABANS d'una
   creació o d'una retirada confirmades no les desfà: ni la pàgina final
   («completa») esborra la nota acabada de crear, ni cap pàgina vella torna a
   pintar la nota enviada a la paperera. Una creació confirmada ABANS de
   començar la càrrega continua sotmesa a la pàgina completa (el servidor mana). */
import { renderHook, act, waitFor, cleanup } from '@testing-library/react';
import { afterEach, beforeEach, expect, test, vi } from 'vitest';
import { NotesDataProvider, useNotesData } from './NotesDataContext';

const TENANT = '00000000-0000-4000-8000-0000000000a1';
const CONFIG = { tenantId: TENANT };

const mocks = vi.hoisted(() => ({
  loadNotes: vi.fn(),
  createNote: vi.fn(),
  updateNote: vi.fn(),
  mouNota: vi.fn(),
  esborraNota: vi.fn(),
  getCurrentUser: vi.fn(),
  getDefaultUserId: vi.fn(),
  getRuntimeDataMode: vi.fn(),
  quanLlest: vi.fn(),
  getDraftsForScope: vi.fn(),
  repren: vi.fn()
}));

vi.mock('../../data/backendPort.js', () => ({
  loadNotes: mocks.loadNotes,
  createNote: mocks.createNote,
  updateNote: mocks.updateNote,
  mouNota: mocks.mouNota,
  esborraNota: mocks.esborraNota,
  getCurrentUser: mocks.getCurrentUser,
  getDefaultUserId: mocks.getDefaultUserId,
  getRuntimeDataMode: mocks.getRuntimeDataMode
}));
vi.mock('../../app/contexts/IdentitatContext.jsx', () => ({
  useIdentitat: () => ({ actorId: 'user', actorKey: 'user' })
}));
vi.mock('../../app/contexts/SessionContext.jsx', () => ({
  useSession: () => ({ generacio: 1, currentUser: { id: 'user' }, estat: 'dins' })
}));
vi.mock('../../host.js', () => ({ quanLlest: mocks.quanLlest }));
vi.mock('./GlobalSaveManager.js', () => ({
  getDraftsForScope: mocks.getDraftsForScope,
  draftFields: draft => Object.fromEntries(Object.entries(draft).filter(([key]) => !key.startsWith('_'))),
  bgSaveManager: { repren: mocks.repren }
}));
vi.mock('../../data/identitat.js', async importOriginal => ({
  ...await importOriginal(),
  entradaSessio: () => 0
}));

const A = { id: 'A', title: 'Nota A', revision: 1 };
const COMPLETA_A = { notes: [A], noteFolders: [], notesComplete: true };
const ids = result => result.current.notes.map(n => n.id);
const wrapper = ({ children }) => <NotesDataProvider config={CONFIG}>{children}</NotesDataProvider>;

afterEach(cleanup);
beforeEach(() => {
  vi.resetAllMocks();
  mocks.getCurrentUser.mockReturnValue({ id: 'user' });
  mocks.getDefaultUserId.mockReturnValue('usuari-seed');
  mocks.getRuntimeDataMode.mockReturnValue('remote');
  mocks.quanLlest.mockResolvedValue(undefined);
  mocks.getDraftsForScope.mockResolvedValue({});
});

/** Primera càrrega [A] completa; després, una recàrrega amb la pàgina en vol. */
async function ambRecarregaEnVol() {
  let resol;
  mocks.loadNotes
    .mockResolvedValueOnce(COMPLETA_A)
    .mockImplementationOnce(() => new Promise(r => { resol = r; }));
  const hook = renderHook(useNotesData, { wrapper });
  await waitFor(() => expect(hook.result.current.status).toBe('ready'));
  act(() => { hook.result.current.refresh(); });
  await waitFor(() => expect(mocks.loadNotes).toHaveBeenCalledTimes(2));
  return { ...hook, resolPagina: pagina => act(async () => { resol(pagina); }) };
}

test('(a) una nota creada durant la càrrega no desapareix amb la pàgina completa llegida abans', async () => {
  const { result, resolPagina } = await ambRecarregaEnVol();
  mocks.createNote.mockResolvedValueOnce({ id: 'B', title: '', revision: 1 });
  await act(async () => { await result.current.creaNota({ id: 'B' }); });
  expect(ids(result)).toContain('B');

  await resolPagina(COMPLETA_A);
  await waitFor(() => expect(result.current.status).toBe('ready'));
  expect(result.current.notesComplete).toBe(true);
  expect(ids(result)).toEqual(['B', 'A']);
});

test('(a) si la pàgina completa ja porta la nota creada, no es duplica i mana la fila del servidor', async () => {
  const { result, resolPagina } = await ambRecarregaEnVol();
  mocks.createNote.mockResolvedValueOnce({ id: 'B', title: '', revision: 1 });
  await act(async () => { await result.current.creaNota({ id: 'B' }); });
  await resolPagina({ notes: [{ id: 'B', title: 'Servidor', revision: 2 }, A], noteFolders: [], notesComplete: true });
  await waitFor(() => expect(result.current.status).toBe('ready'));
  expect(ids(result)).toEqual(['B', 'A']);
  expect(result.current.notes[0]).toMatchObject({ title: 'Servidor', revision: 2 });
});

test('(b) una nota enviada a la paperera durant la càrrega no torna amb la pàgina vella', async () => {
  const { result, resolPagina } = await ambRecarregaEnVol();
  mocks.mouNota.mockResolvedValueOnce({ id: 'A', revision: 2, estat: 'paperera' });
  await act(async () => { await result.current.mouNota('A', 'paperera', 1); });
  expect(ids(result)).toEqual([]);

  await resolPagina(COMPLETA_A);
  await waitFor(() => expect(result.current.status).toBe('ready'));
  expect(ids(result)).not.toContain('A');
});

test('(b) amb diverses pàgines, la nota retirada no torna en cap pàgina posterior', async () => {
  let segona;
  mocks.loadNotes
    .mockResolvedValueOnce({ notes: [A], noteFolders: [], notesComplete: false, nextCursor: 'c1' })
    .mockResolvedValueOnce({ notes: [A], noteFolders: [], notesComplete: false, nextCursor: 'c1' })
    .mockImplementationOnce(() => new Promise(r => { segona = r; }));
  const { result } = renderHook(useNotesData, { wrapper });
  await waitFor(() => expect(result.current.status).toBe('ready'));
  act(() => { result.current.activate(); });
  await waitFor(() => expect(mocks.loadNotes).toHaveBeenCalledTimes(3));
  mocks.esborraNota.mockResolvedValueOnce({ id: 'A' });
  await act(async () => { await result.current.esborraNota('A', 1); });
  expect(ids(result)).toEqual([]);

  await act(async () => { segona({ notes: [{ id: 'B0', revision: 1 }], noteFolders: [], notesComplete: true }); });
  await waitFor(() => expect(result.current.notesComplete).toBe(true));
  expect(ids(result)).toEqual(['B0']);
});

test('una creació confirmada ABANS de la recàrrega continua sotmesa a la pàgina completa', async () => {
  mocks.loadNotes.mockResolvedValue(COMPLETA_A);
  const { result } = renderHook(useNotesData, { wrapper });
  await waitFor(() => expect(result.current.status).toBe('ready'));
  mocks.createNote.mockResolvedValueOnce({ id: 'X', revision: 1 });
  await act(async () => { await result.current.creaNota({ id: 'X' }); });
  expect(ids(result)).toEqual(['X', 'A']);

  // La recàrrega comença després de la creació: el servidor ja no té X
  // (esborrada en un altre dispositiu) i la pàgina completa la lleva.
  act(() => { result.current.refresh(); });
  await waitFor(() => expect(mocks.loadNotes).toHaveBeenCalledTimes(2));
  await waitFor(() => expect(ids(result)).toEqual(['A']));
});
