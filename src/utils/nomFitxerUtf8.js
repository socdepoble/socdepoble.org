/** Límit de component POSIX en bytes, compartit per pujades, Wiki i OTA. No retalla ni normalitza noms. */
export function nomFitxerUtf8Valid(nom) {
  return typeof nom === 'string' && nom.length > 0 && !/[/\\\u0000-\u001f\u007f]/u.test(nom)
    && !/[\uD800-\uDFFF]/u.test(nom)
    && new TextEncoder().encode(nom).byteLength <= 255;
}
export function rutaFitxerUtf8Valida(ruta) {
  return typeof ruta === 'string' && ruta.split('/').every(nomFitxerUtf8Valid);
}
