/** v1.2.28 · C6 (Gauntlet) · Empremta d'un tros del llibre «Què dinem?» per a les capes generades.
 *
 * La capa de paràgrafs i negretes (queDinemEditorial.js) i la resolució del Rebost (rebostReferencia.generated.js)
 * no porten text: diuen on tallar o quin producte correspon a cada línia del text viu de queDinem.js. Cada capa guarda
 * l'empremta de les línies sobre les quals es va generar i no s'aplica si el text viu ja no hi casa; així una lletra
 * canviada amb la mateixa llargària o el mateix recompte de línies no passa desapercebuda.
 *
 * FNV-1a de 32 bits sobre les unitats UTF-16 de `linies.join('\n')`, en 8 xifres hexadecimals. No és criptogràfica:
 * només detecta canvis accidentals del text. La fan servir els dos generadors (tooling/) i el codi de la pàgina. */
export function empremtaText(text) {
  let h = 0x811c9dc5;
  for (let i = 0; i < text.length; i++) {
    h ^= text.charCodeAt(i);
    h = Math.imul(h, 0x01000193) >>> 0;
  }
  return h.toString(16).padStart(8, '0');
}

/** L'empremta d'una llista de línies (null si no és una llista de textos). */
export function empremtaLinies(linies) {
  if (!Array.isArray(linies) || linies.some((l) => typeof l !== 'string')) return null;
  return empremtaText(linies.join('\n'));
}
