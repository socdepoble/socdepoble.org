// SPDX-FileCopyrightText: 2026 Sóc de Poble / Associació Cultural El Rentonar
// SPDX-License-Identifier: AGPL-3.0-or-later
// @vitest-environment node
import fs from 'node:fs';
import { expect, test } from 'vitest';
import { MODE_SOC_DE_POBLE, ENTRADES_MENU_CONTROL } from './modesMenuControlLectura.js';
import { normalitzaModeMenuControl, normalitzaEstatModesMenuControl, estatModesMenuBuit,
  desaModePersonalMenu, activaModePersonalMenu, restauraModeSocDePoble, resolModeActiuMenu } from './modesMenuControl.js';
const personal = (id = 'lectura') => ({ ...structuredClone(MODE_SOC_DE_POBLE), id, nom: 'Lectura personal' });
test('mode de sèrie: quatre principals i Notes dins Sistema, sense peus configurables', () => {
  const mode = normalitzaModeMenuControl(MODE_SOC_DE_POBLE, { canonic: true });
  expect(mode.principals).toEqual(['xat','mur','mercat','pobles']);
  expect(mode.grups[0]).toEqual({ id: 'sistema', entrades: ENTRADES_MENU_CONTROL.slice(4) });
  expect(ENTRADES_MENU_CONTROL).not.toContain('legal'); expect(ENTRADES_MENU_CONTROL).not.toContain('versions');
  expect(Buffer.byteLength(fs.readFileSync(new URL('./modesMenuControlLectura.js', import.meta.url)))).toBeLessThanOrEqual(1536);
});
test('restauració en un pas conserva modes personals i resol el canònic vigent', () => {
  let state = desaModePersonalMenu(estatModesMenuBuit(), personal()); state = activaModePersonalMenu(state, 'lectura');
  const canonic = structuredClone(MODE_SOC_DE_POBLE); canonic.principals.reverse();
  expect(resolModeActiuMenu({ canonic: { versio: 2, mode: canonic }, personal: { versio: 1, estat: state } }).id).toBe('lectura');
  const restored = restauraModeSocDePoble(state);
  expect(restored.modes).toHaveLength(1); expect(restored.actiuId).toBeNull();
  expect(resolModeActiuMenu({ canonic: { versio: 2, mode: canonic }, personal: { versio: 2, estat: restored } }).principals).toEqual(canonic.principals);
});
test('normalització NFC primitiva, còpies congelades i cap mutació d’entrada', () => {
  const raw = personal(); raw.nom = ' Cafe\u0301 ';
  const mode = normalitzaModeMenuControl(raw); expect(mode.nom).toBe('Café'); expect(raw.nom).toBe(' Cafe\u0301 ');
  raw.principals.reverse(); expect(mode.principals).toEqual(['xat','mur','mercat','pobles']); expect(Object.isFrozen(mode.grups[0].entrades)).toBe(true);
});
for (const [label, mutate] of [
  ['clau desconeguda', m => { m.admin = true; }],
  ['ruta arbitrària', m => { m.principals[0] = '/admin'; }],
  ['entrada duplicada', m => { m.principals[0] = 'mur'; }],
  ['entrada absent', m => { m.grups[0].entrades.pop(); }],
  ['grup desconegut', m => { m.grups[0].id = 'admin'; }],
  ['grup recursiu', m => { m.grups[0].entrades[0] = { id: 'eines', entrades: [] }; }],
  ['nom objecte', m => { m.nom = { toString() { throw new Error('executed'); } }; }],
  ['nom massiu', m => { m.nom = 'a'.repeat(10000); }],
  ['nom HTML', m => { m.nom = '<b>Nom</b>'; }],
  ['nom control', m => { m.nom = 'Nom\u200b'; }],
  ['nom 33 emojis', m => { m.nom = '🙂'.repeat(33); }],
  ['nom surrogate alt', m => { m.nom = '\ud800'; }],
  ['nom surrogate baix', m => { m.nom = '\udfff'; }],
  ['id reservat', m => { m.id = 'soc-de-poble'; }],
  ['array amb forat', m => { delete m.principals[0]; }],
  ['array amb clau extra', m => { m.principals.owner = 'x'; }],
  ['proto rebut', m => { Object.setPrototypeOf(m, { admin: true }); }]
]) test(`esquema refusa ${label}`, () => { const m = personal(); mutate(m); expect(() => normalitzaModeMenuControl(m)).toThrow(); });
test('els getters, símbols i __proto__ no s’executen ni contaminen', () => {
  let invoked = 0; const mode = personal(); Object.defineProperty(mode, 'nom', { enumerable: true, get() { invoked++; return 'x'; } });
  expect(() => normalitzaModeMenuControl(mode)).toThrow(); expect(invoked).toBe(0);
  const value = personal(); value[Symbol('hidden')] = true; expect(() => normalitzaModeMenuControl(value)).toThrow();
  const proto = JSON.parse(JSON.stringify(personal()).replace('"nom":', '"__proto__":{"polluted":true},"nom":'));
  expect(() => normalitzaModeMenuControl(proto)).toThrow(); expect({}.polluted).toBeUndefined();
});
test('canonical conserva les invariants d’ordre estructural i partició', () => {
  const mode = structuredClone(MODE_SOC_DE_POBLE); mode.principals.pop(); mode.grups[0].entrades.push('pobles');
  expect(() => normalitzaModeMenuControl(mode, { canonic: true })).toThrow();
  const moved = structuredClone(MODE_SOC_DE_POBLE); moved.principals[0] = 'notes'; moved.grups[0].entrades[0] = 'xat';
  expect(() => normalitzaModeMenuControl(moved, { canonic: true })).toThrow();
});
test('quota de 12 modes, id únic, selecció existent i escalar', () => {
  const modes = Array.from({ length: 12 }, (_, i) => personal(`mode-${i}`));
  expect(normalitzaEstatModesMenuControl({ modes, actiuId: 'mode-11' }).modes).toHaveLength(12);
  expect(() => normalitzaEstatModesMenuControl({ modes: [...modes, personal('extra')], actiuId: null })).toThrow();
  expect(() => normalitzaEstatModesMenuControl({ modes: [personal(), personal()], actiuId: null })).toThrow();
  expect(() => normalitzaEstatModesMenuControl({ modes, actiuId: 'inexistent' })).toThrow();
  expect(() => normalitzaEstatModesMenuControl({ modes, actiuId: {} })).toThrow();
});
