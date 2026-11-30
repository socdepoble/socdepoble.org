/**
 * v1.2.29 · KIT_M3D v3 (F7 + e_3e6377e8 + Passada 2 76a7e704 + e_d94e69f3) · Fixació en entrar,
 * època monòtona de sessió compromesa (`A -> B -> A`) i puresa React 18 concurrent per a `PublicacioEditable`.
 * v1.2.29 · Costura final (M3D, Mestre 261130_1257) · Proves reforçades perquè cadascuna caiga sense el mecanisme
 * que acredita (mutacions documentades al lliurament): sense cap grep del codi font.
 *
 * Acredita, sota `<StrictMode>` (i 2f també sense):
 * 1. Fixació en entrar d'`item` i de `taxonomia` (`idPagina`). La reserva `: taxonomiaRebuda` fa que cap render
 *    de l'editor veja la ranura buida quan arriba l'autoritat o canvia la pàgina, i la ranura és la mateixa
 *    en totes les passades (abans i després del `useLayoutEffect` que la fixa).
 * 2. `alDia` (`versioAlMur`) cert després de publicar al mateix tic (2a-2d); un ACK d'`A` arribat quan ja s'és a `B`
 *    no toca `B` ni ix (2e); un ACK tardà després d'`A -> B -> A` tampoc (2f, en el mateix lloc i a
 *    `/notes?retorn=`); un render no compromés (transició suspesa) o un amagar/mostrar de Suspense NO obrin
 *    època nova i l'ACK legítim sí que compta (2g); restaurar des de l'historial sí que l'obri (2h): l'ACK vell no
 *    ix, però deixa `alMur` = el que s'ha enviat i `alDia` fals (M3D-R1-01), també en cadena (2h bis).
 * 3. Transició concurrent suspesa avortada (`A -> B suspés -> A`): l'esborrany d'`A` sobreviu; gestos d'`escriu`
 *    en el desmuntatge d'`A` o tardans amb l'`id` d'`A` no contaminen `B`. La branca `: previ` d'`escriu` és
 *    defensiva: amb el Sincronitzador primer, cap ordre de la cua d'actualitzacions de React 18 hi arriba.
 * 4. Un render avortat (doble invocació de `<StrictMode>` + suspensió) no contamina `viva.current`: es publica
 *    l'esborrany d'`A`, `alDia` passa a cert i, en el canvi real a `B`, el `useLayoutEffect` de l'editor ja
 *    escriu sobre `B` (el Sincronitzador va primer). Cap `console.error`.
 */
import { Fragment, StrictMode, Suspense, startTransition, useContext, useLayoutEffect, useState } from 'react';
import { act, cleanup, render, screen, within } from '@testing-library/react';
import { afterEach, describe, expect, test, vi } from 'vitest';
import { NotesContext } from './objectesDeContext.js';

const mockEditor = vi.hoisted(() => ({
  ctx: null,
  nota: null,
  onLayout: null,
  onCleanupLayout: null,
  ranuraTaxonomia: null,
  renders: 0,
  rendersPerId: [],
  ranuresPerRender: [],
}));

const mockTaxonomia = vi.hoisted(() => ({
  renders: [],
  ultimesProps: null,
}));

const mockHistorial = vi.hoisted(() => ({ onRestaura: null }));

vi.mock('./NotesContext.jsx', async () => {
  const { NotesContext: Context } = await import('./objectesDeContext.js');
  return {
    useNotes: () => useContext(Context),
    ValorDeNotes: ({ value, children }) => <Context.Provider value={value}>{children}</Context.Provider>,
  };
});

vi.mock('./NotesEditor.jsx', async () => {
  const { NotesContext: Context } = await import('./objectesDeContext.js');
  return {
    default: function DobleNotesEditor({ activeNote }) {
      const ctx = useContext(Context);
      mockEditor.renders += 1;
      mockEditor.rendersPerId.push(activeNote?.id ?? null);
      mockEditor.ranuresPerRender.push({ id: activeNote?.id ?? null, ranura: ctx?.ranuraTaxonomiaEnLloc ?? null });
      mockEditor.ctx = ctx;
      mockEditor.nota = activeNote;
      mockEditor.ranuraTaxonomia = ctx?.ranuraTaxonomiaEnLloc ?? null;
      const alDia = ctx?.versioAlMur?.(activeNote);
      useLayoutEffect(() => {
        mockEditor.onLayout?.(ctx, activeNote);
        return () => {
          mockEditor.onCleanupLayout?.(ctx, activeNote);
        };
      });
      return (
        <div>
          <output data-testid="estat-nota">
            {`${activeNote?.title ?? ''}|${activeNote?.content ?? ''}|alDia:${String(alDia)}`}
          </output>
          <div data-testid="contenidor-taxonomia">{ctx?.ranuraTaxonomiaEnLloc ?? null}</div>
        </div>
      );
    },
  };
});

/* La barra real, sense canvis; només en guarda `onRestaura` per a poder restaurar mentre una publicació vola (2h). */
vi.mock('./HistorialRevisionsBar.jsx', async (importOriginal) => {
  const real = await importOriginal();
  return {
    ...real,
    HistorialRevisionsBar: function HistorialRevisionsBarAmbEspia(props) {
      mockHistorial.onRestaura = props.onRestaura;
      return <real.HistorialRevisionsBar {...props} />;
    },
  };
});

vi.mock('../taxonomia/ControlEdicioTaxonomia.jsx', () => ({
  default: function DobleControlEdicioTaxonomia(props) {
    mockTaxonomia.renders.push({
      idPagina: props.idPagina,
      etiquetesInicials: props.etiquetesInicials,
      labelsActuals: props.labelsActuals,
    });
    mockTaxonomia.ultimesProps = props;
    return (
      <output data-testid="estat-taxonomia">
        {`${props.idPagina}|${(props.etiquetesInicials || []).join(',')}|${(props.labelsActuals || []).join(',')}`}
      </output>
    );
  },
}));

vi.mock('@/components/universal/NotificationContext.jsx', () => ({
  useToast: () => ({ showToast: vi.fn() }),
}));

vi.mock('../../app/contexts/useIdentitatOReserva.js', () => ({
  useIdentitatOReserva: () => ({ actor: { id: 'u-1', tipus: 'persona', nom: 'Anna' } }),
}));

vi.mock('../../hooks/useSuperadminEstable.js', () => ({
  useSuperadminEstable: () => ({ esSuperadmin: true, rolPendent: false }),
}));

import { MemoryRouter, useLocation } from '../../app/contexts/RouterContext';
import { PublicacioEditable } from './PublicacioEditable.jsx';
import { publicacioComANota } from './masDeLUsuari.js';

const UUID_A = '11111111-1111-4111-8111-111111111111';
const UUID_B = '22222222-2222-4222-8222-222222222222';
const ID_NOTA_A = `publicacio:mur:${UUID_A}`;
const ID_NOTA_B = `publicacio:mur:${UUID_B}`;

const ITEM_A = publicacioComANota({ id: UUID_A, title: 'Nota A', content: '<p>A</p>', author_user_id: 'u-1' }, 'mur');
const ITEM_B_V1 = publicacioComANota({ id: UUID_B, title: 'Nota B v1', content: '<p>Cos B v1</p>', author_user_id: 'u-1' }, 'mur');
const ITEM_B_V2 = publicacioComANota({ id: UUID_B, title: 'Nota B v2 fresc', content: '<p>Cos B v2 fresc</p>', author_user_id: 'u-1' }, 'mur');
const ITEM_B_V3 = publicacioComANota({ id: UUID_B, title: 'Nota B v3 post-A', content: '<p>Cos B v3 post-A</p>', author_user_id: 'u-1' }, 'mur');

const promesaInfinida = new Promise(() => {});
function Suspensor({ actiu }) {
  if (actiu) throw promesaInfinida;
  return null;
}

function VisorRuta() {
  const loc = useLocation();
  return <output data-testid="ruta-actual">{`${loc.pathname}${loc.search ? `?${loc.search}` : ''}`}</output>;
}

function creaBaseNotes(overrides = {}) {
  return {
    config: { dataMode: 'local' },
    scopeKey: 'ambit-m3d',
    t: (_clau, reserva) => reserva,
    notes: [],
    creaNota: vi.fn(async (input) => ({ ...input, revision: 0 })),
    updateNote: vi.fn(async (id, canvis, rev) => ({ id, ...canvis, revision: rev + 1 })),
    publishNote: vi.fn(async () => true),
    rebuigDePublicacio: () => null,
    ...overrides,
  };
}

/* La xarxa de publishNote: respon de seguida, o reté la resposta fins que la prova l'allibera (ACK tardà). */
function creaXarxa() {
  const pendents = [];
  let retenir = false;
  return {
    publishNote: vi.fn(() => (retenir ? new Promise((resol) => { pendents.push(resol); }) : Promise.resolve(true))),
    reten() { retenir = true; },
    deixa() { retenir = false; },
    allibera() { pendents.shift()(true); },
  };
}

const textNota = () => screen.getByTestId('estat-nota').textContent;

afterEach(() => {
  cleanup();
  mockEditor.ctx = null;
  mockEditor.nota = null;
  mockEditor.onLayout = null;
  mockEditor.onCleanupLayout = null;
  mockEditor.ranuraTaxonomia = null;
  mockEditor.renders = 0;
  mockEditor.rendersPerId = [];
  mockEditor.ranuresPerRender = [];
  mockTaxonomia.renders = [];
  mockTaxonomia.ultimesProps = null;
  mockHistorial.onRestaura = null;
});

describe('KIT_M3D v3 · PublicacioEditable: fixació en entrar, època A->B->A, escriu conservador i puresa concurrent', () => {
  test('(1 + Nit 1) Fixació en entrar i reserva immediata de taxonomia: cap render de l’editor amb la ranura buida, una sola ranura per pàgina', async () => {
    const base = creaBaseNotes();
    const ITEM_A_V1 = publicacioComANota({ id: UUID_A, title: 'Títol A v1', content: '<p>Cos A v1</p>', author_user_id: 'u-1' }, 'mur');
    const ITEM_A_V2 = publicacioComANota({ id: UUID_A, title: 'Títol A v2 fresc', content: '<p>Cos A v2 fresc</p>', author_user_id: 'u-1' }, 'mur');
    const ITEM_B_1 = publicacioComANota({ id: UUID_B, title: 'Títol B v1', content: '<p>Cos B v1</p>', author_user_id: 'u-1' }, 'mur');
    const ITEM_B_2 = publicacioComANota({ id: UUID_B, title: 'Títol B v2 fresc', content: '<p>Cos B v2 fresc</p>', author_user_id: 'u-1' }, 'mur');

    const taxP1V1 = { idPagina: 'pag-1', categoriesSistemaInicials: ['cultura'], etiquetesInicials: ['v1'], labelsActuals: ['L1'] };
    const taxP1V2 = { idPagina: 'pag-1', categoriesSistemaInicials: ['cultura'], etiquetesInicials: ['v2'], labelsActuals: ['L2'] };
    const taxP2V1 = { idPagina: 'pag-2', categoriesSistemaInicials: ['historia'], etiquetesInicials: ['p2'], labelsActuals: ['LP2'] };
    const onSurt = vi.fn();

    const arbre = (item, enLloc = null) => (
      <StrictMode>
        <MemoryRouter>
          <NotesContext.Provider value={base}>
            <PublicacioEditable item={item} enLloc={enLloc} />
          </NotesContext.Provider>
        </MemoryRouter>
      </StrictMode>
    );

    /* Pas A: munta sense taxonomia (`taxonomiaFixa === null`) i n'activa l'autoritat. Amb la reserva
       `: taxonomiaRebuda`, l'editor ja rep la ranura en el primer render (abans del useLayoutEffect que la fixa) i és
       la mateixa en la passada següent. */
    const { rerender } = render(arbre(ITEM_A_V1, { onSurt, taxonomia: null }));
    expect(mockEditor.ranuraTaxonomia).toBeNull();
    expect(screen.queryByTestId('estat-taxonomia')).toBeNull();

    mockEditor.ranuresPerRender = [];
    await act(async () => {
      rerender(arbre(ITEM_A_V1, { onSurt, taxonomia: taxP1V1 }));
      await vi.dynamicImportSettled();
    });
    expect(mockEditor.ranuresPerRender.length).toBeGreaterThanOrEqual(2);
    expect(mockEditor.ranuresPerRender.filter((r) => r.ranura === null)).toEqual([]);
    expect(new Set(mockEditor.ranuresPerRender.map((r) => r.ranura)).size).toBe(1);
    expect(textNota()).toBe('Títol A v1|<p>Cos A v1</p>|alDia:true');
    expect(screen.getByTestId('estat-taxonomia').textContent).toBe('pag-1|v1|L1');
    const primeraRanuraTax = mockEditor.ranuraTaxonomia;
    expect(primeraRanuraTax).toBeTruthy();

    /* Pas B: nou objecte amb el mateix `idPagina` (`taxP1V2`): es manté la referència i els valors fixats en entrar. */
    rerender(arbre(ITEM_A_V2, { onSurt, taxonomia: taxP1V2 }));
    expect(textNota()).toBe('Títol A v1|<p>Cos A v1</p>|alDia:true');
    expect(mockEditor.ranuraTaxonomia).toBe(primeraRanuraTax);
    expect(screen.getByTestId('estat-taxonomia').textContent).toBe('pag-1|v1|L1');

    /* Pas C: canvi d'`idPagina` (`pag-1 -> pag-2`) amb l'item B: l'editor de B no veu mai la ranura buida ni la de
       `pag-1`, i la de `pag-2` és la mateixa en totes les passades. */
    mockTaxonomia.renders = [];
    mockEditor.ranuresPerRender = [];
    rerender(arbre(ITEM_B_1, { onSurt, taxonomia: taxP2V1 }));
    await act(async () => { await vi.dynamicImportSettled(); });
    expect(textNota()).toBe('Títol B v1|<p>Cos B v1</p>|alDia:true');
    expect(screen.getByTestId('estat-taxonomia').textContent).toBe('pag-2|p2|LP2');
    expect(mockTaxonomia.renders.length).toBeGreaterThan(0);
    expect(mockTaxonomia.renders.every((r) => r.idPagina === 'pag-2')).toBe(true);
    const rendersDeB = mockEditor.ranuresPerRender.filter((r) => r.id === ID_NOTA_B);
    expect(rendersDeB.length).toBeGreaterThanOrEqual(2);
    expect(rendersDeB.filter((r) => r.ranura === null)).toEqual([]);
    expect(new Set(rendersDeB.map((r) => r.ranura)).size).toBe(1);
    const ranuraTaxP2 = mockEditor.ranuraTaxonomia;
    expect(ranuraTaxP2).not.toBe(primeraRanuraTax);

    /* Un refresc amb el mateix `pag-2` conserva la referència fixada. */
    rerender(arbre(ITEM_B_2, { onSurt, taxonomia: { ...taxP2V1, labelsActuals: ['LP2-recalculat'] } }));
    expect(textNota()).toBe('Títol B v1|<p>Cos B v1</p>|alDia:true');
    expect(mockEditor.ranuraTaxonomia).toBe(ranuraTaxP2);
    expect(screen.getByTestId('estat-taxonomia').textContent).toBe('pag-2|p2|LP2');

    /* Pas D: pèrdua d'autoritat (`taxonomia: null`) buida la ranura immediatament. */
    rerender(arbre(ITEM_B_2, { onSurt, taxonomia: null }));
    expect(mockEditor.ranuraTaxonomia).toBeNull();
    expect(screen.queryByTestId('estat-taxonomia')).toBeNull();
  });

  test('(2a-2d) alDia cert després de publicar al mateix tic, també amb edicions en vol i després d’un canvi A -> B', async () => {
    const xarxa = creaXarxa();
    const base = creaBaseNotes({ publishNote: xarxa.publishNote });
    const arbre = (item, enLloc) => (
      <StrictMode>
        <MemoryRouter>
          <NotesContext.Provider value={base}>
            <PublicacioEditable item={item} enLloc={enLloc} />
          </NotesContext.Provider>
        </MemoryRouter>
      </StrictMode>
    );

    // 2a) Publicar al mateix tic del muntatge, sense editar:
    const onSurt2a = vi.fn();
    const { rerender } = render(arbre(ITEM_A, { onSurt: onSurt2a }));
    await act(async () => {
      expect(await mockEditor.ctx.publishNote({ ...mockEditor.nota })).toBe(true);
    });
    expect(textNota()).toBe('Nota A|<p>A</p>|alDia:true');
    expect(onSurt2a).toHaveBeenCalledTimes(1);
    expect(onSurt2a).toHaveBeenLastCalledWith({ desat: true });

    // 2b) Editar dos camps i publicar al mateix tic síncron, abans de cap re-render:
    const onSurt = vi.fn();
    rerender(arbre(ITEM_A, { onSurt }));
    await act(async () => {
      mockEditor.ctx.setLocalNoteField(ID_NOTA_A, 'title', 'Nota A editada al tic');
      mockEditor.ctx.setLocalNoteField(ID_NOTA_A, 'content', '<p>Cos A al tic</p>');
      expect(await mockEditor.ctx.publishNote()).toBe(true);
    });
    expect(textNota()).toBe('Nota A editada al tic|<p>Cos A al tic</p>|alDia:true');
    expect(base.publishNote).toHaveBeenLastCalledWith(
      expect.objectContaining({ title: 'Nota A editada al tic', content: '<p>Cos A al tic</p>' })
    );
    expect(onSurt).toHaveBeenCalledTimes(1);

    // 2c) Una edició mentre la publicació vola (mateixa època) deixa alDia fals fins a la publicació següent:
    xarxa.reten();
    let enVol;
    act(() => {
      mockEditor.ctx.setLocalNoteField(ID_NOTA_A, 'title', 'Versió enviada');
      enVol = mockEditor.ctx.publishNote();
    });
    expect(textNota()).toBe('Versió enviada|<p>Cos A al tic</p>|alDia:false');
    act(() => {
      mockEditor.ctx.setLocalNoteField(ID_NOTA_A, 'title', 'Versió posterior en vol');
    });
    await act(async () => {
      xarxa.allibera();
      await enVol;
    });
    expect(textNota()).toBe('Versió posterior en vol|<p>Cos A al tic</p>|alDia:false');
    xarxa.deixa();
    await act(async () => {
      await mockEditor.ctx.publishNote();
    });
    expect(textNota()).toBe('Versió posterior en vol|<p>Cos A al tic</p>|alDia:true');

    // 2d) Canvi d'id (A -> B) i publicació immediata: alDia cert sobre B.
    rerender(arbre(ITEM_B_V1, { onSurt }));
    await act(async () => {
      mockEditor.ctx.setLocalNoteField(ID_NOTA_B, 'title', 'Nota B publicada al tic');
      await mockEditor.ctx.publishNote();
    });
    expect(textNota()).toBe('Nota B publicada al tic|<p>Cos B v1</p>|alDia:true');
  });

  test('(2e) ACK d’A arribat quan ja s’és a B: B conserva l’edició i la fixació, i no s’ix', async () => {
    const xarxa = creaXarxa();
    const base = creaBaseNotes({ publishNote: xarxa.publishNote });
    const onSurt = vi.fn();
    const arbre = (item) => (
      <StrictMode>
        <MemoryRouter>
          <NotesContext.Provider value={base}>
            <PublicacioEditable item={item} enLloc={{ onSurt }} />
          </NotesContext.Provider>
        </MemoryRouter>
      </StrictMode>
    );
    const { rerender } = render(arbre(ITEM_A));
    xarxa.reten();
    let promesaA;
    act(() => {
      mockEditor.ctx.setLocalNoteField(ID_NOTA_A, 'title', 'A enviat en vol');
      promesaA = mockEditor.ctx.publishNote();
    });

    rerender(arbre(ITEM_B_V1));
    act(() => {
      mockEditor.ctx.setLocalNoteField(ID_NOTA_B, 'title', 'Edició local viva de B');
    });
    rerender(arbre(ITEM_B_V2));
    expect(textNota()).toBe('Edició local viva de B|<p>Cos B v1</p>|alDia:false');

    await act(async () => {
      xarxa.allibera();
      await promesaA;
    });
    expect(textNota()).toBe('Edició local viva de B|<p>Cos B v1</p>|alDia:false');
    expect(onSurt).not.toHaveBeenCalled();

    rerender(arbre(ITEM_B_V3));
    expect(textNota()).toBe('Edició local viva de B|<p>Cos B v1</p>|alDia:false');
  });

  const MODES_ESTRICTE = [['<StrictMode>', StrictMode], ['sense StrictMode', Fragment]];

  test.each(MODES_ESTRICTE)('(2f · P2 #2 · en el mateix lloc, %s) ACK tardà d’A1 després d’A -> B -> A: A0 intacte, alDia cert i no s’ix; una publicació nova sí', async (_nom, Embolcall) => {
    const xarxa = creaXarxa();
    const base = creaBaseNotes({ publishNote: xarxa.publishNote });
    const onSurt = vi.fn();
    const arbre = (item) => (
      <Embolcall>
        <MemoryRouter>
          <NotesContext.Provider value={base}>
            <PublicacioEditable item={item} enLloc={{ onSurt }} />
          </NotesContext.Provider>
        </MemoryRouter>
      </Embolcall>
    );
    const { rerender } = render(arbre(ITEM_A));
    xarxa.reten();
    let promesaA1;
    act(() => {
      mockEditor.ctx.setLocalNoteField(ID_NOTA_A, 'title', 'A1 en vol');
      promesaA1 = mockEditor.ctx.publishNote();
    });
    expect(textNota()).toBe('A1 en vol|<p>A</p>|alDia:false');

    rerender(arbre(ITEM_B_V1));
    expect(textNota()).toBe('Nota B v1|<p>Cos B v1</p>|alDia:true');
    rerender(arbre(ITEM_A));
    expect(textNota()).toBe('Nota A|<p>A</p>|alDia:true');

    await act(async () => {
      xarxa.allibera();
      await promesaA1;
    });
    expect(textNota()).toBe('Nota A|<p>A</p>|alDia:true');
    expect(onSurt).not.toHaveBeenCalled();

    /* Control positiu: dins de la nova època d'A, una publicació nova sí que marca i ix. */
    xarxa.deixa();
    await act(async () => {
      mockEditor.ctx.setLocalNoteField(ID_NOTA_A, 'title', 'A2 sessió nova');
      await mockEditor.ctx.publishNote();
    });
    expect(textNota()).toBe('A2 sessió nova|<p>A</p>|alDia:true');
    expect(onSurt).toHaveBeenCalledTimes(1);
    expect(onSurt).toHaveBeenLastCalledWith({ desat: true });
  });

  test.each(MODES_ESTRICTE)('(2f · P2 #2 · /notes?retorn=/mur, %s) ACK tardà d’A1 després d’A -> B -> A: no navega; una publicació nova sí', async (_nom, Embolcall) => {
    const xarxa = creaXarxa();
    const base = creaBaseNotes({ publishNote: xarxa.publishNote });
    const arbre = (item) => (
      <Embolcall>
        <MemoryRouter rutaInicial="/notes?retorn=%2Fmur">
          <NotesContext.Provider value={base}>
            <PublicacioEditable item={item} enLloc={null} />
            <VisorRuta />
          </NotesContext.Provider>
        </MemoryRouter>
      </Embolcall>
    );
    const { rerender } = render(arbre(ITEM_A));
    expect(screen.getByTestId('ruta-actual').textContent).toBe('/notes?retorn=%2Fmur');

    xarxa.reten();
    let promesaA1;
    act(() => {
      mockEditor.ctx.setLocalNoteField(ID_NOTA_A, 'title', 'A1 ruta en vol');
      promesaA1 = mockEditor.ctx.publishNote();
    });
    rerender(arbre(ITEM_B_V1));
    rerender(arbre(ITEM_A));
    expect(textNota()).toBe('Nota A|<p>A</p>|alDia:true');

    await act(async () => {
      xarxa.allibera();
      await promesaA1;
    });
    expect(textNota()).toBe('Nota A|<p>A</p>|alDia:true');
    expect(screen.getByTestId('ruta-actual').textContent).toBe('/notes?retorn=%2Fmur');

    xarxa.deixa();
    await act(async () => {
      mockEditor.ctx.setLocalNoteField(ID_NOTA_A, 'title', 'A2 sessió nova');
      await mockEditor.ctx.publishNote();
    });
    expect(screen.getByTestId('ruta-actual').textContent).toBe('/mur');
  });

  test('(2g) Un render no compromés (transició suspesa cap a B) i un amagar/mostrar de Suspense no obrin època nova: l’ACK d’A compta', async () => {
    const xarxa = creaXarxa();
    const base = creaBaseNotes({ publishNote: xarxa.publishNote });
    const onSurt = vi.fn();
    let controla;
    function Escenari() {
      const [ui, setUi] = useState({ item: ITEM_A, suspen: false });
      controla = setUi;
      return (
        <StrictMode>
          <MemoryRouter>
            <NotesContext.Provider value={base}>
              <Suspense fallback={<p data-testid="suspens">Carregant…</p>}>
                <PublicacioEditable item={ui.item} enLloc={{ onSurt }} />
                <Suspensor actiu={ui.suspen} />
              </Suspense>
            </NotesContext.Provider>
          </MemoryRouter>
        </StrictMode>
      );
    }
    render(<Escenari />);
    xarxa.reten();
    let promesaA1;
    act(() => {
      mockEditor.ctx.setLocalNoteField(ID_NOTA_A, 'title', 'A1 en vol');
      promesaA1 = mockEditor.ctx.publishNote();
    });

    /* Render de B que no es compromet: la transició suspén i es queda la vista d'A. */
    mockEditor.rendersPerId = [];
    act(() => {
      startTransition(() => {
        controla({ item: ITEM_B_V1, suspen: true });
      });
    });
    expect(mockEditor.rendersPerId).toContain(ID_NOTA_B);
    expect(textNota()).toBe('A1 en vol|<p>A</p>|alDia:false');

    /* Suspensió síncrona: Suspense amaga l'arbre (en desfà els layout effects) i, en tornar, els refà. */
    act(() => {
      controla({ item: ITEM_A, suspen: true });
    });
    expect(screen.getByTestId('suspens')).toBeTruthy();
    act(() => {
      controla({ item: ITEM_A, suspen: false });
    });
    expect(screen.queryByTestId('suspens')).toBeNull();
    expect(textNota()).toBe('A1 en vol|<p>A</p>|alDia:false');

    await act(async () => {
      xarxa.allibera();
      await promesaA1;
    });
    expect(textNota()).toBe('A1 en vol|<p>A</p>|alDia:true');
    expect(onSurt).toHaveBeenCalledTimes(1);
    expect(onSurt).toHaveBeenLastCalledWith({ desat: true });
  });

  /* v1.2.29 · Costura final (M3D-R1-01, Mestre 261130_1257) · Al Mur queda A1, no la restaurada: l'ACK vell no ix
     ni navega (protecció M3D), però deixa alMur = A1 i la pastilla no diu «publicat». «Tornar» pregunta. */
  test('(2h · M3D-R1-01) Restaurar des de l’historial mentre una publicació vola obri època nova: l’ACK vell no ix, però alDia queda fals', async () => {
    const xarxa = creaXarxa();
    const base = creaBaseNotes({ publishNote: xarxa.publishNote });
    const onSurt = vi.fn();
    render(
      <StrictMode>
        <MemoryRouter>
          <NotesContext.Provider value={base}>
            <PublicacioEditable item={ITEM_A} enLloc={{ onSurt }} />
          </NotesContext.Provider>
        </MemoryRouter>
      </StrictMode>
    );
    xarxa.reten();
    let promesaA1;
    act(() => {
      mockEditor.ctx.setLocalNoteField(ID_NOTA_A, 'title', 'A1 abans de restaurar');
      promesaA1 = mockEditor.ctx.publishNote();
    });
    expect(textNota()).toBe('A1 abans de restaurar|<p>A</p>|alDia:false');

    act(() => {
      mockHistorial.onRestaura();
    });
    expect(textNota()).toBe('Nota A|<p>A</p>|alDia:true');

    await act(async () => {
      xarxa.allibera();
      await promesaA1;
    });
    /* El servidor ha rebut A1. */
    expect(xarxa.publishNote).toHaveBeenCalledTimes(1);
    expect(xarxa.publishNote).toHaveBeenLastCalledWith(expect.objectContaining({ id: ID_NOTA_A, title: 'A1 abans de restaurar' }));
    expect(textNota()).toBe('Nota A|<p>A</p>|alDia:false');
    expect(onSurt).not.toHaveBeenCalled();

    /* «Tornar a la pàgina» ja no ix sol: pregunta abans de descartar la restaurada. */
    expect(screen.queryByTestId('barra-descart-canvis')).toBeNull();
    act(() => {
      within(screen.getByTestId('barra-edicio-en-lloc')).getByRole('button').click();
    });
    expect(screen.getByTestId('barra-descart-canvis')).toBeTruthy();
    expect(onSurt).not.toHaveBeenCalled();

    /* Control positiu: publicar la versió restaurada sí que la marca al Mur i ix. */
    xarxa.deixa();
    await act(async () => {
      await mockEditor.ctx.publishNote();
    });
    expect(xarxa.publishNote).toHaveBeenLastCalledWith(expect.objectContaining({ id: ID_NOTA_A, title: 'Nota A' }));
    expect(textNota()).toBe('Nota A|<p>A</p>|alDia:true');
    expect(onSurt).toHaveBeenCalledTimes(1);
    expect(onSurt).toHaveBeenLastCalledWith({ desat: true });
  });

  /* v1.2.29 · Costura final (M3D-R1-01) · Una cadena de restauracions és la mateixa clau: l'ACK d'A1 tampoc no hi menteix.
     Un cicle A -> B -> A abans de restaurar, en canvi, és una sessió nova (política de 2f): l'ACK vell no hi toca res. */
  test('(2h bis · M3D-R1-01) Dues restauracions seguides amb A1 en vol: alDia fals; A -> B -> A i restaurar: l’ACK vell no toca res', async () => {
    const xarxa = creaXarxa();
    const base = creaBaseNotes({ publishNote: xarxa.publishNote });
    const onSurt = vi.fn();
    const arbre = (item) => (
      <StrictMode>
        <MemoryRouter>
          <NotesContext.Provider value={base}>
            <PublicacioEditable item={item} enLloc={{ onSurt }} />
          </NotesContext.Provider>
        </MemoryRouter>
      </StrictMode>
    );
    const { rerender } = render(arbre(ITEM_A));
    xarxa.reten();
    let promesaA1;
    act(() => {
      mockEditor.ctx.setLocalNoteField(ID_NOTA_A, 'title', 'A1 cadena');
      promesaA1 = mockEditor.ctx.publishNote();
    });
    act(() => {
      mockHistorial.onRestaura();
    });
    act(() => {
      mockHistorial.onRestaura();
    });
    expect(textNota()).toBe('Nota A|<p>A</p>|alDia:true');
    await act(async () => {
      xarxa.allibera();
      await promesaA1;
    });
    expect(textNota()).toBe('Nota A|<p>A</p>|alDia:false');
    expect(onSurt).not.toHaveBeenCalled();

    /* Sessió nova d'A (A -> B -> A) i restauració: l'ACK d'A2, enviat abans del cicle, no marca res. */
    act(() => {
      mockEditor.ctx.setLocalNoteField(ID_NOTA_A, 'title', 'A2 abans del cicle');
    });
    let promesaA2;
    act(() => {
      promesaA2 = mockEditor.ctx.publishNote();
    });
    rerender(arbre(ITEM_B_V1));
    rerender(arbre(ITEM_A));
    act(() => {
      mockHistorial.onRestaura();
    });
    expect(textNota()).toBe('Nota A|<p>A</p>|alDia:true');
    await act(async () => {
      xarxa.allibera();
      await promesaA2;
    });
    expect(textNota()).toBe('Nota A|<p>A</p>|alDia:true');
    expect(onSurt).not.toHaveBeenCalled();
  });

  test('(3 · P2 #1) Transició concurrent suspesa avortada (A -> B suspés -> A) i gestos d’escriu en el canvi d’item', () => {
    const base = creaBaseNotes({ config: { dataMode: 'remote' } });
    const ITEM_A3 = publicacioComANota({ id: UUID_A, title: 'Nota A', content: '<p>A</p>', author_user_id: 'u-1' }, 'mur');
    const ITEM_B3 = publicacioComANota({ id: UUID_B, title: 'Nota B', content: '<p>B</p>', author_user_id: 'u-1' }, 'mur');

    let controla;
    function EscenariConcurrent() {
      const [estatUI, setEstatUI] = useState({ item: ITEM_A3, suspen: false });
      controla = setEstatUI;
      return (
        <StrictMode>
          <MemoryRouter>
            <NotesContext.Provider value={base}>
              <Suspense fallback={<p>Carregant…</p>}>
                <PublicacioEditable item={estatUI.item} />
                <Suspensor actiu={estatUI.suspen} />
              </Suspense>
            </NotesContext.Provider>
          </MemoryRouter>
        </StrictMode>
      );
    }

    render(<EscenariConcurrent />);
    const ctxA = mockEditor.ctx;

    act(() => {
      ctxA.setLocalNoteField(ID_NOTA_A, 'title', 'Esborrany previ A');
    });
    expect(textNota()).toBe('Esborrany previ A|<p>A</p>|alDia:false');

    act(() => {
      startTransition(() => {
        controla({ item: ITEM_B3, suspen: true });
      });
    });

    act(() => {
      ctxA.setLocalNoteField(ID_NOTA_A, 'content', '<p>Cos A preservat</p>');
      controla({ item: ITEM_A3, suspen: false });
    });
    expect(textNota()).toBe('Esborrany previ A|<p>Cos A preservat</p>|alDia:false');

    /* Quan l'item canvia d'A a B de debò, un gest d'escriu disparat en el cleanup de desmuntatge
       d'<NotesEditor key="A" /> (abans que el Sincronitzador fixe B) o un gest tardà amb l'id d'A no contaminen B. */
    let cridesCleanup = 0;
    mockEditor.onCleanupLayout = (ctxAnterior, notaAnterior) => {
      if (notaAnterior?.id === ID_NOTA_A) {
        cridesCleanup += 1;
        ctxAnterior.setLocalNoteField(ID_NOTA_A, 'title', 'Flush de desmuntatge d’A');
      }
    };

    act(() => {
      controla({ item: ITEM_B3, suspen: false });
    });
    expect(cridesCleanup).toBeGreaterThanOrEqual(1);
    expect(textNota()).toBe('Nota B|<p>B</p>|alDia:true');

    act(() => {
      ctxA.setLocalNoteField(ID_NOTA_A, 'title', 'Intent tardà sobre A');
      mockEditor.ctx.setLocalNoteField(ID_NOTA_B, 'title', 'Nota B');
    });
    expect(textNota()).toBe('Nota B|<p>B</p>|alDia:true');
  });

  test('(4 · Nit 2) Render avortat sota <StrictMode>: es publica l’esborrany viu d’A i queda al dia; el canvi real a B escriu sobre B des del layout; cap console.error', async () => {
    const espiaConsoleError = vi.spyOn(console, 'error').mockImplementation(() => {});
    try {
      const base = creaBaseNotes();
      let lecturesDeTitolBEnRender = 0;
      const rawB = { id: UUID_B, content: '<p>B</p>', author_user_id: 'u-1' };
      Object.defineProperty(rawB, 'title', {
        enumerable: true,
        get() {
          lecturesDeTitolBEnRender += 1;
          return 'B en render avortat';
        },
      });
      const ITEM_A4 = publicacioComANota({ id: UUID_A, title: 'A inicial', content: '<p>A</p>', author_user_id: 'u-1' }, 'mur');
      const ITEM_B4 = publicacioComANota(rawB, 'mur');

      let controla;
      function ArbreStrictAmbSuspens() {
        const [ui, setUi] = useState({ item: ITEM_A4, suspen: false });
        controla = setUi;
        return (
          <StrictMode>
            <MemoryRouter>
              <NotesContext.Provider value={base}>
                <Suspense fallback={<p data-testid="suspens">Carregant…</p>}>
                  <PublicacioEditable item={ui.item} />
                  <Suspensor actiu={ui.suspen} />
                </Suspense>
              </NotesContext.Provider>
            </MemoryRouter>
          </StrictMode>
        );
      }

      render(<ArbreStrictAmbSuspens />);
      /* En <StrictMode> de desenvolupament, el muntatge d'A invoca el render de l'editor dues vegades. */
      expect(mockEditor.renders).toBeGreaterThanOrEqual(2);
      expect(textNota()).toBe('A inicial|<p>A</p>|alDia:true');

      act(() => {
        mockEditor.ctx.setLocalNoteField(ID_NOTA_A, 'title', 'Esborrany viu A abans de render fallit');
      });
      const ctxViuA = mockEditor.ctx;

      /* Transició cap a B: el cos de PublicacioEditable es renderitza amb B (doble invocació StrictMode) però
         s'avorta en suspendre <Suspensor /> abans del commit. */
      lecturesDeTitolBEnRender = 0;
      act(() => {
        startTransition(() => {
          controla({ item: ITEM_B4, suspen: true });
        });
      });
      expect(lecturesDeTitolBEnRender).toBeGreaterThanOrEqual(1);

      await act(async () => {
        expect(await ctxViuA.publishNote()).toBe(true);
      });
      /* S'ha enviat l'esborrany viu d'A, mai les dades del render no compromés de B, i la vista d'A queda al dia. */
      expect(base.publishNote).toHaveBeenCalledTimes(1);
      expect(base.publishNote).toHaveBeenLastCalledWith(
        expect.objectContaining({ id: ID_NOTA_A, title: 'Esborrany viu A abans de render fallit' })
      );
      expect(textNota()).toBe('Esborrany viu A abans de render fallit|<p>A</p>|alDia:true');

      /* Canvi real a B: el useLayoutEffect de l'editor de B ja escriu sobre B (el Sincronitzador va primer). */
      let aplicatEnLayout = false;
      mockEditor.onLayout = (ctx, activeNote) => {
        if (!aplicatEnLayout && activeNote.id === ID_NOTA_B) {
          aplicatEnLayout = true;
          ctx.setLocalNoteField(activeNote.id, 'title', 'B editat des de useLayoutEffect');
        }
      };

      act(() => {
        controla({ item: ITEM_B4, suspen: false });
      });
      expect(aplicatEnLayout).toBe(true);
      expect(textNota()).toBe('B editat des de useLayoutEffect|<p>B</p>|alDia:false');
      expect(espiaConsoleError).not.toHaveBeenCalled();
    } finally {
      espiaConsoleError.mockRestore();
    }
  });
});
