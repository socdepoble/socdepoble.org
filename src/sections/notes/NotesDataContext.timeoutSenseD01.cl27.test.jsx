/* Gauntlet cl27 (troballa 5, esmena) · Un TimeoutError de l'autodesat no torna
   a carregar el Bloc. El PATCH pot haver fet el COMMIT (revisió 3→4) amb la
   resposta perduda: la recàrrega llegia l'esborrany (base 3) i la fila remota
   (revisió 4) i applyDraft hi posava un draftConflict fals; el diàleg D01, amb
   «Descartar el meu esborrany» viu, durava tota la cadena del reintent. L'ACK
   perdut el resol ara l'adaptador (notes.ackPerdut.cl27.test.js). Un 409 de
   veres continua tornant a carregar i continua sent un conflicte. */
import { renderHook, act, waitFor, cleanup } from '@testing-library/react';
import { afterEach, beforeEach, expect, test, vi } from 'vitest';
import { NotesDataProvider, useNotesData } from './NotesDataContext';

const CONFIG = { tenantId: '00000000-0000-4000-8000-0000000000a1' };

const mocks = vi.hoisted(() => ({
  loadNotes: vi.fn(),
  updateNote: vi.fn(),
  getCurrentUser: vi.fn(),
  quanLlest: vi.fn(),
  getDraftsForScope: vi.fn(),
  repren: vi.fn()
}));

vi.mock('../../data/backendPort.js', () => ({
  loadNotes: mocks.loadNotes,
  createNote: vi.fn(),
  updateNote: mocks.updateNote,
  mouNota: vi.fn(),
  esborraNota: vi.fn(),
  getCurrentUser: mocks.getCurrentUser,
  getDefaultUserId: () => 'usuari-seed',
  getRuntimeDataMode: () => 'remote'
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

const wrapper = ({ children }) => <NotesDataProvider config={CONFIG}>{children}</NotesDataProvider>;
const nota = result => result.current.notes.find(n => n.id === 'n');

afterEach(cleanup);
beforeEach(() => {
  vi.resetAllMocks();
  mocks.getCurrentUser.mockReturnValue({ id: 'user' });
  mocks.quanLlest.mockResolvedValue(undefined);
  // La càrrega inicial: revisió 3, sense esborrany.
  mocks.loadNotes.mockResolvedValueOnce({ notes: [{ id: 'n', title: 'Fira', content: '<p>vell</p>', revision: 3 }], noteFolders: [], notesComplete: true });
  mocks.getDraftsForScope.mockResolvedValueOnce({});
  // Qualsevol recàrrega posterior: el servidor ja té el lot (revisió 4) i
  // l'esborrany, amb el que s'ha escrit després, encara porta la base 3.
  mocks.loadNotes.mockResolvedValue({ notes: [{ id: 'n', title: 'Fira', content: '<p>A</p>', revision: 4 }], noteFolders: [], notesComplete: true });
  mocks.getDraftsForScope.mockResolvedValue({
    n: { content: '<p>A</p><p>B</p>', _operationVersion: 2, _fieldVersions: { content: 2 }, _baseRevision: 3 }
  });
});

async function blocLlest() {
  const hook = renderHook(useNotesData, { wrapper });
  await waitFor(() => expect(hook.result.current.status).toBe('ready'));
  expect(nota(hook.result)).toMatchObject({ revision: 3 });
  return hook;
}

test('un TimeoutError de l’autodesat no recarrega el Bloc ni hi posa cap conflicte D01 fals', async () => {
  const { result } = await blocLlest();
  mocks.updateNote.mockRejectedValueOnce(Object.assign(new Error('La petició ha trigat massa temps.'), { name: 'TimeoutError' }));
  await act(async () => {
    await expect(result.current.updateNote('n', { content: '<p>A</p>' }, 3)).rejects.toMatchObject({ name: 'TimeoutError' });
  });
  await act(async () => { await new Promise(r => setTimeout(r, 50)); });

  expect(nota(result).draftConflict).toBeUndefined();
  expect(mocks.loadNotes).toHaveBeenCalledTimes(1);
});

test('un 409 de veres continua recarregant i continua sent un conflicte D01', async () => {
  const { result } = await blocLlest();
  mocks.updateNote.mockRejectedValueOnce(Object.assign(new Error('Conflicte de concurrència de revisió.'), { status: 409 }));
  await act(async () => {
    await expect(result.current.updateNote('n', { content: '<p>A</p>' }, 3)).rejects.toMatchObject({ status: 409 });
  });

  await waitFor(() => expect(nota(result).draftConflict).toEqual({ baseRevision: 3, remoteRevision: 4 }));
  expect(mocks.loadNotes).toHaveBeenCalledTimes(2);
});
