/* K6-CL-R1.1-01 · Dins de l'app nativa (Capacitor), un clic sobre una adreça
   blob: no desa res: iOS cancel·la la navegació i Android no la descarrega.
   Abans, l'Arbre deia «Fitxer descarregat» i anotava la còpia igualment. Ara,
   dins de l'app, el fitxer es lliura pel menú de compartir del sistema si n'hi
   ha; si no n'hi ha o la persona el tanca, l'avís de sempre («copia el text»),
   cap èxit ni cap marca. A la web, el de sempre. Dades sintètiques en memòria. */
import { afterEach, beforeEach, describe, expect, test, vi } from 'vitest';
import { cleanup, fireEvent, screen, waitFor } from '@testing-library/react';
import { ENTORN_OBERT, muntaPlataforma } from '../plataforma/__fixtures__/munta.jsx';
import { _reiniciaPreferencies } from '../plataforma/preferenciesApps.js';
import { creaRegistre } from '../plataforma/registreApps.js';
import manifestGenealogia from './manifest.js';
import AppGenealogia from './AppGenealogia.jsx';
import { VERSIO_AVIS } from './textos.js';
import { carregaMeta, creaMagatzemGenealogia, desaArbre, desaMeta } from './magatzem.js';
import { ARBRE_ID, complet, persona, rel, uid } from './nucli/__fixtures__/arbreSintetic.js';

const ENTORN = Object.freeze({ ...ENTORN_OBERT, produccio: false });
const ARA = new Date(2026, 10, 11, 9, 30);
const EXIT = 'Fitxer descarregat. Guarda’l en un lloc segur.';
const AVIS = 'Este navegador no pot descarregar fitxers: copia el text.';
let magatzem;
let n;
let clic;
let creaUrl;

function munta(url) {
  const App = () => (
    <AppGenealogia magatzem={magatzem} rellotge={() => ARA}
      nouId={() => { n += 1; return `00000000-0000-4000-8000-${String(9000 + n).padStart(12, '0')}`; }} />
  );
  const carrega = vi.fn(() => Promise.resolve({ default: App }));
  muntaPlataforma(url, { registre: creaRegistre({ internes: [{ ...manifestGenealogia, carrega }] }), entorn: ENTORN });
}

const simulaAppNativa = () => { window.Capacitor = { isNativePlatform: () => true, getPlatform: () => 'ios' }; };
function posaCompartir(share, canShare = vi.fn(() => true)) {
  Object.defineProperty(navigator, 'share', { value: share, configurable: true, writable: true });
  Object.defineProperty(navigator, 'canShare', { value: canShare, configurable: true, writable: true });
}

/* Prepara el fitxer, clica «Descarrega» i espera el missatge, siga el que siga.
   K17-CL-R5.2-01 · La marca de còpia és només de la còpia sencera (intercanvi/copia):
   el GEDCOM per a compartir s'anonimitza i no recupera l'arbre. */
const COPIA = '/app/genealogia/intercanvi/copia';
async function descarregaGedcom(url) {
  munta(url);
  fireEvent.click(await screen.findByRole('button', { name: 'Prepara el fitxer' }));
  await screen.findByRole('textbox', { name: 'Revisa el contingut' });
  fireEvent.click(screen.getByRole('button', { name: 'Descarrega' }));
  await waitFor(() => expect(screen.queryByText(EXIT) || screen.queryByText(AVIS)).toBeTruthy());
}

beforeEach(async () => {
  n = 0;
  window.localStorage.clear();
  _reiniciaPreferencies();
  magatzem = creaMagatzemGenealogia({ idb: null, navegador: null, Canal: null, anyActual: 2026 });
  vi.stubGlobal('ResizeObserver', class { observe() {} disconnect() {} });
  vi.spyOn(HTMLElement.prototype, 'clientWidth', 'get').mockReturnValue(1400);
  creaUrl = vi.fn(() => 'blob:local');
  vi.stubGlobal('URL', Object.assign(Object.create(URL), { createObjectURL: creaUrl, revokeObjectURL: vi.fn() }));
  clic = vi.spyOn(HTMLAnchorElement.prototype, 'click').mockImplementation(() => {});
  await desaMeta(magatzem, 'avis', { acceptatA: '2026-11-01T08:00:00.000Z', versio: VERSIO_AVIS });
  const persones = [
    persona(1, { nom: 'Inventada', cognom1: 'Viva', sexe: 'F', naixement: '1990', viva: 'si' }),
    persona(2, { nom: 'Pare', cognom1: 'Exemple', sexe: 'M', naixement: '1960?', viva: 'no', estat: 'confirmat' })
  ];
  await desaArbre(magatzem, complet(persones, [rel(11, 'progenitor', 2, 1)], { arrelId: uid(1) }));
  await desaMeta(magatzem, 'arbreActiu', ARBRE_ID);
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

describe('exportar l’arbre dins de l’app nativa', () => {
  test('sense menú de compartir: cap clic blob:, l’avís de copiar el text i cap marca de còpia', async () => {
    simulaAppNativa();
    await descarregaGedcom(COPIA);
    expect(clic).not.toHaveBeenCalled();
    expect(screen.queryByText(EXIT)).toBeNull();
    expect(screen.getByText(AVIS)).toBeTruthy();
    expect((await carregaMeta(magatzem)).ultimaCopia).toBeNull();
  });

  test('amb el menú de compartir: la còpia de seguretat va al menú i, quan es resol, l’èxit i la marca', async () => {
    simulaAppNativa();
    const share = vi.fn(() => Promise.resolve());
    posaCompartir(share);
    await descarregaGedcom(COPIA);
    expect(clic).not.toHaveBeenCalled();
    expect(share).toHaveBeenCalledTimes(1);
    const [{ files: [fitxer] }] = share.mock.calls[0];
    expect(fitxer).toBeInstanceOf(File);
    /* El nom porta el dia de prepara() (new Date(), no el rellotge de l'app) i mai cap nom de persona. */
    expect(fitxer.name).toMatch(/^arbre-genealogic-\d{4}-\d{2}-\d{2}\.json$/);
    expect(JSON.parse(await fitxer.text()).copiaSencera).toBe(true);
    expect(screen.getByText(EXIT)).toBeTruthy();
    await waitFor(async () => expect((await carregaMeta(magatzem)).ultimaCopia).toBe(ARA.toISOString()));
  });

  test('la persona tanca el menú (AbortError): cap èxit ni cap marca', async () => {
    simulaAppNativa();
    posaCompartir(vi.fn(() => Promise.reject(new DOMException('tancat', 'AbortError'))));
    await descarregaGedcom(COPIA);
    expect(clic).not.toHaveBeenCalled();
    expect(screen.queryByText(EXIT)).toBeNull();
    expect((await carregaMeta(magatzem)).ultimaCopia).toBeNull();
  });
});

describe('a la web, el de sempre', () => {
  test('el clic blob:, «Fitxer descarregat» i, amb la còpia de seguretat, la marca de còpia', async () => {
    const share = vi.fn(() => Promise.resolve());
    posaCompartir(share);
    await descarregaGedcom(COPIA);
    expect(clic).toHaveBeenCalledTimes(1);
    expect(creaUrl).toHaveBeenCalledTimes(1);
    expect(share).not.toHaveBeenCalled();
    expect(screen.getByText(EXIT)).toBeTruthy();
    await waitFor(async () => expect((await carregaMeta(magatzem)).ultimaCopia).toBe(ARA.toISOString()));
  });
});
