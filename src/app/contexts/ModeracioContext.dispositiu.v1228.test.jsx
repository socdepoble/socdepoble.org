/* v1.2.28 · C1 (MOD-UGC-01) · La moderació fallava OBERTA mentre la llista
   de bloquejos carregava o fallava (ModeracioContext.jsx:186): en fred
   (arrencar l'App, recarregar) el Xat pintava el text de qui havies bloquejat
   fins que arribava la llista. Ara el dispositiu recorda les claus que el
   servidor ja ha confirmat (config/bloquejosAlDispositiu.js) i falla TANCAT
   per a elles des del primer pintat; s'esborren en eixir. El mateix banc que
   ModeracioContext.falla-oberta.cl27.test.jsx (port de mentida, StrictMode). */
import React, { StrictMode } from 'react';
import { act, cleanup, render } from '@testing-library/react';
import { readFileSync } from 'node:fs';
import path from 'node:path';
import { afterEach, beforeEach, describe, expect, test, vi } from 'vitest';

const m = vi.hoisted(() => ({
  session: { currentUser: { id: 'A' }, generacio: 1 }, toast: vi.fn(), caps: new Set(),
  llistaBloquejos: vi.fn(), estatNormes: vi.fn(), desbloquejaAutor: vi.fn(), bloquejaAutor: vi.fn()
}));
vi.mock('./SessionContext.jsx', () => ({ useSession: () => m.session }));
vi.mock('../../host.js', () => ({ quanLlest: async () => undefined }));
vi.mock('../../components/universal/NotificationContext.jsx', () => ({ useToast: () => ({ showToast: m.toast }) }));
vi.mock('../../data/backendPort.js', () => ({
  teCapacitat: (nom) => m.caps.has(nom),
  llistaBloquejos: (...a) => m.llistaBloquejos(...a),
  bloquejaAutor: (...a) => m.bloquejaAutor(...a),
  desbloquejaAutor: (...a) => m.desbloquejaAutor(...a),
  denunciaContingut: vi.fn(), acceptaNormes: vi.fn(),
  estatNormes: (...a) => m.estatNormes(...a)
}));
import { ProveidorModeracio } from './ModeracioContext.jsx';
import { useModeracio } from '../../components/PedraSeca/hooks/moderacioDePoble.js';
import { VERSIO_NORMES_CONVIVENCIA } from '../../data/contracte.js';
import { STORAGE_PREFIX, getVal, setVal } from '../../config/storage.js';
import { backendScope } from '../../config/backendConfig.js';
import {
  CLAU_BLOQUEJOS_AL_DISPOSITIU, LIMIT_BYTES_BLOQUEJOS_AL_DISPOSITIU, MAXIM_BLOQUEJOS_AL_DISPOSITIU, desaBloquejosAlDispositiu, llegeixBloquejosAlDispositiu,
  oblidaBloquejosAlDispositiu
} from '../../config/bloquejosAlDispositiu.js';

const REMOT = Object.freeze({ dataMode: 'remote', supabaseUrl: 'http://localhost:54321', tenantId: '7a1b2c3d-4e5f-4a60-8b71-c2d3e4f5a6b7' });
const LOCAL = Object.freeze({ dataMode: 'local' });
const ambitDe = (usuari, config = REMOT) => JSON.stringify([backendScope(config), usuari]);
const PEPA = Object.freeze({ tipus: 'persona', id: 'pepa', nom: 'Pepa', creatAl: '2026-10-19T10:00:00Z' });
const DE_PEPA = { id: 'p1', ownerUserId: 'pepa' };
const sensexarxa = () => new TypeError('Failed to fetch');
const penja = () => new Promise(() => {});

/* Cada pintat de la sonda anota si Pepa hi és amagada: «zero parpelleig» és que cap pintat no la mostre. */
let valor;
let pintats;
function Sonda() {
  valor = useModeracio();
  pintats.push(valor.esPersonaBloquejada('pepa'));
  return null;
}
const arbre = (config = REMOT) => (
  <StrictMode>
    <ProveidorModeracio config={config}>
      <Sonda />
    </ProveidorModeracio>
  </StrictMode>
);
const passa = (ms = 0) => act(async () => { await vi.advanceTimersByTimeAsync(ms); });
const entrada = () => getVal(CLAU_BLOQUEJOS_AL_DISPOSITIU, null);

beforeEach(() => {
  vi.clearAllMocks();
  vi.useFakeTimers({ toFake: ['setTimeout', 'clearTimeout'] });
  window.localStorage.clear();
  valor = null;
  pintats = [];
  m.session = { currentUser: { id: 'A' }, generacio: 1 };
  m.caps = new Set(['moderacio', 'normesConvivencia']);
  m.estatNormes.mockResolvedValue({ versio: VERSIO_NORMES_CONVIVENCIA, acceptadaAl: null });
  m.desbloquejaAutor.mockResolvedValue(undefined);
});
afterEach(() => { cleanup(); vi.useRealTimers(); });

describe('MOD-UGC-01 · en fred, la moderació falla tancada per a les claus confirmades', () => {
  test('la llista encara no ha arribat: qui has bloquejat ja és amagada des del PRIMER pintat', async () => {
    setVal(CLAU_BLOQUEJOS_AL_DISPOSITIU, { ambit: ambitDe('A'), claus: ['persona:pepa'] });
    m.llistaBloquejos.mockImplementation(penja);
    render(arbre());
    await passa();
    expect(valor.estatBloquejos).toBe('carregant');
    expect(pintats.length).toBeGreaterThan(0);
    expect(pintats.every(Boolean)).toBe(true);
    expect(valor.esElementBloquejat(DE_PEPA)).toBe(true);
    // La llista del perfil no s'inventa res: és la del servidor, que encara no hi és.
    expect(valor.bloquejats).toEqual([]);
  });

  test('la primera lectura falla («Failed to fetch»): continua amagada, mai oberta', async () => {
    setVal(CLAU_BLOQUEJOS_AL_DISPOSITIU, { ambit: ambitDe('A'), claus: ['persona:pepa'] });
    m.llistaBloquejos.mockRejectedValue(sensexarxa());
    render(arbre());
    for (let i = 0; i < 20 && valor?.estatBloquejos !== 'error'; i += 1) await passa();
    expect(valor.estatBloquejos).toBe('error');
    expect(pintats.every(Boolean)).toBe(true);
    expect(entrada().claus).toEqual(['persona:pepa']);
  });

  test('la llista del servidor mana: es desa en arribar i, si ja no hi és, es desbloqueja i s’oblida', async () => {
    m.llistaBloquejos.mockResolvedValue([PEPA]);
    const vista = render(arbre());
    for (let i = 0; i < 20 && valor?.estatBloquejos !== 'llest'; i += 1) await passa();
    expect(entrada()).toEqual({ ambit: ambitDe('A'), claus: ['persona:pepa'] });
    expect(window.localStorage.getItem(`${STORAGE_PREFIX}${CLAU_BLOQUEJOS_AL_DISPOSITIU}`)).not.toMatch(/Pepa|2026/);
    // Pepa desbloquejada en un altre aparell: la renovació torna la llista buida.
    m.llistaBloquejos.mockResolvedValue([]);
    m.session = { ...m.session, generacio: 2 };
    vista.rerender(arbre());
    for (let i = 0; i < 20 && valor.esPersonaBloquejada('pepa'); i += 1) await passa();
    expect(valor.esPersonaBloquejada('pepa')).toBe(false);
    expect(entrada()).toBeNull();
  });

  /* Gauntlet v1.2.28 (MOD-UGC-01, CX3 #11) · La lectura del dispositiu es
     memoritzava NOMÉS per àmbit: una config nova del MATEIX backend (la
     incrustació, en calent: nom-poble, ruta-inicial…) torna el recurs a
     'loading' sense payload, i amb la foto del muntatge (buida, el primer
     inici de sessió) el Xat tornava a pintar Pepa i l'efecte esborrava la cau. */
  test('una config nova del mateix backend no l’obri ni esborra la cau mentre la llista es torna a llegir', async () => {
    m.llistaBloquejos.mockResolvedValue([PEPA]);
    const vista = render(arbre());
    for (let i = 0; i < 20 && valor?.estatBloquejos !== 'llest'; i += 1) await passa();
    expect(valor.esPersonaBloquejada('pepa')).toBe(true);
    expect(entrada()).toEqual({ ambit: ambitDe('A'), claus: ['persona:pepa'] });
    m.llistaBloquejos.mockImplementation(penja);
    const MATEIX_BACKEND = Object.freeze({ ...REMOT, nomPoble: 'La Torre' });
    expect(ambitDe('A', MATEIX_BACKEND)).toBe(ambitDe('A'));
    pintats = [];
    vista.rerender(arbre(MATEIX_BACKEND));
    await passa();
    expect(valor.estatBloquejos).toBe('carregant');
    expect(pintats.length).toBeGreaterThan(0);
    expect(pintats.every(Boolean)).toBe(true);
    expect(entrada()).toEqual({ ambit: ambitDe('A'), claus: ['persona:pepa'] });
  });

  test('desbloquejar mentre la llista carrega la torna a mostrar i l’oblida del dispositiu', async () => {
    setVal(CLAU_BLOQUEJOS_AL_DISPOSITIU, { ambit: ambitDe('A'), claus: ['persona:pepa', 'entitat:forn'] });
    m.llistaBloquejos.mockImplementation(penja);
    render(arbre());
    await passa();
    expect(valor.esPersonaBloquejada('pepa')).toBe(true);
    await act(async () => { await valor.desbloqueja({ tipus: 'persona', id: 'pepa', nom: 'Pepa' }); });
    expect(valor.esPersonaBloquejada('pepa')).toBe(false);
    expect(entrada().claus).toEqual(['entitat:forn']);
  });

  test('una altra persona en el mateix aparell no hereta res: l’àmbit no casa', async () => {
    setVal(CLAU_BLOQUEJOS_AL_DISPOSITIU, { ambit: ambitDe('A'), claus: ['persona:pepa'] });
    m.session = { currentUser: { id: 'B' }, generacio: 1 };
    m.llistaBloquejos.mockImplementation(penja);
    render(arbre());
    await passa();
    expect(pintats.some(Boolean)).toBe(false);
    expect(llegeixBloquejosAlDispositiu(ambitDe('B'))).toEqual([]);
  });

  test('en local i sense sessió no es llig ni s’escriu res al dispositiu', async () => {
    m.llistaBloquejos.mockResolvedValue([PEPA]);
    render(arbre(LOCAL));
    for (let i = 0; i < 20 && valor?.estatBloquejos !== 'llest'; i += 1) await passa();
    expect(valor.esPersonaBloquejada('pepa')).toBe(true);
    expect(entrada()).toBeNull();
    cleanup();
    m.session = { currentUser: null, generacio: 1 };
    setVal(CLAU_BLOQUEJOS_AL_DISPOSITIU, { ambit: ambitDe(null), claus: ['persona:pepa'] });
    pintats = [];
    m.llistaBloquejos.mockImplementation(penja);
    render(arbre());
    await passa();
    expect(pintats.some(Boolean)).toBe(false);
  });
});

describe('MOD-UGC-01 · el record del dispositiu: forma tancada, fitat i oblidat en eixir', () => {
  test('una entrada hostil o d’una altra forma no val', () => {
    const ambit = ambitDe('A');
    for (const dolenta of [
      'persona:pepa', { ambit, claus: 'persona:pepa' }, { ambit, claus: [{}] }, { ambit, claus: ['grup:x'] },
      { ambit, claus: ['persona:<img src=x>'] }, { ambit: 7, claus: ['persona:pepa'] },
      { ambit, claus: Array.from({ length: MAXIM_BLOQUEJOS_AL_DISPOSITIU + 1 }, (_, i) => `persona:p${i}`) }
    ]) {
      setVal(CLAU_BLOQUEJOS_AL_DISPOSITIU, dolenta);
      expect(llegeixBloquejosAlDispositiu(ambit), JSON.stringify(dolenta).slice(0, 60)).toEqual([]);
    }
  });

  test('desa ordenat, sense duplicats ni claus estranyes, i fitat al sostre del servidor', () => {
    const ambit = ambitDe('A');
    desaBloquejosAlDispositiu(ambit, ['persona:b', 'persona:a', 'persona:a', 'x:y']);
    expect(entrada()).toEqual({ ambit, claus: ['persona:a', 'persona:b'] });
    desaBloquejosAlDispositiu(ambit, Array.from({ length: MAXIM_BLOQUEJOS_AL_DISPOSITIU + 5 }, (_, i) => `persona:p${i}`));
    /* v1.2.28 · BOOTSTRAP (10 KB síncrons) · Fitat al sostre del servidor i, abans, al de bytes. */
    expect(entrada().claus.length).toBeLessThanOrEqual(MAXIM_BLOQUEJOS_AL_DISPOSITIU);
    expect(new TextEncoder().encode(JSON.stringify(entrada())).length).toBeLessThanOrEqual(LIMIT_BYTES_BLOQUEJOS_AL_DISPOSITIU);
  });

  test('l’oblit de l’eixida esborra el de qui ix i conserva el d’una altra persona', () => {
    setVal(CLAU_BLOQUEJOS_AL_DISPOSITIU, { ambit: ambitDe('B'), claus: ['persona:pepa'] });
    oblidaBloquejosAlDispositiu('A');
    expect(entrada()).not.toBeNull();
    oblidaBloquejosAlDispositiu('B');
    expect(entrada()).toBeNull();
    setVal(CLAU_BLOQUEJOS_AL_DISPOSITIU, { ambit: ambitDe('B'), claus: ['persona:pepa'] });
    oblidaBloquejosAlDispositiu(null);
    expect(entrada()).toBeNull();
  });

  /* La línia de l'apartat 20 de /legal és decisió del Mestre (text segellat SDP-RGPD-021): vegeu carrils/c1-xat/informe.md. */
  test('SessionContext l’oblida en eixir (DESPRES_DE_TANCAR)', () => {
    const sessio = readFileSync(path.join(process.cwd(), 'src/app/contexts/SessionContext.jsx'), 'utf8');
    expect(sessio).toMatch(/DESPRES_DE_TANCAR = Object\.freeze\(\[[^\]]*oblidaBloquejosAlDispositiu/);
  });
});
