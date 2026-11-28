/**
 * Onada 8 + R21.5 (PS-07) → v1.2.28 · C3 · Les targetes d'entitat amb xat propi: al directori viu (ProfileSection,
 * dades del port), la d'una entitat porta el botó secundari «Anar al xat» (mai primari blau repetit en graella),
 * cap al xat comú de la seua pàgina, i el seu tipus real (kind) com a subtítol. Una persona no porta botó ni
 * etiquetes (Dignitat Humana), i la IAIA queda fora del directori de Gent i Entitats (IDEA-403).
 */
import React from 'react';
import { cleanup, render, waitFor, within } from '@testing-library/react';
import { afterEach, expect, test, vi } from 'vitest';

vi.mock('../../app/contexts/RouterContext', () => ({
  useNavigate: () => vi.fn(),
  useSearchParams: () => React.useState(() => new URLSearchParams()),
  Link: ({ to, children, ...rest }) => React.createElement('a', { href: to, ...rest }, children)
}));
vi.mock('@/components/universal/NotificationContext.jsx', () => ({ useToast: () => ({ showToast: vi.fn() }) }));
vi.mock('../../hooks/useSEO', () => ({ useSEO: () => {} }));
vi.mock('../../app/contexts/UIContext', () => ({ useUIActions: () => ({ t: (_clau, reserva) => reserva }), useUIState: () => ({}) }));
vi.mock('../../data/backendPort.js', async (original) => ({
  ...(await original()),
  teCapacitat: () => true,
  listPublicOrganizations: async () => [{ id: 'forn', name: 'Forn de la Plaça', kind: 'company', town_name: 'Benilloba' }],
  /* La pàgina del contracte CX-2 (perfilsPublics.js): mai la IAIA. */
  listPublicProfiles: async () => ({ elements: [{ tipus: 'persona', id: '5d0f1c2e-1111-4a4a-8b8b-000000000002', usuari: 'pepa',
    nom: 'Pepa', avatar: '', poble: 'Benilloba', lema: '', bio: '', emoticona: '', creat: null, publicat: true, esIA: false }],
  complete: true, nextCursor: null })
}));

import ProfileSection from './ProfileSection.jsx';
import { objecteDePerfil, rutaXatDePagina } from '../../config/navigation.js';

afterEach(cleanup);
const targeta = (arrel, nom) => [...arrel.querySelectorAll('article.sp-card')].find((a) => a.querySelector('.sp-card-title')?.textContent === nom);
const munta = async () => {
  const vista = render(<ProfileSection />);
  await waitFor(() => expect(targeta(vista.container, 'Pepa')).toBeTruthy());
  return vista;
};

test('l’entitat porta «Anar al xat» en varietat secundària (PS-07) cap al seu xat comú, i el seu tipus real', async () => {
  const { container } = await munta();
  const forn = targeta(container, 'Forn de la Plaça');
  /* Gemini R32.11 lot_00 · El nom accessible és únic per targeta, «Anar al xat {nom}» (WCAG 2.4.4), i comença pel verb visible (WCAG 2.5.3). */
  const boto = within(forn).getByRole('link', { name: 'Anar al xat Forn de la Plaça' });
  expect(boto.textContent.startsWith('Anar al xat')).toBe(true);
  expect(boto.getAttribute('href')).toBe(rutaXatDePagina(objecteDePerfil({ tipus: 'entitat', id: 'forn', nom: 'Forn de la Plaça' })));
  expect(boto.getAttribute('href')).toMatch(/^\/xat\?sobre=entitat:forn&/);
  expect(boto.closest('.sp-card-accio')).not.toBeNull();
  expect(boto.classList.contains('sdp-boto--secundari')).toBe(true);
  expect(boto.classList.contains('sdp-boto--primari')).toBe(false);
  expect(forn.querySelector('.sp-card-subtitle').textContent).toBe('Empresa');
});

test('una persona no porta botó ni categories (Dignitat Humana), i la IAIA no ix al directori de Gent i Entitats', async () => {
  const { container } = await munta();
  const pepa = targeta(container, 'Pepa');
  expect(within(pepa).queryByRole('link', { name: /^Anar al xat/ })).toBeNull();
  expect(pepa.querySelector('.sp-card-accio')).toBeNull();
  expect(pepa.querySelector('.sp-card-labels')).toBeNull();
  expect(targeta(container, 'IAIA MarIA')).toBeUndefined();
});
