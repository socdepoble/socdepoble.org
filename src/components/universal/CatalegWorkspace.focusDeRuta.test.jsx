/* K18-CL-R6.2-03 · Als catàlegs amb la ruta sincronitzada (Herbari, Banc de
   Llavors, Receptes, Arbres), recórrer la Columna 2 amb les fletxes canvia el
   camí (/<biblioteca>/<fitxa>) i App enfoca main#main-content a cada canvi de
   pathname (App.jsx, «Restaurar el focus a main en canviar de ruta»). Com que
   l'efecte del pare corre després dels del fill, el focus es quedava a <main>:
   el teclat i el lector de pantalla perdien la fila. Ara el catàleg el torna a
   la fila activa un fotograma després (la regla de focusLliure del Xat i del
   Lector), mai si la persona ja és en un altre control. El clic i l'enllaç
   profund continuen portant el focus al títol de la fitxa.
   L'arnés `AppDeProva` replica l'efecte de ruta d'App amb el router real (com
   XatSection.focusDeRuta.test.jsx) i, com PageDetailSection (key={slug}),
   manté muntat el mateix CatalegWorkspace i li passa l'itemSlug del camí. */
import { act, cleanup, fireEvent, render, screen } from '@testing-library/react';
import { useEffect, useRef } from 'react';
import { afterEach, beforeEach, expect, test, vi } from 'vitest';
import { MemoryRouter, useLocation } from '../../app/contexts/RouterContext';
import { delVal } from '../../config/storage.js';
import { CLAU_VISTA_CATALEG } from './workspace/vistaCataleg.js';
const ui = vi.hoisted(() => ({ language: 'ca' }));
vi.mock('../../app/contexts/UIContext', async original => ({ ...await original(), useUIActionsOpcional: () => ui }));
vi.mock('./NotificationContext.jsx', () => ({ useToast: () => ({ showToast() {} }) }));
vi.mock('./workspace/ProjeccionsCatalegContext.js', () => ({ useProjeccionsCatalegContext: () => ({ projeccions: [], error: null,
  ownerId: '1d2e3f40-5a6b-4c7d-8e9f-a0b1c2d3e4f5', persistent: true, autoritzat: false, desa: async () => {} }) }));
import CatalegWorkspace from './CatalegWorkspace.jsx';

beforeEach(() => {
  vi.stubGlobal('ResizeObserver', class { observe() {} unobserve() {} disconnect() {} });
  vi.spyOn(HTMLElement.prototype, 'clientWidth', 'get').mockReturnValue(1440);
  delVal(CLAU_VISTA_CATALEG);
});
afterEach(() => { cleanup(); vi.restoreAllMocks(); vi.unstubAllGlobals(); delVal(CLAU_VISTA_CATALEG); });

const RUTA = '/page/herbari';
const model = { status: 'ready', canAutoSelect: () => false, categories: [{ id: 'a', label: 'Carpeta A' }],
  items: ['Romer', 'Timonet', 'Sàlvia'].map((title, index) => ({ id: `planta-${index + 1}`, title, categoryIds: ['a'], glyph: '🌿' })) };
const detall = ({ item }) => item
  ? <section className="sdp-cataleg-workspace__fitxa"><h3>{item.title}</h3></section>
  : <header className="page-title"><h1>Introducció canònica</h1></header>;

/* App.jsx · «Restaurar el focus a main en canviar de ruta (A11y)»: un efecte passiu del pare sobre el pathname. */
function AppDeProva() {
  const { pathname } = useLocation();
  const mainRef = useRef(null);
  useEffect(() => { mainRef.current?.focus({ preventScroll: true }); }, [pathname]);
  const itemSlug = pathname.startsWith(`${RUTA}/`) ? decodeURIComponent(pathname.slice(RUTA.length + 1)) : null;
  return (
    <>
      <input aria-label="Cerca de la barra negra" />
      <main id="main-content" tabIndex={-1} ref={mainRef}>
        <CatalegWorkspace id="prova-cataleg-ruta" ruta={RUTA} model={model} renderDetail={detall} itemSlug={itemSlug} sincronitzaRuta />
      </main>
      <output data-testid="path">{pathname}</output>
    </>
  );
}
const munta = (rutaInicial = RUTA) => render(<MemoryRouter rutaInicial={rutaInicial}><AppDeProva /></MemoryRouter>);
const fotograma = () => act(async () => { await new Promise(resolve => { requestAnimationFrame(() => resolve()); }); });
const fotogrames = async (n = 4) => { for (let i = 0; i < n; i += 1) await fotograma(); };
const fila = (container, id) => container.querySelector(`#app-grid-list [data-element="${id}"]`);
const titolDeLaFitxa = container => container.querySelector('.sdp-cataleg-workspace__fitxa h3');
const main = () => document.getElementById('main-content');

test('ArrowDown canvia la ruta i el focus torna a la fila nova, no es queda a <main>', async () => {
  const { container } = munta();
  await fotogrames();
  act(() => fila(container, 'planta-1').focus());
  fireEvent.keyDown(fila(container, 'planta-1'), { key: 'ArrowDown' });
  expect(screen.getByTestId('path').textContent).toBe(`${RUTA}/planta-2`);
  /* L'efecte d'App ja ha passat: el focus és a <main>, com abans. */
  expect(document.activeElement).toBe(main());
  await fotogrames();
  expect(fila(container, 'planta-2').getAttribute('aria-current')).toBe('true');
  expect(document.activeElement).toBe(fila(container, 'planta-2'));
  /* La fletxa següent continua des de la fila nova (un sol recorregut). */
  fireEvent.keyDown(document.activeElement, { key: 'ArrowDown' });
  expect(screen.getByTestId('path').textContent).toBe(`${RUTA}/planta-3`);
  await fotogrames();
  expect(document.activeElement).toBe(fila(container, 'planta-3'));
});

test('un clic amb el ratolí continua portant el focus al títol de la fitxa', async () => {
  const { container } = munta();
  await fotogrames();
  fireEvent.click(fila(container, 'planta-2'));
  expect(screen.getByTestId('path').textContent).toBe(`${RUTA}/planta-2`);
  await fotogrames();
  expect(titolDeLaFitxa(container).textContent).toBe('Timonet');
  expect(document.activeElement).toBe(titolDeLaFitxa(container));
});

test('un enllaç profund continua obrint la fitxa amb el focus al títol', async () => {
  const { container } = munta(`${RUTA}/planta-3`);
  await fotogrames();
  expect(titolDeLaFitxa(container).textContent).toBe('Sàlvia');
  expect(document.activeElement).toBe(titolDeLaFitxa(container));
});

test('si la persona ja és en un altre control quan arriba el fotograma, no se li roba el focus', async () => {
  const { container } = munta();
  await fotogrames();
  act(() => fila(container, 'planta-1').focus());
  fireEvent.keyDown(fila(container, 'planta-1'), { key: 'ArrowDown' });
  expect(screen.getByTestId('path').textContent).toBe(`${RUTA}/planta-2`);
  const camp = screen.getByRole('textbox', { name: 'Cerca de la barra negra' });
  act(() => camp.focus());
  await fotogrames();
  expect(document.activeElement).toBe(camp);
});
