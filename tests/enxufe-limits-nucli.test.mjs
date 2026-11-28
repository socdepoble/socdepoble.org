import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { SOSTRE_DE_L_ARRENCADA_ESTATICA, clausuraNucli } from '../wordpress-plugin/eines/limits.mjs';
import { verificaPesNucli } from '../wordpress-plugin/eines/empaqueta.mjs';

test('nucli WP: clausura transitiva única, cicles i diferits fora de la mida', () => {
  const manifest = {
    main: { file: 'main.js', isEntry: true, imports: ['shared'], dynamicImports: ['lazy'] },
    shared: { file: 'shared.js', imports: ['base', 'main'] },
    base: { file: 'base.js', imports: [] }, lazy: { file: 'lazy.js' },
  };
  assert.deepEqual(clausuraNucli(manifest, 'main.js'), ['base.js', 'main.js', 'shared.js']);
  assert.throws(() => clausuraNucli({ main: { file: 'main.js', isEntry: true, imports: ['absent'] } }, 'main.js'), /desconegut/);
  assert.throws(() => clausuraNucli({}, 'main.js'), /Entrada/);
});

test('empaquetador: sostre exacte admés, excés refusat i graf sense inventari refusat', t => {
  const dist = fs.mkdtempSync(path.join(os.tmpdir(), 'sdp-wp-core-limit-'));
  t.after(() => fs.rmSync(dist, { recursive: true, force: true }));
  fs.mkdirSync(path.join(dist, '.vite'));
  fs.writeFileSync(path.join(dist, 'main.js'), Buffer.alloc(SOSTRE_DE_L_ARRENCADA_ESTATICA));
  fs.writeFileSync(path.join(dist, '.vite/manifest.json'), JSON.stringify({ main: { file: 'main.js', isEntry: true } }));
  const release = { formatDelPaquet: { format: 'trossos', modul: 'main.js' } };
  assert.equal(verificaPesNucli(dist, release, ['main.js']).bytes, SOSTRE_DE_L_ARRENCADA_ESTATICA);
  assert.throws(() => verificaPesNucli(dist, release, []), /inventari/);
  fs.appendFileSync(path.join(dist, 'main.js'), 'x');
  assert.throws(() => verificaPesNucli(dist, release, ['main.js']), /supera el sostre/);
});
