/* v1.2.28 · Integració C3 (decisió D-C3-3 de l'integrador) · Build sense VITE_SDP_DIRECTORI_PERSONES (el de
   producció mentre la RPC directori_persones_publiques del kit SQL CX-1 no estiga aplicada): l'adaptador Supabase no
   anuncia 'perfilsPublics', el port la tracta com a absent (cap POST que torne 404 a cada visita de /perfil, cap avís)
   i /perfil pinta només les entitats ('directoriEntitats' no depén de la bandera). L'adaptador local, que no té padró
   consentit, la declara amb la pàgina buida del kit CX-2. */
import { vi } from 'vitest';
vi.hoisted(() => { vi.stubEnv('VITE_SDP_DIRECTORI_PERSONES', ''); });
import { afterEach, expect, test } from 'vitest';
import * as port from '../backendPort.js';
import * as supabase from './index.js';
import { creaAdaptadorLocal } from '../local/adaptadorLocal.js';

afterEach(() => { port.destroy(); vi.unstubAllGlobals(); });

test('sense bandera, listPublicProfiles val undefined i el port tracta la capacitat com a absent', () => {
  expect(import.meta.env.VITE_SDP_DIRECTORI_PERSONES).toBe('');
  expect(supabase.listPublicProfiles).toBeUndefined();
  port.setBackendImplementation({ ...supabase });
  expect(port.getBackendImplementation().listPublicProfiles).toBeUndefined();
  expect(port.teCapacitat('perfilsPublics')).toBe(false);
  expect(port.teCapacitat('directoriEntitats')).toBe(true);
  expect(() => port.listPublicProfiles({}, {})).toThrow('no està implementat');
});

test('sense bandera, anunciar l’adaptador i preguntar per la capacitat no fa cap petició a la RPC', () => {
  const fetchFals = vi.fn(async () => new Response('[]', { status: 200 }));
  vi.stubGlobal('fetch', fetchFals);
  port.setBackendImplementation({ ...supabase });
  expect(port.teCapacitat('perfilsPublics')).toBe(false);
  expect(fetchFals).not.toHaveBeenCalled();
});

test('l’adaptador local declara la capacitat amb la pàgina buida, mai persones inventades', async () => {
  const local = creaAdaptadorLocal();
  try {
    port.setBackendImplementation(local);
    expect(port.teCapacitat('perfilsPublics')).toBe(true);
    expect(await port.listPublicProfiles({ limit: 24 }, {})).toEqual({ elements: [], complete: true, nextCursor: null });
  } finally {
    await local.destroy();
  }
});
