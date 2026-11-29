/* v1.2.29 · Tall 3 · IDEA-387 · Revisió adversarial, P2-3 · El NotesEditor real (no un doble) posa la ranura de la
   taxonomia de l'editor en el mateix lloc (`ranuraTaxonomiaEnLloc`, la dona PublicacioEditable només a superadmin AAL2)
   dins de l'«Edició avançada» (`revisioEdicioAvancada`), davant de la revisora; sense ranura, la de sempre. */
import { cleanup, render } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, test, vi } from 'vitest';

const mocks = vi.hoisted(() => ({ adapter: null, ranura: null }));
vi.mock('./NotesContext', () => ({
  useNotes: () => ({
    noteFolders: [], t: (_clau, text) => text, config: { tenantId: '00000000-0000-4000-8000-0000000000a1' },
    workspaceKey: 'a', notes: [], notesComplete: true, setLocalNoteField: () => {},
    ranuraTaxonomiaEnLloc: mocks.ranura
  }),
  etiquetesDeNota: () => []
}));
vi.mock('./useEstatDesamentNota.js', async (importOriginal) => ({
  ...(await importOriginal()),
  useEstatDesamentNota: () => ({ estat: 'net', problema: null, quarantena: [] })
}));
vi.mock('../../components/universal/DocumentEditor', () => ({ DocumentEditor: ({ adapter }) => { mocks.adapter = adapter; return null; } }));
vi.mock('../../data/backendPort.js', () => ({ uploadToStorage: vi.fn(), teCapacitat: () => true }));
vi.mock('../../app/contexts/IdentitatContext.jsx', () => ({ useIdentitat: () => ({ actor: { tipus: 'persona', id: 'U', nom: 'Pepa' }, actorId: 'U', memberships: [] }) }));
vi.mock('../../app/contexts/CoreContentContext.jsx', () => ({ useCoreContent: () => ({ agents: [], towns: [], pages: [] }) }));
vi.mock('../../app/contexts/SessionContext.jsx', () => ({ useSession: () => ({ currentUser: { id: 'U' } }), ESTAT: { DINS: 'dins' } }));
vi.mock('../../app/contexts/RouterContext', () => ({ useNavigate: () => vi.fn(), Link: 'a' }));
vi.mock('../../app/contexts/UIContext.jsx', async (importOriginal) => ({
  ...(await importOriginal()),
  useUIStateOpcional: () => null
}));
vi.mock('@/components/universal/NotificationContext.jsx', () => ({ useToast: () => ({ showToast: vi.fn() }) }));
vi.mock('../mur/MurContext', () => ({ useMur: () => ({ status: 'ready', feedPosts: [], events: [], marketItems: [] }) }));
import NotesEditor from './NotesEditor.jsx';

const NOTA = Object.freeze({ id: 'n-tall3', title: 'T', content: '<p>Cos</p>', folderId: 'f-mur' });

beforeEach(() => { mocks.adapter = null; mocks.ranura = null; });
afterEach(cleanup);

describe('Tall 3 · NotesEditor · ranura de taxonomia a l’«Edició avançada»', () => {
  test('amb ranura: va dins de revisioEdicioAvancada, davant de la revisora, i no és cap germà del DocumentEditor', () => {
    mocks.ranura = <section data-testid="sonda-taxonomia-en-lloc">Taxonomia</section>;
    const { container } = render(<NotesEditor activeNote={NOTA} />);
    expect(container.querySelector('[data-testid="sonda-taxonomia-en-lloc"]')).toBeNull();
    const ranura = render(mocks.adapter.revisioEdicioAvancada).container;
    const sonda = ranura.querySelector('[data-testid="sonda-taxonomia-en-lloc"]');
    const revisora = ranura.querySelector('[data-sdp-revisor-editorial-node0="true"]');
    expect(sonda).not.toBeNull();
    expect(revisora).not.toBeNull();
    expect(sonda.compareDocumentPosition(revisora) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
  });

  test('sense ranura (el Bloc de /notes, o qui no és superadmin AAL2): cap sonda, la revisora de sempre', () => {
    render(<NotesEditor activeNote={NOTA} />);
    const ranura = render(mocks.adapter.revisioEdicioAvancada).container;
    expect(ranura.querySelector('[data-testid="sonda-taxonomia-en-lloc"]')).toBeNull();
    expect(ranura.querySelector('[data-sdp-revisor-editorial-node0="true"]')).not.toBeNull();
  });
});
