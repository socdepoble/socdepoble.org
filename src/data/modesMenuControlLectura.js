// SPDX-FileCopyrightText: 2026 Sóc de Poble / Associació Cultural El Rentonar
// SPDX-License-Identifier: AGPL-3.0-or-later
/** Fulla lleugera. Els DTO els valida modesMenuControl.js abans d'arribar ací. */
export const ENTRADES_MENU_CONTROL = Object.freeze(['xat','mur','mercat','pobles','notes','calendari','multimedia','dispositius','disseny','wikidepoble','projecte','constitucio','ia','roadmap']);
export const GRUPS_MENU_CONTROL = Object.freeze(['sistema','personal','eines']);
export const MODE_SOC_DE_POBLE = Object.freeze({ id: 'soc-de-poble', nom: 'Mode Sóc de Poble',
  principals: Object.freeze(['xat','mur','mercat','pobles']),
  grups: Object.freeze([Object.freeze({ id: 'sistema', entrades: Object.freeze(ENTRADES_MENU_CONTROL.slice(4)) })]), ocultes: Object.freeze([]) });
const oients = new Set();
let versio = 0;
export const versioModesMenuControl = () => versio;
export function subscriuCanviModesMenuControl(fn) { oients.add(fn); return () => { oients.delete(fn); }; }
export function avisaCanviModesMenuControl() { versio += 1; for (const fn of oients) { try { fn(versio); } catch { /* ignore */ } } }
export function reiniciaCanvisModesMenuPerAProves() { versio = 0; }
/** Selecció dins d'una resposta del port ja validada; null seguix el canònic viu. */
export function modeMenuControlActiu(dto) {
  const id = dto?.personal?.estat?.actiuId;
  return (id && dto.personal.estat.modes.find(mode => mode.id === id)) || dto?.canonic?.mode || MODE_SOC_DE_POBLE;
}
