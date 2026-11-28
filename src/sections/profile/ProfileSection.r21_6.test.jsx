/* R21.6 → v1.2.28 · C3 · El filtre de tipus del directori viu a la URL (?tipus=), conserva la resta de la consulta,
   sobreviu a una nova càrrega i torna arrere amb l'historial. Les dades són les del port (Model B); un filtre
   desconegut no fa desaparéixer el directori ni hi activa cap IA (IDEA-403: la IAIA no és al directori).
   v1.2.28 · C4 · IDEA-404 · El filtre és el PillToggle de Pobles · Gent · Grups · Empreses · Entitats: tornar a prémer
   la píndola premuda torna a «tots» (ja no hi ha botó «Tots»). */
import { cleanup, fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { afterEach, expect, test, vi } from 'vitest';
import { MemoryRouter, useLocation, useNavigate } from '../../app/contexts/RouterContext';
vi.mock('../../hooks/useSEO', () => ({ useSEO: () => {} }));
vi.mock('../../app/contexts/UIContext', () => ({
  useUIActions: () => ({ t: (_key, reserve) => reserve, language: 'ca' }),
  useUIState: () => ({ language: 'ca' })
}));
vi.mock('../../components/universal/NotificationContext.jsx', () => ({ useToast: () => ({ showToast: vi.fn() }) }));
vi.mock('../../data/backendPort.js', async (original) => ({
  ...(await original()),
  teCapacitat: (cap) => cap === 'directoriEntitats' || cap === 'perfilsPublics',
  listPublicOrganizations: async () => [
    { id: 'socdepoble', slug: 'socdepoble', name: 'Sóc de Poble', kind: 'company', town_name: 'La Torre de les Maçanes', created_at: '2026-09-08T00:00:00Z' },
    { id: 'rentonar', slug: 'rentonar', name: 'Rentonar', kind: 'group', town_name: 'La Torre de les Maçanes', created_at: '2026-09-08T00:00:00Z' }
  ],
  /* La pàgina del contracte CX-2 (perfilsPublics.js): la IAIA no hi pot arribar mai (DIRECTORI_INVALID). */
  listPublicProfiles: async () => ({ elements: [{ tipus: 'persona', id: 'c7cc745b-2c54-4739-b9c1-add751aac3c4', usuari: 'javillinares',
    nom: 'Javi Llinares', avatar: '', poble: 'La Torre de les Maçanes', lema: '', bio: '', emoticona: '', creat: '2026-09-08T00:00:00Z',
    publicat: true, esIA: false }], complete: true, nextCursor: null })
}));
import ProfileSection from './ProfileSection.jsx';
afterEach(cleanup);
function Position() {
  const { pathname, search } = useLocation(); const navigate = useNavigate();
  return <><output data-testid="route">{pathname}{search ? `?${search}` : ''}</output><button onClick={() => navigate(-1)}>Arrere</button></>;
}
async function mount(route) {
  const vista = render(<MemoryRouter rutaInicial={route}><ProfileSection /><Position /></MemoryRouter>);
  await waitFor(() => expect(document.querySelectorAll('.sdp-card-grid > .sp-card').length).toBeGreaterThan(0));
  return vista;
}
const pindoles = () => within(screen.getByRole('navigation', { name: 'Directori de pobles i gent' })).getByRole('group');
test('el filtre de Gent viu a la URL, conserva la resta i sobreviu a una nova càrrega', async () => {
  const view = await mount('/perfil?referencia=publica');
  fireEvent.click(within(pindoles()).getByRole('button', { name: 'Gent' }));
  const selected = screen.getByTestId('route').textContent;
  expect(selected).toBe('/perfil?referencia=publica&tipus=persona');
  expect(document.querySelectorAll('.sdp-card-grid > .sp-card')).toHaveLength(1);
  view.unmount();
  await mount(selected);
  expect(within(pindoles()).getByRole('button', { name: 'Gent' }).getAttribute('aria-pressed')).toBe('true');
  expect(document.querySelectorAll('.sdp-card-grid > .sp-card')).toHaveLength(1);
  fireEvent.click(within(pindoles()).getByRole('button', { name: 'Gent' }));
  expect(screen.getByTestId('route').textContent).toBe('/perfil?referencia=publica');
  fireEvent.click(screen.getByRole('button', { name: 'Arrere' }));
  expect(screen.getByTestId('route').textContent).toBe(selected);
});
test('un filtre desconegut no fa desaparéixer el directori ni hi activa cap IA (IDEA-403)', async () => {
  await mount('/perfil?tipus=invalid');
  expect(document.querySelectorAll('.sdp-card-grid > .sp-card')).toHaveLength(3);
  expect(screen.getByRole('heading', { name: 'Javi Llinares' })).toBeTruthy();
  /* Gauntlet C4 · Pobles és l'enllaç a /pobles (sense aria-pressed); les quatre del filtre, cap premuda. */
  expect(within(pindoles()).getAllByRole('button').map((b) => [b.textContent, b.getAttribute('aria-pressed')]))
    .toEqual([['Gent', 'false'], ['Grups', 'false'], ['Empreses', 'false'], ['Entitats', 'false']]);
  expect(within(pindoles()).getByRole('link', { name: 'Pobles' }).getAttribute('href')).toBe('/pobles');
  expect(screen.queryByRole('heading', { name: 'IAIA MarIA' })).toBeNull();
});
