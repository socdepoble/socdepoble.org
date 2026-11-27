/* Onada v1.2.27 · Gauntlet nucli cl27_1, troballa 8 (P1) · «Elimina per a
   tothom» feta per una altra persona (o per l'administració del grup) no
   arribava mai a qui ja tenia el missatge carregat. L'RPC fa un UPDATE de la
   mateixa fila (mateix seq, cap avís de canal) i, amb cursor, el client només
   llegia `xat_nous(seq > cursor)`: el text eliminat continuava a la bombolla
   fins a recarregar la pàgina.
   Correcció de client: obrir (o tornar a obrir) un fil i despertar
   l'aplicació (visibilitat, xarxa) tornen a llegir els últims 49 seq de
   davall del cursor (una sola pàgina, LIMIT_PAGINA − 1) i els fusionen per id:
   l'esborrat del servidor buida el text. El sondeig rutinari continua llegint
   des del cursor. Arnés: el d'XatContext.eliminaPendent.v1225.test.jsx. */
import { StrictMode, useLayoutEffect } from 'react';
import { act, cleanup, render, waitFor } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import '../../host.js';
import { XatProvider, useXat } from './XatContext.jsx';

const mock = vi.hoisted(() => ({
  session: { currentUser: { id: 'A' }, generacio: 1 }, actorKey: 'persona::A', pathname: '/xat', showToast: vi.fn(),
  language: undefined,
  loadFils: vi.fn(), loadMissatges: vi.fn(), enviaMissatge: vi.fn(), marcaLlegit: vi.fn(),
  creaFilDirecte: vi.fn(), carregaMembres: vi.fn(), subscribeToXat: vi.fn(), unsubscribeFromXat: vi.fn(),
  obriFilDePagina: vi.fn(), teCapacitat: vi.fn(), publicaAdjuntXat: vi.fn(),
  carregaAccionsMissatges: vi.fn(), alternaReaccio: vi.fn(), alternaDestacat: vi.fn(), alternaFixat: vi.fn(),
  eliminaPerAMi: vi.fn(), eliminaPerATothom: vi.fn(), urlAdjuntXat: vi.fn()
}));
vi.mock('../../app/contexts/SessionContext', () => ({ useSession: () => mock.session }));
vi.mock('../../app/contexts/IdentitatContext.jsx', () => ({ useIdentitat: () => ({ actorKey: mock.actorKey, identitats: undefined }) }));
vi.mock('../../app/contexts/RouterContext', () => ({ useLocation: () => ({ pathname: mock.pathname }) }));
vi.mock('../../app/contexts/UIContext', () => ({ useUIActions: () => ({ t: (_, alternativa) => alternativa, language: mock.language }) }));
vi.mock('../../components/universal/NotificationContext.jsx', () => ({ useToast: () => ({ showToast: mock.showToast }) }));
vi.mock('../../data/backendPort.js', () => mock);
vi.mock('../../host.js', () => ({ quanLlest: async () => {} }));

const CONFIG = { backendId: 'supabase', tenantId: '00000000-0000-0000-0000-00000000000a' };
const FIL = 'aaaaaaaa-0000-4000-8000-00000000000a';
const SECRET = 'El codi de la porta del magatzem és 4471';
const msg = (seq, extra = {}) => ({ id: `m-${seq}`, filId: FIL, usuariId: 'X', text: `t${seq}`, seq, creatAl: '2026-11-26T19:00:00Z', ...extra });
const fil = (extra = {}) => ({ id: FIL, titol: 'General', altresNoms: [], ultimSeq: servidor.at(-1)?.seq ?? 0, llegitFinsSeq: 1, rebutFinsSeq: 1, llegitPelsAltresFinsSeq: 0, noLlegits: 0, ultimAutorId: 'X', ultimAl: '2026-11-26T19:00:00Z', ...extra });

let value;
function Sonda() {
  const actual = useXat();
  useLayoutEffect(() => { value = actual; });
  value = actual;
  return null;
}
const arbre = () => <StrictMode><XatProvider config={CONFIG}><Sonda /></XatProvider></StrictMode>;
const pas = async (ms) => { await act(async () => { await vi.advanceTimersByTimeAsync(ms); }); };
const assenta = async () => { for (let i = 0; i < 10; i += 1) await pas(0); };

/* El «servidor», fidel a xat_historial (l'última pàgina) i a xat_nous (seq > cursor). */
let servidor;
const lecturaDelServidor = async (_, opcions = {}) => (opcions.despresDeSeq != null
  ? servidor.filter((m) => m.seq > opcions.despresDeSeq).slice(0, 100)
  : servidor.slice(-(opcions.limit ?? 50))).map((m) => ({ ...m }));
/* Com xat_elimina_per_a_tothom: UPDATE de la mateixa fila, mateix seq, cap avís de canal. */
const eliminaAlServidor = (seq) => {
  const i = servidor.findIndex((m) => m.seq === seq);
  servidor[i] = { ...servidor[i], text: null, esborratAl: '2026-11-26T19:00:30Z' };
};
const delFil = () => value.getThreadMessages(FIL).map(({ seq, text, esborrat }) => ({ seq, text, esborrat }));
/* La pròxima lectura llig el servidor ara i no torna fins a `solta()`: una lectura en vol. */
let solta;
const proximaEnVol = () => mock.loadMissatges.mockImplementationOnce(async (f, o) => {
  const resposta = await lecturaDelServidor(f, o);
  await new Promise((resol) => { solta = resol; });
  return resposta;
});
const DISCULPA = 'perdó, no era per ací';
const despres = (desDe = 0) => mock.loadMissatges.mock.calls.slice(desDe).map(([, o]) => o.despresDeSeq ?? null);

beforeEach(() => {
  vi.resetAllMocks();
  servidor = [msg(1, { text: SECRET })];
  mock.session = { currentUser: { id: 'A' }, generacio: 1 };
  mock.actorKey = 'persona::A';
  mock.pathname = '/xat';
  mock.loadFils.mockImplementation(async () => [fil()]);
  mock.loadMissatges.mockImplementation(lecturaDelServidor);
  mock.marcaLlegit.mockImplementation(async (_, o) => ({ llegitFinsSeq: 1, rebutFinsSeq: o?.rebutFinsSeq ?? 1 }));
  mock.subscribeToXat.mockResolvedValue({ subscription: 'sub', error: null });
  mock.unsubscribeFromXat.mockResolvedValue(null);
  mock.teCapacitat.mockReturnValue(true);
  mock.carregaAccionsMissatges.mockResolvedValue({ missatges: [], teMes: false, seguentId: null });
});
afterEach(() => { cleanup(); vi.useRealTimers(); });

async function obert() {
  render(arbre());
  await waitFor(() => expect(value.status).toBe('ready'));
  vi.useFakeTimers();
  act(() => value.obriFil(FIL));
  await act(async () => { await vi.dynamicImportSettled(); });
  await assenta();
}
async function reobri() {
  act(() => value.obriFil(null));
  await assenta();
  act(() => value.obriFil(FIL));
  await assenta();
}

describe('troballa 8 · una eliminació remota arriba a qui ja té el missatge carregat', () => {
  it('Joan torna a obrir el grup: la bombolla eliminada ja no porta el text', async () => {
    await obert();
    expect(delFil()).toEqual([{ seq: 1, text: SECRET, esborrat: false }]);
    eliminaAlServidor(1);
    await reobri();
    expect(delFil()).toEqual([{ seq: 1, text: '', esborrat: true }]);
  });

  it('Maria només l’havia rebut en segon pla: en obrir-lo, ja ix eliminat', async () => {
    mock.pathname = '/mur';
    mock.loadFils.mockImplementation(async () => [fil({ rebutFinsSeq: 0, llegitFinsSeq: 0, noLlegits: 1 })]);
    render(arbre());
    await waitFor(() => expect(value.status).toBe('ready'));
    await waitFor(() => expect(delFil()).toEqual([{ seq: 1, text: SECRET, esborrat: false }]));
    expect(despres()).toEqual([null]);
    vi.useFakeTimers();
    eliminaAlServidor(1);
    await pas(5 * 60000);
    act(() => value.obriFil(FIL));
    await act(async () => { await vi.dynamicImportSettled(); });
    await assenta();
    expect(delFil()).toEqual([{ seq: 1, text: '', esborrat: true }]);
  });

  it('tornar a l’aplicació amb el fil obert (visibilitat) també ho porta', async () => {
    await obert();
    eliminaAlServidor(1);
    act(() => { document.dispatchEvent(new Event('visibilitychange')); });
    await pas(300);
    await assenta();
    expect(delFil()).toEqual([{ seq: 1, text: '', esborrat: true }]);
  });

  it('amb el fil obert sense eixir-ne, la renovació del JWT (cada hora) també ho porta', async () => {
    const vista = render(arbre());
    await waitFor(() => expect(value.status).toBe('ready'));
    act(() => value.obriFil(FIL));
    await waitFor(() => expect(delFil()).toEqual([{ seq: 1, text: SECRET, esborrat: false }]));
    eliminaAlServidor(1);
    mock.session = { ...mock.session, generacio: 2 };
    vista.rerender(arbre());
    await waitFor(() => expect(delFil()).toEqual([{ seq: 1, text: '', esborrat: true }]));
  });

  it('només la primera pàgina en torna a llegir 49; les següents i el sondeig, des del cursor', async () => {
    servidor = Array.from({ length: 120 }, (_, i) => msg(i + 1));
    await obert();
    /* La primera obertura és completa (l'StrictMode n'hi afig una incremental des del cursor). */
    expect(despres()[0]).toBe(null);
    for (let s = 121; s <= 180; s += 1) servidor.push(msg(s));
    const abans = mock.loadMissatges.mock.calls.length;
    await reobri();
    /* 120 − 49 = 71: torna 72..171 (plena); la següent, des del cursor 171. */
    expect(despres(abans)).toEqual([71, 171]);
    /* La finestra no es retalla: 71..120 de l'obertura més 121..180. */
    expect(delFil().map((m) => m.seq)).toEqual(Array.from({ length: 110 }, (_, i) => i + 71));
    const ara = mock.loadMissatges.mock.calls.length;
    await pas(5000);
    expect(despres(ara)).toEqual([180]);
  });
});

/* Esmena del revisor (troballa 8) · La resincronització es perdia quan ja
   volava una lectura del mateix fil: la crida s'hi apegava (`deNou`) i la
   lectura repetida usava el `resinc` de qui l'havia oberta. I una lectura de
   resincronització fallida del despertar tampoc no la tornava a demanar. */
describe('troballa 8 · la resincronització no es perd amb una lectura en vol ni amb una fallada', () => {
  it('Maria l’obri mentre la lectura en segon pla encara vola: el missatge ix eliminat', async () => {
    mock.pathname = '/mur';
    mock.loadFils.mockImplementation(async () => [fil({ rebutFinsSeq: 0, llegitFinsSeq: 0, noLlegits: 1 })]);
    render(arbre());
    await waitFor(() => expect(value.status).toBe('ready'));
    await waitFor(() => expect(delFil()).toEqual([{ seq: 1, text: SECRET, esborrat: false }]));
    vi.useFakeTimers();
    /* La Pepa l'elimina i escriu la disculpa. Maria torna a l'aplicació: la
       llista hi veu el seq 2 i l'entrega en segon pla en llança la lectura. */
    eliminaAlServidor(1);
    servidor.push(msg(2, { text: DISCULPA }));
    proximaEnVol();
    const abans = mock.loadMissatges.mock.calls.length;
    act(() => { document.dispatchEvent(new Event('visibilitychange')); });
    await pas(300);
    await assenta();
    expect(despres(abans)).toEqual([1]);
    act(() => value.obriFil(FIL));
    await act(async () => { await vi.dynamicImportSettled(); });
    await assenta();
    await act(async () => { solta(); });
    await assenta();
    expect(delFil()).toEqual([{ seq: 1, text: '', esborrat: true }, { seq: 2, text: DISCULPA, esborrat: false }]);
    expect(despres(abans)).toEqual([1, 0]);
  });

  it('la xarxa torna mentre el sondeig del fil obert vola: també ho porta', async () => {
    await obert();
    eliminaAlServidor(1);
    proximaEnVol();
    const abans = mock.loadMissatges.mock.calls.length;
    await pas(5000);
    expect(despres(abans)).toEqual([1]);
    act(() => { window.dispatchEvent(new Event('online')); });
    await assenta();
    await act(async () => { solta(); });
    await assenta();
    expect(delFil()).toEqual([{ seq: 1, text: '', esborrat: true }]);
  });

  it('si la lectura del despertar falla, el reintent del fil torna a resincronitzar', async () => {
    await obert();
    eliminaAlServidor(1);
    mock.loadMissatges.mockRejectedValueOnce(Object.assign(new Error('xarxa feble'), { retriable: true }));
    const abans = mock.loadMissatges.mock.calls.length;
    act(() => { window.dispatchEvent(new Event('online')); });
    await assenta();
    expect(despres(abans)).toEqual([0]);
    expect(delFil()).toEqual([{ seq: 1, text: SECRET, esborrat: false }]);
    await pas(6 * 30000);
    expect(despres(abans)[1]).toBe(0);
    expect(delFil()).toEqual([{ seq: 1, text: '', esborrat: true }]);
  });
});

/* K16-XS27-A · La resincronització d'obrir (o de renovar) es gastava abans
   que la lectura tornara: si eixa lectura fallava, cap crida no la reprenia
   fins al despertar següent i el text eliminat es quedava a la bombolla.
   K16-XS27-B · La lectura que resincronitza demanava els 49 seq de davall del
   cursor amb la pàgina normal (50, com xat_nous amb el límit per defecte de
   l'adaptador): en portava 49 de vells i 1 de nou, i la resta dels nous
   esperava una altra volta de xarxa. */
describe('K16-XS27 · la resincronització fallida es reprén i no es menja la pàgina dels nous', () => {
  /* Fidel a xat_nous amb el límit que passa l'adaptador (50 per defecte). */
  const lecturaAmbLimit = async (_, opcions = {}) => (opcions.despresDeSeq != null
    ? servidor.filter((m) => m.seq > opcions.despresDeSeq).slice(0, opcions.limit ?? 50)
    : servidor.slice(-(opcions.limit ?? 50))).map((m) => ({ ...m }));

  it('A · la lectura d’obrir falla: la lectura següent del mateix fil torna a resincronitzar', async () => {
    await obert();
    eliminaAlServidor(1);
    act(() => value.obriFil(null));
    await assenta();
    mock.loadMissatges.mockRejectedValueOnce(Object.assign(new Error('xarxa feble'), { retriable: true }));
    const abans = mock.loadMissatges.mock.calls.length;
    act(() => value.obriFil(FIL));
    await assenta();
    expect(despres(abans)).toEqual([0]);
    expect(delFil()).toEqual([{ seq: 1, text: SECRET, esborrat: false }]);
    /* El sondeig del fil obert (sense `resinc` propi) porta la pendent. */
    await pas(5000);
    expect(despres(abans)).toEqual([0, 0]);
    expect(delFil()).toEqual([{ seq: 1, text: '', esborrat: true }]);
    /* Feta la resincronització, el sondeig torna al cursor. */
    await pas(30000);
    expect(despres(abans)).toEqual([0, 0, 1]);
  });

  it('B · amb 5 missatges nous i resincronització, arriben els 5 amb la primera lectura', async () => {
    servidor = Array.from({ length: 60 }, (_, i) => msg(i + 1));
    mock.loadMissatges.mockImplementation(lecturaAmbLimit);
    await obert();
    act(() => value.obriFil(null));
    await assenta();
    for (let s = 61; s <= 65; s += 1) servidor.push(msg(s));
    const abans = mock.loadMissatges.mock.calls.length;
    /* Xarxa rural: només la primera volta arriba; qualsevol altra falla. */
    mock.loadMissatges.mockImplementation(async (f, o) => {
      if (mock.loadMissatges.mock.calls.length > abans + 1) {
        throw Object.assign(new Error('xarxa feble'), { retriable: true });
      }
      return lecturaAmbLimit(f, o);
    });
    act(() => value.obriFil(FIL));
    await assenta();
    expect(despres(abans)).toEqual([11]);
    /* La finestra (12..60) més una pàgina normal, dins del sostre de l'adaptador (100). */
    const { limit } = mock.loadMissatges.mock.calls[abans][1];
    expect(limit).toBeGreaterThanOrEqual(49 + 50);
    expect(limit).toBeLessThanOrEqual(100);
    expect(delFil().map((m) => m.seq).slice(-6)).toEqual([60, 61, 62, 63, 64, 65]);
  });
});
