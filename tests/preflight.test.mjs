import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import os from 'node:os';
import { spawnSync } from 'node:child_process';
import { pathToFileURL, fileURLToPath } from 'node:url';
import { auditaPreflight } from '../tooling/preflight.mjs';

const CLI = fileURLToPath(new URL('../tooling/preflight.mjs', import.meta.url));
const put = (root, relative, text = 'export const value = 1;') => {
  const absolute = path.join(root, relative);
  fs.mkdirSync(path.dirname(absolute), { recursive: true });
  fs.writeFileSync(absolute, text);
  return absolute;
};
function fixture(t) {
  const home = fs.realpathSync(fs.mkdtempSync(path.join(os.tmpdir(), 'sdp-preflight-test-')));
  const root = path.join(home, 'root');
  fs.mkdirSync(root);
  put(root, '.agents/AGENTS.md', '# Synthetic marker');
  t.after(() => fs.rmSync(home, { recursive: true, force: true }));
  return { root, home, outside: path.join(home, 'outside') };
}
const seam = overrides => new Proxy(fs, { get(target, key) { return key in overrides ? overrides[key] : target[key]; } });
const inspect = (root, options = {}) => {
  // Policy discovery is restricted to synthetic metadata. Audit selection still uses root.
  process.env.SDP_ARREL = root;
  return auditaPreflight({ root, gitStatus: () => '', ...options });
};
const errorCode = code => Object.assign(new Error(code), { code });

test('import preflight és inert: només càrrega de la seua font, sense política o inspecció', t => {
  const { root } = fixture(t);
  const script = `import fs from 'node:fs';import path from 'node:path';import {fileURLToPath} from 'node:url';import {syncBuiltinESMExports} from 'node:module';const source=${JSON.stringify(CLI)};let calls=0;for(const name of ['lstatSync','statSync','realpathSync','readdirSync','readFileSync','openSync']){const original=fs[name];fs[name]=(...args)=>{const file=args[0] instanceof URL?fileURLToPath(args[0]):args[0];if(typeof file==='string'&&path.resolve(file)===source)return original(...args);calls++;throw Error('unexpected filesystem call')}}syncBuiltinESMExports();await import(${JSON.stringify(pathToFileURL(CLI).href)});console.log(JSON.stringify({calls}));`;
  const run = spawnSync(process.execPath, ['--input-type=module', '-e', script], { cwd: root, env: { ...process.env, SDP_ARREL: root }, encoding: 'utf8' });
  assert.equal(run.status, 0, run.stderr);
  assert.deepEqual(JSON.parse(run.stdout), { calls: 0 });
});

test('BROSSA mira noms regulars abans EXT i no llig backups ni amplia regla a directoris', async t => {
  const { root } = fixture(t);
  put(root, 'inside.js');
  for (const suffix of ['bak', 'old', 'new', 'copy', 'tmp', 'orig', 'final', 'final2', 'v3']) put(root, `draft.js.${suffix}`, 'PRIVATE_BACKUP_BYTES');
  put(root, 'folder.old/inside.js');
  let backupOpens = 0;
  const report = await inspect(root, { fsImpl: seam({ openSync(file, flags) { if (/draft\.js\./.test(file)) backupOpens++; return fs.openSync(file, flags); } }) });
  assert.equal(report.exitCode, 1);
  assert.equal(report.errors.filter(x => x.startsWith('BROSSA:')).length, 9);
  assert.equal(backupOpens, 0);
  assert.equal(report.coverage.contentChecked, 2);
  assert.equal(report.coverage.complete, true);
  assert.ok(!report.errors.some(x => x.includes('BROSSA: folder.old')));
});

test('links de fitxer/directori no lligen germans externs i mantenen els germans segurs', async t => {
  const { root, outside } = fixture(t);
  put(root, 'inside.js', '// TODO safe fixture');
  const target = put(outside, 'outside.js', '// TODO outside must never be read');
  fs.symlinkSync(target, path.join(root, 'external-file.js'));
  fs.symlinkSync(outside, path.join(root, 'external-directory'), 'dir');
  const opened = [];
  const report = await inspect(root, { fsImpl: seam({ openSync(file, flags) { opened.push(file); return fs.openSync(file, flags); } }) });
  assert.equal(report.exitCode, 1);
  assert.equal(report.coverage.refusedLinks, 2);
  assert.equal(report.coverage.contentChecked, 1);
  assert.equal(report.coverage.complete, false);
  assert.ok(opened.every(file => !file.includes('external-')));
  assert.ok(report.avisos.some(x => x.includes('inside.js')));
  assert.ok(!report.avisos.some(x => x.includes('outside')));
});

test('Ledger absent continua opcional i els avisos Git conserven severitat', async t => {
  const { root } = fixture(t);
  put(root, 'inside.js');
  const report = await inspect(root, { gitStatus: () => '?? inside.js\n?? new-directory/\n' });
  assert.equal(report.exitCode, 0);
  assert.equal(report.coverage.complete, true);
  assert.equal(report.avisos.filter(x => x.startsWith('SENSE LLIBRE')).length, 1);
});

test('Ledger filelink es refusa abans de llegir-ne el cos', async t => {
  const { root, outside } = fixture(t);
  put(root, 'inside.js');
  const target = put(outside, 'ledger.md', 'PRIVATE_LEDGER');
  fs.symlinkSync(target, path.join(root, '.agents/LEDGER.md'));
  const opened = [];
  const report = await inspect(root, { fsImpl: seam({ openSync(file, flags) { opened.push(file); return fs.openSync(file, flags); } }) });
  assert.equal(report.exitCode, 1);
  assert.ok(report.errors.some(x => x.startsWith('LINK: .agents/LEDGER.md')));
  assert.ok(!opened.some(file => file.endsWith('LEDGER.md')));
  assert.equal(report.coverage.contentChecked, 1);
});

test('Ledger parentlink .agents no es travessa i el germà segur encara es revisa', async t => {
  const { root, outside } = fixture(t);
  fs.rmSync(path.join(root, '.agents'), { recursive: true });
  put(outside, 'LEDGER.md', 'PRIVATE_LEDGER');
  fs.symlinkSync(outside, path.join(root, '.agents'), 'dir');
  put(root, 'safe.js', '// TODO safe');
  const opened = [];
  const report = await inspect(root, { fsImpl: seam({ openSync(file, flags) { opened.push(file); return fs.openSync(file, flags); } }) });
  assert.equal(report.exitCode, 1);
  assert.equal(report.coverage.contentChecked, 1);
  assert.ok(report.errors.some(x => x.startsWith('LINK: .agents')));
  assert.ok(!opened.some(file => file.includes('.agents')));
});

test('IOfail d’entrada no abandona germans i IOfail de subdirectori queda explícit', async t => {
  const { root } = fixture(t);
  put(root, 'a-unreadable.js'); put(root, 'z-safe.js', '// TODO safe'); put(root, 'blocked/inside.js');
  const report = await inspect(root, { fsImpl: seam({
    lstatSync(file) { if (file.endsWith('a-unreadable.js')) throw errorCode('EACCES'); return fs.lstatSync(file); },
    readdirSync(file) { if (file.endsWith('/blocked')) throw errorCode('EACCES'); return fs.readdirSync(file); }
  }) });
  assert.equal(report.exitCode, 1);
  assert.equal(report.coverage.contentChecked, 1);
  assert.equal(report.coverage.complete, false);
  assert.ok(report.errors.some(x => x.includes('a-unreadable.js') && x.includes('EACCES')));
  assert.ok(report.errors.some(x => x.includes('blocked') && x.includes('EACCES')));
  assert.ok(report.avisos.some(x => x.includes('z-safe.js')));
});

test('read/close IO queda no-verda, tanca descriptors i encara processa el germà', async t => {
  const { root } = fixture(t);
  put(root, 'a-fails.js'); put(root, 'z-safe.js');
  const descriptors = new Map(), closed = [];
  const report = await inspect(root, { fsImpl: seam({
    openSync(file, flags) { const fd = fs.openSync(file, flags); descriptors.set(fd, file); return fd; },
    readFileSync(fd, encoding) { if (descriptors.get(fd)?.endsWith('a-fails.js')) throw errorCode('EIO'); return fs.readFileSync(fd, encoding); },
    closeSync(fd) { closed.push(descriptors.get(fd)); return fs.closeSync(fd); }
  }) });
  assert.equal(report.exitCode, 1);
  assert.equal(report.coverage.contentChecked, 1);
  assert.equal(report.coverage.complete, false);
  assert.equal(closed.length, 2);
});

test('Ledger observat que desapareix abans open és IO, no absència opcional', async t => {
  const { root } = fixture(t);
  put(root, '.agents/LEDGER.md', 'inside.js'); put(root, 'inside.js');
  const report = await inspect(root, { fsImpl: seam({ openSync(file, flags) { if (file.endsWith('LEDGER.md')) throw errorCode('ENOENT'); return fs.openSync(file, flags); } }) });
  assert.equal(report.exitCode, 1);
  assert.ok(report.errors.some(x => x.includes('LEDGER.md') && x.includes('ENOENT')));
  assert.equal(report.coverage.complete, false);
});

test('Ledger vist durant walk requerix lectura encara que després desaparega leaf o parent', async t => {
  for (const mode of ['leaf', 'parent']) {
    const { root } = fixture(t);
    put(root, '.agents/LEDGER.md', 'inside.js'); put(root, 'inside.js');
    let seen = 0, ledgerOpens = 0;
    const report = await inspect(root, { fsImpl: seam({
      lstatSync(file) {
        const info = fs.lstatSync(file);
        if (file === path.join(root, '.agents/LEDGER.md') && ++seen === 1) {
          if (mode === 'leaf') fs.unlinkSync(file);
          else fs.rmSync(path.join(root, '.agents'), { recursive: true });
        }
        return info;
      },
      openSync(file, flags) { if (file.endsWith('LEDGER.md')) ledgerOpens++; return fs.openSync(file, flags); }
    }) });
    assert.equal(report.exitCode, 1, mode);
    assert.equal(report.coverage.complete, false, mode);
    assert.equal(report.coverage.contentChecked, 1, mode);
    assert.equal(ledgerOpens, 0, mode);
    assert.ok(report.errors.some(x => x.includes('LEDGER.md') && x.includes('ENOENT')), mode);
  }
});

test('exclusions SSOT i ocults es podan abans qualsevol lstat, open o descens', async t => {
  const { root, outside } = fixture(t);
  put(root, 'inside.js');
  fs.mkdirSync(outside, { recursive: true });
  const excluded = ['90_arxiu_historic', 'node_modules', 'dist-natiu', 'android', 'ios', '.secret'];
  for (const name of excluded) fs.symlinkSync(outside, path.join(root, name), 'dir');
  const touched = [];
  const report = await inspect(root, { fsImpl: seam({ lstatSync(file) { if (excluded.includes(path.basename(file))) touched.push(file); return fs.lstatSync(file); } }) });
  assert.equal(report.exitCode, 0);
  assert.equal(report.coverage.excludedEntries, excluded.length);
  assert.equal(report.coverage.contentChecked, 1);
  assert.equal(touched.length, 0);
});

test('special entry FIFO-seam i source hardlink no arriben a open', async t => {
  const { root } = fixture(t);
  put(root, 'pipe.js'); const original = put(root, 'first.js');
  fs.linkSync(original, path.join(root, 'second.js'));
  put(root, 'safe.js');
  const opened = [];
  const report = await inspect(root, { fsImpl: seam({
    lstatSync(file) { const info = fs.lstatSync(file); return file.endsWith('pipe.js') ? { ...info, isFile: () => false, isDirectory: () => false, isSymbolicLink: () => false } : info; },
    openSync(file, flags) { opened.push(path.basename(file)); return fs.openSync(file, flags); }
  }) });
  assert.equal(report.exitCode, 1);
  assert.equal(report.coverage.refusedNonregular, 3);
  assert.deepEqual(opened, ['safe.js']);
  assert.equal(report.coverage.contentChecked, 1);
});

test('VERI/DEUTE/empty i Ledger regular continuen avisos no bloquejants', async t => {
  const { root } = fixture(t);
  put(root, 'logs.js', 'console.log(1); debugger; // TODO FIXME XXX HACK');
  put(root, 'empty.css', '  '); put(root, '.agents/LEDGER.md', 'logs.js');
  const report = await inspect(root, { gitStatus: () => '?? logs.js\n?? unlisted.js\n' });
  assert.equal(report.exitCode, 0);
  assert.equal(report.coverage.complete, true);
  for (const prefix of ['VERÍ', 'DEUTE SILENCIAT', 'BUIT', 'SENSE LLIBRE']) assert.equal(report.avisos.filter(x => x.startsWith(prefix)).length, 1);
});

test('diagnòstics acotats conserven comptatge/error encara que superen el límit de mostra', async t => {
  const { root } = fixture(t);
  for (let index = 0; index < 120; index++) put(root, `file${index}.bak`);
  const report = await inspect(root);
  assert.equal(report.exitCode, 1);
  assert.equal(report.coverage.errorCount, 120);
  assert.equal(report.errors.length, 100);
  assert.equal(report.coverage.contentChecked, 0);
});

test('CLI usa cwd físic de fixture i Git local, mai l’arrel descoberta per triar arbre', t => {
  const { root, outside } = fixture(t);
  put(root, 'draft.js.bak', 'BODY_NOT_READ'); put(root, 'inside.js');
  put(outside, '.agents/AGENTS.md', '# Different policy root'); put(outside, 'not-audited.js', '// TODO forbidden target');
  const init = spawnSync('git', ['init', '-q', root], { encoding: 'utf8' });
  assert.equal(init.status, 0, init.stderr);
  const run = spawnSync(process.execPath, [CLI], { cwd: root, env: { ...process.env, SDP_ARREL: outside, GIT_CONFIG_GLOBAL: '/dev/null', GIT_CONFIG_NOSYSTEM: '1' }, encoding: 'utf8' });
  assert.equal(run.status, 1, run.stderr);
  assert.match(run.stderr, /BROSSA: draft\.js\.bak/);
  assert.ok(!run.stdout.includes('✔ Net'));
  assert.ok(!run.stderr.includes('not-audited.js'));
  assert.match(run.stdout, /1 fitxers revisats/);
});
