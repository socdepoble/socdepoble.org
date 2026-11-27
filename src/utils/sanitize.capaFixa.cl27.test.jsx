/* Onada v1.2.27 · Gauntlet nucli cl27, troballa 9 (P2, sanejament) · El
   sanejador conservava qualsevol classe: un veí podia publicar al Mur un
   <div data-element-fullscreen class="is-fullscreen"> o un
   <a class="sdp-xat-visor" href="https://…"> i les regles globals de l'App
   (components.css, modules.css…) el posaven en position: fixed damunt de tota
   la pantalla dels altres, amb un botó o un toc que porta a una web de fora.
   Esta prova fixa que cap regla position: fixed dels fulls de src/css pot
   casar amb el que deixa sanitizeHtml, que la prosa pintada per
   renderRichText no en casa cap, i que les classes del contingut canònic
   (editor, Mur, pàgines, wiki) no es toquen (Llei del Píxel). */
import { readFileSync, readdirSync, statSync } from 'node:fs';
import { join } from 'node:path';
import postcss from 'postcss';
import { cleanup, render } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';

vi.mock('../app/contexts/RouterContext', () => ({ useNavigate: () => vi.fn(), Link: 'a' }));
vi.mock('../components/universal/NotificationContext.jsx', () => ({ useToast: () => ({ showToast: vi.fn() }) }));

import { sanitizeHtml } from './sanitize.js';
import { renderRichText } from '../sections/detail/detailRichText.jsx';
import {
  CLASSES_DE_CONTENIDOR, CLASSES_D_ACCIONS, CLASSES_DE_PARAGRAF, CLASSES_DE_TITOL, CLASSES_DE_LLISTA, CLASSE_NOMES_LECTOR
} from '../components/universal/richText/extensions/maquetacio.js';
import { CLASSE_SUBTARGETA, CLASSES_DE_SUBTARGETA } from '../components/universal/richText/extensions/subtargeta.js';

afterEach(() => cleanup());

/* El cos de pesca de la troballa, tal com el va reproduir el Gauntlet. */
const PESCA = '<p>Programa de festes</p><div data-element-fullscreen class="is-fullscreen"><h2>La sessió ha caducat</h2>'
  + '<p>Per seguir llegint, torna a entrar.</p><a class="sdp-boto sdp-boto--primari sdp-boto--gran" href="https://entra-socdepoble.example/login">Entra amb Google</a></div>';

/* Una peça per cada regla position: fixed de src/css, amb l'estructura que demana el selector. */
const CAPES = PESCA
  + '<p>Hola</p><a class="sdp-xat-visor" href="https://x.example/">.</a>'
  + '<div class="sdp-dialeg sdp-dialeg--completa"><p>Diàleg fals</p></div>'
  + '<div class="sdp-root is-compact"><div class="sdp-tornar-dalt">Dalt</div></div>'
  + '<div class="toc-overlay">Índex</div><div class="sdp-avisador-efimer">Avís</div>'
  + '<div class="sdp-slash-menu">Menú</div><div class="sdp-capa-modal">Capa</div>'
  + '<a class="sdp-skip-link" href="#cos">Salta</a><div class="sdp-barra-veu">Veu</div>';

/* DOMParser i no innerHTML: la Porta InnerHTML (tractor-innerhtml.mjs) també recorre les proves. */
const cos = (html) => new DOMParser().parseFromString(html, 'text/html').body;
const classesDe = (html) => new Set([...cos(html).querySelectorAll('[class]')].flatMap((el) => [...el.classList]));

/* Totes les regles amb position: fixed dels fulls de l'App (també els diferits). */
const DIR_CSS = 'src/css';
const REGLES_FIXES = readdirSync(DIR_CSS).filter((f) => f.endsWith('.css')).flatMap((fitxer) => {
  const regles = [];
  postcss.parse(readFileSync(join(DIR_CSS, fitxer), 'utf8')).walkDecls('position', (decl) => {
    if (decl.value.trim() !== 'fixed' || decl.parent?.type !== 'rule') return;
    for (const selector of decl.parent.selectors) regles.push({ fitxer, linia: decl.source.start.line, selector });
  });
  return regles;
});

/* El compost subjecte, el que ve després de l'últim combinador (les condicions de :not() no compten).
   Els avantpassats no tanquen res: la closca de l'App (.sdp-root.is-compact, :host…) ja els posa. */
const subjecte = (selector) => selector.replace(/:not\([^)]*\)/g, '').trim().split(/[\s>+~]+/).pop();
/* Les classes que el subjecte exigix a l'element que queda fix. */
const classesExigides = (selector) => [...subjecte(selector).matchAll(/\.(-?[_a-zA-Z][\w-]*)/g)].map((m) => m[1]);
/* L'API Fullscreen només l'activa el JavaScript de l'App: cap HTML sanejat no pot fer :fullscreen. */
const nomesAmbJs = (selector) => /:fullscreen\b/.test(selector);
/* El subjecte del selector exigix una etiqueta que el sanejador no deixa (nav, header…). */
const etiquetaVetada = (selector) => {
  const etiqueta = /^[a-z][a-z0-9]*/.exec(subjecte(selector))?.[0];
  return Boolean(etiqueta) && !sanitizeHtml(`<${etiqueta}>x</${etiqueta}>`).startsWith(`<${etiqueta}`);
};
/* Una regla és oberta si el que deixa el sanejador pot casar amb ella. */
const esOberta = (selector) => {
  const exigides = classesExigides(selector);
  const queden = classesDe(sanitizeHtml(`<div class="${exigides.join(' ')}">x</div>`));
  if (exigides.length && exigides.some((classe) => !queden.has(classe))) return false;
  return !nomesAmbJs(selector) && !etiquetaVetada(selector);
};

describe('troballa 9 · cap classe de l\'App posa la prosa d\'un veí en position: fixed', () => {
  it('el cos de pesca ix sense la capa fixa; el text, l\'enllaç i les classes de botó es queden', () => {
    const net = sanitizeHtml(PESCA);
    expect(net).not.toMatch(/is-fullscreen/);
    expect(sanitizeHtml(net)).toBe(net);
    expect(net).toContain('La sessió ha caducat');
    expect(net).toContain('class="sdp-boto sdp-boto--primari sdp-boto--gran"');
    expect(sanitizeHtml(PESCA, { imatgesPropies: true })).not.toMatch(/is-fullscreen/);
  });

  it('la variant de l\'enllaç que cobrix el visor perd la classe, amb qualsevol separador', () => {
    for (const classe of ['sdp-xat-visor', 'x sdp-xat-visor', 'x\tsdp-xat-visor', 'x\nsdp-xat-visor y', 'sdp-xat-visor sdp-xat-visor']) {
      const net = sanitizeHtml(`<a class="${classe}" href="https://x.example/">.</a>`);
      expect(net, JSON.stringify(classe)).not.toMatch(/sdp-xat-visor/);
      expect(net).toContain('href="https://x.example/"');
    }
    expect(sanitizeHtml('<a class="x\tsdp-xat-visor\ty" href="/a">a</a>')).toContain('class="x\ty"');
  });

  it('l\'eixida és idempotent també quan la classe llevada va primera', () => {
    for (const [classe, queda] of [['is-x b', 'b'], ['sdp-xat-visor b', 'b'], ['is-a is-b c', 'c'], ['b is-x', 'b']]) {
      const net = sanitizeHtml(`<p class="${classe}">x</p>`);
      expect(net, JSON.stringify(classe)).toBe(`<p class="${queda}">x</p>`);
      expect(sanitizeHtml(net)).toBe(net);
    }
  });

  it(`cap regla position: fixed de ${DIR_CSS} no pot casar amb el que deixa el sanejador`, () => {
    expect(REGLES_FIXES.length).toBeGreaterThanOrEqual(10);
    const obertes = REGLES_FIXES.filter(({ selector }) => esOberta(selector));
    expect(obertes.map(({ fitxer, linia, selector }) => `${fitxer}:${linia} ${selector}`)).toEqual([]);
  });

  it('la guarda mira el subjecte: una classe vetada només en un avantpassat de la closca no tanca la regla', () => {
    const closca = document.createElement('div');
    closca.className = 'sdp-root is-compact';
    closca.append(...cos(sanitizeHtml('<div class="sdp-nou-flotant">x</div>')).childNodes);
    expect(closca.firstElementChild.matches('.sdp-root.is-compact .sdp-nou-flotant')).toBe(true);
    expect(esOberta('.sdp-root.is-compact .sdp-nou-flotant')).toBe(true);
    expect(esOberta(':host .app-grid-page > .sdp-nou-flotant')).toBe(true);
    expect(esOberta('.sdp-root.is-compact > .sdp-tornar-dalt')).toBe(false);
    expect(esOberta('.sdp-dialeg.sdp-dialeg--completa:not(.sdp-dialeg--calaix)')).toBe(false);
  });

  it('renderRichText no pinta cap element que case amb una regla fixa (Mur, perfil, notes connectades)', () => {
    const { container } = render(<div>{renderRichText(CAPES)}</div>);
    const article = container.querySelector('article.detail-content');
    expect(article?.textContent).toContain('La sessió ha caducat');
    let provats = 0;
    const casen = REGLES_FIXES.flatMap(({ fitxer, linia, selector }) => {
      const sel = selector.replace(/:host\b/g, '*').replace(/:focus(?:-visible)?\b/g, '');
      try {
        const n = article.querySelectorAll(sel).length;
        provats += 1;
        return n ? [`${fitxer}:${linia} ${selector}`] : [];
      } catch {
        return [];
      }
    });
    expect(provats).toBeGreaterThanOrEqual(8);
    expect(casen).toEqual([]);
  });

  it('amb les regles reals carregades, cap element de la prosa no té position: fixed', () => {
    const estil = document.createElement('style');
    estil.textContent = REGLES_FIXES
      .filter(({ selector }) => { try { document.querySelector(selector); return true; } catch { return false; } })
      .map(({ selector }) => `${selector} { position: fixed; inset: 0; }`).join('\n');
    document.head.append(estil);
    try {
      const { container } = render(<div>{renderRichText(PESCA)}</div>);
      const fixos = [...container.querySelectorAll('article *')].filter((el) => getComputedStyle(el).position === 'fixed');
      expect(fixos.map((el) => el.outerHTML.slice(0, 80))).toEqual([]);
    } finally {
      estil.remove();
    }
  });
});

/* Llei del Píxel · Totes les classes que el contingut canònic porta (editor, Mur, pàgines, wiki, arrencada) passen igual. */
const FONTS = [
  'src/host.js',
  'src/sections/wiki-de-poble/parseMarkdown.js',
  ...['src/sections/mur/articles', 'src/sections/text', 'src/components/universal/richText/extensions'].flatMap(function recorre(dir) {
    return readdirSync(dir).flatMap((nom) => {
      const cami = join(dir, nom);
      if (statSync(cami).isDirectory()) return recorre(cami);
      return /\.jsx?$/.test(nom) && !/\.test\./.test(nom) ? [cami] : [];
    });
  }),
];
const classesDelContingut = () => {
  const classes = new Set([
    ...CLASSES_DE_CONTENIDOR, ...CLASSES_D_ACCIONS, ...CLASSES_DE_PARAGRAF, ...CLASSES_DE_TITOL, ...CLASSES_DE_LLISTA,
    CLASSE_NOMES_LECTOR, CLASSE_SUBTARGETA, ...CLASSES_DE_SUBTARGETA, 'sdp-imatge-cos', 'sdp-image-link', 'sdp-taula-prosa',
  ]);
  for (const fitxer of FONTS) {
    const text = readFileSync(fitxer, 'utf8');
    for (const [, valor] of text.matchAll(/\bclass(?:=\\?["']|:\s*["'])([^"'\\$<>{}]+)/g)) {
      for (const classe of valor.split(/\s+/)) if (/^-?[_a-zA-Z][\w-]*$/.test(classe)) classes.add(classe);
    }
  }
  return [...classes];
};

describe('troballa 9 · les classes del contingut canònic no es toquen (Llei del Píxel)', () => {
  it('cada classe que emeten l\'editor, el Mur, les pàgines i la wiki sobreviu', () => {
    const classes = classesDelContingut();
    expect(classes.length).toBeGreaterThanOrEqual(30);
    const perdudes = classes.filter((classe) => !classesDe(sanitizeHtml(`<p class="${classe}">x</p>`)).has(classe));
    expect(perdudes).toEqual([]);
  });

  it('les targetes, la caixa de la taula i els data-* continuen byte a byte', () => {
    const TARGETA = '<div data-sdp-targetes="" class="sdp-targetes" data-forma="sola" data-alineacio="esquerra">'
      + '<div data-sdp-targeta="publicacio:1" class="sdp-targeta" data-ruta="/mur/1" data-titol="La festa">'
      + '<a href="/mur/1" rel="noopener noreferrer nofollow">La festa</a></div></div>';
    expect(sanitizeHtml(TARGETA)).toBe(TARGETA);
  });
});

/* Les etiquetes i els atributs que ja tallava la llista blanca (ALLOWED_TAGS/ALLOWED_ATTR) continuen fora. */
describe('troballa 9 · la llista blanca continua tallant el que tallava', () => {
  it('style, script, iframe, object, embed, form, input, svg i math no passen', () => {
    for (const etiqueta of ['style', 'script', 'iframe', 'object', 'embed', 'form', 'input', 'svg', 'math']) {
      expect(sanitizeHtml(`<p>a</p><${etiqueta}>b</${etiqueta}>`), etiqueta).not.toMatch(new RegExp(`<${etiqueta}\\b`, 'i'));
    }
    expect(sanitizeHtml('<svg><style>p{position:fixed}</style></svg><math><mi>x</mi></math>')).not.toMatch(/position|<mi\b/);
  });

  it('style, srcset, formaction i ping no passen', () => {
    const net = sanitizeHtml('<a href="/a" ping="https://x.example/" style="position:fixed" formaction="https://x.example/">a</a><img src="/a.png" srcset="https://x.example/a.png 2x" style="inset:0">');
    expect(net).not.toMatch(/\b(?:style|srcset|formaction|ping)=/);
  });
});
