import test from 'node:test';
import assert from 'node:assert/strict';
import { EventEmitter } from 'node:events';
import { createHash, randomBytes } from 'node:crypto';
import fs from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import { PassThrough, Readable } from 'node:stream';
import { spawnSync } from 'node:child_process';
import { dailyLaunchAgent, decryptBackup, pgDumpInvocation, runBackup, validateBackupConfig, verifyEncryptedArchive } from '../scripts/supabase/backup-xifrat-node0.mjs';

const SCRIPT = path.resolve('scripts/supabase/backup-xifrat-node0.mjs');
const DUMP = Buffer.concat([Buffer.from('PGDMP'), randomBytes(100000), Buffer.from('private-neighbour@example.invalid')]);
const sha = value => createHash('sha256').update(value).digest('hex');

async function fixture(t) {
  const root = await fs.mkdtemp(path.join(os.tmpdir(), 'sdp-backup-test-'));
  t.after(() => fs.rm(root, { recursive: true, force: true }));
  await fs.mkdir(path.join(root, 'output'), { mode: 0o700 });
  const key = randomBytes(32);
  await fs.writeFile(path.join(root, 'key'), key, { mode: 0o600 });
  await fs.writeFile(path.join(root, 'pgpass'), 'db.example.invalid:5432:postgres:postgres:never-print-this-password\n', { mode: 0o600 });
  return { root, key, config: validateBackupConfig({ host: 'db.example.invalid', database: 'postgres', user: 'postgres',
    passFile: path.join(root, 'pgpass'), keyFile: path.join(root, 'key'), outputDirectory: path.join(root, 'output'), pgDump: '/usr/local/bin/pg_dump' }) };
}

function runtime({ version = '17.7', code = 0, dump = DUMP, delay = 0, calls = [] } = {}) {
  return (command, args, options) => {
    calls.push({ command, args, options });
    const child = new EventEmitter();
    child.stdout = Readable.from([args[0] === '--version' ? Buffer.from(`pg_dump (PostgreSQL) ${version}\n`) : dump]);
    child.stderr = new PassThrough();
    let closed = false;
    child.kill = () => { if (!closed) { closed = true; child.stdout.destroy(); child.emit('close', null); } return true; };
    child.stdout.once('end', () => { setTimeout(() => { if (!closed) { closed = true; child.stderr.end(); child.emit('close', args[0] === '--version' ? 0 : code); } }, delay); });
    queueMicrotask(() => { child.stderr.end('never-print-this-password'); });
    return child;
  };
}

async function backup(t, options = {}) {
  const fixtureValue = await fixture(t);
  const result = await runBackup(fixtureValue.config, { spawnProcess: runtime(options), now: new Date('2026-11-28T03:15:00.000Z') });
  return { ...fixtureValue, result, archive: path.join(fixtureValue.config.outputDirectory, result.generation, 'database.dump.gz.gcm') };
}

test('backup complet: GCM/gzip/sha256 verificats i recuperació byte a byte, només xifrat al destí', async t => {
  const value = await backup(t);
  const encrypted = await fs.readFile(value.archive);
  assert.equal(encrypted.includes(Buffer.from('private-neighbour')), false);
  const verification = await verifyEncryptedArchive(value.archive, value.key, { expectedSha256: value.result.sha256 });
  assert.equal(verification.plaintextSha256, sha(DUMP));
  assert.equal(verification.plaintextBytes, DUMP.length);
  const manifest = JSON.parse(await fs.readFile(path.join(path.dirname(value.archive), 'manifest.json'), 'utf8'));
  assert.equal(manifest.verified, true); assert.equal(manifest.sqlRestoreVerified, false);
  assert.deepEqual(await fs.readdir(path.dirname(value.archive)), ['database.dump.gz.gcm', 'manifest.json']);
  assert.equal((await fs.stat(value.archive)).mode & 0o777, 0o600);
  const output = path.join(value.root, 'restored.dump');
  await decryptBackup({ archive: value.archive, keyFile: value.config.keyFile, sha256: value.result.sha256, output });
  assert.deepEqual(await fs.readFile(output), DUMP);
  await assert.rejects(decryptBackup({ archive: value.archive, keyFile: value.config.keyFile, sha256: value.result.sha256, output }), { code: 'EEXIST' });
  assert.deepEqual(await fs.readFile(output), DUMP);
});

test('argv i entorn pg_dump no porten contrasenyes, URI, PGPASSWORD ni entorn heretat', async t => {
  const { config } = await fixture(t), calls = [];
  await runBackup(config, { spawnProcess: runtime({ calls }) });
  const invocation = pgDumpInvocation(config);
  assert.deepEqual(calls[1].args, ['--no-password', '--format=custom', '--compress=0']);
  assert.equal(calls[1].options.env.PGPASSFILE, config.passFile);
  assert.equal(calls[1].options.env.PGSSLMODE, 'verify-full');
  assert.equal(Object.hasOwn(invocation.env, 'PGPASSWORD'), false);
  assert.equal(JSON.stringify(calls).includes('never-print-this-password'), false);
  assert.equal(calls[1].options.shell, undefined);
});

test('cada còpia usa nonce nou i no repetix el xifrat del mateix dump', async t => {
  const { config } = await fixture(t), spawnProcess = runtime();
  const a = await runBackup(config, { spawnProcess }), b = await runBackup(config, { spawnProcess });
  assert.notEqual(a.sha256, b.sha256);
});

test('refusa clau incorrecta, truncament, SHA fals i manipulació de capçalera/cos/tag', async t => {
  const value = await backup(t), original = await fs.readFile(value.archive);
  await assert.rejects(verifyEncryptedArchive(value.archive, randomBytes(32)));
  await assert.rejects(verifyEncryptedArchive(value.archive, value.key, { expectedSha256: '0'.repeat(64) }), /backup_sha256_mismatch/);
  for (const offset of [0, 15, 60, original.length - 1]) {
    const mutated = Buffer.from(original); mutated[offset] ^= 1;
    const file = path.join(value.root, `mutation-${offset}`);
    await fs.writeFile(file, mutated, { mode: 0o600 });
    await assert.rejects(verifyEncryptedArchive(file, value.key));
    const output = path.join(value.root, `bad-restored-${offset}`);
    await assert.rejects(decryptBackup({ archive: file, keyFile: value.config.keyFile, sha256: sha(mutated), output }));
    await assert.rejects(fs.stat(output), { code: 'ENOENT' });
  }
  const truncated = path.join(value.root, 'truncated');
  await fs.writeFile(truncated, original.subarray(0, 20), { mode: 0o600 });
  await assert.rejects(verifyEncryptedArchive(truncated, value.key), /backup_archive_truncated/);
});

test('fallades pg_dump/versió/capçalera no publiquen ni deixen temporals o locks', async t => {
  const { config } = await fixture(t);
  for (const options of [{ version: '18.1' }, { code: 2 }, { dump: Buffer.from('not a pgdump archive') }]) {
    await assert.rejects(runBackup(config, { spawnProcess: runtime(options) }));
    assert.deepEqual(await fs.readdir(config.outputDirectory), []);
  }
});

test('còpia concurrent refusa el lock i conserva el propietari', async t => {
  const { config } = await fixture(t);
  await fs.mkdir(path.join(config.outputDirectory, '.backup.lock'), { mode: 0o700 });
  await assert.rejects(runBackup(config, { spawnProcess: runtime() }), /backup_locked/);
  assert.deepEqual(await fs.readdir(config.outputDirectory), ['.backup.lock']);
});

test('secret públic, symlink i hardlink es refusen abans de llançar pg_dump', async t => {
  const { root, config } = await fixture(t); let calls = 0;
  const spawnProcess = () => { calls++; throw new Error('unexpected'); };
  await fs.chmod(config.keyFile, 0o644);
  await assert.rejects(runBackup(config, { spawnProcess }), /backup_file_must_be_private_regular/);
  await fs.chmod(config.keyFile, 0o600);
  const link = path.join(root, 'key-link'); await fs.symlink(config.keyFile, link);
  await assert.rejects(runBackup({ ...config, keyFile: link }, { spawnProcess }));
  const hardlink = path.join(root, 'key-hardlink'); await fs.link(config.keyFile, hardlink);
  await assert.rejects(runBackup(config, { spawnProcess }), /backup_file_must_be_private_regular/);
  assert.equal(calls, 0);
});

test('límit de descompressió refusa còpia sense publicar-la', async t => {
  const { config } = await fixture(t);
  await assert.rejects(runBackup({ ...config, maxDumpBytes: 100 }, { spawnProcess: runtime() }), /backup_dump_too_large/);
  assert.deepEqual(await fs.readdir(config.outputDirectory), []);
});

test('error asíncron EACCES del destí de restauració es captura sense fitxer ni procés penjat', async t => {
  const value = await backup(t), readonly = path.join(value.root, 'readonly');
  await fs.mkdir(readonly, { mode: 0o500 });
  try {
    await assert.rejects(decryptBackup({ archive: value.archive, keyFile: value.config.keyFile, sha256: value.result.sha256,
      output: path.join(readonly, 'restore.dump') }), { code: 'EACCES' });
    assert.deepEqual(await fs.readdir(readonly), []);
  } finally { await fs.chmod(readonly, 0o700); }
});

test('retenció conserva nombre configurat i no toca carpetes alienes o generacions alterades', async t => {
  const { config } = await fixture(t), spawnProcess = runtime();
  const a = await runBackup({ ...config, keep: 1 }, { spawnProcess, now: new Date('2026-11-26T03:15:00Z') });
  await fs.mkdir(path.join(config.outputDirectory, 'documents-aliens'), { mode: 0o700 });
  await runBackup({ ...config, keep: 1 }, { spawnProcess, now: new Date('2026-11-27T03:15:00Z') });
  await assert.rejects(fs.stat(path.join(config.outputDirectory, a.generation)), { code: 'ENOENT' });
  const remaining = (await fs.readdir(config.outputDirectory)).find(name => name.startsWith('supabase-'));
  await fs.writeFile(path.join(config.outputDirectory, remaining, 'unrelated'), 'keep this');
  await runBackup({ ...config, keep: 1 }, { spawnProcess, now: new Date('2026-11-28T03:15:00Z') });
  assert.equal((await fs.stat(path.join(config.outputDirectory, remaining, 'unrelated'))).isFile(), true);
  assert.equal((await fs.stat(path.join(config.outputDirectory, 'documents-aliens'))).isDirectory(), true);
});

test('config refusa secrets inline/URI/flags/rutes relatives i guarda retenció mínima', async t => {
  const { config } = await fixture(t);
  for (const patch of [{ password: 'secret' }, { database: 'postgresql://user:secret@host/db' }, { host: '-x' }, { keep: 0 }, { keyFile: 'relative' }, { node0Address: '127.0.0.1' }]) {
    assert.throws(() => validateBackupConfig({ ...config, ...patch }), /backup_/);
  }
});

test('LaunchAgent diari és XML escapable, no incorpora secrets ni activa processos', () => {
  const xml = dailyLaunchAgent({ node: '/usr/local/bin/node', script: '/Users/javi/Sóc & Poble/backup.mjs', configFile: '/private/config.json' });
  assert.match(xml, /<integer>3<\/integer>/); assert.match(xml, /<integer>15<\/integer>/);
  assert.match(xml, /Sóc &amp; Poble/); assert.match(xml, /--executa/);
  assert.equal(xml.includes('password'), false);
  assert.throws(() => dailyLaunchAgent({ node: 'node', script: '/script', configFile: '/config' }), /backup_launchagent_path_invalid/);
});

test('CLI pla no connecta i errors no exposen path ni credencials del config', async t => {
  const { root, config } = await fixture(t), file = path.join(root, 'config.json');
  await fs.writeFile(file, JSON.stringify(config), { mode: 0o600 });
  const plan = spawnSync(process.execPath, [SCRIPT, '--config', file], { encoding: 'utf8' });
  assert.equal(plan.status, 0); assert.equal(JSON.parse(plan.stdout).connectsToDatabase, false);
  const invalid = spawnSync(process.execPath, [SCRIPT, '--config', path.join(root, 'never-print-this-password.json')], { encoding: 'utf8' });
  assert.equal(invalid.status, 1); assert.equal(invalid.stderr.includes('never-print-this-password'), false);
});
