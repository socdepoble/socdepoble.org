/**
 * marquesApertium.js — IDEA-415 (v1.2.28) · Les marques d'Apertium que
 * `markUnknown=no` no lleva. Una fulla sense imports: la fan servir el
 * transport lliure del navegador (traductorLliure.js) i el servidor de
 * desenvolupament (tooling/vite/traductor-iaia.mjs), amb la mateixa regla.
 *
 * L'APy només esborra l'asterisc de les paraules desconegudes (`*paraula`).
 * El `#` (el generador no sap flexionar el lema: «#que», «#prpers» a cat|glg,
 * captura del Mestre del 261128 a /page/tot-el-que-pots-fer) i l'`@` (el lema
 * no és al diccionari bilingüe) arribaven a la pàgina. Es lleven així:
 *  · `prpers` és el lema intern del pronom personal d'Apertium, mai cap
 *    paraula de cap llengua: fora sencer, amb l'espai que sobra;
 *  · d'una altra paraula, només la marca, i només si l'original no usa eixe
 *    signe davant de cap paraula (#etiqueta, @usuari, *èmfasi): si l'usa, no
 *    se sap distingir la seua de la del motor i no es toca;
 *  · mai dins d'una etiqueta HTML (atributs, href="#ancora") ni d'una entitat
 *    («&#39;», «&#x27;»), ni enmig d'una paraula, d'un correu o d'una URL.
 * Gauntlet v1.2.28 · Els signes de l'original es busquen amb la mateixa frontera
 * esquerra que les marques: l'@ d'un correu (nom@domini) i el # d'un fragment
 * d'URL (/#seccio) no compten com a «signe davant d'una paraula».
 * Sense lookbehind: la línia base és Safari 16.0 (BASELINE).
 */
const RE_PRPERS = /([ \t]?)[#@*]prpers(?![\p{L}\p{N}_])([ \t]?)/gu;
const RE_MARCA = /(^|[^\p{L}\p{M}\p{N}&_/#@*])([#@*]+)(?=\p{L})/gu;
const RE_SIGNE_DE_L_ORIGINAL = /(^|[^\p{L}\p{M}\p{N}&_/#@*])([#@*]+)(?=\p{L})/gu;
function netejaTros(tros, usats) {
  return tros
    .replace(RE_PRPERS, (tot, abans, despres, posicio, sencer) => {
      const seguent = sencer[posicio + tot.length] ?? '';
      // Entre dues paraules (o davant d'una etiqueta) queda un espai; davant d'un signe, cap.
      return abans && despres && !/\p{P}/u.test(seguent) ? ' ' : '';
    })
    .replace(RE_MARCA, (tot, abans, marques) => ([...marques].some((signe) => usats.has(signe)) ? tot : abans));
}

/* v1.2.28 · Codex CX-3 (P1 ReDoS) · Cada caràcter es mira una sola vegada. Un `split(/(<[^>]*>)/)` reprovava
   la resta del text a cada `<` sense tancar (32 KB de `<` tardaven 1,6 s); ací, el mateix tall amb indexOf:
   una etiqueta és del `<` al primer `>` que el seguix, i un `<` sense `>` darrere és text. */
function netejaHtml(text, usats) {
  const trossos = [];
  let inici = 0;
  while (inici < text.length) {
    const obri = text.indexOf('<', inici);
    const tanca = obri < 0 ? -1 : text.indexOf('>', obri + 1);
    if (tanca < 0) { trossos.push(netejaTros(text.slice(inici), usats)); break; }
    trossos.push(netejaTros(text.slice(inici, obri), usats), text.slice(obri, tanca + 1));
    inici = tanca + 1;
  }
  return trossos.join('');
}

/**
 * netejaMarquesApertium(traduit, original, format) → la traducció sense les
 * marques internes d'Apertium. Amb `format` 'html' només es toca el text de
 * fora de les etiquetes; amb 'text' (o res), tot el text.
 */
export function netejaMarquesApertium(traduit, original = '', format = 'text') {
  const text = String(traduit);
  if (!/[#@*]/.test(text)) return text;
  const usats = new Set([...String(original).matchAll(RE_SIGNE_DE_L_ORIGINAL)].flatMap((coincidencia) => [...coincidencia[2]]));
  if (format !== 'html') return netejaTros(text, usats);
  return netejaHtml(text, usats);
}
