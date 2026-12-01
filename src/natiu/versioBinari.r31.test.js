// @vitest-environment node
/* Onada IDEA-474 (r31, Gauntlet OTA-09) · La build del binari: un sol proveïdor (config/buildDelBinari.js)
   que l'entrada nativa fixa una vegada amb LiveUpdate.getVersionCode(); sense connector, fora del natiu o
   amb una resposta estranya, VERSIO_CLIENT_NATIU. Un nucli fals fa de pont de Capacitor. */
import { afterEach, describe, expect, test, vi } from 'vitest';
import { VERSIO_CLIENT_NATIU } from '../data/contracte.js';
import { _reiniciaBuildDelBinari, buildDelBinari, esBuildValida, fixaBuildDelBinari } from '../config/buildDelBinari.js';
import { CONNECTOR_LIVE_UPDATE, connectorLiveUpdate } from './connectorLiveUpdate.js';
import { fixaBuildNatiu, llegeixBuildDelBinari } from './versioBinari.js';

afterEach(() => { _reiniciaBuildDelBinari(); vi.useRealTimers(); });

function nucli({ plataforma = 'android', disponible = true, getVersionCode = async () => ({ versionCode: '33' }) } = {}) {
  const connector = { getVersionCode: vi.fn(getVersionCode) };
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
