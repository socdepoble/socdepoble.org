import React from 'react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
const state = vi.hoisted(() => ({ slug: 'el-comtat', language: 'ca' }));
vi.mock('../../app/contexts/RouterContext.jsx', () => ({ useParams: () => ({ slug: state.slug }), Link: ({ children, to }) => <a href={to}>{children}</a> }));
vi.mock('../../app/contexts/CoreContentContext.jsx', () => ({ useCoreContent: () => ({ towns: [] }) }));
vi.mock('../mur/MurContext.jsx', () => ({ useMur: () => ({}) }));
vi.mock('../../app/contexts/UIContext.jsx', () => ({ useUIActions: () => ({ language: state.language }) }));
vi.mock('../../hooks/useSEO.js', () => ({ useSEO: () => {} }));
vi.mock('../../data/taxonomia/taxonomiaGeografica.js', () => ({ RUTA_XARXA_DE_POBLES: '/pobles', resolComarcaPerSlug: slug => ({ slug, nom: slug, pobles: [] }) }));
vi.mock('../../components/universal/UniversalPage.jsx', () => ({ UniversalPage: ({ heroImage, heroAlt, copyright, children }) => <main>{heroImage && <img src={heroImage} alt={heroAlt} />}<p>{copyright}</p>{children}</main> }));
vi.mock('../../components/PedraSeca/organismes/navegacio.jsx', () => ({ MollaPa: () => null }));
vi.mock('../../components/PedraSeca/organismes/UniversalCard.jsx', () => ({ UniversalCard: () => null }));
import PaginaComarca from './PaginaComarca.jsx';
afterEach(() => { cleanup(); vi.unstubAllGlobals(); });
describe('KIT3 · mapes del paquet, cap consulta externa', () => {
  for (const language of ['ca', 'es', 'en', 'eu', 'gl']) {
    it(`${language}: els cinc mapes es carreguen només en demanar-los`, () => {
      state.language = language;
      const network = vi.fn(() => { throw new Error('xarxa no autoritzada'); }); vi.stubGlobal('fetch', network);
      for (const slug of ['el-comtat', 'l-alacanti', 'l-alcoia', 'la-marina-alta', 'la-marina-baixa']) {
        state.slug = slug; const view = render(<PaginaComarca />);
        expect(screen.queryByRole('img')).toBeNull();
        fireEvent.click(screen.getByRole('button'));
        expect(screen.getByRole('img').getAttribute('src')).toBe(`/assets/comarques/${slug}.svg`);
        expect(screen.getByText('Mapa: Joan M. Borràs (ebrenc) · CC BY-SA 2.5 · Wikimedia Commons')).toBeTruthy();
        const source = screen.getByRole('link', { name: /Joan M. Borràs/ });
        expect(source.getAttribute('rel')).toBe('noopener noreferrer');
        expect(source.getAttribute('referrerpolicy')).toBe('no-referrer');
        expect(network).not.toHaveBeenCalled(); view.unmount();
      }
    });
  }
  it('canviar de comarca no reutilitza l’activació de la comarca anterior', () => {
    state.language = 'ca'; state.slug = 'el-comtat'; const view = render(<PaginaComarca />);
    fireEvent.click(screen.getByRole('button')); expect(screen.getByRole('img')).toBeTruthy();
    state.slug = 'l-alacanti'; view.rerender(<PaginaComarca />); expect(screen.queryByRole('img')).toBeNull();
    fireEvent.click(screen.getByRole('button')); expect(screen.getByRole('img').getAttribute('src')).toBe('/assets/comarques/l-alacanti.svg');
  });
  it('una comarca sense recurs local no activa cap imatge de fora', () => {
    state.slug = 'sense-mapa'; render(<PaginaComarca />);
    expect(screen.queryByRole('img')).toBeNull(); expect(screen.queryByRole('button')).toBeNull();
  });
});
