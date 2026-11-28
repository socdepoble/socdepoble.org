import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import os from 'node:os';
import { createHash } from 'node:crypto';
import { execFileSync, spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { verifica, main } from '../scripts/supabase/verifica-migracions.mjs';

const SCRIPT = fileURLToPath(new URL('../scripts/supabase/verifica-migracions.mjs', import.meta.url));
const MIG = 'supabase/migrations/2611010000_sentinel.sql';
const SQL = '-- Synthetic sentinel, never executed.\nbegin;\ncreate table if not exists public.sentinel (id integer);\ncommit;\n';
const HASH = bytes => createHash('sha256').update(bytes).digest('hex');
const ARA = new Date('2026-11-28T00:00:00Z');
function fixture(t) {
  const outer = fs.realpathSync(fs.mkdtempSync(path.join(os.tmpdir(), 'sdp-sql-io-'))), root = path.join(outer, 'root');
  const put = (rel, bytes) => { const file = path.join(root, rel); fs.mkdirSync(path.dirname(file), { recursive: true }); fs.writeFileSync(file, bytes); return file; };
  put(MIG, SQL);
  put('supabase/ordre_desplegament.json', JSON.stringify({ esquema: 'sdp.ordre-desplegament.v1' }));
  put('supabase/README.md', '# Supabase\n\n- `migrations/2611010000_sentinel.sql`\n  Prova.\n\n### Taula canònica\n\n| Ordre | Versió | Fitxer | Estat declarat | Objectiu |\n| :---: | :--- | :--- | :--- | :--- |\n| 01 | `2611010000` | `2611010000_sentinel.sql` | Estat remot no acreditat; comprovar abans d’aplicar | prova |\n');
  t.after(() => fs.rmSync(outer, { recursive: true, force: true }));
  return { outer, root, put, file: path.join(root, MIG) };
}
const check = f => verifica({ arrel: f.root, ara: ARA, estricte: true });
const has = (r, code) => r.errors.some(x => x.codi === code);
const cli = (f, args = []) => spawnSync(process.execPath, [SCRIPT, '--arrel', f.root, '--format', 'json', '--estricte', ...args],
  { encoding: 'utf8', timeout: 1200, killSignal: 'SIGKILL' });

test('regular control preserves raw SQL hash, unknown state and deterministic result', t => {
  const f = fixture(t), raw = Buffer.concat([Buffer.from('-- raw bytes: '), Buffer.from([0xff]), Buffer.from('\n'+SQL)]);
  fs.writeFileSync(f.file, raw);
  const a = check(f), b = check(f); assert.deepEqual(a, b); assert.deepEqual(a.errors, []);
  assert.equal(a.migracions[0].sha256, HASH(raw)); assert.equal(a.migracions[0].estat, 'desconegut');
  assert.equal(cli(f).status, 0);
});
test('migration directory symlink is refused before any outside SQL read', t => {
  const f = fixture(t), outside = path.join(f.outer, 'outside'); fs.renameSync(path.dirname(f.file), outside);
  fs.symlinkSync(outside, path.dirname(f.file)); let reads = 0;
  const sentinelFile = path.join(outside, path.basename(f.file)), sentinel = fs.statSync(sentinelFile);
  const original = fs.readFileSync;
  t.mock.method(fs, 'readFileSync', (file, ...args) => {
    const observed = typeof file === 'number' ? fs.fstatSync(file) : fs.statSync(file);
    if (observed.dev === sentinel.dev && observed.ino === sentinel.ino) reads++;
    return original.call(fs, file, ...args);
  });
  // Calibrate both observation channels against our own synthetic sentinel.
  const descriptor = fs.openSync(sentinelFile, 'r');
  try { fs.readFileSync(descriptor); } finally { fs.closeSync(descriptor); }
  assert.equal(reads, 1, 'numeric descriptor observation is live');
  fs.readFileSync(sentinelFile); assert.equal(reads, 2, 'path observation is live'); reads = 0;
  const r = check(f); assert.ok(has(r, 'E-SENSE-MIGRACIONS')); assert.equal(reads, 0); assert.equal(r.migracions.length, 0);
  assert.equal(cli(f).status, 1);
});
test('symlink in supabase parent is also refused', t => {
  const f = fixture(t), outside = path.join(f.outer, 'outside'); fs.renameSync(path.join(f.root, 'supabase'), outside);
  fs.symlinkSync(outside, path.join(f.root, 'supabase'));
  assert.ok(has(check(f), 'E-SENSE-MIGRACIONS')); assert.equal(cli(f).status, 1);
});
test('SQL leaf symlink and hardlink cannot act as regular project sources', t => {
  const f = fixture(t), outside = path.join(f.outer, 'sentinel.sql'); fs.renameSync(f.file, outside);
  fs.symlinkSync(outside, f.file); assert.ok(has(check(f), 'E-FITXER-NO-REGULAR'));
  fs.unlinkSync(f.file); fs.linkSync(outside, f.file); assert.ok(has(check(f), 'E-FITXER-NO-REGULAR'));
});
for (const rel of [MIG, 'supabase/ordre_desplegament.json', 'supabase/README.md', 'supabase/exempcions_historiques.json']) {
  test(`FIFO ${rel} returns an explicit failure without blocking`, t => {
    const f = fixture(t), target = path.join(f.root, rel); if (fs.existsSync(target)) fs.unlinkSync(target); execFileSync('mkfifo', [target]);
    const result = cli(f); assert.notEqual(result.error?.code, 'ETIMEDOUT'); assert.equal(result.status, 1, result.stderr);
    assert.ok(JSON.parse(result.stdout).errors.some(x => x.fitxer === rel));
  });
}
test('initially absent optional order/exemptions and missing client keep their policy', t => {
  const f = fixture(t); fs.unlinkSync(path.join(f.root, 'supabase/ordre_desplegament.json'));
  const r = check(f); assert.deepEqual(r.errors, []); assert.ok(r.avisos.some(x => x.codi === 'A-SENSE-ORDRE'));
  f.put('supabase/ordre_desplegament.json', JSON.stringify({ esquema: 'sdp.ordre-desplegament.v1', portes: [{ id: 'client', tipus: 'client', comprovacio: { fitxer: 'src/missing.js', constant: 'V', valor: '1' } }] }));
  const withClient = check(f); assert.deepEqual(withClient.errors, []); assert.ok(withClient.avisos.some(x => x.codi === 'A-PORTA-CLIENT'));
});
test('dangling optional link is an error rather than initial absence', t => {
  const f = fixture(t), order = path.join(f.root, 'supabase/ordre_desplegament.json'); fs.unlinkSync(order); fs.symlinkSync('missing.json', order);
  assert.ok(has(check(f), 'E-ORDRE-JSON'));
});
test('required README absence and missing migration directory remain explicit', t => {
  const f = fixture(t); fs.unlinkSync(path.join(f.root, 'supabase/README.md')); assert.ok(has(check(f), 'E-README-ABSENT'));
  fs.unlinkSync(f.file); fs.rmdirSync(path.dirname(f.file)); assert.ok(has(check(f), 'E-SENSE-MIGRACIONS'));
});
test('inventory EIO and SQL read EACCES produce contextual errors', t => {
  const f = fixture(t), readdir = fs.readdirSync;
  const mock = t.mock.method(fs, 'readdirSync', (file, ...args) => { if (file === path.dirname(f.file)) throw Object.assign(new Error('synthetic inventory'), { code: 'EIO' }); return readdir.call(fs, file, ...args); });
  const inventory = check(f); assert.ok(inventory.errors.some(x => x.codi === 'E-SENSE-MIGRACIONS' && x.missatge.includes('EIO'))); mock.mock.restore();
  const open = fs.openSync, read = fs.readFileSync, names = new Map();
  t.mock.method(fs, 'openSync', (file, ...args) => { const fd = open.call(fs, file, ...args); names.set(fd, file); return fd; });
  t.mock.method(fs, 'readFileSync', (file, ...args) => { if (typeof file === 'number' && names.get(file) === f.file) throw Object.assign(new Error('synthetic read'), { code: 'EACCES' }); return read.call(fs, file, ...args); });
  const sql = check(f); assert.ok(sql.errors.some(x => x.codi === 'E-LECTURA-MIGRACIO' && x.fitxer === MIG && x.missatge.includes('EACCES')));
});
test('SQL disappearing after enumeration cannot produce a partial green', t => {
  const f = fixture(t), lstat = fs.lstatSync; let removed = false;
  t.mock.method(fs, 'lstatSync', (file, ...args) => { if (file === f.file && !removed) { removed = true; fs.unlinkSync(f.file); } return lstat.call(fs, file, ...args); });
  const r = check(f); assert.ok(removed); assert.ok(has(r, 'E-LECTURA-MIGRACIO')); assert.equal(r.migracions.length, 0);
});
test('replacement of a regular SQL leaf after open discards its reading', t => {
  const f = fixture(t), open = fs.openSync; let replaced = false;
  t.mock.method(fs, 'openSync', (file, ...args) => {
    const fd = open.call(fs, file, ...args);
    if (file === f.file && !replaced) { replaced = true; fs.renameSync(f.file, path.join(f.outer, 'old.sql')); fs.writeFileSync(f.file, SQL); }
    return fd;
  });
  assert.ok(has(check(f), 'E-LECTURA-MIGRACIO')); assert.ok(replaced);
});
test('parent replacement between descriptor open and body read is detected before SQL bytes', t => {
  const f = fixture(t), open = fs.openSync, read = fs.readFileSync, names = new Map(); let replaced = false, bodyReads = 0;
  t.mock.method(fs, 'openSync', (file, ...args) => {
    const fd = open.call(fs, file, ...args); names.set(fd, file);
    if (file === f.file && !replaced) { replaced = true; const moved = path.join(f.outer, 'moved'); fs.renameSync(path.dirname(f.file), moved); fs.symlinkSync(moved, path.dirname(f.file)); }
    return fd;
  });
  t.mock.method(fs, 'readFileSync', (file, ...args) => { if (typeof file === 'number' && names.get(file) === f.file) bodyReads++; return read.call(fs, file, ...args); });
  assert.ok(check(f).errors.some(x => x.codi === 'E-FITXER-NO-REGULAR' && x.fitxer === MIG && x.missatge.includes('directori'))); assert.ok(replaced); assert.equal(bodyReads, 0);
});
test('client FIFO is an IO error while an absent client remains an advisory', t => {
  const f = fixture(t), rel = 'src/client.js';
  f.put('supabase/ordre_desplegament.json', JSON.stringify({ esquema: 'sdp.ordre-desplegament.v1', portes: [{ id: 'client', tipus: 'client', comprovacio: { fitxer: rel, constant: 'V', valor: '1' } }] }));
  fs.mkdirSync(path.join(f.root, 'src')); execFileSync('mkfifo', [path.join(f.root, rel)]);
  const r = cli(f); assert.notEqual(r.error?.code, 'ETIMEDOUT'); assert.equal(r.status, 1); assert.ok(has(JSON.parse(r.stdout), 'E-PORTA-CLIENT-LECTURA'));
});
test('explicit external CLI evidence remains allowed but nonregular evidence fails with usage error', t => {
  const f = fixture(t), csv = path.join(f.outer, 'explicit.csv'); fs.writeFileSync(csv, 'version\n2611010000\n');
  assert.equal(cli(f, ['--aplicades', csv]).status, 0);
  fs.unlinkSync(csv); execFileSync('mkfifo', [csv]); const r = cli(f, ['--aplicades', csv]);
  assert.notEqual(r.error?.code, 'ETIMEDOUT'); assert.equal(r.status, 2);
});
test('physical evidence path with symlink and dotdot keeps the operator-selected CSV', t => {
  const f = fixture(t), a = path.join(f.outer, 'a'), b = path.join(f.outer, 'b');
  fs.mkdirSync(a); fs.mkdirSync(path.join(b, 'inner'), { recursive: true }); fs.symlinkSync(path.join(b, 'inner'), path.join(a, 'bridge'));
  fs.writeFileSync(path.join(a, 'aplicades.csv'), 'version\n');
  fs.writeFileSync(path.join(b, 'aplicades.csv'), 'version\n2611010000\n');
  const rawPath = `${a}/bridge/../aplicades.csv`, r = cli(f, ['--aplicades', rawPath]);
  assert.equal(r.status, 0, r.stderr); assert.equal(JSON.parse(r.stdout).migracions[0].estat, 'aplicada_registre');
});
for (const primaryFails of [false, true]) test(`descriptor close EIO preserves context (read failure=${primaryFails})`, t => {
  const f = fixture(t), open = fs.openSync, read = fs.readFileSync, close = fs.closeSync, names = new Map(); let closeFaults = 0;
  t.mock.method(fs, 'openSync', (file, ...args) => { const fd = open.call(fs, file, ...args); names.set(fd, file); return fd; });
  t.mock.method(fs, 'readFileSync', (file, ...args) => { if (primaryFails && typeof file === 'number' && names.get(file) === f.file) throw Object.assign(new Error('primary synthetic read'), { code: 'EACCES' }); return read.call(fs, file, ...args); });
  t.mock.method(fs, 'closeSync', fd => {
    const file = names.get(fd); names.delete(fd); close.call(fs, fd);
    if (file === f.file) { closeFaults++; throw Object.assign(new Error('synthetic close'), { code: 'EIO' }); }
  });
  const r = check(f), error = r.errors.find(x => x.fitxer === MIG && x.codi === 'E-LECTURA-MIGRACIO');
  assert.equal(closeFaults, 1); assert.ok(error); assert.match(error.missatge, /EIO/);
  assert.match(error.missatge, primaryFails ? /EACCES.*tancament/ : /error tancant descriptor/);
});
test('unknown CLI flags still fail before processing', async t => {
  const f = fixture(t), output = { value: '', write(x) { this.value += x; } };
  assert.equal(await main(['--arrel', f.root, '--unknown'], { stdout: output, stderr: output }), 2);
});
