// SPDX-FileCopyrightText: 2026 Sóc de Poble / Associació Cultural El Rentonar
// SPDX-License-Identifier: AGPL-3.0-or-later
import { ENTRADES_MENU_CONTROL, GRUPS_MENU_CONTROL, MODE_SOC_DE_POBLE, modeMenuControlActiu } from './modesMenuControlLectura.js';
export const LIMITS_MODES_MENU = Object.freeze({ modes: 12, nom: 64, bytes: 65536 });
const entries = new Set(ENTRADES_MENU_CONTROL), groups = new Set(GRUPS_MENU_CONTROL);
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
/** Partition fermada de 14 entrades. Versions/Legal i les rutes són de la closca. */
export function normalitzaModeMenuControl(input, { canonic = false } = {}) {
  const value = record(input, ['id','nom','principals','grups','ocultes']);
  const id = identifier(value.id), nom = name(value.nom), seen = new Set(), seenGroups = new Set();
  if (canonic ? id !== 'soc-de-poble' || nom !== 'Mode Sóc de Poble' : id === 'soc-de-poble') invalid();
  const entry = raw => { if (typeof raw !== 'string' || !entries.has(raw) || seen.has(raw)) invalid(); seen.add(raw); return raw; };
  const principals = list(value.principals, 14, entry);
  const grups = list(value.grups, 3, raw => {
    const group = record(raw, ['id','entrades']);
    if (typeof group.id !== 'string' || !groups.has(group.id) || seenGroups.has(group.id)) invalid();
    seenGroups.add(group.id);
    return Object.freeze({ id: group.id, entrades: list(group.entrades, 14, entry) });
  });
  const ocultes = list(value.ocultes, 14, entry);
  if (seen.size !== entries.size || (canonic && (principals.length !== 4 || !grups.some(g => g.id === 'sistema' && g.entrades.includes('notes'))))) invalid();
  return Object.freeze({ id, nom, principals, grups, ocultes });
}
export function normalitzaEstatModesMenuControl(input) {
  const value = record(input, ['modes','actiuId']), seen = new Set();
  const modes = list(value.modes, LIMITS_MODES_MENU.modes, raw => {
    const mode = normalitzaModeMenuControl(raw);
    if (seen.has(mode.id)) invalid(); seen.add(mode.id); return mode;
  });
  const actiuId = value.actiuId;
  if (actiuId !== null && (typeof actiuId !== 'string' || !seen.has(actiuId))) invalid();
  const result = Object.freeze({ modes, actiuId });
  if (new TextEncoder().encode(JSON.stringify(result)).byteLength > LIMITS_MODES_MENU.bytes) invalid();
  return result;
}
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
  return Object.freeze({ canonic: normalitzaCanonicModesMenu(data.canonic),
    personal: data.personal === null ? null : normalitzaPersonalModesMenu(data.personal) });
}
export function resolModeActiuMenu(input) { return modeMenuControlActiu(normalitzaRespostaModesMenu(input)); }
export const canonicModesMenuInicial = () => normalitzaCanonicModesMenu({ versio: 0, mode: MODE_SOC_DE_POBLE });
