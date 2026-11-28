/**
 * v1.2.28 · C8-d (IDEA-420, ordre del Mestre 261128_0238; Consola Zero) · Una arrencada sense `.env` (un
 * worktree, un clon local o una instal·lació lliure descarregada de zero) demana el mode remot per defecte
 * però no té cap credencial (`!hasSupabaseConfig`). Abans loadCoreContent llançava «Falten credencials de
 * Supabase per carregar el contingut Core.» i App.jsx (AppDataLoader) ho escopia amb un console.warn groc
 * («CoreContent degradat: …»). Ara recau, net i a posta, en el catàleg `seed`: el mateix nucli que el mode
 * seed, sense excepció, sense cap petició i sense tacar la consola. Amb credencials, res no canvia.
 */
import { afterEach, beforeEach, expect, test, vi } from 'vitest';

const xarxa = vi.hoisted(() => ({ request: null }));
vi.mock('./runtime.js', async (importOriginal) => {
  const real = await importOriginal();
  return { ...real, request: (...args) => xarxa.request(...args) };
});

/* Credencials buides a posta: la prova no depén de cap VITE_* de l'entorn on s'executa. */
const SENSE_ENV = { supabaseUrl: '', supabaseAnonKey: '', dataMode: 'remote' };
const NODE = { supabaseUrl: 'http://localhost:54321', supabaseAnonKey: 'sb_publishable_proves' };

let content;
let fetchEspia;
let avisos;
beforeEach(async () => {
  vi.resetModules();
  xarxa.request = vi.fn(async () => []);
  fetchEspia = vi.spyOn(globalThis, 'fetch').mockImplementation(async () => { throw new Error('cap petició'); });
  avisos = vi.spyOn(console, 'warn').mockImplementation(() => {});
  content = await import('./content.js');
});
afterEach(() => { vi.restoreAllMocks(); });

test('sense credencials, en mode remot, loadCoreContent recau en el catàleg seed: cap excepció, cap petició, cap avís', async () => {
  const core = await content.loadCoreContent('A', SENSE_ENV);
  const llavor = await content.loadCoreContent('A', { ...SENSE_ENV, dataMode: 'seed' });
  expect(core).toEqual(llavor);
  expect(core.ownerUserId).toBe('A');
  expect(core.pages.length).toBeGreaterThan(0);
  expect(core.towns.length).toBeGreaterThan(0);
  expect(core.agents.length).toBeGreaterThan(0);
  expect(xarxa.request).not.toHaveBeenCalled();
  expect(fetchEspia).not.toHaveBeenCalled();
  expect(avisos).not.toHaveBeenCalled();
});

test('amb credencials, el camí remot no canvia: sense poble continua dient-ho (cap recaiguda silenciosa)', async () => {
  await expect(content.loadCoreContent('A', { ...NODE, dataMode: 'remote', tenantId: null })).rejects.toThrow(/Poble no configurat/);
});

test('amb credencials i poble, demana app_content al servidor, com sempre', async () => {
  await content.loadCoreContent('A', { ...NODE, dataMode: 'remote', tenantId: '11111111-2222-3333-4444-555555555555' });
  expect(xarxa.request).toHaveBeenCalledTimes(1);
  expect(xarxa.request.mock.calls[0][0]).toMatch(/^\/rest\/v1\/app_content\?/);
});

/* v1.2.28 · C8 Gauntlet · L'ordre (d) demana que la recaiguda no amague una configuració parcial o errònia.
   Només el cas sense cap credencial recau al seed: una URL sense clau, una clau sense URL o una URL mal
   formada continuen fallant fort (getResolvedConfig, runtime.js, valida abans de la branca
   `!hasSupabaseConfig`), sense cap petició. Si algú mou la recaiguda davant de la validació, o relaxa la
   guarda `supabaseUrl || supabaseAnonKey`, estes proves es posen en roig. */
test.each([
  ['URL sense clau', { supabaseUrl: 'https://abc.supabase.co', supabaseAnonKey: '' }, /Falta URL o clau pública de Supabase/],
  ['clau sense URL', { supabaseUrl: '', supabaseAnonKey: 'sb_publishable_x' }, /Falta URL o clau pública de Supabase/],
  ['URL invàlida', { supabaseUrl: 'no-url', supabaseAnonKey: 'sb_publishable_x' }, /URL de Supabase invàlida/],
  ['HTTP no local', { supabaseUrl: 'http://abc.supabase.co', supabaseAnonKey: 'sb_publishable_x' }, /Cal un origen HTTPS/],
])('configuració parcial o errònia (%s): continua llançant, sense recaure al seed ni fer cap petició', async (_cas, credencials, error) => {
  await expect(content.loadCoreContent('A', { ...credencials, dataMode: 'remote' })).rejects.toThrow(error);
  expect(xarxa.request).not.toHaveBeenCalled();
  expect(fetchEspia).not.toHaveBeenCalled();
  expect(avisos).not.toHaveBeenCalled();
});
