import React from 'react';
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, test, vi } from 'vitest';
import { MemoryRouter, Route, Routes } from '../../app/contexts/RouterContext.jsx';
import { MOCK_TOWNS } from './townsSeed.js';
import { trobaElement } from '../detail/elementDeSeccio.js';
import { elementsTerritorialsDe, resolComarcaPerSlug } from '../../data/taxonomia/taxonomiaGeografica.js';
import PaginaComarca from './PaginaComarca.jsx';

vi.mock('../../app/contexts/CoreContentContext.jsx', () => ({
  useCoreContent: () => ({ towns: MOCK_TOWNS }),
}));
vi.mock('../mur/MurContext.jsx', () => ({
  useMur: () => ({ feedPosts: [], events: [], marketItems: [] }),
}));
vi.mock('../../app/contexts/UIContext.jsx', async (orig) => ({
  ...(await orig()),
  useUIActions: () => ({ language: 'ca', t: (_k, fb) => fb }),
}));
vi.mock('../../components/universal/NotificationContext.jsx', () => ({
  useToast: () => ({ showToast: vi.fn() }),
}));
vi.mock('../../hooks/useSEO.js', () => ({
  useSEO: () => {},
}));
vi.mock('../../components/universal/UniversalPage.jsx', () => ({
  UniversalPage: ({ title, subtitle, heroImage, children }) => (
    <article data-hero={heroImage || ''}>
      <header className="page-title">
        <h1>{title}</h1>
        <p>{subtitle}</p>
      </header>
      {children}
    </article>
  ),
}));

afterEach(cleanup);

describe('Lot 3 v1.2.29 · IDEA-447 + IDEA-448 (Gent de Muro, Gent del Comtat i Mercat unificat)', () => {
  test('/pobles/muro resol la fitxa Viquipèdia de Muro amb Gent de Muro', () => {
    const poble = trobaElement({ items: MOCK_TOWNS, listPath: '/pobles' }, 'muro');
    expect(poble).not.toBeNull();
    expect(poble.id).toBe('muro-d-alcoi');
    expect(poble.author).toBe('Gent de Muro');
    expect(poble.comarca).toBe('El Comtat');
  });

  test('/comarca/el-comtat mostra Gent del Comtat, mapa comarcal local (KIT3) i Gent de Muro activa', () => {
    const comarca = resolComarcaPerSlug('el-comtat', MOCK_TOWNS);
    expect(comarca?.pobles.some((p) => p.id === 'muro-d-alcoi')).toBe(true);

    const { container } = render(
      <MemoryRouter rutaInicial="/comarca/el-comtat">
        <Routes>
          <Route path="/comarca/:slug" element={<PaginaComarca />} />
        </Routes>
      </MemoryRouter>
    );
    expect(screen.getByRole('heading', { level: 1, name: 'Gent del Comtat' })).toBeTruthy();
    expect(screen.getByRole('heading', { level: 4, name: 'Gent de Muro' })).toBeTruthy();
    // Legal §21: zero connexió automàtica a commons.wikimedia.org abans del clic explícit de la persona.
    // v1.2.29 · KIT3 de Codex (costura de Claude): el mapa és un SVG local del paquet (CC BY-SA 2.5, SPDX i SHA-256
    // reals, public/assets/comarques/), carregat amb el mateix gest opt-in; mai cap petició a Commons.
    expect(container.querySelector('article')?.getAttribute('data-hero')).toBe('');
    expect(container.textContent).toContain('Joan M. Borràs (ebrenc) · CC BY-SA 2.5 · Wikimedia Commons');
    expect(container.textContent).not.toContain('Borràs (ebrenc) · CC BY-SA 3.0');
    fireEvent.click(screen.getByRole('button', { name: 'Mostrar el mapa comarcal local' }));
    const hero = container.querySelector('article')?.getAttribute('data-hero') ?? '';
    expect(hero).toContain('/assets/comarques/el-comtat.svg');
    expect(hero).not.toContain('wikimedia.org');
  });

  test('elementsTerritorialsDe diferencia Samarreta Sóc de Poble i Oli de La Torre', () => {
    const samarreta = {
      id: 'samarreta-socdepoble',
      type: 'product',
      author_entity_id: 'socdepoble',
      poble_id: 'la-torre-de-les-macanes',
    };
    const oli = {
      id: 'oli-la-torre',
      type: 'product',
      author_entity_id: 'almassera-la-torre',
      poble_id: 'la-torre-de-les-macanes',
    };
    expect(elementsTerritorialsDe(samarreta, MOCK_TOWNS).map((x) => x.text)).toEqual([
      'Xarxa de Pobles',
      'La Torre de les Maçanes',
    ]);
    expect(elementsTerritorialsDe(oli, MOCK_TOWNS).map((x) => x.text)).toEqual([
      "L'Alacantí",
      'La Torre de les Maçanes',
    ]);
  });
});
