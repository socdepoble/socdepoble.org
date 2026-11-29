/**
 * IDEA-448 (v1.2.29) · Unificació de geoetiquetes a /mercat:
 *   · Fora pastilla crema de poble al final de `labels`.
 *   · `props.territori` projecta `Comarca · Poble` per als productes locals
 *     (`L'Alacantí · La Torre de les Maçanes`) i `Xarxa de Pobles · Poble`
 *     per als productes institucionals de Sóc de Poble (`Samarreta Sóc de Poble`).
 */
import { describe, expect, test } from 'vitest';
import { propsDeTargetaDeProducte } from './targetaDeProducte.js';

const TORRE = { id: 'la-torre-de-les-macanes', title: 'La Torre de les Maçanes', comarca: "L'Alacantí" };
const OLI = {
  id: 'oli-sintetic', type: 'product', title: 'Oli sintètic', category_slug: 'alimentacio', tag: 'oli-verge-extra',
  author_name: 'Venedora sintètica', author_role: 'business', author_entity_id: 'almassera-sintetica',
  poble_id: 'la-torre-de-les-macanes'
};
const SAMARRETA = {
  id: 'samarreta-socdepoble', type: 'product', title: 'Samarreta Sóc de Poble', category_slug: 'roba', tag: 'samarreta',
  author_name: 'Sóc de Poble', author_entity_id: 'socdepoble', poble_id: 'la-torre-de-les-macanes'
};
const textos = (props) => props.labels.map((l) => l.text);

describe('propsDeTargetaDeProducte · IDEA-448 geoetiquetes unificades sense pastilla crema de poble', () => {
  test('producte local: fora pastilla crema de poble a labels i territori Comarca · Poble', () => {
    const props = propsDeTargetaDeProducte(OLI, undefined, { towns: [TORRE] });
    expect(textos(props)).toEqual(['Mur', 'Mercat', 'Alimentació', 'Oli Verge Extra']);
    expect(props.territori.map((e) => [e.text, e.href])).toEqual([
      ["L'Alacantí", '/comarca/l-alacanti'],
      ['La Torre de les Maçanes', '/pobles/la-torre-de-les-macanes'],
    ]);
    expect(props.authorHref).toBeTruthy();
    expect(props.authorHref.startsWith('/pobles')).toBe(false);
  });

  test('producte institucional (@Sóc de Poble): territori Xarxa de Pobles · La Torre de les Maçanes', () => {
    const props = propsDeTargetaDeProducte(SAMARRETA, undefined, { towns: [TORRE] });
    expect(textos(props)).toEqual(['Mur', 'Mercat', 'Roba', 'Samarreta']);
    expect(props.territori.map((e) => [e.text, e.href])).toEqual([
      ['Xarxa de Pobles', '/pobles'],
      ['La Torre de les Maçanes', '/pobles/la-torre-de-les-macanes'],
    ]);
  });

  test('amb variants, el recompte tanca labels sense pastilla de poble', () => {
    const variacions = [{ id: 'a' }, { id: 'b' }];
    const props = propsDeTargetaDeProducte({ ...OLI, variations: variacions }, undefined, { towns: [TORRE] });
    expect(textos(props)).toEqual(['Mur', 'Mercat', 'Alimentació', 'Oli Verge Extra', '2 variants']);
  });
});
