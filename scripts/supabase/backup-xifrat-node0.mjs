#!/usr/bin/env node
/**
 * Supabase → Node 0: pg_dump 17 stdout → gzip → AES-256-GCM, sense SQL en disc.
 * S'executa AL Node 0; no usa SSH ni posa contrasenyes en argv o PGPASSWORD.
 * El fitxer PGPASSFILE i la clau aleatòria de 32 bytes són locals, 0600, fora Git.
 * Custodieu una còpia de la clau fora del Node 0: perdre-la impedix restaurar.
 * pg_dump cobreix una base, no rols globals ni objectes de Supabase Storage.
 * La verificació d'arxiu no substituïx una restauració SQL en base descartable.
 * Fonts: postgresql.org/docs/17/{app-pgdump,libpq-pgpass}.html; nodejs.org/api/crypto.html.
 */
import { spawn } from 'node:child_process';
import { createCipheriv, createDecipheriv, createHash, randomBytes, randomUUID } from 'node:crypto';
import { constants, createReadStream, createWriteStream } from 'node:fs';
import fs from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import { Transform, Writable } from 'node:stream';
import { pipeline } from 'node:stream/promises';
import { pathToFileURL } from 'node:url';
import { createGzip, createGunzip } from 'node:zlib';
import { camiSegur } from '../../tooling/node0/fitxers-segurs.mjs';

const MAGIC = Buffer.from('SDPBACKUP1\n');
const HEADER_BYTES = MAGIC.length + 12;
const ARCHIVE = 'database.dump.gz.gcm';
const MANIFEST = 'manifest.json';
const SCHEMA = 'sdp.supabase-backup.v1';
const GENERATION = /^supabase-\d{8}T\d{9}Z-[a-f0-9-]{36}$/;
const fail = code => { throw new Error(`backup_${code}`); };

async function privateDirectory(directory) {
  if (typeof directory !== 'string' || !path.isAbsolute(directory)) fail('absolute_directory_required');
  const absolute = camiSegur(directory);
  const stat = await fs.lstat(absolute);
  if (!stat.isDirectory() || (stat.mode & 0o077) || stat.uid !== process.getuid()) fail('directory_must_be_private');
  return absolute;
}

async function privateFile(file, { size } = {}) {
  if (typeof file !== 'string' || !path.isAbsolute(file)) fail('absolute_file_required');
  const absolute = camiSegur(file);
  const handle = await fs.open(absolute, constants.O_RDONLY | constants.O_NOFOLLOW);
  try {
    const stat = await handle.stat();
    if (!stat.isFile() || stat.nlink !== 1 || (stat.mode & 0o077) || stat.uid !== process.getuid() || (size !== undefined && stat.size !== size)) fail('file_must_be_private_regular');
    return { absolute, handle, stat };
  } catch (error) { await handle.close(); throw error; }
}

async function readKey(file) {
  const { handle } = await privateFile(file, { size: 32 });
  try { return await handle.readFile(); } finally { await handle.close(); }
}

async function syncFile(file) {
  const handle = await fs.open(file, 'r');
  try { await handle.sync(); } finally { await handle.close(); }
}

async function digestFile(file) {
  const hash = createHash('sha256');
  for await (const chunk of createReadStream(file)) hash.update(chunk);
  return hash.digest('hex');
}

/** Les dades de connexió admeten identificadors, mai URI/conninfo amb password. */
export function validateBackupConfig(input) {
  const allowed = new Set(['host', 'port', 'database', 'user', 'passFile', 'keyFile', 'outputDirectory', 'pgDump', 'sslRootCert', 'keep', 'timeoutMs', 'maxDumpBytes', 'node0Address']);
  if (!input || typeof input !== 'object' || Array.isArray(input) || Object.keys(input).some(key => !allowed.has(key))) fail('config_invalid');
  for (const field of ['host', 'database', 'user']) {
    if (typeof input[field] !== 'string' || !/^[A-Za-z0-9_.-]{1,253}$/.test(input[field]) || input[field].startsWith('-')) fail('connection_invalid');
  }
  for (const field of ['passFile', 'keyFile', 'outputDirectory', 'pgDump']) {
    if (typeof input[field] !== 'string' || !path.isAbsolute(input[field]) || /[\0\r\n]/.test(input[field])) fail('path_invalid');
  }
  const config = { port: 5432, keep: 30, timeoutMs: 3600000, maxDumpBytes: 64 * 1024 ** 3, node0Address: '192.168.0.20', ...input };
  for (const [field, min, max] of [['port', 1, 65535], ['keep', 1, 3650], ['timeoutMs', 1000, 86400000], ['maxDumpBytes', 5, 1024 ** 4]]) {
    if (!Number.isSafeInteger(config[field]) || config[field] < min || config[field] > max) fail('config_range');
  }
  if (config.node0Address !== '192.168.0.20') fail('node0_address_invalid');
  if (config.sslRootCert !== undefined && (typeof config.sslRootCert !== 'string' || !path.isAbsolute(config.sslRootCert) || /[\0\r\n]/.test(config.sslRootCert))) fail('ca_path_invalid');
  return config;
}

export function pgDumpInvocation(config) {
  return {
    command: config.pgDump,
    args: ['--no-password', '--format=custom', '--compress=0'],
    env: {
      PATH: '/usr/bin:/bin:/usr/sbin:/sbin', LANG: 'C', LC_ALL: 'C',
      PGHOST: config.host, PGPORT: String(config.port), PGDATABASE: config.database,
      PGUSER: config.user, PGPASSFILE: config.passFile, PGSERVICEFILE: '/dev/null',
      PGSSLMODE: 'verify-full', PGSSLROOTCERT: config.sslRootCert ?? 'system',
      PGCONNECT_TIMEOUT: '15', PGAPPNAME: 'sdp-backup-node0',
    },
  };
}

async function pgDumpVersion(config, spawnProcess) {
  const child = spawnProcess(config.pgDump, ['--version'], { env: { PATH: '/usr/bin:/bin', LC_ALL: 'C' }, stdio: ['ignore', 'pipe', 'ignore'] });
  let version = '';
  child.stdout.on('data', chunk => { if (version.length < 256) version += chunk.toString().slice(0, 256 - version.length); });
  const code = await childCompletion(child, 15000);
  if (code !== 0 || !/^pg_dump \(PostgreSQL\) 17(?:\.|\s|$)/.test(version)) fail('pg_dump_17_required');
}

function childCompletion(child, timeoutMs) {
  return new Promise((resolve, reject) => {
    const timer = setTimeout(() => { child.kill('SIGKILL'); reject(new Error('backup_pg_dump_timeout')); }, timeoutMs);
    child.once('error', () => { clearTimeout(timer); reject(new Error('backup_pg_dump_unavailable')); });
    child.once('close', code => { clearTimeout(timer); resolve(code); });
  });
}

async function decryptedStream(file, key, destinationPath, maxDumpBytes) {
  const opened = await privateFile(file);
  try {
    if (opened.stat.size < HEADER_BYTES + 16 + 5) fail('archive_truncated');
    const header = Buffer.alloc(HEADER_BYTES), tag = Buffer.alloc(16);
    await opened.handle.read(header, 0, header.length, 0);
    await opened.handle.read(tag, 0, tag.length, opened.stat.size - 16);
    if (!header.subarray(0, MAGIC.length).equals(MAGIC)) fail('archive_format_invalid');
    const decipher = createDecipheriv('aes-256-gcm', key, header.subarray(MAGIC.length), { authTagLength: 16 });
    decipher.setAAD(MAGIC); decipher.setAuthTag(tag);
    let size = 0, prefix = Buffer.alloc(0);
    const hash = createHash('sha256');
    const measure = new Transform({ transform(chunk, _encoding, done) {
      size += chunk.length;
      if (size > maxDumpBytes) return done(new Error('backup_dump_too_large'));
      if (prefix.length < 5) prefix = Buffer.concat([prefix, chunk.subarray(0, 5 - prefix.length)]);
      hash.update(chunk);
      done(null, chunk);
    } });
    const sink = destinationPath ? createWriteStream(destinationPath, { flags: 'wx', mode: 0o600 }) : new Writable({ write(_chunk, _encoding, done) { done(); } });
    await pipeline(opened.handle.createReadStream({ autoClose: false, start: HEADER_BYTES, end: opened.stat.size - 17 }), decipher, createGunzip(), measure, sink);
    if (!prefix.equals(Buffer.from('PGDMP'))) fail('dump_header_invalid');
    return { plaintextBytes: size, plaintextSha256: hash.digest('hex') };
  } finally { await opened.handle.close(); }
}

/** Comprova SHA del xifrat, autenticació GCM, gzip íntegre i capçalera pg_dump. */
export async function verifyEncryptedArchive(file, key, { expectedSha256, maxDumpBytes = 64 * 1024 ** 3 } = {}) {
  if (!Buffer.isBuffer(key) || key.length !== 32) fail('key_invalid');
  const opened = await privateFile(file); await opened.handle.close();
  const sha256 = await digestFile(file);
  if (expectedSha256 !== undefined && (!/^[a-f0-9]{64}$/.test(expectedSha256) || expectedSha256 !== sha256)) fail('sha256_mismatch');
  return { encryptedSha256: sha256, ...await decryptedStream(file, key, null, maxDumpBytes) };
}

async function rotateBackups(root, keep, current) {
  const names = (await fs.readdir(root)).filter(name => GENERATION.test(name)).sort().reverse();
  for (const name of names.slice(keep)) {
    if (name === current) continue;
    const dir = path.join(root, name);
    try {
      await privateDirectory(dir);
      const members = (await fs.readdir(dir)).sort();
      if (members.join('|') !== [ARCHIVE, MANIFEST].sort().join('|')) continue;
      for (const file of members) { const opened = await privateFile(path.join(dir, file)); await opened.handle.close(); }
      const manifest = JSON.parse(await fs.readFile(path.join(dir, MANIFEST), 'utf8'));
      if (manifest.schema !== SCHEMA || manifest.generation !== name || manifest.archive !== ARCHIVE || !/^[a-f0-9]{64}$/.test(manifest.sha256 ?? '')) continue;
      if (await digestFile(path.join(dir, ARCHIVE)) !== manifest.sha256) continue;
      await fs.unlink(path.join(dir, ARCHIVE)); await fs.unlink(path.join(dir, MANIFEST)); await fs.rmdir(dir);
    } catch { /* Un objecte alié o una còpia dubtosa es conserva. */ }
  }
}

/** La CLI comprova l'amfitrió Node 0; DI de spawn permet proves sense cap DB. */
export async function runBackup(input, { spawnProcess = spawn, now = new Date() } = {}) {
  const config = validateBackupConfig(input);
  const root = await privateDirectory(config.outputDirectory);
  const pass = await privateFile(config.passFile); await pass.handle.close();
  const key = await readKey(config.keyFile);
  let temporary, lockHeld = false, child;
  const lock = path.join(root, '.backup.lock');
  try {
    try { await fs.mkdir(lock, { mode: 0o700 }); lockHeld = true; } catch { fail('locked'); }
    await pgDumpVersion(config, spawnProcess);
    temporary = await fs.mkdtemp(path.join(root, '.pendent-'));
    const file = path.join(temporary, ARCHIVE);
    const nonce = randomBytes(12), cipher = createCipheriv('aes-256-gcm', key, nonce, { authTagLength: 16 });
    cipher.setAAD(MAGIC);
    await fs.writeFile(file, Buffer.concat([MAGIC, nonce]), { flag: 'wx', mode: 0o600 });
    const invocation = pgDumpInvocation(config);
    child = spawnProcess(invocation.command, invocation.args, { env: invocation.env, stdio: ['ignore', 'pipe', 'pipe'] });
    let stderrBytes = 0, dumpBytes = 0;
    // Només comptar: mai copiar diagnòstics de libpq, que poden contindre secrets.
    child.stderr.on('data', chunk => { stderrBytes += chunk.length; });
    const boundedDump = new Transform({ transform(chunk, _encoding, done) {
      dumpBytes += chunk.length;
      if (dumpBytes > config.maxDumpBytes) return done(new Error('backup_dump_too_large'));
      done(null, chunk);
    } });
    const completion = childCompletion(child, config.timeoutMs);
    const stream = pipeline(child.stdout, boundedDump, createGzip({ level: 6 }), cipher, createWriteStream(file, { flags: 'r+', start: HEADER_BYTES }));
    let code;
    try { [code] = await Promise.all([completion, stream]); } catch (error) { child.kill('SIGKILL'); await completion.catch(() => {}); fail(error.message === 'backup_dump_too_large' ? 'dump_too_large' : 'dump_or_encryption_failed'); }
    if (code !== 0) fail('pg_dump_failed');
    await fs.appendFile(file, cipher.getAuthTag()); await syncFile(file);
    const verification = await verifyEncryptedArchive(file, key, { maxDumpBytes: config.maxDumpBytes });
    const generation = `supabase-${now.toISOString().replace(/[-:.]/g, '')}-${randomUUID()}`;
    if (!GENERATION.test(generation)) fail('generation_invalid');
    const manifest = { schema: SCHEMA, generation, createdAt: now.toISOString(), archive: ARCHIVE,
      sha256: verification.encryptedSha256, bytes: (await fs.stat(file)).size,
      plaintextSha256: verification.plaintextSha256, plaintextBytes: verification.plaintextBytes,
      format: 'pg_dump-17-custom+gzip+aes-256-gcm', verified: true, sqlRestoreVerified: false, pgDumpWarnings: stderrBytes > 0,
      excludes: ['global-roles', 'supabase-storage-file-bodies'] };
    const manifestFile = path.join(temporary, MANIFEST);
    await fs.writeFile(manifestFile, JSON.stringify(manifest, null, 2) + '\n', { mode: 0o600, flag: 'wx' });
    await syncFile(manifestFile); await syncFile(temporary);
    await fs.rename(temporary, path.join(root, generation)); temporary = null;
    await syncFile(root);
    await rotateBackups(root, config.keep, generation);
    await syncFile(root);
    return { ok: true, generation, sha256: manifest.sha256, bytes: manifest.bytes, verified: true, sqlRestoreVerified: false, pgDumpWarnings: manifest.pgDumpWarnings };
  } finally {
    key.fill(0);
    if (temporary) await fs.rm(temporary, { recursive: true, force: true });
    if (lockHeld) await fs.rmdir(lock);
  }
}

/** Recuperació explícita: dos passes; cap postimatge pública abans d'autenticar. */
export async function decryptBackup({ archive, keyFile, sha256, output }) {
  await privateDirectory(path.dirname(output));
  camiSegur(output, { allowMissing: true });
  const key = await readKey(keyFile);
  const temp = path.join(path.dirname(output), `.restaura-${randomUUID()}`);
  try {
    await verifyEncryptedArchive(archive, key, { expectedSha256: sha256 });
    await decryptedStream(archive, key, temp, 64 * 1024 ** 3);
    await syncFile(temp);
    await fs.link(temp, output); // EEXIST: mai sobreescriure cap restauració existent.
    await syncFile(path.dirname(output));
    return { ok: true, plaintextWritten: true, sqlRestoreVerified: false };
  } finally { key.fill(0); await fs.rm(temp, { force: true }); }
}

function xml(value) { return value.replaceAll('&', '&amp;').replaceAll('<', '&lt;').replaceAll('>', '&gt;').replaceAll('"', '&quot;').replaceAll("'", '&apos;'); }

export function dailyLaunchAgent({ node, script, configFile, logDirectory = path.dirname(configFile), hour = 3, minute = 15 }) {
  for (const file of [node, script, configFile, logDirectory]) if (typeof file !== 'string' || !path.isAbsolute(file) || /[\0\r\n]/.test(file)) fail('launchagent_path_invalid');
  if (!Number.isInteger(hour) || hour < 0 || hour > 23 || !Number.isInteger(minute) || minute < 0 || minute > 59) fail('launchagent_time_invalid');
  const args = [node, script, '--config', configFile, '--executa'].map(value => `    <string>${xml(value)}</string>`).join('\n');
  return `<?xml version="1.0" encoding="UTF-8"?>\n<!DOCTYPE plist PUBLIC "-//Apple//DTD PLIST 1.0//EN" "http://www.apple.com/DTDs/PropertyList-1.0.dtd">\n<plist version="1.0"><dict>\n  <key>Label</key><string>org.socdepoble.supabase-backup</string>\n  <key>ProgramArguments</key><array>\n${args}\n  </array>\n  <key>StartCalendarInterval</key><dict><key>Hour</key><integer>${hour}</integer><key>Minute</key><integer>${minute}</integer></dict>\n  <key>ProcessType</key><string>Background</string>\n  <key>Umask</key><integer>63</integer>\n  <key>StandardOutPath</key><string>${xml(path.join(logDirectory, 'backup-out.log'))}</string>\n  <key>StandardErrorPath</key><string>${xml(path.join(logDirectory, 'backup-err.log'))}</string>\n</dict></plist>\n`;
}

const HELP = `Ús (al Node 0, 192.168.0.20):
  node scripts/supabase/backup-xifrat-node0.mjs --config /camí/backup.json [--executa | --launchagent]
  node scripts/supabase/backup-xifrat-node0.mjs --verifica /camí/database.dump.gz.gcm --clau /camí/key --sha256 HASH
  node scripts/supabase/backup-xifrat-node0.mjs --desxifra /camí/database.dump.gz.gcm --clau /camí/key --sha256 HASH --eixida /directori_privat/restore.dump
Sense --executa només valida la configuració; no connecta a Supabase.
Configuració JSON (0600, fora del repositori): host, port=5432, database, user,
passFile (PGPASSFILE 0600), keyFile (32 bytes aleatoris 0600), outputDirectory
(existent 0700 al Node 0), pgDump (camí absolut pg_dump 17), keep=30.
TLS verify-full; sslRootCert opcional (CA de confiança; per defecte system).
La clau és binària aleatòria de 32 bytes; mai una contrasenya humana.
--launchagent només emet XML a stdout, diari a les 03:15 hora local del Node 0.
Desa'l amb mode 0600 a ~/Library/LaunchAgents/org.socdepoble.supabase-backup.plist
i activa'l AL Node 0 amb launchctl bootstrap gui/$(id -u) /camí/absolut/al.plist.
No l'activa esta ferramenta. Prova una execució i revisa el rebut abans d'activar-lo.
La retenció sols retira generacions pròpies íntegres; un lock existent es refusa.
Si hi ha un lock després d'un tall, confirma que cap backup corre abans de llevar-lo.
Per recuperar: verifica el SHA del manifest, usa --desxifra i pg_restore 17 en una
base NOVA descartable; comprova recompte/ACL/RLS abans de cap canvi de trànsit.
No restaura producció. No inclou rols globals ni cossos dels fitxers Storage.
`;

export async function main(argv = process.argv.slice(2)) {
  if (argv.length === 0 || (argv.length === 1 && argv[0] === '--help')) { process.stdout.write(HELP); return; }
  const flags = {};
  for (let i = 0; i < argv.length; i++) {
    const arg = argv[i];
    if (!['--config', '--executa', '--launchagent', '--verifica', '--desxifra', '--clau', '--sha256', '--eixida'].includes(arg) || Object.hasOwn(flags, arg)) fail('arguments_invalid');
    flags[arg] = ['--executa', '--launchagent'].includes(arg) ? true : argv[++i];
    if (flags[arg] === undefined || (typeof flags[arg] === 'string' && flags[arg].startsWith('--'))) fail('arguments_invalid');
  }
  if (flags['--config']) {
    if (Object.keys(flags).some(key => !['--config', '--executa', '--launchagent'].includes(key)) || (flags['--executa'] && flags['--launchagent'])) fail('arguments_invalid');
    const opened = await privateFile(flags['--config']);
    let config;
    try { config = validateBackupConfig(JSON.parse(await opened.handle.readFile('utf8'))); } finally { await opened.handle.close(); }
    if (flags['--launchagent']) { process.stdout.write(dailyLaunchAgent({ node: process.execPath, script: path.resolve(process.argv[1]), configFile: flags['--config'], logDirectory: config.outputDirectory })); return; }
    if (!flags['--executa']) { process.stdout.write(JSON.stringify({ ok: true, state: 'planned', encrypted: true, keep: config.keep, connectsToDatabase: false }) + '\n'); return; }
    if (!Object.values(os.networkInterfaces()).flat().some(value => value?.address === config.node0Address)) fail('node0_machine_required');
    process.stdout.write(JSON.stringify(await runBackup(config)) + '\n'); return;
  }
  const archive = flags['--verifica'] ?? flags['--desxifra'];
  if (!archive || !flags['--clau'] || !/^[a-f0-9]{64}$/.test(flags['--sha256'] ?? '') || (flags['--verifica'] && flags['--desxifra']) || Boolean(flags['--desxifra']) !== Boolean(flags['--eixida']) || flags['--executa'] || flags['--launchagent']) fail('arguments_invalid');
  if (flags['--desxifra']) { process.stdout.write(JSON.stringify(await decryptBackup({ archive, keyFile: flags['--clau'], sha256: flags['--sha256'], output: flags['--eixida'] })) + '\n'); return; }
  const key = await readKey(flags['--clau']);
  try { process.stdout.write(JSON.stringify({ ok: true, ...await verifyEncryptedArchive(archive, key, { expectedSha256: flags['--sha256'] }), sqlRestoreVerified: false }) + '\n'); } finally { key.fill(0); }
}

if (process.argv[1] && import.meta.url === pathToFileURL(path.resolve(process.argv[1])).href) {
  try { await main(); } catch (error) {
    process.stderr.write(JSON.stringify({ ok: false, error: /^backup_[a-z0-9_]+$/.test(error.message) ? error.message : 'backup_failed' }) + '\n');
    process.exitCode = 1;
  }
}
