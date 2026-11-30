/** IDEA-463 · Candidat d'integració; no modifica el motor global ni cap hook.
 * Preview pur per defecte. Una actualització explícita només pot afectar el
 * torn propi, amb preimatge del pla, CAS del registre i pany canònic del torn.
 */
import fs from 'node:fs';
import path from 'node:path';
import { isUtf8 } from 'node:buffer';
import { createHash } from 'node:crypto';
import { markdownProse } from '../lib/markdown-prose.mjs';
import { readTurn, mutateTurn } from '../documental/turns.mjs';
import { ESCRIPTORI_DIR, PROJECT_DIR } from './lib/project_paths.mjs';

/* v1.2.29 · Costura de Claude (porta de rutes canòniques R1) · El pla vinculat ha de ser un pla d'implementació de
   l'Escriptori: la ruta relativa ix de la SSOT (project_paths.mjs), no d'un literal. */
const ESCRIPTORI_RELATIU = path.relative(PROJECT_DIR, ESCRIPTORI_DIR).split(path.sep).join('/');
const RE_PLA_VINCULAT = new RegExp(`^${ESCRIPTORI_RELATIU.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}/\\d{6}_\\d{4}_pla_implementacio_[a-z0-9_]+\\.md$`);

const sha = raw => createHash('sha256').update(raw).digest('hex');
const HASH = /^[a-f0-9]{64}$/;
const MAX_PLAN_BYTES = 2 * 1024 * 1024;
const fail = message => { throw new Error(`jarvis_guard: ${message}`); };

export function resultatPreflight(verdict) {
  const decision = typeof verdict?.decision === 'string' ? verdict.decision : 'unknown';
  const ok = decision === 'allow';
  return Object.freeze({ ok, decision, popupRisk: ['ask', 'force_ask'].includes(decision),
    reason: typeof verdict?.reason === 'string' ? verdict.reason.slice(0, 4000) : null,
    exitCode: ok ? 0 : 2 });
}

/** Conserva tota la norma fora del Guió Viu. Usa offsets de la prosa real:
 * un títol escrit dins de codi/comentari mai delimita una secció executable. */
export function empremtaNormativaPla(raw) {
  if (typeof raw !== 'string' || Buffer.byteLength(raw) > MAX_PLAN_BYTES) fail('pla invàlid');
  const prose = markdownProse(raw);
  const matches = [...prose.matchAll(/^ {0,3}### 4\. Guió Viu de Coordinació Atòmica[^\r\n]*\r?$/gm)];
  if (matches.length !== 1) fail('Guió Viu absent o ambigu');
  const start = matches[0].index + matches[0][0].length;
  const following = /^ {0,3}#{1,3} [^\r\n]+/gm;
  following.lastIndex = start;
  const next = following.exec(prose);
  if (!next) fail('fi del Guió Viu absent');
  // El marcador canònic de la secció següent també és norma.
  const marker = '<!-- SDP:SECTION pla.implementacio.s5 -->';
  const markerAt = raw.lastIndexOf(marker, next.index);
  const end = markerAt >= start && !raw.slice(markerAt + marker.length, next.index).trim() ? markerAt : next.index;
  return sha(raw.slice(0, start) + '\n<!-- GUIO OMIT -->\n' + raw.slice(end));
}

function regular(root, relative) {
  if (typeof relative !== 'string' || path.isAbsolute(relative) || relative.includes('\\')
      || relative.split('/').some(s => !s || s === '.' || s === '..')) fail('ruta invàlida');
  let file = root;
  for (const segment of relative.split('/')) {
    file = path.join(file, segment);
    const stat = fs.lstatSync(file);
    if (stat.isSymbolicLink() || (!stat.isDirectory() && (!stat.isFile() || stat.nlink !== 1))) fail('ruta no regular');
  }
  return file;
}

function readPlan(root, relative) {
  const file = regular(root, relative), before = fs.lstatSync(file);
  if (!before.isFile() || before.size > MAX_PLAN_BYTES) fail('pla no regular o massa gran');
  const fd = fs.openSync(file, fs.constants.O_RDONLY | fs.constants.O_NOFOLLOW);
  try {
    const stat = fs.fstatSync(fd);
    if (!stat.isFile() || stat.nlink !== 1 || stat.dev !== before.dev || stat.ino !== before.ino) fail('pla substituït');
    const bytes = fs.readFileSync(fd), after = fs.lstatSync(regular(root, relative));
    if (after.dev !== stat.dev || after.ino !== stat.ino || bytes.length > MAX_PLAN_BYTES || !isUtf8(bytes)) fail('pla substituït o UTF-8 invàlid');
    return bytes.toString('utf8');
  } finally { fs.closeSync(fd); }
}

/** priorPlan són els bytes capturats quan es va vincular el pla. Sense eixa
 * preimatge no es pot inferir que un canvi de hash siga només conversa. */
export function sincronitzaPlaPropi({ root, turnId, actor, priorPlan, expectedPlanSha256,
  expectedRevision, apply = false } = {}) {
  if (typeof root !== 'string' || !path.isAbsolute(root) || typeof actor !== 'string' || !actor.trim()
      || !Number.isSafeInteger(expectedRevision) || !HASH.test(expectedPlanSha256 || '') || typeof apply !== 'boolean'
      || typeof priorPlan !== 'string' || Buffer.byteLength(priorPlan) > MAX_PLAN_BYTES) fail('petició incompleta');
  root = fs.realpathSync(root);
  if (typeof turnId !== 'string' || !/^torn_[a-f0-9-]{36}$/.test(turnId)) fail('torn invàlid');
  regular(root, `.agents/runtime/turns/${turnId}.json`);
  const inspect = turn => {
    if (turn.actor !== actor || !['planned', 'verified'].includes(turn.state) || turn.revision !== expectedRevision) fail('actor, estat o revisió divergents');
    const file = turn.plan?.file;
    if (typeof file !== 'string' || !RE_PLA_VINCULAT.test(file)) fail('pla vinculat invàlid');
    if (sha(priorPlan) !== turn.plan.hash) fail('preimatge del pla divergent');
    const current = readPlan(root, file);
    if (sha(current) !== expectedPlanSha256) fail('CAS del pla divergent');
    const normative = empremtaNormativaPla(priorPlan);
    if (empremtaNormativaPla(current) !== normative) fail('la norma del pla ha canviat');
    return { turnId, actor, file, from: turn.plan.hash, to: expectedPlanSha256,
      normative, changed: turn.plan.hash !== expectedPlanSha256 };
  };
  const preview = inspect(readTurn(root, turnId));
  if (!apply || !preview.changed) return { ...preview, applied: false };
  return mutateTurn(root, turnId, turn => {
    regular(root, `.agents/runtime/turns/${turnId}.json`);
    const checked = inspect(turn);
    turn.plan.hash = checked.to;
    turn.verification = null;
    turn.state = 'planned';
    turn.history.push({ action: 'jarvis-sync-own-plan', actor, file: checked.file,
      fromHash: checked.from, toHash: checked.to, normativeSha256: checked.normative, at: new Date().toISOString() });
    return { ...checked, applied: true };
  });
}
