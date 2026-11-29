/* IDEA-459 (v1.2.29) · Capçalera «Tot» en 5 llengües amb roda ⚙️ blindada i
   files de carpetes amb ordre dret [chevron] [recompte] sense spacer buit. */
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import postcss from 'postcss';
import { cleanup, fireEvent, render, screen, within } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, test, vi } from 'vitest';
import { Layers, Settings } from 'lucide-react';
import { MemoryRouter } from '../../../app/contexts/RouterContext';
import AppGridColumn from '../../layout/AppGridColumn.jsx';
import CatalegWorkspace from '../CatalegWorkspace.jsx';
import { UniversalWorkspace } from './UniversalWorkspace.jsx';
import ReceptesWorkspaceSection from '../../../sections/patrimoni/ReceptesWorkspaceSection.jsx';

const ui = vi.hoisted(() => ({ language: 'ca', t: (_k, fallback) => fallback }));
vi.mock('../../../app/contexts/UIContext', async (orig) => ({
  ...(await orig()),
  useUIActions: () => ({ language: ui.language, t: ui.t }),
  useUIActionsOpcional: () => ({ language: ui.language, t: ui.t })
}));
vi.mock('../NotificationContext.jsx', () => ({ useToast: () => ({ showToast() {} }) }));
vi.mock('../../../sections/text/TextSection', () => ({ default: ({ children }) => <article>{children}</article> }));
vi.mock('../../../hooks/useSEO.js', () => ({ useSEO() {} }));

const llig = (ruta) => readFileSync(resolve(process.cwd(), ruta), 'utf8');

beforeEach(() => {
  vi.stubGlobal('ResizeObserver', class { observe() {} unobserve() {} disconnect() {} });
  vi.spyOn(HTMLElement.prototype, 'clientWidth', 'get').mockReturnValue(1440);
});

afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
  ui.language = 'ca';
});

describe('IDEA-459 · UniversalWorkspace, CatalegWorkspace i AppGridColumn', () => {
  test.each([
    ['ca', 'Tot'],
    ['es', 'Todo'],
    ['en', 'All'],
    ['eu', 'Dena'],
    ['gl', 'Todo']
  ])('a) CatalegWorkspace mostra sempre «%s» → «%s» encara que passe labels.all llarg', (llengua, etiqueta) => {
    ui.language = llengua;
    const model = {
      status: 'ready',
      canAutoSelect: () => false,
      categories: [{ id: 'a', label: 'Principals', count: 46 }],
      items: [{ id: '1', title: 'Plat del dia', categoryIds: ['a'], glyph: '🍲' }]
    };
    render(
      <MemoryRouter rutaInicial="/page/receptes">
        <CatalegWorkspace
          id="prova-idea459"
          ruta="/page/receptes"
          model={model}
          labels={{ categories: 'Catàlegs', items: 'Receptes', all: 'Totes les receptes impossibles (999)' }}
          renderDetail={() => <article><p>Detall</p></article>}
        />
      </MemoryRouter>
    );
    const boto = screen.getByRole('button', { name: etiqueta, exact: true });
    expect(boto.textContent).toBe(etiqueta);
    expect(screen.queryByRole('button', { name: /Totes les receptes/i })).toBeNull();
  });

  test('b) AppGridColumn distingix startActions amb --inici i deixa endActions intacte', () => {
    const { container } = render(
      <AppGridColumn
        titol="CATÀLEGS"
        startActions={[{ id: 'tot', etiqueta: 'Tot', text: 'Tot', icona: Layers, onAcciona: () => {} }]}
        endActions={[{ id: 'config', etiqueta: 'Configuració', icona: Settings, onAcciona: () => {} }]}
        onReplega={() => {}}
      />
    );
    const header = container.querySelector('.app-grid-col-header');
    expect(header.children[0].className).toBe('app-grid-col-header__accions app-grid-col-header__accions--inici');
    expect(header.children[1].className).toBe('app-grid-col-header__plec app-grid-col-header__plec--fix');
    expect(header.children[2].className).toBe('app-grid-col-header__accions');

    cleanup();
    const senseInici = render(
      <AppGridColumn
        titol="ADMIN"
        endActions={[{ id: 'config', etiqueta: 'Configuració', icona: Settings, onAcciona: () => {} }]}
        onReplega={() => {}}
      />
    );
    const cap = senseInici.container.querySelector('.app-grid-col-header');
    expect(cap.firstElementChild.className).toBe('app-grid-col-header__plec app-grid-col-header__plec--fix');
    expect(cap.querySelector('.app-grid-col-header__accions--inici')).toBeNull();
  });

  test('c) CategoryBranch col·loca [nom] [chevron] [recompte] i [nom] [recompte] sense spacer ni botons niats', () => {
    const onSelectionChange = vi.fn();
    const { container } = render(
      <UniversalWorkspace
        model={{
          status: 'ready',
          itemsComplete: true,
          navigationGroups: [
            {
              id: 'receptes',
              label: null,
              options: [
                { id: 'principals', label: 'Principals', count: 140 },
                { id: 'arrossos', label: 'Arrossos', parentId: 'principals', count: 12 },
                { id: 'verdures', label: 'Verdures', count: 46 }
              ]
            }
          ],
          items: [{ id: 'r1', title: 'Arròs', categoryIds: ['arrossos'] }]
        }}
        initialSelection={{ categoryId: 'verdures', itemId: null }}
        onSelectionChange={onSelectionChange}
      />
    );

    expect(container.querySelectorAll('.sdp-workspace-folder-toggle-spacer')).toHaveLength(0);
    expect(container.querySelectorAll('button button')).toHaveLength(0);

    const filaCarpeta = screen.getByRole('button', { name: 'Principals 140 sense llegir' }).closest('.sdp-workspace-folder-row');
    expect([...filaCarpeta.children].map((el) => el.tagName)).toEqual(['BUTTON', 'BUTTON', 'SPAN']);
    expect(filaCarpeta.children[0].className).toBe('sdp-workspace-nav-item');
    expect(filaCarpeta.children[1].className).toBe('sdp-workspace-nav-item sdp-workspace-folder-toggle');
    expect(filaCarpeta.children[2].className).toBe('sdp-workspace-folder-count');
    expect(filaCarpeta.children[2].getAttribute('aria-hidden')).toBe('true');
    expect(filaCarpeta.children[2].textContent).toBe('99+');
    expect(within(filaCarpeta.children[0]).getByText('140 sense llegir').className).toBe('sdp-sr-only');

    const filaFulla = screen.getByRole('button', { name: 'Verdures 46 sense llegir' }).closest('.sdp-workspace-folder-row');
    expect([...filaFulla.children].map((el) => el.tagName)).toEqual(['BUTTON', 'SPAN']);
    expect(filaFulla.children[1].className).toBe('sdp-workspace-folder-count');
    expect(filaFulla.children[1].getAttribute('aria-hidden')).toBe('true');
    expect(filaFulla.children[1].textContent).toBe('46');

    fireEvent.click(filaCarpeta.children[2]);
    expect(onSelectionChange).toHaveBeenLastCalledWith({ categoryId: 'principals', itemId: null }, { reason: 'user' });
    expect(filaCarpeta.children[0].getAttribute('aria-current')).toBe('page');
  });

  test('d) ReceptesWorkspaceSection usa «Tot» curt i conserva la roda de configuració', () => {
    render(<MemoryRouter rutaInicial="/page/receptes"><ReceptesWorkspaceSection page={{}} /></MemoryRouter>);
    expect(screen.getByRole('button', { name: 'Tot', exact: true })).toBeTruthy();
    expect(screen.queryByRole('button', { name: /Totes les receptes/i })).toBeNull();
    const sidebar = document.getElementById('app-grid-sidebar');
    expect(within(sidebar).getByRole('button', { name: 'Configuració de l’espai de treball' })).toBeTruthy();
  });

  test('e) guàrdies CSS: zero toggle-spacer, zero :has(), actiu amb germà recompte i endActions fix', () => {
    const senseComentaris = (css) => css.replace(/\/\*[\s\S]*?\*\//g, '');
    const modulesCss = llig('src/css/modules.css');
    const shellCss = llig('src/css/app-grid-shell.css');
    const selectorVetat = new RegExp([':ha', 's\\('].join(''));

    expect(modulesCss).not.toContain('sdp-workspace-folder-toggle-spacer');
    expect(selectorVetat.test(senseComentaris(modulesCss))).toBe(false);
    expect(selectorVetat.test(senseComentaris(shellCss))).toBe(false);

    const rootModules = postcss.parse(modulesCss);
    const selectorsModules = [];
    rootModules.walkRules((r) => selectorsModules.push(r.selector));
    expect(selectorsModules.some((s) => s.includes('.sdp-workspace-nav-item[aria-current="page"] + .sdp-workspace-folder-count'))).toBe(true);
    expect(selectorsModules.some((s) => s.includes('.sdp-workspace-nav-item[aria-current="page"] + .sdp-workspace-folder-toggle + .sdp-workspace-folder-count'))).toBe(true);

    const rootShell = postcss.parse(shellCss);
    let iniciaProps = '';
    let accionsProps = '';
    rootShell.walkRules((r) => {
      if (r.selector === '.app-grid-col-header__accions--inici') {
        iniciaProps = r.nodes.filter((n) => n.type === 'decl').map((n) => `${n.prop}:${n.value}`).join(';');
      }
      if (r.selector === '.app-grid-col-header__accions') {
        accionsProps = r.nodes.filter((n) => n.type === 'decl').map((n) => `${n.prop}:${n.value}`).join(';');
      }
    });
    expect(iniciaProps).toContain('flex:0 1 auto');
    expect(iniciaProps).toContain('min-width:0');
    expect(accionsProps).toContain('flex:none');
  });
});
