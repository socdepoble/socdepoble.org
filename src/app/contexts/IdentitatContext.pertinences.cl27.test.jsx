/**
 * IdentitatContext · les pertinences són sempre del compte de la sessió.
 * Gauntlet nucli CL27 (Onada v1.2.27), troballes confirmades 0 i 2:
 *   0 · una relectura que falla (cada renovació del JWT mou la generació, o un
 *       refresh()) buidava la llista: l'actor queia a la persona sense avís i
 *       setActor refusava l'entitat fins a la lectura bona següent. Ara es
 *       queda l'última llista bona del mateix compte, com el perfil (Decisió 2).
 *   2 · un canvi directe de compte A→B (sense passar per null: injecció de
 *       l'amfitrió, enllaç de recuperació) pintava B amb l'organització d'A i
 *       li oferia les entitats d'A fins que arribava la seua llista.
 * El proveïdor de veres; la sessió i el port, simulats. Dades sintètiques.
 */
import { useEffect } from 'react';
import { afterEach, describe, expect, test, vi } from 'vitest';
import { act, cleanup, renderHook, waitFor } from '@testing-library/react';

const m = vi.hoisted(() => ({
  sessio: { currentUser: null, generacio: 1 },
  getProfile: async () => null,
  organitzacions: async () => []
}));
vi.mock('./SessionContext.jsx', () => ({ useSession: () => m.sessio }));
vi.mock('../../data/backendPort.js', async (importOriginal) => {
  const real = await importOriginal();
  return {
    ...real,
    getDefaultUserId: () => m.sessio.currentUser?.id ?? null,
    getProfile: (...args) => m.getProfile(...args),
    listMyOrganizations: (...args) => m.organitzacions(...args)
  };
});

import { IdentitatProvider, desaPreferencia, llegixPreferencia, useIdentitat } from './IdentitatContext.jsx';
import { useSession } from './SessionContext.jsx';

const PEPA = Object.freeze({ id: 'u-pepa', email: 'pepa@poble.test', user_metadata: Object.freeze({}) });
const TONI = Object.freeze({ id: 'u-toni', email: 'toni@poble.test', user_metadata: Object.freeze({}) });
const FILA_PEPA = Object.freeze({ id: 'u-pepa', full_name: 'Pepa Soler', avatar_url: null, town_name: 'La Torre de les Maçanes' });
const FORN = Object.freeze({ id: 'o-forn', name: 'Forn de la Torre', role: 'owner', slug: 'forn', kind: 'company', logo_url: 'logo-forn.png', town_name: 'La Torre de les Maçanes' });

const buida = () => act(async () => { await new Promise((r) => setTimeout(r, 0)); });
const ambSessio = (currentUser, generacio = 1) => { m.sessio = { currentUser, generacio }; };
const idsDe = (identitats) => identitats.map((i) => i.id);

/* Un fill com els de l'arrel (Mur, Xat): llig l'actor en pintar i en un efecte
   amb l'usuari a la clau. Registra cada pintat i cada efecte. */
function muntaAmbRegistre() {
  const pintats = [];
  const efectes = [];
  const hook = renderHook(() => {
    const id = useIdentitat();
    const usuari = useSession().currentUser?.id ?? null;
    pintats.push([usuari, id.actorKey, idsDe(id.identitats)]);
    useEffect(() => { efectes.push([usuari, id.actorKey]); }, [usuari, id.actorKey]);
    return id;
  }, { wrapper: ({ children }) => <IdentitatProvider>{children}</IdentitatProvider> });
  return { ...hook, pintats, efectes };
}

afterEach(() => {
  cleanup();
  desaPreferencia(PEPA.id, null);
  desaPreferencia(TONI.id, null);
  m.sessio = { currentUser: null, generacio: 1 };
  m.getProfile = async () => null;
  m.organitzacions = async () => [];
  vi.restoreAllMocks();
});

describe('troballa 0 · una relectura que falla no buida les pertinences del mateix compte', () => {
  test('la renovació (generacio) i el refresh() que fallen conserven l’entitat; una resposta bona sí que mana', async () => {
    ambSessio(PEPA, 1);
    m.getProfile = vi.fn(async () => FILA_PEPA);
    let crides = 0;
    let resposta = () => [FORN];
    m.organitzacions = async () => { crides += 1; return resposta(); };
    desaPreferencia(PEPA.id, { type: 'entitat', id: 'o-forn' });
    const { result, rerender, pintats } = muntaAmbRegistre();
    await waitFor(() => expect(result.current.actor.tipus).toBe('entitat'));
    await buida();

    /* La renovació del JWT ix bé; la relectura de les pertinences, no. */
    resposta = () => { throw new Error('Supabase 503'); };
    const desDe = pintats.length;
    ambSessio(PEPA, 2);
    rerender();
    await waitFor(() => expect(crides).toBe(2));
    await buida();
    expect(result.current.error).toBe('Supabase 503');
    expect(result.current.carregant).toBe(false);
    expect(result.current.actorKey).toBe('entitat::o-forn');
    expect(result.current.actor).toMatchObject({ tipus: 'entitat', id: 'o-forn', nom: 'Forn de la Torre', rol: 'owner' });
    expect(idsDe(result.current.identitats)).toEqual(['u-pepa', 'o-forn']);
    expect(idsDe(result.current.memberships)).toEqual(['o-forn']);
    /* Cap pintat amb la persona durant la relectura que falla. */
    expect(pintats.slice(desDe).filter(([, clau]) => clau !== 'entitat::o-forn')).toEqual([]);
    let aplicat = null;
    act(() => { aplicat = result.current.setActor('persona'); });
    expect(aplicat).toBe(true);
    act(() => { aplicat = result.current.setActor('entitat', 'o-forn'); });
    expect(aplicat).toBe(true);
    expect(result.current.actorKey).toBe('entitat::o-forn');

    /* refresh() (Perfil, administració d'organitzacions) té el mateix camí. */
    act(() => result.current.refresh());
    await waitFor(() => expect(crides).toBe(3));
    await buida();
    expect(result.current.actorKey).toBe('entitat::o-forn');

    /* Una resposta bona (ja no hi és) sí que mana: cau a la persona i l'error se'n va. */
    resposta = () => [];
    act(() => result.current.refresh());
    await waitFor(() => expect(crides).toBe(4));
    await buida();
    expect(result.current.error).toBeNull();
    expect(result.current.actorKey).toBe('persona::u-pepa');
    expect(idsDe(result.current.identitats)).toEqual(['u-pepa']);
  });
});

describe('troballa 2 · en un canvi directe de compte A→B, B no hereta res d’A', () => {
  test('cap pintat ni efecte de B amb l’entitat d’A, i el calaix i setActor no li l’oferixen', async () => {
    ambSessio(PEPA, 1);
    m.organitzacions = async () => [FORN];
    desaPreferencia(PEPA.id, { type: 'entitat', id: 'o-forn' });
    const { result, rerender, pintats, efectes } = muntaAmbRegistre();
    await waitFor(() => expect(result.current.actorKey).toBe('entitat::o-forn'));
    await buida();

    /* La llista de Toni no arriba (xarxa rural): la finestra queda oberta. */
    m.organitzacions = () => new Promise(() => {});
    const pintatsDesDe = pintats.length;
    const efectesDesDe = efectes.length;
    ambSessio(TONI, 2);
    rerender();
    await buida();

    const deToni = (registre) => registre.filter(([usuari]) => usuari === 'u-toni');
    expect(deToni(pintats.slice(pintatsDesDe)).length).toBeGreaterThan(0);
    expect(deToni(pintats.slice(pintatsDesDe)).filter(([, clau, ids]) => clau !== 'persona::u-toni' || ids.includes('o-forn'))).toEqual([]);
    expect(deToni(efectes.slice(efectesDesDe)).filter(([, clau]) => clau !== 'persona::u-toni')).toEqual([]);
    expect(result.current.carregant).toBe(true);
    expect(result.current.memberships).toEqual([]);
    expect(idsDe(result.current.identitats)).toEqual(['u-toni']);
    let aplicat = null;
    act(() => { aplicat = result.current.setActor('entitat', 'o-forn'); });
    expect(aplicat).toBe(false);
    expect(result.current.actorKey).toBe('persona::u-toni');
    expect(llegixPreferencia(TONI.id)).toBeNull();
    /* La preferència de Pepa és seua i es queda per a quan torne. */
    expect(llegixPreferencia(PEPA.id)).toEqual({ type: 'entitat', id: 'o-forn' });
  });
});
