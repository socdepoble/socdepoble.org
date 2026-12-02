import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { auditaBfcacheAntiUnload, auditaCodiAntiUnload } from '../tooling/gates/bfcache-anti-unload.mjs';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const REPO_ROOT = path.resolve(__dirname, '..');

test('P-AUT-05 · rebutja addEventListener(unload) i onunload', () => {
  const a = auditaCodiAntiUnload("window.addEventListener('unload', () => {});", 'src/exemple.js');
  assert.equal(a.length, 1);
  assert.equal(a[0].codi, 'BFCACHE_UNLOAD_PROHIBIT');

  const b = auditaCodiAntiUnload('window.onunload = () => {};', 'src/exemple.js');
  assert.equal(b.length, 1);
  assert.equal(b[0].codi, 'BFCACHE_ONUNLOAD_PROHIBIT');
});

test('P-AUT-05 · rebutja beforeunload fora d’exempcions i ignora comentaris o pagehide', () => {
  const proh = auditaCodiAntiUnload("window.addEventListener('beforeunload', () => {});", 'src/apps/nou.js');
  assert.equal(proh.length, 1);
  assert.equal(proh[0].codi, 'BFCACHE_BEFOREUNLOAD_NO_EXEMPT');

  const net = auditaCodiAntiUnload(
    "/* window.addEventListener('unload', fn); */\nwindow.addEventListener('pagehide', () => {});",
    'src/apps/nou.js'
  );
  assert.equal(net.length, 0);
});

test('P-AUT-05 · conserva l’exempció d’avís de treball local sense guardar a useGestorArxiusLocals.js', () => {
  const ok = auditaCodiAntiUnload(
    "window.addEventListener('beforeunload', avisaSiPendents);",
    'src/sections/multimedia/useGestorArxiusLocals.js'
  );
  assert.equal(ok.length, 0);
});

test('P-AUT-05 · una fixture completa amb lazyRoute.js en pagehide passa la porta', () => {
  const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'sdp-bfcache-'));
  try {
    fs.mkdirSync(path.join(tmp, 'src/apps/plataforma'), { recursive: true });
    fs.writeFileSync(
      path.join(tmp, 'src/apps/plataforma/lazyRoute.js'),
      "window.addEventListener('pagehide', () => {});\n"
    );
    const res = auditaBfcacheAntiUnload(tmp);
    assert.equal(res.ok, true);
    assert.equal(res.fitxersAuditats, 1);
  } finally {
    fs.rmSync(tmp, { recursive: true, force: true });
  }
});

test('P-AUT-05 · el repositori del sandbox KIT_G6 passa la porta anti-unload amb 0 infraccions', () => {
  const res = auditaBfcacheAntiUnload(REPO_ROOT);
  assert.equal(res.ok, true, JSON.stringify(res.infraccions));
  assert.ok(res.fitxersAuditats > 50);
  assert.ok(res.exempcionsActives.includes('src/sections/multimedia/useGestorArxiusLocals.js'));
});
