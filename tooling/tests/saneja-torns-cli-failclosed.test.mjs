import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import os from 'node:os';
import crypto from 'node:crypto';
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
const script = fileURLToPath(new URL('../session/saneja_torns_caducats.mjs', import.meta.url));
const hash = b => crypto.createHash('sha256').update(b).digest('hex');
const id = 'torn_00000000-0000-4000-8000-000000000001';
function fixture() {
  const root = fs.mkdtempSync(path.join(fs.realpathSync(os.tmpdir()), 's14-cli-'));
  fs.mkdirSync(path.join(root, '.agents/runtime/turns'), { recursive: true });
  fs.writeFileSync(path.join(root, '.agents/AGENTS.md'), '# Fixture independent\n');
  const turn = { schema: 'sdp.turn.v1', turn_id: id, actor: 'fixture', scope: 'documents', state: 'planned', revision: 1,
    createdAt: '2020-01-01T00:00:00.000Z', updatedAt: '2020-01-01T00:00:00.000Z', expiresAt: '2020-01-02T00:00:00.000Z',
    receipts: {}, initial: {}, history: [{ state: 'planned', at: '2020-01-01T00:00:00.000Z' }] };
  fs.writeFileSync(path.join(root, '.agents/runtime/turns', id + '.json'), JSON.stringify(turn, null, 2) + '\n');
  return root;
}
function inventory(root) {
  const out = {};
  function visit(dir) { for (const e of fs.readdirSync(dir, { withFileTypes: true })) {
    const p = path.join(dir, e.name); if (e.isDirectory()) visit(p); else out[path.relative(root, p)] = hash(fs.readFileSync(p));
  } } visit(root); return out;
}
const run = (root, args) => spawnSync(process.execPath, [script, `--arrel=${root}`, ...args], { encoding: 'utf8', timeout: 10000 });
for (const args of [['--help'], ['-h'], ['--sec', '--help'], ['--dry-run', '-h'], ['--json', '--help']]) {
  test(`ajuda ${args.join(' ')} és només lectura amb torn real caducat`, () => {
    const root = fixture();
    try { const before = inventory(root), r = run(root, args); assert.equal(r.status, 0, r.stderr); assert.match(r.stdout, /Ús:/); assert.deepEqual(inventory(root), before); }
    finally { fs.rmSync(root, { recursive: true, force: true }); }
  });
}
for (const args of [['--wat'], ['--help', '--wat'], ['--sec', '--wat'], ['--arrel='], ['--json', '--helpp']]) {
  test(`desconeguda ${args.join(' ')} falla abans de crear panys/traces`, () => {
    const root = fixture();
    try { const before = inventory(root), r = run(root, args); assert.notEqual(r.status, 0); assert.match(r.stderr, /Banderes desconegudes/); assert.deepEqual(inventory(root), before); }
    finally { fs.rmSync(root, { recursive: true, force: true }); }
  });
}
test('--sec continua inventariant 1caducat sense tancar-lo', () => {
  const root = fixture();
  try { const before = inventory(root), r = run(root, ['--sec', '--json']); assert.equal(r.status, 0, r.stderr); const j = JSON.parse(r.stdout); assert.equal(j.tancatsAra, 1); assert.deepEqual(j.transicions, []); assert.deepEqual(inventory(root), before); }
  finally { fs.rmSync(root, { recursive: true, force: true }); }
});
test('--dry-run continua sent alias de només lectura', () => {
  const root = fixture();
  try { const before = inventory(root), r = run(root, ['--dry-run', '--json']); assert.equal(r.status, 0, r.stderr); assert.equal(JSON.parse(r.stdout).tancatsAra, 1); assert.deepEqual(inventory(root), before); }
  finally { fs.rmSync(root, { recursive: true, force: true }); }
});
test('ordre explícita de sanejament encara tanca en fixture i deixa preimatge exacta', () => {
  const root = fixture();
  try {
    const file = path.join(root, '.agents/runtime/turns', id + '.json'), original = fs.readFileSync(file), r = run(root, ['--json']); assert.equal(r.status, 0, r.stderr);
    const j = JSON.parse(r.stdout); assert.equal(j.tancatsAra, 1); assert.equal(JSON.parse(fs.readFileSync(file)).state, 'closed');
    const trace = JSON.parse(fs.readFileSync(path.join(root, j.transicions[0].audit))); assert.equal(hash(Buffer.from(trace.preimage)), hash(original)); assert.equal(trace.postimageSHA256, hash(fs.readFileSync(file)));
  } finally { fs.rmSync(root, { recursive: true, force: true }); }
});
