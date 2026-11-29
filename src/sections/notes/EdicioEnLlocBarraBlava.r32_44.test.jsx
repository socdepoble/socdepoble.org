/**
 * EdicioEnLlocBarraBlava.r32_44.test.jsx — R32.44 · Lot 03 (IDEA-324b)
 *
 * Verifica:
 *   1. Llei del Píxel a BarraBlava: quan editarVisible és false, el DOM és 100 %
 *      idèntic (3 fills directes sense .bar-blue-right); quan és true, apareix el
 *      botó d'icona «Editar» al costat esquerre de CONNECTAR amb diana tàctil.
 *   2. Permís intel·ligent i canvi automàtic d'identitat (useEdicioEnLloc + TextSection / ItemDetailSection):
 *      - Visitant Foraster o usuari sense pertinença: cap botó d'edició.
 *      - Usuari loguejat (Javi) navegant com a persona sobre /page/descarregues:
 *        veu «Editar», commuta automàticament a l'entitat «Sóc de Poble» (setActor),
 *        mostra toast «Editant com a Sóc de Poble» i navega a
 *        /notes?carpeta=f-sistema&nota=publicacio%3Asistema%3Adescarregues&plegades=1&retorn=%2Fpage%2Fdescarregues.
 *      - Membre amb permís a «El Rentonar» sobre un post de Rentonar: commuta a «rentonar».
 *   3. 2 columnes plegades en rail (?plegades=1) a UniversalWorkspace / NotesSection
 *      desplegables amb 1 clic, i retorn automàtic a `retorn` en publicar/actualitzar.
 */
import React, { useContext } from 'react';
import { act, cleanup, fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, test, vi } from 'vitest';
import { BarraBlava } from '../../components/universal/barres/BarraBlava.jsx';

const estatProva = vi.hoisted(() => ({
  currentUser: null,
  esSuperadmin: false,
  actor: null,
  actorType: 'persona',
  actorId: null,
  memberships: [],
  setActor: vi.fn(() => true),
  toast: vi.fn(),
  navigate: vi.fn(),
  pathname: '/page/descarregues',
  search: '',
  paramsNotes: new URLSearchParams(),
  editorCtx: null,
  editorNota: null
}));

vi.mock('./NotesEditor.jsx', async () => {
  const { NotesContext: Context } = await import('./objectesDeContext.js');
  return {
    default: function DobleNotesEditor({ activeNote }) {
      const ctx = useContext(Context);
      estatProva.editorCtx = ctx;
      estatProva.editorNota = activeNote;
      return React.createElement(
        'div',
        { 'data-testid': 'doble-editor' },
        React.createElement('span', { 'data-testid': 'titol-nota' }, activeNote?.title || ''),
        React.createElement(
          'button',
          {
            type: 'button',
            onClick: () => ctx.publishNote(activeNote)
          },
          'Actualitzar al Mur'
        )
      );
    }
  };
});

vi.mock('../../app/contexts/RouterContext', () => ({
  useRouter: () => ({
    memoria: true,
    currentPath: estatProva.pathname,
    searchParams: estatProva.paramsNotes,
    navigate: estatProva.navigate,
    basename: ''
  }),
  useParams: () => ({ sectionId: 'mur', itemId: 'post-rentonar' }),
  useNavigate: () => estatProva.navigate,
  useLocation: () => ({
    pathname: estatProva.pathname,
    search: estatProva.search,
    hash: '',
    state: null
  }),
  useSearchParams: () => [estatProva.paramsNotes, (nous) => {
    estatProva.paramsNotes = nous instanceof URLSearchParams ? nous : new URLSearchParams(nous);
  }],
  Link: ({ to, children, ...rest }) => React.createElement('a', { href: to, ...rest }, children),
  Navigate: () => null
}));

vi.mock('../../app/contexts/SessionContext', () => ({
  ESTAT: Object.freeze({ COMPROVANT: 'comprovant', DINS: 'dins', FORA: 'fora' }),
  useSession: () => ({
    currentUser: estatProva.currentUser,
    estat: estatProva.currentUser ? 'dins' : 'fora',
    rol: null,
    esSuperadmin: estatProva.esSuperadmin,
    config: { dataMode: 'seed' }
  }),
  useSessioOpcional: () => ({
    currentUser: estatProva.currentUser,
    estat: estatProva.currentUser ? 'dins' : 'fora',
    rol: null,
    esSuperadmin: estatProva.esSuperadmin,
    config: { dataMode: 'seed' }
  })
}));

vi.mock('../../app/contexts/SessionContext.jsx', () => ({
  useSession: () => ({
    currentUser: estatProva.currentUser,
    estat: estatProva.currentUser ? 'dins' : 'fora',
    rol: null,
    esSuperadmin: estatProva.esSuperadmin,
    config: { dataMode: 'seed' }
  }),
  useSessioOpcional: () => ({
    currentUser: estatProva.currentUser,
    estat: estatProva.currentUser ? 'dins' : 'fora',
    rol: null,
    esSuperadmin: estatProva.esSuperadmin,
    config: { dataMode: 'seed' }
  })
}));

vi.mock('../../app/contexts/IdentitatContext', () => ({
  potSignarPer: (m) => Boolean(m && ['owner', 'admin', 'editor'].includes(m.role)),
  useIdentitat: () => ({
    actor: estatProva.actor,
    actorType: estatProva.actorType,
    actorId: estatProva.actorId,
    memberships: estatProva.memberships,
    setActor: estatProva.setActor
  }),
  useIdentitatOpcional: () => ({
    actor: estatProva.actor,
    actorType: estatProva.actorType,
    actorId: estatProva.actorId,
    memberships: estatProva.memberships,
    setActor: estatProva.setActor
  })
}));

vi.mock('../../app/contexts/IdentitatContext.jsx', () => ({
  potSignarPer: (m) => Boolean(m && ['owner', 'admin', 'editor'].includes(m.role)),
  useIdentitat: () => ({
    actor: estatProva.actor,
    actorType: estatProva.actorType,
    actorId: estatProva.actorId,
    memberships: estatProva.memberships,
    setActor: estatProva.setActor
  }),
  useIdentitatOpcional: () => ({
    actor: estatProva.actor,
    actorType: estatProva.actorType,
    actorId: estatProva.actorId,
    memberships: estatProva.memberships,
    setActor: estatProva.setActor
  })
}));

vi.mock('../../app/contexts/UIContext', () => ({
  useUIStateOpcional: () => null,
  useUIActions: () => ({ t: (_k, fb) => fb, language: 'ca' }),
  useUIActionsOpcional: () => ({ t: (_k, fb) => fb, language: 'ca' })
}));

vi.mock('@/components/universal/NotificationContext.jsx', () => ({
  useToast: () => ({ showToast: estatProva.toast })
}));

vi.mock('../../components/universal/NotificationContext', () => ({
  useToast: () => ({ showToast: estatProva.toast })
}));

vi.mock('../../hooks/useSEO', () => ({ useSEO: () => {} }));
vi.mock('../../hooks/useSEO.js', () => ({ useSEO: () => {} }));

import TextSection from '../text/TextSection.jsx';
import { PAGE_COPY } from '../text/pageContent.js';
import { useEdicioEnLloc } from '../../hooks/useEdicioEnLloc.js';
import { UniversalWorkspace } from '../../components/universal/workspace/UniversalWorkspace.jsx';
import { PublicacioEditable } from './PublicacioEditable.jsx';
import { ValorDeNotes } from './NotesContext.jsx';
import { _reiniciaRevisionsEditorialsPerAProves } from '../../data/revisionsEditorials.js';
import { installaIdbMemoriaTest } from './__fixtures__/idbMemoriaTest.js';

globalThis.ResizeObserver ??= class ResizeObserver {
  observe() {}
  unobserve() {}
  disconnect() {}
};

describe('R32.44 · Lot 03 · Botó Editar a BarraBlava, canvi d’identitat i 2 columnes plegades (IDEA-324b)', () => {
  let restauraIdb = null;

  beforeEach(() => {
    restauraIdb = installaIdbMemoriaTest();
    _reiniciaRevisionsEditorialsPerAProves();
    estatProva.currentUser = null;
    estatProva.esSuperadmin = false;
    estatProva.actor = null;
    estatProva.actorType = 'persona';
    estatProva.actorId = null;
    estatProva.memberships = [];
    estatProva.setActor.mockClear();
    estatProva.toast.mockClear();
    estatProva.navigate.mockClear();
    estatProva.pathname = '/page/descarregues';
    estatProva.search = '';
    estatProva.paramsNotes = new URLSearchParams();
  });

  afterEach(() => {
    cleanup();
    _reiniciaRevisionsEditorialsPerAProves();
    restauraIdb?.();
    restauraIdb = null;
  });

  test('BarraBlava: Llei del Píxel quan editarVisible=false i botó Editar a la dreta quan editarVisible=true', () => {
    const onConnect = vi.fn();
    const onEdit = vi.fn();
    const { container, rerender } = render(
      <BarraBlava
        onBack={() => {}}
        onForward={() => {}}
        onIndex={() => {}}
        traduirVisible={true}
        comentarVisible={true}
        compartirVisible={true}
        connectarVisible={true}
        onComment={() => {}}
        onShare={() => {}}
        onTranslate={() => {}}
        onConnect={onConnect}
      />
    );

    const headerSense = container.querySelector('header.bar-blue');
    expect(headerSense.classList.contains('bar-blue--amb-editar')).toBe(false);
    expect(headerSense.querySelector('.bar-blue-right')).toBeNull();
    expect(headerSense.children.length).toBe(3);

    rerender(
      <BarraBlava
        onBack={() => {}}
        onForward={() => {}}
        onIndex={() => {}}
        traduirVisible={true}
        comentarVisible={true}
        compartirVisible={true}
        connectarVisible={true}
        onComment={() => {}}
        onShare={() => {}}
        onTranslate={() => {}}
        onConnect={onConnect}
        editarVisible={true}
        onEdit={onEdit}
        editLabel="Editar"
      />
    );

    const headerAmb = container.querySelector('header.bar-blue');
    expect(headerAmb.classList.contains('bar-blue--amb-editar')).toBe(true);
    const dreta = headerAmb.querySelector('.bar-blue-right');
    expect(dreta).not.toBeNull();
    const botoEditar = screen.getByRole('button', { name: 'Editar' });
    fireEvent.click(botoEditar);
    expect(onEdit).toHaveBeenCalledTimes(1);
  });

  test('Permís i commutació d’identitat: Foraster no veu Editar; Javi (persona) a /page/descarregues commuta a Sóc de Poble i edita en el mateix lloc; una publicació obri ?plegades=1&retorn=...', async () => {
    // 1. Foraster: sense sessió -> cap botó Editar
    const { unmount } = render(<TextSection page={PAGE_COPY.descarregues} pageKey="descarregues" />);
    expect(screen.queryByRole('button', { name: 'Editar' })).toBeNull();
    unmount();

    // 2. Usuari sense pertinença a Sóc de Poble (en mode remote) -> cap botó Editar
    function SondaExterna() {
      const res = useEdicioEnLloc({
        tipus: 'publicacio',
        sectionId: 'mur',
        item: { id: 'post-rentonar', author_org_id: 'rentonar', title: 'Festa Rentonar' }
      });
      return res.editarVisible ? <button type="button" onClick={res.onEdit}>Editar</button> : null;
    }
    estatProva.currentUser = { id: 'usuari-extern-99' };
    estatProva.actor = { tipus: 'persona', id: 'usuari-extern-99', nom: 'Veïna', rol: 'persona' };
    estatProva.actorType = 'persona';
    estatProva.actorId = 'usuari-extern-99';
    estatProva.memberships = [];
    const { unmount: u2 } = render(<SondaExterna />);
    expect(screen.queryByRole('button', { name: 'Editar' })).toBeNull();
    u2();

    // 3. Javi loguejat com a persona amb membresia a Sóc de Poble i Rentonar
    estatProva.currentUser = { id: '0001', full_name: 'Javi Llinares' };
    estatProva.actor = { tipus: 'persona', id: '0001', nom: 'Javi Llinares', rol: 'persona' };
    estatProva.actorType = 'persona';
    estatProva.actorId = '0001';
    estatProva.memberships = [
      { id: 'socdepoble', slug: 'socdepoble', name: 'Sóc de Poble', role: 'owner' },
      { id: 'rentonar', slug: 'rentonar', name: 'El Rentonar', role: 'admin' }
    ];

    /* El NotesProvider és global a l'app (App.jsx); ací, un context de notes mínim perquè l'editor en lloc munte. */
    const notesDeLaPagina = {
      notes: [], noteFolders: [], status: 'ready', config: { dataMode: 'seed' }, nomesLectura: false, teSessio: true,
      canCreate: true, scopeKey: 'entitat::socdepoble', workspaceKey: 'entitat::socdepoble', t: (_k, fb) => fb,
      rebuigDePublicacio: () => null, publishNote: vi.fn(async () => true), saveNoteField: vi.fn(),
      setLocalNoteField: vi.fn(), updateNote: vi.fn(), creaNota: vi.fn(), potRetirarDelMur: () => false,
      retiradaPendentDeNota: () => false
    };
    const { unmount: u3 } = render(
      <ValorDeNotes value={notesDeLaPagina}>
        <TextSection page={PAGE_COPY.descarregues} pageKey="descarregues" />
      </ValorDeNotes>
    );
    const botoEditarPagina = screen.getByRole('button', { name: 'Editar' });
    fireEvent.click(botoEditarPagina);

    expect(estatProva.setActor).toHaveBeenCalledWith('entitat', 'socdepoble');
    expect(estatProva.toast).toHaveBeenCalledWith('Editant com a Sóc de Poble', 'info');
    /* v1.2.29 · IDEA-395 (b) (Mestre, 29-11-2026) · La pàgina de Sistema ja no desvia a /notes: el ✏️ de la barra
       blava la convertix en l'espai de treball en el mateix lloc (EdicioDePaginaEnLloc), sense cap navigate, amb
       l'avís del canvi d'identitat i el seu «Tornar». Les publicacions (pas 4) continuen per /notes fins al tall 2. */
    expect(estatProva.navigate).not.toHaveBeenCalled();
    expect(await screen.findByTestId('doble-editor')).toBeTruthy();
    expect(screen.getByTestId('titol-nota').textContent).toBe(PAGE_COPY.descarregues.title);
    expect(screen.getByTestId('barra-retorn-identitat')).toBeTruthy();
    u3();

    // 4. Javi loguejat com a persona editant una peça d'El Rentonar -> commuta a El Rentonar
    estatProva.setActor.mockClear();
    estatProva.toast.mockClear();
    estatProva.navigate.mockClear();
    estatProva.pathname = '/mur/post-rentonar';
    render(<SondaExterna />);
    fireEvent.click(screen.getByRole('button', { name: 'Editar' }));
    expect(estatProva.setActor).toHaveBeenCalledWith('entitat', 'rentonar');
    expect(estatProva.toast).toHaveBeenCalledWith('Editant com a El Rentonar', 'info');
    expect(estatProva.navigate).toHaveBeenCalledWith(
      '/notes?carpeta=f-mur&nota=publicacio%3Amur%3Apost-rentonar&plegades=1&retorn=%2Fmur%2Fpost-rentonar'
    );
  });

  /* v1.2.28 · C4 · IDEA-412 (llapis ✏️ universal) · [DEFECTE] El router propi dona `search` sense «?»
     (RouterContext · useLocation: searchParams.toString()): el retorn d'una pàgina amb consulta es feia enganxant
     ruta i consulta («/wikidepobleitem=…»), una adreça que no existix. Ara porta el «?» (i no en dobla cap). */
  test('el retorn del llapis conserva la consulta de la pàgina amb el seu «?», també si el router ja el porta', () => {
    function SondaPagina() {
      const res = useEdicioEnLloc({ tipus: 'pagina', pageKey: 'projecte' });
      return res.editarVisible ? <button type="button" onClick={res.onEdit}>Editar</button> : null;
    }
    estatProva.currentUser = { id: '0001', full_name: 'Javi Llinares' };
    estatProva.actor = { tipus: 'entitat', id: 'socdepoble', nom: 'Sóc de Poble', slug: 'socdepoble' };
    estatProva.actorType = 'entitat';
    estatProva.actorId = 'socdepoble';
    estatProva.memberships = [{ id: 'socdepoble', slug: 'socdepoble', name: 'Sóc de Poble', role: 'owner' }];
    for (const search of ['item=el_projecte', '?item=el_projecte']) {
      estatProva.navigate.mockClear();
      estatProva.pathname = '/wikidepoble';
      estatProva.search = search;
      const { unmount } = render(<SondaPagina />);
      fireEvent.click(screen.getByRole('button', { name: 'Editar' }));
      const desti = new URLSearchParams(estatProva.navigate.mock.calls[0][0].split('?')[1]);
      expect([search, desti.get('retorn')]).toEqual([search, '/wikidepoble?item=el_projecte']);
      unmount();
    }
  });

  test('UniversalWorkspace amb columnesInicials={left:true,middle:true} + forcaColumnesInicials arrenca amb 2 rails desplegables en 1 clic, i PublicacioEditable retorna a retorn', async () => {
    const originalWidth = window.innerWidth;
    const prevClientWidth = Object.getOwnPropertyDescriptor(HTMLElement.prototype, 'clientWidth');
    Object.defineProperty(window, 'innerWidth', { configurable: true, writable: true, value: 1440 });
    Object.defineProperty(HTMLElement.prototype, 'clientWidth', { configurable: true, get: () => 1440 });

    const { container, unmount } = render(
      <UniversalWorkspace
        model={{
          status: 'ready',
          categories: [{ id: 'f-sistema', label: 'Sistema' }],
          items: [{ id: 'publicacio:sistema:descarregues', title: 'Descàrregues', categoryIds: ['f-sistema'] }]
        }}
        labels={{ categories: 'CARPETES', items: 'NOTES' }}
        initialSelection={{ categoryId: 'f-sistema', itemId: 'publicacio:sistema:descarregues' }}
        columnesInicials={{ left: true, middle: true }}
        forcaColumnesInicials={true}
        renderDetail={() => <div data-testid="editor-obert">Editor actiu</div>}
      />
    );

    const gridContent = container.querySelector('.app-grid-content');
    expect(gridContent.classList.contains('has-left-collapsed')).toBe(true);
    expect(gridContent.classList.contains('has-middle-collapsed')).toBe(true);
    expect(screen.getByTestId('editor-obert')).not.toBeNull();

    // L'usuari pot desplegar qualsevol de les dues columnes amb 1 sol clic al rail
    const botoDesplegaLlista = screen.getByRole('button', { name: 'Expandir NOTES' });
    fireEvent.click(botoDesplegaLlista);
    expect(gridContent.classList.contains('has-middle-collapsed')).toBe(false);
    expect(gridContent.classList.contains('has-left-collapsed')).toBe(true);
    unmount();

    // Retorn automàtic a /page/descarregues en publicar/actualitzar quan hi ha ?retorn=
    estatProva.currentUser = { id: '0001', full_name: 'Javi Llinares' };
    estatProva.esSuperadmin = true;
    estatProva.actor = { tipus: 'entitat', id: 'socdepoble', slug: 'socdepoble', nom: 'Sóc de Poble', rol: 'owner' };
    estatProva.actorType = 'entitat';
    estatProva.actorId = 'socdepoble';
    estatProva.paramsNotes = new URLSearchParams('carpeta=f-sistema&nota=publicacio:sistema:descarregues&plegades=1&retorn=%2Fpage%2Fdescarregues');

    const itemDescarregues = {
      id: 'publicacio:sistema:descarregues',
      kind: 'publicacio',
      title: PAGE_COPY.descarregues.title,
      categoryIds: ['f-sistema'],
      data: {
        seccio: 'sistema',
        ruta: '/page/descarregues',
        baseCanonica: { ...PAGE_COPY.descarregues, id: 'descarregues', isSystemPage: true },
        item: { ...PAGE_COPY.descarregues, id: 'descarregues', isSystemPage: true, author_org_id: 'socdepoble', author_name: 'Sóc de Poble' }
      }
    };

    const valorContextNotes = {
      notes: [],
      noteFolders: [],
      status: 'ready',
      config: { dataMode: 'seed' },
      nomesLectura: false,
      teSessio: true,
      canCreate: true,
      scopeKey: 'entitat::socdepoble',
      workspaceKey: 'entitat::socdepoble',
      t: (_k, fb) => fb,
      rebuigDePublicacio: () => null,
      publishNote: vi.fn(async () => true),
      saveNoteField: vi.fn(),
      setLocalNoteField: vi.fn(),
      updateNote: vi.fn(),
      creaNota: vi.fn(),
      potRetirarDelMur: () => false,
      retiradaPendentDeNota: () => false
    };

    render(
      <ValorDeNotes value={valorContextNotes}>
        <PublicacioEditable item={itemDescarregues} />
      </ValorDeNotes>
    );

    expect(estatProva.editorCtx.edicioDirecta).toBe(true);
    act(() => {
      estatProva.editorCtx.setLocalNoteField(estatProva.editorNota.id, 'title', 'Descàrregues actualitzades i retornades');
    });
    const botoActualitza = screen.getByRole('button', { name: 'Actualitzar al Mur' });
    await act(async () => {
      fireEvent.click(botoActualitza);
    });

    await waitFor(() => {
      expect(estatProva.navigate).toHaveBeenCalledWith('/page/descarregues');
    });
    if (prevClientWidth) Object.defineProperty(HTMLElement.prototype, 'clientWidth', prevClientWidth);
    else delete HTMLElement.prototype.clientWidth;
    Object.defineProperty(window, 'innerWidth', { configurable: true, writable: true, value: originalWidth });
  });
  /* v1.2.29 · IDEA-395 (b) (Mestre, 29-11-2026, via MarIA e_14e3e91f: el ✏️ es queda a la barra blava i edita en el
     mateix lloc, sense desviar a /notes) · La pàgina de Sistema es convertix en l'espai de treball i hi torna. */
  const notesEnLloc = () => ({
    notes: [], noteFolders: [], status: 'ready', config: { dataMode: 'seed' }, nomesLectura: false, teSessio: true,
    canCreate: true, scopeKey: 'entitat::socdepoble', workspaceKey: 'entitat::socdepoble', t: (_k, fb) => fb,
    rebuigDePublicacio: () => null, publishNote: vi.fn(async () => true), saveNoteField: vi.fn(),
    setLocalNoteField: vi.fn(), updateNote: vi.fn(), creaNota: vi.fn(), potRetirarDelMur: () => false,
    retiradaPendentDeNota: () => false
  });
  const h1 = () => document.querySelector('h1')?.textContent || '';

  test('IDEA-395 (b) · sense canvi d’identitat: el ✏️ obri l’editor al mateix lloc, «Tornar a la pàgina» hi torna i Actualitzar hi torna amb la revisió, sense cap navigate ni URL', async () => {
    estatProva.currentUser = { id: '0001', full_name: 'Javi Llinares' };
    estatProva.actor = { tipus: 'entitat', id: 'socdepoble', nom: 'Sóc de Poble', slug: 'socdepoble' };
    estatProva.actorType = 'entitat';
    estatProva.actorId = 'socdepoble';
    estatProva.memberships = [{ id: 'socdepoble', slug: 'socdepoble', name: 'Sóc de Poble', role: 'owner' }];
    render(
      <ValorDeNotes value={notesEnLloc()}>
        <TextSection page={PAGE_COPY.descarregues} pageKey="descarregues" />
      </ValorDeNotes>
    );
    expect(h1()).toBe(PAGE_COPY.descarregues.title);

    // 1. ✏️ → editor en el mateix lloc, sense canvi d'identitat ni de ruta.
    fireEvent.click(screen.getByRole('button', { name: 'Editar' }));
    expect(await screen.findByTestId('doble-editor')).toBeTruthy();
    expect(estatProva.setActor).not.toHaveBeenCalled();
    expect(estatProva.editorCtx.edicioDirecta).toBe(true);
    expect(screen.queryByTestId('barra-retorn-identitat')).toBeNull();
    const eixida = screen.getByTestId('barra-edicio-en-lloc');
    expect(eixida.getAttribute('aria-label')).toBe('Edició d’esta pàgina');

    // 2. «Tornar a la pàgina» → la lectura, sense desar res.
    fireEvent.click(within(eixida).getByRole('button', { name: 'Tornar a la pàgina' }));
    await waitFor(() => expect(screen.queryByTestId('doble-editor')).toBeNull());
    expect(h1()).toBe(PAGE_COPY.descarregues.title);

    // 3. De nou ✏️, canvi de títol i Actualitzar → la pàgina, ja amb la revisió aplicada.
    fireEvent.click(screen.getByRole('button', { name: 'Editar' }));
    expect(await screen.findByTestId('doble-editor')).toBeTruthy();
    act(() => {
      estatProva.editorCtx.setLocalNoteField(estatProva.editorNota.id, 'title', 'Descàrregues revisades en el mateix lloc');
    });
    await act(async () => {
      fireEvent.click(screen.getByRole('button', { name: 'Actualitzar al Mur' }));
    });
    await waitFor(() => expect(screen.queryByTestId('doble-editor')).toBeNull());
    await waitFor(() => expect(h1()).toBe('Descàrregues revisades en el mateix lloc'));

    expect(estatProva.navigate).not.toHaveBeenCalled();
    expect(estatProva.paramsNotes.toString()).toBe('');
  });

  test('IDEA-395 (b) · amb canvi d’identitat: en actualitzar, la pregunta «Vols tornar a ser…?» és dins de la pàgina, i «Sí» restaura la persona i hi torna', async () => {
    estatProva.currentUser = { id: '0001', full_name: 'Javi Llinares' };
    estatProva.actor = { tipus: 'persona', id: '0001', nom: 'Javi Llinares' };
    estatProva.actorType = 'persona';
    estatProva.actorId = '0001';
    estatProva.memberships = [{ id: 'socdepoble', slug: 'socdepoble', name: 'Sóc de Poble', role: 'owner' }];
    /* El simulacre d'identitat canvia l'actor de veres, com IdentitatContext. */
    estatProva.setActor.mockImplementation((tipus, id) => {
      estatProva.actor = tipus === 'entitat'
        ? { tipus: 'entitat', id, nom: 'Sóc de Poble', slug: id }
        : { tipus: 'persona', id: '0001', nom: 'Javi Llinares' };
      estatProva.actorType = tipus === 'entitat' ? 'entitat' : 'persona';
      estatProva.actorId = tipus === 'entitat' ? id : '0001';
      return true;
    });
    try {
      render(
        <ValorDeNotes value={notesEnLloc()}>
          <TextSection page={PAGE_COPY.descarregues} pageKey="descarregues" />
        </ValorDeNotes>
      );
      fireEvent.click(screen.getByRole('button', { name: 'Editar' }));
      expect(estatProva.setActor).toHaveBeenCalledWith('entitat', 'socdepoble');
      expect(await screen.findByTestId('doble-editor')).toBeTruthy();
      expect(screen.getByTestId('barra-retorn-identitat').textContent).toContain('Sóc de Poble');
      expect(screen.queryByTestId('barra-edicio-en-lloc')).toBeNull();

      await act(async () => {
        fireEvent.click(screen.getByRole('button', { name: 'Actualitzar al Mur' }));
      });
      const pregunta = await screen.findByRole('group', { name: 'Vols tornar a ser Javi Llinares?' });
      expect(screen.getByTestId('doble-editor')).toBeTruthy();
      estatProva.setActor.mockClear();
      fireEvent.click(within(pregunta).getByRole('button', { name: 'Sí, torna a Javi Llinares' }));
      await waitFor(() => expect(screen.queryByTestId('doble-editor')).toBeNull());
      expect(estatProva.setActor).toHaveBeenCalledWith('persona');
      expect(h1()).toBe(PAGE_COPY.descarregues.title);
      expect(estatProva.navigate).not.toHaveBeenCalled();
      expect(estatProva.paramsNotes.toString()).toBe('');
    } finally {
      estatProva.setActor.mockImplementation(() => true);
    }
  });
  /* v1.2.29 · IDEA-395 (b) · Revisió adversarial (workflow wf_903639ac-121, 3 P1 confirmades) · L'estat és de la pàgina,
     el focus no cau a <body>, els canvis sense desar es pregunten, i un desat d'una obertura anterior no tanca la nova. */
  const javiComASocDePoble = () => {
    estatProva.currentUser = { id: '0001', full_name: 'Javi Llinares' };
    estatProva.actor = { tipus: 'entitat', id: 'socdepoble', nom: 'Sóc de Poble', slug: 'socdepoble' };
    estatProva.actorType = 'entitat';
    estatProva.actorId = 'socdepoble';
    estatProva.memberships = [{ id: 'socdepoble', slug: 'socdepoble', name: 'Sóc de Poble', role: 'owner' }];
  };
  const muntaPagina = (pageKey = 'descarregues') => {
    const notes = notesEnLloc();
    /* La closca de l'app: el desplaçador de la ruta i l'arrel on es busca el ✏️ en tornar (App.jsx). */
    const arbre = (clau) => (
      <div className="app-main__content">
        <ValorDeNotes value={notes}>
          <TextSection page={PAGE_COPY[clau]} pageKey={clau} />
        </ValorDeNotes>
      </div>
    );
    const resultat = render(arbre(pageKey));
    return { ...resultat, canvia: (clau) => resultat.rerender(arbre(clau)) };
  };

  test('IDEA-395 (b) · canviar de pàgina i tornar-hi no reobri l’editor sol (l’estat és de la pàgina)', async () => {
    javiComASocDePoble();
    const { canvia } = muntaPagina('descarregues');
    fireEvent.click(screen.getByRole('button', { name: 'Editar' }));
    expect(await screen.findByTestId('doble-editor')).toBeTruthy();
    canvia('projecte');
    expect(screen.queryByTestId('doble-editor')).toBeNull();
    expect(h1()).toBe(PAGE_COPY.projecte.title);
    canvia('descarregues');
    await act(async () => { await Promise.resolve(); });
    expect(screen.queryByTestId('doble-editor')).toBeNull();
    expect(h1()).toBe(PAGE_COPY.descarregues.title);
  });

  test('IDEA-395 (b) · el focus va a «Tornar a la pàgina» en obrir i torna al ✏️ en eixir (WCAG 2.4.3)', async () => {
    javiComASocDePoble();
    muntaPagina();
    fireEvent.click(screen.getByRole('button', { name: 'Editar' }));
    const tornar = await screen.findByRole('button', { name: 'Tornar a la pàgina' });
    await waitFor(() => expect(document.activeElement).toBe(tornar));
    fireEvent.click(tornar);
    await waitFor(() => expect(screen.queryByTestId('doble-editor')).toBeNull());
    expect(document.activeElement).toBe(screen.getByRole('button', { name: 'Editar' }));
  });

  test('IDEA-395 (b) · eixir amb canvis sense desar ho pregunta: «Continuar editant» hi resta i «Eixir sense desar» descarta', async () => {
    javiComASocDePoble();
    muntaPagina();
    fireEvent.click(screen.getByRole('button', { name: 'Editar' }));
    expect(await screen.findByTestId('doble-editor')).toBeTruthy();
    act(() => {
      estatProva.editorCtx.setLocalNoteField(estatProva.editorNota.id, 'title', 'Un títol que no es desa');
    });
    fireEvent.click(screen.getByRole('button', { name: 'Tornar a la pàgina' }));
    const pregunta = screen.getByRole('group', { name: 'Tens canvis sense desar. Vols eixir igualment?' });
    fireEvent.click(within(pregunta).getByRole('button', { name: 'Continuar editant' }));
    expect(screen.getByTestId('doble-editor')).toBeTruthy();
    expect(screen.queryByTestId('barra-descart-canvis')).toBeNull();
    fireEvent.click(screen.getByRole('button', { name: 'Tornar a la pàgina' }));
    fireEvent.click(within(screen.getByTestId('barra-descart-canvis')).getByRole('button', { name: 'Eixir sense desar' }));
    await waitFor(() => expect(screen.queryByTestId('doble-editor')).toBeNull());
    expect(h1()).toBe(PAGE_COPY.descarregues.title);
  });

  test('IDEA-395 (b) · un desat que acaba després d’haver eixit no tanca l’editor obert de nou', async () => {
    javiComASocDePoble();
    muntaPagina();
    fireEvent.click(screen.getByRole('button', { name: 'Editar' }));
    expect(await screen.findByTestId('doble-editor')).toBeTruthy();
    const publicaAntic = estatProva.editorCtx.publishNote;
    const notaAntiga = estatProva.editorNota;
    fireEvent.click(screen.getByRole('button', { name: 'Tornar a la pàgina' }));
    await waitFor(() => expect(screen.queryByTestId('doble-editor')).toBeNull());
    fireEvent.click(screen.getByRole('button', { name: 'Editar' }));
    expect(await screen.findByTestId('doble-editor')).toBeTruthy();
    await act(async () => { await publicaAntic(notaAntiga); });
    expect(screen.getByTestId('doble-editor')).toBeTruthy();
  });

  test('IDEA-395 (b) · si l’editor no es pot obrir, anulaEnLloc desfà el canvi d’identitat del clic i n’oblida la memòria', () => {
    estatProva.currentUser = { id: '0001', full_name: 'Javi Llinares' };
    estatProva.actor = { tipus: 'persona', id: '0001', nom: 'Javi Llinares' };
    estatProva.actorType = 'persona';
    estatProva.actorId = '0001';
    estatProva.memberships = [{ id: 'socdepoble', slug: 'socdepoble', name: 'Sóc de Poble', role: 'owner' }];
    const obertes = [];
    let anula = null;
    function SondaEnLloc() {
      const res = useEdicioEnLloc({ tipus: 'pagina', pageKey: 'descarregues', onObriEnLloc: (dades) => obertes.push(dades) });
      anula = res.anulaEnLloc;
      return res.editarVisible ? <button type="button" onClick={res.onEdit}>Editar</button> : null;
    }
    render(<SondaEnLloc />);
    fireEvent.click(screen.getByRole('button', { name: 'Editar' }));
    expect(estatProva.setActor).toHaveBeenCalledWith('entitat', 'socdepoble');
    expect(estatProva.navigate).not.toHaveBeenCalled();
    expect(obertes).toHaveLength(1);
    expect(obertes[0].notaId).toBe('publicacio:sistema:descarregues');
    expect(obertes[0].origen?.tagName).toBe('BUTTON');
    estatProva.setActor.mockClear();
    act(() => { anula({ notaId: obertes[0].notaId }); });
    expect(estatProva.setActor).toHaveBeenCalledWith('persona');
  });
  /* v1.2.29 · IDEA-395 (b), tall 2 · Les publicacions (ItemDetailSection · PaginaDelDetall) s'editen en el mateix lloc
     amb EdicioDePublicacioEnLloc; una nota pròpia del Bloc enllaçada a la publicació continua a /notes. */
  test('IDEA-395 (b) tall 2 · una publicació d’una entitat s’obri en el mateix lloc; una nota pròpia enllaçada continua a /notes', () => {
    estatProva.currentUser = { id: '0001', full_name: 'Javi Llinares' };
    estatProva.actor = { tipus: 'entitat', id: 'rentonar', nom: 'El Rentonar', slug: 'rentonar' };
    estatProva.actorType = 'entitat';
    estatProva.actorId = 'rentonar';
    estatProva.memberships = [{ id: 'rentonar', slug: 'rentonar', name: 'El Rentonar', role: 'admin' }];
    estatProva.pathname = '/mur/post-rentonar';
    const obertes = [];
    function SondaPublicacio({ notes = null, item }) {
      const res = useEdicioEnLloc({ tipus: 'publicacio', sectionId: 'mur', item, notes, onObriEnLloc: (d) => obertes.push(d) });
      return res.editarVisible ? <button type="button" onClick={res.onEdit}>Editar</button> : null;
    }
    const post = { id: 'post-rentonar', author_org_id: 'rentonar', title: 'Festa Rentonar' };
    const { unmount } = render(<SondaPublicacio item={post} />);
    fireEvent.click(screen.getByRole('button', { name: 'Editar' }));
    expect(estatProva.navigate).not.toHaveBeenCalled();
    expect(obertes).toEqual([expect.objectContaining({ notaId: 'publicacio:mur:post-rentonar', seccio: 'mur' })]);
    unmount();

    // La persona que té la nota de la publicació al seu Bloc: la nota es desa de veres a /notes.
    estatProva.currentUser = { id: '0001', full_name: 'Javi Llinares' };
    estatProva.actor = { tipus: 'persona', id: '0001', nom: 'Javi Llinares' };
    estatProva.actorType = 'persona';
    estatProva.actorId = '0001';
    estatProva.memberships = [];
    const propia = { id: 'post-propi', author_id: '0001', user_id: '0001', author_name: 'Javi Llinares', title: 'Post propi' };
    const notesPropies = [{ id: 'nota-propia-1', isPublished: true, publishedSubmissionId: 'post-propi' }];
    obertes.length = 0;
    render(<SondaPublicacio item={propia} notes={notesPropies} />);
    fireEvent.click(screen.getByRole('button', { name: 'Editar' }));
    expect(obertes).toHaveLength(0);
    expect(estatProva.navigate.mock.calls[0][0]).toContain('nota=nota-propia-1');
  });

  test('IDEA-395 (b) tall 2 · EdicioDePublicacioEnLloc munta l’editor de la publicació i en desar torna sense tocar la URL', async () => {
    estatProva.currentUser = { id: '0001', full_name: 'Javi Llinares' };
    estatProva.actor = { tipus: 'entitat', id: 'socdepoble', nom: 'Sóc de Poble', slug: 'socdepoble' };
    estatProva.actorType = 'entitat';
    estatProva.actorId = 'socdepoble';
    const { default: EdicioDePublicacioEnLloc } = await import('../detail/EdicioDePublicacioEnLloc.jsx');
    const onSurt = vi.fn();
    const element = { id: 'aplec-2023', title: 'Aplec 2023', author_org_id: 'socdepoble', author_name: 'Sóc de Poble', content: '<p>Cos</p>' };
    render(
      <ValorDeNotes value={notesEnLloc()}>
        <EdicioDePublicacioEnLloc seccio="events" element={element} onSurt={onSurt} />
      </ValorDeNotes>
    );
    expect(await screen.findByTestId('doble-editor')).toBeTruthy();
    expect(screen.getByTestId('titol-nota').textContent).toBe('Aplec 2023');
    expect(estatProva.editorCtx.edicioDirecta).toBe(true);
    expect(screen.getByRole('button', { name: 'Tornar a la pàgina' })).toBeTruthy();
    await act(async () => {
      fireEvent.click(screen.getByRole('button', { name: 'Actualitzar al Mur' }));
    });
    await waitFor(() => expect(onSurt).toHaveBeenCalledWith({ desat: true }));
    expect(estatProva.navigate).not.toHaveBeenCalled();
    expect(estatProva.paramsNotes.toString()).toBe('');
  });

  test('IDEA-395 (b) tall 2 · un element sense id no obri cap editor: torna a la lectura', async () => {
    const { default: EdicioDePublicacioEnLloc } = await import('../detail/EdicioDePublicacioEnLloc.jsx');
    const onSurt = vi.fn();
    render(
      <ValorDeNotes value={notesEnLloc()}>
        <EdicioDePublicacioEnLloc seccio="mur" element={{ title: 'Sense id' }} onSurt={onSurt} />
      </ValorDeNotes>
    );
    await waitFor(() => expect(onSurt).toHaveBeenCalledWith({ desat: false }));
    expect(screen.queryByTestId('doble-editor')).toBeNull();
  });
  test('IDEA-395 (b) tall 2 · política segura: una fila UUID del Mur i una publicació que demana canviar d’identitat continuen a /notes', () => {
    const obertes = [];
    function SondaPublicacio({ item }) {
      const res = useEdicioEnLloc({ tipus: 'publicacio', sectionId: 'mur', item, onObriEnLloc: (d) => obertes.push(d) });
      return res.editarVisible ? <button type="button" onClick={res.onEdit}>Editar</button> : null;
    }
    // 1. Fila UUID del Mur (adopció de nota): /notes, sense obrir en el mateix lloc.
    estatProva.currentUser = { id: '0001', full_name: 'Javi Llinares' };
    estatProva.actor = { tipus: 'entitat', id: 'rentonar', nom: 'El Rentonar', slug: 'rentonar' };
    estatProva.actorType = 'entitat';
    estatProva.actorId = 'rentonar';
    estatProva.memberships = [{ id: 'rentonar', slug: 'rentonar', name: 'El Rentonar', role: 'admin' }];
    const uuid = '0f1e2d3c-4b5a-4968-8778-695a4b3c2d1e';
    const { unmount } = render(<SondaPublicacio item={{ id: uuid, author_org_id: 'rentonar', title: 'Fila UUID' }} />);
    fireEvent.click(screen.getByRole('button', { name: 'Editar' }));
    expect(obertes).toHaveLength(0);
    expect(estatProva.navigate.mock.calls[0][0]).toContain(`nota=publicacio%3Amur%3A${uuid}`);
    unmount();

    // 2. Peça amb slug d'una entitat, però actuant com a persona (cal canviar d'identitat): /notes.
    estatProva.navigate.mockClear();
    estatProva.actor = { tipus: 'persona', id: '0001', nom: 'Javi Llinares' };
    estatProva.actorType = 'persona';
    estatProva.actorId = '0001';
    render(<SondaPublicacio item={{ id: 'post-rentonar', author_org_id: 'rentonar', title: 'Festa Rentonar' }} />);
    fireEvent.click(screen.getByRole('button', { name: 'Editar' }));
    expect(estatProva.setActor).toHaveBeenCalledWith('entitat', 'rentonar');
    expect(obertes).toHaveLength(0);
    expect(estatProva.navigate.mock.calls[0][0]).toContain('nota=publicacio%3Amur%3Apost-rentonar');
  });
});
