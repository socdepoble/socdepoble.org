#!/usr/bin/env node
/** Escriptures cooperatives del Llibre Mestre i ESTAT: pany curt, CAS,
 * temporal al mateix directori, fsync de dades i directori, rename atòmic.
 * Els editors externs han d'usar este CLI/API; no és un bloqueig del sistema OS.
 * CLI: --root DIR --file RUTA --input CANDIDAT --expected-sha256 HASH
 * El candidat es prepara abans d'adquirir el pany: mai retindre'l durant xarxa.
 */
import fs from 'node:fs';
import path from 'node:path';
import { createHash, randomUUID } from 'node:crypto';
import { isUtf8 } from 'node:buffer';
import { esMain, CAMINS } from '../lib/arrel.mjs';
import { markdownProse } from '../lib/markdown-prose.mjs';

export const DOCUMENTS_PROTEGITS = Object.freeze([
  `${CAMINS.escriptori}/03_llibre_mestre_tasques_i_idees.md`, '.agents/ESTAT.md',
]);
export const empremtaDocument = text => createHash('sha256').update(text).digest('hex');
const linies = text => text.split(/\r\n|\n|\r/).length;
function idees(text) {
  const ids = new Map();
  for (const line of markdownProse(text, { preserveInlineCode: true }).split('\n')) {
    if (!/^ {0,3}#{1,6}[ \t]+/.test(line)) continue;
    for (const match of line.matchAll(/\bIDEA-\d+\b/g)) ids.set(match[0], (ids.get(match[0]) || 0) + 1);
  }
  return ids;
}
export function comprovaAntiTruncament(abans, despres) {
  if (typeof abans !== 'string' || typeof despres !== 'string' || !despres.trim() || despres.includes('\0')) throw new Error('Document buit o invàlid');
  if (Buffer.byteLength(despres) <= Buffer.byteLength(abans) * 0.9) throw new Error('Anti-truncament: cal conservar més del 90% dels bytes');
  if (linies(despres) < linies(abans) * 0.9) throw new Error('Anti-truncament: pèrdua de més del 10% de les línies');
  const nous = idees(despres);
  for (const [id, count] of idees(abans)) if ((nous.get(id) || 0) < count) throw new Error(`Anti-truncament: capçalera ${id} perduda`);
}
function lligRegular(file) {
  const fd = fs.openSync(file, fs.constants.O_RDONLY | fs.constants.O_NOFOLLOW | fs.constants.O_NONBLOCK);
  try {
    const stat = fs.fstatSync(fd);
    if (!stat.isFile() || stat.nlink !== 1) throw new Error('El document ha de ser un fitxer regular sense hardlinks');
    const bytes = fs.readFileSync(fd);
    if (!isUtf8(bytes)) throw new Error('El document ha de tindre UTF-8 vàlid');
    return { text: bytes.toString('utf8'), stat };
  } finally { fs.closeSync(fd); }
}
/** `transforma` és síncrona, només càlcul local; un retorn Promise es rebutja.
 * Amb un candidat preparat cal expectedHash (evita perdre edicions concurrents).
 */
export function actualitzaDocumentAtomic(root, rel, transforma, { expectedHash } = {}) {
  if (!DOCUMENTS_PROTEGITS.includes(rel)) throw new Error('Ruta fora dels dos documents protegits');
  const base = fs.realpathSync(root), file = path.join(base, rel), parent = path.dirname(file);
  if (fs.realpathSync(parent) !== parent) throw new Error('Directori del document amb symlink');
  const lock = path.join(parent, `.${path.basename(file)}.sdp-write.lock`);
  let lockFd;
  try { lockFd = fs.openSync(lock, 'wx', 0o600); }
  catch (error) {
    if (error.code === 'EEXIST') throw new Error(`Document ocupat: ${rel}. Torna a intentar-ho; si persistix, comprova el propietari de ${lock} abans de recuperar-lo.`);
    throw error;
  }
  let tmp, committed = false, primaryError;
  try {
    fs.writeFileSync(lockFd, `${process.pid}\n`);
    const before = lligRegular(file), beforeHash = empremtaDocument(before.text);
    if (expectedHash !== undefined && expectedHash !== beforeHash) throw new Error('CAS: preimatge caducada; torna a llegir i fusionar');
    if (typeof transforma !== 'function' && expectedHash === undefined) throw new Error('Cal expectedHash per a un candidat preparat');
    const next = typeof transforma === 'function' ? transforma(before.text) : transforma;
    comprovaAntiTruncament(before.text, next);
    if (next === before.text) return { changed: false, hash: beforeHash };
    tmp = path.join(parent, `.${path.basename(file)}.sdp-tmp-${randomUUID()}`);
    const fd = fs.openSync(tmp, 'wx', before.stat.mode & 0o777);
    try { fs.fchmodSync(fd, before.stat.mode & 0o777); fs.writeFileSync(fd, next, 'utf8'); fs.fsyncSync(fd); }
    finally { fs.closeSync(fd); }
    const current = lligRegular(file);
    if (current.stat.dev !== before.stat.dev || current.stat.ino !== before.stat.ino
      || empremtaDocument(current.text) !== beforeHash) throw new Error('CAS: el document ha canviat durant l’escriptura');
    fs.renameSync(tmp, file); tmp = null; committed = true;
    const directory = fs.openSync(parent, fs.constants.O_RDONLY | fs.constants.O_DIRECTORY);
    try { fs.fsyncSync(directory); } finally { fs.closeSync(directory); }
    return { changed: true, hash: empremtaDocument(next) };
  } catch (error) {
    primaryError = error;
    if (committed) error.committed = true;
    throw error;
  } finally {
    const errors = [];
    for (const cleanup of [() => { if (tmp) fs.unlinkSync(tmp); }, () => fs.closeSync(lockFd), () => fs.unlinkSync(lock)]) {
      try { cleanup(); } catch (error) { errors.push(error); }
    }
    if (errors.length) {
      const error = primaryError ?? errors[0];
      if (committed) error.committed = true;
      error.cleanupFailed = true;
      error.cleanupCodes = errors.map(item => /^[A-Z][A-Z0-9_]{0,39}$/.test(item.code ?? '') ? item.code : 'cleanup_failed');
      if (!primaryError) throw error;
    }
  }
}
if (esMain(import.meta.url)) {
  try {
    const args = process.argv.slice(2), opts = {};
    if (args.length === 1 && args[0] === '--help') {
      console.log('Ús: node tooling/wiki/escriptura-atomica.mjs --root DIR --file RUTA --input CANDIDAT --expected-sha256 HASH');
    } else {
      for (let i = 0; i < args.length; i += 2) {
        if (!['--root', '--file', '--input', '--expected-sha256'].includes(args[i]) || !args[i + 1] || Object.hasOwn(opts, args[i])) throw new Error('Arguments invàlids; usa --help');
        opts[args[i]] = args[i + 1];
      }
      if (!opts['--root'] || !opts['--input'] || !/^[a-f0-9]{64}$/.test(opts['--expected-sha256'] || '')) throw new Error('Cal root, input i empremta SHA-256 de la preimatge');
      const result = actualitzaDocumentAtomic(opts['--root'], opts['--file'], lligRegular(opts['--input']).text, { expectedHash: opts['--expected-sha256'] });
      console.log(JSON.stringify(result));
    }
  } catch (error) {
    console.error(JSON.stringify({ error: error.message, committed: error.committed === true, ...(error.cleanupFailed ? { cleanupFailed: true } : {}) })); process.exitCode = 1;
  }
}
