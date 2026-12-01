/** IDEA-469 / M4-A: prova de font JSX semàntica, complementària al DOM renderitzat.
 * No forma part del runtime. El lèxic es comprova només en controls/recomptes JSX,
 * no en prosa, comentaris, noms de categories o codi de conversa.
 */
import { parse } from '@babel/parser';
import fs from 'node:fs';
import path from 'node:path';
import { createHash } from 'node:crypto';
import { fileURLToPath, pathToFileURL } from 'node:url';

export const PUBLIC_SURFACES = Object.freeze([
  'src/components/PedraSeca/organismes/UniversalCard.jsx',
  'src/components/universal/PageFrame.jsx',
  'src/components/universal/UniversalPage.jsx',
  'src/sections/mur/TargetaDelMur.jsx',
  'src/sections/mercat/TargetaDelMercat.jsx',
  'src/sections/detail/ItemDetailSection.jsx',
  'src/sections/detail/PageDetailSection.jsx',
  'src/sections/notes/NotesDetail.jsx'
]);
export const DEFERRED_SURFACES = Object.freeze({
  'src/components/patrimoni/JocDonParlesCard.jsx': 'LINGUISTIC_CONSENSUS_PENDING_HUMAN_CRITERION',
  'src/sections/xat/components/Bombolla.jsx': 'CHAT_MESSAGE_EMOJI_OUTSIDE_PUBLIC_VANITY_SCOPE'
});
const normalize = value => String(value ?? '').normalize('NFKC').replace(/[’‘´`ʼ]/gu, "'").replace(/\s+/gu, ' ').trim();
const reaction = /^(?:\d+[\s.,+]*)?(?:unlike\b|likes?\b|liked\b|(?:no\s+)?m[ '\s]*agrad(?:a|es|en)\b|me\s+gustan?\b|g[uú]stame\b|gogoko\b|atsegin\b)/iu;
const iconNames = new Set(['Heart', 'HeartIcon', 'ThumbsUp', 'ThumbsDown']);
const iconToken = /(?:^|[\s_:/#-])(?:heart|thumbs?[-_]?(?:up|down))(?=$|[\s_.:/#-])/iu;
const publicMarker = /(?:^|[\s_:/#-])(?:likes?|unlike)(?:$|[\s_:/#-])|(?:^|\W)(?:likeCount|likesCount|countLikes|toggleLike|onLike)(?:$|\W)/iu;
const glyph = /[❤♥♡❣👍👎💖💗💓💘💙💚💛💜🤍🖤💕💞💝💟💔🧡🤎🩷🩵🩶🫶]/u;
const controlTags = new Set(['button', 'Boto', 'a', 'Link']);
const controlRoles = new Set(['button', 'switch', 'menuitem', 'checkbox', 'radio']);
function walk(node, visit) {
  if (!node || typeof node !== 'object') return;
  if (typeof node.type === 'string') visit(node);
  for (const [key, value] of Object.entries(node)) {
    if (['loc', 'extra', 'comments', 'tokens'].includes(key)) continue;
    if (Array.isArray(value)) value.forEach(child => walk(child, visit));
    else if (value && typeof value === 'object') walk(value, visit);
  }
}
const jsxName = node => node?.type === 'JSXIdentifier' ? node.name : node?.type === 'JSXMemberExpression' ? `${jsxName(node.object)}.${jsxName(node.property)}` : '';
const literal = node => node?.type === 'StringLiteral' ? node.value : node?.type === 'JSXExpressionContainer' ? literal(node.expression) : null;

// Binding resolution is lexical: a declaration/parameter in a nested scope never
// overwrites another component's constant or a shadowed imported icon identity.
function lexicalIndex(ast) {
  const scopes = new WeakMap(), root = { parent: null, kind: 'function', bindings: new Map() };
  const functions = new Set(['FunctionDeclaration', 'FunctionExpression', 'ArrowFunctionExpression', 'ObjectMethod', 'ClassMethod']);
  const namesOf = pattern => {
    if (!pattern) return [];
    if (pattern.type === 'Identifier') return [pattern.name];
    if (pattern.type === 'RestElement') return namesOf(pattern.argument);
    if (pattern.type === 'AssignmentPattern') return namesOf(pattern.left);
    if (pattern.type === 'ArrayPattern') return pattern.elements.flatMap(namesOf);
    if (pattern.type === 'ObjectPattern') return pattern.properties.flatMap(property => namesOf(property.type === 'RestElement' ? property.argument : property.value));
    return [];
  };
  const declare = (scope, pattern, binding) => { for (const name of namesOf(pattern)) scope.bindings.set(name, { ...binding }); };
  function visit(node, inherited) {
    if (!node || typeof node !== 'object' || typeof node.type !== 'string') return;
    if (['FunctionDeclaration', 'ClassDeclaration'].includes(node.type) && node.id) declare(inherited, node.id, { kind: 'unknown', values: [] });
    let scope = inherited;
    if (functions.has(node.type)) {
      scope = { parent: inherited, kind: 'function', bindings: new Map() };
      if (node.type === 'FunctionExpression' && node.id) declare(scope, node.id, { kind: 'unknown', values: [] });
      for (const parameter of node.params) declare(scope, parameter, { kind: 'unknown', values: [] });
    } else if (['BlockStatement', 'CatchClause', 'ForStatement', 'ForInStatement', 'ForOfStatement'].includes(node.type)) {
      scope = { parent: inherited, kind: 'block', bindings: new Map() };
      if (node.param) declare(scope, node.param, { kind: 'unknown', values: [] });
    }
    scopes.set(node, scope);
    if (node.type === 'VariableDeclaration') for (const declaration of node.declarations) {
      let owner = scope;
      if (node.kind === 'var') while (owner.parent && owner.kind !== 'function') owner = owner.parent;
      declare(owner, declaration.id, { kind: 'value', values: declaration.id.type === 'Identifier' && declaration.init ? [declaration.init] : [] });
    }
    if (node.type === 'ImportDeclaration') for (const specifier of node.specifiers) {
      const lucide = node.source.value === 'lucide-react';
      const kind = lucide && specifier.type === 'ImportNamespaceSpecifier' ? 'icon_namespace' : lucide && iconNames.has(specifier.imported?.name) ? 'icon' : 'unknown';
      declare(scope, specifier.local, { kind, values: [] });
    }
    for (const [key, value] of Object.entries(node)) {
      if (['loc', 'extra', 'comments', 'tokens'].includes(key)) continue;
      if (Array.isArray(value)) value.forEach(child => visit(child, scope));
      else if (value && typeof value === 'object') visit(value, scope);
    }
  }
  visit(ast, root);
  const resolveBinding = (name, node) => {
    for (let scope = scopes.get(node); scope; scope = scope.parent) if (scope.bindings.has(name)) return scope.bindings.get(name);
    return null;
  };
  walk(ast, node => {
    if (node.type === 'AssignmentExpression' && node.left.type === 'Identifier') {
      const binding = resolveBinding(node.left.name, node);
      if (binding?.kind === 'value') binding.values.push(node.right);
    }
  });
  return { resolveBinding };
}
const textCounter = value => {
  const text = normalize(value), number = '[0-9]+(?:[., \\u202f][0-9]+)*(?:\\s*[kKmM])?';
  const label = "(?:likes?|m[ '\\s]*agrad(?:a|es|en)|me\\s+gustas?|g[uú]stames?|atsegin|gogoko)";
  return new RegExp(`^(?:${number}\\s+${label}|${label}\\s*:?\\s+${number})$`, 'iu').test(text);
};

/** Does not evaluate JavaScript, imports, callbacks or dictionary code. Dictionaries are supplied
 * as trusted already-loaded flat objects by tests; all5translations of a used key are inspected. */
export function inspectPublicJsx(source, { filename = '<fixture>', dictionaries = {} } = {}) {
  if (typeof source !== 'string' || Buffer.byteLength(source) > 1024 * 1024) throw Error('ZERO_VANITY_SOURCE_BOUNDS');
  const ast = parse(source, { sourceType: 'module', plugins: ['jsx'] });
  const deferred = DEFERRED_SURFACES[filename];
  if (deferred) return { filename, findings: [], deferred: [{ reason: deferred }], coverage: 'outside_automated_verdict' };
  const findings = [], keys = new Set(), { resolveBinding } = lexicalIndex(ast);
  const isIcon = (name, node, seen = new Set()) => {
    const [base, member] = name.split('.'), binding = resolveBinding(base, node);
    if (!binding || seen.has(binding)) return false;
    if (member) return binding.kind === 'icon_namespace' && iconNames.has(member);
    if (binding.kind === 'icon') return true;
    return binding.values?.some(value => value?.type === 'Identifier' && isIcon(value.name, value, new Set([...seen, binding]))) ?? false;
  };
  const texts = (node, seen = new Set()) => {
    if (!node) return [];
    if (node.type === 'StringLiteral') return [node.value];
    if (node.type === 'NumericLiteral') return [String(node.value)];
    if (node.type === 'JSXText') return [node.value];
    if (node.type === 'JSXExpressionContainer') return texts(node.expression, seen);
    if (node.type === 'Identifier') {
      const binding = resolveBinding(node.name, node);
      return binding && !seen.has(binding) ? (binding.values ?? []).flatMap(value => texts(value, new Set([...seen, binding]))) : [];
    }
    if (node.type === 'TemplateLiteral') return node.quasis.map(q => q.value.cooked ?? '').concat(node.expressions.flatMap(e => texts(e, seen)));
    if (node.type === 'BinaryExpression' && node.operator === '+') {
      const left = texts(node.left, seen), right = texts(node.right, seen);
      return left.length === 1 && right.length === 1 ? [left[0] + right[0]] : [...left, ...right];
    }
    if (node.type === 'ConditionalExpression') return [...texts(node.consequent, seen), ...texts(node.alternate, seen)];
    if (node.type === 'LogicalExpression') return texts(node.right, seen);
    if (node.type === 'CallExpression' && ['t', 'tradueix'].includes(node.callee.name)) {
      const args = node.callee.name === 'tradueix' ? node.arguments.slice(1) : node.arguments;
      const strings = args.flatMap(arg => arg.type === 'ArrayExpression' ? arg.elements.flatMap(e => texts(e, seen)) : texts(arg, seen));
      const key = strings[0];
      if (key) keys.add(key);
      return strings.concat(Object.values(dictionaries).flatMap(dictionary => Object.hasOwn(dictionary, key ?? '') ? [String(dictionary[key])] : []));
    }
    if (node.type === 'JSXElement' || node.type === 'JSXFragment') return node.children.flatMap(child => texts(child, seen));
    return [];
  };
  const report = (node, reason, evidence) => findings.push({ reason, line: node.loc?.start.line ?? null, evidence: normalize(evidence).slice(0, 180) });
  walk(ast, node => {
    if (node.type !== 'JSXElement') return;
    const tag = jsxName(node.openingElement.name), attrs = new Map(node.openingElement.attributes.filter(a => a.type === 'JSXAttribute').map(a => [jsxName(a.name), a.value]));
    const attrText = name => texts(attrs.get(name)).map(normalize).join(' ');
    const type = attrText('type');
    const control = controlTags.has(tag) || tag === 'input' && ['button', 'submit', 'reset', 'checkbox', 'radio'].includes(type) || controlRoles.has(attrText('role'));
    const isClassification = tag === 'a' && attrText('className').split(/\s/u).includes('sp-card-label') && !attrs.has('aria-pressed') && !attrs.has('data-action')
      || tag === 'button' && attrText('className').split(/\s/u).includes('sdp-classificacio-pindola') && literal(attrs.get('aria-haspopup')) === 'dialog';
    const marker = ['className', 'id', 'data-action', 'data-testid'].map(attrText).join(' ');
    const counter = attrs.has('data-like-count') || attrs.has('data-likes-count') || publicMarker.test(marker);
    if (counter && (!isClassification || ['data-like-count', 'data-likes-count'].some(key => attrs.has(key)))) report(node, 'JSX_REACTION_MARKER', marker);
    if (['UniversalCard', 'PageFrame', 'UniversalPage'].includes(tag)) for (const name of ['showLike', 'showLikes', 'onLike', 'likeCount', 'likesCount']) {
      const value = attrs.get(name), disabled = value?.type === 'JSXExpressionContainer' && value.expression.type === 'BooleanLiteral' && !value.expression.value;
      if (attrs.has(name) && !disabled) report(node, 'JSX_PUBLIC_REACTION_PROP', name);
    }
    if (control) {
      const names = ['aria-label', 'title', ...(tag === 'input' ? ['value'] : [])].flatMap(name => texts(attrs.get(name))).concat(texts(node), texts(node).join(''));
      if (!isClassification) for (const name of names) if (reaction.test(normalize(name))) report(node, 'JSX_REACTION_ACTION_NAME', name);
      for (const name of names) if (glyph.test(name)) report(node, 'JSX_APPROVAL_GLYPH_CONTROL', name);
      walk(node, child => {
        if (child.type === 'JSXElement') {
          const childTag = jsxName(child.openingElement.name);
          if (isIcon(childTag, child)) report(node, 'JSX_APPROVAL_ICON_CONTROL', childTag);
          for (const attr of child.openingElement.attributes.filter(a => a.type === 'JSXAttribute')) if (['className', 'data-icon', 'data-lucide', 'href', 'src'].includes(jsxName(attr.name))) {
            for (const text of texts(attr.value)) if (iconToken.test(text)) report(node, 'JSX_APPROVAL_ICON_CONTROL', text);
          }
        }
      });
      for (const name of ['onClick', 'onChange']) {
        const value = attrs.get(name);
        walk(value, child => {
          if (child.type === 'Identifier' && /^(?:toggleLike|onLike|incrementLikes|setLikes|likePost|likePublication)$/.test(child.name)) report(node, 'JSX_REACTION_HANDLER', child.name);
        });
      }
    } else if (['span', 'output', 'div'].includes(tag)) {
      const rendered = normalize(texts(node).join(' ')), names = ['aria-label', 'title'].map(attrText);
      if (textCounter(rendered)) report(node, 'JSX_TEXT_PUBLIC_COUNTER', rendered);
      if (names.some(name => reaction.test(name)) && (/\d/u.test(rendered) || attrs.has('aria-valuenow'))) report(node, 'JSX_NAMED_PUBLIC_COUNTER', names.join(' '));
    }
  });
  return { filename, findings, deferred: [], translationKeys: [...keys].sort(), coverage: 'explicit_jsx_controls_and_counters' };
}

/** CLI llegible i auditable: fitxers declarats, sense generar ni modificar artefactes. */
export function auditPublicSources({ root, dictionaries }) {
  const results = [...PUBLIC_SURFACES, ...Object.keys(DEFERRED_SURFACES)].map(filename => {
    const source = fs.readFileSync(path.join(root, filename));
    const result = inspectPublicJsx(source.toString('utf8'), { filename, dictionaries });
    return { ...result, sha256: createHash('sha256').update(source).digest('hex') };
  });
  return { schema: 'sdp.zero-vanitat.v1', valid: !results.some(result => result.findings.length),
    coverage: 'eight_explicit_public_sources_plus_rendered_test_contracts',
    globalClosureClaimed: false, runtimeChanges: false, results };
}
async function main(argv) {
  if (argv.length && (argv.length !== 2 || argv[0] !== '--root')) throw Error('Ús: zero-vanitat.mjs [--root ARREL]');
  const root = path.resolve(argv[1] ?? path.join(path.dirname(fileURLToPath(import.meta.url)), '../..'));
  const dictionaries = {};
  for (const language of ['ca', 'es', 'en', 'eu', 'gl']) dictionaries[language] = (await import(pathToFileURL(path.join(root, 'src/config/idiomes', language + '.js')).href)).default;
  const result = auditPublicSources({ root, dictionaries });
  process.stdout.write(JSON.stringify(result) + '\n');
  return result.valid ? 0 : 1;
}
const mainFile = process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url);
if (mainFile) main(process.argv.slice(2)).then(code => { process.exitCode = code; }, () => {
  process.stderr.write('ZERO_VANITY: font, sintaxi o àmbit invàlid; no s’acredita cap verd.\n'); process.exitCode = 2;
});
