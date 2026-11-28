import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { spawnSync } from 'node:child_process';
import { actualitzaDocumentAtomic, comprovaAntiTruncament, DOCUMENTS_PROTEGITS, empremtaDocument } from '../tooling/wiki/escriptura-atomica.mjs';

function setup(t, rel = DOCUMENTS_PROTEGITS[0]) {
  const root = fs.realpathSync(fs.mkdtempSync(path.join(os.tmpdir(), 'sdp-atomic-'))), file = path.join(root, rel);
  t.after(() => fs.rmSync(root, { recursive: true, force: true }));
  fs.mkdirSync(path.dirname(file), { recursive: true });
  const before = '# Llibre\n\n### IDEA-429 · Reserva\n' + 'Dada preservada.\n'.repeat(100);
  fs.writeFileSync(file, before, { mode: 0o600 });
  return { root, rel, file, before };
}
for (const rel of DOCUMENTS_PROTEGITS) test(`escriptura durable, permisos i lectura de ${rel}`, t => {
  const f = setup(t, rel), next = `${f.before}\n### IDEA-436 · Nova\n`;
  const result = actualitzaDocumentAtomic(f.root, rel, next, { expectedHash: empremtaDocument(f.before) });
  assert.deepEqual(result, { changed: true, hash: empremtaDocument(next) });
  assert.equal(fs.readFileSync(f.file, 'utf8'), next);
  assert.equal(fs.statSync(f.file).mode & 0o777, 0o600);
  assert.deepEqual(fs.readdirSync(path.dirname(f.file)), [path.basename(f.file)]);
});
test('CAS rebutja candidats obsolets i un escriptor no cooperatiu durant transformació', t => {
  const f = setup(t);
  assert.throws(() => actualitzaDocumentAtomic(f.root, f.rel, `${f.before}nou`, { expectedHash: '0'.repeat(64) }), /CAS/);
  assert.throws(() => actualitzaDocumentAtomic(f.root, f.rel, before => {
    fs.writeFileSync(f.file, `${before}\nAltre autor\n`); return `${before}\nCanvi meu\n`;
  }), /CAS/);
  assert.equal(fs.readFileSync(f.file, 'utf8'), `${f.before}\nAltre autor\n`);
});
test('el pany impedix solapament i es neteja després d’errors', t => {
  const f = setup(t);
  actualitzaDocumentAtomic(f.root, f.rel, before => {
    assert.ok(fs.readdirSync(path.dirname(f.file)).every(name => name === path.basename(f.file) || name.startsWith('.')), 'cap lock visible com artefacte orfe a Olivera');
    assert.throws(() => actualitzaDocumentAtomic(f.root, f.rel, x => x), /ocupat/);
    return `${before}\nCanvi\n`;
  });
  assert.throws(() => actualitzaDocumentAtomic(f.root, f.rel, () => { throw new Error('fallada'); }), /fallada/);
  assert.doesNotThrow(() => actualitzaDocumentAtomic(f.root, f.rel, x => x));
});
test('guarda de bytes, línies i IDEA funciona fins i tot amb mida farcida', t => {
  const f = setup(t);
  for (const next of ['', f.before.slice(0, 50), f.before.replaceAll('\n', ' '), f.before.replace('### IDEA-429', '### IDEA-430')]) {
    assert.throws(() => actualitzaDocumentAtomic(f.root, f.rel, () => next), /truncament|buit/i);
    assert.equal(fs.readFileSync(f.file, 'utf8'), f.before);
  }
  assert.doesNotThrow(() => comprovaAntiTruncament('```\n### IDEA-1\n```\n', '```\n### IDEA-2\n```\n'));
  assert.throws(() => actualitzaDocumentAtomic(f.root, f.rel, async x => x), /invàlid/);
});
test('refusa ruta externa, symlink i hardlink abans de publicar', t => {
  const f = setup(t), other = path.join(f.root, 'other.md'); fs.writeFileSync(other, f.before);
  assert.throws(() => actualitzaDocumentAtomic(f.root, '../other.md', x => x), /Ruta/);
  fs.unlinkSync(f.file); fs.symlinkSync(other, f.file);
  assert.throws(() => actualitzaDocumentAtomic(f.root, f.rel, x => x));
  fs.unlinkSync(f.file); fs.linkSync(other, f.file);
  assert.throws(() => actualitzaDocumentAtomic(f.root, f.rel, x => x), /hardlinks/);
  assert.equal(fs.readFileSync(other, 'utf8'), f.before);
});
test('una fallada de fsync abans de rename conserva la preimatge i allibera pany/temporal', t => {
  const f = setup(t);
  const mocked = t.mock.method(fs, 'fsyncSync', () => { throw new Error('ENOSPC sintètic'); });
  assert.throws(() => actualitzaDocumentAtomic(f.root, f.rel, x => `${x}\nCanvi\n`), /ENOSPC/);
  mocked.mock.restore();
  assert.equal(fs.readFileSync(f.file, 'utf8'), f.before);
  assert.deepEqual(fs.readdirSync(path.dirname(f.file)), [path.basename(f.file)]);
});
test('una fallada de durabilitat del directori declara committed i conserva la postimatge', t => {
  const f = setup(t), original = fs.fsyncSync;
  let calls = 0;
  const mocked = t.mock.method(fs, 'fsyncSync', fd => {
    if (++calls === 2) throw new Error('fsync directori sintètic');
    return original(fd);
  });
  assert.throws(() => actualitzaDocumentAtomic(f.root, f.rel, x => `${x}\nNou\n`), error => error.committed === true);
  mocked.mock.restore();
  assert.equal(fs.readFileSync(f.file, 'utf8'), `${f.before}\nNou\n`);
  assert.deepEqual(fs.readdirSync(path.dirname(f.file)), [path.basename(f.file)]);
});

test('UTF-8 invàlid es refusa sense convertir bytes ni fabricar una empremta CAS del text substituït', t => {
  const f = setup(t), bytes = Buffer.concat([Buffer.from(f.before), Buffer.from([0xff])]);
  fs.writeFileSync(f.file, bytes);
  assert.throws(() => actualitzaDocumentAtomic(f.root, f.rel, before => before + '\nNova\n'), /UTF-8 vàlid/);
  assert.deepEqual(fs.readFileSync(f.file), bytes);
  fs.writeFileSync(f.file, f.before);
  const input = path.join(f.root, 'candidate.md'); fs.writeFileSync(input, bytes);
  const result = spawnSync(process.execPath, [path.resolve('tooling/wiki/escriptura-atomica.mjs'), '--root', f.root, '--file', f.rel, '--input', input, '--expected-sha256', empremtaDocument(f.before)], { encoding: 'utf8', timeout: 2000 });
  assert.equal(result.status, 1); assert.match(JSON.parse(result.stderr).error, /UTF-8 vàlid/);
  assert.equal(fs.readFileSync(f.file, 'utf8'), f.before);
});

test('FIFO al document o candidat CLI es refusa sense bloquejar el procés', { skip: process.platform === 'win32' }, t => {
  const f = setup(t), input = path.join(f.root, 'candidate.md'); fs.writeFileSync(input, f.before + '\nNova\n');
  const run = () => spawnSync(process.execPath, [path.resolve('tooling/wiki/escriptura-atomica.mjs'), '--root', f.root, '--file', f.rel, '--input', input, '--expected-sha256', empremtaDocument(f.before)], { encoding: 'utf8', timeout: 2000 });
  for (const target of [f.file, input]) {
    fs.unlinkSync(target); assert.equal(spawnSync('mkfifo', [target], { timeout: 2000 }).status, 0);
    const result = run(); assert.equal(result.error, undefined); assert.equal(result.status, 1); assert.match(JSON.parse(result.stderr).error, /fitxer regular/);
    assert.equal(fs.lstatSync(target).isFIFO(), true); fs.unlinkSync(target); fs.writeFileSync(target, f.before);
  }
});

test('neteja denegada després de publicar informa committed i cleanupFailed, sense duplicar l’escriptura', t => {
  const f = setup(t), unlink = fs.unlinkSync, lock = path.join(path.dirname(f.file), `.${path.basename(f.file)}.sdp-write.lock`);
  const mock = t.mock.method(fs, 'unlinkSync', file => {
    if (file === lock) { const error = new Error('injected cleanup denied'); error.code = 'EACCES'; throw error; }
    return unlink(file);
  });
  assert.throws(() => actualitzaDocumentAtomic(f.root, f.rel, before => before + '\nPublicat\n'), error => error.committed === true && error.cleanupFailed === true);
  mock.mock.restore(); assert.equal(fs.readFileSync(f.file, 'utf8'), f.before + '\nPublicat\n');
  assert.equal(fs.existsSync(lock), true); fs.unlinkSync(lock);
});

test('ENOSPC principal sobreviu a error de neteja, i s’intenta tancar descriptor i pany', t => {
  const f = setup(t), unlink = fs.unlinkSync, close = fs.closeSync; let closed = 0, lockAttempt = false;
  const syncMock = t.mock.method(fs, 'fsyncSync', () => { const error = new Error('primary disk full'); error.code = 'ENOSPC'; throw error; });
  const closeMock = t.mock.method(fs, 'closeSync', fd => { closed += 1; return close(fd); });
  const unlinkMock = t.mock.method(fs, 'unlinkSync', file => {
    if (file.includes('.sdp-tmp-')) { const error = new Error('secondary cleanup'); error.code = 'EACCES'; throw error; }
    if (file.endsWith('.sdp-write.lock')) lockAttempt = true;
    return unlink(file);
  });
  assert.throws(() => actualitzaDocumentAtomic(f.root, f.rel, before => before + '\nNova\n'), error => error.code === 'ENOSPC' && error.cleanupFailed === true && error.committed !== true);
  syncMock.mock.restore(); closeMock.mock.restore(); unlinkMock.mock.restore();
  assert.ok(closed >= 3); assert.equal(lockAttempt, true); assert.equal(fs.readFileSync(f.file, 'utf8'), f.before);
});
