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
