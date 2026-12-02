#!/usr/bin/env node
/**
 * P-AUT-05 (Craft Anything / bfcache) · Porta estàtica contra listeners `unload`
 * i `beforeunload` no exempts a `src/` que trenquen la memòria cau enrere/avant
 * (Back-Forward Cache) en navegadors mòbils i escriptori.
 */
import fs from 'node:fs';
import path from 'node:path';
import { parse } from '@babel/parser';
import { esMain } from '../lib/arrel.mjs';

export const EXEMPCIONS_BEFOREUNLOAD = Object.freeze({
  'src/sections/multimedia/useGestorArxiusLocals.js':
    'Avís legítim de treball local pendent de desar mentre hi ha fitxers locals sense pujar'
});

const EXTENSIONS = /\.(?:[cm]?jsx?|tsx?)$/i;
const TEST_FILE = /\.(?:test|spec)\.(?:[cm]?jsx?|tsx?)$/i;

function llistaFitxersFont(dir, arrel) {
  const sortida = [];
  if (!fs.existsSync(dir)) return sortida;
  for (const ent of fs.readdirSync(dir, { withFileTypes: true })) {
    if (ent.name === 'node_modules' || ent.name === '.git' || ent.name === 'dist') continue;
    const ple = path.join(dir, ent.name);
    if (ent.isDirectory()) {
      sortida.push(...llistaFitxersFont(ple, arrel));
    } else if (ent.isFile() && EXTENSIONS.test(ent.name) && !TEST_FILE.test(ent.name)) {
      sortida.push(path.relative(arrel, ple).replace(/\\/g, '/'));
    }
  }
  return sortida.sort();
}

function recorreAst(node, visita) {
  if (!node || typeof node !== 'object') return;
  if (typeof node.type === 'string') visita(node);
  for (const clau of Object.keys(node)) {
    if (clau === 'loc' || clau === 'start' || clau === 'end' || clau === 'tokens' || clau === 'comments') continue;
    const valor = node[clau];
    if (Array.isArray(valor)) {
      for (const fill of valor) {
        if (fill && typeof fill === 'object') recorreAst(fill, visita);
      }
    } else if (valor && typeof valor === 'object' && typeof valor.type === 'string') {
      recorreAst(valor, visita);
    }
  }
}

// Només resol formes estàtiques: els àlies i expressions dinàmiques continuen fora d'esta porta.
function textEstatic(node) {
  if (node?.type === 'StringLiteral') return node.value;
  if (node?.type === 'TemplateLiteral' && node.expressions.length === 0) {
    return node.quasis.map((part) => part.value.cooked ?? part.value.raw).join('');
  }
  return null;
}

function propietatEstatica(node) {
  if (!['MemberExpression', 'OptionalMemberExpression'].includes(node?.type)) return null;
  return node.computed ? textEstatic(node.property) : node.property?.name ?? null;
}

// Dos passades: les vinculacions es recullen abans d'analitzar assignacions,
// incloent var hoisted, patrons, imports, paràmetres i àmbits de bloc/catch.
function targetsDelPatro(node, visit) {
  if (!node) return;
  if (node.type === 'Identifier' || ['MemberExpression', 'OptionalMemberExpression'].includes(node.type)) visit(node);
  else if (node.type === 'RestElement') targetsDelPatro(node.argument, visit);
  else if (node.type === 'AssignmentPattern') targetsDelPatro(node.left, visit);
  else if (node.type === 'ArrayPattern') node.elements.forEach((value) => targetsDelPatro(value, visit));
  else if (node.type === 'ObjectPattern') node.properties.forEach((value) => targetsDelPatro(value.type === 'RestElement' ? value.argument : value.value, visit));
}

function scopesLexics(program) {
  const perNode = new WeakMap();
  const functionType = (node) => ['FunctionDeclaration', 'FunctionExpression', 'ArrowFunctionExpression', 'ObjectMethod', 'ClassMethod', 'ClassPrivateMethod'].includes(node.type);
  const root = { parent: null, names: new Set() };
  const bind = (scope, pattern) => targetsDelPatro(pattern, (node) => { if (node.type === 'Identifier') scope.names.add(node.name); });
  function visit(node, parentScope, parentFunction) {
    if (!node || typeof node !== 'object' || typeof node.type !== 'string') return;
    if (node.type === 'FunctionDeclaration' || node.type === 'ClassDeclaration') bind(parentScope, node.id);
    const fn = functionType(node);
    const block = ['BlockStatement', 'CatchClause', 'ForStatement', 'ForInStatement', 'ForOfStatement', 'SwitchStatement', 'ClassExpression', 'StaticBlock'].includes(node.type);
    const scope = fn || block ? { parent: parentScope, names: new Set() } : parentScope;
    const functionScope = fn || node.type === 'StaticBlock' ? scope : parentFunction;
    perNode.set(node, scope);
    if (fn) { if (node.type === 'FunctionExpression') bind(scope, node.id); node.params.forEach((param) => bind(scope, param)); }
    if (node.type === 'ClassExpression') bind(scope, node.id);
    if (node.type === 'CatchClause') bind(scope, node.param);
    if (node.type === 'VariableDeclaration') node.declarations.forEach((decl) => bind(node.kind === 'var' ? functionScope : scope, decl.id));
    if (node.type === 'ImportDeclaration') node.specifiers.forEach((specifier) => bind(scope, specifier.local));
    for (const [key, value] of Object.entries(node)) {
      if (['loc', 'start', 'end', 'tokens', 'comments'].includes(key)) continue;
      if (Array.isArray(value)) value.forEach((child) => visit(child, scope, functionScope));
      else if (value && typeof value === 'object' && typeof value.type === 'string') visit(value, scope, functionScope);
    }
  }
  visit(program, root, root);
  return (node) => {
    for (let scope = perNode.get(node); scope; scope = scope.parent) if (scope.names.has(node.name)) return false;
    return true;
  };
}

export function auditaCodiAntiUnload(codi, relPath) {
  const troballes = [];
  let ast;
  try {
    ast = parse(codi, { sourceType: 'module', plugins: ['jsx', 'typescript'] });
  } catch (err) {
    return [{
      codi: 'BFCACHE_PARSE_ERROR', fitxer: relPath, linia: err.loc?.line ?? 1,
      esdeveniment: 'parse', detall: `No s'ha pogut analitzar l'AST: ${err.message}`
    }];
  }

  const esGlobal = scopesLexics(ast.program);
  const afegix = (node, ev, handler = false) => {
    if (ev !== 'unload' && ev !== 'beforeunload') return;
    if (ev === 'beforeunload' && Object.hasOwn(EXEMPCIONS_BEFOREUNLOAD, relPath)) return;
    const codi = ev === 'unload'
      ? (handler ? 'BFCACHE_ONUNLOAD_PROHIBIT' : 'BFCACHE_UNLOAD_PROHIBIT')
      : (handler ? 'BFCACHE_ONBEFOREUNLOAD_NO_EXEMPT' : 'BFCACHE_BEFOREUNLOAD_NO_EXEMPT');
    troballes.push({
      codi, fitxer: relPath, linia: node.loc?.start?.line ?? 1, esdeveniment: handler ? `on${ev}` : ev,
      detall: `Handler ${ev} no admés per la política bfcache; usa pagehide o l'exempció declarada de treball pendent.`
    });
  };
  recorreAst(ast.program, (node) => {
    if (['CallExpression', 'OptionalCallExpression'].includes(node.type)) {
      const nom = node.callee?.type === 'Identifier' ? node.callee.name : propietatEstatica(node.callee);
      if (nom === 'addEventListener') afegix(node, textEstatic(node.arguments?.[0]));
    } else if (node.type === 'AssignmentExpression' || node.type === 'ForOfStatement') {
      targetsDelPatro(node.left, (target) => {
        const nom = target.type === 'Identifier' ? (esGlobal(target) ? target.name : null) : propietatEstatica(target);
        if (nom === 'onunload' || nom === 'onbeforeunload') afegix(node, nom.slice(2), true);
      });
    } else if (node.type === 'JSXAttribute' && node.name?.type === 'JSXIdentifier') {
      const nom = node.name.name.toLowerCase();
      if (nom === 'onunload' || nom === 'onbeforeunload') afegix(node, nom.slice(2), true);
    }
  });
  return troballes;
}

export function auditaBfcacheAntiUnload(repoRoot) {
  const arrel = path.resolve(repoRoot);
  const srcDir = path.join(arrel, 'src');
  const fitxers = llistaFitxersFont(srcDir, arrel);
  const infraccions = [];
  for (const rel of fitxers) {
    const ple = path.join(arrel, rel);
    const codi = fs.readFileSync(ple, 'utf8');
    infraccions.push(...auditaCodiAntiUnload(codi, rel));
  }
  const exempcionsActives = Object.keys(EXEMPCIONS_BEFOREUNLOAD).filter((rel) =>
    fitxers.includes(rel) && /beforeunload/.test(fs.readFileSync(path.join(arrel, rel), 'utf8'))
  );
  return {
    ok: infraccions.length === 0,
    fitxersAuditats: fitxers.length,
    exempcionsActives,
    infraccions
  };
}

export function main(args = process.argv.slice(2)) {
  let repoRoot = process.cwd();
  for (let i = 0; i < args.length; i += 1) {
    if ((args[i] === '--root' || args[i] === '--repo') && args[i + 1]) {
      repoRoot = path.resolve(args[++i]);
    }
  }
  const res = auditaBfcacheAntiUnload(repoRoot);
  console.log(JSON.stringify(res, null, 2));
  return res.ok ? 0 : 1;
}

if (esMain(import.meta.url)) {
  process.exitCode = main();
}
