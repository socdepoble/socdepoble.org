/* R27 integrador · Regressions de la postimatge exacta G27-5 v4.
   Port i sessió sintètics; proves DOM de concurrència i errors amb accessors. */
import { act, cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, test, vi } from 'vitest';

const m = vi.hoisted(() => ({
  llista: vi.fn(), inscriu: vi.fn(), repta: vi.fn(), verifica: vi.fn(), retira: vi.fn(),
  sessio: { nivell: 'aal1', currentUser: { id: 'persona-a' }, generacio: 1 },
}));

vi.mock('../../data/backendPort.js', () => ({
  teCapacitat: () => true,
  llistaFactors: (...args) => m.llista(...args),
  inscriuFactor: (...args) => m.inscriu(...args),
  reptaFactor: (...args) => m.repta(...args),
  verificaFactor: (...args) => m.verifica(...args),
  retiraFactor: (...args) => m.retira(...args),
}));
vi.mock('../../app/contexts/SessionContext.jsx', () => ({ useSession: () => m.sessio }));

import { SegonFactor } from './SegonFactor.jsx';
import { CODI_SEGON_FACTOR, MISSATGE_SEGON_FACTOR } from '../../data/errorsBackend.js';

const PENDENTS = [
  { id: 'pendent-a-1', estat: 'pendent', nom: 'Autenticador del Mestre' },
  { id: 'pendent-a-2', estat: 'pendent', nom: 'Autenticador del Mestre' },
];

beforeEach(() => {
  m.sessio = { nivell: 'aal1', currentUser: { id: 'persona-a' }, generacio: 1 };
  m.llista.mockReset().mockResolvedValue([]);
  m.inscriu.mockReset().mockResolvedValue({ id: 'factor-nou', secret: 'CLAU-SINTETICA', qr: null });
  m.repta.mockReset().mockResolvedValue({ repteId: 'repte-nou' });
  m.verifica.mockReset().mockResolvedValue({ nivell: 'aal2' });
  m.retira.mockReset().mockResolvedValue({});
});

afterEach(cleanup);

describe('SegonFactor · integració Gauntlet R27 sobre G27-5 v4', () => {
  test.each([
    ['persona A → B', { nivell: 'aal1', currentUser: { id: 'persona-b' }, generacio: 2 }],
    ['nova generació de la mateixa persona', { nivell: 'aal1', currentUser: { id: 'persona-a' }, generacio: 2 }],
  ])('no continua les retirades pendents antigues en canviar %s durant la primera promesa', async (_, sessioNova) => {
    let resolPrimera;
    m.llista.mockResolvedValueOnce(PENDENTS);
    m.retira.mockImplementationOnce(() => new Promise((resolve) => { resolPrimera = resolve; }));
    const { rerender } = render(<SegonFactor />);
    await screen.findByText('Sense segon factor');
    await act(async () => {
      fireEvent.click(screen.getByRole('button', { name: 'Activa el segon factor' }));
    });
    expect(m.retira.mock.calls).toEqual([['pendent-a-1']]);

    m.sessio = sessioNova;
    rerender(<SegonFactor />);
    await act(async () => { resolPrimera({}); });

    expect(m.retira.mock.calls).toEqual([['pendent-a-1']]);
    expect(m.inscriu).not.toHaveBeenCalled();
    expect(screen.queryByText('CLAU-SINTETICA')).toBeNull();
  });

  test.each(['llista', 'inscriu'])('un error amb getter name en %s no executa l’accessor ni es confon amb una cancel·lació', async (operacio) => {
    let cridesName = 0;
    const error = {};
    Object.defineProperty(error, 'name', {
      get() { cridesName += 1; return 'AbortError'; },
    });
    m[operacio].mockRejectedValueOnce(error);
    render(<SegonFactor />);
    if (operacio === 'inscriu') {
      await screen.findByText('Sense segon factor');
      await act(async () => {
        fireEvent.click(screen.getByRole('button', { name: 'Activa el segon factor' }));
      });
    } else {
      await act(async () => { await Promise.resolve(); });
    }
    expect(cridesName).toBe(0);
    expect(screen.getByRole('alert').textContent).toContain(MISSATGE_SEGON_FACTOR[CODI_SEGON_FACTOR.DESCONEGUT]);
  });

  test.each([
    ['persona A → B', { nivell: 'aal1', currentUser: { id: 'persona-b' }, generacio: 2 }],
    ['nova generació de la mateixa persona', { nivell: 'aal1', currentUser: { id: 'persona-a' }, generacio: 2 }],
  ])('cancel·lar no envia la retirada d’A si canvia %s abans de la microtasca', async (_, sessioNova) => {
    const { rerender } = render(<SegonFactor />);
    await screen.findByText('Sense segon factor');
    await act(async () => {
      fireEvent.click(screen.getByRole('button', { name: 'Activa el segon factor' }));
    });
    expect(screen.getByText('CLAU-SINTETICA')).toBeTruthy();

    fireEvent.click(screen.getByRole('button', { name: 'Cancel·la' }));
    m.sessio = sessioNova;
    rerender(<SegonFactor />);
    await act(async () => { await Promise.resolve(); });

    expect(m.retira).not.toHaveBeenCalled();
    expect(screen.queryByText('CLAU-SINTETICA')).toBeNull();
  });

  test.each([
    ['Error amb name de dades', () => Object.assign(new Error('cancel·lació sintètica'), { name: 'AbortError' })],
    ['DOMException nativa', () => new DOMException('cancel·lació sintètica', 'AbortError')],
  ])('una cancel·lació real (%s) continua sense mostrar error', async (_, errorCancel) => {
    m.inscriu.mockRejectedValueOnce(errorCancel());
    render(<SegonFactor />);
    await screen.findByText('Sense segon factor');
    await act(async () => {
      fireEvent.click(screen.getByRole('button', { name: 'Activa el segon factor' }));
    });
    expect(screen.queryByRole('alert')).toBeNull();
    expect(screen.getByRole('button', { name: 'Activa el segon factor' }).disabled).toBe(false);
  });
});
