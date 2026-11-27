/**
 * Gauntlet nucli cl27 (troballa 15) · ContentProvider congelava la
 * capçalera: `useState(initialConfig)` només llegia la prop en muntar. Quan
 * React reutilitza la instància (de /vehicle a /treball, el mateix tipus de
 * SeccioVertical sense key; o un canvi de llengua al Mur, Mercat o
 * Calendari), la config que arriba després s'ha de veure, i els canvis fets
 * amb updateConfig han de continuar manant damunt de la prop.
 */
import React from 'react';
import { act, cleanup, render, screen } from '@testing-library/react';
import { afterEach, expect, test } from 'vitest';
import { ContentProvider, useContent } from './ContentProvider.jsx';

afterEach(cleanup);

let ultim = null;
function Capcalera() {
  ultim = useContent();
  const { config } = ultim;
  return (
    <header className="page-title">
      <h1>{config.title}</h1>
      <h2>{config.subtitle}</h2>
    </header>
  );
}

const pinta = (config) => <ContentProvider initialConfig={config}><Capcalera /></ContentProvider>;

test('una config nova en la mateixa instància es pinta (no es queda la del primer muntatge)', () => {
  const { rerender } = render(pinta({ title: 'Compartir cotxe', subtitle: 'Viatges per compartir' }));
  expect(screen.getByRole('heading', { level: 1 }).textContent).toBe('Compartir cotxe');
  rerender(pinta({ title: 'Treball', subtitle: 'Feina i oficis' }));
  expect(screen.getByRole('heading', { level: 1 }).textContent).toBe('Treball');
  expect(screen.getByRole('heading', { level: 2 }).textContent).toBe('Feina i oficis');
});

test('updateConfig fusiona i el seu canvi sobreviu a una prop nova; la resta de la prop sí que canvia', () => {
  const { rerender } = render(pinta({ title: 'Mur', subtitle: 'Publicacions recents' }));
  act(() => { ultim.updateConfig({ subtitle: 'Fixat a mà' }); });
  expect(screen.getByRole('heading', { level: 1 }).textContent).toBe('Mur');
  expect(screen.getByRole('heading', { level: 2 }).textContent).toBe('Fixat a mà');
  rerender(pinta({ title: 'Muro', subtitle: 'Publicaciones recientes' }));
  expect(screen.getByRole('heading', { level: 1 }).textContent).toBe('Muro');
  expect(screen.getByRole('heading', { level: 2 }).textContent).toBe('Fixat a mà');
});

test('sense prop, la config és un objecte buit i updateConfig hi afig', () => {
  render(<ContentProvider><Capcalera /></ContentProvider>);
  expect(ultim.config).toEqual({});
  act(() => { ultim.updateConfig({ title: 'Sol' }); });
  expect(screen.getByRole('heading', { level: 1 }).textContent).toBe('Sol');
});
