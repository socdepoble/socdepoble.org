// SPDX-FileCopyrightText: 2026 Sóc de Poble / Associació Cultural El Rentonar
// SPDX-License-Identifier: AGPL-3.0-or-later
import { afterEach, expect, test, vi } from 'vitest';
import { creaAdaptadorModesMenuControl, oblidaModesMenuEnEixir } from './modesMenuControlAdaptador.js';
import { MODE_SOC_DE_POBLE } from './modesMenuControlLectura.js';
import { desaModePersonalMenu, estatModesMenuBuit, activaModePersonalMenu, resolModeActiuMenu } from './modesMenuControl.js';
import { capturaEntradaModesMenu } from './modesMenuControlEntrada.js';
const services = [];
const mode = () => ({ ...structuredClone(MODE_SOC_DE_POBLE), id: 'meu', nom: 'El meu menú' });
function setup(extra = {}) {
  let context = { userId: 'anna', tenantId: 'poble-a', endpoint: 'local', mode: 'local' };
  const service = creaAdaptadorModesMenuControl({ getContext: () => context, capturaSessio: () => () => {}, ...extra });
  services.push(service); return { service, setContext: input => { context = { ...context, ...input }; } };
}
afterEach(() => { for (const service of services.splice(0)) service.destroy(); });
const state = () => activaModePersonalMenu(desaModePersonalMenu(estatModesMenuBuit(), mode()), 'meu');
test('local/seed: persones, pobles i backend separats; cap petició remota', async () => {
  const rpc = vi.fn(() => { throw new Error('Network forbidden'); });
  for (const runtime of ['local','seed']) {
    const s = setup({ rpc }); s.setContext({ mode: runtime });
    expect((await s.service.lligModesMenuControl()).canonic.mode.principals).toEqual(['xat','mur','mercat','pobles']);
    await s.service.desaModesMenuControlUsuari(state(), 0);
    expect(resolModeActiuMenu(await s.service.lligModesMenuControl()).id).toBe('meu');
    for (const context of [{ userId: 'berta' }, { userId: 'anna', tenantId: 'poble-b' }, { tenantId: 'poble-a', endpoint: 'other' }]) {
      s.setContext(context); expect((await s.service.lligModesMenuControl()).personal.versio).toBe(0);
    }
    expect(rpc).not.toHaveBeenCalled();
  }
});
test('CAS local refusa concurrència, dades copiades i idempotència de lectura', async () => {
  const { service } = setup(); const input = state();
  await service.desaModesMenuControlUsuari(input, 0);
  await expect(service.desaModesMenuControlUsuari(estatModesMenuBuit(), 0)).rejects.toMatchObject({ code: 'MODES_MENU_CONFLICTE' });
  const row = await service.lligModesMenuControl(); expect(row.personal.versio).toBe(1);
  expect((await service.lligModesMenuControl()).personal.versio).toBe(1); expect(Object.isFrozen(row.personal.estat.modes[0].principals)).toBe(true);
});
test('restauració local en un pas usa canònic actual i conserva modes guardats', async () => {
  const { service } = setup({ autoritzaCanonic: async () => true });
  await service.desaModesMenuControlUsuari(state(), 0);
  const canonical = structuredClone(MODE_SOC_DE_POBLE); canonical.principals.reverse();
  await service.desaModeMenuControl(canonical, 0);
  const restored = await service.restauraModeMenuControl(1);
  expect(restored.personal.estat.modes).toHaveLength(1); expect(restored.personal.estat.actiuId).toBeNull();
  expect(resolModeActiuMenu(restored).principals).toEqual(canonical.principals);
});
test('cap JSON/metadada del client pot atorgar govern del canònic local', async () => {
  const { service } = setup();
  await expect(service.desaModeMenuControl(MODE_SOC_DE_POBLE, 0, { role: 'superadmin' })).rejects.toMatchObject({ code: 'MODES_MENU_SENSE_PERMIS' });
});
test('purga explícita de logout conserva canònic i lleva tots els espais personals', async () => {
  const s = setup(); await s.service.desaModesMenuControlUsuari(state(), 0);
  s.setContext({ tenantId: 'poble-b' }); await s.service.desaModesMenuControlUsuari(state(), 0);
  oblidaModesMenuEnEixir('anna');
  expect((await s.service.lligModesMenuControl()).personal.versio).toBe(0);
  s.setContext({ tenantId: 'poble-a' }); expect((await s.service.lligModesMenuControl()).personal.estat).toEqual(estatModesMenuBuit());
});
test('anònim llig només canònic i no desa ni restaura', async () => {
  const s = setup(); s.setContext({ userId: null }); expect((await s.service.lligModesMenuControl()).personal).toBeNull();
  await expect(s.service.desaModesMenuControlUsuari(state(), 0)).rejects.toMatchObject({ code: 'MODES_MENU_SENSE_PERMIS' });
  await expect(s.service.restauraModeMenuControl(0)).rejects.toMatchObject({ code: 'MODES_MENU_SENSE_PERMIS' });
});
test('RPC remota escriu només contracte acotat, ACK comprovat i reset en una petició', async () => {
  const rpc = vi.fn().mockResolvedValueOnce({ versio: 1, estat: state() })
    .mockResolvedValueOnce({ canonic: { versio: 4, mode: MODE_SOC_DE_POBLE }, personal: { versio: 2, estat: { modes: state().modes, actiuId: null } } });
  const s = setup({ rpc }); s.setContext({ mode: 'remote' });
  await s.service.desaModesMenuControlUsuari(state(), 0);
  expect(rpc.mock.calls[0][0]).toBe('menu_control_save_personal');
  expect(rpc.mock.calls[0][1]).toEqual({ p_tenant_id: 'poble-a', p_state: state(), p_expected_version: 0 });
  const restored = await s.service.restauraModeMenuControl(1); expect(rpc).toHaveBeenCalledTimes(2);
  expect(restored.canonic.versio).toBe(4); expect(restored.personal.estat.actiuId).toBeNull();
});
test('ACK fals no s’acredita, errorRLS i faltaSQL es propaguen', async () => {
  for (const response of [{ versio: 9, estat: state() }, { versio: 1, estat: estatModesMenuBuit() }, { versio: '1', estat: state() }]) {
    const s = setup({ rpc: async () => response }); s.setContext({ mode: 'remote' });
    await expect(s.service.desaModesMenuControlUsuari(state(), 0)).rejects.toBeTruthy();
  }
  for (const status of [403,404,503]) {
    const failure = Object.assign(new Error('RPC failed'), { status });
    const s = setup({ rpc: async () => { throw failure; } }); s.setContext({ mode: 'remote' });
    await expect(s.service.lligModesMenuControl()).rejects.toBe(failure);
  }
});
test('captura síncrona rebutja getters, llistes obertes, cicles i dades excessives', () => {
  let reads = 0; expect(() => capturaEntradaModesMenu({ get nom() { reads++; return 'x'; } })).toThrow(); expect(reads).toBe(0);
  const loop = {}; loop.x = loop; expect(() => capturaEntradaModesMenu(loop)).toThrow();
  expect(() => capturaEntradaModesMenu(Array(65).fill('x'))).toThrow(); expect(() => capturaEntradaModesMenu('x'.repeat(4097))).toThrow();
  const input = structuredClone(state()), captured = capturaEntradaModesMenu([input]); input.modes[0].nom = 'changed';
  expect(captured[0].modes[0].nom).toBe('El meu menú');
});
