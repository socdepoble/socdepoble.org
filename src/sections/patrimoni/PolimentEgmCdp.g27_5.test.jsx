/* Onada Nocturna v1.2.27 (G27-7 + G27-8 · Kit G27-5) · Regressió del full
   diferit de contenció a /page/banc-de-llavors (escombrada CDP) i higiene
   lingüística EGM (appSeed.js sense «entradilla», ca.js sense «usa»). */
import fs from 'node:fs';
import path from 'node:path';
import { describe, expect, test } from 'vitest';
import { NOTES_SEED } from '../../data/appSeed.js';
import CA from '../../config/idiomes/ca.js';
import { AJUDA_RETALL } from '../../components/universal/enquadrament/useEnquadramentImatge.jsx';
import { TEXTOS_TECLAT_GRAF } from '../../components/universal/graph/BrainGraph.jsx';

const cssWorkspaceLlibres = fs.readFileSync(
  path.resolve(process.cwd(), 'src/css/diferit-workspace-llibres.css'),
  'utf8',
);
const cssSegonFactor = fs.readFileSync(
  path.resolve(process.cwd(), 'src/css/diferit-segon-factor.css'),
  'utf8',
);

describe('Kit G27-5 · Poliment visual CDP i auditoria EGM', () => {
  test('diferit-workspace-llibres.css conté .app-grid-page dins __cos sense tapar __barra', () => {
    expect(cssWorkspaceLlibres).toContain('@layer components');
    expect(cssWorkspaceLlibres).toMatch(/\.sdp-workspace-llibres--conte-columnes\s*\{[\s\S]*position:\s*absolute;[\s\S]*inset:\s*0;/);
    expect(cssWorkspaceLlibres).toMatch(/\.sdp-workspace-llibres__cos\s*\{[\s\S]*position:\s*relative;[\s\S]*flex:\s*1 1 0;/);
    expect(cssWorkspaceLlibres).not.toMatch(/#[0-9a-fA-F]{3,8}|rgba?\(/);
  });

  test('diferit-segon-factor.css respecta Capa 2 (--sdp-*) i >= 44px tàctil', () => {
    expect(cssSegonFactor).toContain('@layer components');
    expect(cssSegonFactor).toContain('list-style: none');
    expect(cssSegonFactor).toContain('44px');
    expect(cssSegonFactor).not.toMatch(/#[0-9a-fA-F]{3,8}|rgba?\(/);
  });

  test('NOTES_SEED[0] (Bloc de notes) empra «entradeta» en valencià viu', () => {
    const nota = NOTES_SEED[0];
    expect(nota.content).toContain('entradeta o resum');
    expect(nota.content).toContain("davall de l'entradeta");
    expect(nota.content).not.toMatch(/entradilla/i);
  });

  test('ca.js i fallbacks d’enquadrament/graf tenen 0 ocurrències del verb prohibit «usa»', () => {
    for (const [clau, valor] of Object.entries(CA)) {
      expect(valor, `clau ${clau}`).not.toMatch(/\busa\b/i);
    }
    expect(AJUDA_RETALL).not.toMatch(/\busa\b/i);
    expect(TEXTOS_TECLAT_GRAF.ajuda[1]).not.toMatch(/\busa\b/i);
  });
});
