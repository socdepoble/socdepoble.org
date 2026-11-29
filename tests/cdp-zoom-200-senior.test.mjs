import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import http from 'node:http';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import {
  CdpSessionClient,
  PERFILS_ZOOM200,
  RUTES_CRITIQUES_ZOOM200,
  executaAuditoriaZoom200,
  iniciaServidorEstaticSpa,
  trobaBinariChrome,
} from '../tooling/gates/cdp-zoom-200-senior.mjs';
import { casaPatroDeRuta, rutesDeLApp } from '../tooling/gates/consola-zero-nucli.mjs';

const ARREL = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');

test('P-AUT-08 config: les 9 rutes crítiques existixen de veres a App.jsx (cap ruta fantasma) i els perfils complixen DOL-31', () => {
  const appSource = fs.readFileSync(path.join(ARREL, 'src/app/App.jsx'), 'utf8');
  const { patrons } = rutesDeLApp(appSource);
  const patronsReals = patrons.filter((p) => p !== '/*');

  assert.equal(RUTES_CRITIQUES_ZOOM200.length, 11);
  assert.ok(!RUTES_CRITIQUES_ZOOM200.includes('/el-meu-poble'), '/el-meu-poble no existix al router');
  for (const ruta of ['/', '/pobles', '/xat', '/mercat', '/versions', '/mur', '/control', '/legal', '/projecte', '/disseny', '/page/banc-de-llavors']) {
    assert.ok(RUTES_CRITIQUES_ZOOM200.includes(ruta), `Falta ruta crítica ${ruta}`);
    assert.ok(
      patronsReals.some((p) => casaPatroDeRuta(p, ruta)),
      `La ruta crítica ${ruta} no casa amb cap <Route> explícit d’App.jsx`
    );
  }

  const ids = PERFILS_ZOOM200.map((p) => p.id);
  assert.deepEqual(ids, [
    'desktop_200pct_reflow_senior',
    'desktop_1280_root32px_senior',
    'mobile_390_senior_bancal_fosc',
    'wcag_1410_320px_reflow_senior',
  ]);
  const perfil320 = PERFILS_ZOOM200.find((p) => p.id === 'wcag_1410_320px_reflow_senior');
  assert.equal(perfil320?.width, 320);
  assert.equal(perfil320?.senior, true);
  assert.equal(perfil320?.bancal, true);
  for (const p of PERFILS_ZOOM200) {
    if (p.senior) {
      assert.equal(p.bancal, true, `${p.id}: DOL-31 exigix bancal=true quan senior=true`);
    }
  }
});

test('Servidor estàtic SPA i CdpSessionClient: 404 real per a /assets absent, rebuig de traversal i timeouts/close deterministes (sense Chrome)', async (t) => {
  const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'sdp-zoom-srv-'));
  t.after(() => fs.rmSync(tmp, { recursive: true, force: true }));
  fs.writeFileSync(path.join(tmp, 'index.html'), '<!doctype html><title>Prova</title><body>Hola</body>');

  const srv = await iniciaServidorEstaticSpa(tmp);
  t.after(() => srv.tanca());

  const resSpa = await fetch(`${srv.origin}/pobles`);
  assert.equal(resSpa.status, 200);
  assert.match(await resSpa.text(), /Hola/);

  const resAsset404 = await fetch(`${srv.origin}/assets/inexistent-12345678.js`);
  assert.equal(resAsset404.status, 404, 'Un recurs /assets absent mai no ha de retornar index.html amb 200');

  const statusRaw = (rawPath) =>
    new Promise((resolve, reject) => {
      const req = http.get({ hostname: '127.0.0.1', port: srv.port, path: rawPath }, (res) => {
        res.resume();
        res.on('end', () => resolve(res.statusCode));
      });
      req.on('error', reject);
    });

  assert.equal(await statusRaw('/../package.json'), 400);
  assert.equal(await statusRaw('/%2e%2e/package.json'), 400);

  /* Mock de WebSocket per verificar rebuig en close i timeout en send() */
  class MockWs extends EventTarget {
    constructor() {
      super();
      this.readyState = 0;
      queueMicrotask(() => {
        this.readyState = 1;
        this.dispatchEvent(new Event('open'));
      });
    }
    send() {
      /* no respon a propòsit per provar timeout i close */
    }
    close() {
      this.readyState = 3;
      this.dispatchEvent(new Event('close'));
    }
  }

  const clientTimeout = new CdpSessionClient('ws://127.0.0.1:1/devtools/page/1', { WebSocketImpl: MockWs });
  await clientTimeout.connect(1000);
  await assert.rejects(() => clientTimeout.send('Runtime.evaluate', {}, 40), /Timeout \(40 ms\)/);

  const clientClose = new CdpSessionClient('ws://127.0.0.1:1/devtools/page/2', { WebSocketImpl: MockWs });
  await clientClose.connect(1000);
  const pendent = clientClose.send('Page.navigate', {}, 5000);
  clientClose.ws.close();
  await assert.rejects(() => pendent, /tancat inesperadament/);
});

test('Craft Anything 200 % zoom amb Chrome real: aprova vista neta i caça overflow (inclòs contenidor hidden), control retallat, 404 i solapament fix/mateix pla', async (t) => {
  if (!trobaBinariChrome()) {
    t.skip('Chrome no disponible en este entorn');
    return;
  }
  const tmpOk = fs.mkdtempSync(path.join(os.tmpdir(), 'sdp-zoom-ok-'));
  const tmpBad = fs.mkdtempSync(path.join(os.tmpdir(), 'sdp-zoom-bad-'));
  t.after(() => {
    fs.rmSync(tmpOk, { recursive: true, force: true });
    fs.rmSync(tmpBad, { recursive: true, force: true });
  });

  fs.writeFileSync(
    path.join(tmpOk, 'index.html'),
    `<!doctype html><html><head><meta name="viewport" content="width=device-width,initial-scale=1">
     <style>body{margin:0;padding:72px 16px 16px;display:flex;flex-wrap:wrap;gap:12px}
     header{position:fixed;top:0;left:0;right:0;height:56px;background:#111;color:#fff;display:flex;align-items:center;padding:0 12px}
     button{min-height:48px;padding:8px 16px}</style></head>
     <body><header class="bar-black"><button>Menú</button></header><main><button>Acció 1</button><button>Acció 2</button></main></body></html>`
  );
  const rOk = await executaAuditoriaZoom200({ distDir: tmpOk, rutes: ['/'] });
  assert.equal(rOk.ok, true, JSON.stringify(rOk.infraccions));
  assert.equal(rOk.totalComprovacions, 4);
  assert.equal(rOk.resultats.find((r) => r.perfil === 'desktop_1280_root32px_senior').rootFontSizePx, 32);
  assert.equal(rOk.resultats.find((r) => r.perfil === 'wcag_1410_320px_reflow_senior').viewport[0], 320);

  /* Vista defectuosa: main amb overflow-x:hidden però botó desbordat, barra fixed tapant botó al capdamunt, solapament directe i 404 */
  fs.writeFileSync(
    path.join(tmpBad, 'index.html'),
    `<!doctype html><html><head><meta name="viewport" content="width=device-width,initial-scale=1">
     <style>html,body{margin:0;overflow-x:hidden}
     header{position:fixed;top:0;left:0;right:0;height:60px;z-index:10;background:#000}
     main{overflow-x:hidden;width:100%}
     .ample{width:1900px;display:block}
     .sota-header{position:relative;margin-top:4px;height:48px;width:140px}
     .b1{position:absolute;left:10px;top:90px;width:120px;height:48px}
     .b2{position:absolute;left:30px;top:95px;width:120px;height:48px}
     .fora{position:fixed;left:1800px;top:160px;width:90px;height:48px}</style></head>
     <body><header><button style="height:48px">Barra</button></header>
     <main><h1>Pàgina no trobada</h1><button class="sota-header">Tapat per barra</button><button class="ample"> Botó desbordat dins main hidden </button></main>
     <button class="b1">Botó A</button><button class="b2">Botó B</button><button class="fora">Fora</button></body></html>`
  );
  const rBad = await executaAuditoriaZoom200({ distDir: tmpBad, rutes: ['/'] });
  assert.equal(rBad.ok, false);
  const codis = new Set(rBad.infraccions.map((x) => x.codi));
  assert.ok(codis.has('ZOOM200_OVERFLOW_HORIZONTAL'), 'Ha de detectar overflow fins i tot dins main amb overflow-x:hidden');
  assert.ok(codis.has('ZOOM200_CONTROL_RETALLAT'), 'Ha de detectar control fora del viewport');
  assert.ok(codis.has('ZOOM200_SOLAPAMENT_INTERACTIU'), 'Ha de detectar solapament interactiu');
  assert.ok(codis.has('ZOOM200_RUTA_404'), 'Ha de detectar caiguda en 404');
  assert.ok(codis.has('ZOOM200_SPA_NO_MUNTADA'), 'Sense la barra negra de l’App, l’SPA no ha muntat');
});

/* v1.2.28 · IDEA-446 (P0 de producció, 261128_2039) · Una ruta que es queda en el text de lectura
   prerenderitzat (#root > main[data-sdp-ssr-body]) té text, però l'SPA no ha muntat: la porta
   ho ha de caçar encara que no hi haja cap error de consola. */
test('IDEA-446 · el text de lectura prerenderitzat sense SPA muntada és una infracció', async (t) => {
  if (!trobaBinariChrome()) {
    t.skip('Chrome no disponible en este entorn');
    return;
  }
  const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'sdp-zoom-ssr-'));
  t.after(() => fs.rmSync(tmp, { recursive: true, force: true }));
  fs.writeFileSync(
    path.join(tmp, 'index.html'),
    `<!doctype html><html><head><meta name="viewport" content="width=device-width,initial-scale=1"></head>
     <body><div id="root"><main data-sdp-ssr-body=""><article><h1>Mur</h1><p>Explora el mur públic.</p></article></main></div></body></html>`
  );
  const r = await executaAuditoriaZoom200({ distDir: tmp, rutes: ['/'] });
  assert.equal(r.ok, false);
  const fila = r.infraccions.filter((x) => x.codi === 'ZOOM200_SPA_NO_MUNTADA');
  assert.equal(fila.length, r.totalComprovacions, JSON.stringify(r.infraccions));
  assert.match(fila[0].detall, /1 cos de lectura al DOM i barra negra absent/);
});

test('WCAG 1.4.10 320 px: caça un identificador acct:socdepoble@socdepoble.org sense overflow-wrap dins main clipat i aprova amb break-word', async (t) => {
  if (!trobaBinariChrome()) {
    t.skip('Chrome no disponible en este entorn');
    return;
  }
  const tmpTrencat = fs.mkdtempSync(path.join(os.tmpdir(), 'sdp-320-bad-'));
  const tmpBo = fs.mkdtempSync(path.join(os.tmpdir(), 'sdp-320-ok-'));
  t.after(() => {
    fs.rmSync(tmpTrencat, { recursive: true, force: true });
    fs.rmSync(tmpBo, { recursive: true, force: true });
  });

  const htmlDe = (reglaCode) => `<!doctype html><html><head><meta name="viewport" content="width=device-width,initial-scale=1">
    <style>html,body{margin:0;overflow-x:hidden}
    header.bar-black{height:48px;background:#111;color:#fff;display:flex;align-items:center;padding:0 12px}
    main{overflow-x:hidden;padding:16px 28px;font-size:18px}
    code{font-family:monospace;font-size:18px;${reglaCode}}</style></head>
    <body><header class="bar-black"><span>Sóc de Poble</span></header>
    <main><section data-testid="croniques-fites-261104"><p>Identitat canònica <strong><code>acct:socdepoble@socdepoble.org</code></strong></p></section></main></body></html>`;

  fs.writeFileSync(path.join(tmpTrencat, 'index.html'), htmlDe('white-space:nowrap;'));
  const rBad = await executaAuditoriaZoom200({ distDir: tmpTrencat, rutes: ['/'] });
  const inf320 = rBad.infraccions.filter(
    (x) => x.perfil === 'wcag_1410_320px_reflow_senior' && x.codi === 'ZOOM200_OVERFLOW_HORIZONTAL'
  );
  assert.equal(inf320.length, 1, 'El perfil 320 px ha de caçar l’overflow del <code> llarg');

  fs.writeFileSync(path.join(tmpBo, 'index.html'), htmlDe('overflow-wrap:break-word;'));
  const rGood = await executaAuditoriaZoom200({ distDir: tmpBo, rutes: ['/'] });
  assert.equal(rGood.ok, true, JSON.stringify(rGood.infraccions));
});
