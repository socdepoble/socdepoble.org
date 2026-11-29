/**
 * ConnexioLectorRss.sprint5.v1229.test.jsx — Sprint 5 v1.2.29 · IDEA-455.
 *
 * Verifica el prototip de Lector RSS per a publicacions guardades des de `/connectar`:
 *   1. Immutabilitat de l'obra original (cap editor, cap `contenteditable`, `tira` = `lastElementChild`).
 *   2. Directiva de Dignitat Humana: cap categorització ni panell RSS sobre perfils de `persona`.
 *   3. Privacitat RGPD (`data-sdp-privat="true"`, `translate="no"`, `data-sdp-no-locutar="true"`,
 *      zero encapçalaments interns que contaminen l'Índex).
 *   4. Classificació personal reactiva (`fontUnicaTaxonomia`, `categoriesPoble`, `etiquetesPoble`,
 *      icona `<Check>` C18 en píndoles seleccionades).
 *   5. Derivació d'esborrany independent citant la font sense doble escapament HTML, bloquejada
 *      tant per `origen.drets` com per `item.copyright` viu amb `©`.
 *   6. Detecció de marcador existent (incloent àlies `/iaia` -> `/anima` i mode remot `resolveNote`)
 *      i lectura ràpida neta sense segon botó primari a `/connectar`.
 */
import React from 'react';
import { act, cleanup, fireEvent, render, screen, within } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import '../../../tests/helpers/diccionaris.js';

const mocks = vi.hoisted(() => ({
  navigate: vi.fn(),
  toast: vi.fn(),
  user: { id: 'U-1' },
  language: 'ca',
  t: (_, reserva) => reserva,
  search: 'sectionId=mur&item_id=cronica-pedra-seca&objecte=publicacio&ruta=%2Fmur%2Fcronica-pedra-seca',
  mur: null,
  core: { status: 'ready', towns: [], personalitzacio: null },
  media: { status: 'ready', mediaItems: [] },
  identitat: { actor: { tipus: 'persona', id: 'U-1', nom: 'Marta' }, identitats: [] },
  notesCtx: null,
}));

vi.mock('../../app/contexts/RouterContext', () => ({
  useNavigate: () => mocks.navigate,
  useSearchParams: () => [new URLSearchParams(mocks.search), vi.fn()],
  Link: ({ to, children, ...rest }) => React.createElement('a', { href: to, ...rest }, children),
}));
vi.mock('@/components/universal/NotificationContext.jsx', () => ({
  useToast: () => ({ showToast: mocks.toast }),
}));
vi.mock('../../app/contexts/UIContext', () => ({
  useUIActions: () => ({ t: mocks.t, language: mocks.language }),
  useUIStateOpcional: () => ({ language: mocks.language }),
}));
vi.mock('../../app/contexts/UIContext.jsx', () => ({
  useUIActions: () => ({ t: mocks.t, language: mocks.language }),
  useUIStateOpcional: () => ({ language: mocks.language }),
}));
vi.mock('../../app/contexts/SessionContext.jsx', () => ({
  useSession: () => ({ currentUser: mocks.user }),
}));
vi.mock('../../app/contexts/SessionContext', () => ({
  useSession: () => ({ currentUser: mocks.user }),
}));
vi.mock('../../app/contexts/IdentitatContext.jsx', () => ({
  useIdentitat: () => mocks.identitat,
}));
vi.mock('./NotesContext.jsx', () => ({
  useNotes: () => mocks.notesCtx,
}));
vi.mock('./NotesDataContext', () => ({
  useNotesData: () => mocks.notesCtx,
}));
vi.mock('../mur/MurContext', () => ({
  useMur: () => mocks.mur,
}));
vi.mock('../../app/contexts/CoreContentContext', () => ({
  useCoreContent: () => mocks.core,
}));
vi.mock('../../app/contexts/CoreContentContext.jsx', () => ({
  useCoreContent: () => mocks.core,
}));
vi.mock('../multimedia/MultimediaContext', () => ({
  useMultimedia: () => mocks.media,
}));
vi.mock('../xat/XatContext.jsx', () => ({
  useXat: () => ({ chatThreads: [], cercaMembres: vi.fn().mockResolvedValue([]), status: 'ready', avis: null }),
}));

import { ConnexioDetall } from './ConnexioDetall.jsx';
import ConnectarSection from '../connectar/ConnectarSection.jsx';
import PanellCategoritzacioNotes from './PanellCategoritzacioNotes.jsx';
import {
  construeixEsborranyCitantFont,
  normalitzaRutaInternaComparacio,
  textosLectorRss5L,
  trobaConnexioGuardada,
} from './PanellLectorConnexioRss.jsx';
import fs from 'node:fs';
import path from 'node:path';

const POST_ORIGINAL = {
  id: 'cronica-pedra-seca',
  title: 'Crònica dels marges de pedra seca',
  author_name: 'Joan Ferrer',
  content: '<h2>Subtítol intern</h2><p>Els marges sostenen la muntanya i retenen la pluja.</p><img src="https://lh3.googleusercontent.com/a/avatar-extern.jpg" alt="Extern" />',
  created_at: '2026-10-12T09:00:00.000Z',
};

const ORIGEN_MUR = {
  tipus: 'connexio',
  sectionId: 'mur',
  itemId: 'cronica-pedra-seca',
  titol: 'Crònica dels marges de pedra seca',
  autorNom: 'Joan Ferrer',
  ruta: '/mur/cronica-pedra-seca',
  objecte: 'publicacio',
};

afterEach(() => {
  cleanup();
  mocks.language = 'ca';
  mocks.search = 'sectionId=mur&item_id=cronica-pedra-seca&objecte=publicacio&ruta=%2Fmur%2Fcronica-pedra-seca';
});

beforeEach(() => {
  vi.clearAllMocks();
  mocks.language = 'ca';
  mocks.mur = { status: 'ready', feedPosts: [POST_ORIGINAL], events: [], marketItems: [] };
  mocks.core = { status: 'ready', towns: [], personalitzacio: null };
  mocks.notesCtx = {
    noteFolders: [],
    notes: [],
    scopeKey: 'sprint5-test-scope',
    setLocalNoteField: vi.fn(),
    mouNota: vi.fn().mockResolvedValue(true),
    esborraNota: vi.fn().mockResolvedValue(true),
    compartirNota: vi.fn().mockResolvedValue(true),
    creaNota: vi.fn().mockResolvedValue({ id: 'esborrany-nou-1' }),
    resolveNote: vi.fn().mockResolvedValue(null),
    canCreate: true,
    potEsborrar: true,
    config: { dataMode: 'local' },
    status: 'ready',
    error: null,
    refresh: vi.fn(),
  };
});

describe('Sprint 5 · IDEA-455 · Vista Lector RSS net per a publicacions guardades', () => {
  it('mostra el marcador sincronitzat amb aïllament RGPD, zero h1..h6 interns, icona Check C18 i classificació reactiva', () => {
    const notaGuardada = {
      id: 'conn-1',
      title: ORIGEN_MUR.titol,
      folderId: 'f-connectats',
      categories: ['🌿 Natura i Patrimoni'],
      tags: ['marges'],
      content: '<p>Connectat.</p>',
      origen: ORIGEN_MUR,
    };

    const { container } = render(<ConnexioDetall nota={notaGuardada} />);

    expect(container.querySelector('.sdp-editor-shell-atomic')).toBeNull();
    expect(container.querySelector('[contenteditable]')).toBeNull();
    expect(container.querySelector('header.page-title h1')?.textContent).toBe(POST_ORIGINAL.title);
    expect(container.textContent).toContain('Els marges sostenen la muntanya');

    const tira = screen.getByRole('group', { name: 'Recopilació de la connexió' });
    expect(container.querySelector('article.content-wrapper')?.lastElementChild).toBe(tira);

    const lector = screen.getByTestId('lector-connexio-rss');
    expect(lector.getAttribute('data-sdp-privat')).toBe('true');
    expect(lector.getAttribute('translate')).toBe('no');
    expect(lector.getAttribute('data-sdp-no-locutar')).toBe('true');
    // Zero encapçalaments dins del panell per no contaminar l'Índex ni saltar nivells
    expect(within(lector).queryAllByRole('heading')).toHaveLength(0);

    // Píndola seleccionada porta icona SVG <Check> (WCAG 1.4.1 / C18)
    const btnTagActiva = within(lector).getByRole('button', { name: 'marges' });
    expect(btnTagActiva.getAttribute('aria-pressed')).toBe('true');
    expect(btnTagActiva.querySelector('svg')).not.toBeNull();

    const campEtiqueta = within(lector).getByLabelText('Etiqueta personal nova');
    fireEvent.change(campEtiqueta, { target: { value: 'pedra-viva' } });
    fireEvent.click(within(lector).getByRole('button', { name: 'Afegir etiqueta' }));

    expect(mocks.notesCtx.setLocalNoteField).toHaveBeenCalledWith('conn-1', 'tags', ['marges', 'pedra-viva']);
    expect(POST_ORIGINAL.tags).toBeUndefined();
  });

  it('Directiva de Dignitat Humana: mai no munta categorització ni panell RSS sobre un perfil de persona', () => {
    const notaPersona = {
      id: 'conn-persona',
      title: 'Pepa Soler',
      folderId: 'f-connectats',
      content: '<p>Perfil.</p>',
      origen: {
        tipus: 'connexio',
        sectionId: 'perfil',
        itemId: 'u1',
        titol: 'Pepa Soler',
        autorTipus: 'persona',
        ruta: '/gent/u1',
        objecte: 'persona',
      },
    };
    render(<ConnexioDetall nota={notaPersona} />);
    expect(screen.queryByTestId('lector-connexio-rss')).toBeNull();
  });

  it('bloqueja la derivació tant per origen.drets com per item.copyright viu (©) i evita doble escapament HTML', async () => {
    const notaOberta = {
      id: 'conn-cc',
      title: 'Llibre &quot;Pedra &amp; Calç&quot;',
      folderId: 'f-connectats',
      categories: ['🌿 Natura i Patrimoni'],
      tags: ['marges'],
      content: '<p>Connectat.</p>',
      origen: { ...ORIGEN_MUR, titol: '', drets: 'CC BY-SA 4.0' },
    };

    // L'original té el títol net; verifiquem també la funció pura quan cau a nota.title escapat
    const pur = construeixEsborranyCitantFont({
      nota: notaOberta,
      titolVisible: '',
      rutaOriginal: '/mur/llibre',
      autorOriginal: 'Joan Ferrer',
      idioma: 'ca',
    });
    expect(pur.title).toBe('Notes sobre: Llibre &quot;Pedra &amp; Calç&quot;');
    expect(pur.title).not.toContain('&amp;quot;');
    expect(pur.content).not.toContain('&amp;quot;');

    const { unmount } = render(<ConnexioDetall nota={notaOberta} />);
    await act(async () => {
      fireEvent.click(screen.getByRole('button', { name: 'Crear esborrany propi citant la font' }));
    });
    expect(mocks.notesCtx.creaNota).toHaveBeenCalledTimes(1);
    expect(mocks.notesCtx.creaNota.mock.calls[0][0].origen).toBeUndefined();
    expect(mocks.navigate).toHaveBeenCalledWith('/notes?nota=esborrany-nou-1');
    unmount();

    // Si l'autor actualitza en viu item.copyright a © (encara que nota.origen.drets estiga buit), es bloqueja!
    mocks.mur = {
      status: 'ready',
      feedPosts: [{ ...POST_ORIGINAL, copyright: '© Joan Ferrer. Tots els drets reservats' }],
      events: [],
      marketItems: [],
    };
    render(<ConnexioDetall nota={{ ...notaOberta, origen: { ...ORIGEN_MUR, drets: '' } }} />);
    expect(screen.queryByRole('button', { name: 'Crear esborrany propi citant la font' })).toBeNull();
    expect(screen.getByText(/tots els drets reservats \(©\)/i)).toBeTruthy();
  });

  it('a /connectar normalitza rutes (/iaia -> /anima i barres abans de ?), hidrata resums remots i obri lectura ràpida neta sense segon primari', () => {
    expect(normalitzaRutaInternaComparacio('/iaia', 'pagina')).toBe('/anima');
    expect(normalitzaRutaInternaComparacio('/disseny/?categoria=atles-2d', 'pagina')).toBe('/disseny?categoria=atles-2d');

    const existent = {
      id: 'conn-ja-guardada-7',
      title: POST_ORIGINAL.title,
      folderId: 'f-connectats',
      origen: ORIGEN_MUR,
    };
    expect(trobaConnexioGuardada([existent], ORIGEN_MUR)).toBe(existent);
    expect(trobaConnexioGuardada([{ ...existent, estat: 'arxiu' }], ORIGEN_MUR)).toBeNull();
    expect(trobaConnexioGuardada([{ ...existent, trashed: true }], ORIGEN_MUR)).toBeNull();
    const resumRemot = {
      id: 'rem-1',
      title: 'Resum remot',
      folderId: 'f-connectats',
      contentLoaded: false,
    };
    mocks.notesCtx.notes = [resumRemot];

    const { rerender, container } = render(<ConnectarSection />);
    expect(mocks.notesCtx.resolveNote).toHaveBeenCalledWith('rem-1');

    mocks.notesCtx.notes = [existent];
    rerender(<ConnectarSection />);

    const avisJaGuardada = screen.getByTestId('connectar-ja-guardada-lector');
    expect(avisJaGuardada.textContent).toContain('Ja tens esta publicació al teu lector de guardats');
    expect(within(avisJaGuardada).queryAllByRole('heading')).toHaveLength(0);

    fireEvent.click(within(avisJaGuardada).getByRole('button', { name: 'Obrir al lector de guardats' }));
    expect(mocks.navigate).toHaveBeenCalledWith('/notes?nota=conn-ja-guardada-7');

    // Obertura real del <details> no controlat, D3 imatges pròpies i absència d'encapçalament o segon botó primari
    const desplegableVista = screen.getByTestId('connectar-vista-lector-rss');
    expect(desplegableVista.hasAttribute('open')).toBe(false);
    desplegableVista.open = true;
    fireEvent(desplegableVista, new Event('toggle'));
    expect(desplegableVista.textContent).toContain('Els marges sostenen la muntanya');
    expect(within(desplegableVista).queryAllByRole('heading')).toHaveLength(0);
    const imgExterna = desplegableVista.querySelector('img');
    expect(imgExterna?.getAttribute('src') || '').not.toContain('googleusercontent.com');
    expect(desplegableVista.querySelector('.sdp-boto--primari')).toBeNull();
    expect(container.querySelectorAll('.sdp-boto--primari')).toHaveLength(1);
  });

  it.each(['ca', 'es', 'en', 'eu', 'gl'])('disposa de traducció 5L completa i zero alarmes en %s', (idioma) => {
    const tx = textosLectorRss5L(idioma);
    expect(tx.insigniaViu.length).toBeGreaterThan(10);
    expect(tx.derivaBoto.length).toBeGreaterThan(8);
    expect(tx.derivaError.length).toBeGreaterThan(10);
    expect(tx.jaGuardadaBoto.length).toBeGreaterThan(8);
    expect(JSON.stringify(tx)).not.toMatch(/(?:\u26A0|\u{1F6A8}|\u2620)/u);
  });

  it('IDEA-464 · unifica estil tàctil Pedra Seca (--sdp-touch, padding-inline --sdp-space-5 i contrast --sdp-text-titol / --sdp-accio-control) en categories i etiquetes', () => {
    const cssRss = fs.readFileSync(path.resolve(process.cwd(), 'src/css/diferit-lector-connexio-rss.css'), 'utf8');
    const cssModules = fs.readFileSync(path.resolve(process.cwd(), 'src/css/modules.css'), 'utf8');
    expect(cssRss).toMatch(/\.sdp-lector-rss__pindola\s*\{[^}]*min-block-size:\s*var\(--sdp-touch\)/);
    expect(cssRss).toMatch(/\.sdp-lector-rss__pindola\s*\{[^}]*padding:\s*var\(--sdp-space-2\)\s+var\(--sdp-space-5\)/);
    expect(cssModules).toMatch(/\.sdp-workspace-tag\s*\{[^}]*min-block-size:\s*var\(--sdp-touch\)/);
    expect(cssModules).toMatch(/\.sdp-workspace-tag\s*\{[^}]*padding:\s*var\(--sdp-space-2\)\s+var\(--sdp-space-5\)/);

    const { container } = render(<PanellCategoritzacioNotes scopeKey="sprint9-taxo-scope" />);
    const campCat = within(container).getByLabelText('Nova categoria pròpia');
    fireEvent.change(campCat, { target: { value: 'Horta Viva' } });
    fireEvent.click(within(container).getByRole('button', { name: 'Afegir categoria' }));
    const botoCat = within(container).getByRole('button', { name: 'Eliminar la categoria Horta Viva' });
    expect(botoCat.className).toBe('sdp-workspace-tag');
    expect(botoCat.querySelector('span')?.textContent).toBe('Horta Viva');
  });
});
