/**
 * esborranyCitantFontHtml.js — v1.2.29 · Sprint 5 de Gemini (Lector RSS, IDEA-455), costura de Claude.
 *
 * El cos HTML de l'esborrany personal que cita una lectura guardada (construeixEsborranyCitantFont,
 * PanellLectorConnexioRss.jsx): la cita dins d'un <blockquote> i, darrere, un paràgraf buit perquè la persona hi
 * escriga fora de la cita. És contingut per a l'editor, no un node pintat pel component: viu en un mòdul .js
 * (qualitat.fantasmes.test.js només vigila els nodes buits dels .jsx). Les peces arriben ja escapades.
 */
export function htmlEsborranyCitantFont({ intro, referenciaHtml, blocAutor = '' }) {
  return `<blockquote><p>${intro} ${referenciaHtml}${blocAutor}.</p></blockquote><p></p>`;
}
