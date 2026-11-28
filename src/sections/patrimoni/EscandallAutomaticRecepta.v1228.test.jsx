/* v1.2.28 · C6 (IDEA-410/411, paquet VER-10) · La capa visible de l'escandall automàtic dins de /receptes/:slug:
   racions en un toc, preu propi en línia (desat al dispositiu i restablible), aigua d'aixeta ↔ embotellada. */
import { cleanup, fireEvent, render, screen, within } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { MemoryRouter, Route, Routes } from '../../app/contexts/RouterContext';
import { delVal, getVal } from '../../config/storage.js';
import { escandallAutomatic } from '../../data/menjarIBeure/escandallAutomatic.js';
import { CLAU_PREUS_PROPIS } from '../../data/menjarIBeure/preusPropisRebost.js';
import { PRODUCTES_REBOST_REFERENCIA, RESOLUCIO_QUE_DINEM } from '../../data/menjarIBeure/rebostReferencia.generated.js';
import { RECEPTES_QUE_DINEM } from '../../data/patrimoni/queDinem.js';
import EscandallAutomaticRecepta from './EscandallAutomaticRecepta.jsx';
import ReceptaDetailSection from './ReceptaDetailSection.jsx';

const m = vi.hoisted(() => ({ carrega: vi.fn(), cultura: vi.fn() }));
vi.mock('../../app/contexts/UIContext', async (orig) => ({
  ...await orig(), useUIState: () => ({ externalConfig: {} }), useUIActions: () => ({ t: (_clau, reserva) => reserva, language: 'ca' })
}));
vi.mock('../../components/universal/NotificationContext.jsx', () => ({ useToast: () => ({ showToast() {} }) }));
vi.mock('../../hooks/useSEO.js', () => ({ useSEO() {} }));
vi.mock('../../data/menjarIBeure/mercadona.js', () => ({ carregaMercadona: m.carrega }));
vi.mock('../../data/menjarIBeure/horitzontal.js', async (orig) => ({ ...await orig(), carregaConnexionsCulturals: m.cultura }));
beforeEach(() => {
  m.carrega.mockReset().mockResolvedValue({ productes: [] });
  m.cultura.mockReset().mockResolvedValue({ llavors: [], plantes: [] });
});
afterEach(() => { cleanup(); delVal(CLAU_PREUS_PROPIS); vi.unstubAllGlobals(); });

const productes = new Map(PRODUCTES_REBOST_REFERENCIA.map((p) => [p.id, p]));
const euros = (c) => `${(c / 100).toFixed(2).replace('.', ',')} €`;
const esperat = (opcions) => escandallAutomatic({ resolucio: RESOLUCIO_QUE_DINEM['pa-rustic'], productes, ...opcions });
const obri = async (slug = 'pa-rustic') => {
  render(<MemoryRouter rutaInicial={`/receptes/${slug}`}><Routes><Route path="/receptes/:itemId" element={<ReceptaDetailSection />} /></Routes></MemoryRouter>);
  fireEvent.click(await screen.findByRole('button', { name: 'Calcula i prepara la compra' }));
  return within(await screen.findByRole('region', { name: 'Escandall automàtic de la recepta' }));
};
const total = (zona) => zona.getByText(/Cost aproximat total:/).textContent;

describe('escandall automàtic a la pàgina de la recepta', () => {
  it('sense tocar res: cost total i per ració, una fila per ingredient amb origen i l’aigua d’aixeta a 0 €', async () => {
    const xarxa = vi.fn(() => { throw new Error('XARXA_NO_ESPERADA'); }); vi.stubGlobal('fetch', xarxa);
    const zona = await obri();
    expect(total(zona)).toBe('Cost aproximat total: 1,61 € · Cost per ració: 0,40 € / ració');
    expect(zona.getByText(/Farina de força de blat · 1,35 €\/kg · 📋 Orientatiu/)).toBeTruthy();
    expect(zona.getByText(/700 ml · Aigua \(aixeta o font\)/).textContent).toContain('💧 Aigua d’aixeta');
    expect(screen.getByText('El llibre no fixa les racions: calculem sobre 4 racions per defecte.')).toBeTruthy();
    expect(xarxa).not.toHaveBeenCalled();
    expect(getVal(CLAU_PREUS_PROPIS)).toBeNull();
  });

  it('racions en un toc: + i − recalculen a l’instant amb aritmètica exacta', async () => {
    const zona = await obri();
    fireEvent.click(screen.getByRole('button', { name: 'Una ració més' }));
    const e5 = esperat({ racions: 5 });
    expect(total(zona)).toBe(`Cost aproximat total: ${euros(e5.costTotalCents)} · Cost per ració: ${euros(e5.costRacioCents)} / ració`);
    expect(zona.getByText(/875 ml · Aigua/)).toBeTruthy();
    fireEvent.click(screen.getByRole('button', { name: 'Una ració menys' }));
    expect(total(zona)).toBe('Cost aproximat total: 1,61 € · Cost per ració: 0,40 € / ració');
  });

  it('el preu propi s’escriu en línia, es desa al dispositiu, recalcula i es pot restablir', async () => {
    const zona = await obri();
    fireEvent.click(zona.getByRole('button', { name: 'Canvia el teu preu de Farina de força de blat' }));
    const panell = within(zona.getByRole('group', { name: 'El teu preu de Farina de força de blat' }));
    fireEvent.change(panell.getByLabelText('Import pagat per Farina de força de blat (€)'), { target: { value: 'tres' } });
    fireEvent.click(panell.getByRole('button', { name: 'Guarda el meu preu' }));
    expect(panell.getByText(/Escriu l’import en euros/)).toBeTruthy();
    expect(getVal(CLAU_PREUS_PROPIS)).toBeNull();
    fireEvent.change(panell.getByLabelText('Import pagat per Farina de força de blat (€)'), { target: { value: '3,20' } });
    fireEvent.change(panell.getByLabelText('Quantitat comprada de Farina de força de blat'), { target: { value: '500' } });
    fireEvent.change(panell.getByLabelText('Unitat de la quantitat comprada de Farina de força de blat'), { target: { value: 'g' } });
    fireEvent.click(panell.getByRole('button', { name: 'Guarda el meu preu' }));
    const propi = esperat({ preusPropis: { 'reb-farina-forca': { importCentims: 320, quantitat: 500, unitat: 'g' } } });
    expect(total(zona)).toBe(`Cost aproximat total: ${euros(propi.costTotalCents)} · Cost per ració: ${euros(propi.costRacioCents)} / ració`);
    expect(zona.getByText(/Farina de força de blat · 3,20 € per 500 g · ✏️ El teu preu/).textContent).toMatch(/· 6,40 €$/);
    expect(getVal(CLAU_PREUS_PROPIS).preus['reb-farina-forca']).toMatchObject({ importCentims: 320, quantitat: 500, unitat: 'g' });
    fireEvent.click(zona.getByRole('button', { name: 'Canvia el teu preu de Farina de força de blat' }));
    fireEvent.click(zona.getByRole('button', { name: 'Torna al preu orientatiu' }));
    expect(total(zona)).toBe('Cost aproximat total: 1,61 € · Cost per ració: 0,40 € / ració');
    expect(getVal(CLAU_PREUS_PROPIS)).toBeNull();
  });

  it('Gauntlet v1.2.28 · en tancar el panell del preu propi (Cancel·la, Guarda, Torna), el focus torna al ✏️ de la fila', async () => {
    const zona = await obri();
    const nom = 'Canvia el teu preu de Farina de força de blat';
    const prem = (boto) => { boto.focus(); fireEvent.click(boto); };
    prem(zona.getByRole('button', { name: nom }));
    prem(zona.getByRole('button', { name: 'Cancel·la' }));
    expect(document.activeElement).toBe(zona.getByRole('button', { name: nom }));
    prem(zona.getByRole('button', { name: nom }));
    fireEvent.change(zona.getByLabelText('Import pagat per Farina de força de blat (€)'), { target: { value: '1,50' } });
    prem(zona.getByRole('button', { name: 'Guarda el meu preu' }));
    expect(zona.queryByRole('group', { name: 'El teu preu de Farina de força de blat' })).toBeNull();
    expect(document.activeElement).toBe(zona.getByRole('button', { name: nom }));
    prem(zona.getByRole('button', { name: nom }));
    prem(zona.getByRole('button', { name: 'Torna al preu orientatiu' }));
    expect(document.activeElement).toBe(zona.getByRole('button', { name: nom }));
  });

  it('Gauntlet v1.2.28 · un import de més de 5.000 € diu el límit, no que el dispositiu no ha pogut desar', async () => {
    const zona = await obri();
    fireEvent.click(zona.getByRole('button', { name: 'Canvia el teu preu de Farina de força de blat' }));
    const panell = within(zona.getByRole('group', { name: 'El teu preu de Farina de força de blat' }));
    fireEvent.change(panell.getByLabelText('Import pagat per Farina de força de blat (€)'), { target: { value: '6000' } });
    fireEvent.click(panell.getByRole('button', { name: 'Guarda el meu preu' }));
    expect(panell.getByText('L’import màxim és de 5.000,00 €.')).toBeTruthy();
    expect(panell.queryByText(/No s’ha pogut desar/)).toBeNull();
    expect(getVal(CLAU_PREUS_PROPIS)).toBeNull();
    fireEvent.change(panell.getByLabelText('Import pagat per Farina de força de blat (€)'), { target: { value: '5000' } });
    fireEvent.click(panell.getByRole('button', { name: 'Guarda el meu preu' }));
    expect(getVal(CLAU_PREUS_PROPIS).preus['reb-farina-forca']).toMatchObject({ importCentims: 500000 });
  });

  it('Gauntlet v1.2.28 · canviar la base del llibre no reescala les quantitats estimades (~), que ja són per a 4', async () => {
    const zona = await obri('caragols-amb-tomaca');
    const abans = total(zona);
    expect(zona.getByText(/~ 600 g · Caragols de terra/)).toBeTruthy();
    fireEvent.change(screen.getByLabelText('Racions de la recepta original'), { target: { value: '6' } });
    expect(zona.getByText(/~ 600 g · Caragols de terra/)).toBeTruthy();
    expect(total(zona)).toBe(abans);
  });

  it('aigua d’aixeta (0,00 €) ↔ aigua embotellada (0,35 €/l) amb un interruptor', async () => {
    const zona = await obri();
    const interruptor = zona.getByRole('switch', { name: 'Compta l’aigua embotellada (0,35 €/l)' });
    expect(interruptor.getAttribute('aria-checked')).toBe('false');
    fireEvent.click(interruptor);
    expect(total(zona)).toBe(`Cost aproximat total: ${euros(esperat({ aiguaEmbotellada: true }).costTotalCents)} · Cost per ració: 0,46 € / ració`);
    expect(zona.getByText(/Aigua mineral natural embotellada · 0,35 €\/l/)).toBeTruthy();
    fireEvent.click(interruptor);
    expect(total(zona)).toBe('Cost aproximat total: 1,61 € · Cost per ració: 0,40 € / ració');
  });
});

/* Gauntlet v1.2.28 · L'etiqueta de l'aigua embotellada ix del producte (i del preu propi), no d'un literal. */
describe('interruptor de l’aigua embotellada', () => {
  const pa = RECEPTES_QUE_DINEM.find((r) => r.slug === 'pa-rustic');
  const munta = (preuUnitariCentims, preusPropis = {}) => {
    const mapa = new Map(productes);
    const embotellada = { ...productes.get('reb-aigua-mineral'), preuUnitariCentims };
    mapa.set('reb-aigua-mineral', embotellada);
    const resultat = escandallAutomatic({ resolucio: RESOLUCIO_QUE_DINEM['pa-rustic'], productes: mapa, preusPropis });
    render(<EscandallAutomaticRecepta ingredients={pa.ingredients.flatMap((b) => b.linies)} resultat={resultat} aiguaEmbotellada={false}
      onAiguaEmbotellada={() => {}} preusPropis={preusPropis} producteEmbotellat={embotellada} onDesaPreu={() => true} onOblidaPreu={() => {}} />);
  };
  it('Codex CX-3 (P2) · quan el dispositiu ja no hi cap més preus propis, ho diu i no tanca el panell', () => {
    const resultat = escandallAutomatic({ resolucio: RESOLUCIO_QUE_DINEM['pa-rustic'], productes });
    render(<EscandallAutomaticRecepta ingredients={pa.ingredients.flatMap((b) => b.linies)} resultat={resultat} aiguaEmbotellada={false}
      onAiguaEmbotellada={() => {}} preusPropis={{}} producteEmbotellat={productes.get('reb-aigua-mineral')} onDesaPreu={() => 'capacitat'} onOblidaPreu={() => {}} />);
    fireEvent.click(screen.getByRole('button', { name: 'Canvia el teu preu de Farina de força de blat' }));
    const panell = within(screen.getByRole('group', { name: 'El teu preu de Farina de força de blat' }));
    fireEvent.change(panell.getByLabelText('Import pagat per Farina de força de blat (€)'), { target: { value: '1,45' } });
    fireEvent.click(panell.getByRole('button', { name: 'Guarda el meu preu' }));
    expect(panell.getByText('Este dispositiu ja guarda tots els preus propis que hi caben. Oblida’n algun per a desar-ne un altre.')).toBeTruthy();
    expect(panell.queryByText(/No s’ha pogut desar/)).toBeNull();
  });
  it('amb un producte embotellat de 50 cèntims, l’etiqueta diu 0,50 €/l', () => {
    munta(50);
    expect(screen.getByRole('switch', { name: 'Compta l’aigua embotellada (0,50 €/l)' })).toBeTruthy();
  });
  it('amb el teu preu de l’aigua embotellada, l’etiqueta diu el teu preu', () => {
    munta(35, { 'reb-aigua-mineral': { importCentims: 300, quantitat: 6, unitat: 'l' } });
    expect(screen.getByRole('switch', { name: 'Compta l’aigua embotellada (3,00 € per 6 l)' })).toBeTruthy();
  });
});

/* (c) · El catàleg de rebost del selector detallat: els productes de botiga (ací, un de prova) i els 109 productes nous
   del Rebost que no són estris (110 nous menys «Estri o recipient de cuina»): 592 + 109 = 701 opcions de producte reals. */
describe('catàleg ampliat del Rebost a l’escandall detallat', () => {
  it('ofereix els productes nous del Rebost, sense estris ni marques, i calcula amb el seu preu de referència', async () => {
    m.carrega.mockResolvedValue({ productes: [{ id: 'mer-farina', nom: 'Farina', marca: 'Prova', preuUnitari: 1.5, preuUnitariCentims: 150, unitatPreuUnitari: 'kg' }] });
    await obri();
    const selector = screen.getByLabelText('Producte per a 20 grams de sal');
    await within(selector).findByRole('option', { name: 'Sal comuna fina · 0.45 €/ kg' });
    const valors = [...selector.options].map((o) => o.value);
    const nous = PRODUCTES_REBOST_REFERENCIA.filter((p) => p.nou && p.tipus !== 'estri').map((p) => p.id);
    expect(nous).toHaveLength(109);
    expect(nous.every((id) => valors.includes(id))).toBe(true);
    expect(valors).toContain('mer-farina');
    expect(valors).not.toContain('reb-estri-cuina');
    fireEvent.change(screen.getByLabelText('Racions de la recepta original'), { target: { value: '4' } });
    fireEvent.change(selector, { target: { value: 'reb-sal-fina' } });
    fireEvent.change(screen.getByLabelText('Minva en percentatge de 20 grams de sal'), { target: { value: '0' } });
    expect(screen.getByRole('status').textContent).toContain('Subtotal conegut: 0,01 €');
  });
});
