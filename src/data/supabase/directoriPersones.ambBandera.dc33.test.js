/* v1.2.28 · Integració C3 (decisió D-C3-3 de l'integrador) · Build amb VITE_SDP_DIRECTORI_PERSONES=1 (després
   d'aplicar la RPC directori_persones_publiques del kit SQL CX-1 de Codex): l'adaptador Supabase reexporta la funció
   real del kit CX-2 i el port té 'perfilsPublics' sencera, a l'índex que li dona el contracte. En llavor, la pàgina és
   buida i no hi ha cap petició (cap padró consentit inventat). */
import { vi } from 'vitest';
vi.hoisted(() => { vi.stubEnv('VITE_SDP_DIRECTORI_PERSONES', '1'); });
import { afterEach, expect, test } from 'vitest';
import * as port from '../backendPort.js';
import * as supabase from './index.js';
import * as directoriPersones from './directoriPersones.js';
import { CAPACITATS, CONTRACTE_BACKEND } from '../contracte.js';

afterEach(() => { port.destroy(); vi.unstubAllGlobals(); });

test('el contracte declara perfilsPublics amb un sol mètode, sense moure cap ordinal anterior', () => {
  expect(CAPACITATS.perfilsPublics).toEqual(['listPublicProfiles']);
  expect(CONTRACTE_BACKEND.indexOf('listPublicProfiles')).toBe(192);
});

test('amb bandera, l’adaptador exporta la funció real del kit CX-2 i el port té la capacitat sencera', () => {
  expect(import.meta.env.VITE_SDP_DIRECTORI_PERSONES).toBe('1');
  expect(supabase.listPublicProfiles).toBe(directoriPersones.listPublicProfiles);
  port.setBackendImplementation({ ...supabase });
  expect(port.teCapacitat('perfilsPublics')).toBe(true);
});

test('en llavor, la pàgina és buida i no fa cap petició', async () => {
  const fetchFals = vi.fn(async () => new Response('[]', { status: 200 }));
  vi.stubGlobal('fetch', fetchFals);
  port.setBackendImplementation({ ...supabase });
  expect(await port.listPublicProfiles({ limit: 24 }, { dataMode: 'seed' })).toEqual({ elements: [], complete: true, nextCursor: null });
  expect(fetchFals).not.toHaveBeenCalled();
});
