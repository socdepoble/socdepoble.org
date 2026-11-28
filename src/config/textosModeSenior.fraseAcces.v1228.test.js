// @vitest-environment node
/* v1.2.28 · C8-c (IDEA-420, ordre del Mestre 261128_0238) · La frase fixa de dues línies que va just damunt
   del xip «Mode Bancal» a l'accés del Xat (AccesAlXat, XatSection.jsx), en les cinc llengües. Viu a
   textosModeSenior.js, que només importen les superfícies diferides: 0 B al tros d'arrencada de WordPress.
   El valencià és el literal del Mestre; les altres quatre en són traducció (revisió nadiua pendent per al
   basc i el gallec, com la resta del fitxer). Cada una nomena el xip amb el seu rètol curt (`xipCurt`). */
import { describe, expect, test } from 'vitest';
import { TEXTOS_MODE_SENIOR, textosModeSenior } from './textosModeSenior.js';

const LLENGUES = ['ca', 'es', 'en', 'eu', 'gl'];

describe('C8-c · la frase del Mode Bancal a l’accés del Xat', () => {
  test('el valencià és el literal exacte del Mestre', () => {
    expect(TEXTOS_MODE_SENIOR.ca.fraseAcces)
      .toBe('Activa el Mode Bancal per vore la lletra i els botons més grans i tot el disseny més contrastat.');
  });

  test.each(LLENGUES)('en «%s» hi és, és una sola frase i nomena el xip pel seu rètol curt', (llengua) => {
    const tx = TEXTOS_MODE_SENIOR[llengua];
    expect(typeof tx.fraseAcces).toBe('string');
    expect(tx.fraseAcces).toContain(tx.xipCurt);
    expect(tx.fraseAcces.endsWith('.')).toBe(true);
    expect(tx.fraseAcces.slice(0, -1)).not.toMatch(/[.!?]/);
    /* Curta: cap a dues línies de la columna (com a molt 110 caràcters). */
    expect(tx.fraseAcces.length).toBeLessThanOrEqual(110);
    expect(tx.fraseAcces.toLowerCase()).not.toContain('masia');
  });

  test('les cinc frases són diferents (cap llengua no recau en una altra) i la resolució de llengua les servix', () => {
    expect(new Set(LLENGUES.map((l) => TEXTOS_MODE_SENIOR[l].fraseAcces)).size).toBe(5);
    expect(textosModeSenior('es').fraseAcces).toBe(TEXTOS_MODE_SENIOR.es.fraseAcces);
    expect(textosModeSenior('fr').fraseAcces).toBe(TEXTOS_MODE_SENIOR.ca.fraseAcces);
  });
});
