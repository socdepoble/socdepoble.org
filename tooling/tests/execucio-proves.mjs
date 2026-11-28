import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { spawnSync } from 'node:child_process';

const REPORTER = fileURLToPath(new URL('./reporter-execucio-node.mjs', import.meta.url));
const integer = value => Number.isSafeInteger(value) && value >= 0;
const invalid = message => { throw new Error(`E_TEST_EXECUTION_UNPROVEN: ${message}`); };
const zero = message => { throw new Error(`E_ZERO_TESTS: ${message}`); };

/** Per-file Node summaries exclude implicit empty-file wrapper passes. */
export function nodeExecution(report, root, files) {
  if (report?.schema !== 'sdp.node-test-execution.v1' || report.completed !== true
      || !Array.isArray(report.summaries) || !report.global || !['tests', 'failed', 'cancelled'].every(key => integer(report.global[key]))) invalid('Node: informe incomplet');
  const allowed = new Map();
  for (const name of files) {
    const lexical = path.resolve(root, name);
    let physical = lexical;
    try { physical = fs.realpathSync.native(lexical); } catch { /* The child reports a missing file as failure. */ }
    allowed.set(lexical, physical); allowed.set(physical, physical);
  }
  const seen = new Set();
  const result = { executed: 0, passed: 0, failed: 0, skipped: 0, todo: 0, cancelled: 0, files: report.summaries.length };
  for (const item of report.summaries) {
    const identity = item && typeof item.file === 'string' ? allowed.get(path.resolve(item.file)) : null;
    if (!identity || seen.has(identity)) invalid('Node: fitxer alié o duplicat');
    seen.add(identity);
    const c = item.counts;
    if (!c || !['tests', 'passed', 'failed', 'skipped', 'todo', 'suites', 'cancelled'].every(key => integer(c[key]))) invalid('Node: comptadors no verificables');
    if (c.passed + c.failed + c.skipped + c.todo + c.cancelled !== c.tests) invalid('Node: comptadors inconsistents');
    for (const key of ['passed', 'failed', 'skipped', 'todo', 'cancelled']) result[key] += c[key];
  }
  result.executed = result.passed + result.failed;
  if (!integer(result.executed) || result.executed > report.global.tests) invalid('Node: total inconsistent');
  if (result.failed || result.cancelled || report.global.failed || report.global.cancelled) invalid('Node: exit0 contradict proves fallides o cancel·lades');
  if (result.executed === 0) zero(`Node: cap prova real observada; omeses=${result.skipped}, todo=${result.todo}`);
  return result;
}

/** Vitest JSON counts test assertions, never a process exit or a suite wrapper. */
export function vitestExecution(report) {
  if (!report || !Array.isArray(report.testResults)
      || !['numTotalTests', 'numPassedTests', 'numFailedTests', 'numPendingTests', 'numTodoTests'].every(key => integer(report[key]))) invalid('Vitest: informe incomplet');
  let passed = 0, failed = 0, assertions = 0;
  for (const file of report.testResults) {
    if (!Array.isArray(file.assertionResults)) invalid('Vitest: falten resultats de proves');
    for (const assertion of file.assertionResults) {
      if (!['passed', 'failed', 'pending', 'todo', 'skipped', 'disabled'].includes(assertion.status)) invalid('Vitest: estat desconegut');
      assertions += 1;
      if (assertion.status === 'passed') passed += 1;
      if (assertion.status === 'failed') failed += 1;
    }
  }
  if (assertions !== report.numTotalTests || passed !== report.numPassedTests || failed !== report.numFailedTests) invalid('Vitest: comptadors inconsistents');
  if (failed || (report.numFailedTestSuites !== undefined && (!integer(report.numFailedTestSuites) || report.numFailedTestSuites > 0))
      || report.testResults.some(file => file.status === 'failed')) invalid('Vitest: exit0 contradict proves o suites fallides');
  const executed = passed + failed;
  if (executed === 0) zero(`Vitest: cap prova real observada; omeses=${report.numPendingTests}, todo=${report.numTodoTests}`);
  if (report.success !== true) invalid('Vitest: èxit no acreditat');
  return { executed, passed, failed, skipped: report.numPendingTests, todo: report.numTodoTests };
}

/* v1.2.28 (Gauntlet de la costura) · Sostre de l'informe per tipus: el del reporter propi de Node és
   petit (1 MiB); el JSON de la Vitest sencera del Mas fa desenes de MiB i amb 1 MiB `test:ci` queia
   sempre. La resta de garanties (fitxer regular, sense enllaç, una sola entrada) no canvien. */
const MAXIM_INFORME_NODE = 1024 * 1024;
const MAXIM_INFORME_VITEST = 256 * 1024 * 1024;

function observed(kind, root, makeArgs, validate, { run = spawnSync, env = process.env, stdio = 'inherit', timeout, maxBuffer = 8 * 1024 * 1024, maxReceipt = MAXIM_INFORME_NODE } = {}) {
  const directory = fs.mkdtempSync(path.join(os.tmpdir(), 'sdp-test-execution-'));
  fs.chmodSync(directory, 0o700);
  const receipt = path.join(directory, 'result.json');
  fs.writeFileSync(receipt, '', { flag: 'wx', mode: 0o600 });
  let result, outcome;
  try {
    // An explicit fresh child must not inherit node:test's recursion marker.
    const childEnv = { ...env };
    delete childEnv.NODE_TEST_CONTEXT;
    result = run(process.execPath, makeArgs(receipt), { cwd: root, env: childEnv, stdio, encoding: 'utf8', timeout, maxBuffer });
    if (result.error || result.signal || result.status !== 0) outcome = result;
    else {
      const info = fs.lstatSync(receipt);
      if (!info.isFile() || info.isSymbolicLink() || info.nlink !== 1 || info.size > maxReceipt) invalid(`${kind}: informe no regular o massa gran`);
      let report;
      try { report = JSON.parse(fs.readFileSync(receipt, 'utf8')); }
      catch { invalid(`${kind}: procés exit0 sense informe verificable`); }
      outcome = { ...result, testExecution: validate(report) };
    }
  } catch (error) {
    outcome = { ...(result || {}), status: 1, error };
  }
  try { fs.rmSync(directory, { recursive: true, force: true }); }
  catch (cleanup) {
    if (outcome.error) outcome.error.cleanupFailed = true;
    else if (outcome.status === 0) outcome = { ...outcome, status: 1, error: cleanup };
    else outcome.cleanupFailed = true;
  }
  return outcome;
}

export function runNodeTests(root, files, options = {}) {
  if (!Array.isArray(files) || files.length === 0 || files.some(name => typeof name !== 'string' || !name)) {
    return { status: 1, error: new Error('E_ZERO_TESTS: Node: cal una selecció explícita no buida') };
  }
  return observed('Node', root, receipt => ['--test', '--test-concurrency=2',
    '--test-reporter=tap', `--test-reporter=${REPORTER}`,
    '--test-reporter-destination=stdout', `--test-reporter-destination=${receipt}`, ...files],
  report => nodeExecution(report, root, files), options);
}

export function runVitestTests(root, options = {}) {
  return observed('Vitest', root, receipt => [path.join(root, 'node_modules/vitest/vitest.mjs'), 'run', '--maxWorkers=2',
    '--reporter=default', '--reporter=json', `--outputFile=${receipt}`], vitestExecution, { maxReceipt: MAXIM_INFORME_VITEST, ...options });
}
