/** v1.2.28 · C1 (MOD-UGC-02) · Contracte pur de la Safata de moderació (només lectura).
 * Les denúncies que no són LSSI: missatges, persones, entitats i peces no públiques. Mai qui denuncia ni la IP.
 * L'autoritat (superadmin amb AAL2) la decidix només el servidor (20261128030000).
 */
export const ESTATS_DENUNCIA_MODERACIO = Object.freeze(['pendent', 'revisada', 'retirada', 'desestimada']);
export const TIPUS_DENUNCIA_MODERACIO = Object.freeze(['missatge', 'persona', 'entitat', 'publicacio', 'producte', 'esdeveniment']);
const MOTIUS = Object.freeze(['ofensiu', 'spam_frau', 'desinformacio', 'altre']);
const CAMPS = Object.freeze(['id', 'tenantId', 'objecteTipus', 'objecteId', 'autorTipus', 'autorId', 'filId', 'motiu', 'detall', 'estat', 'creatAl', 'revisadaAl']);
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const ID_OBJECTE = /^[A-Za-z0-9._:~-]{1,200}$/;
const CONTROL = /[\u0000-\u0008\u000b\u000c\u000e-\u001f\u007f]/gu;
const invalid = () => Object.assign(new TypeError('Fila de la Safata de moderació invàlida.'), { code: 'MODERACIO_DENUNCIES_INVALIDA' });

/** El filtre de la Safata, validat abans de cap transport. */
export function filtreDenunciesModeracio({ estat = 'pendent', limit = 50 } = {}) {
  if (!ESTATS_DENUNCIA_MODERACIO.includes(estat) || !Number.isSafeInteger(limit) || limit < 1 || limit > 100) {
    throw new TypeError('Filtre de la Safata de moderació invàlid.');
  }
  return Object.freeze({ estat, limit });
}

const uuid = (v, nul = false) => (nul && v == null ? null : (typeof v === 'string' && UUID.test(v) ? v.toLowerCase() : (() => { throw invalid(); })()));
const idObjecte = (v, nul = false) => (nul && v == null ? null : (typeof v === 'string' && ID_OBJECTE.test(v) ? v : (() => { throw invalid(); })()));
const data = (v, nul = false) => (nul && v == null ? null : (typeof v === 'string' && v.length <= 64 && Number.isFinite(Date.parse(v)) ? v : (() => { throw invalid(); })()));

/** Una fila del servidor, coaccionada camp a camp: cap camp de més, cap tipus inesperat. El detall només es mostra. */
export function filaDenunciaModeracio(valor) {
  if (!valor || typeof valor !== 'object' || Array.isArray(valor)) throw invalid();
  const prototype = Object.getPrototypeOf(valor);
  const descriptors = Object.getOwnPropertyDescriptors(valor);
  if ((prototype !== Object.prototype && prototype !== null)
      || Reflect.ownKeys(descriptors).some((key) => typeof key !== 'string' || !CAMPS.includes(key)
        || !Object.hasOwn(descriptors[key], 'value'))
      || CAMPS.some((key) => !Object.hasOwn(descriptors, key))) throw invalid();
  if (!TIPUS_DENUNCIA_MODERACIO.includes(valor.objecteTipus) || !MOTIUS.includes(valor.motiu) || !ESTATS_DENUNCIA_MODERACIO.includes(valor.estat)) throw invalid();
  if (valor.autorTipus != null && !['persona', 'entitat'].includes(valor.autorTipus)) throw invalid();
  const detall = typeof valor.detall === 'string' ? valor.detall.replace(CONTROL, '').trim().slice(0, 2000) : '';
  return Object.freeze({
    id: uuid(valor.id), tenantId: uuid(valor.tenantId, true), objecteTipus: valor.objecteTipus, objecteId: idObjecte(valor.objecteId),
    autorTipus: valor.autorTipus ?? null, autorId: idObjecte(valor.autorId, true), filId: uuid(valor.filId, true),
    motiu: valor.motiu, detall, estat: valor.estat, creatAl: data(valor.creatAl), revisadaAl: data(valor.revisadaAl, true)
  });
}
