/**
 * Gauntlet nucli cl27 (troballa 15) · De /vehicle a /treball el router
 * reutilitza la mateixa instància de SeccioVertical (un sol tipus lazy, sense
 * key): la llista ja canviava, però l'H1, el subtítol i l'entradeta es
 * quedaven en els de la secció d'abans (ContentProvider congelat). Ací, el
 * mateix: un rerender amb un altre `ambit` i, després, una altra llengua
 * (t nou, com setLanguage o el diccionari que arriba tard). Mocs com els de
 * SeccioVertical.test.jsx.
 */
import React from 'react';
import { cleanup, render } from '@testing-library/react';
import { afterEach, beforeEach, expect, test, vi } from 'vitest';

const estat = vi.hoisted(() => ({ navigate: vi.fn(), mur: null, t: (_, alternativa) => alternativa }));
vi.mock('../../app/contexts/RouterContext', () => ({
  useNavigate: () => estat.navigate,
  useSearchParams: () => [new URLSearchParams(), vi.fn()],
  Link: ({ to, children, ...rest }) => React.createElement('a', { href: to, ...rest }, children)
}));
vi.mock('../../components/universal/NotificationContext.jsx', () => ({ useToast: () => ({ showToast: vi.fn() }) }));
vi.mock('../../app/contexts/UIContext', () => ({
  useUIActions: () => ({ t: estat.t }),
  useUIState: () => ({ externalConfig: {} })
}));
vi.mock('../../hooks/useSEO', () => ({ useSEO: () => {} }));
vi.mock('../mur/MurContext', () => ({ useMur: () => estat.mur }));

import SeccioVertical, { TEXTOS_VERTICALS } from './SeccioVertical.jsx';

const CREAT = '2026-11-02T10:00:00.000Z';
const fitxa = (ambit, id, dades) => ({ id, type: ambit, title: `Fitxa ${id}`, ambit, estat: 'disponible', created_at: CREAT, dades });
const FITXES = [
  fitxa('vehicle', 'v1', { modalitat: 'oferisc_places', lloc_eixida: 'La Torre', lloc_arribada: 'Alcoi', data_eixida: '2026-11-15', places: 3 }),
  fitxa('treball', 't1', { modalitat: 'oferta_feina', ofici: 'Forn' })
];
const mur = () => ({
  status: 'ready', error: null, refresh: vi.fn(), sortedFeedPosts: FITXES,
  carregaMes: vi.fn(async () => true), hiHaMes: () => false, carregantMes: () => false, errorMes: () => null
});
const h1 = () => document.querySelector('header.page-title h1')?.textContent;
const h2 = () => document.querySelector('.page-intro h2')?.textContent;
const entradeta = () => document.querySelector('.page-intro p.lead')?.textContent;
const enllacos = () => [...document.querySelectorAll('.sdp-card-grid article.sp-card a.sp-card-link-overlay')].map((a) => a.getAttribute('href'));
const reserva = (ambit, camp) => TEXTOS_VERTICALS[ambit][camp][1];

beforeEach(() => { estat.mur = mur(); estat.t = (_, alternativa) => alternativa; });
afterEach(cleanup);

test('de /vehicle a /treball amb la mateixa instància: l’H1, el subtítol i l’entradeta són els de Treball', () => {
  const { rerender } = render(<SeccioVertical ambit="vehicle" />);
  expect(h1()).toBe(reserva('vehicle', 'kicker'));
  rerender(<SeccioVertical ambit="treball" />);
  expect(enllacos()).toEqual(['/treball/t1']);
  expect(h1()).toBe(reserva('treball', 'kicker'));
  expect(h2()).toBe(reserva('treball', 'title'));
  expect(entradeta()).toBe(reserva('treball', 'subtitle'));
});

test('una llengua nova sense remuntar: la capçalera passa a la llengua nova', () => {
  const { rerender } = render(<SeccioVertical ambit="treball" />);
  expect(h1()).toBe(reserva('treball', 'kicker'));
  estat.t = (clau, alternativa) => (clau === TEXTOS_VERTICALS.treball.kicker[0] ? 'Trabajo' : alternativa);
  rerender(<SeccioVertical ambit="treball" />);
  expect(h1()).toBe('Trabajo');
});
