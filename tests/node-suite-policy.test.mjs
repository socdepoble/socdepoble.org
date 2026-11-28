import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { spawnSync } from 'node:child_process';
import { discoverNodeTests, validateManifest, runNodeSuite, runCi, resolvePglite, pgliteDebt } from '../tooling/tests/run-node-tests.mjs';
import { passos, seleccionaPassos } from '../tooling/gates/run-portes.mjs';

const ROOT = path.resolve(fileURLToPath(new URL('..', import.meta.url)));
const entry = (name, suite = 'primary') => ({ path: name, suite, reason: 'Fixture sintètica' });
// Protocol fixtures only; real child execution is covered by zero-tests-execution.test.mjs.
function proofFor(args, status = 0) {
  if (status !== 0) return { status };
  const node = args.includes('--test');
  const receipt = args.find(x => x.startsWith(node ? '--test-reporter-destination=' : '--outputFile=') && x !== '--test-reporter-destination=stdout').split('=').slice(1).join('=');
  const counts = { tests: 1, passed: 1, failed: 0, skipped: 0, todo: 0, suites: 0, cancelled: 0 };
  const report = node ? { schema: 'sdp.node-test-execution.v1', completed: true, summaries: [{ file: path.resolve(args.find(x => x.endsWith('.test.mjs'))), counts }], global: counts }
    : { success: true, numTotalTests: 1, numPassedTests: 1, numFailedTests: 0, numPendingTests: 0, numTodoTests: 0, testResults: [{ assertionResults: [{ status: 'passed' }] }] };
  // Resolve selected test paths relative to the subprocess cwd supplied by each unit caller.
  if (node) report.summaries[0].file = args.find(x => x.endsWith('.test.mjs'));
  fs.writeFileSync(receipt, JSON.stringify(report));
  return { status };
}

function fixture(t) {
  const root = fs.mkdtempSync(path.join(os.tmpdir(), 'sdp-node-suites-'));
  const files = ['tests/a.test.mjs', 'tests/nested/b.test.mjs', 'tooling/gates/c.test.mjs'];
  for (const name of files) {
    fs.mkdirSync(path.dirname(path.join(root, name)), { recursive: true });
    fs.writeFileSync(path.join(root, name), '');
  }
  t.after(() => fs.rmSync(root, { recursive: true, force: true }));
  const manifest = { schema: 'sdp.node-suites.v1', requiredPrimary: [files[0]], files: [entry(files[0]), entry(files[1], 'laboratory'), entry(files[2], 'session')] };
  return { root, files, manifest };
}

test('el manifest viu classifica cada prova i protegeix les cobertures noves de CI i T5', () => {
  const manifest = JSON.parse(fs.readFileSync(path.join(ROOT, 'tooling/tests/node-suite-manifest.json'), 'utf8'));
  const catalog = validateManifest(ROOT, manifest);
  assert.equal(catalog.files.length, manifest.files.length);
  for (const name of ['tests/conformitat-amfitrio.test.mjs', 'tests/migracio-xat-de-pagina.test.mjs', 'tests/cognitive-preflight.test.mjs', 'tests/plantilla-viva-escriptori.test.mjs', 'tests/cognitive-document-handoff.test.mjs', 'tests/cognitive-hook-safety.test.mjs', 'tests/migracio-convergencia-perfil.test.mjs']) {
    assert.ok(catalog.suites.primary.includes(name), `${name}: fora de la cadena primària`);
    assert.ok(manifest.requiredPrimary.includes(name), `${name}: cobertura no protegida`);
  }
});

test('la descoberta és recursiva i totes les eines entren al cens', (t) => {
  const { root, files } = fixture(t);
  assert.deepEqual(discoverNodeTests(root), [...files].sort());
});

test('una prova nova sense classificació bloqueja la cadena', (t) => {
  const { root, manifest } = fixture(t);
  fs.writeFileSync(path.join(root, 'tests/new.test.mjs'), '');
  assert.throws(() => validateManifest(root, manifest), /sense classificar: tests\/new\.test\.mjs/);
});

test('no s’accepten dobles assignacions, entrades absents ni exclusions sense motiu', (t) => {
  const { root, manifest } = fixture(t);
  assert.throws(() => validateManifest(root, { ...manifest, files: [...manifest.files, manifest.files[0]] }), /duplicada/);
  assert.throws(() => validateManifest(root, { ...manifest, files: [...manifest.files, entry('tests/absent.test.mjs')] }), /sense prova/);
  assert.throws(() => validateManifest(root, { ...manifest, files: [{ ...manifest.files[0], reason: '' }, ...manifest.files.slice(1)] }), /motiu explícits/);
  assert.throws(() => validateManifest(root, { ...manifest, files: [{ ...manifest.files[0], suite: 'ignored' }, ...manifest.files.slice(1)] }), /suite/);
});

test('la cobertura requerida no es pot excloure canviant-ne la categoria', (t) => {
  const { root, manifest } = fixture(t);
  assert.throws(() => validateManifest(root, { ...manifest, files: [{ ...manifest.files[0], suite: 'session' }, ...manifest.files.slice(1)] }), /Cobertura primària absent/);
});

test('cada corredor selecciona els fitxers exactes i conserva els codis de fallada', (t) => {
  const { root, manifest } = fixture(t);
  const catalog = validateManifest(root, manifest);
  for (const suite of ['primary', 'laboratory', 'session', 'all']) {
    let invocation;
    assert.equal(runNodeSuite(root, catalog, suite, (...args) => { invocation = args; return { status: 7 }; }), 7);
    const selected = suite === 'all' ? catalog.files : catalog.suites[suite];
    assert.deepEqual(invocation[1].slice(-selected.length), selected);
    assert.equal(invocation[2].cwd, root);
  }
  assert.equal(runNodeSuite(root, catalog, 'primary', () => ({ status: null, signal: 'SIGTERM' })), 1);
  assert.throws(() => runNodeSuite(root, catalog, 'absent'), /desconeguda/);
});

// El literal es compon perquè esta prova no entre ella mateixa al cens PGlite.
const LECTURA_PGLITE = `const m = process.env.${'SDP_PGLITE_MODULE'};\n`;
const capturador = () => { const text = []; return { text, write: (chunk) => { text.push(String(chunk)); return true; } }; };

test('PGlite absent: el deute es compta i es nomena, també per imports relatius, i el verd es conserva', (t) => {
  const { root, manifest } = fixture(t);
  fs.writeFileSync(path.join(root, 'tests/a.test.mjs'), LECTURA_PGLITE);
  fs.writeFileSync(path.join(root, 'tooling/gates/helper.mjs'), LECTURA_PGLITE);
  fs.writeFileSync(path.join(root, 'tooling/gates/c.test.mjs'), "import './helper.mjs';\n");
  const catalog = validateManifest(root, manifest);
  const debt = pgliteDebt(root, catalog.files, resolvePglite(root, {}));
  assert.deepEqual(debt.dependents, ['tests/a.test.mjs', 'tooling/gates/c.test.mjs']);
  assert.deepEqual(debt.omitted, debt.dependents);
  assert.match(debt.motiu, /falta SDP_PGLITE_MODULE/);
  const out = capturador();
  let calls = 0;
  const code = runNodeSuite(root, catalog, 'primary', (_exec, args, options) => { calls += 1; const result = proofFor(args); const nodeReceipt = args.find(x => x.startsWith('--test-reporter-destination=') && !x.endsWith('=stdout')).slice('--test-reporter-destination='.length); const report = JSON.parse(fs.readFileSync(nodeReceipt)); report.summaries[0].file = path.resolve(options.cwd, report.summaries[0].file); fs.writeFileSync(nodeReceipt, JSON.stringify(report)); return result; }, { pglite: resolvePglite(root, {}), out });
  assert.equal(code, 0);
  assert.equal(calls, 1);
  assert.match(out.text.join(''), /Deute PGlite: 1\/1 .*tests\/a\.test\.mjs/);
  assert.match(out.text.at(-1), /^Deute PGlite: /, 'el deute ha de ser l’última línia del resum');
});

test('cens PGlite: un ajudant compartit amb cicle es llig una sola vegada per cens', (t) => {
  const { root, manifest } = fixture(t);
  fs.writeFileSync(path.join(root, 'tests/a.test.mjs'), "import './comu.mjs';\n");
  fs.writeFileSync(path.join(root, 'tests/nested/b.test.mjs'), "import '../comu.mjs';\n");
  fs.writeFileSync(path.join(root, 'tooling/gates/c.test.mjs'), "import '../../tests/comu.mjs';\n");
  fs.writeFileSync(path.join(root, 'tests/comu.mjs'), "import './cicle.mjs';\n");
  fs.writeFileSync(path.join(root, 'tests/cicle.mjs'), "import './comu.mjs';\nimport './pg.mjs';\n");
  fs.writeFileSync(path.join(root, 'tests/pg.mjs'), LECTURA_PGLITE);
  const catalog = validateManifest(root, manifest);
  const lectures = new Map();
  const original = fs.readFileSync;
  t.mock.method(fs, 'readFileSync', function (ruta, ...resta) {
    const relatiu = path.relative(root, String(ruta));
    lectures.set(relatiu, (lectures.get(relatiu) ?? 0) + 1);
    return original.call(this, ruta, ...resta);
  });
  const debt = pgliteDebt(root, catalog.files, resolvePglite(root, {}));
  assert.deepEqual(debt.dependents, ['tests/a.test.mjs', 'tests/nested/b.test.mjs', 'tooling/gates/c.test.mjs']);
  for (const ajudant of ['tests/comu.mjs', 'tests/cicle.mjs', 'tests/pg.mjs']) assert.equal(lectures.get(ajudant), 1, ajudant);
});

test('mode estricte PGlite: amb omissions falla sense llançar cap prova', (t) => {
  const { root, manifest } = fixture(t);
  fs.writeFileSync(path.join(root, 'tests/a.test.mjs'), LECTURA_PGLITE);
  const catalog = validateManifest(root, manifest);
  const err = capturador();
  let calls = 0;
  const code = runNodeSuite(root, catalog, 'primary', (_exec, args, options) => { calls += 1; const result = proofFor(args); const nodeReceipt = args.find(x => x.startsWith('--test-reporter-destination=') && !x.endsWith('=stdout')).slice('--test-reporter-destination='.length); const report = JSON.parse(fs.readFileSync(nodeReceipt)); report.summaries[0].file = path.resolve(options.cwd, report.summaries[0].file); fs.writeFileSync(nodeReceipt, JSON.stringify(report)); return result; }, {
    pglite: resolvePglite(root, {}), strict: true, out: capturador(), err
  });
  assert.equal(code, 1);
  assert.equal(calls, 0);
  assert.match(err.text.join(''), /tests\/a\.test\.mjs/);
});

test('un mòdul PGlite indicat però absent continua sent deute', (t) => {
  const { root, manifest } = fixture(t);
  fs.writeFileSync(path.join(root, 'tests/a.test.mjs'), LECTURA_PGLITE);
  const catalog = validateManifest(root, manifest);
  const resolved = resolvePglite(root, { SDP_PGLITE_MODULE: path.join(root, 'absent.js') });
  assert.equal(resolved.existeix, false);
  const debt = pgliteDebt(root, catalog.files, resolved);
  assert.deepEqual(debt.omitted, ['tests/a.test.mjs']);
  assert.match(debt.motiu, /no existix/);
});

test('un mòdul PGlite configurat buida el deute i arriba al procés fill', (t) => {
  const { root, manifest } = fixture(t);
  fs.writeFileSync(path.join(root, 'tests/a.test.mjs'), LECTURA_PGLITE);
  fs.mkdirSync(path.join(root, 'fake-pglite'));
  fs.writeFileSync(path.join(root, 'fake-pglite/index.js'), 'export class PGlite {}\n');
  const catalog = validateManifest(root, manifest);
  const pglite = resolvePglite(root, {}, 'fake-pglite/index.js');
  assert.deepEqual(pgliteDebt(root, catalog.files, pglite).omitted, []);
  const invocations = [];
  const code = runNodeSuite(root, catalog, 'primary', (...args) => { invocations.push(args); return { status: 5 }; }, {
    pglite, strict: true, out: capturador()
  });
  assert.equal(code, 5);
  assert.equal(invocations.length, 1);
  assert.equal(invocations[0][2].env.SDP_PGLITE_MODULE, path.join(root, 'fake-pglite/index.js'));
  const perUrl = resolvePglite(root, { SDP_PGLITE_MODULE: pathToFileURL(path.join(root, 'fake-pglite/index.js')).href });
  assert.equal(perUrl.existeix, true);
});

test('el mòdul PGlite només admet ruta local o file URL', (t) => {
  const { root } = fixture(t);
  assert.throws(() => resolvePglite(root, { SDP_PGLITE_MODULE: 'https://x/y.js' }), /ruta local o file URL/);
  assert.throws(() => resolvePglite(root, { SDP_PGLITE_MODULE: 'file:///tmp/x.js?v=1' }), /query ni fragment/);
});

test('CI executa Node i Vitest run, també amb Node roig, i qualsevol fallada conserva exit 1', (t) => {
  const { root, manifest } = fixture(t);
  const catalog = validateManifest(root, manifest);
  for (const statuses of [[1, 0], [0, 1], [0, 0]]) {
    const calls = [];
    const code = runCi(root, catalog, (...args) => { calls.push(args); const result = proofFor(args[1], statuses[calls.length - 1]); if (result.status === 0 && args[1].includes('--test')) { const receipt = args[1].find(x => x.startsWith('--test-reporter-destination=') && !x.endsWith('=stdout')).slice('--test-reporter-destination='.length); const report = JSON.parse(fs.readFileSync(receipt)); report.summaries[0].file = path.resolve(args[2].cwd, report.summaries[0].file); fs.writeFileSync(receipt, JSON.stringify(report)); } return result; });
    assert.equal(calls.length, 2);
    assert.deepEqual(calls[1][1].slice(0, 3), [path.join(root, 'node_modules/vitest/vitest.mjs'), 'run', '--maxWorkers=2']);
    assert.equal(code, statuses.every((status) => status === 0) ? 0 : 1);
  }
});


test('el mode de CI manté totes les portes i elimina només les bateries ja executades', () => {
  const proves = new Set(['test:documental', 'test:node', 'test']);
  const esBateriaNpm = pas => pas.cmd === 'npm' && pas.args[0] === 'run' && proves.has(pas.args[1]);
  const esBateriaTeclat = pas => pas.cmd === 'node' && pas.args.length === 1 && pas.args[0] === 'tooling/gates/teclat-superficies.mjs';
  const esBateria = pas => esBateriaNpm(pas) || esBateriaTeclat(pas);
  const bateries = passos.filter(esBateria);
  assert.deepEqual(bateries.filter(esBateriaNpm).map(pas => pas.args[1]).sort(), [...proves].sort());
  assert.deepEqual(bateries.filter(esBateriaTeclat), [{
    nom: 'Contracte de teclat per superfícies', cmd: 'node', args: ['tooling/gates/teclat-superficies.mjs'], prova: true
  }], 'el quart pas executa el contracte de teclat complet, sense --list ni selecció parcial');
  assert.deepEqual(passos.filter(pas => pas.prova), bateries, 'cap porta es pot ocultar marcant-la com una bateria desconeguda');
  assert.deepEqual(seleccionaPassos(), passos, 'el mode complet conserva totes les bateries');
  const portes = seleccionaPassos({ nomesPortes: true });
  assert.deepEqual(portes, passos.filter(pas => !esBateria(pas)), 'només es lleva la bateria duplicada; cap porta');
  assert.equal(portes.length, passos.length - 4);
  for (const nom of ['Porta Build', 'Porta Reflex', 'Segell de skills', 'Tractor Cognitiu', 'Porta RLS', 'Linter']) {
    assert.ok(portes.some(pas => pas.nom === nom), `${nom}: porta perduda`);
  }
  assert.deepEqual(seleccionaPassos({ diagnostic: true }), passos.filter(pas => pas.readOnly));
  assert.throws(() => seleccionaPassos({ diagnostic: true, nomesPortes: true }), /modes diferents/);
});


test('la comanda real del workflow arriba al CLI de les portes amb --nomes-portes', (t) => {
  const workflow = fs.readFileSync(path.join(ROOT, '.github/workflows/wiki-integrity.yml'), 'utf8');
  const command = /^\s+run: (npm run \S+ -- --nomes-portes)\s*$/m.exec(workflow)?.[1];
  assert.ok(command, 'ordre explícita de només portes absent del workflow');
  const { root } = fixture(t);
  fs.writeFileSync(path.join(root, 'package.json'), JSON.stringify({
    private: true, scripts: { porta: 'node argv.cjs', gate: 'npm run porta' }
  }));
  fs.writeFileSync(path.join(root, 'argv.cjs'), 'process.stdout.write("SDP_ARGV:" + JSON.stringify(process.argv.slice(2)) + "\\n");\n');
  const result = spawnSync('npm', command.split(/\s+/).slice(1), {
    cwd: root, encoding: 'utf8', timeout: 15000,
    env: { ...process.env, npm_config_update_notifier: 'false' }
  });
  assert.equal(result.status, 0, result.stderr);
  const args = /^SDP_ARGV:(.+)$/m.exec(result.stdout)?.[1];
  assert.ok(args, 'el CLI fill no ha rebut la comanda');
  assert.deepEqual(JSON.parse(args), ['--nomes-portes'], 'npm ha consumit el flag en una capa intermèdia');
});
