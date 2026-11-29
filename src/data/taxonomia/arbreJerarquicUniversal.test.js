import { describe, expect, it } from 'vitest';
import { DADES_POBLES_APLEC_VIQUIPEDIA } from '../../sections/pobles/poblesAplecViquipedia.js';
import { creaArbreTerritorial } from '../../../tests/fixtures/contracts/arbreJerarquicUniversal.js';

describe('integració del motor amb el nomenclàtor editorial vigent', () => {
  it('projecta cada poble de l’Aplec sense inventar fitxes i resol Muro en lectura', () => {
    const pobles = Object.values(DADES_POBLES_APLEC_VIQUIPEDIA);
    const cartes = pobles.map((p) => ({ id: `carta-${p.id}`, nodes: [p.id] }));
    const arbre = creaArbreTerritorial(pobles, cartes);
    expect(arbre.compta('xarxa-de-pobles')).toBe(pobles.length);
    expect(arbre.compta('xarxa-de-pobles', 'directe')).toBe(0);
    expect(arbre.node('muro')).toBe(arbre.node('muro-d-alcoi'));
    expect(arbre.node('muro').pareId).toBe('comarca:el-comtat');
    expect(arbre.filtra('muro')).toEqual(['carta-muro-d-alcoi']);
    expect(arbre.nodes.filter((n) => n.tipus === 'poble')).toHaveLength(pobles.length);
    for (const poble of pobles) {
      expect(arbre.compta(poble.id)).toBe(1);
      expect(arbre.node(poble.id).nivell).toBe(4);
    }
  });
});
