/* Gauntlet cl27 (troballa 13) · La moderació fallava oberta: si la primera
   lectura dels bloquejos fallava (timeout, «Failed to fetch»), el proveïdor
   quedava en 'error', esPersonaBloquejada valia MAI i el Xat tornava a
   ensenyar el text de qui havies bloquejat fins a la renovació següent del
   JWT o la recàrrega de l'app: ningú no tornava a demanar la llista. Ara,
   amb 'error', es torna a demanar sola cada 30 s fins que arriba. Esmena
   (revisió del grup) · 'no-disponible' (sense la migració) és un estat del
   producte, no una fallada: cap reintent. I el reintent no es publica: el
   valor continua en 'error' amb el mateix codi fins que hi ha resultat (cap
   «Carregant…», l'alerta no es remunta ni es torna a anunciar). El mateix
   banc que ModeracioContext.test.jsx (port de mentida, StrictMode). */
import React, { StrictMode } from 'react';
import { act, cleanup, render, screen } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, test, vi } from 'vitest';

const m = vi.hoisted(() => ({
  session: { currentUser: { id: 'A' }, generacio: 1 }, toast: vi.fn(), caps: new Set(),
  llistaBloquejos: vi.fn(), estatNormes: vi.fn()
}));
vi.mock('./SessionContext.jsx', () => ({ useSession: () => m.session }));
vi.mock('../../host.js', () => ({ quanLlest: async () => undefined }));
vi.mock('../../components/universal/NotificationContext.jsx', () => ({ useToast: () => ({ showToast: m.toast }) }));
vi.mock('../../data/backendPort.js', () => ({
  teCapacitat: (nom) => m.caps.has(nom),
  llistaBloquejos: (...a) => m.llistaBloquejos(...a),
  bloquejaAutor: vi.fn(), desbloquejaAutor: vi.fn(), denunciaContingut: vi.fn(), acceptaNormes: vi.fn(),
  estatNormes: (...a) => m.estatNormes(...a)
}));
import { ProveidorModeracio } from './ModeracioContext.jsx';
import { useModeracio } from '../../components/PedraSeca/hooks/moderacioDePoble.js';
import { LlistaBloquejos } from '../../components/universal/LlistaBloquejos.jsx';
import { CODI_MODERACIO, VERSIO_NORMES_CONVIVENCIA, errorDeModeracio } from '../../data/contracte.js';

const REMOT = Object.freeze({ dataMode: 'remote', supabaseUrl: 'http://localhost:54321', tenantId: '7a1b2c3d-4e5f-4a60-8b71-c2d3e4f5a6b7' });
const PEPA = Object.freeze({ tipus: 'persona', id: 'pepa', nom: 'Pepa', creatAl: '2026-10-19T10:00:00Z' });
const DE_PEPA = { id: 'p1', ownerUserId: 'pepa' };
const sensexarxa = () => new TypeError('Failed to fetch');

let valor;
let valors;
function Sonda() { valor = useModeracio(); return null; }
/* La llista de bloquejos real (Ajustos del xat, Privacitat), damunt del valor. */
function AmbLlista() { valor = useModeracio(); valors.add(valor); return <LlistaBloquejos moderacio={valor} />; }
const arbre = (Fill = Sonda) => (
  <StrictMode>
    <ProveidorModeracio config={REMOT}>
      <Fill />
    </ProveidorModeracio>
  </StrictMode>
);
/* Només els temporitzadors són de mentida: les promeses del recurs corren. */
const passa = (ms) => act(async () => { await vi.advanceTimersByTimeAsync(ms); });
async function muntaAmbError(Fill) {
  const vista = render(arbre(Fill));
  for (let i = 0; i < 20 && valor?.estatBloquejos !== 'error'; i += 1) await passa(0);
  expect(valor.estatBloquejos).toBe('error');
  return vista;
}

beforeEach(() => {
  vi.clearAllMocks();
  vi.useFakeTimers({ toFake: ['setTimeout', 'clearTimeout'] });
  window.localStorage.clear();
  valor = null;
  valors = new Set();
  m.session = { currentUser: { id: 'A' }, generacio: 1 };
  m.caps = new Set(['moderacio', 'normesConvivencia']);
  m.estatNormes.mockResolvedValue({ versio: VERSIO_NORMES_CONVIVENCIA, acceptadaAl: null });
});
afterEach(() => { cleanup(); vi.useRealTimers(); });

describe('cl27 (13) · la llista de bloquejos no queda oberta per una fallada transitòria', () => {
  test('després d’un «Failed to fetch», es torna a demanar sola i qui has bloquejat torna a quedar amagat', async () => {
    m.llistaBloquejos.mockRejectedValueOnce(sensexarxa()).mockResolvedValue([PEPA]);
    await muntaAmbError();
    // El defecte: amb 'error', ningú no és bloquejat.
    expect(valor.esPersonaBloquejada('pepa')).toBe(false);
    expect(m.llistaBloquejos).toHaveBeenCalledTimes(1);
    await passa(30_000);
    for (let i = 0; i < 20 && valor.estatBloquejos !== 'llest'; i += 1) await passa(0);
    expect(m.llistaBloquejos).toHaveBeenCalledTimes(2);
    expect(valor.estatBloquejos).toBe('llest');
    expect(valor.esPersonaBloquejada('pepa')).toBe(true);
    expect(valor.esElementBloquejat(DE_PEPA)).toBe(true);
  });

  test('mentre continua fallant, un sol reintent cada 30 s; amb la llista bona o desmuntat, cap més', async () => {
    m.llistaBloquejos.mockRejectedValue(sensexarxa());
    const vista = await muntaAmbError();
    await passa(29_000);
    expect(m.llistaBloquejos).toHaveBeenCalledTimes(1);
    await passa(1_000);
    expect(m.llistaBloquejos).toHaveBeenCalledTimes(2);
    await passa(30_000);
    expect(m.llistaBloquejos).toHaveBeenCalledTimes(3);
    m.llistaBloquejos.mockResolvedValue([PEPA]);
    await passa(30_000);
    for (let i = 0; i < 20 && valor.estatBloquejos !== 'llest'; i += 1) await passa(0);
    expect(valor.estatBloquejos).toBe('llest');
    expect(m.llistaBloquejos).toHaveBeenCalledTimes(4);
    await passa(5 * 60_000);
    expect(m.llistaBloquejos).toHaveBeenCalledTimes(4);
    m.llistaBloquejos.mockRejectedValue(sensexarxa());
    m.session = { ...m.session, generacio: 2 };
    vista.rerender(arbre());
    await passa(0);
    // Una revalidació fallida conserva la llista bona ('llest'): cap reintent.
    expect(m.llistaBloquejos).toHaveBeenCalledTimes(5);
    expect(valor.esPersonaBloquejada('pepa')).toBe(true);
    vista.unmount();
    await passa(5 * 60_000);
    expect(m.llistaBloquejos).toHaveBeenCalledTimes(5);
  });

  test('sense la migració (\'no-disponible\') no hi ha res a recuperar: cap reintent en 5 minuts', async () => {
    m.llistaBloquejos.mockRejectedValue(errorDeModeracio(CODI_MODERACIO.NO_DISPONIBLE));
    await muntaAmbError();
    for (let i = 0; i < 10; i += 1) await passa(30_000);
    expect(m.llistaBloquejos).toHaveBeenCalledTimes(1);
    expect(valor.estatBloquejos).toBe('error');
    expect(valor.codiErrorBloquejos).toBe('no-disponible');
  });

  test('el reintent no es publica: ni «Carregant…» ni una alerta nova; una altra persona sí que torna a carregar', async () => {
    const pendents = [];
    m.llistaBloquejos.mockRejectedValueOnce(errorDeModeracio(CODI_MODERACIO.DESCONEGUT))
      .mockImplementation(() => new Promise((resol, rebutja) => { pendents.push({ resol, rebutja }); }));
    const vista = await muntaAmbError(AmbLlista);
    const abans = valor;
    const alerta = screen.getByRole('alert');
    expect(alerta.textContent).toBe('No s’han pogut carregar els bloquejos. Torna-ho a provar.');
    valors.clear();
    await passa(30_000);
    expect(m.llistaBloquejos).toHaveBeenCalledTimes(2);
    // En vol: el valor és el mateix objecte (cap consumidor torna a pintar).
    expect(valor).toBe(abans);
    expect(valors.size).toBe(0);
    expect(screen.queryByText('Carregant els bloquejos…')).toBeNull();
    expect(screen.getByRole('alert')).toBe(alerta);
    await act(async () => { pendents.at(-1).rebutja(errorDeModeracio(CODI_MODERACIO.DESCONEGUT)); });
    await passa(0);
    expect(valor).toBe(abans);
    expect(screen.getByRole('alert')).toBe(alerta);
    // Un altre reintent en vol i una altra persona: és una altra identitat, torna a carregar.
    await passa(30_000);
    expect(m.llistaBloquejos).toHaveBeenCalledTimes(3);
    m.session = { currentUser: { id: 'B' }, generacio: 1 };
    vista.rerender(arbre(AmbLlista));
    await passa(0);
    expect(valor.estatBloquejos).toBe('carregant');
    expect(valor.codiErrorBloquejos).toBeNull();
    expect(screen.queryByRole('alert')).toBeNull();
    await act(async () => { pendents.at(-1).resol([PEPA]); });
    await passa(0);
    expect(valor.estatBloquejos).toBe('llest');
    expect(valor.esPersonaBloquejada('pepa')).toBe(true);
  });
});
