/**
 * v1.2.28 · IDEA-414 (decisió del Mestre 261128 00:22) · La categoria Sistema queda reservada:
 *  · la pestanya «Sóc de Poble» del /mur és un filtre d'autor amb URL /mur?filtre=socdepoble;
 *  · els enllaços vells (?filtre=sistema, ?filtre=sdp) obrin la mateixa pestanya i la URL es reescriu
 *    amb replace: true (cap 404, cap entrada nova a l'historial);
 *  · cap Card del Mur pinta la píndola «Sistema» (la dada la conserva: ?category= i /categoria/sistema).
 */
import React from 'react';
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, beforeEach, expect, test, vi } from 'vitest';

const mocks = vi.hoisted(() => ({ navigate: vi.fn(), setParams: vi.fn(), core: {}, mur: {}, params: new URLSearchParams() }));
vi.mock('../../app/contexts/RouterContext', () => ({
  useNavigate: () => mocks.navigate,
  useSearchParams: () => [mocks.params, mocks.setParams],
  Link: ({ to, children, ...rest }) => React.createElement('a', { href: to, ...rest }, children)
}));
vi.mock('@/components/universal/NotificationContext.jsx', () => ({ useToast: () => ({ showToast: vi.fn() }) }));
vi.mock('../../app/contexts/UIContext', async original => ({ ...await original(), useUIActions: () => ({ t: (_, alternativa) => alternativa }) }));
vi.mock('../../hooks/useSEO', () => ({ useSEO: () => {} }));
vi.mock('../../app/contexts/CoreContentContext', () => ({ useCoreContent: () => mocks.core }));
vi.mock('./MurContext', () => ({ useMur: () => mocks.mur }));

import MurSection from './MurSection.jsx';
import { PAGE_COPY } from '../text/pageContent.js';
import { SYSTEM_PAGES } from '../../config/systemPages.js';
import { esTargetaDelMur } from './targetesMur.js';

afterEach(cleanup);
beforeEach(() => {
  vi.clearAllMocks();
  mocks.params = new URLSearchParams();
  mocks.mur = { status: 'ready', error: null, sortedFeedPosts: [], sortedMarketItems: [], sortedEvents: [] };
  mocks.core = { status: 'ready', error: null, sortedTowns: [], pageCopy: PAGE_COPY };
});

const pestanya = (nom) => screen.getByRole('button', { name: nom });
const hrefs = (container) => [...container.querySelectorAll('article.sp-card a.sp-card-link-overlay')].map((a) => a.getAttribute('href'));
const pindoles = (container) => [...container.querySelectorAll('article.sp-card .sp-card-labels > li')].map((li) => li.textContent.trim());

test('la pestanya «Sóc de Poble» escriu /mur?filtre=socdepoble', () => {
  render(<MurSection />);
  fireEvent.click(pestanya('Sóc de Poble'));
  expect(mocks.setParams).toHaveBeenCalledWith({ filtre: 'socdepoble' });
  expect(pestanya('Sóc de Poble').getAttribute('aria-pressed')).toBe('true');
});

test.each(['sistema', 'sdp', 'SISTEMA'])('?filtre=%s (enllaç vell) obri la pestanya i es reescriu a socdepoble amb replace: true', (vell) => {
  mocks.params = new URLSearchParams({ filtre: vell });
  const { container } = render(<MurSection />);
  expect(mocks.setParams).toHaveBeenCalledWith({ filtre: 'socdepoble' }, { replace: true });
  expect(pestanya('Sóc de Poble').getAttribute('aria-pressed')).toBe('true');
  const deSistema = SYSTEM_PAGES.filter((p) => esTargetaDelMur(p.key)).map((p) => p.href);
  expect(hrefs(container)).toEqual(expect.arrayContaining(deSistema));
});

test('?filtre=socdepoble és la URL canònica: cap reescriptura, la mateixa pestanya i les mateixes Cards', () => {
  mocks.params = new URLSearchParams({ filtre: 'sistema' });
  const vella = render(<MurSection />);
  const cardsVella = hrefs(vella.container);
  vella.unmount();
  vi.clearAllMocks();
  mocks.params = new URLSearchParams({ filtre: 'socdepoble' });
  const { container } = render(<MurSection />);
  expect(mocks.setParams).not.toHaveBeenCalled();
  expect(pestanya('Sóc de Poble').getAttribute('aria-pressed')).toBe('true');
  expect(hrefs(container)).toEqual(cardsVella);
  expect(cardsVella.length).toBeGreaterThan(0);
});

test('cap Card del Mur pinta la píndola reservada «Sistema», ni a «Mostrar tot» ni a «Sóc de Poble»', () => {
  for (const filtre of [null, 'socdepoble']) {
    mocks.params = filtre ? new URLSearchParams({ filtre }) : new URLSearchParams();
    const { container, unmount } = render(<MurSection />);
    const totes = pindoles(container);
    expect(totes.length).toBeGreaterThan(0);
    expect(totes).not.toContain('Sistema');
    expect(container.querySelector('article.sp-card a[href="/categoria/sistema"]')).toBeNull();
    unmount();
  }
});

test('?category=Sistema continua filtrant per la dada (la categoria és reservada, no destruïda)', () => {
  mocks.params = new URLSearchParams({ category: 'Sistema' });
  const { container } = render(<MurSection />);
  expect(hrefs(container).length).toBeGreaterThan(0);
  expect(pindoles(container)).not.toContain('Sistema');
});
