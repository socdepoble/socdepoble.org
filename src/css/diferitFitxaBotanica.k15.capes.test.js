// @vitest-environment node
/* v1.2.27 · Gauntlet K15-IPAD-02 · Fase B (pla 261004_0050) al full diferit de
   la fitxa botànica (diferit-fitxa-botanica-pedra-seca.css, G27-2). Els dos
   :hover del full (fletxes de la galeria i botó de la Portada de la Columna 2)
   no tenien la guarda de ratolí: a l'iPad, a l'iPhone i a Android el fons i la
   vora es quedaven enganxats després del toc. Cap prova de Fase B no mirava
   este full. jsdom no resol la cascada: es comproven les regles escrites, i la
   guarda es prova contra una còpia literal de la forma d'abans. */
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { describe, expect, test } from 'vitest';

const llig = (ruta) => readFileSync(resolve(process.cwd(), ruta), 'utf8');
const senseComentaris = (css) => css.replace(/\/\*[\s\S]*?\*\//g, '');
const net = (text) => text.replace(/\s+/g, ' ').trim();

/** Regles fulla, amb les @-regles que les embolcallen (@layer, @media…). */
function regles(css) {
  const eixida = [];
  const pila = [];
  let buf = '';
  for (const caracter of senseComentaris(css)) {
    if (caracter === '{') {
      pila.push(net(buf));
      buf = '';
    } else if (caracter === '}') {
      const preludi = pila.pop();
      if (preludi && !preludi.startsWith('@')) {
        eixida.push({ preludi, cos: net(buf), context: pila.filter((p) => p.startsWith('@')) });
      }
      buf = '';
    } else if (caracter === ';' && (pila.length === 0 || pila[pila.length - 1].startsWith('@'))) {
      buf = '';
    } else {
      buf += caracter;
    }
  }
  return eixida;
}

const GUARDA = '@media (hover: hover) and (pointer: fine)';

/** Els :hover fora de la guarda de ratolí. */
const hoversSenseGuarda = (css) => regles(css)
  .filter((r) => r.preludi.includes(':hover') && !r.context.includes(GUARDA))
  .map((r) => r.preludi);

/* Còpia literal de la forma d'abans (5263d218c). */
const FITXA_ABANS = `@layer components {
  .sdp-galeria-botanica__boto-nav:hover:not(:disabled) { background: var(--sdp-fons-subtil); border-color: var(--sdp-vora-forta); }
  .sdp-portada-columna2__boto:hover { background: var(--sdp-accent-subtil); border-color: var(--sdp-accent-control); }
}`;

describe('K15-IPAD-02 · la guarda detecta la forma d’abans', () => {
  test('dos :hover sense guarda', () => {
    expect(hoversSenseGuarda(FITXA_ABANS)).toEqual([
      '.sdp-galeria-botanica__boto-nav:hover:not(:disabled)',
      '.sdp-portada-columna2__boto:hover',
    ]);
  });
});

describe('K15-IPAD-02 · Fase B al full diferit de la fitxa botànica', () => {
  const FITXA = llig('src/css/diferit-fitxa-botanica-pedra-seca.css');

  test('tot :hover va dins de @media (hover: hover) and (pointer: fine)', () => {
    expect(hoversSenseGuarda(FITXA)).toEqual([]);
  });

  test('amb ratolí no canvia cap píxel: mateixos selectors, mateixos cossos i mateixa capa', () => {
    const abans = regles(FITXA_ABANS).map(({ preludi, cos }) => ({ preludi, cos: net(cos) }));
    const guardades = regles(FITXA).filter((r) => r.context.includes(GUARDA));
    expect(guardades.map(({ preludi, cos }) => ({ preludi, cos }))).toEqual(abans);
    for (const r of guardades) expect(r.context, r.preludi).toEqual(['@layer components', GUARDA]);
  });
});
