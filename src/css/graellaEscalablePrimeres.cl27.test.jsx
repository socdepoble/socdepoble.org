/**
 * CL27-1 · Troballa 16 del Gauntlet (grup css-cards) · Contracte R32.57 al Mur.
 *
 * diferit-llistes-escalables.css promet que els 8 primers fills d'una
 * `.sdp-graella-escalable` NO porten content-visibility (LCP, primer pintat) i
 * que només els fills n+9 es contenen amb `contain-intrinsic-size: auto 420px`.
 * Però els fills de la graella del Mur són directament `article.sp-card`, i la
 * regla base `.sp-card` (components.css) els posava `content-visibility: auto`
 * amb un marcador de 400px. En tornar enrere (POP) des del detall, el Mur es
 * remunta amb elements nous sense alçada recordada i la restauració per píxels
 * de useScrollDeNavegacio cau una o dues targetes més avall.
 *
 * jsdom no resol capes ni content-visibility: esta prova pinta el Mur de veres
 * (MurProvider + MurSection amb un backend fals) i resol a mà la cascada de
 * tots els fulls de src/css (capes en l'ordre d'index.css, especificitat i
 * ordre de font; fora @media print). jsdom només diu quins selectors casen.
 */
import { readdirSync, readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import React from 'react';
import { cleanup, render, waitFor } from '@testing-library/react';
import { afterEach, beforeEach, expect, test, vi } from 'vitest';

const mocks = vi.hoisted(() => ({ t: (_, alternativa) => alternativa, externalConfig: {}, load: vi.fn() }));
vi.mock('../app/contexts/RouterContext', () => ({
  useNavigate: () => vi.fn(),
  useSearchParams: () => [new URLSearchParams(), vi.fn()],
  Link: ({ to, children, ...rest }) => React.createElement('a', { href: to, ...rest }, children)
}));
vi.mock('@/components/universal/NotificationContext.jsx', () => ({ useToast: () => ({ showToast: vi.fn() }) }));
vi.mock('../app/contexts/UIContext', async (original) => ({ ...await original(),
  useUIActions: () => ({ t: mocks.t }),
  useUIState: () => ({ externalConfig: mocks.externalConfig })
}));
vi.mock('../hooks/useSEO', () => ({ useSEO: () => {} }));
vi.mock('../app/contexts/CoreContentContext', () => ({ useCoreContent: () => ({ status: 'ready', error: null, pageCopy: {} }) }));
vi.mock('../host.js', () => ({ quanLlest: async () => {} }));
vi.mock('../app/contexts/SessionContext.jsx', () => ({ useSession: () => ({ currentUser: null, generacio: 1 }), useSessioOpcional: () => null }));
vi.mock('../app/contexts/IdentitatContext.jsx', () => ({ useIdentitat: () => ({ actorId: 'A', actorKey: 'A' }) }));
vi.mock('../config/dataMode.js', async (importOriginal) => ({ ...(await importOriginal()), eleccioRemotaActiva: () => false }));

import { CONTRACTE_NUCLI } from '../data/contracte.js';
import { setBackendImplementation } from '../data/backendPort.js';
import { MurProvider } from '../sections/mur/MurContext';
import MurSection from '../sections/mur/MurSection.jsx';

/* ── Cascada a mà ── */
const DIR = resolve(process.cwd(), 'src/css');
const llig = (nom) => readFileSync(resolve(DIR, nom), 'utf8');
const senseComentaris = (css) => css.replace(/\/\*[\s\S]*?\*\//g, '');
const CAPES = ['reset', 'sdp', 'legacy', 'components', 'utilities'];

/** Fulls en l'ordre en què arriben: els d'index.css (amb el seu layer()) i, després, els diferits. */
function fulls() {
  const importats = [...senseComentaris(llig('index.css')).matchAll(/@import\s+url\(['"]?\.\/([^'")]+)['"]?\)\s*(?:layer\(([^)]+)\))?/g)]
    .map(([, nom, capa]) => ({ nom, capa: capa || null }));
  const vistos = new Set(['index.css', ...importats.map((f) => f.nom)]);
  const resta = readdirSync(DIR).filter((nom) => nom.endsWith('.css') && !vistos.has(nom)).sort()
    .map((nom) => ({ nom, capa: null }));
  return [...importats, ...resta];
}

/** Regles fulla d'un full: { prelud, cos, pares }. */
function regles(css) {
  const eixida = [];
  const pila = [];
  let tros = '';
  for (const c of senseComentaris(css)) {
    if (c === '{') {
      if (pila.length) pila[pila.length - 1].fills = true;
      pila.push({ prelud: tros.split(';').pop().trim().replace(/\s+/g, ' '), fills: false });
      tros = '';
    } else if (c === '}') {
      const marc = pila.pop();
      if (marc && !marc.fills) eixida.push({ prelud: marc.prelud, cos: tros.replace(/\s+/g, ' ').trim(), pares: pila.map((p) => p.prelud) });
      tros = '';
    } else {
      tros += c;
    }
  }
  return eixida;
}

const parts = (text) => {
  const eixida = [];
  let nivell = 0;
  let tros = '';
  for (const c of text) {
    if (c === '(') nivell += 1;
    if (c === ')') nivell -= 1;
    if (c === ',' && nivell === 0) { eixida.push(tros.trim()); tros = ''; } else tros += c;
  }
  if (tros.trim()) eixida.push(tros.trim());
  return eixida;
};

/** Especificitat [a, b, c] d'un selector complex (Selectors 4: :where 0, :is/:not/:has el màxim). */
function especificitat(sel) {
  const total = [0, 0, 0];
  const suma = (e) => { total[0] += e[0]; total[1] += e[1]; total[2] += e[2]; };
  let i = 0;
  const argument = () => {
    let nivell = 1;
    const inici = ++i;
    while (i < sel.length && nivell) { if (sel[i] === '(') nivell += 1; if (sel[i] === ')') nivell -= 1; i += 1; }
    return sel.slice(inici, i - 1);
  };
  while (i < sel.length) {
    const c = sel[i];
    if (c === '#') { total[0] += 1; i += 1; while (/[\w-]/.test(sel[i] || '')) i += 1; } else if (c === '.') { total[1] += 1; i += 1; while (/[\w-]/.test(sel[i] || '')) i += 1; } else if (c === '[') { total[1] += 1; while (i < sel.length && sel[i] !== ']') i += 1; i += 1; } else if (c === ':') {
      const elementPseudo = sel[i + 1] === ':';
      i += elementPseudo ? 2 : 1;
      const inici = i;
      while (/[\w-]/.test(sel[i] || '')) i += 1;
      const nom = sel.slice(inici, i).toLowerCase();
      const args = sel[i] === '(' ? argument() : null;
      if (elementPseudo || ['before', 'after', 'first-line', 'first-letter'].includes(nom)) total[2] += 1;
      else if (nom === 'where') { /* 0 */ } else if (['is', 'not', 'has', 'matches'].includes(nom)) {
        const max = parts(args || '').map(especificitat).sort((x, y) => x[0] - y[0] || x[1] - y[1] || x[2] - y[2]).pop();
        if (max) suma(max);
      } else total[1] += 1;
    } else if (/[a-zA-Z]/.test(c)) { total[2] += 1; while (/[\w-]/.test(sel[i] || '')) i += 1; } else i += 1;
  }
  return total;
}

/** Declaracions de les propietats demanades, amb la seua clau de cascada. */
const DECLARACIONS = (() => {
  const eixida = [];
  let ordre = 0;
  for (const { nom, capa } of fulls()) {
    for (const regla of regles(llig(nom))) {
      if (regla.prelud.startsWith('@') || regla.pares.some((p) => /^@(media print|keyframes|font-face)/.test(p))) continue;
      const capes = [...(capa ? [capa] : []), ...regla.pares.filter((p) => p.startsWith('@layer ')).map((p) => p.slice(7).trim())];
      const nomCapa = capes.join('.');
      const rang = capes.length ? CAPES.indexOf(capes[0]) - (capes.length > 1 ? 0.5 : 0) : CAPES.length;
      for (const decl of regla.cos.split(';')) {
        const dos = decl.indexOf(':');
        if (dos < 0) continue;
        const propietat = decl.slice(0, dos).trim();
        let valor = decl.slice(dos + 1).trim();
        const important = /!important$/.test(valor);
        valor = valor.replace(/\s*!important$/, '');
        ordre += 1;
        for (const selector of parts(regla.prelud)) {
          eixida.push({ full: nom, selector, propietat, valor, capa: nomCapa, clau: [important ? 1 : 0, important ? -rang : rang, ...especificitat(selector), ordre] });
        }
      }
    }
  }
  return eixida;
})();

const casa = (element, selector) => { try { return element.matches(selector); } catch { return false; } };

/** Valor guanyador d'una propietat en un element, o null si cap regla la declara. */
function valorResolt(element, propietat) {
  const candidates = DECLARACIONS.filter((d) => d.propietat === propietat && casa(element, d.selector));
  if (!candidates.length) return null;
  const compara = (x, y) => { for (let k = 0; k < x.clau.length; k += 1) if (x.clau[k] !== y.clau[k]) return x.clau[k] - y.clau[k]; return 0; };
  return candidates.sort(compara).pop();
}

/* ── El Mur de veres ── */
const CONFIG = { supabaseUrl: 'http://localhost:54321', supabaseAnonKey: 'sb_publishable_proves', tenantId: '11111111-2222-3333-4444-555555555555', dataMode: 'remote' };
const publicacio = (n) => ({ id: `p${n}`, type: 'feed', title: `Publicació ${n}`, created_at: `2026-10-${String(30 - n).padStart(2, '0')}T10:00:00.000Z` });

beforeEach(() => {
  mocks.load.mockReset();
  vi.spyOn(console, 'warn').mockImplementation(() => {});
  const inesperat = (nom) => () => { throw new Error(`Mètode inesperat: ${nom}`); };
  setBackendImplementation({
    ...Object.fromEntries(CONTRACTE_NUCLI.map((nom) => [nom, inesperat(nom)])),
    loadMur: (...args) => mocks.load(...args)
  });
});
afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
});

async function fillsDeLaGraella() {
  mocks.externalConfig = CONFIG;
  mocks.load.mockResolvedValue({ feedPosts: Array.from({ length: 12 }, (_, i) => publicacio(i + 1)), events: [], marketItems: [] });
  render(<MurProvider config={CONFIG}><MurSection /></MurProvider>);
  let graella = null;
  await waitFor(() => {
    graella = document.querySelector('.sdp-card-grid.sdp-graella-escalable');
    expect(graella?.children.length ?? 0).toBeGreaterThanOrEqual(10);
  });
  return [...graella.children];
}

const descriu = (d) => (d ? `${d.valor} [${d.full} «${d.selector}» capa ${d.capa || 'sense capa'}]` : 'cap');

test('els fills del Mur són article.sp-card: la regla base .sp-card els arriba', async () => {
  const fills = await fillsDeLaGraella();
  for (const [i, fill] of fills.slice(0, 10).entries()) expect(fill.matches('article.sp-card'), `fill ${i + 1}`).toBe(true);
});

test('contracte R32.57: els fills 1-8 de la graella escalable del Mur no porten content-visibility: auto', async () => {
  const fills = await fillsDeLaGraella();
  const ambContencio = fills.slice(0, 8)
    .map((fill, i) => ({ fill: i + 1, cv: valorResolt(fill, 'content-visibility') }))
    .filter(({ cv }) => cv?.valor === 'auto')
    .map(({ fill, cv }) => `fill ${fill}: content-visibility ${descriu(cv)}`);
  expect(ambContencio).toEqual([]);
});

/* Llei del Píxel · Sense content-visibility, el retall el seguix fent overflow: hidden amb
   .sp-card relativa. container-type: inline-size només conté l'estil i l'inline-size: no fa
   de context d'apilament ni de bloc contenidor dels fixed (Chrome 129+, WebKit 2025). Els
   fills 1-8 ja no són context propi, i la pantalla queda igual perquè (a) cap peça de
   dins passa de z-index 3 ni és fixed i (b) l'escala --z-* de tokens.css, la de tot el que
   pot solapar la graella (barres, FAB, calaixos, vel), comença en 99070. */
test('Llei del Píxel: els 10 primers fills retallen igual i n+9 seguix amb auto 420px', async () => {
  const fills = await fillsDeLaGraella();
  for (const [i, fill] of fills.slice(0, 10).entries()) {
    expect(valorResolt(fill, 'overflow')?.valor, `fill ${i + 1}`).toBe('hidden');
    expect(valorResolt(fill, 'position')?.valor, `fill ${i + 1}`).toBe('relative');
    expect(valorResolt(fill, 'container-type')?.valor, `fill ${i + 1}`).toBe('inline-size');
    expect(valorResolt(fill, 'contain'), `fill ${i + 1}`).toBeNull();
  }
  for (const fill of fills.slice(8, 10)) {
    expect(valorResolt(fill, 'content-visibility')).toMatchObject({ valor: 'auto', full: 'diferit-llistes-escalables.css' });
    expect(valorResolt(fill, 'contain-intrinsic-size')).toMatchObject({ valor: 'auto 420px', full: 'diferit-llistes-escalables.css' });
  }
});

const zNumeric = (valor) => (/^-?\d+$/.test(valor) ? Number(valor) : null);

test('Llei del Píxel: sense context propi als fills 1-8, cap peça de dins puja per damunt de l\'escala --z-*', async () => {
  const fills = await fillsDeLaGraella();
  const pecesAltes = fills.slice(0, 8).flatMap((fill, i) => [...fill.querySelectorAll('*')].flatMap((peca) => {
    const z = valorResolt(peca, 'z-index');
    const position = valorResolt(peca, 'position');
    return [
      ...(z && !(zNumeric(z.valor) !== null && zNumeric(z.valor) <= 3) ? [`fill ${i + 1} <${peca.getAttribute('class')}>: z-index ${descriu(z)}`] : []),
      ...(position?.valor === 'fixed' ? [`fill ${i + 1} <${peca.getAttribute('class')}>: position ${descriu(position)}`] : [])
    ];
  }));
  expect(pecesAltes).toEqual([]);

  /* Tot fora de @media print: cap z-index declarat sobre una peça de .sp-card passa de 3,
     tampoc els menús que s'obrin dins (moderació, traduir, comentar) i el Mur anònim no pinta. */
  const deTargeta = DECLARACIONS.filter((d) => d.propietat === 'z-index' && /\.sp-card|\.sdp-moderacio|\.sdp-menu-(moderacio|traduir|comentar)/.test(d.selector))
    .filter((d) => !(zNumeric(d.valor) !== null && zNumeric(d.valor) <= 3))
    .map((d) => `${d.full} «${d.selector}»: ${d.valor}`);
  expect(deTargeta).toEqual([]);

  const escala = [...senseComentaris(llig('tokens.css')).matchAll(/(--z-[\w-]+)\s*:\s*([^;]+);/g)]
    .map(([, nom, valor]) => ({ nom, valor: zNumeric(valor.trim()) }));
  expect(escala.map(({ nom }) => nom)).toEqual(expect.arrayContaining(['--z-barra-taronja', '--z-barra-blava', '--z-barra-negra', '--z-fab', '--z-calaix', '--z-vel']));
  expect(escala.filter(({ valor }) => !(valor >= 99070)).map(({ nom, valor }) => `${nom}: ${valor}`)).toEqual([]);
});
