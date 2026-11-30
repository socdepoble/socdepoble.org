/* v1.2.29 · Gauntlet r30 (X5) · Germana de xat.abastRealtime.v1229.test.js (N2).
   Les sis crides del xat que esperen getClient (loadMissatges, marcaLlegit,
   loadFils, creaFilDirecte, carregaMembres i silenciaFil) capturen l'entrada de
   sessió en començar: si mentre esperen entra una altra persona, o s'ix i es
   torna a entrar (inclús com A), rebutgen amb AbortError i no criden cap RPC
   amb el client nou. Una renovació d'A conserva l'entrada i no les talla.
   Protecció parcial: una crida que COMENÇA després de desaSessio(B) ja captura
   B; eixa finestra és de XatContext (vigent(op)), no d'ací. */
import { afterEach, beforeEach, expect, test, vi } from 'vitest';
const m = vi.hoisted(() => ({ getClient: vi.fn(), rpc: vi.fn() }));
vi.mock('./config.js', () => ({ getClient: m.getClient }));
vi.mock('./runtime.js', () => ({
  getResolvedConfig: config => ({ ...config, runtimeDataMode: 'remote' }),
  generateUUID: () => 'uuid-sintetic'
}));
vi.mock('./utils.js', () => ({ handleError: error => error }));
import { desaSessio, esborraSessio, usuariDeSessio } from '../identitat.js';
import { carregaMembres, creaFilDirecte, loadFils, loadMissatges, marcaLlegit, silenciaFil } from './xat.js';

const REMOT = { tenantId: '00000000-0000-4000-8000-000000000001' };
const A = '11111111-1111-4111-8111-111111111111';
const B = '22222222-2222-4222-8222-222222222222';
const FIL = '33333333-3333-4333-8333-333333333333';
const ALTRE = '44444444-4444-4444-8444-444444444444';
const entra = (id, options) => {
  expect(desaSessio({ access_token: `token-sintetic-${id}`, user: { id } }, options)).toBe(true);
  expect(usuariDeSessio()?.id).toBe(id);
};
const diferit = () => { let resolve; const promise = new Promise(r => { resolve = r; }); return { promise, resolve }; };
const client = () => ({
  rpc: m.rpc.mockImplementation(() => Promise.resolve({ data: [{ llegit_fins_seq: 3, rebut_fins_seq: 3 }], error: null, status: 200 }))
});
beforeEach(() => { vi.clearAllMocks(); entra(A); });
afterEach(() => { esborraSessio({ abast: 'tot' }); localStorage.clear(); sessionStorage.clear(); });

/* La crida d'A comença, getClient s'endarrerix i, mentrestant, canvia l'entrada. */
async function ambCanviDurantGetClient(crida, canvi) {
  const pendent = diferit(); m.getClient.mockReturnValueOnce(pendent.promise);
  const resultat = crida();
  await vi.waitFor(() => expect(m.getClient).toHaveBeenCalledOnce());
  canvi(); pendent.resolve(client());
  return resultat;
}

const CRIDES = [
  ['loadMissatges', () => loadMissatges(FIL, REMOT)],
  ['marcaLlegit', () => marcaLlegit(FIL, { ...REMOT, llegitFinsSeq: 3 })],
  ['loadFils', () => loadFils(REMOT)],
  ['creaFilDirecte', () => creaFilDirecte(ALTRE, null, REMOT)],
  ['carregaMembres', () => carregaMembres('pep', REMOT)],
  ['silenciaFil', () => silenciaFil({ filId: FIL, durada: 'sempre' }, REMOT)]
];

test.each(CRIDES)('X5 · %s d’A pendent de getClient no es fa amb B', async (_nom, crida) => {
  const resultat = ambCanviDurantGetClient(crida, () => entra(B));
  await expect(resultat).rejects.toMatchObject({ name: 'AbortError' });
  expect(m.rpc).not.toHaveBeenCalled();
});

test('X5 · eixir i tornar a entrar com A durant getClient també talla la lectura', async () => {
  const resultat = ambCanviDurantGetClient(() => loadMissatges(FIL, REMOT), () => { esborraSessio({ abast: 'tot' }); entra(A); });
  await expect(resultat).rejects.toMatchObject({ name: 'AbortError' });
  expect(m.rpc).not.toHaveBeenCalled();
});

test('X5 · una renovació d’A durant getClient no talla la marca', async () => {
  const resultat = ambCanviDurantGetClient(() => marcaLlegit(FIL, { ...REMOT, llegitFinsSeq: 3 }), () => entra(A, { renovacio: true }));
  await expect(resultat).resolves.toEqual({ llegitFinsSeq: 3, rebutFinsSeq: 3 });
  expect(m.rpc).toHaveBeenCalledOnce();
});
