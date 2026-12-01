// @vitest-environment node
/* Carril 1 (r31, 261201) · El registre dels enllaços que obrin l'App (Universal
   Links i App Links): un sol pendent, lliurat a l'obridor de la closca. */
import { afterEach, describe, expect, test, vi } from 'vitest';
import { _reiniciaEnllacEntrant, lliuraEnllacEntrant, registraObridorEnllac } from './enllacEntrant.js';

afterEach(() => { _reiniciaEnllacEntrant(); });

describe('enllacEntrant (registre)', () => {
  test('amb l’obridor registrat, la ruta s’obri al moment', () => {
    const obri = vi.fn();
    registraObridorEnllac(obri);
    expect(lliuraEnllacEntrant('/mur/123')).toBe(true);
    expect(obri).toHaveBeenCalledExactlyOnceWith('/mur/123');
  });

  test('en fred: un sol pendent (el darrer guanya), lliurat en registrar-se l’obridor i només una vegada', () => {
    expect(lliuraEnllacEntrant('/mur/1')).toBe(true);
    expect(lliuraEnllacEntrant('/notes/a?b=1')).toBe(true);
    const obri = vi.fn();
    const desregistra = registraObridorEnllac(obri);
    expect(obri.mock.calls).toEqual([['/notes/a?b=1']]);
    desregistra();
    const altre = vi.fn();
    registraObridorEnllac(altre);
    expect(altre).not.toHaveBeenCalled();
  });

  test('un obridor desregistrat no rep res; l’enllaç queda pendent per al següent', () => {
    const vell = vi.fn();
    registraObridorEnllac(vell)();
    lliuraEnllacEntrant('/pobles/la-torre');
    expect(vell).not.toHaveBeenCalled();
    const nou = vi.fn();
    registraObridorEnllac(nou);
    expect(nou).toHaveBeenCalledExactlyOnceWith('/pobles/la-torre');
  });

  test('desregistrar un obridor vell no lleva el nou (StrictMode: munta, desmunta, munta)', () => {
    const primer = vi.fn();
    const segon = vi.fn();
    const llevaPrimer = registraObridorEnllac(primer);
    registraObridorEnllac(segon);
    llevaPrimer();
    lliuraEnllacEntrant('/mercat/7');
    expect(primer).not.toHaveBeenCalled();
    expect(segon).toHaveBeenCalledExactlyOnceWith('/mercat/7');
  });

  test('un obridor que llança no tomba el registre ni el pont', () => {
    registraObridorEnllac(() => { throw new Error('trencat'); });
    expect(() => lliuraEnllacEntrant('/mur/1')).not.toThrow();
    const bo = vi.fn();
    registraObridorEnllac(bo);
    lliuraEnllacEntrant('/mur/2');
    expect(bo).toHaveBeenCalledExactlyOnceWith('/mur/2');
    _reiniciaEnllacEntrant();
    lliuraEnllacEntrant('/mur/3');
    expect(() => registraObridorEnllac(() => { throw new Error('trencat'); })).not.toThrow();
  });

  test('només rutes internes: cap URL absoluta, «//», «\\», control, buit, massa llarga ni cap no-text', () => {
    const obri = vi.fn();
    registraObridorEnllac(obri);
    for (const dolenta of ['https://socdepoble.org/mur', '//evil.example/mur', 'mur/1', '/mur\\x', '/mur/\u0000', '/mur/\n', '',
      `/${'a'.repeat(2048)}`, null, undefined, 7, { ruta: '/mur' }]) {
      expect(lliuraEnllacEntrant(dolenta), String(dolenta)).toBe(false);
    }
    expect(obri).not.toHaveBeenCalled();
    expect(registraObridorEnllac('no és una funció')).toBeTypeOf('function');
  });
});
