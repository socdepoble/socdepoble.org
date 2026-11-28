#!/usr/bin/env node
/** Standalone legacy preflight: cwd is its explicit root, not a release hook. */
import fs from 'node:fs';
import path from 'node:path';
import { execFileSync } from 'node:child_process';
import { pathToFileURL } from 'node:url';

const LEGACY_EXCLUSIONS = ['node_modules', 'dist', '.git', 'vendor', '.brain-reports', '.gemini'];
const EXT = new Set(['.js', '.jsx', '.mjs', '.cjs', '.ts', '.tsx', '.css', '.scss', '.html']);
const BROSSA = /\.(bak|old|new|copy|tmp|orig|final\d?|v\d+)$/i;
const VERI = /\b(console\.log|debugger)\b/;
const DEUTE = /\b(TODO|FIXME|XXX|HACK)\b/;
const MAX_DIAGNOSTICS = 100;
const printable = value => String(value).replace(/[\u0000-\u001f\u007f]/g, '?').slice(0, 240);
const sameFile = (a, b) => a.dev === b.dev && a.ino === b.ino && a.size === b.size
  && a.mtimeMs === b.mtimeMs && a.ctimeMs === b.ctimeMs && a.nlink === b.nlink;
const regular = info => info.isFile() && !info.isSymbolicLink() && info.nlink === 1;

/** Read-only inspection of one explicit root; fsImpl/gitStatus are fixture seams. */
export async function auditaPreflight({ root = process.cwd(), fsImpl = fs, gitStatus } = {}) {
  const absoluteRoot = path.resolve(root);
  const errors = [], avisos = [];
  const coverage = { filenameChecked: 0, contentChecked: 0, directoriesChecked: 0,
    excludedEntries: 0, refusedLinks: 0, refusedNonregular: 0, ioErrors: 0,
    errorCount: 0, warningCount: 0, incompleteCount: 0 };
  const fail = (code, rel, operation, error, incomplete = true) => {
    coverage.errorCount++;
    if (incomplete) coverage.incompleteCount++;
    if (code === 'LINK') coverage.refusedLinks++;
    else if (code === 'NONREGULAR') coverage.refusedNonregular++;
    else if (code === 'IO') coverage.ioErrors++;
    if (errors.length < MAX_DIAGNOSTICS) errors.push(`${code}: ${printable(rel || '.')} — ${operation}${error ? ` (${printable(error.code || error.message || 'error')})` : ''}.`);
  };
  const warn = message => {
    coverage.warningCount++;
    if (avisos.length < MAX_DIAGNOSTICS) avisos.push(message);
  };
  // Loading the existing policy invokes arrel's metadata discovery, only on explicit inspection.
  // Its discovered root is never used to choose this audit's tree.
  let exclusions;
  try {
    const { EXCLOSOS } = await import('./lib/arrel.mjs');
    exclusions = new Set([...EXCLOSOS, ...LEGACY_EXCLUSIONS]);
  } catch (error) { fail('IO', 'tooling/lib/arrel.mjs', 'càrrega de la política', error); }
  let rootIdentity, ledgerObserved = false;
  if (exclusions) try {
    const identity = fsImpl.lstatSync(absoluteRoot);
    if (identity.isSymbolicLink()) fail('LINK', '.', 'arrel física requerida');
    else if (!identity.isDirectory()) fail('NONREGULAR', '.', 'arrel no és directori');
    else if (fsImpl.realpathSync(absoluteRoot) !== absoluteRoot) fail('LINK', '.', 'pare simbòlic de l’arrel');
    else rootIdentity = identity;
  } catch (error) { fail('IO', '.', 'lstat/realpath de l’arrel', error); }

  function parents(relative, optional = false) {
    let current = absoluteRoot, optionalAncestor = false;
    try {
      const info = fsImpl.lstatSync(current);
      if (info.isSymbolicLink() || fsImpl.realpathSync(current) !== absoluteRoot) { fail('LINK', '.', 'arrel substituïda'); return false; }
      if (!info.isDirectory() || info.dev !== rootIdentity.dev || info.ino !== rootIdentity.ino) { fail('NONREGULAR', '.', 'identitat de l’arrel canviada'); return false; }
      const parts = relative.split('/').slice(0, -1);
      for (let index = 0; index < parts.length; index++) {
        current = path.join(current, parts[index]);
        optionalAncestor = true;
        const parent = fsImpl.lstatSync(current), rel = parts.slice(0, index + 1).join('/');
        if (parent.isSymbolicLink()) { fail('LINK', rel, 'pare simbòlic'); return false; }
        if (!parent.isDirectory()) { fail('NONREGULAR', rel, 'pare no és directori'); return false; }
      }
      return true;
    } catch (error) {
      if (optional && optionalAncestor && error.code === 'ENOENT') return false;
      fail('IO', relative, 'comprovació dels pares', error); return false;
    }
  }

  function readRegular(relative, optional = false) {
    const previousErrors = coverage.errorCount;
    if (!parents(relative, optional)) return optional && previousErrors === coverage.errorCount ? { missing: true } : null;
    const absolute = path.join(absoluteRoot, relative);
    let fd, observed = false;
    try {
      const named = fsImpl.lstatSync(absolute);
      observed = true;
      if (named.isSymbolicLink()) { fail('LINK', relative, 'lectura refusada'); return null; }
      if (!regular(named)) { fail('NONREGULAR', relative, 'contingut requerix fitxer regular nlink1'); return null; }
      if (!Number.isInteger(fs.constants.O_NOFOLLOW)) { fail('IO', relative, 'O_NOFOLLOW no disponible'); return null; }
      fd = fsImpl.openSync(absolute, fs.constants.O_RDONLY | fs.constants.O_NOFOLLOW | fs.constants.O_NONBLOCK);
      const opened = fsImpl.fstatSync(fd);
      if (!regular(opened) || !sameFile(named, opened)) { fail('NONREGULAR', relative, 'fitxer substituït abans de llegir'); return null; }
      if (!parents(relative)) return null;
      const raw = fsImpl.readFileSync(fd, 'utf8');
      if (!parents(relative)) return null;
      const last = fsImpl.fstatSync(fd), after = fsImpl.lstatSync(absolute);
      if (!regular(last) || !regular(after) || !sameFile(opened, last) || !sameFile(opened, after)) { fail('NONREGULAR', relative, 'fitxer canviat durant la lectura'); return null; }
      return { raw };
    } catch (error) {
      if (optional && error.code === 'ENOENT' && !observed) return { missing: true };
      fail('IO', relative, 'lectura confinada', error); return null;
    } finally {
      if (fd !== undefined) {
        try { fsImpl.closeSync(fd); } catch (error) { fail('IO', relative, 'tancament del descriptor', error); }
      }
    }
  }

  function walk(relative = '') {
    if (relative && !parents(relative)) return;
    const absolute = path.join(absoluteRoot, relative);
    let entries;
    try {
      const before = fsImpl.lstatSync(absolute);
      if (before.isSymbolicLink()) { fail('LINK', relative, 'directori simbòlic'); return; }
      if (!before.isDirectory() || !relative && (before.dev !== rootIdentity.dev || before.ino !== rootIdentity.ino)) { fail('NONREGULAR', relative, 'directori requerit o arrel substituïda'); return; }
      entries = fsImpl.readdirSync(absolute).sort();
      const after = fsImpl.lstatSync(absolute);
      if (after.isSymbolicLink() || !after.isDirectory() || before.dev !== after.dev || before.ino !== after.ino) { fail('NONREGULAR', relative, 'directori substituït'); return; }
      coverage.directoriesChecked++;
    } catch (error) { fail('IO', relative, 'enumeració del directori', error); return; }
    for (const name of entries) {
      if (exclusions.has(name) || (name.startsWith('.') && name !== '.agents')) { coverage.excludedEntries++; continue; }
      const rel = relative ? `${relative}/${name}` : name;
      if (!parents(rel)) continue;
      let info;
      try { info = fsImpl.lstatSync(path.join(absoluteRoot, rel)); }
      catch (error) { fail('IO', rel, 'lstat de l’entrada', error); continue; }
      if (rel === '.agents/LEDGER.md') ledgerObserved = true;
      if (info.isSymbolicLink()) { fail('LINK', rel, 'entrada simbòlica refusada'); continue; }
      if (info.isDirectory()) { walk(rel); continue; }
      if (!info.isFile()) { fail('NONREGULAR', rel, 'entrada no regular refusada'); continue; }
      coverage.filenameChecked++;
      if (BROSSA.test(rel)) {
        coverage.errorCount++;
        if (errors.length < MAX_DIAGNOSTICS) errors.push(`BROSSA: ${printable(rel)} — fitxer provisional al repositori.`);
      }
      if (!EXT.has(path.extname(name))) continue;
      const read = readRegular(rel);
      if (!read) continue;
      coverage.contentChecked++;
      if (VERI.test(read.raw)) warn(`VERÍ (Avís): console.log o debugger a ${printable(rel)}. (Revisar si cal).`);
      if (DEUTE.test(read.raw)) warn(`DEUTE SILENCIAT (Avís): TODO/FIXME a ${printable(rel)} — o es resol ara o va al Llibre d'Obra.`);
      if (!read.raw.trim()) warn(`BUIT: ${printable(rel)} està buit. És brossa?`);
    }
  }

  if (rootIdentity) {
    walk();
    const ledger = readRegular('.agents/LEDGER.md', !ledgerObserved);
    try {
      const status = (gitStatus || (() => execFileSync('git', ['status', '--porcelain'], { cwd: absoluteRoot, encoding: 'utf8', env: { ...process.env, GIT_OPTIONAL_LOCKS: '0' } })))();
      if (typeof status !== 'string') throw new TypeError('estat Git no textual');
      const fresh = status.split('\n').filter(line => line.startsWith('??'))
        .map(line => line.slice(3).trim()).filter(file => file && !file.endsWith('/'));
      if (ledger) for (const file of fresh) {
        if (!(ledger.raw || '').includes(file)) warn(`SENSE LLIBRE (Avís): «${printable(file)}» és nou i no consta al LEDGER.md.`);
      }
    } catch (error) { fail('IO', '.', 'Git no disponible o error al llegir l’estat', error); }
  }
  return { errors, avisos, coverage: { ...coverage, complete: coverage.incompleteCount === 0 },
    exclusions: exclusions ? [...exclusions].sort() : [], hiddenPolicy: 'Dot names excluded except .agents',
    exitCode: coverage.errorCount ? 1 : 0 };
}

export async function main() {
  const report = await auditaPreflight();
  console.log(`\n[PORTA D'OBRA] ${report.coverage.contentChecked} fitxers revisats.`);
  console.log(`Cobertura: ${report.coverage.filenameChecked} noms; ${report.coverage.excludedEntries} entrades excloses; ${report.coverage.incompleteCount} refusades/errors de cobertura.`);
  console.log(`Exclusions: ${report.exclusions.join(', ')}; noms ocults excepte .agents.`);
  if (report.coverage.warningCount) {
    console.log('\n--- AVISOS (No bloquejants) ---');
    report.avisos.forEach(message => console.warn('  ⚠ ' + message));
    if (report.coverage.warningCount > report.avisos.length) console.warn(`  … ${report.coverage.warningCount - report.avisos.length} avisos addicionals.`);
  }
  if (report.exitCode) {
    console.log('\n--- ERRORS CRÍTICS ---');
    report.errors.forEach(message => console.error('  ✗ ' + message));
    console.error(`\nBARRICADA: ${report.coverage.errorCount} problemes greus. Cap pedra ix fins que estiga net.`);
  } else console.log('\n✔ Net d\'errors greus dins de la cobertura declarada. Es pot posar la pedra.\n');
  return report.exitCode;
}
if (process.argv[1] && pathToFileURL(path.resolve(process.argv[1])).href === import.meta.url) process.exitCode = await main();
