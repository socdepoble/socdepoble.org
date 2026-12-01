// @vitest-environment node
/* Onada IDEA-474 (r31, Gauntlet OTA-09) · La build del binari: un sol proveïdor (config/buildDelBinari.js)
   que l'entrada nativa fixa una vegada amb LiveUpdate.getVersionCode(); sense connector, fora del natiu o
   amb una resposta estranya, VERSIO_CLIENT_NATIU. Un nucli fals fa de pont de Capacitor. */
import { afterEach, describe, expect, test, vi } from 'vitest';
import { VERSIO_CLIENT_NATIU } from '../data/contracte.js';
import {
  _reiniciaBuildDelBinari, buildDelBinari, esBuildValida, esVersioValida, fixaBuildDelBinari, fixaVersioDelBinari, versioDelBinari
} from '../config/buildDelBinari.js';
import { CONNECTOR_LIVE_UPDATE, connectorLiveUpdate } from './connectorLiveUpdate.js';
import { fixaBuildNatiu, fixaNatiu, llegeixBuildDelBinari, llegeixVersioDelBinari } from './versioBinari.js';

afterEach(() => { _reiniciaBuildDelBinari(); vi.useRealTimers(); });

function nucli({
  plataforma = 'android', disponible = true, getVersionCode = async () => ({ versionCode: '33' }), getVersionName = async () => ({ versionName: '1.2.29' })
} = {}) {
  const connector = { getVersionCode: vi.fn(getVersionCode), getVersionName: vi.fn(getVersionName) };
  return {
    connector,
    Capacitor: { getPlatform: () => plataforma, isPluginAvailable: (nom) => disponible && nom === CONNECTOR_LIVE_UPDATE },
    registerPlugin: vi.fn(() => connector)
  };
}

describe('config/buildDelBinari', () => {
  test('sense fixar, la constant; fixada, la del binari, una sola vegada', () => {
    expect(buildDelBinari()).toBe(VERSIO_CLIENT_NATIU);
    expect(fixaBuildDelBinari(33)).toBe(true);
    expect(buildDelBinari()).toBe(33);
    expect(fixaBuildDelBinari(99)).toBe(false);
    expect(buildDelBinari()).toBe(33);
  });
  test('només enters de 31 bits positius', () => {
    for (const dolent of [0, -1, 1.5, '33', NaN, 2 ** 31, null]) expect(esBuildValida(dolent)).toBe(false);
    expect(fixaBuildDelBinari('33')).toBe(false);
    expect(buildDelBinari()).toBe(VERSIO_CLIENT_NATIU);
  });
});

describe('natiu/connectorLiveUpdate', () => {
  test('null a la web, sense el connector o sense pont; un sol registerPlugin per nucli', () => {
    expect(connectorLiveUpdate(nucli({ plataforma: 'web' }))).toBeNull();
    expect(connectorLiveUpdate(nucli({ disponible: false }))).toBeNull();
    expect(connectorLiveUpdate({})).toBeNull();
    expect(connectorLiveUpdate(null)).toBeNull();
    const n = nucli();
    expect(connectorLiveUpdate(n)).toBe(n.connector);
    expect(connectorLiveUpdate(n)).toBe(n.connector);
    expect(n.registerPlugin).toHaveBeenCalledTimes(1);
  });
});

describe('natiu/versioBinari', () => {
  test('llig el versionCode del binari i el fixa', async () => {
    const n = nucli({ getVersionCode: async () => ({ versionCode: ' 33 ' }) });
    expect(await llegeixBuildDelBinari({ nucli: n })).toBe(33);
    expect(await fixaBuildNatiu({ nucli: n })).toBe(true);
    expect(buildDelBinari()).toBe(33);
  });
  test('respostes estranyes, errors i un binari sense connector no fixen res', async () => {
    for (const getVersionCode of [
      async () => ({ versionCode: '33a' }), async () => ({ versionCode: 33 }), async () => ({}), async () => null,
      async () => ({ versionCode: '0' }), async () => ({ versionCode: '99999999999' }), async () => { throw new Error('pont'); },
      () => { throw new Error('síncron'); }
    ]) {
      expect(await llegeixBuildDelBinari({ nucli: nucli({ getVersionCode }) })).toBeNull();
    }
    expect(await fixaBuildNatiu({ nucli: nucli({ disponible: false }) })).toBe(false);
    expect(buildDelBinari()).toBe(VERSIO_CLIENT_NATIU);
  });
  test('un pont que no respon dins del topall torna null i no deixa cap rellotge', async () => {
    vi.useFakeTimers();
    const promesa = llegeixBuildDelBinari({ nucli: nucli({ getVersionCode: () => new Promise(() => {}) }), topallMs: 50 });
    await vi.advanceTimersByTimeAsync(60);
    await expect(promesa).resolves.toBeNull();
    expect(vi.getTimerCount()).toBe(0);
  });
});

/* Onada 261201 (build 33, OTA-A10) · La versió del binari (getVersionName: versionName d'Android,
   CFBundleShortVersionString d'iOS), amb el mateix patró i el mateix topall que la build. */
describe('natiu/versioBinari · la versió del binari', () => {
  test('X.Y.Z es llig i es fixa una sola vegada; abans, versioDelBinari és null (també en natiu)', async () => {
    expect(versioDelBinari('android')).toBeNull();
    expect(versioDelBinari('ios')).toBeNull();
    const n = nucli({ getVersionName: async () => ({ versionName: ' 1.2.29 ' }) });
    expect(await llegeixVersioDelBinari({ nucli: n })).toBe('1.2.29');
    expect(fixaVersioDelBinari('1.2.29')).toBe(true);
    expect(versioDelBinari('android')).toBe('1.2.29');
    expect(fixaVersioDelBinari('1.2.30')).toBe(false);
    expect(versioDelBinari('android')).toBe('1.2.29');
  });

  test('semver estricte: «1.2», «v1.2.29», «», zeros a l’esquerra, sufixos, números i errors donen null', async () => {
    for (const versionName of ['1.2', 'v1.2.29', '', '01.2.3', '1.2.3-beta', '1.2.3.4', '1.2.123456789', '١.٢.٣']) {
      expect(await llegeixVersioDelBinari({ nucli: nucli({ getVersionName: async () => ({ versionName }) }) }), versionName).toBeNull();
    }
    for (const getVersionName of [async () => ({ versionName: 129 }), async () => ({}), async () => null, async () => { throw new Error('pont'); }, () => { throw new Error('síncron'); }]) {
      expect(await llegeixVersioDelBinari({ nucli: nucli({ getVersionName }) })).toBeNull();
    }
    for (const dolenta of ['1.2', null, 1, '1.2.3 ']) expect(esVersioValida(dolenta)).toBe(false);
    expect(esVersioValida('0.0.0')).toBe(true);
    expect(await llegeixVersioDelBinari({ nucli: nucli({ disponible: false }) })).toBeNull();
  });

  test('un pont que no diu la versió dins del topall torna null i no deixa cap rellotge', async () => {
    vi.useFakeTimers();
    const promesa = llegeixVersioDelBinari({ nucli: nucli({ getVersionName: () => new Promise(() => {}) }), topallMs: 50 });
    await vi.advanceTimersByTimeAsync(60);
    await expect(promesa).resolves.toBeNull();
    expect(vi.getTimerCount()).toBe(0);
  });

  test('fixaNatiu fixa la build i la versió en una sola lectura; sense fixar, en natiu tot és desconegut', async () => {
    expect(buildDelBinari('android', true)).toBeNull();
    expect(buildDelBinari('ios')).toBeNull();
    expect(versioDelBinari('android')).toBeNull();
    const n = nucli();
    expect(await fixaNatiu({ nucli: n })).toEqual({ build: true, versio: true });
    expect(buildDelBinari('android', true)).toBe(33);
    expect(versioDelBinari('android')).toBe('1.2.29');
    expect(n.connector.getVersionCode).toHaveBeenCalledTimes(1);
    expect(n.connector.getVersionName).toHaveBeenCalledTimes(1);
    // Una segona lectura no canvia res del que ja és fix.
    expect(await fixaNatiu({ nucli: nucli({ getVersionCode: async () => ({ versionCode: '34' }), getVersionName: async () => ({ versionName: '1.2.30' }) }) }))
      .toEqual({ build: false, versio: false });
    expect(versioDelBinari('android')).toBe('1.2.29');
  });

  test('una versió il·legible no impedix fixar la build, ni a l’inrevés', async () => {
    expect(await fixaNatiu({ nucli: nucli({ getVersionName: async () => ({ versionName: 'dev' }) }) })).toEqual({ build: true, versio: false });
    expect(versioDelBinari('android')).toBeNull();
    _reiniciaBuildDelBinari();
    expect(await fixaNatiu({ nucli: nucli({ getVersionCode: async () => ({ versionCode: 'x' }) }) })).toEqual({ build: false, versio: true });
    expect(buildDelBinari('android')).toBeNull();
    expect(versioDelBinari('android')).toBe('1.2.29');
  });

  test('fora del natiu no hi ha reserva de versió (config/versio.js porta package.json, que Node no carrega)', () => {
    expect(versioDelBinari('web')).toBeNull();
    expect(buildDelBinari('web')).toBe(VERSIO_CLIENT_NATIU);
  });
});
