/** R32.14 · Catàleg de comportaments runtime observats (no una llista blanca).
 * Cada regla exigeix obligacions de codi actiu i l'empremta íntegra revisada.
 * La ruta només és procedència: ni ruta, nom de variable ni número de línia
 * per si sols acrediten cap cobertura. Un canvi de bytes revoca la revisió.
 *
 * No resol URL dinàmiques. La porta conserva TOTS els desconeguts i el seu
 * veredicte; estos comptadors separen «signatura catalogada» de «destí provat».
 * El cost és O(bytes): un SHA per font i un màxim fix de 41 regles (v1.2.29 · CX-1b)/12 patrons,
 * tots indexOf literals. Sense regex, eval, xarxa, parser ni escriptures.
 */
import { createHash } from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
const dades = JSON.parse(fs.readFileSync(new URL('./tellado-cataleg-r32_14.json', import.meta.url), 'utf8'));

export const CATALEG_TELLADO_R3214 = Object.freeze(dades.signatures.map(s => Object.freeze({ ...s, requisits: Object.freeze(s.requisits) })));
const perHash = new Map();
for (const s of CATALEG_TELLADO_R3214) {
  if (!perHash.has(s.sha256)) perHash.set(s.sha256, []);
  perHash.get(s.sha256).push(s);
}
const clau = d => `${d.tipus}|${d.regla}|${d.linia}`;

/** Patrons d'obligacions visibles en text sense comentaris; no un CFG.
 * L'empremta és obligatòria perquè una guarda traslladada darrere del sink
 * satisfaria presència lèxica però canviaria la semàntica del programa.
 */
export function compleixObligacionsTellado(textNet, signatura) {
  return typeof textNet === 'string' && textNet.includes(signatura.embornal)
    && signatura.requisits.every(literal => textNet.includes(literal));
}
export function preparaRevisioTellado(textCru, textNet) {
  const hash = createHash('sha256').update(textCru).digest('hex');
  const regles = new Map();
  for (const s of perHash.get(hash) || []) {
    if (compleixObligacionsTellado(textNet, s)) regles.set(clau(s), s);
  }
  return regles;
}
export function catalogaTellado(desconegut, revisio) {
  const s = revisio.get(clau(desconegut));
  return s ? { id: s.id, categoria: s.categoria, fitxer: desconegut.fitxer, linia: desconegut.linia,
    tipus: desconegut.tipus, regla: desconegut.regla, obligacions: s.requisits.length + 1,
    estat: 'catalogada-amb-limit', certificaDesti: false, limit: s.limit } : null;
}
export function resumCatalegTellado(revisions, totalDesconeguts, desconegutsTruncats = false) {
  return { esquema: dades.esquema, signatures: CATALEG_TELLADO_R3214.length,
    observades: totalDesconeguts, cobertes: revisions.length,
    pendents: totalDesconeguts - revisions.length,
    destinacionsEnTempsExecucio: totalDesconeguts,
    desconegutsTruncats, certificaZeroExfiltracio: false,
    significat: 'Coberta significa comportament revisat amb empremta i obligacions; no resol ni autoritza la destinació runtime. totalDesconeguts i veredicte originals es conserven.',
    revisions };
}

/** CX-1b: inventari previst, separat de les observacions de xarxa. Un nom
 * conegut no acredita bytes ni migració de cap consumidor. */
export const MAPES_COMARCALS_TELLADO = Object.freeze(dades.mapesComarcalsPrevistos.map(s => Object.freeze({ ...s })));
export const PREFIX_MAPES_COMARCALS_TELLADO = '/assets/uploads/patrimoni/comarques/';
export const esRutaMapaComarcalTellado = valor => MAPES_COMARCALS_TELLADO.some(s => s.ruta === valor);
const MAX_BYTES_MAPA = 2 * 1024 * 1024;

/** Cinc fitxers com a màxim; cap xarxa ni seguiment d’enllaços simbòlics.
 * Absència és pendent; presència sense SHA aprovat o bytes diferents falla.
 * El segon argument permet fixtures amb empremtes sintètiques, no és CLI. */
export function inspeccionaMapesComarcalsTellado(arrel, mapes = MAPES_COMARCALS_TELLADO) {
  const recursos = [], errors = [];
  for (const mapa of mapes) {
    const recurs = { ruta: mapa.ruta, estat: 'previst-sense-recurs-acreditat', certificaDesti: false };
    recursos.push(recurs);
    let fd;
    try {
      const parts = mapa.ruta.slice(1).split('/');
      let abs = path.join(arrel, 'public');
      const publicStat = fs.lstatSync(abs);
      if (publicStat.isSymbolicLink() || !publicStat.isDirectory()) throw new Error('public-no-es-directori-real');
      // lstat de cada component evita travessar un directori enllaçat.
      for (const part of parts) {
        abs = path.join(abs, part);
        const st = fs.lstatSync(abs);
        if (st.isSymbolicLink()) throw new Error('enllac-simbolic-no-permes');
        if (part !== parts.at(-1) && !st.isDirectory()) throw new Error('directori-no-valid');
      }
      fd = fs.openSync(abs, fs.constants.O_RDONLY | fs.constants.O_NOFOLLOW | fs.constants.O_NONBLOCK);
      const st = fs.fstatSync(fd);
      if (!st.isFile() || st.size <= 0 || st.size > MAX_BYTES_MAPA) throw new Error('mida-o-tipus-no-valid');
      if (!/^[a-f0-9]{64}$/.test(mapa.sha256 || '')) throw new Error('sha256-no-acreditat');
      const bytes = Buffer.alloc(MAX_BYTES_MAPA + 1);
      let total = 0;
      while (total < bytes.length) {
        const n = fs.readSync(fd, bytes, total, bytes.length - total, null);
        if (!n) break;
        total += n;
      }
      if (total !== st.size || total > MAX_BYTES_MAPA) throw new Error('recurs-canviat-o-massa-gran');
      recurs.sha256 = createHash('sha256').update(bytes.subarray(0, total)).digest('hex');
      if (recurs.sha256 !== mapa.sha256) throw new Error('sha256-diferent');
      recurs.estat = 'bytes-acreditats';
    } catch (err) {
      if (err.code !== 'ENOENT' || /^[a-f0-9]{64}$/.test(mapa.sha256 || '')) {
        recurs.estat = 'infraccio';
        errors.push({ ruta: mapa.ruta, motiu: err.message });
      }
    } finally {
      if (fd !== undefined) fs.closeSync(fd);
    }
  }
  const acreditats = recursos.filter(r => r.estat === 'bytes-acreditats').length;
  return { previstos: recursos.length, acreditats, pendents: recursos.length - acreditats,
    certificaMigracioConsumidors: false, recursos, errors };
}
