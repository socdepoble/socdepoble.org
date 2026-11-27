import React from 'react';
import { cleanup, render, screen } from '@testing-library/react';
import { afterEach, beforeEach, expect, test, vi } from 'vitest';
import { dataHoraDeBarra } from '../../components/universal/editorial.js';

const estat = vi.hoisted(() => ({ mur: {}, core: {}, barra: null }));
vi.mock('../../app/contexts/RouterContext', () => ({
  useNavigate: () => vi.fn(),
  useSearchParams: () => [new URLSearchParams(), vi.fn()],
  Link: ({ to, children, ...rest }) => React.createElement('a', { href: to, ...rest }, children)
}));
vi.mock('../../app/contexts/UIContext', async (original) => ({ ...await original(), useUIActions: () => ({ t: (_, fallback) => fallback, language: 'ca' }) }));
vi.mock('../../app/contexts/CoreContentContext', () => ({ useCoreContent: () => estat.core }));
vi.mock('./MurContext', () => ({ useMur: () => estat.mur }));
vi.mock('../../hooks/useSEO', () => ({ useSEO: () => {} }));
vi.mock('../../components/universal/ContentProvider', () => ({ ContentProvider: ({ children }) => children }));
vi.mock('../../components/universal/UniversalPage', () => ({ UniversalPage: ({ children, ...props }) => {
  estat.barra = props;
  return <div data-testid="mur-barra" data-hora={props.time || ''} data-dia={props.date || ''}>{children}</div>;
} }));
vi.mock('../../components/universal/workspace/ProjeccionsEnSuperficie.jsx', () => ({ default: () => null }));
vi.mock('./TargetaDelMur.jsx', () => ({ TargetaDelMur: () => null }));
vi.mock('./CalendariDelMur.jsx', () => ({ CalendariDelMur: () => null }));
vi.mock('./AlertaMunicipal.jsx', () => ({ RegioAlertesVigents: () => null }));
import MurSection from './MurSection.jsx';

afterEach(cleanup);
beforeEach(() => {
  estat.core = { pageCopy: {}, status: 'ready', towns: [] };
  estat.mur = { status: 'ready', sortedFeedPosts: [], sortedMarketItems: [], sortedEvents: [] };
  estat.barra = null;
});

test('IDEA-395 · /mur passa a la barra l’última publicació real, no la celebració futura', () => {
  const ultima = '2026-11-27T18:45:00+01:00';
  estat.mur.sortedFeedPosts = [{ id: 'ultima', title: 'Última publicació', type: 'post', created_at: ultima, visibility: 'public' }];
  estat.mur.sortedEvents = [{ id: 'futur', title: 'Acte de primavera', type: 'event', date: '2027-03-20', time: '20:00', created_at: '2026-11-01T10:00:00+01:00', visibility: 'public' }];
  render(<MurSection />);
  const esperada = dataHoraDeBarra({ creat: ultima });
  expect(estat.barra).toMatchObject(esperada);
  expect(screen.getByTestId('mur-barra').dataset.hora).toBe(esperada.time);
  expect(screen.getByTestId('mur-barra').dataset.dia).toBe(esperada.date);
});

test('IDEA-395 · un Mur sense dates no inventa dia ni hora', () => {
  render(<MurSection />);
  expect(estat.barra).toMatchObject({ time: '', date: '', dateTime: '' });
});
