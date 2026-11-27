/* Onada v1.2.27 · Decisió D1 de l'integrador (IDEA-377) · «Entradeta» és el
   rètol valencià; les altres llengües conserven el terme natiu de HEAD
   9ffb7fdd6 (es «Entradilla», en «Standfirst», eu «Sarrera», gl «Entradiña»).
   L'avís del repartiment no porta «entradeta» fora del valencià. */
import { describe, expect, test } from 'vitest';
import { textosEnganxatEditor } from './i18nEnganxatEditor.js';

describe('D1 · textos de «Desfés l’enganxat» en les cinc llengües', () => {
  test('ca diu «entradeta»', () => {
    expect(textosEnganxatEditor('ca').repartit).toMatch(/\bentradeta\b/);
  });

  test.each([
    ['es', /\bentradilla\b/],
    ['en', /\bstandfirst\b/],
    ['eu', /\bsarrera/],
    ['gl', /\bentradiña\b/],
  ])('%s · cap «entradeta», el terme natiu de la llengua', (codi, natiu) => {
    const textos = textosEnganxatEditor(codi);
    for (const valor of Object.values(textos)) expect(valor, codi).not.toMatch(/entradeta/i);
    expect(textos.repartit.toLowerCase()).toMatch(natiu);
    expect(textos.repartit).not.toBe(textosEnganxatEditor('ca').repartit);
  });

  test('una llengua desconeguda torna el valencià', () => {
    expect(textosEnganxatEditor('fr')).toBe(textosEnganxatEditor('ca'));
  });
});
