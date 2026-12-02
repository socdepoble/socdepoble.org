import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import React from 'react';
import { cleanup, render } from '@testing-library/react';
import { afterEach, describe, expect, test, vi } from 'vitest';
import { MemoryRouter } from '../app/contexts/RouterContext';
import { senseComentaris, teReglesForaDeCapa } from '../../tooling/gates/tractor-vocabulari.mjs';

vi.mock('../css/diferit-not-found.css?inline', () => ({
  default: '@layer components { .sdp-404-primer-plec { padding-block: 0; } }',
}));
vi.mock('../config/fullDiferit.js', async (importOriginal) => {
  const original = await importOriginal();
  return { ...original, useFullDiferit: vi.fn(original.useFullDiferit) };
});
vi.mock('../hooks/useSEO', () => ({ useSEO: () => {} }));
vi.mock('../config/assetResolver', () => ({ resolveAsset: (uri) => uri }));
vi.mock('../components/PedraSeca/hooks/useAccions.js', async (importOriginal) => ({
  ...(await importOriginal()),
  useAccions: () => ({}),
}));

import { useFullDiferit } from '../config/fullDiferit.js';
import NotFoundPage from './NotFoundPage.jsx';

afterEach(() => {
  cleanup();
  vi.clearAllMocks();
});

describe('KIT_G20 · /404 Primer Plec Real (full diferit + zero regressions)', () => {
  test('adopta el full diferit not-found, conserva sdp-404-pagina + sdp-404-primer-plec i les 5 dreceres', () => {
    const { container } = render(
      <MemoryRouter rutaInicial="/ruta-inexistent-g20">
        <NotFoundPage />
      </MemoryRouter>
    );

    const cont = container.querySelector('.sdp-universal-page-container');
    expect(cont).not.toBeNull();
    expect(cont.classList.contains('sdp-404-pagina')).toBe(true);
    expect(cont.classList.contains('sdp-404-primer-plec')).toBe(true);
    expect(useFullDiferit).toHaveBeenCalledWith(
      expect.objectContaining({ current: expect.any(HTMLElement) }),
      'not-found',
      expect.stringContaining('.sdp-404-primer-plec')
    );

    const teEstilAdoptat = Boolean(
      document.querySelector('style[data-sdp-full-diferit="not-found"]') ||
      (document.adoptedStyleSheets?.length ?? 0) > 0
    );
    expect(teEstilAdoptat).toBe(true);

    const destins = [...container.querySelectorAll('.sdp-404-cos nav a[href]')].map((a) => a.getAttribute('href'));
    expect(destins).toEqual(['/mur', '/pobles', '/mercat', '/mapa', '/']);
  });

  test('diferit-not-found.css viu sencer dins @layer components sense :has(), px literals ni overflow:hidden/100vh', () => {
    const raw = readFileSync(resolve(process.cwd(), 'src/css/diferit-not-found.css'), 'utf8');
    const net = senseComentaris(raw);
    expect(net).toContain('@layer components');
    expect(teReglesForaDeCapa(raw)).toBe(false);
    expect(net).not.toContain(':has(');
    expect(net).not.toContain('overflow: hidden');
    expect(net).not.toContain('100vh');
    expect(net).not.toMatch(/\d+px/);
  });
});
