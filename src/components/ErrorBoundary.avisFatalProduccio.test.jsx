import { afterEach, beforeEach, expect, test, vi } from 'vitest';
import { cleanup, render, screen } from '@testing-library/react';
import { ErrorBoundary } from './ErrorBoundary.jsx';
import { creaAvisFatalProduccio } from '../utils/avisFatalProduccio.js';
import { _reiniciaAutocuracio, incidents } from '../utils/autocuracio.js';

const SECRET = 'persona@example.invalid /notes/secret?token=privat';
function Trencada() { throw new Error(SECRET); }
beforeEach(() => {
  vi.spyOn(console, 'error').mockImplementation(() => {});
  vi.stubEnv('DEV', false); vi.stubEnv('PROD', true); _reiniciaAutocuracio();
});
afterEach(() => { cleanup(); vi.unstubAllEnvs(); vi.restoreAllMocks(); });

test('caiguda real arrel de producció avisa una sola vegada i sense arguments', () => {
  const avis = creaAvisFatalProduccio(), rep = vi.fn(); avis.activa(true, rep);
  render(<ErrorBoundary avisFatalProduccio={avis}><Trencada /></ErrorBoundary>);
  expect(screen.getByText("No s'ha pogut carregar Sóc de Poble")).toBeTruthy();
  expect(document.body.textContent).not.toContain(SECRET);
  expect(rep.mock.calls).toEqual([[]]);
  expect(JSON.stringify(incidents())).not.toContain(SECRET);
});
test('la caiguda sense configuració és muda', () => {
  render(<ErrorBoundary><Trencada /></ErrorBoundary>);
  expect(screen.getByText("No s'ha pogut carregar Sóc de Poble")).toBeTruthy();
});
test('capacitat creada però sense gest explícit no avisa', () => {
  const avis = creaAvisFatalProduccio(), rep = vi.fn(); avis.activa('true', rep);
  render(<ErrorBoundary avisFatalProduccio={avis}><Trencada /></ErrorBoundary>);
  expect(rep).not.toHaveBeenCalled();
});
test('DEV no envia el senyal encara que la capacitat estiga armada', () => {
  vi.stubEnv('DEV', true); vi.stubEnv('PROD', false);
  const avis = creaAvisFatalProduccio(), rep = vi.fn(); avis.activa(true, rep);
  render(<ErrorBoundary avisFatalProduccio={avis} mostraDetall={false}><Trencada /></ErrorBoundary>);
  expect(rep).not.toHaveBeenCalled();
});
test('fora de producció no es crida el canal encara que DEV també siga fals', () => {
  vi.stubEnv('PROD', false);
  const avis = creaAvisFatalProduccio(), rep = vi.fn(); avis.activa(true, rep);
  const c = new ErrorBoundary({ avisFatalProduccio: avis }); c.componentDidCatch(Error(SECRET), { componentStack: SECRET });
  expect(rep).not.toHaveBeenCalled();
});
test('revocar abans de la caiguda talla l’avís', () => {
  const avis = creaAvisFatalProduccio(), rep = vi.fn(); avis.activa(true, rep); avis.revoca();
  render(<ErrorBoundary avisFatalProduccio={avis}><Trencada /></ErrorBoundary>);
  expect(rep).not.toHaveBeenCalled();
});
test('dues instàncies d’arrel tenen consentiments separats', () => {
  const a = creaAvisFatalProduccio(), b = creaAvisFatalProduccio(), rep = vi.fn(); a.activa(true, rep);
  render(<><ErrorBoundary avisFatalProduccio={a}><Trencada /></ErrorBoundary><ErrorBoundary avisFatalProduccio={b}><Trencada /></ErrorBoundary></>);
  expect(rep.mock.calls).toEqual([[]]);
});
test('Error i info hostils no es lligen pel handler de producció ni ixen per consola', () => {
  const avis = creaAvisFatalProduccio(), rep = vi.fn(); avis.activa(true, rep);
  const errorHostil = new Proxy({}, { get() { throw Error('payload llegit'); }, ownKeys() { throw Error('claus llegides'); } });
  const c = new ErrorBoundary({ avisFatalProduccio: avis });
  expect(() => c.componentDidCatch(errorHostil, errorHostil)).not.toThrow();
  expect(rep.mock.calls).toEqual([[]]);
  expect(console.error).not.toHaveBeenCalled();
});
test('capacitat falsa amb getter no es consulta', () => {
  const falsa = new Proxy({}, { get() { throw Error('getter fals'); } });
  const c = new ErrorBoundary({ avisFatalProduccio: falsa });
  expect(() => c.componentDidCatch(Error(SECRET), { componentStack: SECRET })).not.toThrow();
});
test('el receptor que llança deixa pintar el fallback', () => {
  const avis = creaAvisFatalProduccio(); avis.activa(true, () => { throw Error('fallada receptor'); });
  render(<ErrorBoundary avisFatalProduccio={avis}><Trencada /></ErrorBoundary>);
  expect(screen.getByText("No s'ha pogut carregar Sóc de Poble")).toBeTruthy();
});

test('handler fatal propi no toca transport, storage ni esdeveniments DOM', () => {
  const avis = creaAvisFatalProduccio(), rep = vi.fn(); avis.activa(true, rep);
  const sinks = [vi.spyOn(Storage.prototype, 'setItem'), vi.spyOn(Storage.prototype, 'getItem'), vi.spyOn(Storage.prototype, 'removeItem'), vi.spyOn(window, 'dispatchEvent')];
  const anteriorFetch = window.fetch;
  window.fetch = vi.fn();
  try {
    const c = new ErrorBoundary({ avisFatalProduccio: avis });
    c.componentDidCatch(Error(SECRET), { componentStack: SECRET });
    expect(rep.mock.calls).toEqual([[]]);
    for (const sink of sinks) expect(sink).not.toHaveBeenCalled();
    expect(window.fetch).not.toHaveBeenCalled();
    expect(console.error).not.toHaveBeenCalled();
  } finally { window.fetch = anteriorFetch; }
});
