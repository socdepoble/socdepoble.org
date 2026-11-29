import React from 'react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { act, cleanup, render, screen } from '@testing-library/react';
import { getVal, setVal } from '../../config/storage.js';
import { eixDeLaSessio } from '../autodesament/sessio.js';
import { CLAU_STORAGE_FONT_TAXONOMIA, oblidaTaxonomiaUsuari, subscriuOblitTaxonomia } from './oblitTaxonomiaUsuari.js';
import { _reiniciaFontUnicaTaxonomia, afigCategoriaUsuari, useFontUnicaTaxonomia } from './fontUnicaTaxonomia.js';
const scope = id => `backend:["local","poble","T","remote"]_persona::${id}_T`;
const llig = () => getVal(CLAU_STORAGE_FONT_TAXONOMIA, null);
function Sonda({ id }) {
  const estat = useFontUnicaTaxonomia(scope(id));
  return <output data-testid="categories">{estat.categoriesUsuari.join('|')}</output>;
}
afterEach(() => { cleanup(); _reiniciaFontUnicaTaxonomia(); vi.restoreAllMocks(); });

describe('Tanda2 WP · purga síncrona sense catàleg a l’arrencada', () => {
  it('purga persona i entitats pròpies, preservant dades d’una altra sessió', () => {
    const alienes = { categoriesUsuari: ['Privat de V'], mostraCategoriesSistema: false };
    setVal(CLAU_STORAGE_FONT_TAXONOMIA, { v: 1, ambits: {
      [scope('U')]: { categoriesUsuari: ['Privat U'] },
      'backend:["local"]_U_entitat::org_T': { etiquetesUsuari: ['Privat entitat'] },
      [scope('V')]: alienes,
    } });
    expect(oblidaTaxonomiaUsuari('U')).toBeUndefined();
    expect(llig()).toEqual({ v: 1, ambits: { [scope('V')]: alienes } });
  });
  it('invalida immediatament el cau reactiu ja carregat', () => {
    afigCategoriaUsuari(scope('U'), 'Privat U');
    render(<Sonda id="U" />);
    expect(screen.getByTestId('categories').textContent).toBe('Privat U');
    act(() => oblidaTaxonomiaUsuari('U'));
    expect(screen.getByTestId('categories').textContent).toBe('');
  });
  it('sense persona elimina totes les preferències i avisa encara que el disc ja estiga buit', () => {
    afigCategoriaUsuari(scope('U'), 'Privat U');
    const oient = vi.fn(), baixa = subscriuOblitTaxonomia(oient);
    try { oblidaTaxonomiaUsuari(); oblidaTaxonomiaUsuari(); expect(llig()).toBeNull(); expect(oient).toHaveBeenCalledTimes(2); }
    finally { baixa(); }
  });
  it('un consumidor que llança no talla la purga ni els altres consumidors', () => {
    const primer = subscriuOblitTaxonomia(() => { throw new Error('consumidor antic'); });
    const segon = vi.fn(), baixa = subscriuOblitTaxonomia(segon);
    try { expect(() => oblidaTaxonomiaUsuari('U')).not.toThrow(); expect(segon).toHaveBeenCalledOnce(); }
    finally { primer(); baixa(); }
  });
  it('l’eixida fallida conserva les dades; una eixida correcta purga només la persona capturada', async () => {
    afigCategoriaUsuari(scope('U'), 'Privat U'); afigCategoriaUsuari(scope('V'), 'Privat V');
    const cua = { recordaContext: vi.fn(), enviaAmbit: vi.fn(async () => true), oblida: vi.fn(async () => true) };
    const options = { config: {}, usuariId: 'U', cua, despresDeTancar: [oblidaTaxonomiaUsuari] };
    await expect(eixDeLaSessio({ ...options, tanca: async () => { throw new Error('servidor'); } })).rejects.toThrow('servidor');
    expect(llig().ambits[scope('U')].categoriesUsuari).toEqual(['Privat U']);
    let acaba;
    const pendent = eixDeLaSessio({ ...options, tanca: () => new Promise(resolve => { acaba = resolve; }) });
    await vi.waitFor(() => expect(acaba).toBeTypeOf('function'));
    // Una altra persona pot escriure mentre el logout antic espera el servidor.
    afigCategoriaUsuari(scope('V'), 'Nova V'); acaba('tancat'); await pendent;
    expect(llig().ambits[scope('U')]).toBeUndefined();
    expect(llig().ambits[scope('V')].categoriesUsuari).toEqual(['Privat V', 'Nova V']);
  });
  it('la purga no invoca xarxa i no espera cap promesa', () => {
    const fetch = vi.spyOn(globalThis, 'fetch').mockImplementation(() => { throw new Error('xarxa prohibida'); });
    afigCategoriaUsuari(scope('U'), 'Privat U');
    expect(oblidaTaxonomiaUsuari('U')).toBeUndefined(); expect(fetch).not.toHaveBeenCalled();
  });
});
