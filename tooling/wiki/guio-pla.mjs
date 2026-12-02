#!/usr/bin/env node
/** IDEA-437 / IDEA-440 (v2.1): diàleg cooperatiu i pissarra sense bloquejos dins del Guió Viu del pla.
 * ask/reply conserven v1; say/propose/handoff/claim/release afegixen registres v2 sense migrar bytes.
 * Les escriptures fan I/O local sota un pany curt, CAS, temporal 0600 i fsync+rename.
 * conflicts, digest i verify-handoff són primitives pures de lectura sense cap efecte lateral.
 * watch observa el directori pare i reconcilia snapshots; no executa text ni desperta xats tancats.
 * El camp actor és autoria declarada, no autenticació ni aprovació de permisos OS.
 * Els blocs manuals previs es conserven; pending enumera entrades creades per l'eina.
 */
import fs from 'node:fs';
import path from 'node:path';
import { createHash, randomUUID } from 'node:crypto';
import { isUtf8 } from 'node:buffer';
import { esMain, CAMINS } from '../lib/arrel.mjs';
import { markdownProse } from '../lib/markdown-prose.mjs';

const DESK = CAMINS.escriptori;
const HEADING = /^ {0,3}### 4\. Guió Viu de Coordinació Atòmica(?:[ \t].*)?\r?$/gm;
const ID = /^q_[a-f0-9]{8}-[a-f0-9]{4}-4[a-f0-9]{3}-[89ab][a-f0-9]{3}-[a-f0-9]{12}$/;
const EVENT_ID = /^e_[a-f0-9]{8}-[a-f0-9]{4}-4[a-f0-9]{3}-[89ab][a-f0-9]{3}-[a-f0-9]{12}$/;
const HEX64 = /^[a-f0-9]{64}$/;
const CONVERSATION = new Set(['say', 'propose', 'handoff', 'claim', 'release']);
const PATH_BEARING = new Set(['propose', 'handoff', 'claim', 'release']);
const RECORD_PREFIX = '<!-- SDP:GUIO:v1 ';
const MAX_ARTIFACT_BYTES = 256 * 1024 * 1024;
const MAX_GLOBS_PER_EVENT = 32;
const MAX_ACTIVE_GLOBS_PER_ACTOR = 64;
const MAX_GLOB_LENGTH = 192;
const MAX_SEGMENT_LENGTH = 64;
const MAX_GLOB_SEGMENTS = 16;

const sha = value => createHash('sha256').update(value).digest('hex');
const fail = code => { throw new Error(`guio_${code}`); };
const failCursor = (code, cursorReason) => {
  throw Object.assign(new Error(`guio_${code}`), { code: `guio_${code}`, cursorReason });
};
const actorText = value => {
  if (typeof value !== 'string' || !/^[A-Z][A-Z0-9_-]{0,31}$/.test(value)) fail('actor_invalid');
  return value;
};
const messageText = value => {
  if (typeof value !== 'string' || !value.trim() || value.length > 8192 || /[\x00-\x08\x0b\x0c\x0e-\x1f\x7f]/.test(value)) fail('message_invalid');
  return value;
};

// Valida i normalitza un patró glob POSIX relatiu (sense '..', '.', barres extremes ni '**' parcials, col·lapsant doublestars consecutius).
export function normalizeGlobPattern(raw) {
  if (typeof raw !== 'string' || raw.length < 1 || raw.length > MAX_GLOB_LENGTH) fail('paths_invalid');
  if (raw.trim() !== raw || raw.startsWith('/') || raw.endsWith('/') || raw.includes('//') || raw.includes('\\')) fail('paths_invalid');
  if (!/^[A-Za-z0-9._/*?+-]+$/.test(raw)) fail('paths_invalid');
  const segments = raw.split('/');
  if (segments.length > MAX_GLOB_SEGMENTS) fail('paths_invalid');
  const collapsed = [];
  for (const seg of segments) {
    if (!seg || seg.length > MAX_SEGMENT_LENGTH || seg === '.' || seg === '..') fail('paths_invalid');
    if (seg.includes('**') && seg !== '**') fail('paths_invalid');
    if (seg === '**' && collapsed.at(-1) === '**') continue;
    collapsed.push(seg);
  }
  return collapsed.join('/');
}

function normalizePathsList(paths, action, { fromRecord = false } = {}) {
  if (paths === undefined) {
    if (action === 'claim') fail(fromRecord ? 'record_invalid' : 'paths_required');
    return undefined;
  }
  if (!PATH_BEARING.has(action) || !Array.isArray(paths)) fail(fromRecord ? 'record_invalid' : 'paths_invalid');
  if (paths.length > MAX_GLOBS_PER_EVENT) fail(fromRecord ? 'record_invalid' : 'paths_invalid');
  if (paths.length === 0) {
    if (action === 'release' && !fromRecord) return undefined;
    fail(fromRecord ? 'record_invalid' : action === 'claim' ? 'paths_required' : 'paths_invalid');
  }
  const normalized = [];
  for (const item of paths) {
    try { normalized.push(normalizeGlobPattern(item)); }
    catch { fail(fromRecord ? 'record_invalid' : 'paths_invalid'); }
  }
  const uniqueSorted = [...new Set(normalized)].sort();
  if (fromRecord && (uniqueSorted.length !== paths.length || uniqueSorted.some((v, idx) => v !== paths[idx]))) {
    fail('record_invalid');
  }
  return uniqueSorted;
}

function normalizeArtifact(artifact, action, { fromRecord = false } = {}) {
  if (artifact === undefined) return undefined;
  const errCode = fromRecord ? 'record_invalid' : 'artifact_invalid';
  if (action !== 'handoff' || !artifact || typeof artifact !== 'object' || Array.isArray(artifact)) fail(errCode);
  if (Object.keys(artifact).sort().join('|') !== 'path|sha256') fail(errCode);
  const relPath = artifact.path;
  const digest = artifact.sha256;
  if (typeof relPath !== 'string' || relPath.length < 1 || relPath.length > 512) fail(errCode);
  if (relPath.trim() !== relPath || relPath.startsWith('/') || relPath.endsWith('/') || relPath.includes('//') || relPath.includes('\\')) fail(errCode);
  if (!/^[A-Za-z0-9._/+-]+$/.test(relPath)) fail(errCode);
  for (const seg of relPath.split('/')) {
    if (!seg || seg === '.' || seg === '..') fail(errCode);
  }
  if (typeof digest !== 'string' || !HEX64.test(digest)) fail(errCode);
  return { path: relPath, sha256: digest };
}

function canonicalValue(value) {
  if (Array.isArray(value)) return `[${value.map(canonicalValue).join(',')}]`;
  if (value && typeof value === 'object') {
    const entries = Object.keys(value)
      .filter(k => value[k] !== undefined)
      .sort()
      .map(k => `${JSON.stringify(k)}:${canonicalValue(value[k])}`);
    return `{${entries.join(',')}}`;
  }
  return JSON.stringify(value);
}

function destination(root, file) {
  if (typeof root !== 'string' || !path.isAbsolute(root) || typeof file !== 'string') fail('path_invalid');
  const base = fs.realpathSync(root);
  const relative = path.isAbsolute(file) ? path.relative(base, file) : file;
  if (!new RegExp(`^${DESK}/\\d{6}_\\d{4}_pla_implementacio_[a-z0-9_]+\\.md$`).test(relative)) fail('outside_plan_desk');
  const absolute = path.join(base, relative), parent = path.dirname(absolute);
  if (fs.realpathSync(parent) !== parent) fail('parent_symlink');
  return { absolute, parent };
}

function readRegular(file) {
  // O_NONBLOCK permet comprovar fstat també si algú substituïx el nom per
  // un FIFO: timeout/abort no poden interrompre un open síncron bloquejant.
  const fd = fs.openSync(file, fs.constants.O_RDONLY | fs.constants.O_NOFOLLOW | fs.constants.O_NONBLOCK);
  try {
    const stat = fs.fstatSync(fd);
    if (!stat.isFile() || stat.nlink !== 1) fail('regular_file_required');
    const bytes = fs.readFileSync(fd);
    if (!isUtf8(bytes)) fail('utf8_required');
    return { stat, bytes, text: bytes.toString('utf8'), hash: sha(bytes) };
  } finally { fs.closeSync(fd); }
}

function section(text) {
  const visible = markdownProse(text, { preserveInlineCode: true });
  const headings = [...visible.matchAll(HEADING)];
  if (headings.length !== 1) fail(headings.length ? 'duplicate_heading' : 'heading_missing');
  const match = headings[0], lineEnd = text.indexOf('\n', match.index);
  if (lineEnd < 0) fail('heading_without_body');
  const start = lineEnd + 1;
  const next = /^ {0,3}#{1,3}[ \t]+.+$/gm;
  next.lastIndex = start;
  let end = next.exec(visible)?.index ?? text.length;
  // La marca canònica del bloc següent li pertany, encara que precedisca l'H2.
  const marker = text.lastIndexOf('<!-- SDP:SECTION ', end);
  if (marker >= start) {
    const close = text.indexOf('-->', marker);
    if (close >= 0 && close < end && !text.slice(close + 3, end).trim()) end = marker;
  }
  return { start, end, body: text.slice(start, end), eol: text.includes('\r\n') ? '\r\n' : '\n' };
}

const ALLOWED_V2_KEYS = new Set(['action', 'actor', 'artifact', 'at', 'id', 'message', 'paths', 'replyTo', 'schema', 'to']);
const REQUIRED_V2_KEYS = ['action', 'actor', 'at', 'id', 'message', 'replyTo', 'schema', 'to'];

function journal(body) {
  const records = [...body.matchAll(/^<!-- SDP:GUIO:v([12]) ([A-Za-z0-9_-]+) -->\r?$/gm)];
  if (body.split('<!-- SDP:GUIO:').length - 1 !== records.length) fail('record_malformed');
  const questions = new Map(), events = [], keys = new Set(), references = new Set();
  for (const match of records) {
    let event;
    try {
      const bytes = Buffer.from(match[2], 'base64url');
      if (!isUtf8(bytes) || bytes.toString('base64url') !== match[2]) fail('record_invalid');
      event = JSON.parse(bytes.toString('utf8'));
    } catch { fail('record_invalid'); }
    if (!event || typeof event !== 'object' || Array.isArray(event) || event.schema !== `sdp.guio.v${match[1]}`
      || !/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}\.\d{3}Z$/.test(event.at ?? '') || !Number.isFinite(Date.parse(event.at))
      || new Date(event.at).toISOString() !== event.at) fail('record_invalid');
    actorText(event.actor); messageText(event.message);
    if (match[1] === '2') {
      const presentKeys = Object.keys(event);
      if (!EVENT_ID.test(event.id ?? '') || !CONVERSATION.has(event.action)
        || presentKeys.some(k => !ALLOWED_V2_KEYS.has(k))
        || REQUIRED_V2_KEYS.some(k => !Object.hasOwn(event, k))) fail('record_invalid');
      actorText(event.to);
      if (event.action === 'handoff' && event.to === 'ALL') fail('handoff_recipient_required');
      if (event.replyTo !== null && !references.has(event.replyTo)) fail('reference_missing');
      normalizePathsList(event.paths, event.action, { fromRecord: true });
      normalizeArtifact(event.artifact, event.action, { fromRecord: true });
      if (keys.has(event.id)) fail('duplicate_id');
      keys.add(event.id); references.add(event.id);
      events.push({ ...event, eventKey: event.id });
      continue;
    }
    if (!ID.test(event.id ?? '') || !['ask', 'reply'].includes(event.action)
      || Object.keys(event).sort().join('|') !== 'action|actor|at|id|message|schema') fail('record_invalid');
    if (event.action === 'reply' && event.actor !== 'MARIA') fail('record_invalid');
    if (event.action === 'ask') {
      if (questions.has(event.id)) fail('duplicate_id');
      questions.set(event.id, { id: event.id, actor: event.actor, question: event.message, at: event.at, reply: null });
      references.add(event.id);
    } else {
      const question = questions.get(event.id);
      if (!question) fail('reply_without_question');
      if (question.reply) fail('duplicate_reply');
      question.reply = { actor: event.actor, message: event.message, at: event.at };
    }
    const eventKey = `v1:${event.action}:${event.id}`;
    if (keys.has(eventKey)) fail('duplicate_id');
    keys.add(eventKey);
    events.push({ ...event, eventKey, to: event.action === 'ask' ? 'MARIA' : questions.get(event.id).actor, replyTo: event.action === 'reply' ? event.id : null });
  }
  return { questions, events, references };
}

function escapeMessage(value) {
  return value.replaceAll('&', '&amp;').replaceAll('<', '&lt;').replaceAll('>', '&gt;').replace(/[\\`*_[\]#|~%]/g, '\\$&');
}

const V2_STATE_LABEL = Object.freeze({
  say: 'DIÀLEG',
  propose: 'PROPOSTA',
  handoff: 'TRASPÀS PROPOSAT',
  claim: 'RECLAM DE FITXERS',
  release: 'ALLIBERAMENT',
});

function eventBlock(event, question, eol) {
  const time = new Intl.DateTimeFormat('en-GB', { timeZone: 'Europe/Madrid', hour: '2-digit', minute: '2-digit', hour12: false }).format(new Date(event.at));
  const conversation = event.schema === 'sdp.guio.v2';
  const direction = conversation ? `${event.actor} -> ${event.to}` : event.action === 'ask' ? `${event.actor} -> MARIA` : `${event.actor} -> ${question.actor}`;
  const state = conversation ? V2_STATE_LABEL[event.action] : event.action === 'ask' ? 'PENDENT' : 'RESOLT ✅';
  const encoded = Buffer.from(JSON.stringify(event)).toString('base64url');
  const metaLines = [];
  if (conversation && Array.isArray(event.paths)) metaLines.push(`  - paths: ${escapeMessage(event.paths.join(', '))}`);
  if (conversation && event.artifact) metaLines.push(`  - artifact: ${escapeMessage(event.artifact.path)} (sha256: ${event.artifact.sha256})`);
  const lines = [...metaLines, ...escapeMessage(event.message).split(/\r\n|\r|\n/).map(line => `  - ${line}`)].join(eol);
  const prefix = conversation ? '<!-- SDP:GUIO:v2 ' : RECORD_PREFIX;
  return `${prefix}${encoded} -->${eol}- **\`[${direction} · ${time} · ${state}]\`** · \`${event.id}\`${eol}${lines}${eol}`;
}

/** El hash retornat permet a una resposta humana usar CAS amb --expected-sha256. */
export function pendingQuestions({ root, file }) {
  const target = destination(root, file), current = readRegular(target.absolute), area = section(current.text);
  return { ok: true, hash: current.hash, pending: [...journal(area.body).questions.values()].filter(item => !item.reply) };
}

function computeAbsorbedHandoffs(events) {
  const handoffById = new Map();
  const absorbedIds = new Set();
  for (const ev of events) {
    if (ev.replyTo && handoffById.has(ev.replyTo)) {
      const h = handoffById.get(ev.replyTo);
      if (ev.actor === h.to || (ev.actor === 'MARIA' && h.actor !== 'MARIA')) {
        absorbedIds.add(h.id);
      }
    }
    if (ev.schema === 'sdp.guio.v2' && ev.action === 'handoff') {
      handoffById.set(ev.id, ev);
    }
  }
  return { handoffById, absorbedIds };
}

function mutate({ root, file, actor, message, id, expectedHash, to, replyTo = null, paths, artifact, now = new Date() }, action) {
  actorText(actor); messageText(message);
  const conversation = CONVERSATION.has(action);
  let cleanPaths, cleanArtifact;
  if (conversation) {
    if (to === undefined) to = action === 'propose' ? 'MARIA' : action === 'handoff' ? undefined : 'ALL';
    if (action === 'handoff' && (to === undefined || to === 'ALL')) fail('handoff_recipient_required');
    actorText(to);
    if (replyTo !== null && !ID.test(replyTo) && !EVENT_ID.test(replyTo)) fail('reference_invalid');
    cleanPaths = normalizePathsList(paths, action, { fromRecord: false });
    cleanArtifact = normalizeArtifact(artifact, action, { fromRecord: false });
  }
  if (action === 'reply' && actor !== 'MARIA') fail('reply_actor_must_be_maria');
  if (id === undefined && (action === 'ask' || conversation)) id = `${conversation ? 'e' : 'q'}_${randomUUID()}`;
  if (!(conversation ? EVENT_ID : ID).test(id ?? '')) fail('id_invalid');
  if (expectedHash !== undefined && !HEX64.test(expectedHash)) fail('hash_invalid');
  const at = now.toISOString(), target = destination(root, file), lock = path.join(target.parent, `.${path.basename(target.absolute)}.guio.lock`);
  let lockFd;
  try { lockFd = fs.openSync(lock, 'wx', 0o600); }
  catch (error) { if (error.code === 'EEXIST') fail('locked'); throw error; }
  let temporary, committed = false, primaryError;
  try {
    fs.writeFileSync(lockFd, `${process.pid}\n`);
    const before = readRegular(target.absolute);
    const area = section(before.text), entries = journal(area.body), question = entries.questions.get(id);
    if (conversation) {
      const existing = entries.events.find(event => event.eventKey === id);
      if (existing) {
        const expectedPayload = {
          action, actor, message, to, replyTo,
          ...(cleanPaths !== undefined ? { paths: cleanPaths } : {}),
          ...(cleanArtifact !== undefined ? { artifact: cleanArtifact } : {}),
        };
        const existingComparable = {
          action: existing.action, actor: existing.actor, message: existing.message, to: existing.to, replyTo: existing.replyTo,
          ...(existing.paths !== undefined ? { paths: existing.paths } : {}),
          ...(existing.artifact !== undefined ? { artifact: existing.artifact } : {}),
        };
        if (canonicalValue(existingComparable) !== canonicalValue(expectedPayload)) fail('id_conflict');
        return { ok: true, id, state: 'recorded', hash: before.hash, replayed: true, event: existing };
      }
      if (replyTo !== null && !entries.references.has(replyTo)) fail('reference_missing');
    }
    if (expectedHash !== undefined && before.hash !== expectedHash) fail('cas_stale');
    if (action === 'ask' && question) fail('duplicate_id');
    if (action === 'reply' && !question) fail('question_missing');
    if (action === 'reply' && question.reply) fail('already_resolved');
    const event = conversation
      ? {
          schema: 'sdp.guio.v2',
          action,
          id,
          actor,
          to,
          replyTo,
          message,
          at,
          ...(cleanPaths !== undefined ? { paths: cleanPaths } : {}),
          ...(cleanArtifact !== undefined ? { artifact: cleanArtifact } : {}),
        }
      : { schema: 'sdp.guio.v1', action, id, actor, message, at };
    if (conversation && cleanPaths !== undefined && action !== 'release') {
      computeClaimsAndConflicts([...entries.events, { ...event, eventKey: id }], { enforceCap: true, skipIntersections: true });
    }
    const insertion = `${area.body.endsWith(area.eol + area.eol) ? '' : area.eol}${eventBlock(event, question, area.eol)}${area.eol}`;
    const next = before.text.slice(0, area.end) + insertion + before.text.slice(area.end);
    // Reanalitza abans de publicar per evitar empremtes/id duplicats o corrupció.
    journal(section(next).body);
    temporary = path.join(target.parent, `.${path.basename(target.absolute)}.guio-tmp-${randomUUID()}`);
    const fd = fs.openSync(temporary, 'wx', 0o600);
    try { fs.writeFileSync(fd, next, 'utf8'); fs.fsyncSync(fd); fs.fchmodSync(fd, before.stat.mode & 0o777); fs.fsyncSync(fd); }
    finally { fs.closeSync(fd); }
    const current = readRegular(target.absolute);
    if (before.stat.dev !== current.stat.dev || before.stat.ino !== current.stat.ino || before.hash !== current.hash) fail('cas_concurrent');
    fs.renameSync(temporary, target.absolute); temporary = null; committed = true;
    const directory = fs.openSync(target.parent, fs.constants.O_RDONLY | fs.constants.O_DIRECTORY);
    try { fs.fsyncSync(directory); } finally { fs.closeSync(directory); }
    return { ok: true, id, state: conversation ? 'recorded' : action === 'ask' ? 'pending' : 'resolved', hash: sha(Buffer.from(next)), ...(conversation ? { replayed: false, event: { ...event, eventKey: id } } : {}) };
  } catch (error) { primaryError = error; if (committed) error.committed = true; throw error; }
  finally {
    // Una fallada de neteja també pot succeir després de publicar. No ha de
    // convertir committed=true en false ni ocultar la causa principal.
    const errors = [];
    for (const cleanup of [() => { if (temporary) fs.unlinkSync(temporary); }, () => fs.closeSync(lockFd), () => fs.unlinkSync(lock)]) {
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

export function askQuestion(options) { return mutate({ ...options, message: options.question }, 'ask'); }
export function replyQuestion(options) { return mutate(options, 'reply'); }
/** Una proposta, reclam o traspàs és un missatge declarat: mai acredita acceptació ni permisos OS. */
export function appendConversation(options) {
  if (!CONVERSATION.has(options.action)) fail('action_invalid');
  return mutate(options, options.action);
}

const canonical = event => canonicalValue(event);
const prefixHash = (events, count) => sha(events.slice(0, count).map(canonical).join('\n'));
function decodeCursor(value, plan, events) {
  if (typeof value !== 'string' || value.length === 0) failCursor('cursor_invalid', 'empty');
  if (value.length > 1024) failCursor('cursor_invalid', 'too_long');
  if (!/^[A-Za-z0-9_-]+$/.test(value)) failCursor('cursor_invalid', 'invalid_encoding');
  let cursor;
  try {
    const bytes = Buffer.from(value, 'base64url');
    if (!isUtf8(bytes) || bytes.toString('base64url') !== value) failCursor('cursor_invalid', 'invalid_encoding');
    cursor = JSON.parse(bytes.toString('utf8'));
  } catch (error) {
    if (error?.cursorReason) throw error;
    failCursor('cursor_invalid', 'malformed_json');
  }
  if (!cursor || typeof cursor !== 'object' || Array.isArray(cursor)
    || Object.keys(cursor).sort().join('|') !== 'count|hash|plan|schema'
    || cursor.schema !== 'sdp.guio.cursor.v1'
    || !Number.isSafeInteger(cursor.count) || cursor.count < 0 || !HEX64.test(cursor.hash ?? '')) {
    failCursor('cursor_invalid', 'invalid_schema');
  }
  if (cursor.plan !== plan) failCursor('cursor_other_plan', 'other_plan');
  if (cursor.count > events.length) failCursor('history_rewritten', 'count_out_of_range');
  if (prefixHash(events, cursor.count) !== cursor.hash) failCursor('history_rewritten', 'prefix_hash_mismatch');
  return cursor.count;
}

/** Replay sobre ordre físic. El cursor detecta història alterada; no autentica missatges. */
export function readEvents({ root, file, after }) {
  const target = destination(root, file), current = readRegular(target.absolute), events = journal(section(current.text).body).events;
  const plan = sha(target.absolute), count = after === undefined ? 0 : decodeCursor(after, plan, events);
  const cursor = Buffer.from(JSON.stringify({ schema: 'sdp.guio.cursor.v1', plan, count: events.length, hash: prefixHash(events, events.length) })).toString('base64url');
  return { ok: true, hash: current.hash, cursor, events: events.slice(count) };
}

/* ───────────── IDEA-440 · Primitiva 1: Intersecció polinòmica de globs i detecció de conflictes ───────────── */

const SEGMENT_WITNESS_CACHE = new Map();
const GLOB_INTERSECT_CACHE = new Map();

function commonSegmentChar(c1, c2) {
  const w1 = c1 === '*' || c1 === '?';
  const w2 = c2 === '*' || c2 === '?';
  if (!w1 && !w2) return c1 === c2 ? c1 : null;
  if (!w1) return c1;
  if (!w2) return c2;
  return 'a';
}

/** Retorna el testimoni de segment POSIX vàlid més curt (no buit, != '.' i != '..') que casa amb p i q, o null.
 * Autòmat de 4 estats de prefix: 0="", 1=".", 2="..", 3="qualsevol altre segment no buit vàlid".
 */
function nextSegmentPrefixState(state, ch) {
  if (state === 0) return ch === '.' ? 1 : 3;
  if (state === 1) return ch === '.' ? 2 : 3;
  return 3;
}

function firstWildcardIndex(s) {
  for (let i = 0; i < s.length; i++) {
    if (s[i] === '*' || s[i] === '?') return i;
  }
  return -1;
}

function lastWildcardIndex(s) {
  for (let i = s.length - 1; i >= 0; i--) {
    if (s[i] === '*' || s[i] === '?') return i;
  }
  return -1;
}

function segmentIntersectionWitness(p, q) {
  const fwP = firstWildcardIndex(p), fwQ = firstWildcardIndex(q);
  if (fwP < 0 && fwQ < 0) return p === q ? p : null;

  // Fast-path de prefix i sufix literals abans d'entrar al DP
  const litPrefixLen = Math.min(fwP < 0 ? p.length : fwP, fwQ < 0 ? q.length : fwQ);
  for (let k = 0; k < litPrefixLen; k++) {
    if (p[k] !== q[k]) return null;
  }
  const lwP = lastWildcardIndex(p), lwQ = lastWildcardIndex(q);
  const litSuffixLen = Math.min(lwP < 0 ? p.length : p.length - 1 - lwP, lwQ < 0 ? q.length : q.length - 1 - lwQ);
  for (let k = 0; k < litSuffixLen; k++) {
    if (p[p.length - 1 - k] !== q[q.length - 1 - k]) return null;
  }

  const cacheKey = p <= q ? `${p}\0${q}` : `${q}\0${p}`;
  if (SEGMENT_WITNESS_CACHE.has(cacheKey)) return SEGMENT_WITNESS_CACHE.get(cacheKey);

  const m = p.length, n = q.length;
  const strideJ = n + 1;
  const totalStates = (m + 1) * strideJ * 4;
  const visited = new Uint8Array(totalStates);
  const memo = new Array(totalStates);

  function solve(i, j, state) {
    if (i === m && j === n) return state === 3 ? '' : null;
    const key = (i * strideJ + j) * 4 + state;
    if (visited[key]) return memo[key];
    let best = null;
    const pick = candidate => {
      if (candidate === null) return;
      if (best === null || candidate.length < best.length || (candidate.length === best.length && candidate < best)) {
        best = candidate;
      }
    };
    if (i < m && p[i] === '*') pick(solve(i + 1, j, state));
    if (j < n && q[j] === '*') pick(solve(i, j + 1, state));
    if (i < m && j < n) {
      const ch = commonSegmentChar(p[i], q[j]);
      if (ch !== null) {
        const nextState = nextSegmentPrefixState(state, ch);
        const nextI = p[i] === '*' ? [i + 1, i] : [i + 1];
        const nextJ = q[j] === '*' ? [j + 1, j] : [j + 1];
        for (const ni of nextI) {
          for (const nj of nextJ) {
            if (ni === i && nj === j && nextState === state) continue;
            const tail = solve(ni, nj, nextState);
            if (tail !== null) pick(ch + tail);
          }
        }
      }
    }
    visited[key] = 1;
    memo[key] = best;
    return best;
  }

  const result = solve(0, 0, 0);
  if (SEGMENT_WITNESS_CACHE.size >= 4096) SEGMENT_WITNESS_CACHE.clear();
  SEGMENT_WITNESS_CACHE.set(cacheKey, result);
  return result;
}

// Intersecció exacta (sound & complete) per a globs POSIX amb '*', '?' i segment '**' (on un doublestar final exigix >= 1 segment fill).
export function globsIntersect(globA, globB) {
  const a = normalizeGlobPattern(globA);
  const b = normalizeGlobPattern(globB);
  if (a === b && !a.includes('*') && !a.includes('?')) {
    return { intersects: true, witness: a };
  }
  const cacheKey = a <= b ? `${a}\0${b}` : `${b}\0${a}`;
  if (GLOB_INTERSECT_CACHE.has(cacheKey)) return GLOB_INTERSECT_CACHE.get(cacheKey);

  // Un segment `**` en posició final exigix almenys 1 segment sota el prefix (`dir/**` = `dir/** + /*`, `**` = `** + /*`).
  const raw1 = a.split('/'), raw2 = b.split('/');
  const s1 = raw1.at(-1) === '**' ? [...raw1, '*'] : raw1;
  const s2 = raw2.at(-1) === '**' ? [...raw2, '*'] : raw2;
  const m = s1.length, n = s2.length;
  const strideJ = n + 1;
  const totalStates = (m + 1) * strideJ * 2;
  const visited = new Uint8Array(totalStates);
  const memo = new Array(totalStates);
  const joinSeg = (head, tail) => (tail === '' ? head : `${head}/${tail}`);

  function solve(i, j, hasSeg) {
    if (i === m && j === n) return hasSeg ? '' : null;
    const key = (i * strideJ + j) * 2 + (hasSeg ? 1 : 0);
    if (visited[key]) return memo[key];
    let best = null;
    const pick = candidate => {
      if (candidate === null) return;
      if (best === null || candidate.length < best.length || (candidate.length === best.length && candidate < best)) {
        best = candidate;
      }
    };
    if (i < m && s1[i] === '**') {
      pick(solve(i + 1, j, hasSeg));
      if (j < n && s2[j] !== '**') {
        const segW = segmentIntersectionWitness('*', s2[j]);
        if (segW !== null) {
          const tail = solve(i, j + 1, true);
          if (tail !== null) pick(joinSeg(segW, tail));
        }
      }
    }
    if (j < n && s2[j] === '**') {
      pick(solve(i, j + 1, hasSeg));
      if (i < m && s1[i] !== '**') {
        const segW = segmentIntersectionWitness(s1[i], '*');
        if (segW !== null) {
          const tail = solve(i + 1, j, true);
          if (tail !== null) pick(joinSeg(segW, tail));
        }
      }
    }
    if (i < m && j < n && s1[i] !== '**' && s2[j] !== '**') {
      const segW = segmentIntersectionWitness(s1[i], s2[j]);
      if (segW !== null) {
        const tail = solve(i + 1, j + 1, true);
        if (tail !== null) pick(joinSeg(segW, tail));
      }
    }
    visited[key] = 1;
    memo[key] = best;
    return best;
  }

  const witness = solve(0, 0, false);
  const out = { intersects: witness !== null, witness };
  if (GLOB_INTERSECT_CACHE.size >= 4096) GLOB_INTERSECT_CACHE.clear();
  GLOB_INTERSECT_CACHE.set(cacheKey, out);
  return out;
}

function computeClaimsAndConflicts(events, { enforceCap = false, skipIntersections = false } = {}) {
  const handoffsSeen = new Map();
  const claimsByActor = new Map();
  for (const ev of events) {
    if (ev.replyTo && handoffsSeen.has(ev.replyTo)) {
      const h = handoffsSeen.get(ev.replyTo);
      if (ev.actor === h.to || (ev.actor === 'MARIA' && h.actor !== 'MARIA')) {
        const senderMap = claimsByActor.get(h.actor);
        if (senderMap && Array.isArray(h.paths)) {
          for (const p of h.paths) senderMap.delete(p);
          if (senderMap.size === 0) claimsByActor.delete(h.actor);
        }
      }
    }
    if (ev.schema !== 'sdp.guio.v2') continue;
    if (ev.action === 'handoff') handoffsSeen.set(ev.id, ev);
    if (ev.action === 'release') {
      const actorMap = claimsByActor.get(ev.actor);
      if (!actorMap) continue;
      if (!ev.paths) claimsByActor.delete(ev.actor);
      else {
        for (const p of ev.paths) actorMap.delete(p);
        if (actorMap.size === 0) claimsByActor.delete(ev.actor);
      }
      continue;
    }
    if (Array.isArray(ev.paths) && (ev.action === 'claim' || ev.action === 'propose' || ev.action === 'handoff')) {
      if (!claimsByActor.has(ev.actor)) claimsByActor.set(ev.actor, new Map());
      const actorMap = claimsByActor.get(ev.actor);
      for (const p of ev.paths) {
        actorMap.delete(p);
        actorMap.set(p, { pattern: p, eventId: ev.id, action: ev.action, at: ev.at });
      }
      if (actorMap.size > MAX_ACTIVE_GLOBS_PER_ACTOR) {
        if (enforceCap) fail('claims_limit');
        while (actorMap.size > MAX_ACTIVE_GLOBS_PER_ACTOR) {
          actorMap.delete(actorMap.keys().next().value);
        }
      }
    }
  }

  const actors = [...claimsByActor.keys()].sort();
  const activeClaims = Object.fromEntries(
    actors.map(actor => [
      actor,
      [...claimsByActor.get(actor).values()].sort((a, b) => (a.pattern < b.pattern ? -1 : a.pattern > b.pattern ? 1 : 0)),
    ])
  );

  if (skipIntersections) return { activeClaims, conflicts: [] };

  const conflicts = [];
  for (let i = 0; i < actors.length; i++) {
    for (let j = i + 1; j < actors.length; j++) {
      const actorA = actors[i], actorB = actors[j];
      for (const claimA of activeClaims[actorA]) {
        for (const claimB of activeClaims[actorB]) {
          const check = globsIntersect(claimA.pattern, claimB.pattern);
          if (check.intersects) {
            conflicts.push({
              actorA,
              patternA: claimA.pattern,
              eventIdA: claimA.eventId,
              actorB,
              patternB: claimB.pattern,
              eventIdB: claimB.eventId,
              witness: check.witness,
            });
          }
        }
      }
    }
  }
  return { activeClaims, conflicts };
}

/** Primitiva pura 1: detecta interseccions de globs declarats entre carrils actius sense cap escriptura. */
export function detectConflicts({ root, file }) {
  const t0 = performance.now();
  const target = destination(root, file), current = readRegular(target.absolute);
  const entries = journal(section(current.text).body);
  const tCompute0 = performance.now();
  const { activeClaims, conflicts } = computeClaimsAndConflicts(entries.events);
  const computeMs = Math.round((performance.now() - tCompute0) * 1000) / 1000;
  const elapsedMs = Math.round((performance.now() - t0) * 1000) / 1000;
  return { ok: true, hash: current.hash, hasConflicts: conflicts.length > 0, computeMs, elapsedMs, activeClaims, conflicts };
}

/* ───────────── IDEA-440 · Primitiva 2: Digest compacte d'1 pantalla ───────────── */

function previewText(text, maxLen = 140) {
  const flat = text.replace(/\s+/g, ' ').trim();
  const codePoints = [...flat];
  return codePoints.length <= maxLen ? flat : `${codePoints.slice(0, maxLen - 1).join('')}…`;
}

/** Primitiva pura 2: resum executiu amb ask pendents, handoff no absorbits, globs actius i cua recent. */
export function buildDigest({ root, file, tail = 8 }) {
  if (!Number.isSafeInteger(tail) || tail < 0 || tail > 100) fail('tail_invalid');
  const target = destination(root, file), current = readRegular(target.absolute);
  const entries = journal(section(current.text).body);
  const plan = sha(target.absolute);
  const cursor = Buffer.from(
    JSON.stringify({ schema: 'sdp.guio.cursor.v1', plan, count: entries.events.length, hash: prefixHash(entries.events, entries.events.length) })
  ).toString('base64url');

  const pending = [...entries.questions.values()].filter(item => !item.reply);
  const { handoffById, absorbedIds } = computeAbsorbedHandoffs(entries.events);

  const unabsorbedHandoffs = [...handoffById.values()]
    .filter(h => !absorbedIds.has(h.id))
    .map(h => ({
      id: h.id,
      actor: h.actor,
      to: h.to,
      at: h.at,
      paths: h.paths ?? [],
      artifact: h.artifact ?? null,
      summary: previewText(h.message, 160),
    }));

  const { activeClaims, conflicts } = computeClaimsAndConflicts(entries.events);
  const tailEvents = (tail === 0 ? [] : entries.events.slice(-tail)).map(ev => ({
    id: ev.id,
    schema: ev.schema,
    action: ev.action,
    actor: ev.actor,
    to: ev.to,
    replyTo: ev.replyTo,
    at: ev.at,
    preview: previewText(ev.message, 140),
  }));

  return {
    ok: true,
    hash: current.hash,
    cursor,
    totalEvents: entries.events.length,
    pendingQuestions: pending,
    unabsorbedHandoffs,
    activeClaims,
    conflicts,
    tailEvents,
  };
}

/* ───────────── IDEA-440 · Primitiva 3: Verificació física fail-closed d'artefacte de handoff ───────────── */

function hashRegularArtifact(baseDir, relPath) {
  if (typeof baseDir !== 'string' || !path.isAbsolute(baseDir)) fail('artifact_root_invalid');
  let canonicalRoot;
  try {
    const rootStat = fs.statSync(baseDir);
    if (!rootStat.isDirectory()) fail('artifact_root_invalid');
    canonicalRoot = fs.realpathSync(baseDir);
  } catch {
    fail('artifact_root_invalid');
  }

  const segments = relPath.split('/');
  let cur = canonicalRoot;
  for (let i = 0; i < segments.length; i++) {
    cur = path.join(cur, segments[i]);
    const lst = fs.lstatSync(cur, { throwIfNoEntry: false });
    if (!lst) return { exists: false };
    if (lst.isSymbolicLink()) fail('artifact_symlink');
    if (i < segments.length - 1 && !lst.isDirectory()) return { exists: false };
  }

  let fd;
  try {
    fd = fs.openSync(cur, fs.constants.O_RDONLY | fs.constants.O_NOFOLLOW | fs.constants.O_NONBLOCK);
  } catch (err) {
    if (err && (err.code === 'ENOENT' || err.code === 'ENOTDIR')) return { exists: false };
    if (err && (err.code === 'ELOOP' || err.code === 'EFTYPE' || err.code === 'EMLINK')) fail('artifact_symlink');
    fail('artifact_regular_file_required');
  }
  try {
    const stat = fs.fstatSync(fd);
    if (!stat.isFile() || stat.nlink !== 1) fail('artifact_regular_file_required');
    // Tancament anti-TOCTOU post-open: verifica que cap directori intermedi ha esdevingut symlink ni el fitxer ha canviat d'inode.
    let realCur, afterStat;
    try {
      realCur = fs.realpathSync(cur);
      afterStat = fs.lstatSync(cur);
    } catch {
      fail('artifact_symlink');
    }
    if (realCur !== cur || afterStat.isSymbolicLink() || afterStat.dev !== stat.dev || afterStat.ino !== stat.ino) {
      fail('artifact_symlink');
    }
    if (stat.size > MAX_ARTIFACT_BYTES) fail('artifact_too_large');
    const hasher = createHash('sha256');
    const buf = Buffer.alloc(65536);
    let total = 0;
    while (true) {
      const read = fs.readSync(fd, buf, 0, buf.length, null);
      if (read === 0) break;
      total += read;
      if (total > MAX_ARTIFACT_BYTES) fail('artifact_too_large');
      hasher.update(buf.subarray(0, read));
    }
    return { exists: true, sha256: hasher.digest('hex'), bytes: total };
  } finally {
    fs.closeSync(fd);
  }
}

/** Primitiva pura 3: comprova l'artefacte referenciat per un handoff contra el disc amb O_NOFOLLOW | O_NONBLOCK. */
export function verifyHandoff({ root, file, id, artifactRoot }) {
  if (!EVENT_ID.test(id ?? '')) fail('id_invalid');
  const target = destination(root, file), current = readRegular(target.absolute);
  const entries = journal(section(current.text).body);
  const event = entries.events.find(ev => ev.eventKey === id);
  if (!event) fail('handoff_missing');
  if (event.action !== 'handoff') fail('not_a_handoff');
  if (!event.artifact) fail('artifact_missing');

  const baseDir = artifactRoot === undefined ? fs.realpathSync(root) : artifactRoot;
  const check = hashRegularArtifact(baseDir, event.artifact.path);
  if (!check.exists) {
    return {
      ok: false,
      verified: false,
      reason: 'missing',
      id: event.id,
      actor: event.actor,
      to: event.to,
      artifactPath: event.artifact.path,
      expectedSha256: event.artifact.sha256,
      actualSha256: null,
      bytes: null,
    };
  }
  const verified = check.sha256 === event.artifact.sha256;
  return {
    ok: verified,
    verified,
    reason: verified ? 'match' : 'hash_mismatch',
    id: event.id,
    actor: event.actor,
    to: event.to,
    artifactPath: event.artifact.path,
    expectedSha256: event.artifact.sha256,
    actualSha256: check.sha256,
    bytes: check.bytes,
  };
}

const RECOVERABLE_WATCH = new Set(['EMFILE', 'ENFILE', 'ENOSPC']);

/** Espera esdeveniments nous amb fs.watch sobre el directori pare i reconciliació per snapshot, sense polling.
 * No executa mai el contingut dels missatges, no acredita identitat d'actor i no reactiva converses tancades per si sol.
 * Excepció declarada i acotada (KIT_G31): si fs.watch falla amb EMFILE, ENFILE o ENOSPC (síncron o per l'event `error`),
 * passa a mode `degradat-interval`: reconciliació per snapshot cada `intervalMs` (250..10000, 1000 per defecte) amb el mateix
 * cursor i el mateix readEvents, i ho declara al resultat (`mode`, `watchError`) i a `onDegraded`. Qualsevol altre error continua fallant.
 */
export async function watchEvents({ root, file, after, timeoutMs = 30_000, debounceMs = 40, intervalMs = 1000, onDegraded, signal, watch = fs.watch }) {
  if (!Number.isSafeInteger(timeoutMs) || timeoutMs < 0 || timeoutMs > 86_400_000
    || !Number.isSafeInteger(debounceMs) || debounceMs < 0 || debounceMs > 1000
    || !Number.isSafeInteger(intervalMs) || intervalMs < 250 || intervalMs > 10_000) fail('watch_time_invalid');
  const target = destination(root, file);
  const baseline = after === undefined ? readEvents({ root, file }).cursor : after;
  let watcher, debounce, timeout, interval, stop, onError;
  try {
    return await new Promise((resolve, reject) => {
      let settled = false, cursor = baseline, last, degraded, pendingDegrade;
      const finish = (result, error) => {
        if (settled) return;
        settled = true;
        if (error) reject(error); else resolve(degraded ? { ...result, ...degraded } : result);
      };
      const reconcile = () => {
        try {
          last = readEvents({ root, file, after: cursor });
          if (last.events.length) finish({ ...last, reason: 'events' });
        } catch (error) { finish(null, error); }
      };
      const declare = error => {
        if (degraded) return;
        degraded = { mode: 'degradat-interval', watchError: error.code };
        try { Promise.resolve(onDegraded?.({ watchError: error.code, intervalMs })).catch(() => {}); } catch { /* l'avís no pot trencar l'espera */ }
      };
      const degrade = error => {
        if (settled || degraded) return;
        declare(error);
        clearTimeout(debounce); debounce = undefined;
        if (watcher) {
          const closing = watcher; watcher = undefined;
          try { if (onError) closing.removeListener('error', onError); closing.close(); } catch { /* el descriptor ja és inservible */ }
        }
        reconcile();
        if (!settled) interval = setInterval(reconcile, intervalMs);
      };
      const notify = (_eventType, filename) => {
        if (settled || degraded || filename !== null && filename !== undefined && String(filename) !== path.basename(target.absolute)) return;
        if (debounce === undefined) debounce = setTimeout(() => { debounce = undefined; reconcile(); }, debounceMs);
      };
      onError = error => (RECOVERABLE_WATCH.has(error?.code) ? degrade(error) : finish(null, error));
      try {
        watcher = watch(target.parent, { persistent: true }, notify);
        watcher.on('error', onError);
      } catch (error) {
        if (!RECOVERABLE_WATCH.has(error?.code)) { finish(null, error); return; }
        pendingDegrade = error;
      }
      stop = () => finish(null, new Error('guio_watch_aborted'));
      signal?.addEventListener('abort', stop, { once: true });
      if (signal?.aborted) { stop(); return; }
      try {
        last = readEvents({ root, file, after: cursor });
        if (last.events.length) { if (pendingDegrade) declare(pendingDegrade); finish({ ...last, reason: 'events' }); return; }
        cursor = last.cursor;
      } catch (error) { finish(null, error); return; }
      if (pendingDegrade) degrade(pendingDegrade);
      if (settled) return;
      timeout = setTimeout(() => {
        reconcile();
        if (!settled) finish({ ...last, reason: 'timeout', events: [] });
      }, timeoutMs);
    });
  } finally {
    clearTimeout(debounce); clearTimeout(timeout); clearInterval(interval);
    if (watcher) { if (onError) watcher.removeListener('error', onError); watcher.close(); }
    if (stop) signal?.removeEventListener('abort', stop);
  }
}

function parseCliPaths(raw) {
  if (raw === undefined) return undefined;
  if (typeof raw !== 'string' || !raw.length) fail('paths_invalid');
  const parts = raw.split(',');
  if (parts.some(p => !p.length)) fail('paths_invalid');
  return parts;
}

function parseCliArtifact(rawPath, rawSha) {
  if (rawPath === undefined && rawSha === undefined) return undefined;
  if (rawPath === undefined || rawSha === undefined) fail('artifact_invalid');
  return { path: rawPath, sha256: rawSha };
}

const ALL_COMMANDS = new Set([
  'ask', 'reply', 'pending', 'say', 'propose', 'handoff', 'claim', 'release',
  'events', 'watch', 'conflicts', 'digest', 'verify-handoff',
]);

export async function main(argv = process.argv.slice(2)) {
  if (argv.length === 1 && argv[0] === '--help') {
    process.stdout.write(`Ús: node tooling/wiki/guio-pla.mjs ask|reply|pending|say|propose|handoff|claim|release|events|watch|conflicts|digest|verify-handoff --root DIR --file ${DESK}/AAMMDD_HHMM_pla_implementacio_titol.md\nask/reply: --actor ACTOR --question TEXT|--message TEXT [--id q_UUID --expected-sha256 HASH]. reply exigix MARIA.\nsay: --actor ACTOR --message TEXT [--to ACTOR|ALL --reply-to q_UUID|e_UUID --id e_UUID --expected-sha256 HASH].\npropose/handoff/claim/release: igual que say més [--paths GLOB1,GLOB2]; claim exigix --paths; handoff exigix --to concret i admet [--artifact-path REL --artifact-sha256 HASH64].\nconflicts: detecta intersecció de globs actius entre carrils sense cap escriptura.\ndigest: [--tail N] resum compacte amb ask pendents, handoff no absorbits, globs actius i últims N esdeveniments.\nverify-handoff: --id e_UUID [--artifact-root DIR] comprova el fitxer regular (O_NOFOLLOW|O_NONBLOCK) i el SHA-256.\nevents/watch: [--after CURSOR]; watch [--timeout-ms MS] [--interval-ms MS] usa fs.watch+debounce, sense polling. Sense descriptors (EMFILE/ENFILE/ENOSPC) passa a mode degradat-interval (per defecte 1000 ms, entre 250 i 10000), declarat al resultat (mode, watchError) i avisat una vegada per stderr; la resta d'errors fallen.\nNota: actor és autoria declarada (no autentica identitat); si la neteja post-rename falla, stderr indica committed=true; repetir el mateix e_UUID i càrrega en v2 és idempotent.\n`);
    return undefined;
  }
  const [command, ...args] = argv, options = {};
  if (!ALL_COMMANDS.has(command)) fail('command_invalid');
  const allowed = ['--root', '--file'];
  if (command === 'events' || command === 'watch') allowed.push('--after');
  if (command === 'watch') allowed.push('--timeout-ms', '--interval-ms');
  if (command === 'digest') allowed.push('--tail');
  if (command === 'verify-handoff') allowed.push('--id', '--artifact-root');
  if (command === 'ask' || command === 'reply' || CONVERSATION.has(command)) {
    allowed.push('--actor', '--id', '--expected-sha256', command === 'ask' ? '--question' : '--message');
  }
  if (CONVERSATION.has(command)) allowed.push('--to', '--reply-to');
  if (PATH_BEARING.has(command)) allowed.push('--paths');
  if (command === 'handoff') allowed.push('--artifact-path', '--artifact-sha256');

  for (let i = 0; i < args.length; i += 2) {
    if (!allowed.includes(args[i]) || args[i + 1] === undefined || Object.hasOwn(options, args[i])) fail('arguments_invalid');
    options[args[i]] = args[i + 1];
  }
  const input = {
    root: options['--root'],
    file: options['--file'],
    actor: options['--actor'],
    id: options['--id'],
    question: options['--question'],
    message: options['--message'],
    expectedHash: options['--expected-sha256'],
    to: options['--to'],
    replyTo: options['--reply-to'] ?? null,
    after: options['--after'],
    paths: parseCliPaths(options['--paths']),
    artifact: parseCliArtifact(options['--artifact-path'], options['--artifact-sha256']),
    artifactRoot: options['--artifact-root'],
    action: command,
  };

  let result;
  if (command === 'pending') result = pendingQuestions(input);
  else if (command === 'ask') result = askQuestion(input);
  else if (command === 'reply') result = replyQuestion(input);
  else if (command === 'events') result = readEvents(input);
  else if (command === 'conflicts') result = detectConflicts(input);
  else if (command === 'digest') {
    if (options['--tail'] !== undefined && !/^(0|[1-9]\d*)$/.test(options['--tail'])) fail('tail_invalid');
    result = buildDigest({ ...input, tail: options['--tail'] === undefined ? 8 : Number(options['--tail']) });
  } else if (command === 'verify-handoff') {
    result = verifyHandoff(input);
  } else if (CONVERSATION.has(command)) result = appendConversation(input);
  else {
    if (options['--timeout-ms'] !== undefined && !/^(0|[1-9]\d*)$/.test(options['--timeout-ms'])) fail('watch_time_invalid');
    if (options['--interval-ms'] !== undefined && !/^(0|[1-9]\d*)$/.test(options['--interval-ms'])) fail('watch_time_invalid');
    const controller = new AbortController(), stop = () => controller.abort();
    process.once('SIGINT', stop); process.once('SIGTERM', stop);
    const onDegraded = info => process.stderr.write(JSON.stringify({ ok: true, warning: 'guio_watch_degradat', ...info }) + '\n');
    try { result = await watchEvents({ ...input, timeoutMs: options['--timeout-ms'] === undefined ? undefined : Number(options['--timeout-ms']), intervalMs: options['--interval-ms'] === undefined ? undefined : Number(options['--interval-ms']), onDegraded, signal: controller.signal }); }
    finally { process.removeListener('SIGINT', stop); process.removeListener('SIGTERM', stop); }
  }
  process.stdout.write(JSON.stringify(result) + '\n');
  return result;
}

if (esMain(import.meta.url)) {
  main().then(result => {
    if (result && result.verified === false) process.exitCode = 1;
  }).catch(error => {
    process.stderr.write(JSON.stringify({
      ok: false,
      error: error.message,
      ...(error.cursorReason ? { cursorReason: error.cursorReason } : {}),
      committed: error.committed === true,
      ...(error.cleanupFailed ? { cleanupFailed: true } : {}),
    }) + '\n');
    process.exitCode = 1;
  });
}
