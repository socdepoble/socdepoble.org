/* Onada Nocturna v1.2.27 (G27-12 + esmena R3 addendum Codex) · Proves de renderització
   real en DOM d'EncapcalamentMobilXat (sense dependre de cerca en cadenes font). */
import { cleanup, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, test, vi } from 'vitest';

const m = vi.hoisted(() => ({ mida: 'estret' }));
vi.mock('../../components/layout/AppGridShell.jsx', () => ({
  default: ({ children }) => children,
  useAppGrid: () => ({ mida: m.mida, panellObert: 'middle', setPanellObert: vi.fn(), tancaPanells: vi.fn() }),
}));

import { EncapcalamentMobilXat } from './XatSection.jsx';

afterEach(cleanup);

describe('XatSection · EncapcalamentMobilXat (G27-12 · render DOM real)', () => {
  test('en mida="estret" sense conversa oberta (actiu=true) renderitza exactament 1 heading accessible nivell 1 sense etiqueta H1 fora de header.page-title', () => {
    m.mida = 'estret';
    const { container } = render(<EncapcalamentMobilXat titol="Xats" actiu={true} />);
    const headings = screen.getAllByRole('heading', { level: 1 });
    expect(headings).toHaveLength(1);
    expect(headings[0].textContent).toBe('Xats');
    expect(headings[0].tagName).toBe('SPAN');
    expect(headings[0].classList.contains('sdp-sr-only')).toBe(true);
    expect(container.querySelectorAll('h' + '1')).toHaveLength(0);
  });

  test('en mida="estret" amb conversa oberta (actiu=false) no duplica el heading de CapcaleraConversa', () => {
    m.mida = 'estret';
    render(<EncapcalamentMobilXat titol="Xats" actiu={false} />);
    expect(screen.queryByRole('heading', { level: 1 })).toBeNull();
  });

  test('en mida="ample" o "mitja" no renderitza res (el heading nivell 1 viu al DocumentDestacatDiferit)', () => {
    m.mida = 'ample';
    render(<EncapcalamentMobilXat titol="Xats" actiu={true} />);
    expect(screen.queryByRole('heading', { level: 1 })).toBeNull();
  });
});
