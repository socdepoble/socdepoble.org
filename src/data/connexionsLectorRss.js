/** IDEA-455 · Referències de lectura personals. No crea notes ni publica res.
 * La persistència i el transport són injectats pel consumidor; este full no
 * importa React, DOM, Supabase, IndexedDB ni cap estat de sessió global.
 * lligOriginal(origen, {signal}) torna {estat:'viu', origen, instantania},
 * {estat:'retirat'|'absent'|'prohibit'} o {estat:'no-disponible'}.
 * Només un estat de transport no disponible permet tornar a la còpia local.
 */
export const LIMITS_CONNEXIONS_LECTOR_RSS = Object.freeze({
  connexions: 128, bytesCau: 1048576, bytesInstantania: 16384,
  text: 12000, titol: 256, classificacions: 32, etiqueta: 96, timeoutMs: 5000
});
export const CONTRACTE_CONNEXIONS_LECTOR_RSS = Object.freeze({
  versio: 1, tipus: 'lector-rss', editable: false, persistencia: 'injectada',
  lectura: 'lligOriginal(origen, {signal})',
  estatsRemots: Object.freeze(['viu', 'retirat', 'absent', 'prohibit', 'no-disponible']),
  autoria: 'origen immutable; cap signatura pròpia implícita',
  privacitat: 'cau separat per propietariId; baixa explícita invalida la instantània'
});
const LIMITS = LIMITS_CONNEXIONS_LECTOR_RSS;
const encoder = new TextEncoder();
const bytes = value => encoder.encode(JSON.stringify(value)).byteLength;
const error = (codi, missatge) => Object.assign(new TypeError(missatge), { codi });
function fila(value) {
  if (!value || typeof value !== 'object' || Array.isArray(value)
      || ![Object.prototype, null].includes(Object.getPrototypeOf(value)))
    throw error('LECTOR_ESQUEMA', 'Cal un objecte de dades pla.');
  return value;
}
function camp(value, key) {
  const descriptor = Object.getOwnPropertyDescriptor(fila(value), key);
  if (!descriptor) return undefined;
  if (!Object.hasOwn(descriptor, 'value')) throw error('LECTOR_ESQUEMA', 'Els accessors no són dades.');
  return descriptor.value;
}
function text(value, max, obligatori = false) {
  if (value === undefined && !obligatori) return '';
  if (typeof value !== 'string' || value.length > max || value.includes('\0'))
    throw error('LECTOR_ESQUEMA', 'Text invàlid o massa llarg.');
  const result = value.normalize('NFC').trim();
  if (obligatori && !result) throw error('LECTOR_ESQUEMA', 'Falta un identificador o text obligatori.');
  return result;
}
function boolea(value, defecte = true) {
  if (value === undefined) return defecte;
  if (typeof value !== 'boolean') throw error('LECTOR_ESQUEMA', 'Indicador de drets invàlid.');
  return value;
}
function ruta(value) {
  const result = text(value, 2048, true);
  if (/[\u0000-\u0020\u007f-\u009f\\]/u.test(result)) throw error('LECTOR_RUTA', 'Ruta insegura.');
  let parsed;
  try { parsed = new URL(result, 'https://lector.invalid'); }
  catch { throw error('LECTOR_RUTA', 'Ruta invàlida.'); }
  if (!(result.startsWith('/') && !result.startsWith('//')) && !result.startsWith('https://'))
    throw error('LECTOR_RUTA', 'Només rutes internes o HTTPS.');
  if (parsed.username || parsed.password) throw error('LECTOR_RUTA', 'La ruta no pot portar credencials.');
  // No acceptar navegació relativa ni variants codificades de slash/backslash.
  for (const segment of result.split(/[/?#]/u)) {
    let decoded;
    try { decoded = decodeURIComponent(segment); }
    catch { throw error('LECTOR_RUTA', 'Codificació invàlida.'); }
    if (decoded === '.' || decoded === '..' || decoded.includes('\\')
        || decoded.includes('/') || /[\u0000-\u001f\u007f-\u009f]/u.test(decoded))
      throw error('LECTOR_RUTA', 'Segment insegur.');
  }
  return result;
}
function origenNet(value) {
  return Object.freeze({
    item_id: text(camp(value, 'item_id'), 256, true),
    sectionId: text(camp(value, 'sectionId'), 96, true),
    ruta: ruta(camp(value, 'ruta')),
    autorId: text(camp(value, 'autorId'), 256, true),
    autorNom: text(camp(value, 'autorNom'), 256, true),
    autorTipus: text(camp(value, 'autorTipus'), 32),
    copyright: text(camp(value, 'copyright'), 512),
    llicencia: text(camp(value, 'llicencia'), 128),
    teDretsReservats: boolea(camp(value, 'teDretsReservats'))
  });
}
function elementsDeDades(value) {
  return Array.from({ length: value.length }, (_, index) => {
    const descriptor = Object.getOwnPropertyDescriptor(value, String(index));
    if (!descriptor || !Object.hasOwn(descriptor, 'value')) throw error('LECTOR_ESQUEMA', 'Llista amb forats o accessors.');
    return descriptor.value;
  });
}
function llista(value) {
  if (value === undefined) return Object.freeze([]);
  if (!Array.isArray(value) || value.length > LIMITS.classificacions)
    throw error('LECTOR_LIMIT', 'Massa classificacions.');
  return Object.freeze([...new Set(elementsDeDades(value).map(v => text(v, LIMITS.etiqueta, true)))]);
}
function classificacioNeta(value = {}) {
  return Object.freeze({ carpetes: llista(camp(value, 'carpetes')),
    categories: llista(camp(value, 'categories')), etiquetes: llista(camp(value, 'etiquetes')) });
}
function instantaniaNeta(value) {
  if (value === null || value === undefined) return null;
  const result = Object.freeze({
    titol: text(camp(value, 'titol'), LIMITS.titol, true),
    contingutText: text(camp(value, 'contingutText'), LIMITS.text),
    actualitzatEl: text(camp(value, 'actualitzatEl'), 64),
    revisio: text(camp(value, 'revisio'), 128),
    teDretsReservats: boolea(camp(value, 'teDretsReservats'))
  });
  if (bytes(result) > LIMITS.bytesInstantania) throw error('LECTOR_LIMIT', 'Instantània massa gran en UTF-8.');
  return result;
}
function mateixaIdentitat(a, b) {
  return ['item_id', 'sectionId', 'ruta', 'autorId'].every(key => a[key] === b[key]);
}
function mateixOrigen(a, b) {
  return Object.keys(a).every(key => a[key] === b[key]);
}
/** Es pot serialitzar i rehidratar; les propietats desconegudes es descarten.
 * Drets absents són reservats. La instantània és text, no HTML executable. */
export function creaConnexioLectorRss(value) {
  if ((camp(value, 'versio') !== undefined && camp(value, 'versio') !== 1)
      || (camp(value, 'tipus') !== undefined && camp(value, 'tipus') !== 'lector-rss')
      || (camp(value, 'editable') !== undefined && camp(value, 'editable') !== false))
    throw error('LECTOR_ESQUEMA', 'Contracte de connexió incompatible.');
  const estat = camp(value, 'estat') ?? 'activa';
  if (!['activa', 'retirada'].includes(estat)) throw error('LECTOR_ESQUEMA', 'Estat desconegut.');
  const snapshot = estat === 'retirada' ? null : instantaniaNeta(camp(value, 'instantania'));
  const result = {
    versio: 1, tipus: 'lector-rss', editable: false,
    id: text(camp(value, 'id'), 256, true),
    propietariId: text(camp(value, 'propietariId'), 256, true),
    origen: origenNet(camp(value, 'origen')),
    dretsVigentsReservats: boolea(camp(value, 'dretsVigentsReservats'), false) || snapshot?.teDretsReservats === true,
    classificacio: classificacioNeta(camp(value, 'classificacio')),
    instantania: snapshot,
    estat
  };
  return Object.freeze(result);
}
/** Classificar canvia només metadades personals, mai l'original. */
export function classificaConnexioLectorRss(connexio, classificacio) {
  const current = creaConnexioLectorRss(connexio);
  return Object.freeze({ ...current, classificacio: classificacioNeta(classificacio) });
}
export function creaCauConnexionsLectorRss(propietariId) {
  return Object.freeze({ versio: 1, propietariId: text(propietariId, 256, true), connexions: Object.freeze([]) });
}
function cauNet(value) {
  if (camp(value, 'versio') !== undefined && camp(value, 'versio') !== 1)
    throw error('LECTOR_ESQUEMA', 'Versió de cau desconeguda.');
  const owner = text(camp(value, 'propietariId'), 256, true);
  const source = camp(value, 'connexions');
  if (!Array.isArray(source) || source.length > LIMITS.connexions)
    throw error('LECTOR_LIMIT', 'Cau massa gran o invàlid.');
  const entries = elementsDeDades(source).map(creaConnexioLectorRss);
  if (bytes({ versio: 1, propietariId: owner, connexions: entries }) > LIMITS.bytesCau)
    throw error('LECTOR_LIMIT', 'Cau massa gran en UTF-8.');
  const ids = new Set();
  for (const entry of entries) {
    if (entry.propietariId !== owner || ids.has(entry.id)) throw error('LECTOR_PROPIETARI', 'Cau barrejat o duplicat.');
    ids.add(entry.id);
  }
  return { owner, entries };
}
/** FIFO determinista de referències; actualitzar-ne una la posa al final.
 * Un mateix id no es pot reassignar a una autoria/origen diferent.
 * Les baixes només protegixen mentre es retenen al cau acotat. La capa
 * persistent ha d'invalidar altres còpies per propietari + secció + item
 * i fer CAS dins la mateixa transacció; este motor no és una base de dades. */
export function desaConnexioLectorRss(cau, connexio) {
  const { owner, entries } = cauNet(cau);
  const current = creaConnexioLectorRss(connexio);
  if (current.propietariId !== owner) throw error('LECTOR_PROPIETARI', 'El cau pertany a una altra identitat.');
  const anterior = entries.find(entry => entry.id === current.id);
  if (anterior && !mateixOrigen(anterior.origen, current.origen))
    throw error('LECTOR_ORIGEN', 'No es pot reassignar una connexió.');
  if (anterior?.estat === 'retirada' && current.estat !== 'retirada')
    throw error('LECTOR_RETIRADA', 'La baixa no es pot ressuscitar amb una còpia antiga.');
  const mateixaFont = entry => entry.origen.sectionId === current.origen.sectionId
    && entry.origen.item_id === current.origen.item_id;
  const homonima = entries.find(mateixaFont);
  if (homonima && !mateixOrigen(homonima.origen, current.origen))
    throw error('LECTOR_ORIGEN', 'La font guardada té una altra atribució.');
  if (homonima?.estat === 'retirada' && current.estat !== 'retirada')
    throw error('LECTOR_RETIRADA', 'La baixa no es pot eludir canviant l’id.');
  if ((anterior?.dretsVigentsReservats || homonima?.dretsVigentsReservats) && !current.dretsVigentsReservats)
    throw error('LECTOR_DRETS_RESERVATS', 'No es pot llevar una restricció amb una còpia antiga.');
  const next = entries.filter(entry => entry.id !== current.id && !mateixaFont(entry));
  next.push(current);
  let result = { versio: 1, propietariId: owner, connexions: next };
  while (next.length > LIMITS.connexions || bytes(result) > LIMITS.bytesCau) next.shift();
  result = Object.freeze({ versio: 1, propietariId: owner, connexions: Object.freeze(next) });
  return result;
}
function ambInstantania(current, instantania, estat = current.estat) {
  return Object.freeze({ ...current, instantania, estat,
    dretsVigentsReservats: current.dretsVigentsReservats || instantania?.teDretsReservats === true });
}
function deCau(current, motiu) {
  return Object.freeze({ estat: current.estat === 'retirada' ? 'retirat' : current.instantania ? 'cau' : 'sense-cau',
    motiu, connexio: current, lectura: current.instantania });
}
/** Resol una versió viva sense substituir l'autoria guardada. Un canvi de
 * sessió/identitat ha de cancel·lar signal: l'avortament es propaga i mai
 * retorna dades de la identitat anterior com una lectura reeixida. */
export async function resolConnexioLectorRss(connexio, config = {}) {
  const current = creaConnexioLectorRss(connexio);
  const lligOriginal = camp(config, 'lligOriginal');
  const signal = camp(config, 'signal');
  const timeoutMs = camp(config, 'timeoutMs') ?? LIMITS.timeoutMs;
  if (signal && (typeof signal.addEventListener !== 'function' || typeof signal.removeEventListener !== 'function'))
    throw error('LECTOR_ESQUEMA', 'AbortSignal invàlid.');
  if (signal?.aborted) throw signal.reason ?? new DOMException('Operació cancel·lada.', 'AbortError');
  if (current.estat === 'retirada') return deCau(current, 'baixa-coneguda');
  if (lligOriginal === undefined) return deCau(current, 'sense-transport');
  if (typeof lligOriginal !== 'function' || !Number.isInteger(timeoutMs) || timeoutMs < 1 || timeoutMs > 30000)
    throw error('LECTOR_ESQUEMA', 'Transport o termini invàlid.');
  const control = new AbortController();
  let timer, externalAbort, timedOut = false;
  const interrupcio = new Promise((resolve, reject) => {
    externalAbort = () => { control.abort(signal.reason); reject(signal.reason ?? new DOMException('Operació cancel·lada.', 'AbortError')); };
    signal?.addEventListener('abort', externalAbort, { once: true });
    timer = setTimeout(() => { timedOut = true; control.abort(); resolve(null); }, timeoutMs);
  });
  try {
    const remote = await Promise.race([
      Promise.resolve().then(() => lligOriginal(current.origen, { signal: control.signal })), interrupcio
    ]);
    if (signal?.aborted) throw signal.reason ?? new DOMException('Operació cancel·lada.', 'AbortError');
    if (timedOut) return deCau(current, 'temps-esgotat');
    const estat = camp(remote, 'estat');
    if (['retirat', 'absent', 'prohibit'].includes(estat)) {
      const retired = ambInstantania(current, null, 'retirada');
      return Object.freeze({ estat: 'retirat', motiu: estat, connexio: retired, lectura: null });
    }
    if (estat === 'no-disponible') return deCau(current, 'transport-no-disponible');
    if (estat !== 'viu') throw error('LECTOR_ESQUEMA', 'Resposta remota desconeguda.');
    const origin = origenNet(camp(remote, 'origen'));
    if (!mateixOrigen(current.origen, origin)) {
      // El segell original és immutable, però uns drets vigents més
      // restrictius de la mateixa font no poden reactivar una còpia lliure.
      if (mateixaIdentitat(current.origen, origin)
          && (origin.teDretsReservats || origin.llicencia !== current.origen.llicencia)) {
        const restricted = Object.freeze({ ...current, dretsVigentsReservats: true });
        let snapshot;
        try { snapshot = instantaniaNeta(camp(remote, 'instantania')); }
        catch { return deCau(restricted, 'drets-mes-restrictius'); }
        if (!snapshot) return deCau(restricted, 'drets-mes-restrictius');
        return Object.freeze({ estat: 'viu', motiu: 'drets-mes-restrictius',
          connexio: ambInstantania(restricted, snapshot), lectura: snapshot });
      }
      throw error('LECTOR_ORIGEN', 'La resposta ha canviat l’origen.');
    }
    const snapshot = instantaniaNeta(camp(remote, 'instantania'));
    if (!snapshot) throw error('LECTOR_ESQUEMA', 'Falta la instantània viva.');
    return Object.freeze({ estat: 'viu', motiu: null,
      connexio: ambInstantania(current, snapshot), lectura: snapshot });
  } catch (cause) {
    if (signal?.aborted) throw signal.reason ?? cause;
    // Un payload invàlid no s'acredita com una versió viva.
    return deCau(current, cause?.codi === 'LECTOR_ORIGEN' ? 'origen-incompatible'
      : cause?.codi ? 'resposta-invalida' : 'transport-no-disponible');
  } finally {
    clearTimeout(timer); signal?.removeEventListener('abort', externalAbort);
  }
}
/** Operació explícita separada de guardar/llegir: cap autorId propi s'inventa.
 * El consumidor encara ha d'editar, atribuir i confirmar la seua publicació.
 * Llicència desconeguda o drets reservats bloquegen la derivació. */
export function derivaEsborranyPropi(connexio) {
  const current = creaConnexioLectorRss(connexio);
  const allowed = new Set(['CC0-1.0', 'CC-BY-4.0', 'CC-BY-SA-4.0', 'CC-BY-3.0', 'CC-BY-SA-3.0']);
  if (current.estat === 'retirada' || !current.instantania || current.dretsVigentsReservats || current.origen.teDretsReservats
      || current.instantania.teDretsReservats || !allowed.has(current.origen.llicencia))
    throw error('LECTOR_DRETS_RESERVATS', 'No hi ha permís acreditat per derivar este contingut.');
  return Object.freeze({ tipus: 'esborrany-propi', estat: 'esborrany', publicat: false,
    propietariId: current.propietariId, titol: current.instantania.titol,
    contingutText: current.instantania.contingutText,
    citacions: Object.freeze([current.origen]) });
}
