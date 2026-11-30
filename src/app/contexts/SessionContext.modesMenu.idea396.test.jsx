/* v1.2.29 · IDEA-396 (Codex CX-2, INTEGRACIO_CLAUDE.md; cablejat de Claude) · Eixir de veres purga la memòria privada
   dels modes del menú de qui ix (oblidaModesMenuEnEixir, a DESPRES_DE_TANCAR), només si tancar ha anat bé. Buidar
   només la pestanya no és eixir, i una eixida fallida conserva l'estat.
   Poliment de la costura v1.2.29 (REV3B-CI-MARGE) · L'oblit ja no porta un import() propi: passa pel tros diferit del
   menú (app/menuControlActiu.js → app/menuDelMode.js → el gestor). Les dues primeres proves ho acrediten: el tros es
   carrega a l'eixida si encara no ho estava, l'eixida espera la purga, i una fallada del gestor no talla l'eixida. */
import { afterEach, beforeEach, describe, expect, test, vi } from 'vitest';
import { act, cleanup, render } from '@testing-library/react';

const m = vi.hoisted(() => ({
  carreguesTros: 0,
  logout: vi.fn(() => Promise.resolve()),
  estat: { usuari: { id: 'U' }, estat: 'dins', rol: 'usuari', generacio: 1, nivell: null }
}));
vi.mock('../../data/modesMenuControlAdaptador.js', () => ({ oblidaModesMenuEnEixir: vi.fn() }));
/* El tros diferit del menú, real, amb un comptador de càrregues. */
vi.mock('../menuDelMode.js', async (importOriginal) => {
  m.carreguesTros += 1;
  return importOriginal();
});
vi.mock('../../data/xifratXatEixida.js', async (importOriginal) => ({ ...(await importOriginal()), oblidaXatEnEixir: vi.fn(async () => null) }));
vi.mock('../../data/backendPort.js', () => ({
  teCapacitat: () => false,
  logout: m.logout, loginWithGoogle: vi.fn(), loginWithPassword: vi.fn(), registerWithPassword: vi.fn(),
  listMyOrganizations: vi.fn(), comprovaServidor: vi.fn(), demanaRecuperacioContrasenya: vi.fn(),
  definixContrasenyaNova: vi.fn(), entraAmbTokenDeProveidor: vi.fn(),
  getCurrentUser: () => m.estat.usuari,
  getBackendImplementation: () => ({})
}));
vi.mock('../../data/sessionService.js', () => ({
  getSessionState: () => m.estat,
  subscribeSession: () => () => {},
  setSessionConfig: () => () => {},
  renovaAra: vi.fn()
}));
import { SessionProvider, useSessioOpcional } from './SessionContext.jsx';
import { oblidaModesMenuEnEixir } from '../../data/modesMenuControlAdaptador.js';

const CONFIG = Object.freeze({ backendId: 'supabase', supabaseUrl: 'https://poble.test', supabaseAnonKey: 'anon', dataMode: 'remote', tenantId: null });
function ambSonda() {
  const sonda = { sessio: null };
  function Sonda() { sonda.sessio = useSessioOpcional(); return null; }
  render(<SessionProvider config={CONFIG}><Sonda /></SessionProvider>);
  return sonda;
}
const esperaTrossos = async () => {
  for (let i = 0; i < 4; i += 1) await act(async () => { await new Promise((r) => { setTimeout(r, 0); }); });
};

beforeEach(() => {
  m.estat = { usuari: { id: 'U' }, estat: 'dins', rol: 'usuari', generacio: 1, nivell: null };
  m.logout.mockReset().mockImplementation(() => Promise.resolve());
  vi.mocked(oblidaModesMenuEnEixir).mockClear();
});
afterEach(cleanup);

describe('IDEA-396 · eixida de sessió i memòria privada dels modes del menú', () => {
  /* La primera del fitxer: el tros, un cop carregat, queda a la memòria de mòduls. */
  test('la purga passa pel tros diferit del menú, que es carrega a l’eixida si encara no ho estava; l’eixida l’espera', async () => {
    expect(m.carreguesTros).toBe(0);
    const sonda = ambSonda();
    await act(async () => { await sonda.sessio.logout(); });
    /* Sense esperar cap tros més: quan logout() resol, la purga ja s'ha fet (DESPRES_DE_TANCAR l'espera). */
    expect(m.carreguesTros).toBe(1);
    expect(oblidaModesMenuEnEixir).toHaveBeenCalledTimes(1);
    expect(oblidaModesMenuEnEixir).toHaveBeenCalledWith('U');
  });

  test('si el gestor dels modes falla en eixir, l’eixida no es talla: ho avisa i acaba', async () => {
    vi.mocked(oblidaModesMenuEnEixir).mockImplementationOnce(() => { throw new Error('Gestor dels modes absent'); });
    const avisos = vi.spyOn(console, 'warn').mockImplementation(() => {});
    const sonda = ambSonda();
    await act(async () => { await expect(sonda.sessio.logout()).resolves.toBeUndefined(); });
    expect(m.logout).toHaveBeenCalledTimes(1);
    expect(oblidaModesMenuEnEixir).toHaveBeenCalledWith('U');
    expect(avisos.mock.calls.some((crida) => crida.some((part) => String(part).includes('Gestor dels modes absent')))).toBe(true);
    avisos.mockRestore();
  });

  test('eixir de veres purga els modes de qui ix, després del logout', async () => {
    const sonda = ambSonda();
    await act(async () => { await sonda.sessio.logout(); });
    await esperaTrossos();
    expect(oblidaModesMenuEnEixir).toHaveBeenCalledTimes(1);
    expect(oblidaModesMenuEnEixir).toHaveBeenCalledWith('U');
  });

  test('si tancar falla, la persona continua dins i els seus modes també', async () => {
    m.logout.mockImplementationOnce(async () => { throw new Error('Sense xarxa'); });
    const sonda = ambSonda();
    await act(async () => { await expect(sonda.sessio.logout()).rejects.toThrow('Sense xarxa'); });
    await esperaTrossos();
    expect(oblidaModesMenuEnEixir).not.toHaveBeenCalled();
  });

  test('buidar només la pestanya no és eixir: cap purga', async () => {
    const sonda = ambSonda();
    await act(async () => { await sonda.sessio.logout(undefined, { abast: 'pestanya' }); });
    await esperaTrossos();
    expect(oblidaModesMenuEnEixir).not.toHaveBeenCalled();
  });
});
