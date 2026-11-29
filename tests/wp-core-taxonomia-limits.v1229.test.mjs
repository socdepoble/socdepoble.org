import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { parse } from '@babel/parser';
const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const pesada = new Set(['src/data/taxonomia/fontUnicaTaxonomia.js', 'src/data/taxonomia/taxonomiaPublicacio.js', 'src/data/taxonomia/taxonomiaCanonica.js']);
function clausura(read, entry) {
  const vist = new Set();
  function visita(file) {
    const candidats = path.posix.extname(file) ? [file] : [file, `${file}.js`, `${file}.jsx`, `${file}/index.js`];
    file = candidats.find(candidat => read(candidat) !== null) ?? (path.posix.extname(file) ? file : `${file}.js`);
    if (vist.has(file)) return; vist.add(file);
    const codi = read(file); if (codi === null) return;
    const ast = parse(codi, { sourceType: 'module', plugins: ['jsx'] });
    for (const n of ast.program.body) {
      if (!['ImportDeclaration', 'ExportNamedDeclaration', 'ExportAllDeclaration'].includes(n.type) || !n.source) continue;
      const spec = n.source.value;
      if (spec.startsWith('@/')) visita(`src/${spec.slice(2)}`);
      else if (spec.startsWith('.')) visita(path.posix.normalize(path.posix.join(path.posix.dirname(file), spec)));
    }
  }
  visita(entry); return vist;
}
const noPesades = (read, entry) => [...clausura(read, entry)].every(file => !pesada.has(file));
test('WP: SessionContext no incorpora taxonomia editorial per cap import/reexport síncron transitiu', () => {
  const read = file => { try { return fs.readFileSync(path.join(ROOT, file), 'utf8'); } catch { return null; } };
  assert.equal(noPesades(read, 'src/app/contexts/SessionContext.jsx'), true);
});
for (const [nom,code] of [['import directe', "import './data/taxonomia/fontUnicaTaxonomia.js';"], ['reexport transitiu', "export * from './pont.js';"], ['import sense extensió', "import './data/taxonomia/fontUnicaTaxonomia';"], ['àlies absolut', "export * from '@/data/taxonomia/taxonomiaPublicacio.js';"]]) {
  test(`la guarda refusa ${nom} mentre admet import diferit`, () => {
    const files = { 'src/entrada.js': code, 'src/pont.js': "export { x } from './data/taxonomia/taxonomiaPublicacio.js';" };
    assert.equal(noPesades(file => files[file] ?? null, 'src/entrada.js'), false);
    files['src/entrada.js'] = "export const carrega = () => import('./data/taxonomia/fontUnicaTaxonomia.js');";
    assert.equal(noPesades(file => files[file] ?? null, 'src/entrada.js'), true);
  });
}
test('els dos motors futurs mantenen contracte de prova fora de src; cap reexport fictici per tapar orfes', () => {
  assert.equal(fs.existsSync(path.join(ROOT, 'src/data/connexionsLectorRss.js')), false);
  assert.equal(fs.existsSync(path.join(ROOT, 'src/data/taxonomia/arbreJerarquicUniversal.js')), false);
  for (const file of ['connexionsLectorRss.js', 'arbreJerarquicUniversal.js']) assert.equal(fs.statSync(path.join(ROOT, 'tests/fixtures/contracts', file)).isFile(), true);
});
