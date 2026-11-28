/* v1.2.28 · C5 · IDEA-407/408 · La Base Universal: 117 fitxes de l'Herbari + 34 espècies del Banc de Llavors − 4
   compartides = 147 fitxes d'espècie (claus úniques) i sense cap dada botànica nova. Gauntlet v1.2.28: no són 147
   espècies úniques, perquè l'Herbari repetix un binomi exacte (Ficus carica: la bacorera i la figuera), i el rètol de
   l'Espai no ho pot afirmar mentre siga així. */
import { describe, expect, test } from 'vitest';
import { ESPECIES_HERBARI_LA_TORRE_117 } from './herbariLaTorre117.js';
import { FONTS_BANC_LLAVORS, entradesDelCataleg } from './bancLlavors.js';
import { EQUIVALENCIES_DE_BINOMI, baseUniversalEspecies, binomiDeLEspecie, fitxaHerbariDeLaVarietat, varietatsDeLaFitxaHerbari } from './baseUniversalEspecies.js';
import { CODIS_LLENGUA_BIBLIOTECA_AGRICOLA, textosBibliotecaAgricola } from '../../sections/patrimoni/i18nBibliotecaAgricola.js';

const VARIETATS = FONTS_BANC_LLAVORS.flatMap(font => entradesDelCataleg(font.id));

describe('Base Universal d’espècies de l’Espai de l’Herbari', () => {
  test('147 fitxes d’espècie: 117 de l’Herbari, 34 espècies del Banc i 4 compartides; les 128 varietats hi pengen totes', () => {
    const base = baseUniversalEspecies();
    expect(base.totalHerbari).toBe(117);
    expect(base.totalBanc).toBe(34);
    expect(base.compartides).toHaveLength(4);
    expect(base.total).toBe(117 + 34 - 4);
    expect(base.especies).toHaveLength(147);
    expect(base.totalVarietats).toBe(128);
    expect(VARIETATS).toHaveLength(128);
    expect(new Set(base.especies.map(especie => especie.clau)).size).toBe(147);
    expect(base.especies.flatMap(especie => especie.varietats).sort()).toEqual(VARIETATS.map(v => v.id).sort());
    expect(base.especies.filter(especie => especie.herbari).map(especie => especie.herbari)).toEqual(ESPECIES_HERBARI_LA_TORRE_117.map(e => e.id));
  });

  test('el rètol de la Base Universal no diu «espècies úniques» mentre l’Herbari repetisca un binomi exacte', () => {
    const base = baseUniversalEspecies();
    const binomis = base.especies.filter(especie => especie.binomi).map(especie => especie.binomi);
    const repetits = [...new Set(binomis.filter((binomi, i) => binomis.indexOf(binomi) !== i))];
    expect(repetits).toContain('ficus carica');
    const dades = { total: base.total, herbari: base.totalHerbari, banc: base.totalBanc, compartides: base.compartides.length };
    for (const llengua of CODIS_LLENGUA_BIBLIOTECA_AGRICOLA) {
      const rotul = textosBibliotecaAgricola(llengua).baseUniversal(dades);
      expect(rotul, llengua).toContain('147');
      if (repetits.length) expect(rotul, llengua).not.toMatch(/úniques|únicas|unique|bakar/i);
    }
  });

  test('les 4 compartides són l’alfàbega, el julivert, l’olivera i el panís de l’Herbari (cap infraespecífic, com l’olivaró)', () => {
    const base = baseUniversalEspecies();
    expect([...base.compartides].sort()).toEqual([
      'herbari:herbari-004-alfabega', 'herbari:herbari-060-julivert', 'herbari:herbari-083-olivera', 'herbari:herbari-086-panis-blat-de-moro'
    ]);
    expect(varietatsDeLaFitxaHerbari('herbari-082-olivaro')).toEqual([]);
    const oliveres = varietatsDeLaFitxaHerbari('herbari-083-olivera');
    expect(oliveres).toEqual(entradesDelCataleg('oliveres-gva-ivia').map(e => e.id));
    for (const id of oliveres) expect(fitxaHerbariDeLaVarietat(id)).toBe('herbari-083-olivera');
  });

  test('el binomi: autoria i rangs fora; només les dues equivalències declarades', () => {
    expect(binomiDeLEspecie('Capsicum annuum L.')).toBe('capsicum annuum');
    expect(binomiDeLEspecie('Pisum sativum L. subsp. sativum var. arvense (L.) Poir')).toBe('pisum sativum');
    expect(binomiDeLEspecie('Vigna unguiculata (L.) Walp.')).toBe('vigna unguiculata');
    expect(binomiDeLEspecie('Lycopersicon esculentum Mill.')).toBe('solanum lycopersicum');
    expect(binomiDeLEspecie('Olea europea')).toBe('olea europaea');
    expect(binomiDeLEspecie('')).toBe('');
    expect(Object.keys(EQUIVALENCIES_DE_BINOMI)).toHaveLength(2);
  });

  test('una varietat sense fitxa a l’Herbari no hi apunta', () => {
    const tomaca = VARIETATS.find(v => /lycopersic/i.test(v.nomCientific));
    expect(fitxaHerbariDeLaVarietat(tomaca.id)).toBeNull();
    expect(fitxaHerbariDeLaVarietat('no-existix')).toBeNull();
  });
});
