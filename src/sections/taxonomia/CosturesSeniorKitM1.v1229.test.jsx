/**
 * CosturesSeniorKitM1.v1229.test.jsx — Marató Nocturna IDEA-468 (Kit M1 · Peixet 2).
 *
 * Proves de regressió dels defectes caçats en l'auditoria d'Enginyeria Sènior:
 *   · F1: Zero contaminació d'estat creuada entre rutes a `useTaxonomiaPaginaOverlay` quan una vista
 *         canvia d'`idPagina` sense remuntar, sense cau negativa (una absència es torna a llegir),
 *         neteja en `.catch()`, clau composta amb `backendScope` i espera `host.quanLlest()` en fred.
 *   · F2: `PanellEdicioTaxonomia` no esborra edicions fetes en vol quan resol `lligTaxonomiaPagina`
 *         (però adopta la versió del servidor), avorta `AbortSignal` en desmuntar, marca `onBrut(true)`
 *         a `afigEtiquetaLliure` i rehidrata D4 local en reobrir.
 *   · F4: IDEA-387 · D4 — `oblidaTaxonomiaUsuari` buida `cauLocals` + `cauOverlays` via
 *         `subscriuOblitTaxonomia` i conserva `'taxonomia.pagines.local.v1'` al navegador.
 *
 * Absorció r30 (Carril 1): fora del lot la purga D4 en eixir, la cau negativa i la `geografiaInicial`
 * / `labelsActuals` derivades a TextSection, ItemDetailSection i DesignSection (revisió 13).
 * L'últim bloc són les proves de regressió dels retocs de l'integradora.
 */
import React, { useLayoutEffect } from 'react';
import { createRoot } from 'react-dom/client';
import { act, cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, test, vi } from 'vitest';

const doble = vi.hoisted(() => ({
  teCap: vi.fn(() => true),
  llig: vi.fn(async () => null),
  actualitza: vi.fn(),
  quanLlest: vi.fn(async () => {}),
  sessio: { esSuperadmin: true, nivell: 'aal2', currentUser: { id: 'admin-1' } },
  externalConfig: null
}));

vi.mock('../../host.js', () => ({
  quanLlest: (...args) => doble.quanLlest(...args)
}));

vi.mock('../../data/backendPort.js', async (importOriginal) => {
  const real = await importOriginal();
  return {
    ...real,
    teCapacitat: (...args) => doble.teCap(...args),
    lligTaxonomiaPagina: (...args) => doble.llig(...args),
    actualitzaTaxonomiaPagina: (...args) => doble.actualitza(...args)
  };
});

vi.mock('../../hooks/useSEO', () => ({ useSEO: () => {} }));
vi.mock('../../hooks/useSEO.js', () => ({ useSEO: () => {} }));
vi.mock('../../hooks/usePublicadorsBarraRecurs.js', () => ({
  usePublicadorsBarraRecurs: () => ({ publicadorsRegistrats: null, recarrega: () => {} })
}));
vi.mock('../../components/universal/NotificationContext.jsx', () => ({
  useToast: () => ({ showToast: vi.fn() })
}));
vi.mock('@/components/universal/NotificationContext.jsx', () => ({
  useToast: () => ({ showToast: vi.fn() })
}));

import { MemoryRouter } from '../../app/contexts/RouterContext.jsx';
import {
  CoreContentContext,
  SessionContext,
  UIActionsContext,
  UIContext
} from '../../app/contexts/objectesDeContext.js';
import { MurContext } from '../mur/objectesDeContext.js';
import { getVal, setVal } from '../../config/storage.js';
import { FASE, estatArrencada } from '../../hostEstatIntern.js';
import {
  CLAU_STORAGE_PAGINES_TAXONOMIA,
  oblidaTaxonomiaUsuari
} from '../../data/taxonomia/oblitTaxonomiaUsuari.js';
import { textosTaxonomiaV26 } from '../../data/taxonomia/i18nTaxonomiaV26.js';
import PanellEdicioTaxonomia from './PanellEdicioTaxonomia.jsx';
import {
  lligOverlayTaxonomiaLocal,
  persisteixOverlayTaxonomiaLocal,
  registraOverlayTaxonomiaLocal,
  resetOverlaysTaxonomiaPerTests,
  useTaxonomiaPaginaOverlay
} from './useTaxonomiaPaginaOverlay.js';

const TX = textosTaxonomiaV26('ca');

function Embolcall({ children, sessio = doble.sessio, externalConfig = doble.externalConfig, ruta = '/projecte' }) {
  return (
    <UIContext.Provider value={{ language: 'ca', llenguaDelText: 'ca', externalConfig }}>
      <UIActionsContext.Provider value={{ language: 'ca', t: (_k, r) => r ?? _k, resolveAsset: (v) => v }}>
        <SessionContext.Provider value={sessio}>
          <CoreContentContext.Provider value={{ status: 'ready', pages: [], pageCopy: {}, towns: [], personalitzacio: null }}>
            <MurContext.Provider value={{ feedPosts: [], events: [], marketItems: [] }}>
              <MemoryRouter rutaInicial={ruta}>
                {children}
              </MemoryRouter>
            </MurContext.Provider>
          </CoreContentContext.Provider>
        </SessionContext.Provider>
      </UIActionsContext.Provider>
    </UIContext.Provider>
  );
}

beforeEach(() => {
  resetOverlaysTaxonomiaPerTests();
  estatArrencada.fase = FASE.SEGELLAT;
  doble.teCap.mockReset().mockReturnValue(true);
  doble.llig.mockReset().mockResolvedValue(null);
  doble.actualitza.mockReset();
  doble.quanLlest.mockReset().mockResolvedValue(undefined);
  doble.sessio = { esSuperadmin: true, nivell: 'aal2', currentUser: { id: 'admin-1' } };
  doble.externalConfig = null;
});

afterEach(() => {
  cleanup();
  resetOverlaysTaxonomiaPerTests();
  estatArrencada.fase = FASE.SEGELLAT;
});

describe('Kit M1 · F1 + F4 · useTaxonomiaPaginaOverlay i oblit en ordinador compartit', () => {
  test('F1a · canviar de pàgina sense remuntar neteja a l’instant l’overlay de la Pàgina A i no desa cap cau negativa per a la Pàgina B', async () => {
    const overlayProjecte = {
      idPagina: 'page/projecte',
      categoriesSistema: ['Mercat'],
      categoriesTematiques: ['Agricultura i Horta'],
      etiquetes: ['EtiquetaExclusivaDeProjecte'],
      geografia: { paratges: ['CimexclusiuProjecte'] },
      mencions: [],
      versio: 4
    };
    doble.llig.mockImplementation(async (id) => (id === 'page/projecte' ? { overlay: overlayProjecte } : null));

    const observats = [];
    function Sonda({ idPagina }) {
      const ov = useTaxonomiaPaginaOverlay(idPagina, null);
      observats.push([idPagina, ov?.idPagina ?? null]);
      return <output data-testid="ov">{ov ? ov.etiquetes.join(',') : 'cap'}</output>;
    }

    const { rerender } = render(<Embolcall><Sonda idPagina="page/projecte" /></Embolcall>);
    await waitFor(() => expect(screen.getByTestId('ov').textContent).toBe('EtiquetaExclusivaDeProjecte'));

    // Navegació a Pàgina B sense overlay al servidor: ni un sol render pot pintar l'overlay de Projecte!
    observats.length = 0;
    rerender(<Embolcall><Sonda idPagina="page/anima" /></Embolcall>);
    expect(screen.getByTestId('ov').textContent).toBe('cap');
    expect(observats.every(([id, ovId]) => id === 'page/anima' && ovId === null)).toBe(true);

    await waitFor(() => expect(doble.llig).toHaveBeenCalledTimes(2));
    expect(screen.getByTestId('ov').textContent).toBe('cap');

    // Tornar a Pàgina A usa la cau positiva d'autoritat; tornar a Pàgina B sense cau negativa veu immediatament una taxonomia nova publicada!
    rerender(<Embolcall><Sonda idPagina="page/projecte" /></Embolcall>);
    expect(screen.getByTestId('ov').textContent).toBe('EtiquetaExclusivaDeProjecte');
    expect(doble.llig).toHaveBeenCalledTimes(2);

    doble.llig.mockImplementation(async (id) => (id === 'page/anima' ? {
      overlay: { ...overlayProjecte, idPagina: 'page/anima', etiquetes: ['NovaPublicadaAnima'] }
    } : { overlay: overlayProjecte }));
    rerender(<Embolcall><Sonda idPagina="page/anima" /></Embolcall>);
    await waitFor(() => expect(screen.getByTestId('ov').textContent).toBe('NovaPublicadaAnima'));

    // Punt 9 Claude: si la sessió baixa d'AAL2 a públic sense DESPRES_DE_TANCAR, no reutilitza la cau d'AAL2 i reconsulta amb autoritat pública!
    doble.llig.mockImplementation(async () => null);
    rerender(<Embolcall sessio={{ esSuperadmin: false, nivell: 'aal1', currentUser: { id: 'admin-1' } }}><Sonda idPagina="page/projecte" /></Embolcall>);
    expect(screen.getByTestId('ov').textContent).toBe('cap');
  });

  test('F1b + F1c · neteja en error (.catch) sense bloquejar reintents i separa la cau per backendScope', async () => {
    const overlayA = {
      idPagina: 'page/projecte',
      categoriesSistema: ['Sistema'],
      categoriesTematiques: [],
      etiquetes: ['PobleA'],
      geografia: {},
      mencions: [],
      versio: 1
    };
    const cfgA = { backendUrl: 'https://a.socdepoble.test', tenantId: '11111111-1111-4111-8111-111111111111', dataMode: 'remote' };
    const cfgB = { backendUrl: 'https://b.socdepoble.test', tenantId: '22222222-2222-4222-8222-222222222222', dataMode: 'remote' };

    let fallaB = true;
    doble.llig.mockImplementation(async (_id, cfg) => {
      if (cfg?.tenantId === cfgA.tenantId) return { overlay: overlayA };
      if (fallaB) throw new Error('xarxa tallada');
      return { overlay: { ...overlayA, etiquetes: ['PobleB'] } };
    });

    function Sonda({ cfg }) {
      const ov = useTaxonomiaPaginaOverlay('page/projecte', cfg);
      return <output data-testid="ov">{ov ? ov.etiquetes.join(',') : 'cap'}</output>;
    }

    const { rerender, unmount } = render(<Embolcall externalConfig={cfgA}><Sonda cfg={cfgA} /></Embolcall>);
    await waitFor(() => expect(screen.getByTestId('ov').textContent).toBe('PobleA'));

    // Canviar al tenant B (on la xarxa falla) no hereta mai el cau del tenant A.
    rerender(<Embolcall externalConfig={cfgB}><Sonda cfg={cfgB} /></Embolcall>);
    expect(screen.getByTestId('ov').textContent).toBe('cap');
    await waitFor(() => expect(doble.llig).toHaveBeenCalledTimes(2));
    expect(screen.getByTestId('ov').textContent).toBe('cap');
    unmount();

    // Com que l'error no guarda cau negativa, remuntar quan torna la xarxa carrega PobleB.
    fallaB = false;
    render(<Embolcall externalConfig={cfgB}><Sonda cfg={cfgB} /></Embolcall>);
    await waitFor(() => expect(screen.getByTestId('ov').textContent).toBe('PobleB'));
  });

  test('F1d · en arrencada en fred (FASE.ARRENCANT), espera host.quanLlest() abans de consultar teCapacitat', async () => {
    estatArrencada.fase = FASE.ARRENCANT;
    let resolHost;
    doble.quanLlest.mockImplementation(() => new Promise((resolve) => {
      resolHost = () => {
        estatArrencada.fase = FASE.SEGELLAT;
        resolve();
      };
    }));
    doble.teCap.mockImplementation(() => estatArrencada.fase === FASE.SEGELLAT);
    doble.llig.mockResolvedValue({
      overlay: {
        idPagina: 'page/projecte',
        categoriesSistema: ['Sistema'],
        categoriesTematiques: [],
        etiquetes: ['CarregatDespresDeFred'],
        geografia: {},
        mencions: [],
        versio: 1
      }
    });

    function Sonda() {
      const ov = useTaxonomiaPaginaOverlay('page/projecte', null);
      return <output data-testid="ov">{ov ? ov.etiquetes.join(',') : 'cap'}</output>;
    }

    render(<Embolcall sessio={{ esSuperadmin: false, nivell: 'anonim' }}><Sonda /></Embolcall>);
    expect(screen.getByTestId('ov').textContent).toBe('cap');
    await waitFor(() => expect(doble.quanLlest).toHaveBeenCalledTimes(1));
    expect(doble.llig).not.toHaveBeenCalled();

    await act(async () => { resolHost(); });
    await waitFor(() => expect(screen.getByTestId('ov').textContent).toBe('CarregatDespresDeFred'));
  });

  test('F4 (IDEA-387 D4) · oblidaTaxonomiaUsuari buida les caus en RAM sense destruir la reserva D4 del navegador; sessió tancada mai no la veu', async () => {
    persisteixOverlayTaxonomiaLocal('page/projecte', {
      idPagina: 'page/projecte',
      categoriesSistema: ['Sistema'],
      categoriesTematiques: [],
      etiquetes: ['EsborranyPrivatAdmin'],
      geografia: {},
      mencions: [],
      versio: 2
    });
    expect(getVal(CLAU_STORAGE_PAGINES_TAXONOMIA, null)).toBeTruthy();

    function Sonda() {
      const ov = useTaxonomiaPaginaOverlay('page/projecte', null);
      return <output data-testid="ov">{ov ? ov.etiquetes.join(',') : 'cap'}</output>;
    }

    const { rerender } = render(<Embolcall><Sonda /></Embolcall>);
    expect(screen.getByTestId('ov').textContent).toBe('EsborranyPrivatAdmin');

    // En tancar sessió: oblidaTaxonomiaUsuari buida RAM, conserva D4 a localStorage per a entorn local i cap visitant/sessió tancada no la veu!
    act(() => { oblidaTaxonomiaUsuari('admin-1'); });
    rerender(<Embolcall sessio={{ esSuperadmin: false, nivell: 'anonim', currentUser: null }}><Sonda /></Embolcall>);
    expect(getVal(CLAU_STORAGE_PAGINES_TAXONOMIA, null)).toBeTruthy();
    expect(screen.getByTestId('ov').textContent).toBe('cap');

    // Quan la persona superadmin AAL2 torna a entrar, rehidrata la seua reserva D4 intacta!
    rerender(<Embolcall><Sonda /></Embolcall>);
    expect(screen.getByTestId('ov').textContent).toBe('EsborranyPrivatAdmin');
  });
});

describe('Kit M1 · F2 · PanellEdicioTaxonomia sense clobbering, setBrut a etiqueta lliure i hidratació D4', () => {
  test('F2a + F2b · una resposta tardana de xarxa no esborra edicions fetes en vol ni apaga brut; afigEtiquetaLliure marca brut; desmuntar avorta signal', async () => {
    let resolLectura;
    let senyalCapturat = null;
    doble.llig.mockImplementation((_id, opcions) => {
      senyalCapturat = opcions?.signal ?? null;
      return new Promise((resolve) => { resolLectura = resolve; });
    });

    const bruts = [];
    const { unmount } = render(
      <Embolcall>
        <PanellEdicioTaxonomia
          idPagina="page/projecte"
          categoriesSistemaInicials={['Sistema']}
          onBrut={(v) => bruts.push(v)}
        />
      </Embolcall>
    );

    expect(senyalCapturat).toBeInstanceOf(AbortSignal);
    expect(senyalCapturat.aborted).toBe(false);

    // L'usuària marca una casella mentre la lectura de xarxa encara és en vol.
    fireEvent.click(screen.getByRole('checkbox', { name: 'Calendari' }));
    expect(bruts.at(-1)).toBe(true);

    // Ara resol la lectura lenta del servidor amb dades velles: NO pot trepitjar l'edició ni posar brut=false!
    await act(async () => {
      resolLectura({
        overlay: {
          idPagina: 'page/projecte',
          categoriesSistema: ['Mercat'],
          categoriesTematiques: [],
          etiquetes: ['VellaDelServidor'],
          geografia: { pobles: ['PobleVell'] },
          mencions: [],
          versio: 9
        }
      });
    });

    expect(bruts.at(-1)).toBe(true);
    expect(screen.getByRole('checkbox', { name: 'Sistema' }).checked).toBe(true);
    expect(screen.getByRole('checkbox', { name: 'Calendari' }).checked).toBe(true);
    expect(screen.getByRole('checkbox', { name: 'Mercat' }).checked).toBe(false);

    // Escrivim al camp novaEtiqueta abans de desar: Prova R1 de Claude -> el desat HA d'enviar versio=9 (fixada quan va resoldre la lectura) i mai 0!
    const campEtiqueta = screen.getByPlaceholderText(TX.taxonomiaV26EditorEtiquetaNova);
    fireEvent.change(campEtiqueta, { target: { value: ' Cooperativisme ' } });

    doble.actualitza.mockImplementationOnce(async (_id, payload) => {
      if (payload.versio !== 9) {
        throw Object.assign(new Error('409 conflicte-versio'), { code: 'conflicte-versio' });
      }
      return {
        overlay: {
          idPagina: 'page/projecte',
          categoriesSistema: ['Sistema', 'Calendari'],
          categoriesTematiques: [],
          etiquetes: [],
          geografia: {},
          mencions: [],
          versio: 10
        }
      };
    });
    await act(async () => {
      fireEvent.click(screen.getByRole('button', { name: TX.taxonomiaV26EditorDesar }));
    });
    expect(doble.actualitza.mock.calls[0][1].versio).toBe(9);
    expect(bruts.at(-1)).toBe(false);
    expect(screen.getByText(TX.taxonomiaV26EditorDesatOk)).toBeTruthy();

    fireEvent.click(screen.getByRole('button', { name: TX.taxonomiaV26EditorAfegirEtiqueta }));
    expect(bruts.at(-1)).toBe(true);
    expect(screen.queryByText(TX.taxonomiaV26EditorDesatOk)).toBeNull();

    // Segon desat: ara envia versio=10 i inclou l'etiqueta lliure afegida.
    doble.actualitza.mockResolvedValueOnce({
      overlay: {
        idPagina: 'page/projecte',
        categoriesSistema: ['Sistema', 'Calendari'],
        categoriesTematiques: [],
        etiquetes: ['Cooperativisme'],
        geografia: {},
        mencions: [],
        versio: 11
      }
    });
    await act(async () => {
      fireEvent.click(screen.getByRole('button', { name: TX.taxonomiaV26EditorDesar }));
    });
    expect(doble.actualitza).toHaveBeenCalledTimes(2);
    expect(doble.actualitza.mock.calls[1][1]).toMatchObject({ versio: 10, etiquetes: ['Cooperativisme'] });

    unmount();
    expect(senyalCapturat.aborted).toBe(true);
  });

  test('F2c + Prova R4 · reserva local D4 es rehidrata en reobrir i un desat en vol de Pàgina A no contamina Pàgina B si canvia idPagina', async () => {
    const errNoDisp = Object.assign(new Error('Sense taula'), { code: 'no-disponible' });
    doble.llig.mockRejectedValue(errNoDisp);
    doble.actualitza.mockRejectedValue(errNoDisp);

    const { unmount } = render(
      <Embolcall>
        <PanellEdicioTaxonomia
          idPagina="page/receptes"
          categoriesSistemaInicials={['Sistema']}
          geografiaInicial={{ xarxa: ['Xarxa de Pobles'], comarques: ['El Comtat'] }}
        />
      </Embolcall>
    );

    expect(screen.getByLabelText(TX.taxonomiaV26EditorXarxa).value).toBe('Xarxa de Pobles');
    expect(screen.getByLabelText(TX.taxonomiaV26EditorComarques).value).toBe('El Comtat');

    // Modifiquem paratges i desem en mode degradat D4 (`no-disponible`).
    fireEvent.change(screen.getByLabelText(TX.taxonomiaV26EditorParatges), {
      target: { value: 'Font de la Grana' }
    });
    await act(async () => {
      fireEvent.click(screen.getByRole('button', { name: TX.taxonomiaV26EditorDesar }));
    });
    expect(screen.getByText(TX.taxonomiaV26EditorDesatLocal)).toBeTruthy();
    unmount();

    // En remuntar i reobrir amb el servidor encara no disponible, hidrata de la reserva local D4!
    const { unmount: unmount2 } = render(
      <Embolcall>
        <PanellEdicioTaxonomia idPagina="page/receptes" categoriesSistemaInicials={['Sistema']} />
      </Embolcall>
    );
    await waitFor(() => {
      expect(screen.getByLabelText(TX.taxonomiaV26EditorParatges).value).toBe('Font de la Grana');
    });
    unmount2();

    // Prova R4 de Claude: desa() en vol de page/projecte (versio 6) quan idPagina canvia a page/anima (versio 2)
    resetOverlaysTaxonomiaPerTests();
    doble.llig.mockClear();
    doble.actualitza.mockClear();
    doble.llig.mockImplementation(async (id) => ({
      overlay: {
        idPagina: id,
        categoriesSistema: ['Sistema'],
        categoriesTematiques: [],
        etiquetes: [],
        geografia: {},
        mencions: [],
        versio: id === 'page/projecte' ? 5 : 2
      }
    }));
    let resolDesatA;
    doble.actualitza.mockImplementationOnce(() => new Promise((resolve) => { resolDesatA = resolve; }));

    const desatsNotificats = [];
    const { rerender } = render(
      <Embolcall>
        <PanellEdicioTaxonomia
          idPagina="page/projecte"
          categoriesSistemaInicials={['Sistema']}
          onDesat={(d) => desatsNotificats.push(d.idPagina)}
        />
      </Embolcall>
    );
    await waitFor(() => expect(doble.llig).toHaveBeenCalledTimes(1));

    act(() => {
      fireEvent.click(screen.getByRole('button', { name: TX.taxonomiaV26EditorDesar }));
    });
    rerender(
      <Embolcall>
        <PanellEdicioTaxonomia
          idPagina="page/anima"
          categoriesSistemaInicials={['Sistema']}
          onDesat={(d) => desatsNotificats.push(d.idPagina)}
        />
      </Embolcall>
    );
    await waitFor(() => expect(doble.llig).toHaveBeenCalledTimes(2));

    // Resol el desat antic de page/projecte amb versio 6: NO pot invocar onDesat ni trepitjar la versio=2 de page/anima!
    await act(async () => {
      resolDesatA({
        overlay: {
          idPagina: 'page/projecte',
          categoriesSistema: ['Sistema', 'Mercat'],
          categoriesTematiques: [],
          etiquetes: [],
          geografia: {},
          mencions: [],
          versio: 6
        }
      });
    });
    expect(desatsNotificats).toEqual([]);

    doble.actualitza.mockResolvedValueOnce({
      overlay: {
        idPagina: 'page/anima',
        categoriesSistema: ['Sistema'],
        categoriesTematiques: [],
        etiquetes: [],
        geografia: {},
        mencions: [],
        versio: 3
      }
    });
    await act(async () => {
      fireEvent.click(screen.getByRole('button', { name: TX.taxonomiaV26EditorDesar }));
    });
    expect(doble.actualitza.mock.calls[1][1].versio).toBe(2);
    expect(desatsNotificats).toEqual(['page/anima']);
  });

  test('Passada 2 · P1-1 + P2-A + P2-B · arbitratge D4/servidor coherent amb triaOverlay, onBrut(false) en muntar i versio d’autoritat del servidor', async () => {
    const errNoDisp = Object.assign(new Error('Sense taula'), { code: 'no-disponible' });
    doble.llig.mockRejectedValue(errNoDisp);
    doble.actualitza.mockRejectedValue(errNoDisp);

    const bruts = [];
    const { unmount } = render(
      <Embolcall>
        <PanellEdicioTaxonomia
          idPagina="page/projecte"
          categoriesSistemaInicials={['Sistema']}
          onBrut={(v) => bruts.push(v)}
        />
      </Embolcall>
    );

    fireEvent.change(screen.getByLabelText(TX.taxonomiaV26EditorParatges), {
      target: { value: 'Serra Mariola' }
    });
    await act(async () => {
      fireEvent.click(screen.getByRole('button', { name: TX.taxonomiaV26EditorDesar }));
    });
    expect(lligOverlayTaxonomiaLocal('page/projecte')?.versio).toBe(1);

    fireEvent.change(screen.getByLabelText(TX.taxonomiaV26EditorParatges), {
      target: { value: 'Serra Mariola, Montcabrer' }
    });
    await act(async () => {
      fireEvent.click(screen.getByRole('button', { name: TX.taxonomiaV26EditorDesar }));
    });
    expect(lligOverlayTaxonomiaLocal('page/projecte')?.versio).toBe(2);
    unmount();

    // Escenari 1: el servidor torna operatiu i resol `null` -> reobrir sense editar emet onBrut(false), hidrata D4 i desa amb versio=0!
    doble.llig.mockReset().mockResolvedValue(null);
    doble.actualitza.mockReset().mockImplementation(async (id, payload) => {
      if (payload.versio !== 0) {
        throw Object.assign(new Error('409 conflicte-versio'), { code: 'conflicte-versio' });
      }
      return {
        overlay: {
          idPagina: id,
          ...payload,
          versio: 1
        }
      };
    });

    bruts.length = 0;
    const { unmount: unmount2 } = render(
      <Embolcall>
        <PanellEdicioTaxonomia
          idPagina="page/projecte"
          categoriesSistemaInicials={['Sistema']}
          onBrut={(v) => bruts.push(v)}
        />
      </Embolcall>
    );

    await waitFor(() => {
      expect(screen.getByLabelText(TX.taxonomiaV26EditorParatges).value).toBe('Serra Mariola, Montcabrer');
    });
    // P2-A: simplement obrir el panell amb reserva D4 sense tocar cap camp NO marca el formulari com a brut!
    expect(bruts.every((v) => v === false)).toBe(true);

    await act(async () => {
      fireEvent.click(screen.getByRole('button', { name: TX.taxonomiaV26EditorDesar }));
    });
    expect(doble.actualitza).toHaveBeenCalledTimes(1);
    expect(doble.actualitza.mock.calls[0][1].versio).toBe(0);
    expect(screen.getByText(TX.taxonomiaV26EditorDesatOk)).toBeTruthy();
    expect(lligOverlayTaxonomiaLocal('page/projecte')).toBeNull();
    expect(getVal(CLAU_STORAGE_PAGINES_TAXONOMIA, null)).toBeNull();
    unmount2();

    // Escenari 2 (P2-B): el servidor té versio=2 i hi ha un esborrany D4 més recent (versio=3) -> triaOverlay mostra D4 (v3) i desa amb versio=2!
    persisteixOverlayTaxonomiaLocal('page/anima', {
      idPagina: 'page/anima',
      categoriesSistema: ['Sistema'],
      categoriesTematiques: [],
      etiquetes: ['EsborranyMesNouD4'],
      geografia: { paratges: ['ParatgeLocalV3'] },
      mencions: [],
      versio: 3
    });
    doble.llig.mockResolvedValueOnce({
      overlay: {
        idPagina: 'page/anima',
        categoriesSistema: ['Sistema'],
        categoriesTematiques: [],
        etiquetes: ['ServidorAnteriorV2'],
        geografia: { paratges: ['ParatgeServidorV2'] },
        mencions: [],
        versio: 2
      }
    });
    doble.actualitza.mockResolvedValueOnce({
      overlay: {
        idPagina: 'page/anima',
        categoriesSistema: ['Sistema'],
        categoriesTematiques: [],
        etiquetes: ['EsborranyMesNouD4'],
        geografia: { paratges: ['ParatgeLocalV3'] },
        mencions: [],
        versio: 3
      }
    });

    const { unmount: unmount3 } = render(
      <Embolcall>
        <PanellEdicioTaxonomia idPagina="page/anima" categoriesSistemaInicials={['Sistema']} />
      </Embolcall>
    );
    await waitFor(() => {
      expect(screen.getByLabelText(TX.taxonomiaV26EditorParatges).value).toBe('ParatgeLocalV3');
    });
    await act(async () => {
      fireEvent.click(screen.getByRole('button', { name: TX.taxonomiaV26EditorDesar }));
    });
    expect(doble.actualitza.mock.calls.at(-1)[1]).toMatchObject({
      versio: 2,
      geografia: { paratges: ['ParatgeLocalV3'] }
    });
    expect(lligOverlayTaxonomiaLocal('page/anima')).toBeNull();
    unmount3();

    // Escenari 3: quan el servidor té una versió igual o posterior (versio=5 >= local versio=3), preval el servidor.
    persisteixOverlayTaxonomiaLocal('page/receptes', {
      idPagina: 'page/receptes',
      categoriesSistema: ['Sistema'],
      categoriesTematiques: [],
      etiquetes: ['LocalAnticV3'],
      geografia: { paratges: ['LocalVell'] },
      mencions: [],
      versio: 3
    });
    doble.llig.mockResolvedValueOnce({
      overlay: {
        idPagina: 'page/receptes',
        categoriesSistema: ['Sistema', 'Mur'],
        categoriesTematiques: [],
        etiquetes: ['PublicadaAlServidorV5'],
        geografia: { paratges: ['CimDelServidorV5'] },
        mencions: [],
        versio: 5
      }
    });
    doble.actualitza.mockResolvedValueOnce({
      overlay: {
        idPagina: 'page/receptes',
        categoriesSistema: ['Sistema', 'Mur'],
        categoriesTematiques: [],
        etiquetes: ['PublicadaAlServidorV5'],
        geografia: { paratges: ['CimDelServidorV5'] },
        mencions: [],
        versio: 6
      }
    });

    render(
      <Embolcall>
        <PanellEdicioTaxonomia idPagina="page/receptes" categoriesSistemaInicials={['Sistema']} />
      </Embolcall>
    );
    await waitFor(() => {
      expect(screen.getByLabelText(TX.taxonomiaV26EditorParatges).value).toBe('CimDelServidorV5');
    });
    await act(async () => {
      fireEvent.click(screen.getByRole('button', { name: TX.taxonomiaV26EditorDesar }));
    });
    expect(doble.actualitza.mock.calls.at(-1)[1].versio).toBe(5);
  });

  test('Passada 2 · P2-3 · canviar prop idPagina sense desmuntar PanellEdicioTaxonomia emet onBrut(false) i rehidrata camps nets de la nova pàgina', async () => {
    doble.llig.mockResolvedValue(null);
    const bruts = [];

    const { rerender } = render(
      <Embolcall>
        <PanellEdicioTaxonomia
          idPagina="page/projecte"
          categoriesSistemaInicials={['Sistema', 'Mur']}
          geografiaInicial={{ comarques: ['El Comtat'] }}
          onBrut={(v) => bruts.push(v)}
        />
      </Embolcall>
    );

    await waitFor(() => expect(doble.llig).toHaveBeenCalledWith(
      'page/projecte',
      expect.objectContaining({ signal: expect.any(AbortSignal) })
    ));

    // Editem Pàgina A -> brut = true, onBrut(true) i text residual en novaEtiqueta.
    fireEvent.click(screen.getByRole('checkbox', { name: 'Calendari' }));
    fireEvent.change(screen.getByPlaceholderText(TX.taxonomiaV26EditorEtiquetaNova), {
      target: { value: 'PendentDePaginaA' }
    });
    fireEvent.change(screen.getByLabelText(TX.taxonomiaV26EditorParatges), {
      target: { value: 'ParatgeBrutA' }
    });
    expect(bruts.at(-1)).toBe(true);

    // Canviem prop idPagina a Pàgina B sense desmuntar el panell.
    rerender(
      <Embolcall>
        <PanellEdicioTaxonomia
          idPagina="page/anima"
          categoriesSistemaInicials={['Sistema']}
          geografiaInicial={{ xarxa: ['Xarxa de Pobles'] }}
          onBrut={(v) => bruts.push(v)}
        />
      </Embolcall>
    );

    await waitFor(() => expect(bruts.at(-1)).toBe(false));
    expect(screen.getByRole('checkbox', { name: 'Sistema' }).checked).toBe(true);
    expect(screen.getByRole('checkbox', { name: 'Mur' }).checked).toBe(false);
    expect(screen.getByRole('checkbox', { name: 'Calendari' }).checked).toBe(false);
    expect(screen.getByPlaceholderText(TX.taxonomiaV26EditorEtiquetaNova).value).toBe('');
    expect(screen.getByLabelText(TX.taxonomiaV26EditorComarques).value).toBe('');
    expect(screen.getByLabelText(TX.taxonomiaV26EditorParatges).value).toBe('');
    expect(screen.getByLabelText(TX.taxonomiaV26EditorXarxa).value).toBe('Xarxa de Pobles');
  });

  test('Passada 2 · P2-4a/4b/4c · externalConfig implícit de UIContext, aïllament D4 per àmbit sense RPC espúria, generacioMutacions i reconsulta anon -> autenticat', async () => {
    const cfgA = { backendUrl: 'https://a.socdepoble.test', tenantId: '11111111-1111-4111-8111-111111111111', dataMode: 'remote' };
    const cfgB = { backendUrl: 'https://b.socdepoble.test', tenantId: '22222222-2222-4222-8222-222222222222', dataMode: 'remote' };

    // 4a + 4b: ometre el 2n argument llig UIContext.externalConfig, D4 queda aïllat entre cfgA i cfgB i NO dispara RPC espúria.
    doble.llig.mockRejectedValue(Object.assign(new Error('Sense taula'), { code: 'no-disponible' }));

    function SondaImplicita() {
      const ov = useTaxonomiaPaginaOverlay('page/projecte');
      return <output data-testid="ov-imp">{ov ? ov.etiquetes.join(',') : 'cap'}</output>;
    }

    const { rerender, unmount } = render(
      <Embolcall externalConfig={cfgA}>
        <SondaImplicita />
      </Embolcall>
    );
    await waitFor(() => expect(doble.llig).toHaveBeenCalledTimes(1));
    expect(doble.llig.mock.calls[0][1]).toMatchObject({
      tenantId: cfgA.tenantId,
      signal: expect.any(AbortSignal)
    });

    act(() => {
      persisteixOverlayTaxonomiaLocal('page/projecte', {
        idPagina: 'page/projecte',
        categoriesSistema: ['Sistema'],
        categoriesTematiques: [],
        etiquetes: ['LocalTenantA'],
        geografia: {},
        mencions: [],
        versio: 1
      }, cfgA);
      persisteixOverlayTaxonomiaLocal('page/projecte', {
        idPagina: 'page/projecte',
        categoriesSistema: ['Sistema'],
        categoriesTematiques: [],
        etiquetes: ['LocalTenantB'],
        geografia: {},
        mencions: [],
        versio: 1
      }, cfgB);
    });

    expect(screen.getByTestId('ov-imp').textContent).toBe('LocalTenantA');
    // Cap RPC espúria disparada per persisteixOverlayTaxonomiaLocal!
    expect(doble.llig).toHaveBeenCalledTimes(1);

    rerender(
      <Embolcall externalConfig={cfgB}>
        <SondaImplicita />
      </Embolcall>
    );
    expect(screen.getByTestId('ov-imp').textContent).toBe('LocalTenantB');

    // Quan cfgA es publica al servidor, només es neteja el D4 de cfgA; cfgB conserva el seu D4 intacte.
    act(() => {
      registraOverlayTaxonomiaLocal('page/projecte', {
        idPagina: 'page/projecte',
        categoriesSistema: ['Sistema'],
        categoriesTematiques: [],
        etiquetes: ['ServidorTenantA'],
        geografia: {},
        mencions: [],
        versio: 1
      }, cfgA);
    });
    expect(lligOverlayTaxonomiaLocal('page/projecte', cfgA)).toBeNull();
    expect(lligOverlayTaxonomiaLocal('page/projecte', cfgB)?.etiquetes).toEqual(['LocalTenantB']);
    unmount();

    // 4c (1): generacioMutacions impedeix que una lectura lenta en vol trepitge una mutació més recent.
    resetOverlaysTaxonomiaPerTests();
    let resolLenta;
    doble.llig.mockReset().mockImplementation(() => new Promise((resolve) => {
      resolLenta = resolve;
    }));

    const { unmount: unmountRace } = render(
      <Embolcall>
        <SondaImplicita />
      </Embolcall>
    );
    await waitFor(() => expect(doble.llig).toHaveBeenCalledTimes(1));

    act(() => {
      registraOverlayTaxonomiaLocal('page/projecte', {
        idPagina: 'page/projecte',
        categoriesSistema: ['Sistema'],
        categoriesTematiques: [],
        etiquetes: ['MutacioNova'],
        geografia: {},
        mencions: [],
        versio: 2
      }, null);
    });
    expect(screen.getByTestId('ov-imp').textContent).toBe('MutacioNova');

    await act(async () => {
      resolLenta({
        overlay: {
          idPagina: 'page/projecte',
          categoriesSistema: ['Sistema'],
          categoriesTematiques: [],
          etiquetes: ['LecturaVellaEnVol'],
          geografia: {},
          mencions: [],
          versio: 1
        }
      });
    });
    expect(screen.getByTestId('ov-imp').textContent).toBe('MutacioNova');
    unmountRace();

    // 4c (2): una absència llegida com a anònim es reconsulta quan l'usuari inicia sessió (no hi ha cau negativa).
    resetOverlaysTaxonomiaPerTests();
    let autenticat = false;
    doble.llig.mockReset().mockImplementation(async () => (autenticat ? {
      overlay: {
        idPagina: 'page/projecte',
        categoriesSistema: ['Sistema'],
        categoriesTematiques: [],
        etiquetes: ['VisibleAmbSessio'],
        geografia: {},
        mencions: [],
        versio: 1
      }
    } : null));

    const { rerender: rerenderAuth } = render(
      <Embolcall sessio={{ esSuperadmin: false, nivell: 'anonim', currentUser: null }}>
        <SondaImplicita />
      </Embolcall>
    );
    await waitFor(() => expect(doble.llig).toHaveBeenCalledTimes(1));
    expect(screen.getByTestId('ov-imp').textContent).toBe('cap');

    autenticat = true;
    rerenderAuth(
      <Embolcall sessio={{ esSuperadmin: true, nivell: 'aal2', currentUser: { id: 'admin-1' } }}>
        <SondaImplicita />
      </Embolcall>
    );
    await waitFor(() => expect(screen.getByTestId('ov-imp').textContent).toBe('VisibleAmbSessio'));
    expect(doble.llig).toHaveBeenCalledTimes(2);
  });

  test('Passada 2 (v3) · invalidació selectiva per clau (Pàgina B no avorta RPC en vol de Pàgina A) i objecte externalConfig inline no genera bucle', async () => {
    let resolPaginaA;
    doble.llig.mockImplementation((id) => {
      if (id === 'page/projecte') {
        return new Promise((resolve) => { resolPaginaA = resolve; });
      }
      return Promise.resolve(null);
    });

    const cfgBase = { backendUrl: 'https://a.socdepoble.test', tenantId: '11111111-1111-4111-8111-111111111111', dataMode: 'remote' };
    let comptadorRenders = 0;

    function SondaInline({ tick }) {
      comptadorRenders += 1;
      // Objecte literal nou a cada render amb el mateix àmbit lògic: 0 bucle i 1 sola RPC!
      const ov = useTaxonomiaPaginaOverlay('page/projecte', { ...cfgBase, tick });
      return <output data-testid="ov-inline">{ov ? ov.etiquetes.join(',') : 'cap'}</output>;
    }

    const { rerender } = render(<Embolcall><SondaInline tick={1} /></Embolcall>);
    await waitFor(() => expect(doble.llig).toHaveBeenCalledTimes(1));

    // Mentre la RPC de `page/projecte` és en vol, es muta una ALTRA pàgina (`page/anima`): NO pot descartar la RPC de `page/projecte`!
    act(() => {
      registraOverlayTaxonomiaLocal('page/anima', {
        idPagina: 'page/anima',
        categoriesSistema: ['Sistema'],
        categoriesTematiques: [],
        etiquetes: ['MutacioAltraPagina'],
        geografia: {},
        mencions: [],
        versio: 1
      }, cfgBase);
    });

    await act(async () => {
      resolPaginaA({
        overlay: {
          idPagina: 'page/projecte',
          categoriesSistema: ['Sistema'],
          categoriesTematiques: [],
          etiquetes: ['ArribadaIntactaPaginaA'],
          geografia: {},
          mencions: [],
          versio: 1
        }
      });
    });
    expect(screen.getByTestId('ov-inline').textContent).toBe('ArribadaIntactaPaginaA');

    // Re-render amb una altra referència literal d'externalConfig (mateix backendScope): ni bucle infinit ni segona RPC!
    const rendersAbans = comptadorRenders;
    rerender(<Embolcall><SondaInline tick={2} /></Embolcall>);
    expect(screen.getByTestId('ov-inline').textContent).toBe('ArribadaIntactaPaginaA');
    expect(doble.llig).toHaveBeenCalledTimes(1);
    expect(comptadorRenders - rendersAbans).toBeLessThanOrEqual(2);
  });
});

describe('Absorció r30 · retocs de l’integradora sobre el Kit M1', () => {
  const fila = (idPagina, versio, extra = {}) => ({
    idPagina,
    categoriesSistema: ['Sistema'],
    categoriesTematiques: [],
    etiquetes: [],
    geografia: {},
    mencions: [],
    versio,
    ...extra
  });
  const cfgWP = { backendUrl: 'https://wp.socdepoble.test', tenantId: '33333333-3333-4333-8333-333333333333', dataMode: 'remote' };
  function Sonda({ cfg = null }) {
    const ov = useTaxonomiaPaginaOverlay('page/projecte', cfg);
    return <output data-testid="ov">{ov ? ov.etiquetes.join(',') : 'cap'}</output>;
  }

  test('R1 · una casella marcada abans que torne llig_taxonomia_pagina: el Desa envia la versio 9 del servidor, no 0, i no surt el conflicte', async () => {
    let resolLectura;
    doble.llig.mockImplementation(() => new Promise((resolve) => { resolLectura = resolve; }));
    doble.actualitza.mockImplementation(async (id, payload) => {
      if (payload.versio !== 9) throw Object.assign(new Error('409 conflicte-versio'), { code: 'conflicte-versio' });
      return { overlay: fila(id, 10, { categoriesSistema: ['Sistema', 'Calendari'] }) };
    });
    render(
      <Embolcall>
        <PanellEdicioTaxonomia idPagina="page/projecte" categoriesSistemaInicials={['Sistema']} />
      </Embolcall>
    );

    fireEvent.click(screen.getByRole('checkbox', { name: 'Calendari' }));
    await act(async () => { resolLectura({ overlay: fila('page/projecte', 9, { categoriesSistema: ['Mercat'] }) }); });
    expect(screen.getByRole('checkbox', { name: 'Calendari' }).checked).toBe(true);

    await act(async () => {
      fireEvent.click(screen.getByRole('button', { name: TX.taxonomiaV26EditorDesar }));
    });
    expect(doble.actualitza.mock.calls.map((crida) => crida[1].versio)).toEqual([9]);
    expect(screen.queryByText(TX.taxonomiaV26EditorErrorConflicte)).toBeNull();
    expect(screen.getByText(TX.taxonomiaV26EditorDesatOk)).toBeTruthy();
  });

  test('Versió monòtona · una lectura inicial lenta que torna null després d’un desat confirmat no fa baixar la versió', async () => {
    let resolLectura;
    doble.llig.mockImplementation(() => new Promise((resolve) => { resolLectura = resolve; }));
    let versioServidor = 0;
    doble.actualitza.mockImplementation(async (id, payload) => {
      if (payload.versio !== versioServidor) throw Object.assign(new Error('409 conflicte-versio'), { code: 'conflicte-versio' });
      versioServidor += 1;
      return { overlay: fila(id, versioServidor, { categoriesSistema: payload.categoriesSistema ?? ['Sistema'] }) };
    });
    render(
      <Embolcall>
        <PanellEdicioTaxonomia idPagina="page/projecte" categoriesSistemaInicials={['Sistema']} />
      </Embolcall>
    );
    fireEvent.click(screen.getByRole('checkbox', { name: 'Calendari' }));
    await act(async () => { fireEvent.click(screen.getByRole('button', { name: TX.taxonomiaV26EditorDesar })); });
    expect(versioServidor).toBe(1);
    await act(async () => { resolLectura(null); });
    fireEvent.click(screen.getByRole('checkbox', { name: 'Calendari' }));
    await act(async () => { fireEvent.click(screen.getByRole('button', { name: TX.taxonomiaV26EditorDesar })); });
    expect(doble.actualitza.mock.calls.map((crida) => crida[1].versio)).toEqual([0, 1]);
    expect(screen.queryByText(TX.taxonomiaV26EditorErrorConflicte)).toBeNull();
  });

  test('D4 · oblidaTaxonomiaUsuari conserva la reserva D4 a localStorage i buida les caus en RAM', async () => {
    doble.llig.mockResolvedValue({ overlay: fila('page/projecte', 3, { etiquetes: ['PublicadaAlServidor'] }) });
    const primer = render(<Embolcall><Sonda /></Embolcall>);
    await waitFor(() => expect(screen.getByTestId('ov').textContent).toBe('PublicadaAlServidor'));
    primer.unmount();
    const segon = render(<Embolcall><Sonda /></Embolcall>);
    expect(screen.getByTestId('ov').textContent).toBe('PublicadaAlServidor');
    expect(doble.llig).toHaveBeenCalledTimes(1);
    segon.unmount();

    persisteixOverlayTaxonomiaLocal('page/anima', fila('page/anima', 2, { etiquetes: ['EsborranyD4'] }));
    const discAbans = getVal(CLAU_STORAGE_PAGINES_TAXONOMIA, null);
    expect(discAbans).toBeTruthy();

    act(() => { oblidaTaxonomiaUsuari('admin-1'); });

    // La reserva D4 continua al disc, intacta.
    expect(getVal(CLAU_STORAGE_PAGINES_TAXONOMIA, null)).toEqual(discAbans);
    // La cau d'esborranys en RAM s'ha buidat: el disc es torna a hidratar (ací, escrit per una altra pestanya).
    setVal(CLAU_STORAGE_PAGINES_TAXONOMIA, { 'page/anima': fila('page/anima', 3, { etiquetes: ['DUnaAltraPestanya'] }) });
    expect(lligOverlayTaxonomiaLocal('page/anima')?.etiquetes).toEqual(['DUnaAltraPestanya']);
    // La cau publicada en RAM s'ha buidat: remuntar torna a llegir del port.
    render(<Embolcall><Sonda /></Embolcall>);
    await waitFor(() => expect(doble.llig).toHaveBeenCalledTimes(2));
    await waitFor(() => expect(screen.getByTestId('ov').textContent).toBe('PublicadaAlServidor'));
  });

  test('Sense cau negativa · una lectura null i, en remuntar, una de nova: torna a llegir del port i el visitant veu la taxonomia publicada', async () => {
    const anonim = { esSuperadmin: false, nivell: 'anonim', currentUser: null };
    doble.llig.mockResolvedValueOnce(null);
    const primer = render(<Embolcall sessio={anonim}><Sonda /></Embolcall>);
    await waitFor(() => expect(doble.llig).toHaveBeenCalledTimes(1));
    await act(async () => {});
    expect(screen.getByTestId('ov').textContent).toBe('cap');
    primer.unmount();

    doble.llig.mockResolvedValueOnce({ overlay: fila('page/projecte', 1, { etiquetes: ['PublicadaDeNou'] }) });
    render(<Embolcall sessio={anonim}><Sonda /></Embolcall>);
    await waitFor(() => expect(screen.getByTestId('ov').textContent).toBe('PublicadaDeNou'));
    expect(doble.llig).toHaveBeenCalledTimes(2);
  });

  test('Clau plana · una D4 desada abans del kit amb la clau plana es llig des d’un àmbit que no és el per defecte', async () => {
    // El disc tal com el deixava la base: { idPagina: fila }, sense àmbit.
    setVal(CLAU_STORAGE_PAGINES_TAXONOMIA, { 'page/projecte': fila('page/projecte', 4, { etiquetes: ['ReservaPlanaAntiga'] }) });
    expect(lligOverlayTaxonomiaLocal('page/projecte', cfgWP)?.etiquetes).toEqual(['ReservaPlanaAntiga']);

    doble.llig.mockResolvedValue(null);
    render(<Embolcall externalConfig={cfgWP}><Sonda cfg={cfgWP} /></Embolcall>);
    expect(screen.getByTestId('ov').textContent).toBe('ReservaPlanaAntiga');

    // Una reserva pròpia de l'àmbit té prioritat; la plana continua per a l'àmbit per defecte.
    act(() => {
      persisteixOverlayTaxonomiaLocal('page/projecte', fila('page/projecte', 5, { etiquetes: ['ReservaDeLAmbit'] }), cfgWP);
    });
    expect(screen.getByTestId('ov').textContent).toBe('ReservaDeLAmbit');
    expect(lligOverlayTaxonomiaLocal('page/projecte')?.etiquetes).toEqual(['ReservaPlanaAntiga']);
  });

  test('Clau plana · un desat al servidor des de l’àmbit que la llegia com a reserva la consumix (com la base) i no tapa el que s’ha desat', async () => {
    setVal(CLAU_STORAGE_PAGINES_TAXONOMIA, { 'page/projecte': fila('page/projecte', 7, { etiquetes: ['ReservaPlanaAntiga'] }) });
    doble.llig.mockResolvedValue(null);
    render(<Embolcall externalConfig={cfgWP}><Sonda cfg={cfgWP} /></Embolcall>);
    expect(screen.getByTestId('ov').textContent).toBe('ReservaPlanaAntiga');

    act(() => {
      registraOverlayTaxonomiaLocal('page/projecte', fila('page/projecte', 1, { etiquetes: ['DesadaAlServidor'] }), cfgWP);
    });
    expect(screen.getByTestId('ov').textContent).toBe('DesadaAlServidor');
    expect(lligOverlayTaxonomiaLocal('page/projecte', cfgWP)).toBeNull();
    expect(getVal(CLAU_STORAGE_PAGINES_TAXONOMIA, null)).toBeNull();
  });

  test('R5 · una resposta de desa() de la pàgina vella que arriba entre el commit del canvi d’idPagina i l’efecte passiu no passa la guarda', async () => {
    doble.llig.mockImplementation(async (id) => ({ overlay: fila(id, id === 'page/projecte' ? 5 : 2) }));
    let resolDesatA = null;
    doble.actualitza.mockImplementationOnce(() => new Promise((resolve) => { resolDesatA = resolve; }));
    const desatsNotificats = [];

    /* Commit llarg (> 5 ms, com en un mòbil carregat): el planificador de React cedix el fil abans
       dels efectes passius, i les microtasques (la resposta de desa) s'executen entremig. */
    function CommitLlarg({ idPagina }) {
      useLayoutEffect(() => {
        if (idPagina !== 'page/anima' || !resolDesatA) return;
        const inici = performance.now();
        while (performance.now() - inici < 30) { /* espera activa dins del commit */ }
        resolDesatA({ overlay: fila('page/projecte', 6, { categoriesSistema: ['Sistema', 'Mercat'] }) });
      }, [idPagina]);
      return null;
    }
    const arbre = (idPagina) => (
      <Embolcall>
        <PanellEdicioTaxonomia
          idPagina={idPagina}
          categoriesSistemaInicials={['Sistema']}
          onDesat={(desada) => desatsNotificats.push(desada.idPagina)}
        />
        <CommitLlarg idPagina={idPagina} />
      </Embolcall>
    );

    const contenidor = document.body.appendChild(document.createElement('div'));
    const arrel = createRoot(contenidor);
    try {
      await act(async () => { arrel.render(arbre('page/projecte')); });
      await waitFor(() => expect(doble.llig).toHaveBeenCalledTimes(1));
      await act(async () => {});
      act(() => { fireEvent.click(screen.getByRole('button', { name: TX.taxonomiaV26EditorDesar })); });
      expect(doble.actualitza).toHaveBeenCalledTimes(1);

      /* Sense act(): el planificador real de React, amb les seues cessions de fil. Un canvi d'idPagina
         que arriba amb dades asíncrones té prioritat per defecte; un clic o un popstate són discrets i
         React hi buida els efectes passius dins del commit. jsdom deixa window.event enganxat a l'últim
         submit (en un navegador és undefined fora del despatx) i React el llegiria com a discret. */
      const entornAct = globalThis.IS_REACT_ACT_ENVIRONMENT;
      const esdeveniment = vi.spyOn(window, 'event', 'get').mockReturnValue(undefined);
      globalThis.IS_REACT_ACT_ENVIRONMENT = false;
      try {
        arrel.render(arbre('page/anima'));
        await new Promise((resolve) => { setTimeout(resolve, 150); });
      } finally {
        globalThis.IS_REACT_ACT_ENVIRONMENT = entornAct;
        esdeveniment.mockRestore();
      }
      expect(resolDesatA).toBeTypeOf('function');
      expect(desatsNotificats).toEqual([]);
    } finally {
      await act(async () => { arrel.unmount(); });
      contenidor.remove();
    }
  });
});
