/**
 * v1.2.29 · Kit M3A (F7 · Peixet 2 EGM Codebase Details) · Higiene React 18/19
 * Concurrent Mode per a `RequireAuth` i `useSuperadminEstable`.
 *
 * Certifica sota `<StrictMode>` i `startTransition` + `<Suspense>` que:
 * 1. Cap render concurrent interromput (abans de commit) contamina el compte mostrat
 *    de `RequireAuth` ni l'últim rol resolt de `useSuperadminEstable`.
 * 2. Quan el commit és real, la renovació posterior del JWT (`estat === 'comprovant'`
 *    amb el mateix `currentUser.id`) preserva contingut i rol sense parpelleig,
 *    mentre que un canvi d'usuari, eixida o pèrdua de rol revoca al moment.
 *
 * Absorció r30 (Carril 1): només els tres primers tests del kit. Els de
 * `PublicacioEditable` queden fora amb el seu hunk (revisió 13, dictamen M3a).
 * El primer test caracteritza (també passa amb la base); el segon i el tercer
 * cauen sense el canvi a commit.
 */
import { StrictMode, Suspense, startTransition, useEffect, useState } from 'react';
import { act, cleanup, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, test, vi } from 'vitest';

const mockSessio = vi.hoisted(() => ({ valor: null }));

vi.mock('../contexts/SessionContext', () => ({
  ESTAT: { COMPROVANT: 'comprovant', DINS: 'dins', FORA: 'fora' },
  useSession: () => mockSessio.valor,
  useSessioOpcional: () => mockSessio.valor,
}));

vi.mock('../contexts/SessionContext.jsx', () => ({
  ESTAT: { COMPROVANT: 'comprovant', DINS: 'dins', FORA: 'fora' },
  useSession: () => mockSessio.valor,
  useSessioOpcional: () => mockSessio.valor,
}));

import { MemoryRouter, Route, Routes } from '../contexts/RouterContext';
import { RequireAuth } from './RequireAuth.jsx';
import { useSuperadminEstable } from '../../hooks/useSuperadminEstable.js';

const promesaInfinida = new Promise(() => {});
function Suspensor({ actiu }) {
  if (actiu) throw promesaInfinida;
  return null;
}

const creaSessio = (estat, idUsuari = null, rol = null) => ({
  estat,
  currentUser: idUsuari ? { id: idUsuari } : null,
  rol,
  esSuperadmin: rol === 'superadmin',
});

afterEach(() => {
  cleanup();
  mockSessio.valor = null;
});

describe('F7 · Higiene Concurrent Mode React 18/19 (StrictMode + startTransition)', () => {
  test('RequireAuth sota StrictMode: renovació sense desmuntar, pèrdua de rol i canvi d’usuari', () => {
    let muntatgesFill = 0;
    function FillPrivat() {
      useEffect(() => {
        muntatgesFill += 1;
      }, []);
      return <p>Àrea superadmin</p>;
    }

    mockSessio.valor = creaSessio('dins', 'u-1', 'superadmin');
    const arbre = () => (
      <StrictMode>
        <MemoryRouter>
          <Routes>
            <Route path="/registre" element={<p>Pantalla entrada</p>} />
            <Route
              path="/"
              element={(
                <RequireAuth rol="superadmin">
                  <FillPrivat />
                </RequireAuth>
              )}
            />
          </Routes>
        </MemoryRouter>
      </StrictMode>
    );

    const { rerender } = render(arbre());
    expect(screen.getByText('Àrea superadmin')).toBeTruthy();
    const muntatgesInicials = muntatgesFill;

    // Renovació del JWT amb el mateix compte: cap desmuntatge ni parpelleig.
    mockSessio.valor = creaSessio('comprovant', 'u-1', 'desconegut');
    rerender(arbre());
    expect(screen.getByText('Àrea superadmin')).toBeTruthy();
    expect(screen.queryByText('Comprovant la sessió…')).toBeNull();
    expect(muntatgesFill).toBe(muntatgesInicials);

    // Un altre compte en comprovació: desmunta i espera.
    mockSessio.valor = creaSessio('comprovant', 'u-2', 'desconegut');
    rerender(arbre());
    expect(screen.queryByText('Àrea superadmin')).toBeNull();
    expect(screen.getByText('Comprovant la sessió…')).toBeTruthy();

    // Torna u-1 autoritzat i tot seguit perd el rol superadmin.
    mockSessio.valor = creaSessio('dins', 'u-1', 'superadmin');
    rerender(arbre());
    expect(screen.getByText('Àrea superadmin')).toBeTruthy();

    mockSessio.valor = creaSessio('dins', 'u-1', 'usuari');
    rerender(arbre());
    expect(screen.getByRole('alert').textContent).toContain('Accés restringit');

    // En la següent renovació, u-1 ja no té accés previ compromés i espera.
    mockSessio.valor = creaSessio('comprovant', 'u-1', 'desconegut');
    rerender(arbre());
    expect(screen.queryByText('Àrea superadmin')).toBeNull();
    expect(screen.getByText('Comprovant la sessió…')).toBeTruthy();
  });

  test('RequireAuth: un render concurrent interromput (abans de commit) mai contamina mostrat.current', () => {
    let controla;
    function EscenariConcurrent() {
      const [estatUI, setEstatUI] = useState({
        sessio: creaSessio('comprovant', null, null),
        suspen: false,
      });
      controla = setEstatUI;
      mockSessio.valor = estatUI.sessio;
      return (
        <StrictMode>
          <MemoryRouter>
            <Suspense fallback={<p>Fallback exterior</p>}>
              <Routes>
                <Route
                  path="/"
                  element={(
                    <RequireAuth rol="superadmin">
                      <p>Secret compromés</p>
                    </RequireAuth>
                  )}
                />
              </Routes>
              <Suspensor actiu={estatUI.suspen} />
            </Suspense>
          </MemoryRouter>
        </StrictMode>
      );
    }

    render(<EscenariConcurrent />);
    expect(screen.getByText('Comprovant la sessió…')).toBeTruthy();

    // Render concurrent que avalua RequireAuth amb superadmin però suspén abans del commit!
    act(() => {
      startTransition(() => {
        controla({
          sessio: creaSessio('dins', 'u-1', 'superadmin'),
          suspen: true,
        });
      });
    });
    expect(screen.queryByText('Secret compromés')).toBeNull();

    // Actualització síncrona: cancel·la la suspensió i passa a 'comprovant' per a u-1.
    // Com que 'dins + superadmin' MAI es va comprometre al DOM, RequireAuth ha d'esperar!
    act(() => {
      controla({
        sessio: creaSessio('comprovant', 'u-1', 'desconegut'),
        suspen: false,
      });
    });
    expect(screen.queryByText('Secret compromés')).toBeNull();
    expect(screen.getByText('Comprovant la sessió…')).toBeTruthy();
  });

  test('useSuperadminEstable: un render concurrent interromput mai regala esSuperadmin ni esborra el compromés', () => {
    let controla;
    let observat = null;
    function LectorRol() {
      observat = useSuperadminEstable();
      return <output data-testid="estat-rol">{`${observat.esSuperadmin}:${observat.rolPendent}`}</output>;
    }
    function EscenariRol() {
      const [estatUI, setEstatUI] = useState({
        sessio: creaSessio('comprovant', null, null),
        suspen: false,
      });
      controla = setEstatUI;
      mockSessio.valor = estatUI.sessio;
      return (
        <StrictMode>
          <Suspense fallback={<p>Fallback rol</p>}>
            <LectorRol />
            <Suspensor actiu={estatUI.suspen} />
          </Suspense>
        </StrictMode>
      );
    }

    render(<EscenariRol />);
    expect(screen.getByTestId('estat-rol').textContent).toBe('false:true');

    // 1) Render especulatiu (suspés abans de commit) amb superadmin = true:
    act(() => {
      startTransition(() => {
        controla({
          sessio: creaSessio('dins', 'u-1', 'superadmin'),
          suspen: true,
        });
      });
    });

    // Cancel·la la transició cap a 'comprovant' d'u-1: no pot heretar un superadmin mai compromés!
    act(() => {
      controla({
        sessio: creaSessio('comprovant', 'u-1', 'desconegut'),
        suspen: false,
      });
    });
    expect(screen.getByTestId('estat-rol').textContent).toBe('false:true');

    // 2) Ara sí que comprometem u-1 com a superadmin real:
    act(() => {
      controla({
        sessio: creaSessio('dins', 'u-1', 'superadmin'),
        suspen: false,
      });
    });
    expect(screen.getByTestId('estat-rol').textContent).toBe('true:false');

    // Render especulatiu interromput cap a 'fora' no pot esborrar el superadmin compromés:
    act(() => {
      startTransition(() => {
        controla({
          sessio: creaSessio('fora', null, null),
          suspen: true,
        });
      });
    });
    act(() => {
      controla({
        sessio: creaSessio('comprovant', 'u-1', 'desconegut'),
        suspen: false,
      });
    });
    expect(screen.getByTestId('estat-rol').textContent).toBe('true:false');
  });
});
