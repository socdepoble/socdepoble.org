import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { ORIGEN_NODE_ZERO_DEFECTE, normalitzaOrigenNode0 } from '../src/data/node0Client.js';
import traductorIaia, { APERTIUM, RUTA_TRADUCTOR } from '../tooling/vite/traductor-iaia.mjs';

const read = file => fs.readFileSync(new URL('../' + file, import.meta.url), 'utf8');
const parse = policy => Object.fromEntries(policy.split(';').map(x => x.trim().split(/\s+/)).filter(x => x[0]).map(([name, ...sources]) => [name, sources]));
const firebase = JSON.parse(read('firebase.json')).hosting.headers.find(x => x.source === '**').headers.find(x => x.key === 'Content-Security-Policy').value;
const vercel = JSON.parse(read('vercel.json')).headers.find(x => x.source === '/(.*)').headers.find(x => x.key === 'Content-Security-Policy').value;

test('C27-6 · producció: CSP exacta sense HTTP/WS local i amb els serveis HTTPS/WSS existents', () => {
  const d = parse(firebase);
  assert.equal(firebase, vercel, 'mateixa política a les dues plataformes');
  assert.deepEqual(d['connect-src'], ["'self'", 'data:', 'https:', 'wss:']);
  assert.deepEqual(d['frame-ancestors'], ["'self'", 'https://*.socdepoble.org', 'https://socdepoble.org', 'https://*.sollutia.cat', 'https://sollutia.cat', 'https://*.sollutia.com']);
  assert.doesNotMatch(firebase, /(?:https?|wss?):\/\/(?:localhost|127\.0\.0\.1|\[::1\])/i);
  // El selector de fonts d'esta prova només implementa els esquemes que usem:
  // no es presenta com un navegador ni com un parser CSP general.
  const schemeAllowed = url => d['connect-src'].includes(new URL(url).protocol);
  for (const url of ['https://project.supabase.co/rest/v1/', 'wss://project.supabase.co/realtime/v1/', ORIGEN_NODE_ZERO_DEFECTE + '/api/v1/node0/status', ...APERTIUM, 'https://upload.wikimedia.org/']) assert.equal(schemeAllowed(url), true, url);
  for (const url of ['http://localhost:3340/', 'ws://localhost:3340/', 'http://127.0.0.1:8080/', 'ws://[::1]:3340/']) assert.equal(schemeAllowed(url), false, url);
  assert.deepEqual(d, {
    'default-src': ["'self'", 'data:', 'blob:'], 'style-src': ["'self'", "'unsafe-inline'", 'https:'],
    'script-src': ["'self'"], 'worker-src': ["'self'", 'blob:'], 'connect-src': ["'self'", 'data:', 'https:', 'wss:'],
    'img-src': ["'self'", 'data:', 'blob:', 'https:'], 'media-src': ["'self'", 'data:', 'blob:', 'https:'],
    'font-src': ["'self'", 'https:', 'data:'], 'frame-src': ["'self'", 'https:'], 'object-src': ["'none'"],
    'base-uri': ["'self'"], 'frame-ancestors': ["'self'", 'https://*.socdepoble.org', 'https://socdepoble.org', 'https://*.sollutia.cat', 'https://sollutia.cat', 'https://*.sollutia.com']
  }, 'cap altra directiva ampliada');
});

test('C27-6 · Vite local conserva HMR i incrustació local; cap política de producció es copia al dev', () => {
  const policies = [...read('vite.config.js').matchAll(/['"`]Content-Security-Policy['"`]\s*:\s*(['"`])([\s\S]*?)\1/g)].map(x => parse(x[2]));
  assert.equal(policies.length, 1);
  assert.deepEqual(Object.keys(policies[0]), ['frame-ancestors']);
  assert.ok(policies[0]['frame-ancestors'].includes('http://localhost:*'));
  assert.equal(policies[0]['connect-src'], undefined);
  assert.match(read('vite.config.js'), /port:\s*3340/);
  assert.equal(RUTA_TRADUCTOR, '/__iaia/traduir');
  assert.match(read('src/main.jsx'), /const traductorUrl = import\.meta\.env\.VITE_TRADUCTOR_URL \|\| import\.meta\.env\.SDP_TRADUCTOR_DEV/);
  const plugin = traductorIaia({ env: {} });
  assert.equal(plugin.apply, 'serve');
  // No es llig cap entorn privat: configuració sintètica explícita.
  const configured = plugin.config({}, { command: 'serve', isPreview: false });
  assert.equal(JSON.parse(configured.define['import.meta.env.SDP_TRADUCTOR_DEV']), RUTA_TRADUCTOR);
  assert.equal(normalitzaOrigenNode0('http://localhost:4340'), 'http://localhost:4340');
  assert.match(read('src/data/node0/arrencadaNodeZero.js'), /supabaseUrl:\s*`\$\{url.origin\}\/api\/v1\/node0`/);
  assert.match(read('tooling/node0/Caddy.node0.fragment'), /reverse_proxy 127\.0\.0\.1:4340/);
  assert.match(read('tooling/node0/activa-porta-caddy-node0.mjs'), /http:\/\/127\.0\.0\.1:4341/);
  // localhost:4340 directe des d'HTTPS public queda bloquejat expressament.
  // Node0 públic és HTTPS/same-origin; el salt HTTP 4341→4340 del proxy és
  // servidor-servidor i no el governa la CSP del navegador.
});
