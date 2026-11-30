// SPDX-FileCopyrightText: 2026 Sóc de Poble / Associació Cultural El Rentonar
// SPDX-License-Identifier: AGPL-3.0-or-later
/* v1.2.29 · Costura final (Claude) · KIT_M3 v3 · M3c (PT409 a failure.sqlstate) · La prova B1 vivia a
   src/data/modesMenuControlAdaptador.test.js i importava ./supabase/runtime.js des de fora de l'adaptador:
   la Porta Enxufe (E1, «el port és l'única porta cap al backend») ho refusa. Ací, dins de src/data/supabase/,
   pot llegir el runtime real sense saltar-se el port. Les assercions són les mateixes. */
import { afterEach, expect, test, vi } from 'vitest';
import { creaAdaptadorModesMenuControl } from '../modesMenuControlAdaptador.js';
import { MODE_SOC_DE_POBLE } from '../modesMenuControlLectura.js';
import { desaModePersonalMenu, estatModesMenuBuit, activaModePersonalMenu } from '../modesMenuControl.js';
const services = [];
const mode = () => ({ ...structuredClone(MODE_SOC_DE_POBLE), id: 'meu', nom: 'El meu menú' });
function setup(extra = {}) {
  let context = { userId: 'anna', tenantId: 'poble-a', endpoint: 'local', mode: 'local' };
  const service = creaAdaptadorModesMenuControl({ getContext: () => context, capturaSessio: () => () => {}, ...extra });
  services.push(service); return { service, setContext: input => { context = { ...context, ...input }; } };
}
afterEach(() => { for (const service of services.splice(0)) service.destroy(); });
const state = () => activaModePersonalMenu(desaModePersonalMenu(estatModesMenuBuit(), mode()), 'meu');
test('B1 · PostgREST remot real via runtime.js: HTTP 409 {"code":"PT409"} (ErrorSupabase.sqlstate) es traduïx a MODES_MENU_CONFLICTE', async () => {
  const { rpc: rpcRuntime } = await import('./runtime.js');
  const prevFetch = globalThis.fetch;
  globalThis.fetch = vi.fn(async () => new Response(
    JSON.stringify({ code: 'PT409', message: 'MENU_VERSION', details: null, hint: null }),
    { status: 409, headers: { 'content-type': 'application/json' } }
  ));
  const s = setup({
    rpc: rpcRuntime,
    getContext: () => ({
      userId: 'anna',
      tenantId: '39600000-0000-4000-8000-000000000003',
      endpoint: 'https://abcde12345.supabase.co',
      mode: 'remote',
      config: {
        supabaseUrl: 'https://abcde12345.supabase.co',
        supabaseAnonKey: 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJyb2xlIjoiYW5vbiJ9.sig',
        dataMode: 'remote',
        tenantId: '39600000-0000-4000-8000-000000000003'
      }
    })
  });
  try {
    await expect(s.service.desaModesMenuControlUsuari(state(), 0)).rejects.toMatchObject({ code: 'MODES_MENU_CONFLICTE' });
  } finally {
    globalThis.fetch = prevFetch;
  }
});
