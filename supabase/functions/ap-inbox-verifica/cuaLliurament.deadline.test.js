// @vitest-environment node
/* Termini de lliurament real amb rellotge virtual i WebCrypto injectable.
   Cap socket, DNS extern ni dependència de la càrrega de CPU. */
import { afterEach, expect, test, vi } from 'vitest';
import { setImmediate as tornDeNode } from 'node:timers/promises';
import { finsAlTopall, lliura } from './cuaLliurament.js';

const ORIGEN = 'https://socdepoble.org';
const SLUG = 'la-torre-de-les-macanes';
const ARA = Date.UTC(2026, 10, 2, 1, 0, 0);
const fila = {
  id: 1, slug: SLUG, inbox: 'https://mastodon.example/users/anna/inbox',
  cos: { id: `${ORIGEN}/ap/actors/${SLUG}.json#accepts/1`, type: 'Accept' }
};
const claus = new Map([[SLUG, { algorithm: { name: 'RSASSA-PKCS1-v1_5' } }]]);
const publica = async (host, tipus) => tipus === 'A' ? ['93.184.216.34'] : [];
const immediata = () => ({ digest: async () => new ArrayBuffer(32), sign: async () => new ArrayBuffer(256) });
const base = (subtle = immediata()) => ({ fila, claus, origen: ORIGEN, resolDns: publica, ara: () => ARA, subtle, topallMs: 30 });
const ajornada = () => {
  let resol, rebutja;
  const promesa = new Promise((a, b) => { resol = a; rebutja = b; });
  return { promesa, resol, rebutja };
};
const senseRebuigsNoGestionats = async (prova) => {
  const errors = [];
  const anota = (error) => errors.push(error);
  process.on('unhandledRejection', anota);
  try {
    await prova();
    // Un torn natiu permet observar també un rebuig tardà després de l'abort.
    await tornDeNode();
    expect(errors).toEqual([]);
  } finally { process.off('unhandledRejection', anota); }
};

afterEach(() => { vi.useRealTimers(); vi.restoreAllMocks(); });

test('finsAlTopall amb senyal ja avortat consumix un rebuig tardà sense unhandledRejection', async () => {
  await senseRebuigsNoGestionats(async () => {
    const control = new AbortController();
    control.abort();
    const tarda = ajornada();
    await expect(finsAlTopall(tarda.promesa, control.signal)).rejects.toMatchObject({ codi: 'temps' });
    tarda.rebutja(new Error('rebuig tardà amb senyal ja avortat'));
  });
});

test('finsAlTopall amb abort pendent consumix el rebuig posterior sense unhandledRejection', async () => {
  await senseRebuigsNoGestionats(async () => {
    const control = new AbortController();
    const tarda = ajornada();
    const resultat = finsAlTopall(tarda.promesa, control.signal);
    const comprova = expect(resultat).rejects.toMatchObject({ codi: 'temps' });
    control.abort();
    await comprova;
    tarda.rebutja(new Error('rebuig després del topall'));
  });
});

test.each(['resol', 'rebutja'])('signatura WebCrypto ajornada: acaba als 30 ms abans de desbloquejar-la i després %s sense fetch', async (final) => {
  vi.useFakeTimers({ toFake: ['setTimeout', 'clearTimeout'] });
  await senseRebuigsNoGestionats(async () => {
    const tarda = ajornada();
    const sign = vi.fn(() => tarda.promesa);
    const fetch = vi.fn(async () => ({ status: 202 }));
    const acabat = vi.fn();
    const operacio = lliura({ ...base({ ...immediata(), sign }), fetch }).then((resultat) => { acabat(resultat); return resultat; });
    try {
      await vi.advanceTimersByTimeAsync(29);
      expect(sign).toHaveBeenCalledTimes(1);
      expect(acabat).not.toHaveBeenCalled();
      expect(fetch).not.toHaveBeenCalled();
      await vi.advanceTimersByTimeAsync(1);
      // Esta asserció precedix expressament la resolució/rebuig de WebCrypto.
      expect(acabat).toHaveBeenCalledExactlyOnceWith({ error: 'temps' });
      expect(fetch).not.toHaveBeenCalled();
      expect(vi.getTimerCount()).toBe(0);
    } finally {
      if (final === 'resol') tarda.resol(new ArrayBuffer(256));
      else tarda.rebutja(new Error('signatura tardana'));
      await operacio;
    }
    expect(fetch).not.toHaveBeenCalled();
  });
});

test.each(['dns', 'fetch'])('%s pendent: continua als 29 ms i acaba exactament als 30 ms amb el senyal avortat', async (etapa) => {
  vi.useFakeTimers({ toFake: ['setTimeout', 'clearTimeout'] });
  await senseRebuigsNoGestionats(async () => {
    const tarda = ajornada();
    const senyals = [];
    const fetch = vi.fn((url, init) => { senyals.push(init.signal); return tarda.promesa; });
    const resolDns = etapa === 'dns' ? vi.fn((host, tipus, { signal }) => { senyals.push(signal); return tarda.promesa; }) : publica;
    const acabat = vi.fn();
    const operacio = lliura({ ...base(), fetch, resolDns }).then((resultat) => { acabat(resultat); return resultat; });
    try {
      await vi.advanceTimersByTimeAsync(29);
      expect(acabat).not.toHaveBeenCalled();
      expect(fetch).toHaveBeenCalledTimes(etapa === 'fetch' ? 1 : 0);
      expect(senyals).toHaveLength(etapa === 'fetch' ? 1 : 2);
      expect(senyals.every((senyal) => !senyal.aborted)).toBe(true);
      await vi.advanceTimersByTimeAsync(1);
      expect(acabat).toHaveBeenCalledExactlyOnceWith({ error: 'temps' });
      expect(senyals.every((senyal) => senyal.aborted)).toBe(true);
      expect(vi.getTimerCount()).toBe(0);
    } finally {
      tarda.rebutja(new Error(`${etapa} tardà`));
      await operacio;
    }
  });
});

test('error de xarxa abans del termini: xarxa amb 30 ms virtuals, sense esperar CPU ni deixar temporitzadors', async () => {
  vi.useFakeTimers({ toFake: ['setTimeout', 'clearTimeout'] });
  const fetch = vi.fn(async () => { throw new TypeError('fetch failed'); });
  expect(await lliura({ ...base(), fetch })).toEqual({ error: 'xarxa' });
  expect(fetch).toHaveBeenCalledTimes(1);
  expect(vi.getTimerCount()).toBe(0);
});
