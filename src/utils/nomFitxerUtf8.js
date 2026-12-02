/** Límit POSIX de 255 octets UTF-8 per als noms persistits/servits: components de nom que realment
    s'emmagatzemen en disc/Storage o se servixen/descarreguen, inclòs Content-Disposition.
    Este ajudant valida els components de ruta de Wiki i CAS. El File.name d'entrada d'un PDF del Xat
    no es bloqueja si només viatja el cos cru, la reserva genera la ruta segura i el nom original
    no es transmet ni s'emmagatzema. El caller ha de garantir que qualsevol nom derivat persistit/servit
    complisca <=255 octets UTF-8, normalitzant/truncant quan calga. Este ajudant no retalla ni normalitza noms. */
export function nomFitxerUtf8Valid(nom) {
  return typeof nom === 'string' && nom.length > 0 && !/[/\\\u0000-\u001f\u007f]/u.test(nom)
    && !/[\uD800-\uDFFF]/u.test(nom)
    && new TextEncoder().encode(nom).byteLength <= 255;
}
export function rutaFitxerUtf8Valida(ruta) {
  return typeof ruta === 'string' && ruta.split('/').every(nomFitxerUtf8Valid);
}
