// @vitest-environment node
/**
 * P0-34 / IDEA-151 (v1.2.29 · KIT_M4-A) · Sóc de Poble no té comptadors de
 * «likes» ni «m'agrada» al Mur. Les claus mortes `section.mur.likes` i
 * `section.detail.mur.likes` queden extirpades dels cinc diccionaris, i cap
 * clau acabada en `.likes` no pot reaparéixer.
 */
import { describe, expect, test } from 'vitest';
import { SUPPORTED_LANGUAGES, createTranslator } from './i18n.js';
import { FONT_DELS_DICCIONARIS } from '../../tests/helpers/diccionaris.js';
import { JSDOM } from 'jsdom';
import { assertNoLikeAffordances, findLikeAffordances } from '../../tests/helpers/zeroLikeAffordances.js';
import CA from './idiomes/ca.js';
import ES from './idiomes/es.js';
import EN from './idiomes/en.js';
import EU from './idiomes/eu.js';
import GL from './idiomes/gl.js';

const DICCIONARIS = Object.freeze({ ca: CA, es: ES, en: EN, eu: EU, gl: GL });
const CLAUS_RETIRADES = Object.freeze(['section.mur.likes', 'section.detail.mur.likes']);

describe('P0-34 / IDEA-151 · zero claus likes als 5 diccionaris', () => {
  test('els 5 idiomes suportats coincideixen amb el mapa auditat', () => {
    expect(SUPPORTED_LANGUAGES.map(({ code }) => code).sort()).toEqual(Object.keys(DICCIONARIS).sort());
  });

  test.each(Object.entries(DICCIONARIS))('%s: no conté section.mur.likes, section.detail.mur.likes ni cap clau acabada en .likes', (codi, diccionari) => {
    for (const clau of CLAUS_RETIRADES) {
      expect(Object.hasOwn(diccionari, clau), `${codi}: ${clau}`).toBe(false);
      expect(createTranslator(codi)(clau), `${codi}: translator(${clau})`).toBe(clau);
    }
    const acabadesEnLikes = Object.keys(diccionari).filter((clau) => clau.endsWith('.likes'));
    expect(acabadesEnLikes, `${codi}: claus acabades en .likes`).toEqual([]);
  });

  test('la font agregada dels diccionaris no declara cap clau acabada en .likes', () => {
    for (const clau of CLAUS_RETIRADES) {
      expect(FONT_DELS_DICCIONARIS.includes(`'${clau}':`)).toBe(false);
    }
    expect(FONT_DELS_DICCIONARIS).not.toMatch(/['"][^'"\n]+\.likes['"]\s*:/);
  });
});

describe('IDEA-469 · rebutja el gest de reacció i el comptador, no els noms taxonòmics', () => {
  const REBUTJADES = [
    ['nom accessible X1 sense apòstrof', '<button aria-label="M agrada"></button>'],
    ['text valencià dividit en nodes', '<button>M<span>’agrada</span></button>'],
    ['text valencià en acció', '<button>M’agrada</button>'],
    ['text castellà en acció', '<button>Me gusta</button>'],
    ['text anglès en acció', '<button>Like</button>'],
    ['text gallec en acció', '<button>Gústame</button>'],
    ['text basc en acció', '<button>Atsegin dut</button>'],
    ['nom accessible sense text', '<button aria-label="M’agrada"><svg></svg></button>'],
    ['títol accessible', '<button title="Like"><svg></svg></button>'],
    ['labelledby', '<span id="nom">Likes</span><button aria-labelledby="nom">+</button>'],
    ['SVG cor aria-hidden', '<button><svg class="lucide lucide-heart" aria-hidden="true"></svg></button>'],
    ['SVG polze', '<button><svg data-icon="ThumbsUp" aria-hidden="true"></svg></button>'],
    ['tipografia icona', '<button><i class="fa fa-heart"></i></button>'],
    ['sprite SVG', '<button><svg><use href="#icon-heart"></use></svg></button>'],
    ['imatge icona', '<a href="/action"><img src="/icons/heart.svg" alt=""></a>'],
    ['cor emoticona en control', '<button>❤️</button>'],
    ['cor entitat HTML en control', '<button>&#x2764;&#xfe0f;</button>'],
    ['polze i to de pell en control', '<button>👍🏾</button>'],
    ['icona amb comptador ocult', '<button><svg class="lucide-heart" aria-hidden="true"></svg><span aria-hidden="true">7</span></button>'],
    ['comptador textual exacte sense marcador', '<span>42 M’agrades</span>'],
    ['comptador públic', '<span class="likes-count">0</span>'],
    ['comptador data', '<span data-like-count="0" aria-hidden="true">0</span>'],
    ['comptador accessible', '<span role="status" aria-label="8 likes">8</span>'],
    ['comptador valor accessible', '<output aria-label="Likes" aria-valuenow="8"></output>'],
    ['comptador amb glif', '<span><span>❤️</span><span>12</span></span>'],
    ['rol de botó', '<div role="button" aria-label="Likes"></div>'],
    ['checkbox de reacció', '<input type="checkbox" aria-label="Like">'],
    ['atribut d’excepció no autoritzat', '<button data-zero-likes-context="allowed">👍</button>'],
    ['ruta taxonòmica no amaga una acció', '<a href="/etiqueta/m-agrada" role="button" aria-pressed="false"><svg class="lucide-heart"></svg>7</a>'],
    ['href no acredita semàntica sense atribut onclick', '<a href="/etiqueta/m-agrada" aria-label="Like"><span>Like</span><output>8</output></a>'],
    ['píndola imitada amb comptador', '<li class="sp-card-label"><a class="sp-card-label" href="/etiqueta/m-agrada" aria-label="M’agrada"><span>M’agrada</span><output>8</output></a></li>'],
    ['selector imitat amb comptador', '<button class="sdp-classificacio-pindola" aria-haspopup="dialog" aria-label="M’agrada">M’agrada<output>8</output></button>'],
    ['casella amb label nativa i comptador públic', '<div role="group"><label><input type="checkbox">M’agrada</label><output>8</output></div>'],
    ['diàleg taxonòmic no amaga un comptador', '<dialog open><ul class="sdp-classificacio-dialeg__llista"><li class="sdp-classificacio-dialeg__fila"><label><input type="checkbox">M’agrada</label><output>8</output></li></ul></dialog>'],
    ['cor amb text de reacció', '<button aria-label="Reaccionar">❤️ Reaccionar <span>8</span></button>'],
    ['cor compost de reacció', '<button aria-label="Reaccionar">❤️‍🔥<span>8</span></button>'],
    ['comptador readonly plural', '<output aria-label="M’agrades" aria-valuenow="8">8</output>'],
    ['comptador readonly compacte', '<output aria-label="M’agrades">1.2k</output>'],
    ['icona en label associada dins d’una card amb títol', '<article><h2>Notícia sintètica</h2><input id="react" type="checkbox"><label for="react"><svg class="lucide lucide-heart" aria-hidden="true"></svg></label><output>8</output></article>'],
  ];
  test.each(REBUTJADES)('REBUTJA %s — negativa, mai funcionalitat legítima', (_nom, html) => {
    const dom = new JSDOM(`<main>${html}</main>`);
    try {
      const root = dom.window.document.querySelector('main');
      expect(findLikeAffordances(root).length).toBeGreaterThan(0);
      expect(() => assertNoLikeAffordances(root)).toThrow(/ZERO_LIKES/);
    } finally { dom.window.close(); }
  });
  test('també rebutja una reacció dins d’un shadow root obert', () => {
    const dom = new JSDOM('<main><div id="host"></div></main>');
    try {
      /* Integració r31 (porta innerHTML del hook): el botó es crea amb l'API del DOM, no amb HTML en cru. */
      const ombra = dom.window.document.querySelector('#host').attachShadow({ mode: 'open' });
      const reaccio = dom.window.document.createElement('button');
      reaccio.textContent = '👍';
      ombra.append(reaccio);
      expect(() => assertNoLikeAffordances(dom.window.document.querySelector('main'))).toThrow(/ZERO_LIKES/);
    } finally { dom.window.close(); }
  });
  test('Connectar, paraules humanes i política de rebuig no són una reacció', () => {
    const dom = new JSDOM('<main><button>Connectar</button><p>M’agrada l’estètica rural. Política: no hi ha likes.</p><p>42 M’agrades és una frase de mostra documentada.</p></main>');
    try { expect(findLikeAffordances(dom.window.document.querySelector('main'))).toEqual([]); }
    finally { dom.window.close(); }
  });
  test('no accepta un contenidor absent com un fals verd', () => {
    expect(() => assertNoLikeAffordances(null)).toThrow(/actual DOM root/);
  });

  test.each(['button', 'submit', 'reset'])('REBUTJA input %s: value és el nom natiu de la reacció, amb increment públic', (tipus) => {
    const dom = new JSDOM(`<main><h2>Negativa sintètica</h2><input type="${tipus}" value="Nom anterior"><output>7</output></main>`);
    try {
      const root = dom.window.document.querySelector('main'), input = root.querySelector('input'), counter = root.querySelector('output');
      input.value = "M'agrada";
      expect(input.value).toBe("M'agrada");
      input.addEventListener('click', () => { counter.textContent = String(Number(counter.textContent) + 1); });
      input.click();
      expect(counter.textContent).toBe('8');
      expect(() => assertNoLikeAffordances(root)).toThrow(/ZERO_LIKES/);
    } finally { dom.window.close(); }
  });

  test.each(['1.2k', '1,2 k', '12K', '1 234', '1\u202f234', '1.234', '1,234', '2M'])('REBUTJA comptador públic explícit formatat %s', (valor) => {
    const dom = new JSDOM('<main><h2>Negativa sintètica</h2><span class="likes-count" aria-label="M’agrades"></span></main>');
    try {
      const root = dom.window.document.querySelector('main');
      root.querySelector('span').textContent = valor;
      expect(() => assertNoLikeAffordances(root)).toThrow(/ZERO_LIKES/);
    } finally { dom.window.close(); }
  });

  test('les paraules likes-count i 1.2k són legals en prosa i valors d’edició', () => {
    const dom = new JSDOM('<main><p>M’agrada el text: «likes-count» i «1.2k» són paraules d’esta prova.</p><label>Nom de la categoria<input type="text" value="likes-count"></label></main>');
    try { expect(() => assertNoLikeAffordances(dom.window.document.querySelector('main'))).not.toThrow(); }
    finally { dom.window.close(); }
  });

  test('la correlació label.control no inspecciona un control fora del boundary', () => {
    const dom = new JSDOM('<main id="scope"><h2>Boundary parcial</h2><label for="outside"><svg class="lucide-heart" aria-hidden="true"></svg></label></main><input id="outside" type="checkbox"><output>8</output>');
    try {
      expect(findLikeAffordances(dom.window.document.querySelector('#scope'))).toEqual([]);
      // La fixture prohibida completa es rebutja; el boundary parcial no acredita el que queda fora.
      expect(() => assertNoLikeAffordances(dom.window.document.body)).toThrow(/ZERO_LIKES/);
    } finally { dom.window.close(); }
  });

  test('aria-labelledby només resol noms dins del boundary i del mateix arbre DOM', () => {
    const dom = new JSDOM('<main id="scope"><h2>Boundary parcial</h2><button aria-labelledby="outside-name">Obri</button></main><span id="outside-name">M’agrada</span><output>8</output>');
    try {
      expect(findLikeAffordances(dom.window.document.querySelector('#scope'))).toEqual([]);
      expect(() => assertNoLikeAffordances(dom.window.document.body)).toThrow(/ZERO_LIKES/);
    } finally { dom.window.close(); }
  });
});
