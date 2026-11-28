import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import os from 'node:os';
import { execFileSync, spawnSync } from 'node:child_process';
import childProcess from 'node:child_process';
import { syncBuiltinESMExports } from 'node:module';
import { fileURLToPath } from 'node:url';
import { checkIntersection, parseDiff, parseStatus, main } from '../tooling/gates/porta-interseccio-viu.mjs';

const SCRIPT = fileURLToPath(new URL('../tooling/gates/porta-interseccio-viu.mjs', import.meta.url));
const env = { PATH: process.env.PATH, LC_ALL: 'C', GIT_CONFIG_NOSYSTEM: '1', GIT_CONFIG_GLOBAL: '/dev/null', GIT_TERMINAL_PROMPT: '0' };
const git = (root, ...args) => execFileSync('git', ['-c', 'core.hooksPath=/dev/null', '-C', root, ...args], { env, encoding: 'utf8', stdio: ['ignore', 'pipe', 'pipe'] }).trim();
function put(root, name, text = 'changed\n') { const p = path.join(root, name); fs.mkdirSync(path.dirname(p), { recursive: true }); fs.writeFileSync(p, text); }
function fixture(t) {
  const root = fs.realpathSync.native(fs.mkdtempSync(path.join(os.tmpdir(), 'sdp-idea439-')));
  const donor = path.join(root, 'donor repo'), live = path.join(root, 'live repo'); fs.mkdirSync(donor);
  git(donor, 'init', '-q', '--initial-branch=main'); git(donor, 'config', 'user.name', 'Synthetic fixture'); git(donor, 'config', 'user.email', 'fixture@example.invalid');
  put(donor, 'same.txt', 'base\n'); put(donor, 'old name.txt', 'rename content\n'); put(donor, '.gitignore', 'ignored*\nblocked/\n');
  git(donor, 'add', '-A'); git(donor, 'commit', '-qm', 'synthetic base'); const base = git(donor, 'rev-parse', 'HEAD');
  git(root, 'clone', '-q', '--shared', donor, live);
  t.after(() => fs.rmSync(root, { recursive: true, force: true }));
  const commit = () => { git(donor, 'add', '-A'); git(donor, 'commit', '-qm', 'synthetic incoming'); return git(donor, 'rev-parse', 'HEAD'); };
  return { root, donor, live, base, commit, check(head) { return checkIntersection({ live, base, head }); } };
}
test('clean live and unrelated unstaged work are allowed without changing Git state', t => {
  const f = fixture(t); put(f.donor, 'same.txt'); const h = f.commit(); put(f.live, 'unrelated.txt');
  const before = git(f.live, 'status', '--porcelain=v1'); const r = f.check(h);
  assert.equal(r.allowed, true); assert.equal(git(f.live, 'status', '--porcelain=v1'), before); assert.equal(git(f.live, 'rev-parse', 'HEAD'), f.base);
});
test('unstaged same path is refused', t => { const f = fixture(t); put(f.donor, 'same.txt'); const h = f.commit(); put(f.live, 'same.txt', 'live\n'); assert.equal(f.check(h).allowed, false); });
test('staged unrelated work is refused because reconciler resets the whole index', t => {
  const f = fixture(t); put(f.donor, 'same.txt'); const h = f.commit(); put(f.live, 'other.txt'); git(f.live, 'add', 'other.txt');
  assert.ok(f.check(h).conflicts.some(x => x.reason === 'staged_work_would_be_reset'));
});
test('untracked and ignored incoming endpoints are refused', t => {
  for (const name of ['new.txt', 'ignored-secret.txt']) {
    const f = fixture(t); put(f.donor, name); if (name.startsWith('ignored')) git(f.donor, 'add', '-f', name); const h = f.commit(); put(f.live, name, 'live only\n');
    assert.equal(f.check(h).allowed, false);
  }
});
test('directory/file ancestry collides but plain string prefixes do not', t => {
  const f = fixture(t); put(f.donor, 'new/child.txt'); const h = f.commit(); put(f.live, 'new'); assert.equal(f.check(h).allowed, false);
  fs.unlinkSync(path.join(f.live, 'new')); put(f.live, 'newer'); assert.equal(f.check(h).allowed, true);
});
test('ignored directory barrier is not silently omitted', t => { const f = fixture(t); put(f.donor, 'blocked/child.txt'); git(f.donor, 'add', '-f', 'blocked/child.txt'); const h = f.commit(); put(f.live, 'blocked/local'); assert.equal(f.check(h).allowed, false); });
test('an empty directory absent from Git status cannot receive an incoming file', t => {
  const f = fixture(t); put(f.donor, 'empty-block'); const h = f.commit(); fs.mkdirSync(path.join(f.live, 'empty-block'));
  assert.equal(git(f.live, 'status', '--porcelain=v1'), ''); assert.ok(f.check(h).conflicts.some(x => x.reason === 'live_target_directory'));
});
test('rename detects both the old and new endpoints', t => {
  const f = fixture(t); fs.renameSync(path.join(f.donor, 'old name.txt'), path.join(f.donor, 'new name.txt')); const h = f.commit();
  put(f.live, 'old name.txt', 'live old\n'); let r = f.check(h); assert.equal(r.allowed, false); assert.ok(r.incomingPaths.includes('old name.txt')); assert.ok(r.incomingPaths.includes('new name.txt'));
  fs.writeFileSync(path.join(f.live, 'old name.txt'), 'rename content\n'); put(f.live, 'new name.txt'); assert.equal(f.check(h).allowed, false);
});
test('incoming deletion intersects a local edit and a local deletion', t => {
  const f = fixture(t); fs.unlinkSync(path.join(f.donor, 'same.txt')); const h = f.commit(); put(f.live, 'same.txt'); assert.equal(f.check(h).allowed, false); fs.unlinkSync(path.join(f.live, 'same.txt')); assert.equal(f.check(h).allowed, false);
});
test('spaces, tabs, newline and literal backslash stay exact NUL-delimited paths', t => {
  const f = fixture(t), name = 'space tab\tline\nback\\slash.txt'; put(f.donor, name); const h = f.commit(); put(f.live, name);
  const r = f.check(h); assert.equal(r.allowed, false); assert.ok(r.incomingPaths.includes(name)); assert.ok(r.dirtyPaths.includes(name));
});
test('case and canonical Unicode aliases fail conservatively', t => {
  const f = fixture(t); put(f.donor, 'Incoming.txt'); put(f.donor, 'caf\u00e9.txt'); const h = f.commit(); put(f.live, 'incoming.txt'); put(f.live, 'cafe\u0301.txt');
  assert.ok(f.check(h).conflicts.some(x => x.reason === 'structural_or_case_unicode_alias'));
});
test('symlink parent never follows outside and incoming symlink modes fail', t => {
  const f = fixture(t); put(f.donor, 'new/child.txt'); const h = f.commit(); const outside = path.join(f.root, 'outside'); fs.mkdirSync(outside); put(outside, 'canary', 'unchanged'); fs.symlinkSync(outside, path.join(f.live, 'new'));
  assert.ok(f.check(h).conflicts.some(x => x.reason === 'live_symlink')); assert.equal(fs.readFileSync(path.join(outside, 'canary'), 'utf8'), 'unchanged');
  const g = fixture(t); fs.symlinkSync('/nonexistent-synthetic-target', path.join(g.donor, 'link')); const gh = g.commit(); assert.ok(g.check(gh).conflicts.some(x => x.reason === 'unsupported_tree_mode'));
});
test('missing refs, non-root live and non-base HEAD fail closed', t => {
  const f = fixture(t); put(f.donor, 'same.txt'); const h = f.commit(); assert.throws(() => f.check('no-such-ref'), /git_command_failed/);
  assert.throws(() => checkIntersection({ live: path.join(f.live, '.git'), base: f.base, head: h }));
  assert.throws(() => checkIntersection({ live: f.live, base: h, head: h }), /live_head_not_base/);
});
test('non-UTF8 porcelain filenames cannot become a partial green', t => {
  assert.throws(() => parseStatus(Buffer.concat([Buffer.from('?? invalid-'), Buffer.from([0xff, 0])])), /encoded data|encoding|UTF-8/i);
  const f = fixture(t); put(f.donor, 'same.txt'); const h = f.commit(); const invalid = Buffer.concat([Buffer.from(f.live + '/invalid-'), Buffer.from([0xff])]);
  try { fs.writeFileSync(invalid, 'own fixture'); }
  catch (error) { assert.ok(['EPERM', 'EINVAL', 'EILSEQ'].includes(error.code), error.message); return; } // host FS may prohibit invalid byte names (APFS: EILSEQ)
  assert.throws(() => f.check(h), /encoded data|encoding|UTF-8/i);
});
test('a clean live hardlink cannot expose an outside inode to the reconciler', t => {
  const f = fixture(t); put(f.donor, 'same.txt'); const h = f.commit(); const outside = path.join(f.root, 'outside'); fs.writeFileSync(outside, 'base\n'); fs.unlinkSync(path.join(f.live, 'same.txt')); fs.linkSync(outside, path.join(f.live, 'same.txt'));
  assert.ok(f.check(h).conflicts.some(x => x.reason === 'live_hardlink')); assert.equal(fs.readFileSync(outside, 'utf8'), 'base\n');
});
test('actual unmerged stages anywhere are refused', t => {
  const f = fixture(t); put(f.donor, 'same.txt'); const h = f.commit(); const blob = git(f.live, 'rev-parse', f.base + ':same.txt');
  execFileSync('git', ['-C', f.live, 'update-index', '--index-info'], { env, input: [1, 2, 3].map(stage => '100644 ' + blob + ' ' + stage + '\tconflict.txt\n').join('') });
  assert.ok(f.check(h).conflicts.some(x => x.reason === 'unmerged_index'));
});
for (const mutation of ['status', 'ref']) test('concurrent ' + mutation + ' change invalidates the capture', t => {
  const f = fixture(t); put(f.donor, 'same.txt'); const h = f.commit(); git(f.live, 'update-ref', 'refs/heads/incoming', h);
  const original = childProcess.execFileSync; let changed = false;
  const mock = t.mock.method(childProcess, 'execFileSync', (command, args, options) => {
    const result = original(command, args, options);
    if (!changed && command === 'git' && args.includes('status')) { changed = true; if (mutation === 'status') put(f.live, 'new concurrent.txt'); else original('git', ['-C', f.live, 'update-ref', 'refs/heads/incoming', f.base], { env }); }
    return result;
  });
  syncBuiltinESMExports();
  try { assert.throws(() => f.check('incoming'), /concurrent_git_state_change/); assert.ok(changed); }
  finally { mock.mock.restore(); syncBuiltinESMExports(); }
});
test('repository clean/process filters are refused before status executes them', t => {
  const f = fixture(t); put(f.donor, 'same.txt'); const h = f.commit(); git(f.live, 'config', 'filter.synthetic.clean', 'never-execute-fixture'); assert.throws(() => f.check(h), /local_git_filters_unsupported/);
});
for (const kind of ['include', 'worktree']) test('effective Git filters via ' + kind + ' cannot bypass the read-only guard', t => {
  const f = fixture(t); put(f.donor, 'same.txt'); const h = f.commit();
  if (kind === 'include') { const config = path.join(f.root, 'included filter config'); fs.writeFileSync(config, '[filter "synthetic"]\n clean = never-execute-fixture\n'); git(f.live, 'config', 'include.path', config); }
  else { git(f.live, 'config', 'extensions.worktreeConfig', 'true'); git(f.live, 'config', '--worktree', 'filter.synthetic.clean', 'never-execute-fixture'); }
  assert.throws(() => f.check(h), /local_git_filters_unsupported/);
});
for (const flag of ['--assume-unchanged', '--skip-worktree']) test('index hiding flag ' + flag + ' cannot conceal a dirty incoming path', t => {
  const f = fixture(t); put(f.donor, 'same.txt'); const h = f.commit(); git(f.live, 'update-index', flag, 'same.txt'); put(f.live, 'same.txt', 'hidden local edit\n');
  assert.throws(() => f.check(h), /hidden_index_flags_unsupported/);
});
test('help documents capture-only semantics without opening a repository', () => {
  const out = { text: '', write(s) { this.text += s; } }; assert.equal(main(['--help'], out), 0); assert.match(out.text, /captura acotada/); assert.match(out.text, /no executa/);
});
test('strict parser handles rename/copy endpoints and conflict records', () => {
  assert.deepEqual(parseDiff(Buffer.from('R100\0old name\0new name\0C075\0source\0copy\0')).map(x => x.path), ['old name', 'new name', 'source', 'copy']);
  assert.deepEqual(parseStatus(Buffer.from('R  new\0old\0')).map(x => x.path), ['new', 'old']);
  assert.equal(parseStatus(Buffer.from('UU conflict\0'))[0].unmerged, true);
});
test('malformed/truncated/unknown/ambiguous porcelain is refused', () => {
  for (const input of [' M path', 'ZZ path\0', 'R  dest\0', '  path\0', ' M ../outside\0', '?? /absolute\0']) assert.throws(() => parseStatus(Buffer.from(input)));
  for (const input of ['M\0', 'R100\0old\0', 'Z\0path\0', 'R101\0a\0b\0', 'M\0a/../b\0']) assert.throws(() => parseDiff(Buffer.from(input)));
});
test('CLI rejects missing/duplicate/unknown flags and returns a JSON refusal', () => {
  for (const args of [[], ['--viu', '/tmp'], ['--viu', '/tmp', '--viu', '/tmp'], ['--apply']]) { const out = { text: '', write(s) { this.text += s; } }; assert.equal(main(args, out), 2); assert.equal(JSON.parse(out.text).allowed, false); }
});
test('real CLI exits 0 for disjoint and 1 for intersection without executing a reconciler', t => {
  const f = fixture(t); put(f.donor, 'same.txt'); const h = f.commit();
  const run = () => spawnSync(process.execPath, [SCRIPT, '--viu', f.live, '--base', f.base, '--head', h], { env, encoding: 'utf8', timeout: 20000 });
  let r = run(); assert.equal(r.status, 0, r.stdout + r.stderr); put(f.live, 'same.txt'); r = run(); assert.equal(r.status, 1, r.stdout + r.stderr); assert.equal(JSON.parse(r.stdout).allowed, false);
});
