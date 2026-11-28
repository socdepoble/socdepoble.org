/* v1.2.28 · C1 (auditoria WhatsApp, P3) · Les marques de la llista podien tornar enrere: «Llegit» (✓✓ blau) passava a
   «Enviat» (✓) quan algú afegia un membre nou al grup, perquè el cursor del servidor és el mínim dels altres i el nou
   naix amb 0, mentre la bombolla (cablejat rural) no baixa mai. Ara els cursors dels altres d'un fil no retrocedixen
   entre sondejos de la llista: la llista i la bombolla diuen el mateix. Arnés de XatContext.silenci.test.jsx. */
import { act, cleanup, render, waitFor } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, test, vi } from 'vitest';
import '../../host.js';
import { XatProvider, useXat } from './XatContext.jsx';
import { cursorsAltresMonotons, mapejaFil } from './missatges.js';

const mock = vi.hoisted(() => ({
  session: { currentUser: { id: 'A' }, generacio: 1 }, actorKey: 'persona::A', pathname: '/mur', showToast: vi.fn(),
  loadFils: vi.fn(), loadMissatges: vi.fn(), enviaMissatge: vi.fn(), marcaLlegit: vi.fn(),
  creaFilDirecte: vi.fn(), carregaMembres: vi.fn(), subscribeToXat: vi.fn(), unsubscribeFromXat: vi.fn(),
  obriFilDePagina: vi.fn(), teCapacitat: vi.fn()
}));
vi.mock('../../app/contexts/SessionContext', () => ({ useSession: () => mock.session }));
vi.mock('../../app/contexts/IdentitatContext.jsx', () => ({ useIdentitat: () => ({ actorKey: mock.actorKey, identitats: undefined }) }));
vi.mock('../../app/contexts/RouterContext', () => ({ useLocation: () => ({ pathname: mock.pathname }) }));
vi.mock('../../app/contexts/UIContext', () => ({ useUIActions: () => ({ t: (_, fallback) => fallback }) }));
vi.mock('../../components/universal/NotificationContext.jsx', () => ({ useToast: () => ({ showToast: mock.showToast }) }));
vi.mock('../../data/backendPort.js', () => mock);
vi.mock('../../host.js', () => ({ quanLlest: async () => {} }));

const CONFIG = { backendId: 'supabase', tenantId: '00000000-0000-0000-0000-00000000000a' };
const ara = '2026-11-28T10:00:00Z';
const grup = (llegit, rebut) => ({
  id: 'f-grup', tipus: 'grup', titol: 'Comissió', ultimSeq: 5, llegitFinsSeq: 5, noLlegits: 0, ultimAutorId: 'A', ultimAl: ara,
  ultimText: 'Demà a les huit', llegitPelsAltresFinsSeq: llegit, rebutPelsAltresFinsSeq: rebut
});
let value;
function Probe() { value = useXat(); return null; }
const fil = () => value.chatThreads.find((f) => f.id === 'f-grup');
const avanca = (ms) => act(async () => { await vi.advanceTimersByTimeAsync(ms); });

beforeEach(() => {
  vi.clearAllMocks(); localStorage.clear();
  mock.session = { currentUser: { id: 'A' }, generacio: 1 };
  mock.loadMissatges.mockResolvedValue([]);
  mock.subscribeToXat.mockResolvedValue({ subscription: null, error: null });
  mock.teCapacitat.mockReturnValue(true);
});
afterEach(() => { cleanup(); localStorage.clear(); vi.useRealTimers(); });

describe('v1.2.28 · els cursors dels altres no retrocedixen', () => {
  test('pur: el màxim de l’anterior i del nou, el mateix objecte si no canvia, i res d’un altre fil', () => {
    const abans = mapejaFil(grup(5, 5));
    const ara0 = mapejaFil(grup(0, 0));
    expect(cursorsAltresMonotons(ara0, abans)).toMatchObject({ llegitPelsAltresFinsSeq: 5, rebutPelsAltresFinsSeq: 5 });
    const avant = mapejaFil(grup(7, 7));
    expect(cursorsAltresMonotons(avant, abans)).toBe(avant);
    expect(cursorsAltresMonotons(ara0, { ...abans, id: 'un-altre' })).toBe(ara0);
    expect(cursorsAltresMonotons(ara0, null)).toBe(ara0);
  });

  test('un membre nou al grup (cursor del servidor a 0) no torna «Llegit» a «Enviat» a la llista', async () => {
    vi.useFakeTimers({ shouldAdvanceTime: true });
    mock.loadFils.mockResolvedValueOnce([grup(5, 5)]).mockResolvedValue([grup(0, 0)]);
    render(<XatProvider config={CONFIG}><Probe /></XatProvider>);
    await waitFor(() => expect(fil()).toBeTruthy());
    expect(fil().llegitPelsAltresFinsSeq).toBe(5);
    await avanca(26000);
    await waitFor(() => expect(mock.loadFils.mock.calls.length).toBeGreaterThanOrEqual(2));
    await avanca(10);
    expect(fil().llegitPelsAltresFinsSeq).toBe(5);
    expect(fil().rebutPelsAltresFinsSeq).toBe(5);
  });
});
