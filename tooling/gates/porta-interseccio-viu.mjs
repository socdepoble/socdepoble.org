#!/usr/bin/env node
/** IDEA-439: read-only, fail-closed prerequisite; never runs reconcilia_viu.py.
 * Exit 0: disjoint at this capture only; 1: conflict/unsafe state; 2: invalid input or Git/IO failure.
 * No allowlist: overlapping live work needs a separately reviewed CAS seam, then a fresh check.
 */
import fs from 'node:fs';
import path from 'node:path';
import { execFileSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import { fileURLToPath } from 'node:url';

const MAX_BUFFER = 32 * 1024 * 1024;
const hash = bytes => createHash('sha256').update(bytes).digest('hex');
const decode = bytes => new TextDecoder('utf-8', { fatal: true }).decode(bytes);
const fold = p => p.normalize('NFC').toUpperCase().toLowerCase().normalize('NFC');
const related = (a, b) => a === b || a.startsWith(b + '/') || b.startsWith(a + '/');
const fail = message => { throw new Error(message); };
function pathname(raw, directory = false) {
  const p = directory && raw.endsWith('/') ? raw.slice(0, -1) : raw;
  if (!p || p.startsWith('/') || p.includes('\0') || p.split('/').some(x => !x || x === '.' || x === '..')) fail('noncanonical_git_path');
  return p;
}
function records(bytes) {
  if (!Buffer.isBuffer(bytes)) fail('git_output_not_bytes');
  if (!bytes.length) return [];
  if (bytes.at(-1) !== 0) fail('unterminated_git_output');
  return decode(bytes.subarray(0, -1)).split('\0');
}
export function parseDiff(bytes) {
  const input = records(bytes), out = [];
  for (let i = 0; i < input.length;) {
    const status = input[i++];
    if (!/^(?:[ADMT]|[RC][0-9]{1,3})$/.test(status)) fail('unsupported_diff_status');
    if (/^[RC]/.test(status) && Number(status.slice(1)) > 100) fail('invalid_diff_score');
    if (i >= input.length) fail('missing_diff_path');
    out.push({ status, path: pathname(input[i++]) });
    if (/^[RC]/.test(status)) {
      if (i >= input.length) fail('missing_diff_rename_endpoint');
      out.push({ status, path: pathname(input[i++]) });
    }
  }
  return out;
}
export function parseStatus(bytes) {
  const input = records(bytes), out = [];
  const unmerged = new Set(['DD', 'AU', 'UD', 'UA', 'DU', 'AA', 'UU']);
  for (let i = 0; i < input.length;) {
    const row = input[i++];
    if (row.length < 4 || row[2] !== ' ') fail('invalid_porcelain_record');
    const xy = row.slice(0, 2);
    if (!['??', '!!'].includes(xy) && !/^[ MADRCUT][ MADRCUT]$/.test(xy)) fail('unsupported_porcelain_status');
    if (xy === '  ') fail('clean_porcelain_record');
    const p = pathname(row.slice(3), ['??', '!!'].includes(xy));
    out.push({ xy, path: p, unmerged: unmerged.has(xy) || xy.includes('U'), staged: !['??', '!!'].includes(xy) && xy[0] !== ' ' });
    if (xy.includes('R') || xy.includes('C')) {
      if (i >= input.length) fail('missing_status_rename_endpoint');
      out.push({ xy, path: pathname(input[i++]), unmerged: false, staged: true });
    }
  }
  return out;
}
function tree(bytes) {
  const out = new Map();
  for (const row of records(bytes)) {
    const tab = row.indexOf('\t');
    if (tab < 0) fail('invalid_tree_record');
    const header = row.slice(0, tab), p = pathname(row.slice(tab + 1));
    const m = /^(\d{6}) (blob|commit) ([a-f0-9]{40}|[a-f0-9]{64})$/.exec(header);
    if (!m || out.has(p)) fail('invalid_tree_entry');
    out.set(p, m[1]);
  }
  return out;
}
function visibleIndex(bytes) {
  for (const row of records(bytes)) {
    const tab = row.indexOf('\t');
    if (tab < 0 || !/^[HSMRCK?hsmrck?] \d{6} (?:[a-f0-9]{40}|[a-f0-9]{64}) [0-3]$/.test(row.slice(0, tab))) fail('invalid_index_record');
    pathname(row.slice(tab + 1));
    if (row[0] === 'S' || /[a-z]/.test(row[0])) fail('hidden_index_flags_unsupported');
  }
}
function git(root, args, acceptMissing = false) {
  try {
    return execFileSync('git', ['--no-optional-locks', '--no-pager', '-c', 'core.fsmonitor=false', '-c', 'core.untrackedCache=false', '-C', root, ...args], {
      encoding: null, maxBuffer: MAX_BUFFER, timeout: 15000, stdio: ['ignore', 'pipe', 'pipe'],
      env: { PATH: process.env.PATH, SYSTEMROOT: process.env.SYSTEMROOT, LC_ALL: 'C', GIT_CONFIG_NOSYSTEM: '1', GIT_CONFIG_GLOBAL: '/dev/null', GIT_OPTIONAL_LOCKS: '0', GIT_TERMINAL_PROMPT: '0' }
    });
  } catch (error) {
    if (acceptMissing && error.status === 1) return Buffer.alloc(0);
    fail('git_command_failed:' + args[0] + ':' + (error.code || error.status || 'unknown'));
  }
}
function line(bytes) {
  const s = decode(bytes);
  if (!s.endsWith('\n')) fail('unterminated_git_line');
  return s.slice(0, -1);
}
function oid(root, ref) {
  if (typeof ref !== 'string' || !ref || ref.includes('\0')) fail('invalid_ref');
  const value = line(git(root, ['rev-parse', '--verify', '--end-of-options', ref + '^{commit}']));
  if (!/^(?:[a-f0-9]{40}|[a-f0-9]{64})$/.test(value)) fail('ambiguous_commit_oid');
  return value;
}
function physicalObstruction(root, p) {
  let current = root;
  const parts = p.split('/');
  for (let i = 0; i < parts.length; i++) {
    current = path.join(current, parts[i]);
    let st;
    try { st = fs.lstatSync(current); }
    catch (error) { if (error.code === 'ENOENT') return null; throw error; }
    if (st.isSymbolicLink()) return 'live_symlink';
    if (st.isFile() && st.nlink !== 1) return 'live_hardlink';
    if (i < parts.length - 1 && !st.isDirectory()) return 'live_parent_not_directory';
    if (i === parts.length - 1 && st.isDirectory()) return 'live_target_directory';
    if (i === parts.length - 1 && !st.isFile() && !st.isDirectory()) return 'live_nonregular';
  }
  return null;
}
export function checkIntersection({ live, base, head }) {
  const root = fs.realpathSync.native(live);
  if (!fs.lstatSync(root).isDirectory()) fail('live_not_directory');
  const top = line(git(root, ['rev-parse', '--path-format=absolute', '--show-toplevel']));
  if (fs.realpathSync.native(top) !== root) fail('live_must_be_worktree_root');
  // Avoid executing repository-owned clean/process filters during Git status.
  if (git(root, ['config', '--includes', '--name-only', '--get-regexp', '^filter\\.'], true).length) fail('local_git_filters_unsupported');
  const baseOid = oid(root, base), headOid = oid(root, head), beforeHead = oid(root, 'HEAD');
  if (beforeHead !== baseOid) fail('live_head_not_base');
  const delta = git(root, ['diff', '--no-ext-diff', '--no-textconv', '--find-renames', '--find-copies', '--name-status', '-z', baseOid, headOid, '--']);
  const changes = parseDiff(delta), paths = [...new Set(changes.map(x => x.path))].sort();
  const beforeTree = tree(git(root, ['ls-tree', '-r', '-z', baseOid]));
  const afterTree = tree(git(root, ['ls-tree', '-r', '-z', headOid]));
  const statusArgs = ['status', '--porcelain=v1', '-z', '--untracked-files=all', '--ignored=matching', '--ignore-submodules=all', '--renames'];
  const indexArgs = ['ls-files', '--stage', '-v', '-z'];
  const firstIndex = git(root, indexArgs); visibleIndex(firstIndex);
  const firstStatus = git(root, statusArgs), dirty = parseStatus(firstStatus), conflicts = [];
  for (const p of paths) {
    for (const t of [beforeTree, afterTree]) if (t.has(p) && !['100644', '100755'].includes(t.get(p))) conflicts.push({ incoming: p, dirty: null, reason: 'unsupported_tree_mode' });
    const obstruction = physicalObstruction(root, p);
    if (obstruction) conflicts.push({ incoming: p, dirty: p, reason: obstruction });
    for (const d of dirty) if (related(fold(p), fold(d.path))) conflicts.push({ incoming: p, dirty: d.path, reason: p === d.path ? 'intersection' : 'structural_or_case_unicode_alias' });
  }
  const aliases = new Map();
  for (const p of paths) { const k = fold(p); if (aliases.has(k) && aliases.get(k) !== p) conflicts.push({ incoming: p, dirty: aliases.get(k), reason: 'incoming_case_unicode_alias' }); else aliases.set(k, p); }
  // reconcilia_viu.py resets the entire index; preserve staged work even outside the delta.
  for (const d of dirty) if (d.unmerged || d.staged) conflicts.push({ incoming: null, dirty: d.path, reason: d.unmerged ? 'unmerged_index' : 'staged_work_would_be_reset' });
  const finalStatus = git(root, statusArgs), finalHead = oid(root, 'HEAD');
  const finalIndex = git(root, indexArgs); visibleIndex(finalIndex);
  if (!firstStatus.equals(finalStatus) || !firstIndex.equals(finalIndex) || finalHead !== beforeHead || oid(root, base) !== baseOid || oid(root, head) !== headOid) fail('concurrent_git_state_change');
  return {
    schema: 'sdp.interseccio-viu.v1', allowed: conflicts.length === 0, live: root, base: baseOid, head: headOid,
    liveHead: beforeHead, capturedAt: new Date().toISOString(), deltaSHA256: hash(delta), statusSHA256: hash(firstStatus), indexSHA256: hash(firstIndex),
    incomingPaths: paths, dirtyPaths: [...new Set(dirty.map(x => x.path))].sort(), conflicts,
    policy: 'Exact and ancestor intersections, ignored/untracked, both rename endpoints, staged/unmerged index, symlinks and conservative NFC/case folding.',
    limits: ['Read-only capture, not a lock or filesystem transaction. Re-run immediately before reconciliation; any later writer invalidates this receipt.', 'No reconciliation, CAS seam approval, authority or deployment is performed.', 'Submodule payloads are not inspected; changed gitlink/symlink modes are refused.', 'Unicode folding is conservative, not proof of every filesystem alias. Non-UTF8 Git output is refused.']
  };
}
export function main(argv = process.argv.slice(2), io = process.stdout) {
  if (argv.length === 1 && ['--help', '--ajuda'].includes(argv[0])) {
    io.write('Ús: node tooling/gates/porta-interseccio-viu.mjs --viu ARREL --base BASE --head H\nNomés lectura. JSON: allowed=true/exit0 és captura acotada sense intersecció; exit1 conflicte; exit2 refús Git/IO/ús.\nRepetix immediatament abans de reconciliar; no executa reconcilia_viu.py ni aprova cap costura CAS.\n');
    return 0;
  }
  try {
    const options = {};
    for (let i = 0; i < argv.length; i++) {
      const key = argv[i];
      if (!['--viu', '--base', '--head'].includes(key) || options[key] !== undefined || !argv[i + 1] || argv[i + 1].startsWith('--')) fail('usage: --viu ROOT --base BASE --head H');
      options[key] = argv[++i];
    }
    if (Object.keys(options).length !== 3) fail('usage: --viu ROOT --base BASE --head H');
    const report = checkIntersection({ live: options['--viu'], base: options['--base'], head: options['--head'] });
    io.write(JSON.stringify(report, null, 2) + '\n');
    return report.allowed ? 0 : 1;
  } catch (error) { io.write(JSON.stringify({ schema: 'sdp.interseccio-viu.v1', allowed: false, error: error.message }) + '\n'); return 2; }
}
if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) process.exitCode = main();
