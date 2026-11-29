/**
 * EdicioEnLlocTaxonomia.tall3.test.jsx — v1.2.29 · Fase 3 · IDEA-395 (b), tall 3 · IDEA-387
 * (decisió del Mestre, 29-11-2026 19:36: «Només superadmin AAL2»).
 *
 * Verifica:
 *   1. Superadmin AAL2: el ✏️ obri l'editor en el mateix lloc i el control de taxonomia de la pàgina viatja a
 *      l'«Edició avançada» (ranura revisioEdicioAvancada); el panell s'obri allí, sense canvi de ruta.
 *   2. Superadmin AAL1 i propietària no superadmin: el mateix editor, cap control ni panell.
 *   3. Si la sessió perd l'AAL2 amb l'editor obert, la ranura desapareix.
 *   4. La ranura es fixa en entrar (la closca de l'editor no es refà mentre s'escriu).
 *   5. La política segura de f5ff54bf4 continua: una fila UUID del Mur va a /notes, també per a superadmin AAL2.
 *   6. D5: cap fitxer de l'edició en el mateix lloc porta estàticament el control, el panell ni el diccionari.
 *   7. El panell no tomba el tros quan el backend no té lligTaxonomiaPagina (seed): la prova 1 l'obri sense cap
 *      error no gestionat.
 *   8. Revisió adversarial: el tros no s'importa mai sense AAL2 (P2-3); la taxonomia sense desar ho pregunta abans
 *      d'eixir (P2-1); tancar i tornar a obrir el panell després de desar parteix del que s'ha desat (P2-2).
 */
import React, { useContext } from 'react';
import { act, cleanup, fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, test, vi } from 'vitest';

const estatProva = vi.hoisted(() => ({
  currentUser: null,
  esSuperadmin: false,
  nivell: 'aal1',
  importacionsControl: 0,
  lligTaxonomia: null,
  actualitzaTaxonomia: null,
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

/* P2-3 · Comptador d'imports del tros del control: la factoria només corre quan algú en fa l'import(). */
vi.mock('../taxonomia/ControlEdicioTaxonomia.jsx', async (importOriginal) => {
  estatProva.importacionsControl += 1;
  return importOriginal();
});
/* El port real, amb la lectura i el desat de la taxonomia de pàgina governats per la prova. Per defecte, com un backend
   seed: el mètode no existix i el port el rebutja de manera SÍNCRONA. */
vi.mock('../../data/backendPort.js', async (importOriginal) => ({
  ...(await importOriginal()),
  lligTaxonomiaPagina: (...args) => estatProva.lligTaxonomia(...args),
  actualitzaTaxonomiaPagina: (...args) => estatProva.actualitzaTaxonomia(...args)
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
        /* Tall 3 · La ranura de l'«Edició avançada» que la closca pinta (revisioEdicioAvancada, NotesEditor). */
        React.createElement('div', { 'data-testid': 'ranura-edicio-avancada' }, ctx.ranuraTaxonomiaEnLloc ?? null),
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
    nivell: estatProva.nivell,
    config: { dataMode: 'seed' }
  }),
  useSessioOpcional: () => ({
    currentUser: estatProva.currentUser,
    estat: estatProva.currentUser ? 'dins' : 'fora',
    rol: null,
    esSuperadmin: estatProva.esSuperadmin,
    nivell: estatProva.nivell,
    config: { dataMode: 'seed' }
  })
}));

vi.mock('../../app/contexts/SessionContext.jsx', () => ({
  useSession: () => ({
    currentUser: estatProva.currentUser,
    estat: estatProva.currentUser ? 'dins' : 'fora',
    rol: null,
    esSuperadmin: estatProva.esSuperadmin,
    nivell: estatProva.nivell,
    config: { dataMode: 'seed' }
  }),
  useSessioOpcional: () => ({
    currentUser: estatProva.currentUser,
    estat: estatProva.currentUser ? 'dins' : 'fora',
    rol: null,
    esSuperadmin: estatProva.esSuperadmin,
    nivell: estatProva.nivell,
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


import fs from 'node:fs';
import path from 'node:path';
import TextSection from '../text/TextSection.jsx';
import { PAGE_COPY } from '../text/pageContent.js';
import { useEdicioEnLloc } from '../../hooks/useEdicioEnLloc.js';
import { useEdicioEnLlocDeLaPagina } from '../../hooks/useEdicioEnLlocDeLaPagina.js';
import { ValorDeNotes } from './NotesContext.jsx';
import { _reiniciaRevisionsEditorialsPerAProves } from '../../data/revisionsEditorials.js';
import { resetOverlaysTaxonomiaPerTests } from '../taxonomia/useTaxonomiaPaginaOverlay.js';
import { installaIdbMemoriaTest } from './__fixtures__/idbMemoriaTest.js';
import { textosTaxonomiaV26 } from '../../data/taxonomia/i18nTaxonomiaV26.js';
import { textosEdicioSistema } from './i18nEdicioSistema.js';

globalThis.ResizeObserver ??= class ResizeObserver {
  observe() {}
  unobserve() {}
  disconnect() {}
};

const BOTO_TAXONOMIA = 'Editar taxonomia';
const TX = textosTaxonomiaV26('ca');
const TE = textosEdicioSistema('ca');
const backendSenseMetode = (nom) => () => { throw new Error(`[backendPort] El mètode "${nom}" no està implementat al backend actual.`); };
const notesEnLloc = () => ({
  notes: [], noteFolders: [], status: 'ready', config: { dataMode: 'seed' }, nomesLectura: false, teSessio: true,
  canCreate: true, scopeKey: 'entitat::socdepoble', workspaceKey: 'entitat::socdepoble', t: (_k, fb) => fb,
  rebuigDePublicacio: () => null, publishNote: vi.fn(async () => true), saveNoteField: vi.fn(),
  setLocalNoteField: vi.fn(), updateNote: vi.fn(), creaNota: vi.fn(), potRetirarDelMur: () => false,
  retiradaPendentDeNota: () => false
});
const comSocDePoble = ({ esSuperadmin, nivell }) => {
  estatProva.currentUser = { id: '0001', full_name: 'Javi Llinares' };
  estatProva.esSuperadmin = esSuperadmin;
  estatProva.nivell = nivell;
  estatProva.actor = { tipus: 'entitat', id: 'socdepoble', nom: 'Sóc de Poble', slug: 'socdepoble' };
  estatProva.actorType = 'entitat';
  estatProva.actorId = 'socdepoble';
  estatProva.memberships = [{ id: 'socdepoble', slug: 'socdepoble', name: 'Sóc de Poble', role: 'owner' }];
};
/* Deixa arribar els trossos diferits (lazyRoute) abans de comptar el que s'ha pintat. */
const esperaTrossos = async () => {
  for (let i = 0; i < 6; i += 1) {
    await act(async () => { await new Promise((r) => setTimeout(r, 0)); });
  }
};

describe('v1.2.29 · Tall 3 · IDEA-387 · la taxonomia s’edita en el mateix lloc, només per a superadmin AAL2', () => {
  let restauraIdb = null;

  beforeEach(() => {
    restauraIdb = installaIdbMemoriaTest();
    _reiniciaRevisionsEditorialsPerAProves();
    resetOverlaysTaxonomiaPerTests();
    estatProva.currentUser = null;
    estatProva.esSuperadmin = false;
    estatProva.nivell = 'aal1';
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
    estatProva.editorCtx = null;
    estatProva.lligTaxonomia = backendSenseMetode('lligTaxonomiaPagina');
    estatProva.actualitzaTaxonomia = backendSenseMetode('actualitzaTaxonomiaPagina');
  });

  afterEach(() => {
    cleanup();
    _reiniciaRevisionsEditorialsPerAProves();
    resetOverlaysTaxonomiaPerTests();
    restauraIdb?.();
    restauraIdb = null;
  });

  /* Ha de ser la primera prova del fitxer: el registre de mòduls es conserva entre proves i, després d'un superadmin
     AAL2, el tros ja estaria carregat. */
  test('D5 · superadmin AAL1 i propietària no superadmin: el tros del control no s’importa mai (ni a la lectura ni a l’editor)', async () => {
    for (const sessio of [{ esSuperadmin: true, nivell: 'aal1' }, { esSuperadmin: false, nivell: 'aal2' }]) {
      comSocDePoble(sessio);
      render(
        <ValorDeNotes value={notesEnLloc()}>
          <TextSection page={PAGE_COPY.descarregues} pageKey="descarregues" />
        </ValorDeNotes>
      );
      fireEvent.click(screen.getByRole('button', { name: 'Editar' }));
      expect(await screen.findByTestId('doble-editor')).toBeTruthy();
      await esperaTrossos();
      cleanup();
    }
    expect(estatProva.importacionsControl).toBe(0);
  });

  test('superadmin AAL2: el ✏️ obri l’editor i la taxonomia de page/<clau> és a l’«Edició avançada»; el panell s’obri allí', async () => {
    comSocDePoble({ esSuperadmin: true, nivell: 'aal2' });
    render(
      <ValorDeNotes value={notesEnLloc()}>
        <TextSection page={PAGE_COPY.descarregues} pageKey="descarregues" />
      </ValorDeNotes>
    );
    await esperaTrossos();
    // La lectura ja tenia el seu control (D5); en editar, el control viatja dins de l'editor.
    expect(await screen.findByRole('button', { name: BOTO_TAXONOMIA }, { timeout: 4000 })).toBeTruthy();
    fireEvent.click(screen.getByRole('button', { name: 'Editar' }));
    expect(await screen.findByTestId('doble-editor')).toBeTruthy();
    await esperaTrossos();
    const ranura = screen.getByTestId('ranura-edicio-avancada');
    const boto = await within(ranura).findByRole('button', { name: BOTO_TAXONOMIA }, { timeout: 4000 });
    expect(screen.getAllByRole('button', { name: BOTO_TAXONOMIA })).toHaveLength(1);
    fireEvent.click(boto);
    expect(await within(ranura).findByTestId('panell-edicio-taxonomia', {}, { timeout: 4000 })).toBeTruthy();
    // Cap canvi de ruta ni d'URL.
    expect(estatProva.navigate).not.toHaveBeenCalled();
    expect(estatProva.paramsNotes.toString()).toBe('');
  });

  test.each([
    ['superadmin amb AAL1', { esSuperadmin: true, nivell: 'aal1' }],
    ['propietària no superadmin amb AAL2', { esSuperadmin: false, nivell: 'aal2' }]
  ])('%s: edita el text en el mateix lloc, sense cap control de taxonomia', async (_nom, sessio) => {
    comSocDePoble(sessio);
    render(
      <ValorDeNotes value={notesEnLloc()}>
        <TextSection page={PAGE_COPY.descarregues} pageKey="descarregues" />
      </ValorDeNotes>
    );
    fireEvent.click(screen.getByRole('button', { name: 'Editar' }));
    expect(await screen.findByTestId('doble-editor')).toBeTruthy();
    await esperaTrossos();
    expect(estatProva.editorCtx.ranuraTaxonomiaEnLloc).toBeNull();
    expect(screen.queryByRole('button', { name: BOTO_TAXONOMIA })).toBeNull();
    expect(screen.queryByTestId('panell-edicio-taxonomia')).toBeNull();
  });

  test('si la sessió perd l’AAL2 amb l’editor obert, la ranura desapareix sense tancar l’editor', async () => {
    comSocDePoble({ esSuperadmin: true, nivell: 'aal2' });
    const { rerender } = render(
      <ValorDeNotes value={notesEnLloc()}>
        <TextSection page={PAGE_COPY.descarregues} pageKey="descarregues" />
      </ValorDeNotes>
    );
    fireEvent.click(screen.getByRole('button', { name: 'Editar' }));
    expect(await screen.findByTestId('doble-editor')).toBeTruthy();
    await esperaTrossos();
    expect(await within(screen.getByTestId('ranura-edicio-avancada')).findByRole('button', { name: BOTO_TAXONOMIA }, { timeout: 4000 })).toBeTruthy();
    estatProva.nivell = 'aal1';
    rerender(
      <ValorDeNotes value={notesEnLloc()}>
        <TextSection page={PAGE_COPY.descarregues} pageKey="descarregues" />
      </ValorDeNotes>
    );
    await esperaTrossos();
    expect(screen.getByTestId('doble-editor')).toBeTruthy();
    expect(estatProva.editorCtx.ranuraTaxonomiaEnLloc).toBeNull();
    expect(screen.queryByRole('button', { name: BOTO_TAXONOMIA })).toBeNull();
  });

  test('la ranura es fixa en entrar: una lectura que recalcula les píndoles no refà la closca de l’editor', async () => {
    comSocDePoble({ esSuperadmin: true, nivell: 'aal2' });
    const { default: EdicioDePublicacioEnLloc } = await import('../detail/EdicioDePublicacioEnLloc.jsx');
    const element = { id: 'aplec-2023', title: 'Aplec 2023', author_org_id: 'socdepoble', author_name: 'Sóc de Poble', content: '<p>Cos</p>' };
    const taxonomia = () => ({ idPagina: 'events/aplec-2023', categoriesSistemaInicials: ['Calendari'], etiquetesInicials: ['Festes'] });
    const valor = notesEnLloc();
    const { rerender } = render(
      <ValorDeNotes value={valor}>
        <EdicioDePublicacioEnLloc seccio="events" element={element} onSurt={() => {}} taxonomia={taxonomia()} />
      </ValorDeNotes>
    );
    expect(await screen.findByTestId('doble-editor')).toBeTruthy();
    await esperaTrossos();
    const primera = estatProva.editorCtx.ranuraTaxonomiaEnLloc;
    expect(primera).toBeTruthy();
    expect(await within(screen.getByTestId('ranura-edicio-avancada')).findByRole('button', { name: BOTO_TAXONOMIA }, { timeout: 4000 })).toBeTruthy();
    rerender(
      <ValorDeNotes value={valor}>
        <EdicioDePublicacioEnLloc seccio="events" element={element} onSurt={() => {}} taxonomia={taxonomia()} />
      </ValorDeNotes>
    );
    expect(estatProva.editorCtx.ranuraTaxonomiaEnLloc).toBe(primera);
    // Sense taxonomia (cap autoritat), cap ranura.
    rerender(
      <ValorDeNotes value={valor}>
        <EdicioDePublicacioEnLloc seccio="events" element={element} onSurt={() => {}} taxonomia={null} />
      </ValorDeNotes>
    );
    expect(estatProva.editorCtx.ranuraTaxonomiaEnLloc).toBeNull();
  });

  test('P2-1 · taxonomia sense desar: «Tornar a la pàgina» i el tancament sol d’Actualitzar ho pregunten abans', async () => {
    comSocDePoble({ esSuperadmin: true, nivell: 'aal2' });
    render(
      <ValorDeNotes value={notesEnLloc()}>
        <TextSection page={PAGE_COPY.descarregues} pageKey="descarregues" />
      </ValorDeNotes>
    );
    fireEvent.click(screen.getByRole('button', { name: 'Editar' }));
    expect(await screen.findByTestId('doble-editor')).toBeTruthy();
    const ranura = screen.getByTestId('ranura-edicio-avancada');
    fireEvent.click(await within(ranura).findByRole('button', { name: BOTO_TAXONOMIA }, { timeout: 4000 }));
    const panell = await within(ranura).findByTestId('panell-edicio-taxonomia', {}, { timeout: 4000 });
    fireEvent.click(within(panell).getAllByRole('checkbox')[0]);

    // 1. «Tornar a la pàgina» pregunta; «Continuar editant» hi resta.
    fireEvent.click(within(screen.getByTestId('barra-edicio-en-lloc')).getByRole('button', { name: TE.botoTornarPagina }));
    expect(screen.getByText(TE.preguntaDescart)).toBeTruthy();
    fireEvent.click(screen.getByRole('button', { name: TE.continuaEditant }));
    expect(screen.getByTestId('doble-editor')).toBeTruthy();

    // 2. Actualitzar desa el text però no ix sol: torna a preguntar.
    await act(async () => {
      fireEvent.click(screen.getByRole('button', { name: 'Actualitzar al Mur' }));
    });
    expect(screen.getByText(TE.preguntaDescart)).toBeTruthy();
    expect(screen.getByTestId('doble-editor')).toBeTruthy();

    // 3. «Eixir sense desar» descarta la taxonomia i torna a la pàgina.
    fireEvent.click(screen.getByRole('button', { name: TE.eixSenseDesar }));
    await waitFor(() => expect(screen.queryByTestId('doble-editor')).toBeNull());
  });

  test('P2-2 · després de desar, tancar i tornar a obrir el panell dins del mateix editor parteix del que s’ha desat', async () => {
    estatProva.actualitzaTaxonomia = vi.fn(async (idPagina, payload) => ({ overlay: { ...payload, idPagina, versio: (payload.versio || 0) + 1 } }));
    comSocDePoble({ esSuperadmin: true, nivell: 'aal2' });
    render(
      <ValorDeNotes value={notesEnLloc()}>
        <TextSection page={PAGE_COPY.descarregues} pageKey="descarregues" />
      </ValorDeNotes>
    );
    fireEvent.click(screen.getByRole('button', { name: 'Editar' }));
    expect(await screen.findByTestId('doble-editor')).toBeTruthy();
    const ranura = screen.getByTestId('ranura-edicio-avancada');
    const obri = async () => {
      fireEvent.click(await within(ranura).findByRole('button', { name: BOTO_TAXONOMIA }, { timeout: 4000 }));
      return within(ranura).findByTestId('panell-edicio-taxonomia', {}, { timeout: 4000 });
    };
    const tematiques = (panell) => within(within(panell).getByText(TX.taxonomiaV26EditorCategoriesTematiques).closest('fieldset')).getAllByRole('checkbox');
    let panell = await obri();
    const index = tematiques(panell).findIndex((casella) => !casella.checked);
    expect(index).toBeGreaterThanOrEqual(0);
    fireEvent.click(tematiques(panell)[index]);
    await act(async () => {
      fireEvent.click(within(panell).getByRole('button', { name: TX.taxonomiaV26EditorDesar }));
    });
    expect(await within(panell).findByText(TX.taxonomiaV26EditorDesatOk)).toBeTruthy();
    expect(estatProva.actualitzaTaxonomia).toHaveBeenCalledTimes(1);
    expect(estatProva.actualitzaTaxonomia.mock.calls[0][0]).toBe('page/descarregues');

    // Tanca amb el botó del control (aria-expanded) i torna a obrir: la casella desada continua marcada.
    fireEvent.click(within(ranura).getAllByRole('button', { name: TX.taxonomiaV26EditorBotoTancar })[0]);
    await waitFor(() => expect(within(ranura).queryByTestId('panell-edicio-taxonomia')).toBeNull());
    panell = await obri();
    expect(tematiques(panell)[index].checked).toBe(true);
    // Després de desar, eixir no pregunta res.
    fireEvent.click(within(screen.getByTestId('barra-edicio-en-lloc')).getByRole('button', { name: TE.botoTornarPagina }));
    await waitFor(() => expect(screen.queryByTestId('doble-editor')).toBeNull());
  });

  test('el ganxo només dona taxonomiaEnLloc amb l’editor obert i superadmin AAL2', () => {
    const vistos = [];
    function Sonda() {
      const r = useEdicioEnLlocDeLaPagina({ tipus: 'pagina', pageKey: 'descarregues' }, { clau: 'descarregues' });
      vistos.push(r.taxonomiaEnLloc);
      return r.edicio.editarVisible ? <button type="button" onClick={r.edicio.onEdit}>Editar</button> : null;
    }
    comSocDePoble({ esSuperadmin: true, nivell: 'aal2' });
    render(<Sonda />);
    expect(vistos.at(-1)).toBe(false);
    fireEvent.click(screen.getByRole('button', { name: 'Editar' }));
    expect(vistos.at(-1)).toBe(true);
  });

  test('política segura intacta per a superadmin AAL2: una fila UUID del Mur continua a /notes', () => {
    const obertes = [];
    function SondaPublicacio({ item }) {
      const res = useEdicioEnLloc({ tipus: 'publicacio', sectionId: 'mur', item, onObriEnLloc: (d) => obertes.push(d) });
      return res.editarVisible ? <button type="button" onClick={res.onEdit}>Editar</button> : null;
    }
    estatProva.currentUser = { id: '0001', full_name: 'Javi Llinares' };
    estatProva.esSuperadmin = true;
    estatProva.nivell = 'aal2';
    estatProva.actor = { tipus: 'entitat', id: 'rentonar', nom: 'El Rentonar', slug: 'rentonar' };
    estatProva.actorType = 'entitat';
    estatProva.actorId = 'rentonar';
    estatProva.memberships = [{ id: 'rentonar', slug: 'rentonar', name: 'El Rentonar', role: 'admin' }];
    const uuid = '0f1e2d3c-4b5a-4968-8778-695a4b3c2d1e';
    render(<SondaPublicacio item={{ id: uuid, author_org_id: 'rentonar', title: 'Fila UUID' }} />);
    fireEvent.click(screen.getByRole('button', { name: 'Editar' }));
    expect(obertes).toHaveLength(0);
    expect(estatProva.navigate.mock.calls[0][0]).toContain(`nota=publicacio%3Amur%3A${uuid}`);
  });
});

/* D5 · El tancament ESTÀTIC dels imports de l'edició en el mateix lloc no porta el control, el panell ni el seu
   diccionari: els baixa (import()) només qui els pinta, superadmin AAL2. */
const ARREL = process.cwd();
const SRC = path.join(ARREL, 'src');
const IMPORT_ESTATIC = /\b(?:import|export)\s+(?:[\w*{}\s,$]+?\s+from\s+)?['"]([^'"\n]+)['"]/g;
const EXTENSIONS = ['', '.js', '.jsx', '/index.js', '/index.jsx'];
const senseComentaris = (codi) => codi.replace(/\/\*[\s\S]*?\*\//g, '').replace(/^\s*\/\/.*$/gm, '');
function resol(des, especificador) {
  const base = especificador.startsWith('@/') ? path.join(SRC, especificador.slice(2))
    : especificador.startsWith('.') ? path.resolve(path.dirname(des), especificador) : null;
  if (!base || especificador.includes('?')) return null;
  for (const ext of EXTENSIONS) {
    const cami = base + ext;
    try { if (fs.statSync(cami).isFile()) return cami; } catch { /* el següent */ }
  }
  return null;
}
function tancamentEstatic(entradaRel) {
  const entrada = path.join(ARREL, entradaRel);
  const vistos = new Set([entrada]);
  const pendents = [entrada];
  while (pendents.length) {
    const fitxer = pendents.pop();
    for (const [, especificador] of senseComentaris(fs.readFileSync(fitxer, 'utf8')).matchAll(IMPORT_ESTATIC)) {
      const fill = resol(fitxer, especificador);
      if (fill && !vistos.has(fill)) { vistos.add(fill); pendents.push(fill); }
    }
  }
  return new Set([...vistos].map((f) => path.relative(ARREL, f).split(path.sep).join('/')));
}

describe('D5 · tall 3: el control de taxonomia de l’editor en el mateix lloc és un tros diferit', () => {
  const NOMES_AAL2 = [
    'src/sections/taxonomia/ControlEdicioTaxonomia.jsx',
    'src/sections/taxonomia/PanellEdicioTaxonomia.jsx',
    'src/data/taxonomia/i18nTaxonomiaV26.js'
  ];
  test.each([
    'src/sections/notes/PublicacioEditable.jsx',
    'src/sections/text/EdicioDePaginaEnLloc.jsx',
    'src/sections/detail/EdicioDePublicacioEnLloc.jsx',
    'src/hooks/useEdicioEnLlocDeLaPagina.js',
    'src/sections/detail/ItemDetailSection.jsx'
  ])('%s no porta estàticament el control, el panell ni el diccionari de taxonomia', (entrada) => {
    const tancament = tancamentEstatic(entrada);
    expect(NOMES_AAL2.filter((rel) => tancament.has(rel))).toEqual([]);
  });
  test('PublicacioEditable el demana amb import() (sanitat del recorregut)', () => {
    const codi = senseComentaris(fs.readFileSync(path.join(SRC, 'sections/notes/PublicacioEditable.jsx'), 'utf8'));
    expect(codi).toMatch(/lazyRoute\(\(\) => import\('\.\.\/taxonomia\/ControlEdicioTaxonomia\.jsx'\)\)/);
  });
});
