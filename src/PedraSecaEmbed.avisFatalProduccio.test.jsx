import { afterEach, beforeEach, expect, test, vi } from 'vitest';
import { cleanup, render, screen } from '@testing-library/react';
import { creaAvisFatalProduccio } from './utils/avisFatalProduccio.js';
vi.mock('./app/App.jsx', () => ({ default: () => { throw Error('S15_SECRETA_APP ?token=privat'); } }));
vi.mock('./app/contexts/SessionContext.jsx', async (original) => ({ ...(await original()), SessionProvider: ({ children }) => children }));
vi.mock('./app/contexts/UIContext.jsx', async (original) => ({ ...(await original()), UIProvider: ({ children }) => children }));
vi.mock('./app/contexts/IdentitatContext.jsx', async (original) => ({ ...(await original()), IdentitatProvider: ({ children }) => children }));
import PedraSecaEmbed from './PedraSecaEmbed.jsx';
beforeEach(() => { vi.spyOn(console, 'error').mockImplementation(() => {}); vi.stubEnv('DEV', false); vi.stubEnv('PROD', true); });
afterEach(() => { cleanup(); vi.unstubAllEnvs(); vi.restoreAllMocks(); });

test('la prop explícita travessa Embed i arriba al límit arrel real amb 0 arguments', () => {
  const avis = creaAvisFatalProduccio(), rep = vi.fn(); avis.activa(true, rep);
  render(<PedraSecaEmbed config={{}} avisFatalProduccio={avis} />);
  expect(screen.getByText("No s'ha pogut carregar Sóc de Poble")).toBeTruthy();
  expect(rep.mock.calls).toEqual([[]]);
  expect(document.body.textContent).not.toContain('S15_SECRETA_APP');
});
test('Embed sense prop conserva el fallback i cap activació implícita', () => {
  render(<PedraSecaEmbed config={{}} />);
  expect(screen.getByText("No s'ha pogut carregar Sóc de Poble")).toBeTruthy();
});
test('la capacitat dins config no arma el canal: l’opt-in només entra per la prop explícita', () => {
  const avis = creaAvisFatalProduccio(), rep = vi.fn(); avis.activa(true, rep);
  render(<PedraSecaEmbed config={{ avisFatalProduccio: avis }} />);
  expect(rep).not.toHaveBeenCalled();
});
test('dues instàncies Embed: només una rep la seua capacitat explícita', () => {
  const avis = creaAvisFatalProduccio(), rep = vi.fn(); avis.activa(true, rep);
  render(<><PedraSecaEmbed config={{}} avisFatalProduccio={avis} /><PedraSecaEmbed config={{}} /></>);
  expect(screen.getAllByText("No s'ha pogut carregar Sóc de Poble")).toHaveLength(2);
  expect(rep.mock.calls).toEqual([[]]);
});
