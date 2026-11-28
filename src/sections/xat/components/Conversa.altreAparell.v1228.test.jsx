/* v1.2.28 · C1 (auditoria WhatsApp, P3) · Un missatge teu que arriba ja confirmat (amb seq) des d'un altre aparell
   t'arrossegava al fons mentre llegies més amunt: «és teu» volia dir «l'acabes d'enviar des d'ací». Ara només baixa
   al fons el que acabes d'enviar en esta conversa (pendent, sense seq, o just després d'un enviament d'ací). El mateix
   banc de geometria que Conversa.test.jsx. */
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, test, vi } from 'vitest';
import { MemoryRouter } from '../../../app/contexts/RouterContext.jsx';
import { AppGridContext } from '../../../components/layout/AppGridShell.jsx';
import Conversa from './Conversa.jsx';
import { buidaEsborranys } from '../esborranys.js';

const t = (_, alternativa) => alternativa;
const migdia = new Date();
migdia.setHours(12, 0, 0, 0);
const hui = (minuts) => new Date(migdia.getTime() + minuts * 60000).toISOString();
const m = (id, seq, sender, extra = {}) => ({
  id, seq, sender, text: `Text ${id}`, creatAl: hui(seq ?? 0), estatEnviament: 'enviat',
  ...(sender === 'me' ? {} : { author: 'Pep', usuariId: 'pep' }), ...extra
});
const FIL = { id: 'f-1', tipus: 'grup', name: 'Comissió', potEscriure: true, llegitFinsSeq: 100 };
const geo = { scrollHeight: 1000, clientHeight: 400 };
const esLlista = (el) => el.classList?.contains('sdp-xat-missatges');

beforeEach(() => {
  buidaEsborranys();
  geo.scrollHeight = 1000;
  Object.defineProperty(HTMLElement.prototype, 'scrollHeight', { configurable: true, get() { return esLlista(this) ? geo.scrollHeight : 0; } });
  Object.defineProperty(HTMLElement.prototype, 'clientHeight', { configurable: true, get() { return esLlista(this) ? geo.clientHeight : 0; } });
  vi.spyOn(Element.prototype, 'getBoundingClientRect').mockImplementation(function () {
    const caixa = esLlista(this) ? { top: 100, height: geo.clientHeight } : { top: 0, height: 0 };
    return { x: 0, y: caixa.top, left: 0, width: 0, right: 0, top: caixa.top, height: caixa.height, bottom: caixa.top + caixa.height, toJSON() {} };
  });
});
afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
  delete HTMLElement.prototype.scrollHeight;
  delete HTMLElement.prototype.clientHeight;
});

function pinta(canvis = {}) {
  const props = {
    fil: FIL, messages: [], onSendMessage: vi.fn().mockResolvedValue(undefined), onBack: vi.fn(), onEnviaAlBloc: vi.fn(),
    onCopia: vi.fn(), hiHaMes: false, carregantMes: false, onCarregaMes: vi.fn(), onReintenta: vi.fn(), onDescarta: vi.fn(),
    onMarcaVist: vi.fn(), locale: 'ca-ES', t, ...canvis
  };
  const arbre = () => (
    <MemoryRouter>
      <AppGridContext.Provider value={{ mida: 'ample' }}>
        <Conversa {...props} />
      </AppGridContext.Provider>
    </MemoryRouter>
  );
  const vista = render(arbre());
  return { props, repinta(nous) { Object.assign(props, nous); vista.rerender(arbre()); } };
}
const llista = () => document.querySelector('.sdp-xat-missatges');
function pujaA(scrollTop) {
  llista().scrollTop = scrollTop;
  fireEvent.scroll(llista());
}

describe('v1.2.28 · el missatge teu d’un altre aparell no t’arrossega', () => {
  test('llegint més amunt, un missatge teu ja confirmat (amb seq) d’un altre aparell no mou la llista', () => {
    const missatges = [m('1', 1, 'other'), m('2', 2, 'other')];
    const { repinta } = pinta({ messages: missatges });
    pujaA(100);
    geo.scrollHeight = 1200;
    repinta({ messages: [...missatges, m('3', 3, 'me')] });
    expect(llista().scrollTop).toBe(100);
  });

  test('el que acabes d’escriure ací (pendent) continua baixant al fons', () => {
    const missatges = [m('1', 1, 'other')];
    const { repinta } = pinta({ messages: missatges });
    pujaA(100);
    geo.scrollHeight = 1200;
    repinta({ messages: [...missatges, { ...m('2', null, 'me'), estatEnviament: 'pendent' }] });
    expect(llista().scrollTop).toBe(1200);
  });

  test('just després d’enviar des d’ací, l’eco ja confirmat també baixa al fons', async () => {
    const missatges = [m('1', 1, 'other')];
    const { repinta } = pinta({ messages: missatges });
    const camp = screen.getByRole('textbox', { name: 'Escriu un missatge' });
    fireEvent.change(camp, { target: { value: 'Hola' } });
    fireEvent.keyDown(camp, { key: 'Enter' });
    await Promise.resolve();
    pujaA(100);
    geo.scrollHeight = 1200;
    repinta({ messages: [...missatges, m('2', 2, 'me')] });
    expect(llista().scrollTop).toBe(1200);
  });
});
