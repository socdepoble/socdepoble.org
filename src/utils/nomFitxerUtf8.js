/** Límit de component POSIX (255 octets UTF-8) per als noms que sí que són components d'una ruta real: esborranys
    documentals (tooling/documental/draft-write.mjs) i kits CAS (tooling/gates/kit-carril.mjs). El Xat no l'aplica: el nom
    original de l'adjunt no viatja (Gauntlet v1.2.30 S8-NOM-FITXER-DOCUMENT). No retalla ni normalitza noms. */
export function nomFitxerUtf8Valid(nom) {
  return typeof nom === 'string' && nom.length > 0 && !/[/\\\u0000-\u001f\u007f]/u.test(nom)
    && !/[\uD800-\uDFFF]/u.test(nom)
    && new TextEncoder().encode(nom).byteLength <= 255;
}
export function rutaFitxerUtf8Valida(ruta) {
  return typeof ruta === 'string' && ruta.split('/').every(nomFitxerUtf8Valid);
}
