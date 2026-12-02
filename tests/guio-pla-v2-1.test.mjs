import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { createHash, randomUUID } from 'node:crypto';
import { spawn, spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import {
  appendConversation,
  askQuestion,
  buildDigest,
  detectConflicts,
  globsIntersect,
  main,
  normalizeGlobPattern,
  readEvents,
  replyQuestion,
  verifyHandoff,
} from '../tooling/wiki/guio-pla.mjs';
import { markdownProse } from '../tooling/lib/markdown-prose.mjs';

const CLI_BIN = fileURLToPath(new URL('../tooling/wiki/guio-pla.mjs', import.meta.url));
const FILE = '_wiki_de_poble/04_escriptori/261128_1639_pla_implementacio_prova.md';
const BEFORE = '# Pla\n\n## Canvis proposats\nText exterior íntegre.\n\n### 4. Guió Viu de Coordinació Atòmica (IDEA-440)\n\nText manual intacte.\n\n';
const AFTER = '<!-- SDP:SECTION pla.implementacio.s5 -->\n## Verificació\nSpans `canonics` intactes.\n\n## Vincles\n- [[00_index]]\n';
const sha = bytes => createHash('sha256').update(bytes).digest('hex');

function setup(t) {
  const root = fs.realpathSync(fs.mkdtempSync(path.join(os.tmpdir(), 'sdp-guio-v21-')));
  t.after(() => fs.rmSync(root, { recursive: true, force: true }));
  const absolute = path.join(root, FILE);
  fs.mkdirSync(path.dirname(absolute), { recursive: true });
  fs.writeFileSync(absolute, BEFORE + AFTER, { mode: 0o640 });
  return { root, file: FILE, absolute };
}

function replaceRecord(f, change) {
  fs.writeFileSync(f.absolute, fs.readFileSync(f.absolute, 'utf8').replace(/^<!-- SDP:GUIO:v([12]) ([A-Za-z0-9_-]+) -->$/gm, (whole, version, encoded) => {
    const event = JSON.parse(Buffer.from(encoded, 'base64url'));
    const next = change(event);
    return next === null ? whole : `<!-- SDP:GUIO:v${version} ${Buffer.from(JSON.stringify(next)).toString('base64url')} -->`;
  }));
}

function cli(f, args) {
  return new Promise((resolve, reject) => {
    const child = spawn(
      process.execPath,
      [CLI_BIN, ...args, '--root', f.root, '--file', f.file],
      { stdio: ['ignore', 'pipe', 'pipe'] }
    );
    let stdout = '', stderr = '';
    child.stdout.on('data', chunk => { stdout += chunk; });
    child.stderr.on('data', chunk => { stderr += chunk; });
    child.once('error', reject);
    child.once('close', code => resolve({ code, stdout, stderr }));
  });
}

test('IDEA-440 · globsIntersect és sound & complete sobre *, ?, ** i /** final, col·lapsant **/** i excloent . i ..', () => {
  assert.deepEqual(globsIntersect('src/**/*.js', 'src/data/*.ts'), { intersects: false, witness: null });
  assert.deepEqual(globsIntersect('foo*bar.js', '*.test.js'), { intersects: false, witness: null });
  // Patró amb /** final exigix >= 1 segment sota el prefix: no intersecta amb fitxers d'arrel (*)
  assert.deepEqual(globsIntersect('src/**', '*'), { intersects: false, witness: null });
  assert.deepEqual(globsIntersect('conf.d/**', '*.d'), { intersects: false, witness: null });
  assert.deepEqual(globsIntersect('tooling/**', 'tooling/**'), { intersects: true, witness: 'tooling/a' });
  assert.deepEqual(globsIntersect('**', '**'), { intersects: true, witness: 'a' });
  assert.equal(globsIntersect('foo*.js', '*.test.js').witness, 'foo.test.js');
  assert.equal(globsIntersect('src/**/*.js', 'src/data/foo/*.js').intersects, true);
  assert.equal(globsIntersect('src/**/b.js', 'src/b.js').witness, 'src/b.js');
  assert.equal(globsIntersect('tooling/tests/node-suite-manifest.json', 'tooling/**').witness, 'tooling/tests/node-suite-manifest.json');
  assert.equal(globsIntersect('src/apps/?/index.js', 'src/*/x/index.js').witness, 'src/apps/x/index.js');
  assert.equal(globsIntersect('**/x/**', '**/y/**').witness, 'x/y/a');
  assert.equal(globsIntersect('a/**', 'a/**/b/c').witness, 'a/b/c');
  // Col·lapse canònic de **/** consecutius
  assert.equal(normalizeGlobPattern('src/**/**/a.js'), 'src/**/a.js');
  // Excloure '.' i '..' com a segments POSIX sintètics encara que els patrons tinguen comodins i punts
  assert.deepEqual(globsIntersect('src/.?', 'src/?.'), { intersects: false, witness: null });
  assert.deepEqual(globsIntersect('src/.*', 'src/*.'), { intersects: true, witness: 'src/.a.' });
  assert.deepEqual(globsIntersect('src/..?', 'src/???'), { intersects: true, witness: 'src/..a' });

  for (const invalid of [
    '', '/abs/path.js', 'rel/../escape.js', './dot.js', 'trailing/', 'a//b.js',
    'win\\path.js', 'a**b/x.js', 'a***b.js', 'bad{a,b}.js', 'space .js',
    'a'.repeat(65), Array.from({ length: 17 }, () => 'a').join('/'),
  ]) {
    assert.throws(() => normalizeGlobPattern(invalid), /guio_paths_invalid/, invalid);
  }
});

test('IDEA-440 · claim/propose/release, sostre de claims i rendiment sota càrrega adversària amb comodins', t => {
  const f = setup(t);
  assert.throws(() => appendConversation({ ...f, action: 'claim', actor: 'GEMINI', message: 'Sense paths' }), /guio_paths_required/);
  assert.throws(() => appendConversation({ ...f, action: 'say', actor: 'GEMINI', message: 'Say no porta paths', paths: ['vercel.json'] }), /guio_paths_invalid/);
  assert.throws(
    () => appendConversation({ ...f, action: 'claim', actor: 'GEMINI', message: 'Massa globs', paths: Array.from({ length: 33 }, (_, i) => `f_${i}.js`) }),
    /guio_paths_invalid/
  );

  // Warmup JIT abans de mesurar cota temporal
  globsIntersect('a?b?c*/**/*.js', 'a*b?c?/**/*.js');

  appendConversation({
    ...f,
    action: 'claim',
    actor: 'CLAUDE',
    message: 'Reclame /legal i manifest de tests',
    paths: ['src/sections/legal/**', 'tooling/tests/node-suite-manifest.json'],
  });
  appendConversation({
    ...f,
    action: 'propose',
    actor: 'GEMINI',
    message: 'Propose nous tests de perímetre i CDP',
    paths: ['vercel.json', 'tooling/**/**/cdp-zoom-200-senior.mjs', 'tooling/**'],
  });

  const beforeBytes = fs.readFileSync(f.absolute);
  const c1 = detectConflicts(f);
  assert.deepEqual(fs.readFileSync(f.absolute), beforeBytes, 'detectConflicts és 100% pura i no muta bytes');
  assert.equal(c1.hasConflicts, true);
  assert.ok(c1.computeMs < 25, `detectConflicts computeMs excessiu: ${c1.computeMs} ms`);
  assert.equal(c1.conflicts.length, 1);
  assert.deepEqual(
    { actorA: c1.conflicts[0].actorA, actorB: c1.conflicts[0].actorB, witness: c1.conflicts[0].witness },
    { actorA: 'CLAUDE', actorB: 'GEMINI', witness: 'tooling/tests/node-suite-manifest.json' }
  );

  // Alliberament parcial de tooling/** (i comprovació que **/** es va normalitzar a **)
  appendConversation({ ...f, action: 'release', actor: 'GEMINI', message: 'Allibere tooling/**', paths: ['tooling/**'] });
  const c2 = detectConflicts(f);
  assert.equal(c2.hasConflicts, false);
  assert.deepEqual(c2.activeClaims.GEMINI.map(x => x.pattern), ['tooling/**/cdp-zoom-200-senior.mjs', 'vercel.json']);

  // Alliberament amb paths: [] des de l'API allibera tots els globs de l'actor
  appendConversation({ ...f, action: 'release', actor: 'CLAUDE', message: 'Carril tancat', paths: [] });
  assert.equal(detectConflicts(f).activeClaims.CLAUDE, undefined);

  // Sostre MAX_ACTIVE_GLOBS_PER_ACTOR = 64: 32 + 32 ok, el 65é falla amb guio_claims_limit
  appendConversation({ ...f, action: 'claim', actor: 'CODEX', message: 'Lot 1', paths: Array.from({ length: 32 }, (_, i) => `src/m1_${i}/?a?b?c*.js`) });
  appendConversation({ ...f, action: 'claim', actor: 'CODEX', message: 'Lot 2', paths: Array.from({ length: 32 }, (_, i) => `src/m2_${i}/?a?b?c*.js`) });
  assert.throws(
    () => appendConversation({ ...f, action: 'claim', actor: 'CODEX', message: 'Excedeix 64', paths: ['src/extra.js'] }),
    /guio_claims_limit/
  );
  // Entrada adversària amb 64 globs de CODEX vs 32 globs de GEMINI amb comodins alternats
  appendConversation({ ...f, action: 'claim', actor: 'GEMINI', message: 'Lot adv', paths: Array.from({ length: 30 }, (_, i) => `src/g_${i}/*x?y?z*.js`) });
  const cAdv = detectConflicts(f);
  assert.ok(cAdv.computeMs < 50, `Càrrega adversària 64x32 ha tardat ${cAdv.computeMs} ms`);
});

test('IDEA-440 · digest gestiona absorció per handoff encadenat, evita auto-absorció de MARIA, talla per code points i allibera paths de handoff absorbit', t => {
  const f = setup(t);
  const q1 = askQuestion({ ...f, actor: 'CODEX', question: 'Puc tancar torn?' });
  const q2 = askQuestion({ ...f, actor: 'GEMINI', question: 'Quin següent bloc?' });
  replyQuestion({ ...f, actor: 'MARIA', id: q1.id, message: 'Sí, via documentada.' });

  // Handoff h1 absorbit mitjançant un NOU handoff encadenat de CLAUDE cap a MARIA amb replyTo: h1.id
  const h1 = appendConversation({
    ...f,
    action: 'handoff',
    actor: 'GEMINI',
    to: 'CLAUDE',
    message: 'Kit Perímetre llest 🚀'.repeat(10),
    paths: ['vercel.json'],
    artifact: { path: 'kits/g28.patch', sha256: 'a'.repeat(64) },
  });
  const hChain = appendConversation({
    ...f,
    action: 'handoff',
    actor: 'CLAUDE',
    to: 'MARIA',
    replyTo: h1.id,
    message: 'Absorbit i reempaquetat cap a desplegament 🚀🚀🚀',
    paths: ['vercel.json'],
  });

  // Handoff emés per MARIA cap a CODEX: un aclariment posterior de MARIA NO l'auto-absorbeix abans que CODEX responga
  const hFromMaria = appendConversation({
    ...f,
    action: 'handoff',
    actor: 'MARIA',
    to: 'CODEX',
    message: 'Revisa este manifest',
  });
  appendConversation({ ...f, action: 'say', actor: 'MARIA', to: 'CODEX', replyTo: hFromMaria.id, message: 'Nota addicional de MARIA' });

  const d = buildDigest({ ...f, tail: 3 });
  assert.deepEqual(d.pendingQuestions.map(q => q.id), [q2.id]);
  // h1 està absorbit (pel handoff encadenat de CLAUDE); hChain i hFromMaria continuen pendents d'absorció
  assert.deepEqual(d.unabsorbedHandoffs.map(h => h.id), [hChain.id, hFromMaria.id]);
  // Com que h1 està absorbit, els seus paths ('vercel.json') ja no generen fals conflicte entre GEMINI i CLAUDE!
  assert.equal(d.conflicts.length, 0);
  // Cap lone surrogate UTF-16 al JSON serialitzat quan es tallen emojis fora del BMP
  const jsonText = JSON.stringify(d);
  assert.equal(jsonText, jsonText.toWellFormed());
  assert.equal(d.tailEvents.length, 3);
  assert.equal(buildDigest({ ...f, tail: 0 }).tailEvents.length, 0);
  assert.throws(() => buildDigest({ ...f, tail: -1 }), /guio_tail_invalid/);
  assert.throws(() => buildDigest({ ...f, tail: 101 }), /guio_tail_invalid/);

  // Quan MARIA absorbeix hChain (on l'emissor era CLAUDE != MARIA), sí que queda absorbit
  appendConversation({ ...f, action: 'say', actor: 'MARIA', to: 'CLAUDE', replyTo: hChain.id, message: 'Validat per direcció.' });
  assert.deepEqual(buildDigest(f).unabsorbedHandoffs.map(h => h.id), [hFromMaria.id]);
});

test('IDEA-440 · verifyHandoff certifica SHA-256 real, refusa symlink/hardlink/FIFO/arrel invàlida i main() no contamina process.exitCode', { skip: process.platform === 'win32' }, async t => {
  const f = setup(t);
  const kitsDir = path.join(f.root, 'kits');
  fs.mkdirSync(kitsDir, { recursive: true });
  const patchPath = path.join(kitsDir, 'entrega.patch');
  const content = Buffer.from('diff --git a/x b/x\n+hola\n', 'utf8');
  fs.writeFileSync(patchPath, content);
  const realHash = sha(content);

  const hOk = appendConversation({
    ...f,
    action: 'handoff',
    actor: 'GEMINI',
    to: 'CLAUDE',
    message: 'Entrega amb hash real',
    artifact: { path: 'kits/entrega.patch', sha256: realHash },
  });

  const v1 = verifyHandoff({ ...f, id: hOk.id });
  assert.equal(v1.verified, true);
  assert.equal(v1.reason, 'match');
  assert.equal(v1.bytes, content.length);

  // Alteració d'1 byte -> hash_mismatch; invocació programàtica a main() NO muta process.exitCode
  fs.writeFileSync(patchPath, Buffer.from('diff --git a/x b/x\n+alterat\n', 'utf8'));
  const prevExitCode = process.exitCode;
  const chunks = [];
  const origWrite = process.stdout.write;
  process.stdout.write = (chunk) => { chunks.push(String(chunk)); return true; };
  try {
    const mainRes = await main(['verify-handoff', '--root', f.root, '--file', f.file, '--id', hOk.id]);
    assert.equal(mainRes.verified, false);
    assert.equal(mainRes.reason, 'hash_mismatch');
    assert.equal(process.exitCode, prevExitCode, 'main() programàtic no ha de mutar process.exitCode');
  } finally {
    process.stdout.write = origWrite;
  }

  // Fitxer esborrat -> missing
  fs.unlinkSync(patchPath);
  assert.equal(verifyHandoff({ ...f, id: hOk.id }).reason, 'missing');

  // Symlink en destinació -> guio_artifact_symlink
  const secretFile = path.join(f.root, 'secret.txt');
  fs.writeFileSync(secretFile, content);
  fs.symlinkSync(secretFile, patchPath);
  assert.throws(() => verifyHandoff({ ...f, id: hOk.id }), /guio_artifact_symlink/);
  fs.unlinkSync(patchPath);

  // Symlink en directori intermedi -> guio_artifact_symlink
  const realDir = path.join(f.root, 'real_kits');
  fs.mkdirSync(realDir, { recursive: true });
  fs.writeFileSync(path.join(realDir, 'entrega.patch'), content);
  fs.rmdirSync(kitsDir);
  fs.symlinkSync(realDir, kitsDir);
  assert.throws(() => verifyHandoff({ ...f, id: hOk.id }), /guio_artifact_symlink/);
  fs.unlinkSync(kitsDir);
  fs.mkdirSync(kitsDir, { recursive: true });

  // Hardlink -> guio_artifact_regular_file_required
  fs.linkSync(secretFile, patchPath);
  assert.throws(() => verifyHandoff({ ...f, id: hOk.id }), /guio_artifact_regular_file_required/);
  fs.unlinkSync(patchPath);

  // FIFO -> guio_artifact_regular_file_required sense bloquejar
  const fifoRes = spawnSync('mkfifo', [patchPath], { encoding: 'utf8', timeout: 2000 });
  assert.equal(fifoRes.status, 0);
  assert.throws(() => verifyHandoff({ ...f, id: hOk.id }), /guio_artifact_regular_file_required/);
  fs.unlinkSync(patchPath);

  // Arrel d'artefacte invàlida -> guio_artifact_root_invalid
  assert.throws(() => verifyHandoff({ ...f, id: hOk.id, artifactRoot: 'relativa/no/valida' }), /guio_artifact_root_invalid/);
  assert.throws(() => verifyHandoff({ ...f, id: hOk.id, artifactRoot: path.join(f.root, 'inexistent') }), /guio_artifact_root_invalid/);
  assert.throws(() => verifyHandoff({ ...f, id: hOk.id, artifactRoot: secretFile }), /guio_artifact_root_invalid/);

  for (const badPath of ['', '../secret.txt', '/etc/passwd', 'kits//entrega.patch', 'kits/./entrega.patch', 'kits/']) {
    assert.throws(
      () => appendConversation({ ...f, action: 'handoff', actor: 'GEMINI', to: 'CLAUDE', message: 'Bad', artifact: { path: badPath, sha256: realHash } }),
      /guio_artifact_invalid/,
      badPath
    );
  }
});

test('IDEA-440 · escapament de %% i ~~~, registres corromputs en disc (fromRecord) i CLI complet', async t => {
  const f = setup(t);
  const extArtifacts = fs.realpathSync(fs.mkdtempSync(path.join(os.tmpdir(), 'sdp-ext-art-')));
  t.after(() => fs.rmSync(extArtifacts, { recursive: true, force: true }));
  const kitFile = path.join(extArtifacts, 'kit/SHA256SUMS');
  fs.mkdirSync(path.dirname(kitFile), { recursive: true });
  fs.writeFileSync(kitFile, 'contingut verificat\n');
  const kitSha = sha(fs.readFileSync(kitFile));

  const id = `e_${randomUUID()}`;
  const first = appendConversation({
    ...f,
    id,
    action: 'handoff',
    actor: 'GEMINI',
    to: 'CLAUDE',
    message: 'SQL RAISE %% no menja seccions\n~~~sh\necho no-fence\n~~~',
    paths: ['vercel.json', 'firebase.json'],
    artifact: { sha256: kitSha, path: 'kit/SHA256SUMS' },
  });
  const second = appendConversation({
    ...f,
    id,
    action: 'handoff',
    actor: 'GEMINI',
    to: 'CLAUDE',
    message: 'SQL RAISE %% no menja seccions\n~~~sh\necho no-fence\n~~~',
    paths: ['firebase.json', 'vercel.json'],
    artifact: { path: 'kit/SHA256SUMS', sha256: kitSha },
  });
  assert.equal(first.replayed, false);
  assert.equal(second.replayed, true);

  // Verificar que %% i ~~~ queden escapats i no s'empassen ## Verificació ni ## Vincles en stripComments / markdownProse
  const docText = fs.readFileSync(f.absolute, 'utf8') + '\n<!-- comentari posterior %% innocent -->\n';
  const strippedObsidian = docText.replace(/%%[^]*?%%/g, '');
  assert.ok(strippedObsidian.includes('## Verificació'), '%% dins un missatge mai ha d’eliminar ## Verificació');
  assert.ok(strippedObsidian.includes('## Vincles'), '%% dins un missatge mai ha d’eliminar ## Vincles');
  const prose = markdownProse(docText, { preserveInlineCode: true });
  assert.ok(prose.includes('## Verificació'), '~~~ dins un missatge mai ha d’obrir fence que oculte encapçalaments');

  // Validació estricta fromRecord: true davant manipulació directa a disc
  const cleanSnapshot = fs.readFileSync(f.absolute, 'utf8');
  for (const mutateRecord of [
    ev => ({ ...ev, paths: ['vercel.json', 'firebase.json'] }), // desordenats
    ev => ({ ...ev, paths: ['firebase.json', 'firebase.json'] }), // duplicats
    ev => ({ ...ev, paths: [] }), // buit en disc
    ev => ({ ...ev, action: 'claim', paths: undefined }), // claim sense paths
    ev => ({ ...ev, action: 'say' }), // say amb paths/artifact
    ev => ({ ...ev, artifact: { path: 'kit/SHA256SUMS', sha256: kitSha.toUpperCase() } }), // majúscules
  ]) {
    fs.writeFileSync(f.absolute, cleanSnapshot);
    replaceRecord(f, mutateRecord);
    assert.throws(() => readEvents(f), /guio_record_invalid/);
  }
  fs.writeFileSync(f.absolute, cleanSnapshot);

  // Errors d'arguments CLI (paths amb element buit, artifact incomplet, say amb --paths)
  assert.notEqual((await cli(f, ['claim', '--actor', 'CODEX', '--message', 'M', '--paths', 'a.js,,b.js'])).code, 0);
  assert.notEqual((await cli(f, ['handoff', '--actor', 'CODEX', '--to', 'CLAUDE', '--message', 'M', '--artifact-path', 'kit/SHA256SUMS'])).code, 0);
  assert.notEqual((await cli(f, ['say', '--actor', 'CODEX', '--message', 'M', '--paths', 'a.js'])).code, 0);

  // CLI exit codes en verify-handoff: 0 quan coincideix, 1 quan hash_mismatch
  assert.equal((await cli(f, ['verify-handoff', '--id', id, '--artifact-root', extArtifacts])).code, 0);
  fs.writeFileSync(kitFile, 'corromput\n');
  const badRes = await cli(f, ['verify-handoff', '--id', id, '--artifact-root', extArtifacts]);
  assert.equal(badRes.code, 1);
  assert.equal(JSON.parse(badRes.stdout).reason, 'hash_mismatch');
});

test('KIT_G13 · decodeCursor (events i watch --after) falla de forma determinista amb cursorReason per a les 8 causes', async t => {
  const f = setup(t);
  appendConversation({ ...f, action: 'say', actor: 'GEMINI', to: 'MARIA', message: 'Primer esdeveniment' });
  const ev = readEvents(f);

  const b64 = (obj) => Buffer.from(JSON.stringify(obj), 'utf8').toString('base64url');
  const validCursorObj = JSON.parse(Buffer.from(ev.cursor, 'base64url').toString('utf8'));

  const casos = [
    ['', /guio_cursor_invalid/, 'empty'],
    ['a'.repeat(1025), /guio_cursor_invalid/, 'too_long'],
    ['cursor!invàlid', /guio_cursor_invalid/, 'invalid_encoding'],
    [Buffer.from('{malformed', 'utf8').toString('base64url'), /guio_cursor_invalid/, 'malformed_json'],
    [b64({ schema: 'sdp.guio.cursor.v99', plan: validCursorObj.plan, count: 0, hash: validCursorObj.hash }), /guio_cursor_invalid/, 'invalid_schema'],
    [b64({ ...validCursorObj, plan: 'f'.repeat(64) }), /guio_cursor_other_plan/, 'other_plan'],
    [b64({ ...validCursorObj, count: 999 }), /guio_history_rewritten/, 'count_out_of_range'],
    [b64({ ...validCursorObj, hash: '0'.repeat(64) }), /guio_history_rewritten/, 'prefix_hash_mismatch'],
  ];

  for (const [after, errRe, expectedReason] of casos) {
    assert.throws(
      () => readEvents({ ...f, after }),
      (err) => errRe.test(err.message) && err.cursorReason === expectedReason,
      expectedReason
    );
    const cliRes = await cli(f, ['events', '--after', after]);
    assert.equal(cliRes.code, 1);
    const errJson = JSON.parse(cliRes.stderr);
    assert.equal(errJson.ok, false);
    assert.match(errJson.error, errRe);
    assert.equal(errJson.cursorReason, expectedReason);
  }

  // watch --after invàlid falla immediatament sense esperar timeoutMs
  const watchRes = await cli(f, ['watch', '--after', '{dolent}', '--timeout-ms', '5000']);
  assert.equal(watchRes.code, 1);
  assert.equal(JSON.parse(watchRes.stderr).cursorReason, 'invalid_encoding');
});
