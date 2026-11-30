/* R22 (A-xat-fluxos-r1-2, Onada R22) · Una bombolla que espera la xarxa (XC-03)
   i la sessió que cau a «fora» (el que fa sessionService quan la renovació falla
   amb el JWT ja caducat: tancaPestanya → emetCanvi(null) → sincronitza). La
   pestanya s'ha buidat però el registre la pot tornar (sessioRecuperable): quan
   torna la MATEIXA persona, la bombolla torna en error, amb el text i el mateix
   id, i «Torna-ho a provar» la reenvia. Eixir de veres o una altra persona no
   la recuperen mai. Abans: la bombolla desapareixia sense avís.
   v1.2.29 · Gauntlet r30 (X1) · El mateix per a un canvi d'actor de la mateixa
   persona (persona → entitat → persona): les bombolles pròpies tornen només al
   MATEIX àmbit, en error i amb el mateix id; a l'altre actor no es veuen ni es
   reintenten (ARQ-H01), i eixir de veres o una altra persona les obliden. */
import { StrictMode, useLayoutEffect } from 'react';
import { act, cleanup, render, waitFor } from '@testing-library/react';
import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import { XatProvider, useXat } from './XatContext.jsx';
import { buidaEstatsPendents, hiHaEstatPendent } from '../../pwa/estatsPendents.js';

const mock = vi.hoisted(() => ({
  session: null, showToast: vi.fn(), recuperable: true, identitat: null,
  loadFils: vi.fn(), loadMissatges: vi.fn(), enviaMissatge: vi.fn(), marcaLlegit: vi.fn(),
  subscribeToXat: vi.fn(), unsubscribeFromXat: vi.fn(), teCapacitat: vi.fn()
}));
vi.mock('../../app/contexts/SessionContext', () => ({ useSession: () => mock.session }));
vi.mock('../../app/contexts/IdentitatContext.jsx', () => ({ useIdentitat: () => mock.identitat }));
vi.mock('../../app/contexts/RouterContext', () => ({ useLocation: () => ({ pathname: '/xat' }) }));
vi.mock('../../app/contexts/UIContext', () => ({ useUIActions: () => ({ t: (_, alternativa) => alternativa }) }));
vi.mock('../../components/universal/NotificationContext.jsx', () => ({ useToast: () => ({ showToast: mock.showToast }) }));
vi.mock('../../data/backendPort.js', async (importOriginal) => ({
  ...await importOriginal(),
  loadFils: mock.loadFils, loadMissatges: mock.loadMissatges, enviaMissatge: mock.enviaMissatge, marcaLlegit: mock.marcaLlegit,
  subscribeToXat: mock.subscribeToXat, unsubscribeFromXat: mock.unsubscribeFromXat, teCapacitat: mock.teCapacitat
}));
vi.mock('../../data/identitat.js', async (importOriginal) => {
  const real = await importOriginal();
  return { ...real, sessioRecuperable: () => mock.recuperable };
});
vi.mock('../../host.js', () => ({ quanLlest: async () => {} }));

const CONFIG = { backendId: 'supabase', tenantId: '00000000-0000-0000-0000-00000000000a', backendUrl: 'https://exemple.supabase.co' };
const TEXT = 'Vine a la plaça, que no tinc cobertura';
const fil = () => ({ id: 'fil-A', titol: 'Pepa', altresNoms: [], ultimSeq: 1, llegitFinsSeq: 1, llegitPelsAltresFinsSeq: 0, noLlegits: 0, ultimAutorId: 'X', ultimAl: '2026-11-13T10:00:00Z' });
let value;
function Sonda() { const actual = useXat(); useLayoutEffect(() => { value = actual; }); value = actual; return null; }
const arbre = () => <StrictMode><XatProvider config={CONFIG}><Sonda /></XatProvider></StrictMode>;
const bombolles = () => value.getThreadMessages('fil-A').map((m) => [m.text, m.estatEnviament]);
const PERSONA = { actorKey: 'persona::A', identitats: undefined, actor: { tipus: 'persona', id: 'A' } };
const ENTITAT = { actorKey: 'entitat::E', identitats: undefined, actor: { tipus: 'entitat', id: 'E', nom: 'Bar' } };

beforeEach(() => {
  vi.clearAllMocks();
  buidaEstatsPendents();
  mock.identitat = PERSONA;
  mock.recuperable = true;
  mock.session = { currentUser: { id: 'A' }, generacio: 1, estat: 'dins' };
  mock.loadFils.mockResolvedValue([fil()]);
  mock.loadMissatges.mockResolvedValue([]);
  mock.marcaLlegit.mockResolvedValue({ llegitFinsSeq: 1, rebutFinsSeq: 1 });
  mock.subscribeToXat.mockResolvedValue({ subscription: 'sub', error: null });
  mock.unsubscribeFromXat.mockResolvedValue(null);
  mock.teCapacitat.mockReturnValue(true);
});
afterEach(() => { cleanup(); vi.restoreAllMocks(); });

/* Sense cobertura, una bombolla espera la xarxa; la sessió cau. */
async function bombollaQueEsperaICau(vista) {
  await waitFor(() => expect(value.status).toBe('ready'));
  vi.spyOn(window.navigator, 'onLine', 'get').mockReturnValue(false);
  mock.enviaMissatge.mockRejectedValue(Object.assign(new Error('Load failed'), { code: 'XARXA', retriable: true }));
  let promesa;
  await act(async () => { promesa = value.sendChatMessage({ id: 'fil-A' }, TEXT); await Promise.resolve(); });
  await waitFor(() => expect(mock.enviaMissatge).toHaveBeenCalledTimes(1));
  expect(bombolles()).toEqual([[TEXT, 'pendent']]);
  const id = mock.enviaMissatge.mock.calls[0][1].id;
  mock.session = { currentUser: null, generacio: 2, estat: 'fora' };
  await act(async () => { vista.rerender(arbre()); });
  expect(await promesa).toEqual([]);
  return id;
}
async function tornaLaSessio(vista, id) {
  mock.session = { currentUser: { id }, generacio: 3, estat: 'dins' };
  await act(async () => { vista.rerender(arbre()); });
  await waitFor(() => expect(value.status).toBe('ready'));
}

it('R22 · la renovació fallida buida la pestanya i torna la mateixa persona: la bombolla torna en error i es reenvia amb el mateix id', async () => {
  const vista = render(arbre());
  const id = await bombollaQueEsperaICau(vista);
  expect(value.getThreadMessages('fil-A')).toEqual([]);           // cap bombolla visible sense sessió
  vi.restoreAllMocks();                                             // torna la cobertura
  await tornaLaSessio(vista, 'A');
  const tornada = value.getThreadMessages('fil-A');
  expect(tornada.map((m) => [m.id, m.text, m.estatEnviament])).toEqual([[id, TEXT, 'error']]);
  mock.enviaMissatge.mockReset().mockResolvedValue({ id, fil_id: 'fil-A', usuari_id: 'A', text: TEXT, seq: 2, creat_al: '2026-11-13T10:05:00Z' });
  await act(async () => { await value.reintenta(id); });
  expect(mock.enviaMissatge).toHaveBeenCalledTimes(1);
  expect(mock.enviaMissatge.mock.calls[0][1]).toMatchObject({ id, text: TEXT });
  expect(bombolles().map(([, estat]) => estat)).not.toContain('error');
});

it('R22 · una altra persona entra a la pestanya: no veu la bombolla, i A ja no la recupera després', async () => {
  const vista = render(arbre());
  await bombollaQueEsperaICau(vista);
  vi.restoreAllMocks();
  await tornaLaSessio(vista, 'B');
  expect(value.getThreadMessages('fil-A')).toEqual([]);
  mock.session = { currentUser: null, generacio: 4, estat: 'fora' };
  await act(async () => { vista.rerender(arbre()); });
  await tornaLaSessio(vista, 'A');
  expect(value.getThreadMessages('fil-A')).toEqual([]);
});

it('R22 · eixir de veres (la sessió ja no és recuperable) oblida la bombolla, com fins ara', async () => {
  mock.recuperable = false;
  const vista = render(arbre());
  await bombollaQueEsperaICau(vista);
  vi.restoreAllMocks();
  await tornaLaSessio(vista, 'A');
  expect(value.getThreadMessages('fil-A')).toEqual([]);
});

/* v1.2.29 · Gauntlet r30 (X1) · Canvi d'actor de la mateixa persona. */
async function bombollaQueEspera() {
  await waitFor(() => expect(value.status).toBe('ready'));
  vi.spyOn(window.navigator, 'onLine', 'get').mockReturnValue(false);
  mock.enviaMissatge.mockRejectedValue(Object.assign(new Error('Load failed'), { code: 'XARXA', retriable: true }));
  let promesa;
  await act(async () => { promesa = value.sendChatMessage({ id: 'fil-A' }, TEXT); await Promise.resolve(); });
  await waitFor(() => expect(mock.enviaMissatge).toHaveBeenCalledTimes(1));
  expect(bombolles()).toEqual([[TEXT, 'pendent']]);
  return { promesa, id: mock.enviaMissatge.mock.calls[0][1].id };
}
async function canvia(vista, identitat, session) {
  if (identitat) mock.identitat = identitat;
  if (session) mock.session = session;
  await act(async () => { vista.rerender(arbre()); });
}

it('X1 · persona → entitat → persona: la bombolla torna en error amb el mateix id, mai a l’entitat, i es reenvia', async () => {
  const vista = render(arbre());
  const { promesa, id } = await bombollaQueEspera();
  await canvia(vista, ENTITAT);
  expect(await promesa).toEqual([]);
  await waitFor(() => expect(value.status).toBe('ready'));
  expect(value.getThreadMessages('fil-A')).toEqual([]);
  await act(async () => { expect(await value.reintenta(id)).toEqual([]); });
  vi.restoreAllMocks();
  await canvia(vista, PERSONA);
  await waitFor(() => expect(value.status).toBe('ready'));
  expect(value.getThreadMessages('fil-A').map((m) => [m.id, m.text, m.estatEnviament])).toEqual([[id, TEXT, 'error']]);
  mock.enviaMissatge.mockReset().mockResolvedValue({ id, fil_id: 'fil-A', usuari_id: 'A', text: TEXT, seq: 2, creat_al: '2026-11-13T10:05:00Z' });
  await act(async () => { await value.reintenta(id); });
  expect(mock.enviaMissatge).toHaveBeenCalledTimes(1);
  expect(mock.enviaMissatge.mock.calls[0][1]).toMatchObject({ id, text: TEXT });
  expect(bombolles().map(([, estat]) => estat)).not.toContain('error');
});

it('X1 · ARQ-H01 · a l’entitat no es veu ni es reintenta res de la persona', async () => {
  const vista = render(arbre());
  await waitFor(() => expect(value.status).toBe('ready'));
  mock.enviaMissatge.mockRejectedValueOnce(Object.assign(new Error('no'), { retriable: false }));
  await act(async () => { await value.sendChatMessage({ id: 'fil-A' }, 'privat'); });
  const fallit = value.getThreadMessages('fil-A').at(-1);
  expect(fallit.estatEnviament).toBe('error');
  const anterior = value;
  await canvia(vista, ENTITAT);
  expect(anterior.getThreadMessages('fil-A')).toEqual([]);
  await waitFor(() => expect(value.status).toBe('ready'));
  expect(value.getThreadMessages('fil-A')).toEqual([]);
  await act(async () => {
    expect(await anterior.reintenta(fallit.id)).toEqual([]);
    expect(await value.reintenta(fallit.id)).toEqual([]);
  });
  expect(mock.enviaMissatge).toHaveBeenCalledTimes(1);
});

it('X1 · les bombolles de la persona i les de l’entitat tornen cadascuna al seu actor', async () => {
  const vista = render(arbre());
  const { id: idPersona } = await bombollaQueEspera();
  await canvia(vista, ENTITAT);
  await waitFor(() => expect(value.status).toBe('ready'));
  await act(async () => { void value.sendChatMessage({ id: 'fil-A' }, 'com a bar'); await Promise.resolve(); });
  await waitFor(() => expect(mock.enviaMissatge).toHaveBeenCalledTimes(2));
  const idEntitat = mock.enviaMissatge.mock.calls[1][1].id;
  await canvia(vista, PERSONA);
  await waitFor(() => expect(value.status).toBe('ready'));
  expect(value.getThreadMessages('fil-A').map((m) => [m.id, m.estatEnviament])).toEqual([[idPersona, 'error']]);
  await canvia(vista, ENTITAT);
  await waitFor(() => expect(value.status).toBe('ready'));
  expect(value.getThreadMessages('fil-A').map((m) => [m.id, m.estatEnviament])).toEqual([[idEntitat, 'error']]);
});

it('X1 · persona → entitat → eixir de veres → torna A: no recupera res i no queda cap marca pendent', async () => {
  const vista = render(arbre());
  await bombollaQueEspera();
  await canvia(vista, ENTITAT);
  await waitFor(() => expect(value.status).toBe('ready'));
  mock.recuperable = false;
  await canvia(vista, null, { currentUser: null, generacio: 2, estat: 'fora' });
  vi.restoreAllMocks();
  expect(hiHaEstatPendent()).toBe(false);
  await canvia(vista, PERSONA, { currentUser: { id: 'A' }, generacio: 3, estat: 'dins' });
  await waitFor(() => expect(value.status).toBe('ready'));
  expect(value.getThreadMessages('fil-A')).toEqual([]);
});

it('X1 · persona → entitat → una altra persona: B no veu res i A ja no ho recupera', async () => {
  const vista = render(arbre());
  await bombollaQueEspera();
  await canvia(vista, ENTITAT);
  vi.restoreAllMocks();
  await canvia(vista, { actorKey: 'persona::B', identitats: undefined, actor: { tipus: 'persona', id: 'B' } }, { currentUser: { id: 'B' }, generacio: 2, estat: 'dins' });
  await waitFor(() => expect(value.status).toBe('ready'));
  expect(value.getThreadMessages('fil-A')).toEqual([]);
  await canvia(vista, PERSONA, { currentUser: { id: 'A' }, generacio: 3, estat: 'dins' });
  await waitFor(() => expect(value.status).toBe('ready'));
  expect(value.getThreadMessages('fil-A')).toEqual([]);
});

/* v1.2.29 · Costura final (G3-XAT-R1-01, G3-XAT-R1-02, Mestre 261130_1257) · Dues
   proves que maten els mutants que sobrevivien: canviActor sense comparar la
   persona (M4: el pas directe d'A a B guardava en repòs la bombolla d'A) i el
   repòs que no oblida l'àmbit recuperat (M5: la marca 'xat.enviaments.repos'
   vetava l'actualització web per sempre). */
const PERSONA_B = { actorKey: 'persona::B', identitats: undefined, actor: { tipus: 'persona', id: 'B' } };

it('X1 · G3-XAT-R1-01 · A amb una bombolla → B directament (sense sessió buida entremig) → A: B no veu res ni hi queda cap marca, i A ja no la recupera', async () => {
  const vista = render(arbre());
  await bombollaQueEspera();
  vi.restoreAllMocks();
  await canvia(vista, PERSONA_B, { currentUser: { id: 'B' }, generacio: 2, estat: 'dins' });
  await waitFor(() => expect(value.status).toBe('ready'));
  expect(value.getThreadMessages('fil-A')).toEqual([]);
  expect(hiHaEstatPendent()).toBe(false);
  await canvia(vista, PERSONA, { currentUser: { id: 'A' }, generacio: 3, estat: 'dins' });
  await waitFor(() => expect(value.status).toBe('ready'));
  expect(value.getThreadMessages('fil-A')).toEqual([]);
});

it('X1 · G3-XAT-R1-02 · recuperada i reenviada, la marca de repòs se’n va i un altre viatge a l’entitat no la torna', async () => {
  const vista = render(arbre());
  const { id } = await bombollaQueEspera();
  await canvia(vista, ENTITAT);
  await waitFor(() => expect(value.status).toBe('ready'));
  expect(hiHaEstatPendent()).toBe(true);
  vi.restoreAllMocks();
  await canvia(vista, PERSONA);
  await waitFor(() => expect(value.status).toBe('ready'));
  expect(value.getThreadMessages('fil-A').map((m) => [m.id, m.estatEnviament])).toEqual([[id, 'error']]);
  mock.enviaMissatge.mockReset().mockResolvedValue({ id, fil_id: 'fil-A', usuari_id: 'A', text: TEXT, seq: 2, creat_al: '2026-11-13T10:05:00Z' });
  await act(async () => { await value.reintenta(id); });
  await waitFor(() => expect(hiHaEstatPendent()).toBe(false));
  await canvia(vista, ENTITAT);
  await waitFor(() => expect(value.status).toBe('ready'));
  expect(hiHaEstatPendent()).toBe(false);
  await canvia(vista, PERSONA);
  await waitFor(() => expect(value.status).toBe('ready'));
  expect(value.getThreadMessages('fil-A').filter((m) => m.estatEnviament === 'error')).toEqual([]);
  expect(mock.enviaMissatge).toHaveBeenCalledTimes(1);
});
