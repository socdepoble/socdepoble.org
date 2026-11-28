import React from 'react';
import { cleanup, fireEvent, render, screen, within } from '@testing-library/react';
import { afterEach, beforeEach, expect, test, vi } from 'vitest';

/* v1.2.28 · C3 (pla 261128_0115 §BLOC C2; IDEA-412) · Al peu de la fitxa pública, les pestanyes del PillToggle
   canònic «Publicat · Gent connectada · Entitats · Pobles», que reutilitzen les dos seccions de sempre: l'aparador
   (PublicacionsDeLaFitxa) i les connexions públiques (ConnexionsPubliques, una sola lectura filtrada per tipus).
   Les connexions ja no van dins de l'article. Els mocks són els de PerfilPublicSection.aparador.test.jsx. */
const mocks = vi.hoisted(() => ({
  id: 'forn', navigate: vi.fn(), load: vi.fn(), seo: vi.fn(), toast: vi.fn(), config: {}, caps: null,
  identitat: { memberships: [], actor: null, setActor: vi.fn() }, xat: { senseSessio: false }, mur: null, membres: vi.fn()
}));
vi.mock('../xat/XatContext', () => ({ useXat: () => mocks.xat }));
vi.mock('../mur/MurContext', () => ({ useMur: () => mocks.mur }));
vi.mock('../../app/contexts/CoreContentContext', () => ({
  useCoreContent: () => ({ status: 'ready', refresh: () => {}, pageCopy: {}, towns: [], pages: [], agents: [] })
}));
vi.mock('../../app/contexts/IdentitatContext.jsx', () => ({ useIdentitat: () => mocks.identitat }));
vi.mock('../../app/contexts/RouterContext', () => ({
  useParams: () => ({ agentId: mocks.id }),
  useNavigate: () => mocks.navigate,
  useLocation: () => ({ pathname: `/empresa/${mocks.id}` }),
  useRouter: () => ({ navigate: mocks.navigate, currentPath: `/empresa/${mocks.id}`, basename: '' }),
  Link: ({ to, children, ...rest }) => React.createElement('a', { href: to, ...rest }, children)
}));
vi.mock('../../app/contexts/UIContext', () => ({
  useUIActions: () => ({ t: (_, alternativa) => alternativa, resolveAsset: (v) => v }),
  useUIState: () => ({ externalConfig: mocks.config, locale: 'ca-ES', language: 'ca' })
}));
vi.mock('@/components/universal/NotificationContext.jsx', () => ({ useToast: () => ({ showToast: mocks.toast }) }));
vi.mock('../../hooks/useSEO', () => ({ useSEO: (opcions) => mocks.seo(opcions) }));
vi.mock('../../data/backendPort.js', () => ({
  teCapacitat: (cap) => !mocks.caps || mocks.caps.has(cap), loadPerfilPublic: mocks.load,
  connexionsPubliquesDe: async () => [], membresIEntitatsConnectadesDe: (...args) => mocks.membres(...args)
}));
vi.mock('../../host.js', () => ({ quanLlest: async () => {} }));
import PerfilPublicSection from './PerfilPublicSection.jsx';

const FORN = { tipus: 'entitat', id: 'org-forn', slug: 'forn', nom: 'Forn de la Torre', avatar: '', hero: '', lema: 'Pa de llenya', bio: 'Forn de llenya',
  presentacioHtml: '', poble: 'La Torre de les Maçanes', esIA: false, publicat: true, propietari: false, copyright: '' };
const FILES = [
  { tipus: 'persona', id: 'pepa', nom: 'Pepa Ferrer', rol: 'member' },
  { tipus: 'entitat', id: 'oli', nom: 'Oli de La Torre' },
  { tipus: 'poble', id: 'la-torre-de-les-macanes', nom: 'La Torre de les Maçanes' }
];
const PESTANYES = ['Publicat', 'Gent connectada', 'Entitats', 'Pobles'];

afterEach(cleanup);
beforeEach(() => {
  vi.clearAllMocks();
  mocks.caps = null;
  mocks.load.mockResolvedValue(FORN);
  mocks.membres.mockResolvedValue(FILES);
  mocks.mur = {
    status: 'ready', error: null, refresh: vi.fn(),
    sortedFeedPosts: [{ id: 'p1', type: 'post', title: 'Coca de llanda', author_org_id: 'org-forn', created_at: '2026-10-06T10:00:00Z' }],
    sortedMarketItems: [], sortedEvents: []
  };
});

const peu = () => screen.getByRole('region', { name: 'Publicacions i connexions de Forn de la Torre' });
const visible = (el) => !el.closest('[hidden]');

test('el peu porta el PillToggle Publicat · Gent connectada · Entitats · Pobles, fora de l’article', async () => {
  render(<PerfilPublicSection />);
  expect(await screen.findByRole('heading', { level: 1, name: 'Forn de la Torre' })).toBeTruthy();
  const regio = peu();
  expect(regio.classList.contains('sdp-pagina-peu')).toBe(true);
  expect(regio.closest('article')).toBeNull();
  const pindola = within(regio).getByRole('group', { name: 'Seccions del peu de la fitxa' });
  expect(pindola.classList.contains('sdp-pindola')).toBe(true);
  expect(within(pindola).getAllByRole('button').map((b) => [b.textContent, b.getAttribute('aria-pressed')]))
    .toEqual(PESTANYES.map((nom, i) => [nom, i === 0 ? 'true' : 'false']));
  /* Publicat: l'aparador de sempre, visible; les connexions, muntades i amagades. */
  expect(visible(within(regio).getByText('Coca de llanda'))).toBe(true);
  /* Les connexions ja no van dins de l'article. */
  expect(document.querySelector('article.content-wrapper').textContent).not.toMatch(/Connexions públiques|Pepa Ferrer/);
});

test('cada pestanya de connexions filtra la mateixa lectura pel tipus de fila, sense tornar a demanar', async () => {
  render(<PerfilPublicSection />);
  await screen.findByRole('heading', { level: 1, name: 'Forn de la Torre' });
  const pindola = within(peu()).getByRole('group', { name: 'Seccions del peu de la fitxa' });
  fireEvent.click(within(pindola).getByRole('button', { name: 'Gent connectada' }));
  expect(within(pindola).getByRole('button', { name: 'Gent connectada' }).getAttribute('aria-pressed')).toBe('true');
  expect(visible(within(peu()).getByText('Coca de llanda'))).toBe(false);
  const enllac = await within(peu()).findByRole('link', { name: 'Pepa Ferrer' });
  expect(visible(enllac)).toBe(true);
  expect(enllac.getAttribute('href')).toBe('/gent/pepa');
  expect(within(peu()).getByRole('heading', { level: 3, name: 'Gent connectada' })).toBeTruthy();
  expect(within(peu()).queryByRole('link', { name: 'Oli de La Torre' })).toBeNull();

  fireEvent.click(within(pindola).getByRole('button', { name: 'Entitats' }));
  expect(within(peu()).getByRole('heading', { level: 3, name: 'Entitats connectades' })).toBeTruthy();
  /* v1.2.28 · C2 (VER-9 Onada 2) · ConnexionsPubliques enllaça per rutaDAutoria: mai l'àlies /entitats/. */
  expect(within(peu()).getByRole('link', { name: 'Oli de La Torre' }).getAttribute('href')).toBe('/empresa/oli');
  expect(within(peu()).queryByRole('link', { name: 'Pepa Ferrer' })).toBeNull();

  fireEvent.click(within(pindola).getByRole('button', { name: 'Pobles' }));
  expect(within(peu()).getByRole('heading', { level: 3, name: 'Pobles connectats' })).toBeTruthy();
  expect(within(peu()).getByRole('link', { name: 'La Torre de les Maçanes' }).getAttribute('href')).toBe('/pobles/la-torre-de-les-macanes');

  fireEvent.click(within(pindola).getByRole('button', { name: 'Publicat' }));
  expect(visible(within(peu()).getByText('Coca de llanda'))).toBe(true);
  expect(mocks.membres).toHaveBeenCalledTimes(1);
});

test('sense connexions al node, el peu de sempre: només l’aparador, sense píndola', async () => {
  mocks.caps = new Set(['directori']);
  render(<PerfilPublicSection />);
  await screen.findByRole('heading', { level: 1, name: 'Forn de la Torre' });
  const regio = screen.getByRole('region', { name: 'El que publica Forn de la Torre' });
  expect(within(regio).queryByRole('group', { name: 'Seccions del peu de la fitxa' })).toBeNull();
  expect(within(regio).getByText('Coca de llanda')).toBeTruthy();
  expect(mocks.membres).not.toHaveBeenCalled();
});

test('sense el Mur de l’App, les pestanyes de connexions soles (Gent connectada la primera)', async () => {
  mocks.mur = null;
  render(<PerfilPublicSection />);
  await screen.findByRole('heading', { level: 1, name: 'Forn de la Torre' });
  const pindola = within(peu()).getByRole('group', { name: 'Seccions del peu de la fitxa' });
  expect(within(pindola).getAllByRole('button').map((b) => b.textContent)).toEqual(PESTANYES.slice(1));
  expect(await within(peu()).findByRole('link', { name: 'Pepa Ferrer' })).toBeTruthy();
});

/* Gauntlet v1.2.28 · Quan les connexions callen (SDP-CONN-001: el subjecte no té UUID per al remot; 401/403;
   NO-DISPONIBLE), ConnexionsPubliques no pinta res: el peu ja no hi deixa tres pestanyes que porten a panells buits. */
test('les connexions callen: el peu lleva les seues pestanyes i queda només l’aparador, sense píndola', async () => {
  mocks.membres.mockRejectedValue({ code: 'SDP-CONN-001' });
  render(<PerfilPublicSection />);
  await screen.findByRole('heading', { level: 1, name: 'Forn de la Torre' });
  const regio = await screen.findByRole('region', { name: 'El que publica Forn de la Torre' });
  expect(within(regio).queryByRole('group', { name: 'Seccions del peu de la fitxa' })).toBeNull();
  expect(screen.queryByRole('button', { name: 'Entitats' })).toBeNull();
  expect(within(regio).getByText('Coca de llanda')).toBeTruthy();
  expect(mocks.membres).toHaveBeenCalledTimes(1);
});

test('les connexions callen i la fitxa no té aparador: cap regió del peu', async () => {
  mocks.mur = null;
  mocks.membres.mockRejectedValue({ status: 401, message: 'JWT expired' });
  render(<PerfilPublicSection />);
  await screen.findByRole('heading', { level: 1, name: 'Forn de la Torre' });
  await vi.waitFor(() => expect(document.querySelector('section.sdp-pagina-peu')).toBeNull());
  expect(screen.queryByRole('button', { name: 'Gent connectada' })).toBeNull();
  expect(mocks.membres).toHaveBeenCalledTimes(1);
});
