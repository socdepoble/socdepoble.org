/* v1.2.28 · Carril C5 · IDEA-409 (Card de Portada només a la carpeta principal del llibre, auto-obertura del primer
   ítem d'un capítol i un sol botó per a afegir) i VER-9 §4.1.3 (?fitxa= i ?item= es normalitzen amb replace al
   camí de la fitxa quan la ruta és sincronitzada, sense exigir ?cataleg=). */
import { act, cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, test, vi } from 'vitest';
import { MemoryRouter, Route, Routes, useLocation, useNavigate, useParams } from '../../app/contexts/RouterContext';
import CatalegWorkspace, { esSubcarpetaDelCataleg } from './CatalegWorkspace.jsx';

const ui = vi.hoisted(() => ({ language: 'ca' }));
vi.mock('../../app/contexts/UIContext', async original => ({ ...await original(), useUIActionsOpcional: () => ui }));
vi.mock('./NotificationContext.jsx', () => ({ useToast: () => ({ showToast() {} }) }));
beforeEach(() => {
  vi.stubGlobal('ResizeObserver', class { observe() {} unobserve() {} disconnect() {} });
  vi.spyOn(HTMLElement.prototype, 'clientWidth', 'get').mockReturnValue(1440);
});
afterEach(() => { cleanup(); vi.restoreAllMocks(); vi.unstubAllGlobals(); ui.language = 'ca'; });

/* La forma del llibre «Què dinem?» (ReceptesWorkspaceSection): la carpeta del llibre i els seus capítols. */
const modelLlibre = {
  status: 'ready',
  itemsComplete: true,
  canAutoSelect: () => false,
  categories: [
    { id: 'que-dinem', slugRuta: 'que-dinem', label: 'Què dinem? · Muro (2015)', count: 4, expandOnSelect: true, selectOnRepeat: true },
    { id: 'entrades', parentId: 'que-dinem', llibreId: 'que-dinem', label: 'Entrades', count: 2 },
    { id: 'plats-calents', parentId: 'que-dinem', llibreId: 'que-dinem', label: 'Plats calents', count: 2 }
  ],
  items: [
    { id: 'pa-rustic', slugRuta: 'pa-rustic', title: 'Pa rústic', categoryIds: ['que-dinem', 'entrades'], glyph: '🍞' },
    { id: 'coca', slugRuta: 'coca', title: 'Coca de tomaca', categoryIds: ['que-dinem', 'entrades'], glyph: '🫓' },
    { id: 'ronyons', slugRuta: 'ronyons-de-masero', title: 'Ronyons de masero', categoryIds: ['que-dinem', 'plats-calents'], glyph: '🍲' },
    { id: 'olla', slugRuta: 'olla-de-cardets', title: 'Olla de cardets', categoryIds: ['que-dinem', 'plats-calents'], glyph: '🍲' }
  ]
};

function Path() {
  const { pathname, search, hash } = useLocation();
  const sufix = search ? (search.startsWith('?') ? search : `?${search}`) : '';
  return <output data-testid="path">{pathname + sufix + (hash || '')}</output>;
}
const capcalera = titol => <header className="page-title"><h1>{titol}</h1></header>;
const portada = ({ selection, onObrePortada }) => (
  <div data-testid="portada-llibre-columna2">
    <button type="button" aria-current={selection?.itemId == null ? 'page' : undefined} onClick={() => onObrePortada('que-dinem')}>Portada del llibre</button>
  </div>
);

function Espai(props) {
  const { itemSlug = null } = useParams();
  return <>
    <CatalegWorkspace id="prova-idea-409" ruta="/page/receptes" model={modelLlibre} inclouDescendents
      itemSlug={itemSlug} sincronitzaRuta avisLlista={portada}
      renderDetail={({ item }) => capcalera(item ? item.title : 'Portada del receptari')} {...props} />
    <Path />
  </>;
}
function munta(rutaInicial, props = {}) {
  return render(<MemoryRouter rutaInicial={rutaInicial}><Routes>
    <Route path="/page/receptes/:itemSlug" element={<Espai {...props} />} />
    <Route path="/page/receptes" element={<Espai {...props} />} />
  </Routes></MemoryRouter>);
}
const marcs = () => act(() => new Promise(resolve => setTimeout(resolve, 80)));
const filesDeLaLlista = () => [...document.querySelectorAll('#app-grid-list .sdp-gestor-fitxa')].map(node => node.getAttribute('data-element'));

describe('IDEA-409 · Card de Portada i capítols d’un llibre', () => {
  test('esSubcarpetaDelCataleg: només una categoria amb pare; mai «Tots», la carpeta del llibre ni una categoria plana', () => {
    expect(esSubcarpetaDelCataleg(modelLlibre.categories, 'plats-calents')).toBe(true);
    expect(esSubcarpetaDelCataleg(modelLlibre.categories, 'que-dinem')).toBe(false);
    expect(esSubcarpetaDelCataleg(modelLlibre.categories, '__all__')).toBe(false);
    expect(esSubcarpetaDelCataleg([{ id: 'us-1', label: 'Alimentària' }], 'us-1')).toBe(false);
    expect(esSubcarpetaDelCataleg([{ id: 'us-1', label: 'Alimentària', capitol: true }], 'us-1')).toBe(true);
    expect(esSubcarpetaDelCataleg(null, 'plats-calents')).toBe(false);
  });

  test('a la carpeta principal del llibre la Card de Portada encapçala la Columna 2, damunt de «Pa rústic»', () => {
    munta('/page/receptes/que-dinem');
    const portadaCol2 = screen.getByTestId('portada-llibre-columna2');
    const primeraFila = document.querySelector('#app-grid-list .sdp-gestor-fitxa');
    expect(primeraFila.getAttribute('data-element')).toBe('pa-rustic');
    // La portada és abans de la primera fila en l'ordre del document.
    expect(portadaCol2.compareDocumentPosition(primeraFila) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
    expect(screen.getByRole('heading', { level: 1 }).textContent).toBe('Portada del receptari');
  });

  test('en canviar a una subcarpeta s’obri sola la primera fitxa («Plats calents» → «Ronyons de masero») i la portada desapareix', async () => {
    munta('/page/receptes/que-dinem');
    const capitol = screen.getByRole('button', { name: /^Plats calents/ });
    capitol.focus(); // un clic real enfoca el botó abans de l'activació
    fireEvent.click(capitol);
    await marcs();
    expect(screen.queryByTestId('portada-llibre-columna2')).toBeNull();
    expect(filesDeLaLlista()).toEqual(['ronyons', 'olla']);
    expect(screen.getByRole('heading', { level: 1 }).textContent).toBe('Ronyons de masero');
    expect(screen.getByTestId('path').textContent).toBe('/page/receptes/ronyons-de-masero');
    expect(document.querySelector('#app-grid-list .sdp-gestor-fitxa[data-element="ronyons"]').getAttribute('aria-current')).toBe('true');
    expect(screen.getByRole('button', { name: /^Plats calents/ }).getAttribute('aria-current')).toBe('page');
    /* El focus no salta al títol de la Columna 3: la ruta sincronitzada remunta la navegació i K18-CL-R6.2-03 el
       deixa a la fila activa del capítol, a la Columna 2, des d'on les fletxes recorren les seues fitxes. */
    expect(document.activeElement?.closest('#app-grid-list')).toBeTruthy();
    expect(document.activeElement?.getAttribute('data-element')).toBe('ronyons');
    // Un altre capítol: la seua primera fitxa, i la portada continua fora.
    fireEvent.click(screen.getByRole('button', { name: /^Entrades/ }));
    await marcs();
    expect(screen.getByRole('heading', { level: 1 }).textContent).toBe('Pa rústic');
    expect(screen.getByTestId('path').textContent).toBe('/page/receptes/pa-rustic');
    expect(screen.queryByTestId('portada-llibre-columna2')).toBeNull();
  });

  test('una entrada freda a la fitxa d’un capítol no pinta la portada a la Columna 2', () => {
    munta('/page/receptes/olla-de-cardets');
    expect(screen.getByRole('heading', { level: 1 }).textContent).toBe('Olla de cardets');
    expect(screen.queryByTestId('portada-llibre-columna2')).toBeNull();
  });

  test('una fitxa triada a mà dins del capítol continua obrint-se amb el focus al títol (cap auto-obertura de més)', async () => {
    munta('/page/receptes/que-dinem');
    fireEvent.click(screen.getByRole('button', { name: /^Plats calents/ }));
    await marcs();
    fireEvent.click(document.querySelector('#app-grid-list .sdp-gestor-fitxa[data-element="olla"]'));
    await marcs();
    expect(screen.getByRole('heading', { level: 1 }).textContent).toBe('Olla de cardets');
    expect(screen.getByTestId('path').textContent).toBe('/page/receptes/olla-de-cardets');
    /* Gauntlet v1.2.28 · El que separa un clic a mà de l'auto-obertura del capítol (obertaPelCapitol): el focus va a la
       Columna 3, no es queda a la fila de la Columna 2. */
    expect(document.activeElement?.closest('#app-grid-main')).toBeTruthy();
    expect(document.activeElement?.closest('#app-grid-list')).toBeNull();
  });

  test('un model sense subcarpetes conserva la seua política: «Tots» i les categories planes no s’obrin soles', () => {
    const pla = { ...modelLlibre, categories: [{ id: 'us-1', label: 'Alimentària', count: 2 }],
      items: modelLlibre.items.slice(0, 2).map(item => ({ ...item, categoryIds: ['us-1'] })) };
    munta('/page/receptes', { model: pla });
    fireEvent.click(screen.getByRole('button', { name: /^Alimentària/ }));
    expect(screen.getByRole('heading', { level: 1 }).textContent).toBe('Portada del receptari');
    expect(screen.getByTestId('portada-llibre-columna2')).toBeTruthy();
  });

  test('amb «Afig Catàleg / Fitxa» no hi ha cap «+ Afegir catàleg» duplicat, ni per a la superadministració', () => {
    munta('/page/receptes', { afegirCataleg: true, permetreAfigCataleg: true });
    expect(screen.getAllByRole('button', { name: 'Afig Catàleg / Fitxa', exact: true })).toHaveLength(1);
    expect(screen.queryByRole('button', { name: '+ Afegir catàleg', exact: true })).toBeNull();
  });
});

describe('VER-9 §4.1.3 · ?fitxa= i ?item= normalitzats al camí de la fitxa', () => {
  test.each([
    ['?fitxa= per id', '/page/receptes?fitxa=ronyons', '/page/receptes/ronyons-de-masero'],
    ['?item= per slug', '/page/receptes?item=olla-de-cardets', '/page/receptes/olla-de-cardets'],
    ['?item= conserva la resta de la consulta', '/page/receptes?item=pa-rustic&lang=es', '/page/receptes/pa-rustic?lang=es'],
    ['?cataleg=&fitxa= continua anant a la fitxa', '/page/receptes?cataleg=que-dinem&fitxa=coca', '/page/receptes/coca'],
    ['?cataleg= sol continua anant al llibre', '/page/receptes?cataleg=que-dinem', '/page/receptes/que-dinem']
  ])('%s', async (_nom, entrada, desti) => {
    munta(entrada);
    await marcs();
    expect(screen.getByTestId('path').textContent).toBe(desti);
  });

  /* Gauntlet v1.2.28 · La normalització és un replace: Arrere des de la fitxa torna a la pàgina d'abans, no al ?item=
     antic (que tornaria a redirigir: el bucle d'Arrere). Amb un push, Arrere es quedaria a la fitxa. */
  test('Arrere després de normalitzar ?item= torna a la pàgina d’abans, no al ?item= antic', async () => {
    function Inici() {
      const navega = useNavigate();
      return <><button type="button" onClick={() => navega('/page/receptes?item=olla-de-cardets')}>Obri l’enllaç antic</button><Path /></>;
    }
    function EspaiAmbArrere() {
      const navega = useNavigate();
      return <><Espai /><button type="button" onClick={() => navega(-1)}>Arrere</button></>;
    }
    render(<MemoryRouter rutaInicial="/inici"><Routes>
      <Route path="/inici" element={<Inici />} />
      <Route path="/page/receptes/:itemSlug" element={<EspaiAmbArrere />} />
      <Route path="/page/receptes" element={<EspaiAmbArrere />} />
    </Routes></MemoryRouter>);
    fireEvent.click(screen.getByRole('button', { name: 'Obri l’enllaç antic' }));
    await marcs();
    expect(screen.getByTestId('path').textContent).toBe('/page/receptes/olla-de-cardets');
    fireEvent.click(screen.getByRole('button', { name: 'Arrere' }));
    await marcs();
    expect(screen.getByTestId('path').textContent).toBe('/inici');
  });

  test('una fitxa que no és al model no es redirigix (l’estat de «no accessible» és del workspace)', async () => {
    munta('/page/receptes?item=no-existix');
    await marcs();
    expect(screen.getByTestId('path').textContent).toBe('/page/receptes?item=no-existix');
  });

  test('sense sincronitzaRuta, ?item= obri la fitxa però la URL no es toca', async () => {
    munta('/page/receptes?item=ronyons', { sincronitzaRuta: false });
    await marcs();
    expect(screen.getByRole('heading', { level: 1 }).textContent).toBe('Ronyons de masero');
    expect(screen.getByTestId('path').textContent).toBe('/page/receptes?item=ronyons');
  });
});

/* v1.2.28 · Codex CX-3 (P2, c5_preserve_catalogue_fragment) · La normalització de ?item= conserva el #fragment
   (un enllaç compartit a una secció de la fitxa no perd l'àncora). */
test('la redirecció de compatibilitat de ?item= conserva el #fragment de l’enllaç', async () => {
  munta('/page/receptes?item=pa-rustic&lang=es#ingredients');
  await marcs();
  expect(screen.getByTestId('path').textContent).toBe('/page/receptes/pa-rustic?lang=es#ingredients');
});
