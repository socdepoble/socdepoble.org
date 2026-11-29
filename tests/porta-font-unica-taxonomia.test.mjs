import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import {
  DOMINIS_NO_EDITORIALS_AUDITATS,
  auditaFontUnica,
  empremtaLiteralsTaxonomia,
  inspeccionaTaxonomia,
} from '../tooling/gates/porta-font-unica-taxonomia.mjs';

const REPO_ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');

function fixture(t) {
  const root = fs.mkdtempSync(path.join(os.tmpdir(), 'font-unica-'));
  fs.mkdirSync(path.join(root, 'src'));
  t.after(() => fs.rmSync(root, { recursive: true, force: true }));
  return root;
}
test('troba catàlegs niats i freeze amb línia exacta i valors Unicode', () => {
  const results = inspeccionaTaxonomia('// comentari\nconst SUGGESTED_TAGS=Object.freeze([Object.freeze(["clau", "Patrimoni"])]);');
  assert.equal(results.length, 1);
  assert.equal(results[0].line, 2);
  assert.equal(results[0].binding, 'SUGGESTED_TAGS');
  assert.deepEqual(results[0].literals, ['clau', 'Patrimoni']);
  assert.equal(results[0].status, 'cataleg-literal-desconnectat');
});
test('ignora comentaris, textos, dades de cartes i parells de traducció', () => {
  const code = '/* const CATEGORIES=["falsa"] */ const text="Defensa del Territori"; const carta={categories:["Natura"]}; const AVIS_CATEGORIA=["clau","avís"];';
  assert.deepEqual(inspeccionaTaxonomia(code), []);
});
test('un import canònic no blanqueja una còpia local', () => {
  const result = inspeccionaTaxonomia('import { CATEGORIES } from "./data/taxonomia/taxonomiaCanonica.js"; const categoriesDisponibles=["Antiga"];');
  assert.equal(result.length, 1);
  assert.equal(result[0].status, 'cataleg-literal-desconnectat');
  assert.deepEqual(inspeccionaTaxonomia('import { CATEGORIES } from "./taxonomia.js"; const categoriesDisponibles=CATEGORIES.map(c=>c.nom);'), []);
});
test('font única per camí exacte; no perdó de directoris', () => {
  const code = 'const CATEGORIES=["Natura"];';
  assert.equal(inspeccionaTaxonomia(code, 'src/data/taxonomia/vocabulariCanonic.js')[0].status, 'font-canonica');
  assert.equal(inspeccionaTaxonomia(code, 'src/data/taxonomia/fontUnicaTaxonomia.js')[0].status, 'font-canonica');
  assert.equal(inspeccionaTaxonomia(code, 'src/data/taxonomia/copia.js')[0].status, 'cataleg-literal-desconnectat');
});
test('inventari exacte retorna deute, strict rebutja i proves queden inventariades com omeses', t => {
  const root = fixture(t);
  fs.writeFileSync(path.join(root, 'src/àmbit amb espais.jsx'), 'const categories=["Defensa del Territori","Recursos Locals"];');
  fs.writeFileSync(path.join(root, 'src/a.test.js'), 'const categories=["Fixture"];');
  const inventory = auditaFontUnica({ rootDir: root, mode: 'inventari' });
  assert.equal(inventory.ok, true);
  assert.equal(inventory.clean, false);
  assert.equal(inventory.violations.length, 1);
  assert.equal(inventory.testsSkipped, 1);
  assert.equal(inventory.violations[0].file, 'src/àmbit amb espais.jsx');
  assert.equal(auditaFontUnica({ rootDir: root }).ok, false);
});
test('fallada tancada davant symlink de full o directori i binaris', t => {
  const root = fixture(t);
  fs.symlinkSync(os.tmpdir(), path.join(root, 'src/fora'));
  fs.writeFileSync(path.join(root, 'src/binari.js'), Buffer.from([0, 255]));
  const result = auditaFontUnica({ rootDir: root, mode: 'inventari' });
  assert.equal(result.ok, false);
  assert.equal(result.errors.length, 2);
  assert.ok(result.errors.some(e => e.error === 'symlink_prohibit'));
  assert.ok(result.errors.some(e => e.error === 'text_invalid'));
});
test('errors de parser i arrel absent mai són zero incidències', t => {
  const root = fixture(t);
  fs.writeFileSync(path.join(root, 'src/error.js'), 'const categories=[');
  assert.equal(auditaFontUnica({ rootDir: root, mode: 'inventari' }).ok, false);
  assert.equal(auditaFontUnica({ rootDir: path.join(root, 'src') }).ok, false);
  assert.throws(() => auditaFontUnica({ rootDir: root, mode: 'permissiu' }), /mode_invalid/);
});
test('CLI strict falla i inventari és explícit', t => {
  const root = fixture(t);
  fs.writeFileSync(path.join(root, 'src/a.js'), 'export const SUGGESTED_TAGS=["Antiga"];');
  const gate = new URL('../tooling/gates/porta-font-unica-taxonomia.mjs', import.meta.url);
  const run = extra => spawnSync(process.execPath, [fileURLToPath(gate), '--root', root, ...extra], { encoding: 'utf8' });
  const strict = run([]), inventory = run(['--inventari']);
  assert.equal(strict.status, 1);
  assert.equal(JSON.parse(strict.stdout).ok, false);
  assert.equal(inventory.status, 0);
  assert.equal(JSON.parse(inventory.stdout).violations.length, 1);
  assert.equal(run(['--desconegut']).status, 1);
});
test('entrada hostil llarga no usa regex sobre text ni executa el mòdul', () => {
  const text = `throw new Error("NO EXECUTAR"); const categories=["${'a'.repeat(250000)}"];`;
  const result = inspeccionaTaxonomia(text);
  assert.equal(result[0].literals[0].length, 250000);
});

test('revisió adversarial: templates estàtics, escapats i Array.of/new Array no eludixen la porta', () => {
  const code = 'const SUGGESTED_TAGS=[`Patrimoni`, "T\\u0049C"]; const CATEGORIES=Array.of("Natura","Territori"); const ETIQUETES=new Array("València","Alacant");';
  const result = inspeccionaTaxonomia(code);
  assert.equal(result.length, 3);
  assert.deepEqual(result.map(item => item.binding), ['SUGGESTED_TAGS', 'CATEGORIES', 'ETIQUETES']);
  assert.deepEqual(result.map(item => item.literals), [['Patrimoni', 'TIC'], ['Natura', 'Territori'], ['València', 'Alacant']]);
  assert.ok(result.every(item => item.status === 'cataleg-literal-desconnectat'));
});

test('revisió adversarial: claus calculades de concatenació literal i template', () => {
  const code = 'state["cate"+"gories"]=["Falsa"]; state[`suggestedTags`]=["Inventada"]; const config={["etique"+"tesOptions"]:["Territori"]};';
  const result = inspeccionaTaxonomia(code);
  assert.deepEqual(result.map(item => item.binding), ['categories', 'suggestedTags', 'etiquetesOptions']);
  assert.deepEqual(result.map(item => item.literals), [['Falsa'], ['Inventada'], ['Territori']]);
});

test('catàlegs objecte i props JSX entren; una carta explícita conserva classificacions', () => {
  const code = 'const config={tags:["Falsa"],categories:["Antiga"]}; const carta={categories:["Natura"]}; const item={id:"1",title:"Font",tags:["Aigua"]}; const vista=<Selector suggestedTags={["Inventada"]}/>;';
  const result = inspeccionaTaxonomia(code);
  assert.deepEqual(result.map(item => item.binding), ['tags', 'categories', 'suggestedTags']);
  assert.deepEqual(result.map(item => item.literals), [['Falsa'], ['Antiga'], ['Inventada']]);
});

test('dependències de hooks no són etiquetes; el catàleg literal del callback sí', () => {
  const safe = 'const categories=useMemo(()=>taxonomia.map(v=>[v.id,v.nom]), ["locale"]); const tags=React.useMemo(()=>CANONIC.map(t=>t.nom), ["llengua"]);';
  assert.deepEqual(inspeccionaTaxonomia(safe), []);
  const result = inspeccionaTaxonomia('const categories=useMemo(()=>["Falsa"], ["locale"]);');
  assert.equal(result.length, 1); assert.deepEqual(result[0].literals, ['Falsa']);
});

test('els noms de propietats no es confonen amb els valors de les opcions', () => {
  const result = inspeccionaTaxonomia('const CATEGORIES=[{"id":"natura","label":"Natura"}];');
  assert.deepEqual(result[0].literals, ['natura', 'Natura']);
});

test('l’observació local ambigua és visible i strict falla tancat', t => {
  const root = fixture(t);
  fs.writeFileSync(path.join(root, 'src/local.js'), 'function construeix(){ const categories=["Antiga"]; return categories; }');
  const report = auditaFontUnica({ rootDir: root, mode: 'inventari' });
  assert.equal(report.ok, true); assert.equal(report.inventory.length, 1);
  assert.equal(report.inventory[0].status, 'classificacio-local-revisar');
  assert.equal(auditaFontUnica({ rootDir: root, mode: 'strict' }).ok, false);
});

test('les concatenacions llargues de claus literals es resolen sense executar cap JS', () => {
  const key = Array(1500).fill('"x"').join('+') + '+"categories"';
  const result = inspeccionaTaxonomia(`state[${key}]=["Antiga"];`);
  assert.equal(result.length, 1); assert.equal(result[0].binding, 'x'.repeat(1500) + 'categories');
  assert.deepEqual(result[0].literals, ['Antiga']);
});

test('revisió independent: funcions nominals i split de cadena literal són catàlegs', () => {
  const code = 'export function categoryOptions(){return ["Defensa del Territori","Recursos Locals"];} export function categories(){return ["A"];} const SUGGESTED_TAGS="Patrimoni,Natura".split(",");';
  const result = inspeccionaTaxonomia(code);
  assert.deepEqual(result.map(item => item.binding), ['categoryOptions', 'categories', 'SUGGESTED_TAGS']);
  assert.deepEqual(result.map(item => item.literals), [['Defensa del Territori', 'Recursos Locals'], ['A'], ['Patrimoni', 'Natura']]);
});

test('exclou i18n singular, classes de presentació i tags de metadades d’una carta', () => {
  const code = 'const config={etiqueta:["clau.i18n","Text"]}; const etiquetes=(categoria,tag)=>[{text:categoria,className:"sdp-badge-category"},{text:tag,className:"sdp-badge-tag"}]; const item={id:"1",title:"Font",metadata:{tags:["Aigua"]}};';
  assert.deepEqual(inspeccionaTaxonomia(code), []);
});

test('split dinàmic no fabrica cap valor literal ni s’executa; split llarg és lineal', () => {
  assert.deepEqual(inspeccionaTaxonomia('const SUGGESTED_TAGS=(backend+","+altre).split(",");'), []);
  const result = inspeccionaTaxonomia(`const SUGGESTED_TAGS="${'a'.repeat(100000)}".split("");`);
  assert.equal(result[0].literals.length, 100000);
  assert.ok(result[0].literals.every(value => value === 'a'));
});

test('Bloc G-N2: mode strict sobre el repositori real passa amb zero violacions i zero claus òrfenes', () => {
  const report = auditaFontUnica({ rootDir: REPO_ROOT, mode: 'strict' });
  assert.equal(report.ok, true);
  assert.equal(report.clean, true);
  assert.deepEqual(report.errors, []);
  assert.deepEqual(report.violations, []);
  assert.ok(report.canonicalCount >= 20);
  assert.ok(report.nonEditorialAuditedCount > 0);

  const observedCounts = new Map();
  for (const item of report.nonEditorialAudited) {
    const key = `${item.file}::${item.binding}#${empremtaLiteralsTaxonomia(item.literals)}`;
    observedCounts.set(key, (observedCounts.get(key) ?? 0) + 1);
  }
  const declaredKeys = Object.keys(DOMINIS_NO_EDITORIALS_AUDITATS).sort();
  const observedKeys = [...observedCounts.keys()].sort();
  assert.deepEqual(observedKeys, declaredKeys, 'Cap entrada de DOMINIS_NO_EDITORIALS_AUDITATS pot quedar òrfena');
  for (const key of declaredKeys) {
    assert.equal(observedCounts.get(key), DOMINIS_NO_EDITORIALS_AUDITATS[key].count);
  }
});

test('Bloc G-N2: alterar literals o duplicar un binding auditat falla tancat contra bypass', () => {
  const file = 'src/sections/detail/ItemDetailSection.jsx';
  const okSingle = inspeccionaTaxonomia('<UniversalPage labels={[{ text: "Error", className: "sdp-badge-system" }]} />', file);
  assert.equal(okSingle.length, 1);
  assert.equal(okSingle[0].status, 'domini-no-editorial-auditat');

  const altered = inspeccionaTaxonomia('<UniversalPage labels={[{ text: "CategoriaInventada", className: "sdp-badge-system" }]} />', file);
  assert.equal(altered.length, 1);
  assert.notEqual(altered[0].status, 'domini-no-editorial-auditat');

  const duplicated = inspeccionaTaxonomia(
    'function f(){ return <><UniversalPage labels={[{ text: "Error", className: "sdp-badge-system" }]} /><UniversalPage labels={[{ text: "Error", className: "sdp-badge-system" }]} /></>; }',
    file
  );
  assert.equal(duplicated.length, 2);
  assert.equal(duplicated[0].status, 'domini-no-editorial-auditat');
  assert.equal(duplicated[1].status, 'classificacio-local-revisar');
});

test('Ronda 2 EGM: caça AssignmentPattern (defaults), mutació .push() i indirecció JSXAttribute a 2 salts, excloent href/to', t => {
  const code = [
    'function Selector({ categories = ["FalsaDefault"], suggestedTags = ["TagDefault"] } = {}) {',
    '  const pindoles = [];',
    '  pindoles.push({ text: "Aplec", className: "sdp-badge-category", href: "/calendari" });',
    '  const labels = pindoles;',
    '  return <UniversalCard labels={labels} />;',
    '}',
  ].join('\n');
  const res = inspeccionaTaxonomia(code);
  assert.deepEqual(res.map(r => r.binding), ['categories', 'suggestedTags', 'pindoles']);
  assert.deepEqual(res.map(r => r.literals), [['FalsaDefault'], ['TagDefault'], ['Aplec']]);

  const root = fixture(t);
  fs.writeFileSync(path.join(root, 'src/minim.js'), 'export const x = 1;');
  const orphanCheck = auditaFontUnica({ rootDir: root, mode: 'strict', checkOrphanAudits: true });
  assert.equal(orphanCheck.ok, false);
  assert.ok(orphanCheck.violations.some(v => v.status === 'domini-auditat-orfe'));
});
