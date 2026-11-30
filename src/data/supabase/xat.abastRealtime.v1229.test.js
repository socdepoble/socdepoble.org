import { RealtimeClient } from '@supabase/realtime-js';
import { afterEach, beforeEach, expect, test, vi } from 'vitest';
const m = vi.hoisted(() => ({ client: null, getClient: vi.fn() }));
vi.mock('./config.js', () => ({ getClient: m.getClient }));
vi.mock('./runtime.js', () => ({
  getResolvedConfig: config => ({ ...config, runtimeDataMode: 'remote' }),
  generateUUID: () => 'uuid-sintetic'
}));
vi.mock('./utils.js', () => ({ handleError: error => error }));
import { desaSessio, esborraSessio, usuariDeSessio } from '../identitat.js';
import { subscribeToXat, unsubscribeFromXat } from './xat.js';

const REMOT = { tenantId: '00000000-0000-4000-8000-000000000001' };
const A = '11111111-1111-4111-8111-111111111111';
const B = '22222222-2222-4222-8222-222222222222';
const entra = (id = A, options) => {
  expect(desaSessio({ access_token: `token-sintetic-${id}`, user: { id } }, options)).toBe(true);
  expect(usuariDeSessio()?.id).toBe(id);
};
const diferit = () => { let resolve; const promise = new Promise(r => { resolve = r; }); return { promise, resolve }; };
let handles;
beforeEach(() => {
  vi.clearAllMocks(); handles = [];
  const channel = { on: vi.fn().mockReturnThis(), subscribe: vi.fn().mockReturnThis() };
  m.client = { channel: vi.fn(() => channel), removeChannel: vi.fn().mockResolvedValue('ok') };
  m.getClient.mockResolvedValue(m.client);
  entra();
});
afterEach(async () => {
  for (const handle of handles) await unsubscribeFromXat(handle);
  esborraSessio({ abast: 'tot' });
  localStorage.clear(); sessionStorage.clear();
});
const alta = async callback => {
  const result = await subscribeToXat('fil', callback, REMOT);
  if (result.subscription) handles.push(result.subscription);
  return result;
};
const avisa = seq => m.client.channel.mock.results[0].value.on.mock.calls[0][2]({ payload: { seq } });

test('una alta d’A pendent de getClient no es publica en entrar B', async () => {
  const pendent = diferit(); m.getClient.mockReturnValueOnce(pendent.promise);
  const callback = vi.fn(); const result = alta(callback);
  await vi.waitFor(() => expect(m.getClient).toHaveBeenCalledOnce());
  entra(B); pendent.resolve(m.client);
  expect(await result).toMatchObject({ subscription: null, error: { code: 'AbortError' } });
  expect(m.client.channel).not.toHaveBeenCalled();
  expect(callback).not.toHaveBeenCalled();
});

test('un broadcast antic no ix a la interfície de B abans de la baixa física', async () => {
  const callback = vi.fn(); await alta(callback);
  avisa(1); expect(callback).toHaveBeenCalledOnce();
  entra(B); avisa(2);
  expect(callback).toHaveBeenCalledOnce();
});

test('eixir i reentrar com A invalida també el callback antic', async () => {
  const callback = vi.fn(); await alta(callback);
  esborraSessio({ abast: 'tot' }); entra(A); avisa(3);
  expect(callback).not.toHaveBeenCalled();
});

test('renovar A conserva els avisos del canal de la mateixa entrada', async () => {
  const callback = vi.fn(); await alta(callback);
  entra(A, { renovacio: true }); avisa(4);
  expect(callback).toHaveBeenCalledWith(null, { tipus: 'nous', filId: 'fil', seq: 4 });
});


test('una alta que espera una baixa compartida no reobri després de canviar l’entrada', async () => {
  const primer = await alta(vi.fn());
  const pendent = diferit(); m.client.removeChannel.mockReturnValueOnce(pendent.promise);
  const baixa = unsubscribeFromXat(primer.subscription);
  await vi.waitFor(() => expect(m.client.removeChannel).toHaveBeenCalledOnce());
  const callback = vi.fn(); const segona = alta(callback);
  await vi.waitFor(() => expect(m.getClient).toHaveBeenCalledTimes(2));
  entra(B); pendent.resolve('ok'); await baixa;
  expect(await segona).toMatchObject({ subscription: null, error: { code: 'AbortError' } });
  expect(m.client.channel).toHaveBeenCalledOnce();
  expect(callback).not.toHaveBeenCalled();
});

test('una reentrada A també invalida l’alta que espera getClient', async () => {
  const pendent = diferit(); m.getClient.mockReturnValueOnce(pendent.promise);
  const callback = vi.fn(); const resultat = alta(callback);
  await vi.waitFor(() => expect(m.getClient).toHaveBeenCalledOnce());
  esborraSessio({ abast: 'tot' }); entra(); pendent.resolve(m.client);
  expect(await resultat).toMatchObject({ subscription: null, error: { code: 'AbortError' } });
  expect(m.client.channel).not.toHaveBeenCalled(); expect(callback).not.toHaveBeenCalled();
});

test('SDK instal·lat: callback vell silenciós durant removeAllChannels pendent, zero transport', async () => {
  const transport = vi.fn(function Prohibit() { throw new Error('WebSocket prohibit'); });
  const fetchProhibit = vi.fn(() => { throw new Error('HTTP prohibit'); });
  const realtime = new RealtimeClient('ws://realtime-prova.invalid/socket', {
    transport, fetch: fetchProhibit, params: { apikey: 'sintetica' }
  });
  m.client = {
    channel: vi.fn((...args) => {
      const canal = realtime.channel(...args);
      canal.subscribe = () => canal; // Join inert: cap socket ni temporitzador.
      return canal;
    }),
    removeChannel: vi.fn(canal => realtime.removeChannel(canal))
  };
  m.getClient.mockResolvedValue(m.client);
  const callback = vi.fn(); await alta(callback);
  const canal = realtime.getChannels()[0];
  const emet = seq => canal.channelAdapter.getChannel().trigger('broadcast', { event: 'nous', payload: { seq } });
  const pendent = diferit();
  const baixaFisica = pendent.promise.then(() => realtime.removeAllChannels());
  try {
    emet(1); expect(callback).toHaveBeenCalledOnce();
    entra(B); emet(2);
    expect(realtime.getChannels()).toContain(canal);
    expect(callback).toHaveBeenCalledOnce();
  } finally {
    pendent.resolve(); await baixaFisica;
  }
  expect(transport).not.toHaveBeenCalled(); expect(fetchProhibit).not.toHaveBeenCalled();
});
