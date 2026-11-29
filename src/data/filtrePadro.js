/**
 * filtrePadro.js — IDEA-423 + IDEA-455 (v1.2.29).
 *
 * Filtre defensiu pur per al padró i llistats de perfils al client:
 *   · Exclou qualsevol entrada sense nom real o amb el comodí 'Veí/na' (i variants).
 *   · Exclou entitats municipals no verificades com 'Ajuntament de la Torre' /
 *     'Ajuntament de la Torre de les Maçanes' / 'Ajuntament de La Torre'.
 */

const RE_COMODI_SENSE_NOM = /^(?:ve[ií]\/[iï]?na|ve[ií]|ve[iï]na|usuari(?:\s+\d+)?|usuario(?:\s+\d+)?|forastera?(?:\s+\d+)?|an[oò]nima?)$/iu;
const RE_AJUNTAMENT_TORRE_NO_VERIFICAT = /^ajuntament\s+de\s+la\s+torre(?:\s+de\s+les\s+ma[cç]anes)?$/iu;

function normalitzaNom(valor) {
  if (typeof valor !== 'string') return '';
  return valor.replace(/\s+/gu, ' ').trim();
}

export function esNomDeReservaONoVerificat(valor, { verificat = false } = {}) {
  const net = normalitzaNom(valor);
  if (!net) return true;
  if (RE_COMODI_SENSE_NOM.test(net)) return true;
  if (!verificat && RE_AJUNTAMENT_TORRE_NO_VERIFICAT.test(net)) return true;
  return false;
}

export function esMembreValidDelPadro(membre) {
  if (!membre || typeof membre !== 'object') return false;
  const id = membre.usuari_id ?? membre.id ?? null;
  if (id == null || String(id).trim() === '') return false;
  const nom = normalitzaNom(membre.nom ?? membre.full_name ?? membre.name ?? '');
  if (esNomDeReservaONoVerificat(nom, { verificat: membre.verificat === true })) return false;
  return true;
}

export function filtraMembresDelPadro(llista) {
  if (!Array.isArray(llista)) return [];
  return llista.filter(esMembreValidDelPadro);
}
