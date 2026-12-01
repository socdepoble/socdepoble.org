import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { act, cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, test, vi } from 'vitest';

vi.mock('../../../config/assetResolver', async (importOriginal) => ({
  ...(await importOriginal()),
  resolveAsset: (uri) => uri,
}));
vi.mock('../../../app/contexts/RouterContext', () => ({ useNavigate: () => vi.fn(), Link: 'a' }));

import { BarraTaronja } from './BarraTaronja.jsx';
import { UniversalCard } from '../../PedraSeca/organismes/UniversalCard.jsx';

const AUTORIA = {
  authorName: 'Pepa',
  authorLocation: 'Benifallim',
  time: '10:00',
  date: '28/09/26',
  dateTime: '2026-09-28T10:00',
};

afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
});

describe('KIT_G3 · Pastilla IAIA a BarraTaronja', () => {
  test('en escriptori (> 367 px) pinta la pastilla fosca centrada amb icona Lucide Volume2/Square, text IAIA i aria-label accessible', () => {
    const onPrem = vi.fn();
    const { container, rerender } = render(
      <BarraTaronja
        {...AUTORIA}
        accioVeu={{
          etiqueta: 'Escolta la IAIA',
          oberta: false,
          parlant: false,
          onPrem,
        }}
      />
    );

    const bar = container.querySelector('section.bar-orange');
    expect(bar.getAttribute('data-veu')).toBe('centre');
    expect(bar.hasAttribute('data-centre')).toBe(false);
    // Costura v1.2.30 (WCAG 2.5.3) · El nom accessible comença pel text que es veu, «IAIA», i diu l'acció.
    const boto = screen.getByRole('button', { name: 'IAIA · Escolta la IAIA' });
    expect(boto.className).toBe('sdp-boto-veu-barra');
    expect(boto.closest('.sdp-barra-taronja__centre')).not.toBeNull();
    expect(boto.closest('.bar-actions')).toBeNull();
    expect(boto.querySelector('svg.lucide-volume-2')).not.toBeNull();
    expect(boto.querySelector('.sdp-boto-veu-barra__text')?.textContent).toBe('IAIA');
    expect(boto.textContent).not.toContain('🔊');
    expect(boto.getAttribute('aria-pressed')).toBe('false');

    fireEvent.click(boto);
    expect(onPrem).toHaveBeenCalledTimes(1);

    rerender(
      <BarraTaronja
        {...AUTORIA}
        accioVeu={{
          etiqueta: 'Escolta la IAIA',
          oberta: true,
          parlant: true,
          onPrem,
        }}
      />
    );
    expect(boto.querySelector('svg.lucide-square')).not.toBeNull();
    expect(boto.getAttribute('aria-pressed')).toBe('true');
  });

  test('en mòbils estrets (<= 367 px) col·lapsa el centre i mou el botó dins .bar-actions al costat de la data com icona compacta', () => {
    let cbResize = null;
    vi.stubGlobal('ResizeObserver', class {
      constructor(cb) { cbResize = cb; }
      observe() {}
      disconnect() {}
    });

    const { container } = render(
      <BarraTaronja
        {...AUTORIA}
        accioVeu={{
          etiqueta: 'Escolta la IAIA',
          oberta: false,
          parlant: false,
          onPrem: vi.fn(),
        }}
      />
    );

    const bar = container.querySelector('section.bar-orange');
    act(() => {
      cbResize?.([{ borderBoxSize: [{ inlineSize: 390 }], contentRect: { width: 358 } }]);
    });

    expect(bar.getAttribute('data-veu')).toBe('centre');
    expect(bar.hasAttribute('data-centre')).toBe(false);
    expect(bar.querySelector('.sdp-barra-taronja__centre .sdp-boto-veu-barra')).not.toBeNull();
    expect(bar.querySelector('.bar-actions .sdp-boto-veu-barra')).toBeNull();

    act(() => {
      cbResize?.([{ borderBoxSize: [{ inlineSize: 320 }], contentRect: { width: 304 } }]);
    });

    expect(bar.getAttribute('data-centre')).toBe('buit');
    expect(bar.getAttribute('data-veu')).toBe('accions');
    const accions = bar.querySelector('.bar-actions');
    const boto = accions.querySelector('.sdp-boto-veu-barra');
    expect(boto).not.toBeNull();
    expect(boto.className).toBe('sdp-boto-veu-barra sdp-boto-veu-barra--compacta');
    expect(boto.nextElementSibling?.classList.contains('btn-date-time')).toBe(true);
    expect(bar.querySelector('.sdp-barra-taronja__centre')).toBeNull();
  });

  test('s’amaga completament en mode edició (onObriEmoticona) i conviu net amb EmoticonaBarra en lectura', () => {
    const { container, rerender } = render(
      <BarraTaronja
        {...AUTORIA}
        emoticona="🌿"
        onObriEmoticona={() => {}}
        accioVeu={{
          etiqueta: 'Escolta la IAIA',
          oberta: false,
          parlant: false,
          onPrem: vi.fn(),
        }}
      />
    );

    expect(container.querySelector('.sdp-boto-veu-barra')).toBeNull();
    expect(screen.queryByRole('button', { name: /Escolta la IAIA/ })).toBeNull();

    rerender(
      <BarraTaronja
        {...AUTORIA}
        emoticona="🌿"
        onObriEmoticona={null}
        accioVeu={{
          etiqueta: 'Escolta la IAIA',
          oberta: false,
          parlant: false,
          onPrem: vi.fn(),
        }}
      />
    );

    const centre = container.querySelector('.sdp-barra-taronja__centre[data-mixt="si"]');
    expect(centre).not.toBeNull();
    expect(centre.querySelector('.sdp-emoticona-barra--glif')?.textContent).toBe('🌿');
    expect(centre.querySelector('.sdp-boto-veu-barra')).not.toBeNull();
  });

  test('UniversalCard no pinta mai cap pastilla IAIA de barra', () => {
    const { container } = render(
      <UniversalCard
        title="Targeta del poble"
        subtitle="Subtítol"
        body="Text d'exemple prou llarg per a qualsevol targeta del mur."
        authorName="Pepa"
        authorLocation="Benifallim"
      />
    );
    expect(container.querySelector('.sdp-boto-veu-barra')).toBeNull();
  });

  test('components.css definix els tokens AAA de .btn-date-time i la regla compacta dins @container (max-width: 367px)', () => {
    const css = readFileSync(resolve(process.cwd(), 'src/css/components.css'), 'utf8')
      .replace(/\/\*[\s\S]*?\*\//g, '')
      .replace(/\s+/g, ' ');
    expect(css).toContain('.sdp-boto-veu-barra {');
    expect(css).toContain('background: var(--sdp-crom-pastilla-data);');
    expect(css).toContain('color: var(--sdp-sobre-color);');
    expect(css).toMatch(/@container \(max-width: 367px\) \{[^}]*(?:\{[^}]*\}[^}]*)*section\.bar-orange \.sdp-boto-veu-barra \{/);
  });
});
