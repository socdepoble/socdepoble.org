/* v1.2.29 · IDEA-396 + IDEA-397 · Costura final (REV3-CI-01) · La frontera diferida del menú de CONTROL sobre la closca
   real (PedraSecaEmbed, App i proveïdors) amb un backend fals sense xarxa, com App.nomsAccessibles.test.jsx:
     (1) de sèrie, cap tros diferit no es carrega ni es demana abans del primer pintat, i CONTROL i la barra mòbil són
         els de la v1.2.28 (HEAD a052e0246), abans i després de carregar el tros;
     (2) un mode personal publicat arriba igual a SidebarContent i a MobileNav (el mateix magatzem);
     (3) en eixir (oblidaModesMenuEnEixir, el que crida SessionContext a DESPRES_DE_TANCAR) torna la reserva a l'instant.
   Poliment v1.2.29:
     (4) NUC-REV-01 · l'eixida de veres de SessionContext i la reentrada de la mateixa persona, amb un port que resol en
         microtasques: torna el seu mode personal (la relectura de l'avís no deixa el canònic a la cau sota la seua clau);
     (5) i (6) NUC-REV-02 · «Sistema» s'obri sol segons el «Sistema» del mode publicat, no el de la reserva.
   El tros (menuDelMode.js) i la fulla (menuControlActiu.js) són els reals: només s'hi posen espies que
   compten quan es carrega el tros i què hi havia al DOM quan la closca el demana. La prova (1) ha de ser la primera
   del fitxer: el tros, un cop carregat, queda a la memòria de mòduls. */
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { afterEach, beforeEach, describe, expect, test, vi } from 'vitest';
import { act, cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import '../../tests/helpers/diccionaris.js';
import PedraSecaEmbed, { activeElements } from '../PedraSecaEmbed.jsx';
import { CONTRACTE_NUCLI } from '../data/contracte.js';
import { getBackendImplementation, setBackendImplementation } from '../data/backendPort.js';
import { getSessionState, sincronitza as sincronitzaSessio } from '../data/sessionService.js';
import { expulsaPerLEixidaDeVeres } from '../data/expulsioAmfitrio.js';
import { oblidaModesMenuEnEixir } from '../data/modesMenuControlAdaptador.js';
import { MODE_SOC_DE_POBLE } from '../data/modesMenuControlLectura.js';
import { menuControlActiu } from './menuControlActiu.js';

const m = vi.hoisted(() => {
  const camins = (nodes) => nodes.map((el) => el.getAttribute('href') ?? el.getAttribute('aria-label'));
  /* L'estat actiu el posa la ruta (l'aterratge / → /xat arriba en un pintat posterior), no el menú: fora de la comparació. */
  const senseRutaActiva = (html) => html.replaceAll(' active"', '"').replaceAll(' aria-current="page"', '');
  /* El que pinten CONTROL i la barra mòbil: els camins en ordre i l'HTML exacte de les dues llistes. */
  const llegixBarres = () => {
    const llista = document.querySelector('#app-sidebar .app-sidebar-nav__llista');
    const mobil = document.querySelector('nav.mobile-nav');
    if (!llista || !mobil) return null;
    const enllacos = [...llista.querySelectorAll('a.nav-item')];
    return {
      principals: camins(enllacos.filter((a) => !a.closest('#app-sidebar-sistema'))),
      sistema: camins(enllacos.filter((a) => a.closest('#app-sidebar-sistema'))),
      mobil: camins([...mobil.children]),
      html: senseRutaActiva(llista.outerHTML + mobil.outerHTML)
    };
  };
  return { carregues: 0, peticions: [], sincronitzacions: [], llegixBarres };
});

vi.mock('../host.js', () => ({ quanLlest: async () => undefined, arrencaAuto: vi.fn(), exposaGlobal: vi.fn() }));
vi.mock('../sections/notes/GlobalSaveManager.js', async (importOriginal) => ({
  ...await importOriginal(),
  getDraftsForScope: async () => ({})
}));
/* El tros diferit, real, amb un comptador de càrregues i un espia de cada sincronització que rep (els arguments
   posicionals `(usuariId, externalConfig)` que li passa la fulla). */
vi.mock('./menuDelMode.js', async (importOriginal) => {
  m.carregues += 1;
  const real = await importOriginal();
  return {
    ...real,
    sincronitza: (...args) => {
      m.sincronitzacions.push(args);
      return real.sincronitza(...args);
    }
  };
});
/* La fulla, real; l'espia anota, en el moment que la closca demana el tros, si ja s'havia carregat i què hi havia pintat. */
vi.mock('./menuControlActiu.js', async (importOriginal) => {
  const real = await importOriginal();
  return {
    ...real,
    sincronitzaMenuControl: (...args) => {
      m.peticions.push({ carregues: m.carregues, dom: m.llegixBarres() });
      return real.sincronitzaMenuControl(...args);
    }
  };
});

/* El DOM de la v1.2.28 (HEAD a052e0246): Xat · Mur · Mercat · Pobles dalt; la resta de SECTION_ORDER, sense Versions ni
   Legal, a «Sistema»; i la barra mòbil Xat, Mur, [Panell], Mercat, Pobles. */
const HEAD = Object.freeze({
  principals: ['/xat', '/mur', '/mercat', '/pobles'],
  sistema: ['/notes', '/calendari', '/multimedia', '/dispositius', '/disseny', '/wikidepoble', '/projecte', '/constitucio', '/anima', '/roadmap'],
  mobil: ['/xat', '/mur', 'Panell de Control', '/mercat', '/pobles']
});
const MODE_EMPRESA = Object.freeze({
  id: 'p-empresa', nom: 'Empresa',
  principals: ['notes', 'xat', 'mercat', 'mur'],
  grups: [{ id: 'sistema', entrades: ['pobles', 'calendari', 'multimedia', 'dispositius', 'disseny', 'wikidepoble', 'projecte', 'constitucio', 'ia', 'roadmap'] }],
  ocultes: []
});
const dto = (actiuId) => ({
  canonic: { versio: 1, mode: MODE_SOC_DE_POBLE },
  personal: { versio: 1, estat: { modes: [MODE_EMPRESA], actiuId } }
});

const consulta = (media) => ({
  matches: false, media, onchange: null, addEventListener: () => {}, removeEventListener: () => {},
  addListener: () => {}, removeListener: () => {}, dispatchEvent: () => true
});
const esperaTrossos = async () => {
  for (let i = 0; i < 6; i += 1) await act(async () => { await new Promise((r) => { setTimeout(r, 0); }); });
};

let anterior = null;
beforeEach(() => {
  vi.stubGlobal('matchMedia', vi.fn(consulta));
  vi.stubGlobal('ResizeObserver', class { observe() {} unobserve() {} disconnect() {} });
  vi.stubGlobal('fetch', vi.fn(async () => { throw new Error('Xarxa inesperada'); }));
  vi.stubGlobal('innerWidth', 1440);
  anterior = { ...getBackendImplementation() };
  m.peticions.length = 0;
  m.sincronitzacions.length = 0;
});
afterEach(async () => {
  cleanup();
  await act(async () => {
    for (const element of [...activeElements]) {
      element.remove();
      element._desmuntaAra();
    }
  });
  document.body.replaceChildren();
  if (Object.keys(anterior).length) setBackendImplementation(anterior);
  if (m.carregues > 0) (await import('./menuDelMode.js')).reiniciaMenuControlPerAProves();
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
});

function backend({ usuari = null, modes = null, logout = null } = {}) {
  setBackendImplementation({
    ...Object.fromEntries(CONTRACTE_NUCLI.map((nom) => [nom, async () => null])),
    ...(logout ? { logout } : {}),
    getCurrentUser: () => usuari,
    getRuntimeDataMode: () => 'local',
    getBackendConfigurat: () => true,
    getDefaultUserId: () => usuari?.id ?? null,
    recullTornadaOAuth: async () => null,
    loadCoreContent: async () => ({ towns: [], pages: [], agents: [] }),
    loadMur: async () => ({ feedPosts: [], events: [], marketItems: [] }),
    loadNotes: async () => ({ notes: [], noteFolders: [] }),
    loadMultimedia: async () => ({ mediaItems: [], mediaTimelineGroups: [] }),
    loadFils: async () => [],
    listMyOrganizations: async () => [],
    /* La capacitat opcional modesMenuControl (contracte.js): només quan la prova la dona. */
    ...(modes ? {
      lligModesMenuControl: vi.fn(async () => modes.dto),
      desaModeMenuControl: async () => null,
      desaModesMenuControlUsuari: async () => null,
      restauraModeMenuControl: async () => null
    } : {})
  });
  sincronitzaSessio();
}

async function munta(rutaInicial) {
  render(<PedraSecaEmbed config={{ routerType: 'memory', manageDocumentHead: false, ...(rutaInicial ? { rutaInicial } : {}) }} />);
  await screen.findByRole('main');
}
/* El desplegable «Sistema» de CONTROL: plegat (hidden) o obert. */
const sistemaPlegat = () => document.getElementById('app-sidebar-sistema').hidden;
const enllacDeControl = (ruta) => document.querySelector(`#app-sidebar .app-sidebar-nav__llista a.nav-item[href="${ruta}"]`);

describe('IDEA-396 · frontera diferida del menú de CONTROL a la closca real', () => {
  test('(1) de sèrie: el tros no es carrega ni es demana abans del primer pintat, i el DOM és el de la v1.2.28', async () => {
    /* El graf estàtic de la closca (PedraSecaEmbed → App → fulla) ja és carregat i no porta el tros. */
    expect(m.carregues).toBe(0);
    /* La closca només el demana des d'un efecte (després del pintat), mai en pintar. */
    const font = readFileSync(resolve(process.cwd(), 'src/app/App.jsx'), 'utf8').replace(/\/\*[\s\S]*?\*\//g, '');
    expect(font.match(/sincronitzaMenuControl\(/g)).toHaveLength(1);
    expect(font).toMatch(/useEffect\(\(\) => \{ sincronitzaMenuControl\(usuariDelMenu, externalConfig\); \}, \[usuariDelMenu, externalConfig\]\);/);
    expect(font).not.toMatch(/from '\.\/menuDelMode\.js'/);

    backend();
    await munta();
    await waitFor(() => expect(m.sincronitzacions.length).toBeGreaterThan(0));
    /* Quan la closca demana el tros per primera vegada, encara no s'ha carregat i CONTROL i la barra mòbil ja estan
       pintats amb la reserva: el DOM de HEAD. */
    const [primera] = m.peticions;
    expect(primera.carregues).toBe(0);
    expect(primera.dom).toEqual({ ...HEAD, html: expect.any(String) });
    expect(m.carregues).toBe(1);
    expect(m.sincronitzacions[0]).toEqual([undefined, expect.any(Object)]);

    /* Sense la capacitat, el tros no publica res: la fulla continua buida i el DOM no canvia ni un caràcter. */
    await esperaTrossos();
    expect(menuControlActiu()).toBeNull();
    expect(m.llegixBarres()).toEqual(primera.dom);
  });

  test('(2) un mode personal publicat arriba igual a SidebarContent i a MobileNav', async () => {
    const modes = { dto: dto('p-empresa') };
    backend({ usuari: { id: 'U' }, modes });
    await munta();
    await waitFor(() => expect(getSessionState().estat).toBe('dins'));
    await waitFor(() => expect(m.llegixBarres()?.principals).toEqual(['/notes', '/xat', '/mercat', '/mur']));
    const barres = m.llegixBarres();
    expect(barres.sistema).toEqual(['/pobles', '/calendari', '/multimedia', '/dispositius', '/disseny', '/wikidepoble', '/projecte', '/constitucio', '/anima', '/roadmap']);
    expect(barres.mobil).toEqual(['/notes', '/xat', 'Panell de Control', '/mercat', '/mur']);
    /* Les quatre caselles de la barra mòbil són, en ordre, les quatre principals de CONTROL. */
    expect(barres.mobil.filter((casella) => casella.startsWith('/'))).toEqual(barres.principals.slice(0, 4));
    expect(menuControlActiu().principals).toEqual(['notes', 'xat', 'mercat', 'mur']);
    expect(m.sincronitzacions.at(-1)).toEqual(['U', expect.any(Object)]);
  });

  test('CX2-ORDER · sis principals reals a Sidebar, les quatre primeres en MobileNav sense llista independent', async () => {
    const personal = structuredClone(MODE_EMPRESA);
    personal.principals = ['notes', 'xat', 'calendari', 'mur', 'mercat', 'pobles'];
    personal.grups[0].entrades = personal.grups[0].entrades.filter(id => !personal.principals.includes(id));
    const modes = { dto: { ...dto('p-empresa'), personal: { versio: 1, estat: { modes: [personal], actiuId: personal.id } } } };
    backend({ usuari: { id: 'U' }, modes });
    await munta();
    await waitFor(() => expect(m.llegixBarres()?.principals).toEqual(['/notes', '/xat', '/calendari', '/mur', '/mercat', '/pobles']));
    const barres = m.llegixBarres();
    expect(barres.mobil).toEqual(['/notes', '/xat', 'Panell de Control', '/calendari', '/mur']);
    expect(barres.mobil.filter(casella => casella.startsWith('/'))).toEqual(barres.principals.slice(0, 4));
  });

  test('(3) en eixir, qui tenia un mode personal torna a la reserva de sèrie a l’instant', async () => {
    const modes = { dto: dto('p-empresa') };
    backend({ usuari: { id: 'U' }, modes });
    await munta();
    await waitFor(() => expect(m.llegixBarres()?.principals).toEqual(['/notes', '/xat', '/mercat', '/mur']));

    /* Després del tancament de sessió el servidor ja no torna el mode personal de qui ix. */
    modes.dto = { canonic: { versio: 1, mode: MODE_SOC_DE_POBLE }, personal: null };
    act(() => { oblidaModesMenuEnEixir('U'); });
    expect(menuControlActiu()).toBeNull();
    const reserva = m.llegixBarres();
    expect(reserva).toEqual({ ...HEAD, html: expect.any(String) });

    /* La relectura (el canònic viu, que és el Mode Sóc de Poble) pinta exactament el mateix DOM. */
    await esperaTrossos();
    expect(menuControlActiu()?.principals).toEqual(['xat', 'mur', 'mercat', 'pobles']);
    expect(m.llegixBarres()).toEqual(reserva);
  });

  test('(4) NUC-REV-01 · eixida de veres i reentrada de la mateixa persona: torna el seu mode personal (cap cau enverinada)', async () => {
    /* Un port que resol en microtasques (cap latència de xarxa): la relectura que dispara l'avís de l'eixida acaba abans
       que React torne a sincronitzar la closca amb la persona nova (ningú). */
    const PERSONAL = dto('p-empresa');
    const ANONIM = Object.freeze({ canonic: { versio: 1, mode: MODE_SOC_DE_POBLE }, personal: null });
    const modes = { dto: PERSONAL };
    const logout = async () => {
      /* El servidor tanca la sessió: el port ja no té ningú i el mode personal de qui ix ja no es pot llegir. */
      modes.dto = ANONIM;
      backend({ usuari: null, modes, logout });
    };
    backend({ usuari: { id: 'U' }, modes, logout });
    await munta();
    await waitFor(() => expect(getSessionState().estat).toBe('dins'));
    await waitFor(() => expect(m.llegixBarres()?.principals).toEqual(['/notes', '/xat', '/mercat', '/mur']));

    /* L'eixida de veres de SessionContext (la mateixa de «Tancar sessió», per l'expulsió de l'amfitrió): logout i, com
       que ha anat bé, DESPRES_DE_TANCAR, amb l'oblit dels modes del menú de qui ix (l'avís al tros). */
    const avisos = vi.spyOn(console, 'warn').mockImplementation(() => {});
    await act(async () => { expect(await expulsaPerLEixidaDeVeres()).toBe(true); });
    await esperaTrossos();
    expect(getSessionState().estat).toBe('fora');
    expect(m.sincronitzacions.at(-1)).toEqual([undefined, expect.any(Object)]);
    expect(m.llegixBarres()).toEqual({ ...HEAD, html: expect.any(String) });
    avisos.mockRestore();

    /* Torna a entrar la mateixa persona, en la mateixa pàgina: el seu mode personal, no el canònic de l'anònim. */
    modes.dto = PERSONAL;
    await act(async () => { backend({ usuari: { id: 'U' }, modes, logout }); });
    await waitFor(() => expect(getSessionState().estat).toBe('dins'));
    await esperaTrossos();
    expect(m.sincronitzacions.at(-1)).toEqual(['U', expect.any(Object)]);
    expect(m.llegixBarres().principals).toEqual(['/notes', '/xat', '/mercat', '/mur']);
    expect(m.llegixBarres().mobil).toEqual(['/notes', '/xat', 'Panell de Control', '/mercat', '/mur']);
    expect(menuControlActiu().principals).toEqual(['notes', 'xat', 'mercat', 'mur']);
  });

  /* NUC-REV-02 · «Sistema» s'obri sol quan la ruta activa és dins (l'entrada encesa sempre es veu), i «dins» vol dir dins
     del «Sistema» del mode publicat, no del de la reserva de sèrie. */
  test('(5) NUC-REV-02 · un mode personal que posa Pobles dins de «Sistema»: amb la ruta /pobles, «Sistema» s’obri sol', async () => {
    backend({ usuari: { id: 'U' }, modes: { dto: dto('p-empresa') } });
    await munta('/pobles');
    await waitFor(() => expect(getSessionState().estat).toBe('dins'));
    await waitFor(() => expect(m.llegixBarres()?.principals).toEqual(['/notes', '/xat', '/mercat', '/mur']));
    /* Amb la reserva, Pobles era principal i «Sistema» estava plegat; ara Pobles és dins de «Sistema». */
    expect(m.peticions[0].dom.principals).toContain('/pobles');
    /* Sense waitFor: si falla, l'error no bolca tot el DOM de la closca. */
    await esperaTrossos();
    expect(sistemaPlegat()).toBe(false);
    const pobles = enllacDeControl('/pobles');
    expect(pobles.closest('#app-sidebar-sistema')).not.toBeNull();
    expect(pobles.getAttribute('aria-current')).toBe('page');
    expect(pobles.closest('[hidden]')).toBeNull();
  });

  test('(6) NUC-REV-02 · un mode personal amb Notes a les principals: amb la ruta /notes, «Sistema» continua plegat', async () => {
    backend({ usuari: { id: 'U' }, modes: { dto: dto('p-empresa') } });
    await munta();
    await waitFor(() => expect(getSessionState().estat).toBe('dins'));
    await waitFor(() => expect(m.llegixBarres()?.principals).toEqual(['/notes', '/xat', '/mercat', '/mur']));
    expect(sistemaPlegat()).toBe(true);
    /* Notes és una principal del mode publicat (a la reserva era de «Sistema»): anar-hi no obri el desplegable. */
    const notes = enllacDeControl('/notes');
    expect(notes.closest('#app-sidebar-sistema')).toBeNull();
    await act(async () => { fireEvent.click(notes); });
    await waitFor(() => expect(enllacDeControl('/notes').getAttribute('aria-current')).toBe('page'));
    await esperaTrossos();
    expect(sistemaPlegat()).toBe(true);
  });
});
