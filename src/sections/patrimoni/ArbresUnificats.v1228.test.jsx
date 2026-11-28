/* v1.2.28 · Carril C5 · Ordre del Mestre T4.2 · Arbres Monumentals unificat: doble portada a la Columna 2 (la general a
   «Tots» i la del llibre a la seua carpeta, mai als filtres), Hero 16:9 amb la portada original de 2007 sense l'escut
   gegant, píndola amb la data original de socdepoble.net, enllaç creuat a l'Herbari i «Compartible» desactivat amb el
   seu perquè al ⚙️. També ?item= (VER-9 §4.1.3) cap al camí de l'arbre. */
import { webcrypto } from 'node:crypto';
import { act, cleanup, fireEvent, render, screen, within } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, test, vi } from 'vitest';
import { MemoryRouter, Route, Routes, useLocation, useParams } from '../../app/contexts/RouterContext';
import { LLIBRES_ARBRES_MONUMENTALS } from '../../data/patrimoni/llibresArbresMonumentals.js';
import { ARBRES_MONUMENTALS_2020 } from '../../data/patrimoni/arbresMonumentals2020.js';
import { fitxaHerbariDelNomCientific } from '../../data/patrimoni/binomiBotanic.js';
import { DRETS_CATALEG_ARBRES } from '../text/pageContent.dretsPatrimoni.js';
import NaturaPatrimoniWorkspaceSection from './NaturaPatrimoniWorkspaceSection.jsx';

const ui = vi.hoisted(() => ({ language: 'ca' }));
vi.mock('../../app/contexts/UIContext', async original => ({ ...await original(),
  useUIActions: () => ({ language: ui.language, t: (_clau, reserva) => reserva }),
  useUIActionsOpcional: () => ({ language: ui.language, t: (_clau, reserva) => reserva }) }));
vi.mock('../../components/universal/NotificationContext.jsx', () => ({ useToast: () => ({ showToast() {} }) }));
vi.mock('../../hooks/useSEO.js', () => ({ useSEO() {} }));
vi.mock('../../components/universal/workspace/ProjeccionsCatalegContext.js', () => ({
  useProjeccionsCatalegContext: () => ({ projeccions: [], ownerId: '1d2e3f40-5a6b-4c7d-8e9f-a0b1c2d3e4f5',
    autoritzat: false, persistent: true, error: null, desa: async () => {} })
}));
vi.mock('./FitxaArbreMonumental.jsx', () => ({ default: ({ arbre }) => <article><p>{arbre.nom}</p></article> }));

beforeEach(() => {
  vi.stubGlobal('crypto', webcrypto);
  vi.stubGlobal('ResizeObserver', class { observe() {} unobserve() {} disconnect() {} });
  vi.spyOn(HTMLElement.prototype, 'clientWidth', 'get').mockReturnValue(1440);
});
afterEach(() => { cleanup(); vi.restoreAllMocks(); vi.unstubAllGlobals(); ui.language = 'ca'; });

const LLIBRE = LLIBRES_ARBRES_MONUMENTALS[0];
const pagina = { title: 'Arbres emblemàtics i monumentals', html: '<p>Una llibreria per als pobles.</p>' };
function Ubicacio() {
  const { pathname, search } = useLocation();
  return <output data-testid="ruta">{pathname}{search ? (search.startsWith('?') ? search : `?${search}`) : ''}</output>;
}
function Espai() {
  const { itemSlug = null } = useParams();
  return <><NaturaPatrimoniWorkspaceSection page={pagina} itemSlug={itemSlug} sincronitzaRuta /><Ubicacio /></>;
}
const munta = (ruta = '/page/arbres-monumentals') => render(<MemoryRouter rutaInicial={ruta}><Routes>
  <Route path="/page/arbres-monumentals/:itemSlug" element={<Espai />} />
  <Route path="/page/arbres-monumentals" element={<Espai />} />
</Routes></MemoryRouter>);
const marcs = () => act(() => new Promise(resolve => setTimeout(resolve, 80)));
const cardPortada = () => screen.queryByTestId('portada-llibre-columna2');

describe('Arbres Monumentals unificat (v1.2.28)', () => {
  test('doble portada: la Card general a «Tots», la del llibre (amb miniatura) a la seua carpeta, cap als filtres', async () => {
    munta();
    expect(within(cardPortada()).getByText('Presentació general')).toBeTruthy();
    fireEvent.click(screen.getByRole('button', { name: new RegExp(`^${LLIBRE.etiquetaNavegacio}`) }));
    await marcs();
    const card = cardPortada();
    expect(within(card).getByText(LLIBRE.titol)).toBeTruthy();
    expect(card.querySelector('img').getAttribute('src')).toContain('arbres-monumentals-portada-2007-16x9.webp');
    // Un filtre és un capítol del llibre: sense Card, i s'obri el seu primer arbre (IDEA-409).
    fireEvent.click(screen.getByRole('button', { name: /^Monumentals \(Llei 4\/2006\)/ }));
    await marcs();
    expect(cardPortada()).toBeNull();
    const primerMonumental = ARBRES_MONUMENTALS_2020.find(arbre => arbre.monumental === true);
    expect(screen.getByTestId('ruta').textContent).toBe(`/page/arbres-monumentals/${primerMonumental.id}`);
  });

  test('la portada del llibre: Hero 16:9 de la portada original, sense escut gegant i amb la data de socdepoble.net', async () => {
    munta(`/page/arbres-monumentals/${LLIBRE.id}`);
    const h1 = await screen.findByRole('heading', { level: 1, name: 'Catàleg d’Arbres Emblemàtics i Monumentals de La Torre de les Maçanes' }, { timeout: 5000 });
    const detall = document.getElementById('app-grid-main');
    const hero = detall.querySelector('.hero-image img');
    expect(hero.getAttribute('alt')).toBe(LLIBRE.portada.hero.alt);
    expect(hero.getAttribute('src')).toContain('arbres-monumentals-portada-2007-16x9.webp');
    expect(hero.getAttribute('width')).toBe('1600');
    expect(hero.getAttribute('height')).toBe('900');
    expect(detall.querySelectorAll('header.page-title img')).toHaveLength(0);
    expect(h1.closest('header').textContent).toMatch(/socdepoble\.net · 10\/04\/2017/);
    expect(LLIBRE.portada.data).toBe('2017-04-10T19:00:25');
    // L'enllaç creuat del llibre a l'Herbari.
    expect(within(detall).getByRole('link', { name: 'Herbari' }).getAttribute('href')).toBe('/page/herbari');
  });

  test('enllaç creuat a l’Herbari a cada arbre la seua espècie del qual hi és, i cap a les altres', async () => {
    const ambHerbari = ARBRES_MONUMENTALS_2020.filter(arbre => fitxaHerbariDelNomCientific(arbre.especieCientifica));
    expect(ambHerbari.length).toBe(11);
    const llorer = ARBRES_MONUMENTALS_2020.find(arbre => arbre.especieCientifica === 'Laurus nobilis');
    munta(`/page/arbres-monumentals/${llorer.id}`);
    const seccio = await screen.findByRole('region', { name: 'Esta espècie a l’Herbari de La Torre' }, { timeout: 5000 });
    expect(within(seccio).getByRole('link').getAttribute('href')).toBe('/page/herbari/herbari-066-llorer');
    cleanup();
    const carrasca = ARBRES_MONUMENTALS_2020.find(arbre => arbre.especieCientifica === 'Quercus rotundifolia');
    munta(`/page/arbres-monumentals/${carrasca.id}`);
    await screen.findByText(carrasca.nom, {}, { timeout: 5000 });
    expect(screen.queryByRole('region', { name: 'Esta espècie a l’Herbari de La Torre' })).toBeNull();
  });

  /* Gauntlet v1.2.28 · El perquè és el de la IDEA-406 (text aprovat pel Mestre): cada arbre és un exemplar físic únic
     del seu terme. Ni «el llibre declara», ni una atribució de l'obra a l'entitat, ni la llicència CC (que sí permet
     compartir) com a motiu. */
  test('el ⚙️ mostra «Compartible» desactivat i n’explica el perquè de la IDEA-406', async () => {
    munta();
    fireEvent.click(screen.getAllByRole('button', { name: 'Configuració de l’espai de treball' })[0]);
    const panell = screen.getByTestId('workspace-settings-inline-panel');
    const seccio = within(panell).getByRole('region', { name: 'Compartir el catàleg' });
    const interruptor = within(seccio).getByRole('switch', { name: `Compartible · ${LLIBRE.titol}` });
    expect(interruptor.disabled).toBe(true);
    expect(interruptor.getAttribute('aria-checked')).toBe('false');
    expect(interruptor.textContent).toContain('No');
    expect(seccio.textContent).toContain('cada arbre monumental o emblemàtic és un exemplar físic únic vinculat al seu terme municipal i no es pot compartir entre dos pobles');
    expect(seccio.textContent).not.toContain('declara');
    expect(seccio.textContent).not.toMatch(/obra de/i);
    expect(seccio.textContent).not.toContain(DRETS_CATALEG_ARBRES);
  });

  test('el ⚙️ en basc: l’estat de l’interruptor i el perquè, traduïts', async () => {
    ui.language = 'eu';
    munta();
    fireEvent.click(screen.getAllByRole('button', { name: 'Configuració de l’espai de treball' })[0]);
    const panell = screen.getByTestId('workspace-settings-inline-panel');
    const seccio = within(panell).getByRole('region', { name: 'Katalogoa partekatu' });
    const interruptor = within(seccio).getByRole('switch', { name: `Partekagarria · ${LLIBRE.titol}` });
    expect(interruptor.textContent).toContain('Ez');
    expect(interruptor.textContent).not.toMatch(/\bNo\b/);
    expect(seccio.textContent).toContain('ezin da bi herriren artean partekatu');
  });

  test('?item=<arbre> dels emissors antics es normalitza amb replace al camí de l’arbre', async () => {
    const arbre = ARBRES_MONUMENTALS_2020[9];
    munta(`/page/arbres-monumentals?item=${arbre.id}`);
    await marcs();
    expect(screen.getByTestId('ruta').textContent).toBe(`/page/arbres-monumentals/${arbre.id}`);
  });
});
