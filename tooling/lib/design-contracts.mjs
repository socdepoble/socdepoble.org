import { parse } from '@babel/parser';

const sourceFile = file => file.replaceAll('\\', '/').replace(/^src\//, '');
const string = (node, value) => node?.type === 'StringLiteral' && node.value === value;
const identifier = (node, name) => node?.type === 'Identifier' && node.name === name;

/** Only this primitive preview accepts a dynamic color, after a local HEX6 check.
 * The single property contract cannot transport URLs, spreads or arbitrary CSS.
 */
export function isSafeCromStyle(node, file) {
  if (sourceFile(file) !== 'components/universal/PanellCrom.jsx'
    || node?.type !== 'JSXAttribute' || node.name?.name !== 'style') return false;
  const object = node.value?.type === 'JSXExpressionContainer' && node.value.expression;
  if (object?.type !== 'ObjectExpression' || object.properties.length !== 1) return false;
  const property = object.properties[0];
  if (property.type !== 'ObjectProperty' || property.computed || property.method
    || !string(property.key, '--sdp-crom-mostra')) return false;
  const value = property.value;
  if (value?.type !== 'ConditionalExpression' || value.consequent?.type !== 'Identifier'
    || value.alternate?.type !== 'NullLiteral') return false;
  const name = value.consequent.name;
  const test = value.test;
  if (test?.type !== 'LogicalExpression' || test.operator !== '&&') return false;
  const checks = test.left;
  if (checks?.type !== 'LogicalExpression' || checks.operator !== '&&') return false;
  const length = checks.right;
  if (length?.type !== 'BinaryExpression' || length.operator !== '==='
    || length.left?.type !== 'MemberExpression' || length.left.computed
    || !identifier(length.left.object, name) || !identifier(length.left.property, 'length')
    || length.right?.type !== 'NumericLiteral' || length.right.value !== 7) return false;
  const type = checks.left;
  if (type?.type !== 'BinaryExpression' || type.operator !== '==='
    || type.left?.type !== 'UnaryExpression' || type.left.operator !== 'typeof'
    || !identifier(type.left.argument, name) || !string(type.right, 'string')) return false;
  const call = test.right;
  const member = call?.callee;
  return call?.type === 'CallExpression' && call.arguments.length === 1
    && identifier(call.arguments[0], name) && member?.type === 'MemberExpression'
    && !member.computed && identifier(member.property, 'test')
    && member.object?.type === 'RegExpLiteral'
    && member.object.pattern === '^#[0-9a-fA-F]{6}$' && member.object.flags === '';
}

export function cromStyleOffsets(text, file) {
  const offsets = new Set();
  if (sourceFile(file) !== 'components/universal/PanellCrom.jsx') return offsets;
  let ast;
  try { ast = parse(text, { sourceType: 'module', plugins: ['jsx'] }); } catch { return offsets; }
  function visit(node) {
    if (!node || typeof node !== 'object') return;
    if (isSafeCromStyle(node, file)) offsets.add(node.start);
    for (const [key, child] of Object.entries(node)) {
      if (['loc', 'extra', 'comments'].includes(key)) continue;
      if (Array.isArray(child)) child.forEach(visit); else visit(child);
    }
  }
  visit(ast);
  return offsets;
}

const FENCE_RE = /^\s*(`{3,}|~{3,})([^\n]*)$/gm;
const FENCE_LANG_RE = /^(?:css|scss|less|html|xml|svg|javascript|js|jsx|typescript|ts|tsx)(?:\s|$)/;
const LINE_MARKUP_RE = /[<>]|&(?:lt|gt|#\d+|#x[\da-f]+);/i;
const INLINE_DECL_RE = /\b(?:style\s*=|["']?(?:[\w-]*color|background[\w-]*|fill|stroke|border[\w-]*|outline[\w-]*|[\w-]*shadow|--[\w-]+)["']?\s*:)/i;
const DECL_PREFIX_END_RE = /\b(?:style\s*=|["']?(?:[\w-]*color|background[\w-]*|fill|stroke|border[\w-]*|outline[\w-]*|[\w-]*shadow|--[\w-]+)["']?\s*:)$/i;
const RAW_HEX_RE = /#[0-9a-fA-F]{3,8}\b/g;

/** Linear single-pass masker preserving exact byte offsets of documentary #hex tokens. */
function maskDocumentaryHex(rawContent) {
  if (!rawContent.includes('#')) return rawContent;
  const lower = rawContent.toLowerCase();

  let markers = null;
  let markerIdx = 0;
  let fence = null;
  let codeLanguage = null;

  let nextLt = -1;
  let nextGt = -1;
  let nextStyleOpen = -1;
  let nextStyleClose = -1;
  let lastLt = -1;
  let lastGt = -1;
  let lastStyleOpen = -1;
  let lastStyleClose = -1;

  let scanPos = 0;
  let declActive = false;
  let sawNonWs = false;
  let curWordStart = 0;
  let inWsAfterWord = false;
  let inIdentOrQuote = false;
  let initialized = false;

  let cachedLineStart = -1;
  let cachedLine = '';

  const ensureInit = () => {
    if (initialized) return;
    initialized = true;
    markers = Array.from(lower.matchAll(FENCE_RE));
    nextLt = lower.indexOf('<');
    nextGt = lower.indexOf('>');
    nextStyleOpen = lower.indexOf('<style');
    nextStyleClose = lower.indexOf('</style');
  };

  const advanceDeclTo = (target) => {
    while (scanPos < target) {
      const ch = lower[scanPos];
      if (/\s/.test(ch)) {
        if (inIdentOrQuote) {
          inIdentOrQuote = false;
          inWsAfterWord = true;
        }
        if (ch === '\n' && declActive && sawNonWs) {
          declActive = false;
          sawNonWs = false;
        }
      } else {
        if (ch === ';' || ch === '{' || ch === '}') {
          declActive = false;
          sawNonWs = false;
          curWordStart = scanPos + 1;
          inIdentOrQuote = false;
          inWsAfterWord = false;
        } else if (ch === ':' || ch === '=') {
          const ctxStart = Math.max(0, curWordStart - 1);
          if (DECL_PREFIX_END_RE.test(lower.slice(ctxStart, scanPos + 1))) {
            declActive = true;
            sawNonWs = false;
          } else if (declActive) {
            sawNonWs = true;
          }
          curWordStart = scanPos + 1;
          inIdentOrQuote = false;
          inWsAfterWord = false;
        } else {
          if (declActive) sawNonWs = true;
          if (/[\w"'$-]/.test(ch) && ch !== '$') {
            if (!inIdentOrQuote) {
              if (inWsAfterWord || curWordStart > scanPos) curWordStart = scanPos;
              inIdentOrQuote = true;
              inWsAfterWord = false;
            }
          } else {
            curWordStart = scanPos + 1;
            inIdentOrQuote = false;
            inWsAfterWord = false;
          }
        }
      }
      scanPos += 1;
    }
  };

  return rawContent.replace(RAW_HEX_RE, (token, index) => {
    ensureInit();

    while (markerIdx < markers.length) {
      const m = markers[markerIdx];
      const mEnd = m.index + m[0].length;
      if (mEnd <= index) {
        if (!fence) {
          fence = m[1][0];
          codeLanguage = m[2].trim().toLowerCase();
        } else if (m[1][0] === fence) {
          fence = null;
          codeLanguage = null;
        }
        markerIdx += 1;
      } else {
        break;
      }
    }

    let effFence = fence;
    let effLang = codeLanguage;
    if (markerIdx < markers.length) {
      const m = markers[markerIdx];
      const ticksEnd = m.index + m[0].indexOf(m[1]) + m[1].length;
      if (ticksEnd <= index) {
        if (!effFence) {
          effFence = m[1][0];
          effLang = lower.slice(ticksEnd, index).trim().toLowerCase();
        } else if (m[1][0] === effFence) {
          effFence = null;
          effLang = null;
        }
      }
    }

    while (nextLt !== -1 && nextLt < index) {
      lastLt = nextLt;
      nextLt = lower.indexOf('<', nextLt + 1);
    }
    while (nextGt !== -1 && nextGt < index) {
      lastGt = nextGt;
      nextGt = lower.indexOf('>', nextGt + 1);
    }
    while (nextStyleOpen !== -1 && nextStyleOpen + 6 <= index) {
      lastStyleOpen = nextStyleOpen;
      nextStyleOpen = lower.indexOf('<style', nextStyleOpen + 1);
    }
    while (nextStyleClose !== -1 && nextStyleClose + 7 <= index) {
      lastStyleClose = nextStyleClose;
      nextStyleClose = lower.indexOf('</style', nextStyleClose + 1);
    }

    advanceDeclTo(index);

    const lineStart = rawContent.lastIndexOf('\n', index) + 1;
    if (lineStart !== cachedLineStart) {
      const lineEnd = rawContent.indexOf('\n', index);
      cachedLineStart = lineStart;
      cachedLine = rawContent.slice(lineStart, lineEnd === -1 ? undefined : lineEnd);
    }

    // Incomplete/multiline markup and <style> bodies stay in scope too.
    if ((effFence && FENCE_LANG_RE.test(effLang))
      || lastLt > lastGt
      || lastStyleOpen > lastStyleClose
      || LINE_MARKUP_RE.test(cachedLine)
      || declActive
      || INLINE_DECL_RE.test(cachedLine)) return token;
    return ' '.repeat(token.length);
  });
}

/** Generated, JSON-only wiki content is documentary text. Keep all executable
 * source and HTML/CSS-bearing content visible to the raw-color detector.
 * This is deliberately conservative: an ambiguous document receives no masking.
 */
export function designColorSource(text, file) {
  if (sourceFile(file) !== 'data/wikiManifest.js') return text;
  let ast;
  try { ast = parse(text, { sourceType: 'module' }); } catch { return text; }
  const body = ast.program.body;
  const declaration = body[0]?.declaration;
  if (body.length !== 1 || body[0].type !== 'ExportNamedDeclaration'
    || declaration?.type !== 'VariableDeclaration' || declaration.kind !== 'const'
    || declaration.declarations.length !== 1) return text;
  const variable = declaration.declarations[0];
  if (!identifier(variable.id, 'wikiManifest') || variable.init?.type !== 'ObjectExpression') return text;
  // No calls, computed fields, getters, template substitutions or spread values.
  try { JSON.parse(text.slice(variable.init.start, variable.init.end)); } catch { return text; }
  const items = variable.init.properties.find(p => string(p.key, 'items'))?.value;
  if (items?.type !== 'ArrayExpression') return text;
  const replacements = [];
  for (const item of items.elements) {
    if (item?.type !== 'ObjectExpression') continue;
    const content = item.properties.find(p => string(p.key, 'content'))?.value;
    if (content?.type !== 'StringLiteral') continue;
    if (text.slice(content.start, content.end) !== JSON.stringify(content.value)) continue;
    const maskedValue = maskDocumentaryHex(content.value);
    if (maskedValue !== content.value) {
      replacements.push([content.start, content.end, JSON.stringify(maskedValue)]);
    }
  }
  if (replacements.length === 0) return text;
  replacements.sort((a, b) => a[0] - b[0]);
  const parts = [];
  let cursor = 0;
  for (const [start, end, replacement] of replacements) {
    parts.push(text.slice(cursor, start), replacement);
    cursor = end;
  }
  parts.push(text.slice(cursor));
  return parts.join('');
}
