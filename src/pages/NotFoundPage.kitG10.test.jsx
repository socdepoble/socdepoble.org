import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import React from 'react';
import { cleanup, render } from '@testing-library/react';
import { afterEach, describe, expect, test, vi } from 'vitest';
import { MemoryRouter } from '../app/contexts/RouterContext';

vi.mock('../hooks/useSEO', () => ({ useSEO: () => {} }));
vi.mock('../config/assetResolver', () => ({ resolveAsset: (uri) => uri }));
vi.mock('../components/PedraSeca/hooks/useAccions.js', async (importOriginal) => ({
  ...(await importOriginal()),
  useAccions: () => ({}),
}));

import NotFoundPage from './NotFoundPage.jsx';

afterEach(cleanup);

describe('KIT_G10 · Capçalera 404 i pàgines sense portada (.hero-image)', () => {
  test('NotFoundPage rendera bar-blue -> bar-orange -> header.page-title sense .hero-image i amb logotip', () => {
    const { container } = render(
      <MemoryRouter rutaInicial="/media">
        <NotFoundPage />
      </MemoryRouter>
    );
    const cont = container.querySelector('.sdp-universal-page-container');
    expect(cont).not.toBeNull();
    expect(cont.classList.contains('sdp-universal-page-container--feed')).toBe(false);
    expect(cont.querySelector('.hero-image')).toBeNull();

    const fills = [...cont.children].map((el) => `${el.tagName}.${el.className.split(/\s+/)[0]}`);
    expect(fills.slice(0, 3)).toEqual(['HEADER.bar-blue', 'SECTION.bar-orange', 'HEADER.page-title']);
    expect(cont.querySelector('header.page-title .page-title-logo')).not.toBeNull();
  });

  test('src/css/components.css definix el respir superior --sdp-space-10 dins @layer components sense :has() ni px literals', () => {
    const css = readFileSync(resolve(process.cwd(), 'src/css/components.css'), 'utf8');
    const bloc = css.slice(css.indexOf('/* KIT_G10'));
    expect(bloc).toContain('@layer components');
    expect(bloc).toContain('header.bar-blue + section.bar-orange + header.page-title');
    expect(bloc).toContain('padding-top: var(--sdp-space-10);');
    expect(bloc).not.toContain(':has(');
    expect(bloc).not.toMatch(/\d+px/);
  });
});
