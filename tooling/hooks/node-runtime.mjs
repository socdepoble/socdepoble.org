import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import { spawnSync, execFileSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
const versionFile = new URL('../../.node-version', import.meta.url);
const remedial = 'Executa explícitament node tooling/hooks/node-runtime.mjs pin amb el binari Node triat; comprova la versió .node-version i el camí abans de renovar el pin local.';
const fail = () => { throw new Error(`NODE_RUNTIME_DRIFT: ${remedial}`); };
const observedRuntime = () => { const executable = fs.realpathSync(process.execPath); return {
  version: process.versions.node, executable, sha256: crypto.createHash('sha256').update(fs.readFileSync(executable)).digest('hex') }; };
function localPin(root) {
  const common = execFileSync('git', ['rev-parse', '--git-common-dir'], { cwd: root, encoding: 'utf8', stdio: ['ignore', 'pipe', 'ignore'] }).trim();
  return path.join(fs.realpathSync(path.resolve(root, common)), 'sdp-node-hook-runtime.json');
}
export function validaRuntimeNode(expectedVersion, pin, observed) {
  if (!/^\d+\.\d+\.\d+$/.test(expectedVersion) || pin?.schema !== 'sdp.node-hook-runtime.v1'
    || expectedVersion !== observed.version || pin.version !== observed.version || pin.executable !== observed.executable
    || !/^[a-f0-9]{64}$/.test(pin.sha256 || '') || pin.sha256 !== observed.sha256) fail();
}
export function fixaRuntimeNode(root = process.cwd()) {
  const observed = observedRuntime(), expected = fs.readFileSync(versionFile, 'utf8').trim();
  if (observed.version !== expected) fail();
  const file = localPin(root), temporary = `${file}.${process.pid}.tmp`;
  const fd = fs.openSync(temporary, 'wx', 0o600);
  try { fs.writeFileSync(fd, JSON.stringify({ schema: 'sdp.node-hook-runtime.v1', ...observed }) + '\n'); fs.fsyncSync(fd); }
  finally { fs.closeSync(fd); }
  try { fs.renameSync(temporary, file); } finally { if (fs.existsSync(temporary)) fs.unlinkSync(temporary); }
  return observed;
}
export function comprovaRuntimeNode(root = process.cwd()) {
  let pin;
  try {
    const file = localPin(root), stat = fs.lstatSync(file);
    if (!stat.isFile() || stat.nlink !== 1 || stat.isSymbolicLink() || stat.size > 4096) fail();
    pin = JSON.parse(fs.readFileSync(file, 'utf8'));
  } catch { fail(); }
  const observed = observedRuntime();
  validaRuntimeNode(fs.readFileSync(versionFile, 'utf8').trim(), pin, observed);
  return observed.executable;
}
const HOOK_COMMANDS = Object.freeze([
  ['tooling/gates/frontissa-contingut.mjs'], ['tooling/gates/porta-taxonomia.mjs', '--staged'],
  ['tooling/gates/porta-plantilla-viva.mjs', '--staged'], ['tooling/gates/git-staged.mjs']
]);
function hookCommands(tokens) {
  const commands = [];
  for (const token of tokens) {
    if (token === '--porta') commands.push([]);
    else if (commands.length) commands.at(-1).push(token);
    else throw new Error('Llista de portes invàlida');
  }
  if (JSON.stringify(commands) !== JSON.stringify(HOOK_COMMANDS)) throw new Error('Llista de portes divergent');
  return commands;
}
if (process.argv[1] && fs.realpathSync(process.argv[1]) === fileURLToPath(import.meta.url)) {
  try {
    if (process.argv.length === 3 && process.argv[2] === 'pin') {
      const pin = fixaRuntimeNode(); console.log(`Node fixat localment: ${pin.version} ${pin.executable} sha256 ${pin.sha256}`);
    } else if (process.argv.length === 3 && process.argv[2] === 'comprova') {
      /* Comprovació de diagnòstic. El pre-commit usa executa per evitar tornar a resoldre Node al PATH. */
      comprovaRuntimeNode();
    } else if (process.argv.length === 2 || process.argv[2] === 'executa') {
      const commands = process.argv.length === 2 ? HOOK_COMMANDS : hookCommands(process.argv.slice(3));
      const executable = comprovaRuntimeNode();
      for (const args of commands) {
        const result = spawnSync(executable, args, { stdio: 'inherit' });
        if (result.error || result.status !== 0) { process.exitCode = result.status || 1; break; }
      }
    } else { throw new Error('Arguments invàlids: usa pin, comprova o executa amb la llista exacta de portes.'); }
  } catch (error) { console.error(error.message); process.exitCode = 1; }
}
