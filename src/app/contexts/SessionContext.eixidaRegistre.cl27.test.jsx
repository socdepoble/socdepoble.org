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
import { expulsaPerLEixidaDeVeres } from '../../data/expulsioAmfitrio.js';

const m = vi.hoisted(() => ({ policy: null, gate: null, estat: null, logout: vi.fn(), oblit: vi.fn(), eix: vi.fn() }));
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
   després, `tanca` i l'oblit de DESPRES_DE_TANCAR (m.oblit) si `tanca` no llança.
   m.eix apunta l'usuariId que rep: amb null, la real no oblida res de ningú. */
vi.mock('../../data/autodesament/sessio.js', () => ({ reprenSessio: vi.fn(), preparaEixida: vi.fn(),
  oblidaSessio: vi.fn(async () => true),
  eixDeLaSessio: async ({ tanca, usuariId }) => { m.eix(usuariId); await m.gate.promise; const r = await tanca(); m.oblit(); return r; } }));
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
  m.oblit.mockReset(); m.eix.mockReset();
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

/* v1.2.29 · Gauntlet r30 (S2) · L'amfitrió (host.js expulsaSessio: l'API de
   window.SocDePoble o el pont d'iframe) expulsa una pestanya que D1 ja havia
   buidat: l'estat publicat és 'fora' i usuariId val null. Abans, el `tanca`
   comparava el sub del registre amb null, no l'esborrava i l'expulsió es
   donava per bona; 'online' o tornar a la pestanya restauraven A. Ara el
   registre cau NOMÉS en el camí de l'amfitrió, sense oblidar cap esborrany
   (usuariId continua null cap a eixDeLaSessio: això és S1, del Mestre).
   «Tancar sessió» de la interfície i eixAmb conserven el contracte cl27. */
const FORA = Object.freeze({ usuari: null, estat: 'fora', rol: null, generacio: 2 });

test('S2 · amb proveïdor: l’amfitrió expulsa una pestanya buidada per D1 i sense usuari a la vista; el registre cau i no torna sol', async () => {
  await tancaPestanya();
  m.estat = FORA;
  expect(registre()).toMatchObject({ rt: 'r1', sub: A });
  expect(sessioRecuperable()).toBe(true);
  render(<SessionProvider config={CONFIG}><Sonda /></SessionProvider>);
  const feina = expulsaPerLEixidaDeVeres();
  m.gate.resolve();
  expect(await feina).toBe(true);
  expect(m.eix).toHaveBeenCalledWith(null);           // cap esborrany de ningú s'oblida per això
  expect(m.logout).toHaveBeenCalledWith(CONFIG, undefined);
  expect(registre(), 'el registre de qui l’amfitrió ha expulsat no es pot quedar').toBeNull();
  expect(triaRefresc(), 'no hi ha d’haver res per a restaurar').toBeNull();
  expect(sessioRecuperable()).toBe(false);
});

test('S2 · sense proveïdor muntat (la reserva del mòdul): el mateix', async () => {
  await tancaPestanya();
  m.estat = FORA;
  const feina = expulsaPerLEixidaDeVeres();
  m.gate.resolve();
  expect(await feina).toBe(true);
  expect(m.eix).toHaveBeenCalledWith(null);
  expect(registre(), 'el registre de qui l’amfitrió ha expulsat no es pot quedar').toBeNull();
  expect(triaRefresc()).toBeNull();
  expect(sessioRecuperable()).toBe(false);
});

test('control S2 · «Tancar sessió» de la interfície sense usuari a la vista no toca el registre d’un altre compte', async () => {
  await tancaPestanya();
  setVal(CLAU_PERSISTENT, { v: 1, rt: 'rB', sub: B, t: Date.now(), backend: backendScope(CONFIG) });
  m.estat = FORA;
  render(<SessionProvider config={CONFIG}><Sonda /></SessionProvider>);
  let feina;
  await act(async () => { feina = sessio.logout(); });
  m.gate.resolve(); await feina;
  expect(registre()).toMatchObject({ rt: 'rB', sub: B });
});

test('control S2 · expulsió de l’amfitrió amb la pestanya plena (qui és dins ix com sempre)', async () => {
  render(<SessionProvider config={CONFIG}><Sonda /></SessionProvider>);
  const feina = expulsaPerLEixidaDeVeres();
  m.gate.resolve();
  expect(await feina).toBe(true);
  expect(m.eix).toHaveBeenCalledWith(A);
  expect(m.oblit).toHaveBeenCalledOnce();
  expect(registre()).toBeNull();
  expect(usuariDeSessio()).toBeNull();
});

test('control S2 · l’amfitrió expulsa amb A encara a la vista i la pestanya buidada: el registre d’un altre compte B es queda', async () => {
  render(<SessionProvider config={CONFIG}><Sonda /></SessionProvider>);
  await tancaPestanya();
  setVal(CLAU_PERSISTENT, { v: 1, rt: 'rB', sub: B, t: Date.now(), backend: backendScope(CONFIG) });
  const feina = expulsaPerLEixidaDeVeres();
  m.gate.resolve();
  expect(await feina).toBe(true);
  expect(m.eix).toHaveBeenCalledWith(A);
  /* Fixa la meitat «usuariId == null» de la guarda: amb A a la vista, només cau el registre d’A. */
  expect(registre()).toMatchObject({ rt: 'rB', sub: B });
});
