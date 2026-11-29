import fs from 'node:fs';
import path from 'node:path';
import React from 'react';
import { cleanup, fireEvent, render, screen, within } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, test, vi } from 'vitest';

const cssDiferitConnectar = fs.readFileSync(
  path.resolve(import.meta.dirname, '../../css/diferit-connectar.css'),
  'utf8'
);

const m = vi.hoisted(() => ({
  navigate: vi.fn(),
  toast: vi.fn(),
  crea: vi.fn(),
  canCreate: true,
  user: { id: 'U' },
  params: new URLSearchParams(),
  config: {},
  t: (_, alternativa) => alternativa,
  identitat: { actor: { tipus: 'persona', id: 'U', nom: 'Pepa Soler' }, identitats: [{ tipus: 'persona', id: 'U', nom: 'Pepa Soler' }] },
  xat: { chatThreads: [], cercaMembres: vi.fn(), creaFil: vi.fn(), sendChatMessage: vi.fn() },
  mur: { status: 'ready', feedPosts: [], events: [], marketItems: [] },
  core: { status: 'ready', towns: [] },
  media: { status: 'ready', mediaItems: [] },
}));

vi.mock('../../app/contexts/RouterContext', () => ({
  useNavigate: () => m.navigate,
  useSearchParams: () => [m.params],
  Link: ({ to, children, ...rest }) => React.createElement('a', { href: to, ...rest }, children),
}));
vi.mock('@/components/universal/NotificationContext.jsx', () => ({ useToast: () => ({ showToast: m.toast }) }));
vi.mock('../../app/contexts/UIContext', () => ({ useUIActions: () => ({ t: m.t }), useUIActionsOpcional: () => ({ t: m.t }) }));
vi.mock('../../app/contexts/SessionContext', () => ({ useSession: () => ({ currentUser: m.user }) }));
vi.mock('../../app/contexts/IdentitatContext.jsx', () => ({ useIdentitat: () => m.identitat }));
vi.mock('../xat/XatContext.jsx', () => ({ useXat: () => m.xat }));
vi.mock('../mur/MurContext', () => ({ useMur: () => m.mur }));
vi.mock('../../app/contexts/CoreContentContext', () => ({ useCoreContent: () => m.core }));
vi.mock('../multimedia/MultimediaContext', () => ({ useMultimedia: () => m.media }));
vi.mock('../notes/NotesDataContext', () => ({
  useNotesData: () => ({
    noteFolders: [], notes: [], scopeKey: 's1', creaNota: m.crea, updateNote: vi.fn(),
    canCreate: m.canCreate, config: m.config, status: 'ready', error: null, refresh: vi.fn(),
  }),
}));

import ConnectarSection from './ConnectarSection.jsx';
import { ENTITATS_SEED } from '../../data/identitatsSeed.js';
import { encapcalamentDeTargeta } from '../../components/universal/editorial.js';
import { filtraMembresDelPadro } from '../../data/filtrePadro.js';
import { ETIQUETES_RETIRADES, NOMS_ETIQUETES_CANONIQUES_49 } from '../../data/taxonomia/vocabulariCanonic.js';

afterEach(cleanup);
beforeEach(() => {
  vi.clearAllMocks();
  m.user = { id: 'U' };
  m.config = {};
  m.t = (_, alternativa) => alternativa;
  m.params = new URLSearchParams('item_id=post-rentonar-1&title=Replantaci%C3%B3&sectionId=mur&objecte=publicacio&ruta=%2Fmur%2Fpost-rentonar-1');
  m.mur = {
    status: 'ready',
    feedPosts: [{
      id: 'post-rentonar-1',
      title: 'Replantació a la Serra',
      author_name: 'El Rentonar',
      author_entity_id: 'rentonar',
      town_name: 'La Torre de les Maçanes',
    }],
    events: [],
    marketItems: [],
  };
  m.xat.cercaMembres.mockResolvedValue([]);
});

describe('Lot 1 (v1.2.29) · IDEA-455 + IDEA-423 · Reforma de /connectar i purga de padró', () => {
  test('El Rentonar té assignat el seu logotip real i la mini-card rep avatarUrl real i text-align: start', () => {
    const rentonar = ENTITATS_SEED.find((e) => e.id === 'rentonar');
    expect(rentonar?.logo_url).toBe('/assets/uploads/grup/el-rentonar/avatars/logo-rentonar-socdepoble-1600-c.webp');
    expect(cssDiferitConnectar).toMatch(/\.sdp-connectar__previsualitzacio\s+\.sp-card\s*\{[^}]*text-align:\s*start;/s);

    const { container } = render(<ConnectarSection />);
    const imgAvatar = container.querySelector('.sdp-connectar__previsualitzacio .sp-card img[src*="logo-rentonar-socdepoble-1600-c.webp"]');
    expect(imgAvatar).toBeTruthy();
  });

  test('el primer bloc davall de .sdp-connectar__objecte i abans de les notes és «💬 Connectar al xat d’esta publicació»', () => {
    const { container } = render(<ConnectarSection />);
    const objecte = container.querySelector('.sdp-connectar__objecte');
    const xatBloc = screen.getByRole('group', { name: 'Conversa de la publicació' });
    const notes = container.querySelector('details.sdp-connectar__notes');
    expect(objecte && xatBloc && notes).toBeTruthy();
    expect(objecte.compareDocumentPosition(xatBloc) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
    expect(xatBloc.compareDocumentPosition(notes) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();

    const botoXat = within(xatBloc).getByRole('button', { name: '💬 Connectar al xat d’esta publicació' });
    expect(botoXat.classList.contains('sdp-boto--secundari')).toBe(true);
    fireEvent.click(botoXat);
    expect(m.navigate).toHaveBeenCalledWith(expect.stringMatching(/^\/xat\?sobre=publicacio:post-rentonar-1/));
  });

  test('el model «Guardar per llegir» no promet editar la publicació d’una altra persona', () => {
    const { container } = render(<ConnectarSection />);
    expect(screen.getByText('Guardar per llegir a les teues notes')).toBeTruthy();
    expect(screen.getByText(/Es guarda en format lector a les teues notes/)).toBeTruthy();
    expect(container.textContent).not.toMatch(/podràs editar com una nota teua/i);
  });

  test('extirpació al client de «Veí/na» i d’«Ajuntament de la Torre» al padró, a editorial i al vocabulari', async () => {
    expect(ETIQUETES_RETIRADES).toContain('Ajuntament de La Torre');
    expect(NOMS_ETIQUETES_CANONIQUES_49).not.toContain('Ajuntament de La Torre');
    expect(encapcalamentDeTargeta({ author_name: 'Veí/na' }).author).toBe('Autoria no indicada');
    expect(filtraMembresDelPadro([
      { usuari_id: '1', nom: 'Veí/na', tipus: 'persona' },
      { usuari_id: '2', nom: '   ', tipus: 'persona' },
      { usuari_id: '3', nom: 'Ajuntament de la Torre de les Maçanes', tipus: 'entitat' },
      { usuari_id: '4', nom: 'Rosa Pla', tipus: 'persona' },
    ]).map((x) => x.nom)).toEqual(['Rosa Pla']);

    m.xat.cercaMembres.mockResolvedValue([
      { usuari_id: 'u-veina', nom: 'Veí/na', tipus: 'persona' },
      { usuari_id: 'u-aj', nom: 'Ajuntament de la Torre de les Maçanes', tipus: 'entitat' },
      { usuari_id: 'u-rosa', nom: 'Rosa Pla', tipus: 'persona' },
    ]);
    render(<ConnectarSection />);
    fireEvent.click(screen.getByRole('radio', { name: 'Persones concretes' }));
    expect(await screen.findByRole('button', { name: 'Rosa Pla' })).toBeTruthy();
    expect(screen.queryByRole('button', { name: /Veí\/na/i })).toBeNull();
    expect(screen.queryByRole('button', { name: /Ajuntament de la Torre/i })).toBeNull();
  });
});
