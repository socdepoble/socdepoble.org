import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { EventEmitter, getEventListeners } from 'node:events';
import { randomUUID } from 'node:crypto';
import { spawn, spawnSync } from 'node:child_process';
import { appendConversation, askQuestion, pendingQuestions, replyQuestion, readEvents, watchEvents } from '../tooling/wiki/guio-pla.mjs';

const FILE = '_wiki_de_poble/04_escriptori/261128_1639_pla_implementacio_prova.md';
const BEFORE = '# Pla\n\n## Canvis proposats\nText exterior íntegre.\n\n### 4. Guió Viu de Coordinació Atòmica (IDEA-438)\n\nText manual intacte.\n\n';
const AFTER = '<!-- SDP:SECTION pla.implementacio.s5 -->\n## Verificació\nSpans `canonics` intactes.\n';
const pause = ms => new Promise(resolve => setTimeout(resolve, ms));
function setup(t) {
  const root = fs.realpathSync(fs.mkdtempSync(path.join(os.tmpdir(), 'sdp-guio-v2-')));
  t.after(() => fs.rmSync(root, { recursive: true, force: true }));
  const absolute = path.join(root, FILE); fs.mkdirSync(path.dirname(absolute), { recursive: true });
  fs.writeFileSync(absolute, BEFORE + AFTER, { mode: 0o640 });
  return { root, file: FILE, absolute };
}
const say = (f, message, extra = {}) => appendConversation({ ...f, action: 'say', actor: 'CODEX', message, ...extra });
function replaceRecord(f, change) {
  fs.writeFileSync(f.absolute, fs.readFileSync(f.absolute, 'utf8').replace(/^<!-- SDP:GUIO:v([12]) ([A-Za-z0-9_-]+) -->$/gm, (whole, version, encoded) => {
    const event = JSON.parse(Buffer.from(encoded, 'base64url'));
    const next = change(event);
    return next === null ? whole : `<!-- SDP:GUIO:v${version} ${Buffer.from(JSON.stringify(next)).toString('base64url')} -->`;
  }));
}
function fakeWatcher(onSubscribe = () => {}) {
  let listener, closes = 0, emitter;
  return {
    watch(directory, options, callback) {
      assert.ok(path.isAbsolute(directory)); assert.equal(options.persistent, true);
      listener = callback; emitter = new EventEmitter(); emitter.close = () => { closes += 1; };
      onSubscribe(); return emitter;
    },
    notify(filename = null) { listener('rename', filename); },
    error(error) { emitter.emit('error', error); },
    get closes() { return closes; },
    get errorListeners() { return emitter.listenerCount('error'); },
  };
}

test('historial mixt conserva bytes, pending v1 i ordre físic independent del rellotge', t => {
  const f = setup(t), question = askQuestion({ ...f, actor: 'CLAUDE', question: 'Quin bloc?', now: new Date('2026-11-28T16:30:00Z') });
  const v1Before = fs.readFileSync(f.absolute, 'utf8').match(/^<!-- SDP:GUIO:v1 .+$/m)[0];
  const message = say(f, 'Progrés <script>\n## Riscos\n`span`', { now: new Date('2026-11-28T16:00:00Z') });
  const proposal = appendConversation({ ...f, action: 'propose', actor: 'GEMINI', message: 'Proposta concreta.', replyTo: question.id });
  const handoff = appendConversation({ ...f, action: 'handoff', actor: 'CODEX', to: 'CLAUDE', message: 'Patch preparat.', replyTo: proposal.id });
  assert.equal(pendingQuestions(f).pending.length, 1, 'conversa no resol preguntes');
  replyQuestion({ ...f, actor: 'MARIA', id: question.id, message: 'Bloc autoritzat.' });
  const events = readEvents(f).events;
  assert.deepEqual(events.map(e => e.action), ['ask', 'say', 'propose', 'handoff', 'reply']);
  assert.equal(new Set(events.map(e => e.eventKey)).size, 5);
  assert.equal(events[1].to, 'ALL'); assert.equal(events[2].to, 'MARIA'); assert.equal(events[3].replyTo, proposal.id);
  assert.equal(events[1].id, message.id); assert.equal(events[3].id, handoff.id);
  assert.deepEqual(pendingQuestions(f).pending, []);
  const raw = fs.readFileSync(f.absolute, 'utf8');
  assert.ok(raw.startsWith(BEFORE)); assert.ok(raw.endsWith(AFTER)); assert.ok(raw.includes(v1Before));
  assert.ok(raw.includes('TRASPÀS PROPOSAT')); assert.equal(raw.includes('<script>'), false);
  assert.equal(fs.statSync(f.absolute).mode & 0o777, 0o640);
});

test('idempotència v2 recupera un rename ja publicat sense duplicar ni regenerar data', t => {
  const f = setup(t), hash = readEvents(f).hash, id = `e_${randomUUID()}`;
  const first = say(f, 'Un únic missatge', { id, expectedHash: hash, now: new Date('2026-11-28T16:00:00Z') });
  const bytes = fs.readFileSync(f.absolute), second = say(f, 'Un únic missatge', { id, expectedHash: hash, now: new Date('2026-11-28T17:00:00Z') });
  assert.equal(first.replayed, false); assert.equal(second.replayed, true); assert.equal(second.event.at, first.event.at);
  assert.deepEqual(fs.readFileSync(f.absolute), bytes);
  for (const extra of [{ actor: 'CLAUDE' }, { to: 'MARIA' }, { action: 'propose' }, { message: 'Diferent' }]) {
    assert.throws(() => appendConversation({ ...f, action: 'say', actor: 'CODEX', message: 'Un únic missatge', id, ...extra }), /guio_id_conflict/);
  }
  assert.equal(readEvents(f).events.length, 1);
});

test('fallada de neteja després del rename conserva committed i deixa visible el pany que no pot eliminar', t => {
  const f = setup(t), unlink = fs.unlinkSync, lock = path.join(path.dirname(f.absolute), `.${path.basename(f.absolute)}.guio.lock`);
  const mock = t.mock.method(fs, 'unlinkSync', file => {
    if (file === lock) { const error = new Error('injected cleanup denied'); error.code = 'EACCES'; throw error; }
    return unlink(file);
  });
  assert.throws(() => askQuestion({ ...f, actor: 'CODEX', question: 'Realment publicada' }), error => {
    assert.equal(error.committed, true); assert.equal(error.cleanupFailed, true); assert.deepEqual(error.cleanupCodes, ['EACCES']); return true;
  });
  mock.mock.restore();
  assert.equal(pendingQuestions(f).pending[0].question, 'Realment publicada');
  assert.equal(fs.existsSync(lock), true, 'no promet neteja impossible ni força esborrar panys'); fs.unlinkSync(lock);
});

test('neteja best effort no oculta ENOSPC principal i encara tanca descriptor i prova eliminar pany', t => {
  const f = setup(t), unlink = fs.unlinkSync, close = fs.closeSync; let closes = 0, lockAttempt = false;
  const mockFsync = t.mock.method(fs, 'fsyncSync', () => { const error = new Error('primary disk full'); error.code = 'ENOSPC'; throw error; });
  const mockClose = t.mock.method(fs, 'closeSync', fd => { closes += 1; return close(fd); });
  const mockUnlink = t.mock.method(fs, 'unlinkSync', file => {
    if (file.includes('.guio-tmp-')) { const error = new Error('secondary cleanup'); error.code = 'EACCES'; throw error; }
    if (file.endsWith('.guio.lock')) lockAttempt = true;
    return unlink(file);
  });
  assert.throws(() => say(f, 'No publicada'), error => error.code === 'ENOSPC' && error.cleanupFailed === true && error.committed !== true);
  mockFsync.mock.restore(); mockClose.mock.restore(); mockUnlink.mock.restore();
  assert.ok(closes >= 3); assert.equal(lockAttempt, true);
  assert.equal(fs.readFileSync(f.absolute, 'utf8'), BEFORE + AFTER);
});

test('destinatari, referència, esquema desconegut i duplicat físic fallen abans de write', t => {
  const f = setup(t);
  assert.throws(() => appendConversation({ ...f, action: 'handoff', actor: 'CODEX', to: 'ALL', message: 'No' }), /recipient_required/);
  assert.throws(() => say(f, 'No', { replyTo: `e_${randomUUID()}` }), /reference_missing/);
  assert.throws(() => say(f, 'No', { to: 'MARIA\n# fake' }), /actor_invalid/);
  assert.equal(fs.readFileSync(f.absolute, 'utf8'), BEFORE + AFTER);
  say(f, 'Dada');
  const valid = fs.readFileSync(f.absolute, 'utf8'), record = valid.match(/^<!-- SDP:GUIO:v2 .+$/m)[0];
  fs.writeFileSync(f.absolute, valid.replace(record, record + '\n' + record));
  assert.throws(() => readEvents(f), /duplicate_id/);
  fs.writeFileSync(f.absolute, valid.replace('SDP:GUIO:v2', 'SDP:GUIO:v3'));
  assert.throws(() => readEvents(f), /record_malformed/);
  fs.writeFileSync(f.absolute, valid); replaceRecord(f, event => ({ ...event, unexpected: true }));
  assert.throws(() => readEvents(f), /record_invalid/);
});

test('cursor suporta replay i prosa externa però refusa altre pla, canvis, supressió i reordenació d’historial', t => {
  const f = setup(t), empty = readEvents(f).cursor;
  say(f, 'Primer'); const first = readEvents(f), bytes = fs.readFileSync(f.absolute, 'utf8');
  say(f, 'Segon'); assert.deepEqual(readEvents({ ...f, after: first.cursor }).events.map(e => e.message), ['Segon']);
  assert.equal(readEvents({ ...f, after: empty }).events.length, 2);
  fs.writeFileSync(f.absolute, fs.readFileSync(f.absolute, 'utf8').replace('Text exterior íntegre.', 'Prosa nova.'));
  assert.equal(readEvents({ ...f, after: first.cursor }).events.length, 1);
  const other = setup(t); assert.throws(() => readEvents({ ...other, after: first.cursor }), /cursor_other_plan/);
  assert.throws(() => readEvents({ ...f, after: 'bad' }), /cursor_invalid/);
  replaceRecord(f, event => event.message === 'Primer' ? { ...event, message: 'Alterat' } : null);
  assert.throws(() => readEvents({ ...f, after: first.cursor }), /history_rewritten/);
  fs.writeFileSync(f.absolute, BEFORE + AFTER);
  assert.throws(() => readEvents({ ...f, after: first.cursor }), /history_rewritten/);
  fs.writeFileSync(f.absolute, bytes); say(f, 'Segon');
  const two = fs.readFileSync(f.absolute, 'utf8'), records = [...two.matchAll(/^<!-- SDP:GUIO:v2 .+$/gm)].map(m => m[0]);
  fs.writeFileSync(f.absolute, two.replace(records[0], 'PLACEHOLDER').replace(records[1], records[0]).replace('PLACEHOLDER', records[1]));
  assert.throws(() => readEvents({ ...f, after: first.cursor }), /history_rewritten/);
});

test('watch registra abans snapshot inicial i no perd l’esdeveniment en eixa finestra', async t => {
  const f = setup(t), after = readEvents(f).cursor, watcher = fakeWatcher(() => say(f, 'Entre subscripció i lectura'));
  const result = await watchEvents({ ...f, after, watch: watcher.watch, timeoutMs: 500 });
  assert.equal(result.reason, 'events'); assert.equal(result.events[0].message, 'Entre subscripció i lectura');
  assert.equal(watcher.closes, 1); assert.equal(watcher.errorListeners, 0);
});

test('watch sense cursor tampoc perd publicació entre alta del watcher i primera reconciliació', async t => {
  const f = setup(t); say(f, 'Història anterior');
  const watcher = fakeWatcher(() => say(f, 'Durant alta'));
  const result = await watchEvents({ ...f, watch: watcher.watch, timeoutMs: 200 });
  assert.equal(result.reason, 'events'); assert.deepEqual(result.events.map(e => e.message), ['Durant alta']);
  assert.equal(watcher.closes, 1);
});

test('una ràfega contínua de duplicats no reinicia el retard màxim d’entrega', async t => {
  const f = setup(t), watcher = fakeWatcher(), controller = new AbortController();
  const waiting = watchEvents({ ...f, watch: watcher.watch, timeoutMs: 2000, debounceMs: 20, signal: controller.signal });
  say(f, 'Durable'); watcher.notify();
  const interval = setInterval(() => watcher.notify(), 2);
  let deadline;
  try {
    const result = await Promise.race([waiting, new Promise(resolve => { deadline = setTimeout(() => resolve({ reason: 'starved' }), 500); })]);
    assert.equal(result.reason, 'events'); assert.equal(result.events[0].message, 'Durable');
  } finally {
    clearInterval(interval); clearTimeout(deadline); controller.abort(); await waiting.catch(() => {});
  }
  assert.equal(watcher.closes, 1);
});

test('notificacions duplicades/nul·les i ràfega es reconcilien una vegada sense prendre pany', async t => {
  const f = setup(t), watcher = fakeWatcher(), after = readEvents(f).cursor;
  const waiting = watchEvents({ ...f, after, watch: watcher.watch, timeoutMs: 1000, debounceMs: 15 });
  say(f, 'Un'); say(f, 'Dos'); watcher.notify(); watcher.notify(Buffer.from(path.basename(f.absolute)));
  watcher.notify('altre-fitxer.md');
  const result = await waiting;
  assert.deepEqual(result.events.map(e => e.message), ['Un', 'Dos']); assert.equal(watcher.closes, 1);
  assert.deepEqual(fs.readdirSync(path.dirname(f.absolute)), [path.basename(f.absolute)]);
});

test('timeout silenciós fa lectura final, cap polling i neteja watcher/listeners', async t => {
  const f = setup(t), watcher = fakeWatcher(), signal = new AbortController();
  const waiting = watchEvents({ ...f, watch: watcher.watch, timeoutMs: 25, signal: signal.signal });
  // Sense notificació: la reconciliació final evita perdre un canvi de fs.watch.
  say(f, 'Notificació perduda');
  const result = await waiting;
  assert.equal(result.reason, 'events'); assert.equal(result.events.length, 1);
  assert.equal(watcher.closes, 1); assert.equal(getEventListeners(signal.signal, 'abort').length, 0);
  const quiet = fakeWatcher();
  const start = performance.now(), timed = await watchEvents({ ...f, watch: quiet.watch, timeoutMs: 25 });
  assert.equal(timed.reason, 'timeout'); assert.deepEqual(timed.events, []); assert.ok(performance.now() - start >= 15);
  assert.equal(quiet.closes, 1);
});

test('errors, abort i cursor invàlid tanquen sempre els recursos; espera no toca pany orfe', async t => {
  const f = setup(t), watcher = fakeWatcher(), controller = new AbortController();
  const waiting = watchEvents({ ...f, watch: watcher.watch, timeoutMs: 1000, signal: controller.signal });
  controller.abort(); await assert.rejects(waiting, /guio_watch_aborted/);
  assert.equal(watcher.closes, 1); assert.equal(watcher.errorListeners, 0); assert.equal(getEventListeners(controller.signal, 'abort').length, 0);
  const broken = fakeWatcher(), error = watchEvents({ ...f, watch: broken.watch, timeoutMs: 1000 });
  broken.error(new Error('watch failed')); await assert.rejects(error, /watch failed/); assert.equal(broken.closes, 1);
  const invalid = fakeWatcher(); await assert.rejects(watchEvents({ ...f, after: 'bad', watch: invalid.watch }), /cursor_invalid/); assert.equal(invalid.closes, 1);
  const lock = path.join(path.dirname(f.absolute), `.${path.basename(f.absolute)}.guio.lock`); fs.writeFileSync(lock, 'owner');
  const quiet = await watchEvents({ ...f, timeoutMs: 0 }); assert.equal(quiet.reason, 'timeout'); assert.equal(fs.readFileSync(lock, 'utf8'), 'owner');
});

test('watch real sobre directori detecta diversos rename consecutius sense enganxar inode antic', async t => {
  const f = setup(t); let after = readEvents(f).cursor;
  for (const message of ['Primer rename', 'Segon rename']) {
    const waiting = watchEvents({ ...f, after, timeoutMs: 2000, debounceMs: 10 });
    await pause(10); say(f, message);
    const result = await waiting;
    assert.equal(result.reason, 'events'); assert.deepEqual(result.events.map(e => e.message), [message]); after = result.cursor;
  }
  const closed = await watchEvents({ ...f, after, timeoutMs: 10 }); assert.equal(closed.reason, 'timeout');
});

test('història alterada durant espera falla tancada i rutes no regulars es refusen', async t => {
  const f = setup(t); say(f, 'Original'); const after = readEvents(f).cursor, watcher = fakeWatcher();
  const waiting = watchEvents({ ...f, after, watch: watcher.watch, timeoutMs: 1000, debounceMs: 1 });
  replaceRecord(f, event => ({ ...event, message: 'Manipulat' })); watcher.notify();
  await assert.rejects(waiting, /history_rewritten/); assert.equal(watcher.closes, 1);
  const other = path.join(f.root, 'other'); fs.renameSync(f.absolute, other); fs.symlinkSync(other, f.absolute);
  assert.throws(() => readEvents(f)); await assert.rejects(watchEvents({ ...f, timeoutMs: 0 }));
});

test('FIFO amb nom de pla vàlid es refusa sense bloquejar CLI ni timeout', { skip: process.platform === 'win32' }, t => {
  const f = setup(t); fs.unlinkSync(f.absolute);
  const created = spawnSync('mkfifo', [f.absolute], { encoding: 'utf8', timeout: 2000 });
  assert.equal(created.status, 0, created.stderr);
  for (const args of [['events'], ['watch', '--timeout-ms', '1'], ['say', '--actor', 'CODEX', '--message', 'No']]) {
    const result = spawnSync(process.execPath, [path.resolve('tooling/wiki/guio-pla.mjs'), ...args, '--root', f.root, '--file', f.file], { encoding: 'utf8', timeout: 2000 });
    assert.equal(result.error, undefined, 'no arriba al timeout extern'); assert.equal(result.status, 1);
    assert.equal(JSON.parse(result.stderr).error, 'guio_regular_file_required');
  }
  assert.equal(fs.lstatSync(f.absolute).isFIFO(), true);
  assert.deepEqual(fs.readdirSync(path.dirname(f.absolute)), [path.basename(f.absolute)]);
});

test('CLI v2 real té replay, errors JSON i termina en timeout sense procés residual', async t => {
  const f = setup(t);
  const cli = args => new Promise((resolve, reject) => {
    const child = spawn(process.execPath, [path.resolve('tooling/wiki/guio-pla.mjs'), ...args, '--root', f.root, '--file', f.file], { stdio: ['ignore', 'pipe', 'pipe'] });
    let stdout = '', stderr = '';
    child.stdout.on('data', chunk => { stdout += chunk; }); child.stderr.on('data', chunk => { stderr += chunk; });
    child.once('error', reject); child.once('close', code => resolve({ code, stdout, stderr }));
  });
  const sent = await cli(['say', '--actor', 'CODEX', '--message', 'Hola equip']); assert.equal(sent.code, 0);
  const events = await cli(['events']); assert.equal(events.code, 0); const cursor = JSON.parse(events.stdout).cursor;
  const quiet = await cli(['watch', '--after', cursor, '--timeout-ms', '1']); assert.equal(quiet.code, 0); assert.equal(JSON.parse(quiet.stdout).reason, 'timeout');
  const invalid = await cli(['watch', '--timeout-ms', '-1']); assert.equal(invalid.code, 1); assert.match(invalid.stderr, /watch_time_invalid/);
  const wrong = await cli(['handoff', '--actor', 'CODEX', '--to', 'ALL', '--message', 'No']); assert.equal(wrong.code, 1);
});

const resourceError = code => Object.assign(new Error(`${code}: too many open files, watch`), { code });
const liveTimers = () => process.getActiveResourcesInfo().filter(r => r === 'Timeout').length;

test('KIT_G31 · EMFILE síncron de fs.watch passa a degradat-interval i no perd l’esdeveniment', async t => {
  const f = setup(t), after = readEvents(f).cursor; const avisos = [];
  const waiting = watchEvents({ ...f, after, watch() { throw resourceError('EMFILE'); }, intervalMs: 250, timeoutMs: 3000, onDegraded: info => avisos.push(info) });
  await pause(50); say(f, 'Durant el mode degradat');
  const result = await waiting;
  assert.equal(result.reason, 'events'); assert.equal(result.mode, 'degradat-interval'); assert.equal(result.watchError, 'EMFILE');
  assert.deepEqual(result.events.map(e => e.message), ['Durant el mode degradat']);
  assert.deepEqual(avisos, [{ watchError: 'EMFILE', intervalMs: 250 }]);
  for (const code of ['ENFILE', 'ENOSPC']) {
    const next = readEvents(f).cursor, again = watchEvents({ ...f, after: next, watch() { throw resourceError(code); }, intervalMs: 250, timeoutMs: 3000 });
    await pause(20); say(f, `Amb ${code}`);
    const out = await again; assert.equal(out.watchError, code); assert.equal(out.mode, 'degradat-interval');
  }
});

test('KIT_G31 · event error EMFILE després de l’alta tanca el watcher i entrega en mode degradat', async t => {
  const f = setup(t), after = readEvents(f).cursor, watcher = fakeWatcher(); let avisos = 0;
  const waiting = watchEvents({ ...f, after, watch: watcher.watch, intervalMs: 250, timeoutMs: 3000, onDegraded: () => { avisos += 1; } });
  watcher.error(resourceError('EMFILE'));
  await pause(30); say(f, 'Després de l’error');
  const result = await waiting;
  assert.equal(result.mode, 'degradat-interval'); assert.equal(result.watchError, 'EMFILE'); assert.equal(result.events.length, 1);
  assert.equal(watcher.closes, 1); assert.equal(watcher.errorListeners, 0); assert.equal(avisos, 1);
});

test('KIT_G31 · finestra de canvi de mode: zero pèrdues i zero duplicats', async t => {
  const f = setup(t);
  const sync = await watchEvents({ ...f, after: readEvents(f).cursor, intervalMs: 250, timeoutMs: 2000, watch() { say(f, 'Just abans del llançament'); throw resourceError('EMFILE'); } });
  assert.equal(sync.mode, 'degradat-interval'); assert.equal(sync.events.length, 1); assert.equal(readEvents({ ...f, after: sync.cursor }).events.length, 0);
  const watcher = fakeWatcher(), waiting = watchEvents({ ...f, after: sync.cursor, watch: watcher.watch, intervalMs: 250, timeoutMs: 2000 });
  say(f, 'Just abans de l’error'); watcher.error(resourceError('EMFILE'));
  const event = await waiting;
  assert.equal(event.mode, 'degradat-interval'); assert.deepEqual(event.events.map(e => e.message), ['Just abans de l’error']);
  assert.equal(readEvents({ ...f, after: event.cursor }).events.length, 0);
});

test('KIT_G31 · abort i timeout dins del mode degradat', async t => {
  const f = setup(t), after = readEvents(f).cursor, controller = new AbortController();
  const aborted = watchEvents({ ...f, after, watch() { throw resourceError('EMFILE'); }, intervalMs: 250, timeoutMs: 5000, signal: controller.signal });
  await pause(20); controller.abort(); await assert.rejects(aborted, /guio_watch_aborted/);
  assert.equal(getEventListeners(controller.signal, 'abort').length, 0);
  const quiet = await watchEvents({ ...f, after, watch() { throw resourceError('EMFILE'); }, intervalMs: 250, timeoutMs: 300 });
  assert.equal(quiet.reason, 'timeout'); assert.equal(quiet.mode, 'degradat-interval'); assert.equal(quiet.watchError, 'EMFILE'); assert.deepEqual(quiet.events, []);
});

test('KIT_G31 · els errors no recuperables continuen fallant sense mode degradat', async t => {
  const f = setup(t), after = readEvents(f).cursor; let avisos = 0;
  await assert.rejects(watchEvents({ ...f, after, watch() { throw resourceError('EACCES'); }, onDegraded: () => { avisos += 1; }, timeoutMs: 500 }), /EACCES/);
  const watcher = fakeWatcher(), waiting = watchEvents({ ...f, after, watch: watcher.watch, onDegraded: () => { avisos += 1; }, timeoutMs: 1000 });
  watcher.error(resourceError('EACCES')); await assert.rejects(waiting, /EACCES/);
  assert.equal(watcher.closes, 1); assert.equal(avisos, 0);
  await assert.rejects(watchEvents({ ...f, after, watch() { throw new Error('boom sense code'); }, timeoutMs: 500 }), /boom sense code/);
});

test('KIT_G31 · el mode degradat no deixa cap temporitzador viu', async t => {
  const f = setup(t), before = liveTimers(), controller = new AbortController();
  const events = watchEvents({ ...f, after: readEvents(f).cursor, watch() { throw resourceError('EMFILE'); }, intervalMs: 250, timeoutMs: 5000 });
  await pause(20); say(f, 'Temporitzadors'); await events;
  await watchEvents({ ...f, after: readEvents(f).cursor, watch() { throw resourceError('EMFILE'); }, intervalMs: 250, timeoutMs: 260 });
  const aborted = watchEvents({ ...f, after: readEvents(f).cursor, watch() { throw resourceError('EMFILE'); }, intervalMs: 250, timeoutMs: 5000, signal: controller.signal });
  await pause(20); controller.abort(); await assert.rejects(aborted, /guio_watch_aborted/);
  await pause(10); assert.equal(liveTimers(), before);
});

test('KIT_G31 · intervalMs fora de 250..10000 es rebutja i la CLI valida --interval-ms', async t => {
  const f = setup(t);
  for (const intervalMs of [249, 10_001, 1.5, '1000']) await assert.rejects(watchEvents({ ...f, intervalMs, timeoutMs: 0 }), /watch_time_invalid/);
  const bad = spawnSync(process.execPath, [path.resolve('tooling/wiki/guio-pla.mjs'), 'watch', '--interval-ms', '-5', '--root', f.root, '--file', f.file], { encoding: 'utf8', timeout: 4000 });
  assert.equal(bad.status, 1); assert.match(bad.stderr, /watch_time_invalid/);
  const low = spawnSync(process.execPath, [path.resolve('tooling/wiki/guio-pla.mjs'), 'watch', '--interval-ms', '100', '--timeout-ms', '1', '--root', f.root, '--file', f.file], { encoding: 'utf8', timeout: 4000 });
  assert.equal(low.status, 1); assert.match(low.stderr, /watch_time_invalid/);
  const ok = spawnSync(process.execPath, [path.resolve('tooling/wiki/guio-pla.mjs'), 'watch', '--interval-ms', '250', '--timeout-ms', '1', '--root', f.root, '--file', f.file], { encoding: 'utf8', timeout: 4000 });
  // L'entorn pot esgotar fs.watch real (Codex e_70929d5d): el camí normal es prova determinista en procés, més avall.
  assert.equal(ok.status, 0); const parsed = JSON.parse(ok.stdout); assert.equal(parsed.reason, 'timeout');
  if (Object.hasOwn(parsed, 'mode')) { assert.equal(parsed.mode, 'degradat-interval'); assert.ok(['EMFILE', 'ENFILE', 'ENOSPC'].includes(parsed.watchError)); } else assert.equal(Object.hasOwn(parsed, 'watchError'), false);
  const quiet = fakeWatcher(), normal = await watchEvents({ ...f, watch: quiet.watch, intervalMs: 250, timeoutMs: 20 });
  assert.equal(normal.reason, 'timeout'); assert.equal(Object.hasOwn(normal, 'mode'), false); assert.equal(Object.hasOwn(normal, 'watchError'), false); assert.equal(quiet.closes, 1);
});

test('KIT_G31 · CLI real amb fs.watch forçat a EMFILE avisa una sola vegada per stderr i declara el mode', async t => {
  const f = setup(t), after = readEvents(f).cursor, preload = path.join(f.root, 'preload-emfile.mjs');
  fs.writeFileSync(preload, "import fs from 'node:fs';\nfs.watch = () => { throw Object.assign(new Error('EMFILE: too many open files, watch'), { code: 'EMFILE' }); };\n");
  const child = spawn(process.execPath, ['--import', `file://${preload}`, path.resolve('tooling/wiki/guio-pla.mjs'), 'watch', '--after', after, '--timeout-ms', '4000', '--interval-ms', '250', '--root', f.root, '--file', f.file], { stdio: ['ignore', 'pipe', 'pipe'] });
  let stdout = '', stderr = '';
  child.stdout.on('data', chunk => { stdout += chunk; }); child.stderr.on('data', chunk => { stderr += chunk; });
  const closed = new Promise((resolve, reject) => { child.once('error', reject); child.once('close', resolve); });
  await pause(500); say(f, 'CLI degradada');
  assert.equal(await closed, 0);
  const lines = stderr.split('\n').filter(Boolean);
  assert.equal(lines.length, 1); assert.deepEqual(JSON.parse(lines[0]), { ok: true, warning: 'guio_watch_degradat', watchError: 'EMFILE', intervalMs: 250 });
  const result = JSON.parse(stdout);
  assert.equal(result.reason, 'events'); assert.equal(result.mode, 'degradat-interval'); assert.equal(result.watchError, 'EMFILE');
  assert.deepEqual(result.events.map(e => e.message), ['CLI degradada']);
});
