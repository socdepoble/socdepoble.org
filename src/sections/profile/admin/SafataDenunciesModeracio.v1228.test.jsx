/* v1.2.28 · C1 (MOD-UGC-02) · La pestanya «Missatges i perfils» de la Safata de denúncies: les denúncies que la
   Safata LSSI no veu (missatges, perfils i peces no públiques) arriben a l'administració. Només llig, diu per què
   quan no pot (node sense la capacitat, servidor sense la migració 143, sessió sense segon factor) i marca les
   pendents de fa més de 24 h. */
import { afterEach, describe, expect, test, vi } from 'vitest';
import { cleanup, fireEvent, render, screen, within } from '@testing-library/react';
import { SafataDenunciesDiligentsAdmin } from './SafataDenunciesDiligentsAdmin.jsx';
import { SafataDenunciesModeracio, carregaSafataModeracio } from './SafataDenunciesModeracio.jsx';
import { DICCIONARI_SAFATA_MODERACIO } from './i18nSafataDenunciesModeracio.js';
import { DICCIONARI_SAFATA_LSSI } from './i18nSafataDenunciesDiligents.js';

const REMOT = { backendId: 'supabase', dataMode: 'remote', supabaseUrl: 'https://socdepoble.supabase.co', supabaseAnonKey: 'anon', tenantId: '0b6d6f9e-6c1f-4b8e-9a51-2f6c1d7e8a90' };
const ARA = Date.parse('2026-11-28T12:00:00Z');
const fila = (id, extra = {}) => Object.freeze({
  id, tenantId: null, objecteTipus: 'missatge', objecteId: '7c000000-0000-4000-8000-000000000001', autorTipus: 'persona', autorId: 'pep',
  filId: '7b000000-0000-4000-8000-000000000001', motiu: 'ofensiu', detall: 'Insults al grup', estat: 'pendent',
  creatAl: '2026-11-28T09:00:00+00:00', revisadaAl: null, ...extra
});
const portLssi = { teCapacitat: () => false, llistaDenunciesDiligents: vi.fn(), revisaDenunciaDiligent: vi.fn() };
const portAmb = (llista) => ({ teCapacitat: (cap) => cap === 'denunciesModeracio', llistaDenunciesModeracio: llista });

afterEach(cleanup);

describe('MOD-UGC-02 · la Safata d’Administració rep les denúncies que no són LSSI', () => {
  test('la pestanya «Missatges i perfils» llista missatges, perfils i peces no públiques; els filtres demanen al port', async () => {
    const llista = vi.fn(async ({ estat }) => (estat === 'pendent'
      ? [fila('7a000000-0000-4000-8000-000000000001'), fila('7a000000-0000-4000-8000-000000000002', { objecteTipus: 'persona', objecteId: 'pep', filId: null, motiu: 'spam_frau', detall: '' })]
      : []));
    render(<SafataDenunciesDiligentsAdmin idioma="ca" config={REMOT} port={portLssi} portModeracio={portAmb(llista)} />);
    // Per defecte, la de sempre (LSSI); la nova no ha llegit res.
    expect(screen.getByText(DICCIONARI_SAFATA_LSSI.ca.insigniaProtocol)).toBeTruthy();
    expect(llista).not.toHaveBeenCalled();
    fireEvent.click(screen.getByRole('button', { name: 'Missatges i perfils' }));
    const fitxa = await screen.findByTestId('fitxa-denuncia-moderacio-7a000000-0000-4000-8000-000000000001');
    expect(within(fitxa).getByRole('heading', { level: 4 }).textContent).toBe('Missatge del xat · Contingut ofensiu o assetjament');
    expect(fitxa.textContent).toContain('persona:pep');
    expect(fitxa.textContent).toContain('Insults al grup');
    const perfil = screen.getByTestId('fitxa-denuncia-moderacio-7a000000-0000-4000-8000-000000000002');
    expect(perfil.textContent).toContain('Perfil d’una persona');
    expect(perfil.textContent).toContain('Sense observació addicional.');
    expect(screen.getByRole('article').getAttribute('aria-label')).toBe(DICCIONARI_SAFATA_MODERACIO.ca.titolPanell);
    fireEvent.click(screen.getByRole('button', { name: 'Revisades' }));
    expect(await screen.findByText('No hi ha cap denúncia en este estat.')).toBeTruthy();
    expect(llista.mock.calls.map(([f]) => f.estat)).toEqual(['pendent', 'revisada']);
    expect(llista.mock.calls[0][1]).toBe(REMOT);
  });

  test('una pendent de fa més de 24 h porta l’avís; una de fa unes hores, no', async () => {
    const llista = vi.fn(async () => [fila('7a000000-0000-4000-8000-000000000003', { creatAl: '2026-11-27T08:00:00+00:00' }), fila('7a000000-0000-4000-8000-000000000004')]);
    render(<SafataDenunciesModeracio idioma="ca" config={REMOT} port={portAmb(llista)} ara={() => ARA} />);
    const vella = await screen.findByTestId('fitxa-denuncia-moderacio-7a000000-0000-4000-8000-000000000003');
    expect(vella.textContent).toContain('Fa més de 24 h');
    expect(screen.getByTestId('fitxa-denuncia-moderacio-7a000000-0000-4000-8000-000000000004').textContent).not.toContain('Fa més de 24 h');
  });

  test('absència elegant: sense la capacitat no crida res; sense la migració o sense segon factor ho diu', async () => {
    const llista = vi.fn();
    expect(await carregaSafataModeracio({ config: REMOT }, { teCapacitat: () => false, llistaDenunciesModeracio: llista })).toEqual({ estat: 'sense-capacitat', files: [] });
    expect(await carregaSafataModeracio({ config: { dataMode: 'local' } }, portAmb(llista))).toEqual({ estat: 'sense-capacitat', files: [] });
    expect(llista).not.toHaveBeenCalled();
    const absent = vi.fn().mockRejectedValue(Object.assign(new Error('x'), { code: 'MODERACIO_DENUNCIES_NO_DISPONIBLE' }));
    render(<SafataDenunciesModeracio idioma="ca" config={REMOT} port={portAmb(absent)} />);
    expect((await screen.findByTestId('avis-safata-moderacio-no-disponible')).textContent).toContain('migració 143 pendent');
    cleanup();
    const aal1 = vi.fn().mockRejectedValue(Object.assign(new Error('x'), { code: 'MODERACIO_DENUNCIES_SENSE_PERMIS' }));
    render(<SafataDenunciesModeracio idioma="ca" config={REMOT} port={portAmb(aal1)} />);
    expect((await screen.findByTestId('avis-safata-moderacio-sense-permis')).textContent).toContain('segon factor');
    expect(await carregaSafataModeracio({ config: REMOT }, portAmb(vi.fn().mockRejectedValue(new TypeError('Failed to fetch'))))).toEqual({ estat: 'error', files: [] });
  });

  test('les 5 llengües porten exactament les mateixes claus, cap buida, i mai la paraula prohibida', () => {
    const claus = Object.keys(DICCIONARI_SAFATA_MODERACIO.ca).sort();
    for (const llengua of ['ca', 'es', 'en', 'eu', 'gl']) {
      expect(Object.keys(DICCIONARI_SAFATA_MODERACIO[llengua]).sort(), llengua).toEqual(claus);
      for (const valor of Object.values(DICCIONARI_SAFATA_MODERACIO[llengua])) {
        expect(valor.trim().length, llengua).toBeGreaterThan(0);
        expect(valor).not.toMatch(/masia|sobiran/i);
      }
    }
  });
});
