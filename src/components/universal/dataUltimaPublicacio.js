/**
 * dataUltimaPublicacio.js — IDEA-380 / IDEA-386 (Onada Nocturna v1.2.27 · G27-3/G27-4)
 *
 * Llei Fractal de Dates i Hores:
 * Qualsevol UniversalPage generada per categoria, etiqueta, comarca, poble o
 * catàleg calcula automàticament la data i l'hora de l'última publicació (Card)
 * continguda i la passa a la Barra Taronja (`date`, `time`, `dateTime`).
 *
 * Pur, determinista, sense React ni DOM i sense inventar mai dates ni hores:
 * només opera sobre fonts reals amb el lector únic d'`editorial.js`.
 */
import { dataDElement, dataDeDocument, dataHoraDeBarra } from './editorial.js';

const BUIDA = Object.freeze({ time: '', date: '', dateTime: '' });

function instantDeDataBarra(barra) {
  if (!barra || (!barra.dateTime && !barra.date)) return null;
  const doc = dataDeDocument({ publicat: barra.dateTime || barra.date });
  return doc ? { instant: doc.instant, ambHora: doc.ambHora } : null;
}

/* K5 (Gauntlet cl27_3) · Un acte de l'agenda porta a `date`/`time` el dia de la
   CELEBRACIÓ, no el de la publicació: un concert de març de 2027 no s'ha
   publicat en 2027. Com la boina de publicació (editorial.js · fontsDElement)
   i l'instant editorial R51, un acte compta per publish_date i, sense, per
   created_at. La mateixa marca d'acte que l'agenda (esActeDelCalendari) i el
   detall (elementDeSeccio.js). */
const esActe = (item) => item.type === 'event' || item.type === 'calendari'
  || item.ambit === 'calendari' || Boolean(item.calendar_badge);

/**
 * Resol l'instant real d'una Card o element de llista (`mur`, `events`,
 * `mercat`, `pobles`, `cataleg` o pàgina de sistema).
 * Torna `{ instant: Date, ambHora: boolean }` o `null` si no té data real.
 */
export function instantRealDElement(item) {
  if (!item || typeof item !== 'object') return null;

  const deBarra = esActe(item)
    ? dataHoraDeBarra({ publicat: item.publish_date, creat: item.created_at })
    : dataDElement(item);
  const deModificacio = dataDeDocument({
    modificat: [
      item.updated_at,
      item.updatedAt,
      item.modificat,
      item.modified_at,
      item.lastModified
    ]
  });

  const candidatBase = instantDeDataBarra(deBarra);
  if (deModificacio && (!candidatBase || deModificacio.instant.getTime() > candidatBase.instant.getTime())) {
    return { instant: deModificacio.instant, ambHora: deModificacio.ambHora };
  }
  if (candidatBase) return candidatBase;

  const deDocument = dataDeDocument({
    publicat: [item.publish_date, item.publishDate, item.published_at, item.publishedAt, ...(esActe(item) ? [] : [item.date])],
    creat: [item.created_at, item.createdAt, item.creat]
  });
  return deDocument ? { instant: deDocument.instant, ambHora: deDocument.ambHora } : null;
}

/**
 * Calcula `{ time, date, dateTime }` de l'última publicació (Card) continguda
 * en una col·lecció d'elements per a la Barra Taronja d'una UniversalPage.
 *
 * Si es passa `reserva` (per exemple `{ creat, modificat }` de la pròpia pàgina),
 * només guanya si és més recent que totes les Cards o si cap Card porta data real.
 * Si no hi ha cap data real, torna `{ time: '', date: '', dateTime: '' }`.
 */
export function dataUltimaPublicacio(items, { reserva = null } = {}) {
  let millor = null;

  if (Array.isArray(items)) {
    for (let i = 0; i < items.length; i += 1) {
      const actual = instantRealDElement(items[i]);
      if (!actual) continue;
      if (!millor || actual.instant.getTime() > millor.instant.getTime()) {
        millor = actual;
      }
    }
  }

  if (reserva) {
    const res = typeof reserva === 'string' || reserva instanceof Date
      ? dataDeDocument({ modificat: reserva })
      : dataDeDocument(reserva);
    if (res && (!millor || res.instant.getTime() > millor.instant.getTime())) {
      millor = { instant: res.instant, ambHora: res.ambHora };
    }
  }

  if (!millor) return BUIDA;
  return dataHoraDeBarra({
    publicat: millor.ambHora
      ? millor.instant
      : `${millor.instant.getFullYear()}-${String(millor.instant.getMonth() + 1).padStart(2, '0')}-${String(millor.instant.getDate()).padStart(2, '0')}`
  });
}
