import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { MemoryRouter, useLocation } from '../../app/contexts/RouterContext.jsx';
import MotorHoritzontalRecepta, { MotorDeReceptaEditorial } from './MotorHoritzontalRecepta.jsx';
import { OBRA_QUE_DINEM, RECEPTES_QUE_DINEM } from '../../data/patrimoni/queDinem.js';
import { ProveidorPlataforma } from '../../apps/plataforma/PlataformaContext.jsx';
import { CLAU_PREFERENCIES, _reiniciaPreferencies, desaAppApagada } from '../../apps/plataforma/preferenciesApps.js';
import { delVal } from '../../config/storage.js';
/* La configuració de l'amfitrió que veu useContextApps (externalConfig.apps): buida per defecte. */
const amfitrio = vi.hoisted(() => ({ config: {}, language: null }));
vi.mock('../../app/contexts/UIContext', async orig => {
  const real = await orig();
  return { ...real, useUIState: () => ({ externalConfig: amfitrio.config }),
    useUIStateOpcional: () => { const estat = real.useUIStateOpcional(); return amfitrio.language ? { ...estat, language: amfitrio.language } : estat; } };
});
vi.mock('../../data/menjarIBeure/mercadona.js', () => ({ carregaMercadona: async () => ({ productes: [{ id: 'mer-farina', nom: 'Farina', marca: 'Prova', preuUnitari: 1.5, preuUnitariCentims: 150, unitatPreuUnitari: 'kg' }] }) }));
vi.mock('../../data/menjarIBeure/horitzontal.js', async () => ({ ...await vi.importActual('../../data/menjarIBeure/horitzontal.js'), carregaConnexionsCulturals: async () => ({ llavors: [], plantes: [] }) }));
/* Gauntlet v1.2.28 · El catàleg de referència del Rebost es pot deixar «carregant» (una promesa que no acaba). */
const referencia = vi.hoisted(() => ({ pendent: false }));
vi.mock('../../data/menjarIBeure/rebostReferencia.js', async () => {
  const real = await vi.importActual('../../data/menjarIBeure/rebostReferencia.js');
  return { ...real, carregaReferenciaRebost: () => (referencia.pendent ? new Promise(() => {}) : real.carregaReferenciaRebost()) };
});
afterEach(() => {
  cleanup();
  amfitrio.config = {};
  amfitrio.language = null;
  referencia.pendent = false;
  delVal(CLAU_PREFERENCIES); _reiniciaPreferencies();
});
function Ubicacio() { const { state } = useLocation(); return <div data-testid="draft">{JSON.stringify(state)}</div>; }
const munta = (ingredients = ['100 g de farina'], entorn) => render(<MemoryRouter rutaInicial="/receptes/prova"><ProveidorPlataforma entorn={entorn}><MotorHoritzontalRecepta recepta={{ id: 'prova', slug: 'prova', ingredients }} /><Ubicacio /></ProveidorPlataforma></MemoryRouter>);
const confirmaRacions = () => {
  fireEvent.change(screen.getByLabelText('Racions de la recepta original'), { target: { value: '4' } });
  fireEvent.change(screen.getByLabelText('Racions que vols preparar'), { target: { value: '4' } });
};
describe('Real Pedra Seca controls and recipe flow', () => {
  it('has real product/unit options and a priced line after explicit choices, with zero supermarket chain branding in UI', async () => {
    const { container } = munta(); await screen.findByRole('option', { name: /Farina · Prova/ });
    expect(screen.getByLabelText('Busca productes al catàleg de rebost')).toBeTruthy();
    expect(container.textContent).not.toMatch(/Mercadona|Hacendado|Bosque Verde|Deliplus/i);
    expect(screen.getByRole('option', { name: 'kg' }).value).toBe('kg');
    confirmaRacions();
    fireEvent.change(screen.getByLabelText('Producte per a 100 g de farina'), { target: { value: 'mer-farina' } });
    fireEvent.change(screen.getByLabelText('Minva en percentatge de 100 g de farina'), { target: { value: '0' } });
    await waitFor(() => expect(screen.getByRole('status').textContent).toContain('Cost total: 0,15 €'));
    fireEvent.change(screen.getByLabelText('Quantitat original de 100 g de farina'), { target: { value: '' } });
    expect(screen.getByLabelText('Quantitat original de 100 g de farina').value).toBe('');
    expect(screen.getByRole('status').textContent).toContain('ingredients pendents');
  });
  /* v1.2.28 · C6 (IDEA-410/411, ordre del Mestre T4.3) · Cap camp obligatori: el llibre no fixa les racions i el motor
     calcula sobre 4 per defecte, amb la nota que ho diu. Unes racions invàlides continuen desactivant el trasllat. */
  it('defaults to 4 servings with an honest note, enables transfer at once and disables it on invalid servings', async () => {
    munta(); await screen.findByRole('option', { name: /Farina · Prova/ });
    expect(screen.getByLabelText('Racions de la recepta original').value).toBe('4');
    expect(screen.getByLabelText('Racions que vols preparar').value).toBe('4');
    expect(screen.getByText('El llibre no fixa les racions: calculem sobre 4 racions per defecte.')).toBeTruthy();
    const prepara = screen.getByRole('button', { name: 'Prepara la compra al Rebost' });
    expect(prepara.disabled).toBe(false);
    fireEvent.click(screen.getByRole('button', { name: 'Una ració més' }));
    expect(screen.getByLabelText('Racions que vols preparar').value).toBe('5');
    fireEvent.click(screen.getByRole('button', { name: 'Una ració menys' }));
    expect(screen.getByLabelText('Racions que vols preparar').value).toBe('4');
    for (const value of ['', '0', '1.5', '10001']) {
      fireEvent.change(screen.getByLabelText('Racions de la recepta original'), { target: { value } });
      expect(prepara.disabled, value).toBe(true);
      expect(screen.getByRole('status').textContent).not.toContain('Cost total:');
    }
    expect(screen.getByTestId('draft').textContent).toBe('null');
  });
  it('Gauntlet v1.2.28 · while the reference catalogue loads, a book recipe cannot be sent to the Rebost unfiltered', async () => {
    referencia.pendent = true;
    const pa = RECEPTES_QUE_DINEM.find((r) => r.slug === 'pa-rustic');
    render(<MemoryRouter rutaInicial="/receptes/pa-rustic"><ProveidorPlataforma><MotorDeReceptaEditorial recepta={pa} obra={OBRA_QUE_DINEM} /><Ubicacio /></ProveidorPlataforma></MemoryRouter>);
    await screen.findAllByRole('option', { name: /Farina · Prova/ });
    expect(screen.getByText('Preparant els preus de referència…')).toBeTruthy();
    const prepara = screen.getByRole('button', { name: 'Prepara la compra al Rebost' });
    expect(prepara.disabled).toBe(true);
    fireEvent.click(prepara);
    expect(screen.getByTestId('draft').textContent).toBe('null');
  });
  it('Gauntlet v1.2.28 · invalid original servings name the field (hidden in the detailed panel) instead of a generic warning', async () => {
    munta(); await screen.findByRole('option', { name: /Farina · Prova/ });
    const avis = 'Revisa les racions de la recepta original a l’escandall detallat, davall: han de ser d’1 a 10.000.';
    for (const value of ['', '0', '20000']) {
      fireEvent.change(screen.getByLabelText('Racions de la recepta original'), { target: { value } });
      expect(screen.getByText(avis), value).toBeTruthy();
      expect(screen.queryByText(/Calculem sobre les/), value).toBeNull();
      expect(screen.queryByText('Indica un nombre de racions d’1 a 10.000.'), value).toBeNull();
    }
    fireEvent.change(screen.getByLabelText('Racions de la recepta original'), { target: { value: '4' } });
    fireEvent.change(screen.getByLabelText('Racions que vols preparar'), { target: { value: '' } });
    expect(screen.getByText('Indica un nombre de racions d’1 a 10.000.')).toBeTruthy();
    expect(screen.queryByText(avis)).toBeNull();
  });
  it('Gauntlet v1.2.28 · the new accessible names follow the interface language (5 languages)', async () => {
    amfitrio.language = 'es';
    const pa = RECEPTES_QUE_DINEM.find((r) => r.slug === 'pa-rustic');
    render(<MemoryRouter rutaInicial="/receptes/pa-rustic"><ProveidorPlataforma><MotorDeReceptaEditorial recepta={pa} obra={OBRA_QUE_DINEM} /></ProveidorPlataforma></MemoryRouter>);
    await screen.findByRole('region', { name: 'Escandallo automático de la receta' });
    expect(screen.getByRole('button', { name: 'Una ración menos' })).toBeTruthy();
    expect(screen.getByRole('button', { name: 'Una ración más' })).toBeTruthy();
    expect(screen.getByRole('button', { name: 'Cambia tu precio de Farina de força de blat' })).toBeTruthy();
  });
  it('local quotes expose normalized kg/l/u choices', async () => {
    munta(); await screen.findByRole('option', { name: /Farina · Prova/ });
    fireEvent.change(screen.getByLabelText('Producte per a 100 g de farina'), { target: { value: 'oferta-local' } });
    expect([...screen.getByLabelText('Unitat del preu de 100 g de farina').options].map((o) => o.value)).toEqual(['', 'kg', 'l', 'u']);
  });
  it('transfers corrected servings and quantity as ephemeral router state', async () => {
    munta(); await screen.findByRole('option', { name: /Farina · Prova/ });
    fireEvent.change(screen.getByLabelText('Racions de la recepta original'), { target: { value: '8' } });
    fireEvent.change(screen.getByLabelText('Racions que vols preparar'), { target: { value: '8' } });
    fireEvent.change(screen.getByLabelText('Quantitat original de 100 g de farina'), { target: { value: '250' } });
    fireEvent.click(screen.getByRole('button', { name: 'Prepara la compra al Rebost' }));
    const draft = JSON.parse(screen.getByTestId('draft').textContent).trasllatRecepta;
    expect(draft).toMatchObject({ racions: 8, racionsBase: 8, linies: [{ quantitat: 250, unitat: 'g' }] });
  });
});


/* P0-113 (ordre del Mestre, 261111) · La Nevera i el Bar són oberts en producció per defecte: el registre real
   del document, amb els manifests de veres (entorn 'produccio', actiuPerDefecte true). */
it('production default apps allow the Rebost transfer and the Bar CTA, with real calculation', async () => {
  const { container } = munta(['100 g de farina'], { produccio: true, teCapacitat: () => true });
  await screen.findByRole('option', { name: /Farina · Prova/ }); confirmaRacions();
  fireEvent.change(screen.getByLabelText('Producte per a 100 g de farina'), { target: { value: 'mer-farina' } });
  fireEvent.change(screen.getByLabelText('Minva en percentatge de 100 g de farina'), { target: { value: '0' } });
  expect(screen.getByRole('status').textContent).toContain('Cost total: 0,15 €');
  expect(screen.getByRole('link', { name: 'Obri els escandalls d’El Bar' }).getAttribute('href')).toBe('/app/bar/escandalls');
  expect(container.textContent).not.toMatch(/no està disponible/);
  const compra = screen.getByRole('button', { name: 'Prepara la compra al Rebost' });
  expect(compra.disabled).toBe(false); fireEvent.click(compra);
  expect(JSON.parse(screen.getByTestId('draft').textContent).trasllatRecepta).toMatchObject({ racionsBase: 4, racions: 4 });
});

/* La garantia es conserva: una app apagada (per la persona o per l'amfitrió, les capes reals d'interruptors.js)
   bloqueja el trasllat i el CTA, i la pàgina ho diu amb el motiu, sense perdre el càlcul. */
it('production with the apps switched off by the person blocks transfer and Bar CTA and says why', async () => {
  desaAppApagada('nevera', true); desaAppApagada('bar', true);
  munta(['100 g de farina'], { produccio: true, teCapacitat: () => true });
  await screen.findByRole('option', { name: /Farina · Prova/ }); confirmaRacions();
  fireEvent.change(screen.getByLabelText('Producte per a 100 g de farina'), { target: { value: 'mer-farina' } });
  fireEvent.change(screen.getByLabelText('Minva en percentatge de 100 g de farina'), { target: { value: '0' } });
  expect(screen.getByRole('status').textContent).toContain('Cost total: 0,15 €');
  const compra = screen.getByRole('button', { name: 'Prepara la compra al Rebost' });
  expect(compra.disabled).toBe(true); fireEvent.click(compra);
  expect(screen.getByTestId('draft').textContent).toBe('null');
  expect(screen.queryByRole('link', { name: 'Obri els escandalls d’El Bar' })).toBeNull();
  expect(screen.getByText(/La compra al Rebost no està disponible ací/).textContent).toContain('L’has desactivada tu');
});

it('production with a host that does not declare the apps blocks transfer and Bar CTA and says why', async () => {
  amfitrio.config = { apps: 'lector' };
  munta(['100 g de farina'], { produccio: true, teCapacitat: () => true });
  await screen.findByRole('option', { name: /Farina · Prova/ }); confirmaRacions();
  const compra = screen.getByRole('button', { name: 'Prepara la compra al Rebost' });
  expect(compra.disabled).toBe(true); fireEvent.click(compra);
  expect(screen.getByTestId('draft').textContent).toBe('null');
  expect(screen.queryByRole('link', { name: 'Obri els escandalls d’El Bar' })).toBeNull();
  expect(screen.getByText(/La compra al Rebost no està disponible ací/).textContent).toContain('Qui porta esta web no l’ha encesa');
});

it('DEV availability keeps both real destinations usable after explicit serving choices', async () => {
  munta(['100 g de farina'], { produccio: false, teCapacitat: () => true });
  await screen.findByRole('option', { name: /Farina · Prova/ }); confirmaRacions();
  expect(screen.getByRole('link', { name: 'Obri els escandalls d’El Bar' }).getAttribute('href')).toBe('/app/bar/escandalls');
  expect(screen.getByRole('button', { name: 'Prepara la compra al Rebost' }).disabled).toBe(false);
  fireEvent.click(screen.getByRole('button', { name: 'Prepara la compra al Rebost' }));
  expect(JSON.parse(screen.getByTestId('draft').textContent).trasllatRecepta).toMatchObject({ racionsBase: 4, racions: 4 });
});
