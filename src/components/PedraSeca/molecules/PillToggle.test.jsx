/** Proves de PillToggle sobre React 18 i RTL. */
import { render, act, cleanup } from '@testing-library/react';
import { afterEach, beforeEach, expect, test, vi } from 'vitest';
import { PillToggle } from './PillToggle.jsx';

let arrel;
beforeEach(() => { arrel = document.createElement('div'); });
afterEach(cleanup);

const OPCIONS = [
  { valor: 'cards', text: 'Universal Cards' },
  { valor: 'compacta', text: 'Vista Comprimida' },
];
const pinta = (props) => act(() => { render(<PillToggle etiqueta="Vista" opcions={OPCIONS} {...props} />, { container: arrel }); });
const botons = () => [...arrel.querySelectorAll('button')];

test('grup etiquetat amb un botó natiu per opció', () => {
  pinta({ valor: 'cards' });
  const grup = arrel.querySelector('.sdp-pindola');
  expect(grup.getAttribute('role')).toBe('group');
  expect(grup.getAttribute('aria-label')).toBe('Vista');
  expect(botons().map((b) => b.textContent)).toEqual(['Universal Cards', 'Vista Comprimida']);
  expect(botons().every((b) => b.getAttribute('type') === 'button')).toBe(true);
});

test('una sola opció premuda i aria-pressed sempre explícit ("true"/"false")', () => {
  pinta({ valor: 'compacta' });
  expect(botons().map((b) => b.getAttribute('aria-pressed'))).toEqual(['false', 'true']);
});

test('l\'estat no depén de cap classe --active', () => {
  pinta({ valor: 'cards' });
  expect(arrel.innerHTML).not.toMatch(/--active/);
  expect(arrel.innerHTML).not.toMatch(/\bpill\b/);
});

test('onCanvi rep el valor, també si ja és l\'actiu (el consumidor decidix)', () => {
  const onCanvi = vi.fn();
  pinta({ valor: 'cards', onCanvi });
  act(() => { botons()[1].click(); });
  act(() => { botons()[0].click(); });
  expect(onCanvi.mock.calls).toEqual([['compacta'], ['cards']]);
});

test('sense onCanvi no peta', () => {
  pinta({ valor: 'cards' });
  expect(() => act(() => { botons()[1].click(); })).not.toThrow();
});

test('className s\'afegix sense perdre la classe base', () => {
  pinta({ valor: 'cards', className: 'sdp-pindola--centrada onboarding-form__pindola' });
  expect(arrel.firstElementChild.className).toBe('sdp-pindola sdp-pindola--centrada onboarding-form__pindola');
});

test('la icona és decorativa', () => {
  act(() => {
    render(<PillToggle opcions={[{ valor: 'a', text: 'A', icona: <svg /> }]} valor="a" />, { container: arrel });
  });
  expect(arrel.querySelector('.sdp-pindola__icona').getAttribute('aria-hidden')).toBe('true');
});

/* v1.2.28 · C4 · Gauntlet · Una opció desplegable porta aria-expanded (i aria-controls quan és oberta) en lloc
   d'aria-pressed; la resta, el DOM de sempre. */
test('una opció amb `expanded` és un desplegable: aria-expanded i aria-controls, sense aria-pressed', () => {
  const amb = (expanded) => [{ valor: 'xarxa', text: 'Xarxa', expanded, controls: 'panell' }, { valor: 'dades', text: 'Dades' }];
  pinta({ valor: 'dades', opcions: amb(false) });
  expect(botons().map((b) => [b.getAttribute('aria-expanded'), b.getAttribute('aria-controls'), b.getAttribute('aria-pressed')]))
    .toEqual([['false', null, null], [null, null, 'true']]);
  cleanup();
  arrel = document.createElement('div');
  pinta({ valor: null, opcions: amb(true) });
  expect(botons().map((b) => [b.getAttribute('aria-expanded'), b.getAttribute('aria-controls'), b.getAttribute('aria-pressed')]))
    .toEqual([['true', 'panell', null], [null, null, 'false']]);
});

/* v1.2.28 · C4 · Gauntlet · Una opció amb `href` és un enllaç del mateix grup (es pot obrir en una pestanya nova):
   l'activa porta aria-current ('page', o el valor d'`actual`), mai aria-pressed; disabled la torna botó desactivat. */
test('una opció amb `href` és un enllaç amb aria-current, dins del mateix grup', () => {
  const opcions = [{ valor: 'aqui', text: 'Ací', href: '/aqui' }, { valor: 'seccio', text: 'Secció', href: '/seccio', actual: 'true' }, { valor: 'filtre', text: 'Filtre' }];
  pinta({ valor: 'aqui', opcions });
  const enllacos = () => [...arrel.querySelectorAll('a')].map((a) => [a.textContent, a.getAttribute('href'), a.className, a.getAttribute('aria-current'), a.getAttribute('aria-pressed')]);
  expect(enllacos()).toEqual([['Ací', '/aqui', 'sdp-pindola__opcio', 'page', null], ['Secció', '/seccio', 'sdp-pindola__opcio', null, null]]);
  expect(botons().map((b) => [b.textContent, b.getAttribute('aria-pressed')])).toEqual([['Filtre', 'false']]);
  cleanup();
  arrel = document.createElement('div');
  pinta({ valor: 'seccio', opcions });
  expect(enllacos().map(([text, , , actual]) => [text, actual])).toEqual([['Ací', null], ['Secció', 'true']]);
  cleanup();
  arrel = document.createElement('div');
  pinta({ valor: 'aqui', opcions, disabled: true });
  expect(arrel.querySelectorAll('a')).toHaveLength(0);
  expect(botons().every((b) => b.disabled)).toBe(true);
});
