/**
 * ItemDetailSection.taxonomiaEnLloc.tall3.test.jsx — v1.2.29 · Tall 3 · IDEA-387 (Mestre, 29-11-2026 19:36: «Només
 * superadmin AAL2») · Revisió adversarial, P2-3: el camí real de les publicacions (ItemDetailSection → PaginaDelDetall)
 * passa al tros de l'editor en el mateix lloc la taxonomia de `<secció>/<id>`, la mateixa del control de la lectura,
 * només per a superadmin AAL2; i el control de la lectura és un tros diferit que no es pinta per a ningú més.
 */
import { act, cleanup, render, screen } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, test, vi } from 'vitest';

const mocks = vi.hoisted(() => ({ pagina: null, item: null, sectionId: 'events', navigate: vi.fn(), t: (_, alternativa) => alternativa,
  sessio: { currentUser: null, estat: 'fora', rol: null, esSuperadmin: false, nivell: 'aal1' }, edicio: null, control: null,
  actor: null, memberships: [] }));
vi.mock('../../app/contexts/RouterContext', () => ({
  useRouter: () => ({ memoria: false }),
  useParams: () => ({ sectionId: mocks.sectionId, itemId: mocks.item?.id }),
  useNavigate: () => mocks.navigate,
  useLocation: () => ({ pathname: `/${mocks.sectionId}/${mocks.item?.id}`, search: '', state: { preloadedItem: mocks.item } }),
  Navigate: () => null
}));
vi.mock('../../components/universal/UniversalPage', () => ({ UniversalPage: (props) => { mocks.pagina = props; return <div data-testid="lectura">{props.children}</div>; } }));
vi.mock('../../sections/mur/MurContext', () => ({ useMur: () => ({ events: [], feedPosts: [], marketItems: [], status: undefined }) }));
vi.mock('../../app/contexts/CoreContentContext', () => ({ useCoreContent: () => ({ towns: [], status: undefined }) }));
vi.mock('../../sections/notes/NotesDataContext', () => ({ useNotesData: () => ({ notes: [], status: undefined }) }));
vi.mock('../../sections/multimedia/MultimediaContext', () => ({ useMultimedia: () => ({ mediaItems: [], status: undefined }) }));
vi.mock('../../app/contexts/UIContext', () => ({ useUIActions: () => ({ t: mocks.t, language: 'ca' }), useUIStateOpcional: () => null, useUIActionsOpcional: () => ({ t: mocks.t, language: 'ca' }) }));
vi.mock('../../app/contexts/UIContext.jsx', () => ({ useUIActions: () => ({ t: mocks.t, language: 'ca' }), useUIStateOpcional: () => null, useUIActionsOpcional: () => ({ t: mocks.t, language: 'ca' }) }));
vi.mock('../../app/contexts/SessionContext', () => ({
  ESTAT: Object.freeze({ COMPROVANT: 'comprovant', DINS: 'dins', FORA: 'fora' }),
  useSession: () => mocks.sessio,
  useSessioOpcional: () => mocks.sessio
}));
vi.mock('../../app/contexts/SessionContext.jsx', () => ({
  ESTAT: Object.freeze({ COMPROVANT: 'comprovant', DINS: 'dins', FORA: 'fora' }),
  useSession: () => mocks.sessio,
  useSessioOpcional: () => mocks.sessio
}));
vi.mock('../../app/contexts/IdentitatContext', () => ({
  potSignarPer: (m) => Boolean(m && ['owner', 'admin', 'editor'].includes(m.role)),
  useIdentitat: () => ({ actor: mocks.actor, actorType: mocks.actor?.tipus, actorId: mocks.actor?.id, memberships: mocks.memberships, setActor: vi.fn(() => true) }),
  useIdentitatOpcional: () => ({ actor: mocks.actor, actorType: mocks.actor?.tipus, actorId: mocks.actor?.id, memberships: mocks.memberships, setActor: vi.fn(() => true) })
}));
vi.mock('../../components/universal/NotificationContext', () => ({ useToast: () => ({ showToast: vi.fn() }) }));
vi.mock('@/components/universal/NotificationContext.jsx', () => ({ useToast: () => ({ showToast: vi.fn() }) }));
vi.mock('../../hooks/useSEO.js', () => ({ useSEO: () => {} }));
/* Dobles dels dos trossos diferits: guarden el que reben. */
vi.mock('./EdicioDePublicacioEnLloc.jsx', () => ({ default: (props) => { mocks.edicio = props; return <div data-testid="doble-edicio-publicacio" />; } }));
vi.mock('../taxonomia/ControlEdicioTaxonomia.jsx', () => ({ default: (props) => { mocks.control = props; return <div data-testid="doble-control-taxonomia" />; } }));
import ItemDetailSection from './ItemDetailSection.jsx';

const esperaTrossos = async () => {
  for (let i = 0; i < 8; i += 1) {
    await act(async () => { await new Promise((r) => setTimeout(r, 0)); });
  }
};
const comSocDePoble = (sessio) => {
  mocks.sessio = { currentUser: { id: '0001', full_name: 'Javi Llinares' }, estat: 'dins', rol: null, ...sessio };
  mocks.actor = { tipus: 'entitat', id: 'socdepoble', nom: 'Sóc de Poble', slug: 'socdepoble' };
  mocks.memberships = [{ id: 'socdepoble', slug: 'socdepoble', name: 'Sóc de Poble', role: 'owner' }];
};

beforeEach(() => {
  mocks.pagina = null; mocks.edicio = null; mocks.control = null; mocks.sectionId = 'events';
  mocks.item = { id: 'aplec-2023', type: 'event', title: 'Aplec 2023', author_org_id: 'socdepoble', author_name: 'Sóc de Poble',
    content: '<p>Cos</p>', categoriesSistema: ['Calendari'], tags: ['Festes'] };
  mocks.navigate.mockReset(); window.scrollTo = vi.fn();
});
afterEach(cleanup);

describe('v1.2.29 · Tall 3 · PaginaDelDetall', () => {
  test('superadmin AAL2: la lectura porta el control (diferit) i l’editor en el mateix lloc rep la taxonomia de events/aplec-2023', async () => {
    comSocDePoble({ esSuperadmin: true, nivell: 'aal2' });
    render(<ItemDetailSection />);
    expect(await screen.findByTestId('doble-control-taxonomia', {}, { timeout: 4000 })).toBeTruthy();
    expect(mocks.control.idPagina).toBe('events/aplec-2023');
    expect(typeof mocks.pagina.onEdit).toBe('function');
    act(() => { mocks.pagina.onEdit(); });
    expect(await screen.findByTestId('doble-edicio-publicacio', {}, { timeout: 4000 })).toBeTruthy();
    expect(mocks.edicio.taxonomia).toEqual({
      idPagina: 'events/aplec-2023', categoriesSistemaInicials: ['Calendari'], etiquetesInicials: ['Festes']
    });
    expect(mocks.navigate).not.toHaveBeenCalled();
  });

  test.each([
    ['superadmin amb AAL1', { esSuperadmin: true, nivell: 'aal1' }],
    ['propietària no superadmin amb AAL2', { esSuperadmin: false, nivell: 'aal2' }]
  ])('%s: cap control a la lectura i l’editor en el mateix lloc sense taxonomia', async (_nom, sessio) => {
    comSocDePoble(sessio);
    render(<ItemDetailSection />);
    await esperaTrossos();
    expect(screen.queryByTestId('doble-control-taxonomia')).toBeNull();
    expect(mocks.control).toBeNull();
    act(() => { mocks.pagina.onEdit(); });
    expect(await screen.findByTestId('doble-edicio-publicacio', {}, { timeout: 4000 })).toBeTruthy();
    expect(mocks.edicio.taxonomia).toBeNull();
  });
});
