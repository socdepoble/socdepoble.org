/* Fase D (261020, tasca 2; pla 261020_1300) · El xat amb la moderació per
   damunt (ací, un valor de prova de ModeracioContext):
   · la porta de les normes viu dins de XatContext, a l'ÚNIC sendChatMessage
     que s'exposa (crítica 261020, troballa 1): declinar llança un AbortError
     i no s'envia ni es pinta res; el xat de la IAIA no hi passa;
   · el que ha escrit qui has bloquejat arriba anotat (sense text), la vista
     prèvia del directe s'amaga, cap avís no en salta i el directe no compta
     als no llegits (crítica 261020, troballa 15). Les dades crues no es
     toquen. */
import React from 'react';
import { act, cleanup, render, waitFor } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, test, vi } from 'vitest';
import '../../host.js';
import { XatProvider, useXat } from './XatContext.jsx';
import FitxaComunitat from './components/FitxaComunitat.jsx';
import { ModeracioContext } from '../../components/PedraSeca/hooks/moderacioDePoble.js';
import { IAIA_ID } from '../../data/identitatsSeed.js';

const mock = vi.hoisted(() => ({
  session: { currentUser: { id: 'A' }, generacio: 1 }, actorKey: 'persona::A', pathname: '/mur', showToast: vi.fn(),
  loadFils: vi.fn(), loadMissatges: vi.fn(), enviaMissatge: vi.fn(), marcaLlegit: vi.fn(),
  creaFilDirecte: vi.fn(), carregaMembres: vi.fn(), subscribeToXat: vi.fn(), unsubscribeFromXat: vi.fn(),
  obriFilDePagina: vi.fn(), teCapacitat: vi.fn(), publicaAdjuntXat: vi.fn()
}));
vi.mock('../../app/contexts/SessionContext', () => ({ useSession: () => mock.session }));
vi.mock('../../app/contexts/IdentitatContext.jsx', () => ({ useIdentitat: () => ({ actorKey: mock.actorKey, identitats: undefined }) }));
vi.mock('../../app/contexts/RouterContext', () => ({ useLocation: () => ({ pathname: mock.pathname }) }));
vi.mock('../../app/contexts/UIContext', () => ({ useUIActions: () => ({ t: (_, fallback) => fallback }) }));
vi.mock('../../components/universal/NotificationContext.jsx', () => ({ useToast: () => ({ showToast: mock.showToast }) }));
vi.mock('../../data/backendPort.js', () => mock);
vi.mock('../../host.js', () => ({ quanLlest: async () => {} }));

const ara = '2026-10-20T10:00:00Z';
const PEPA = 'pepa';
const filsDelServidor = (extra = {}) => [
  { id: 'f-pepa', tipus: 'directe', titol: 'Pepa', altres: [{ id: PEPA, nom: 'Pepa', tipus: 'persona' }], ultimText: 'Insult', ultimSeq: 2,
    llegitFinsSeq: 0, noLlegits: 2, ultimAutorId: PEPA, ultimAl: ara, ...extra.pepa },
  { id: 'f-joan', tipus: 'directe', titol: 'Joan', altres: [{ id: 'joan', nom: 'Joan', tipus: 'persona' }], ultimText: 'Bon dia', ultimSeq: 1,
    llegitFinsSeq: 0, noLlegits: 1, ultimAutorId: 'joan', ultimAl: ara, ...extra.joan },
  { id: 'd-iaia', tipus: 'directe', titol: 'IAIA MarIA', altres: [{ id: IAIA_ID, nom: 'IAIA MarIA', tipus: 'ia' }], ultimSeq: 0,
    llegitFinsSeq: 0, noLlegits: 0, ultimAutorId: null, ultimAl: ara }
];
const missatge = (id, seq, usuariId, text, extra = {}) => ({ id, filId: 'f-pepa', usuariId, autorNom: usuariId, text, seq, creatAl: ara, ...extra });

let value;
function Probe() {
  value = useXat();
  return null;
}
const pepaBloquejada = (id) => id === PEPA;
const munta = (moderacio) => {
  const xat = <XatProvider config={{ backendId: 'supabase', tenantId: '00000000-0000-0000-0000-00000000000a' }}><Probe /></XatProvider>;
  return render(moderacio === undefined ? xat : <ModeracioContext.Provider value={moderacio}>{xat}</ModeracioContext.Provider>);
};
const fil = (id) => value.chatThreads.find((f) => f.id === id);

beforeEach(() => {
  vi.clearAllMocks(); localStorage.clear(); mock.pathname = '/mur';
  mock.session = { currentUser: { id: 'A' }, generacio: 1 };
  mock.loadFils.mockResolvedValue(filsDelServidor());
  mock.loadMissatges.mockResolvedValue([missatge('m1', 1, PEPA, 'Insult', { metadades: { adjunts: ['x'] } }), missatge('m2', 2, 'A', 'Para')]);
  mock.subscribeToXat.mockResolvedValue({ subscription: null, error: null });
  mock.marcaLlegit.mockResolvedValue({ llegitFinsSeq: 2, rebutFinsSeq: 2 });
  mock.enviaMissatge.mockImplementation(async (filId, { id, text }) => ({ id, filId, usuariId: 'A', text, seq: 9, creatAl: ara }));
  mock.teCapacitat.mockReturnValue(true);
});
afterEach(() => { cleanup(); localStorage.clear(); });

describe('la porta de les normes, a l’únic sendChatMessage', () => {
  test('declinar llança un AbortError i no s’envia ni es pinta res', async () => {
    const asseguraNormes = vi.fn(async () => false);
    munta({ esPersonaBloquejada: () => false, asseguraNormes });
    await waitFor(() => expect(value.status).toBe('ready'));
    await act(async () => {
      await expect(value.sendChatMessage(fil('f-joan'), 'Hola, Joan')).rejects.toMatchObject({ name: 'AbortError' });
    });
    expect(asseguraNormes).toHaveBeenCalledTimes(1);
    expect(mock.enviaMissatge).not.toHaveBeenCalled();
    expect(value.getThreadMessages('f-joan')).toEqual([]);
  });

  test('acceptades, s’envia com sempre (també amb la resposta citada)', async () => {
    const asseguraNormes = vi.fn(async () => true);
    munta({ esPersonaBloquejada: () => false, asseguraNormes });
    await waitFor(() => expect(value.status).toBe('ready'));
    await act(async () => { await value.sendChatMessage(fil('f-joan'), 'Hola', { respostaA: 'm0' }); });
    expect(mock.enviaMissatge).toHaveBeenCalledWith('f-joan', expect.objectContaining({ text: 'Hola', respostaA: 'm0' }), expect.anything());
  });

  test('el xat de la IAIA i un text buit no hi passen; sense proveïdor, tampoc', async () => {
    const asseguraNormes = vi.fn(async () => false);
    const vista = munta({ esPersonaBloquejada: () => false, asseguraNormes });
    await waitFor(() => expect(value.status).toBe('ready'));
    await act(async () => { await value.sendChatMessage(fil('d-iaia'), 'Hola, iaia'); });
    await act(async () => { await value.sendChatMessage(fil('f-joan'), '   '); });
    expect(asseguraNormes).not.toHaveBeenCalled();
    expect(mock.enviaMissatge).toHaveBeenCalledTimes(1);
    vista.unmount();
    munta(undefined);
    await waitFor(() => expect(value.status).toBe('ready'));
    await act(async () => { await value.sendChatMessage(fil('f-joan'), 'Sense porta'); });
    expect(mock.enviaMissatge).toHaveBeenCalledTimes(2);
  });

  /* Integració 261024 (Codex C-02) · El xat PÚBLIC de la pàgina /iaia el llig
     el poble i el servidor hi exigix les normes (2610241400): ara també hi
     passa la porta. El privat amb la IAIA (dalt), no. */
  test('el xat públic de la pàgina /iaia passa per la porta', async () => {
    const pagina = { id: 'p-iaia', tipus: 'grup', titol: 'L’ànima de la iaia', subjecte: { tipus: 'pagina', id: '/iaia' }, altres: [],
      ultimSeq: 0, llegitFinsSeq: 0, noLlegits: 0, ultimAutorId: null, ultimAl: ara };
    mock.loadFils.mockResolvedValue([...filsDelServidor(), pagina]);
    const asseguraNormes = vi.fn(async () => false);
    munta({ esPersonaBloquejada: () => false, asseguraNormes });
    await waitFor(() => expect(fil('p-iaia')).toBeTruthy());
    await act(async () => {
      await expect(value.sendChatMessage(fil('p-iaia'), 'Bon dia, poble')).rejects.toMatchObject({ name: 'AbortError' });
    });
    expect(asseguraNormes).toHaveBeenCalledTimes(1);
    expect(mock.enviaMissatge).not.toHaveBeenCalled();
  });
});

/* Integració 261024 (Codex C-02) · El servidor rebutja igualment el missatge
   (SDP-MOD-428: el record d'este dispositiu ja no valia). L'adaptador ho porta
   a la causa; XatContext torna a obrir la porta amb { rebutjades: true } i,
   acceptades, reenvia el MATEIX missatge (el mateix id) una sola vegada. Mai en
   bucle: declinades, o rebutjat de nou, la bombolla queda en error amb el
   motiu i el codi. */
const rebuigNormes = () => Object.assign(new Error('No s’ha pogut enviar el missatge.'), {
  code: 'XAT', retriable: false,
  cause: { status: 403, message: 'Supabase 403: {"code":"42501","message":"SDP-MOD-428: cal acceptar les normes de convivència."}' }
});
const MOTIU = 'Per a publicar, cal acceptar les normes de convivència.';

describe('el rebuig del servidor per les normes (SDP-MOD-428)', () => {
  test('torna a obrir la porta i, acceptades, reenvia el mateix missatge una sola vegada', async () => {
    const asseguraNormes = vi.fn(async () => true);
    mock.enviaMissatge.mockRejectedValueOnce(rebuigNormes());
    munta({ esPersonaBloquejada: () => false, asseguraNormes });
    await waitFor(() => expect(value.status).toBe('ready'));
    let enviats;
    await act(async () => { enviats = await value.sendChatMessage(fil('f-joan'), 'Hola, Joan'); });
    expect(asseguraNormes.mock.calls).toEqual([[], [{ rebutjades: true }]]);
    expect(mock.enviaMissatge).toHaveBeenCalledTimes(2);
    const [primer, segon] = mock.enviaMissatge.mock.calls.map(([, entrada]) => entrada.id);
    expect(segon).toBe(primer);
    expect(enviats).toHaveLength(1);
    expect(value.getThreadMessages('f-joan')).toEqual([expect.objectContaining({ id: primer, text: 'Hola, Joan' })]);
    expect(value.getThreadMessages('f-joan')[0].estatEnviament).not.toBe('error');
  });

  test('declinades, la bombolla queda en error amb el motiu i el codi, sense cap altre intent', async () => {
    const asseguraNormes = vi.fn(async (opcions) => !opcions?.rebutjades);
    mock.enviaMissatge.mockRejectedValue(rebuigNormes());
    munta({ esPersonaBloquejada: () => false, asseguraNormes });
    await waitFor(() => expect(value.status).toBe('ready'));
    await act(async () => { await value.sendChatMessage(fil('f-joan'), 'Hola, Joan'); });
    expect(asseguraNormes).toHaveBeenCalledTimes(2);
    expect(mock.enviaMissatge).toHaveBeenCalledTimes(1);
    expect(value.getThreadMessages('f-joan')).toEqual([
      expect.objectContaining({ text: 'Hola, Joan', estatEnviament: 'error', error: MOTIU, codiError: 'SDP-MOD-428' })
    ]);
  });

  test('acceptades però rebutjat de nou: cap tercer intent ni cap segon diàleg (mai en bucle)', async () => {
    const asseguraNormes = vi.fn(async () => true);
    mock.enviaMissatge.mockRejectedValue(rebuigNormes());
    munta({ esPersonaBloquejada: () => false, asseguraNormes });
    await waitFor(() => expect(value.status).toBe('ready'));
    await act(async () => { await value.sendChatMessage(fil('f-joan'), 'Hola, Joan'); });
    expect(asseguraNormes).toHaveBeenCalledTimes(2);
    expect(mock.enviaMissatge).toHaveBeenCalledTimes(2);
    expect(value.getThreadMessages('f-joan')).toEqual([expect.objectContaining({ estatEnviament: 'error', codiError: 'SDP-MOD-428' })]);
  });

  test('un altre error definitiu no obri cap porta; sense proveïdor, la bombolla de sempre', async () => {
    const asseguraNormes = vi.fn(async () => true);
    mock.enviaMissatge.mockRejectedValue(Object.assign(new Error('No pots escriure ací.'), { code: 'SDP-XAT-011', retriable: false }));
    const vista = munta({ esPersonaBloquejada: () => false, asseguraNormes });
    await waitFor(() => expect(value.status).toBe('ready'));
    await act(async () => { await value.sendChatMessage(fil('f-joan'), 'Hola'); });
    expect(asseguraNormes).toHaveBeenCalledTimes(1);
    expect(value.getThreadMessages('f-joan')).toEqual([expect.objectContaining({ estatEnviament: 'error', codiError: 'SDP-XAT-011' })]);
    vista.unmount();
    mock.enviaMissatge.mockReset().mockRejectedValue(rebuigNormes());
    munta(undefined);
    await waitFor(() => expect(value.status).toBe('ready'));
    await act(async () => { await value.sendChatMessage(fil('f-joan'), 'Sense porta'); });
    expect(mock.enviaMissatge).toHaveBeenCalledTimes(1);
    expect(value.getThreadMessages('f-joan')).toEqual([expect.objectContaining({ estatEnviament: 'error', codiError: 'SDP-MOD-428' })]);
  });

  test('un adjunt rebutjat per les normes: torna a preguntar, el reenvia una vegada i, declinades, l’AbortError de sempre', async () => {
    const adjunt = { id: '9b2c3d4e-5f60-4a71-8b92-c3d4e5f6a7b8', fitxer: new Blob(['x'], { type: 'image/webp' }), tipus: 'foto' };
    const desat = { id: adjunt.id, filId: 'f-joan', usuariId: 'A', text: null, tipus: 'foto', seq: 10, creatAl: ara };
    const asseguraNormes = vi.fn(async () => true);
    mock.publicaAdjuntXat.mockRejectedValueOnce(Object.assign(new Error('servidor'), { code: 'servidor', cause: rebuigNormes().cause }))
      .mockResolvedValueOnce(desat);
    const vista = munta({ esPersonaBloquejada: () => false, asseguraNormes });
    await waitFor(() => expect(value.status).toBe('ready'));
    let resultat;
    await act(async () => { resultat = await value.sendChatMedia(fil('f-joan'), adjunt); });
    expect(asseguraNormes.mock.calls).toEqual([[], [{ rebutjades: true }]]);
    expect(mock.publicaAdjuntXat).toHaveBeenCalledTimes(2);
    expect(mock.publicaAdjuntXat.mock.calls.map(([filId, entrada]) => [filId, entrada.id])).toEqual([['f-joan', adjunt.id], ['f-joan', adjunt.id]]);
    expect(resultat).toEqual([expect.objectContaining({ id: adjunt.id })]);
    vista.unmount();

    const declina = vi.fn(async (opcions) => !opcions?.rebutjades);
    mock.publicaAdjuntXat.mockReset().mockRejectedValue(Object.assign(new Error('servidor'), { code: 'servidor', cause: rebuigNormes().cause }));
    munta({ esPersonaBloquejada: () => false, asseguraNormes: declina });
    await waitFor(() => expect(value.status).toBe('ready'));
    await act(async () => {
      await expect(value.sendChatMedia(fil('f-joan'), adjunt)).rejects.toMatchObject({ name: 'AbortError' });
    });
    expect(declina).toHaveBeenCalledTimes(2);
    expect(mock.publicaAdjuntXat).toHaveBeenCalledTimes(1);
  });
});

describe('el que has bloquejat, amagat a la font', () => {
  test('els missatges de la persona bloquejada arriben anotats i sense text; els propis, igual', async () => {
    munta({ esPersonaBloquejada: pepaBloquejada, asseguraNormes: async () => true });
    await waitFor(() => expect(value.status).toBe('ready'));
    act(() => value.obriFil('f-pepa'));
    await waitFor(() => expect(value.getThreadMessages('f-pepa')).toHaveLength(2));
    const [d_ella, meu] = value.getThreadMessages('f-pepa');
    expect(d_ella).toMatchObject({ id: 'm1', seq: 1, sender: 'other', text: '', metadades: {}, bloquejat: true });
    expect(meu).toMatchObject({ id: 'm2', text: 'Para', sender: 'me' });
    expect(meu.bloquejat).toBeUndefined();
    expect(value.chatMessages[0]).toMatchObject({ id: 'm1', bloquejat: true, text: '' });
  });

  test('un missatge signat per una entitat no s’anota (no es revela qui l’opera)', async () => {
    mock.loadMissatges.mockResolvedValue([missatge('m1', 1, PEPA, 'Oferta del forn', { comOrgId: 'forn' })]);
    munta({ esPersonaBloquejada: pepaBloquejada, asseguraNormes: async () => true });
    await waitFor(() => expect(value.status).toBe('ready'));
    act(() => value.obriFil('f-pepa'));
    await waitFor(() => expect(value.getThreadMessages('f-pepa')).toHaveLength(1));
    expect(value.getThreadMessages('f-pepa')[0]).toMatchObject({ text: 'Oferta del forn' });
    expect(value.getThreadMessages('f-pepa')[0].bloquejat).toBeUndefined();
  });

  test('la vista prèvia del directe s’amaga i el directe no compta als no llegits ni als contactes freqüents', async () => {
    munta({ esPersonaBloquejada: pepaBloquejada, asseguraNormes: async () => true });
    await waitFor(() => expect(value.status).toBe('ready'));
    expect(fil('f-pepa')).toMatchObject({ ultimText: '', ultimAmagat: true });
    expect(fil('f-joan')).toMatchObject({ ultimText: 'Bon dia' });
    expect(fil('f-joan').ultimAmagat).toBeUndefined();
    expect(value.totalNoLlegits).toBe(1);
    expect(value.contactesFrequents.map((c) => c.usuari_id)).toContain('joan');
    expect(value.contactesFrequents.map((c) => c.usuari_id)).not.toContain(PEPA);
  });

  /* MOD-UGC-03 · El «General» d'una comunitat i els grups de pàgina naixen amb
     subjecte i sense org_id (xat_fil_del_subjecte): només hi signen persones,
     així que la prèvia de qui has bloquejat s'amaga també a la fitxa de la
     comunitat i a «Comunitats» (comunitats), no sols a la llista. */
  const comunitatAmb = (extraGeneral = {}) => [
    ...filsDelServidor(),
    { id: 'c-torre', tipus: 'comunitat', titol: 'La Torre', subjecte: { tipus: 'poble', id: 'la-torre' }, altres: [],
      ultimSeq: 0, llegitFinsSeq: 0, noLlegits: 0, ultimAutorId: null, ultimAl: ara },
    { id: 'g-general', tipus: 'grup', titol: 'General', comunitatId: 'c-torre', subjecte: { tipus: 'poble', id: 'la-torre' },
      altres: [], ultimText: 'Insult de la Pepa', ultimSeq: 4, llegitFinsSeq: 3, noLlegits: 1, ultimAutorId: PEPA, ultimAl: ara, ...extraGeneral }
  ];
  const fillDeLaComunitat = () => value.comunitats.find((c) => c.fil.id === 'c-torre')?.fills.find((f) => f.id === 'g-general');

  test('MOD-UGC-03 · la prèvia del «General» de qui has bloquejat s’amaga a comunitats i a la fitxa', async () => {
    mock.loadFils.mockResolvedValue(comunitatAmb());
    munta({ esPersonaBloquejada: pepaBloquejada, asseguraNormes: async () => true });
    await waitFor(() => expect(fillDeLaComunitat()).toBeTruthy());
    expect(fillDeLaComunitat()).toMatchObject({ ultimText: '', ultimAmagat: true, noLlegits: 1, ultimAl: ara });
    expect(fil('g-general')).toMatchObject({ ultimText: '', ultimAmagat: true });
    const comunitat = value.comunitats.find((c) => c.fil.id === 'c-torre');
    expect(comunitat.noLlegits).toBe(1);
    const vista = render(<FitxaComunitat comunitat={comunitat} onObriFil={() => {}} onAfegirGrup={() => {}} t={(_, alt) => alt} locale="ca-ES" joId="A" />);
    expect(vista.container.textContent).not.toContain('Insult de la Pepa');
    expect(vista.getByText('Missatge amagat')).toBeTruthy();
  });

  test('MOD-UGC-03 · un grup d’entitat continua mostrant la prèvia (no delata qui l’opera); sense bloquejos, res no canvia', async () => {
    mock.loadFils.mockResolvedValue(comunitatAmb({ entitatId: 'forn', entitatNom: 'El Forn' }));
    const vista = munta({ esPersonaBloquejada: pepaBloquejada, asseguraNormes: async () => true });
    await waitFor(() => expect(fillDeLaComunitat()).toBeTruthy());
    expect(fillDeLaComunitat()).toMatchObject({ ultimText: 'Insult de la Pepa' });
    expect(fillDeLaComunitat().ultimAmagat).toBeUndefined();
    vista.unmount();
    mock.loadFils.mockResolvedValue(comunitatAmb());
    munta({ esPersonaBloquejada: () => false, asseguraNormes: async () => true });
    await waitFor(() => expect(fillDeLaComunitat()).toBeTruthy());
    expect(fillDeLaComunitat()).toMatchObject({ ultimText: 'Insult de la Pepa', noLlegits: 1 });
    expect(fillDeLaComunitat().ultimAmagat).toBeUndefined();
  });

  test('sense cap bloqueig, la llista i el recompte de sempre', async () => {
    munta({ esPersonaBloquejada: () => false, asseguraNormes: async () => true });
    await waitFor(() => expect(value.status).toBe('ready'));
    expect(fil('f-pepa')).toMatchObject({ ultimText: 'Insult' });
    expect(value.totalNoLlegits).toBe(3);
  });

  test('cap avís d’un missatge nou de qui has bloquejat; del d’una altra persona, sí', async () => {
    munta({ esPersonaBloquejada: pepaBloquejada, asseguraNormes: async () => true });
    await waitFor(() => expect(value.status).toBe('ready'));
    mock.showToast.mockClear();
    mock.loadFils.mockResolvedValue(filsDelServidor({ pepa: { ultimSeq: 3, noLlegits: 3 }, joan: { ultimSeq: 2, noLlegits: 2 } }));
    await act(async () => { await value.recarrega(); });
    await waitFor(() => expect(mock.showToast).toHaveBeenCalledTimes(1));
    expect(mock.showToast).toHaveBeenCalledWith('Missatge nou de Joan');
  });
});

/* XAT-03 · Amb el mateix muntatge: el progrés de la pujada que demana
   ControlsAdjunt arriba al port per sendChatMedia, també en el reenviament
   després d'acceptar les normes; sense, la crida és la de sempre. */
describe('el progrés de la pujada passa al port', () => {
  test('sendChatMedia passa onProgres a publicaAdjuntXat (i el reenviament també)', async () => {
    const adjunt = { id: '9b2c3d4e-5f60-4a71-8b92-c3d4e5f6a7b9', fitxer: new Blob(['x'], { type: 'image/webp' }), tipus: 'foto' };
    const desat = { id: adjunt.id, filId: 'f-joan', usuariId: 'A', text: null, tipus: 'foto', seq: 11, creatAl: ara };
    mock.publicaAdjuntXat.mockRejectedValueOnce(Object.assign(new Error('servidor'), { code: 'servidor', cause: rebuigNormes().cause }))
      .mockResolvedValueOnce(desat);
    const vista = munta({ esPersonaBloquejada: () => false, asseguraNormes: async () => true });
    await waitFor(() => expect(value.status).toBe('ready'));
    const onProgres = vi.fn();
    await act(async () => { await value.sendChatMedia(fil('f-joan'), adjunt, { onProgres }); });
    expect(mock.publicaAdjuntXat).toHaveBeenCalledTimes(2);
    for (const [, , config] of mock.publicaAdjuntXat.mock.calls) {
      expect(config).toMatchObject({ backendId: 'supabase', signal: expect.any(AbortSignal), onProgres });
    }
    vista.unmount();
    mock.publicaAdjuntXat.mockReset().mockResolvedValue(desat);
    munta({ esPersonaBloquejada: () => false, asseguraNormes: async () => true });
    await waitFor(() => expect(value.status).toBe('ready'));
    await act(async () => { await value.sendChatMedia(fil('f-joan'), adjunt); });
    expect(mock.publicaAdjuntXat.mock.calls[0][2].onProgres).toBeUndefined();
  });
});
