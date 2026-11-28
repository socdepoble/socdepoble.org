/**
 * v1.2.28 · IDEA-402 (captures comparatives del Mestre, 261127 22:05) · L'H2 de /mur i de /mercat diu el
 * nombre real de publicacions de la vista activa («86 publicacions»), no «Publicacions recents». Canvia amb
 * el filtre, és una regió viva educada (aria-live="polite") i es diu en la llengua de la interfície.
 */
import React from 'react';
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, beforeEach, expect, test, vi } from 'vitest';

const mocks = vi.hoisted(() => ({ navigate: vi.fn(), setParams: vi.fn(), core: {}, mur: {}, params: new URLSearchParams(), language: 'ca' }));
vi.mock('../../app/contexts/RouterContext', () => ({
  useNavigate: () => mocks.navigate,
  useSearchParams: () => [mocks.params, mocks.setParams],
  Link: ({ to, children, ...rest }) => React.createElement('a', { href: to, ...rest }, children)
}));
vi.mock('@/components/universal/NotificationContext.jsx', () => ({ useToast: () => ({ showToast: vi.fn() }) }));
vi.mock('../../app/contexts/UIContext', async original => ({ ...await original(), useUIActions: () => ({ t: (_, alternativa) => alternativa, language: mocks.language }) }));
vi.mock('../../hooks/useSEO', () => ({ useSEO: () => {} }));
vi.mock('../../app/contexts/CoreContentContext', () => ({ useCoreContent: () => mocks.core }));
vi.mock('./MurContext', () => ({ useMur: () => mocks.mur }));

import MurSection from './MurSection.jsx';
import MercatSection from '../mercat/MercatSection.jsx';
import { comptadorDePublicacions } from './i18nMurA11y.js';
import { PAGE_COPY } from '../text/pageContent.js';

const publicacio = (id, dia) => ({ id, type: 'feed', title: `Publicació ${id}`, created_at: `2026-10-0${dia}T10:00:00.000Z` });
const producte = (id) => ({ id, type: 'market', title: `Producte ${id}`, created_at: '2026-10-01T09:00:00.000Z' });

afterEach(cleanup);
beforeEach(() => {
  vi.clearAllMocks();
  mocks.language = 'ca';
  mocks.params = new URLSearchParams();
  mocks.mur = {
    status: 'ready', error: null, sortedEvents: [],
    sortedFeedPosts: [publicacio('p1', 7), publicacio('p2', 6), publicacio('p3', 5)],
    sortedMarketItems: [producte('m1'), producte('m2')]
  };
  mocks.core = { status: 'ready', error: null, sortedTowns: [], pageCopy: PAGE_COPY };
});

const h2 = (container) => container.querySelector('.page-intro h2');
const targetes = (container) => container.querySelectorAll('.sdp-card-grid > article.sp-card').length;

test('/mur: l’H2 diu les publicacions que es veuen, i canvia amb cada filtre', () => {
  const { container } = render(<MurSection />);
  const tot = targetes(container);
  expect(tot).toBeGreaterThan(5);
  expect(h2(container).textContent).toBe(`${tot} publicacions`);
  expect(h2(container).textContent).not.toContain('Publicacions recents');
  const viu = h2(container).querySelector('[aria-live]');
  expect([viu.getAttribute('aria-live'), viu.getAttribute('aria-atomic')]).toEqual(['polite', 'true']);

  fireEvent.click(screen.getByRole('button', { name: 'Mercat' }));
  expect(targetes(container)).toBe(2);
  expect(h2(container).textContent).toBe('2 publicacions');
  // La mateixa regió viva: el lector de pantalla diu el nombre nou.
  expect(h2(container).querySelector('[aria-live]')).toBe(viu);

  fireEvent.click(screen.getByRole('button', { name: 'Sóc de Poble' }));
  const deSdp = targetes(container);
  expect(deSdp).toBeGreaterThan(0);
  expect(deSdp).toBeLessThan(tot);
  expect(h2(container).textContent).toBe(`${deSdp} publicacions`);
});

test('/mur: amb una sola publicació, el singular; amb el filtre ?date= sense cap, 0', () => {
  mocks.core = { status: 'ready', error: null, sortedTowns: [], pageCopy: {} };
  mocks.mur = { ...mocks.mur, sortedFeedPosts: [publicacio('p1', 7)], sortedMarketItems: [] };
  const una = render(<MurSection />);
  expect(targetes(una.container)).toBe(1);
  expect(h2(una.container).textContent).toBe('1 publicació');
  una.unmount();
  mocks.params = new URLSearchParams({ date: '2020-01-01' });
  const cap = render(<MurSection />);
  expect(targetes(cap.container)).toBe(0);
  expect(h2(cap.container).textContent).toBe('0 publicacions');
});

test('/mur: mentre carrega, el rètol de sempre (cap nombre inventat)', () => {
  mocks.mur = { ...mocks.mur, status: 'loading' };
  const { container } = render(<MurSection />);
  expect(h2(container).textContent).toBe('Publicacions recents');
});

test('/mercat: l’H2 diu els productes que es veuen, el mateix nombre que la pestanya Mercat del /mur', () => {
  const { container } = render(<MercatSection />);
  expect(targetes(container)).toBe(2);
  expect(h2(container).textContent).toBe('2 publicacions');
  expect(h2(container).querySelector('[aria-live="polite"]')).not.toBeNull();
  cleanup();
  mocks.mur = { ...mocks.mur, status: 'loading' };
  const carregant = render(<MercatSection />);
  expect(h2(carregant.container).textContent).toBe('Productes i intercanvis');
});

test.each([
  ['es', '2 publicaciones', '1 publicación'],
  ['en', '2 posts', '1 post'],
  ['eu', '2 argitalpen', '1 argitalpen'],
  ['gl', '2 publicacións', '1 publicación'],
  ['ca', '2 publicacions', '1 publicació']
])('en %s, el comptador és en la llengua de la interfície i ho declara (lang)', (language, dos, un) => {
  mocks.language = language;
  const { container } = render(<MercatSection />);
  const viu = h2(container).querySelector('[aria-live]');
  expect([viu.textContent, viu.getAttribute('lang')]).toEqual([dos, language]);
  expect(comptadorDePublicacions(1, language).text).toBe(un);
});

test('el número porta el format de la llengua i cap valor brut no el trenca', () => {
  expect(comptadorDePublicacions(1234, 'ca').text).toBe('1.234 publicacions');
  expect(comptadorDePublicacions(1234, 'en').text).toBe('1,234 posts');
  for (const brut of [undefined, null, -3, Number.NaN, 'x']) expect(comptadorDePublicacions(brut, 'ca').text).toBe('0 publicacions');
  expect(comptadorDePublicacions(2, 'va').codi).toBe('ca');
});

/* Gauntlet v1.2.28 · Amb «Mostra més» (hiHaMes: el tall de 50 per secció), el nombre és el de les publicacions
   carregades, no el total: l'H2 ho diu amb «+» («50+ publicacions»), i torna al nombre exacte quan no n'hi ha més. */
test('/mercat: amb més pàgines per carregar, l’H2 no diu el carregat com si fóra el total', () => {
  mocks.mur = { ...mocks.mur, hiHaMes: (seccio) => seccio === 'mercat' };
  const { container } = render(<MercatSection />);
  expect(targetes(container)).toBe(2);
  expect(h2(container).textContent).not.toBe('2 publicacions');
  expect(h2(container).textContent).toBe('2+ publicacions');
});

test('/mur: el «+» només a la vista amb seccions que en tenen més', () => {
  mocks.mur = { ...mocks.mur, hiHaMes: (seccio) => seccio === 'mercat' };
  const { container } = render(<MurSection />);
  const tot = targetes(container);
  expect(h2(container).textContent).toBe(`${tot}+ publicacions`);
  fireEvent.click(screen.getByRole('button', { name: 'Mercat' }));
  expect(h2(container).textContent).toBe('2+ publicacions');
  // La pestanya Sóc de Poble no pagina: el nombre és exacte.
  fireEvent.click(screen.getByRole('button', { name: 'Sóc de Poble' }));
  expect(h2(container).textContent).toBe(`${targetes(container)} publicacions`);
});

test.each([
  ['ca', '12.345+ publicacions'],
  ['es', '12.345+ publicaciones'],
  ['en', '12,345+ posts'],
  ['eu', '12.345+ argitalpen'],
  ['gl', '12.345+ publicacións']
])('en %s, el «+» porta el plural i el format de la llengua', (language, text) => {
  expect(comptadorDePublicacions(12345, language, true).text).toBe(text);
  expect(comptadorDePublicacions(1, language, true).text).toMatch(/^1\+ /);
  expect(comptadorDePublicacions(12345, language, false).text).toBe(text.replace('+', ''));
});
