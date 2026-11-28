/* v1.2.28 · VER-9 (Onada 1; IDEA-400; informe §1.3) · /iaia amb sessió pintava
   @veina-3: perfil_public tornava la fila heretada de public.profiles amb
   l'UUID de la IAIA. L'adaptador remot ja no la llig mai, i la reserva del
   paquet no accepta cap fila que no siga una IA declarada. */
import { beforeEach, describe, expect, test, vi } from 'vitest';

const m = vi.hoisted(() => ({ request: vi.fn(), rpc: vi.fn(), user: null }));
vi.mock('./runtime.js', () => ({
  getCurrentUser: () => m.user, request: m.request, rpc: m.rpc,
  getResolvedConfig: (config = {}) => ({ hasSupabaseConfig: true, runtimeDataMode: 'remote', ...config })
}));

import { loadPerfilPublic, perfilDePersona } from './perfils.js';
import { IAIA_ID, agentIASeed } from '../identitatsSeed.js';
import { ambReservaDelPaquet, perfilDeLaIADelPaquet } from '../../sections/profile/perfilsDelPaquet.js';
import { rutaPublicaDePerfil } from '../../config/metadadesDePerfil.js';

/* La fila que Producció torna avui per a l'UUID de la IAIA (informe §1.3, punt 3). */
const FILA_VEINA_3 = Object.freeze({
  id: IAIA_ID, full_name: 'IAIA MarIA', usuari: 'veina-3', is_public: true, town_name: 'La Torre de les Maçanes'
});

beforeEach(() => {
  vi.clearAllMocks();
  m.user = { id: '22222222-2222-4222-8222-222222222222' };
  m.rpc.mockResolvedValue([FILA_VEINA_3]);
  m.request.mockResolvedValue([]);
});

describe('VER-9 · Onada 1 · la IAIA no es llig mai com una fila de profiles', () => {
  test.each([IAIA_ID, IAIA_ID.toUpperCase()])('amb sessió, %s no consulta cap taula ni cap RPC i torna null', async (clau) => {
    await expect(loadPerfilPublic(clau)).resolves.toBeNull();
    expect(m.rpc).not.toHaveBeenCalled();
    expect(m.request).not.toHaveBeenCalled();
  });

  test('la fitxa de /iaia és la del paquet: IAIA MarIA, IA, sense @veina-3', async () => {
    const perfil = ambReservaDelPaquet(IAIA_ID, await loadPerfilPublic(IAIA_ID));
    expect(perfil).toEqual(perfilDeLaIADelPaquet(agentIASeed(IAIA_ID)));
    expect(perfil).toMatchObject({ tipus: 'ia', nom: 'IAIA MarIA', esIA: true });
    expect(perfil.usuari).toBeUndefined();
    expect(JSON.stringify(perfil)).not.toContain('veina-3');
    expect(rutaPublicaDePerfil(perfil)).toBe('/iaia');
  });

  test('doble blindatge: si una fila @veina-3 arribara igualment, la reserva la descarta', () => {
    const fuga = perfilDePersona(FILA_VEINA_3, m.user);
    expect(fuga).toMatchObject({ tipus: 'persona', usuari: 'veina-3', esIA: false });
    expect(ambReservaDelPaquet(IAIA_ID, fuga)).toMatchObject({ tipus: 'ia', esIA: true, nom: 'IAIA MarIA' });
  });

  test('una altra persona continua passant per perfil_public', async () => {
    const ALTRA = '33333333-3333-4333-8333-333333333333';
    m.rpc.mockResolvedValue([{ id: ALTRA, full_name: 'Veïna de veres', is_public: true }]);
    await expect(loadPerfilPublic(ALTRA)).resolves.toMatchObject({ tipus: 'persona', id: ALTRA });
    expect(m.rpc).toHaveBeenCalledWith('perfil_public', { p_id: ALTRA }, expect.any(Object), expect.any(Object));
  });
});
