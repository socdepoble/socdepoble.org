import { readFileSync } from 'node:fs';
import path from 'node:path';
import { parse } from '@babel/parser';
import { afterEach, beforeEach, expect, test, vi } from 'vitest';
import { act, cleanup, render } from '@testing-library/react';
import { MemoryRouter, useRouter } from '../app/contexts/RouterContext';
import { RouteTelemetria } from './RouteTelemetria';

const AMA = Object.freeze({ manageDocumentHead: true });
const estat = vi.hoisted(() => ({ config: {}, foraDeBase: false, registraVisita: vi.fn(), declaraEncastada: vi.fn() }));
vi.mock('../app/contexts/UIContext', () => ({ useUIState: () => ({ externalConfig: estat.config }) }));
vi.mock('../data/telemetria.js', () => ({ registraVisita: estat.registraVisita, declaraEncastada: estat.declaraEncastada }));
/* Fora de base el router nou torna pathname '': ací es força sense tocar el router real. */
vi.mock('../app/contexts/RouterContext', async (importOriginal) => {
  const real = await importOriginal();
  return { ...real, useLocation: () => { const loc = real.useLocation(); return estat.foraDeBase ? { ...loc, pathname: '' } : loc; } };
});

let navigate;
function Pagina() {
  navigate = useRouter().navigate;
  return <RouteTelemetria />;
}
const arbre = () => <MemoryRouter><Pagina /></MemoryRouter>;
const rutes = () => estat.registraVisita.mock.calls.map(([ruta]) => ruta);
/* Cada efecte declara una vegada, quan arriba el contracte: s'espera el recompte abans de mirar res. */
const declaracions = (n) => vi.waitFor(() => expect(estat.declaraEncastada).toHaveBeenCalledTimes(n));

beforeEach(() => {
  estat.config = AMA;
  estat.foraDeBase = false;
  estat.registraVisita.mockReset();
  estat.declaraEncastada.mockReset();
  delete window.__SDP_EMBEDDED__;
});
afterEach(() => { cleanup(); delete window.__SDP_EMBEDDED__; });

test('una visita per canvi de ruta, sense query', async () => {
  render(arbre());
  act(() => navigate('/notes?item_id=Nota%20secreta'));
  act(() => navigate('/notes?item_id=Una%20altra'));
  act(() => navigate('/mur'));
  await declaracions(3);
  expect(rutes()).toEqual(['/', '/notes', '/mur']);
  expect(JSON.stringify(rutes())).not.toContain('secreta');
});

test('passa la ruta crua: el contracte decidix si és repetida i la tapa', async () => {
  render(arbre());
  act(() => navigate('/notes/n1'));
  act(() => navigate('/notes/n2'));
  await declaracions(3);
  expect(rutes()).toEqual(['/', '/notes/n1', '/notes/n2']);
  expect(estat.declaraEncastada).toHaveBeenLastCalledWith(false);
});

test('encastada en una pàgina d’un altre no compta res i ho declara al contracte', async () => {
  estat.config = { manageDocumentHead: false };
  render(arbre());
  act(() => navigate('/mur'));
  await declaracions(2);
  expect(estat.declaraEncastada).toHaveBeenLastCalledWith(true);
  cleanup();
  estat.config = AMA;
  window.__SDP_EMBEDDED__ = true;
  render(arbre());
  act(() => navigate('/notes'));
  await declaracions(4);
  expect(estat.registraVisita).not.toHaveBeenCalled();
  expect(estat.declaraEncastada).toHaveBeenLastCalledWith(true);
});

/* Opt-in: l'amfitrió que no declara manageDocumentHead: true (WordPress,
   Sollutia, un element qualsevol) no rep cap comptador propi. */
test.each([{}, undefined, null, { manageDocumentHead: 'true' }, { manageDocumentHead: 1 }])('sense declaració explícita (%j) no es compta cap visita', async config => {
  estat.config = config;
  render(arbre());
  act(() => navigate('/mur'));
  act(() => navigate('/notes'));
  await declaracions(3);
  expect(estat.registraVisita).not.toHaveBeenCalled();
  expect(estat.declaraEncastada).toHaveBeenLastCalledWith(true);
});

test('fora de la base del router (pathname buit) no hi ha visita que comptar', async () => {
  estat.foraDeBase = true;
  render(arbre());
  act(() => navigate('/mur'));
  await declaracions(1);
  expect(estat.registraVisita).not.toHaveBeenCalled();
  expect(estat.declaraEncastada).toHaveBeenLastCalledWith(false);
});

test('si la telemetria peta, la ruta continua', async () => {
  estat.registraVisita.mockImplementation(() => { throw new Error('xarxa'); });
  render(arbre());
  expect(() => act(() => navigate('/mur'))).not.toThrow();
  await declaracions(2);
  expect(rutes()).toEqual(['/', '/mur']);
});

/* K12-CL-R2.3-06 · Dieta del tros d'arrencada: RouteTelemetria no pinta res, i la telemetria
   (≈2,8 KB) només viatjava a l'arrencada per este import estàtic. Ara la carrega amb import()
   dins de l'efecte. Es mira l'arbre sintàctic, no el text: els comentaris en nomenen el camí. */
test('no importa la telemetria de manera estàtica: la carrega amb import() dins de l’efecte', () => {
  const font = readFileSync(path.join(process.cwd(), 'src/hooks/RouteTelemetria.jsx'), 'utf8');
  const estatics = [];
  const dinamics = [];
  const visita = (node) => {
    if (!node || typeof node !== 'object') return;
    if (Array.isArray(node)) { node.forEach(visita); return; }
    if (/^(Import|ExportAll|ExportNamed)Declaration$/.test(node.type) && node.source) estatics.push(node.source.value);
    if (node.type === 'ImportExpression') dinamics.push(node.source?.value);
    if (node.type === 'CallExpression' && node.callee?.type === 'Import') dinamics.push(node.arguments[0]?.value);
    for (const [clau, valor] of Object.entries(node)) if (!['loc', 'start', 'end', 'extra'].includes(clau)) visita(valor);
  };
  visita(parse(font, { sourceType: 'module', plugins: ['jsx'] }).program);
  expect(estatics.length).toBeGreaterThan(0);
  expect(estatics.filter((e) => /(^|\/)data\/telemetria(\.js)?$/.test(e))).toEqual([]);
  expect(dinamics).toEqual(['../data/telemetria.js']);
});

/* Si el tros de la telemetria no arriba, la ruta continua sense comptar, i el pròxim canvi de
   ruta torna a provar-ho (la promesa fallida no es queda guardada). Mòduls nous: la càrrega
   bona de les altres proves ja és a la memòria del mòdul. És l'última prova del fitxer. */
test('si el contracte no es pot carregar, la ruta continua i el pròxim canvi de ruta torna a provar-ho', async () => {
  vi.resetModules();
  const falla = vi.fn(() => { throw new Error('tros de la telemetria no disponible'); });
  vi.doMock('../data/telemetria.js', falla);
  const router = await import('../app/contexts/RouterContext');
  const { RouteTelemetria: Fresc } = await import('./RouteTelemetria');
  let navega;
  function PaginaFresca() { navega = router.useRouter().navigate; return <Fresc />; }
  render(<router.MemoryRouter><PaginaFresca /></router.MemoryRouter>);
  expect(() => act(() => navega('/mur'))).not.toThrow();
  await vi.waitFor(() => expect(falla).toHaveBeenCalled());
  await act(() => new Promise((resol) => setTimeout(resol, 0)));
  expect(estat.declaraEncastada).not.toHaveBeenCalled();
  expect(estat.registraVisita).not.toHaveBeenCalled();
  vi.doMock('../data/telemetria.js', () => ({ registraVisita: estat.registraVisita, declaraEncastada: estat.declaraEncastada }));
  act(() => navega('/notes'));
  await declaracions(1);
  expect(estat.declaraEncastada).toHaveBeenLastCalledWith(false);
  expect(rutes()).toEqual(['/notes']);
});
