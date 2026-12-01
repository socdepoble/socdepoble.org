// @vitest-environment node
/* Onada 261201 (build 33) · El client de l'OTA autoallotjada (natiu/actualitzacioOta.js) damunt de la màquina X2
   v3.1 de Codex, de veres (tooling/ota/ota-capawesome.mjs), amb criptografia de veres (WebCrypto de Node, una
   clau Ed25519 sintètica). Tot el que és natiu és fals i deixa rastre de l'ordre de les crides: el connector del
   pont, l'emmagatzematge (un Map), la finestra (fotogrames per microtasca, sense rellotges) i la xarxa (fetch
   injectat, cap petició real). La política és la de les proves: l'empremta RSA i l'anell de claus de
   src/natiu/otaPolitica.js encara són null (OTA inert), i això també es prova. */
import { createHash, generateKeyPairSync, randomBytes, sign, webcrypto } from 'node:crypto';
import { readFileSync } from 'node:fs';
import path from 'node:path';
import { afterEach, beforeEach, describe, expect, test, vi } from 'vitest';
import { _reiniciaBuildDelBinari, fixaBuildDelBinari, fixaVersioDelBinari } from '../config/buildDelBinari.js';
import { INTERVAL_MINIM_CONSULTES_MS } from './actualitzacioAppNativa.js';
import { CONNECTOR_LIVE_UPDATE } from './connectorLiveUpdate.js';
import { CONNECTOR_MAGATZEM, creaMagatzemOtaProtegit } from './magatzemOtaProtegit.js';
import {
  CLAUS_MAGATZEM_OTA, ENDPOINTS_OTA, MIDA_MAXIMA_PAQUET_OTA, SEQ_DEL_CODI, politicaOtaCompleta, rutaPaquetOta
} from './otaPolitica.js';
import { NATIVE_PROFILE, NATIVE_SCHEMA, nativeSigningBytes } from '../../tooling/ota/ota-capawesome.mjs';
import { canonicalJson } from '../../tooling/ota/ota-manifest.mjs';
import { MAX_IDENTITY_BYTES } from '../../tooling/ota/native-zip-profile.mjs';
import {
  CLAU_FALLADES_BAIXADA_OTA, ESTATS_OTA, MAXIM_FALLADES_BAIXADA, MIDA_MAXIMA_IDENTITAT_OTA, MOTIUS_OTA, _oblidaDiagnosiOta, diagnosiOta, iniciaOta
} from './actualitzacioOta.js';

const DIA = 86_400_000;
const ARA = Date.parse('2026-12-01T12:00:00.000Z');
const BUILD = 33;
const VERSIO = '1.2.29';
const RUTA_IDENTITAT = '/sdp-ota-identity.json';
const ENDPOINT = ENDPOINTS_OTA.ed25519.prod;
const ENDPOINT_P256 = ENDPOINTS_OTA['ecdsa-p256-sha256'].prod;
const NUVOL = ['sync', 'fetchLatestBundle', 'fetchChannels', 'setChannel', 'setConfig'];

/* Les claus del manifest (Ed25519 i P-256) i l'empremta RSA: material sintètic de proves, cap clau del projecte. */
const ed = generateKeyPairSync('ed25519');
const ED_RAW = ed.publicKey.export({ format: 'jwk' }).x;
const p256 = generateKeyPairSync('ec', { namedCurve: 'P-256' });
const P256_JWK = p256.publicKey.export({ format: 'jwk' });
const P256_RAW = Buffer.concat([Buffer.from([4]), Buffer.from(P256_JWK.x, 'base64url'), Buffer.from(P256_JWK.y, 'base64url')]).toString('base64url');
const EMPREMTA = createHash('sha256').update('spki sintètic de proves').digest('hex');
const SIGNATURA_RSA = randomBytes(256).toString('base64');
const confianca = (clau = {}, revocades = []) => ({
  keys: [{ key_id: 'ed-prod-1', alg: 'ed25519', public_key: ED_RAW, status: 'active', channels: ['prod'], notBeforeMs: ARA - 30 * DIA, notAfterMs: ARA + 365 * DIA, ...clau }],
  revokedKeyIds: revocades
});
const POLITICA = Object.freeze({ empremta: EMPREMTA, confianca: confianca() });
/** Els dos perfils a l'anell: el d'un WebView amb Ed25519 i el d'un WebView que només té P-256 (iOS 16). */
const POLITICA_DOS_PERFILS = Object.freeze({
  empremta: EMPREMTA,
  confianca: {
    keys: [...confianca().keys, { key_id: 'p256-prod-1', alg: 'ecdsa-p256-sha256', public_key: P256_RAW, status: 'active', channels: ['prod'], notBeforeMs: ARA - 30 * DIA, notAfterMs: ARA + 365 * DIA }],
    revokedKeyIds: []
  }
});
/** El WebCrypto d'un WebView sense Ed25519: importKey diu NotSupportedError, com Safari 16. */
const SUBTLE_SENSE_ED = Object.freeze({
  importKey: (format, clau, algorisme, ...resta) => (algorisme?.name === 'Ed25519'
    ? Promise.reject(new DOMException('Ed25519', 'NotSupportedError'))
    : webcrypto.subtle.importKey(format, clau, algorisme, ...resta)),
  verify: (...args) => webcrypto.subtle.verify(...args),
  digest: (...args) => webcrypto.subtle.digest(...args)
});

function manifest(canvis = {}, { signa = true } = {}) {
  const seq = canvis.build_seq ?? SEQ_DEL_CODI + 1;
  const m = {
    schema: NATIVE_SCHEMA, native_profile: NATIVE_PROFILE, app_id: 'org.socdepoble.app', resource_type: 'dist-natiu-web',
    bundle_id: `ota-${seq}`, bundle_url: rutaPaquetOta('prod', seq), alg: 'ed25519', key_id: 'ed-prod-1', build_seq: seq,
    version: '1.2.30', min_native_build: 32, max_native_build: 33, min_native_version: VERSIO, max_native_version: VERSIO,
    bundle_sha256: 'a'.repeat(64), size_bytes: 1000, released_at: new Date(ARA - 3_600_000).toISOString(),
    not_after: new Date(ARA + 120 * DIA).toISOString(), channel: 'prod', rollback_to: 'builtin',
    native_sig_rsa_sha256: SIGNATURA_RSA, native_key_spki_sha256: EMPREMTA, ...canvis
  };
  delete m.signature;
  const dades = nativeSigningBytes(m);
  m.signature = !signa ? 'A'.repeat(86)
    : m.alg === 'ecdsa-p256-sha256' ? sign('sha256', dades, { key: p256.privateKey, dsaEncoding: 'ieee-p1363' }).toString('base64url')
      : sign(null, dades, ed.privateKey).toString('base64url');
  return m;
}
/** El mateix paquet signat amb el perfil P-256 (la publicadora signa els dos perfils amb la mateixa seq i bundle). */
const manifestP256 = (canvis = {}) => manifest({ alg: 'ecdsa-p256-sha256', key_id: 'p256-prod-1', ...canvis });
/** La seqüència d'una marca d'aigua, en el format nou ({ seq, build }) o en l'antic (un número sol). */
const seqDeMarca = (text) => (typeof text === 'string' && text.startsWith('{') ? JSON.parse(text).seq : Number(text));
const identitatDe = (m, canvis = {}) => ({ schema: 'sdp.ota-bundle-identity.v1', app_id: m.app_id, bundle_id: m.bundle_id, build_seq: m.build_seq, not_after: m.not_after, ...canvis });
const resposta = (text, { ok = true, status = 200 } = {}) => ({ ok, status, headers: { get: () => null }, text: async () => text });

/** El registre de l'ordre: natiu:<mètode>, desa:<fase>, marca:<n>, pintat, fetch:<url>. */
let registre;

function natiuFals({ actual = null, anterior = null, bloquejats = [] } = {}) {
  const estat = { actual, anterior, rollback: false, seguent: null, baixats: new Set(), bloquejats, respostesActual: [] };
  const metode = (nom, cos) => vi.fn(async (...args) => { registre.push(`natiu:${nom}`); return cos(...args); });
  const connector = {
    getCurrentBundle: metode('getCurrentBundle', () => ({ bundleId: estat.respostesActual.length ? estat.respostesActual.shift() : estat.actual })),
    getNextBundle: metode('getNextBundle', () => ({ bundleId: estat.seguent })),
    getBlockedBundles: metode('getBlockedBundles', () => ({ bundleIds: [...estat.bloquejats] })),
    ready: metode('ready', () => {
      const r = { currentBundleId: estat.actual, previousBundleId: estat.anterior, rollback: estat.rollback };
      estat.anterior = estat.actual;
      return r;
    }),
    reset: metode('reset', () => { estat.seguent = null; }),
    reload: metode('reload', () => undefined),
    downloadBundle: metode('downloadBundle', (opcions) => {
      if (estat.baixats.has(opcions.bundleId)) throw Object.assign(new Error('bundle already exists.'), { code: 'BUNDLE_ALREADY_EXISTS' });
      estat.baixats.add(opcions.bundleId);
    }),
    deleteBundle: metode('deleteBundle', ({ bundleId }) => { estat.baixats.delete(bundleId); }),
    setNextBundle: metode('setNextBundle', ({ bundleId }) => { estat.seguent = bundleId; }),
    ...Object.fromEntries(NUVOL.map((nom) => [nom, vi.fn(async () => { throw new Error(`núvol de Capawesome: ${nom}`); })]))
  };
  const nucli = {
    Capacitor: { getPlatform: () => 'android', isPluginAvailable: (nom) => nom === CONNECTOR_LIVE_UPDATE },
    registerPlugin: () => connector
  };
  return { estat, connector, nucli };
}

function magatzemFals(inicial = {}) {
  const mapa = new Map(Object.entries(inicial));
  const lloc = {
    getItem: (clau) => (mapa.has(clau) ? mapa.get(clau) : null),
    setItem: vi.fn((clau, valor) => {
      if (lloc.trencat) throw new Error('QuotaExceededError');
      if (clau === CLAUS_MAGATZEM_OTA.estat) registre.push(`desa:${JSON.parse(valor).estat.phase}`);
      else if (clau === CLAUS_MAGATZEM_OTA.marcaAigua) registre.push(`marca:${seqDeMarca(valor)}`);
      else registre.push(`fallades:${JSON.parse(valor).fallades}`);
      mapa.set(clau, String(valor));
    }),
    trencat: false
  };
  return {
    lloc,
    mapa,
    diari: () => JSON.parse(mapa.get(CLAUS_MAGATZEM_OTA.estat)),
    marca: () => seqDeMarca(mapa.get(CLAUS_MAGATZEM_OTA.marcaAigua)),
    marcaSencera: () => JSON.parse(mapa.get(CLAUS_MAGATZEM_OTA.marcaAigua))
  };
}

function finestraFalsa() {
  const finestra = new EventTarget();
  finestra.document = new EventTarget();
  finestra.document.visibilityState = 'visible';
  finestra.navigator = { onLine: true };
  finestra.requestAnimationFrame = vi.fn((pas) => { queueMicrotask(() => pas(0)); return 1; });
  const observadors = [];
  finestra.MutationObserver = class {
    constructor(avisa) { this.avisa = avisa; this.connectat = false; observadors.push(this); }
    observe() { this.connectat = true; }
    disconnect() { this.connectat = false; }
  };
  finestra.observadors = observadors;
  finestra.setTimeout = vi.fn((...args) => setTimeout(...args));
  finestra.clearTimeout = vi.fn((id) => clearTimeout(id));
  return finestra;
}

function xarxa({ manifest: m = null, wire = null, identitat = null, estat = 200, p256: mP256 = null } = {}) {
  return vi.fn(async (url) => {
    registre.push(`fetch:${url}`);
    if (url === RUTA_IDENTITAT) return identitat === null ? resposta('', { ok: false, status: 404 }) : resposta(typeof identitat === 'string' ? identitat : canonicalJson(identitat));
    if (url === ENDPOINT) {
      const text = wire ?? (m ? canonicalJson(m) : null);
      return text === null ? resposta('', { ok: false, status: 404 }) : resposta(text, { ok: estat >= 200 && estat < 300, status: estat });
    }
    if (url === ENDPOINT_P256) return mP256 === null ? resposta('', { ok: false, status: 404 }) : resposta(canonicalJson(mP256));
    throw new TypeError(`URL no prevista: ${url}`);
  });
}

function diferit() {
  let resol;
  let rebutja;
  const promesa = new Promise((r, j) => { resol = r; rebutja = j; });
  return { promesa, resol: (v) => { registre.push('pintat'); resol(v); }, rebutja };
}

/** Un llançament en fred: la build i la versió del binari, l'estat natiu i un id de llançament nou. */
let comptador = 0;
function llança({ natiu, magatzem, actual, build = BUILD, versio = VERSIO, ara = ARA, primerPintat = Promise.resolve(), arrel = { childElementCount: 1 },
  finestra = finestraFalsa(), fetchImpl = xarxa(), politica = POLITICA, plataforma = 'android', binari = null, subtle = webcrypto.subtle } = {}) {
  _reiniciaBuildDelBinari();
  if (build !== null) fixaBuildDelBinari(build);
  if (versio !== null) fixaVersioDelBinari(versio);
  if (actual !== undefined) natiu.estat.actual = actual;
  comptador += 1;
  const ota = iniciaOta({
    plataforma, primerPintat, arrel, binari, finestra, magatzem: () => magatzem.lloc, ara: typeof ara === 'function' ? ara : () => ara, nucli: natiu.nucli,
    fetchImpl, llancament: `llancament-${comptador}`, politica, subtle
  });
  return { ota, finestra, fetchImpl };
}

const crides = (natiu, nom) => natiu.connector[nom].mock.calls.length;
const motius = () => diagnosiOta().map((d) => d.motiu);

/** Llançament 1 (el de sèrie) que comprova i programa `m`; el natiu l'aplica en el llançament següent. */
async function programat(m, { natiu = natiuFals(), magatzem = magatzemFals() } = {}) {
  const { ota } = llança({ natiu, magatzem, actual: null, fetchImpl: xarxa({ manifest: m }) });
  expect(await ota.arrencada).toEqual({ estat: ESTATS_OTA.SA, motiu: MOTIUS_OTA.DE_SERIE });
  expect(await ota.comprova()).toEqual({ estat: ESTATS_OTA.PROGRAMADA, motiu: MOTIUS_OTA.PROGRAMADA });
  ota.atura();
  expect(natiu.estat.seguent).toBe(m.bundle_id);
  // Els comptadors del connector parlen només del llançament següent.
  for (const metode of Object.values(natiu.connector)) metode.mockClear();
  return { natiu, magatzem };
}

let consola;
beforeEach(() => {
  registre = [];
  _oblidaDiagnosiOta();
  consola = ['log', 'info', 'warn', 'error', 'debug'].map((nivell) => vi.spyOn(console, nivell));
});
afterEach(() => {
  // Res a la consola, mai.
  for (const espia of consola) expect(espia).not.toHaveBeenCalled();
  vi.restoreAllMocks();
  vi.useRealTimers();
  _reiniciaBuildDelBinari();
});

describe('inert: cap crida nativa fora del natiu o sense el connector', () => {
  test('fora d’Android i iOS, ni el connector es consulta', async () => {
    const natiu = natiuFals();
    for (const plataforma of ['web', 'wordpress', '', null]) {
      const { ota } = llança({ natiu, magatzem: magatzemFals(), plataforma });
      expect(await ota.arrencada).toEqual({ estat: ESTATS_OTA.INERT, motiu: MOTIUS_OTA.INERT_PLATAFORMA });
      expect(await ota.comprova()).toEqual({ estat: ESTATS_OTA.INERT, motiu: MOTIUS_OTA.INERT_PLATAFORMA });
    }
    expect(registre).toEqual([]);
  });

  test('un binari sense el connector (la build 32): inert, sense cap crida', async () => {
    const natiu = natiuFals();
    natiu.nucli.Capacitor.isPluginAvailable = () => false;
    const { ota } = llança({ natiu, magatzem: magatzemFals() });
    expect(await ota.arrencada).toEqual({ estat: ESTATS_OTA.INERT, motiu: MOTIUS_OTA.SENSE_CONNECTOR });
    expect(registre).toEqual([]);
  });
});

describe('sense política (la cerimònia encara no ha fixat les claus)', () => {
  test('per defecte, la política de src/natiu/otaPolitica.js: sense les claus de la cerimònia, inert', async () => {
    const natiu = natiuFals();
    _reiniciaBuildDelBinari();
    const ota = iniciaOta({ plataforma: 'android', finestra: finestraFalsa(), magatzem: () => magatzemFals().lloc, nucli: natiu.nucli, ara: () => ARA });
    expect((await ota.arrencada).motiu).toBe(politicaOtaCompleta() ? MOTIUS_OTA.DE_SERIE : MOTIUS_OTA.SENSE_POLITICA);
    expect(crides(natiu, 'ready')).toBe(1);
  });

  test('el de sèrie: ready() una sola vegada després del pintat; cap comprovació, cap baixada, cap diari', async () => {
    const natiu = natiuFals();
    const magatzem = magatzemFals();
    const pintat = diferit();
    const { ota, fetchImpl, finestra } = llança({ natiu, magatzem, actual: null, primerPintat: pintat.promesa, politica: { empremta: null, confianca: null } });
    const escoltes = vi.spyOn(finestra.document, 'addEventListener');
    for (let i = 0; i < 20; i += 1) await Promise.resolve();
    expect(crides(natiu, 'ready')).toBe(0);
    pintat.resol();
    expect(await ota.arrencada).toEqual({ estat: ESTATS_OTA.INERT, motiu: MOTIUS_OTA.SENSE_POLITICA });
    expect(registre).toEqual(['natiu:getCurrentBundle', 'pintat', 'natiu:ready']);
    expect(await ota.comprova()).toEqual({ estat: ESTATS_OTA.INERT, motiu: MOTIUS_OTA.SENSE_POLITICA });
    expect(fetchImpl).not.toHaveBeenCalled();
    expect(escoltes).not.toHaveBeenCalled();
    expect(magatzem.lloc.setItem).not.toHaveBeenCalled();
    for (const nom of ['downloadBundle', 'setNextBundle', 'reset', 'reload']) expect(crides(natiu, nom), nom).toBe(0);
  });

  test('un paquet OTA en execució sense política no s’autoritza: reset() i reload(), mai ready()', async () => {
    const natiu = natiuFals();
    const { ota } = llança({ natiu, magatzem: magatzemFals(), actual: 'ota-alie', politica: { empremta: null, confianca: null } });
    expect(await ota.arrencada).toEqual({ estat: ESTATS_OTA.RECUPERANT, motiu: MOTIUS_OTA.SENSE_POLITICA });
    expect(registre).toEqual(['natiu:getCurrentBundle', 'natiu:reset', 'natiu:reload']);
  });
});

describe('l’arrencada del de sèrie', () => {
  test('getCurrentBundle → diari «booting» → primer pintat → ready() una sola vegada, i el diari queda «active»', async () => {
    const natiu = natiuFals();
    const magatzem = magatzemFals();
    const pintat = diferit();
    const { ota, finestra, fetchImpl } = llança({ natiu, magatzem, actual: null, primerPintat: pintat.promesa });
    await vi.waitFor(() => expect(registre).toContain('desa:booting'));
    expect(crides(natiu, 'ready')).toBe(0);
    pintat.resol();
    expect(await ota.arrencada).toEqual({ estat: ESTATS_OTA.SA, motiu: MOTIUS_OTA.DE_SERIE });
    expect(registre.indexOf('natiu:getCurrentBundle')).toBe(0);
    expect(registre.indexOf('desa:booting')).toBeLessThan(registre.indexOf('pintat'));
    expect(registre.indexOf('pintat')).toBeLessThan(registre.indexOf('natiu:ready'));
    expect(crides(natiu, 'ready')).toBe(1);
    expect(finestra.requestAnimationFrame).toHaveBeenCalledTimes(2);
    expect(magatzem.diari()).toMatchObject({ esquema: 'sdp.ota-diari.v1', build: BUILD, estat: { phase: 'active', active: null, highWater: SEQ_DEL_CODI } });
    expect(magatzem.marca()).toBe(SEQ_DEL_CODI);
    // La identitat només es llig d'un paquet OTA.
    expect(fetchImpl).not.toHaveBeenCalled();
  });

  test('un primer pintat que no arriba: cap ready() i cap rellotge JS', async () => {
    vi.useFakeTimers();
    const natiu = natiuFals();
    const { ota } = llança({ natiu, magatzem: magatzemFals(), actual: null, primerPintat: new Promise(() => {}) });
    for (let i = 0; i < 50; i += 1) await Promise.resolve();
    expect(registre).toContain('desa:booting');
    expect(crides(natiu, 'ready')).toBe(0);
    expect(vi.getTimerCount()).toBe(0);
    ota.atura();
  });

  test('correcció 1 · un diari «booting» d’un llançament anterior: recuperació persistida i una altra observació, mai reset() ni reload()', async () => {
    const natiu = natiuFals();
    const magatzem = magatzemFals();
    // L'usuari tanca l'App abans del primer pintat: el diari es queda en «booting».
    llança({ natiu, magatzem, actual: null, primerPintat: new Promise(() => {}) });
    await vi.waitFor(() => expect(registre).toContain('desa:booting'));
    registre = [];
    const { ota } = llança({ natiu, magatzem, actual: null });
    expect(await ota.arrencada).toEqual({ estat: ESTATS_OTA.SA, motiu: MOTIUS_OTA.DE_SERIE });
    expect(registre.filter((r) => r.startsWith('desa:'))).toEqual(['desa:recovery_required', 'desa:booting', 'desa:active']);
    expect(crides(natiu, 'reset')).toBe(0);
    expect(crides(natiu, 'reload')).toBe(0);
    expect(crides(natiu, 'ready')).toBe(1);
    expect(motius()).toContain(MOTIUS_OTA.ARRENCADA_INTERROMPUDA);
  });

  test('correcció 1 · amb el de sèrie, ni una salut fallida ni un natiu que canvia provoquen reset() o reload()', async () => {
    const natiu = natiuFals({ anterior: 'ota-desconegut' });
    const magatzem = magatzemFals();
    const { ota } = llança({ natiu, magatzem, actual: null });
    // ready() diu un anterior que el diari no esperava: X2 demana recuperació; el de sèrie no recarrega.
    expect(await ota.arrencada).toEqual({ estat: ESTATS_OTA.ERROR, motiu: MOTIUS_OTA.NATIU_CANVIAT });
    expect(crides(natiu, 'ready')).toBe(1);
    expect(crides(natiu, 'reset')).toBe(0);
    expect(crides(natiu, 'reload')).toBe(0);
    expect(diagnosiOta().at(-1)).toMatchObject({ reinicisEvitats: 1 });
    // El llançament següent ho reconcilia sense recarregar res.
    const { ota: segona } = llança({ natiu, magatzem, actual: null });
    expect(await segona.arrencada).toEqual({ estat: ESTATS_OTA.SA, motiu: MOTIUS_OTA.DE_SERIE });
    expect(crides(natiu, 'reload')).toBe(0);
  });

  test('ready() que rebutja: el diari es queda «booting» i l’arrencada diu ready-fallit', async () => {
    const natiu = natiuFals();
    natiu.connector.ready.mockImplementationOnce(async () => { throw new Error('pont'); });
    const magatzem = magatzemFals();
    const { ota } = llança({ natiu, magatzem, actual: null });
    expect(await ota.arrencada).toEqual({ estat: ESTATS_OTA.ERROR, motiu: MOTIUS_OTA.READY_FALLIT });
    expect(magatzem.diari().estat.phase).toBe('booting');
  });

  test('un emmagatzematge que no escriu: cap ready() (el rellotge natiu del de sèrie és inofensiu)', async () => {
    const natiu = natiuFals();
    const magatzem = magatzemFals();
    magatzem.lloc.trencat = true;
    const { ota } = llança({ natiu, magatzem, actual: null });
    expect(await ota.arrencada).toEqual({ estat: ESTATS_OTA.ERROR, motiu: MOTIUS_OTA.PERSISTENCIA });
    expect(crides(natiu, 'ready')).toBe(0);
  });

  test('un getCurrentBundle que rebutja o respon estrany: cap ready() i res més', async () => {
    for (const resposta of [async () => { throw new Error('pont'); }, async () => ({}), async () => ({ bundleId: 7 })]) {
      const natiu = natiuFals();
      natiu.connector.getCurrentBundle.mockImplementation(resposta);
      const { ota } = llança({ natiu, magatzem: magatzemFals() });
      expect(await ota.arrencada).toEqual({ estat: ESTATS_OTA.ERROR, motiu: MOTIUS_OTA.NATIU });
      for (const nom of ['ready', 'reset', 'reload']) expect(crides(natiu, nom), nom).toBe(0);
    }
  });

  test('un diari corrupte conserva la marca d’aigua independent', async () => {
    const natiu = natiuFals();
    const magatzem = magatzemFals({ [CLAUS_MAGATZEM_OTA.estat]: '{"no":"és un diari"', [CLAUS_MAGATZEM_OTA.marcaAigua]: String(SEQ_DEL_CODI + 5) });
    const { ota } = llança({ natiu, magatzem, actual: null });
    expect(await ota.arrencada).toEqual({ estat: ESTATS_OTA.SA, motiu: MOTIUS_OTA.DE_SERIE });
    expect(motius()).toContain(MOTIUS_OTA.ESTAT_CORRUPTE);
    expect(magatzem.diari().estat.highWater).toBe(SEQ_DEL_CODI + 5);
    expect(magatzem.marca()).toBe(SEQ_DEL_CODI + 5);
  });

  test('la marca es desa amb la build que l’escriu ({ seq, build })', async () => {
    const natiu = natiuFals();
    const magatzem = magatzemFals();
    await llança({ natiu, magatzem, actual: null }).ota.arrencada;
    expect(magatzem.marcaSencera()).toEqual({ seq: SEQ_DEL_CODI, build: BUILD });
  });

  test('OTA-C1-04 · un binari nou (una altra build) comença un diari nou i la marca de l’altre binari no puja el sòl', async () => {
    const natiu = natiuFals();
    const magatzem = magatzemFals();
    const { ota } = llança({ natiu, magatzem, actual: null, build: 32 });
    await ota.arrencada;
    expect(magatzem.diari().build).toBe(32);
    // El binari 32 va aplicar una OTA de la generació nova (min 32, max 33): la seua marca, per damunt del codi del 33.
    for (const marca of [JSON.stringify({ seq: SEQ_DEL_CODI + 9, build: 32 }), String(SEQ_DEL_CODI + 9)]) {
      const altre = magatzemFals(Object.fromEntries(magatzem.mapa));
      altre.lloc.setItem(CLAUS_MAGATZEM_OTA.marcaAigua, marca);
      const m = manifest({ build_seq: SEQ_DEL_CODI + 1 });
      const { ota: nou } = llança({ natiu: natiuFals(), magatzem: altre, actual: null, build: 33, fetchImpl: xarxa({ manifest: m }) });
      expect(await nou.arrencada, marca).toEqual({ estat: ESTATS_OTA.SA, motiu: MOTIUS_OTA.DE_SERIE });
      expect(motius()).toContain(MOTIUS_OTA.BINARI_NOU);
      expect(altre.diari(), marca).toMatchObject({ build: 33, estat: { highWater: SEQ_DEL_CODI } });
      expect(altre.marcaSencera(), marca).toEqual({ seq: SEQ_DEL_CODI, build: 33 });
      // Una OTA vàlida per al binari 33 per damunt del seu codi s'admet, com en una instal·lació neta.
      expect(await nou.comprova(), marca).toEqual({ estat: ESTATS_OTA.PROGRAMADA, motiu: MOTIUS_OTA.PROGRAMADA });
      nou.atura();
    }
    expect(crides(natiu, 'reload')).toBe(0);
  });

  test('OTA-C1-04 · la marca d’este mateix binari, o una antiga sense build i sense canvi de binari, continua pujant el sòl', async () => {
    for (const marca of [JSON.stringify({ seq: SEQ_DEL_CODI + 9, build: BUILD }), String(SEQ_DEL_CODI + 9), JSON.stringify({ seq: SEQ_DEL_CODI + 9, build: null })]) {
      const natiu = natiuFals();
      const magatzem = magatzemFals({ [CLAUS_MAGATZEM_OTA.marcaAigua]: marca });
      const { ota } = llança({ natiu, magatzem, actual: null, fetchImpl: xarxa({ manifest: manifest({ build_seq: SEQ_DEL_CODI + 9 }) }) });
      expect(await ota.arrencada, marca).toEqual({ estat: ESTATS_OTA.SA, motiu: MOTIUS_OTA.DE_SERIE });
      expect(magatzem.diari().estat.highWater, marca).toBe(SEQ_DEL_CODI + 9);
      expect(magatzem.marcaSencera(), marca).toEqual({ seq: SEQ_DEL_CODI + 9, build: BUILD });
      expect((await ota.comprova()).estat, marca).toBe(ESTATS_OTA.AL_DIA);
      expect(crides(natiu, 'downloadBundle'), marca).toBe(0);
      ota.atura();
    }
  });

  test('OTA-C1-04 · amb la build d’este binari desconeguda, la marca d’un altre binari es conserva (fail-closed)', async () => {
    const natiu = natiuFals();
    const magatzem = magatzemFals({ [CLAUS_MAGATZEM_OTA.marcaAigua]: JSON.stringify({ seq: SEQ_DEL_CODI + 9, build: 32 }) });
    const { ota } = llança({ natiu, magatzem, actual: null, build: null });
    expect(await ota.arrencada).toEqual({ estat: ESTATS_OTA.SA, motiu: MOTIUS_OTA.DE_SERIE });
    expect(magatzem.diari().estat.highWater).toBe(SEQ_DEL_CODI + 9);
  });
});

describe('l’arrencada d’un paquet OTA', () => {
  test('primer llançament del candidat, camí bo: identitat, autorització fresca, salut i ready(); el diari passa a «active»', async () => {
    const m = manifest();
    const { natiu, magatzem } = await programat(m);
    registre = [];
    const pintat = diferit();
    const fetchImpl = xarxa({ identitat: identitatDe(m) });
    const { ota } = llança({ natiu, magatzem, actual: m.bundle_id, primerPintat: pintat.promesa, fetchImpl });
    await vi.waitFor(() => expect(registre).toContain('desa:booting'));
    expect(crides(natiu, 'ready')).toBe(0);
    pintat.resol();
    expect(await ota.arrencada).toEqual({ estat: ESTATS_OTA.SA, motiu: MOTIUS_OTA.PAQUET_OTA });
    expect(fetchImpl).toHaveBeenCalledWith(RUTA_IDENTITAT, expect.objectContaining({ cache: 'no-store' }));
    expect(registre.indexOf(`fetch:${RUTA_IDENTITAT}`)).toBeLessThan(registre.indexOf('desa:booting'));
    expect(registre.indexOf('pintat')).toBeLessThan(registre.indexOf('natiu:ready'));
    expect(crides(natiu, 'ready')).toBe(1);
    expect(magatzem.diari().estat).toMatchObject({ phase: 'active', active: { bundle_id: m.bundle_id, build_seq: m.build_seq }, highWater: m.build_seq });
    // Els llançaments següents tornen a exigir una autorització fresca, i passen.
    const { ota: altra } = llança({ natiu, magatzem, actual: m.bundle_id, fetchImpl: xarxa({ identitat: identitatDe(m) }) });
    expect(await altra.arrencada).toEqual({ estat: ESTATS_OTA.SA, motiu: MOTIUS_OTA.PAQUET_OTA });
  });

  test('un «booting» d’un llançament anterior amb el paquet OTA: recuperació persistida → reset() → reload(), sense ready()', async () => {
    const m = manifest();
    const { natiu, magatzem } = await programat(m);
    registre = [];
    llança({ natiu, magatzem, actual: m.bundle_id, primerPintat: new Promise(() => {}), fetchImpl: xarxa({ identitat: identitatDe(m) }) });
    await vi.waitFor(() => expect(registre).toContain('desa:booting'));
    registre = [];
    const { ota } = llança({ natiu, magatzem, actual: m.bundle_id, fetchImpl: xarxa({ identitat: identitatDe(m) }) });
    expect(await ota.arrencada).toEqual({ estat: ESTATS_OTA.RECUPERANT, motiu: MOTIUS_OTA.ARRENCADA_INTERROMPUDA });
    expect(registre.filter((r) => /^(desa|natiu):(recovery_required|reset|reload|ready)$/.test(r))).toEqual(['desa:recovery_required', 'natiu:reset', 'natiu:reload']);
    expect(magatzem.marca()).toBe(m.build_seq);
  });

  const recuperacio = async (m, { identitat = identitatDe(m), ...entorn }, motiu, { highWater = m.build_seq } = {}) => {
    const { natiu, magatzem } = await programat(m);
    registre = [];
    const { ota } = llança({ natiu, magatzem, actual: m.bundle_id, fetchImpl: xarxa({ identitat }), ...entorn });
    expect(await ota.arrencada).toEqual({ estat: ESTATS_OTA.RECUPERANT, motiu });
    expect(crides(natiu, 'ready')).toBe(0);
    expect(registre.slice(-3)).toEqual(['desa:recovery_required', 'natiu:reset', 'natiu:reload']);
    expect(magatzem.diari().estat.highWater).toBe(highWater);
  };

  test('una identitat que no casa (bundle, seqüència, app) o absent: recuperació', async () => {
    const m = manifest();
    await recuperacio(m, { identitat: identitatDe(m, { build_seq: m.build_seq + 1 }) }, MOTIUS_OTA.IDENTITAT);
    await recuperacio(m, { identitat: identitatDe(m, { app_id: 'org.alie.app' }) }, MOTIUS_OTA.IDENTITAT);
    await recuperacio(m, { identitat: null }, MOTIUS_OTA.IDENTITAT);
    // JSON no canònic: estricte.
    await recuperacio(m, { identitat: `${canonicalJson(identitatDe(m))}\n` }, MOTIUS_OTA.IDENTITAT);
    await recuperacio(m, { identitat: canonicalJson({ ...identitatDe(m), extra: 'x'.repeat(MIDA_MAXIMA_IDENTITAT_OTA) }) }, MOTIUS_OTA.IDENTITAT);
  });

  test('not_after vençut, clau revocada o vençuda, build o versió desconegudes: recuperació', async () => {
    const m = manifest();
    await recuperacio(m, { ara: ARA + 121 * DIA }, MOTIUS_OTA.CADUCAT);
    await recuperacio(m, { ara: Date.parse(m.not_after) }, MOTIUS_OTA.CADUCAT);
    await recuperacio(m, { politica: { empremta: EMPREMTA, confianca: confianca({}, ['ed-prod-1']) } }, MOTIUS_OTA.SIGNATURA);
    await recuperacio(m, { politica: { empremta: EMPREMTA, confianca: confianca({ notAfterMs: ARA - 1 }) } }, MOTIUS_OTA.SIGNATURA);
    await recuperacio(m, { build: null }, MOTIUS_OTA.BUILD_DESCONEGUDA);
    await recuperacio(m, { versio: null }, MOTIUS_OTA.VERSIO_DESCONEGUDA);
    /* Un binari fora de la finestra signada (una build de botiga més nova amb el mateix diari): recupera, i el
       sòl del binari nou és el seu codi, no la marca del binari vell (OTA-C1-04). */
    await recuperacio(m, { build: 34 }, MOTIUS_OTA.BINARI_NOU, { highWater: SEQ_DEL_CODI });
  });

  test('un rellotge que va enrere davant del released_at es diagnostica com a rellotge', async () => {
    const m = manifest({ released_at: new Date(ARA - 1000).toISOString() });
    await recuperacio(m, { ara: ARA - 2000 }, MOTIUS_OTA.RELLOTGE);
  });

  test('salut fallida: un error de finestra durant l’arrencada, o un primer pintat que rebutja → recuperació sense ready()', async () => {
    const m = manifest();
    const { natiu, magatzem } = await programat(m);
    const pintat = diferit();
    const { ota, finestra } = llança({ natiu, magatzem, actual: m.bundle_id, primerPintat: pintat.promesa, fetchImpl: xarxa({ identitat: identitatDe(m) }) });
    finestra.dispatchEvent(new Event('error'));
    pintat.resol();
    expect(await ota.arrencada).toEqual({ estat: ESTATS_OTA.RECUPERANT, motiu: MOTIUS_OTA.SALUT });
    expect(crides(natiu, 'ready')).toBe(0);

    const m2 = manifest({ build_seq: m.build_seq + 1 });
    const segon = await programat(m2, { natiu: natiuFals(), magatzem: magatzemFals() });
    // OTA-C1-02 · Un rebuig que ja té amo a la prova: esta prova no depén de la guarda del client (la de baix, sí).
    const rebutjat = Promise.reject(new Error('render'));
    rebutjat.catch(() => {});
    const { ota: altra } = llança({ ...segon, actual: m2.bundle_id, primerPintat: rebutjat, fetchImpl: xarxa({ identitat: identitatDe(m2) }) });
    expect(await altra.arrencada).toEqual({ estat: ESTATS_OTA.RECUPERANT, motiu: MOTIUS_OTA.SALUT });
    expect(crides(segon.natiu, 'ready')).toBe(0);
  });

  test('OTA-C1-02 · un primer pintat que rebutja, sense amo, no deixa cap rebuig sense gestionar mentre l’arrencada espera', async () => {
    const m = manifest();
    const { natiu, magatzem } = await programat(m);
    const senseAmo = vi.fn();
    process.on('unhandledRejection', senseAmo);
    try {
      // La verificació (WebCrypto de Node) passa per una macrotasca abans del primer `await` del pintat.
      const { ota } = llança({ natiu, magatzem, actual: m.bundle_id, primerPintat: Promise.reject(new Error('render')), fetchImpl: xarxa({ identitat: identitatDe(m) }) });
      expect(await ota.arrencada).toEqual({ estat: ESTATS_OTA.RECUPERANT, motiu: MOTIUS_OTA.SALUT });
      await new Promise((resol) => { setTimeout(resol, 0); });
      expect(senseAmo).not.toHaveBeenCalled();
    } finally {
      process.off('unhandledRejection', senseAmo);
    }
  });

  test('#root sense fills: ready() espera el MutationObserver (cap rellotge propi) i arriba quan React hi pinta', async () => {
    const m = manifest();
    const { natiu, magatzem } = await programat(m);
    const arrel = { childElementCount: 0 };
    const { ota, finestra } = llança({ natiu, magatzem, actual: m.bundle_id, arrel, fetchImpl: xarxa({ identitat: identitatDe(m) }) });
    await vi.waitFor(() => expect(finestra.observadors.filter((o) => o.connectat)).toHaveLength(1));
    expect(crides(natiu, 'ready')).toBe(0);
    expect(finestra.setTimeout).not.toHaveBeenCalled();
    arrel.childElementCount = 1;
    finestra.observadors[0].avisa([]);
    expect(await ota.arrencada).toEqual({ estat: ESTATS_OTA.SA, motiu: MOTIUS_OTA.PAQUET_OTA });
    expect(finestra.observadors[0].connectat).toBe(false);
  });

  test('getCurrentBundle canvia entre l’observació i ready(): recuperació, sense ready()', async () => {
    const m = manifest();
    const { natiu, magatzem } = await programat(m);
    natiu.estat.respostesActual = [m.bundle_id, m.bundle_id, null];
    const { ota } = llança({ natiu, magatzem, actual: m.bundle_id, fetchImpl: xarxa({ identitat: identitatDe(m) }) });
    expect(await ota.arrencada).toEqual({ estat: ESTATS_OTA.RECUPERANT, motiu: MOTIUS_OTA.NATIU_CANVIAT });
    expect(crides(natiu, 'ready')).toBe(0);
    expect(crides(natiu, 'reload')).toBe(1);
  });

  test('un diari corrupte amb un paquet OTA en execució: marca conservada, reset() i reload()', async () => {
    const natiu = natiuFals();
    const magatzem = magatzemFals({ [CLAUS_MAGATZEM_OTA.estat]: 'x', [CLAUS_MAGATZEM_OTA.marcaAigua]: String(SEQ_DEL_CODI + 3) });
    const { ota } = llança({ natiu, magatzem, actual: 'ota-32003' });
    expect(await ota.arrencada).toEqual({ estat: ESTATS_OTA.RECUPERANT, motiu: MOTIUS_OTA.ESTAT_CORRUPTE });
    expect(registre.slice(-3)).toEqual(['desa:recovery_required', 'natiu:reset', 'natiu:reload']);
    expect(magatzem.marca()).toBe(SEQ_DEL_CODI + 3);
  });
});

describe('OTA-C1-01 · la recàrrega en calent (el mateix procés natiu) no és un llançament en fred', () => {
  const netejaComptadors = (natiu) => { for (const metode of Object.values(natiu.connector)) metode.mockClear(); };

  test('de sèrie amb un paquet programat → recàrrega (current null, next = candidat) → el fred següent l’aplica: «paquet-ota»', async () => {
    const m = manifest();
    const { natiu, magatzem } = await programat(m);
    const diari = magatzem.mapa.get(CLAUS_MAGATZEM_OTA.estat);
    registre = [];
    // location.reload(), estirar per refrescar o la mort del WebContent a iOS: current continua null.
    const { ota: calenta, fetchImpl } = llança({ natiu, magatzem, actual: null });
    expect(await calenta.arrencada).toEqual({ estat: ESTATS_OTA.SA, motiu: MOTIUS_OTA.PROGRAMADA });
    expect(diagnosiOta().at(-1)).toMatchObject({ fase: 'arrencada', recarrega: true });
    expect(crides(natiu, 'getNextBundle')).toBe(1);
    expect(crides(natiu, 'ready')).toBe(1);
    for (const nom of ['reset', 'reload', 'downloadBundle', 'setNextBundle']) expect(crides(natiu, nom), nom).toBe(0);
    // El diari, intacte: ni s'observa ni s'escriu.
    expect(registre.filter((r) => /^(desa|marca):/.test(r))).toEqual([]);
    expect(magatzem.mapa.get(CLAUS_MAGATZEM_OTA.estat)).toBe(diari);
    expect(await calenta.comprova()).toEqual({ estat: ESTATS_OTA.PROGRAMADA, motiu: MOTIUS_OTA.PROGRAMADA });
    expect(fetchImpl).not.toHaveBeenCalled();
    calenta.atura();
    expect(natiu.estat.seguent).toBe(m.bundle_id);

    // El llançament en fred: el natiu carrega el candidat, i s'autoritza i es confirma.
    netejaComptadors(natiu);
    const { ota: freda } = llança({ natiu, magatzem, actual: m.bundle_id, fetchImpl: xarxa({ identitat: identitatDe(m) }) });
    expect(await freda.arrencada).toEqual({ estat: ESTATS_OTA.SA, motiu: MOTIUS_OTA.PAQUET_OTA });
    expect(crides(natiu, 'reset')).toBe(0);
    expect(magatzem.diari().estat).toMatchObject({ phase: 'active', active: { bundle_id: m.bundle_id, build_seq: m.build_seq } });
  });

  test('OTA actiu A amb B programat → recàrrega (current A, next B): cap reset() ni reload(), i el fred següent aplica B', async () => {
    const mA = manifest();
    const mB = manifest({ build_seq: mA.build_seq + 1 });
    const { natiu, magatzem } = await programat(mA);
    const { ota: ambA } = llança({ natiu, magatzem, actual: mA.bundle_id, fetchImpl: xarxa({ identitat: identitatDe(mA), manifest: mB }) });
    expect(await ambA.arrencada).toEqual({ estat: ESTATS_OTA.SA, motiu: MOTIUS_OTA.PAQUET_OTA });
    expect(await ambA.comprova()).toEqual({ estat: ESTATS_OTA.PROGRAMADA, motiu: MOTIUS_OTA.PROGRAMADA });
    ambA.atura();
    expect(natiu.estat.seguent).toBe(mB.bundle_id);
    expect(magatzem.diari().estat).toMatchObject({ phase: 'scheduled', active: { bundle_id: mA.bundle_id }, candidate: { bundle_id: mB.bundle_id } });
    const diari = magatzem.mapa.get(CLAUS_MAGATZEM_OTA.estat);
    netejaComptadors(natiu);
    registre = [];

    const pintat = diferit();
    const { ota: calenta } = llança({ natiu, magatzem, actual: mA.bundle_id, primerPintat: pintat.promesa, fetchImpl: xarxa({ identitat: identitatDe(mA) }) });
    await vi.waitFor(() => expect(registre).toContain(`fetch:${RUTA_IDENTITAT}`));
    for (let i = 0; i < 20; i += 1) await Promise.resolve();
    expect(crides(natiu, 'ready')).toBe(0);
    pintat.resol();
    expect(await calenta.arrencada).toEqual({ estat: ESTATS_OTA.SA, motiu: MOTIUS_OTA.PROGRAMADA });
    expect(registre.indexOf('pintat')).toBeLessThan(registre.indexOf('natiu:ready'));
    expect(crides(natiu, 'ready')).toBe(1);
    expect(crides(natiu, 'reset')).toBe(0);
    expect(crides(natiu, 'reload')).toBe(0);
    expect(magatzem.mapa.get(CLAUS_MAGATZEM_OTA.estat)).toBe(diari);
    expect(await calenta.comprova()).toEqual({ estat: ESTATS_OTA.PROGRAMADA, motiu: MOTIUS_OTA.PROGRAMADA });
    calenta.atura();

    netejaComptadors(natiu);
    const { ota: ambB } = llança({ natiu, magatzem, actual: mB.bundle_id, fetchImpl: xarxa({ identitat: identitatDe(mB) }) });
    expect(await ambB.arrencada).toEqual({ estat: ESTATS_OTA.SA, motiu: MOTIUS_OTA.PAQUET_OTA });
    expect(magatzem.diari().estat).toMatchObject({ phase: 'active', active: { bundle_id: mB.bundle_id, build_seq: mB.build_seq } });
    expect(crides(natiu, 'reset')).toBe(0);
  });

  /** L'actiu A amb B programat (el natiu ja apunta a B), a punt per a una recàrrega en calent. */
  const actiuAmbProgramat = async () => {
    const mA = manifest();
    const mB = manifest({ build_seq: mA.build_seq + 1 });
    const { natiu, magatzem } = await programat(mA);
    const { ota } = llança({ natiu, magatzem, actual: mA.bundle_id, fetchImpl: xarxa({ identitat: identitatDe(mA), manifest: mB }) });
    await ota.arrencada;
    expect(await ota.comprova()).toMatchObject({ estat: ESTATS_OTA.PROGRAMADA });
    ota.atura();
    netejaComptadors(natiu);
    registre = [];
    return { mA, mB, natiu, magatzem };
  };

  test('la recàrrega d’un actiu no se salta res: una identitat que no és la de l’actiu, o vençuda, torna al camí normal (recuperació)', async () => {
    for (const [entorn, motiu] of [
      [(mA) => ({ fetchImpl: xarxa({ identitat: identitatDe(mA, { build_seq: mA.build_seq + 1 }) }) }), MOTIUS_OTA.IDENTITAT],
      [() => ({ fetchImpl: xarxa({ identitat: null }) }), MOTIUS_OTA.IDENTITAT],
      [(mA) => ({ fetchImpl: xarxa({ identitat: identitatDe(mA) }), ara: Date.parse(mA.not_after) }), MOTIUS_OTA.IDENTITAT]
    ]) {
      const { mA, natiu, magatzem } = await actiuAmbProgramat();
      const { ota } = llança({ natiu, magatzem, actual: mA.bundle_id, ...entorn(mA) });
      expect(await ota.arrencada).toEqual({ estat: ESTATS_OTA.RECUPERANT, motiu });
      expect(crides(natiu, 'ready')).toBe(0);
      expect(registre.slice(-3)).toEqual(['desa:recovery_required', 'natiu:reset', 'natiu:reload']);
    }
  });

  test('la recàrrega d’un actiu amb la salut fallida: cap ready(), cap reset(), el diari intacte (el candidat programat és la sortida)', async () => {
    const { mA, natiu, magatzem } = await actiuAmbProgramat();
    const diari = magatzem.mapa.get(CLAUS_MAGATZEM_OTA.estat);
    const { ota } = llança({ natiu, magatzem, actual: mA.bundle_id, arrel: { childElementCount: 0 }, finestra: Object.assign(finestraFalsa(), { MutationObserver: undefined }),
      fetchImpl: xarxa({ identitat: identitatDe(mA) }) });
    expect(await ota.arrencada).toEqual({ estat: ESTATS_OTA.ERROR, motiu: MOTIUS_OTA.SALUT });
    for (const nom of ['ready', 'reset', 'reload']) expect(crides(natiu, nom), nom).toBe(0);
    expect(magatzem.mapa.get(CLAUS_MAGATZEM_OTA.estat)).toBe(diari);
  });

  test('un getNextBundle que rebutja, que no existix o que respon estrany no tomba res: el camí normal', async () => {
    const variants = [
      (natiu) => { natiu.connector.getNextBundle.mockImplementation(async () => { throw new Error('pont'); }); },
      (natiu) => { delete natiu.connector.getNextBundle; },
      (natiu) => { natiu.connector.getNextBundle.mockImplementation(async () => ({})); }
    ];
    for (const variant of variants) {
      const m = manifest();
      const { natiu, magatzem } = await programat(m);
      variant(natiu);
      const { ota } = llança({ natiu, magatzem, actual: null });
      expect(await ota.arrencada).toEqual({ estat: ESTATS_OTA.SA, motiu: MOTIUS_OTA.DE_SERIE });
      for (const nom of ['reset', 'reload']) expect(crides(natiu, nom), nom).toBe(0);
    }
  });

  test('un llançament en fred que ja aplica el candidat no pregunta mai getNextBundle', async () => {
    const m = manifest();
    const { natiu, magatzem } = await programat(m);
    const { ota } = llança({ natiu, magatzem, actual: m.bundle_id, fetchImpl: xarxa({ identitat: identitatDe(m) }) });
    expect(await ota.arrencada).toEqual({ estat: ESTATS_OTA.SA, motiu: MOTIUS_OTA.PAQUET_OTA });
    expect(crides(natiu, 'getNextBundle')).toBe(0);
  });
});

describe('OTA-C1-03 · el candidat retingut es verifica amb el perfil amb què es va baixar', () => {
  test('baixat amb P-256 (WebView sense Ed25519) → el WebView guanya Ed25519 → el candidat continua autoritzat', async () => {
    const mP = manifestP256();
    const natiu = natiuFals();
    const magatzem = magatzemFals();
    // L1, de sèrie, sense Ed25519: es tria P-256 i es programa el manifest P-256.
    const { ota } = llança({ natiu, magatzem, actual: null, subtle: SUBTLE_SENSE_ED, politica: POLITICA_DOS_PERFILS, fetchImpl: xarxa({ p256: mP }) });
    expect(await ota.arrencada).toEqual({ estat: ESTATS_OTA.SA, motiu: MOTIUS_OTA.DE_SERIE });
    expect(await ota.comprova()).toEqual({ estat: ESTATS_OTA.PROGRAMADA, motiu: MOTIUS_OTA.PROGRAMADA });
    ota.atura();
    // El perfil va al sobre del diari, no dins de l'estat X2.
    expect(magatzem.diari()).toMatchObject({ alg: 'ecdsa-p256-sha256', estat: { phase: 'scheduled', candidate: { alg: 'ecdsa-p256-sha256' } } });
    expect(Object.keys(magatzem.diari().estat)).not.toContain('alg');
    // L2 i L3, en fred, amb WebCrypto complet (iOS 16 → 17, o el System WebView actualitzat).
    for (let i = 0; i < 2; i += 1) {
      const { ota: freda } = llança({ natiu, magatzem, actual: mP.bundle_id, politica: POLITICA_DOS_PERFILS, fetchImpl: xarxa({ identitat: identitatDe(mP) }) });
      expect(await freda.arrencada).toEqual({ estat: ESTATS_OTA.SA, motiu: MOTIUS_OTA.PAQUET_OTA });
      expect(magatzem.diari()).toMatchObject({ alg: 'ecdsa-p256-sha256', estat: { phase: 'active', active: { bundle_id: mP.bundle_id } } });
    }
    expect(crides(natiu, 'reset')).toBe(0);
  });

  test('el sobre: un diari sense alg (el d’abans) continua valent; un alg desconegut és un diari corrupte', async () => {
    const m = manifest();
    const { natiu, magatzem } = await programat(m);
    const sobre = magatzem.diari();
    expect(sobre.alg).toBe('ed25519');
    const { alg, ...senseAlg } = sobre;
    expect(alg).toBe('ed25519');
    magatzem.mapa.set(CLAUS_MAGATZEM_OTA.estat, JSON.stringify(senseAlg));
    const { ota } = llança({ natiu, magatzem, actual: m.bundle_id, fetchImpl: xarxa({ identitat: identitatDe(m) }) });
    expect(await ota.arrencada).toEqual({ estat: ESTATS_OTA.SA, motiu: MOTIUS_OTA.PAQUET_OTA });

    const altre = magatzemFals({ [CLAUS_MAGATZEM_OTA.estat]: JSON.stringify({ ...sobre, alg: 'rsa' }) });
    const { ota: corrupte } = llança({ natiu: natiuFals(), magatzem: altre, actual: null });
    expect(await corrupte.arrencada).toEqual({ estat: ESTATS_OTA.SA, motiu: MOTIUS_OTA.DE_SERIE });
    expect(motius()).toContain(MOTIUS_OTA.ESTAT_CORRUPTE);
  });

  test('comprova(): corre el de sèrie amb una marca per damunt del codi i el manifest és el d’eixa marca → «revertit», no «al-dia»', async () => {
    const m = manifest();
    const { natiu, magatzem } = await programat(m);
    // El candidat no arrenca (identitat absent): recuperació cap al de sèrie, la marca no baixa.
    const { ota: caiguda } = llança({ natiu, magatzem, actual: m.bundle_id, fetchImpl: xarxa({ identitat: null }) });
    expect((await caiguda.arrencada).estat).toBe(ESTATS_OTA.RECUPERANT);
    const { ota } = llança({ natiu, magatzem, actual: null, fetchImpl: xarxa({ manifest: m }) });
    expect(await ota.arrencada).toEqual({ estat: ESTATS_OTA.SA, motiu: MOTIUS_OTA.DE_SERIE });
    expect(await ota.comprova()).toEqual({ estat: ESTATS_OTA.AL_DIA, motiu: MOTIUS_OTA.REVERTIT });
    // Amb el paquet de la marca en execució, sí que és «al-dia».
    const { ota: amb } = llança({ natiu: natiuFals(), magatzem: magatzemFals(), actual: null, fetchImpl: xarxa({ manifest: manifest({ build_seq: SEQ_DEL_CODI }) }) });
    await amb.arrencada;
    expect(await amb.comprova()).toEqual({ estat: ESTATS_OTA.AL_DIA, motiu: MOTIUS_OTA.AL_DIA });
  });
});

describe('OTA-C1-05 · una baixada que falla no torna a baixar el zip sencer a cada primer pla', () => {
  const ZIP_TRENCAT = 'Unzip failed: no space left on device';
  const ambRellotge = () => {
    let instant = ARA;
    return { ara: () => instant, avança: (ms) => { instant += ms; } };
  };

  test('dues fallades del mateix paquet en la sessió: cap tercera baixada en esta sessió', async () => {
    const natiu = natiuFals();
    natiu.connector.downloadBundle.mockImplementation(async () => { throw new Error(ZIP_TRENCAT); });
    const rellotge = ambRellotge();
    const m = manifest();
    const magatzem = magatzemFals();
    const { ota, fetchImpl } = llança({ natiu, magatzem, actual: null, ara: rellotge.ara, fetchImpl: xarxa({ manifest: m }) });
    await ota.arrencada;
    expect(await ota.comprova()).toEqual({ estat: ESTATS_OTA.ERROR, motiu: MOTIUS_OTA.DESCARREGA });
    // La primera, amb retrocés (fallida); la segona del mateix paquet ja deixa de reintentar.
    expect(diagnosiOta().at(-1)).toMatchObject({ fallades: 1, bundleId: m.bundle_id, falladesPaquet: 1 });
    rellotge.avança(31_000);
    expect(await ota.comprova()).toEqual({ estat: ESTATS_OTA.ERROR, motiu: MOTIUS_OTA.DESCARREGA });
    expect(diagnosiOta().at(-1)).toMatchObject({ bundleId: m.bundle_id, falladesPaquet: 2 });
    expect(diagnosiOta().at(-1).fallades).toBeUndefined();
    rellotge.avança(INTERVAL_MINIM_CONSULTES_MS + 1);
    expect(await ota.comprova()).toEqual({ estat: ESTATS_OTA.ERROR, motiu: MOTIUS_OTA.DESCARREGA });
    expect(crides(natiu, 'downloadBundle')).toBe(2);
    expect(fetchImpl).toHaveBeenCalledTimes(2);
    expect(JSON.parse(magatzem.mapa.get(CLAU_FALLADES_BAIXADA_OTA))).toEqual({ bundle_id: m.bundle_id, build_seq: m.build_seq, fallades: 2 });
  });

  test('el comptador persistent: a la tercera fallada del paquet, cap baixada més fins a una seqüència nova', async () => {
    const natiu = natiuFals();
    natiu.connector.downloadBundle.mockImplementation(async () => { throw new Error(ZIP_TRENCAT); });
    const m = manifest();
    const magatzem = magatzemFals();
    const sessio = async (manifestDeLaXarxa) => {
      const rellotge = ambRellotge();
      const { ota } = llança({ natiu, magatzem, actual: null, ara: rellotge.ara, fetchImpl: xarxa({ manifest: manifestDeLaXarxa }) });
      await ota.arrencada;
      const resultats = [await ota.comprova()];
      rellotge.avança(31_000);
      resultats.push(await ota.comprova());
      ota.atura();
      return resultats;
    };
    await sessio(m);
    expect(crides(natiu, 'downloadBundle')).toBe(2);
    // Sessió 2: una fallada més (la tercera) i prou.
    expect((await sessio(m)).map((r) => r.motiu)).toEqual([MOTIUS_OTA.DESCARREGA, MOTIUS_OTA.DESCARREGA]);
    expect(crides(natiu, 'downloadBundle')).toBe(3);
    expect(JSON.parse(magatzem.mapa.get(CLAU_FALLADES_BAIXADA_OTA)).fallades).toBe(MAXIM_FALLADES_BAIXADA);
    // Sessió 3: el manifest es llig, però el paquet ja no es baixa.
    expect((await sessio(m))[0]).toEqual({ estat: ESTATS_OTA.ERROR, motiu: MOTIUS_OTA.DESCARREGA });
    expect(crides(natiu, 'downloadBundle')).toBe(3);
    // Una seqüència nova es baixa (i ara la baixada va bé).
    natiu.connector.downloadBundle.mockImplementation(async () => {});
    const nou = manifest({ build_seq: m.build_seq + 1 });
    expect((await sessio(nou))[0]).toEqual({ estat: ESTATS_OTA.PROGRAMADA, motiu: MOTIUS_OTA.PROGRAMADA });
    expect(crides(natiu, 'downloadBundle')).toBe(4);
  });

  test('un diari que no s’escriu després de baixar (persistencia): cap altra baixada en la sessió', async () => {
    const natiu = natiuFals();
    const rellotge = ambRellotge();
    const magatzem = magatzemFals();
    const { ota, fetchImpl } = llança({ natiu, magatzem, actual: null, ara: rellotge.ara, fetchImpl: xarxa({ manifest: manifest() }) });
    await ota.arrencada;
    magatzem.lloc.trencat = true;
    expect(await ota.comprova()).toEqual({ estat: ESTATS_OTA.ERROR, motiu: MOTIUS_OTA.PERSISTENCIA });
    rellotge.avança(INTERVAL_MINIM_CONSULTES_MS + 1);
    expect(await ota.comprova()).toEqual({ estat: ESTATS_OTA.ERROR, motiu: MOTIUS_OTA.PERSISTENCIA });
    expect(fetchImpl).toHaveBeenCalledTimes(1);
    expect(crides(natiu, 'downloadBundle')).toBe(1);
    expect(crides(natiu, 'setNextBundle')).toBe(0);
  });
});

describe('la comprovació', () => {
  const arrencat = async ({ m = manifest(), wire, natiu = natiuFals(), magatzem = magatzemFals(), ...entorn } = {}) => {
    const fetchImpl = xarxa({ manifest: m, wire });
    const ll = llança({ natiu, magatzem, actual: null, fetchImpl, ...entorn });
    await ll.ota.arrencada;
    return { ...ll, natiu, magatzem, m };
  };

  test('el camí bo: manifest de l’endpoint fixat, bloquejats, downloadBundle exacte, «scheduled» persistit ABANS de setNextBundle i cap reload()', async () => {
    const { ota, natiu, magatzem, fetchImpl, m } = await arrencat();
    registre = [];
    expect(await ota.comprova()).toEqual({ estat: ESTATS_OTA.PROGRAMADA, motiu: MOTIUS_OTA.PROGRAMADA });
    expect(fetchImpl).toHaveBeenCalledWith(ENDPOINT, expect.objectContaining({
      method: 'GET', cache: 'no-cache', credentials: 'omit', referrerPolicy: 'no-referrer', redirect: 'error', signal: expect.any(AbortSignal)
    }));
    expect(natiu.connector.downloadBundle.mock.calls).toEqual([[{ artifactType: 'zip', bundleId: m.bundle_id, url: m.bundle_url, signature: m.native_sig_rsa_sha256 }]]);
    expect(Object.keys(natiu.connector.downloadBundle.mock.calls[0][0]).sort()).toEqual(['artifactType', 'bundleId', 'signature', 'url']);
    expect(registre).toEqual([`fetch:${ENDPOINT}`, 'natiu:getBlockedBundles', 'natiu:downloadBundle', `marca:${m.build_seq}`, 'desa:scheduled', 'natiu:setNextBundle']);
    expect(crides(natiu, 'reload')).toBe(0);
    expect(magatzem.diari().estat).toMatchObject({ phase: 'scheduled', highWater: m.build_seq });
    // Ja programada: cap altra consulta en esta sessió.
    expect(await ota.comprova()).toEqual({ estat: ESTATS_OTA.PROGRAMADA, motiu: MOTIUS_OTA.PROGRAMADA });
    expect(fetchImpl).toHaveBeenCalledTimes(1);
  });

  test('setNextBundle que falla: la marca no baixa, el diari queda «scheduled», cap reload() ni reintent', async () => {
    const natiu = natiuFals();
    natiu.connector.setNextBundle.mockImplementation(async () => { throw new Error('pont'); });
    const { ota, magatzem, m, fetchImpl } = await arrencat({ natiu });
    expect(await ota.comprova()).toEqual({ estat: ESTATS_OTA.ERROR, motiu: MOTIUS_OTA.PROGRAMACIO });
    expect(magatzem.marca()).toBe(m.build_seq);
    expect(magatzem.diari().estat.phase).toBe('scheduled');
    expect(crides(natiu, 'reload')).toBe(0);
    expect(await ota.comprova()).toEqual({ estat: ESTATS_OTA.ERROR, motiu: MOTIUS_OTA.PROGRAMACIO });
    expect(fetchImpl).toHaveBeenCalledTimes(1);
  });

  test('cap baixada abans que el ready() d’este llançament haja resolt', async () => {
    const natiu = natiuFals();
    const pintat = diferit();
    const fetchImpl = xarxa({ manifest: manifest() });
    const { ota } = llança({ natiu, magatzem: magatzemFals(), actual: null, primerPintat: pintat.promesa, fetchImpl });
    const comprovacio = ota.comprova();
    for (let i = 0; i < 20; i += 1) await Promise.resolve();
    expect(fetchImpl).not.toHaveBeenCalled();
    pintat.resol();
    expect(await comprovacio).toMatchObject({ estat: ESTATS_OTA.PROGRAMADA });
    expect(registre.indexOf('natiu:ready')).toBeLessThan(registre.indexOf(`fetch:${ENDPOINT}`));
    expect(registre.indexOf('natiu:ready')).toBeLessThan(registre.indexOf('natiu:downloadBundle'));
  });

  test('una arrencada que no és sana no comprova res', async () => {
    const natiu = natiuFals();
    natiu.connector.ready.mockImplementationOnce(async () => { throw new Error('pont'); });
    const { ota, fetchImpl } = await arrencat({ natiu });
    expect(await ota.comprova()).toEqual({ estat: ESTATS_OTA.ERROR, motiu: MOTIUS_OTA.READY_FALLIT });
    expect(fetchImpl).not.toHaveBeenCalled();
  });

  test('en segon pla, sense xarxa, o amb la build o la versió del binari desconegudes: ni consulta ni baixada', async () => {
    const amagada = finestraFalsa();
    amagada.document.visibilityState = 'hidden';
    const fora = finestraFalsa();
    fora.navigator.onLine = false;
    for (const [entorn, motiu] of [[{ finestra: amagada }, MOTIUS_OTA.SEGON_PLA], [{ finestra: fora }, MOTIUS_OTA.XARXA],
      [{ build: null }, MOTIUS_OTA.BUILD_DESCONEGUDA], [{ versio: null }, MOTIUS_OTA.VERSIO_DESCONEGUDA]]) {
      const { ota, fetchImpl, natiu } = await arrencat(entorn);
      expect((await ota.comprova()).motiu, motiu).toBe(motiu);
      expect(fetchImpl).not.toHaveBeenCalled();
      expect(crides(natiu, 'downloadBundle')).toBe(0);
    }
  });

  test('una sola en vol i el ritme mínim', async () => {
    const { ota, fetchImpl } = await arrencat({ m: manifest({ build_seq: SEQ_DEL_CODI }) });
    const [a, b] = [ota.comprova(), ota.comprova()];
    expect(a).toBe(b);
    expect(await a).toEqual({ estat: ESTATS_OTA.AL_DIA, motiu: MOTIUS_OTA.AL_DIA });
    expect(fetchImpl).toHaveBeenCalledTimes(1);
    expect((await ota.comprova()).motiu).toBe(MOTIUS_OTA.INTERVAL);
    expect(fetchImpl).toHaveBeenCalledTimes(1);
  });

  test('visibilitychange torna a comprovar quan ha passat l’interval', async () => {
    let instant = ARA;
    const natiu = natiuFals();
    const fetchImpl = xarxa({ manifest: manifest({ build_seq: SEQ_DEL_CODI }) });
    _reiniciaBuildDelBinari();
    fixaBuildDelBinari(BUILD);
    fixaVersioDelBinari(VERSIO);
    const finestra = finestraFalsa();
    const magatzem = magatzemFals();
    const ota = iniciaOta({ plataforma: 'ios', finestra, magatzem: () => magatzem.lloc, ara: () => instant, nucli: natiu.nucli, fetchImpl, llancament: 'llancament-visible', politica: POLITICA });
    await ota.arrencada;
    await ota.comprova();
    expect(fetchImpl).toHaveBeenCalledTimes(1);
    instant += INTERVAL_MINIM_CONSULTES_MS + 1;
    finestra.document.dispatchEvent(new Event('visibilitychange'));
    await vi.waitFor(() => expect(fetchImpl).toHaveBeenCalledTimes(2));
    ota.atura();
    instant += 2 * INTERVAL_MINIM_CONSULTES_MS;
    finestra.document.dispatchEvent(new Event('resume'));
    for (let i = 0; i < 20; i += 1) await Promise.resolve();
    expect(fetchImpl).toHaveBeenCalledTimes(2);
  });

  test('es refusen: seqüència ≤ marca o ≤ SEQ_DEL_CODI, fora de la finestra de binari, un altre canal, un altre origen, massa gran, caducat', async () => {
    const casos = [
      [manifest({ build_seq: SEQ_DEL_CODI }), ESTATS_OTA.AL_DIA, MOTIUS_OTA.AL_DIA],
      [manifest({ build_seq: SEQ_DEL_CODI - 1 }), ESTATS_OTA.AL_DIA, MOTIUS_OTA.DEGRADACIO],
      [manifest({ min_native_build: 34, max_native_build: 40 }), ESTATS_OTA.ERROR, MOTIUS_OTA.FORA_DE_FINESTRA],
      [manifest({ max_native_version: '1.2.28', min_native_version: '1.2.28' }), ESTATS_OTA.ERROR, MOTIUS_OTA.FORA_DE_FINESTRA],
      [manifest({ channel: 'alpha' }), ESTATS_OTA.ERROR, MOTIUS_OTA.CANAL],
      [manifest({ bundle_url: 'https://cdn.example.org/ota/bundle.zip' }), ESTATS_OTA.ERROR, MOTIUS_OTA.ORIGEN],
      [manifest({ size_bytes: MIDA_MAXIMA_PAQUET_OTA + 1 }), ESTATS_OTA.ERROR, MOTIUS_OTA.MIDA],
      [manifest({ not_after: new Date(ARA - 1).toISOString(), released_at: new Date(ARA - DIA).toISOString() }), ESTATS_OTA.ERROR, MOTIUS_OTA.CADUCAT],
      [manifest({ native_key_spki_sha256: 'b'.repeat(64) }), ESTATS_OTA.ERROR, MOTIUS_OTA.SIGNATURA],
      [manifest({}, { signa: false }), ESTATS_OTA.ERROR, MOTIUS_OTA.SIGNATURA],
      [{ ...manifest(), app_id: 'org.alie.app' }, ESTATS_OTA.ERROR, MOTIUS_OTA.MANIFEST_INVALID]
    ];
    for (const [m, estat, motiu] of casos) {
      const { ota, natiu } = await arrencat({ m });
      expect(await ota.comprova(), motiu).toEqual({ estat, motiu });
      expect(crides(natiu, 'downloadBundle'), motiu).toBe(0);
      expect(crides(natiu, 'setNextBundle'), motiu).toBe(0);
    }
  });

  test('una signatura invàlida (del manifest o la RSA del natiu) no es reintenta en esta sessió', async () => {
    const { ota, fetchImpl } = await arrencat({ m: manifest({}, { signa: false }) });
    expect((await ota.comprova()).motiu).toBe(MOTIUS_OTA.SIGNATURA);
    expect((await ota.comprova()).motiu).toBe(MOTIUS_OTA.SIGNATURA);
    expect(fetchImpl).toHaveBeenCalledTimes(1);

    const natiu = natiuFals();
    natiu.connector.downloadBundle.mockImplementation(async () => { throw new Error('Signature verification failed.'); });
    const altra = await arrencat({ natiu });
    expect(await altra.ota.comprova()).toEqual({ estat: ESTATS_OTA.ERROR, motiu: MOTIUS_OTA.SIGNATURA });
    expect(await altra.ota.comprova()).toEqual({ estat: ESTATS_OTA.ERROR, motiu: MOTIUS_OTA.SIGNATURA });
    expect(altra.fetchImpl).toHaveBeenCalledTimes(1);
    expect(crides(natiu, 'setNextBundle')).toBe(0);
  });

  test('un paquet bloquejat pel natiu (una tornada enrere anterior) es refusa sense baixar-lo', async () => {
    const m = manifest();
    const { ota, natiu } = await arrencat({ m, natiu: natiuFals({ bloquejats: [m.bundle_id] }) });
    expect(await ota.comprova()).toEqual({ estat: ESTATS_OTA.AL_DIA, motiu: MOTIUS_OTA.BLOQUEJAT });
    expect(crides(natiu, 'downloadBundle')).toBe(0);
  });

  test('un paquet que ja hi és (ni l’actual ni el següent) s’esborra i es torna a baixar una sola vegada', async () => {
    const m = manifest();
    const natiu = natiuFals();
    natiu.estat.baixats.add(m.bundle_id);
    const { ota } = await arrencat({ m, natiu });
    expect(await ota.comprova()).toMatchObject({ estat: ESTATS_OTA.PROGRAMADA });
    expect(crides(natiu, 'deleteBundle')).toBe(1);
    expect(crides(natiu, 'downloadBundle')).toBe(2);
  });

  test('errors de xarxa: rebuig, un estat que no és 2xx, un manifest massa gran (també per flux) o un tall', async () => {
    const natiu = natiuFals();
    const rebuig = vi.fn(async () => { throw new TypeError('Failed to fetch'); });
    const { ota } = llança({ natiu, magatzem: magatzemFals(), actual: null, fetchImpl: rebuig });
    await ota.arrencada;
    expect(await ota.comprova()).toMatchObject({ estat: ESTATS_OTA.ERROR, motiu: MOTIUS_OTA.XARXA });

    const http = await arrencat({ m: manifest() });
    http.fetchImpl.mockImplementation(async () => resposta('', { ok: false, status: 503 }));
    expect(await http.ota.comprova()).toMatchObject({ estat: ESTATS_OTA.ERROR, motiu: 'http-503' });

    const gran = await arrencat({ wire: 'x'.repeat(16385) });
    expect(await gran.ota.comprova()).toMatchObject({ motiu: MOTIUS_OTA.MIDA });

    const tros = new Uint8Array(9000);
    let cancelat = false;
    const flux = await arrencat();
    flux.fetchImpl.mockImplementation(async () => ({
      ok: true, status: 200, headers: { get: () => null },
      body: { getReader: () => ({ read: async () => ({ done: false, value: tros }), cancel: async () => { cancelat = true; } }) }
    }));
    expect(await flux.ota.comprova()).toMatchObject({ motiu: MOTIUS_OTA.MIDA });
    expect(cancelat).toBe(true);

    vi.useFakeTimers();
    const tall = await arrencat();
    tall.fetchImpl.mockImplementation(() => new Promise(() => {}));
    const comprovacio = tall.ota.comprova();
    await vi.advanceTimersByTimeAsync(5000);
    expect(await comprovacio).toMatchObject({ estat: ESTATS_OTA.ERROR, motiu: MOTIUS_OTA.XARXA });
    expect(vi.getTimerCount()).toBe(0);
  });

  test('un manifest servit per flux, dins del límit, es llig sencer', async () => {
    const m = manifest();
    const bytes = new TextEncoder().encode(canonicalJson(m));
    const flux = await arrencat({ m });
    const trossos = [bytes.subarray(0, 100), bytes.subarray(100)];
    flux.fetchImpl.mockImplementation(async () => ({
      ok: true, status: 200, headers: { get: () => String(bytes.byteLength) },
      body: { getReader: () => ({ read: async () => (trossos.length ? { done: false, value: trossos.shift() } : { done: true }), cancel: async () => {} }) }
    }));
    expect(await flux.ota.comprova()).toMatchObject({ estat: ESTATS_OTA.PROGRAMADA });
  });
});

describe('les garanties de forma', () => {
  test('el sostre de la identitat és el del publicador (MAX_IDENTITY_BYTES)', () => {
    expect(MIDA_MAXIMA_IDENTITAT_OTA).toBe(MAX_IDENTITY_BYTES);
  });

  test('correcció 4 · el client no crida mai el núvol de Capawesome ni recarrega després de programar (llegint el codi)', () => {
    const codi = readFileSync(path.join(process.cwd(), 'src/natiu/actualitzacioOta.js'), 'utf8');
    const senseComentaris = codi.replace(/\/\*[\s\S]*?\*\//g, '').replace(/\/\/.*$/gm, '');
    for (const nom of NUVOL) expect(senseComentaris, nom).not.toMatch(new RegExp(`\\.${nom}\\s*\\(`));
    // reload() només als dos camins de recuperació de l'arrencada, abans de cap comprovació.
    const cosComprovacio = senseComentaris.slice(senseComentaris.indexOf('const comprovaAra'));
    expect(cosComprovacio).not.toMatch(/\breload\s*\(/);
    expect(cosComprovacio).toContain('commitNativeSchedule(');
  });

  test('cap crida al núvol en cap camí executat d’este fitxer', async () => {
    const m = manifest();
    const { natiu, magatzem } = await programat(m);
    const { ota } = llança({ natiu, magatzem, actual: m.bundle_id, fetchImpl: xarxa({ identitat: identitatDe(m) }) });
    await ota.arrencada;
    for (const nom of NUVOL) expect(natiu.connector[nom], nom).not.toHaveBeenCalled();
  });

  test('la diagnosi queda en memòria, acotada i congelada', async () => {
    const natiu = natiuFals();
    for (let i = 0; i < 40; i += 1) await llança({ natiu, magatzem: magatzemFals(), plataforma: 'web' }).ota.arrencada;
    const diagnosi = diagnosiOta();
    expect(diagnosi).toHaveLength(32);
    expect(Object.isFrozen(diagnosi)).toBe(true);
    expect(diagnosi.at(-1)).toMatchObject({ fase: 'arrencada', estat: ESTATS_OTA.INERT, motiu: MOTIUS_OTA.INERT_PLATAFORMA, quan: ARA });
  });

  test('el magatzem és el injectat: amb un que no existix, el de sèrie no escriu enlloc i no fa ready()', async () => {
    const natiu = natiuFals();
    _reiniciaBuildDelBinari();
    const ota = iniciaOta({ plataforma: 'android', finestra: finestraFalsa(), magatzem: () => undefined, nucli: natiu.nucli, llancament: 'llancament-sense-magatzem', politica: POLITICA, ara: () => ARA });
    expect(await ota.arrencada).toEqual({ estat: ESTATS_OTA.ERROR, motiu: MOTIUS_OTA.PERSISTENCIA });
    expect(crides(natiu, 'ready')).toBe(0);
  });
});

/* Onada v1.2.30 (T2.3) · El magatzem natiu protegit, sobre un pont fals: el diari i la marca són al connector natiu
   (desa confirmat) abans de setNextBundle, i sense magatzem llegible no es programa res (fail-closed). */
function pontMagatzem({ falla = false } = {}) {
  const disc = new Map();
  const nativePromise = vi.fn(async (connector, metode, opcions) => {
    expect(connector).toBe(CONNECTOR_MAGATZEM);
    if (metode === 'llig') return { valors: Object.fromEntries(opcions.claus.map((clau) => [clau, disc.has(clau) ? disc.get(clau) : null])) };
    registre.push(`protegit:${opcions.clau === CLAUS_MAGATZEM_OTA.estat ? JSON.parse(opcions.valor).estat.phase : opcions.clau}`);
    if (falla) return { desat: false };
    if (opcions.valor === null) disc.delete(opcions.clau); else disc.set(opcions.clau, opcions.valor);
    return { desat: true };
  });
  return { disc, finestra: { Capacitor: { nativePromise }, setTimeout, clearTimeout }, nativePromise };
}

describe('T2.3 · magatzem natiu protegit de l’estat OTA', () => {
  test('el diari programat i la marca són al connector natiu abans de setNextBundle', async () => {
    const pont = pontMagatzem();
    const natiu = natiuFals();
    const lloc = creaMagatzemOtaProtegit({ finestra: pont.finestra });
    const m = manifest();
    const { ota } = llança({ natiu, magatzem: { lloc }, actual: null, fetchImpl: xarxa({ manifest: m }) });
    expect(await ota.arrencada).toEqual({ estat: ESTATS_OTA.SA, motiu: MOTIUS_OTA.DE_SERIE });
    expect(await ota.comprova()).toEqual({ estat: ESTATS_OTA.PROGRAMADA, motiu: MOTIUS_OTA.PROGRAMADA });
    ota.atura();
    expect(natiu.estat.seguent).toBe(m.bundle_id);
    expect(JSON.parse(pont.disc.get(CLAUS_MAGATZEM_OTA.estat)).estat.phase).toBe('scheduled');
    expect(JSON.parse(pont.disc.get(CLAUS_MAGATZEM_OTA.marcaAigua)).seq).toBe(m.build_seq);
    expect(registre.indexOf('protegit:scheduled')).toBeGreaterThan(-1);
    expect(registre.indexOf('protegit:scheduled')).toBeLessThan(registre.indexOf('natiu:setNextBundle'));
    expect(pont.nativePromise.mock.calls.filter(([, metode]) => metode === 'llig')).toHaveLength(1);
  });

  test('sense pont, o amb un desat que el natiu no confirma, no es programa cap paquet', async () => {
    for (const finestra of [{}, pontMagatzem({ falla: true }).finestra]) {
      registre = [];
      const natiu = natiuFals();
      const lloc = creaMagatzemOtaProtegit({ finestra });
      const { ota } = llança({ natiu, magatzem: { lloc }, actual: null, fetchImpl: xarxa({ manifest: manifest() }) });
      await ota.arrencada;
      expect(await ota.comprova()).toEqual({ estat: ESTATS_OTA.ERROR, motiu: MOTIUS_OTA.PERSISTENCIA });
      ota.atura();
      expect(crides(natiu, 'setNextBundle')).toBe(0);
      expect(natiu.estat.seguent).toBe(null);
    }
  });
});

describe('S9 persistència del comptador de baixada',()=>{
 test('comprova no resol fins que el comptador està confirmat',async()=>{
  const natiu=natiuFals();natiu.connector.downloadBundle.mockImplementation(async()=>{throw new Error('disc temporalment ple');});
  const m=magatzemFals();let pendent=null;let confirmacions=0;let allibera;
  m.lloc.confirma=async()=>{confirmacions++;if(pendent)await pendent;};
  const {ota}=llança({natiu,magatzem:m,fetchImpl:xarxa({manifest:manifest()})});await ota.arrencada;
  const original=m.lloc.setItem;m.lloc.setItem=(k,v)=>{original(k,v);if(k===CLAU_FALLADES_BAIXADA_OTA)pendent=new Promise(r=>{allibera=r;});};
  let acabada=false;const p=ota.comprova().then(v=>{acabada=true;return v;});
  for(let n=0;n<100&&!pendent;n++)await new Promise(r=>setTimeout(r,1));
  const observat=acabada,abans=confirmacions;allibera?.();await p;ota.atura();expect(pendent).not.toBeNull();expect(observat).toBe(false);expect(abans).toBeGreaterThan(1);
 });
 test('un comptador que no es confirma deixa la sessió sense reintents',async()=>{
  const natiu=natiuFals();natiu.connector.downloadBundle.mockImplementation(async()=>{throw new Error('disc temporalment ple');});
  const m=magatzemFals();m.lloc.confirma=async()=>{if(m.mapa.has(CLAU_FALLADES_BAIXADA_OTA))throw new Error('escriptura');};
  const {ota}=llança({natiu,magatzem:m,fetchImpl:xarxa({manifest:manifest()})});await ota.arrencada;
  expect(await ota.comprova()).toMatchObject({estat:ESTATS_OTA.ERROR,motiu:MOTIUS_OTA.PERSISTENCIA});
  expect(await ota.comprova()).toMatchObject({motiu:MOTIUS_OTA.PERSISTENCIA});expect(crides(natiu,'downloadBundle')).toBe(1);ota.atura();
 });
});
