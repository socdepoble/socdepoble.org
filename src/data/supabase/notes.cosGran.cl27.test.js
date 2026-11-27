/* Gauntlet cl27 (troballa 6) · El PATCH de l'autodesat porta el cos sencer i,
   amb return=representation, el torna sencer. Amb un termini fix de 12 s, una
   nota d'1,5 MB (fotos enganxades en data URL) no arribava mai en una connexió
   rural de 0,5 Mbit/s: TimeoutError, reintent i la mateixa sort cada minut. El
   termini creix amb la mida del cos; una nota normal (menys de 25 kB) conserva
   els 12 s de sempre. */
import { beforeEach, expect, test, vi } from 'vitest';

const mocks = vi.hoisted(() => ({ request: vi.fn(), user: { id: '11111111-1111-4111-8111-111111111111' } }));
vi.mock('./runtime.js', () => ({
  request: (...args) => mocks.request(...args),
  getResolvedConfig: config => ({ hasSupabaseConfig: true, runtimeDataMode: 'remote', ...config }),
  getCurrentUser: () => mocks.user,
  generateUUID: () => '22222222-2222-4222-8222-222222222222',
  ErrorSupabase: class extends Error { constructor(message, status) { super(message); this.status = status; } }
}));
import { updateNote } from './notes.js';

const config = { tenantId: '33333333-3333-4333-8333-333333333333' };
const NOTA = '44444444-4444-4444-8444-444444444444';
const BYTES_PER_S = 62_500; // 0,5 Mbit/s

/** request() de runtime.js talla als `timeoutMs` (12 s si no se'n diu cap):
 * el PATCH puja el cos i, amb return=representation, el torna a baixar. */
function enllacRural() {
  mocks.request.mockImplementation(async (_ruta, _config, opcions = {}) => {
    const termini = opcions.timeoutMs ?? 12_000;
    const bytes = JSON.stringify(opcions.body ?? '').length;
    const necessari = Math.ceil((2 * bytes / BYTES_PER_S) * 1000) + 300;
    if (necessari > termini) throw Object.assign(new Error('La petició ha trigat massa temps.'), { name: 'TimeoutError' });
    return [{ id: NOTA, ...opcions.body, revision: 4 }];
  });
}

beforeEach(() => mocks.request.mockReset());

test('una nota d’1,5 MB arriba en una connexió de 0,5 Mbit/s', async () => {
  enllacRural();
  const content = `<p><img src="data:image/jpeg;base64,${'A'.repeat(1_500_000)}"></p>`;
  const desada = await updateNote(NOTA, { content }, 3, config);
  expect(desada.revision).toBe(4);
  expect(mocks.request.mock.calls[0][2].timeoutMs).toBeGreaterThan(12_000);
});

test('una nota normal conserva el termini de 12 s', async () => {
  enllacRural();
  await updateNote(NOTA, { title: 'Fira', content: '<p>Cos curt</p>' }, 3, config);
  expect(mocks.request.mock.calls[0][2].timeoutMs ?? 12_000).toBe(12_000);
});
