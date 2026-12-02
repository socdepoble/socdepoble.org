// SPDX-FileCopyrightText: 2026 Sóc de Poble / Associació Cultural El Rentonar
// SPDX-License-Identifier: AGPL-3.0-or-later
import { ENTRADES_MENU_CONTROL, GRUPS_MENU_CONTROL, MODE_SOC_DE_POBLE, modeMenuControlActiu } from './modesMenuControlLectura.js';
export const LIMITS_MODES_MENU = Object.freeze({ modes: 12, nom: 64, bytes: 65536 });
const entries = new Set(ENTRADES_MENU_CONTROL), groups = new Set(GRUPS_MENU_CONTROL);
const legacyEntries = new Set(['xat','mur','mercat','pobles','notes','calendari','multimedia','dispositius','disseny','wikidepoble','projecte','constitucio','ia','roadmap']);
export const errorModesMenu = (code, message) => Object.assign(new TypeError(message), { code });
const invalid = () => { throw errorModesMenu('MODES_MENU_ESQUEMA', 'Mode de menú invàlid.'); };
function record(value, keys) {
  if (!value || typeof value !== 'object' || Array.isArray(value)
      || ![Object.prototype, null].includes(Object.getPrototypeOf(value))) invalid();
  const names = Reflect.ownKeys(value);
  if (names.length !== keys.length || names.some(k => !keys.includes(k))) invalid();
  const data = Object.create(null);
  for (const key of keys) {
    const descriptor = Object.getOwnPropertyDescriptor(value, key);
    if (!descriptor || !Object.hasOwn(descriptor, 'value') || !descriptor.enumerable) invalid();
    data[key] = descriptor.value;
  }
  return data;
}
function list(value, max, map) {
  if (!Array.isArray(value) || value.length > max || Reflect.ownKeys(value).length !== value.length + 1) invalid();
  const result = [];
  for (let i = 0; i < value.length; i++) {
    const d = Object.getOwnPropertyDescriptor(value, String(i));
    if (!d || !Object.hasOwn(d, 'value')) invalid();
    result.push(map(d.value));
  }
  return Object.freeze(result);
}
function identifier(value) {
  if (typeof value !== 'string' || value.length > 48 || !/^[a-z0-9][a-z0-9-]*$/u.test(value)) invalid();
  return value;
}
function name(value) {
  if (typeof value !== 'string' || value.length > 128) invalid();
  const clean = value.normalize('NFC').trim();
  for (let i = 0; i < clean.length; i++) {
    const code = clean.charCodeAt(i);
    if (code >= 0xd800 && code <= 0xdbff) {
      const next = clean.charCodeAt(++i);
      if (!(next >= 0xdc00 && next <= 0xdfff)) invalid();
    } else if (code >= 0xdc00 && code <= 0xdfff) invalid();
  }
  if (!clean || clean.length > LIMITS_MODES_MENU.nom || /[<>\u0000-\u001f\u007f-\u009f\p{Cf}\u2028\u2029]/u.test(clean)) invalid();
  return clean;
}
/** Valida descriptors i partició abans de projectar cap dada rebuda. */
function capturaMode(input, { canonic = false, legacy = false } = {}) {
  const value = record(input, ['id','nom','principals','grups','ocultes']);
  const id = identifier(value.id), nom = name(value.nom), seen = new Set(), seenGroups = new Set();
  if (canonic ? id !== 'soc-de-poble' || nom !== 'Mode Sóc de Poble' : id === 'soc-de-poble') invalid();
  const entry = raw => {
    if (typeof raw !== 'string' || (!entries.has(raw) && !(legacy && legacyEntries.has(raw))) || seen.has(raw)) invalid();
    seen.add(raw); return raw;
  };
  const principals = list(value.principals, 14, entry);
  const grups = list(value.grups, 3, raw => {
    const group = record(raw, ['id','entrades']);
    if (typeof group.id !== 'string' || !groups.has(group.id) || seenGroups.has(group.id)) invalid();
    seenGroups.add(group.id);
    return Object.freeze({ id: group.id, entrades: list(group.entrades, 14, entry) });
  });
  const ocultes = list(value.ocultes, 14, entry);
  const esLegacy = legacy && seen.size === legacyEntries.size && [...seen].every(key => legacyEntries.has(key));
  if ((!esLegacy && (seen.size !== entries.size || [...seen].some(key => !entries.has(key))))
      || (canonic && (principals.length !== 4 || !grups.some(g => g.id === 'sistema' && g.entrades.includes('notes'))))) invalid();
  return { mode: Object.freeze({ id, nom, principals, grups, ocultes }), esLegacy };
}
/** Partició fermada de 11 entrades per a tota escriptura. Versions/Legal són de la closca. */
export function normalitzaModeMenuControl(input, { canonic = false } = {}) {
  return capturaMode(input, { canonic }).mode;
}
/** Compatibilitat de lectura per a la partició legacy exacta de 14 entrades (MarIA q_585d9388).
 *  S'opera només sobre la còpia validada; els validadors d'escriptura i els ACK continuen sent d'11. */
function normalitzaModeLlegit(input, canonic = false) {
  const { mode, esLegacy } = capturaMode(input, { canonic, legacy: true });
  if (!esLegacy) return mode;
  const principals = mode.principals.filter(key => entries.has(key));
  const grups = mode.grups.map(group => ({ id: group.id, entrades: group.entrades.filter(key => entries.has(key)) }));
  const ocultes = mode.ocultes.filter(key => entries.has(key));
  let sistema = grups.find(group => group.id === 'sistema');
  if (!sistema) { sistema = { id: 'sistema', entrades: [] }; grups.push(sistema); }
  const calendari = sistema.entrades.indexOf('calendari');
  sistema.entrades.splice(calendari < 0 ? sistema.entrades.length : calendari + 1, 0, 'mapa');
  if (canonic) {
    // q_cca73d7c: conserva l'ordre retingut i completa amb la prioritat explícita aprovada.
    const prioritat = [...MODE_SOC_DE_POBLE.principals, ...ENTRADES_MENU_CONTROL.filter(key => key !== 'notes')];
    for (const key of prioritat) {
      if (principals.length === 4) break;
      if (!principals.includes(key)) principals.push(key);
    }
  }
  const seleccionades = new Set(principals);
  return normalitzaModeMenuControl({ id: mode.id, nom: mode.nom, principals,
    grups: grups.map(group => ({ id: group.id, entrades: group.entrades.filter(key => !seleccionades.has(key)) })),
    ocultes: ocultes.filter(key => !seleccionades.has(key)) }, { canonic });
}
function capturaEstat(input, llegit = false) {
  const value = record(input, ['modes','actiuId']), seen = new Set();
  const modes = list(value.modes, LIMITS_MODES_MENU.modes, raw => {
    const mode = llegit ? normalitzaModeLlegit(raw) : normalitzaModeMenuControl(raw);
    if (seen.has(mode.id)) invalid(); seen.add(mode.id); return mode;
  });
  const actiuId = value.actiuId;
  if (actiuId !== null && (typeof actiuId !== 'string' || !seen.has(actiuId))) invalid();
  const result = Object.freeze({ modes, actiuId });
  if (new TextEncoder().encode(JSON.stringify(result)).byteLength > LIMITS_MODES_MENU.bytes) invalid();
  return result;
}
export function normalitzaEstatModesMenuControl(input) { return capturaEstat(input); }
export const estatModesMenuBuit = () => Object.freeze({ modes: Object.freeze([]), actiuId: null });
export function desaModePersonalMenu(estat, mode) {
  const actual = normalitzaEstatModesMenuControl(estat), net = normalitzaModeMenuControl(mode);
  const modes = actual.modes.filter(row => row.id !== net.id); modes.push(net);
  return normalitzaEstatModesMenuControl({ modes, actiuId: actual.actiuId });
}
export function activaModePersonalMenu(estat, id) {
  const actual = normalitzaEstatModesMenuControl(estat);
  return normalitzaEstatModesMenuControl({ modes: actual.modes, actiuId: id });
}
export const restauraModeSocDePoble = estat => activaModePersonalMenu(estat, null);
export function capturaVersioModesMenu(version) {
  if (!Number.isSafeInteger(version) || version < 0 || version >= Number.MAX_SAFE_INTEGER) invalid();
  return version;
}
function row(raw, field, clean) {
  const data = record(raw, ['versio',field]);
  return Object.freeze({ versio: capturaVersioModesMenu(data.versio), [field]: clean(data[field]) });
}
export const normalitzaCanonicModesMenu = raw => row(raw, 'mode', value => normalitzaModeMenuControl(value, { canonic: true }));
export const normalitzaPersonalModesMenu = raw => row(raw, 'estat', normalitzaEstatModesMenuControl);
export function normalitzaRespostaModesMenu(input) {
  const data = record(input, ['canonic','personal']);
  return Object.freeze({ canonic: row(data.canonic, 'mode', value => normalitzaModeLlegit(value, true)),
    personal: data.personal === null ? null : row(data.personal, 'estat', value => capturaEstat(value, true)) });
}
export function resolModeActiuMenu(input) { return modeMenuControlActiu(normalitzaRespostaModesMenu(input)); }
export const canonicModesMenuInicial = () => normalitzaCanonicModesMenu({ versio: 0, mode: MODE_SOC_DE_POBLE });
