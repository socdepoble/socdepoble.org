import {test} from 'node:test';
import assert from 'node:assert/strict';
import vm from 'node:vm';
import {spawnSync} from 'node:child_process';
import {fileURLToPath} from 'node:url';
import {entryHarness} from './native-entry-harness.mjs';

/* Integració Carril 1 (onada 261201) · L'arnés avalua entrada.jsx amb vm.SourceTextModule, que només
   existix amb --experimental-vm-modules; run-node-tests no passa banderes per fitxer. Sense la bandera,
   la prova es torna a executar sencera en un procés fill que la porta (el mateix patró que
   tests/cx2-mobile.node.test.mjs), i el pare només en comprova el resultat. */
const AMB_VM = typeof vm.SourceTextModule === 'function';
if (!AMB_VM) {
  test('entrada nativa · les proves VM corren en un procés amb --experimental-vm-modules', () => {
    const env = { ...process.env };
    delete env.NODE_TEST_CONTEXT;
    const fill = spawnSync(process.execPath, ['--experimental-vm-modules', '--no-warnings', '--test', '--test-reporter=tap', fileURLToPath(import.meta.url)],
      { cwd: process.cwd(), encoding: 'utf8', timeout: 120000, env });
    assert.equal(fill.signal, null, fill.stderr);
    assert.equal(fill.status, 0, `${fill.stdout}\n${fill.stderr}`.slice(-4000));
    assert.match(fill.stdout, /# pass [1-9]/);
  });
} else {
  /* Gauntlet v1.2.30 DIETA-01 · Les dues primeres proves exigixen, a més, que l'entrada registre l'origen dels mitjans
     sota demanda al sanejador una sola vegada i ABANS de render.App (pintat del driver i pintat síncron): sense eixe
     registre, el sanejador, Avatar i fontSegura bloquegen les imatges de l'origen públic al primer pintat. */
  test('actual entry waits for dictionary/render callback even when native build already resolved',async()=>{const f=await entryHarness();f.bridge();await f.flush();assert.equal(f.snapshot().gateCalls,0);assert.equal(f.snapshot().rootCalls,0);f.paint();await f.flush();assert.equal(f.snapshot().gateCalls,1);assert.deepEqual(f.trace.filter(x=>x.startsWith('render.')),['render.App','render.Cal']);assert.ok(f.trace.indexOf('render.App')<f.trace.indexOf('gate.query.build33'));assert.deepEqual(f.trace.filter(x=>x.startsWith('media.origin.')),['media.origin.https://socdepoble.org']);assert.ok(f.trace.indexOf('media.origin.https://socdepoble.org')<f.trace.indexOf('render.App'));});
  test('actual entry renders initial App while bridge is pending, then queries using native33',async()=>{const f=await entryHarness({autoPaint:true});assert.equal(f.snapshot().rootCalls,1);assert.ok(f.trace.includes('media.origin.https://socdepoble.org'));assert.ok(f.trace.indexOf('media.origin.https://socdepoble.org')<f.trace.indexOf('render.App'));assert.equal(f.snapshot().gateCalls,0);f.bridge();await f.flush();assert.equal(f.snapshot().gateCalls,1);assert.ok(f.trace.indexOf('bridge.fixed33')<f.trace.indexOf('gate.query.build33'));});
  test('bridge rejection stays fail-open but gate receives unknown native evidence in source model',async()=>{const f=await entryHarness({autoPaint:true,bridgeReject:true});f.bridge();await f.flush();assert.equal(f.snapshot().gateCalls,1);assert.equal(f.snapshot().build,null);assert.equal(f.snapshot().rootCalls,1);assert.ok(f.trace.includes('gate.query.buildnull'));});
  test('native reader chunk import rejection also leaves App and unknown native evidence',async()=>{const f=await entryHarness({autoPaint:true,importReject:true});await f.flush();assert.equal(f.snapshot().gateCalls,1);assert.equal(f.snapshot().rootCalls,1);assert.ok(f.trace.includes('gate.query.buildnull'));});
  /* Onada 261201 (build 33) · El client OTA arrenca sense esperar el primer pintat ni la porta, i només comprova
     després de la porta i si no ha bloquejat l'App. */
  test('OTA client starts before the first render callback, wired to the paint promise, root and native reader',async()=>{const f=await entryHarness();assert.equal(f.snapshot().rootCalls,0);assert.ok(f.trace.includes('ota.start.android.wired'));assert.ok(!f.trace.includes('ota.check'));});
  test('blocked version gate paints CalActualitzar and never starts an OTA check',async()=>{const f=await entryHarness({autoPaint:true});f.bridge();await f.flush();assert.ok(f.trace.includes('render.Cal'));assert.ok(!f.trace.includes('ota.check'));});
  test('open gate (unknown native build) lets the OTA check run once, after the gate',async()=>{const f=await entryHarness({autoPaint:true,bridgeReject:true});f.bridge();await f.flush();assert.equal(f.trace.filter(x=>x==='ota.check').length,1);assert.ok(f.trace.indexOf('gate.query.buildnull')<f.trace.indexOf('ota.check'));});
  test('failed host start never invokes minimum gate and initial App remains rendered',async()=>{const f=await entryHarness({autoPaint:true,hostReject:true});f.bridge();await f.flush();assert.equal(f.snapshot().gateCalls,0);assert.equal(f.snapshot().rootCalls,1);assert.equal(f.snapshot().physical_dom_paint_certified,false);});
}
