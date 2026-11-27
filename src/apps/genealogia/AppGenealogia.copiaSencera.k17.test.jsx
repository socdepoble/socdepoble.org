/* K17-CL-R5.2-01 · La «Còpia de seguretat» del panell («l'única manera de
   recuperar les dades») portava a l'exportació per a compartir: amb una sola
   persona viva oculta, el fitxer perdia les notes, les fonts, els llocs, els
   oficis, les cases i els malnoms de TOTES les persones (també de l'avi difunt)
   i l'entrevista, i l'app l'anotava com a còpia feta. Ara el panell porta a la
   còpia sencera (JSON amb tot, avís de guardar-la en privat) i només eixa
   descàrrega anota la còpia; exportar per a compartir continua anonimitzant i
   diu la veritat del que omet. Dades sintètiques en memòria. */
import { afterEach, beforeEach, describe, expect, test, vi } from 'vitest';
import { cleanup, fireEvent, screen, waitFor } from '@testing-library/react';
import { ENTORN_OBERT, muntaPlataforma } from '../plataforma/__fixtures__/munta.jsx';
import { _reiniciaPreferencies } from '../plataforma/preferenciesApps.js';
import { creaRegistre } from '../plataforma/registreApps.js';
import manifestGenealogia from './manifest.js';
import AppGenealogia from './AppGenealogia.jsx';
import { VERSIO_AVIS } from './textos.js';
import { carregaMeta, creaMagatzemGenealogia, desaArbre, desaMeta } from './magatzem.js';
import { creaCopiaJson, escriuGedcom, llegeixCopiaJson } from './gedcom/index.js';
import { ANY, ARBRE_ID, comptador, complet, persona, rel, uid } from './nucli/__fixtures__/arbreSintetic.js';

const ENTORN = Object.freeze({ ...ENTORN_OBERT, produccio: false });
const ARA = new Date(2026, 10, 11, 9, 30);
const ISO = '2026-11-11T09:30:00.000Z';
const EXIT = 'Fitxer descarregat. Guarda’l en un lloc segur.';
const AVIS_PRIVAT = /Esta còpia ho porta tot, també les dades de les persones vives i les respostes de l’entrevista/;
const OMET_TOTES = /s’ometen les notes, les fonts, els llocs, els oficis, les cases i els malnoms de totes les persones, difuntes incloses/;
const DADES_AVI = Object.freeze({
  notes: 'Va fer de traginer tota la vida, segons la iaia.',
  ofici: 'Traginer',
  lloc: 'Partida Inventada',
  casa: 'Ca l’Inventat',
  malnom: 'el Rogenc'
});
const RESPOSTA = 'Ca la Resposta';
const RASTRE = /traginer|Traginer|Partida Inventada|Ca l’Inventat|Rogenc|Ca la Resposta|Poble Inventat|\bNeta\b/;
let magatzem;
let n;
let urlOriginal;

/* L'avi difunt (1880–1950) amb notes, ofici, lloc, casa, malnom i una font; la neta
   de 1990 sense cap altra dada (viva per la regla dels 100 anys); i l'entrevista. */
function arbreK17() {
  const persones = [
    persona(1, { nom: 'Neta', cognom1: 'Sintètica', sexe: 'F', naixement: '1990' }),
    persona(2, {
      nom: 'Avi', cognom1: 'Sintètic', sexe: 'M', naixement: '1880', defuncio: '1950', viva: 'no', ...DADES_AVI,
      fonts: [{ id: uid(900), tipus: 'altra', titol: 'Llibre de baptismes inventat' }]
    })
  ];
  const c = complet(persones, [rel(11, 'progenitor', 2, 1)], { arrelId: uid(1), poble: 'Poble Inventat' });
  return { ...c, entrevista: { arbreId: ARBRE_ID, pas: 1, respostes: { casa: RESPOSTA }, completada: false, modificada: null } };
}

function munta(url) {
  const App = () => (
    <AppGenealogia magatzem={magatzem} rellotge={() => ARA}
      nouId={() => { n += 1; return `00000000-0000-4000-8000-${String(9000 + n).padStart(12, '0')}`; }} />
  );
  const carrega = vi.fn(() => Promise.resolve({ default: App }));
  muntaPlataforma(url, { registre: creaRegistre({ internes: [{ ...manifestGenealogia, carrega }] }), entorn: ENTORN });
}

const ubicacio = () => screen.getByTestId('ubicacio').textContent;
/* «Descarrega» torna a estar actiu quan la descàrrega (i l'anotació, si n'hi ha) ha acabat. */
const esperaFiDescarrega = () => waitFor(() => expect(screen.getByRole('button', { name: 'Descarrega' }).disabled).toBe(false));

describe('creaCopiaJson: la còpia de seguretat és sencera', () => {
  test('copiaSencera: l’avi difunt, la persona viva i l’entrevista hi són, i es recupera tal qual', () => {
    const { text, ocultes } = creaCopiaJson(arbreK17(), { copiaSencera: true, anyActual: ANY, ara: ISO });
    const copia = JSON.parse(text);
    expect(ocultes).toBe(0);
    expect(copia).toMatchObject({ copiaSencera: true, incloureVius: true, ocultes: 0 });
    const avi = copia.persones.find((p) => p.id === uid(2));
    expect(avi).toMatchObject(DADES_AVI);
    expect(avi.fonts.map((f) => f.titol)).toEqual(['Llibre de baptismes inventat']);
    expect(copia.persones.find((p) => p.id === uid(1)).nom).toBe('Neta');
    expect(copia.arbre.poble).toBe('Poble Inventat');
    expect(copia.entrevista.respostes.casa).toBe(RESPOSTA);
    /* I tornar-la a importar recupera l'arbre sencer. */
    const llegida = llegeixCopiaJson(text, { nouId: comptador(5000), anyActual: ANY });
    expect(llegida.ok).toBe(true);
    expect(llegida.complet.persones.find((p) => p.nom === 'Avi')).toMatchObject(DADES_AVI);
    expect(llegida.complet.entrevista.respostes.casa).toBe(RESPOSTA);
  });

  test('exportar per a compartir continua anonimitzant (JSON i GEDCOM)', () => {
    const json = creaCopiaJson(arbreK17(), { anyActual: ANY, ara: ISO });
    const copia = JSON.parse(json.text);
    expect(json.ocultes).toBe(1);
    expect(copia.copiaSencera).toBeUndefined();
    expect(copia.incloureVius).toBe(false);
    expect(copia.entrevista).toBeNull();
    expect(json.text).not.toMatch(RASTRE);
    const ged = escriuGedcom(arbreK17(), { versio: '7.0', anyActual: ANY, ara: ISO });
    expect(ged.ocultes).toBe(1);
    expect(ged.text).not.toMatch(RASTRE);
  });
});

beforeEach(async () => {
  n = 0;
  window.localStorage.clear();
  _reiniciaPreferencies();
  magatzem = creaMagatzemGenealogia({ idb: null, navegador: null, Canal: null, anyActual: 2026 });
  vi.stubGlobal('ResizeObserver', class { observe() {} disconnect() {} });
  vi.spyOn(HTMLElement.prototype, 'clientWidth', 'get').mockReturnValue(1400);
  /* Només les adreces blob: (el router necessita el constructor URL de veritat per a navigar). */
  urlOriginal = { crea: URL.createObjectURL, revoca: URL.revokeObjectURL };
  URL.createObjectURL = vi.fn(() => 'blob:local');
  URL.revokeObjectURL = vi.fn();
  vi.spyOn(HTMLAnchorElement.prototype, 'click').mockImplementation(() => {});
  await desaMeta(magatzem, 'avis', { acceptatA: '2026-11-01T08:00:00.000Z', versio: VERSIO_AVIS });
  await desaArbre(magatzem, arbreK17());
  await desaMeta(magatzem, 'arbreActiu', ARBRE_ID);
});

afterEach(() => {
  cleanup();
  URL.createObjectURL = urlOriginal.crea;
  URL.revokeObjectURL = urlOriginal.revoca;
  window.history.replaceState(null, '', '/');
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
});

describe('el panell «Còpia de seguretat»', () => {
  test('porta a la còpia sencera: JSON amb tot, l’avís de guardar-la en privat i, en descarregar-la, la marca', async () => {
    munta('/app/genealogia/arbre');
    fireEvent.click(await screen.findByRole('link', { name: 'Fes una còpia' }));
    await waitFor(() => expect(ubicacio()).toBe('/app/genealogia/intercanvi/copia'));
    expect(await screen.findByText(AVIS_PRIVAT)).toBeTruthy();
    /* La còpia de seguretat no es pot anonimitzar per descuit: ni format ni casella. */
    expect(screen.queryByRole('checkbox', { name: /Inclou persones vives/ })).toBeNull();
    expect(screen.queryByRole('radio', { name: 'GEDCOM 7.0' })).toBeNull();
    fireEvent.click(screen.getByRole('button', { name: 'Prepara el fitxer' }));
    const copia = JSON.parse((await screen.findByRole('textbox', { name: 'Revisa el contingut' })).value);
    expect(copia).toMatchObject({ schema: 'sdp.genealogia.copia.v1', copiaSencera: true, incloureVius: true, ocultes: 0 });
    expect(copia.persones.find((p) => p.id === uid(2))).toMatchObject(DADES_AVI);
    expect(copia.entrevista.respostes.casa).toBe(RESPOSTA);
    expect(screen.queryByText(/persones vives ixen anonimitzades/)).toBeNull();
    expect((await carregaMeta(magatzem)).ultimaCopia).toBeNull();
    fireEvent.click(screen.getByRole('button', { name: 'Descarrega' }));
    expect(await screen.findByText(EXIT)).toBeTruthy();
    await waitFor(async () => expect((await carregaMeta(magatzem)).ultimaCopia).toBe(ARA.toISOString()));
  });

  test('exportar per a compartir (GEDCOM): anonimitza, diu la veritat del que omet i no anota cap còpia', async () => {
    munta('/app/genealogia/intercanvi');
    expect((await screen.findByRole('checkbox', { name: /Inclou persones vives/ })).checked).toBe(false);
    fireEvent.click(screen.getByRole('button', { name: 'Prepara el fitxer' }));
    const ged = (await screen.findByRole('textbox', { name: 'Revisa el contingut' })).value;
    expect(ged).toMatch(/^0 HEAD/);
    expect(ged).not.toMatch(RASTRE);
    expect(screen.getByText('1 persones vives ixen anonimitzades.')).toBeTruthy();
    fireEvent.click(screen.getByRole('button', { name: 'Descarrega' }));
    expect(await screen.findByText(EXIT)).toBeTruthy();
    await esperaFiDescarrega();
    expect((await carregaMeta(magatzem)).ultimaCopia).toBeNull();
    /* I diu la veritat: s'ometen dades de totes les persones, no sols de les ocultes. */
    expect(screen.getByText(OMET_TOTES)).toBeTruthy();
  });
});
