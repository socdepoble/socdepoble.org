/**
 * GaleriaBotanicaPedraSeca.vel.k13.test.jsx — Onada v1.2.27 · K13-IPAD-01 (P1).
 * Tancar el zoom amb un toc al vel (fora del rectangle del <dialog>) no pot activar el control que hi ha davall.
 * El zoom es tancava al pointerup: React buidava l'actualització i l'efecte dialog.close() abans del touchend, i el
 * mousedown/click compatible del toc anava, per hit-test, al botó de davall («Imatge següent →»): un clic fantasma
 * a l'iPad, a Android i al Chromium tàctil. Com el Dialeg canònic, el vel tanca al click dirigit al mateix <dialog>.
 */
import { cleanup, fireEvent, render, screen, within } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, test, vi } from 'vitest';
import GaleriaBotanicaPedraSeca from './GaleriaBotanicaPedraSeca.jsx';
import { textosFitxaBotanica } from './i18nFitxaBotanica.js';

const FOTOS = [
  {
    file_title: 'File:Taxus baccata arils.jpg',
    url_thumb_640: 'https://upload.wikimedia.org/wikipedia/commons/thumb/a/a1/Taxus_arils.jpg/640px-Taxus_arils.jpg',
    mime: 'image/jpeg', llicencia: 'CC BY-SA 4.0', autoria: 'Botànic Test',
    verificacio_visio: { vista: 'fruit_llavor' }, aprovada: true, thumb_sha256: 'sha-fruit-1',
  },
  {
    file_title: 'File:Taxus baccata tree.jpg',
    url_thumb_640: 'https://upload.wikimedia.org/wikipedia/commons/thumb/b/b2/Taxus_tree.jpg/640px-Taxus_tree.jpg',
    mime: 'image/jpeg', llicencia: 'CC0 1.0', autoria: 'Fotògraf Test',
    verificacio_visio: { vista: 'habit' }, aprovada: true, thumb_sha256: 'sha-habit-1',
  },
];

/* El rectangle del <dialog> a la pantalla; jsdom no fa maquetació i el tornaria buit. */
const RECTANGLE = { left: 100, top: 100, right: 500, bottom: 400, width: 400, height: 300, x: 100, y: 100 };
const FORA = { clientX: 20, clientY: 20 };
const DINS = { clientX: 300, clientY: 250 };

const tx = textosFitxaBotanica('ca');

function obriZoom() {
  const { container } = render(<GaleriaBotanicaPedraSeca fotos={FOTOS} nom="Teix" binomi="Taxus baccata" llengua="ca" />);
  const dialeg = container.querySelector('dialog.sdp-galeria-zoom');
  vi.spyOn(dialeg, 'getBoundingClientRect').mockReturnValue(RECTANGLE);
  fireEvent.click(screen.getAllByRole('button', { name: /Amplia la imatge/i })[0]);
  expect(dialeg.hasAttribute('open')).toBe(true);
  return { container, dialeg };
}

const obert = (dialeg) => dialeg.hasAttribute('open') && Boolean(dialeg.querySelector('img'));

beforeEach(() => {
  vi.stubGlobal('ResizeObserver', class { observe() {} unobserve() {} disconnect() {} });
});

afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
});

describe('K13-IPAD-01 · el vel del zoom de la galeria tanca al click, no al pointerup', () => {
  test('un toc fora del rectangle no tanca el <dialog> al pointerup: el tanca el click dirigit al mateix <dialog>', () => {
    const { dialeg } = obriZoom();
    fireEvent.pointerDown(dialeg, FORA);
    fireEvent.pointerUp(dialeg, FORA);
    /* Si es tancara ací, el mousedown/click compatible del toc cauria al control de davall del vel. */
    expect(obert(dialeg)).toBe(true);
    fireEvent.click(dialeg, FORA);
    expect(dialeg.hasAttribute('open')).toBe(false);
    expect(dialeg.querySelector('img')).toBeNull();
  });

  test('pointerdown dins de la imatge i click fora (arrossegar cap al vel) no tanca el zoom', () => {
    const { dialeg } = obriZoom();
    const img = dialeg.querySelector('img');
    fireEvent.pointerDown(img, DINS);
    fireEvent.pointerUp(dialeg, FORA);
    fireEvent.click(dialeg, FORA);
    expect(obert(dialeg)).toBe(true);
  });

  test('un click dins del rectangle del <dialog> no el tanca', () => {
    const { dialeg } = obriZoom();
    fireEvent.pointerDown(dialeg, DINS);
    fireEvent.pointerUp(dialeg, DINS);
    fireEvent.click(dialeg, DINS);
    expect(obert(dialeg)).toBe(true);
  });

  test('el botó ✕ continua tancant el zoom', () => {
    const { dialeg } = obriZoom();
    fireEvent.click(within(dialeg).getByRole('button', { name: tx.tancarZoom }));
    expect(dialeg.hasAttribute('open')).toBe(false);
    expect(dialeg.querySelector('img')).toBeNull();
  });

  test('la tecla Escape continua tancant el zoom (el navegador hi dispara cancel i close) i es pot tornar a obrir', () => {
    const { dialeg } = obriZoom();
    fireEvent.keyDown(dialeg, { key: 'Escape', code: 'Escape' });
    /* jsdom no implementa la petició de tancament del <dialog>: es reproduïx la del navegador (closedby="any"). */
    fireEvent(dialeg, new Event('cancel', { cancelable: true }));
    dialeg.removeAttribute('open');
    fireEvent(dialeg, new Event('close'));
    expect(dialeg.querySelector('img')).toBeNull();
    fireEvent.click(screen.getAllByRole('button', { name: /Amplia la imatge/i })[0]);
    expect(obert(dialeg)).toBe(true);
  });
});
