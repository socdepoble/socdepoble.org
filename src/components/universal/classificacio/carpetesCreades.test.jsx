import React from 'react';
import { act, cleanup, fireEvent, render, renderHook, screen, waitFor, within } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, test, vi } from 'vitest';
import { BotoneraClassificacio } from './BotoneraClassificacio.jsx';
import {
  AMBIT_COMU, AMBITS_MAXIMS, CLAU_CARPETES_CREADES, _reiniciaCarpetesCreades, ambitDeCarpetes, carpetesCreades, creaCarpetaCreada, desaCarpetaCreada,
  normalitzaCarpetesCreades, resolCarpeta, subscriuCarpetesCreades, useCarpetesCreades,
} from './carpetesCreades.js';
import { STORAGE_PREFIX } from '../../../config/storage.js';
import { backendScope } from '../../../config/backendConfig.js';

/* Onada R6 · Bloc 2 (P1-d) · Una carpeta creada en línia sobreviu a la
   recàrrega, i dos noms diferents no comparteixen mai l'id. «Recarregar» és
   oblidar la memòria del mòdul (_reiniciaCarpetesCreades) i tornar a muntar:
   el que queda és el que hi ha al storage. */
const CLAU = STORAGE_PREFIX + CLAU_CARPETES_CREADES;
const SERIE = [{ id: 'f-mur', nom: 'Mur', parentId: null }];

beforeEach(() => {
  localStorage.clear();
  _reiniciaCarpetesCreades();
});
afterEach(() => {
  cleanup();
  localStorage.clear();
  _reiniciaCarpetesCreades();
});

const pinta = (props = {}) => render(
  <BotoneraClassificacio
    enLinia={{ carpetaId: 'f-mur', carpetes: SERIE, ambitCarpetes: 'notes-ambit-a', ...props }}
    onObri={vi.fn()}
  />
);
const creaCarpeta = (nom) => {
  const camp = screen.getByLabelText('Crear nova carpeta');
  fireEvent.change(camp, { target: { value: nom } });
  fireEvent.keyDown(camp, { key: 'Enter' });
};
const opcionsCarpeta = () => within(screen.getByLabelText('Carpeta')).getAllByRole('option').map((o) => [o.value, o.textContent]);

test('P1-d · «Fèstes» i «Festes» tenen ids diferents; el mateix nom (caixa i espais a banda) reutilitza la carpeta', () => {
  const primera = resolCarpeta('Fèstes', SERIE);
  expect(primera).toEqual({ id: 'f-festes', nom: 'Fèstes', nova: true });
  const ambUna = [...SERIE, primera];
  expect(resolCarpeta('Festes', ambUna)).toEqual({ id: 'f-festes-2', nom: 'Festes', nova: true });
  const ambDues = [...ambUna, { id: 'f-festes-2', nom: 'Festes' }];
  expect(resolCarpeta('  FÈSTES ', ambDues)).toEqual({ id: 'f-festes', nom: 'Fèstes', nova: false });
  expect(resolCarpeta('festes', ambDues)).toEqual({ id: 'f-festes-2', nom: 'Festes', nova: false });
  expect(resolCarpeta('Festes!', ambDues)).toEqual({ id: 'f-festes-3', nom: 'Festes!', nova: true });
  expect(resolCarpeta('mur', SERIE)).toEqual({ id: 'f-mur', nom: 'Mur', nova: false });
  expect(resolCarpeta('   ', SERIE)).toBeNull();
});

test('R31 P2 · reserva UUID i sèrie sense alterar noms, reutilització ni col·lisions locals', () => {
  const uuid = '32100000-0000-4000-8000-000000000005';
  expect(resolCarpeta(uuid)).toEqual({ id: `f-carpeta-${uuid}`, nom: uuid, nova: true });
  expect(resolCarpeta('Mur')).toEqual({ id: 'f-carpeta-mur', nom: 'Mur', nova: true });
  expect(resolCarpeta('Mur', SERIE)).toEqual({ id: 'f-mur', nom: 'Mur', nova: false });
  expect(resolCarpeta('Múr', [{ id: 'f-carpeta-mur', nom: 'Mur' }])).toEqual({ id: 'f-carpeta-mur-2', nom: 'Múr', nova: true });
  expect(resolCarpeta('x'.repeat(150)).id.length).toBeLessThanOrEqual(100);
  expect(resolCarpeta('x'.repeat(150)).nom).toHaveLength(80);
});

test('P1-d · la carpeta creada a la botonera persistix, torna després de recarregar i no es duplica', async () => {
  const onCanviaCarpeta = vi.fn();
  pinta({ onCanviaCarpeta });
  /* Bloc 5 · La creació és asíncrona (creaCarpetaCreada): s'espera cada una abans de la següent. */
  creaCarpeta('Fèstes');
  await waitFor(() => expect(onCanviaCarpeta).toHaveBeenLastCalledWith('f-festes', 'Fèstes'));
  creaCarpeta('Festes');
  await waitFor(() => expect(onCanviaCarpeta).toHaveBeenLastCalledWith('f-festes-2', 'Festes'));
  creaCarpeta(' fèstes ');
  await waitFor(() => expect(onCanviaCarpeta).toHaveBeenCalledTimes(3));
  expect(onCanviaCarpeta).toHaveBeenLastCalledWith('f-festes', 'Fèstes');
  expect(carpetesCreades('notes-ambit-a').map((c) => c.id)).toEqual(['f-festes', 'f-festes-2']);

  // Recàrrega simulada: fora la memòria i el component; queda el storage.
  cleanup();
  _reiniciaCarpetesCreades();
  pinta({ onCanviaCarpeta: vi.fn() });
  expect(opcionsCarpeta()).toEqual(expect.arrayContaining([['f-festes', 'Fèstes'], ['f-festes-2', 'Festes']]));
  expect(JSON.parse(localStorage.getItem(CLAU)).ambits['notes-ambit-a']).toEqual([
    { id: 'f-festes', nom: 'Fèstes' }, { id: 'f-festes-2', nom: 'Festes' },
  ]);
});

test('P1-d · un altre àmbit (un altre compte o tenant) no hereta les carpetes; desar és idempotent', () => {
  expect(desaCarpetaCreada('notes-ambit-a', { id: 'f-hort', nom: 'Hort' })).toBe(true);
  expect(desaCarpetaCreada('notes-ambit-a', { id: 'f-hort', nom: 'Un altre nom' })).toBe(false);
  expect(carpetesCreades('notes-ambit-a')).toEqual([{ id: 'f-hort', nom: 'Hort' }]);
  expect(carpetesCreades('notes-ambit-b')).toEqual([]);
  _reiniciaCarpetesCreades();
  pinta({ ambitCarpetes: 'notes-ambit-b' });
  expect(opcionsCarpeta().map(([valor]) => valor)).not.toContain('f-hort');
});

test('P1-d · un storage brut o estrany es descarta sense trencar res', () => {
  expect(normalitzaCarpetesCreades('brossa').ambits).toEqual({});
  expect(normalitzaCarpetesCreades({ v: 1, ambits: { a: [{ id: 'no-f', nom: 'X' }, { id: 'f-ok', nom: ' ' }, { id: 'f-bo', nom: 'Bo' }, { id: 'f-bo', nom: 'Repetit' }] } }).ambits)
    .toEqual({ a: [{ id: 'f-bo', nom: 'Bo' }] });
  localStorage.setItem(CLAU, '{no és json');
  _reiniciaCarpetesCreades();
  expect(carpetesCreades('qualsevol')).toEqual([]);
  expect(desaCarpetaCreada('__proto__', { id: 'f-proto', nom: 'Proto' })).toBe(true);
  expect(carpetesCreades('__proto__')).toEqual([{ id: 'f-proto', nom: 'Proto' }]);
  expect(Object.prototype).not.toHaveProperty('f-proto');
});

test('P1-d · àrbitre · desar no esborra les carpetes que una altra pestanya ha desat mentrestant', () => {
  expect(desaCarpetaCreada('notes-ambit-a', { id: 'f-hort', nom: 'Hort' })).toBe(true);
  // Una altra pestanya escriu al storage; esta conserva la memòria vella.
  const altra = JSON.parse(localStorage.getItem(CLAU));
  altra.ambits['notes-ambit-a'].push({ id: 'f-vinya', nom: 'Vinya' });
  localStorage.setItem(CLAU, JSON.stringify(altra));
  expect(desaCarpetaCreada('notes-ambit-a', { id: 'f-olivera', nom: 'Olivera' })).toBe(true);
  _reiniciaCarpetesCreades();
  expect(carpetesCreades('notes-ambit-a').map((c) => c.id)).toEqual(['f-hort', 'f-vinya', 'f-olivera']);
});

/* D-R6-2 (Onada R6, Bloc 3) · Una altra pestanya desa una carpeta: el
   navegador ho avisa amb un StorageEvent i esta la veu sense recarregar. */
const altraPestanyaDesa = (ambit, carpetes) => {
  const valor = JSON.stringify({ v: 1, ambits: { [ambit]: carpetes } });
  localStorage.setItem(CLAU, valor);
  window.dispatchEvent(new StorageEvent('storage', { key: CLAU, newValue: valor }));
};

test('D-R6-2 · una carpeta desada en una altra pestanya arriba a l’instant, sense recarregar', () => {
  const { result, unmount } = renderHook(() => useCarpetesCreades('notes-ambit-a'));
  expect(result.current).toEqual([]);
  act(() => { altraPestanyaDesa('notes-ambit-a', [{ id: 'f-hort', nom: 'Hort' }]); });
  expect(result.current).toEqual([{ id: 'f-hort', nom: 'Hort' }]);
  unmount();
});

test('D-R6-2 · una sola escolta storage: només la clau de carpetes (o un buidat) avisa, i se’n va amb l’últim oient', () => {
  const afig = vi.spyOn(window, 'addEventListener');
  const lleva = vi.spyOn(window, 'removeEventListener');
  const a = vi.fn();
  const b = vi.fn();
  const fiA = subscriuCarpetesCreades(a);
  const fiB = subscriuCarpetesCreades(b);
  expect(afig.mock.calls.filter(([tipus]) => tipus === 'storage')).toHaveLength(1);
  carpetesCreades('notes-ambit-a');
  window.dispatchEvent(new StorageEvent('storage', { key: `${STORAGE_PREFIX}una-altra-clau`, newValue: '1' }));
  expect(a).not.toHaveBeenCalled();
  localStorage.clear();
  window.dispatchEvent(new StorageEvent('storage', { key: null }));
  expect(a).toHaveBeenCalledTimes(1);
  expect(b).toHaveBeenCalledTimes(1);
  fiA();
  expect(lleva.mock.calls.filter(([tipus]) => tipus === 'storage')).toHaveLength(0);
  fiB();
  expect(lleva.mock.calls.filter(([tipus]) => tipus === 'storage')).toHaveLength(1);
  altraPestanyaDesa('notes-ambit-a', [{ id: 'f-vinya', nom: 'Vinya' }]);
  expect(a).toHaveBeenCalledTimes(1);
  afig.mockRestore();
  lleva.mockRestore();
});

/* v1.2.29 · Costura final (S3, Mestre 261130_1257) · La clau de Notes d'una entitat amb
   tenant (NotesDataContext: backendScope, «<uid>_entitat::<org>» i tenant) passa de 200
   caràcters i ambitDeCarpetes la plegava a 'comu': dues entitats compartien el calaix. Ara
   un àmbit llarg té una clau curta i determinista ('h:' + FNV-1a de 64 bits + '|' + la coa
   de 150), les lectures són la unió de la pròpia i de 'comu' (llegat de només lectura: la
   pantalla d'ara no canvia) i les escriptures van només a la pròpia. */
describe('S3 · àmbits de més de 200 caràcters (entitats amb tenant)', () => {
  const TENANT = '99999999-8888-4777-8666-555555555555';
  const CONFIG = { backendId: 'supabase', supabaseUrl: 'https://poble.test', dataMode: 'remote', tenantId: TENANT };
  const USUARI = '11111111-2222-4333-8444-555555555555';
  const ORG_A = 'aaaaaaaa-bbbb-4ccc-8ddd-eeeeeeeeeeee';
  const ORG_B = 'bbbbbbbb-cccc-4ddd-8eee-ffffffffffff';
  /* NotesDataContext.jsx · scopeKey, tal qual. */
  const scopeKey = (actorKey) => {
    const draftActor = actorKey === `persona::${USUARI}` ? actorKey : `${USUARI}_${actorKey}`;
    return `${backendScope(CONFIG)}_${draftActor}_${CONFIG.tenantId || 'global'}`;
  };
  const ENTITAT_A = scopeKey(`entitat::${ORG_A}`);
  const ENTITAT_B = scopeKey(`entitat::${ORG_B}`);
  const PERSONA = scopeKey(`persona::${USUARI}`);
  const ids = (llista) => llista.map((c) => c.id);
  const emmagatzemat = () => JSON.parse(localStorage.getItem(CLAU)).ambits;

  test('les claus reals: entitat de més de 200, persona de menys', () => {
    expect(ENTITAT_A.length).toBeGreaterThan(200);
    expect(ENTITAT_B.length).toBe(ENTITAT_A.length);
    expect(PERSONA.length).toBeLessThanOrEqual(200);
  });

  test('(1) dues entitats no comparteixen el calaix: una carpeta de A no apareix en B', () => {
    expect(desaCarpetaCreada(ENTITAT_A, { id: 'f-expedients', nom: 'Expedients' })).toBe(true);
    expect(ids(carpetesCreades(ENTITAT_A))).toEqual(['f-expedients']);
    expect(ids(carpetesCreades(ENTITAT_B))).toEqual([]);
    const clauA = ambitDeCarpetes(ENTITAT_A);
    expect(clauA).not.toBe(AMBIT_COMU);
    expect(clauA).not.toBe(ambitDeCarpetes(ENTITAT_B));
    expect(clauA).toMatch(/^h:[0-9a-f]{16}\|/);
    expect(clauA.endsWith(ENTITAT_A.slice(-150))).toBe(true);
    expect(clauA.length).toBeLessThanOrEqual(200);
    /* Determinista: la mateixa clau després de recarregar, i la carpeta hi és. */
    _reiniciaCarpetesCreades();
    expect(ambitDeCarpetes(ENTITAT_A)).toBe(clauA);
    expect(ids(carpetesCreades(ENTITAT_A))).toEqual(['f-expedients']);
    expect(ids(carpetesCreades(ENTITAT_B))).toEqual([]);
    expect(Object.keys(emmagatzemat())).toEqual([clauA]);
  });

  test('(2) identitat de píxel: el que ja és a «comu» continua en A i en B, i només s’hi llig', () => {
    localStorage.setItem(CLAU, JSON.stringify({ v: 1, ambits: { [AMBIT_COMU]: [{ id: 'f-antiga', nom: 'Antiga' }] } }));
    _reiniciaCarpetesCreades();
    expect(carpetesCreades(ENTITAT_A)).toEqual([{ id: 'f-antiga', nom: 'Antiga' }]);
    expect(carpetesCreades(ENTITAT_B)).toEqual([{ id: 'f-antiga', nom: 'Antiga' }]);
    /* Un id que ja es veu (del llegat) no es duplica ni canvia de nom. */
    expect(desaCarpetaCreada(ENTITAT_A, { id: 'f-antiga', nom: 'Una altra' })).toBe(false);
    expect(desaCarpetaCreada(ENTITAT_A, { id: 'f-expedients', nom: 'Expedients' })).toBe(true);
    expect(ids(carpetesCreades(ENTITAT_A))).toEqual(['f-antiga', 'f-expedients']);
    expect(ids(carpetesCreades(ENTITAT_B))).toEqual(['f-antiga']);
    /* La llista és estable entre lectures (useSyncExternalStore). */
    expect(carpetesCreades(ENTITAT_A)).toBe(carpetesCreades(ENTITAT_A));
    /* L'escriptura fusiona només la llista pròpia: «comu» queda com era. */
    expect(emmagatzemat()[AMBIT_COMU]).toEqual([{ id: 'f-antiga', nom: 'Antiga' }]);
    expect(emmagatzemat()[ambitDeCarpetes(ENTITAT_A)]).toEqual([{ id: 'f-expedients', nom: 'Expedients' }]);
    /* La botonera pinta les mateixes opcions per a B que abans; A hi afig la seua. */
    pinta({ ambitCarpetes: ENTITAT_B });
    expect(opcionsCarpeta().map(([valor]) => valor)).toEqual(expect.arrayContaining(['f-antiga']));
    expect(opcionsCarpeta().map(([valor]) => valor)).not.toContain('f-expedients');
  });

  test('(2b) crear pel nom des de A: reutilitza el llegat i un slug nou no xoca amb ell', async () => {
    localStorage.setItem(CLAU, JSON.stringify({ v: 1, ambits: { [AMBIT_COMU]: [{ id: 'f-festes', nom: 'Festes' }] } }));
    _reiniciaCarpetesCreades();
    await expect(creaCarpetaCreada(ENTITAT_A, 'festes')).resolves.toEqual({ id: 'f-festes', nom: 'Festes', nova: false, desti: 'existent' });
    await expect(creaCarpetaCreada(ENTITAT_A, 'Fèstes')).resolves.toEqual({ id: 'f-festes-2', nom: 'Fèstes', nova: true, desti: 'navegador' });
    expect(ids(carpetesCreades(ENTITAT_A))).toEqual(['f-festes', 'f-festes-2']);
    expect(ids(carpetesCreades(ENTITAT_B))).toEqual(['f-festes']);
  });

  test('(3) la clau d’una persona (≤ 200) i la reserva comuna no canvien', () => {
    expect(ambitDeCarpetes(PERSONA)).toBe(PERSONA);
    expect(ambitDeCarpetes('x'.repeat(200))).toBe('x'.repeat(200));
    expect(ambitDeCarpetes('x'.repeat(201))).toMatch(/^h:/);
    expect(ambitDeCarpetes(undefined)).toBe(AMBIT_COMU);
    expect(ambitDeCarpetes(null)).toBe(AMBIT_COMU);
    expect(ambitDeCarpetes('')).toBe(AMBIT_COMU);
    expect(ambitDeCarpetes(42)).toBe(AMBIT_COMU);
    localStorage.setItem(CLAU, JSON.stringify({ v: 1, ambits: { [AMBIT_COMU]: [{ id: 'f-antiga', nom: 'Antiga' }] } }));
    _reiniciaCarpetesCreades();
    /* La persona no veu «comu», com sempre; sense àmbit, sí. */
    expect(carpetesCreades(PERSONA)).toEqual([]);
    expect(ids(carpetesCreades(undefined))).toEqual(['f-antiga']);
    expect(desaCarpetaCreada(PERSONA, { id: 'f-hort', nom: 'Hort' })).toBe(true);
    expect(Object.keys(emmagatzemat())).toEqual([AMBIT_COMU, PERSONA]);
  });

  /* v1.2.29 · Costura final (G2-R1-01, Mestre 261130_1257) · Amb el magatzem ple
     (AMBITS_MAXIMS), una clau nova fa fora el calaix més antic, però mai «comu»: és el llegat
     de només lectura de les entitats i dels visitants (identitat de píxel). */
  const MAGATZEM_PLE = (quantes) => Array.from({ length: quantes }, (_, i) => `notes-persona-${String(i).padStart(2, '0')}`);
  const omple = (ambits) => {
    localStorage.setItem(CLAU, JSON.stringify({ v: 1, ambits }));
    _reiniciaCarpetesCreades();
  };
  const ambDe = (persones, inici = {}) => persones.reduce((acc, ambit, i) => ({ ...acc, [ambit]: [{ id: `f-p${i}`, nom: `P${i}` }] }), inici);

  test('(4) G2-R1-01 · amb «comu» i 15 àmbits més, una entitat que desa no fa fora el llegat', () => {
    const persones = MAGATZEM_PLE(AMBITS_MAXIMS - 1);
    omple(ambDe(persones, { [AMBIT_COMU]: [{ id: 'f-antiga', nom: 'Antiga' }] }));
    expect(Object.keys(emmagatzemat())).toHaveLength(AMBITS_MAXIMS);
    expect(desaCarpetaCreada(ENTITAT_A, { id: 'f-nova', nom: 'Nova' })).toBe(true);
    expect(ids(carpetesCreades(ENTITAT_A))).toEqual(['f-antiga', 'f-nova']);
    expect(ids(carpetesCreades(undefined))).toEqual(['f-antiga']);
    expect(ids(carpetesCreades(ENTITAT_B))).toEqual(['f-antiga']);
    /* Se'n va el calaix més antic que no és «comu»; la resta queda tal com era. */
    expect(Object.keys(emmagatzemat())).toEqual([AMBIT_COMU, ...persones.slice(1), ambitDeCarpetes(ENTITAT_A)]);
    expect(emmagatzemat()[AMBIT_COMU]).toEqual([{ id: 'f-antiga', nom: 'Antiga' }]);
    /* Després de recarregar, igual. */
    _reiniciaCarpetesCreades();
    expect(ids(carpetesCreades(ENTITAT_A))).toEqual(['f-antiga', 'f-nova']);
    expect(ids(carpetesCreades(undefined))).toEqual(['f-antiga']);
  });

  test('(4b) G2-R1-01 · amb «comu» i 15 àmbits més, una persona nova tampoc fa fora el llegat', () => {
    const persones = MAGATZEM_PLE(AMBITS_MAXIMS - 1);
    omple(ambDe(persones, { [AMBIT_COMU]: [{ id: 'f-antiga', nom: 'Antiga' }] }));
    expect(desaCarpetaCreada(PERSONA, { id: 'f-hort', nom: 'Hort' })).toBe(true);
    expect(Object.keys(emmagatzemat())).toEqual([AMBIT_COMU, ...persones.slice(1), PERSONA]);
    expect(ids(carpetesCreades(ENTITAT_A))).toEqual(['f-antiga']);
    expect(ids(carpetesCreades(undefined))).toEqual(['f-antiga']);
  });

  test('(4c) control · sense «comu», el desallotjament d’àmbits de persona continua igual', () => {
    const persones = MAGATZEM_PLE(AMBITS_MAXIMS);
    omple(ambDe(persones));
    /* Un àmbit que ja hi és no desallotja ningú. */
    expect(desaCarpetaCreada(persones[0], { id: 'f-hort', nom: 'Hort' })).toBe(true);
    expect(Object.keys(emmagatzemat())).toEqual(persones);
    /* Un àmbit nou fa fora el més antic, com sempre. */
    expect(desaCarpetaCreada(PERSONA, { id: 'f-vinya', nom: 'Vinya' })).toBe(true);
    expect(Object.keys(emmagatzemat())).toEqual([...persones.slice(1), PERSONA]);
    expect(carpetesCreades(persones[0])).toEqual([]);
    expect(ids(carpetesCreades(persones[1]))).toEqual(['f-p1']);
    expect(ids(carpetesCreades(PERSONA))).toEqual(['f-vinya']);
  });
});
