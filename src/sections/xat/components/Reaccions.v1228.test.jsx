/* v1.2.28 · C1 (auditoria WhatsApp) · Les reaccions del port arriben com `{ emoji, total, meua }`
   (contracte xatAccionsMissatge, src/data/xat/accionsMissatge.js): la bombolla les comptava com a files
   («E 1», sense prémer, encara que fores entre les 5 persones) i Conversa en guardava una còpia local que
   tapava per sempre el que deia el servidor (una reacció nova d'un altre no es veia fins a tornar a entrar). */
import { cleanup, fireEvent, render, screen, within } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, test, vi } from 'vitest';
import { MemoryRouter } from '../../../app/contexts/RouterContext.jsx';
import { AppGridContext } from '../../../components/layout/AppGridShell.jsx';
import Bombolla, { normalitzaReaccions } from './Bombolla.jsx';
import Conversa from './Conversa.jsx';

const t = (_, alternativa) => alternativa;
const ARA = new Date().toISOString();
const msg = (reaccions) => ({ id: 'm-1', seq: 1, sender: 'other', author: 'Pep', usuariId: 'pep', text: 'Bon dia', creatAl: ARA, estatEnviament: 'enviat', reaccions });

beforeEach(() => {
  Object.defineProperty(HTMLElement.prototype, 'scrollHeight', { configurable: true, get() { return 0; } });
  Object.defineProperty(HTMLElement.prototype, 'clientHeight', { configurable: true, get() { return 0; } });
});
afterEach(() => {
  cleanup();
  delete HTMLElement.prototype.scrollHeight;
  delete HTMLElement.prototype.clientHeight;
});

describe('v1.2.28 · reaccions amb el format del port', () => {
  test('normalitzaReaccions entén els agregats { emoji, total, meua }', () => {
    expect(normalitzaReaccions([{ emoji: '👍', total: 5, meua: true }, { emoji: '😂', total: 1, meua: false }])).toEqual([
      { emoji: '👍', quants: 5, meua: true }, { emoji: '😂', quants: 1, meua: false }
    ]);
    expect(normalitzaReaccions([{ emoji: '👍', total: 0, meua: false }])).toEqual([]);
  });

  test('la bombolla pinta el total del servidor i si la reacció és meua', () => {
    render(
      <MemoryRouter>
        <ol className="sdp-xat-missatges">
          <Bombolla missatge={msg([{ emoji: '👍', total: 5, meua: true }])} usuariAdjunts="jo" onReacciona={vi.fn()} esGrup primerDelGrup locale="ca-ES" t={t} />
        </ol>
      </MemoryRouter>
    );
    const pindola = screen.getByRole('button', { name: 'Reacció 👍, 5' });
    expect(pindola.getAttribute('aria-pressed')).toBe('true');
  });

  test('amb el motor d’accions, Conversa no tapa amb una còpia local el que porta el servidor', () => {
    const onAlternaReaccio = vi.fn();
    const props = {
      fil: { id: 'f-1', tipus: 'grup', name: 'Comissió', potEscriure: true, llegitFinsSeq: 100 }, onSendMessage: vi.fn().mockResolvedValue(undefined),
      onBack: vi.fn(), onEnviaAlBloc: vi.fn(), onCopia: vi.fn(), hiHaMes: false, carregantMes: false, onCarregaMes: vi.fn(), onReintenta: vi.fn(),
      onDescarta: vi.fn(), onMarcaVist: vi.fn(), locale: 'ca-ES', t, onAlternaReaccio, usuariAdjunts: 'jo'
    };
    const arbre = (messages) => (
      <MemoryRouter>
        <AppGridContext.Provider value={{ mida: 'ample' }}>
          <Conversa {...props} messages={messages} />
        </AppGridContext.Provider>
      </MemoryRouter>
    );
    const vista = render(arbre([msg([{ emoji: '👍', total: 2, meua: false }])]));
    const item = () => document.querySelector('[data-missatge="m-1"]');
    fireEvent.click(within(item()).getByRole('button', { name: 'Reacció 👍, 2' }));
    expect(onAlternaReaccio).toHaveBeenCalledWith(expect.objectContaining({ id: 'm-1' }), '👍');
    // El motor projecta el seu optimista i, després, una reacció nova d'un altre.
    vista.rerender(arbre([msg([{ emoji: '👍', total: 3, meua: true }])]));
    expect(within(item()).getByRole('button', { name: 'Reacció 👍, 3' }).getAttribute('aria-pressed')).toBe('true');
    vista.rerender(arbre([msg([{ emoji: '👍', total: 3, meua: true }, { emoji: '❤️', total: 1, meua: false }])]));
    expect(within(item()).getByRole('button', { name: 'Reacció ❤️, 1' })).toBeTruthy();
  });
});
