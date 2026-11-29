/* v1.2.29 · IDEA-397 (resposta del Mestre, 29-11-2026, via MarIA e_14e3e91f: «Legal i privacitat + v1.2.X van SEMPRE
   VISIBLES I FIXOS a baix del tot sense moure's amb l'scroll») · jsdom no pinta: es comprova la CSS que ho fa possible.
   La llista (.app-sidebar-nav__llista) és l'única que fa scroll i creix; el peu (.app-sidebar-nav__peu) és germà seu,
   no creix ni fa scroll, i el contenidor (.app-sidebar-nav) és una columna que no desborda. */
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { expect, test } from 'vitest';

const layout = readFileSync(resolve(process.cwd(), 'src/css/layout.css'), 'utf8');
const moduls = readFileSync(resolve(process.cwd(), 'src/css/modules.css'), 'utf8');

const regla = (css, selector) => {
  const i = css.indexOf(`${selector} {`);
  if (i < 0) return '';
  return css.slice(i, css.indexOf('}', i) + 1);
};

test('el peu és una columna que no creix ni fa scroll', () => {
  const peu = regla(layout, 'nav.app-sidebar > .app-sidebar-nav > .app-sidebar-nav__peu');
  expect(peu).toContain('display: flex;');
  expect(peu).toContain('flex-direction: column;');
  expect(peu).toContain('flex: none;');
  expect(peu).not.toMatch(/overflow/);
  expect(layout).toContain('nav.app-sidebar > .app-sidebar-nav > .app-sidebar-nav__peu > * { flex: none; }');
});

test('la llista és l’única que fa scroll i empeny el peu avall', () => {
  const llista = regla(layout, 'nav.app-sidebar > .app-sidebar-nav > .app-sidebar-nav__llista');
  expect(llista).toContain('flex: 1 1 auto;');
  expect(llista).toContain('min-height: 0;');
  expect(llista).toContain('overflow-y: auto;');
  const nav = regla(layout, 'nav.app-sidebar > .app-sidebar-nav');
  expect(nav).toContain('overflow: hidden;');
  expect(regla(moduls, '.app-sidebar-nav')).toContain('flex-direction: column;');
});

test('el peu va darrere de la llista en la cascada de l’Opció A (cap regla de l’Opció B el desfà)', () => {
  expect(layout.indexOf('.app-sidebar-nav__peu {')).toBeGreaterThan(layout.indexOf('.app-sidebar-nav__llista {'));
  expect(layout.indexOf('.app-sidebar-nav__peu {')).toBeLessThan(layout.indexOf('/* B · tot fa scroll'));
});
