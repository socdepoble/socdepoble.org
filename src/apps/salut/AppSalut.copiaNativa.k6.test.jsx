/* K6-CL-R1.1-01 · Dins de l'app nativa (Capacitor), un clic sobre una adreça
   blob: no desa res: iOS cancel·la la navegació i Android no la descarrega.
   Abans, Salut deia «Còpia descarregada» i desava ultimaCopia igualment, i el
   full per al metge deia «Fet». Ara, dins de l'app, el fitxer es lliura pel menú
   de compartir del sistema si n'hi ha; si no n'hi ha o la persona el tanca, cap
   èxit ni cap marca. A la web, el de sempre. Dades sintètiques en memòria. */
import { afterEach, beforeEach, describe, expect, test, vi } from 'vitest';
import { cleanup, fireEvent, screen, waitFor, within } from '@testing-library/react';
import { ENTORN_OBERT, muntaPlataforma } from '../plataforma/__fixtures__/munta.jsx';
import { _reiniciaPreferencies } from '../plataforma/preferenciesApps.js';
import { creaRegistre } from '../plataforma/registreApps.js';
import manifestSalut from './manifest.js';
import AppSalut from './AppSalut.jsx';
import { carregaTot, creaMagatzemSalut, desaMeta } from './magatzem.js';

const ENTORN = Object.freeze({ ...ENTORN_OBERT, produccio: false });
const ARA = new Date(2026, 9, 5, 9, 30);
const EXIT = 'Còpia descarregada. Guarda-la en un lloc segur.';
const AVIS = 'Este navegador no pot descarregar fitxers.';
const FET_FULL = 'Fet. Busca el fitxer a les descàrregues.';
let magatzem;
let n;
let clic;
let creaUrl;

function munta(url) {
  const App = () => (
    <AppSalut magatzem={magatzem} rellotge={() => ARA} ofsetDe={() => 120}
      nouId={() => { n += 1; return `00000000-0000-4000-8000-${String(n).padStart(12, '0')}`; }} />
  );
  const carrega = vi.fn(() => Promise.resolve({ default: App }));
  muntaPlataforma(url, { registre: creaRegistre({ internes: [{ ...manifestSalut, carrega }] }), entorn: ENTORN });
}

const acceptaAvis = () => desaMeta(magatzem, 'avis', { acceptatA: '2026-10-01T08:00:00.000Z', versio: 1 });
const simulaAppNativa = () => { window.Capacitor = { isNativePlatform: () => true, getPlatform: () => 'ios' }; };
function posaCompartir(share, canShare = vi.fn(() => true)) {
  Object.defineProperty(navigator, 'share', { value: share, configurable: true, writable: true });
  Object.defineProperty(navigator, 'canShare', { value: canShare, configurable: true, writable: true });
}

/* Clica «Descarrega una còpia» i espera el missatge, siga el que siga. */
async function demanaCopia() {
  munta('/app/salut/copia');
  fireEvent.click(await screen.findByRole('button', { name: 'Descarrega una còpia' }));
  await waitFor(() => expect(screen.queryByText(EXIT) || screen.queryByText(AVIS)).toBeTruthy());
}

beforeEach(async () => {
  n = 0;
  window.localStorage.clear();
  _reiniciaPreferencies();
  magatzem = creaMagatzemSalut({ idb: null, navegador: null, Canal: null });
  vi.stubGlobal('ResizeObserver', class { observe() {} disconnect() {} });
  vi.spyOn(HTMLElement.prototype, 'clientWidth', 'get').mockReturnValue(1400);
  creaUrl = vi.fn(() => 'blob:prova');
  vi.stubGlobal('URL', Object.assign(Object.create(URL), { createObjectURL: creaUrl, revokeObjectURL: () => {} }));
  clic = vi.spyOn(HTMLAnchorElement.prototype, 'click').mockImplementation(() => {});
  await acceptaAvis();
});

afterEach(() => {
  cleanup();
  window.history.replaceState(null, '', '/');
  delete window.Capacitor;
  delete navigator.share;
  delete navigator.canShare;
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
});

describe('la còpia de seguretat dins de l’app nativa', () => {
  test('sense menú de compartir: cap clic blob:, cap «descarregada» i cap ultimaCopia', async () => {
    simulaAppNativa();
    await demanaCopia();
    expect(clic).not.toHaveBeenCalled();
    expect(screen.queryByText(EXIT)).toBeNull();
    expect(screen.getByText(AVIS)).toBeTruthy();
    expect((await carregaTot(magatzem)).ultimaCopia).toBeNull();
    expect(screen.getByText('Encara no has fet cap còpia.')).toBeTruthy();
  });

  test('amb el menú de compartir: el fitxer va al menú i, quan es resol, l’èxit i la marca', async () => {
    simulaAppNativa();
    const share = vi.fn(() => Promise.resolve());
    posaCompartir(share);
    await demanaCopia();
    expect(clic).not.toHaveBeenCalled();
    expect(share).toHaveBeenCalledTimes(1);
    const [{ files: [fitxer] }] = share.mock.calls[0];
    expect(fitxer).toBeInstanceOf(File);
    expect(fitxer.name).toBe('copia_2026-10-05.json');
    expect(await fitxer.text()).toContain('"apunts"');
    expect(screen.getByText(EXIT)).toBeTruthy();
    await waitFor(async () => expect((await carregaTot(magatzem)).ultimaCopia).toBe(ARA.toISOString()));
  });

  test('la persona tanca el menú (AbortError): cap èxit ni cap marca', async () => {
    simulaAppNativa();
    posaCompartir(vi.fn(() => Promise.reject(new DOMException('tancat', 'AbortError'))));
    await demanaCopia();
    expect(clic).not.toHaveBeenCalled();
    expect(screen.queryByText(EXIT)).toBeNull();
    expect((await carregaTot(magatzem)).ultimaCopia).toBeNull();
  });

  test('el sistema no pot compartir este fitxer (canShare fals): no es crida share i cap èxit', async () => {
    simulaAppNativa();
    const share = vi.fn(() => Promise.resolve());
    posaCompartir(share, vi.fn(() => false));
    await demanaCopia();
    expect(share).not.toHaveBeenCalled();
    expect(clic).not.toHaveBeenCalled();
    expect(screen.queryByText(EXIT)).toBeNull();
    expect((await carregaTot(magatzem)).ultimaCopia).toBeNull();
  });

  test('el full per al metge: dins de l’app, sense menú de compartir, cap «Fet» ni cap clic blob:', async () => {
    simulaAppNativa();
    await magatzem.desa('apunts', { id: '00000000-0000-4000-8000-000000000099', tipus: 'miccio', moment: '2026-10-05T08:00', ofsetMin: 120, jornada: '2026-10-05', mesura: 'no-mesurat', lloc: 'vater' });
    munta('/app/salut/full?des=2026-10-05&dies=1');
    fireEvent.click(await screen.findByRole('button', { name: 'Exporta' }));
    const dialeg = await screen.findByRole('dialog', { name: 'Exportar el full per al metge' });
    fireEvent.click(within(dialeg).getByRole('button', { name: 'Descarrega' }));
    await waitFor(() => expect(within(dialeg).queryByText(FET_FULL) || within(dialeg).queryByText(AVIS)).toBeTruthy());
    expect(clic).not.toHaveBeenCalled();
    expect(within(dialeg).queryByText(FET_FULL)).toBeNull();
    expect(within(dialeg).getByText(AVIS)).toBeTruthy();
  });
});

describe('a la web, el de sempre', () => {
  test('la còpia es descarrega amb el clic blob:, diu «descarregada» i desa ultimaCopia', async () => {
    const share = vi.fn(() => Promise.resolve());
    posaCompartir(share);
    await demanaCopia();
    expect(clic).toHaveBeenCalledTimes(1);
    expect(creaUrl).toHaveBeenCalledTimes(1);
    expect(share).not.toHaveBeenCalled();
    expect(screen.getByText(EXIT)).toBeTruthy();
    await waitFor(async () => expect((await carregaTot(magatzem)).ultimaCopia).toBe(ARA.toISOString()));
  });
});
