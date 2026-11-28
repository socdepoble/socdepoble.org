/* v1.2.28 · Codex CX-3 (P1) · La neteja de marques d'Apertium en format HTML és lineal.
   Abans, `text.split(/(<[^>]*>)/)` reprovava la resta del text a cada `<` sense tancar: 32 KB de `<`
   tardaven 1,6 s i 128 KB, desenes de segons, al fil principal del navegador. */
import { describe, expect, test } from 'vitest';
import { netejaMarquesApertium } from './marquesApertium.js';

const RE_ETIQUETA_HTML_ANTIGA = /(<[^>]*>)/;
/* La regla d'abans, feta amb la mateixa neteja de text: el resultat ha de ser idèntic. */
const referencia = (text, original) => (/[#@*]/.test(text)
  ? text.split(RE_ETIQUETA_HTML_ANTIGA).map((tros, index) => (index % 2 ? tros : netejaMarquesApertium(tros, original, 'text'))).join('')
  : text);

const PECES = ['<', '>', '<b>', '</b>', '<a href="#ancora">', '#que', '@lema', '*desconeguda', ' #prpers ', 'paraula', ' ', '&#39;', 'nom@domini.cat', '/#seccio', '\n', 'à'];

describe('marquesApertium · HTML lineal (ReDoS)', () => {
  test('128 KB de «<» sense tancar es netegen en menys d\'un segon i mig', () => {
    const atac = '<#x '.repeat(32 * 1024);
    const inici = performance.now();
    const eixida = netejaMarquesApertium(atac, '', 'html');
    expect(performance.now() - inici).toBeLessThan(1500);
    /* Sense cap «>», tot és text: el resultat és el de la neteja de text (la regla antiga hi tardaria ~5 s). */
    expect(eixida).toBe(netejaMarquesApertium(atac, '', 'text'));
  });

  test('el tall per etiquetes és idèntic al de la regla d\'abans en 4.000 casos deterministes', () => {
    let llavor = 261128;
    const aleatori = () => { llavor = (llavor * 1103515245 + 12345) % 2147483648; return llavor / 2147483648; };
    for (let cas = 0; cas < 4000; cas += 1) {
      const llargada = 1 + Math.floor(aleatori() * 24);
      const text = Array.from({ length: llargada }, () => PECES[Math.floor(aleatori() * PECES.length)]).join('');
      const original = aleatori() < 0.3 ? '#etiqueta i @usuari' : 'Bon dia';
      expect(netejaMarquesApertium(text, original, 'html')).toBe(referencia(text, original));
    }
  });

  test('les etiquetes i els atributs no es toquen; el text de fora sí', () => {
    expect(netejaMarquesApertium('<a href="#ancora">#que</a> i <b>@lema</b>', 'que i lema', 'html'))
      .toBe('<a href="#ancora">que</a> i <b>lema</b>');
    expect(netejaMarquesApertium('obri < #que sense tancar', 'que', 'html')).toBe('obri < que sense tancar');
  });
});
