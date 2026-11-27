/* Onada v1.2.27 · Gauntlet nucli cl27_1, troballa 1 (grup «sessio") · Eixir de
   veres sobre una pestanya que una renovació fallida (xarxa o 5xx amb el JWT
   caducat) ha buidat mentre l'eixida esperava l'intent final. tancaPestanya
   (logout amb abast 'pestanya') buida la pestanya i, per D1, CONSERVA el
   registre persistent { rt, sub: A }. Abans, el `tanca` de l'eixida llegia un
   actor null, no esborrava el registre de qui ix i l'eixida es donava per bona:
   'online' (o els reintents de recuperaSessio) tornaven a obrir el compte d'A
   per a la persona següent d'un ordinador compartit.
   identitat.js, auth.js (logout real) i storage reals; es falsegen la política
   (persistència 'local', la de per defecte), el transport, Realtime i la porta
   de l'intent final (eixDeLaSessio), com a SessionContext.eixidaSessioNovaR32. */
import { afterEach, beforeEach, expect, test, vi } from 'vitest';
import { act, cleanup, render } from '@testing-library/react';
import { CLAU_PERSISTENT, configuraBackendSessio, desaSessio, esborraSessio, reconciliaAmbRegistre, sessioRecuperable,
  triaRefresc, usuariDeSessio } from '../../data/identitat.js';
import { backendScope } from '../../config/backendConfig.js';
import { getVal, setVal } from '../../config/storage.js';

const m = vi.hoisted(() => ({ policy: null, gate: null, estat: null, logout: vi.fn(), oblit: vi.fn() }));
vi.mock('../../config/runtimePolicy.js', async (importOriginal) => ({
  ...(await importOriginal()), getRuntimePolicy: () => m.policy
}));
vi.mock('../../data/supabase/runtime.js', async () => {
  const identitat = await import('../../data/identitat.js');
  return {
    configuraRefrescSessio: () => {}, getCurrentUser: () => identitat.usuariDeSessio(), request: vi.fn(), rpc: vi.fn(),
    getResolvedConfig: (config = {}) => ({ supabaseUrl: (config.supabaseUrl || '').replace(/\/$/, ''),
      supabaseAnonKey: config.supabaseAnonKey || '', tenantId: config.tenantId || null, runtimeDataMode: 'remote' })
  };
});
vi.mock('../../data/supabase/realtime.js', () => ({ tancaRealtime: async () => {} }));
vi.mock('../../data/supabase/config.js', () => ({ resetClient: () => {} }));
/* El logout del port és el logout REAL d'auth.js (la prova el connecta en beforeEach). */
vi.mock('../../data/backendPort.js', () => ({
  teCapacitat: () => false, logout: (...args) => m.logout(...args), getCurrentUser: () => m.estat.usuari,
  loginWithGoogle: vi.fn(), loginWithPassword: vi.fn(), registerWithPassword: vi.fn(),
  listMyOrganizations: vi.fn(), comprovaServidor: vi.fn(), demanaRecuperacioContrasenya: vi.fn(),
  definixContrasenyaNova: vi.fn(), entraAmbTokenDeProveidor: vi.fn()
}));
vi.mock('../../data/sessionService.js', () => ({ getSessionState: () => m.estat,
  subscribeSession: () => () => {}, setSessionConfig: () => () => {}, renovaAra: vi.fn() }));
/* eixDeLaSessio: l'intent final (la porta, fins a LIMIT_EIXIDA_MS en la real) i,
   després, `tanca` i l'oblit de DESPRES_DE_TANCAR (m.oblit) si `tanca` no llança. */
vi.mock('../../data/autodesament/sessio.js', () => ({ reprenSessio: vi.fn(), preparaEixida: vi.fn(),
  oblidaSessio: vi.fn(async () => true),
  eixDeLaSessio: async ({ tanca }) => { await m.gate.promise; const r = await tanca(); m.oblit(); return r; } }));
vi.mock('../../sections/notes/GlobalSaveManager.js', () => ({
  enviaNotesDeLUsuari: async () => undefined, oblidaNotesDeLUsuari: vi.fn(async () => undefined), pendentsNotesDe: async () => []
}));
vi.mock('../../sections/xat/sessionsIAIALocals.js', () => ({ oblidaTitolsIAIADePersona: vi.fn(async () => undefined) }));
vi.mock('../../sections/multimedia/bibliotecaCarpetesLocals.js', () => ({ oblidaTotesLesCarpetesLocals: vi.fn(async () => ({ ok: true })) }));
import { SessionProvider, useSession } from './SessionContext.jsx';
/* El logout REAL de l'adaptador, per importActual (Porta Enxufe E1: cap import estàtic salta el port). */
const TROS_AUTH = '../../data/supabase/auth.js';
const { logout: logoutReal } = await vi.importActual(TROS_AUTH);

const EMISSOR = 'https://auth.example.test';
const A = '11111111-2222-4333-8444-555555555555';
const B = '66666666-7777-4888-8999-aaaaaaaaaaaa';
const CONFIG = Object.freeze({ supabaseUrl: 'https://backend.example.test', supabaseAnonKey: 'public' });
const b64u = (o) => btoa(JSON.stringify(o)).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
const token = (sub) => `${b64u({ alg: 'none' })}.${b64u({ sub, iss: EMISSOR, aud: 'authenticated', exp: Math.floor(Date.now() / 1000) + 3600 })}.c2ln`;
const registre = () => getVal(CLAU_PERSISTENT, null);
/* Una entrada pròpia amb la política 'local': el refresh token va al registre. */
const entraPropia = (sub, rt) => expect(desaSessio({ access_token: token(sub), refresh_token: rt, user: { id: sub } })).toBe(true);
/* El que fa sessionService quan la renovació llança amb el JWT caducat (renovaAra → tancaPestanya). */
const tancaPestanya = () => logoutReal(CONFIG, { abast: 'pestanya' });
const ajornada = () => { let resolve; const promise = new Promise(r => { resolve = r; }); return { promise, resolve }; };

let sessio;
function Sonda() { sessio = useSession(); return null; }

beforeEach(() => {
  localStorage.clear(); sessionStorage.clear();
  m.policy = { auth: { issuer: EMISSOR, audiences: ['authenticated'], persistencia: 'local' } };
  configuraBackendSessio(CONFIG);
  m.gate = ajornada();
  m.oblit.mockReset();
  m.logout.mockReset().mockImplementation((_config, opcions) => logoutReal(CONFIG, opcions));
  /* La xarxa és caiguda: cap petició no arriba. */
  vi.stubGlobal('fetch', vi.fn(async () => { throw new TypeError('Failed to fetch'); }));
  entraPropia(A, 'r1');
  expect(registre()).toMatchObject({ rt: 'r1', sub: A });
  m.estat = { usuari: { id: A }, estat: 'dins', rol: 'usuari', generacio: 1 };
});
afterEach(() => {
  cleanup(); vi.unstubAllGlobals(); vi.restoreAllMocks();
  esborraSessio({ abast: 'tot' });
  localStorage.clear(); sessionStorage.clear(); m.policy = null;
});

test('una renovació fallida buida la pestanya durant l’intent final: l’eixida esborra el registre de qui ix i no queda res per a restaurar', async () => {
  render(<SessionProvider><Sonda /></SessionProvider>);
  let feina;
  await act(async () => { feina = sessio.logout().then(value => ({ value }), error => ({ error })); });
  await tancaPestanya();
  expect(usuariDeSessio()).toBeNull();
  expect(registre()).toMatchObject({ rt: 'r1', sub: A });   // D1: el buidat de la pestanya el conserva
  m.gate.resolve();
  expect(await feina).toEqual({ value: undefined });
  expect(m.oblit).toHaveBeenCalledOnce();
  expect(registre(), 'el registre de qui ha eixit no es pot quedar').toBeNull();
  expect(triaRefresc(), 'no hi ha d’haver res per a restaurar').toBeNull();
  expect(sessioRecuperable()).toBe(false);
});

test('la pestanya ja era buida quan l’eixida de qui era dins comença: el seu registre també cau', async () => {
  render(<SessionProvider><Sonda /></SessionProvider>);
  await tancaPestanya();
  let feina;
  await act(async () => { feina = sessio.logout().then(value => ({ value }), error => ({ error })); });
  m.gate.resolve();
  expect(await feina).toEqual({ value: undefined });
  expect(registre()).toBeNull();
  expect(triaRefresc()).toBeNull();
});

test('el registre d’un altre compte (una altra pestanya ha entrat amb B) es queda quan A ix d’una pestanya buidada', async () => {
  render(<SessionProvider><Sonda /></SessionProvider>);
  let feina;
  await act(async () => { feina = sessio.logout().then(value => ({ value }), error => ({ error })); });
  setVal(CLAU_PERSISTENT, { v: 1, rt: 'rB', sub: B, t: Date.now(), backend: backendScope(CONFIG) });
  expect(reconciliaAmbRegistre()).toBe(true);                 // la pestanya d'A es buida sola
  expect(usuariDeSessio()).toBeNull();
  m.gate.resolve();
  expect(await feina).toEqual({ value: undefined });
  expect(registre()).toMatchObject({ rt: 'rB', sub: B });
});

test('control: l’eixida normal, amb la pestanya plena, esborra el registre (com sempre)', async () => {
  render(<SessionProvider><Sonda /></SessionProvider>);
  const feina = sessio.logout(); m.gate.resolve(); await feina;
  expect(registre()).toBeNull();
  expect(usuariDeSessio()).toBeNull();
  expect(m.oblit).toHaveBeenCalledOnce();
});

/* La guarda `actorDeLaPestanya() == null`: amb la pestanya plena, el registre
   només el buida el `tanca` real. Una baixa (demanaBaixa) que falla deixa dins
   qui era dins i, per tant, el seu registre ha de quedar; sense la guarda, les
   altres pestanyes es reconciliarien i eixirien, i esta cauria en renovar. */
test('guarda: amb la pestanya plena, una baixa que falla no toca el registre de qui continua dins', async () => {
  render(<SessionProvider><Sonda /></SessionProvider>);
  let feina;
  await act(async () => { feina = sessio.eixAmb(async () => { throw new Error('baixa caiguda'); }).then(value => ({ value }), error => ({ error })); });
  m.gate.resolve();
  expect(await feina).toMatchObject({ error: { message: 'baixa caiguda' } });
  expect(m.oblit).not.toHaveBeenCalled();
  expect(usuariDeSessio()?.id).toBe(A);
  expect(registre()).toMatchObject({ rt: 'r1', sub: A });
});
