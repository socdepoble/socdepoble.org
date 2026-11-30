// SPDX-FileCopyrightText: 2026 Sóc de Poble / Associació Cultural El Rentonar
// SPDX-License-Identifier: AGPL-3.0-or-later
// @vitest-environment node
import { afterEach, expect, test, vi } from 'vitest';
import { MODE_SOC_DE_POBLE } from '../modesMenuControlLectura.js';
const state = vi.hoisted(() => ({ generation: 0, active: true, owner: '11111111-1111-4111-8111-111111111111',
  rpc: vi.fn(), config: { supabaseUrl: 'https://database.example', tenantId: '22222222-2222-4222-8222-222222222222', runtimeDataMode: 'remote' } }));
vi.mock('./runtime.js', async original => ({ ...await original(), getCurrentUser: () => state.owner ? { id: state.owner } : null,
  getResolvedConfig: () => ({ ...state.config }), rpc: (...args) => state.rpc(...args) }));
vi.mock('../identitat.js', async original => ({ ...await original(), esBackendDeSessio: () => state.active,
  capturaSessio: () => { const g = state.generation; return () => { if (g !== state.generation) throw new DOMException('Sessió canviada.', 'AbortError'); }; } }));
afterEach(() => { vi.unstubAllEnvs(); vi.resetModules(); state.rpc.mockReset(); state.active = true; });
test('flag apagat: quatre operacions absents i zero peticions', async () => {
  for (const flag of ['', '0']) {
    vi.stubEnv('VITE_SDP_MODES_MENU_CONTROL', flag); vi.resetModules(); const adapter = await import('./index.js');
    for (const method of ['lligModesMenuControl','desaModeMenuControl','desaModesMenuControlUsuari','restauraModeMenuControl']) expect(adapter[method]).toBeUndefined();
    expect(state.rpc).not.toHaveBeenCalled();
  }
});
test('flag1: façana Supabase formal i snapshots abans d’esperar, RPC exactes', async () => {
  vi.stubEnv('VITE_SDP_MODES_MENU_CONTROL', '1');
  const adapter = await import('./index.js'), person = { versio: 0, estat: { modes: [], actiuId: null } };
  state.rpc.mockResolvedValueOnce({ canonic: { versio: 0, mode: MODE_SOC_DE_POBLE }, personal: person });
  expect((await adapter.lligModesMenuControl()).personal).toEqual(person);
  expect(state.rpc.mock.calls[0][0]).toBe('menu_control_read'); expect(state.rpc.mock.calls[0][1]).toEqual({ p_tenant_id: state.config.tenantId });
  const input = { modes: [], actiuId: null };
  state.rpc.mockResolvedValueOnce({ versio: 1, estat: { modes: [], actiuId: null } });
  const pending = adapter.desaModesMenuControlUsuari(input, 0); input.actiuId = 'forjat';
  expect((await pending).estat.actiuId).toBeNull();
  expect(state.rpc.mock.calls[1][1]).toEqual({ p_tenant_id: state.config.tenantId, p_state: { modes: [], actiuId: null }, p_expected_version: 0 });
});
test('backend inactiu refusa abans de qualsevol RPC', async () => {
  state.active = false; const adapter = await import('./modesMenuControl.js');
  await expect(adapter.lligModesMenuControl()).rejects.toMatchObject({ name: 'AbortError' }); expect(state.rpc).not.toHaveBeenCalled();
});
