/* Onada 261201 (build 33) · El cablejat del client OTA a l'entrada nativa (natiu/entrada.jsx): el client de veres
   (natiu/actualitzacioOta.js, amb la política d'este arbre) damunt d'un connector LiveUpdate fals, sense carregar
   mai @capacitor/core (connectorLiveUpdate.js simulat). Com entrada.versioMinima.test.jsx: host.js i l'App no
   pinten res i s'espien, i el port només simula la capacitat 'versioClient'. Casos de l'especificació (§8 b):
   ready() després del primer pintat encara que l'arrencada del backend no acabe mai; amb «Cal actualitzar
   l'app», ready() sí i comprova() no; un tros que no es carrega no tomba l'App; a la web no s'importa. */
import '../../tests/helpers/diccionaris.js';
import { afterAll, afterEach, beforeEach, describe, expect, test, vi } from 'vitest';
import { VERSIO_CLIENT_NATIU } from '../data/contracte.js';

vi.hoisted(() => {
  for (const [variable, valor] of Object.entries({
    VITE_SUPABASE_URL: 'https://paquet.supabase.test',
    VITE_SUPABASE_ANON_KEY: 'sb_publishable_del_paquet',
    VITE_TENANT_ID: '11111111-1111-4111-8111-111111111111'
  })) vi.stubEnv(variable, valor);
});
const pintats = vi.hoisted(() => []);
const dispositiu = vi.hoisted(() => ({ llengues: ['oc'] }));
const control = vi.hoisted(() => ({
  arrenca: async () => ({ fase: 'segellat' }),
  resposta: null,
  preguntes: 0,
  importat: 0,
  opcions: [],
  comprovacions: 0,
  ordre: [],
  connector: null,
  diccionari: { obri: () => {} }
}));

vi.mock('../host.js', () => ({ configura: vi.fn(), arrenca: vi.fn(() => control.arrenca()), arrencaAuto: vi.fn(), exposaGlobal: vi.fn() }));
vi.mock('react-dom/client', () => ({ createRoot: () => ({ render: (node) => { pintats.push(node); control.ordre.push('render'); } }) }));
vi.mock('../PedraSecaEmbed.jsx', () => ({ default: () => null }));
vi.mock('../css/index.css?inline', () => ({ default: '' }));
vi.mock('@capgo/capacitor-social-login', () => ({ SocialLogin: { initialize: vi.fn(), login: vi.fn(), logout: vi.fn() } }));
/* Els avisos (locals i push) carreguen, tard o d'hora, @capacitor/core, que trepitja el Capacitor simulat
   (getPlatform passa a dir 'web') i faria dependre la porta de l'ordre de càrrega: fora d'esta prova. */
vi.mock('../config/avisosPushXat.js', async (importOriginal) => ({ ...(await importOriginal()), AVISOS_PUSH_XAT_ACTIUS: false }));
vi.mock('./avisosNatius.js', () => ({ creaAvisosNatius: () => null }));
vi.mock('../data/backendPort.js', async (importOriginal) => {
  const original = await importOriginal();
  return {
    ...original,
    teCapacitat: (cap) => (cap === 'versioClient' ? true : original.teCapacitat(cap)),
    versioMinimaClient: async () => { control.preguntes += 1; return control.resposta; }
  };
});
/* El pont: un connector fals, el mateix per a la build (versioBinari.js) i per a l'OTA. */
vi.mock('./connectorLiveUpdate.js', () => ({
  CONNECTOR_LIVE_UPDATE: 'LiveUpdate',
  nucliPerDefecte: () => null,
  connectorLiveUpdate: () => control.connector
}));
/* El client OTA de veres, embolcallat per a vore amb què s'inicia i quantes vegades es comprova. Un vi.doMock nou a
   cada prova: un mòdul simulat sobreviu a resetModules (entrada.test.jsx, ARB-N04-01). */
function ambOta({ falla = false } = {}) {
  vi.doMock('./actualitzacioOta.js', async (importOriginal) => {
    control.importat += 1;
    if (falla) throw new Error('tros caigut');
    const original = await importOriginal();
    return {
      ...original,
      iniciaOta: (opcions) => {
        control.opcions.push(opcions);
        /* v1.2.30 · tall build 33 · Amb les claus de la cerimònia (Guió e_1ed2f5f1) la política és completa i ready()
           arriba després de desar el diari al magatzem protegit (el connector natiu MagatzemProtegit), que jsdom no
           té: un magatzem en memòria amb la mateixa forma (prepara, confirma, getItem, setItem, removeItem). */
        const memoria = new Map();
        const magatzem = Object.freeze({
          prepara: async () => {},
          confirma: async () => {},
          getItem: (clau) => (memoria.has(clau) ? memoria.get(clau) : null),
          setItem: (clau, valor) => { memoria.set(clau, String(valor)); },
          removeItem: (clau) => { memoria.delete(clau); }
        });
        const asa = original.iniciaOta({ ...opcions, magatzem: () => magatzem });
        return { ...asa, comprova: () => { control.comprovacions += 1; control.ordre.push('comprova'); return asa.comprova(); } };
      }
    };
  });
}

const PLAY = 'https://play.google.com/store/apps/details?id=org.socdepoble.app';
const unTorn = () => new Promise((resolve) => { setTimeout(resolve, 0); });

function connectorFals() {
  const ara = (nom, valor) => vi.fn(async () => { control.ordre.push(nom); return valor; });
  return {
    getCurrentBundle: ara('getCurrentBundle', { bundleId: null }),
    ready: ara('ready', { currentBundleId: null, previousBundleId: null, rollback: false }),
    reset: ara('reset', undefined),
    reload: ara('reload', undefined),
    downloadBundle: ara('downloadBundle', undefined),
    setNextBundle: ara('setNextBundle', undefined),
    getVersionCode: async () => ({ versionCode: String(VERSIO_CLIENT_NATIU) }),
    getVersionName: async () => ({ versionName: '1.2.29' })
  };
}

/** El diccionari del castellà, tancat fins que la prova l'obri: el primer pintat l'espera. */
function tancaElCastella() {
  const tancada = new Promise((obri) => { control.diccionari.obri = obri; });
  vi.doMock('../config/idiomes/es.js', async (importOriginal) => { await tancada; return importOriginal(); });
}

async function avalua(plataforma, { falla = false } = {}) {
  vi.resetModules();
  ambOta({ falla });
  pintats.length = 0;
  if (plataforma) vi.stubGlobal('Capacitor', { getPlatform: () => plataforma });
  document.body.replaceChildren(Object.assign(document.createElement('div'), { id: 'root' }));
  await import('./entrada.jsx');
  return { CalActualitzar: (await import('./CalActualitzar.jsx')).default };
}

let consola;
beforeEach(() => {
  Object.assign(control, {
    arrenca: async () => ({ fase: 'segellat' }), resposta: null, preguntes: 0, importat: 0,
    opcions: [], comprovacions: 0, ordre: [], connector: connectorFals()
  });
  dispositiu.llengues = ['oc'];
  Object.defineProperty(window.navigator, 'languages', { configurable: true, get: () => dispositiu.llengues });
  Object.defineProperty(window.navigator, 'language', { configurable: true, get: () => dispositiu.llengues[0] ?? '' });
  consola = ['log', 'info', 'warn', 'error', 'debug'].map((nivell) => vi.spyOn(console, nivell).mockImplementation(() => {}));
});
afterEach(() => {
  // L'OTA no escriu mai res a la consola, tampoc quan el seu tros no es carrega.
  const escrit = consola.flatMap((espia) => espia.mock.calls.map((crida) => crida.map(String).join(' ')));
  expect(escrit.filter((linia) => /ota|tros caigut|LiveUpdate/i.test(linia))).toEqual([]);
  control.diccionari.obri();
  vi.doUnmock('../config/idiomes/es.js');
  vi.doUnmock('./actualitzacioOta.js');
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
  document.body.replaceChildren();
});
afterAll(() => {
  delete window.navigator.languages;
  delete window.navigator.language;
});

describe('entrada nativa · el client OTA', () => {
  test('s’inicia a Android abans del primer pintat, amb la promesa del pintat, #root i la lectura del binari', async () => {
    dispositiu.llengues = ['es-ES'];
    tancaElCastella();
    await avalua('android');
    await vi.waitFor(() => expect(control.opcions).toHaveLength(1));
    expect(pintats).toHaveLength(0);
    const [opcions] = control.opcions;
    expect(opcions.plataforma).toBe('android');
    expect(opcions.arrel).toBe(document.getElementById('root'));
    expect(opcions.primerPintat).toBeInstanceOf(Promise);
    expect(opcions.binari).toBeInstanceOf(Promise);
    control.diccionari.obri();
    await vi.waitFor(() => expect(control.connector.ready).toHaveBeenCalledTimes(1));
  });

  test('amb una arrencada del backend que no resol mai, ready() arriba igualment, i després del primer pintat', async () => {
    control.arrenca = () => new Promise(() => {});
    dispositiu.llengues = ['es-ES'];
    tancaElCastella();
    await avalua('ios');
    await vi.waitFor(() => expect(control.connector.getCurrentBundle).toHaveBeenCalled());
    for (let i = 0; i < 5; i += 1) await unTorn();
    expect(control.connector.ready).not.toHaveBeenCalled();
    control.diccionari.obri();
    await vi.waitFor(() => expect(control.connector.ready).toHaveBeenCalledTimes(1));
    expect(control.ordre.indexOf('render')).toBeLessThan(control.ordre.indexOf('ready'));
    // La porta espera l'arrencada: sense ella no hi ha cap comprovació d'OTA.
    for (let i = 0; i < 5; i += 1) await unTorn();
    expect(control.comprovacions).toBe(0);
    expect(control.preguntes).toBe(0);
  });

  test('amb «Cal actualitzar l’app» pintat: ready() sí, comprova() no', async () => {
    control.resposta = { versioMinima: VERSIO_CLIENT_NATIU + 1, enllac: PLAY };
    const { CalActualitzar } = await avalua('android');
    await vi.waitFor(() => expect(pintats).toHaveLength(2));
    expect(pintats[1].type).toBe(CalActualitzar);
    await vi.waitFor(() => expect(control.connector.ready).toHaveBeenCalledTimes(1));
    for (let i = 0; i < 5; i += 1) await unTorn();
    expect(control.comprovacions).toBe(0);
  });

  test('amb la porta oberta: una sola comprovació, després de ready(); sense política no baixa res', async () => {
    control.resposta = { versioMinima: 1, enllac: null };
    await avalua('android');
    await vi.waitFor(() => expect(control.comprovacions).toBe(1));
    expect(control.preguntes).toBe(1);
    expect(control.ordre.indexOf('ready')).toBeLessThan(control.ordre.indexOf('comprova'));
    for (let i = 0; i < 5; i += 1) await unTorn();
    expect(control.comprovacions).toBe(1);
    expect(control.connector.downloadBundle).not.toHaveBeenCalled();
    expect(control.connector.setNextBundle).not.toHaveBeenCalled();
    expect(control.connector.reload).not.toHaveBeenCalled();
    expect(pintats).toHaveLength(1);
  });

  test('si el tros de l’OTA no es carrega, l’App es pinta i la porta continua, sense res a la consola', async () => {
    control.resposta = { versioMinima: VERSIO_CLIENT_NATIU + 1, enllac: PLAY };
    const senseAmo = vi.fn();
    process.on('unhandledRejection', senseAmo);
    try {
      const { CalActualitzar } = await avalua('android', { falla: true });
      await vi.waitFor(() => expect(pintats).toHaveLength(2));
      expect(pintats[0].props.isFirstInstance).toBe(true);
      expect(pintats[1].type).toBe(CalActualitzar);
      expect(control.importat).toBe(1);
      expect(control.opcions).toHaveLength(0);
      expect(control.connector.ready).not.toHaveBeenCalled();
      await unTorn();
      expect(senseAmo).not.toHaveBeenCalled();
    } finally {
      process.off('unhandledRejection', senseAmo);
    }
  });

  test('a la web (sense el pont de l’app) el client OTA ni s’importa', async () => {
    control.resposta = { versioMinima: VERSIO_CLIENT_NATIU + 1, enllac: PLAY };
    await avalua(null);
    for (let i = 0; i < 5; i += 1) await unTorn();
    expect(control.importat).toBe(0);
    expect(control.connector.getCurrentBundle).not.toHaveBeenCalled();
    expect(pintats).toHaveLength(1);
  });
});
