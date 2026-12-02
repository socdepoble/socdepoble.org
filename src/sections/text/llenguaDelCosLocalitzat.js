/** Llengua del cos que localitzaPagina retorna realment: una traducció parcial
 * d'una pàgina pública conserva el cos original; sense traducció conserva la pàgina.
 * Helper pur compartit amb les cards: cap dossier de contingut entra al seu graf.
 */
export function llenguaDelCosLocalitzat(page, idioma = 'ca', publica = false) {
  const traduida = page?.translations?.[idioma];
  if (!traduida) return page?.contentLanguage || 'ca';
  return publica && !Object.hasOwn(traduida, 'html') ? (page?.contentLanguage || 'ca') : idioma;
}
