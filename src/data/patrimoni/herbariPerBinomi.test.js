// @vitest-environment node
/* Gauntlet v1.2.28 (carril C5) · L'índex mínim de l'Herbari per binomi és una derivació exacta d'herbariLaTorre117.js,
   i Arbres Monumentals (NaturaPatrimoniWorkspaceSection.jsx) no arriba per imports estàtics a les 117 fitxes senceres:
   abans d'IDEA-407 no hi arribava, i els 11 enllaços creuats a l'Herbari no ho justifiquen. Els import() no hi compten.
   El tancament estàtic és el de la font (com XatSection.pes.test.js); els bytes del tros es mesuren al build. */
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { describe, expect, test } from 'vitest';
import { ESPECIES_HERBARI_LA_TORRE_117 } from './herbariLaTorre117.js';
import { binomiExacteDeLHerbari, fitxaHerbariDelNomCientific } from './binomiBotanic.js';
import { HERBARI_PER_BINOMI } from './herbariPerBinomi.js';

const ARREL = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../../..');
const SRC = path.join(ARREL, 'src');
const IMPORT_ESTATIC = /\b(?:import|export)\s+(?:[\w*{}\s,$]+?\s+from\s+)?['"]([^'"\n]+)['"]/g;
const EXTENSIONS = ['', '.js', '.jsx', '/index.js', '/index.jsx'];
const senseComentaris = (codi) => codi.replace(/\/\*[\s\S]*?\*\//g, '').replace(/^\s*\/\/.*$/gm, '');

function resol(des, especificador) {
  const base = especificador.startsWith('@/') ? path.join(SRC, especificador.slice(2))
    : especificador.startsWith('.') ? path.resolve(path.dirname(des), especificador) : null;
  if (!base || especificador.includes('?')) return null;
  for (const ext of EXTENSIONS) {
    const cami = base + ext;
    try { if (fs.statSync(cami).isFile()) return cami; } catch { /* el següent */ }
  }
  return null;
}

function tancamentEstatic(entrada) {
  const vistos = new Set([entrada]);
  const pendents = [entrada];
  while (pendents.length) {
    const fitxer = pendents.pop();
    for (const [, especificador] of senseComentaris(fs.readFileSync(fitxer, 'utf8')).matchAll(IMPORT_ESTATIC)) {
      const fill = resol(fitxer, especificador);
      if (fill && !vistos.has(fill)) { vistos.add(fill); pendents.push(fill); }
    }
  }
  return new Set([...vistos].map((f) => path.relative(ARREL, f).split(path.sep).join('/')));
}

describe('l’índex mínim de l’Herbari per binomi', () => {
  test('és exactament la primera fitxa de la font per a cada binomi exacte, amb { id, nomValencia, nomCientific }', () => {
    const esperat = {};
    for (const fitxa of ESPECIES_HERBARI_LA_TORRE_117) {
      const binomi = binomiExacteDeLHerbari(fitxa.nomCientific);
      if (binomi && !Object.hasOwn(esperat, binomi)) {
        esperat[binomi] = { id: fitxa.id, nomValencia: fitxa.nomValencia, nomCientific: fitxa.nomCientific };
      }
    }
    expect(JSON.parse(JSON.stringify(HERBARI_PER_BINOMI))).toEqual(esperat);
    expect(fitxaHerbariDelNomCientific('Laurus nobilis')).toEqual(esperat['laurus nobilis']);
    expect(fitxaHerbariDelNomCientific('Quercus rotundifolia')).toBeNull();
    expect(fitxaHerbariDelNomCientific('')).toBeNull();
  });

  test('Arbres Monumentals no arriba per imports estàtics a herbariLaTorre117.js', () => {
    const tancament = tancamentEstatic(path.join(SRC, 'sections', 'patrimoni', 'NaturaPatrimoniWorkspaceSection.jsx'));
    expect(tancament.has('src/data/patrimoni/binomiBotanic.js')).toBe(true);
    expect(tancament.has('src/data/patrimoni/herbariLaTorre117.js'),
      'un import estàtic porta les 117 fitxes de l’Herbari al tros de /page/arbres-monumentals').toBe(false);
  });
});
