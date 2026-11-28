import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { PROPIS_DEL_LLOC } from '../vite.standalone.config.js';
import { creaInventariEstatic } from '../tooling/instalador/inventari-estatic.mjs';
import { transformaMetaCspHtml } from '../tooling/vite/csp-produccio-html.mjs';

const ARREL = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const llegix = (rel) => fs.readFileSync(path.join(ARREL, rel), 'utf8');

function parseHeadersFile(raw) {
  const blocs = new Map();
  let actual = null;
  for (const line of String(raw).split(/\r?\n/)) {
    if (!line.trim() || line.trim().startsWith('#')) continue;
    if (!/^\s/.test(line)) {
      actual = line.trim();
      blocs.set(actual, {});
    } else if (actual) {
      const m = /^\s+([^:]+):\s*(.+)$/.exec(line);
      if (m) blocs.get(actual)[m[1].trim()] = m[2].trim();
    }
  }
  return blocs;
}

test('T1 (IDEA-435) · RFC 9116 /.well-known/security.txt (vigència < 365d) i /SECURITY.md publicats i honestos', () => {
  const secTxt = llegix('public/.well-known/security.txt');
  const secMd = llegix('public/SECURITY.md');

  assert.match(secTxt, /^Contact:\s+mailto:socdepoble@socdepoble\.org$/m);
  const exp = /^Expires:\s+(\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}Z)$/m.exec(secTxt);
  assert.ok(exp, 'security.txt ha de declarar Expires ISO-8601 UTC');
  const expMs = Date.parse(exp[1]);
  const nowMs = Date.now();
  assert.ok(Number.isFinite(expMs) && expMs > nowMs, 'Expires ha d’estar en el futur');
  assert.ok(expMs - nowMs <= 365 * 24 * 60 * 60 * 1000, 'RFC 9116 recomana Expires a menys d’1 any vista');
  assert.match(secTxt, /^Canonical:\s+https:\/\/socdepoble\.org\/\.well-known\/security\.txt$/m);
  assert.match(secTxt, /^Policy:\s+https:\/\/socdepoble\.org\/SECURITY\.md$/m);
  assert.match(secTxt, /^Preferred-Languages:\s*ca,\s*es,\s*en,\s*eu,\s*gl$/m);

  assert.match(secMd, /socdepoble@socdepoble\.org/);
  assert.match(secMd, /GNU AGPL-3\.0-or-later/);
  assert.match(secMd, /CC BY-NC-SA 4\.0/);
  assert.match(secMd, /OpenPGP/);
  assert.doesNotMatch(secMd, /\blocalhost\b|127\.0\.0\.1|service_role/i);
});

test('T1 (IDEA-435) · Paritat total CSP i seguretat (Firebase, Vercel, _headers, HTML de build i Flake Nix)', () => {
  const fb = JSON.parse(llegix('firebase.json'));
  const vc = JSON.parse(llegix('vercel.json'));
  const headersMap = parseHeadersFile(llegix('public/_headers'));
  const flake = llegix('flake.nix');

  assert.ok(fb.hosting.ignore.includes('!.well-known'), 'firebase ignore ha d’admetre .well-known');
  for (const ruta of ['/.well-known/security.txt', '/SECURITY.md']) {
    const fh = fb.hosting.headers.find((r) => r.source === ruta);
    const vh = vc.headers.find((r) => r.source === ruta);
    const hh = headersMap.get(ruta);
    assert.ok(fh && vh && hh, `Falta bloc de capçaleres per a ${ruta}`);
    assert.ok(fh.headers.some((h) => h.key === 'Content-Type' && h.value.includes('charset=utf-8')));
    assert.ok(vh.headers.some((h) => h.key === 'Content-Type' && h.value.includes('charset=utf-8')));
    assert.match(hh['Content-Type'] ?? '', /charset=utf-8/);
    assert.ok(fh.headers.some((h) => h.key === 'Access-Control-Allow-Origin' && h.value === '*'));
    assert.ok(vh.headers.some((h) => h.key === 'Access-Control-Allow-Origin' && h.value === '*'));
    assert.equal(hh['Access-Control-Allow-Origin'], '*');
  }

  const fbGlobal = Object.fromEntries(fb.hosting.headers.find((r) => r.source === '**').headers.map((h) => [h.key, h.value]));
  const vcGlobal = Object.fromEntries(vc.headers.find((r) => r.source === '/(.*)').headers.map((h) => [h.key, h.value]));
  const hhGlobal = headersMap.get('/*') ?? {};
  assert.deepEqual(fbGlobal, vcGlobal, 'Capçaleres globals idèntiques a Firebase i Vercel');
  assert.deepEqual(hhGlobal, fbGlobal, 'public/_headers /* replica exactament les capçaleres globals de Firebase');
  assert.doesNotMatch(fbGlobal['Content-Security-Policy'], /localhost|127\.0\.0\.1|http:\/\/|ws:\/\//i);

  /* En build de producció, transformaMetaCspHtml neteja localhost i sdp-media: de l'index.html emés */
  const htmlProd = transformaMetaCspHtml(llegix('index.html'), fbGlobal['Content-Security-Policy']);
  const metaProd = /<meta http-equiv="Content-Security-Policy" content="([^"]*)">/.exec(htmlProd)?.[1] ?? '';
  assert.ok(metaProd.length > 0);
  assert.doesNotMatch(metaProd, /localhost|127\.0\.0\.1|ws:|http:|sdp-media:|frame-ancestors/i);

  /* WebFinger a Vercel: sintaxi estrictament compatible amb path-to-regexp v6 (@vercel/routing-utils),
     404 amb CORS sense MIME JRD fals, i reescriptures LRDD actives davant de la regla SPA */
  for (const r of [...vc.headers, ...vc.rewrites]) {
    let depth = 0;
    const src = r.source;
    for (let i = 0; i < src.length; i++) {
      if (src[i] === '\\') { i++; continue; }
      if (src[i] === '(') {
        depth++;
        if (depth === 1) {
          assert.notEqual(src[i + 1], '?', `vercel.json path-to-regexp prohibix '(?' al nivell superior: ${src}`);
        }
      } else if (src[i] === ')') {
        depth--;
      } else if ((src[i] === '[' || src[i] === ']') && depth === 0) {
        assert.fail(`vercel.json path-to-regexp escapa '[' fora de (...) com a literal: ${src}`);
      }
    }
    assert.equal(depth, 0, `Parèntesis desbalancejats a vercel.json: ${src}`);
  }
  const vcWfCors = vc.headers.find((r) => r.source === '/.well-known/webfinger((?:/.*)?)');
  const vcWfJrd = vc.headers.find((r) => r.source.startsWith('/.well-known/webfinger/((?:'));
  assert.ok(vcWfCors && vcWfJrd, 'vercel.json separa CORS de WebFinger i MIME JRD només en recursos vàlids');
  assert.equal(new RegExp(`^${vcWfJrd.source}$`).test('/.well-known/webfinger/inexistent'), false);
  assert.equal(new RegExp(`^${vcWfJrd.source}$`).test('/.well-known/webfinger/socdepoble.json'), true);
  assert.equal(new RegExp(`^${vcWfJrd.source}$`).test('/.well-known/webfinger/acct:socdepoble@socdepoble.org'), true);
  assert.deepEqual(vc.rewrites.slice(0, -1).map((r) => r.destination), [
    '/.well-known/webfinger/socdepoble.json',
    '/.well-known/webfinger/la-torre-de-les-macanes.json',
  ]);
  assert.equal(vc.rewrites.at(-1).destination, '/index.html');

  /* Nix flake: inclou ./.agents/skills per a llms:build i servix security.txt + SECURITY.md amb les capçaleres de Firebase */
  assert.match(flake, /^\s*\.\/\.agents\/skills\s*$/m, 'flake.nix ha d’incloure ./.agents/skills a font');
  assert.ok(flake.includes('capcaleresDe "/.well-known/security.txt"'));
  assert.ok(flake.includes('"= /SECURITY.md"'));

  assert.ok(PROPIS_DEL_LLOC.arrel.includes('SECURITY.md'), 'SECURITY.md queda fora del dist WP');
  assert.equal(PROPIS_DEL_LLOC.prefixOcult, '.');
});

test('T1 (IDEA-435) · inventari-estatic admet .well-known/security.txt, SECURITY.md, assetlinks.json i apple-app-site-association', (t) => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'sdp-t1-inv-'));
  t.after(() => fs.rmSync(dir, { recursive: true, force: true }));
  const dist = path.join(dir, 'dist');
  const mostra = {
    'index.html': '<!doctype html><title>Sóc de Poble</title>',
    'SECURITY.md': llegix('public/SECURITY.md'),
    'llms.txt': llegix('public/llms.txt'),
    'llms-full.txt': '# Corpus',
    'ssr-body.css': '[data-sdp-ssr-body]{}',
    'manifest.webmanifest': '{"name":"Sóc de Poble","start_url":"/"}',
    '.well-known/ard.json': llegix('public/.well-known/ard.json'),
    '.well-known/security.txt': llegix('public/.well-known/security.txt'),
    '.well-known/assetlinks.json': '[]',
    '.well-known/apple-app-site-association': '{"applinks":{"details":[]}}',
    '.well-known/host-meta': '<XRD/>',
    '.well-known/nodeinfo': '{"links":[]}',
    '.well-known/webfinger/socdepoble.json': '{"subject":"acct:socdepoble@socdepoble.org"}',
    'nodeinfo/2.1.json': '{"version":"2.1"}',
    'opendata/manifest.json': '{"schema":"public"}',
    'opendata/municipi.jsonld': '{"@id":"https://socdepoble.org/"}',
    'ap/actors/socdepoble.json': '{"id":"https://socdepoble.org/ap/actors/socdepoble.json"}',
    'assets/app-01.js': 'console.log("ok")',
  };
  for (const [rel, body] of Object.entries(mostra)) {
    const abs = path.join(dist, rel);
    fs.mkdirSync(path.dirname(abs), { recursive: true });
    fs.writeFileSync(abs, body, 'utf8');
  }
  const inv = creaInventariEstatic(dist);
  const camins = inv.fitxers.map((f) => f.cami);
  for (const esperat of ['.well-known/security.txt', '.well-known/assetlinks.json', '.well-known/apple-app-site-association', 'SECURITY.md']) {
    assert.ok(camins.includes(esperat), esperat);
  }
});

test('T1 (IDEA-435) · llms.txt enllaça security.txt i SECURITY.md sense exposar correus crus i WebFinger conserva LRDD', () => {
  const llms = llegix('public/llms.txt');
  assert.ok(llms.includes('https://socdepoble.org/.well-known/security.txt'));
  assert.ok(llms.includes('https://socdepoble.org/SECURITY.md'));
  assert.doesNotMatch(llms, /mailto:|@[a-z0-9.-]+\.[a-z]{2,}/i);
  assert.equal(fs.existsSync(path.join(ARREL, 'public/.well-known/webfinger')), false, 'Firebase necessita 404 amb CORS a /.well-known/webfinger per activar host-meta LRDD');
});
