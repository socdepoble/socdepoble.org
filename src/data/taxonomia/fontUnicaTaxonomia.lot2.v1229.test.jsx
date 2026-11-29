import React from 'react';
import { act, cleanup, render, screen } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, test } from 'vitest';
import {
  CATEGORIA_MARE_NATURA,
  CATEGORIA_MARE_TIC,
  _reiniciaFontUnicaTaxonomia,
  afigCategoriaUsuari,
  afigEtiquetaUsuari,
  alternaCategoriesSistema,
  alternaEtiquetesSistema,
  useFontUnicaTaxonomia,
} from './fontUnicaTaxonomia.js';
import { CATALOG_CATEGORIES, CATALOG_ITEMS } from '../../sections/disseny/cataleg/manifest.js';

beforeEach(() => {
  _reiniciaFontUnicaTaxonomia();
  sessionStorage.clear();
});
afterEach(() => {
  cleanup();
  _reiniciaFontUnicaTaxonomia();
});

function SondaFont({ scopeKey = 'u-test', idioma = 'ca' }) {
  const estat = useFontUnicaTaxonomia(scopeKey, { idioma });
  return (
    <div>
      <output data-testid="mares">{estat.categoriesMare.map((m) => m.nom).join('|')}</output>
      <output data-testid="cats">{estat.totesCategories.join('|')}</output>
      <output data-testid="tags">{estat.totesEtiquetes.join('|')}</output>
    </div>
  );
}

describe('Lot 2 (v1.2.29) · IDEA-454 + IDEA-453 + IDEA-452 + IDEA-450', () => {
  test('Font Única Taxonòmica Reactiva: mares 🌿 Natura i Patrimoni i 💻 TIC, interruptors i categories/etiquetes d’usuari', () => {
    render(<SondaFont scopeKey="u-1" />);
    expect(screen.getByTestId('mares').textContent).toBe(`${CATEGORIA_MARE_NATURA}|${CATEGORIA_MARE_TIC}`);
    expect(screen.getByTestId('tags').textContent).toContain('Herbari');
    expect(screen.getByTestId('tags').textContent).toContain('Node 0');
    expect(screen.getByTestId('tags').textContent).not.toContain('Ajuntament de La Torre');

    act(() => {
      afigCategoriaUsuari('u-1', 'Receptes de la iaia');
      afigEtiquetaUsuari('u-1', ' Tomaca de penjar ');
    });
    expect(screen.getByTestId('cats').textContent).toContain('Receptes de la iaia');
    expect(screen.getByTestId('tags').textContent).toContain('Tomaca de penjar');

    act(() => {
      alternaCategoriesSistema('u-1', false);
      alternaEtiquetesSistema('u-1', false);
    });
    expect(screen.getByTestId('mares').textContent).toBe('');
    expect(screen.getByTestId('cats').textContent).toBe('Receptes de la iaia');
    expect(screen.getByTestId('tags').textContent).toBe('Tomaca de penjar');
  });

  test('IDEA-450 · /disseny retira les carpetes d’1 sol arxiu (inventari, emoticones) i reubica Inventari Global i Emojis XL a Fonaments', () => {
    const idsCategories = CATALOG_CATEGORIES.map((c) => c.id);
    expect(idsCategories).not.toContain('inventari');
    expect(idsCategories).not.toContain('emoticones');

    const inventari = CATALOG_ITEMS.find((i) => i.id === 'inventari-global');
    const emojis = CATALOG_ITEMS.find((i) => i.id === 'emoticones-xl');
    expect(inventari?.categoryIds).toEqual(['fonaments']);
    expect(emojis?.categoryIds).toEqual(['fonaments']);
  });
});
