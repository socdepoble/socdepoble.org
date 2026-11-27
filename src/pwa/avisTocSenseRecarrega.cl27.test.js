// @vitest-environment node
/* Gauntlet nucli cl27 · troballa 12 (grup «sw») · Tocar un avís push del Xat
   amb la finestra de la PWA fora del Xat no l'ha de recarregar.
   WindowClient.navigate() és una navegació de document sencera: l'SPA torna a
   arrencar i es perd el que només viu en memòria, com els esborranys del Xat
   (src/sections/xat/esborranys.js, «recarregar la pàgina el buida»), que
   hiHaEstatPendent() protegix a les altres dos recàrregues (recuperació de
   desplegament i barra d'actualització). La pàgina ja sap obrir el Xat dins
   de l'SPA des de qualsevol ruta (escoltaAvisosDelWorker → useObriDesDeLAvis).
   Mètode: el public/sw.js real en una vm, amb el permís d'interacció de
   Chromium (com src/pwa/sw.test.js), connectat a l'oient real de la pàgina
   (src/pwa/registre.js) per un MessageChannel fals. El navigate() fals fa el
   que fa una recàrrega de veres als esborranys: els buida.
   Esmena del revisor · Fora del Xat, la pàgina va ella mateixa a la ruta
   neutra dins de l'SPA (ESDEVENIMENT_OBRI_XAT, que obri useTocForaDelXat.js):
   les pantalles d'abans, sense recarregar. El registre només confirma el toc
   que algú obri; si no l'obri ningú, respon fals i el worker torna a navegar
   de seguida, com abans. */
import { readFileSync } from 'node:fs';
import path from 'node:path';
import vm from 'node:vm';
import { afterEach, describe, expect, test, vi } from 'vitest';
import { ESDEVENIMENT_AVIS_XAT, ESDEVENIMENT_OBRI_XAT, MISSATGE_AVIS_XAT, escoltaAvisosDelWorker } from './registre.js';
import { creaAvisosPushWeb } from './adaptadorAvisosPush.js';
import { hiHaEstatPendent } from './estatsPendents.js';
import { buidaEsborranys, desaEsborrany, llegixEsborrany } from '../sections/xat/esborranys.js';

const ORIGEN = 'https://socdepoble.org';
const XAT = `${ORIGEN}/xat?obri=no-llegits`;
const CODI = readFileSync(path.join(process.cwd(), 'public/sw.js'), 'utf8');
const CLAU = 'ambit-estable::conversa-A';
const TEXT = 'Demà a les huit a la plaça, i porte';

/* Un MessageChannel com el del navegador, prou per al toc: el que s'envia per
   port2 arriba a port1.onmessage en una microtasca. */
class CanalFals {
  constructor() {
    const port1 = { onmessage: null, close: vi.fn() };
    this.port1 = port1;
    this.port2 = {
      postMessage: vi.fn((data) => queueMicrotask(() => { if (typeof port1.onmessage === 'function') port1.onmessage({ data }); })),
      close: vi.fn()
    };
  }
}

/* El permís d'interacció de Chromium: UN per toc; focus() i openWindow() el
   gasten (o rebutgen sense ell); navigate() no el toca. */
const interaccio = { permisos: 0 };
function gastaElPermis(que) {
  if (interaccio.permisos < 1) throw new Error(`InvalidAccessError: ${que}`);
  interaccio.permisos -= 1;
}

/* Una finestra pròpia i la seua pàgina. Amb `escolta`, la pàgina és l'SPA:
   l'oient real de registre.js rep els missatges del worker i, en cada toc,
   dispara ESDEVENIMENT_OBRI_XAT si és fora del Xat i, si ningú no l'obri,
   ESDEVENIMENT_AVIS_XAT. Els que l'obrin: `obri` fa d'useTocForaDelXat.js (el
   tros diferit: va a la ruta neutra dins de l'SPA) i `adaptador` és el toc
   real de l'adaptador web (src/pwa/adaptadorAvisosPush.js, que el porta a
   useObriDesDeLAvis). Sense `escolta`, és una pàgina que no l'escolta
   (/auth/callback.html, un build d'abans). navigate() és una recàrrega de
   document: buida els esborranys, com un document nou. Sense `controlada`,
   matchAll sense includeUncontrolled no la llista (recàrrega amb Maj). */
let ids = 0;
function finestraAmbPagina(cami, { focused = false, visibilityState = 'hidden', escolta = true, obri = true, adaptador = true, controlada = true, enfocaFalla = false, enfocaFallaSensePermis = false, navegaFalla = false } = {}) {
  const oients = new Set();
  const pagina = new EventTarget();
  pagina.Event = Event;
  pagina.location = { origin: ORIGEN, pathname: cami };
  const tocs = [];
  if (obri) {
    pagina.addEventListener(ESDEVENIMENT_OBRI_XAT, (event) => {
      if (event.defaultPrevented) return;
      event.preventDefault();
      tocs.push(event.type);
    });
  }
  if (adaptador) creaAvisosPushWeb({ esdevenimentToc: ESDEVENIMENT_AVIS_XAT, finestra: pagina }).escoltaToc(() => tocs.push(ESDEVENIMENT_AVIS_XAT));
  const navegador = {
    serviceWorker: {
      addEventListener: (tipus, fn) => { if (tipus === 'message') oients.add(fn); },
      removeEventListener: (tipus, fn) => { if (tipus === 'message') oients.delete(fn); }
    }
  };
  if (escolta) escoltaAvisosDelWorker({ navegador, finestra: pagina });
  ids += 1;
  const finestra = { id: `client-${ids}`, url: `${ORIGEN}${cami}`, focused, visibilityState, controlada, recarregues: 0, tocs, missatges: [] };
  finestra.focus = vi.fn(async () => {
    if (enfocaFallaSensePermis) throw new Error('InvalidStateError: la finestra ja no hi és');
    gastaElPermis('Not allowed to focus a window.');
    if (enfocaFalla) throw new Error('InvalidStateError: client no trobat');
    return finestra;
  });
  /* Com el navegador: la pàgina rep una còpia estructurada (un objecte del seu
     domini, no del worker) i els ports transferits a `ports`. */
  finestra.postMessage = vi.fn((data, transfer) => {
    finestra.missatges.push(structuredClone(data));
    const ports = Array.isArray(transfer) ? transfer : [];
    for (const fn of [...oients]) fn({ data: structuredClone(data), origin: ORIGEN, ports });
  });
  finestra.navigate = vi.fn(async (desti) => {
    if (navegaFalla) throw new TypeError('This service worker is not the client\'s active service worker.');
    finestra.recarregues += 1;
    buidaEsborranys();
    finestra.url = desti;
    return finestra;
  });
  return finestra;
}

/* El public/sw.js real, amb les finestres donades. `temps`: les esperes que
   el worker programa (el temps passa de seguida, després de les microtasques:
   una pàgina que confirma ho fa abans). Amb `tempsAturat`, el temps del worker
   no passa mai: el toc només acaba si la pàgina respon. */
function carregaWorker(finestres, { tempsAturat = false } = {}) {
  const escoltes = new Map();
  const temps = [];
  const obertes = [];
  const clients = {
    claim: vi.fn(async () => {}),
    matchAll: vi.fn(async (opcions) => (opcions && opcions.includeUncontrolled ? finestres : finestres.filter((f) => f.controlada))),
    openWindow: vi.fn(async (desti) => {
      gastaElPermis('Not allowed to open a window.');
      obertes.push(desti);
      return null;
    })
  };
  const self = {
    location: { origin: ORIGEN },
    registration: {},
    clients,
    skipWaiting: vi.fn(),
    addEventListener: (tipus, funcio) => escoltes.set(tipus, [...(escoltes.get(tipus) || []), funcio])
  };
  const context = vm.createContext({
    self, caches: {}, fetch: vi.fn(), Request, Response, Headers, URL, MessageChannel: CanalFals,
    setTimeout: (fn, ms) => { temps.push(ms); if (!tempsAturat) setImmediate(fn); return temps.length; },
    clearTimeout: () => {}
  });
  vm.runInContext(CODI, context, { filename: 'public/sw.js' });
  return { escoltes, self, temps, obertes };
}

async function toca(worker) {
  interaccio.permisos = 1;
  const pendents = [];
  const avis = { tag: 'sdp-xat', close: vi.fn() };
  try {
    for (const escolta of worker.escoltes.get('notificationclick')) escolta({ notification: avis, waitUntil: (p) => { pendents.push(p); } });
    await Promise.all(pendents);
  } finally {
    interaccio.permisos = 0;
  }
  expect(avis.close).toHaveBeenCalledTimes(1);
  return pendents.length;
}

afterEach(() => {
  buidaEsborranys();
  interaccio.permisos = 0;
});

describe('cl27 · el toc d\'un avís del Xat no recarrega una finestra de l\'SPA fora del Xat', () => {
  test('REPRO: amb un esborrany del Xat a mig escriure i la finestra a /mur (també /, /xatxa i /app/bar), amagada, visible o enfocada: s\'enfoca, la pàgina va a la ruta neutra dins de l\'SPA, no es navega i l\'esborrany continua viu', async () => {
    for (const cami of ['/mur', '/', '/xatxa', '/app/bar']) {
      for (const opcions of [{ visibilityState: 'hidden' }, { visibilityState: 'visible' }, { focused: true, visibilityState: 'visible' }]) {
        const cas = `${cami} ${JSON.stringify(opcions)}`;
        desaEsborrany(CLAU, TEXT);
        expect(hiHaEstatPendent(), cas).toBe(true);
        const finestra = finestraAmbPagina(cami, opcions);
        const worker = carregaWorker([finestra]);
        await expect(toca(worker), cas).resolves.toBe(1);
        expect(finestra.navigate, cas).not.toHaveBeenCalled();
        expect(finestra.recarregues, cas).toBe(0);
        expect(llegixEsborrany(CLAU), cas).toBe(TEXT);
        expect(hiHaEstatPendent(), cas).toBe(true);
        expect(finestra.focus, cas).toHaveBeenCalledTimes(1);
        expect(finestra.missatges, cas).toEqual([{ tipus: MISSATGE_AVIS_XAT }]);
        expect(finestra.focus.mock.invocationCallOrder[0], cas).toBeLessThan(finestra.postMessage.mock.invocationCallOrder[0]);
        expect(finestra.tocs, cas).toEqual([ESDEVENIMENT_OBRI_XAT]);
        expect(worker.self.clients.openWindow, cas).not.toHaveBeenCalled();
        buidaEsborranys();
      }
    }
  });

  test('una finestra pròpia que no confirma el toc (una pàgina fora de l\'SPA o d\'un build d\'abans): després d\'enfocar-la i d\'esperar la confirmació (≥ 1 s), encara la porta al Xat', async () => {
    const finestra = finestraAmbPagina('/auth/callback.html', { visibilityState: 'visible', escolta: false });
    const worker = carregaWorker([finestra]);
    await toca(worker);
    expect(finestra.focus).toHaveBeenCalledTimes(1);
    expect(finestra.navigate).toHaveBeenCalledTimes(1);
    expect(finestra.navigate).toHaveBeenCalledWith(XAT);
    expect(finestra.focus.mock.invocationCallOrder[0]).toBeLessThan(finestra.navigate.mock.invocationCallOrder[0]);
    expect(finestra.url).toBe(XAT);
    expect(worker.temps).toHaveLength(1);
    expect(worker.temps[0]).toBeGreaterThanOrEqual(1000);
    expect(worker.self.clients.openWindow).not.toHaveBeenCalled();
  });

  /* Esmena del revisor · El registre confirma NOMÉS el toc que algú obri. */
  test('una pàgina de l\'SPA amb l\'oient del registre però sense cap oient de la finestra (els trossos de l\'adaptador encara no han arribat): respon fals i el worker la porta al Xat sense esperar', async () => {
    const finestra = finestraAmbPagina('/mur', { visibilityState: 'visible', obri: false, adaptador: false });
    const worker = carregaWorker([finestra], { tempsAturat: true });
    await toca(worker);
    expect(finestra.missatges).toEqual([{ tipus: MISSATGE_AVIS_XAT }]);
    expect(finestra.tocs).toEqual([]);
    expect(finestra.navigate).toHaveBeenCalledTimes(1);
    expect(finestra.navigate).toHaveBeenCalledWith(XAT);
    expect(finestra.postMessage.mock.invocationCallOrder[0]).toBeLessThan(finestra.navigate.mock.invocationCallOrder[0]);
    expect(worker.self.clients.openWindow).not.toHaveBeenCalled();
  });

  test('fora del Xat amb l\'adaptador però sense el tros diferit que obri la ruta: la pàgina rep el toc del Xat, el confirma i no es recarrega', async () => {
    desaEsborrany(CLAU, TEXT);
    const finestra = finestraAmbPagina('/mur', { visibilityState: 'visible', obri: false });
    const worker = carregaWorker([finestra], { tempsAturat: true });
    await toca(worker);
    expect(finestra.tocs).toEqual([ESDEVENIMENT_AVIS_XAT]);
    expect(finestra.navigate).not.toHaveBeenCalled();
    expect(llegixEsborrany(CLAU)).toBe(TEXT);
  });

  test('si la finestra fora del Xat no es deixa enfocar, no es recarrega d\'amagat: s\'intenta obrir-ne una al Xat (amb el permís intacte, ix) i el toc acaba sense rebuig', async () => {
    desaEsborrany(CLAU, TEXT);
    const gastada = finestraAmbPagina('/mur', { focused: true, enfocaFalla: true });
    const worker = carregaWorker([gastada]);
    await expect(toca(worker)).resolves.toBe(1);
    expect(gastada.navigate).not.toHaveBeenCalled();
    expect(gastada.postMessage).not.toHaveBeenCalled();
    expect(llegixEsborrany(CLAU)).toBe(TEXT);
    expect(worker.self.clients.openWindow).toHaveBeenCalledWith(XAT);
    expect(worker.obertes).toEqual([]);
    const tancada = finestraAmbPagina('/mur', { focused: true, enfocaFallaSensePermis: true });
    const altre = carregaWorker([tancada]);
    await expect(toca(altre)).resolves.toBe(1);
    expect(tancada.navigate).not.toHaveBeenCalled();
    expect(altre.obertes).toEqual([XAT]);
    expect(llegixEsborrany(CLAU)).toBe(TEXT);
  });

  /* Gauntlet c3 continua: navigate() hi rebutja sense recarregar ni gastar el permís. */
  test('una finestra no controlada (recàrrega amb Maj): es navega primer, rebutja sense recarregar, no s\'enfoca i se n\'obri una al Xat amb el permís intacte', async () => {
    desaEsborrany(CLAU, TEXT);
    const finestra = finestraAmbPagina('/mur', { focused: true, controlada: false, navegaFalla: true });
    const worker = carregaWorker([finestra]);
    await expect(toca(worker)).resolves.toBe(1);
    expect(finestra.navigate).toHaveBeenCalledWith(XAT);
    expect(finestra.recarregues).toBe(0);
    expect(finestra.focus).not.toHaveBeenCalled();
    expect(worker.obertes).toEqual([XAT]);
    expect(llegixEsborrany(CLAU)).toBe(TEXT);
  });

  test('la finestra que ja és al Xat: s\'enfoca, rep el toc i no es navega ni s\'espera res per a navegar-la', async () => {
    const finestra = finestraAmbPagina('/xat/123', { focused: true, visibilityState: 'visible', escolta: false });
    const worker = carregaWorker([finestra]);
    await toca(worker);
    expect(finestra.focus).toHaveBeenCalledTimes(1);
    expect(finestra.missatges).toEqual([{ tipus: MISSATGE_AVIS_XAT }]);
    expect(finestra.navigate).not.toHaveBeenCalled();
    expect(worker.self.clients.openWindow).not.toHaveBeenCalled();
  });

  test('la pàgina de l\'SPA que ja és al Xat (/xat, /xat/ i /xat/123): el toc del Xat i cap ruta neutra; sense ningú que l\'escolte, el worker tampoc no la navega', async () => {
    for (const cami of ['/xat', '/xat/', '/xat/123']) {
      const finestra = finestraAmbPagina(cami, { visibilityState: 'visible' });
      const worker = carregaWorker([finestra], { tempsAturat: true });
      await toca(worker);
      expect(finestra.tocs, cami).toEqual([ESDEVENIMENT_AVIS_XAT]);
      expect(finestra.navigate, cami).not.toHaveBeenCalled();
      const sola = finestraAmbPagina(cami, { visibilityState: 'visible', obri: false, adaptador: false });
      await toca(carregaWorker([sola], { tempsAturat: true }));
      expect(sola.navigate, cami).not.toHaveBeenCalled();
    }
  });
});

describe('cl27 · registre.js confirma pel port el toc que algú obri, i només el toc', () => {
  function pagina({ cami = '/xat/1', obri = true } = {}) {
    const oients = new Set();
    const finestra = new EventTarget();
    finestra.Event = Event;
    finestra.location = { origin: ORIGEN, pathname: cami };
    const rebuts = [];
    finestra.addEventListener(ESDEVENIMENT_AVIS_XAT, (event) => {
      rebuts.push(event);
      if (obri) event.preventDefault();
    });
    const navegador = { serviceWorker: { addEventListener: (tipus, fn) => { if (tipus === 'message') oients.add(fn); }, removeEventListener: () => {} } };
    escoltaAvisosDelWorker({ navegador, finestra });
    const envia = (data, { origin = ORIGEN, ports } = {}) => { for (const fn of [...oients]) fn({ data, origin, ports }); };
    return { rebuts, envia };
  }

  test('el nom de l\'esdeveniment de la ruta, diferent del toc', () => {
    expect(ESDEVENIMENT_OBRI_XAT).toBe('sdp:obri-xat');
    expect(ESDEVENIMENT_OBRI_XAT).not.toBe(ESDEVENIMENT_AVIS_XAT);
  });

  test('un toc que ningú no obri (cap oient, o un que no el pren): respon fals, UNA vegada', () => {
    const p = pagina({ obri: false });
    const port = { postMessage: vi.fn() };
    p.envia({ tipus: MISSATGE_AVIS_XAT }, { ports: [port] });
    expect(p.rebuts).toHaveLength(1);
    expect(p.rebuts[0].cancelable).toBe(true);
    expect(port.postMessage.mock.calls).toEqual([[false]]);
  });

  test('el toc exacte del seu origen, que algú obri: dispara l\'esdeveniment i respon cert UNA vegada pel port; sense port, igual que abans', () => {
    const p = pagina();
    const port = { postMessage: vi.fn() };
    p.envia({ tipus: MISSATGE_AVIS_XAT }, { ports: [port] });
    expect(p.rebuts).toHaveLength(1);
    expect(port.postMessage).toHaveBeenCalledTimes(1);
    expect(port.postMessage.mock.calls[0]).toHaveLength(1);
    expect(port.postMessage.mock.calls[0][0]).toBe(true);
    expect(() => p.envia({ tipus: MISSATGE_AVIS_XAT })).not.toThrow();
    expect(() => p.envia({ tipus: MISSATGE_AVIS_XAT }, { ports: [] })).not.toThrow();
    expect(() => p.envia({ tipus: MISSATGE_AVIS_XAT }, { ports: [{ postMessage() { throw new Error('port tancat'); } }] })).not.toThrow();
    expect(p.rebuts).toHaveLength(4);
  });

  test('qualsevol altra forma o un altre origen: ni esdeveniment ni resposta pel port', () => {
    const p = pagina();
    const port = { postMessage: vi.fn() };
    for (const data of [{ tipus: MISSATGE_AVIS_XAT, filId: 'x' }, { tipus: 'altre' }, null, 'sdp-avis-xat']) p.envia(data, { ports: [port] });
    p.envia({ tipus: MISSATGE_AVIS_XAT }, { origin: 'https://altre.org', ports: [port] });
    expect(p.rebuts).toEqual([]);
    expect(port.postMessage).not.toHaveBeenCalled();
  });
});
