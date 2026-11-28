/* v1.2.28 · C1 (auditoria WhatsApp, P2, sobretot iOS) · Una foto o un vídeo que acaba de carregar PER DAMUNT del que
   llegeixes empenyia el text cap avall: la llista només s'enganxava al fons i, lluny del fons, ho deixava a l'ancoratge
   natiu del navegador, que Safari/WKWebView no fan. Ara, si el navegador no té `overflow-anchor`, Conversa compensa el
   creixement de les bombolles que queden sanceres per damunt de la vista. Amb ancoratge natiu (Chromium, Firefox) no
   toca res, per no compensar dues vegades. ResizeObserver fals com Conversa.gauntlet261025.test.jsx. */
import { act, cleanup, fireEvent, render } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, test, vi } from 'vitest';
import { MemoryRouter } from '../../../app/contexts/RouterContext.jsx';
import { AppGridContext } from '../../../components/layout/AppGridShell.jsx';
import { buidaEsborranys } from '../esborranys.js';
import Conversa from './Conversa.jsx';

const t = (_, alternativa) => alternativa;
const migdia = new Date();
migdia.setHours(12, 0, 0, 0);
const hui = (minuts) => new Date(migdia.getTime() + minuts * 60000).toISOString();
const m = (id, seq, extra = {}) => ({ id, seq, sender: 'other', author: 'Pep', usuariId: 'pep', text: `Text ${id}`, creatAl: hui(seq), estatEnviament: 'enviat', ...extra });
const FIL = Object.freeze({ id: 'f-1', tipus: 'grup', name: 'Comissió', potEscriure: true, llegitFinsSeq: 100, ultimSeq: 30 });
const foto = (id, seq) => m(id, seq, { text: '', tipus: 'imatge', metadades: { adjunt: { id: '00000000-0000-4000-8000-000000000001' } } });

const geo = { scrollHeight: 1000, clientHeight: 400, caixes: new Map() };
const esLlista = (el) => el.classList?.contains('sdp-xat-missatges');
let mides = [];
class MidesFalses {
  constructor(callback) { this.callback = callback; this.nodes = new Set(); mides.push(this); }
  observe(node) { this.nodes.add(node); }
  unobserve(node) { this.nodes.delete(node); }
  disconnect() { this.nodes.clear(); }
  notifica() { act(() => { this.callback([...this.nodes].map((target) => ({ target })), this); }); }
}

beforeEach(() => {
  buidaEsborranys();
  mides = [];
  geo.scrollHeight = 1000;
  geo.caixes = new Map();
  vi.stubGlobal('ResizeObserver', MidesFalses);
  Object.defineProperty(HTMLElement.prototype, 'scrollHeight', { configurable: true, get() { return esLlista(this) ? geo.scrollHeight : 0; } });
  Object.defineProperty(HTMLElement.prototype, 'clientHeight', { configurable: true, get() { return esLlista(this) ? geo.clientHeight : 0; } });
  vi.spyOn(Element.prototype, 'getBoundingClientRect').mockImplementation(function () {
    const caixa = esLlista(this) ? { top: 100, height: geo.clientHeight } : geo.caixes.get(this.getAttribute?.('data-missatge')) || { top: 0, height: 0 };
    return { x: 0, y: caixa.top, left: 0, width: 0, right: 0, top: caixa.top, height: caixa.height, bottom: caixa.top + caixa.height, toJSON() {} };
  });
});
afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
  delete HTMLElement.prototype.scrollHeight;
  delete HTMLElement.prototype.clientHeight;
});

function pinta(messages) {
  const props = {
    fil: FIL, messages, onSendMessage: vi.fn().mockResolvedValue(undefined), onBack: vi.fn(), onEnviaAlBloc: vi.fn(), onCopia: vi.fn(),
    hiHaMes: false, carregantMes: false, onCarregaMes: vi.fn(), onReintenta: vi.fn(), onDescarta: vi.fn(), onMarcaVist: vi.fn(), locale: 'ca-ES', t
  };
  return render(
    <MemoryRouter>
      <AppGridContext.Provider value={{ mida: 'ample' }}>
        <Conversa {...props} />
      </AppGridContext.Provider>
    </MemoryRouter>
  );
}
const llista = () => document.querySelector('.sdp-xat-missatges');
function pujaA(scrollTop) {
  llista().scrollTop = scrollTop;
  fireEvent.scroll(llista());
}
const MISSATGES = [foto('foto', 1), ...Array.from({ length: 20 }, (_, i) => m(`m${i + 2}`, i + 2))];

describe('v1.2.28 · el que creix per damunt no empeny el que llegeixes', () => {
  test('sense ancoratge natiu, una foto sencera per damunt de la vista que carrega es compensa', () => {
    vi.stubGlobal('CSS', { supports: () => false });
    pinta(MISSATGES);
    const [mida] = mides;
    geo.caixes.set('foto', { top: -300, height: 20 });
    mida.notifica();
    pujaA(300);
    geo.caixes.set('foto', { top: -300, height: 256 });
    geo.scrollHeight += 236;
    mida.notifica();
    expect(llista().scrollTop).toBe(536);
  });

  test('una foto que creix dins o davall de la vista no mou res; amb ancoratge natiu, tampoc la de damunt', () => {
    vi.stubGlobal('CSS', { supports: () => false });
    const vista = pinta(MISSATGES);
    let [mida] = mides;
    geo.caixes.set('foto', { top: 200, height: 20 });
    mida.notifica();
    pujaA(300);
    geo.caixes.set('foto', { top: 200, height: 256 });
    geo.scrollHeight += 236;
    mida.notifica();
    expect(llista().scrollTop).toBe(300);
    vista.unmount();
    mides = [];
    geo.scrollHeight = 1000;
    vi.stubGlobal('CSS', { supports: (propietat, valor) => propietat === 'overflow-anchor' && valor === 'auto' });
    pinta(MISSATGES);
    [mida] = mides;
    geo.caixes.set('foto', { top: -300, height: 20 });
    mida.notifica();
    pujaA(300);
    geo.caixes.set('foto', { top: -300, height: 256 });
    geo.scrollHeight += 236;
    mida.notifica();
    expect(llista().scrollTop).toBe(300);
  });
});
