#!/usr/bin/env node
/** Local derivative of G2, not an upstream Tellado script or a PHP AST.
 * Bounded lexical checks: comments and call ancestry are distinguished; aliases,
 * dynamic calls, stored-writer provenance and complete HTML/dataflow remain unknown.
 * No PHP or source expression is executed. See primary-reference receipt in the kit.
 */
import fs from 'node:fs';
import path from 'node:path';
import { pathToFileURL } from 'node:url';

const MAX_CHARS = 4 * 1024 * 1024;
const MAX_DEPTH = 64;
const MAX_TOKENS = 250_000;
const SOURCE_VARS = new Set(['$_GET','$_POST','$_REQUEST','$_COOKIE','$_SERVER','$atts','$attributes','$instancia']);
const SOURCE_CALLS = new Set(['get_post_meta','get_user_meta','get_option']);
const ESCAPERS = new Set(['esc_html','esc_attr','esc_url','esc_js','esc_textarea','absint','intval','wp_kses',
  'socdepoble_enxufe_render_bloc','socdepoble_enxufe_marcatge']);
const LIMITS = ['Lexical detector, not a PHP AST or a proof of absence of XSS.',
  'No alias tracking, dynamic-call resolution, full HTML/printf modelling or stored-writer provenance.',
  'An exact positive privilege branch records unproven writer provenance; a reader capability alone never certifies incoming or stored HTML as safe.',
  'Existing named rendering helpers are retained as local contract assumptions, not independently proven here.'];
const identifierStart = c => c !== undefined && /[A-Za-z_\x80-\uffff]/u.test(c);
const identifierPart = c => c !== undefined && /[A-Za-z_0-9\x80-\uffff]/u.test(c);
const interpolatedSource = value => /\$(?:_GET|_POST|_REQUEST|_COOKIE|_SERVER|atts|attributes|instancia)\b/.test(value);

function htmlState() { return { tag: false, quote: null, script: false, name: '', nameDone: false, closing: false }; }
function feedHtml(state, text, onKses = null) {
  for (let i = 0; i < text.length; i++) {
    const c = text[i];
    if (onKses && state.tag && state.quote && text.startsWith('wp_kses_post', i)) onKses();
    if (!state.tag) { if (c === '<') { state.tag = true; state.name = ''; state.nameDone = false; state.closing = false; } }
    else if (state.quote) { if (c === state.quote) state.quote = null; }
    else if (c === '"' || c === "'") state.quote = c;
    else if (c === '>') { if (state.name === 'script') state.script = !state.closing; state.tag = false; }
    else if (!state.nameDone) {
      if (c === '/' && !state.name) state.closing = true;
      else if (/[A-Za-z0-9:-]/.test(c) && state.name.length < 32) state.name += c.toLowerCase();
      else if (state.name || !/\s/u.test(c)) state.nameDone = true;
    }
  }
}

function lex(source) {
  const tokens = [], unknowns = [];
  if (source.length > MAX_CHARS) return { tokens, unknowns: [{ code: 'LEXICAL_SIZE_LIMIT', detail: `${source.length} characters exceed ${MAX_CHARS}; not analysed.` }] };
  let i = 0, line = 1, php = !source.includes('<?');
  const html = htmlState();
  const token = (kind, value, start, firstLine, extra = {}) => tokens.push({ kind, value, start, end: i, line: firstLine, htmlAttribute: html.tag && Boolean(html.quote), htmlScript: html.script, ...extra });
  while (i < source.length) {
    if (tokens.length >= MAX_TOKENS) { unknowns.push({ code: 'LEXICAL_TOKEN_LIMIT', line }); break; }
    const c = source[i];
    if (!php) {
      if (source.startsWith('<?', i)) { php = true; i += 2; if (source.slice(i, i + 3).toLowerCase() === 'php') i += 3; else if (source[i] === '=') { tokens.push({ kind: 'id', value: 'echo', start: i, end: i + 1, line, htmlAttribute: html.tag && Boolean(html.quote), htmlScript: html.script }); i++; } }
      else { feedHtml(html, c); if (c === '\n') line++; i++; }
      continue;
    }
    if (source.startsWith('?>', i)) { token('punct', ';', i, line); i += 2; php = false; continue; }
    if (/\s/u.test(c)) { if (c === '\n') line++; i++; continue; }
    if (source.startsWith('#[', i)) { unknowns.push({ code: 'PHP_ATTRIBUTE_UNMODELLED', line }); break; }
    if (source.startsWith('//', i) || c === '#') {
      while (i < source.length && source[i] !== '\n' && !source.startsWith('?>', i)) i++;
      continue;
    }
    if (source.startsWith('/*', i)) {
      const firstLine = line; i += 2; let closed = false;
      while (i < source.length) { if (source.startsWith('*/', i)) { i += 2; closed = true; break; } if (source[i++] === '\n') line++; }
      if (!closed) unknowns.push({ code: 'UNCLOSED_COMMENT', line: firstLine });
      continue;
    }
    if (source.startsWith('<<<', i)) { unknowns.push({ code: 'HEREDOC_UNMODELLED', line }); break; }
    if (c === '"' || c === "'" || c === '`') {
      const start = i++, firstLine = line; let closed = false;
      while (i < source.length) {
        if (source[i] === '\\') { if (source[i + 1] === '\n') line++; i += Math.min(2, source.length - i); }
        else if (source[i] === c) { i++; closed = true; break; }
        else { if (source[i++] === '\n') line++; }
      }
      token('string', source.slice(start + 1, closed ? i - 1 : i), start, firstLine, { quote: c });
      if (!closed) unknowns.push({ code: 'UNCLOSED_STRING', line: firstLine });
      if (c === '`') unknowns.push({ code: 'BACKTICK_UNMODELLED', line: firstLine });
      continue;
    }
    if (c === '$' && identifierStart(source[i + 1])) {
      const start = i++, firstLine = line;
      while (identifierPart(source[i])) i++;
      token('var', source.slice(start, i), start, firstLine); continue;
    }
    if (identifierStart(c)) {
      const start = i++, firstLine = line;
      while (identifierPart(source[i])) i++;
      token('id', source.slice(start, i), start, firstLine); continue;
    }
    const start = i++, firstLine = line;
    if ((c === '=' && source[i] === '>') || (c === ':' && source[i] === ':') || (c === '-' && source[i] === '>')) i++;
    token('punct', source.slice(start, i), start, firstLine);
  }
  return { tokens, unknowns };
}

function structure(tokens, unknowns) {
  const pairs = new Map(), stack = [];
  const closes = { ')': '(', ']': '[', '}': '{' };
  for (let i = 0; i < tokens.length; i++) {
    const v = tokens[i].value;
    if (tokens[i].kind !== 'punct') continue;
    if (v === '(' || v === '[' || v === '{') {
      if (stack.length >= MAX_DEPTH) { unknowns.push({ code: 'LEXICAL_DEPTH_LIMIT', line: tokens[i].line }); return null; }
      stack.push(i);
    } else if (closes[v]) {
      const open = stack.pop();
      if (open === undefined || tokens[open].value !== closes[v]) { unknowns.push({ code: 'UNBALANCED_DELIMITER', line: tokens[i].line }); return null; }
      pairs.set(open, i); pairs.set(i, open);
    }
  }
  if (stack.length) { unknowns.push({ code: 'UNCLOSED_DELIMITER', line: tokens[stack.at(-1)].line }); return null; }
  const calls = new Map(), active = [], delta = new Int32Array(tokens.length + 1);
  for (let i = 0; i < tokens.length; i++) {
    const t = tokens[i];
    t.parentCall = active.at(-1) ?? null;
    if (t.value === '(' && t.kind === 'punct' && tokens[i - 1]?.kind === 'id'
      && tokens[i - 2]?.value !== 'function') {
      const beforeName = tokens[i - 2], beforeSlash = tokens[i - 3];
      const global = !['->','::'].includes(beforeName?.value)
        && beforeName?.value.toLowerCase() !== 'new'
        && !(beforeName?.value === '\\' && beforeSlash?.kind === 'id'
          && !['echo','print','return','yield','throw'].includes(beforeSlash.value.toLowerCase()));
      const call = { index: i - 1, open: i, end: pairs.get(i), name: tokens[i - 1].value.toLowerCase(), parent: t.parentCall, global };
      calls.set(i - 1, call); active.push(i - 1);
    } else if (t.value === ')' && t.kind === 'punct' && active.length && calls.get(active.at(-1)).open === pairs.get(i)) active.pop();
  }
  // Exact positive capability condition, not a mention, negation, OR, false&&, or a previous statement.
  for (let i = 0; i + 7 < tokens.length; i++) {
    const call = calls.get(i + 2);
    if (tokens[i].kind === 'id' && tokens[i].value.toLowerCase() === 'if' && tokens[i + 1].value === '('
      && call?.name === 'current_user_can' && call.end === i + 5 && tokens[i + 4].kind === 'string'
      && tokens[i + 4].value === 'unfiltered_html' && tokens[i + 6].value === ')' && tokens[i + 7].value === '{') {
      delta[i + 8]++; delta[pairs.get(i + 7)]--;
    }
  }
  let trusted = 0, statement = { tokens: [], hasScript: false, output: null };
  const statements = [statement], template = htmlState();
  for (let i = 0; i < tokens.length; i++) {
    const t = tokens[i]; trusted += delta[i]; t.trustedHtmlBranch = trusted > 0;
    t.templateAttribute = template.tag && Boolean(template.quote);
    t.templateScript = template.script;
    t.statement = statement; statement.tokens.push(i);
    if (t.kind === 'id' && (t.value.toLowerCase() === 'echo' || t.value.toLowerCase() === 'print')) statement.output ??= t;
    if (t.kind === 'string') {
      if (t.value.toLowerCase().includes('<script')) statement.hasScript = true;
      feedHtml(template, t.value);
    }
    if (t.kind === 'punct' && (t.value === ';' || t.value === '{' || t.value === '}')) {
      statement = { tokens: [], hasScript: false, output: null }; statements.push(statement); Object.assign(template, htmlState());
    }
  }
  return { calls, statements, pairs };
}

function callArguments(call, tokens, pairs) {
  const args = []; let start = call.open + 1;
  for (let i = start; i < call.end; i++) {
    if (tokens[i].kind === 'punct' && ['(','[','{'].includes(tokens[i].value)) { i = pairs.get(i); continue; }
    if (tokens[i].kind === 'punct' && tokens[i].value === ',') { args.push([start,i]); start = i + 1; }
  }
  if (start < call.end) args.push([start,call.end]);
  return args;
}
// Only an OR of named, known constants (optionally parenthesized) is proven here.
// No PHP expression or constant value is evaluated. Anything else is unmeasured.
function jsonFlagsProof(range, tokens) {
  if (!range) return { known: true, hex: false };
  const [start,end] = range; let cursor = start;
  const constants = new Set(['JSON_HEX_TAG','JSON_HEX_AMP','JSON_HEX_APOS','JSON_HEX_QUOT','JSON_UNESCAPED_UNICODE','JSON_UNESCAPED_SLASHES','JSON_INVALID_UTF8_SUBSTITUTE','JSON_THROW_ON_ERROR']);
  function term() {
    const t = tokens[cursor++];
    if (!t || cursor > end) return null;
    if (t.kind === 'id' && constants.has(t.value)) return t.value === 'JSON_HEX_TAG';
    if (t.kind === 'punct' && t.value === '0') return false;
    if (t.kind === 'punct' && t.value === '(') { const value = or(); if (tokens[cursor++]?.value !== ')') return null; return value; }
    return null;
  }
  function or() {
    let value = term(); if (value === null) return null;
    while (cursor < end && tokens[cursor].kind === 'punct' && tokens[cursor].value === '|') {
      cursor++; const next = term(); if (next === null) return null; value = value || next;
    }
    return value;
  }
  const hex = or(); return { known: hex !== null && cursor === end, hex: hex === true };
}

/** Compatibility export retained verbatim from the local Gemini d74b derivative.
 * The detector below uses its own bounded tokenization; this helper is not an authority check. */
export function despullaComentarisPhpPreservantLinies(codi) {
  const s = String(codi || '');
  let out = '';
  let i = 0;
  let quote = null;
  let inLineComment = false;
  let inBlockComment = false;

  while (i < s.length) {
    const c = s[i];
    const next = s[i + 1] || '';

    if (inLineComment) {
      if (c === '\n') {
        inLineComment = false;
        out += '\n';
      } else {
        out += ' ';
      }
      i++;
      continue;
    }

    if (inBlockComment) {
      if (c === '*' && next === '/') {
        inBlockComment = false;
        out += '  ';
        i += 2;
      } else {
        out += c === '\n' ? '\n' : ' ';
        i++;
      }
      continue;
    }

    if (quote) {
      out += c;
      if (c === '\\' && i + 1 < s.length) {
        out += next;
        i += 2;
        continue;
      }
      if (c === quote) {
        quote = null;
      }
      i++;
      continue;
    }

    if (c === "'" || c === '"') {
      quote = c;
      out += c;
      i++;
      continue;
    }

    if (c === '/' && next === '/') {
      inLineComment = true;
      out += '  ';
      i += 2;
      continue;
    }
    if (c === '#') {
      inLineComment = true;
      out += ' ';
      i++;
      continue;
    }
    if (c === '/' && next === '*') {
      inBlockComment = true;
      out += '  ';
      i += 2;
      continue;
    }

    out += c;
    i++;
  }

  return out;
}


export function auditaCodiPhp(codi, fitxer = 'mostra.php') {
  const infraccions = [], avisosHardening = [], source = typeof codi === 'string' ? codi : '';
  const { tokens, unknowns } = lex(source);
  for (let i = 0; i < tokens.length; i++) if (tokens[i].kind === 'id') {
    if (tokens[i].value.toLowerCase() === 'namespace') unknowns.push({ code: 'NAMESPACE_RESOLUTION_UNMODELLED', line: tokens[i].line });
    if (tokens[i].value.toLowerCase() === 'use' && tokens[i + 1]?.value.toLowerCase() === 'function') unknowns.push({ code: 'FUNCTION_IMPORT_UNMODELLED', line: tokens[i].line });
  }
  const shape = structure(tokens, unknowns);
  const seen = new Set();
  function add(code, t, detail, warning = false) {
    const key = `${code}:${t.start}`;
    if (seen.has(key)) return; seen.add(key);
    (warning ? avisosHardening : infraccions).push({ codi: code, fitxer, linia: t.line, detall: detail });
  }
  if (!shape) return { infraccions, avisosHardening, unknowns, limitacions: LIMITS };
  const { calls, statements, pairs } = shape;
  const isSource = (t, index) => (t.kind === 'var' && SOURCE_VARS.has(t.value))
    || (t.kind === 'id' && SOURCE_CALLS.has(calls.get(index)?.name))
    || (t.kind === 'string' && t.quote !== "'" && interpolatedSource(t.value));
  function escaped(index, stop = null, allowPost = false) {
    let parent = tokens[index].parentCall;
    while (parent !== null && parent !== stop) {
      const call = calls.get(parent);
      if (call.global && (ESCAPERS.has(call.name) || (allowPost && call.name === 'wp_kses_post'))) return true;
      parent = call.parent;
    }
    return false;
  }
  for (const [index, call] of calls) {
    const t = tokens[index];
    if (call.name === 'wp_kses_post') {
      if (t.htmlAttribute || t.templateAttribute) add('KSES_POST_EN_ATRIBUT', t, 'Post HTML is not an attribute escape; use esc_attr or esc_url for the actual context.');
      for (let j = call.open + 1; j < call.end; j++) {
        if (!isSource(tokens[j], j) || escaped(j, index)) continue;
        const incoming = tokens[j].kind === 'var' && /^\$_(?:GET|POST|REQUEST|COOKIE|SERVER)$/.test(tokens[j].value);
        if (incoming && t.trustedHtmlBranch) {
          add('HTML_PRIVILEGIAT_REVISAR', t, 'Exact privilege branch, but reader capability does not establish writer intent, nonce or incoming HTML provenance.', true);
          const key = `writer:${t.start}`;
          if (!seen.has(key)) { seen.add(key); unknowns.push({ code: 'HTML_WRITER_PROVENANCE_UNPROVED', line: t.line }); }
        }
        else add('KSES_POST_ENTRADA_NO_CONFIABLE', t, 'Direct unescaped low-trust input reaches post HTML filtering; review the original writer and use text escaping or a short allowlist.');
      }
    }
    if (call.name === 'json_encode') add('PREFERIR_WP_JSON_ENCODE', t, 'Prefer wp_json_encode with contextual encoding flags.', true);
    if (['wp_json_encode','json_encode'].includes(call.name) && (t.htmlScript || t.templateScript)) {
      const proof = jsonFlagsProof(callArguments(call,tokens,pairs)[1],tokens);
      if (!proof.known) unknowns.push({ code: 'JSON_FLAGS_UNMODELLED', line: t.line, detail: 'The second argument is not a proven OR of supported constants; no PHP evaluation performed.' });
      else if (!proof.hex) add('JSON_INLINE_SENSE_HEX_TAG', t, 'Script output uses JSON whose second argument does not prove JSON_HEX_TAG; data and depth arguments are not flags.');
    }
  }
  for (const statement of statements) {
    if (!statement.output) continue;
    for (const index of statement.tokens) if (isSource(tokens[index], index) && !escaped(index, null, true)) {
      add('ECHO_CRU_ENTRADA_USUARI', statement.output, 'An unescaped source remains in this output expression; another escaped operand or comment does not protect it.');
    }
  }
  for (let i = 0; i < tokens.length; i++) {
    const t = tokens[i];
    if (t.kind !== 'string') continue;
    if (tokens[i + 1]?.value === '=>' && tokens[i + 2]?.kind === 'id') {
      const value = tokens[i + 2].value.toLowerCase(), key = t.value.toLowerCase();
      if ((/^on[a-z]+$/.test(key) && value === 'true') || (['script','iframe','object','embed'].includes(key) && value === 'array')) add('KSES_ESQUEMA_PERILLOS', t, 'Potential allowlist declares an active tag or event attribute.');
      if (key === 'style' && value === 'true') add('HARDENING_KSES_STYLE_ATTR', t, 'Style is declared in an allowlist; review the narrowest needed schema.', true);
    }
    // Retained G2 heuristic for literal PHP/HTML templates, not a claim the string executes.
    if (t.value.includes('<?') && t.value.includes('wp_kses_post')) feedHtml(htmlState(), t.value, () => add('KSES_POST_EN_ATRIBUT', t, 'Literal PHP/HTML template contains post filtering in attribute position; inspect its actual consumer.'));
  }
  return { infraccions, avisosHardening, unknowns, limitacions: LIMITS };
}

export function auditaDirectoriPlugin(pluginDir) {
  const infraccions = [], avisosHardening = [], inventariUsosKses = [], unknowns = [];
  let fitxersPhpAuditats = 0;
  function walk(dir) {
    for (const ent of fs.readdirSync(dir, { withFileTypes: true }).sort((a,b) => a.name.localeCompare(b.name))) {
      if (['dist','builds','node_modules'].includes(ent.name)) continue;
      const full = path.join(dir, ent.name), rel = path.relative(pluginDir, full);
      if (ent.isSymbolicLink()) { unknowns.push({ fitxer: rel, code: 'SYMLINK_NOT_READ' }); continue; }
      if (ent.isDirectory()) walk(full);
      else if (ent.isFile() && ent.name.endsWith('.php')) {
        const code = fs.readFileSync(full, 'utf8'), result = auditaCodiPhp(code, rel); fitxersPhpAuditats++;
        infraccions.push(...result.infraccions); avisosHardening.push(...result.avisosHardening);
        unknowns.push(...result.unknowns.map(x => ({ fitxer: rel, ...x })));
        // Inventory is lexical too; counts actual identifier tokens, not comments or docs.
        for (const t of lex(code).tokens) if (t.kind === 'id' && ['wp_kses','wp_kses_post'].includes(t.value.toLowerCase())) inventariUsosKses.push({ fitxer: rel, linia: t.line, codi: t.value });
      }
    }
  }
  walk(pluginDir);
  if (fitxersPhpAuditats === 0) unknowns.push({ code: 'EMPTY_PHP_INVENTORY' });
  return { ok: infraccions.length === 0 && unknowns.length === 0, fitxersPhpAuditats, totalUsosKses: inventariUsosKses.length,
    inventariUsosKses, avisosHardening, infraccions, unknowns, limitacions: LIMITS };
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  try {
    const args = process.argv.slice(2); let pluginDir = path.resolve(process.cwd(), 'wordpress-plugin');
    for (let i = 0; i < args.length; i++) if (args[i] === '--plugin-dir' && args[i + 1]) pluginDir = path.resolve(args[++i]);
    const res = auditaDirectoriPlugin(pluginDir); console.log(JSON.stringify(res, null, 2)); process.exitCode = res.ok ? 0 : 1;
  } catch { console.log(JSON.stringify({ ok: false, unknowns: [{ code: 'INPUT_UNREADABLE' }] })); process.exitCode = 1; }
}
