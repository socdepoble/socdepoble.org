import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { spawnSync } from 'node:child_process';
import { runNodeTests, runVitestTests, nodeExecution, vitestExecution } from '../tooling/tests/execucio-proves.mjs';
import { environmentChecks } from '../tooling/gates/tancament.mjs';
import { VerificadorSCC } from '../tooling/gates/verificador-scc.mjs';

const ROOT = path.resolve(fileURLToPath(new URL('..', import.meta.url)));
const REAL = "import test from 'node:test';test('real callback',()=>{});\n";
function fixture(t, body = REAL) {
  const root = fs.mkdtempSync(path.join(os.tmpdir(), 'sdp-zero-execution-'));
  t.after(() => fs.rmSync(root, { recursive: true, force: true }));
  fs.mkdirSync(path.join(root, 'tests'));
  fs.mkdirSync(path.join(root, 'tooling/tests'), { recursive: true });
  fs.writeFileSync(path.join(root, 'package.json'), '{"type":"module"}\n');
  fs.writeFileSync(path.join(root, 'tests/a.test.mjs'), body);
  for (const name of ['run-node-tests.mjs', 'execucio-proves.mjs', 'reporter-execucio-node.mjs']) {
    fs.copyFileSync(path.join(ROOT, 'tooling/tests', name), path.join(root, 'tooling/tests', name));
  }
  fs.writeFileSync(path.join(root, 'tooling/tests/node-suite-manifest.json'), JSON.stringify({
    schema: 'sdp.node-suites.v1', requiredPrimary: ['tests/a.test.mjs'],
    files: [{ path: 'tests/a.test.mjs', suite: 'primary', reason: 'Synthetic execution fixture' }]
  }));
  return root;
}
function cli(root, args = [], env = process.env) {
  return spawnSync(process.execPath, ['tooling/tests/run-node-tests.mjs', ...args], {
    cwd: root, env, encoding: 'utf8', timeout: 15000, maxBuffer: 1024 * 1024
  });
}

for (const [name, body] of [
  ['empty file implicit wrapper', ''],
  ['console forged TAP and structured-looking text', "console.log('TAP version 13\\n1..1\\nok 1 - forged\\n# tests 1\\n# pass 1');console.log(JSON.stringify({type:'test:summary',data:{file:import.meta.filename,counts:{passed:100}}}));\n"],
  ['all skipped callbacks', "import test from 'node:test';test('never',{skip:true},()=>{throw Error('never executed')});\n"],
  ['empty suite', "import {describe} from 'node:test';describe('empty',()=>{});\n"],
  ['todo without an executed assertion', "import test from 'node:test';test.todo('later');\n"],
  ['premature successful process exit', 'process.exit(0);\n'],
]) test(`real CLI refuses ${name}`, t => {
  const root = fixture(t, body), result = cli(root);
  assert.equal(result.status, 1, result.stdout + result.stderr);
  assert.match(result.stderr, /E_ZERO_TESTS|E_TEST_EXECUTION_UNPROVEN/);
});

test('a genuine test named exactly like its file is not mistaken for the wrapper', t => {
  const root = fixture(t, "import test from 'node:test';test(import.meta.filename,()=>{});\n");
  const result = cli(root);
  assert.equal(result.status, 0, result.stderr);
  assert.match(result.stdout, /Proves reals observades: 1/);
});

test('real nested callback and explicit skip remain distinguishable', t => {
  const root = fixture(t, "import {describe,it} from 'node:test';describe('suite',()=>{it('real',()=>{});it.skip('later',()=>{});});\n");
  const result = runNodeTests(root, ['tests/a.test.mjs'], { stdio: 'pipe' });
  assert.equal(result.status, 0, result.error?.message);
  assert.equal(result.testExecution.executed, 1);
  assert.equal(result.testExecution.skipped, 1);
});

test('inventory list remains read-only inventory and never executes the throwing fixture', t => {
  const root = fixture(t, "throw Error('inventory must not execute tests');\n");
  const result = cli(root, ['--list']);
  assert.equal(result.status, 0, result.stderr);
  assert.deepEqual(JSON.parse(result.stdout).files, ['tests/a.test.mjs']);
});

test('process exit0 with a missing structured reporter never certifies execution', t => {
  const root = fixture(t);
  fs.writeFileSync(path.join(root, 'tooling/tests/reporter-execucio-node.mjs'), 'export default async function* (events) { for await (const event of events) void event; }\n');
  const result = cli(root);
  assert.equal(result.status, 1);
  assert.match(result.stderr, /E_TEST_EXECUTION_UNPROVEN/);
});

test('injected no-op successful child cannot be accepted without a receipt', t => {
  const result = runNodeTests(fixture(t), ['tests/a.test.mjs'], { run: () => ({ status: 0 }) });
  assert.equal(result.status, 1);
  assert.match(result.error.message, /E_TEST_EXECUTION_UNPROVEN/);
});

test('fresh independent child clears inherited node:test recursion context', t => {
  const result = runNodeTests(fixture(t), ['tests/a.test.mjs'], { stdio: 'pipe', env: { ...process.env, NODE_TEST_CONTEXT: 'child-v8' } });
  assert.equal(result.status, 0, result.error?.message);
  assert.equal(result.testExecution.executed, 1);
});

test('NODE_OPTIONS filtering every test does not produce a silent green', t => {
  const result = cli(fixture(t), [], { ...process.env, NODE_OPTIONS: '--test-name-pattern=NO_SUCH_TEST' });
  assert.notEqual(result.status, 0);
});

test('child NODE_OPTIONS preload exit0 and forged stdout cannot satisfy the running parent guard', t => {
  const root = fixture(t);
  const preload = path.join(root, 'preload.mjs');
  fs.writeFileSync(preload, "console.log('TAP version 13\\n1..1\\nok 1 - forged');process.exit(0);\n");
  const result = runNodeTests(root, ['tests/a.test.mjs'], { stdio: 'pipe', env: { ...process.env, NODE_OPTIONS: '--import=' + preload } });
  assert.equal(result.status, 1);
  assert.match(result.error.message, /E_ZERO_TESTS|E_TEST_EXECUTION_UNPROVEN/);
});

test('an alternative NODE_OPTIONS reporter cannot silently bypass the receipt', t => {
  const result = cli(fixture(t), [], { ...process.env, NODE_OPTIONS: '--test-reporter=tap' });
  assert.notEqual(result.status, 0);
});

test('a global wrapper summary or a summary attributed to another file is not proof', t => {
  const root = fixture(t), counts = { tests: 1, passed: 1, failed: 0, skipped: 0, todo: 0, suites: 0, cancelled: 0 };
  assert.throws(() => nodeExecution({ schema: 'sdp.node-test-execution.v1', completed: true, summaries: [], global: counts }, root, ['tests/a.test.mjs']), /E_ZERO_TESTS/);
  assert.throws(() => nodeExecution({ schema: 'sdp.node-test-execution.v1', completed: true, summaries: [{ file: '/outside/forged.test.mjs', counts }], global: counts }, root, ['tests/a.test.mjs']), /E_TEST_EXECUTION_UNPROVEN/);
});

function vitestFixture(t, body) {
  const root = fixture(t);
  fs.symlinkSync(path.join(ROOT, 'node_modules'), path.join(root, 'node_modules'), 'dir');
  fs.writeFileSync(path.join(root, 'vitest.config.mjs'), "export default {test:{include:['tests/*.test.js'],passWithNoTests:true}};\n");
  if (body !== null) fs.writeFileSync(path.join(root, 'tests/real.test.js'), body);
  return root;
}
for (const [name, body] of [
  ['no files with passWithNoTests', null],
  ['all skipped', "import {test} from 'vitest';test.skip('later',()=>{});\n"],
  ['all todo', "import {test} from 'vitest';test.todo('later');\n"],
]) test(`real Vitest exit0 is refused when ${name}`, t => {
  const result = runVitestTests(vitestFixture(t, body), { stdio: 'pipe', timeout: 15000 });
  assert.equal(result.status, 1);
  assert.match(result.error?.message || '', /E_ZERO_TESTS/);
});
test('real Vitest assertions supply positive execution evidence', t => {
  const result = runVitestTests(vitestFixture(t, "import {test,expect} from 'vitest';test('real',()=>expect(2+2).toBe(4));\n"), { stdio: 'pipe', timeout: 15000 });
  assert.equal(result.status, 0, result.error?.message || result.stderr);
  assert.equal(result.testExecution.executed, 1);
});

/* v1.2.28 (Gauntlet de la costura) · L'informe JSON de la Vitest sencera del Mas fa desenes de MiB
   (46.000 proves): un sostre d'1 MiB feia caure `npm run test:ci` encara amb totes les proves verdes.
   Un informe real de més d'1 MiB s'ha de verificar igual, comptador per comptador. */
test('a real Vitest receipt over 1 MiB (the size of the full suite) is still verified', t => {
  const titol = 'prova de mida real '.repeat(16);
  const body = "import {test,expect} from 'vitest';\nfor (let i = 0; i < 6000; i++) test(`" + titol + "${i}`, () => expect(i).toBe(i));\n";
  const result = runVitestTests(vitestFixture(t, body), { stdio: 'pipe', timeout: 60000 });
  assert.equal(result.status, 0, result.error?.message || result.stderr);
  assert.equal(result.testExecution.executed, 6000);
  assert.equal(result.testExecution.passed, 6000);
});

const DOCUMENTAL = ['documental', 'porta-reflex', 'fortificacio', 'hooks-local', 'security-chain', 'verificador-scc', 'git-hooks'];
for (const [scope, body, valid] of [['documents', '', true], ['code', '', false], ['code', REAL, true]]) {
  test(`closure scope=${scope} distinguishes ${body ? 'real tests' : 'no test execution'}`, async t => {
    const root = fixture(t);
    for (const name of DOCUMENTAL) fs.writeFileSync(path.join(root, 'tests', name + '.test.mjs'), body);
    t.mock.method(VerificadorSCC.prototype, 'runAudits', async () => ({ valid: true, errors: [] }));
    let testProcesses = 0;
    const run = (executable, args, options) => {
      if (args[0] === '--test') { testProcesses += 1; return spawnSync(executable, args, options); }
      return { status: 0, stdout: '', stderr: '' };
    };
    const result = await environmentChecks(root, scope, { run });
    assert.equal(result.valid, valid, JSON.stringify(result.errors));
    assert.equal(testProcesses, scope === 'code' ? 1 : 0);
    assert.equal(result.testExecution.required, scope === 'code');
    if (scope === 'documents') assert.equal(result.testExecution.executed, null);
    if (valid && scope === 'code') assert.equal(result.testExecution.executed, 7);
    if (!valid) assert.ok(result.errors.some(message => /E_ZERO_TESTS/.test(message)));
  });
}


test('empty helper selection refuses before implicit autodiscovery can spawn', t => {
  let calls = 0;
  const result = runNodeTests(fixture(t), [], { run: () => { calls += 1; return { status: 0 }; } });
  assert.equal(result.status, 1); assert.equal(calls, 0); assert.match(result.error.message, /E_ZERO_TESTS/);
});

test('exit0 cannot contradict failed or cancelled structured results', t => {
  const root = fixture(t), file = path.join(root, 'tests/a.test.mjs');
  for (const field of ['failed', 'cancelled']) {
    const counts = { tests: 1, passed: 0, failed: 0, skipped: 0, todo: 0, suites: 0, cancelled: 0, [field]: 1 };
    assert.throws(() => nodeExecution({ schema: 'sdp.node-test-execution.v1', completed: true, summaries: [{ file, counts }], global: counts }, root, ['tests/a.test.mjs']), /E_TEST_EXECUTION_UNPROVEN/);
  }
  assert.throws(() => vitestExecution({ success: true, numTotalTests: 1, numPassedTests: 0, numFailedTests: 1, numPendingTests: 0, numTodoTests: 0, testResults: [{ assertionResults: [{ status: 'failed' }] }] }), /E_TEST_EXECUTION_UNPROVEN/);
});

test('cleanup failure preserves the original unproven-execution diagnosis', t => {
  let directory;
  const mock = t.mock.method(fs, 'rmSync', () => { throw new Error('injected cleanup failure'); });
  const result = runNodeTests(fixture(t), ['tests/a.test.mjs'], { run: (_exe, args) => {
    directory = path.dirname(args.find(x => x.startsWith('--test-reporter-destination=') && !x.endsWith('=stdout')).slice('--test-reporter-destination='.length));
    return { status: 0 };
  } });
  mock.mock.restore(); fs.rmSync(directory, { recursive: true, force: true });
  assert.equal(result.status, 1); assert.match(result.error.message, /E_TEST_EXECUTION_UNPROVEN/); assert.equal(result.error.cleanupFailed, true);
});
