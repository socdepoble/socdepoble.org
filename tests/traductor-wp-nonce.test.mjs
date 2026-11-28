import test from 'node:test';
import assert from 'node:assert/strict';
import { creaTraductor } from '../src/data/traductor.js';

test('nonce REST del mateix origen conserva la sessió; els altres serveis mantenen omit', async t => {
  const before = Object.getOwnPropertyDescriptor(globalThis, 'location');
  Object.defineProperty(globalThis, 'location', { configurable: true, value: new URL('https://host.example/app/') });
  t.after(() => {
    if (before) Object.defineProperty(globalThis, 'location', before);
    else delete globalThis.location;
  });
  for (const [url, credentials] of [
    ['https://host.example/wp-json/socdepoble/v1/traduir?_wpnonce=validnonce', 'same-origin'],
    ['https://host.example/neutral', 'omit'],
  ]) {
    const calls = [];
    const fetch = async (requestUrl, options) => {
      calls.push({ url: requestUrl, ...options });
      return { ok: true, status: 200, json: async () => ({ traduccions: ['Hola'], origen: 'CA', desti: 'ES' }) };
    };
    const result = await creaTraductor({ url, fetch }).tradueix(['Bon dia'], 'ES');
    assert.deepEqual(result.traduccions, ['Hola']);
    assert.equal(calls[0].credentials, credentials);
    assert.equal(calls[0].url, url);
  }
  assert.equal(creaTraductor({ url: 'https://evil.example/?_wpnonce=validnonce', fetch: async () => assert.fail('cross-origin fetch') }).disponible, false);
});
