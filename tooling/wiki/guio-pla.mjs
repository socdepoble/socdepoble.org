#!/usr/bin/env node
/** IDEA-437: diàleg cooperatiu dins del Guió Viu del pla, sense tocar altres spans.
 * ask/reply fan I/O local sota un pany curt, CAS, temporal 0600 i fsync+rename.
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
const RECORD_PREFIX = '<!-- SDP:GUIO:v1 ';
const sha = value => createHash('sha256').update(value).digest('hex');
const fail = code => { throw new Error(`guio_${code}`); };
const actorText = value => {
  if (typeof value !== 'string' || !/^[A-Z][A-Z0-9_-]{0,31}$/.test(value)) fail('actor_invalid');
  return value;
};
const messageText = value => {
  if (typeof value !== 'string' || !value.trim() || value.length > 8192 || /[\x00-\x08\x0b\x0c\x0e-\x1f\x7f]/.test(value)) fail('message_invalid');
  return value;
};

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
  const fd = fs.openSync(file, fs.constants.O_RDONLY | fs.constants.O_NOFOLLOW);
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

function journal(body) {
  const records = [...body.matchAll(/^<!-- SDP:GUIO:v1 ([A-Za-z0-9_-]+) -->\r?$/gm)];
  if (body.split(RECORD_PREFIX).length - 1 !== records.length) fail('record_malformed');
  const questions = new Map();
  for (const match of records) {
    let event;
    try { event = JSON.parse(Buffer.from(match[1], 'base64url').toString('utf8')); } catch { fail('record_invalid'); }
    if (!event || event.schema !== 'sdp.guio.v1' || !ID.test(event.id ?? '') || !['ask', 'reply'].includes(event.action)
      || !/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}\.\d{3}Z$/.test(event.at ?? '') || !Number.isFinite(Date.parse(event.at))
      || Object.keys(event).sort().join('|') !== 'action|actor|at|id|message|schema') fail('record_invalid');
    actorText(event.actor); messageText(event.message);
    if (event.action === 'reply' && event.actor !== 'MARIA') fail('record_invalid');
    if (event.action === 'ask') {
      if (questions.has(event.id)) fail('duplicate_id');
      questions.set(event.id, { id: event.id, actor: event.actor, question: event.message, at: event.at, reply: null });
    } else {
      const question = questions.get(event.id);
      if (!question) fail('reply_without_question');
      if (question.reply) fail('duplicate_reply');
      question.reply = { actor: event.actor, message: event.message, at: event.at };
    }
  }
  return questions;
}

function escapeMessage(value) {
  return value.replaceAll('&', '&amp;').replaceAll('<', '&lt;').replaceAll('>', '&gt;').replace(/[\\`*_[\]#|]/g, '\\$&');
}

function eventBlock(event, question, eol) {
  const time = new Intl.DateTimeFormat('en-GB', { timeZone: 'Europe/Madrid', hour: '2-digit', minute: '2-digit', hour12: false }).format(new Date(event.at));
  const direction = event.action === 'ask' ? `${event.actor} -> MARIA` : `${event.actor} -> ${question.actor}`;
  const state = event.action === 'ask' ? 'PENDENT' : 'RESOLT ✅';
  const encoded = Buffer.from(JSON.stringify(event)).toString('base64url');
  const lines = escapeMessage(event.message).split(/\r\n|\r|\n/).map(line => `  - ${line}`).join(eol);
  return `${RECORD_PREFIX}${encoded} -->${eol}- **\`[${direction} · ${time} · ${state}]\`** · \`${event.id}\`${eol}${lines}${eol}`;
}

/** El hash retornat permet a una resposta humana usar CAS amb --expected-sha256. */
export function pendingQuestions({ root, file }) {
  const target = destination(root, file), current = readRegular(target.absolute), area = section(current.text);
  return { ok: true, hash: current.hash, pending: [...journal(area.body).values()].filter(item => !item.reply) };
}

function mutate({ root, file, actor, message, id, expectedHash, now = new Date() }, action) {
  actorText(actor); messageText(message);
  if (action === 'reply' && actor !== 'MARIA') fail('reply_actor_must_be_maria');
  if (id === undefined && action === 'ask') id = `q_${randomUUID()}`;
  if (!ID.test(id ?? '')) fail('id_invalid');
  if (expectedHash !== undefined && !/^[a-f0-9]{64}$/.test(expectedHash)) fail('hash_invalid');
  const at = now.toISOString(), target = destination(root, file), lock = path.join(target.parent, `.${path.basename(target.absolute)}.guio.lock`);
  let lockFd;
  try { lockFd = fs.openSync(lock, 'wx', 0o600); }
  catch (error) { if (error.code === 'EEXIST') fail('locked'); throw error; }
  let temporary, committed = false;
  try {
    fs.writeFileSync(lockFd, `${process.pid}\n`);
    const before = readRegular(target.absolute);
    if (expectedHash !== undefined && before.hash !== expectedHash) fail('cas_stale');
    const area = section(before.text), entries = journal(area.body), question = entries.get(id);
    if (action === 'ask' && question) fail('duplicate_id');
    if (action === 'reply' && !question) fail('question_missing');
    if (action === 'reply' && question.reply) fail('already_resolved');
    const event = { schema: 'sdp.guio.v1', action, id, actor, message, at };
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
    return { ok: true, id, state: action === 'ask' ? 'pending' : 'resolved', hash: sha(Buffer.from(next)) };
  } catch (error) { if (committed) error.committed = true; throw error; }
  finally { if (temporary) fs.unlinkSync(temporary); fs.closeSync(lockFd); fs.unlinkSync(lock); }
}

export function askQuestion(options) { return mutate({ ...options, message: options.question }, 'ask'); }
export function replyQuestion(options) { return mutate(options, 'reply'); }

export function main(argv = process.argv.slice(2)) {
  if (argv.length === 1 && argv[0] === '--help') {
    process.stdout.write(`Ús: node tooling/wiki/guio-pla.mjs ask|reply|pending --root DIR --file ${DESK}/AAMMDD_HHMM_pla_implementacio_titol.md [--actor CODEX|MARIA --question TEXT|--message TEXT --id q_UUID --expected-sha256 HASH]\nask crea un id estable; reply exigix actor MARIA i id existent. Actor és declaratiu, no autenticació ni permís OS.\npending enumera només registres creats per esta eina; els diàlegs manuals previs es conserven intactes.\nCAS compara la preimatge abans i després; --expected-sha256 rebutja una preimatge ja caducada.\nUn error amb committed=true indica publicació feta però fsync final fallit: revisa pending abans de repetir.\n`); return;
  }
  const [command, ...args] = argv, options = {};
  if (!['ask', 'reply', 'pending'].includes(command)) fail('command_invalid');
  const allowed = command === 'pending' ? ['--root', '--file'] : ['--root', '--file', '--actor', '--id', '--expected-sha256', command === 'ask' ? '--question' : '--message'];
  for (let i = 0; i < args.length; i += 2) {
    if (!allowed.includes(args[i]) || args[i + 1] === undefined || Object.hasOwn(options, args[i])) fail('arguments_invalid');
    options[args[i]] = args[i + 1];
  }
  const input = { root: options['--root'], file: options['--file'], actor: options['--actor'], id: options['--id'],
    question: options['--question'], message: options['--message'], expectedHash: options['--expected-sha256'] };
  const result = command === 'pending' ? pendingQuestions(input) : command === 'ask' ? askQuestion(input) : replyQuestion(input);
  process.stdout.write(JSON.stringify(result) + '\n');
}

if (esMain(import.meta.url)) {
  try { main(); } catch (error) { process.stderr.write(JSON.stringify({ ok: false, error: error.message, committed: error.committed === true }) + '\n'); process.exitCode = 1; }
}
