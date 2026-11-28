/**
 * T43 (ordre del Mestre, 260928) · Tots els «Connectar» porten el descriptor
 * de l'objecte: pobles, agenda i avisos del sistema del Mur (D9) i el
 * directori de persones, entitats i IA. Abans queien al Connectar genèric,
 * que només enviava el títol (item_id=<nom>) i perdia id, secció i ruta.
 */
import React from 'react';
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, beforeEach, expect, test, vi } from 'vitest';

const mocks = vi.hoisted(() => ({
  navigate: vi.fn(), t: (_, alternativa) => alternativa, core: {}, mur: {}
}));
vi.mock('../../app/contexts/RouterContext', () => ({
  useNavigate: () => mocks.navigate,
  useSearchParams: () => [new URLSearchParams()],
  Link: ({ to, children, ...rest }) => React.createElement('a', { href: to, ...rest }, children)
}));
vi.mock('@/components/universal/NotificationContext.jsx', () => ({ useToast: () => ({ showToast: vi.fn() }) }));
vi.mock('../../app/contexts/UIContext', async original => ({ ...await original(), useUIActions: () => ({ t: mocks.t }) }));
vi.mock('../../hooks/useSEO', () => ({ useSEO: () => {} }));
vi.mock('../../app/contexts/CoreContentContext', () => ({ useCoreContent: () => mocks.core }));
vi.mock('../mur/MurContext', () => ({ useMur: () => mocks.mur }));
/* v1.2.28 · C3 · El directori (/perfil) llig el port neutral, no el catàleg de CoreContentContext. */
vi.mock('../../data/backendPort.js', async (original) => ({
  ...(await original()),
  teCapacitat: (cap) => cap === 'directoriEntitats' || cap === 'perfilsPublics',
  listPublicOrganizations: async () => [{ id: 'socdepoble', slug: 'socdepoble', name: 'Sóc de Poble', kind: 'company' }],
  /* La pàgina del contracte CX-2 (perfilsPublics.js): mai la IAIA. */
  listPublicProfiles: async () => ({ elements: [{ tipus: 'persona', id: 'c7cc745b-2c54-4739-b9c1-add751aac3c4', usuari: 'javillinares',
    nom: 'Javi', avatar: '', poble: '', lema: '', bio: '', emoticona: '', creat: null, publicat: true, esIA: false },
  { tipus: 'persona', id: '5d0f1c2e-1111-4a4a-8b8b-000000000002', usuari: 'pepa',
    nom: 'Pepa', avatar: '', poble: '', lema: '', bio: '', emoticona: '', creat: null, publicat: true, esIA: false }],
  complete: true, nextCursor: null })
}));
import PoblesSection from '../pobles/PoblesSection.jsx';
import MurSection from '../mur/MurSection.jsx';
import ProfileSection from '../profile/ProfileSection.jsx';
import { SYSTEM_PAGES } from '../../config/systemPages.js';

const parametres = (crida) => {
  const url = new URL(crida, 'http://localhost');
  expect(url.pathname).toBe('/connectar');
  return Object.fromEntries(url.searchParams);
};
const connecta = (nom) => {
  fireEvent.click(screen.getByRole('button', { name: `Connectar amb ${nom}` }));
  return parametres(mocks.navigate.mock.calls.at(-1)[0]);
};

afterEach(cleanup);
beforeEach(() => {
  vi.clearAllMocks();
  mocks.core = {
    status: 'ready', error: null,
    sortedTowns: [{ id: 'sella', title: 'Sella', comarca: 'Marina Baixa', content: 'Poble de muntanya.' }],
    pageCopy: Object.fromEntries(SYSTEM_PAGES.map((pagina) => [pagina.key, { title: `Pàgina ${pagina.key}` }]))
  };
  mocks.mur = {
    status: 'ready', error: null, sortedFeedPosts: [], sortedMarketItems: [],
    sortedEvents: [{ id: 'aplec', type: 'event', title: 'Aplec de la Torre', date: '2026-10-04T10:00:00.000Z' }]
  };
});

test('un poble es connecta com a poble, amb id i ruta', () => {
  render(<PoblesSection />);
  expect(connecta('Sella')).toEqual({ item_id: 'sella', title: 'Sella', sectionId: 'pobles', objecte: 'poble', ruta: '/pobles/sella' });
});

test('Mur: l’agenda es connecta com a esdeveniment i un avís del sistema com a pàgina amb la seua ruta (D9)', () => {
  render(<MurSection />);
  expect(connecta('Aplec de la Torre')).toEqual({
    item_id: 'aplec', title: 'Aplec de la Torre', sectionId: 'events', objecte: 'esdeveniment', ruta: '/events/aplec'
  });
  expect(connecta('Pàgina projecte')).toEqual({ item_id: 'projecte', title: 'Pàgina projecte', objecte: 'pagina', ruta: '/projecte' });
});

/* v1.2.28 · C3 (IDEA-403) · La IAIA ja no és al directori de Gent i Entitats (té /iaia i el Xat). */
test('directori: persona i entitat amb el seu tipus i la ruta del perfil públic; la IAIA no hi és', async () => {
  render(<ProfileSection />);
  await screen.findByRole('button', { name: 'Connectar amb Pepa' });
  expect(connecta('Pepa')).toEqual({ item_id: '5d0f1c2e-1111-4a4a-8b8b-000000000002', title: 'Pepa', sectionId: 'perfil', objecte: 'persona',
    ruta: '/gent/5d0f1c2e-1111-4a4a-8b8b-000000000002' });
  /* v1.2.28 · VER-9 (Onada 2) · La ruta del descriptor és la pública (rutaPublicaDePerfil): la persona pilot, amb
     l'UUID declarat, porta a /javillinares, i Sóc de Poble a /socdepoble. */
  expect(connecta('Javi')).toEqual({ item_id: 'c7cc745b-2c54-4739-b9c1-add751aac3c4', title: 'Javi', sectionId: 'perfil', objecte: 'persona',
    ruta: '/javillinares' });
  // Poliment T43 · el mateix camí que la fitxa pública: una entitat porta organitzacio=ID.
  expect(connecta('Sóc de Poble')).toMatchObject({ objecte: 'entitat', ruta: '/socdepoble', organitzacio: 'socdepoble' });
  expect(screen.queryByRole('button', { name: 'Connectar amb IAIA MarIA' })).toBeNull();
});
