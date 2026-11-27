/* Onada Nocturna v1.2.27 (G27-7 · IDEA-388 + esmenes R3 G275-F01/F02/F03) */
import { act, cleanup, fireEvent, render, screen, within } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, test, vi } from 'vitest';

const m = vi.hoisted(() => ({
  caps: new Set(['segonFactor']),
  llista: vi.fn(),
  inscriu: vi.fn(),
  repta: vi.fn(),
  verifica: vi.fn(),
  retira: vi.fn(),
  sessio: { nivell: 'aal1', esSuperadmin: true, calSegonFactor: true, currentUser: { id: 'usr-a' }, generacio: 1 },
  idiomaMostra: 'Tanca la sessió',
}));

vi.mock('../../data/backendPort.js', () => ({
  teCapacitat: (cap) => m.caps.has(cap),
  llistaFactors: (...args) => m.llista(...args),
  inscriuFactor: (...args) => m.inscriu(...args),
  reptaFactor: (...args) => m.repta(...args),
  verificaFactor: (...args) => m.verifica(...args),
  retiraFactor: (...args) => m.retira(...args),
}));
vi.mock('../../app/contexts/SessionContext.jsx', () => ({ useSession: () => m.sessio }));
vi.mock('../../components/PedraSeca/hooks/useTraductorOpcional.js', async (importOriginal) => {
  const actual = await importOriginal();
  return {
    ...actual,
    useTraductorOpcional: () => (clau, defecte) => (clau === 'section.xat.ajustos.tancaSessio' ? m.idiomaMostra : defecte),
  };
});

import { SegonFactor } from './SegonFactor.jsx';
import { APPS_SEGON_FACTOR, textDErrorSegonFactorTraduit, textosSegonFactor } from './i18nSegonFactor.js';
import { CODI_SEGON_FACTOR, errorDeSegonFactor } from '../../data/errorsBackend.js';

const INSCRIPCIO_A = Object.freeze({
  id: 'f-idea388-a',
  qr: 'data:image/svg+xml;utf-8,<svg></svg>',
  secret: 'SECRETAAAA111111',
  uri: 'otpauth://totp/socdepoble-a',
});
const INSCRIPCIO_B = Object.freeze({
  id: 'f-idea388-b',
  qr: 'data:image/svg+xml;utf-8,<svg></svg>',
  secret: 'SECRETBBBB222222',
  uri: 'otpauth://totp/socdepoble-b',
});

beforeEach(() => {
  m.caps = new Set(['segonFactor']);
  m.sessio = { nivell: 'aal1', esSuperadmin: true, calSegonFactor: true, currentUser: { id: 'usr-a' }, generacio: 1 };
  m.idiomaMostra = 'Tanca la sessió';
  m.llista.mockReset().mockResolvedValue([]);
  m.inscriu.mockReset().mockResolvedValue(INSCRIPCIO_A);
  m.repta.mockReset().mockResolvedValue({ repteId: 'r1', caduca: null });
  m.verifica.mockReset().mockResolvedValue({ nivell: 'aal2' });
  m.retira.mockReset().mockResolvedValue({ id: 'f-idea388-a' });
});

afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
});

describe('SegonFactor · IDEA-388 humanització 2FA en 5 llengües + blindatge R3 (F01/F02/F03)', () => {
  test('explica en llenguatge clar que és opcional per a veïns i obligatori només per a administrar', async () => {
    const { container } = render(<SegonFactor />);
    expect(await screen.findByText('Què és el segon factor i qui el necessita?')).toBeTruthy();
    expect(container.textContent).toContain('totalment opcional per a veïns');
    expect(container.textContent).toContain('només és obligatori per a administrar el poble');
    expect(container.querySelector('[style]')).toBeNull();
  });

  test('en inscripció mostra els 3 passos ordenats, els 3 enllaços oficials d’apps i copia la clau al porta-retalls', async () => {
    const writeText = vi.fn().mockResolvedValue(undefined);
    Object.defineProperty(navigator, 'clipboard', { configurable: true, value: { writeText } });

    const { container } = render(<SegonFactor />);
    await screen.findByText('Sense segon factor');
    await act(async () => { fireEvent.click(screen.getByRole('button', { name: 'Activa el segon factor' })); });

    expect(container.querySelectorAll('ol.sdp-segon-factor__passos > li')).toHaveLength(3);
    const llistaApps = container.querySelector('ul.sdp-segon-factor__apps');
    const enllacos = within(llistaApps).getAllByRole('link');
    expect(enllacos).toHaveLength(APPS_SEGON_FACTOR.length);
    for (let i = 0; i < APPS_SEGON_FACTOR.length; i += 1) {
      expect(enllacos[i].getAttribute('href')).toBe(APPS_SEGON_FACTOR[i].url);
      expect(enllacos[i].getAttribute('rel')).toBe('noopener noreferrer');
    }

    await act(async () => { fireEvent.click(screen.getByRole('button', { name: 'Copia la clau secreta' })); });
    expect(writeText).toHaveBeenCalledWith(INSCRIPCIO_A.secret);
    expect(screen.getByRole('status').textContent).toContain('Clau secreta copiada al porta-retalls');
  });

  test('G275-F01 · una promesa de còpia d’A que resol o rebutja després de cancel·lar i inscriure B MAI etiqueta B', async () => {
    let resolA;
    const writeText = vi.fn().mockImplementationOnce(() => new Promise((r) => { resolA = r; }));
    Object.defineProperty(navigator, 'clipboard', { configurable: true, value: { writeText } });

    m.inscriu.mockResolvedValueOnce(INSCRIPCIO_A).mockResolvedValueOnce(INSCRIPCIO_B);
    render(<SegonFactor />);
    await screen.findByText('Sense segon factor');

    await act(async () => { fireEvent.click(screen.getByRole('button', { name: 'Activa el segon factor' })); });
    expect(screen.getByText(INSCRIPCIO_A.secret)).toBeTruthy();
    fireEvent.click(screen.getByRole('button', { name: 'Copia la clau secreta' }));

    await act(async () => { fireEvent.click(screen.getByRole('button', { name: 'Cancel·la' })); });
    await act(async () => { fireEvent.click(screen.getByRole('button', { name: 'Activa el segon factor' })); });
    expect(screen.getByText(INSCRIPCIO_B.secret)).toBeTruthy();

    await act(async () => { resolA(); });
    expect(screen.queryByRole('status')).toBeNull();
    expect(screen.queryByRole('alert')).toBeNull();
  });

  test('G275-F01 (rebuig) · un rebuig tardà de clipboard d’A no mostra error sobre la inscripció B', async () => {
    let rebutjaA;
    const writeText = vi.fn().mockImplementationOnce(() => new Promise((_, rej) => { rebutjaA = rej; }));
    Object.defineProperty(navigator, 'clipboard', { configurable: true, value: { writeText } });

    m.inscriu.mockResolvedValueOnce(INSCRIPCIO_A).mockResolvedValueOnce(INSCRIPCIO_B);
    render(<SegonFactor />);
    await screen.findByText('Sense segon factor');

    await act(async () => { fireEvent.click(screen.getByRole('button', { name: 'Activa el segon factor' })); });
    fireEvent.click(screen.getByRole('button', { name: 'Copia la clau secreta' }));
    await act(async () => { fireEvent.click(screen.getByRole('button', { name: 'Cancel·la' })); });
    await act(async () => { fireEvent.click(screen.getByRole('button', { name: 'Activa el segon factor' })); });

    await act(async () => { rebutjaA(new Error('denied')); });
    expect(screen.queryByRole('alert')).toBeNull();
  });

  test.each([
    ['es', 'Cerrar sesión', 'Hay que iniciar sesión para gestionar el segundo factor.', 'El segundo factor no está disponible en este modo'],
    ['en', 'Log out', 'You need to sign in to manage two-factor authentication.', 'Two-factor authentication is unavailable in this mode'],
    ['eu', 'Itxi saioa', 'Saioa hasi behar duzu bigarren faktorea kudeatzeko.', 'Bigarren faktorea ez dago erabilgarri modu honetan'],
    ['gl', 'Pechar sesión', 'Cómpre iniciar sesión para xestionar o segundo factor.', 'O segundo factor non está dispoñible neste modo'],
  ])('G275-F02 · en %s els cossos d’error (SENSE_SESSIO i NO_DISPONIBLE) es traduïxen sense valencià ni text cru del proveïdor', async (codi, mostra, esperatError, esperatNoDisp) => {
    m.idiomaMostra = mostra;
    m.llista.mockRejectedValueOnce(errorDeSegonFactor(CODI_SEGON_FACTOR.SENSE_SESSIO, new Error('raw provider JWT leak')));

    const { unmount } = render(<SegonFactor />);
    const alerta = await screen.findByRole('alert');
    expect(alerta.textContent).toContain(esperatError);
    expect(alerta.textContent).not.toContain('Cal iniciar sessió');
    expect(alerta.textContent).not.toContain('raw provider JWT leak');
    unmount();

    m.caps = new Set();
    render(<SegonFactor />);
    expect(screen.getByText(new RegExp(esperatNoDisp))).toBeTruthy();
    expect(document.body.textContent).not.toContain('El segon factor no està disponible');
  });

  test('G275-F03 · canviar de persona A -> B sense desmuntar oculta el secret d’A en el mateix render i descarta inscripcions pendents d’A', async () => {
    let resolInscriuA;
    m.inscriu.mockImplementationOnce(() => new Promise((r) => { resolInscriuA = r; }));

    const { rerender } = render(<SegonFactor />);
    await screen.findByText('Sense segon factor');
    fireEvent.click(screen.getByRole('button', { name: 'Activa el segon factor' }));

    // Canvi de persona A -> B mentre inscriuFactor(A) encara està pendent
    m.sessio = { nivell: 'aal1', esSuperadmin: true, calSegonFactor: true, currentUser: { id: 'usr-b' }, generacio: 2 };
    rerender(<SegonFactor />);

    await act(async () => { resolInscriuA(INSCRIPCIO_A); });
    expect(screen.queryByText(INSCRIPCIO_A.secret)).toBeNull();

    // Ara inscriu per a B i torna a canviar a C: el secret de B ha de desaparéixer a l'instant
    m.inscriu.mockResolvedValueOnce(INSCRIPCIO_B);
    await screen.findByText('Sense segon factor');
    await act(async () => { fireEvent.click(screen.getByRole('button', { name: 'Activa el segon factor' })); });
    expect(screen.getByText(INSCRIPCIO_B.secret)).toBeTruthy();

    m.sessio = { nivell: 'aal1', esSuperadmin: true, calSegonFactor: true, currentUser: { id: 'usr-c' }, generacio: 3 };
    rerender(<SegonFactor />);
    expect(screen.queryByText(INSCRIPCIO_B.secret)).toBeNull();
  });

  test.each([
    ['ca', 'Tanca la sessió', 'Com activar-lo en 3 passos senzills', 'Copia la clau secreta'],
    ['es', 'Cerrar sesión', 'Cómo activarlo en 3 pasos sencillos', 'Copia la clave secreta'],
    ['en', 'Log out', 'How to turn it on in 3 simple steps', 'Copy secret key'],
    ['eu', 'Itxi saioa', 'Nola aktibatu 3 urrats errazetan', 'Kopiatu gako sekretua'],
    ['gl', 'Pechar sesión', 'Como activalo en 3 pasos sinxelos', 'Copia a chave secreta'],
  ])('els 5 idiomes (%s) mostren els 3 passos i el botó de còpia traduïts', async (codi, mostra, guia, copia) => {
    m.idiomaMostra = mostra;
    const tx = textosSegonFactor({ language: codi });
    expect(tx.guiaTitol).toBe(guia);
    expect(tx.copiaClau).toBe(copia);

    render(<SegonFactor />);
    await screen.findByText(tx.titolSenseFactor);
    await act(async () => { fireEvent.click(screen.getByRole('button', { name: tx.botoActiva })); });
    expect(screen.getByText(guia)).toBeTruthy();
    expect(screen.getByRole('button', { name: copia })).toBeTruthy();
  });

  test('V7 robustesa accessors · textDErrorSegonFactorTraduit no invoca cap getter d’entrada en cap dels 5 idiomes', () => {
    for (const lang of ['ca', 'es', 'en', 'eu', 'gl']) {
      const tx = textosSegonFactor({ language: lang });
      let cridesCode = 0;
      let cridesMessage = 0;
      let cridesStatus = 0;
      const errSintetic = {};
      Object.defineProperty(errSintetic, 'code', {
        enumerable: true,
        get() { cridesCode += 1; return 'marcador-privat-getter'; },
      });
      Object.defineProperty(errSintetic, 'message', {
        enumerable: true,
        get() { cridesMessage += 1; return 'Failed to fetch'; },
      });
      Object.defineProperty(errSintetic, 'status', {
        enumerable: true,
        get() { cridesStatus += 1; return 0; },
      });
      const resultat = textDErrorSegonFactorTraduit(errSintetic, tx);
      expect(cridesCode).toBe(0);
      expect(cridesMessage).toBe(0);
      expect(cridesStatus).toBe(0);
      expect(resultat).toBe(tx.errors[CODI_SEGON_FACTOR.DESCONEGUT]);
      expect(resultat).not.toContain('marcador-privat-getter');
    }
  });

  test('fallback manual del porta-retalls quan navigator.clipboard no està disponible', async () => {
    Object.defineProperty(navigator, 'clipboard', { value: undefined, configurable: true });
    render(<SegonFactor />);
    fireEvent.click(await screen.findByRole('button', { name: 'Activa el segon factor' }));
    await screen.findByText(INSCRIPCIO_A.secret);
    await act(async () => {
      fireEvent.click(screen.getByRole('button', { name: 'Copia la clau secreta' }));
    });
    expect(screen.getByRole('alert').textContent).toContain('No s’ha pogut copiar automàticament');
  });
});
